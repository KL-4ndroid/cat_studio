-- Production migration DRAFT. Never execute on a hosted DB before CFG06 approval.
-- Independent real namespace; no fixture imports, copy, migration of synthetic rows,
-- seed prices, real secrets, activation or destructive operations.
begin;
do $guard$ begin
 if to_regnamespace('cat_pay_cfg_private') is null or to_regclass('public.studio_palette_versions') is null or to_regprocedure('public.cat_account_session_active(uuid,uuid)') is null then raise exception 'pay_live_prerequisites'; end if;
end $guard$;
create schema cat_pay_live_private;
revoke all on schema cat_pay_live_private from public,anon,authenticated,service_role;
grant usage on schema cat_pay_live_private to service_role;
-- Approval and release rows are intentionally EMPTY on installation.
-- Only the independently verified release service may request prepare/arm.
create table cat_pay_live_private.approvals(
 id uuid primary key,mode text not null default 'production' check(mode='production'),
 credential_version integer not null,policy_version integer not null,
 policy_hash text not null check(policy_hash ~ '^[a-f0-9]{64}$'),
 commercial_hash text not null check(commercial_hash ~ '^[a-f0-9]{64}$'),
 privacy_hash text not null check(privacy_hash ~ '^[a-f0-9]{64}$'),
 retention_days integer not null check(retention_days between 1 and 3650),
 owner_id uuid not null,created_at timestamptz not null default now(),
 foreign key(mode,credential_version) references cat_pay_cfg_private.credentials(mode,version),
 foreign key(mode,policy_version) references cat_pay_cfg_private.policies(mode,version)
);
create table cat_pay_live_private.release_gate(
 singleton boolean primary key check(singleton),
 approval_id uuid not null references cat_pay_live_private.approvals(id),
 revision integer not null check(revision>0),
 enabled boolean not null default false,
 expires_at timestamptz not null
);
create table cat_pay_live_private.release_events(
 revision integer primary key check(revision between 1 and 1000000),
 event_id uuid not null unique, expected_revision integer not null check(expected_revision>=0),
 actor_id uuid not null, approval_id uuid not null references cat_pay_live_private.approvals(id),
 kind text not null check(kind in ('prepare','arm','pause')),
 attestation_hash text, attestation jsonb, created_at timestamptz not null default clock_timestamp(),
 check((kind='pause' and attestation_hash is null and attestation is null) or (kind<>'pause' and attestation_hash ~ '^[a-f0-9]{64}
);
create table cat_pay_live_private.orders(
 id uuid primary key, approval_id uuid not null references cat_pay_live_private.approvals(id),
 member_id uuid,guest_hash text,
 input_mac text not null check(input_mac ~ '^[a-f0-9]{64}$'),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=1100000),
 palette_id uuid not null references public.studio_palette_versions(id),
 merchant_id text not null check(merchant_id ~ '^[0-9]{1,10}$'),
 trade_no text not null unique check(trade_no ~ '^CL[A-F0-9]{16}$'),
 amount integer not null check(amount between 1 and 1000000),
 method text not null check(method in ('Credit','ATM')),
 revision integer not null default 0 check(revision>=0),
 created_at timestamptz not null default now(),
 check((member_id is not null and guest_hash is null) or (member_id is null and guest_hash is not null and guest_hash ~ '^[a-f0-9]{64}$'))
);
create index live_member_orders on cat_pay_live_private.orders(member_id,created_at desc,id desc);
create table cat_pay_live_private.claims(
 order_id uuid primary key references cat_pay_live_private.orders(id),member_id uuid not null,
 capability_hash text not null check(capability_hash ~ '^[a-f0-9]{64}$'),claimed_at timestamptz not null default clock_timestamp()
);
create table cat_pay_live_private.work_reviews(
 event_id uuid primary key,order_id uuid not null references cat_pay_live_private.orders(id),owner_id uuid not null,
 expected_revision integer not null check(expected_revision>=0),review_revision integer not null check(review_revision=expected_revision+1),
 design_hash text not null check(design_hash ~ '^[a-f0-9]{64}$'),manifest_hash text not null check(manifest_hash ~ '^[a-f0-9]{64}$'),
 packet_hash text not null check(packet_hash ~ '^[a-f0-9]{64}$'),created_at timestamptz not null default clock_timestamp(),unique(order_id,review_revision)
);
create table cat_pay_live_private.recipients(
 order_id uuid primary key references cat_pay_live_private.orders(id),
 envelope jsonb not null,
 erase_after timestamptz not null,
 check(jsonb_typeof(envelope)='object' and octet_length(envelope::text)<=4096)
);
create table cat_pay_live_private.recipient_access(
 event_id uuid primary key,order_id uuid not null references cat_pay_live_private.orders(id),
 owner_id uuid not null,accessed_at timestamptz not null default now(),
 purpose text not null check(purpose in ('fulfillment','customer_support'))
);
create table cat_pay_live_private.attempts(
 order_id uuid primary key references cat_pay_live_private.orders(id),
 reservation_id uuid not null unique,gate_revision integer not null,
 trade_date timestamptz not null default clock_timestamp()
);
create table cat_pay_live_private.query_requests(
 id uuid primary key,order_id uuid not null references cat_pay_live_private.orders(id),
 kind text not null check(kind in ('payment','credit_detail')),
 created_at timestamptz not null default clock_timestamp()
);
-- A failed/ambiguous request does not become financial evidence. Its durable
-- journal retains only a bounded diagnostic stage, never raw provider payloads.
create table cat_pay_live_private.query_failures(
 query_id uuid primary key references cat_pay_live_private.query_requests(id),
 stage text not null check(stage in ('request_preparation','transport_or_response','record_unconfirmed')),
 created_at timestamptz not null default clock_timestamp()
);
create table cat_pay_live_private.evidence(
 id bigint generated always as identity primary key,
 order_id uuid not null references cat_pay_live_private.orders(id),
 source text not null check(source in ('return_url','query_response','atm_notice','credit_detail')),
 digest text not null check(digest ~ '^[a-f0-9]{64}$'),
 query_id uuid unique references cat_pay_live_private.query_requests(id),
 classification text not null check(classification in ('payment_reported','not_confirmed','unknown_or_failed','simulation_ignored','atm_issued','credit_detail')),
 provider_trade text, payment_type text,payment_date text, credit_ref text,
 expires_on date, bank_code text,
 detail jsonb,created_at timestamptz not null default clock_timestamp(),
 check((source in ('query_response','credit_detail'))=(query_id is not null)),
 check((classification='atm_issued' and expires_on is not null and bank_code ~ '^[0-9]{3}$') or (classification<>'atm_issued' and expires_on is null and bank_code is null)),
 check((classification='credit_detail')=(detail is not null))
);
create unique index live_callback_digest on cat_pay_live_private.evidence(order_id,source,digest) where query_id is null;
create index live_provider_evidence on cat_pay_live_private.evidence(provider_trade) where classification='payment_reported';
create table cat_pay_live_private.atm_accounts(evidence_id bigint primary key references cat_pay_live_private.evidence(id),envelope jsonb not null check(jsonb_typeof(envelope)='object' and octet_length(envelope::text)<=4096));
-- Financial facts, not a mutable balance. Payout to bank is NOT inferred.
create table cat_pay_live_private.money_events(
 order_id uuid not null references cat_pay_live_private.orders(id),
 kind text not null check(kind in ('authorized','captured','atm_received','refunded','authorization_voided')),
 evidence_id bigint not null references cat_pay_live_private.evidence(id),
 amount integer not null check(amount between 1 and 1000000),
 merchant_id text not null,provider_trade text not null,
 created_at timestamptz not null default now(),
 primary key(order_id,kind),unique(merchant_id,provider_trade,kind)
);
create table cat_pay_live_private.refund_requests(
 order_id uuid primary key references cat_pay_live_private.orders(id),
 request_id uuid not null unique,requested_at timestamptz not null default now()
);
-- Durable intent and uncertainty journal. A reserved dispatch is never auto retried.
create table cat_pay_live_private.credit_actions(
 id uuid primary key,order_id uuid not null references cat_pay_live_private.orders(id),
 kind text not null check(kind in ('C','N','E','R')),
 amount integer not null check(amount between 1 and 1000000),
 detail_evidence bigint not null references cat_pay_live_private.evidence(id),
 owner_id uuid not null,created_at timestamptz not null default now(),
 unique(order_id,kind)
);
create table cat_pay_live_private.credit_outcomes(
 action_id uuid primary key references cat_pay_live_private.credit_actions(id),
 outcome text not null check(outcome in ('accepted_unconfirmed','unknown_or_failed')),
 response_hash text not null check(response_hash ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default now()
);
do $acl$ declare t text;begin
 foreach t in array array['approvals','release_gate','release_events','orders','claims','work_reviews','recipients','recipient_access','attempts','query_requests','query_failures','evidence','atm_accounts','money_events','refund_requests','credit_actions','credit_outcomes'] loop
  execute format('alter table cat_pay_live_private.%I enable row level security',t);
  execute format('revoke all on table cat_pay_live_private.%I from public,anon,authenticated,service_role',t);
 end loop;
end $acl$;
create function cat_pay_live_private.actor(p_user uuid,p_session uuid,p_guest text,p_quote boolean) returns void
language plpgsql security definer set search_path='' as $x$
begin
 if p_user is null then
  if p_session is not null or (not p_quote and (p_guest is null or p_guest !~ '^[a-f0-9]{64}$')) or (p_quote and p_guest is not null) then raise exception 'forbidden';end if;
 else
  if p_guest is not null or p_session is null or public.cat_account_session_active(p_user,p_session) is distinct from true then raise exception 'forbidden';end if;
  perform 1 from auth.users where id=p_user and role='authenticated' and email_confirmed_at is not null and is_anonymous is false and (banned_until is null or banned_until<=now()) for share;
  if not found then raise exception 'forbidden';end if;
  perform 1 from auth.sessions where id=p_session and user_id=p_user and (not_after is null or not_after>now()) for share;
  if not found then raise exception 'forbidden';end if;
 end if;
end $x$;
create function cat_pay_live_private.access_order(p_id uuid,p_user uuid,p_session uuid,p_guest text) returns void
language plpgsql security definer set search_path='' as $x$
begin
 perform cat_pay_live_private.actor(p_user,p_session,p_guest,false);
 -- Serialize the ownership check with claim_order and all order operations.
 -- A waiting guest cannot pass authorization using the pre-claim snapshot.
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 perform 1 from cat_pay_live_private.orders where id=p_id and ((p_user is not null and member_id=p_user) or (p_user is null and guest_hash=p_guest));
 if not found then raise exception 'not_found';end if;
end $x$;
create function cat_pay_live_private.active_approval() returns uuid
language sql security definer set search_path='' as $x$
 select a.id from cat_pay_live_private.release_gate g join cat_pay_live_private.approvals a on a.id=g.approval_id
 join cat_pay_cfg_private.profiles p on p.mode='production' and p.credential_version=a.credential_version and p.policy_version=a.policy_version
 join public.studio_members m on m.user_id=a.owner_id and m.active and m.role='owner'
 where g.singleton and g.enabled and g.expires_at>clock_timestamp()
 and exists(select 1 from cat_pay_live_private.release_events e where e.revision=g.revision and e.approval_id=g.approval_id and e.kind='arm')
$x$;
create function cat_pay_live_private.context(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_palette uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;a cat_pay_live_private.approvals%rowtype;aid uuid;d jsonb;e jsonb;v record;
begin
 perform cat_pay_live_private.actor(p_user,p_session,p_guest,p_id is null);
 if p_id is not null then perform pg_catalog.pg_advisory_xact_lock(485020,1);end if;
 select * into o from cat_pay_live_private.orders where id=p_id;
 if found then
  perform cat_pay_live_private.access_order(p_id,p_user,p_session,p_guest);
  if o.palette_id<>p_palette then raise exception 'request_conflict';end if;aid:=o.approval_id;
 else
  aid:=cat_pay_live_private.active_approval();
  if aid is null then raise exception 'checkout_disabled';end if;
  perform 1 from public.studio_config where singleton and active_version=p_palette;
  if not found then raise exception 'palette_mismatch';end if;
 end if;
 select * into strict a from cat_pay_live_private.approvals where id=aid;
 select policy into d from cat_pay_cfg_private.policies where mode='production' and version=a.policy_version;
 select s.decrypted_secret::jsonb into e from cat_pay_cfg_private.credentials c join vault.decrypted_secrets s on s.id=c.vault_id where c.mode='production' and c.version=a.credential_version;
 select id,palette,geometry into v from public.studio_palette_versions where id=p_palette;
 if not found or e is null or not cat_pay_cfg_private.valid_policy(d) then raise exception 'policy_unavailable';end if;
 return jsonb_build_object('review',jsonb_build_object('reviewId',a.id,'mode','production','credentialVersion',a.credential_version,'policyVersion',a.policy_version,'policy',d,'reviewed',true),'policyHash',a.policy_hash,'trustedPalette',jsonb_build_object('id',v.id,'palette',v.palette,'geometry',v.geometry),'credentialRow',jsonb_build_object('mode','production','version',a.credential_version,'envelope',e));
end $x$;
create function cat_pay_live_private.project(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;au integer;cap integer;atm integer;rf integer;voided integer;conflict boolean;latest_detail jsonb;
begin
 select * into strict o from cat_pay_live_private.orders where id=p_id;
 select coalesce(sum(amount) filter(where kind='authorized'),0),coalesce(sum(amount) filter(where kind='captured'),0),coalesce(sum(amount) filter(where kind='atm_received'),0),coalesce(sum(amount) filter(where kind='refunded'),0),coalesce(sum(amount) filter(where kind='authorization_voided'),0) into au,cap,atm,rf,voided from cat_pay_live_private.money_events where order_id=p_id;
 if au not in (0,o.amount) or cap not in (0,au) or atm not in (0,o.amount) or rf not in (0,cap+atm) or voided not in (0,au) or (voided>0 and cap>0) then raise exception 'ledger_invariant';end if;
 select count(distinct (provider_trade,payment_type,payment_date))>1 into conflict from cat_pay_live_private.evidence where order_id=p_id and classification='payment_reported';
 conflict:=conflict or (select count(distinct credit_ref)>1 from cat_pay_live_private.evidence where order_id=p_id and classification='payment_reported') or exists(select 1 from cat_pay_live_private.evidence a join cat_pay_live_private.evidence b on a.provider_trade=b.provider_trade and a.order_id<>b.order_id join cat_pay_live_private.orders other on other.id=b.order_id and other.merchant_id=o.merchant_id where a.order_id=p_id and a.classification='payment_reported' and b.classification='payment_reported');
 conflict:=conflict or ((au+atm)>0 and exists(select 1 from cat_pay_live_private.query_requests q join cat_pay_live_private.evidence e on e.query_id=q.id where q.id=(select id from cat_pay_live_private.query_requests where order_id=p_id and kind='payment' order by created_at desc,id desc limit 1) and e.classification<>'payment_reported'));
 -- Explicit contradictory latest credit detail is not allowed to erase a fact.
 if o.method='Credit' then
  select e.detail into latest_detail from cat_pay_live_private.evidence e where e.query_id=(select id from cat_pay_live_private.query_requests where order_id=p_id and kind='credit_detail' order by created_at desc,id desc limit 1);
  if latest_detail is not null then
   conflict:=conflict or (cap>0 and (latest_detail->>'captured')::int<>cap) or (rf>0 and (latest_detail->>'refunded')::int<>rf) or (voided>0 and latest_detail->>'state'<>'cancelled');
  end if;
 end if;
 return jsonb_build_object('id',o.id,'mode','production','revision',o.revision,'quantity',(o.snapshot->>'quantity')::int,'pricing',o.snapshot->'pricing','total',o.amount,'payment',o.method,'authorized',au,'captured',cap,'atmReceived',atm,'refunded',rf,'authorizationVoided',voided,'balance',cap+atm-rf,'bankPayoutVerified',false,'conflict',conflict,'refundRequested',exists(select 1 from cat_pay_live_private.refund_requests where order_id=p_id),'manufacturingReleased',false);
end $x$;
create function cat_pay_live_private.create_order(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_approval uuid,p_policy_hash text,p_input_mac text,p_snapshot jsonb,p_envelope jsonb,p_palette uuid,p_merchant text,p_trade text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;a cat_pay_live_private.approvals%rowtype;d jsonb;q int;subtotal int;shipping int;total int;v record;actual jsonb;provided jsonb;
begin
 perform cat_pay_live_private.actor(p_user,p_session,p_guest,false);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into o from cat_pay_live_private.orders where id=p_id for update;
 if found then
  perform cat_pay_live_private.access_order(p_id,p_user,p_session,p_guest);
  if o.approval_id<>p_approval or o.input_mac<>p_input_mac or o.snapshot is distinct from p_snapshot or o.palette_id<>p_palette or o.merchant_id<>p_merchant or o.trade_no<>p_trade then raise exception 'request_conflict';end if;
  return cat_pay_live_private.project(p_id);
 end if;
 perform 1 from cat_pay_live_private.release_gate where singleton for share;
 perform 1 from cat_pay_cfg_private.profiles where mode='production' for share;
 if cat_pay_live_private.active_approval() is distinct from p_approval or p_approval is null then raise exception 'checkout_disabled';end if;
 select * into strict a from cat_pay_live_private.approvals where id=p_approval;
 if p_policy_hash is distinct from a.policy_hash or p_input_mac is null or p_input_mac !~ '^[a-f0-9]{64}$' or p_id is null or p_trade is null or p_merchant is null or jsonb_typeof(p_snapshot) is distinct from 'object' or p_snapshot ?| array['recipient','privateRecipient','accessToken','guestHash'] or octet_length(p_snapshot::text)>1100000 then raise exception 'invalid_fields';end if;
 if jsonb_typeof(p_envelope) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_envelope))<>5 or p_envelope->'format' is distinct from '1'::jsonb or coalesce(p_envelope->>'keyId','') !~ '^[A-Za-z0-9_-]{1,32}$' or coalesce(p_envelope->>'iv','') !~ '^[A-Za-z0-9_-]{16}$' or coalesce(p_envelope->>'tag','') !~ '^[A-Za-z0-9_-]{22}$' or coalesce(p_envelope->>'ciphertext','') !~ '^[A-Za-z0-9_-]+$' or length(p_envelope->>'ciphertext')>3500 then raise exception 'invalid_recipient_envelope';end if;
 select policy into d from cat_pay_cfg_private.policies where mode='production' and version=a.policy_version;
 if not cat_pay_cfg_private.valid_policy(d) or (d->>'maxQuantity')::int>5 then raise exception 'policy_unavailable';end if;
 q:=(p_snapshot->>'quantity')::int;
 if q is null or q<1 or q>(d->>'maxQuantity')::int or p_snapshot->>'delivery' is distinct from 'home' or not coalesce((d->'paymentMethods') ? (p_snapshot->>'payment'),false) or coalesce(p_snapshot->>'hardware','') not in ('clip','pin') or coalesce(p_snapshot->>'designHash','') !~ '^[a-f0-9]{64}$' or coalesce(p_snapshot->>'manifestHash','') !~ '^[a-f0-9]{64}$' then raise exception 'invalid_quote';end if;
 subtotal:=q*(d->>'unitPrice')::int;shipping:=case when d->>'freeShippingThreshold' is not null and subtotal>=(d->>'freeShippingThreshold')::int then 0 else (d->>'homeShipping')::int end;total:=subtotal+shipping;
 if p_snapshot->'pricing' is distinct from jsonb_build_object('version','cfg-production-'||a.policy_version,'unit',(d->>'unitPrice')::int,'subtotal',subtotal,'shipping',shipping,'total',total,'currency','TWD') then raise exception 'invalid_quote';end if;
 perform 1 from public.studio_config where singleton and active_version=p_palette for share;
 if not found or p_snapshot->'materials'->>'paletteVersion' is distinct from p_palette::text then raise exception 'palette_mismatch';end if;
 select palette,geometry into v from public.studio_palette_versions where id=p_palette;
 if not found or v.geometry::jsonb is distinct from p_snapshot->'design'->'geometry' then raise exception 'palette_mismatch';end if;
 select jsonb_agg(jsonb_build_object('id',x->>'id','name',x->>'name','hex',upper(x->>'hex')) order by x->>'id') into actual from jsonb_array_elements(v.palette::jsonb) x where x->>'enabled'='true';
 select jsonb_agg(jsonb_build_object('id',x->>'id','name',x->>'name','hex',upper(x->>'hex')) order by x->>'id') into provided from jsonb_array_elements(p_snapshot->'design'->'palette') x;
 if actual is null or actual is distinct from provided or jsonb_typeof(p_snapshot->'materials'->'left') is distinct from 'array' or jsonb_typeof(p_snapshot->'materials'->'right') is distinct from 'array' then raise exception 'palette_mismatch';end if;
 if exists(select 1 from jsonb_array_elements((p_snapshot->'materials'->'left')||(p_snapshot->'materials'->'right')) m where not exists(select 1 from jsonb_array_elements(v.palette::jsonb) x where x->>'enabled'='true' and x->>'id'=m->>'id' and trim(x->>'code')=m->>'code' and upper(x->>'hex')=m->>'hex')) then raise exception 'palette_mismatch';end if;
 insert into cat_pay_live_private.orders(id,approval_id,member_id,guest_hash,input_mac,snapshot,palette_id,merchant_id,trade_no,amount,method) values(p_id,p_approval,p_user,p_guest,p_input_mac,p_snapshot,p_palette,p_merchant,p_trade,total,p_snapshot->>'payment');
 insert into cat_pay_live_private.recipients values(p_id,p_envelope,clock_timestamp()+make_interval(days=>a.retention_days));
 return cat_pay_live_private.project(p_id);
end $x$;
create function cat_pay_live_private.detail(p_user uuid,p_session uuid,p_guest text,p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
begin
 perform cat_pay_live_private.access_order(p_id,p_user,p_session,p_guest);
 return cat_pay_live_private.project(p_id);
end $x$;
create function cat_pay_live_private.recipient(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_purpose text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare r cat_pay_live_private.recipients%rowtype;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,true);
 if p_event is null or p_purpose is null or p_purpose not in ('fulfillment','customer_support') then raise exception 'invalid_fields';end if;
 select * into r from cat_pay_live_private.recipients where order_id=p_id and erase_after>clock_timestamp() for share;
 if not found then raise exception 'not_found';end if;
 insert into cat_pay_live_private.recipient_access values(p_event,p_id,p_user,clock_timestamp(),p_purpose);
 return r.envelope;
end $x$;
create function cat_pay_live_private.bound_attempt(p_trade text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;a cat_pay_live_private.approvals%rowtype;t cat_pay_live_private.attempts%rowtype;d jsonb;e jsonb;
begin
 select * into o from cat_pay_live_private.orders where trade_no=p_trade;
 if not found then raise exception 'not_found';end if;
 select * into t from cat_pay_live_private.attempts where order_id=o.id;
 if not found then raise exception 'not_found';end if;
 select * into strict a from cat_pay_live_private.approvals where id=o.approval_id;
 select policy into d from cat_pay_cfg_private.policies where mode='production' and version=a.policy_version;
 select s.decrypted_secret::jsonb into e from cat_pay_cfg_private.credentials c join vault.decrypted_secrets s on s.id=c.vault_id where c.mode='production' and c.version=a.credential_version;
 if e is null then raise exception 'credential_unavailable';end if;
 return jsonb_build_object('attempt',jsonb_build_object('orderId',o.id,'mode','production','reviewId',a.id,'credentialVersion',a.credential_version,'policyVersion',a.policy_version,'policyHash',a.policy_hash,'merchantId',o.merchant_id,'tradeNo',o.trade_no,'total',o.amount,'payment',o.method,'tradeDate',to_char(t.trade_date at time zone 'Asia/Taipei','YYYY/MM/DD HH24:MI:SS'),'atmExpiryDays',(d->>'atmExpiryDays')::int,'manufacturingReleased',false),'credentialRow',jsonb_build_object('mode','production','version',a.credential_version,'envelope',e));
end $x$;
create function cat_pay_live_private.reserve_form(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_event uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;g cat_pay_live_private.release_gate%rowtype;
begin
 perform cat_pay_live_private.access_order(p_id,p_user,p_session,p_guest);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into strict o from cat_pay_live_private.orders where id=p_id for update;
 if exists(select 1 from cat_pay_live_private.attempts where order_id=p_id) then raise exception 'form_already_reserved';end if;
 select * into g from cat_pay_live_private.release_gate where singleton for share;
 perform 1 from cat_pay_cfg_private.profiles where mode='production' for share;
 if cat_pay_live_private.active_approval() is distinct from o.approval_id or p_event is null then raise exception 'checkout_disabled';end if;
 insert into cat_pay_live_private.attempts(order_id,reservation_id,gate_revision) values(p_id,p_event,g.revision);
 return cat_pay_live_private.bound_attempt(o.trade_no);
end $x$;
create function cat_pay_live_private.reserve_query(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_kind text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;cr text;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 if p_event is null or p_kind is null or p_kind not in ('payment','credit_detail') then raise exception 'invalid_fields';end if;
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into strict o from cat_pay_live_private.orders where id=p_id for update;
 if exists(select 1 from cat_pay_live_private.query_requests where id=p_event) then raise exception 'query_already_reserved';end if;
 if exists(select 1 from cat_pay_live_private.query_requests where order_id=p_id and created_at>clock_timestamp()-interval '60 seconds') then raise exception 'query_limit';end if;
 if p_kind='credit_detail' then
  if o.method<>'Credit' then raise exception 'invalid_fields';end if;
  select min(credit_ref) into cr from cat_pay_live_private.evidence where order_id=p_id and source='return_url' and classification='payment_reported';
  if cr is null or (select count(distinct credit_ref) from cat_pay_live_private.evidence where order_id=p_id and classification='payment_reported')<>1 then raise exception 'credit_detail_unverified';end if;
 end if;
 insert into cat_pay_live_private.query_requests(id,order_id,kind) values(p_event,p_id,p_kind);
 -- A new pending observation invalidates previous revision-bound reviews.
 update cat_pay_live_private.orders set revision=revision+1 where id=p_id;
 return cat_pay_live_private.bound_attempt(o.trade_no)||jsonb_build_object('queryId',p_event,'creditRef',cr);
end $x$;
-- Record uncertainty for an already reserved query, never retry or update
-- evidence. If the record committed before the HTTP acknowledgement was lost,
-- the observed evidence remains authoritative; a failure cannot overwrite it.
create function cat_pay_live_private.record_query_failure(p_id uuid,p_query uuid,p_stage text) returns void
language plpgsql security definer set search_path='' as $x$
begin
 if p_stage is null or p_stage not in ('request_preparation','transport_or_response','record_unconfirmed') then raise exception 'invalid_fields';end if;
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 if not exists(select 1 from cat_pay_live_private.query_requests where id=p_query and order_id=p_id) then raise exception 'not_found';end if;
 if exists(select 1 from cat_pay_live_private.evidence where query_id=p_query) then return;end if;
 insert into cat_pay_live_private.query_failures(query_id,stage) values(p_query,p_stage) on conflict do nothing;
end $x$;
-- The trusted server verifies signatures and normalizes provider responses.
-- DB independently binds every receipt to the historical attempt and query reservation.
create function cat_pay_live_private.record(p_id uuid,p_receipt jsonb,p_query uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;a cat_pay_live_private.approvals%rowtype;src text;cls text;ref text;pt text;pd text;cr text;dig text;old cat_pay_live_private.evidence%rowtype;eid bigint;q cat_pay_live_private.query_requests%rowtype;latest_query uuid;st jsonb;matched boolean;detail jsonb;
begin
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into o from cat_pay_live_private.orders where id=p_id for update;
 if not found or not exists(select 1 from cat_pay_live_private.attempts where order_id=p_id) then raise exception 'not_found';end if;
 select * into strict a from cat_pay_live_private.approvals where id=o.approval_id;
 if jsonb_typeof(p_receipt) is distinct from 'object' or octet_length(p_receipt::text)>8192 or p_receipt->>'orderId' is distinct from p_id::text or p_receipt->>'merchantTradeNo' is distinct from o.trade_no or p_receipt->>'amount' is distinct from o.amount::text or p_receipt->>'method' is distinct from o.method or p_receipt->>'credentialVersion' is distinct from a.credential_version::text or p_receipt->>'reviewId' is distinct from a.id::text then raise exception 'evidence_mismatch';end if;
 src:=p_receipt->>'source';cls:=p_receipt->>'classification';ref:=p_receipt->>'providerTradeNo';pt:=p_receipt->>'paymentType';pd:=p_receipt->>'paymentDate';cr:=p_receipt->>'creditRef';dig:=p_receipt->>'digest';detail:=nullif(p_receipt->'detail','null'::jsonb);
 if src is null or cls is null or dig is null or dig !~ '^[a-f0-9]{64}$' or (src in ('query_response','credit_detail')) is distinct from (p_query is not null) then raise exception 'invalid_evidence';end if;
 if p_query is not null then
  select * into q from cat_pay_live_private.query_requests where id=p_query and order_id=p_id;
  if not found or (src='credit_detail') is distinct from (q.kind='credit_detail') then raise exception 'invalid_evidence';end if;
 end if;
 if cls='payment_reported' and (coalesce(ref,'') !~ '^[0-9]{1,20}$' or coalesce(pt,'') !~ ('^'||o.method||'_[A-Za-z0-9_]{1,40}$') or coalesce(pd,'') !~ '^[0-9]{4}/[0-9]{2}/[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$') then raise exception 'invalid_evidence';end if;
 if cls='atm_issued' and (src<>'atm_notice' or o.method<>'ATM' or coalesce(ref,'') !~ '^[0-9]{1,20}$') then raise exception 'invalid_evidence';end if;
 if cls='credit_detail' and (src<>'credit_detail' or o.method<>'Credit' or jsonb_typeof(detail) is distinct from 'object' or (select count(*) from jsonb_object_keys(detail))<>3 or coalesce(detail->>'state','') not in ('authorized','closing','closed','cancelled','close_cancelled','unknown') or coalesce(detail->>'captured','') not in ('0',o.amount::text) or coalesce(detail->>'refunded','') not in ('0',detail->>'captured') or coalesce(cr,'') !~ '^[0-9]{1,20}$' or not exists(select 1 from cat_pay_live_private.evidence where order_id=p_id and source='return_url' and classification='payment_reported' and credit_ref=cr)) then raise exception 'invalid_evidence';end if;
 select * into old from cat_pay_live_private.evidence where order_id=p_id and ((p_query is null and query_id is null and source=src and digest=dig) or (p_query is not null and query_id=p_query));
 if found then
  if old.digest<>dig or old.source<>src or old.classification<>cls or old.provider_trade is distinct from ref or old.payment_type is distinct from pt or old.payment_date is distinct from pd or old.credit_ref is distinct from cr or old.detail is distinct from detail or old.expires_on is distinct from (case when cls='atm_issued' then (p_receipt->>'expiresOn')::date else null end) or old.bank_code is distinct from p_receipt->>'bankCode' then raise exception 'evidence_conflict';end if;
  return cat_pay_live_private.project(p_id);
 end if;
 insert into cat_pay_live_private.evidence(order_id,source,digest,query_id,classification,provider_trade,payment_type,payment_date,credit_ref,expires_on,bank_code,detail)
 values(p_id,src,dig,p_query,cls,ref,pt,pd,cr,case when cls='atm_issued' then (p_receipt->>'expiresOn')::date else null end,p_receipt->>'bankCode',detail) returning id into eid;
 if cls='atm_issued' then
  if jsonb_typeof(p_receipt->'accountEnvelope') is distinct from 'object' or octet_length((p_receipt->'accountEnvelope')::text)>4096 then raise exception 'invalid_evidence';end if;
  if (p_receipt->>'expiresOn')::date>=(clock_timestamp() at time zone 'Asia/Taipei')::date and not exists(select 1 from cat_pay_live_private.money_events where order_id=p_id) then insert into cat_pay_live_private.atm_accounts values(eid,p_receipt->'accountEnvelope');end if;
 end if;
 update cat_pay_live_private.orders set revision=revision+1 where id=p_id;
 st:=cat_pay_live_private.project(p_id);
 if (st->>'conflict')::boolean then return st;end if;
 -- Matching callback plus latest reserved payment query (not response arrival order).
 select r.id into latest_query from cat_pay_live_private.query_requests r where r.order_id=p_id and r.kind='payment' order by r.created_at desc,r.id desc limit 1;
 select exists(select 1 from cat_pay_live_private.evidence n join cat_pay_live_private.evidence b on n.order_id=b.order_id and n.provider_trade=b.provider_trade and n.payment_type=b.payment_type and n.payment_date=b.payment_date where n.order_id=p_id and n.source='return_url' and b.query_id=latest_query and n.classification='payment_reported' and b.classification='payment_reported') into matched;
 if matched then
  select provider_trade into ref from cat_pay_live_private.evidence where query_id=latest_query;
  insert into cat_pay_live_private.money_events(order_id,kind,evidence_id,amount,merchant_id,provider_trade)
  values(p_id,case when o.method='Credit' then 'authorized' else 'atm_received' end,eid,o.amount,o.merchant_id,ref) on conflict do nothing;
  -- Credit detail is accepted only from the latest reserved query; closed
  -- positive full amount and explicit closed negative full amount are separate facts.
  if cls='credit_detail' and p_query=(select r.id from cat_pay_live_private.query_requests r where r.order_id=p_id and r.kind='credit_detail' order by r.created_at desc,r.id desc limit 1) then
   if detail->>'captured' = o.amount::text and not exists(select 1 from cat_pay_live_private.money_events where order_id=p_id and kind='authorization_voided') then
    insert into cat_pay_live_private.money_events values(p_id,'captured',eid,o.amount,o.merchant_id,ref,clock_timestamp()) on conflict do nothing;
   end if;
   if detail->>'refunded'=o.amount::text and exists(select 1 from cat_pay_live_private.money_events where order_id=p_id and kind='captured') then
    insert into cat_pay_live_private.money_events values(p_id,'refunded',eid,o.amount,o.merchant_id,ref,clock_timestamp()) on conflict do nothing;
   end if;
   if detail->>'state'='cancelled' and detail->>'captured'='0' and not exists(select 1 from cat_pay_live_private.money_events where order_id=p_id and kind='captured') then
    insert into cat_pay_live_private.money_events values(p_id,'authorization_voided',eid,o.amount,o.merchant_id,ref,clock_timestamp()) on conflict do nothing;
   end if;
  end if;
 end if;
 return cat_pay_live_private.project(p_id);
end $x$;
create function cat_pay_live_private.request_refund(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_event uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare st jsonb;prior uuid;
begin
 perform cat_pay_live_private.access_order(p_id,p_user,p_session,p_guest);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select request_id into prior from cat_pay_live_private.refund_requests where order_id=p_id;
 if found then if prior is distinct from p_event then raise exception 'request_conflict';end if;return cat_pay_live_private.project(p_id);end if;
 st:=cat_pay_live_private.project(p_id);
 if p_event is null or (st->>'authorized')::int+(st->>'atmReceived')::int=0 or (st->>'refunded')::int>0 or (st->>'authorizationVoided')::int>0 then raise exception 'refund_unavailable';end if;
 insert into cat_pay_live_private.refund_requests(order_id,request_id) values(p_id,p_event);
 update cat_pay_live_private.orders set revision=revision+1 where id=p_id;
 return cat_pay_live_private.project(p_id);
end $x$;
-- No automatic retry. Fresh, independently verified credit detail and Owner approval
-- are required; a reserved action without outcome remains uncertain forever until review.
create function cat_pay_live_private.reserve_action(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_kind text,p_expected int,p_detail bigint) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;e cat_pay_live_private.evidence%rowtype;st jsonb;ref text;ctx jsonb;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,true);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into strict o from cat_pay_live_private.orders where id=p_id for update;
 st:=cat_pay_live_private.project(p_id);
 if not exists(select 1 from cat_pay_live_private.evidence x where x.query_id=(select id from cat_pay_live_private.query_requests where order_id=p_id and kind='payment' order by created_at desc,id desc limit 1) and x.classification='payment_reported') then raise exception 'action_review_required';end if;
 if o.method<>'Credit' or p_event is null or p_kind is null or p_kind not in ('C','N','E','R') or o.revision is distinct from p_expected or (st->>'conflict')::boolean or (st->>'authorized')::int<>o.amount or (st->>'authorizationVoided')::int>0 or (st->>'refunded')::int>0 then raise exception 'action_unavailable';end if;
 select * into e from cat_pay_live_private.evidence where id=p_detail and order_id=p_id and source='credit_detail' and created_at>clock_timestamp()-interval '5 minutes';
 if not found or e.query_id is distinct from (select id from cat_pay_live_private.query_requests where order_id=p_id and kind='credit_detail' order by created_at desc,id desc limit 1) or not exists(select 1 from cat_pay_live_private.query_requests q where q.id=e.query_id and q.created_at>clock_timestamp()-interval '5 minutes') then raise exception 'credit_detail_unverified';end if;
 -- A different next action is possible only after new provider evidence
 -- proves the prior action's outcome; a reserved action is never resubmitted.
 if exists(select 1 from cat_pay_live_private.credit_actions prev where prev.order_id=p_id and (
 prev.kind=p_kind or not exists(select 1 from cat_pay_live_private.query_requests q where q.id=e.query_id and q.created_at>prev.created_at)
 or not ((prev.kind='C' and e.detail->>'captured'=o.amount::text and e.detail->>'state'='closed' and p_kind='R')
 or (prev.kind='E' and e.detail->>'state'='close_cancelled' and e.detail->>'captured'='0' and p_kind='N')))) then raise exception 'action_review_required';end if;
 if p_kind='C' then
  if (st->>'refundRequested')::boolean or e.detail->>'state' is distinct from 'authorized' or e.detail->>'captured' is distinct from '0' then raise exception 'action_unavailable';end if;
 else
  if not (st->>'refundRequested')::boolean or (p_kind='N' and coalesce(e.detail->>'state','') not in ('authorized','close_cancelled')) or (p_kind='E' and e.detail->>'state' is distinct from 'closing') or (p_kind='R' and (e.detail->>'state' is distinct from 'closed' or e.detail->>'captured' is distinct from o.amount::text)) then raise exception 'action_unavailable';end if;
 end if;
 -- Conservative: block daily auto-close interval irrespective of merchant configuration.
 if (clock_timestamp() at time zone 'Asia/Taipei')::time between time '20:15' and time '20:30' then raise exception 'action_unavailable';end if;
 select provider_trade into ref from cat_pay_live_private.money_events where order_id=p_id and kind='authorized';
 insert into cat_pay_live_private.credit_actions values(p_event,p_id,p_kind,o.amount,p_detail,p_user,clock_timestamp());
 update cat_pay_live_private.orders set revision=revision+1 where id=p_id;
 ctx:=cat_pay_live_private.bound_attempt(o.trade_no);
 return ctx||jsonb_build_object('actionId',p_event,'action',p_kind,'providerTradeNo',ref);
end $x$;
create function cat_pay_live_private.record_outcome(p_action uuid,p_outcome text,p_hash text) returns void
language plpgsql security definer set search_path='' as $x$
begin
 insert into cat_pay_live_private.credit_outcomes values(p_action,p_outcome,p_hash,clock_timestamp()) on conflict do nothing;
 if not exists(select 1 from cat_pay_live_private.credit_outcomes where action_id=p_action and outcome=p_outcome and response_hash=p_hash) then raise exception 'request_conflict';end if;
end $x$;

-- PII purge is explicitly owner-triggered; no scheduling or policy defaults.
-- Only expired recipient records with a proved terminal refund/void can be
-- removed in batch A. Fulfillment-completed retention is integrated in batch B.
create function cat_pay_live_private.purge_recipient(p_user uuid,p_session uuid,p_limit int) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare n int;k int;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,true);
 if p_limit is null or p_limit<1 or p_limit>100 then raise exception 'invalid_fields';end if;
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 with due as (select r.order_id from cat_pay_live_private.recipients r where r.erase_after<=clock_timestamp()
 and exists(select 1 from cat_pay_live_private.money_events m where m.order_id=r.order_id and m.kind in ('refunded','authorization_voided'))
 order by r.erase_after,r.order_id limit p_limit for update)
 delete from cat_pay_live_private.recipients r using due where r.order_id=due.order_id;
 get diagnostics n=row_count;
 with due_atm as (select a.evidence_id from cat_pay_live_private.atm_accounts a join cat_pay_live_private.evidence e on e.id=a.evidence_id where e.expires_on<(clock_timestamp() at time zone 'Asia/Taipei')::date or exists(select 1 from cat_pay_live_private.money_events m where m.order_id=e.order_id) order by e.expires_on,e.id limit p_limit for update of a) delete from cat_pay_live_private.atm_accounts a using due_atm where a.evidence_id=due_atm.evidence_id;
 get diagnostics k=row_count;
 return jsonb_build_object('purged',n,'atmPurged',k);
end $x$;
-- Member/guest may read the verified ATM account only before expiry and
-- before payment; never include it in general order or owner projections.
create function cat_pay_live_private.atm_account(p_user uuid,p_session uuid,p_guest text,p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare e cat_pay_live_private.evidence%rowtype;enc jsonb;
begin
 perform cat_pay_live_private.access_order(p_id,p_user,p_session,p_guest);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 if exists(select 1 from cat_pay_live_private.money_events where order_id=p_id) or (select count(distinct digest) from cat_pay_live_private.evidence where order_id=p_id and classification='atm_issued')<>1 then raise exception 'not_found';end if;
 select * into e from cat_pay_live_private.evidence where order_id=p_id and classification='atm_issued' and expires_on>=(clock_timestamp() at time zone 'Asia/Taipei')::date order by id desc limit 1;
 if not found then raise exception 'not_found';end if;
 select envelope into enc from cat_pay_live_private.atm_accounts where evidence_id=e.id;
 if not found then raise exception 'not_found';end if;
 return jsonb_build_object('bankCode',e.bank_code,'expiresOn',e.expires_on,'envelope',enc);
end $x$;


-- Readiness signatures are verified by a separate server-only verifier. The DB
-- treats the service role as the trusted boundary, rechecks owner/config/expiry,
-- and atomically records all release changes. No browser-supplied boolean enables.
create function cat_pay_live_private.release_projection() returns jsonb
language plpgsql security definer set search_path='' as $x$
declare g cat_pay_live_private.release_gate%rowtype;e cat_pay_live_private.release_events%rowtype;st text;
begin
 select * into g from cat_pay_live_private.release_gate where singleton;
 if not found then return jsonb_build_object('revision',0,'state','paused','approvalId',null,'expiresAt',null,'attestationHash',null,'acceptNewPayments',false,'manufacturingReleased',false);end if;
 select * into strict e from cat_pay_live_private.release_events where revision=g.revision;
 st:=case when e.kind='pause' then 'paused' when g.expires_at<=clock_timestamp() then 'stale'
 when e.kind='arm' and cat_pay_live_private.active_approval()=g.approval_id then 'armed'
 when e.kind='prepare' and exists(select 1 from cat_pay_live_private.approvals a join cat_pay_cfg_private.profiles p on p.mode='production' and p.credential_version=a.credential_version and p.policy_version=a.policy_version join public.studio_members m on m.user_id=a.owner_id and m.active and m.role='owner' where a.id=g.approval_id) then 'prepared' else 'stale' end;
 return jsonb_build_object('revision',g.revision,'state',st,'approvalId',g.approval_id,'expiresAt',g.expires_at,'attestationHash',e.attestation_hash,'acceptNewPayments',st='armed','manufacturingReleased',false);
end $x$;
create function cat_pay_live_private.release_context(p_user uuid,p_session uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare p cat_pay_cfg_private.profiles%rowtype;d jsonb;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 select * into strict p from cat_pay_cfg_private.profiles where mode='production';
 select policy into d from cat_pay_cfg_private.policies where mode='production' and version=p.policy_version;
 return jsonb_build_object('credentialVersion',p.credential_version,'policyVersion',p.policy_version,'policy',d,'gate',cat_pay_live_private.release_projection());
end $x$;
create function cat_pay_live_private.release_apply(p_user uuid,p_session uuid,p_event uuid,p_expected int,p_kind text,p_proof jsonb,p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare g cat_pay_live_private.release_gate%rowtype;e cat_pay_live_private.release_events%rowtype;old cat_pay_live_private.release_events%rowtype;p cat_pay_cfg_private.profiles%rowtype;aid uuid;cv int;pv int;days int;until_at timestamptz;now_at timestamptz;current_revision int;
begin
 if p_event is null or p_expected is null or p_expected<0 or p_kind is null or p_kind not in ('prepare','arm','pause') then raise exception 'invalid_fields';end if;
 perform cat_pay_cfg_private.owner_check(p_user,p_session,p_kind<>'pause');
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into g from cat_pay_live_private.release_gate where singleton for update;
 current_revision:=coalesce(g.revision,0);
 select * into old from cat_pay_live_private.release_events where event_id=p_event;
 if found then
  if old.actor_id<>p_user or old.expected_revision<>p_expected or old.kind<>p_kind or old.attestation_hash is distinct from p_hash or old.attestation is distinct from p_proof or (p_kind<>'pause' and old.approval_id::text is distinct from p_proof->>'approvalId') then raise exception 'request_conflict';end if;
  return cat_pay_live_private.release_projection();
 end if;
 if p_kind='pause' then
  if p_proof is not null or p_hash is not null or p_expected>current_revision then raise exception 'invalid_fields';end if;
  if current_revision=0 then return cat_pay_live_private.release_projection();end if;
  if current_revision>=1000000 then
   if not g.enabled then return cat_pay_live_private.release_projection();end if;
   raise exception 'release_limit';
  end if;
  update cat_pay_live_private.release_gate set enabled=false,revision=current_revision+1 where singleton;
  insert into cat_pay_live_private.release_events(revision,event_id,expected_revision,actor_id,approval_id,kind) values(current_revision+1,p_event,p_expected,p_user,g.approval_id,'pause');
  return cat_pay_live_private.release_projection();
 end if;
 if current_revision<>p_expected then raise exception 'revision_conflict';end if;
 if current_revision>=999999 then raise exception 'release_limit';end if;
 if jsonb_typeof(p_proof) is distinct from 'object' or octet_length(p_proof::text)>8192 or coalesce(p_proof->>'signature','') !~ '^[A-Za-z0-9_-]{86} or coalesce(p_hash,'') !~ '^[a-f0-9]{64}$' or coalesce(p_proof->>'policyHash','') !~ '^[a-f0-9]{64}$' or coalesce(p_proof->>'commercialHash','') !~ '^[a-f0-9]{64}$' or coalesce(p_proof->>'privacyHash','') !~ '^[a-f0-9]{64}$' then raise exception 'readiness_required';end if;
 aid:=(p_proof->>'approvalId')::uuid;cv:=(p_proof->>'credentialVersion')::int;pv:=(p_proof->>'policyVersion')::int;days:=(p_proof->>'retentionDays')::int;until_at:=(p_proof->>'expiresAt')::timestamptz;now_at:=clock_timestamp();
 if aid is null or cv is null or cv<1 or pv is null or pv<1 or days is null or days<1 or days>3650 or until_at is null or until_at<=now_at or until_at>now_at+interval '30 minutes' then raise exception 'readiness_required';end if;
 select * into strict p from cat_pay_cfg_private.profiles where mode='production' for share;
 if p.credential_version<>cv or p.policy_version<>pv then raise exception 'readiness_required';end if;
 if p_kind='prepare' then
  if g.enabled is true then raise exception 'pause_required';end if;
  if exists(select 1 from cat_pay_live_private.approvals where id=aid) then raise exception 'request_conflict';end if;
  insert into cat_pay_live_private.approvals(id,credential_version,policy_version,policy_hash,commercial_hash,privacy_hash,retention_days,owner_id) values(aid,cv,pv,p_proof->>'policyHash',p_proof->>'commercialHash',p_proof->>'privacyHash',days,p_user);
  insert into cat_pay_live_private.release_gate(singleton,approval_id,revision,enabled,expires_at) values(true,aid,current_revision+1,false,until_at)
  on conflict(singleton) do update set approval_id=excluded.approval_id,revision=excluded.revision,enabled=false,expires_at=excluded.expires_at;
 else
  select * into e from cat_pay_live_private.release_events where revision=current_revision;
  if e.kind is distinct from 'prepare' or e.actor_id is distinct from p_user or e.approval_id is distinct from aid or e.attestation_hash is distinct from p_hash or e.attestation is distinct from p_proof or g.expires_at is distinct from until_at or g.expires_at<=clock_timestamp() then raise exception 'readiness_required';end if;
  update cat_pay_live_private.release_gate set enabled=true,revision=current_revision+1 where singleton;
 end if;
 insert into cat_pay_live_private.release_events(revision,event_id,expected_revision,actor_id,approval_id,kind,attestation_hash,attestation) values(current_revision+1,p_event,p_expected,p_user,aid,p_kind,p_hash,p_proof);
 return cat_pay_live_private.release_projection();
end $x$;


-- No guest capability can authorize access after claim. Only the original
-- member can replay an identical claim; a second member cannot transfer it.
create function cat_pay_live_private.claim_order(p_user uuid,p_session uuid,p_id uuid,p_capability text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;
begin
 if p_user is null or p_capability is null or p_capability !~ '^[a-f0-9]{64}$' then raise exception 'forbidden';end if;
 perform cat_pay_live_private.actor(p_user,p_session,null,false);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into o from cat_pay_live_private.orders where id=p_id for update;
 if not found then raise exception 'not_found';end if;
 if o.member_id is not null then
  if o.member_id=p_user and exists(select 1 from cat_pay_live_private.claims where order_id=p_id and member_id=p_user and capability_hash=p_capability) then return cat_pay_live_private.project(p_id);end if;
  raise exception 'not_found';
 end if;
 if o.guest_hash is distinct from p_capability then raise exception 'not_found';end if;
 insert into cat_pay_live_private.claims(order_id,member_id,capability_hash) values(p_id,p_user,p_capability);
 update cat_pay_live_private.orders set member_id=p_user,guest_hash=null,revision=revision+1 where id=p_id;
 return cat_pay_live_private.project(p_id);
end $x$;
-- Keyset pagination; never return contact details, capability hashes or raw evidence.
create function cat_pay_live_private.order_list(p_user uuid,p_session uuid,p_owner boolean,p_cursor uuid,p_limit int) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare cursor_at timestamptz;items jsonb;next_id uuid;n int;
begin
 if p_user is null or p_owner is null or p_limit is null or p_limit<1 or p_limit>30 then raise exception 'invalid_fields';end if;
 if p_owner then perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 else perform cat_pay_live_private.actor(p_user,p_session,null,false);end if;
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 if p_cursor is not null then
  select created_at into cursor_at from cat_pay_live_private.orders where id=p_cursor and (p_owner or member_id=p_user);
  if not found then raise exception 'not_found';end if;
 end if;
 with page as (select id,created_at from cat_pay_live_private.orders where (p_owner or member_id=p_user) and (p_cursor is null or (created_at,id)<(cursor_at,p_cursor)) order by created_at desc,id desc limit p_limit+1),
 numbered as (select id,created_at,row_number() over(order by created_at desc,id desc) rn from page)
 select coalesce(jsonb_agg(cat_pay_live_private.project(id) order by rn) filter(where rn<=p_limit),'[]'::jsonb),count(*),(array_agg(id order by rn) filter(where rn<=p_limit))[p_limit] into items,n,next_id from numbered;
 return jsonb_build_object('items',items,'nextCursor',case when n>p_limit then next_id else null end);
end $x$;
-- Held design review requires the latest reserved observations to be complete
-- and consistent. Pending or failed observations cannot inherit an older approval.
create function cat_pay_live_private.work_reviewable(p_id uuid,p_state jsonb) returns boolean
language sql security definer set search_path='' as $x$
 select not coalesce((p_state->>'conflict')::boolean,true)
 and not coalesce((p_state->>'refundRequested')::boolean,true)
 and coalesce((p_state->>'balance')::int=(p_state->>'total')::int,false)
 and exists(select 1 from cat_pay_live_private.evidence e where e.query_id=(select id from cat_pay_live_private.query_requests where order_id=p_id and kind='payment' order by created_at desc,id desc limit 1) and e.classification='payment_reported')
 and (p_state->>'payment'='ATM' or exists(select 1 from cat_pay_live_private.evidence e where e.query_id=(select id from cat_pay_live_private.query_requests where order_id=p_id and kind='credit_detail' order by created_at desc,id desc limit 1) and e.classification='credit_detail' and e.detail->>'state'='closed' and e.detail->>'captured'=p_state->>'total' and e.detail->>'refunded'='0'))
$x$;
create function cat_pay_live_private.owner_order(p_user uuid,p_session uuid,p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;st jsonb;review jsonb;ev jsonb;qs jsonb;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into o from cat_pay_live_private.orders where id=p_id;
 if not found then raise exception 'not_found';end if;
 st:=cat_pay_live_private.project(p_id);
 select jsonb_build_object('revision',w.review_revision,'packetHash',w.packet_hash,'current',w.review_revision=o.revision and cat_pay_live_private.work_reviewable(p_id,st)) into review from cat_pay_live_private.work_reviews w where order_id=p_id order by review_revision desc limit 1;
 select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'source',x.source,'classification',x.classification,'createdAt',x.created_at) order by x.id desc),'[]'::jsonb) into ev from (select id,source,classification,created_at from cat_pay_live_private.evidence where order_id=p_id order by id desc limit 20) x;
 select coalesce(jsonb_agg(jsonb_build_object('id',z.id,'kind',z.kind,'createdAt',z.created_at,'state',case when e.id is not null then 'observed' when f.query_id is not null then 'unknown_or_failed' else 'reserved' end,'failureStage',f.stage) order by z.created_at desc,z.id desc),'[]'::jsonb) into qs from (select id,kind,created_at from cat_pay_live_private.query_requests where order_id=p_id order by created_at desc,id desc limit 20) z left join cat_pay_live_private.evidence e on e.query_id=z.id left join cat_pay_live_private.query_failures f on f.query_id=z.id;
 return jsonb_build_object('order',st,'snapshot',o.snapshot,'review',review,'evidence',ev,'queries',qs,'tradeNo',o.trade_no,'attemptReserved',exists(select 1 from cat_pay_live_private.attempts where order_id=p_id),'recipientAvailable',exists(select 1 from cat_pay_live_private.recipients where order_id=p_id and erase_after>clock_timestamp()));
end $x$;
-- Design review is an audit record, never manufacturing permission.
create function cat_pay_live_private.review_work(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_expected int,p_design text,p_manifest text,p_packet text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;old cat_pay_live_private.work_reviews%rowtype;st jsonb;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,true);
 if p_event is null or p_expected is null or p_expected<0 or coalesce(p_design,'') !~ '^[a-f0-9]{64}$' or coalesce(p_manifest,'') !~ '^[a-f0-9]{64}$' or coalesce(p_packet,'') !~ '^[a-f0-9]{64}$' then raise exception 'invalid_fields';end if;
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into o from cat_pay_live_private.orders where id=p_id for update;
 if not found then raise exception 'not_found';end if;
 select * into old from cat_pay_live_private.work_reviews where event_id=p_event;
 if found then
  if old.order_id<>p_id or old.owner_id<>p_user or old.expected_revision<>p_expected or old.design_hash<>p_design or old.manifest_hash<>p_manifest or old.packet_hash<>p_packet then raise exception 'request_conflict';end if;
  return cat_pay_live_private.owner_order(p_user,p_session,p_id);
 end if;
 st:=cat_pay_live_private.project(p_id);
 if o.revision<>p_expected then raise exception 'revision_conflict';end if;
 if o.snapshot->>'designHash' is distinct from p_design or o.snapshot->>'manifestHash' is distinct from p_manifest or not cat_pay_live_private.work_reviewable(p_id,st) or exists(select 1 from cat_pay_live_private.work_reviews where order_id=p_id and review_revision=o.revision) then raise exception 'review_conflict';end if;
 insert into cat_pay_live_private.work_reviews(event_id,order_id,owner_id,expected_revision,review_revision,design_hash,manifest_hash,packet_hash) values(p_event,p_id,p_user,p_expected,p_expected+1,p_design,p_manifest,p_packet);
 update cat_pay_live_private.orders set revision=revision+1 where id=p_id;
 return cat_pay_live_private.owner_order(p_user,p_session,p_id);
end $x$;

-- Explicit wrapper allowlist. No client grant, no activation or direct table access.
revoke all on all functions in schema cat_pay_live_private from public,anon,authenticated,service_role;
grant execute on function cat_pay_live_private.context(uuid,uuid,text,uuid,uuid) to service_role;
create function public.cat_pay_live_context(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_palette uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.context(p_user,p_session,p_guest,p_id,p_palette) $x$;
revoke all on function public.cat_pay_live_context(uuid,uuid,text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_context(uuid,uuid,text,uuid,uuid) to service_role;
grant execute on function cat_pay_live_private.create_order(uuid,uuid,text,uuid,uuid,text,text,jsonb,jsonb,uuid,text,text) to service_role;
create function public.cat_pay_live_create_order(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_approval uuid,p_policy_hash text,p_input_mac text,p_snapshot jsonb,p_envelope jsonb,p_palette uuid,p_merchant text,p_trade text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.create_order(p_user,p_session,p_guest,p_id,p_approval,p_policy_hash,p_input_mac,p_snapshot,p_envelope,p_palette,p_merchant,p_trade) $x$;
revoke all on function public.cat_pay_live_create_order(uuid,uuid,text,uuid,uuid,text,text,jsonb,jsonb,uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_create_order(uuid,uuid,text,uuid,uuid,text,text,jsonb,jsonb,uuid,text,text) to service_role;
grant execute on function cat_pay_live_private.detail(uuid,uuid,text,uuid) to service_role;
create function public.cat_pay_live_detail(p_user uuid,p_session uuid,p_guest text,p_id uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.detail(p_user,p_session,p_guest,p_id) $x$;
revoke all on function public.cat_pay_live_detail(uuid,uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_detail(uuid,uuid,text,uuid) to service_role;
grant execute on function cat_pay_live_private.recipient(uuid,uuid,uuid,uuid,text) to service_role;
create function public.cat_pay_live_recipient(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_purpose text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.recipient(p_user,p_session,p_id,p_event,p_purpose) $x$;
revoke all on function public.cat_pay_live_recipient(uuid,uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_recipient(uuid,uuid,uuid,uuid,text) to service_role;
grant execute on function cat_pay_live_private.bound_attempt(text) to service_role;
create function public.cat_pay_live_bound_attempt(p_trade text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.bound_attempt(p_trade) $x$;
revoke all on function public.cat_pay_live_bound_attempt(text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_bound_attempt(text) to service_role;
grant execute on function cat_pay_live_private.reserve_form(uuid,uuid,text,uuid,uuid) to service_role;
create function public.cat_pay_live_reserve_form(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_event uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.reserve_form(p_user,p_session,p_guest,p_id,p_event) $x$;
revoke all on function public.cat_pay_live_reserve_form(uuid,uuid,text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_reserve_form(uuid,uuid,text,uuid,uuid) to service_role;
grant execute on function cat_pay_live_private.reserve_query(uuid,uuid,uuid,uuid,text) to service_role;
create function public.cat_pay_live_reserve_query(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_kind text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.reserve_query(p_user,p_session,p_id,p_event,p_kind) $x$;
revoke all on function public.cat_pay_live_reserve_query(uuid,uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_reserve_query(uuid,uuid,uuid,uuid,text) to service_role;
grant execute on function cat_pay_live_private.record_query_failure(uuid,uuid,text) to service_role;
create function public.cat_pay_live_record_query_failure(p_id uuid,p_query uuid,p_stage text) returns void language sql security invoker set search_path='' as $x$ select cat_pay_live_private.record_query_failure(p_id,p_query,p_stage) $x$;
revoke all on function public.cat_pay_live_record_query_failure(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_record_query_failure(uuid,uuid,text) to service_role;
grant execute on function cat_pay_live_private.record(uuid,jsonb,uuid) to service_role;
create function public.cat_pay_live_record(p_id uuid,p_receipt jsonb,p_query uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.record(p_id,p_receipt,p_query) $x$;
revoke all on function public.cat_pay_live_record(uuid,jsonb,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_record(uuid,jsonb,uuid) to service_role;
grant execute on function cat_pay_live_private.request_refund(uuid,uuid,text,uuid,uuid) to service_role;
create function public.cat_pay_live_request_refund(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_event uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.request_refund(p_user,p_session,p_guest,p_id,p_event) $x$;
revoke all on function public.cat_pay_live_request_refund(uuid,uuid,text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_request_refund(uuid,uuid,text,uuid,uuid) to service_role;
grant execute on function cat_pay_live_private.reserve_action(uuid,uuid,uuid,uuid,text,int,bigint) to service_role;
create function public.cat_pay_live_reserve_action(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_kind text,p_expected int,p_detail bigint) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.reserve_action(p_user,p_session,p_id,p_event,p_kind,p_expected,p_detail) $x$;
revoke all on function public.cat_pay_live_reserve_action(uuid,uuid,uuid,uuid,text,int,bigint) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_reserve_action(uuid,uuid,uuid,uuid,text,int,bigint) to service_role;
grant execute on function cat_pay_live_private.record_outcome(uuid,text,text) to service_role;
create function public.cat_pay_live_record_outcome(p_action uuid,p_outcome text,p_hash text) returns void language sql security invoker set search_path='' as $x$ select cat_pay_live_private.record_outcome(p_action,p_outcome,p_hash) $x$;
revoke all on function public.cat_pay_live_record_outcome(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_record_outcome(uuid,text,text) to service_role;
grant execute on function cat_pay_live_private.purge_recipient(uuid,uuid,int) to service_role;
create function public.cat_pay_live_purge_recipient(p_user uuid,p_session uuid,p_limit int) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.purge_recipient(p_user,p_session,p_limit) $x$;
revoke all on function public.cat_pay_live_purge_recipient(uuid,uuid,int) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_purge_recipient(uuid,uuid,int) to service_role;
grant execute on function cat_pay_live_private.atm_account(uuid,uuid,text,uuid) to service_role;
create function public.cat_pay_live_atm_account(p_user uuid,p_session uuid,p_guest text,p_id uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.atm_account(p_user,p_session,p_guest,p_id) $x$;
revoke all on function public.cat_pay_live_atm_account(uuid,uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_atm_account(uuid,uuid,text,uuid) to service_role;
grant execute on function cat_pay_live_private.release_context(uuid,uuid) to service_role;
create function public.cat_pay_live_release_context(p_user uuid,p_session uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.release_context(p_user,p_session) $x$;
revoke all on function public.cat_pay_live_release_context(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_release_context(uuid,uuid) to service_role;
grant execute on function cat_pay_live_private.release_apply(uuid,uuid,uuid,int,text,jsonb,text) to service_role;
create function public.cat_pay_live_release_apply(p_user uuid,p_session uuid,p_event uuid,p_expected int,p_kind text,p_proof jsonb,p_hash text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.release_apply(p_user,p_session,p_event,p_expected,p_kind,p_proof,p_hash) $x$;
revoke all on function public.cat_pay_live_release_apply(uuid,uuid,uuid,int,text,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_release_apply(uuid,uuid,uuid,int,text,jsonb,text) to service_role;
grant execute on function cat_pay_live_private.claim_order(uuid,uuid,uuid,text) to service_role;
create function public.cat_pay_live_claim_order(p_user uuid,p_session uuid,p_id uuid,p_capability text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.claim_order(p_user,p_session,p_id,p_capability) $x$;
revoke all on function public.cat_pay_live_claim_order(uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_claim_order(uuid,uuid,uuid,text) to service_role;
grant execute on function cat_pay_live_private.order_list(uuid,uuid,boolean,uuid,int) to service_role;
create function public.cat_pay_live_order_list(p_user uuid,p_session uuid,p_owner boolean,p_cursor uuid,p_limit int) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.order_list(p_user,p_session,p_owner,p_cursor,p_limit) $x$;
revoke all on function public.cat_pay_live_order_list(uuid,uuid,boolean,uuid,int) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_order_list(uuid,uuid,boolean,uuid,int) to service_role;
grant execute on function cat_pay_live_private.owner_order(uuid,uuid,uuid) to service_role;
create function public.cat_pay_live_owner_order(p_user uuid,p_session uuid,p_id uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.owner_order(p_user,p_session,p_id) $x$;
revoke all on function public.cat_pay_live_owner_order(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_owner_order(uuid,uuid,uuid) to service_role;
grant execute on function cat_pay_live_private.review_work(uuid,uuid,uuid,uuid,int,text,text,text) to service_role;
create function public.cat_pay_live_review_work(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_expected int,p_design text,p_manifest text,p_packet text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.review_work(p_user,p_session,p_id,p_event,p_expected,p_design,p_manifest,p_packet) $x$;
revoke all on function public.cat_pay_live_review_work(uuid,uuid,uuid,uuid,int,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_review_work(uuid,uuid,uuid,uuid,int,text,text,text) to service_role;
-- Runtime-only readiness proof. The signature is returned exclusively to the trusted server.
create function public.cat_pay_live_runtime_context() returns jsonb language plpgsql security definer set search_path='' as $x$
declare g jsonb; e jsonb; p cat_pay_cfg_private.profiles%rowtype; d jsonb;
begin
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 g:=cat_pay_live_private.release_projection();
 select attestation into e from cat_pay_live_private.release_events where revision=(g->>'revision')::int;
 select * into strict p from cat_pay_cfg_private.profiles where mode='production';
 select policy into d from cat_pay_cfg_private.policies where mode='production' and version=p.policy_version;
 return jsonb_build_object('gate',g,'attestation',e,'credentialVersion',p.credential_version,'policyVersion',p.policy_version,'policy',d);
end $x$;
revoke all on function public.cat_pay_live_runtime_context() from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_runtime_context() to service_role;
create function cat_pay_live_private.runtime_check(p_runtime_hash text,p_runtime_revision int) returns void language plpgsql security definer set search_path='' as $x$
begin
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 if p_runtime_hash is null or p_runtime_revision is null or not exists(select 1 from cat_pay_live_private.release_gate g join cat_pay_live_private.release_events e on e.revision=g.revision where g.singleton and g.revision=p_runtime_revision and e.attestation_hash=p_runtime_hash and e.kind='arm' and cat_pay_live_private.active_approval()=g.approval_id) then raise exception 'checkout_disabled';end if;
end $x$;
revoke all on function cat_pay_live_private.runtime_check(text,int) from public,anon,authenticated,service_role;
create function public.cat_pay_live_guarded_context(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_palette uuid,p_runtime_hash text,p_runtime_revision int) returns jsonb language plpgsql security definer set search_path='' as $x$
begin
 perform cat_pay_live_private.actor(p_user,p_session,p_guest,p_id is null);
 perform cat_pay_live_private.runtime_check(p_runtime_hash,p_runtime_revision);
 return cat_pay_live_private.context(p_user,p_session,p_guest,p_id,p_palette);
end $x$;
revoke all on function public.cat_pay_live_guarded_context(uuid,uuid,text,uuid,uuid,text,int) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_guarded_context(uuid,uuid,text,uuid,uuid,text,int) to service_role;
create function public.cat_pay_live_guarded_create_order(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_approval uuid,p_policy_hash text,p_input_mac text,p_snapshot jsonb,p_envelope jsonb,p_palette uuid,p_merchant text,p_trade text,p_runtime_hash text,p_runtime_revision int) returns jsonb language plpgsql security definer set search_path='' as $x$
begin
 perform cat_pay_live_private.actor(p_user,p_session,p_guest,false);
 perform cat_pay_live_private.runtime_check(p_runtime_hash,p_runtime_revision);
 return cat_pay_live_private.create_order(p_user,p_session,p_guest,p_id,p_approval,p_policy_hash,p_input_mac,p_snapshot,p_envelope,p_palette,p_merchant,p_trade);
end $x$;
revoke all on function public.cat_pay_live_guarded_create_order(uuid,uuid,text,uuid,uuid,text,text,jsonb,jsonb,uuid,text,text,text,int) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_guarded_create_order(uuid,uuid,text,uuid,uuid,text,text,jsonb,jsonb,uuid,text,text,text,int) to service_role;
create function public.cat_pay_live_guarded_reserve_form(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_event uuid,p_runtime_hash text,p_runtime_revision int) returns jsonb language plpgsql security definer set search_path='' as $x$
begin
 perform cat_pay_live_private.actor(p_user,p_session,p_guest,false);
 perform cat_pay_live_private.runtime_check(p_runtime_hash,p_runtime_revision);
 return cat_pay_live_private.reserve_form(p_user,p_session,p_guest,p_id,p_event);
end $x$;
revoke all on function public.cat_pay_live_guarded_reserve_form(uuid,uuid,text,uuid,uuid,text,int) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_guarded_reserve_form(uuid,uuid,text,uuid,uuid,text,int) to service_role;
notify pgrst,'reload schema';
commit;
 and attestation_hash is not null and attestation is not null and octet_length(attestation::text)<=8192))
);
create table cat_pay_live_private.orders(
 id uuid primary key, approval_id uuid not null references cat_pay_live_private.approvals(id),
 member_id uuid,guest_hash text,
 input_mac text not null check(input_mac ~ '^[a-f0-9]{64}$'),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=1100000),
 palette_id uuid not null references public.studio_palette_versions(id),
 merchant_id text not null check(merchant_id ~ '^[0-9]{1,10}$'),
 trade_no text not null unique check(trade_no ~ '^CL[A-F0-9]{16}$'),
 amount integer not null check(amount between 1 and 1000000),
 method text not null check(method in ('Credit','ATM')),
 revision integer not null default 0 check(revision>=0),
 created_at timestamptz not null default now(),
 check((member_id is not null and guest_hash is null) or (member_id is null and guest_hash is not null and guest_hash ~ '^[a-f0-9]{64}$'))
);
create index live_member_orders on cat_pay_live_private.orders(member_id,created_at desc,id desc);
create table cat_pay_live_private.claims(
 order_id uuid primary key references cat_pay_live_private.orders(id),member_id uuid not null,
 capability_hash text not null check(capability_hash ~ '^[a-f0-9]{64}$'),claimed_at timestamptz not null default clock_timestamp()
);
create table cat_pay_live_private.work_reviews(
 event_id uuid primary key,order_id uuid not null references cat_pay_live_private.orders(id),owner_id uuid not null,
 expected_revision integer not null check(expected_revision>=0),review_revision integer not null check(review_revision=expected_revision+1),
 design_hash text not null check(design_hash ~ '^[a-f0-9]{64}$'),manifest_hash text not null check(manifest_hash ~ '^[a-f0-9]{64}$'),
 packet_hash text not null check(packet_hash ~ '^[a-f0-9]{64}$'),created_at timestamptz not null default clock_timestamp(),unique(order_id,review_revision)
);
create table cat_pay_live_private.recipients(
 order_id uuid primary key references cat_pay_live_private.orders(id),
 envelope jsonb not null,
 erase_after timestamptz not null,
 check(jsonb_typeof(envelope)='object' and octet_length(envelope::text)<=4096)
);
create table cat_pay_live_private.recipient_access(
 event_id uuid primary key,order_id uuid not null references cat_pay_live_private.orders(id),
 owner_id uuid not null,accessed_at timestamptz not null default now(),
 purpose text not null check(purpose in ('fulfillment','customer_support'))
);
create table cat_pay_live_private.attempts(
 order_id uuid primary key references cat_pay_live_private.orders(id),
 reservation_id uuid not null unique,gate_revision integer not null,
 trade_date timestamptz not null default clock_timestamp()
);
create table cat_pay_live_private.query_requests(
 id uuid primary key,order_id uuid not null references cat_pay_live_private.orders(id),
 kind text not null check(kind in ('payment','credit_detail')),
 created_at timestamptz not null default clock_timestamp()
);
-- A failed/ambiguous request does not become financial evidence. Its durable
-- journal retains only a bounded diagnostic stage, never raw provider payloads.
create table cat_pay_live_private.query_failures(
 query_id uuid primary key references cat_pay_live_private.query_requests(id),
 stage text not null check(stage in ('request_preparation','transport_or_response','record_unconfirmed')),
 created_at timestamptz not null default clock_timestamp()
);
create table cat_pay_live_private.evidence(
 id bigint generated always as identity primary key,
 order_id uuid not null references cat_pay_live_private.orders(id),
 source text not null check(source in ('return_url','query_response','atm_notice','credit_detail')),
 digest text not null check(digest ~ '^[a-f0-9]{64}$'),
 query_id uuid unique references cat_pay_live_private.query_requests(id),
 classification text not null check(classification in ('payment_reported','not_confirmed','unknown_or_failed','simulation_ignored','atm_issued','credit_detail')),
 provider_trade text, payment_type text,payment_date text, credit_ref text,
 expires_on date, bank_code text,
 detail jsonb,created_at timestamptz not null default clock_timestamp(),
 check((source in ('query_response','credit_detail'))=(query_id is not null)),
 check((classification='atm_issued' and expires_on is not null and bank_code ~ '^[0-9]{3}$') or (classification<>'atm_issued' and expires_on is null and bank_code is null)),
 check((classification='credit_detail')=(detail is not null))
);
create unique index live_callback_digest on cat_pay_live_private.evidence(order_id,source,digest) where query_id is null;
create index live_provider_evidence on cat_pay_live_private.evidence(provider_trade) where classification='payment_reported';
create table cat_pay_live_private.atm_accounts(evidence_id bigint primary key references cat_pay_live_private.evidence(id),envelope jsonb not null check(jsonb_typeof(envelope)='object' and octet_length(envelope::text)<=4096));
-- Financial facts, not a mutable balance. Payout to bank is NOT inferred.
create table cat_pay_live_private.money_events(
 order_id uuid not null references cat_pay_live_private.orders(id),
 kind text not null check(kind in ('authorized','captured','atm_received','refunded','authorization_voided')),
 evidence_id bigint not null references cat_pay_live_private.evidence(id),
 amount integer not null check(amount between 1 and 1000000),
 merchant_id text not null,provider_trade text not null,
 created_at timestamptz not null default now(),
 primary key(order_id,kind),unique(merchant_id,provider_trade,kind)
);
create table cat_pay_live_private.refund_requests(
 order_id uuid primary key references cat_pay_live_private.orders(id),
 request_id uuid not null unique,requested_at timestamptz not null default now()
);
-- Durable intent and uncertainty journal. A reserved dispatch is never auto retried.
create table cat_pay_live_private.credit_actions(
 id uuid primary key,order_id uuid not null references cat_pay_live_private.orders(id),
 kind text not null check(kind in ('C','N','E','R')),
 amount integer not null check(amount between 1 and 1000000),
 detail_evidence bigint not null references cat_pay_live_private.evidence(id),
 owner_id uuid not null,created_at timestamptz not null default now(),
 unique(order_id,kind)
);
create table cat_pay_live_private.credit_outcomes(
 action_id uuid primary key references cat_pay_live_private.credit_actions(id),
 outcome text not null check(outcome in ('accepted_unconfirmed','unknown_or_failed')),
 response_hash text not null check(response_hash ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default now()
);
do $acl$ declare t text;begin
 foreach t in array array['approvals','release_gate','release_events','orders','claims','work_reviews','recipients','recipient_access','attempts','query_requests','query_failures','evidence','atm_accounts','money_events','refund_requests','credit_actions','credit_outcomes'] loop
  execute format('alter table cat_pay_live_private.%I enable row level security',t);
  execute format('revoke all on table cat_pay_live_private.%I from public,anon,authenticated,service_role',t);
 end loop;
end $acl$;
create function cat_pay_live_private.actor(p_user uuid,p_session uuid,p_guest text,p_quote boolean) returns void
language plpgsql security definer set search_path='' as $x$
begin
 if p_user is null then
  if p_session is not null or (not p_quote and (p_guest is null or p_guest !~ '^[a-f0-9]{64}$')) or (p_quote and p_guest is not null) then raise exception 'forbidden';end if;
 else
  if p_guest is not null or p_session is null or public.cat_account_session_active(p_user,p_session) is distinct from true then raise exception 'forbidden';end if;
  perform 1 from auth.users where id=p_user and role='authenticated' and email_confirmed_at is not null and is_anonymous is false and (banned_until is null or banned_until<=now()) for share;
  if not found then raise exception 'forbidden';end if;
  perform 1 from auth.sessions where id=p_session and user_id=p_user and (not_after is null or not_after>now()) for share;
  if not found then raise exception 'forbidden';end if;
 end if;
end $x$;
create function cat_pay_live_private.access_order(p_id uuid,p_user uuid,p_session uuid,p_guest text) returns void
language plpgsql security definer set search_path='' as $x$
begin
 perform cat_pay_live_private.actor(p_user,p_session,p_guest,false);
 -- Serialize the ownership check with claim_order and all order operations.
 -- A waiting guest cannot pass authorization using the pre-claim snapshot.
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 perform 1 from cat_pay_live_private.orders where id=p_id and ((p_user is not null and member_id=p_user) or (p_user is null and guest_hash=p_guest));
 if not found then raise exception 'not_found';end if;
end $x$;
create function cat_pay_live_private.active_approval() returns uuid
language sql security definer set search_path='' as $x$
 select a.id from cat_pay_live_private.release_gate g join cat_pay_live_private.approvals a on a.id=g.approval_id
 join cat_pay_cfg_private.profiles p on p.mode='production' and p.credential_version=a.credential_version and p.policy_version=a.policy_version
 join public.studio_members m on m.user_id=a.owner_id and m.active and m.role='owner'
 where g.singleton and g.enabled and g.expires_at>clock_timestamp()
 and exists(select 1 from cat_pay_live_private.release_events e where e.revision=g.revision and e.approval_id=g.approval_id and e.kind='arm')
$x$;
create function cat_pay_live_private.context(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_palette uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;a cat_pay_live_private.approvals%rowtype;aid uuid;d jsonb;e jsonb;v record;
begin
 perform cat_pay_live_private.actor(p_user,p_session,p_guest,p_id is null);
 if p_id is not null then perform pg_catalog.pg_advisory_xact_lock(485020,1);end if;
 select * into o from cat_pay_live_private.orders where id=p_id;
 if found then
  perform cat_pay_live_private.access_order(p_id,p_user,p_session,p_guest);
  if o.palette_id<>p_palette then raise exception 'request_conflict';end if;aid:=o.approval_id;
 else
  aid:=cat_pay_live_private.active_approval();
  if aid is null then raise exception 'checkout_disabled';end if;
  perform 1 from public.studio_config where singleton and active_version=p_palette;
  if not found then raise exception 'palette_mismatch';end if;
 end if;
 select * into strict a from cat_pay_live_private.approvals where id=aid;
 select policy into d from cat_pay_cfg_private.policies where mode='production' and version=a.policy_version;
 select s.decrypted_secret::jsonb into e from cat_pay_cfg_private.credentials c join vault.decrypted_secrets s on s.id=c.vault_id where c.mode='production' and c.version=a.credential_version;
 select id,palette,geometry into v from public.studio_palette_versions where id=p_palette;
 if not found or e is null or not cat_pay_cfg_private.valid_policy(d) then raise exception 'policy_unavailable';end if;
 return jsonb_build_object('review',jsonb_build_object('reviewId',a.id,'mode','production','credentialVersion',a.credential_version,'policyVersion',a.policy_version,'policy',d,'reviewed',true),'policyHash',a.policy_hash,'trustedPalette',jsonb_build_object('id',v.id,'palette',v.palette,'geometry',v.geometry),'credentialRow',jsonb_build_object('mode','production','version',a.credential_version,'envelope',e));
end $x$;
create function cat_pay_live_private.project(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;au integer;cap integer;atm integer;rf integer;voided integer;conflict boolean;latest_detail jsonb;
begin
 select * into strict o from cat_pay_live_private.orders where id=p_id;
 select coalesce(sum(amount) filter(where kind='authorized'),0),coalesce(sum(amount) filter(where kind='captured'),0),coalesce(sum(amount) filter(where kind='atm_received'),0),coalesce(sum(amount) filter(where kind='refunded'),0),coalesce(sum(amount) filter(where kind='authorization_voided'),0) into au,cap,atm,rf,voided from cat_pay_live_private.money_events where order_id=p_id;
 if au not in (0,o.amount) or cap not in (0,au) or atm not in (0,o.amount) or rf not in (0,cap+atm) or voided not in (0,au) or (voided>0 and cap>0) then raise exception 'ledger_invariant';end if;
 select count(distinct (provider_trade,payment_type,payment_date))>1 into conflict from cat_pay_live_private.evidence where order_id=p_id and classification='payment_reported';
 conflict:=conflict or (select count(distinct credit_ref)>1 from cat_pay_live_private.evidence where order_id=p_id and classification='payment_reported') or exists(select 1 from cat_pay_live_private.evidence a join cat_pay_live_private.evidence b on a.provider_trade=b.provider_trade and a.order_id<>b.order_id join cat_pay_live_private.orders other on other.id=b.order_id and other.merchant_id=o.merchant_id where a.order_id=p_id and a.classification='payment_reported' and b.classification='payment_reported');
 conflict:=conflict or ((au+atm)>0 and exists(select 1 from cat_pay_live_private.query_requests q join cat_pay_live_private.evidence e on e.query_id=q.id where q.id=(select id from cat_pay_live_private.query_requests where order_id=p_id and kind='payment' order by created_at desc,id desc limit 1) and e.classification<>'payment_reported'));
 -- Explicit contradictory latest credit detail is not allowed to erase a fact.
 if o.method='Credit' then
  select e.detail into latest_detail from cat_pay_live_private.evidence e where e.query_id=(select id from cat_pay_live_private.query_requests where order_id=p_id and kind='credit_detail' order by created_at desc,id desc limit 1);
  if latest_detail is not null then
   conflict:=conflict or (cap>0 and (latest_detail->>'captured')::int<>cap) or (rf>0 and (latest_detail->>'refunded')::int<>rf) or (voided>0 and latest_detail->>'state'<>'cancelled');
  end if;
 end if;
 return jsonb_build_object('id',o.id,'mode','production','revision',o.revision,'quantity',(o.snapshot->>'quantity')::int,'pricing',o.snapshot->'pricing','total',o.amount,'payment',o.method,'authorized',au,'captured',cap,'atmReceived',atm,'refunded',rf,'authorizationVoided',voided,'balance',cap+atm-rf,'bankPayoutVerified',false,'conflict',conflict,'refundRequested',exists(select 1 from cat_pay_live_private.refund_requests where order_id=p_id),'manufacturingReleased',false);
end $x$;
create function cat_pay_live_private.create_order(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_approval uuid,p_policy_hash text,p_input_mac text,p_snapshot jsonb,p_envelope jsonb,p_palette uuid,p_merchant text,p_trade text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;a cat_pay_live_private.approvals%rowtype;d jsonb;q int;subtotal int;shipping int;total int;v record;actual jsonb;provided jsonb;
begin
 perform cat_pay_live_private.actor(p_user,p_session,p_guest,false);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into o from cat_pay_live_private.orders where id=p_id for update;
 if found then
  perform cat_pay_live_private.access_order(p_id,p_user,p_session,p_guest);
  if o.approval_id<>p_approval or o.input_mac<>p_input_mac or o.snapshot is distinct from p_snapshot or o.palette_id<>p_palette or o.merchant_id<>p_merchant or o.trade_no<>p_trade then raise exception 'request_conflict';end if;
  return cat_pay_live_private.project(p_id);
 end if;
 perform 1 from cat_pay_live_private.release_gate where singleton for share;
 perform 1 from cat_pay_cfg_private.profiles where mode='production' for share;
 if cat_pay_live_private.active_approval() is distinct from p_approval or p_approval is null then raise exception 'checkout_disabled';end if;
 select * into strict a from cat_pay_live_private.approvals where id=p_approval;
 if p_policy_hash is distinct from a.policy_hash or p_input_mac is null or p_input_mac !~ '^[a-f0-9]{64}$' or p_id is null or p_trade is null or p_merchant is null or jsonb_typeof(p_snapshot) is distinct from 'object' or p_snapshot ?| array['recipient','privateRecipient','accessToken','guestHash'] or octet_length(p_snapshot::text)>1100000 then raise exception 'invalid_fields';end if;
 if jsonb_typeof(p_envelope) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_envelope))<>5 or p_envelope->'format' is distinct from '1'::jsonb or coalesce(p_envelope->>'keyId','') !~ '^[A-Za-z0-9_-]{1,32}$' or coalesce(p_envelope->>'iv','') !~ '^[A-Za-z0-9_-]{16}$' or coalesce(p_envelope->>'tag','') !~ '^[A-Za-z0-9_-]{22}$' or coalesce(p_envelope->>'ciphertext','') !~ '^[A-Za-z0-9_-]+$' or length(p_envelope->>'ciphertext')>3500 then raise exception 'invalid_recipient_envelope';end if;
 select policy into d from cat_pay_cfg_private.policies where mode='production' and version=a.policy_version;
 if not cat_pay_cfg_private.valid_policy(d) or (d->>'maxQuantity')::int>5 then raise exception 'policy_unavailable';end if;
 q:=(p_snapshot->>'quantity')::int;
 if q is null or q<1 or q>(d->>'maxQuantity')::int or p_snapshot->>'delivery' is distinct from 'home' or not coalesce((d->'paymentMethods') ? (p_snapshot->>'payment'),false) or coalesce(p_snapshot->>'hardware','') not in ('clip','pin') or coalesce(p_snapshot->>'designHash','') !~ '^[a-f0-9]{64}$' or coalesce(p_snapshot->>'manifestHash','') !~ '^[a-f0-9]{64}$' then raise exception 'invalid_quote';end if;
 subtotal:=q*(d->>'unitPrice')::int;shipping:=case when d->>'freeShippingThreshold' is not null and subtotal>=(d->>'freeShippingThreshold')::int then 0 else (d->>'homeShipping')::int end;total:=subtotal+shipping;
 if p_snapshot->'pricing' is distinct from jsonb_build_object('version','cfg-production-'||a.policy_version,'unit',(d->>'unitPrice')::int,'subtotal',subtotal,'shipping',shipping,'total',total,'currency','TWD') then raise exception 'invalid_quote';end if;
 perform 1 from public.studio_config where singleton and active_version=p_palette for share;
 if not found or p_snapshot->'materials'->>'paletteVersion' is distinct from p_palette::text then raise exception 'palette_mismatch';end if;
 select palette,geometry into v from public.studio_palette_versions where id=p_palette;
 if not found or v.geometry::jsonb is distinct from p_snapshot->'design'->'geometry' then raise exception 'palette_mismatch';end if;
 select jsonb_agg(jsonb_build_object('id',x->>'id','name',x->>'name','hex',upper(x->>'hex')) order by x->>'id') into actual from jsonb_array_elements(v.palette::jsonb) x where x->>'enabled'='true';
 select jsonb_agg(jsonb_build_object('id',x->>'id','name',x->>'name','hex',upper(x->>'hex')) order by x->>'id') into provided from jsonb_array_elements(p_snapshot->'design'->'palette') x;
 if actual is null or actual is distinct from provided or jsonb_typeof(p_snapshot->'materials'->'left') is distinct from 'array' or jsonb_typeof(p_snapshot->'materials'->'right') is distinct from 'array' then raise exception 'palette_mismatch';end if;
 if exists(select 1 from jsonb_array_elements((p_snapshot->'materials'->'left')||(p_snapshot->'materials'->'right')) m where not exists(select 1 from jsonb_array_elements(v.palette::jsonb) x where x->>'enabled'='true' and x->>'id'=m->>'id' and trim(x->>'code')=m->>'code' and upper(x->>'hex')=m->>'hex')) then raise exception 'palette_mismatch';end if;
 insert into cat_pay_live_private.orders(id,approval_id,member_id,guest_hash,input_mac,snapshot,palette_id,merchant_id,trade_no,amount,method) values(p_id,p_approval,p_user,p_guest,p_input_mac,p_snapshot,p_palette,p_merchant,p_trade,total,p_snapshot->>'payment');
 insert into cat_pay_live_private.recipients values(p_id,p_envelope,clock_timestamp()+make_interval(days=>a.retention_days));
 return cat_pay_live_private.project(p_id);
end $x$;
create function cat_pay_live_private.detail(p_user uuid,p_session uuid,p_guest text,p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
begin
 perform cat_pay_live_private.access_order(p_id,p_user,p_session,p_guest);
 return cat_pay_live_private.project(p_id);
end $x$;
create function cat_pay_live_private.recipient(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_purpose text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare r cat_pay_live_private.recipients%rowtype;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,true);
 if p_event is null or p_purpose is null or p_purpose not in ('fulfillment','customer_support') then raise exception 'invalid_fields';end if;
 select * into r from cat_pay_live_private.recipients where order_id=p_id and erase_after>clock_timestamp() for share;
 if not found then raise exception 'not_found';end if;
 insert into cat_pay_live_private.recipient_access values(p_event,p_id,p_user,clock_timestamp(),p_purpose);
 return r.envelope;
end $x$;
create function cat_pay_live_private.bound_attempt(p_trade text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;a cat_pay_live_private.approvals%rowtype;t cat_pay_live_private.attempts%rowtype;d jsonb;e jsonb;
begin
 select * into o from cat_pay_live_private.orders where trade_no=p_trade;
 if not found then raise exception 'not_found';end if;
 select * into t from cat_pay_live_private.attempts where order_id=o.id;
 if not found then raise exception 'not_found';end if;
 select * into strict a from cat_pay_live_private.approvals where id=o.approval_id;
 select policy into d from cat_pay_cfg_private.policies where mode='production' and version=a.policy_version;
 select s.decrypted_secret::jsonb into e from cat_pay_cfg_private.credentials c join vault.decrypted_secrets s on s.id=c.vault_id where c.mode='production' and c.version=a.credential_version;
 if e is null then raise exception 'credential_unavailable';end if;
 return jsonb_build_object('attempt',jsonb_build_object('orderId',o.id,'mode','production','reviewId',a.id,'credentialVersion',a.credential_version,'policyVersion',a.policy_version,'policyHash',a.policy_hash,'merchantId',o.merchant_id,'tradeNo',o.trade_no,'total',o.amount,'payment',o.method,'tradeDate',to_char(t.trade_date at time zone 'Asia/Taipei','YYYY/MM/DD HH24:MI:SS'),'atmExpiryDays',(d->>'atmExpiryDays')::int,'manufacturingReleased',false),'credentialRow',jsonb_build_object('mode','production','version',a.credential_version,'envelope',e));
end $x$;
create function cat_pay_live_private.reserve_form(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_event uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;g cat_pay_live_private.release_gate%rowtype;
begin
 perform cat_pay_live_private.access_order(p_id,p_user,p_session,p_guest);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into strict o from cat_pay_live_private.orders where id=p_id for update;
 if exists(select 1 from cat_pay_live_private.attempts where order_id=p_id) then raise exception 'form_already_reserved';end if;
 select * into g from cat_pay_live_private.release_gate where singleton for share;
 perform 1 from cat_pay_cfg_private.profiles where mode='production' for share;
 if cat_pay_live_private.active_approval() is distinct from o.approval_id or p_event is null then raise exception 'checkout_disabled';end if;
 insert into cat_pay_live_private.attempts(order_id,reservation_id,gate_revision) values(p_id,p_event,g.revision);
 return cat_pay_live_private.bound_attempt(o.trade_no);
end $x$;
create function cat_pay_live_private.reserve_query(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_kind text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;cr text;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 if p_event is null or p_kind is null or p_kind not in ('payment','credit_detail') then raise exception 'invalid_fields';end if;
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into strict o from cat_pay_live_private.orders where id=p_id for update;
 if exists(select 1 from cat_pay_live_private.query_requests where id=p_event) then raise exception 'query_already_reserved';end if;
 if exists(select 1 from cat_pay_live_private.query_requests where order_id=p_id and created_at>clock_timestamp()-interval '60 seconds') then raise exception 'query_limit';end if;
 if p_kind='credit_detail' then
  if o.method<>'Credit' then raise exception 'invalid_fields';end if;
  select min(credit_ref) into cr from cat_pay_live_private.evidence where order_id=p_id and source='return_url' and classification='payment_reported';
  if cr is null or (select count(distinct credit_ref) from cat_pay_live_private.evidence where order_id=p_id and classification='payment_reported')<>1 then raise exception 'credit_detail_unverified';end if;
 end if;
 insert into cat_pay_live_private.query_requests(id,order_id,kind) values(p_event,p_id,p_kind);
 -- A new pending observation invalidates previous revision-bound reviews.
 update cat_pay_live_private.orders set revision=revision+1 where id=p_id;
 return cat_pay_live_private.bound_attempt(o.trade_no)||jsonb_build_object('queryId',p_event,'creditRef',cr);
end $x$;
-- Record uncertainty for an already reserved query, never retry or update
-- evidence. If the record committed before the HTTP acknowledgement was lost,
-- the observed evidence remains authoritative; a failure cannot overwrite it.
create function cat_pay_live_private.record_query_failure(p_id uuid,p_query uuid,p_stage text) returns void
language plpgsql security definer set search_path='' as $x$
begin
 if p_stage is null or p_stage not in ('request_preparation','transport_or_response','record_unconfirmed') then raise exception 'invalid_fields';end if;
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 if not exists(select 1 from cat_pay_live_private.query_requests where id=p_query and order_id=p_id) then raise exception 'not_found';end if;
 if exists(select 1 from cat_pay_live_private.evidence where query_id=p_query) then return;end if;
 insert into cat_pay_live_private.query_failures(query_id,stage) values(p_query,p_stage) on conflict do nothing;
end $x$;
-- The trusted server verifies signatures and normalizes provider responses.
-- DB independently binds every receipt to the historical attempt and query reservation.
create function cat_pay_live_private.record(p_id uuid,p_receipt jsonb,p_query uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;a cat_pay_live_private.approvals%rowtype;src text;cls text;ref text;pt text;pd text;cr text;dig text;old cat_pay_live_private.evidence%rowtype;eid bigint;q cat_pay_live_private.query_requests%rowtype;latest_query uuid;st jsonb;matched boolean;detail jsonb;
begin
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into o from cat_pay_live_private.orders where id=p_id for update;
 if not found or not exists(select 1 from cat_pay_live_private.attempts where order_id=p_id) then raise exception 'not_found';end if;
 select * into strict a from cat_pay_live_private.approvals where id=o.approval_id;
 if jsonb_typeof(p_receipt) is distinct from 'object' or octet_length(p_receipt::text)>8192 or p_receipt->>'orderId' is distinct from p_id::text or p_receipt->>'merchantTradeNo' is distinct from o.trade_no or p_receipt->>'amount' is distinct from o.amount::text or p_receipt->>'method' is distinct from o.method or p_receipt->>'credentialVersion' is distinct from a.credential_version::text or p_receipt->>'reviewId' is distinct from a.id::text then raise exception 'evidence_mismatch';end if;
 src:=p_receipt->>'source';cls:=p_receipt->>'classification';ref:=p_receipt->>'providerTradeNo';pt:=p_receipt->>'paymentType';pd:=p_receipt->>'paymentDate';cr:=p_receipt->>'creditRef';dig:=p_receipt->>'digest';detail:=nullif(p_receipt->'detail','null'::jsonb);
 if src is null or cls is null or dig is null or dig !~ '^[a-f0-9]{64}$' or (src in ('query_response','credit_detail')) is distinct from (p_query is not null) then raise exception 'invalid_evidence';end if;
 if p_query is not null then
  select * into q from cat_pay_live_private.query_requests where id=p_query and order_id=p_id;
  if not found or (src='credit_detail') is distinct from (q.kind='credit_detail') then raise exception 'invalid_evidence';end if;
 end if;
 if cls='payment_reported' and (coalesce(ref,'') !~ '^[0-9]{1,20}$' or coalesce(pt,'') !~ ('^'||o.method||'_[A-Za-z0-9_]{1,40}$') or coalesce(pd,'') !~ '^[0-9]{4}/[0-9]{2}/[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$') then raise exception 'invalid_evidence';end if;
 if cls='atm_issued' and (src<>'atm_notice' or o.method<>'ATM' or coalesce(ref,'') !~ '^[0-9]{1,20}$') then raise exception 'invalid_evidence';end if;
 if cls='credit_detail' and (src<>'credit_detail' or o.method<>'Credit' or jsonb_typeof(detail) is distinct from 'object' or (select count(*) from jsonb_object_keys(detail))<>3 or coalesce(detail->>'state','') not in ('authorized','closing','closed','cancelled','close_cancelled','unknown') or coalesce(detail->>'captured','') not in ('0',o.amount::text) or coalesce(detail->>'refunded','') not in ('0',detail->>'captured') or coalesce(cr,'') !~ '^[0-9]{1,20}$' or not exists(select 1 from cat_pay_live_private.evidence where order_id=p_id and source='return_url' and classification='payment_reported' and credit_ref=cr)) then raise exception 'invalid_evidence';end if;
 select * into old from cat_pay_live_private.evidence where order_id=p_id and ((p_query is null and query_id is null and source=src and digest=dig) or (p_query is not null and query_id=p_query));
 if found then
  if old.digest<>dig or old.source<>src or old.classification<>cls or old.provider_trade is distinct from ref or old.payment_type is distinct from pt or old.payment_date is distinct from pd or old.credit_ref is distinct from cr or old.detail is distinct from detail or old.expires_on is distinct from (case when cls='atm_issued' then (p_receipt->>'expiresOn')::date else null end) or old.bank_code is distinct from p_receipt->>'bankCode' then raise exception 'evidence_conflict';end if;
  return cat_pay_live_private.project(p_id);
 end if;
 insert into cat_pay_live_private.evidence(order_id,source,digest,query_id,classification,provider_trade,payment_type,payment_date,credit_ref,expires_on,bank_code,detail)
 values(p_id,src,dig,p_query,cls,ref,pt,pd,cr,case when cls='atm_issued' then (p_receipt->>'expiresOn')::date else null end,p_receipt->>'bankCode',detail) returning id into eid;
 if cls='atm_issued' then
  if jsonb_typeof(p_receipt->'accountEnvelope') is distinct from 'object' or octet_length((p_receipt->'accountEnvelope')::text)>4096 then raise exception 'invalid_evidence';end if;
  if (p_receipt->>'expiresOn')::date>=(clock_timestamp() at time zone 'Asia/Taipei')::date and not exists(select 1 from cat_pay_live_private.money_events where order_id=p_id) then insert into cat_pay_live_private.atm_accounts values(eid,p_receipt->'accountEnvelope');end if;
 end if;
 update cat_pay_live_private.orders set revision=revision+1 where id=p_id;
 st:=cat_pay_live_private.project(p_id);
 if (st->>'conflict')::boolean then return st;end if;
 -- Matching callback plus latest reserved payment query (not response arrival order).
 select r.id into latest_query from cat_pay_live_private.query_requests r where r.order_id=p_id and r.kind='payment' order by r.created_at desc,r.id desc limit 1;
 select exists(select 1 from cat_pay_live_private.evidence n join cat_pay_live_private.evidence b on n.order_id=b.order_id and n.provider_trade=b.provider_trade and n.payment_type=b.payment_type and n.payment_date=b.payment_date where n.order_id=p_id and n.source='return_url' and b.query_id=latest_query and n.classification='payment_reported' and b.classification='payment_reported') into matched;
 if matched then
  select provider_trade into ref from cat_pay_live_private.evidence where query_id=latest_query;
  insert into cat_pay_live_private.money_events(order_id,kind,evidence_id,amount,merchant_id,provider_trade)
  values(p_id,case when o.method='Credit' then 'authorized' else 'atm_received' end,eid,o.amount,o.merchant_id,ref) on conflict do nothing;
  -- Credit detail is accepted only from the latest reserved query; closed
  -- positive full amount and explicit closed negative full amount are separate facts.
  if cls='credit_detail' and p_query=(select r.id from cat_pay_live_private.query_requests r where r.order_id=p_id and r.kind='credit_detail' order by r.created_at desc,r.id desc limit 1) then
   if detail->>'captured' = o.amount::text and not exists(select 1 from cat_pay_live_private.money_events where order_id=p_id and kind='authorization_voided') then
    insert into cat_pay_live_private.money_events values(p_id,'captured',eid,o.amount,o.merchant_id,ref,clock_timestamp()) on conflict do nothing;
   end if;
   if detail->>'refunded'=o.amount::text and exists(select 1 from cat_pay_live_private.money_events where order_id=p_id and kind='captured') then
    insert into cat_pay_live_private.money_events values(p_id,'refunded',eid,o.amount,o.merchant_id,ref,clock_timestamp()) on conflict do nothing;
   end if;
   if detail->>'state'='cancelled' and detail->>'captured'='0' and not exists(select 1 from cat_pay_live_private.money_events where order_id=p_id and kind='captured') then
    insert into cat_pay_live_private.money_events values(p_id,'authorization_voided',eid,o.amount,o.merchant_id,ref,clock_timestamp()) on conflict do nothing;
   end if;
  end if;
 end if;
 return cat_pay_live_private.project(p_id);
end $x$;
create function cat_pay_live_private.request_refund(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_event uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare st jsonb;prior uuid;
begin
 perform cat_pay_live_private.access_order(p_id,p_user,p_session,p_guest);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select request_id into prior from cat_pay_live_private.refund_requests where order_id=p_id;
 if found then if prior is distinct from p_event then raise exception 'request_conflict';end if;return cat_pay_live_private.project(p_id);end if;
 st:=cat_pay_live_private.project(p_id);
 if p_event is null or (st->>'authorized')::int+(st->>'atmReceived')::int=0 or (st->>'refunded')::int>0 or (st->>'authorizationVoided')::int>0 then raise exception 'refund_unavailable';end if;
 insert into cat_pay_live_private.refund_requests(order_id,request_id) values(p_id,p_event);
 update cat_pay_live_private.orders set revision=revision+1 where id=p_id;
 return cat_pay_live_private.project(p_id);
end $x$;
-- No automatic retry. Fresh, independently verified credit detail and Owner approval
-- are required; a reserved action without outcome remains uncertain forever until review.
create function cat_pay_live_private.reserve_action(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_kind text,p_expected int,p_detail bigint) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;e cat_pay_live_private.evidence%rowtype;st jsonb;ref text;ctx jsonb;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,true);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into strict o from cat_pay_live_private.orders where id=p_id for update;
 st:=cat_pay_live_private.project(p_id);
 if not exists(select 1 from cat_pay_live_private.evidence x where x.query_id=(select id from cat_pay_live_private.query_requests where order_id=p_id and kind='payment' order by created_at desc,id desc limit 1) and x.classification='payment_reported') then raise exception 'action_review_required';end if;
 if o.method<>'Credit' or p_event is null or p_kind is null or p_kind not in ('C','N','E','R') or o.revision is distinct from p_expected or (st->>'conflict')::boolean or (st->>'authorized')::int<>o.amount or (st->>'authorizationVoided')::int>0 or (st->>'refunded')::int>0 then raise exception 'action_unavailable';end if;
 select * into e from cat_pay_live_private.evidence where id=p_detail and order_id=p_id and source='credit_detail' and created_at>clock_timestamp()-interval '5 minutes';
 if not found or e.query_id is distinct from (select id from cat_pay_live_private.query_requests where order_id=p_id and kind='credit_detail' order by created_at desc,id desc limit 1) or not exists(select 1 from cat_pay_live_private.query_requests q where q.id=e.query_id and q.created_at>clock_timestamp()-interval '5 minutes') then raise exception 'credit_detail_unverified';end if;
 -- A different next action is possible only after new provider evidence
 -- proves the prior action's outcome; a reserved action is never resubmitted.
 if exists(select 1 from cat_pay_live_private.credit_actions prev where prev.order_id=p_id and (
 prev.kind=p_kind or not exists(select 1 from cat_pay_live_private.query_requests q where q.id=e.query_id and q.created_at>prev.created_at)
 or not ((prev.kind='C' and e.detail->>'captured'=o.amount::text and e.detail->>'state'='closed' and p_kind='R')
 or (prev.kind='E' and e.detail->>'state'='close_cancelled' and e.detail->>'captured'='0' and p_kind='N')))) then raise exception 'action_review_required';end if;
 if p_kind='C' then
  if (st->>'refundRequested')::boolean or e.detail->>'state' is distinct from 'authorized' or e.detail->>'captured' is distinct from '0' then raise exception 'action_unavailable';end if;
 else
  if not (st->>'refundRequested')::boolean or (p_kind='N' and coalesce(e.detail->>'state','') not in ('authorized','close_cancelled')) or (p_kind='E' and e.detail->>'state' is distinct from 'closing') or (p_kind='R' and (e.detail->>'state' is distinct from 'closed' or e.detail->>'captured' is distinct from o.amount::text)) then raise exception 'action_unavailable';end if;
 end if;
 -- Conservative: block daily auto-close interval irrespective of merchant configuration.
 if (clock_timestamp() at time zone 'Asia/Taipei')::time between time '20:15' and time '20:30' then raise exception 'action_unavailable';end if;
 select provider_trade into ref from cat_pay_live_private.money_events where order_id=p_id and kind='authorized';
 insert into cat_pay_live_private.credit_actions values(p_event,p_id,p_kind,o.amount,p_detail,p_user,clock_timestamp());
 update cat_pay_live_private.orders set revision=revision+1 where id=p_id;
 ctx:=cat_pay_live_private.bound_attempt(o.trade_no);
 return ctx||jsonb_build_object('actionId',p_event,'action',p_kind,'providerTradeNo',ref);
end $x$;
create function cat_pay_live_private.record_outcome(p_action uuid,p_outcome text,p_hash text) returns void
language plpgsql security definer set search_path='' as $x$
begin
 insert into cat_pay_live_private.credit_outcomes values(p_action,p_outcome,p_hash,clock_timestamp()) on conflict do nothing;
 if not exists(select 1 from cat_pay_live_private.credit_outcomes where action_id=p_action and outcome=p_outcome and response_hash=p_hash) then raise exception 'request_conflict';end if;
end $x$;

-- PII purge is explicitly owner-triggered; no scheduling or policy defaults.
-- Only expired recipient records with a proved terminal refund/void can be
-- removed in batch A. Fulfillment-completed retention is integrated in batch B.
create function cat_pay_live_private.purge_recipient(p_user uuid,p_session uuid,p_limit int) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare n int;k int;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,true);
 if p_limit is null or p_limit<1 or p_limit>100 then raise exception 'invalid_fields';end if;
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 with due as (select r.order_id from cat_pay_live_private.recipients r where r.erase_after<=clock_timestamp()
 and exists(select 1 from cat_pay_live_private.money_events m where m.order_id=r.order_id and m.kind in ('refunded','authorization_voided'))
 order by r.erase_after,r.order_id limit p_limit for update)
 delete from cat_pay_live_private.recipients r using due where r.order_id=due.order_id;
 get diagnostics n=row_count;
 with due_atm as (select a.evidence_id from cat_pay_live_private.atm_accounts a join cat_pay_live_private.evidence e on e.id=a.evidence_id where e.expires_on<(clock_timestamp() at time zone 'Asia/Taipei')::date or exists(select 1 from cat_pay_live_private.money_events m where m.order_id=e.order_id) order by e.expires_on,e.id limit p_limit for update of a) delete from cat_pay_live_private.atm_accounts a using due_atm where a.evidence_id=due_atm.evidence_id;
 get diagnostics k=row_count;
 return jsonb_build_object('purged',n,'atmPurged',k);
end $x$;
-- Member/guest may read the verified ATM account only before expiry and
-- before payment; never include it in general order or owner projections.
create function cat_pay_live_private.atm_account(p_user uuid,p_session uuid,p_guest text,p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare e cat_pay_live_private.evidence%rowtype;enc jsonb;
begin
 perform cat_pay_live_private.access_order(p_id,p_user,p_session,p_guest);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 if exists(select 1 from cat_pay_live_private.money_events where order_id=p_id) or (select count(distinct digest) from cat_pay_live_private.evidence where order_id=p_id and classification='atm_issued')<>1 then raise exception 'not_found';end if;
 select * into e from cat_pay_live_private.evidence where order_id=p_id and classification='atm_issued' and expires_on>=(clock_timestamp() at time zone 'Asia/Taipei')::date order by id desc limit 1;
 if not found then raise exception 'not_found';end if;
 select envelope into enc from cat_pay_live_private.atm_accounts where evidence_id=e.id;
 if not found then raise exception 'not_found';end if;
 return jsonb_build_object('bankCode',e.bank_code,'expiresOn',e.expires_on,'envelope',enc);
end $x$;


-- Readiness signatures are verified by a separate server-only verifier. The DB
-- treats the service role as the trusted boundary, rechecks owner/config/expiry,
-- and atomically records all release changes. No browser-supplied boolean enables.
create function cat_pay_live_private.release_projection() returns jsonb
language plpgsql security definer set search_path='' as $x$
declare g cat_pay_live_private.release_gate%rowtype;e cat_pay_live_private.release_events%rowtype;st text;
begin
 select * into g from cat_pay_live_private.release_gate where singleton;
 if not found then return jsonb_build_object('revision',0,'state','paused','approvalId',null,'expiresAt',null,'attestationHash',null,'acceptNewPayments',false,'manufacturingReleased',false);end if;
 select * into strict e from cat_pay_live_private.release_events where revision=g.revision;
 st:=case when e.kind='pause' then 'paused' when g.expires_at<=clock_timestamp() then 'stale'
 when e.kind='arm' and cat_pay_live_private.active_approval()=g.approval_id then 'armed'
 when e.kind='prepare' and exists(select 1 from cat_pay_live_private.approvals a join cat_pay_cfg_private.profiles p on p.mode='production' and p.credential_version=a.credential_version and p.policy_version=a.policy_version join public.studio_members m on m.user_id=a.owner_id and m.active and m.role='owner' where a.id=g.approval_id) then 'prepared' else 'stale' end;
 return jsonb_build_object('revision',g.revision,'state',st,'approvalId',g.approval_id,'expiresAt',g.expires_at,'attestationHash',e.attestation_hash,'acceptNewPayments',st='armed','manufacturingReleased',false);
end $x$;
create function cat_pay_live_private.release_context(p_user uuid,p_session uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare p cat_pay_cfg_private.profiles%rowtype;d jsonb;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 select * into strict p from cat_pay_cfg_private.profiles where mode='production';
 select policy into d from cat_pay_cfg_private.policies where mode='production' and version=p.policy_version;
 return jsonb_build_object('credentialVersion',p.credential_version,'policyVersion',p.policy_version,'policy',d,'gate',cat_pay_live_private.release_projection());
end $x$;
create function cat_pay_live_private.release_apply(p_user uuid,p_session uuid,p_event uuid,p_expected int,p_kind text,p_proof jsonb,p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare g cat_pay_live_private.release_gate%rowtype;e cat_pay_live_private.release_events%rowtype;old cat_pay_live_private.release_events%rowtype;p cat_pay_cfg_private.profiles%rowtype;aid uuid;cv int;pv int;days int;until_at timestamptz;now_at timestamptz;current_revision int;
begin
 if p_event is null or p_expected is null or p_expected<0 or p_kind is null or p_kind not in ('prepare','arm','pause') then raise exception 'invalid_fields';end if;
 perform cat_pay_cfg_private.owner_check(p_user,p_session,p_kind<>'pause');
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into g from cat_pay_live_private.release_gate where singleton for update;
 current_revision:=coalesce(g.revision,0);
 select * into old from cat_pay_live_private.release_events where event_id=p_event;
 if found then
  if old.actor_id<>p_user or old.expected_revision<>p_expected or old.kind<>p_kind or old.attestation_hash is distinct from p_hash or (p_kind<>'pause' and old.approval_id::text is distinct from p_proof->>'approvalId') then raise exception 'request_conflict';end if;
  return cat_pay_live_private.release_projection();
 end if;
 if p_kind='pause' then
  if p_proof is not null or p_hash is not null or p_expected>current_revision then raise exception 'invalid_fields';end if;
  if current_revision=0 then return cat_pay_live_private.release_projection();end if;
  if current_revision>=1000000 then
   if not g.enabled then return cat_pay_live_private.release_projection();end if;
   raise exception 'release_limit';
  end if;
  update cat_pay_live_private.release_gate set enabled=false,revision=current_revision+1 where singleton;
  insert into cat_pay_live_private.release_events(revision,event_id,expected_revision,actor_id,approval_id,kind) values(current_revision+1,p_event,p_expected,p_user,g.approval_id,'pause');
  return cat_pay_live_private.release_projection();
 end if;
 if current_revision<>p_expected then raise exception 'revision_conflict';end if;
 if current_revision>=999999 then raise exception 'release_limit';end if;
 if jsonb_typeof(p_proof) is distinct from 'object' or octet_length(p_proof::text)>8192 or p_proof->>'scope' is distinct from 'production' or coalesce(p_hash,'') !~ '^[a-f0-9]{64}$' or coalesce(p_proof->>'policyHash','') !~ '^[a-f0-9]{64}$' or coalesce(p_proof->>'commercialHash','') !~ '^[a-f0-9]{64}$' or coalesce(p_proof->>'privacyHash','') !~ '^[a-f0-9]{64}$' then raise exception 'readiness_required';end if;
 aid:=(p_proof->>'approvalId')::uuid;cv:=(p_proof->>'credentialVersion')::int;pv:=(p_proof->>'policyVersion')::int;days:=(p_proof->>'retentionDays')::int;until_at:=(p_proof->>'expiresAt')::timestamptz;now_at:=clock_timestamp();
 if aid is null or cv is null or cv<1 or pv is null or pv<1 or days is null or days<1 or days>3650 or until_at is null or until_at<=now_at or until_at>now_at+interval '30 minutes' then raise exception 'readiness_required';end if;
 select * into strict p from cat_pay_cfg_private.profiles where mode='production' for share;
 if p.credential_version<>cv or p.policy_version<>pv then raise exception 'readiness_required';end if;
 if p_kind='prepare' then
  if g.enabled is true then raise exception 'pause_required';end if;
  if exists(select 1 from cat_pay_live_private.approvals where id=aid) then raise exception 'request_conflict';end if;
  insert into cat_pay_live_private.approvals(id,credential_version,policy_version,policy_hash,commercial_hash,privacy_hash,retention_days,owner_id) values(aid,cv,pv,p_proof->>'policyHash',p_proof->>'commercialHash',p_proof->>'privacyHash',days,p_user);
  insert into cat_pay_live_private.release_gate(singleton,approval_id,revision,enabled,expires_at) values(true,aid,current_revision+1,false,until_at)
  on conflict(singleton) do update set approval_id=excluded.approval_id,revision=excluded.revision,enabled=false,expires_at=excluded.expires_at;
 else
  select * into e from cat_pay_live_private.release_events where revision=current_revision;
  if e.kind is distinct from 'prepare' or e.actor_id is distinct from p_user or e.approval_id is distinct from aid or e.attestation_hash is distinct from p_hash or g.expires_at is distinct from until_at or g.expires_at<=clock_timestamp() then raise exception 'readiness_required';end if;
  update cat_pay_live_private.release_gate set enabled=true,revision=current_revision+1 where singleton;
 end if;
 insert into cat_pay_live_private.release_events(revision,event_id,expected_revision,actor_id,approval_id,kind,attestation_hash) values(current_revision+1,p_event,p_expected,p_user,aid,p_kind,p_hash);
 return cat_pay_live_private.release_projection();
end $x$;


-- No guest capability can authorize access after claim. Only the original
-- member can replay an identical claim; a second member cannot transfer it.
create function cat_pay_live_private.claim_order(p_user uuid,p_session uuid,p_id uuid,p_capability text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;
begin
 if p_user is null or p_capability is null or p_capability !~ '^[a-f0-9]{64}$' then raise exception 'forbidden';end if;
 perform cat_pay_live_private.actor(p_user,p_session,null,false);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into o from cat_pay_live_private.orders where id=p_id for update;
 if not found then raise exception 'not_found';end if;
 if o.member_id is not null then
  if o.member_id=p_user and exists(select 1 from cat_pay_live_private.claims where order_id=p_id and member_id=p_user and capability_hash=p_capability) then return cat_pay_live_private.project(p_id);end if;
  raise exception 'not_found';
 end if;
 if o.guest_hash is distinct from p_capability then raise exception 'not_found';end if;
 insert into cat_pay_live_private.claims(order_id,member_id,capability_hash) values(p_id,p_user,p_capability);
 update cat_pay_live_private.orders set member_id=p_user,guest_hash=null,revision=revision+1 where id=p_id;
 return cat_pay_live_private.project(p_id);
end $x$;
-- Keyset pagination; never return contact details, capability hashes or raw evidence.
create function cat_pay_live_private.order_list(p_user uuid,p_session uuid,p_owner boolean,p_cursor uuid,p_limit int) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare cursor_at timestamptz;items jsonb;next_id uuid;n int;
begin
 if p_user is null or p_owner is null or p_limit is null or p_limit<1 or p_limit>30 then raise exception 'invalid_fields';end if;
 if p_owner then perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 else perform cat_pay_live_private.actor(p_user,p_session,null,false);end if;
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 if p_cursor is not null then
  select created_at into cursor_at from cat_pay_live_private.orders where id=p_cursor and (p_owner or member_id=p_user);
  if not found then raise exception 'not_found';end if;
 end if;
 with page as (select id,created_at from cat_pay_live_private.orders where (p_owner or member_id=p_user) and (p_cursor is null or (created_at,id)<(cursor_at,p_cursor)) order by created_at desc,id desc limit p_limit+1),
 numbered as (select id,created_at,row_number() over(order by created_at desc,id desc) rn from page)
 select coalesce(jsonb_agg(cat_pay_live_private.project(id) order by rn) filter(where rn<=p_limit),'[]'::jsonb),count(*),(array_agg(id order by rn) filter(where rn<=p_limit))[p_limit] into items,n,next_id from numbered;
 return jsonb_build_object('items',items,'nextCursor',case when n>p_limit then next_id else null end);
end $x$;
-- Held design review requires the latest reserved observations to be complete
-- and consistent. Pending or failed observations cannot inherit an older approval.
create function cat_pay_live_private.work_reviewable(p_id uuid,p_state jsonb) returns boolean
language sql security definer set search_path='' as $x$
 select not coalesce((p_state->>'conflict')::boolean,true)
 and not coalesce((p_state->>'refundRequested')::boolean,true)
 and coalesce((p_state->>'balance')::int=(p_state->>'total')::int,false)
 and exists(select 1 from cat_pay_live_private.evidence e where e.query_id=(select id from cat_pay_live_private.query_requests where order_id=p_id and kind='payment' order by created_at desc,id desc limit 1) and e.classification='payment_reported')
 and (p_state->>'payment'='ATM' or exists(select 1 from cat_pay_live_private.evidence e where e.query_id=(select id from cat_pay_live_private.query_requests where order_id=p_id and kind='credit_detail' order by created_at desc,id desc limit 1) and e.classification='credit_detail' and e.detail->>'state'='closed' and e.detail->>'captured'=p_state->>'total' and e.detail->>'refunded'='0'))
$x$;
create function cat_pay_live_private.owner_order(p_user uuid,p_session uuid,p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;st jsonb;review jsonb;ev jsonb;qs jsonb;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into o from cat_pay_live_private.orders where id=p_id;
 if not found then raise exception 'not_found';end if;
 st:=cat_pay_live_private.project(p_id);
 select jsonb_build_object('revision',w.review_revision,'packetHash',w.packet_hash,'current',w.review_revision=o.revision and cat_pay_live_private.work_reviewable(p_id,st)) into review from cat_pay_live_private.work_reviews w where order_id=p_id order by review_revision desc limit 1;
 select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'source',x.source,'classification',x.classification,'createdAt',x.created_at) order by x.id desc),'[]'::jsonb) into ev from (select id,source,classification,created_at from cat_pay_live_private.evidence where order_id=p_id order by id desc limit 20) x;
 select coalesce(jsonb_agg(jsonb_build_object('id',z.id,'kind',z.kind,'createdAt',z.created_at,'state',case when e.id is not null then 'observed' when f.query_id is not null then 'unknown_or_failed' else 'reserved' end,'failureStage',f.stage) order by z.created_at desc,z.id desc),'[]'::jsonb) into qs from (select id,kind,created_at from cat_pay_live_private.query_requests where order_id=p_id order by created_at desc,id desc limit 20) z left join cat_pay_live_private.evidence e on e.query_id=z.id left join cat_pay_live_private.query_failures f on f.query_id=z.id;
 return jsonb_build_object('order',st,'snapshot',o.snapshot,'review',review,'evidence',ev,'queries',qs,'tradeNo',o.trade_no,'attemptReserved',exists(select 1 from cat_pay_live_private.attempts where order_id=p_id),'recipientAvailable',exists(select 1 from cat_pay_live_private.recipients where order_id=p_id and erase_after>clock_timestamp()));
end $x$;
-- Design review is an audit record, never manufacturing permission.
create function cat_pay_live_private.review_work(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_expected int,p_design text,p_manifest text,p_packet text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;old cat_pay_live_private.work_reviews%rowtype;st jsonb;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,true);
 if p_event is null or p_expected is null or p_expected<0 or coalesce(p_design,'') !~ '^[a-f0-9]{64}$' or coalesce(p_manifest,'') !~ '^[a-f0-9]{64}$' or coalesce(p_packet,'') !~ '^[a-f0-9]{64}$' then raise exception 'invalid_fields';end if;
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into o from cat_pay_live_private.orders where id=p_id for update;
 if not found then raise exception 'not_found';end if;
 select * into old from cat_pay_live_private.work_reviews where event_id=p_event;
 if found then
  if old.order_id<>p_id or old.owner_id<>p_user or old.expected_revision<>p_expected or old.design_hash<>p_design or old.manifest_hash<>p_manifest or old.packet_hash<>p_packet then raise exception 'request_conflict';end if;
  return cat_pay_live_private.owner_order(p_user,p_session,p_id);
 end if;
 st:=cat_pay_live_private.project(p_id);
 if o.revision<>p_expected then raise exception 'revision_conflict';end if;
 if o.snapshot->>'designHash' is distinct from p_design or o.snapshot->>'manifestHash' is distinct from p_manifest or not cat_pay_live_private.work_reviewable(p_id,st) or exists(select 1 from cat_pay_live_private.work_reviews where order_id=p_id and review_revision=o.revision) then raise exception 'review_conflict';end if;
 insert into cat_pay_live_private.work_reviews(event_id,order_id,owner_id,expected_revision,review_revision,design_hash,manifest_hash,packet_hash) values(p_event,p_id,p_user,p_expected,p_expected+1,p_design,p_manifest,p_packet);
 update cat_pay_live_private.orders set revision=revision+1 where id=p_id;
 return cat_pay_live_private.owner_order(p_user,p_session,p_id);
end $x$;

-- Explicit wrapper allowlist. No client grant, no activation or direct table access.
revoke all on all functions in schema cat_pay_live_private from public,anon,authenticated,service_role;
grant execute on function cat_pay_live_private.context(uuid,uuid,text,uuid,uuid) to service_role;
create function public.cat_pay_live_context(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_palette uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.context(p_user,p_session,p_guest,p_id,p_palette) $x$;
revoke all on function public.cat_pay_live_context(uuid,uuid,text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_context(uuid,uuid,text,uuid,uuid) to service_role;
grant execute on function cat_pay_live_private.create_order(uuid,uuid,text,uuid,uuid,text,text,jsonb,jsonb,uuid,text,text) to service_role;
create function public.cat_pay_live_create_order(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_approval uuid,p_policy_hash text,p_input_mac text,p_snapshot jsonb,p_envelope jsonb,p_palette uuid,p_merchant text,p_trade text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.create_order(p_user,p_session,p_guest,p_id,p_approval,p_policy_hash,p_input_mac,p_snapshot,p_envelope,p_palette,p_merchant,p_trade) $x$;
revoke all on function public.cat_pay_live_create_order(uuid,uuid,text,uuid,uuid,text,text,jsonb,jsonb,uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_create_order(uuid,uuid,text,uuid,uuid,text,text,jsonb,jsonb,uuid,text,text) to service_role;
grant execute on function cat_pay_live_private.detail(uuid,uuid,text,uuid) to service_role;
create function public.cat_pay_live_detail(p_user uuid,p_session uuid,p_guest text,p_id uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.detail(p_user,p_session,p_guest,p_id) $x$;
revoke all on function public.cat_pay_live_detail(uuid,uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_detail(uuid,uuid,text,uuid) to service_role;
grant execute on function cat_pay_live_private.recipient(uuid,uuid,uuid,uuid,text) to service_role;
create function public.cat_pay_live_recipient(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_purpose text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.recipient(p_user,p_session,p_id,p_event,p_purpose) $x$;
revoke all on function public.cat_pay_live_recipient(uuid,uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_recipient(uuid,uuid,uuid,uuid,text) to service_role;
grant execute on function cat_pay_live_private.bound_attempt(text) to service_role;
create function public.cat_pay_live_bound_attempt(p_trade text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.bound_attempt(p_trade) $x$;
revoke all on function public.cat_pay_live_bound_attempt(text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_bound_attempt(text) to service_role;
grant execute on function cat_pay_live_private.reserve_form(uuid,uuid,text,uuid,uuid) to service_role;
create function public.cat_pay_live_reserve_form(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_event uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.reserve_form(p_user,p_session,p_guest,p_id,p_event) $x$;
revoke all on function public.cat_pay_live_reserve_form(uuid,uuid,text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_reserve_form(uuid,uuid,text,uuid,uuid) to service_role;
grant execute on function cat_pay_live_private.reserve_query(uuid,uuid,uuid,uuid,text) to service_role;
create function public.cat_pay_live_reserve_query(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_kind text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.reserve_query(p_user,p_session,p_id,p_event,p_kind) $x$;
revoke all on function public.cat_pay_live_reserve_query(uuid,uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_reserve_query(uuid,uuid,uuid,uuid,text) to service_role;
grant execute on function cat_pay_live_private.record_query_failure(uuid,uuid,text) to service_role;
create function public.cat_pay_live_record_query_failure(p_id uuid,p_query uuid,p_stage text) returns void language sql security invoker set search_path='' as $x$ select cat_pay_live_private.record_query_failure(p_id,p_query,p_stage) $x$;
revoke all on function public.cat_pay_live_record_query_failure(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_record_query_failure(uuid,uuid,text) to service_role;
grant execute on function cat_pay_live_private.record(uuid,jsonb,uuid) to service_role;
create function public.cat_pay_live_record(p_id uuid,p_receipt jsonb,p_query uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.record(p_id,p_receipt,p_query) $x$;
revoke all on function public.cat_pay_live_record(uuid,jsonb,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_record(uuid,jsonb,uuid) to service_role;
grant execute on function cat_pay_live_private.request_refund(uuid,uuid,text,uuid,uuid) to service_role;
create function public.cat_pay_live_request_refund(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_event uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.request_refund(p_user,p_session,p_guest,p_id,p_event) $x$;
revoke all on function public.cat_pay_live_request_refund(uuid,uuid,text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_request_refund(uuid,uuid,text,uuid,uuid) to service_role;
grant execute on function cat_pay_live_private.reserve_action(uuid,uuid,uuid,uuid,text,int,bigint) to service_role;
create function public.cat_pay_live_reserve_action(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_kind text,p_expected int,p_detail bigint) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.reserve_action(p_user,p_session,p_id,p_event,p_kind,p_expected,p_detail) $x$;
revoke all on function public.cat_pay_live_reserve_action(uuid,uuid,uuid,uuid,text,int,bigint) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_reserve_action(uuid,uuid,uuid,uuid,text,int,bigint) to service_role;
grant execute on function cat_pay_live_private.record_outcome(uuid,text,text) to service_role;
create function public.cat_pay_live_record_outcome(p_action uuid,p_outcome text,p_hash text) returns void language sql security invoker set search_path='' as $x$ select cat_pay_live_private.record_outcome(p_action,p_outcome,p_hash) $x$;
revoke all on function public.cat_pay_live_record_outcome(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_record_outcome(uuid,text,text) to service_role;
grant execute on function cat_pay_live_private.purge_recipient(uuid,uuid,int) to service_role;
create function public.cat_pay_live_purge_recipient(p_user uuid,p_session uuid,p_limit int) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.purge_recipient(p_user,p_session,p_limit) $x$;
revoke all on function public.cat_pay_live_purge_recipient(uuid,uuid,int) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_purge_recipient(uuid,uuid,int) to service_role;
grant execute on function cat_pay_live_private.atm_account(uuid,uuid,text,uuid) to service_role;
create function public.cat_pay_live_atm_account(p_user uuid,p_session uuid,p_guest text,p_id uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.atm_account(p_user,p_session,p_guest,p_id) $x$;
revoke all on function public.cat_pay_live_atm_account(uuid,uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_atm_account(uuid,uuid,text,uuid) to service_role;
grant execute on function cat_pay_live_private.release_context(uuid,uuid) to service_role;
create function public.cat_pay_live_release_context(p_user uuid,p_session uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.release_context(p_user,p_session) $x$;
revoke all on function public.cat_pay_live_release_context(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_release_context(uuid,uuid) to service_role;
grant execute on function cat_pay_live_private.release_apply(uuid,uuid,uuid,int,text,jsonb,text) to service_role;
create function public.cat_pay_live_release_apply(p_user uuid,p_session uuid,p_event uuid,p_expected int,p_kind text,p_proof jsonb,p_hash text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.release_apply(p_user,p_session,p_event,p_expected,p_kind,p_proof,p_hash) $x$;
revoke all on function public.cat_pay_live_release_apply(uuid,uuid,uuid,int,text,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_release_apply(uuid,uuid,uuid,int,text,jsonb,text) to service_role;
grant execute on function cat_pay_live_private.claim_order(uuid,uuid,uuid,text) to service_role;
create function public.cat_pay_live_claim_order(p_user uuid,p_session uuid,p_id uuid,p_capability text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.claim_order(p_user,p_session,p_id,p_capability) $x$;
revoke all on function public.cat_pay_live_claim_order(uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_claim_order(uuid,uuid,uuid,text) to service_role;
grant execute on function cat_pay_live_private.order_list(uuid,uuid,boolean,uuid,int) to service_role;
create function public.cat_pay_live_order_list(p_user uuid,p_session uuid,p_owner boolean,p_cursor uuid,p_limit int) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.order_list(p_user,p_session,p_owner,p_cursor,p_limit) $x$;
revoke all on function public.cat_pay_live_order_list(uuid,uuid,boolean,uuid,int) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_order_list(uuid,uuid,boolean,uuid,int) to service_role;
grant execute on function cat_pay_live_private.owner_order(uuid,uuid,uuid) to service_role;
create function public.cat_pay_live_owner_order(p_user uuid,p_session uuid,p_id uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.owner_order(p_user,p_session,p_id) $x$;
revoke all on function public.cat_pay_live_owner_order(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_owner_order(uuid,uuid,uuid) to service_role;
grant execute on function cat_pay_live_private.review_work(uuid,uuid,uuid,uuid,int,text,text,text) to service_role;
create function public.cat_pay_live_review_work(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_expected int,p_design text,p_manifest text,p_packet text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.review_work(p_user,p_session,p_id,p_event,p_expected,p_design,p_manifest,p_packet) $x$;
revoke all on function public.cat_pay_live_review_work(uuid,uuid,uuid,uuid,int,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_review_work(uuid,uuid,uuid,uuid,int,text,text,text) to service_role;
notify pgrst,'reload schema';
commit;
 or p_proof->>'scope' is distinct from 'production' or coalesce(p_hash,'') !~ '^[a-f0-9]{64}$' or coalesce(p_proof->>'policyHash','') !~ '^[a-f0-9]{64}$' or coalesce(p_proof->>'commercialHash','') !~ '^[a-f0-9]{64}$' or coalesce(p_proof->>'privacyHash','') !~ '^[a-f0-9]{64}$' then raise exception 'readiness_required';end if;
 aid:=(p_proof->>'approvalId')::uuid;cv:=(p_proof->>'credentialVersion')::int;pv:=(p_proof->>'policyVersion')::int;days:=(p_proof->>'retentionDays')::int;until_at:=(p_proof->>'expiresAt')::timestamptz;now_at:=clock_timestamp();
 if aid is null or cv is null or cv<1 or pv is null or pv<1 or days is null or days<1 or days>3650 or until_at is null or until_at<=now_at or until_at>now_at+interval '30 minutes' then raise exception 'readiness_required';end if;
 select * into strict p from cat_pay_cfg_private.profiles where mode='production' for share;
 if p.credential_version<>cv or p.policy_version<>pv then raise exception 'readiness_required';end if;
 if p_kind='prepare' then
  if g.enabled is true then raise exception 'pause_required';end if;
  if exists(select 1 from cat_pay_live_private.approvals where id=aid) then raise exception 'request_conflict';end if;
  insert into cat_pay_live_private.approvals(id,credential_version,policy_version,policy_hash,commercial_hash,privacy_hash,retention_days,owner_id) values(aid,cv,pv,p_proof->>'policyHash',p_proof->>'commercialHash',p_proof->>'privacyHash',days,p_user);
  insert into cat_pay_live_private.release_gate(singleton,approval_id,revision,enabled,expires_at) values(true,aid,current_revision+1,false,until_at)
  on conflict(singleton) do update set approval_id=excluded.approval_id,revision=excluded.revision,enabled=false,expires_at=excluded.expires_at;
 else
  select * into e from cat_pay_live_private.release_events where revision=current_revision;
  if e.kind is distinct from 'prepare' or e.actor_id is distinct from p_user or e.approval_id is distinct from aid or e.attestation_hash is distinct from p_hash or g.expires_at is distinct from until_at or g.expires_at<=clock_timestamp() then raise exception 'readiness_required';end if;
  update cat_pay_live_private.release_gate set enabled=true,revision=current_revision+1 where singleton;
 end if;
 insert into cat_pay_live_private.release_events(revision,event_id,expected_revision,actor_id,approval_id,kind,attestation_hash) values(current_revision+1,p_event,p_expected,p_user,aid,p_kind,p_hash);
 return cat_pay_live_private.release_projection();
end $x$;


-- No guest capability can authorize access after claim. Only the original
-- member can replay an identical claim; a second member cannot transfer it.
create function cat_pay_live_private.claim_order(p_user uuid,p_session uuid,p_id uuid,p_capability text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;
begin
 if p_user is null or p_capability is null or p_capability !~ '^[a-f0-9]{64}$' then raise exception 'forbidden';end if;
 perform cat_pay_live_private.actor(p_user,p_session,null,false);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into o from cat_pay_live_private.orders where id=p_id for update;
 if not found then raise exception 'not_found';end if;
 if o.member_id is not null then
  if o.member_id=p_user and exists(select 1 from cat_pay_live_private.claims where order_id=p_id and member_id=p_user and capability_hash=p_capability) then return cat_pay_live_private.project(p_id);end if;
  raise exception 'not_found';
 end if;
 if o.guest_hash is distinct from p_capability then raise exception 'not_found';end if;
 insert into cat_pay_live_private.claims(order_id,member_id,capability_hash) values(p_id,p_user,p_capability);
 update cat_pay_live_private.orders set member_id=p_user,guest_hash=null,revision=revision+1 where id=p_id;
 return cat_pay_live_private.project(p_id);
end $x$;
-- Keyset pagination; never return contact details, capability hashes or raw evidence.
create function cat_pay_live_private.order_list(p_user uuid,p_session uuid,p_owner boolean,p_cursor uuid,p_limit int) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare cursor_at timestamptz;items jsonb;next_id uuid;n int;
begin
 if p_user is null or p_owner is null or p_limit is null or p_limit<1 or p_limit>30 then raise exception 'invalid_fields';end if;
 if p_owner then perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 else perform cat_pay_live_private.actor(p_user,p_session,null,false);end if;
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 if p_cursor is not null then
  select created_at into cursor_at from cat_pay_live_private.orders where id=p_cursor and (p_owner or member_id=p_user);
  if not found then raise exception 'not_found';end if;
 end if;
 with page as (select id,created_at from cat_pay_live_private.orders where (p_owner or member_id=p_user) and (p_cursor is null or (created_at,id)<(cursor_at,p_cursor)) order by created_at desc,id desc limit p_limit+1),
 numbered as (select id,created_at,row_number() over(order by created_at desc,id desc) rn from page)
 select coalesce(jsonb_agg(cat_pay_live_private.project(id) order by rn) filter(where rn<=p_limit),'[]'::jsonb),count(*),(array_agg(id order by rn) filter(where rn<=p_limit))[p_limit] into items,n,next_id from numbered;
 return jsonb_build_object('items',items,'nextCursor',case when n>p_limit then next_id else null end);
end $x$;
-- Held design review requires the latest reserved observations to be complete
-- and consistent. Pending or failed observations cannot inherit an older approval.
create function cat_pay_live_private.work_reviewable(p_id uuid,p_state jsonb) returns boolean
language sql security definer set search_path='' as $x$
 select not coalesce((p_state->>'conflict')::boolean,true)
 and not coalesce((p_state->>'refundRequested')::boolean,true)
 and coalesce((p_state->>'balance')::int=(p_state->>'total')::int,false)
 and exists(select 1 from cat_pay_live_private.evidence e where e.query_id=(select id from cat_pay_live_private.query_requests where order_id=p_id and kind='payment' order by created_at desc,id desc limit 1) and e.classification='payment_reported')
 and (p_state->>'payment'='ATM' or exists(select 1 from cat_pay_live_private.evidence e where e.query_id=(select id from cat_pay_live_private.query_requests where order_id=p_id and kind='credit_detail' order by created_at desc,id desc limit 1) and e.classification='credit_detail' and e.detail->>'state'='closed' and e.detail->>'captured'=p_state->>'total' and e.detail->>'refunded'='0'))
$x$;
create function cat_pay_live_private.owner_order(p_user uuid,p_session uuid,p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;st jsonb;review jsonb;ev jsonb;qs jsonb;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into o from cat_pay_live_private.orders where id=p_id;
 if not found then raise exception 'not_found';end if;
 st:=cat_pay_live_private.project(p_id);
 select jsonb_build_object('revision',w.review_revision,'packetHash',w.packet_hash,'current',w.review_revision=o.revision and cat_pay_live_private.work_reviewable(p_id,st)) into review from cat_pay_live_private.work_reviews w where order_id=p_id order by review_revision desc limit 1;
 select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'source',x.source,'classification',x.classification,'createdAt',x.created_at) order by x.id desc),'[]'::jsonb) into ev from (select id,source,classification,created_at from cat_pay_live_private.evidence where order_id=p_id order by id desc limit 20) x;
 select coalesce(jsonb_agg(jsonb_build_object('id',z.id,'kind',z.kind,'createdAt',z.created_at,'state',case when e.id is not null then 'observed' when f.query_id is not null then 'unknown_or_failed' else 'reserved' end,'failureStage',f.stage) order by z.created_at desc,z.id desc),'[]'::jsonb) into qs from (select id,kind,created_at from cat_pay_live_private.query_requests where order_id=p_id order by created_at desc,id desc limit 20) z left join cat_pay_live_private.evidence e on e.query_id=z.id left join cat_pay_live_private.query_failures f on f.query_id=z.id;
 return jsonb_build_object('order',st,'snapshot',o.snapshot,'review',review,'evidence',ev,'queries',qs,'tradeNo',o.trade_no,'attemptReserved',exists(select 1 from cat_pay_live_private.attempts where order_id=p_id),'recipientAvailable',exists(select 1 from cat_pay_live_private.recipients where order_id=p_id and erase_after>clock_timestamp()));
end $x$;
-- Design review is an audit record, never manufacturing permission.
create function cat_pay_live_private.review_work(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_expected int,p_design text,p_manifest text,p_packet text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;old cat_pay_live_private.work_reviews%rowtype;st jsonb;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,true);
 if p_event is null or p_expected is null or p_expected<0 or coalesce(p_design,'') !~ '^[a-f0-9]{64}$' or coalesce(p_manifest,'') !~ '^[a-f0-9]{64}$' or coalesce(p_packet,'') !~ '^[a-f0-9]{64}$' then raise exception 'invalid_fields';end if;
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into o from cat_pay_live_private.orders where id=p_id for update;
 if not found then raise exception 'not_found';end if;
 select * into old from cat_pay_live_private.work_reviews where event_id=p_event;
 if found then
  if old.order_id<>p_id or old.owner_id<>p_user or old.expected_revision<>p_expected or old.design_hash<>p_design or old.manifest_hash<>p_manifest or old.packet_hash<>p_packet then raise exception 'request_conflict';end if;
  return cat_pay_live_private.owner_order(p_user,p_session,p_id);
 end if;
 st:=cat_pay_live_private.project(p_id);
 if o.revision<>p_expected then raise exception 'revision_conflict';end if;
 if o.snapshot->>'designHash' is distinct from p_design or o.snapshot->>'manifestHash' is distinct from p_manifest or not cat_pay_live_private.work_reviewable(p_id,st) or exists(select 1 from cat_pay_live_private.work_reviews where order_id=p_id and review_revision=o.revision) then raise exception 'review_conflict';end if;
 insert into cat_pay_live_private.work_reviews(event_id,order_id,owner_id,expected_revision,review_revision,design_hash,manifest_hash,packet_hash) values(p_event,p_id,p_user,p_expected,p_expected+1,p_design,p_manifest,p_packet);
 update cat_pay_live_private.orders set revision=revision+1 where id=p_id;
 return cat_pay_live_private.owner_order(p_user,p_session,p_id);
end $x$;

-- Explicit wrapper allowlist. No client grant, no activation or direct table access.
revoke all on all functions in schema cat_pay_live_private from public,anon,authenticated,service_role;
grant execute on function cat_pay_live_private.context(uuid,uuid,text,uuid,uuid) to service_role;
create function public.cat_pay_live_context(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_palette uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.context(p_user,p_session,p_guest,p_id,p_palette) $x$;
revoke all on function public.cat_pay_live_context(uuid,uuid,text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_context(uuid,uuid,text,uuid,uuid) to service_role;
grant execute on function cat_pay_live_private.create_order(uuid,uuid,text,uuid,uuid,text,text,jsonb,jsonb,uuid,text,text) to service_role;
create function public.cat_pay_live_create_order(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_approval uuid,p_policy_hash text,p_input_mac text,p_snapshot jsonb,p_envelope jsonb,p_palette uuid,p_merchant text,p_trade text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.create_order(p_user,p_session,p_guest,p_id,p_approval,p_policy_hash,p_input_mac,p_snapshot,p_envelope,p_palette,p_merchant,p_trade) $x$;
revoke all on function public.cat_pay_live_create_order(uuid,uuid,text,uuid,uuid,text,text,jsonb,jsonb,uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_create_order(uuid,uuid,text,uuid,uuid,text,text,jsonb,jsonb,uuid,text,text) to service_role;
grant execute on function cat_pay_live_private.detail(uuid,uuid,text,uuid) to service_role;
create function public.cat_pay_live_detail(p_user uuid,p_session uuid,p_guest text,p_id uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.detail(p_user,p_session,p_guest,p_id) $x$;
revoke all on function public.cat_pay_live_detail(uuid,uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_detail(uuid,uuid,text,uuid) to service_role;
grant execute on function cat_pay_live_private.recipient(uuid,uuid,uuid,uuid,text) to service_role;
create function public.cat_pay_live_recipient(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_purpose text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.recipient(p_user,p_session,p_id,p_event,p_purpose) $x$;
revoke all on function public.cat_pay_live_recipient(uuid,uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_recipient(uuid,uuid,uuid,uuid,text) to service_role;
grant execute on function cat_pay_live_private.bound_attempt(text) to service_role;
create function public.cat_pay_live_bound_attempt(p_trade text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.bound_attempt(p_trade) $x$;
revoke all on function public.cat_pay_live_bound_attempt(text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_bound_attempt(text) to service_role;
grant execute on function cat_pay_live_private.reserve_form(uuid,uuid,text,uuid,uuid) to service_role;
create function public.cat_pay_live_reserve_form(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_event uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.reserve_form(p_user,p_session,p_guest,p_id,p_event) $x$;
revoke all on function public.cat_pay_live_reserve_form(uuid,uuid,text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_reserve_form(uuid,uuid,text,uuid,uuid) to service_role;
grant execute on function cat_pay_live_private.reserve_query(uuid,uuid,uuid,uuid,text) to service_role;
create function public.cat_pay_live_reserve_query(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_kind text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.reserve_query(p_user,p_session,p_id,p_event,p_kind) $x$;
revoke all on function public.cat_pay_live_reserve_query(uuid,uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_reserve_query(uuid,uuid,uuid,uuid,text) to service_role;
grant execute on function cat_pay_live_private.record_query_failure(uuid,uuid,text) to service_role;
create function public.cat_pay_live_record_query_failure(p_id uuid,p_query uuid,p_stage text) returns void language sql security invoker set search_path='' as $x$ select cat_pay_live_private.record_query_failure(p_id,p_query,p_stage) $x$;
revoke all on function public.cat_pay_live_record_query_failure(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_record_query_failure(uuid,uuid,text) to service_role;
grant execute on function cat_pay_live_private.record(uuid,jsonb,uuid) to service_role;
create function public.cat_pay_live_record(p_id uuid,p_receipt jsonb,p_query uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.record(p_id,p_receipt,p_query) $x$;
revoke all on function public.cat_pay_live_record(uuid,jsonb,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_record(uuid,jsonb,uuid) to service_role;
grant execute on function cat_pay_live_private.request_refund(uuid,uuid,text,uuid,uuid) to service_role;
create function public.cat_pay_live_request_refund(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_event uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.request_refund(p_user,p_session,p_guest,p_id,p_event) $x$;
revoke all on function public.cat_pay_live_request_refund(uuid,uuid,text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_request_refund(uuid,uuid,text,uuid,uuid) to service_role;
grant execute on function cat_pay_live_private.reserve_action(uuid,uuid,uuid,uuid,text,int,bigint) to service_role;
create function public.cat_pay_live_reserve_action(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_kind text,p_expected int,p_detail bigint) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.reserve_action(p_user,p_session,p_id,p_event,p_kind,p_expected,p_detail) $x$;
revoke all on function public.cat_pay_live_reserve_action(uuid,uuid,uuid,uuid,text,int,bigint) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_reserve_action(uuid,uuid,uuid,uuid,text,int,bigint) to service_role;
grant execute on function cat_pay_live_private.record_outcome(uuid,text,text) to service_role;
create function public.cat_pay_live_record_outcome(p_action uuid,p_outcome text,p_hash text) returns void language sql security invoker set search_path='' as $x$ select cat_pay_live_private.record_outcome(p_action,p_outcome,p_hash) $x$;
revoke all on function public.cat_pay_live_record_outcome(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_record_outcome(uuid,text,text) to service_role;
grant execute on function cat_pay_live_private.purge_recipient(uuid,uuid,int) to service_role;
create function public.cat_pay_live_purge_recipient(p_user uuid,p_session uuid,p_limit int) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.purge_recipient(p_user,p_session,p_limit) $x$;
revoke all on function public.cat_pay_live_purge_recipient(uuid,uuid,int) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_purge_recipient(uuid,uuid,int) to service_role;
grant execute on function cat_pay_live_private.atm_account(uuid,uuid,text,uuid) to service_role;
create function public.cat_pay_live_atm_account(p_user uuid,p_session uuid,p_guest text,p_id uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.atm_account(p_user,p_session,p_guest,p_id) $x$;
revoke all on function public.cat_pay_live_atm_account(uuid,uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_atm_account(uuid,uuid,text,uuid) to service_role;
grant execute on function cat_pay_live_private.release_context(uuid,uuid) to service_role;
create function public.cat_pay_live_release_context(p_user uuid,p_session uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.release_context(p_user,p_session) $x$;
revoke all on function public.cat_pay_live_release_context(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_release_context(uuid,uuid) to service_role;
grant execute on function cat_pay_live_private.release_apply(uuid,uuid,uuid,int,text,jsonb,text) to service_role;
create function public.cat_pay_live_release_apply(p_user uuid,p_session uuid,p_event uuid,p_expected int,p_kind text,p_proof jsonb,p_hash text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.release_apply(p_user,p_session,p_event,p_expected,p_kind,p_proof,p_hash) $x$;
revoke all on function public.cat_pay_live_release_apply(uuid,uuid,uuid,int,text,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_release_apply(uuid,uuid,uuid,int,text,jsonb,text) to service_role;
grant execute on function cat_pay_live_private.claim_order(uuid,uuid,uuid,text) to service_role;
create function public.cat_pay_live_claim_order(p_user uuid,p_session uuid,p_id uuid,p_capability text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.claim_order(p_user,p_session,p_id,p_capability) $x$;
revoke all on function public.cat_pay_live_claim_order(uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_claim_order(uuid,uuid,uuid,text) to service_role;
grant execute on function cat_pay_live_private.order_list(uuid,uuid,boolean,uuid,int) to service_role;
create function public.cat_pay_live_order_list(p_user uuid,p_session uuid,p_owner boolean,p_cursor uuid,p_limit int) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.order_list(p_user,p_session,p_owner,p_cursor,p_limit) $x$;
revoke all on function public.cat_pay_live_order_list(uuid,uuid,boolean,uuid,int) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_order_list(uuid,uuid,boolean,uuid,int) to service_role;
grant execute on function cat_pay_live_private.owner_order(uuid,uuid,uuid) to service_role;
create function public.cat_pay_live_owner_order(p_user uuid,p_session uuid,p_id uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.owner_order(p_user,p_session,p_id) $x$;
revoke all on function public.cat_pay_live_owner_order(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_owner_order(uuid,uuid,uuid) to service_role;
grant execute on function cat_pay_live_private.review_work(uuid,uuid,uuid,uuid,int,text,text,text) to service_role;
create function public.cat_pay_live_review_work(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_expected int,p_design text,p_manifest text,p_packet text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.review_work(p_user,p_session,p_id,p_event,p_expected,p_design,p_manifest,p_packet) $x$;
revoke all on function public.cat_pay_live_review_work(uuid,uuid,uuid,uuid,int,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_review_work(uuid,uuid,uuid,uuid,int,text,text,text) to service_role;
notify pgrst,'reload schema';
commit;
 and attestation_hash is not null and attestation is not null and octet_length(attestation::text)<=8192))
);
create table cat_pay_live_private.orders(
 id uuid primary key, approval_id uuid not null references cat_pay_live_private.approvals(id),
 member_id uuid,guest_hash text,
 input_mac text not null check(input_mac ~ '^[a-f0-9]{64}$'),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=1100000),
 palette_id uuid not null references public.studio_palette_versions(id),
 merchant_id text not null check(merchant_id ~ '^[0-9]{1,10}$'),
 trade_no text not null unique check(trade_no ~ '^CL[A-F0-9]{16}$'),
 amount integer not null check(amount between 1 and 1000000),
 method text not null check(method in ('Credit','ATM')),
 revision integer not null default 0 check(revision>=0),
 created_at timestamptz not null default now(),
 check((member_id is not null and guest_hash is null) or (member_id is null and guest_hash is not null and guest_hash ~ '^[a-f0-9]{64}$'))
);
create index live_member_orders on cat_pay_live_private.orders(member_id,created_at desc,id desc);
create table cat_pay_live_private.claims(
 order_id uuid primary key references cat_pay_live_private.orders(id),member_id uuid not null,
 capability_hash text not null check(capability_hash ~ '^[a-f0-9]{64}$'),claimed_at timestamptz not null default clock_timestamp()
);
create table cat_pay_live_private.work_reviews(
 event_id uuid primary key,order_id uuid not null references cat_pay_live_private.orders(id),owner_id uuid not null,
 expected_revision integer not null check(expected_revision>=0),review_revision integer not null check(review_revision=expected_revision+1),
 design_hash text not null check(design_hash ~ '^[a-f0-9]{64}$'),manifest_hash text not null check(manifest_hash ~ '^[a-f0-9]{64}$'),
 packet_hash text not null check(packet_hash ~ '^[a-f0-9]{64}$'),created_at timestamptz not null default clock_timestamp(),unique(order_id,review_revision)
);
create table cat_pay_live_private.recipients(
 order_id uuid primary key references cat_pay_live_private.orders(id),
 envelope jsonb not null,
 erase_after timestamptz not null,
 check(jsonb_typeof(envelope)='object' and octet_length(envelope::text)<=4096)
);
create table cat_pay_live_private.recipient_access(
 event_id uuid primary key,order_id uuid not null references cat_pay_live_private.orders(id),
 owner_id uuid not null,accessed_at timestamptz not null default now(),
 purpose text not null check(purpose in ('fulfillment','customer_support'))
);
create table cat_pay_live_private.attempts(
 order_id uuid primary key references cat_pay_live_private.orders(id),
 reservation_id uuid not null unique,gate_revision integer not null,
 trade_date timestamptz not null default clock_timestamp()
);
create table cat_pay_live_private.query_requests(
 id uuid primary key,order_id uuid not null references cat_pay_live_private.orders(id),
 kind text not null check(kind in ('payment','credit_detail')),
 created_at timestamptz not null default clock_timestamp()
);
-- A failed/ambiguous request does not become financial evidence. Its durable
-- journal retains only a bounded diagnostic stage, never raw provider payloads.
create table cat_pay_live_private.query_failures(
 query_id uuid primary key references cat_pay_live_private.query_requests(id),
 stage text not null check(stage in ('request_preparation','transport_or_response','record_unconfirmed')),
 created_at timestamptz not null default clock_timestamp()
);
create table cat_pay_live_private.evidence(
 id bigint generated always as identity primary key,
 order_id uuid not null references cat_pay_live_private.orders(id),
 source text not null check(source in ('return_url','query_response','atm_notice','credit_detail')),
 digest text not null check(digest ~ '^[a-f0-9]{64}$'),
 query_id uuid unique references cat_pay_live_private.query_requests(id),
 classification text not null check(classification in ('payment_reported','not_confirmed','unknown_or_failed','simulation_ignored','atm_issued','credit_detail')),
 provider_trade text, payment_type text,payment_date text, credit_ref text,
 expires_on date, bank_code text,
 detail jsonb,created_at timestamptz not null default clock_timestamp(),
 check((source in ('query_response','credit_detail'))=(query_id is not null)),
 check((classification='atm_issued' and expires_on is not null and bank_code ~ '^[0-9]{3}$') or (classification<>'atm_issued' and expires_on is null and bank_code is null)),
 check((classification='credit_detail')=(detail is not null))
);
create unique index live_callback_digest on cat_pay_live_private.evidence(order_id,source,digest) where query_id is null;
create index live_provider_evidence on cat_pay_live_private.evidence(provider_trade) where classification='payment_reported';
create table cat_pay_live_private.atm_accounts(evidence_id bigint primary key references cat_pay_live_private.evidence(id),envelope jsonb not null check(jsonb_typeof(envelope)='object' and octet_length(envelope::text)<=4096));
-- Financial facts, not a mutable balance. Payout to bank is NOT inferred.
create table cat_pay_live_private.money_events(
 order_id uuid not null references cat_pay_live_private.orders(id),
 kind text not null check(kind in ('authorized','captured','atm_received','refunded','authorization_voided')),
 evidence_id bigint not null references cat_pay_live_private.evidence(id),
 amount integer not null check(amount between 1 and 1000000),
 merchant_id text not null,provider_trade text not null,
 created_at timestamptz not null default now(),
 primary key(order_id,kind),unique(merchant_id,provider_trade,kind)
);
create table cat_pay_live_private.refund_requests(
 order_id uuid primary key references cat_pay_live_private.orders(id),
 request_id uuid not null unique,requested_at timestamptz not null default now()
);
-- Durable intent and uncertainty journal. A reserved dispatch is never auto retried.
create table cat_pay_live_private.credit_actions(
 id uuid primary key,order_id uuid not null references cat_pay_live_private.orders(id),
 kind text not null check(kind in ('C','N','E','R')),
 amount integer not null check(amount between 1 and 1000000),
 detail_evidence bigint not null references cat_pay_live_private.evidence(id),
 owner_id uuid not null,created_at timestamptz not null default now(),
 unique(order_id,kind)
);
create table cat_pay_live_private.credit_outcomes(
 action_id uuid primary key references cat_pay_live_private.credit_actions(id),
 outcome text not null check(outcome in ('accepted_unconfirmed','unknown_or_failed')),
 response_hash text not null check(response_hash ~ '^[a-f0-9]{64}$'),
 created_at timestamptz not null default now()
);
do $acl$ declare t text;begin
 foreach t in array array['approvals','release_gate','release_events','orders','claims','work_reviews','recipients','recipient_access','attempts','query_requests','query_failures','evidence','atm_accounts','money_events','refund_requests','credit_actions','credit_outcomes'] loop
  execute format('alter table cat_pay_live_private.%I enable row level security',t);
  execute format('revoke all on table cat_pay_live_private.%I from public,anon,authenticated,service_role',t);
 end loop;
end $acl$;
create function cat_pay_live_private.actor(p_user uuid,p_session uuid,p_guest text,p_quote boolean) returns void
language plpgsql security definer set search_path='' as $x$
begin
 if p_user is null then
  if p_session is not null or (not p_quote and (p_guest is null or p_guest !~ '^[a-f0-9]{64}$')) or (p_quote and p_guest is not null) then raise exception 'forbidden';end if;
 else
  if p_guest is not null or p_session is null or public.cat_account_session_active(p_user,p_session) is distinct from true then raise exception 'forbidden';end if;
  perform 1 from auth.users where id=p_user and role='authenticated' and email_confirmed_at is not null and is_anonymous is false and (banned_until is null or banned_until<=now()) for share;
  if not found then raise exception 'forbidden';end if;
  perform 1 from auth.sessions where id=p_session and user_id=p_user and (not_after is null or not_after>now()) for share;
  if not found then raise exception 'forbidden';end if;
 end if;
end $x$;
create function cat_pay_live_private.access_order(p_id uuid,p_user uuid,p_session uuid,p_guest text) returns void
language plpgsql security definer set search_path='' as $x$
begin
 perform cat_pay_live_private.actor(p_user,p_session,p_guest,false);
 -- Serialize the ownership check with claim_order and all order operations.
 -- A waiting guest cannot pass authorization using the pre-claim snapshot.
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 perform 1 from cat_pay_live_private.orders where id=p_id and ((p_user is not null and member_id=p_user) or (p_user is null and guest_hash=p_guest));
 if not found then raise exception 'not_found';end if;
end $x$;
create function cat_pay_live_private.active_approval() returns uuid
language sql security definer set search_path='' as $x$
 select a.id from cat_pay_live_private.release_gate g join cat_pay_live_private.approvals a on a.id=g.approval_id
 join cat_pay_cfg_private.profiles p on p.mode='production' and p.credential_version=a.credential_version and p.policy_version=a.policy_version
 join public.studio_members m on m.user_id=a.owner_id and m.active and m.role='owner'
 where g.singleton and g.enabled and g.expires_at>clock_timestamp()
 and exists(select 1 from cat_pay_live_private.release_events e where e.revision=g.revision and e.approval_id=g.approval_id and e.kind='arm')
$x$;
create function cat_pay_live_private.context(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_palette uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;a cat_pay_live_private.approvals%rowtype;aid uuid;d jsonb;e jsonb;v record;
begin
 perform cat_pay_live_private.actor(p_user,p_session,p_guest,p_id is null);
 if p_id is not null then perform pg_catalog.pg_advisory_xact_lock(485020,1);end if;
 select * into o from cat_pay_live_private.orders where id=p_id;
 if found then
  perform cat_pay_live_private.access_order(p_id,p_user,p_session,p_guest);
  if o.palette_id<>p_palette then raise exception 'request_conflict';end if;aid:=o.approval_id;
 else
  aid:=cat_pay_live_private.active_approval();
  if aid is null then raise exception 'checkout_disabled';end if;
  perform 1 from public.studio_config where singleton and active_version=p_palette;
  if not found then raise exception 'palette_mismatch';end if;
 end if;
 select * into strict a from cat_pay_live_private.approvals where id=aid;
 select policy into d from cat_pay_cfg_private.policies where mode='production' and version=a.policy_version;
 select s.decrypted_secret::jsonb into e from cat_pay_cfg_private.credentials c join vault.decrypted_secrets s on s.id=c.vault_id where c.mode='production' and c.version=a.credential_version;
 select id,palette,geometry into v from public.studio_palette_versions where id=p_palette;
 if not found or e is null or not cat_pay_cfg_private.valid_policy(d) then raise exception 'policy_unavailable';end if;
 return jsonb_build_object('review',jsonb_build_object('reviewId',a.id,'mode','production','credentialVersion',a.credential_version,'policyVersion',a.policy_version,'policy',d,'reviewed',true),'policyHash',a.policy_hash,'trustedPalette',jsonb_build_object('id',v.id,'palette',v.palette,'geometry',v.geometry),'credentialRow',jsonb_build_object('mode','production','version',a.credential_version,'envelope',e));
end $x$;
create function cat_pay_live_private.project(p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;au integer;cap integer;atm integer;rf integer;voided integer;conflict boolean;latest_detail jsonb;
begin
 select * into strict o from cat_pay_live_private.orders where id=p_id;
 select coalesce(sum(amount) filter(where kind='authorized'),0),coalesce(sum(amount) filter(where kind='captured'),0),coalesce(sum(amount) filter(where kind='atm_received'),0),coalesce(sum(amount) filter(where kind='refunded'),0),coalesce(sum(amount) filter(where kind='authorization_voided'),0) into au,cap,atm,rf,voided from cat_pay_live_private.money_events where order_id=p_id;
 if au not in (0,o.amount) or cap not in (0,au) or atm not in (0,o.amount) or rf not in (0,cap+atm) or voided not in (0,au) or (voided>0 and cap>0) then raise exception 'ledger_invariant';end if;
 select count(distinct (provider_trade,payment_type,payment_date))>1 into conflict from cat_pay_live_private.evidence where order_id=p_id and classification='payment_reported';
 conflict:=conflict or (select count(distinct credit_ref)>1 from cat_pay_live_private.evidence where order_id=p_id and classification='payment_reported') or exists(select 1 from cat_pay_live_private.evidence a join cat_pay_live_private.evidence b on a.provider_trade=b.provider_trade and a.order_id<>b.order_id join cat_pay_live_private.orders other on other.id=b.order_id and other.merchant_id=o.merchant_id where a.order_id=p_id and a.classification='payment_reported' and b.classification='payment_reported');
 conflict:=conflict or ((au+atm)>0 and exists(select 1 from cat_pay_live_private.query_requests q join cat_pay_live_private.evidence e on e.query_id=q.id where q.id=(select id from cat_pay_live_private.query_requests where order_id=p_id and kind='payment' order by created_at desc,id desc limit 1) and e.classification<>'payment_reported'));
 -- Explicit contradictory latest credit detail is not allowed to erase a fact.
 if o.method='Credit' then
  select e.detail into latest_detail from cat_pay_live_private.evidence e where e.query_id=(select id from cat_pay_live_private.query_requests where order_id=p_id and kind='credit_detail' order by created_at desc,id desc limit 1);
  if latest_detail is not null then
   conflict:=conflict or (cap>0 and (latest_detail->>'captured')::int<>cap) or (rf>0 and (latest_detail->>'refunded')::int<>rf) or (voided>0 and latest_detail->>'state'<>'cancelled');
  end if;
 end if;
 return jsonb_build_object('id',o.id,'mode','production','revision',o.revision,'quantity',(o.snapshot->>'quantity')::int,'pricing',o.snapshot->'pricing','total',o.amount,'payment',o.method,'authorized',au,'captured',cap,'atmReceived',atm,'refunded',rf,'authorizationVoided',voided,'balance',cap+atm-rf,'bankPayoutVerified',false,'conflict',conflict,'refundRequested',exists(select 1 from cat_pay_live_private.refund_requests where order_id=p_id),'manufacturingReleased',false);
end $x$;
create function cat_pay_live_private.create_order(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_approval uuid,p_policy_hash text,p_input_mac text,p_snapshot jsonb,p_envelope jsonb,p_palette uuid,p_merchant text,p_trade text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;a cat_pay_live_private.approvals%rowtype;d jsonb;q int;subtotal int;shipping int;total int;v record;actual jsonb;provided jsonb;
begin
 perform cat_pay_live_private.actor(p_user,p_session,p_guest,false);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into o from cat_pay_live_private.orders where id=p_id for update;
 if found then
  perform cat_pay_live_private.access_order(p_id,p_user,p_session,p_guest);
  if o.approval_id<>p_approval or o.input_mac<>p_input_mac or o.snapshot is distinct from p_snapshot or o.palette_id<>p_palette or o.merchant_id<>p_merchant or o.trade_no<>p_trade then raise exception 'request_conflict';end if;
  return cat_pay_live_private.project(p_id);
 end if;
 perform 1 from cat_pay_live_private.release_gate where singleton for share;
 perform 1 from cat_pay_cfg_private.profiles where mode='production' for share;
 if cat_pay_live_private.active_approval() is distinct from p_approval or p_approval is null then raise exception 'checkout_disabled';end if;
 select * into strict a from cat_pay_live_private.approvals where id=p_approval;
 if p_policy_hash is distinct from a.policy_hash or p_input_mac is null or p_input_mac !~ '^[a-f0-9]{64}$' or p_id is null or p_trade is null or p_merchant is null or jsonb_typeof(p_snapshot) is distinct from 'object' or p_snapshot ?| array['recipient','privateRecipient','accessToken','guestHash'] or octet_length(p_snapshot::text)>1100000 then raise exception 'invalid_fields';end if;
 if jsonb_typeof(p_envelope) is distinct from 'object' or (select count(*) from jsonb_object_keys(p_envelope))<>5 or p_envelope->'format' is distinct from '1'::jsonb or coalesce(p_envelope->>'keyId','') !~ '^[A-Za-z0-9_-]{1,32}$' or coalesce(p_envelope->>'iv','') !~ '^[A-Za-z0-9_-]{16}$' or coalesce(p_envelope->>'tag','') !~ '^[A-Za-z0-9_-]{22}$' or coalesce(p_envelope->>'ciphertext','') !~ '^[A-Za-z0-9_-]+$' or length(p_envelope->>'ciphertext')>3500 then raise exception 'invalid_recipient_envelope';end if;
 select policy into d from cat_pay_cfg_private.policies where mode='production' and version=a.policy_version;
 if not cat_pay_cfg_private.valid_policy(d) or (d->>'maxQuantity')::int>5 then raise exception 'policy_unavailable';end if;
 q:=(p_snapshot->>'quantity')::int;
 if q is null or q<1 or q>(d->>'maxQuantity')::int or p_snapshot->>'delivery' is distinct from 'home' or not coalesce((d->'paymentMethods') ? (p_snapshot->>'payment'),false) or coalesce(p_snapshot->>'hardware','') not in ('clip','pin') or coalesce(p_snapshot->>'designHash','') !~ '^[a-f0-9]{64}$' or coalesce(p_snapshot->>'manifestHash','') !~ '^[a-f0-9]{64}$' then raise exception 'invalid_quote';end if;
 subtotal:=q*(d->>'unitPrice')::int;shipping:=case when d->>'freeShippingThreshold' is not null and subtotal>=(d->>'freeShippingThreshold')::int then 0 else (d->>'homeShipping')::int end;total:=subtotal+shipping;
 if p_snapshot->'pricing' is distinct from jsonb_build_object('version','cfg-production-'||a.policy_version,'unit',(d->>'unitPrice')::int,'subtotal',subtotal,'shipping',shipping,'total',total,'currency','TWD') then raise exception 'invalid_quote';end if;
 perform 1 from public.studio_config where singleton and active_version=p_palette for share;
 if not found or p_snapshot->'materials'->>'paletteVersion' is distinct from p_palette::text then raise exception 'palette_mismatch';end if;
 select palette,geometry into v from public.studio_palette_versions where id=p_palette;
 if not found or v.geometry::jsonb is distinct from p_snapshot->'design'->'geometry' then raise exception 'palette_mismatch';end if;
 select jsonb_agg(jsonb_build_object('id',x->>'id','name',x->>'name','hex',upper(x->>'hex')) order by x->>'id') into actual from jsonb_array_elements(v.palette::jsonb) x where x->>'enabled'='true';
 select jsonb_agg(jsonb_build_object('id',x->>'id','name',x->>'name','hex',upper(x->>'hex')) order by x->>'id') into provided from jsonb_array_elements(p_snapshot->'design'->'palette') x;
 if actual is null or actual is distinct from provided or jsonb_typeof(p_snapshot->'materials'->'left') is distinct from 'array' or jsonb_typeof(p_snapshot->'materials'->'right') is distinct from 'array' then raise exception 'palette_mismatch';end if;
 if exists(select 1 from jsonb_array_elements((p_snapshot->'materials'->'left')||(p_snapshot->'materials'->'right')) m where not exists(select 1 from jsonb_array_elements(v.palette::jsonb) x where x->>'enabled'='true' and x->>'id'=m->>'id' and trim(x->>'code')=m->>'code' and upper(x->>'hex')=m->>'hex')) then raise exception 'palette_mismatch';end if;
 insert into cat_pay_live_private.orders(id,approval_id,member_id,guest_hash,input_mac,snapshot,palette_id,merchant_id,trade_no,amount,method) values(p_id,p_approval,p_user,p_guest,p_input_mac,p_snapshot,p_palette,p_merchant,p_trade,total,p_snapshot->>'payment');
 insert into cat_pay_live_private.recipients values(p_id,p_envelope,clock_timestamp()+make_interval(days=>a.retention_days));
 return cat_pay_live_private.project(p_id);
end $x$;
create function cat_pay_live_private.detail(p_user uuid,p_session uuid,p_guest text,p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
begin
 perform cat_pay_live_private.access_order(p_id,p_user,p_session,p_guest);
 return cat_pay_live_private.project(p_id);
end $x$;
create function cat_pay_live_private.recipient(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_purpose text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare r cat_pay_live_private.recipients%rowtype;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,true);
 if p_event is null or p_purpose is null or p_purpose not in ('fulfillment','customer_support') then raise exception 'invalid_fields';end if;
 select * into r from cat_pay_live_private.recipients where order_id=p_id and erase_after>clock_timestamp() for share;
 if not found then raise exception 'not_found';end if;
 insert into cat_pay_live_private.recipient_access values(p_event,p_id,p_user,clock_timestamp(),p_purpose);
 return r.envelope;
end $x$;
create function cat_pay_live_private.bound_attempt(p_trade text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;a cat_pay_live_private.approvals%rowtype;t cat_pay_live_private.attempts%rowtype;d jsonb;e jsonb;
begin
 select * into o from cat_pay_live_private.orders where trade_no=p_trade;
 if not found then raise exception 'not_found';end if;
 select * into t from cat_pay_live_private.attempts where order_id=o.id;
 if not found then raise exception 'not_found';end if;
 select * into strict a from cat_pay_live_private.approvals where id=o.approval_id;
 select policy into d from cat_pay_cfg_private.policies where mode='production' and version=a.policy_version;
 select s.decrypted_secret::jsonb into e from cat_pay_cfg_private.credentials c join vault.decrypted_secrets s on s.id=c.vault_id where c.mode='production' and c.version=a.credential_version;
 if e is null then raise exception 'credential_unavailable';end if;
 return jsonb_build_object('attempt',jsonb_build_object('orderId',o.id,'mode','production','reviewId',a.id,'credentialVersion',a.credential_version,'policyVersion',a.policy_version,'policyHash',a.policy_hash,'merchantId',o.merchant_id,'tradeNo',o.trade_no,'total',o.amount,'payment',o.method,'tradeDate',to_char(t.trade_date at time zone 'Asia/Taipei','YYYY/MM/DD HH24:MI:SS'),'atmExpiryDays',(d->>'atmExpiryDays')::int,'manufacturingReleased',false),'credentialRow',jsonb_build_object('mode','production','version',a.credential_version,'envelope',e));
end $x$;
create function cat_pay_live_private.reserve_form(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_event uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;g cat_pay_live_private.release_gate%rowtype;
begin
 perform cat_pay_live_private.access_order(p_id,p_user,p_session,p_guest);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into strict o from cat_pay_live_private.orders where id=p_id for update;
 if exists(select 1 from cat_pay_live_private.attempts where order_id=p_id) then raise exception 'form_already_reserved';end if;
 select * into g from cat_pay_live_private.release_gate where singleton for share;
 perform 1 from cat_pay_cfg_private.profiles where mode='production' for share;
 if cat_pay_live_private.active_approval() is distinct from o.approval_id or p_event is null then raise exception 'checkout_disabled';end if;
 insert into cat_pay_live_private.attempts(order_id,reservation_id,gate_revision) values(p_id,p_event,g.revision);
 return cat_pay_live_private.bound_attempt(o.trade_no);
end $x$;
create function cat_pay_live_private.reserve_query(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_kind text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;cr text;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 if p_event is null or p_kind is null or p_kind not in ('payment','credit_detail') then raise exception 'invalid_fields';end if;
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into strict o from cat_pay_live_private.orders where id=p_id for update;
 if exists(select 1 from cat_pay_live_private.query_requests where id=p_event) then raise exception 'query_already_reserved';end if;
 if exists(select 1 from cat_pay_live_private.query_requests where order_id=p_id and created_at>clock_timestamp()-interval '60 seconds') then raise exception 'query_limit';end if;
 if p_kind='credit_detail' then
  if o.method<>'Credit' then raise exception 'invalid_fields';end if;
  select min(credit_ref) into cr from cat_pay_live_private.evidence where order_id=p_id and source='return_url' and classification='payment_reported';
  if cr is null or (select count(distinct credit_ref) from cat_pay_live_private.evidence where order_id=p_id and classification='payment_reported')<>1 then raise exception 'credit_detail_unverified';end if;
 end if;
 insert into cat_pay_live_private.query_requests(id,order_id,kind) values(p_event,p_id,p_kind);
 -- A new pending observation invalidates previous revision-bound reviews.
 update cat_pay_live_private.orders set revision=revision+1 where id=p_id;
 return cat_pay_live_private.bound_attempt(o.trade_no)||jsonb_build_object('queryId',p_event,'creditRef',cr);
end $x$;
-- Record uncertainty for an already reserved query, never retry or update
-- evidence. If the record committed before the HTTP acknowledgement was lost,
-- the observed evidence remains authoritative; a failure cannot overwrite it.
create function cat_pay_live_private.record_query_failure(p_id uuid,p_query uuid,p_stage text) returns void
language plpgsql security definer set search_path='' as $x$
begin
 if p_stage is null or p_stage not in ('request_preparation','transport_or_response','record_unconfirmed') then raise exception 'invalid_fields';end if;
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 if not exists(select 1 from cat_pay_live_private.query_requests where id=p_query and order_id=p_id) then raise exception 'not_found';end if;
 if exists(select 1 from cat_pay_live_private.evidence where query_id=p_query) then return;end if;
 insert into cat_pay_live_private.query_failures(query_id,stage) values(p_query,p_stage) on conflict do nothing;
end $x$;
-- The trusted server verifies signatures and normalizes provider responses.
-- DB independently binds every receipt to the historical attempt and query reservation.
create function cat_pay_live_private.record(p_id uuid,p_receipt jsonb,p_query uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;a cat_pay_live_private.approvals%rowtype;src text;cls text;ref text;pt text;pd text;cr text;dig text;old cat_pay_live_private.evidence%rowtype;eid bigint;q cat_pay_live_private.query_requests%rowtype;latest_query uuid;st jsonb;matched boolean;detail jsonb;
begin
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into o from cat_pay_live_private.orders where id=p_id for update;
 if not found or not exists(select 1 from cat_pay_live_private.attempts where order_id=p_id) then raise exception 'not_found';end if;
 select * into strict a from cat_pay_live_private.approvals where id=o.approval_id;
 if jsonb_typeof(p_receipt) is distinct from 'object' or octet_length(p_receipt::text)>8192 or p_receipt->>'orderId' is distinct from p_id::text or p_receipt->>'merchantTradeNo' is distinct from o.trade_no or p_receipt->>'amount' is distinct from o.amount::text or p_receipt->>'method' is distinct from o.method or p_receipt->>'credentialVersion' is distinct from a.credential_version::text or p_receipt->>'reviewId' is distinct from a.id::text then raise exception 'evidence_mismatch';end if;
 src:=p_receipt->>'source';cls:=p_receipt->>'classification';ref:=p_receipt->>'providerTradeNo';pt:=p_receipt->>'paymentType';pd:=p_receipt->>'paymentDate';cr:=p_receipt->>'creditRef';dig:=p_receipt->>'digest';detail:=nullif(p_receipt->'detail','null'::jsonb);
 if src is null or cls is null or dig is null or dig !~ '^[a-f0-9]{64}$' or (src in ('query_response','credit_detail')) is distinct from (p_query is not null) then raise exception 'invalid_evidence';end if;
 if p_query is not null then
  select * into q from cat_pay_live_private.query_requests where id=p_query and order_id=p_id;
  if not found or (src='credit_detail') is distinct from (q.kind='credit_detail') then raise exception 'invalid_evidence';end if;
 end if;
 if cls='payment_reported' and (coalesce(ref,'') !~ '^[0-9]{1,20}$' or coalesce(pt,'') !~ ('^'||o.method||'_[A-Za-z0-9_]{1,40}$') or coalesce(pd,'') !~ '^[0-9]{4}/[0-9]{2}/[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$') then raise exception 'invalid_evidence';end if;
 if cls='atm_issued' and (src<>'atm_notice' or o.method<>'ATM' or coalesce(ref,'') !~ '^[0-9]{1,20}$') then raise exception 'invalid_evidence';end if;
 if cls='credit_detail' and (src<>'credit_detail' or o.method<>'Credit' or jsonb_typeof(detail) is distinct from 'object' or (select count(*) from jsonb_object_keys(detail))<>3 or coalesce(detail->>'state','') not in ('authorized','closing','closed','cancelled','close_cancelled','unknown') or coalesce(detail->>'captured','') not in ('0',o.amount::text) or coalesce(detail->>'refunded','') not in ('0',detail->>'captured') or coalesce(cr,'') !~ '^[0-9]{1,20}$' or not exists(select 1 from cat_pay_live_private.evidence where order_id=p_id and source='return_url' and classification='payment_reported' and credit_ref=cr)) then raise exception 'invalid_evidence';end if;
 select * into old from cat_pay_live_private.evidence where order_id=p_id and ((p_query is null and query_id is null and source=src and digest=dig) or (p_query is not null and query_id=p_query));
 if found then
  if old.digest<>dig or old.source<>src or old.classification<>cls or old.provider_trade is distinct from ref or old.payment_type is distinct from pt or old.payment_date is distinct from pd or old.credit_ref is distinct from cr or old.detail is distinct from detail or old.expires_on is distinct from (case when cls='atm_issued' then (p_receipt->>'expiresOn')::date else null end) or old.bank_code is distinct from p_receipt->>'bankCode' then raise exception 'evidence_conflict';end if;
  return cat_pay_live_private.project(p_id);
 end if;
 insert into cat_pay_live_private.evidence(order_id,source,digest,query_id,classification,provider_trade,payment_type,payment_date,credit_ref,expires_on,bank_code,detail)
 values(p_id,src,dig,p_query,cls,ref,pt,pd,cr,case when cls='atm_issued' then (p_receipt->>'expiresOn')::date else null end,p_receipt->>'bankCode',detail) returning id into eid;
 if cls='atm_issued' then
  if jsonb_typeof(p_receipt->'accountEnvelope') is distinct from 'object' or octet_length((p_receipt->'accountEnvelope')::text)>4096 then raise exception 'invalid_evidence';end if;
  if (p_receipt->>'expiresOn')::date>=(clock_timestamp() at time zone 'Asia/Taipei')::date and not exists(select 1 from cat_pay_live_private.money_events where order_id=p_id) then insert into cat_pay_live_private.atm_accounts values(eid,p_receipt->'accountEnvelope');end if;
 end if;
 update cat_pay_live_private.orders set revision=revision+1 where id=p_id;
 st:=cat_pay_live_private.project(p_id);
 if (st->>'conflict')::boolean then return st;end if;
 -- Matching callback plus latest reserved payment query (not response arrival order).
 select r.id into latest_query from cat_pay_live_private.query_requests r where r.order_id=p_id and r.kind='payment' order by r.created_at desc,r.id desc limit 1;
 select exists(select 1 from cat_pay_live_private.evidence n join cat_pay_live_private.evidence b on n.order_id=b.order_id and n.provider_trade=b.provider_trade and n.payment_type=b.payment_type and n.payment_date=b.payment_date where n.order_id=p_id and n.source='return_url' and b.query_id=latest_query and n.classification='payment_reported' and b.classification='payment_reported') into matched;
 if matched then
  select provider_trade into ref from cat_pay_live_private.evidence where query_id=latest_query;
  insert into cat_pay_live_private.money_events(order_id,kind,evidence_id,amount,merchant_id,provider_trade)
  values(p_id,case when o.method='Credit' then 'authorized' else 'atm_received' end,eid,o.amount,o.merchant_id,ref) on conflict do nothing;
  -- Credit detail is accepted only from the latest reserved query; closed
  -- positive full amount and explicit closed negative full amount are separate facts.
  if cls='credit_detail' and p_query=(select r.id from cat_pay_live_private.query_requests r where r.order_id=p_id and r.kind='credit_detail' order by r.created_at desc,r.id desc limit 1) then
   if detail->>'captured' = o.amount::text and not exists(select 1 from cat_pay_live_private.money_events where order_id=p_id and kind='authorization_voided') then
    insert into cat_pay_live_private.money_events values(p_id,'captured',eid,o.amount,o.merchant_id,ref,clock_timestamp()) on conflict do nothing;
   end if;
   if detail->>'refunded'=o.amount::text and exists(select 1 from cat_pay_live_private.money_events where order_id=p_id and kind='captured') then
    insert into cat_pay_live_private.money_events values(p_id,'refunded',eid,o.amount,o.merchant_id,ref,clock_timestamp()) on conflict do nothing;
   end if;
   if detail->>'state'='cancelled' and detail->>'captured'='0' and not exists(select 1 from cat_pay_live_private.money_events where order_id=p_id and kind='captured') then
    insert into cat_pay_live_private.money_events values(p_id,'authorization_voided',eid,o.amount,o.merchant_id,ref,clock_timestamp()) on conflict do nothing;
   end if;
  end if;
 end if;
 return cat_pay_live_private.project(p_id);
end $x$;
create function cat_pay_live_private.request_refund(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_event uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare st jsonb;prior uuid;
begin
 perform cat_pay_live_private.access_order(p_id,p_user,p_session,p_guest);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select request_id into prior from cat_pay_live_private.refund_requests where order_id=p_id;
 if found then if prior is distinct from p_event then raise exception 'request_conflict';end if;return cat_pay_live_private.project(p_id);end if;
 st:=cat_pay_live_private.project(p_id);
 if p_event is null or (st->>'authorized')::int+(st->>'atmReceived')::int=0 or (st->>'refunded')::int>0 or (st->>'authorizationVoided')::int>0 then raise exception 'refund_unavailable';end if;
 insert into cat_pay_live_private.refund_requests(order_id,request_id) values(p_id,p_event);
 update cat_pay_live_private.orders set revision=revision+1 where id=p_id;
 return cat_pay_live_private.project(p_id);
end $x$;
-- No automatic retry. Fresh, independently verified credit detail and Owner approval
-- are required; a reserved action without outcome remains uncertain forever until review.
create function cat_pay_live_private.reserve_action(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_kind text,p_expected int,p_detail bigint) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;e cat_pay_live_private.evidence%rowtype;st jsonb;ref text;ctx jsonb;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,true);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into strict o from cat_pay_live_private.orders where id=p_id for update;
 st:=cat_pay_live_private.project(p_id);
 if not exists(select 1 from cat_pay_live_private.evidence x where x.query_id=(select id from cat_pay_live_private.query_requests where order_id=p_id and kind='payment' order by created_at desc,id desc limit 1) and x.classification='payment_reported') then raise exception 'action_review_required';end if;
 if o.method<>'Credit' or p_event is null or p_kind is null or p_kind not in ('C','N','E','R') or o.revision is distinct from p_expected or (st->>'conflict')::boolean or (st->>'authorized')::int<>o.amount or (st->>'authorizationVoided')::int>0 or (st->>'refunded')::int>0 then raise exception 'action_unavailable';end if;
 select * into e from cat_pay_live_private.evidence where id=p_detail and order_id=p_id and source='credit_detail' and created_at>clock_timestamp()-interval '5 minutes';
 if not found or e.query_id is distinct from (select id from cat_pay_live_private.query_requests where order_id=p_id and kind='credit_detail' order by created_at desc,id desc limit 1) or not exists(select 1 from cat_pay_live_private.query_requests q where q.id=e.query_id and q.created_at>clock_timestamp()-interval '5 minutes') then raise exception 'credit_detail_unverified';end if;
 -- A different next action is possible only after new provider evidence
 -- proves the prior action's outcome; a reserved action is never resubmitted.
 if exists(select 1 from cat_pay_live_private.credit_actions prev where prev.order_id=p_id and (
 prev.kind=p_kind or not exists(select 1 from cat_pay_live_private.query_requests q where q.id=e.query_id and q.created_at>prev.created_at)
 or not ((prev.kind='C' and e.detail->>'captured'=o.amount::text and e.detail->>'state'='closed' and p_kind='R')
 or (prev.kind='E' and e.detail->>'state'='close_cancelled' and e.detail->>'captured'='0' and p_kind='N')))) then raise exception 'action_review_required';end if;
 if p_kind='C' then
  if (st->>'refundRequested')::boolean or e.detail->>'state' is distinct from 'authorized' or e.detail->>'captured' is distinct from '0' then raise exception 'action_unavailable';end if;
 else
  if not (st->>'refundRequested')::boolean or (p_kind='N' and coalesce(e.detail->>'state','') not in ('authorized','close_cancelled')) or (p_kind='E' and e.detail->>'state' is distinct from 'closing') or (p_kind='R' and (e.detail->>'state' is distinct from 'closed' or e.detail->>'captured' is distinct from o.amount::text)) then raise exception 'action_unavailable';end if;
 end if;
 -- Conservative: block daily auto-close interval irrespective of merchant configuration.
 if (clock_timestamp() at time zone 'Asia/Taipei')::time between time '20:15' and time '20:30' then raise exception 'action_unavailable';end if;
 select provider_trade into ref from cat_pay_live_private.money_events where order_id=p_id and kind='authorized';
 insert into cat_pay_live_private.credit_actions values(p_event,p_id,p_kind,o.amount,p_detail,p_user,clock_timestamp());
 update cat_pay_live_private.orders set revision=revision+1 where id=p_id;
 ctx:=cat_pay_live_private.bound_attempt(o.trade_no);
 return ctx||jsonb_build_object('actionId',p_event,'action',p_kind,'providerTradeNo',ref);
end $x$;
create function cat_pay_live_private.record_outcome(p_action uuid,p_outcome text,p_hash text) returns void
language plpgsql security definer set search_path='' as $x$
begin
 insert into cat_pay_live_private.credit_outcomes values(p_action,p_outcome,p_hash,clock_timestamp()) on conflict do nothing;
 if not exists(select 1 from cat_pay_live_private.credit_outcomes where action_id=p_action and outcome=p_outcome and response_hash=p_hash) then raise exception 'request_conflict';end if;
end $x$;

-- PII purge is explicitly owner-triggered; no scheduling or policy defaults.
-- Only expired recipient records with a proved terminal refund/void can be
-- removed in batch A. Fulfillment-completed retention is integrated in batch B.
create function cat_pay_live_private.purge_recipient(p_user uuid,p_session uuid,p_limit int) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare n int;k int;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,true);
 if p_limit is null or p_limit<1 or p_limit>100 then raise exception 'invalid_fields';end if;
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 with due as (select r.order_id from cat_pay_live_private.recipients r where r.erase_after<=clock_timestamp()
 and exists(select 1 from cat_pay_live_private.money_events m where m.order_id=r.order_id and m.kind in ('refunded','authorization_voided'))
 order by r.erase_after,r.order_id limit p_limit for update)
 delete from cat_pay_live_private.recipients r using due where r.order_id=due.order_id;
 get diagnostics n=row_count;
 with due_atm as (select a.evidence_id from cat_pay_live_private.atm_accounts a join cat_pay_live_private.evidence e on e.id=a.evidence_id where e.expires_on<(clock_timestamp() at time zone 'Asia/Taipei')::date or exists(select 1 from cat_pay_live_private.money_events m where m.order_id=e.order_id) order by e.expires_on,e.id limit p_limit for update of a) delete from cat_pay_live_private.atm_accounts a using due_atm where a.evidence_id=due_atm.evidence_id;
 get diagnostics k=row_count;
 return jsonb_build_object('purged',n,'atmPurged',k);
end $x$;
-- Member/guest may read the verified ATM account only before expiry and
-- before payment; never include it in general order or owner projections.
create function cat_pay_live_private.atm_account(p_user uuid,p_session uuid,p_guest text,p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare e cat_pay_live_private.evidence%rowtype;enc jsonb;
begin
 perform cat_pay_live_private.access_order(p_id,p_user,p_session,p_guest);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 if exists(select 1 from cat_pay_live_private.money_events where order_id=p_id) or (select count(distinct digest) from cat_pay_live_private.evidence where order_id=p_id and classification='atm_issued')<>1 then raise exception 'not_found';end if;
 select * into e from cat_pay_live_private.evidence where order_id=p_id and classification='atm_issued' and expires_on>=(clock_timestamp() at time zone 'Asia/Taipei')::date order by id desc limit 1;
 if not found then raise exception 'not_found';end if;
 select envelope into enc from cat_pay_live_private.atm_accounts where evidence_id=e.id;
 if not found then raise exception 'not_found';end if;
 return jsonb_build_object('bankCode',e.bank_code,'expiresOn',e.expires_on,'envelope',enc);
end $x$;


-- Readiness signatures are verified by a separate server-only verifier. The DB
-- treats the service role as the trusted boundary, rechecks owner/config/expiry,
-- and atomically records all release changes. No browser-supplied boolean enables.
create function cat_pay_live_private.release_projection() returns jsonb
language plpgsql security definer set search_path='' as $x$
declare g cat_pay_live_private.release_gate%rowtype;e cat_pay_live_private.release_events%rowtype;st text;
begin
 select * into g from cat_pay_live_private.release_gate where singleton;
 if not found then return jsonb_build_object('revision',0,'state','paused','approvalId',null,'expiresAt',null,'attestationHash',null,'acceptNewPayments',false,'manufacturingReleased',false);end if;
 select * into strict e from cat_pay_live_private.release_events where revision=g.revision;
 st:=case when e.kind='pause' then 'paused' when g.expires_at<=clock_timestamp() then 'stale'
 when e.kind='arm' and cat_pay_live_private.active_approval()=g.approval_id then 'armed'
 when e.kind='prepare' and exists(select 1 from cat_pay_live_private.approvals a join cat_pay_cfg_private.profiles p on p.mode='production' and p.credential_version=a.credential_version and p.policy_version=a.policy_version join public.studio_members m on m.user_id=a.owner_id and m.active and m.role='owner' where a.id=g.approval_id) then 'prepared' else 'stale' end;
 return jsonb_build_object('revision',g.revision,'state',st,'approvalId',g.approval_id,'expiresAt',g.expires_at,'attestationHash',e.attestation_hash,'acceptNewPayments',st='armed','manufacturingReleased',false);
end $x$;
create function cat_pay_live_private.release_context(p_user uuid,p_session uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare p cat_pay_cfg_private.profiles%rowtype;d jsonb;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 select * into strict p from cat_pay_cfg_private.profiles where mode='production';
 select policy into d from cat_pay_cfg_private.policies where mode='production' and version=p.policy_version;
 return jsonb_build_object('credentialVersion',p.credential_version,'policyVersion',p.policy_version,'policy',d,'gate',cat_pay_live_private.release_projection());
end $x$;
create function cat_pay_live_private.release_apply(p_user uuid,p_session uuid,p_event uuid,p_expected int,p_kind text,p_proof jsonb,p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare g cat_pay_live_private.release_gate%rowtype;e cat_pay_live_private.release_events%rowtype;old cat_pay_live_private.release_events%rowtype;p cat_pay_cfg_private.profiles%rowtype;aid uuid;cv int;pv int;days int;until_at timestamptz;now_at timestamptz;current_revision int;
begin
 if p_event is null or p_expected is null or p_expected<0 or p_kind is null or p_kind not in ('prepare','arm','pause') then raise exception 'invalid_fields';end if;
 perform cat_pay_cfg_private.owner_check(p_user,p_session,p_kind<>'pause');
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into g from cat_pay_live_private.release_gate where singleton for update;
 current_revision:=coalesce(g.revision,0);
 select * into old from cat_pay_live_private.release_events where event_id=p_event;
 if found then
  if old.actor_id<>p_user or old.expected_revision<>p_expected or old.kind<>p_kind or old.attestation_hash is distinct from p_hash or (p_kind<>'pause' and old.approval_id::text is distinct from p_proof->>'approvalId') then raise exception 'request_conflict';end if;
  return cat_pay_live_private.release_projection();
 end if;
 if p_kind='pause' then
  if p_proof is not null or p_hash is not null or p_expected>current_revision then raise exception 'invalid_fields';end if;
  if current_revision=0 then return cat_pay_live_private.release_projection();end if;
  if current_revision>=1000000 then
   if not g.enabled then return cat_pay_live_private.release_projection();end if;
   raise exception 'release_limit';
  end if;
  update cat_pay_live_private.release_gate set enabled=false,revision=current_revision+1 where singleton;
  insert into cat_pay_live_private.release_events(revision,event_id,expected_revision,actor_id,approval_id,kind) values(current_revision+1,p_event,p_expected,p_user,g.approval_id,'pause');
  return cat_pay_live_private.release_projection();
 end if;
 if current_revision<>p_expected then raise exception 'revision_conflict';end if;
 if current_revision>=999999 then raise exception 'release_limit';end if;
 if jsonb_typeof(p_proof) is distinct from 'object' or octet_length(p_proof::text)>8192 or p_proof->>'scope' is distinct from 'production' or coalesce(p_hash,'') !~ '^[a-f0-9]{64}$' or coalesce(p_proof->>'policyHash','') !~ '^[a-f0-9]{64}$' or coalesce(p_proof->>'commercialHash','') !~ '^[a-f0-9]{64}$' or coalesce(p_proof->>'privacyHash','') !~ '^[a-f0-9]{64}$' then raise exception 'readiness_required';end if;
 aid:=(p_proof->>'approvalId')::uuid;cv:=(p_proof->>'credentialVersion')::int;pv:=(p_proof->>'policyVersion')::int;days:=(p_proof->>'retentionDays')::int;until_at:=(p_proof->>'expiresAt')::timestamptz;now_at:=clock_timestamp();
 if aid is null or cv is null or cv<1 or pv is null or pv<1 or days is null or days<1 or days>3650 or until_at is null or until_at<=now_at or until_at>now_at+interval '30 minutes' then raise exception 'readiness_required';end if;
 select * into strict p from cat_pay_cfg_private.profiles where mode='production' for share;
 if p.credential_version<>cv or p.policy_version<>pv then raise exception 'readiness_required';end if;
 if p_kind='prepare' then
  if g.enabled is true then raise exception 'pause_required';end if;
  if exists(select 1 from cat_pay_live_private.approvals where id=aid) then raise exception 'request_conflict';end if;
  insert into cat_pay_live_private.approvals(id,credential_version,policy_version,policy_hash,commercial_hash,privacy_hash,retention_days,owner_id) values(aid,cv,pv,p_proof->>'policyHash',p_proof->>'commercialHash',p_proof->>'privacyHash',days,p_user);
  insert into cat_pay_live_private.release_gate(singleton,approval_id,revision,enabled,expires_at) values(true,aid,current_revision+1,false,until_at)
  on conflict(singleton) do update set approval_id=excluded.approval_id,revision=excluded.revision,enabled=false,expires_at=excluded.expires_at;
 else
  select * into e from cat_pay_live_private.release_events where revision=current_revision;
  if e.kind is distinct from 'prepare' or e.actor_id is distinct from p_user or e.approval_id is distinct from aid or e.attestation_hash is distinct from p_hash or g.expires_at is distinct from until_at or g.expires_at<=clock_timestamp() then raise exception 'readiness_required';end if;
  update cat_pay_live_private.release_gate set enabled=true,revision=current_revision+1 where singleton;
 end if;
 insert into cat_pay_live_private.release_events(revision,event_id,expected_revision,actor_id,approval_id,kind,attestation_hash) values(current_revision+1,p_event,p_expected,p_user,aid,p_kind,p_hash);
 return cat_pay_live_private.release_projection();
end $x$;


-- No guest capability can authorize access after claim. Only the original
-- member can replay an identical claim; a second member cannot transfer it.
create function cat_pay_live_private.claim_order(p_user uuid,p_session uuid,p_id uuid,p_capability text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;
begin
 if p_user is null or p_capability is null or p_capability !~ '^[a-f0-9]{64}$' then raise exception 'forbidden';end if;
 perform cat_pay_live_private.actor(p_user,p_session,null,false);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into o from cat_pay_live_private.orders where id=p_id for update;
 if not found then raise exception 'not_found';end if;
 if o.member_id is not null then
  if o.member_id=p_user and exists(select 1 from cat_pay_live_private.claims where order_id=p_id and member_id=p_user and capability_hash=p_capability) then return cat_pay_live_private.project(p_id);end if;
  raise exception 'not_found';
 end if;
 if o.guest_hash is distinct from p_capability then raise exception 'not_found';end if;
 insert into cat_pay_live_private.claims(order_id,member_id,capability_hash) values(p_id,p_user,p_capability);
 update cat_pay_live_private.orders set member_id=p_user,guest_hash=null,revision=revision+1 where id=p_id;
 return cat_pay_live_private.project(p_id);
end $x$;
-- Keyset pagination; never return contact details, capability hashes or raw evidence.
create function cat_pay_live_private.order_list(p_user uuid,p_session uuid,p_owner boolean,p_cursor uuid,p_limit int) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare cursor_at timestamptz;items jsonb;next_id uuid;n int;
begin
 if p_user is null or p_owner is null or p_limit is null or p_limit<1 or p_limit>30 then raise exception 'invalid_fields';end if;
 if p_owner then perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 else perform cat_pay_live_private.actor(p_user,p_session,null,false);end if;
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 if p_cursor is not null then
  select created_at into cursor_at from cat_pay_live_private.orders where id=p_cursor and (p_owner or member_id=p_user);
  if not found then raise exception 'not_found';end if;
 end if;
 with page as (select id,created_at from cat_pay_live_private.orders where (p_owner or member_id=p_user) and (p_cursor is null or (created_at,id)<(cursor_at,p_cursor)) order by created_at desc,id desc limit p_limit+1),
 numbered as (select id,created_at,row_number() over(order by created_at desc,id desc) rn from page)
 select coalesce(jsonb_agg(cat_pay_live_private.project(id) order by rn) filter(where rn<=p_limit),'[]'::jsonb),count(*),(array_agg(id order by rn) filter(where rn<=p_limit))[p_limit] into items,n,next_id from numbered;
 return jsonb_build_object('items',items,'nextCursor',case when n>p_limit then next_id else null end);
end $x$;
-- Held design review requires the latest reserved observations to be complete
-- and consistent. Pending or failed observations cannot inherit an older approval.
create function cat_pay_live_private.work_reviewable(p_id uuid,p_state jsonb) returns boolean
language sql security definer set search_path='' as $x$
 select not coalesce((p_state->>'conflict')::boolean,true)
 and not coalesce((p_state->>'refundRequested')::boolean,true)
 and coalesce((p_state->>'balance')::int=(p_state->>'total')::int,false)
 and exists(select 1 from cat_pay_live_private.evidence e where e.query_id=(select id from cat_pay_live_private.query_requests where order_id=p_id and kind='payment' order by created_at desc,id desc limit 1) and e.classification='payment_reported')
 and (p_state->>'payment'='ATM' or exists(select 1 from cat_pay_live_private.evidence e where e.query_id=(select id from cat_pay_live_private.query_requests where order_id=p_id and kind='credit_detail' order by created_at desc,id desc limit 1) and e.classification='credit_detail' and e.detail->>'state'='closed' and e.detail->>'captured'=p_state->>'total' and e.detail->>'refunded'='0'))
$x$;
create function cat_pay_live_private.owner_order(p_user uuid,p_session uuid,p_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;st jsonb;review jsonb;ev jsonb;qs jsonb;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,false);
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into o from cat_pay_live_private.orders where id=p_id;
 if not found then raise exception 'not_found';end if;
 st:=cat_pay_live_private.project(p_id);
 select jsonb_build_object('revision',w.review_revision,'packetHash',w.packet_hash,'current',w.review_revision=o.revision and cat_pay_live_private.work_reviewable(p_id,st)) into review from cat_pay_live_private.work_reviews w where order_id=p_id order by review_revision desc limit 1;
 select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'source',x.source,'classification',x.classification,'createdAt',x.created_at) order by x.id desc),'[]'::jsonb) into ev from (select id,source,classification,created_at from cat_pay_live_private.evidence where order_id=p_id order by id desc limit 20) x;
 select coalesce(jsonb_agg(jsonb_build_object('id',z.id,'kind',z.kind,'createdAt',z.created_at,'state',case when e.id is not null then 'observed' when f.query_id is not null then 'unknown_or_failed' else 'reserved' end,'failureStage',f.stage) order by z.created_at desc,z.id desc),'[]'::jsonb) into qs from (select id,kind,created_at from cat_pay_live_private.query_requests where order_id=p_id order by created_at desc,id desc limit 20) z left join cat_pay_live_private.evidence e on e.query_id=z.id left join cat_pay_live_private.query_failures f on f.query_id=z.id;
 return jsonb_build_object('order',st,'snapshot',o.snapshot,'review',review,'evidence',ev,'queries',qs,'tradeNo',o.trade_no,'attemptReserved',exists(select 1 from cat_pay_live_private.attempts where order_id=p_id),'recipientAvailable',exists(select 1 from cat_pay_live_private.recipients where order_id=p_id and erase_after>clock_timestamp()));
end $x$;
-- Design review is an audit record, never manufacturing permission.
create function cat_pay_live_private.review_work(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_expected int,p_design text,p_manifest text,p_packet text) returns jsonb
language plpgsql security definer set search_path='' as $x$
declare o cat_pay_live_private.orders%rowtype;old cat_pay_live_private.work_reviews%rowtype;st jsonb;
begin
 perform cat_pay_cfg_private.owner_check(p_user,p_session,true);
 if p_event is null or p_expected is null or p_expected<0 or coalesce(p_design,'') !~ '^[a-f0-9]{64}$' or coalesce(p_manifest,'') !~ '^[a-f0-9]{64}$' or coalesce(p_packet,'') !~ '^[a-f0-9]{64}$' then raise exception 'invalid_fields';end if;
 perform pg_catalog.pg_advisory_xact_lock(485020,1);
 select * into o from cat_pay_live_private.orders where id=p_id for update;
 if not found then raise exception 'not_found';end if;
 select * into old from cat_pay_live_private.work_reviews where event_id=p_event;
 if found then
  if old.order_id<>p_id or old.owner_id<>p_user or old.expected_revision<>p_expected or old.design_hash<>p_design or old.manifest_hash<>p_manifest or old.packet_hash<>p_packet then raise exception 'request_conflict';end if;
  return cat_pay_live_private.owner_order(p_user,p_session,p_id);
 end if;
 st:=cat_pay_live_private.project(p_id);
 if o.revision<>p_expected then raise exception 'revision_conflict';end if;
 if o.snapshot->>'designHash' is distinct from p_design or o.snapshot->>'manifestHash' is distinct from p_manifest or not cat_pay_live_private.work_reviewable(p_id,st) or exists(select 1 from cat_pay_live_private.work_reviews where order_id=p_id and review_revision=o.revision) then raise exception 'review_conflict';end if;
 insert into cat_pay_live_private.work_reviews(event_id,order_id,owner_id,expected_revision,review_revision,design_hash,manifest_hash,packet_hash) values(p_event,p_id,p_user,p_expected,p_expected+1,p_design,p_manifest,p_packet);
 update cat_pay_live_private.orders set revision=revision+1 where id=p_id;
 return cat_pay_live_private.owner_order(p_user,p_session,p_id);
end $x$;

-- Explicit wrapper allowlist. No client grant, no activation or direct table access.
revoke all on all functions in schema cat_pay_live_private from public,anon,authenticated,service_role;
grant execute on function cat_pay_live_private.context(uuid,uuid,text,uuid,uuid) to service_role;
create function public.cat_pay_live_context(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_palette uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.context(p_user,p_session,p_guest,p_id,p_palette) $x$;
revoke all on function public.cat_pay_live_context(uuid,uuid,text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_context(uuid,uuid,text,uuid,uuid) to service_role;
grant execute on function cat_pay_live_private.create_order(uuid,uuid,text,uuid,uuid,text,text,jsonb,jsonb,uuid,text,text) to service_role;
create function public.cat_pay_live_create_order(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_approval uuid,p_policy_hash text,p_input_mac text,p_snapshot jsonb,p_envelope jsonb,p_palette uuid,p_merchant text,p_trade text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.create_order(p_user,p_session,p_guest,p_id,p_approval,p_policy_hash,p_input_mac,p_snapshot,p_envelope,p_palette,p_merchant,p_trade) $x$;
revoke all on function public.cat_pay_live_create_order(uuid,uuid,text,uuid,uuid,text,text,jsonb,jsonb,uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_create_order(uuid,uuid,text,uuid,uuid,text,text,jsonb,jsonb,uuid,text,text) to service_role;
grant execute on function cat_pay_live_private.detail(uuid,uuid,text,uuid) to service_role;
create function public.cat_pay_live_detail(p_user uuid,p_session uuid,p_guest text,p_id uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.detail(p_user,p_session,p_guest,p_id) $x$;
revoke all on function public.cat_pay_live_detail(uuid,uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_detail(uuid,uuid,text,uuid) to service_role;
grant execute on function cat_pay_live_private.recipient(uuid,uuid,uuid,uuid,text) to service_role;
create function public.cat_pay_live_recipient(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_purpose text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.recipient(p_user,p_session,p_id,p_event,p_purpose) $x$;
revoke all on function public.cat_pay_live_recipient(uuid,uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_recipient(uuid,uuid,uuid,uuid,text) to service_role;
grant execute on function cat_pay_live_private.bound_attempt(text) to service_role;
create function public.cat_pay_live_bound_attempt(p_trade text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.bound_attempt(p_trade) $x$;
revoke all on function public.cat_pay_live_bound_attempt(text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_bound_attempt(text) to service_role;
grant execute on function cat_pay_live_private.reserve_form(uuid,uuid,text,uuid,uuid) to service_role;
create function public.cat_pay_live_reserve_form(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_event uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.reserve_form(p_user,p_session,p_guest,p_id,p_event) $x$;
revoke all on function public.cat_pay_live_reserve_form(uuid,uuid,text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_reserve_form(uuid,uuid,text,uuid,uuid) to service_role;
grant execute on function cat_pay_live_private.reserve_query(uuid,uuid,uuid,uuid,text) to service_role;
create function public.cat_pay_live_reserve_query(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_kind text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.reserve_query(p_user,p_session,p_id,p_event,p_kind) $x$;
revoke all on function public.cat_pay_live_reserve_query(uuid,uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_reserve_query(uuid,uuid,uuid,uuid,text) to service_role;
grant execute on function cat_pay_live_private.record_query_failure(uuid,uuid,text) to service_role;
create function public.cat_pay_live_record_query_failure(p_id uuid,p_query uuid,p_stage text) returns void language sql security invoker set search_path='' as $x$ select cat_pay_live_private.record_query_failure(p_id,p_query,p_stage) $x$;
revoke all on function public.cat_pay_live_record_query_failure(uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_record_query_failure(uuid,uuid,text) to service_role;
grant execute on function cat_pay_live_private.record(uuid,jsonb,uuid) to service_role;
create function public.cat_pay_live_record(p_id uuid,p_receipt jsonb,p_query uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.record(p_id,p_receipt,p_query) $x$;
revoke all on function public.cat_pay_live_record(uuid,jsonb,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_record(uuid,jsonb,uuid) to service_role;
grant execute on function cat_pay_live_private.request_refund(uuid,uuid,text,uuid,uuid) to service_role;
create function public.cat_pay_live_request_refund(p_user uuid,p_session uuid,p_guest text,p_id uuid,p_event uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.request_refund(p_user,p_session,p_guest,p_id,p_event) $x$;
revoke all on function public.cat_pay_live_request_refund(uuid,uuid,text,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_request_refund(uuid,uuid,text,uuid,uuid) to service_role;
grant execute on function cat_pay_live_private.reserve_action(uuid,uuid,uuid,uuid,text,int,bigint) to service_role;
create function public.cat_pay_live_reserve_action(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_kind text,p_expected int,p_detail bigint) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.reserve_action(p_user,p_session,p_id,p_event,p_kind,p_expected,p_detail) $x$;
revoke all on function public.cat_pay_live_reserve_action(uuid,uuid,uuid,uuid,text,int,bigint) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_reserve_action(uuid,uuid,uuid,uuid,text,int,bigint) to service_role;
grant execute on function cat_pay_live_private.record_outcome(uuid,text,text) to service_role;
create function public.cat_pay_live_record_outcome(p_action uuid,p_outcome text,p_hash text) returns void language sql security invoker set search_path='' as $x$ select cat_pay_live_private.record_outcome(p_action,p_outcome,p_hash) $x$;
revoke all on function public.cat_pay_live_record_outcome(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_record_outcome(uuid,text,text) to service_role;
grant execute on function cat_pay_live_private.purge_recipient(uuid,uuid,int) to service_role;
create function public.cat_pay_live_purge_recipient(p_user uuid,p_session uuid,p_limit int) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.purge_recipient(p_user,p_session,p_limit) $x$;
revoke all on function public.cat_pay_live_purge_recipient(uuid,uuid,int) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_purge_recipient(uuid,uuid,int) to service_role;
grant execute on function cat_pay_live_private.atm_account(uuid,uuid,text,uuid) to service_role;
create function public.cat_pay_live_atm_account(p_user uuid,p_session uuid,p_guest text,p_id uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.atm_account(p_user,p_session,p_guest,p_id) $x$;
revoke all on function public.cat_pay_live_atm_account(uuid,uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_atm_account(uuid,uuid,text,uuid) to service_role;
grant execute on function cat_pay_live_private.release_context(uuid,uuid) to service_role;
create function public.cat_pay_live_release_context(p_user uuid,p_session uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.release_context(p_user,p_session) $x$;
revoke all on function public.cat_pay_live_release_context(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_release_context(uuid,uuid) to service_role;
grant execute on function cat_pay_live_private.release_apply(uuid,uuid,uuid,int,text,jsonb,text) to service_role;
create function public.cat_pay_live_release_apply(p_user uuid,p_session uuid,p_event uuid,p_expected int,p_kind text,p_proof jsonb,p_hash text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.release_apply(p_user,p_session,p_event,p_expected,p_kind,p_proof,p_hash) $x$;
revoke all on function public.cat_pay_live_release_apply(uuid,uuid,uuid,int,text,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_release_apply(uuid,uuid,uuid,int,text,jsonb,text) to service_role;
grant execute on function cat_pay_live_private.claim_order(uuid,uuid,uuid,text) to service_role;
create function public.cat_pay_live_claim_order(p_user uuid,p_session uuid,p_id uuid,p_capability text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.claim_order(p_user,p_session,p_id,p_capability) $x$;
revoke all on function public.cat_pay_live_claim_order(uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_claim_order(uuid,uuid,uuid,text) to service_role;
grant execute on function cat_pay_live_private.order_list(uuid,uuid,boolean,uuid,int) to service_role;
create function public.cat_pay_live_order_list(p_user uuid,p_session uuid,p_owner boolean,p_cursor uuid,p_limit int) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.order_list(p_user,p_session,p_owner,p_cursor,p_limit) $x$;
revoke all on function public.cat_pay_live_order_list(uuid,uuid,boolean,uuid,int) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_order_list(uuid,uuid,boolean,uuid,int) to service_role;
grant execute on function cat_pay_live_private.owner_order(uuid,uuid,uuid) to service_role;
create function public.cat_pay_live_owner_order(p_user uuid,p_session uuid,p_id uuid) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.owner_order(p_user,p_session,p_id) $x$;
revoke all on function public.cat_pay_live_owner_order(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_owner_order(uuid,uuid,uuid) to service_role;
grant execute on function cat_pay_live_private.review_work(uuid,uuid,uuid,uuid,int,text,text,text) to service_role;
create function public.cat_pay_live_review_work(p_user uuid,p_session uuid,p_id uuid,p_event uuid,p_expected int,p_design text,p_manifest text,p_packet text) returns jsonb language sql security invoker set search_path='' as $x$ select cat_pay_live_private.review_work(p_user,p_session,p_id,p_event,p_expected,p_design,p_manifest,p_packet) $x$;
revoke all on function public.cat_pay_live_review_work(uuid,uuid,uuid,uuid,int,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_live_review_work(uuid,uuid,uuid,uuid,int,text,text,text) to service_role;
notify pgrst,'reload schema';
commit;
