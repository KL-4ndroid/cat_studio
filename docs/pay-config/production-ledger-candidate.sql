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
create function cat_pay_prod_candidate_private.create_order(p_user uuid,p_session uuid,p_id uuid,p_review uuid,p_policy_hash text,p_input text,p_snapshot jsonb,p_recipient jsonb,p_merchant text,p_trade text) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare p cat_pay_cfg_private.profiles%rowtype;r cat_pay_prod_candidate_private.reviews%rowtype;o cat_pay_prod_candidate_private.orders%rowtype;d jsonb;q integer;subtotal integer;shipping integer;total integer;pv uuid;v record;actual jsonb;provided jsonb;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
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
 check((kind='review' and design_hash is not null and manifest_hash is not null and design_hash ~ '^[a-f0-9]{64}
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
  if st->>'paymentState'<>'matched_evidence_candidate' or st->>'workState'<>'held' or p_design is distinct from o.snapshot->>'designHash' or p_manifest is distinct from o.snapshot->>'manifestHash' then raise exception 'review_conflict'; end if;
 else
  if p_design is not null or p_manifest is not null or o.closure<>'open' or exists(select 1 from cat_pay_prod_candidate_private.evidence where order_id=o.id and classification='payment_reported') then raise exception 'closure_conflict'; end if;
  if p_kind='expire' then
   select (p.policy->>'atmExpiryDays')::int into expiry_days from cat_pay_prod_candidate_private.reviews r join cat_pay_cfg_private.policies p on p.mode=r.mode and p.version=r.policy_version where r.id=o.review_id;
   if o.method<>'ATM' or expiry_days is null or (now() at time zone 'Asia/Taipei')::date <= (o.created_at at time zone 'Asia/Taipei')::date+expiry_days then raise exception 'expiry_unverified'; end if;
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

notify pgrst,'reload schema';
commit;
 and manifest_hash ~ '^[a-f0-9]{64}
create function cat_pay_prod_candidate_private.record(p_receipt jsonb) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare o cat_pay_prod_candidate_private.orders%rowtype;r cat_pay_prod_candidate_private.reviews%rowtype;old cat_pay_prod_candidate_private.evidence%rowtype;n integer;matched boolean;conflict boolean;
begin
 if jsonb_typeof(p_receipt) is distinct from 'object' or octet_length(p_receipt::text)>4096 then raise exception 'invalid_evidence'; end if;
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
 end if;
 select count(*) into n from cat_pay_prod_candidate_private.evidence where order_id=o.id;
 select exists(select 1 from cat_pay_prod_candidate_private.evidence a join cat_pay_prod_candidate_private.evidence b on a.order_id=b.order_id and a.provider_trade=b.provider_trade and a.payment_type=b.payment_type and a.payment_date=b.payment_date where a.order_id=o.id and a.source='return_url' and b.source='query_response' and a.classification='payment_reported' and b.classification='payment_reported') into matched;
 select count(distinct (provider_trade,payment_type,payment_date))>1 into conflict from cat_pay_prod_candidate_private.evidence where order_id=o.id and classification='payment_reported';
 return jsonb_build_object('classification',case when matched and not conflict then 'matched_evidence_candidate' else 'hold' end,'evidenceCount',n,'received',0,'canPersistPayment',false,'manufacturingReleased',false);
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

notify pgrst,'reload schema';
commit;
) or (kind<>'review' and design_hash is null and manifest_hash is null))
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
 if payment='matched_evidence_candidate' and exists(select 1 from cat_pay_prod_candidate_private.lifecycle_events e where e.order_id=o.id and e.kind='review' and e.revision=o.revision) then work:='reviewed_preview'; end if;
 return jsonb_build_object('orderId',o.id,'revision',o.revision,'closure',o.closure,'paymentState',payment,'reconcileState',reconcile,'workState',work,'evidenceCount',n,'received',0,'canPersistPayment',false,'manufacturingReleased',false,'acceptNewPayments',false,'designHash',o.snapshot->>'designHash','manifestHash',o.snapshot->>'manifestHash');
end $cfg$;

-- Record only normalized, server-verified evidence receipts; never a browser body.
create function cat_pay_prod_candidate_private.record(p_receipt jsonb) returns jsonb
language plpgsql security definer set search_path='' as $cfg$
declare o cat_pay_prod_candidate_private.orders%rowtype;r cat_pay_prod_candidate_private.reviews%rowtype;old cat_pay_prod_candidate_private.evidence%rowtype;n integer;matched boolean;conflict boolean;
begin
 if jsonb_typeof(p_receipt) is distinct from 'object' or octet_length(p_receipt::text)>4096 then raise exception 'invalid_evidence'; end if;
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
 end if;
 select count(*) into n from cat_pay_prod_candidate_private.evidence where order_id=o.id;
 select exists(select 1 from cat_pay_prod_candidate_private.evidence a join cat_pay_prod_candidate_private.evidence b on a.order_id=b.order_id and a.provider_trade=b.provider_trade and a.payment_type=b.payment_type and a.payment_date=b.payment_date where a.order_id=o.id and a.source='return_url' and b.source='query_response' and a.classification='payment_reported' and b.classification='payment_reported') into matched;
 select count(distinct (provider_trade,payment_type,payment_date))>1 into conflict from cat_pay_prod_candidate_private.evidence where order_id=o.id and classification='payment_reported';
 return jsonb_build_object('classification',case when matched and not conflict then 'matched_evidence_candidate' else 'hold' end,'evidenceCount',n,'received',0,'canPersistPayment',false,'manufacturingReleased',false);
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

notify pgrst,'reload schema';
commit;
