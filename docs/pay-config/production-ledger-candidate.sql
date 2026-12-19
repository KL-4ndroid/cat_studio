-- CFG05-B isolated production-intended ledger. Not a migration or live authority.
-- Only disposable fixture owner and synthetic recipients; no settlement or release.
begin;
do $guard$ begin
 if to_regnamespace('cat_pay_local_fixture') is null or to_regnamespace('cat_pay_cfg_private') is null then raise exception 'disposable_fixture_required'; end if;
end $guard$;
create schema cat_pay_prod_candidate_private;
revoke all on schema cat_pay_prod_candidate_private from public,anon,authenticated,service_role;
grant usage on schema cat_pay_prod_candidate_private to service_role;
create table cat_pay_prod_candidate_private.reviews(
 id uuid primary key,mode text not null default 'production' check(mode='production'),
 credential_version integer not null,policy_version integer not null,
 owner_id uuid not null,created_at timestamptz not null default now(),
 foreign key(mode,credential_version) references cat_pay_cfg_private.credentials(mode,version),
 foreign key(mode,policy_version) references cat_pay_cfg_private.policies(mode,version)
);
create table cat_pay_prod_candidate_private.orders(
 id uuid primary key,review_id uuid not null references cat_pay_prod_candidate_private.reviews(id),
 owner_id uuid not null, input_hash text not null check(input_hash ~ '^[0-9a-f]{64}$'),
 policy_hash text not null check(policy_hash ~ '^[0-9a-f]{64}$'),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=1100000),
 merchant_id text not null check(merchant_id ~ '^[0-9]{1,10}$'),
 trade_no text not null unique check(trade_no ~ '^CP[A-Z0-9]{16}$'),
 amount integer not null check(amount between 1 and 1000000),method text not null check(method in ('Credit','ATM')),
 created_at timestamptz not null default now(),
 manufacturing_released boolean not null default false check(not manufacturing_released),
 received integer not null default 0 check(received=0),
 revision integer not null default 0 check(revision between 0 and 1000),
 closure text not null default 'open' check(closure in ('open','cancelled','expired'))
);
create table cat_pay_prod_candidate_private.evidence(
 order_id uuid not null references cat_pay_prod_candidate_private.orders(id),
 source text not null check(source in ('return_url','query_response')),
 digest text not null check(digest ~ '^[a-f0-9]{64}$'),
 classification text not null,
 provider_trade text check(provider_trade is null or provider_trade ~ '^[0-9]{1,20}$'),
 payment_type text check(payment_type is null or length(payment_type)<=48),
 payment_date text check(payment_date is null or payment_date ~ '^[0-9]{4}/[0-9]{2}/[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$'),
 received_at timestamptz not null default now(),
 ordinal bigint generated always as identity unique,
 primary key(order_id,source,digest),
 check((source='return_url' and classification in ('payment_reported','simulation_ignored','not_confirmed')) or
       (source='query_response' and classification in ('payment_reported','not_confirmed','unknown_or_failed','simulation_ignored'))),
 check(classification<>'payment_reported' or (provider_trade is not null and payment_type is not null and payment_date is not null))
);
alter table cat_pay_prod_candidate_private.reviews enable row level security;
alter table cat_pay_prod_candidate_private.orders enable row level security;
alter table cat_pay_prod_candidate_private.evidence enable row level security;
revoke all on all tables in schema cat_pay_prod_candidate_private from public,anon,authenticated,service_role;
create function cat_pay_prod_candidate_private.review(p_user uuid,p_session uuid,p_id uuid,p_credential integer,p_policy integer) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare p cat_pay_cfg_private.profiles%rowtype; x cat_pay_prod_candidate_private.reviews%rowtype; d jsonb;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,true);
 if p_id is null or p_credential is null or p_policy is null or p_credential<1 or p_policy<1 then raise exception 'production_review_required'; end if;
 select * into p from cat_pay_cfg_private.profiles where mode='production' for update;
 select * into x from cat_pay_prod_candidate_private.reviews where id=p_id;
 if found then
  if x.owner_id<>p_user or x.credential_version<>p_credential or x.policy_version<>p_policy then raise exception 'review_conflict'; end if;
 else
  if p.credential_version is distinct from p_credential or p.policy_version is distinct from p_policy then raise exception 'review_conflict'; end if;
  insert into cat_pay_prod_candidate_private.reviews(id,credential_version,policy_version,owner_id) values(p_id,p_credential,p_policy,p_user);
 end if;
 select policy into d from cat_pay_cfg_private.policies where mode='production' and version=p_policy;
 if not cat_pay_cfg_private.valid_policy(d) or (d->>'maxQuantity')::int>5 then raise exception 'policy_unavailable'; end if;
 return jsonb_build_object('reviewId',p_id,'mode','production','credentialVersion',p_credential,'policyVersion',p_policy,'policy',d,'reviewed',true);
end $cfg$;
-- Projection is internal to the trusted server. It contains neither PII nor a secret.
create function cat_pay_prod_candidate_private.project(p_id uuid) returns jsonb language sql stable security definer set search_path='' as $cfg$
 select jsonb_build_object('mode','production','orderId',o.id,'reviewId',r.id,'credentialVersion',r.credential_version,'policyVersion',r.policy_version,
 'policyHash',o.policy_hash,'tradeNo',o.trade_no,'merchantId',o.merchant_id,'total',o.amount,'payment',o.method,'manufacturingReleased',false)
 from cat_pay_prod_candidate_private.orders o join cat_pay_prod_candidate_private.reviews r on r.id=o.review_id where o.id=p_id
$cfg$;
create function cat_pay_prod_candidate_private.create_order_core(p_user uuid,p_id uuid,p_review uuid,p_policy_hash text,p_input text,p_snapshot jsonb,p_recipient jsonb,p_merchant text,p_trade text) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare p cat_pay_cfg_private.profiles%rowtype;r cat_pay_prod_candidate_private.reviews%rowtype;o cat_pay_prod_candidate_private.orders%rowtype;d jsonb;q integer;subtotal integer;shipping integer;total integer;pv uuid;v record;actual jsonb;provided jsonb;
begin
 if p_id is null or p_review is null or p_policy_hash is null or p_policy_hash !~ '^[0-9a-f]{64}$' or p_input is null or p_input !~ '^[0-9a-f]{64}$' or p_merchant is null or p_merchant !~ '^[0-9]{1,10}$' or p_trade is null or p_trade !~ '^CP[A-Z0-9]{16}$' or jsonb_typeof(p_snapshot) is distinct from 'object' then raise exception 'invalid_fields'; end if;
 if p_recipient is distinct from '{"name":"測試顧客","phone":"0900000000","email":"customer@example.invalid","address":"測試市測試區測試路1號（非真實地址）"}'::jsonb then raise exception 'synthetic_recipient_required'; end if;
 -- Serialize config edits with creation. Replay old immutable order before checking current profile.
 perform pg_catalog.pg_advisory_xact_lock(485019,51);
 select * into o from cat_pay_prod_candidate_private.orders where id=p_id for update;
 if found then
  if o.owner_id<>p_user or o.review_id<>p_review or o.policy_hash<>p_policy_hash or o.input_hash<>p_input or o.snapshot is distinct from p_snapshot or o.merchant_id<>p_merchant then raise exception 'request_conflict'; end if;
  return cat_pay_prod_candidate_private.project(p_id);
 end if;
 select * into p from cat_pay_cfg_private.profiles where mode='production' for share;
 select * into r from cat_pay_prod_candidate_private.reviews where id=p_review and owner_id=p_user;
 if not found or p.credential_version is distinct from r.credential_version or p.policy_version is distinct from r.policy_version then raise exception 'production_review_required'; end if;
 select policy into d from cat_pay_cfg_private.policies where mode='production' and version=r.policy_version;
 if not cat_pay_cfg_private.valid_policy(d) or (d->>'maxQuantity')::int>5 then raise exception 'policy_unavailable'; end if;
 if coalesce(p_snapshot->>'quantity','') !~ '^[1-5]$' then raise exception 'invalid_quote'; end if;
 q:=(p_snapshot->>'quantity')::int;
 if q>(d->>'maxQuantity')::int or p_snapshot->>'delivery' is distinct from 'home' or coalesce(p_snapshot->>'payment','') not in ('Credit','ATM') or not (d->'paymentMethods' ? (p_snapshot->>'payment')) then raise exception 'invalid_quote'; end if;
 subtotal:=(d->>'unitPrice')::int*q;
 shipping:=case when d->'freeShippingThreshold'<>'null'::jsonb and subtotal>=(d->>'freeShippingThreshold')::int then 0 else (d->>'homeShipping')::int end;
 total:=subtotal+shipping;
 if p_snapshot->'pricing' is distinct from jsonb_build_object('version','cfg-production-'||r.policy_version,'unit',(d->>'unitPrice')::int,'subtotal',subtotal,'shipping',shipping,'total',total,'currency','TWD') then raise exception 'invalid_quote'; end if;
 if coalesce(p_snapshot->>'designHash','') !~ '^[0-9a-f]{64}$' or coalesce(p_snapshot->>'manifestHash','') !~ '^[0-9a-f]{64}$' or p_snapshot->'materials'->>'manufacturingReleased' is distinct from 'false' then raise exception 'invalid_fields'; end if;
 pv:=(p_snapshot->'materials'->>'paletteVersion')::uuid;
 select id,palette,geometry into v from public.studio_palette_versions where id=pv for share;
 if not found or v.geometry::jsonb is distinct from p_snapshot->'design'->'geometry' then raise exception 'palette_mismatch'; end if;
 select jsonb_agg(jsonb_build_object('id',a->>'id','name',a->>'name','hex',upper(a->>'hex')) order by a->>'id') into actual from jsonb_array_elements(v.palette::jsonb) a where a->>'enabled'='true';
 select jsonb_agg(jsonb_build_object('id',a->>'id','name',a->>'name','hex',upper(a->>'hex')) order by a->>'id') into provided from jsonb_array_elements(p_snapshot->'design'->'palette') a;
 if actual is null or actual is distinct from provided or jsonb_typeof(p_snapshot->'materials'->'left') is distinct from 'array' or jsonb_typeof(p_snapshot->'materials'->'right') is distinct from 'array' then raise exception 'palette_mismatch'; end if;
 if exists(select 1 from jsonb_array_elements((p_snapshot->'materials'->'left')||(p_snapshot->'materials'->'right')) m where not exists(select 1 from jsonb_array_elements(v.palette::jsonb) a where a->>'enabled'='true' and a->>'id'=m->>'id' and trim(a->>'code')=m->>'code' and upper(a->>'hex')=m->>'hex')) then raise exception 'palette_mismatch'; end if;
 insert into cat_pay_prod_candidate_private.orders(id,review_id,owner_id,input_hash,policy_hash,snapshot,merchant_id,trade_no,amount,method) values(p_id,p_review,p_user,p_input,p_policy_hash,p_snapshot,p_merchant,p_trade,total,p_snapshot->>'payment');
 return cat_pay_prod_candidate_private.project(p_id);
end $cfg$;
-- Legacy isolated owner creation remains protected; core is never granted.
create function cat_pay_prod_candidate_private.create_order(p_user uuid,p_session uuid,p_id uuid,p_review uuid,p_policy_hash text,p_input text,p_snapshot jsonb,p_recipient jsonb,p_merchant text,p_trade text) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 return cat_pay_prod_candidate_private.create_order_core(p_user,p_id,p_review,p_policy_hash,p_input,p_snapshot,p_recipient,p_merchant,p_trade);
end $cfg$;

-- Only exact historical version of an existing attempt. Never returns plaintext.
create function cat_pay_prod_candidate_private.bound_context(p_trade text) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare o cat_pay_prod_candidate_private.orders%rowtype;r cat_pay_prod_candidate_private.reviews%rowtype; e jsonb;
begin
 select * into o from cat_pay_prod_candidate_private.orders where trade_no=p_trade;
 if not found then raise exception 'not_found'; end if;
 select * into strict r from cat_pay_prod_candidate_private.reviews where id=o.review_id;
 select v.decrypted_secret::jsonb into e from cat_pay_cfg_private.credentials c join vault.decrypted_secrets v on v.id=c.vault_id where c.mode='production' and c.version=r.credential_version;
 if e is null then raise exception 'credential_unavailable'; end if;
 return jsonb_build_object('attempt',cat_pay_prod_candidate_private.project(o.id),'credentialRow',jsonb_build_object('mode','production','version',r.credential_version,'envelope',e));
end $cfg$;
-- CFG05-D: diagnostic state, never a financial or manufacturing authorization.
-- All lifecycle mutations and evidence append use global lock 485019/53 BEFORE
-- the order row lock, so cross-order provider reference checks are serialized.
create table cat_pay_prod_candidate_private.lifecycle_events(
 order_id uuid not null references cat_pay_prod_candidate_private.orders(id),
 event_id uuid not null,
 kind text not null check(kind in ('cancel','expire','review')),
 actor uuid not null,
 expected_revision integer not null,
 revision integer not null,
 design_hash text,manifest_hash text,
 created_at timestamptz not null default now(),
 primary key(order_id,event_id),unique(order_id,revision),
 check(revision=expected_revision+1),
 check((kind='review' and design_hash is not null and manifest_hash is not null and design_hash ~ '^[a-f0-9]{64}$' and manifest_hash ~ '^[a-f0-9]{64}$') or (kind<>'review' and design_hash is null and manifest_hash is null))
);
alter table cat_pay_prod_candidate_private.lifecycle_events enable row level security;
revoke all on cat_pay_prod_candidate_private.lifecycle_events from public,anon,authenticated,service_role;
create index prod_candidate_provider_ref on cat_pay_prod_candidate_private.evidence(provider_trade) where classification='payment_reported';
create function cat_pay_prod_candidate_private.lifecycle(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare o cat_pay_prod_candidate_private.orders%rowtype;n integer;positive integer;matched boolean;conflict boolean;last_good_query bigint;last_bad_query bigint;payment text;reconcile text;work text;
begin
 select * into strict o from cat_pay_prod_candidate_private.orders where id=p_id;
 select count(*),count(*) filter(where classification='payment_reported'),
 max(ordinal) filter(where source='query_response' and classification='payment_reported'),
 max(ordinal) filter(where source='query_response' and classification in ('not_confirmed','unknown_or_failed'))
 into n,positive,last_good_query,last_bad_query from cat_pay_prod_candidate_private.evidence where order_id=o.id;
 select exists(select 1 from cat_pay_prod_candidate_private.evidence a join cat_pay_prod_candidate_private.evidence b on a.order_id=b.order_id and a.provider_trade=b.provider_trade and a.payment_type=b.payment_type and a.payment_date=b.payment_date where a.order_id=o.id and a.source='return_url' and b.source='query_response' and a.classification='payment_reported' and b.classification='payment_reported') into matched;
 select count(distinct (provider_trade,payment_type,payment_date))>1 into conflict from cat_pay_prod_candidate_private.evidence where order_id=o.id and classification='payment_reported';
 -- A provider reference must not bind multiple orders of the same merchant,
 -- including historical credential revisions. Retain both records, flag both.
 conflict:=conflict or exists(select 1 from cat_pay_prod_candidate_private.evidence a join cat_pay_prod_candidate_private.evidence b on a.provider_trade=b.provider_trade and a.order_id<>b.order_id join cat_pay_prod_candidate_private.orders other on other.id=b.order_id and other.merchant_id=o.merchant_id where a.order_id=o.id and a.classification='payment_reported' and b.classification='payment_reported');
 -- A later contradictory query cannot be erased by replaying an old receipt.
 conflict:=conflict or (last_good_query is not null and coalesce(last_bad_query,0)>last_good_query);
 reconcile:=case when conflict then 'conflict' when matched then 'matched_candidate' else 'unverified' end;
 payment:=case when o.closure<>'open' and positive>0 then 'late_evidence'
 when conflict then 'exception'
 when o.closure<>'open' then o.closure
 when matched then 'matched_evidence_candidate'
 when positive>0 then 'awaiting_confirmation'
 else 'pending' end;
 work:='held';
 if payment='matched_evidence_candidate' and exists(select 1 from cat_pay_prod_candidate_private.lifecycle_events e where e.order_id=o.id and e.kind='review' and e.revision=o.revision) and not exists(select 1 from cat_pay_prod_candidate_private.financial_events f where f.order_id=o.id and f.kind='refund_request') then work:='reviewed_preview'; end if;
 return jsonb_build_object('orderId',o.id,'tradeNo',o.trade_no,'total',o.amount,'payment',o.method,'revision',o.revision,'closure',o.closure,'paymentState',payment,'reconcileState',reconcile,'workState',work,'evidenceCount',n,'received',0,'canPersistPayment',false,'manufacturingReleased',false,'acceptNewPayments',false,'designHash',o.snapshot->>'designHash','manifestHash',o.snapshot->>'manifestHash');
end $cfg$;

-- Record only normalized, server-verified evidence receipts; never a browser body.
create function cat_pay_prod_candidate_private.record(p_receipt jsonb) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare o cat_pay_prod_candidate_private.orders%rowtype;r cat_pay_prod_candidate_private.reviews%rowtype;old cat_pay_prod_candidate_private.evidence%rowtype;st jsonb;
begin
 if jsonb_typeof(p_receipt) is distinct from 'object' or octet_length(p_receipt::text)>4096 then raise exception 'invalid_evidence'; end if;
 if (select count(*) from jsonb_object_keys(p_receipt))<>16 or not (p_receipt ?& array['orderId','credentialVersion','policyVersion','reviewId','policyHash','source','digest','classification','merchantTradeNo','amount','method','providerTradeNo','paymentType','paymentDate','canPersistPayment','manufacturingReleased']) then raise exception 'invalid_evidence'; end if;
 perform pg_catalog.pg_advisory_xact_lock(485019,53);
 select * into o from cat_pay_prod_candidate_private.orders where id=(p_receipt->>'orderId')::uuid for update;
 if not found then raise exception 'not_found'; end if;
 select * into strict r from cat_pay_prod_candidate_private.reviews where id=o.review_id;
 if p_receipt->>'reviewId' is distinct from r.id::text or p_receipt->>'credentialVersion' is distinct from r.credential_version::text or p_receipt->>'policyVersion' is distinct from r.policy_version::text or p_receipt->>'policyHash' is distinct from o.policy_hash or p_receipt->>'merchantTradeNo' is distinct from o.trade_no or p_receipt->>'amount' is distinct from o.amount::text or p_receipt->>'method' is distinct from o.method or p_receipt->'canPersistPayment' is distinct from 'false'::jsonb or p_receipt->'manufacturingReleased' is distinct from 'false'::jsonb then raise exception 'evidence_mismatch'; end if;
 if p_receipt->>'classification'='payment_reported' and coalesce(p_receipt->>'paymentType','') !~ ('^'||o.method||'_[A-Za-z0-9_]{1,40}$') then raise exception 'evidence_mismatch'; end if;
 select * into old from cat_pay_prod_candidate_private.evidence where order_id=o.id and source=p_receipt->>'source' and digest=p_receipt->>'digest';
 if found then
  if old.classification is distinct from p_receipt->>'classification' or old.provider_trade is distinct from p_receipt->>'providerTradeNo' or old.payment_type is distinct from p_receipt->>'paymentType' or old.payment_date is distinct from p_receipt->>'paymentDate' then raise exception 'evidence_conflict'; end if;
 else
  if (select count(*) from cat_pay_prod_candidate_private.evidence where order_id=o.id)>=32 then raise exception 'evidence_limit'; end if;
  insert into cat_pay_prod_candidate_private.evidence(order_id,source,digest,classification,provider_trade,payment_type,payment_date) values(o.id,p_receipt->>'source',p_receipt->>'digest',p_receipt->>'classification',p_receipt->>'providerTradeNo',p_receipt->>'paymentType',p_receipt->>'paymentDate');
  update cat_pay_prod_candidate_private.orders set revision=revision+1 where id=o.id;
 end if;
 st:=cat_pay_prod_candidate_private.lifecycle(o.id);
 return jsonb_build_object('classification',case when st->>'paymentState'='matched_evidence_candidate' then 'matched_evidence_candidate' else 'hold' end,'evidenceCount',(st->>'evidenceCount')::int,'received',0,'canPersistPayment',false,'manufacturingReleased',false);
end $cfg$;
revoke all on all functions in schema cat_pay_prod_candidate_private from public,anon,authenticated,service_role;
grant execute on function cat_pay_prod_candidate_private.review(uuid,uuid,uuid,integer,integer),cat_pay_prod_candidate_private.create_order(uuid,uuid,uuid,uuid,text,text,jsonb,jsonb,text,text),cat_pay_prod_candidate_private.bound_context(text),cat_pay_prod_candidate_private.record(jsonb) to service_role;
create function public.cat_pay_prod_candidate_review(p_user uuid,p_session uuid,p_id uuid,p_credential integer,p_policy integer) returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_prod_candidate_private.review(p_user,p_session,p_id,p_credential,p_policy) $cfg$;
create function public.cat_pay_prod_candidate_create(p_user uuid,p_session uuid,p_id uuid,p_review uuid,p_policy_hash text,p_input text,p_snapshot jsonb,p_recipient jsonb,p_merchant text,p_trade text) returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_prod_candidate_private.create_order(p_user,p_session,p_id,p_review,p_policy_hash,p_input,p_snapshot,p_recipient,p_merchant,p_trade) $cfg$;
create function public.cat_pay_prod_candidate_context(p_trade text) returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_prod_candidate_private.bound_context(p_trade) $cfg$;
create function public.cat_pay_prod_candidate_record(p_receipt jsonb) returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_prod_candidate_private.record(p_receipt) $cfg$;
revoke all on function public.cat_pay_prod_candidate_review(uuid,uuid,uuid,integer,integer),public.cat_pay_prod_candidate_create(uuid,uuid,uuid,uuid,text,text,jsonb,jsonb,text,text),public.cat_pay_prod_candidate_context(text),public.cat_pay_prod_candidate_record(jsonb) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_prod_candidate_review(uuid,uuid,uuid,integer,integer),public.cat_pay_prod_candidate_create(uuid,uuid,uuid,uuid,text,text,jsonb,jsonb,text,text),public.cat_pay_prod_candidate_context(text),public.cat_pay_prod_candidate_record(jsonb) to service_role;

-- CFG05-C: reserve every server query, including failed transport. No retry loop.
create table cat_pay_prod_candidate_private.query_attempts(
 id bigint generated always as identity primary key,
 order_id uuid not null references cat_pay_prod_candidate_private.orders(id),
 requested_at timestamptz not null default now()
);
alter table cat_pay_prod_candidate_private.query_attempts enable row level security;
revoke all on cat_pay_prod_candidate_private.query_attempts from public,anon,authenticated,service_role;
create function cat_pay_prod_candidate_private.reserve_query(p_user uuid,p_session uuid,p_trade text) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare o cat_pay_prod_candidate_private.orders%rowtype;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 select * into o from cat_pay_prod_candidate_private.orders where trade_no=p_trade and owner_id=p_user for update;
 if not found then raise exception 'not_found'; end if;
 perform pg_catalog.pg_advisory_xact_lock(485019,52);
 if exists(select 1 from cat_pay_prod_candidate_private.query_attempts where order_id=o.id and requested_at>now()-interval '60 seconds')
 or (select count(*) from cat_pay_prod_candidate_private.query_attempts where order_id=o.id)>=10
 or (select count(*) from cat_pay_prod_candidate_private.query_attempts where requested_at>now()-interval '24 hours')>=100 then raise exception 'query_limit'; end if;
 insert into cat_pay_prod_candidate_private.query_attempts(order_id) values(o.id);
 return cat_pay_prod_candidate_private.bound_context(p_trade);
end $cfg$;
revoke all on function cat_pay_prod_candidate_private.reserve_query(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function cat_pay_prod_candidate_private.reserve_query(uuid,uuid,text) to service_role;
create function public.cat_pay_prod_candidate_reserve_query(p_user uuid,p_session uuid,p_trade text) returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_prod_candidate_private.reserve_query(p_user,p_session,p_trade) $cfg$;
revoke all on function public.cat_pay_prod_candidate_reserve_query(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_prod_candidate_reserve_query(uuid,uuid,text) to service_role;

-- Owner-only read and CAS mutation. Closing is local diagnostic closure only;
-- it never cancels, voids or refunds an external transaction.
create function cat_pay_prod_candidate_private.owner_state(p_user uuid,p_session uuid,p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 perform pg_catalog.pg_advisory_xact_lock(485019,53);
 perform 1 from cat_pay_prod_candidate_private.orders where id=p_id and owner_id=p_user for share;
 if not found then raise exception 'not_found'; end if;
 return cat_pay_prod_candidate_private.lifecycle(p_id);
end $cfg$;
create function cat_pay_prod_candidate_private.apply_lifecycle(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_expected integer,p_kind text,p_design text,p_manifest text) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare o cat_pay_prod_candidate_private.orders%rowtype;prior cat_pay_prod_candidate_private.lifecycle_events%rowtype;st jsonb;expiry_days integer;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 if p_event is null or p_expected is null or p_expected<0 or p_kind is null or p_kind not in ('cancel','expire','review') then raise exception 'invalid_fields'; end if;
 perform pg_catalog.pg_advisory_xact_lock(485019,53);
 select * into o from cat_pay_prod_candidate_private.orders where id=p_id and owner_id=p_user for update;
 if not found then raise exception 'not_found'; end if;
 select * into prior from cat_pay_prod_candidate_private.lifecycle_events where order_id=o.id and event_id=p_event;
 if found then
  if prior.actor<>p_user or prior.expected_revision<>p_expected or prior.kind<>p_kind or prior.design_hash is distinct from p_design or prior.manifest_hash is distinct from p_manifest then raise exception 'request_conflict'; end if;
  return cat_pay_prod_candidate_private.lifecycle(o.id);
 end if;
 if o.revision<>p_expected then raise exception 'revision_conflict'; end if;
 st:=cat_pay_prod_candidate_private.lifecycle(o.id);
 if p_kind='review' then
  if exists(select 1 from cat_pay_prod_candidate_private.financial_events f where f.order_id=o.id and f.kind='refund_request') or st->>'paymentState'<>'matched_evidence_candidate' or st->>'workState'<>'held' or p_design is distinct from o.snapshot->>'designHash' or p_manifest is distinct from o.snapshot->>'manifestHash' then raise exception 'review_conflict'; end if;
 else
  if p_design is not null or p_manifest is not null or o.closure<>'open' or exists(select 1 from cat_pay_prod_candidate_private.evidence where order_id=o.id and classification='payment_reported') then raise exception 'closure_conflict'; end if;
  if p_kind='expire' then
   -- Order creation is not ATM issuance. Production ATM issuance evidence is
   -- not implemented in this disposable ledger; never infer expiry from it.
   raise exception 'expiry_unverified';
  end if;
 end if;
 insert into cat_pay_prod_candidate_private.lifecycle_events(order_id,event_id,kind,actor,expected_revision,revision,design_hash,manifest_hash) values(o.id,p_event,p_kind,p_user,p_expected,p_expected+1,p_design,p_manifest);
 update cat_pay_prod_candidate_private.orders set revision=revision+1,closure=case when p_kind='cancel' then 'cancelled' when p_kind='expire' then 'expired' else closure end where id=o.id;
 return cat_pay_prod_candidate_private.lifecycle(o.id);
end $cfg$;
create function cat_pay_prod_candidate_private.held_work(p_user uuid,p_session uuid,p_id uuid,p_expected integer) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare st jsonb;o cat_pay_prod_candidate_private.orders%rowtype;
begin
 st:=cat_pay_prod_candidate_private.owner_state(p_user,p_session,p_id);
 if st->>'workState'<>'reviewed_preview' or st->>'paymentState'<>'matched_evidence_candidate' or (st->>'revision')::int is distinct from p_expected then raise exception 'review_conflict'; end if;
 select * into strict o from cat_pay_prod_candidate_private.orders where id=p_id;
 return jsonb_build_object('state',st,'snapshot',jsonb_build_object('design',o.snapshot->'design','designHash',o.snapshot->'designHash','manifestHash',o.snapshot->'manifestHash','hardware',o.snapshot->'hardware','quantity',o.snapshot->'quantity','render',o.snapshot->'render','materials',o.snapshot->'materials'));
end $cfg$;
revoke all on function cat_pay_prod_candidate_private.owner_state(uuid,uuid,uuid),cat_pay_prod_candidate_private.apply_lifecycle(uuid,uuid,uuid,uuid,integer,text,text,text),cat_pay_prod_candidate_private.held_work(uuid,uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function cat_pay_prod_candidate_private.owner_state(uuid,uuid,uuid),cat_pay_prod_candidate_private.apply_lifecycle(uuid,uuid,uuid,uuid,integer,text,text,text),cat_pay_prod_candidate_private.held_work(uuid,uuid,uuid,integer) to service_role;
create function public.cat_pay_prod_candidate_state(p_user uuid,p_session uuid,p_id uuid) returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_prod_candidate_private.owner_state(p_user,p_session,p_id) $cfg$;
create function public.cat_pay_prod_candidate_apply(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_expected integer,p_kind text,p_design text,p_manifest text) returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_prod_candidate_private.apply_lifecycle(p_user,p_session,p_id,p_event,p_expected,p_kind,p_design,p_manifest) $cfg$;
create function public.cat_pay_prod_candidate_work(p_user uuid,p_session uuid,p_id uuid,p_expected integer) returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_prod_candidate_private.held_work(p_user,p_session,p_id,p_expected) $cfg$;
revoke all on function public.cat_pay_prod_candidate_state(uuid,uuid,uuid),public.cat_pay_prod_candidate_apply(uuid,uuid,uuid,uuid,integer,text,text,text),public.cat_pay_prod_candidate_work(uuid,uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_prod_candidate_state(uuid,uuid,uuid),public.cat_pay_prod_candidate_apply(uuid,uuid,uuid,uuid,integer,text,text,text),public.cat_pay_prod_candidate_work(uuid,uuid,uuid,integer) to service_role;



-- CFG05-E2: isolated member/guest checkout authority. No real recipient or payment.
-- Guest capability is a server HMAC of random token + order ID; no raw token stored.
create table cat_pay_prod_candidate_private.customer_bindings(
 order_id uuid primary key references cat_pay_prod_candidate_private.orders(id),
 member_id uuid,
 guest_hash text,
 check((member_id is not null and guest_hash is null) or (member_id is null and guest_hash is not null and guest_hash ~ '^[a-f0-9]{64}$'))
);
alter table cat_pay_prod_candidate_private.customer_bindings enable row level security;
revoke all on cat_pay_prod_candidate_private.customer_bindings from public,anon,authenticated,service_role;
create index prod_candidate_customer_member on cat_pay_prod_candidate_private.customer_bindings(member_id);
create function cat_pay_prod_candidate_private.customer_actor(p_role text,p_user uuid,p_session uuid,p_guest text,p_id uuid) returns void
language plpgsql security definer set search_path='' as $cfg$
begin
 if p_role is null or p_role not in ('member','guest') then raise exception 'forbidden'; end if;
 perform cat_pay_tx_private.actor(p_role,p_user,p_session);
 if p_role='member' and p_guest is not null then raise exception 'forbidden'; end if;
 if p_role='guest' and ((p_id is not null and (p_guest is null or p_guest !~ '^[a-f0-9]{64}$')) or (p_id is null and p_guest is not null)) then raise exception 'forbidden'; end if;
end $cfg$;
create function cat_pay_prod_candidate_private.customer_access(p_id uuid,p_role text,p_user uuid,p_guest text) returns void
language plpgsql security definer set search_path='' as $cfg$
begin
 perform 1 from cat_pay_prod_candidate_private.customer_bindings b where b.order_id=p_id and
 ((p_role='member' and b.member_id=p_user) or (p_role='guest' and b.member_id is null and b.guest_hash=p_guest));
 if not found then raise exception 'not_found'; end if;
end $cfg$;
-- Quote context never sent directly to browser. Existing order gets exact historical
-- review and palette even after rotation; only new orders use current reviewed pin.
create function cat_pay_prod_candidate_private.customer_context(p_role text,p_user uuid,p_session uuid,p_guest text,p_id uuid,p_palette uuid) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare r cat_pay_prod_candidate_private.reviews%rowtype;o cat_pay_prod_candidate_private.orders%rowtype;p cat_pay_cfg_private.profiles%rowtype;v record;d jsonb;e jsonb;
begin
 perform cat_pay_prod_candidate_private.customer_actor(p_role,p_user,p_session,p_guest,p_id);
 select * into o from cat_pay_prod_candidate_private.orders where id=p_id;
 if found then
  perform cat_pay_prod_candidate_private.customer_access(p_id,p_role,p_user,p_guest);
  if p_palette is distinct from (o.snapshot->'materials'->>'paletteVersion')::uuid then raise exception 'request_conflict'; end if;
  select * into strict r from cat_pay_prod_candidate_private.reviews where id=o.review_id;
 else
  select * into p from cat_pay_cfg_private.profiles where mode='production' for share;
  select rr.* into r from cat_pay_prod_candidate_private.reviews rr join public.studio_members m on m.user_id=rr.owner_id and m.active and m.role='owner'
  where rr.credential_version=p.credential_version and rr.policy_version=p.policy_version order by rr.created_at desc,rr.id desc limit 1;
  if not found then raise exception 'production_review_required'; end if;
  perform 1 from public.studio_config where singleton and active_version=p_palette for share;
  if not found then raise exception 'palette_mismatch'; end if;
 end if;
 select id,palette,geometry into v from public.studio_palette_versions where id=p_palette;
 if not found then raise exception 'palette_mismatch'; end if;
 select policy into d from cat_pay_cfg_private.policies where mode='production' and version=r.policy_version;
 select s.decrypted_secret::jsonb into e from cat_pay_cfg_private.credentials c join vault.decrypted_secrets s on s.id=c.vault_id where c.mode='production' and c.version=r.credential_version;
 if e is null or not cat_pay_cfg_private.valid_policy(d) then raise exception 'policy_unavailable'; end if;
 return jsonb_build_object('review',jsonb_build_object('reviewId',r.id,'mode','production','credentialVersion',r.credential_version,'policyVersion',r.policy_version,'policy',d,'reviewed',true),'trustedPalette',jsonb_build_object('id',v.id,'palette',v.palette,'geometry',v.geometry),'credentialRow',jsonb_build_object('mode','production','version',r.credential_version,'envelope',e));
end $cfg$;
create function cat_pay_prod_candidate_private.customer_projection(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare st jsonb;o cat_pay_prod_candidate_private.orders%rowtype;
begin
 select * into strict o from cat_pay_prod_candidate_private.orders where id=p_id;
 st:=cat_pay_prod_candidate_private.lifecycle(p_id);
 return jsonb_build_object('id',o.id,'mode','production-candidate','total',o.amount,'quantity',(o.snapshot->>'quantity')::int,'payment',o.method,'pricing',o.snapshot->'pricing','revision',o.revision,'paymentState',st->>'paymentState','testOnly',true,'externalPayments',false,'manufacturingReleased',false);
end $cfg$;
create function cat_pay_prod_candidate_private.customer_create(p_role text,p_user uuid,p_session uuid,p_guest text,p_id uuid,p_review uuid,p_policy_hash text,p_input text,p_snapshot jsonb,p_recipient jsonb,p_merchant text,p_trade text) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare r cat_pay_prod_candidate_private.reviews%rowtype;existing boolean;
begin
 if p_id is null then raise exception 'invalid_fields'; end if;
 perform cat_pay_prod_candidate_private.customer_actor(p_role,p_user,p_session,p_guest,p_id);
 perform pg_catalog.pg_advisory_xact_lock(485019,51);
 select * into r from cat_pay_prod_candidate_private.reviews where id=p_review;
 if not found then raise exception 'production_review_required'; end if;
 existing:=exists(select 1 from cat_pay_prod_candidate_private.orders where id=p_id);
 if existing then
  perform cat_pay_prod_candidate_private.customer_access(p_id,p_role,p_user,p_guest);
 else
  perform 1 from public.studio_members where user_id=r.owner_id and role='owner' and active for share;
  if not found then raise exception 'production_review_required'; end if;
  perform 1 from public.studio_config where singleton and active_version=(p_snapshot->'materials'->>'paletteVersion')::uuid for share;
  if not found then raise exception 'palette_mismatch'; end if;
  if (select count(*) from cat_pay_prod_candidate_private.customer_bindings)>=100 or (p_role='member' and (select count(*) from cat_pay_prod_candidate_private.customer_bindings where member_id=p_user)>=20) then raise exception 'order_limit'; end if;
 end if;
 perform cat_pay_prod_candidate_private.create_order_core(r.owner_id,p_id,p_review,p_policy_hash,p_input,p_snapshot,p_recipient,p_merchant,p_trade);
 if not existing then insert into cat_pay_prod_candidate_private.customer_bindings values(p_id,case when p_role='member' then p_user else null end,case when p_role='guest' then p_guest else null end); end if;
 return cat_pay_prod_candidate_private.customer_projection(p_id);
end $cfg$;
create function cat_pay_prod_candidate_private.customer_detail(p_role text,p_user uuid,p_session uuid,p_guest text,p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
begin
 if p_id is null then raise exception 'not_found'; end if;
 perform cat_pay_prod_candidate_private.customer_actor(p_role,p_user,p_session,p_guest,p_id);
 perform pg_catalog.pg_advisory_xact_lock(485019,53);
 perform cat_pay_prod_candidate_private.customer_access(p_id,p_role,p_user,p_guest);
 perform 1 from cat_pay_prod_candidate_private.orders where id=p_id for share;
 return cat_pay_prod_candidate_private.customer_projection(p_id);
end $cfg$;
revoke all on function cat_pay_prod_candidate_private.customer_actor(text,uuid,uuid,text,uuid),cat_pay_prod_candidate_private.customer_access(uuid,text,uuid,text),cat_pay_prod_candidate_private.customer_context(text,uuid,uuid,text,uuid,uuid),cat_pay_prod_candidate_private.customer_projection(uuid),cat_pay_prod_candidate_private.customer_create(text,uuid,uuid,text,uuid,uuid,text,text,jsonb,jsonb,text,text),cat_pay_prod_candidate_private.customer_detail(text,uuid,uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function cat_pay_prod_candidate_private.customer_context(text,uuid,uuid,text,uuid,uuid),cat_pay_prod_candidate_private.customer_create(text,uuid,uuid,text,uuid,uuid,text,text,jsonb,jsonb,text,text),cat_pay_prod_candidate_private.customer_detail(text,uuid,uuid,text,uuid) to service_role;
create function public.cat_pay_prod_candidate_customer_context(p_role text,p_user uuid,p_session uuid,p_guest text,p_id uuid,p_palette uuid) returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_prod_candidate_private.customer_context(p_role,p_user,p_session,p_guest,p_id,p_palette) $cfg$;
create function public.cat_pay_prod_candidate_customer_create(p_role text,p_user uuid,p_session uuid,p_guest text,p_id uuid,p_review uuid,p_policy_hash text,p_input text,p_snapshot jsonb,p_recipient jsonb,p_merchant text,p_trade text) returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_prod_candidate_private.customer_create(p_role,p_user,p_session,p_guest,p_id,p_review,p_policy_hash,p_input,p_snapshot,p_recipient,p_merchant,p_trade) $cfg$;
create function public.cat_pay_prod_candidate_customer_detail(p_role text,p_user uuid,p_session uuid,p_guest text,p_id uuid) returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_prod_candidate_private.customer_detail(p_role,p_user,p_session,p_guest,p_id) $cfg$;
revoke all on function public.cat_pay_prod_candidate_customer_context(text,uuid,uuid,text,uuid,uuid),public.cat_pay_prod_candidate_customer_create(text,uuid,uuid,text,uuid,uuid,text,text,jsonb,jsonb,text,text),public.cat_pay_prod_candidate_customer_detail(text,uuid,uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_prod_candidate_customer_context(text,uuid,uuid,text,uuid,uuid),public.cat_pay_prod_candidate_customer_create(text,uuid,uuid,text,uuid,uuid,text,text,jsonb,jsonb,text,text),public.cat_pay_prod_candidate_customer_detail(text,uuid,uuid,text,uuid) to service_role;


-- CFG05-E2B: bounded member list and single-use guest-to-member claim.
create function cat_pay_prod_candidate_private.customer_list(p_user uuid,p_session uuid) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare result jsonb;
begin
 perform cat_pay_prod_candidate_private.customer_actor('member',p_user,p_session,null,null);
 perform pg_catalog.pg_advisory_xact_lock(485019,53);
 select coalesce(jsonb_agg(cat_pay_prod_candidate_private.customer_projection(x.id) order by x.created_at desc,x.id desc),'[]'::jsonb) into result
 from (select o.id,o.created_at from cat_pay_prod_candidate_private.orders o join cat_pay_prod_candidate_private.customer_bindings b on b.order_id=o.id where b.member_id=p_user order by o.created_at desc,o.id desc limit 20) x;
 return result;
end $cfg$;
create function cat_pay_prod_candidate_private.customer_claim(p_user uuid,p_session uuid,p_id uuid,p_guest text) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare b cat_pay_prod_candidate_private.customer_bindings%rowtype;
begin
 perform cat_pay_prod_candidate_private.customer_actor('member',p_user,p_session,null,null);
 if p_id is null or p_guest is null or p_guest !~ '^[a-f0-9]{64}$' then raise exception 'not_found'; end if;
 perform pg_catalog.pg_advisory_xact_lock(485019,51);
 perform pg_catalog.pg_advisory_xact_lock(485019,53);
 select * into b from cat_pay_prod_candidate_private.customer_bindings where order_id=p_id for update;
 if not found then raise exception 'not_found'; end if;
 if b.member_id=p_user then return cat_pay_prod_candidate_private.customer_projection(p_id); end if;
 if b.member_id is not null or b.guest_hash is distinct from p_guest then raise exception 'not_found'; end if;
 if (select count(*) from cat_pay_prod_candidate_private.customer_bindings where member_id=p_user)>=20 then raise exception 'order_limit'; end if;
 update cat_pay_prod_candidate_private.customer_bindings set member_id=p_user,guest_hash=null where order_id=p_id;
 return cat_pay_prod_candidate_private.customer_projection(p_id);
end $cfg$;
revoke all on function cat_pay_prod_candidate_private.customer_list(uuid,uuid),cat_pay_prod_candidate_private.customer_claim(uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function cat_pay_prod_candidate_private.customer_list(uuid,uuid),cat_pay_prod_candidate_private.customer_claim(uuid,uuid,uuid,text) to service_role;
create function public.cat_pay_prod_candidate_customer_list(p_user uuid,p_session uuid) returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_prod_candidate_private.customer_list(p_user,p_session) $cfg$;
create function public.cat_pay_prod_candidate_customer_claim(p_user uuid,p_session uuid,p_id uuid,p_guest text) returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_prod_candidate_private.customer_claim(p_user,p_session,p_id,p_guest) $cfg$;
revoke all on function public.cat_pay_prod_candidate_customer_list(uuid,uuid),public.cat_pay_prod_candidate_customer_claim(uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_prod_candidate_customer_list(uuid,uuid),public.cat_pay_prod_candidate_customer_claim(uuid,uuid,uuid,text) to service_role;


-- CFG05-F1: isolated financial authority rehearsal. Never a live accounting ledger.
-- Real received remains zero; amounts below are explicitly synthetic.
create table cat_pay_prod_candidate_private.financial_events(
 order_id uuid not null references cat_pay_prod_candidate_private.orders(id),
 event_id uuid not null,
 finance_revision integer not null check(finance_revision between 1 and 100),
 evidence_revision integer not null check(evidence_revision between 0 and 1000),
 actor_role text not null check(actor_role in ('owner','member','guest','fixture')),
 actor_id uuid,
 kind text not null check(kind in ('record_payment','authorize_work','refund_request','refund_approve','refund_confirm')),
 synthetic_amount integer not null check(synthetic_amount between 0 and 1000000),
 merchant_id text,
 provider_trade text,
 refund_ref text,
 notice_digest text,
 query_digest text,
 created_at timestamptz not null default now(),
 primary key(order_id,event_id),unique(order_id,finance_revision),
 check((actor_role in ('owner','member') and actor_id is not null) or (actor_role in ('guest','fixture') and actor_id is null)),
 check((kind='record_payment' and synthetic_amount>0 and merchant_id is not null and merchant_id ~ '^[0-9]{1,10}$' and provider_trade is not null and provider_trade ~ '^[0-9]{1,20}$' and notice_digest is not null and notice_digest ~ '^[a-f0-9]{64}$' and query_digest is not null and query_digest ~ '^[a-f0-9]{64}$') or (kind<>'record_payment' and merchant_id is null and provider_trade is null and notice_digest is null and query_digest is null)),
 check((kind='refund_confirm' and refund_ref is not null and refund_ref ~ '^SIM-REFUND-[A-Z0-9-]{4,80}$') or (kind<>'refund_confirm' and refund_ref is null)),
 check((kind='authorize_work' and synthetic_amount=0) or (kind<>'authorize_work' and synthetic_amount>0))
);
alter table cat_pay_prod_candidate_private.financial_events enable row level security;
revoke all on cat_pay_prod_candidate_private.financial_events from public,anon,authenticated,service_role;
create unique index prod_financial_payment_ref on cat_pay_prod_candidate_private.financial_events(merchant_id,provider_trade) where kind='record_payment';
create unique index prod_financial_refund_ref on cat_pay_prod_candidate_private.financial_events(refund_ref) where kind='refund_confirm';
create unique index prod_financial_one_event on cat_pay_prod_candidate_private.financial_events(order_id,kind) where kind<>'authorize_work';
create function cat_pay_prod_candidate_private.finance_projection(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare o cat_pay_prod_candidate_private.orders%rowtype; st jsonb;rev integer;credited integer;refunded integer;refund_state text;work_state text;
begin
 select * into strict o from cat_pay_prod_candidate_private.orders where id=p_id;
 st:=cat_pay_prod_candidate_private.lifecycle(p_id);
 select coalesce(max(finance_revision),0),coalesce(sum(synthetic_amount) filter(where kind='record_payment'),0),coalesce(sum(synthetic_amount) filter(where kind='refund_confirm'),0)
 into rev,credited,refunded from cat_pay_prod_candidate_private.financial_events where order_id=p_id;
 if credited not in (0,o.amount) or refunded not in (0,credited) then raise exception 'finance_invariant'; end if;
 refund_state:=case when exists(select 1 from cat_pay_prod_candidate_private.financial_events where order_id=p_id and kind='refund_confirm') then 'confirmed_fixture'
 when exists(select 1 from cat_pay_prod_candidate_private.financial_events where order_id=p_id and kind='refund_approve') then 'approved_held'
 when exists(select 1 from cat_pay_prod_candidate_private.financial_events where order_id=p_id and kind='refund_request') then 'requested' else 'none' end;
 work_state:='held';
 if credited=o.amount and refunded=0 and refund_state='none' and st->>'paymentState'='matched_evidence_candidate' and st->>'reconcileState'='matched_candidate' and st->>'workState'='reviewed_preview'
 and exists(select 1 from cat_pay_prod_candidate_private.financial_events where order_id=p_id and kind='authorize_work' and finance_revision=rev and evidence_revision=o.revision) then work_state:='authorized_fixture';end if;
 return jsonb_build_object('orderId',p_id,'evidenceRevision',o.revision,'financeRevision',rev,'total',o.amount,'syntheticReceived',credited,'syntheticRefunded',refunded,'syntheticBalance',credited-refunded,'refundState',refund_state,'workAuthorization',work_state,'reconcileState',st->>'reconcileState','paymentState',st->>'paymentState','testOnly',true,'received',0,'refunded',0,'externalPayments',false,'manufacturingReleased',false,'acceptNewPayments',false);
end $cfg$;
create function cat_pay_prod_candidate_private.finance_read(p_user uuid,p_session uuid,p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 perform pg_catalog.pg_advisory_xact_lock(485019,53);
 perform 1 from cat_pay_prod_candidate_private.orders where id=p_id and owner_id=p_user for share;
 if not found then raise exception 'not_found';end if;
 return cat_pay_prod_candidate_private.finance_projection(p_id);
end $cfg$;
create function cat_pay_prod_candidate_private.finance_apply(p_role text,p_user uuid,p_session uuid,p_guest text,p_id uuid,p_event uuid,p_expected integer,p_evidence integer,p_kind text,p_ref text) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare o cat_pay_prod_candidate_private.orders%rowtype;prior cat_pay_prod_candidate_private.financial_events%rowtype;st jsonb;f jsonb;amount integer;ref text;nd text;qd text;
begin
 if p_id is null or p_event is null or p_expected is null or p_expected<0 or p_evidence is null or p_evidence<0 or p_kind is null then raise exception 'invalid_fields';end if;
 if p_role='owner' then
  if p_guest is not null or p_kind not in ('record_payment','authorize_work','refund_approve') or p_ref is not null then raise exception 'forbidden';end if;
  perform cat_pay_cfg_private.owner_check(p_user,p_session,true);
 elsif p_role in ('member','guest') then
  if p_kind<>'refund_request' or p_ref is not null then raise exception 'forbidden';end if;
  perform cat_pay_prod_candidate_private.customer_actor(p_role,p_user,p_session,p_guest,p_id);
 elsif p_role='fixture' then
  -- Only the disposable SQL guard and trusted test adapter can reach this branch.
  if p_user is not null or p_session is not null or p_guest is not null or p_kind<>'refund_confirm' or p_ref is null or p_ref !~ '^SIM-REFUND-[A-Z0-9-]{4,80}$' then raise exception 'forbidden';end if;
 else raise exception 'forbidden';end if;
 perform pg_catalog.pg_advisory_xact_lock(485019,53);
 select * into o from cat_pay_prod_candidate_private.orders where id=p_id for update;
 if not found or (p_role='owner' and o.owner_id<>p_user) then raise exception 'not_found';end if;
 if p_role in ('member','guest') then perform cat_pay_prod_candidate_private.customer_access(p_id,p_role,p_user,p_guest);end if;
 select * into prior from cat_pay_prod_candidate_private.financial_events where order_id=p_id and event_id=p_event;
 if found then
  if prior.actor_role<>p_role or prior.actor_id is distinct from p_user or prior.kind<>p_kind or prior.finance_revision<>p_expected+1 or prior.evidence_revision<>p_evidence or prior.refund_ref is distinct from p_ref then raise exception 'request_conflict';end if;
  return cat_pay_prod_candidate_private.finance_projection(p_id);
 end if;
 f:=cat_pay_prod_candidate_private.finance_projection(p_id);st:=cat_pay_prod_candidate_private.lifecycle(p_id);
 if (f->>'financeRevision')::int<>p_expected or o.revision<>p_evidence then raise exception 'revision_conflict';end if;
 if p_expected>=100 then raise exception 'finance_limit';end if;
 amount:=o.amount;
 case p_kind
 when 'record_payment' then
  if (f->>'syntheticReceived')::int<>0 or st->>'reconcileState'<>'matched_candidate' or st->>'paymentState' not in ('matched_evidence_candidate','late_evidence') then raise exception 'finance_conflict';end if;
  select n.provider_trade,n.digest,q.digest into ref,nd,qd
  from cat_pay_prod_candidate_private.evidence n join cat_pay_prod_candidate_private.evidence q on q.order_id=n.order_id and q.provider_trade=n.provider_trade and q.payment_date=n.payment_date and q.payment_type=n.payment_type
  where n.order_id=p_id and n.source='return_url' and q.source='query_response' and n.classification='payment_reported' and q.classification='payment_reported' order by q.ordinal desc,n.ordinal desc limit 1;
  if ref is null then raise exception 'finance_conflict';end if;
 when 'authorize_work' then
  if (f->>'syntheticReceived')::int<>o.amount or f->>'refundState'<>'none' or f->>'workAuthorization'<>'held' or st->>'paymentState'<>'matched_evidence_candidate' or st->>'reconcileState'<>'matched_candidate' or st->>'workState'<>'reviewed_preview' then raise exception 'finance_conflict';end if;
  amount:=0;
 when 'refund_request' then
  if (f->>'syntheticBalance')::int<>o.amount or f->>'refundState'<>'none' then raise exception 'finance_conflict';end if;
 when 'refund_approve' then
  if (f->>'syntheticBalance')::int<>o.amount or f->>'refundState'<>'requested' or st->>'reconcileState'<>'matched_candidate' then raise exception 'finance_conflict';end if;
 when 'refund_confirm' then
  if (f->>'syntheticBalance')::int<>o.amount or f->>'refundState'<>'approved_held' or st->>'reconcileState'<>'matched_candidate' then raise exception 'finance_conflict';end if;
 else raise exception 'forbidden';end case;
 insert into cat_pay_prod_candidate_private.financial_events(order_id,event_id,finance_revision,evidence_revision,actor_role,actor_id,kind,synthetic_amount,merchant_id,provider_trade,refund_ref,notice_digest,query_digest)
 values(p_id,p_event,p_expected+1,p_evidence,p_role,p_user,p_kind,amount,case when p_kind='record_payment' then o.merchant_id else null end,ref,p_ref,nd,qd);
 return cat_pay_prod_candidate_private.finance_projection(p_id);
end $cfg$;
revoke all on function cat_pay_prod_candidate_private.finance_projection(uuid),cat_pay_prod_candidate_private.finance_read(uuid,uuid,uuid),cat_pay_prod_candidate_private.finance_apply(text,uuid,uuid,text,uuid,uuid,integer,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function cat_pay_prod_candidate_private.finance_read(uuid,uuid,uuid),cat_pay_prod_candidate_private.finance_apply(text,uuid,uuid,text,uuid,uuid,integer,integer,text,text) to service_role;
create function public.cat_pay_prod_candidate_finance_read(p_user uuid,p_session uuid,p_id uuid) returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_prod_candidate_private.finance_read(p_user,p_session,p_id) $cfg$;
create function public.cat_pay_prod_candidate_finance_apply(p_role text,p_user uuid,p_session uuid,p_guest text,p_id uuid,p_event uuid,p_expected integer,p_evidence integer,p_kind text,p_ref text) returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_prod_candidate_private.finance_apply(p_role,p_user,p_session,p_guest,p_id,p_event,p_expected,p_evidence,p_kind,p_ref) $cfg$;
revoke all on function public.cat_pay_prod_candidate_finance_read(uuid,uuid,uuid),public.cat_pay_prod_candidate_finance_apply(text,uuid,uuid,text,uuid,uuid,integer,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_prod_candidate_finance_read(uuid,uuid,uuid),public.cat_pay_prod_candidate_finance_apply(text,uuid,uuid,text,uuid,uuid,integer,integer,text,text) to service_role;


-- CFG05-F2: explicit disposable release rehearsal. Cannot activate real payments.
-- The readiness bundle is synthetic proof only, never evidence of live acceptance.
create table cat_pay_prod_candidate_private.release_events(
 revision integer primary key check(revision between 1 and 1000),
 event_id uuid not null unique,
 expected_revision integer not null check(expected_revision between 0 and 1000),
 actor_id uuid not null,
 kind text not null check(kind in ('prepare','arm','pause')),
 review_id uuid references cat_pay_prod_candidate_private.reviews(id),
 proof jsonb,
 proof_hash text,
 expires_at timestamptz,
 created_at timestamptz not null default now(),
 check((kind='pause' and review_id is null and proof is null and proof_hash is null and expires_at is null) or
 (kind in ('prepare','arm') and review_id is not null and proof is not null and proof_hash is not null and proof_hash ~ '^[a-f0-9]{64}$' and expires_at is not null))
);
create table cat_pay_prod_candidate_private.form_reservations(
 order_id uuid primary key references cat_pay_prod_candidate_private.orders(id),
 gate_revision integer not null references cat_pay_prod_candidate_private.release_events(revision),
 event_id uuid not null unique,
 actor_id uuid not null,
 created_at timestamptz not null default now()
);
alter table cat_pay_prod_candidate_private.release_events enable row level security;
alter table cat_pay_prod_candidate_private.form_reservations enable row level security;
revoke all on cat_pay_prod_candidate_private.release_events,cat_pay_prod_candidate_private.form_reservations from public,anon,authenticated,service_role;
create function cat_pay_prod_candidate_private.release_proof_valid(p jsonb) returns boolean
language plpgsql immutable set search_path='' as $cfg$
declare k text;
begin
 if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>2048 or (select count(*) from jsonb_object_keys(p))<>9 or p->>'scope' is distinct from 'disposable' then return false;end if;
 foreach k in array array['code','stage','backup','recovery','commercial','privacy','refund','runtime'] loop
  if coalesce(p->>k,'') !~ '^[a-f0-9]{64}$' then return false;end if;
 end loop;
 return true;
end $cfg$;
create function cat_pay_prod_candidate_private.release_current(p_review uuid,p_owner uuid) returns boolean
language sql stable security definer set search_path='' as $cfg$
 select exists(select 1 from cat_pay_prod_candidate_private.reviews r
 join cat_pay_cfg_private.profiles p on p.mode='production' and p.credential_version=r.credential_version and p.policy_version=r.policy_version
 join public.studio_members m on m.user_id=r.owner_id and m.role='owner' and m.active
 where r.id=p_review and r.owner_id=p_owner)
$cfg$;
create function cat_pay_prod_candidate_private.release_projection() returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare e cat_pay_prod_candidate_private.release_events%rowtype;state text;armed boolean;
begin
 select * into e from cat_pay_prod_candidate_private.release_events order by revision desc limit 1;
 state:=case when not found or e.kind='pause' then 'paused'
 when e.expires_at<=clock_timestamp() or not cat_pay_prod_candidate_private.release_current(e.review_id,e.actor_id) then 'stale'
 when e.kind='arm' then 'armed_fixture' else 'prepared_fixture' end;
 armed:=state='armed_fixture';
 return jsonb_build_object('revision',coalesce(e.revision,0),'state',state,'reviewId',e.review_id,'proofHash',e.proof_hash,'expiresAt',e.expires_at,
 'fixtureDispatchAllowed',armed,'testOnly',true,'acceptNewPayments',false,'externalPayments',false,'manufacturingReleased',false);
end $cfg$;
create function cat_pay_prod_candidate_private.release_read(p_user uuid,p_session uuid) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 perform pg_catalog.pg_advisory_xact_lock(485019,51);
 return cat_pay_prod_candidate_private.release_projection();
end $cfg$;
create function cat_pay_prod_candidate_private.release_apply(p_user uuid,p_session uuid,p_event uuid,p_expected integer,p_kind text,p_review uuid,p_proof jsonb,p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare cur cat_pay_prod_candidate_private.release_events%rowtype;old cat_pay_prod_candidate_private.release_events%rowtype;
begin
 if p_event is null or p_expected is null or p_expected<0 or p_kind is null or p_kind not in ('prepare','arm','pause') then raise exception 'invalid_fields';end if;
 -- Stopping new dispatch needs a valid Owner session, not a new password login.
 perform cat_pay_cfg_private.owner_check(p_user,p_session,p_kind<>'pause');
 if p_kind='pause' then
  if p_review is not null or p_proof is not null or p_hash is not null then raise exception 'invalid_fields';end if;
 elsif p_review is null or not cat_pay_prod_candidate_private.release_proof_valid(p_proof) or p_hash is null or p_hash !~ '^[a-f0-9]{64}$' then raise exception 'readiness_required';end if;
 perform pg_catalog.pg_advisory_xact_lock(485019,51);
 select * into old from cat_pay_prod_candidate_private.release_events where event_id=p_event;
 if found then
  if old.actor_id<>p_user or old.expected_revision<>p_expected or old.kind<>p_kind or old.review_id is distinct from p_review or old.proof is distinct from p_proof or old.proof_hash is distinct from p_hash then raise exception 'request_conflict';end if;
  return cat_pay_prod_candidate_private.release_projection();
 end if;
 select * into cur from cat_pay_prod_candidate_private.release_events order by revision desc limit 1;
 -- Pause supersedes an older screen revision; prepare/arm always require exact CAS.
 if p_kind='pause' then
  if p_expected>coalesce(cur.revision,0) then raise exception 'revision_conflict';end if;
  if coalesce(cur.revision,0)>=1000 then
   if cur.kind='pause' then return cat_pay_prod_candidate_private.release_projection();end if;
   raise exception 'release_limit';
  end if;
 else
  if coalesce(cur.revision,0)<>p_expected then raise exception 'revision_conflict';end if;
  if coalesce(cur.revision,0)>=999 then raise exception 'release_limit';end if;
 end if;
 if p_kind<>'pause' then
  perform 1 from cat_pay_cfg_private.profiles where mode='production' for share;
  if not cat_pay_prod_candidate_private.release_current(p_review,p_user) then raise exception 'readiness_required';end if;
 end if;
 if p_kind='arm' and (cur.kind is distinct from 'prepare' or cur.review_id is distinct from p_review or cur.proof is distinct from p_proof or cur.proof_hash is distinct from p_hash or cur.actor_id is distinct from p_user or cur.expires_at<=clock_timestamp()) then raise exception 'readiness_required';end if;
 insert into cat_pay_prod_candidate_private.release_events(revision,event_id,expected_revision,actor_id,kind,review_id,proof,proof_hash,expires_at)
 values(coalesce(cur.revision,0)+1,p_event,p_expected,p_user,p_kind,p_review,p_proof,p_hash,case when p_kind='prepare' then clock_timestamp()+interval '30 minutes' when p_kind='arm' then cur.expires_at else null end);
 return cat_pay_prod_candidate_private.release_projection();
end $cfg$;
-- Reserve one non-dispatchable form rehearsal for an existing order. Never issue
-- a second form for an ambiguous response; callback/query authority is independent.
create function cat_pay_prod_candidate_private.release_reserve(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_expected integer) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare o cat_pay_prod_candidate_private.orders%rowtype;g jsonb;prior cat_pay_prod_candidate_private.form_reservations%rowtype;r cat_pay_prod_candidate_private.reviews%rowtype;p jsonb;st jsonb;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,true);
 if p_id is null or p_event is null or p_expected is null then raise exception 'invalid_fields';end if;
 perform pg_catalog.pg_advisory_xact_lock(485019,51);
 perform pg_catalog.pg_advisory_xact_lock(485019,53);
 select * into o from cat_pay_prod_candidate_private.orders where id=p_id and owner_id=p_user for update;
 if not found then raise exception 'not_found';end if;
 select * into prior from cat_pay_prod_candidate_private.form_reservations where order_id=p_id;
 if found then raise exception 'form_already_reserved';end if;
 perform 1 from cat_pay_cfg_private.profiles where mode='production' for share;
 g:=cat_pay_prod_candidate_private.release_projection();st:=cat_pay_prod_candidate_private.lifecycle(p_id);
 if g->>'state'<>'armed_fixture' or (g->>'revision')::int<>p_expected or g->>'reviewId' is distinct from o.review_id::text or o.closure<>'open' or (st->>'evidenceCount')::int<>0 or st->>'paymentState'<>'pending' then raise exception 'release_closed';end if;
 select * into strict r from cat_pay_prod_candidate_private.reviews where id=o.review_id;
 select policy into p from cat_pay_cfg_private.policies where mode='production' and version=r.policy_version;
 insert into cat_pay_prod_candidate_private.form_reservations values(p_id,p_expected,p_event,p_user,clock_timestamp());
 return jsonb_build_object('attempt',cat_pay_prod_candidate_private.project(p_id),'gateRevision',p_expected,'eventId',p_event,'tradeDate',to_char(clock_timestamp() at time zone 'Asia/Taipei','YYYY/MM/DD HH24:MI:SS'),'atmExpiryDays',(p->>'atmExpiryDays')::int,'testOnly',true,'externalPayments',false,'acceptNewPayments',false);
end $cfg$;
revoke all on function cat_pay_prod_candidate_private.release_proof_valid(jsonb),cat_pay_prod_candidate_private.release_current(uuid,uuid),cat_pay_prod_candidate_private.release_projection(),cat_pay_prod_candidate_private.release_read(uuid,uuid),cat_pay_prod_candidate_private.release_apply(uuid,uuid,uuid,integer,text,uuid,jsonb,text),cat_pay_prod_candidate_private.release_reserve(uuid,uuid,uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function cat_pay_prod_candidate_private.release_read(uuid,uuid),cat_pay_prod_candidate_private.release_apply(uuid,uuid,uuid,integer,text,uuid,jsonb,text),cat_pay_prod_candidate_private.release_reserve(uuid,uuid,uuid,uuid,integer) to service_role;
create function public.cat_pay_prod_candidate_release_read(p_user uuid,p_session uuid) returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_prod_candidate_private.release_read(p_user,p_session) $cfg$;
create function public.cat_pay_prod_candidate_release_apply(p_user uuid,p_session uuid,p_event uuid,p_expected integer,p_kind text,p_review uuid,p_proof jsonb,p_hash text) returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_prod_candidate_private.release_apply(p_user,p_session,p_event,p_expected,p_kind,p_review,p_proof,p_hash) $cfg$;
create function public.cat_pay_prod_candidate_release_reserve(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_expected integer) returns jsonb language sql security invoker set search_path='' as $cfg$ select cat_pay_prod_candidate_private.release_reserve(p_user,p_session,p_id,p_event,p_expected) $cfg$;
revoke all on function public.cat_pay_prod_candidate_release_read(uuid,uuid),public.cat_pay_prod_candidate_release_apply(uuid,uuid,uuid,integer,text,uuid,jsonb,text),public.cat_pay_prod_candidate_release_reserve(uuid,uuid,uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_prod_candidate_release_read(uuid,uuid),public.cat_pay_prod_candidate_release_apply(uuid,uuid,uuid,integer,text,uuid,jsonb,text),public.cat_pay_prod_candidate_release_reserve(uuid,uuid,uuid,uuid,integer) to service_role;

notify pgrst,'reload schema';
commit;
