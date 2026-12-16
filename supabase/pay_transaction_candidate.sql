-- CAT PAY authoritative schema candidate. NOT a production migration.
-- Only synthetic recipient data and synthetic settlement are permitted. No live release.
begin;
create schema cat_pay_tx_private;
revoke all on schema cat_pay_tx_private from public,anon,authenticated,service_role;
grant usage on schema cat_pay_tx_private to service_role;
create table cat_pay_tx_private.policies(
 version text primary key check(length(version) between 1 and 60),
 unit integer not null check(unit between 1 and 100000),
 home integer not null check(home between 0 and 100000),
 manual integer not null check(manual between 0 and 100000),
 max_quantity integer not null check(max_quantity between 1 and 5),
 delivery text[] not null check(cardinality(delivery)>0 and delivery <@ array['home','manual']::text[]),
 payments text[] not null check(cardinality(payments)>0 and payments <@ array['Credit','ATM']::text[]),
 active boolean not null default false
);
-- Intentionally no approved policy seeded.
create table cat_pay_tx_private.orders(
 id uuid primary key,
 mode text not null default 'candidate' check(mode='candidate'),
 member_id uuid,
 guest_hash text not null check(guest_hash ~ '^[0-9a-f]{64}$'),
 input_hash text not null check(input_hash ~ '^[0-9a-f]{64}$'),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=1100000),
 policy_version text not null references cat_pay_tx_private.policies(version),
 palette_version uuid not null,
 quantity integer not null check(quantity between 1 and 5),
 total integer not null check(total between 1 and 1000000),
 payment text not null check(payment in ('Credit','ATM')),
 delivery text not null check(delivery in ('home','manual')),
 revision integer not null default 0 check(revision between 0 and 1000),
 payment_state text not null default 'pending' check(payment_state in ('pending','failed','cancelled','expired','paid','late_paid','refunded')),
 work_state text not null default 'unreviewed' check(work_state in ('unreviewed','reviewed','making','checked','shipped','held')),
 reconcile_state text not null default 'unverified' check(reconcile_state in ('unverified','matched','mismatch')),
 refund_state text not null default 'none' check(refund_state in ('none','requested','queued','completed')),
 received integer not null default 0 check(received in (0,total)),
 refunded integer not null default 0 check(refunded in (0,total) and refunded<=received),
 work_authorization text not null default 'none' check(work_authorization in ('none','authorized','revoked')),
 manufacturing_released boolean not null default false check(not manufacturing_released),
 created_at timestamptz not null default now(),
 check((snapshot->>'quantity') is not distinct from quantity::text),
 check((snapshot->>'payment') is not distinct from payment),
 check((snapshot->>'delivery') is not distinct from delivery),
 check((snapshot->'pricing'->>'total') is not distinct from total::text),
 check((snapshot->'pricing'->>'version') is not distinct from policy_version),
 check((snapshot->'materials'->>'paletteVersion') is not distinct from palette_version::text),
 check((snapshot->'materials'->>'manufacturingReleased') is not distinct from 'false'),
 check(coalesce(snapshot->>'designHash','') ~ '^[0-9a-f]{64}$' and coalesce(snapshot->>'manifestHash','') ~ '^[0-9a-f]{64}$')
);
create index tx_orders_member on cat_pay_tx_private.orders(member_id,created_at desc,id desc);
create index tx_orders_created on cat_pay_tx_private.orders(created_at desc,id desc);
create table cat_pay_tx_private.recipients(
 order_id uuid primary key references cat_pay_tx_private.orders(id),
 recipient jsonb not null check(jsonb_typeof(recipient)='object' and octet_length(recipient::text)<4096),
 check((recipient->>'name') is not distinct from '測試顧客'),
 check((recipient->>'phone') is not distinct from '0900000000'),
 check((recipient->>'email') is not distinct from 'customer@example.invalid'),
 check(coalesce(recipient->>'address','!') in ('','測試市測試區測試路1號（非真實地址）'))
);
-- One attempt per order until provider query/close semantics are verified. Never re-charge on ambiguity.
create table cat_pay_tx_private.attempts(
 order_id uuid primary key references cat_pay_tx_private.orders(id),
 trade_no text not null unique check(trade_no ~ '^SIM-[A-Z0-9]{16}$'),
 amount integer not null check(amount>0),
 method text not null check(method in ('Credit','ATM')),
 state text not null default 'pending' check(state in ('pending','failed','settled')),
 provider_trade text unique check(provider_trade is null or provider_trade ~ '^SIM-TRADE-[A-Z0-9-]{4,80}$'),
 atm jsonb,
 created_at timestamptz not null default now()
);
create table cat_pay_tx_private.events(
 order_id uuid not null references cat_pay_tx_private.orders(id),
 revision integer not null check(revision between 1 and 1000),
 event_id uuid not null,
 kind text not null,
 actor_role text not null check(actor_role in ('member','guest','owner','synthetic_provider')),
 actor_id uuid,
 request jsonb not null,
 state jsonb not null,
 created_at timestamptz not null default now(),
 primary key(order_id,revision),unique(order_id,event_id)
);
create table cat_pay_tx_private.refunds(
 order_id uuid primary key references cat_pay_tx_private.orders(id),
 amount integer not null check(amount>0),
 request_event uuid not null,
 provider_ref text unique check(provider_ref is null or provider_ref ~ '^SIM-REFUND-[A-Z0-9-]{4,80}$'),
 state text not null check(state in ('requested','queued','completed'))
);
create table cat_pay_tx_private.outbox(
 order_id uuid not null references cat_pay_tx_private.orders(id),
 kind text not null check(kind in ('payment_intent','refund_intent','work_preview')),
 source_event uuid,
 payload jsonb not null,
 state text not null default 'held' check(state in ('held','resolved','revoked')),
 created_at timestamptz not null default now(),
 primary key(order_id,kind)
);
-- Held messages cannot be dispatched by this candidate. No worker/scheduler.
create table cat_pay_tx_private.reviews(
 order_id uuid primary key references cat_pay_tx_private.orders(id),
 revision integer not null,
 owner_id uuid not null,
 design_hash text not null,
 manifest_hash text not null,
 created_at timestamptz not null default now()
);
-- A candidate handoff is not a production work order. One immutable authorization per order.
create table cat_pay_tx_private.work_authorizations(
 order_id uuid primary key references cat_pay_tx_private.orders(id),
 event_id uuid not null unique,
 revision integer not null check(revision>0),
 owner_id uuid not null,
 design_hash text not null check(design_hash ~ '^[0-9a-f]{64}$'),
 manifest_hash text not null check(manifest_hash ~ '^[0-9a-f]{64}$'),
 settled_reference text not null,
 state text not null check(state in ('authorized','revoked')),
 revoked_revision integer,
 created_at timestamptz not null default now(),
 check((state='authorized' and revoked_revision is null) or (state='revoked' and revoked_revision>revision))
);
do $tx$
 declare n text;
 begin
  foreach n in array array['policies','orders','recipients','attempts','events','refunds','outbox','reviews','work_authorizations'] loop
   execute format('alter table cat_pay_tx_private.%I enable row level security',n);
   execute format('revoke all on cat_pay_tx_private.%I from public,anon,authenticated,service_role',n);
  end loop;
 end;
$tx$;
-- Server has already verified the JWT using /auth/v1/user. Recheck live identity within transaction.
-- Lock rows against concurrent deletion/revocation/owner changes. Exact auth schema compatibility is a later gate.
create function cat_pay_tx_private.actor(p_role text,p_user uuid,p_session uuid) returns void
language plpgsql security definer set search_path='' as $tx$
 begin
  if p_role='guest' and p_user is null and p_session is null then return; end if;
  if p_role is null or p_role not in ('member','owner') or p_user is null or p_session is null then raise exception 'forbidden'; end if;
  perform 1 from auth.users where id=p_user and email_confirmed_at is not null and is_anonymous is false and role='authenticated' and (banned_until is null or banned_until<=now()) for share;
  if not found then raise exception 'unauthorized'; end if;
  perform 1 from auth.sessions where id=p_session and user_id=p_user and (not_after is null or not_after>now()) for share;
  if not found then raise exception 'unauthorized'; end if;
  if public.cat_account_session_active(p_user,p_session) is distinct from true then raise exception 'unauthorized'; end if;
  if p_role='owner' then
   perform 1 from public.studio_members where user_id=p_user and active and role='owner' for share;
   if not found then raise exception 'forbidden'; end if;
  end if;
 end;
$tx$;
create function cat_pay_tx_private.access_order(o cat_pay_tx_private.orders,p_role text,p_user uuid,p_session uuid,p_guest text) returns void
language plpgsql security definer set search_path='' as $tx$
 begin
  perform cat_pay_tx_private.actor(p_role,p_user,p_session);
  if p_role='owner' then return; end if;
  if p_role='member' and o.member_id=p_user then return; end if;
  if p_role='guest' and o.member_id is null and p_guest is not null and o.guest_hash=p_guest then return; end if;
  raise exception 'not_found';
 end;
$tx$;
create function cat_pay_tx_private.state(o cat_pay_tx_private.orders) returns jsonb
language sql stable security invoker set search_path='' as $tx$
 select jsonb_build_object('revision',o.revision,'paymentState',o.payment_state,'workState',o.work_state,'reconcileState',o.reconcile_state,'refundState',o.refund_state,'received',o.received,'refunded',o.refunded,'workAuthorization',o.work_authorization,'manufacturingReleased',false)
$tx$;
create function cat_pay_tx_private.project(o cat_pay_tx_private.orders,p_role text) returns jsonb
language sql stable security invoker set search_path='' as $tx$
 select jsonb_build_object('id',o.id,'mode','candidate','createdAt',o.created_at,'total',o.total,'quantity',o.quantity,'delivery',o.delivery,'payment',o.payment,'state',cat_pay_tx_private.state(o),
 'design',o.snapshot->'design','designHash',o.snapshot->>'designHash','render',o.snapshot->'render','hardware',o.snapshot->>'hardware','pricing',o.snapshot->'pricing',
 'materials',case when p_role='owner' then o.snapshot->'materials' else null end,
 'manifestHash',case when p_role='owner' then o.snapshot->>'manifestHash' else null end,
 'atm',(select a.atm from cat_pay_tx_private.attempts a where a.order_id=o.id),
 'history',(select coalesce(jsonb_agg(jsonb_build_object('revision',e.revision,'kind',e.kind,'at',e.created_at) order by e.revision),'[]'::jsonb) from cat_pay_tx_private.events e where e.order_id=o.id))
$tx$;
create function cat_pay_tx_private.create_order(p_id uuid,p_role text,p_user uuid,p_session uuid,p_guest text,p_input text,p_snapshot jsonb,p_recipient jsonb,p_trade text) returns jsonb
language plpgsql security definer set search_path='' as $tx$
 declare o cat_pay_tx_private.orders%rowtype; p cat_pay_tx_private.policies%rowtype; v record; q integer; shipping integer; total integer; pv uuid; actual jsonb; provided jsonb;
 begin
  if p_role is null or p_role not in ('member','guest') then raise exception 'forbidden'; end if;
  perform cat_pay_tx_private.actor(p_role,p_user,p_session);
  if p_guest is null or p_guest !~ '^[0-9a-f]{64}$' or p_input is null or p_input !~ '^[0-9a-f]{64}$' then raise exception 'invalid_fields'; end if;
  -- Existing request is resolved before consulting mutable active policy. Original price stays immutable.
  select * into o from cat_pay_tx_private.orders where id=p_id for update;
  if found then
   perform cat_pay_tx_private.access_order(o,p_role,p_user,p_session,p_guest);
   if o.input_hash is distinct from p_input or o.snapshot is distinct from p_snapshot or o.guest_hash is distinct from p_guest or (select recipient from cat_pay_tx_private.recipients where order_id=p_id) is distinct from p_recipient then raise exception 'request_conflict'; end if;
   return cat_pay_tx_private.project(o,p_role);
  end if;
  select * into p from cat_pay_tx_private.policies where version=p_snapshot->'pricing'->>'version' and active for share;
  if not found then raise exception 'policy_unavailable'; end if;
  q:=(p_snapshot->>'quantity')::integer;pv:=(p_snapshot->'materials'->>'paletteVersion')::uuid;
  if q is null or q not between 1 and p.max_quantity or coalesce(p_snapshot->>'delivery','')<>all(p.delivery) or coalesce(p_snapshot->>'payment','')<>all(p.payments) then raise exception 'invalid_quote'; end if;
  shipping:=case when p_snapshot->>'delivery'='home' then p.home else p.manual end;total:=p.unit*q+shipping;
  if p_snapshot->'pricing' is distinct from jsonb_build_object('version',p.version,'unit',p.unit,'subtotal',p.unit*q,'shipping',shipping,'total',total,'currency','TWD') then raise exception 'invalid_quote'; end if;
  if p_recipient is distinct from jsonb_build_object('name','測試顧客','phone','0900000000','email','customer@example.invalid','address',case when p_snapshot->>'delivery'='home' then '測試市測試區測試路1號（非真實地址）' else '' end) then raise exception 'synthetic_recipient_required'; end if;
  select id,palette,geometry into v from public.studio_palette_versions where id=pv for share;
  if not found or v.geometry::jsonb is distinct from p_snapshot->'design'->'geometry' then raise exception 'palette_mismatch'; end if;
  -- Compare normalized enabled palette. Physical codes originate in the trusted DB version.
  select jsonb_agg(jsonb_build_object('id',a->>'id','name',a->>'name','hex',upper(a->>'hex')) order by a->>'id') into actual from jsonb_array_elements(v.palette::jsonb) a where a->>'enabled'='true';
  select jsonb_agg(jsonb_build_object('id',a->>'id','name',a->>'name','hex',upper(a->>'hex')) order by a->>'id') into provided from jsonb_array_elements(p_snapshot->'design'->'palette') a;
  if actual is null or actual is distinct from provided then raise exception 'palette_mismatch'; end if;
  if exists(select 1 from jsonb_array_elements((p_snapshot->'materials'->'left')||(p_snapshot->'materials'->'right')) m where not exists(select 1 from jsonb_array_elements(v.palette::jsonb) a where a->>'enabled'='true' and a->>'id'=m->>'id' and trim(a->>'code')=m->>'code' and upper(a->>'hex')=m->>'hex')) then raise exception 'palette_mismatch'; end if;
  insert into cat_pay_tx_private.orders(id,member_id,guest_hash,input_hash,snapshot,policy_version,palette_version,quantity,total,payment,delivery)
  values(p_id,p_user,p_guest,p_input,p_snapshot,p.version,pv,q,total,p_snapshot->>'payment',p_snapshot->>'delivery') on conflict(id) do nothing;
  if not found then
   select * into strict o from cat_pay_tx_private.orders where id=p_id for update;
   perform cat_pay_tx_private.access_order(o,p_role,p_user,p_session,p_guest);
   if o.input_hash is distinct from p_input or o.snapshot is distinct from p_snapshot or o.guest_hash is distinct from p_guest or (select recipient from cat_pay_tx_private.recipients where order_id=p_id) is distinct from p_recipient then raise exception 'request_conflict'; end if;
   return cat_pay_tx_private.project(o,p_role);
  end if;
  insert into cat_pay_tx_private.recipients values(p_id,p_recipient);
  insert into cat_pay_tx_private.attempts(order_id,trade_no,amount,method) values(p_id,p_trade,total,p_snapshot->>'payment');
  insert into cat_pay_tx_private.outbox(order_id,kind,payload) values(p_id,'payment_intent',jsonb_build_object('tradeNo',p_trade,'amount',total,'method',p_snapshot->>'payment','mode','candidate'));
  select * into strict o from cat_pay_tx_private.orders where id=p_id;
  return cat_pay_tx_private.project(o,p_role);
 end;
$tx$;
create function cat_pay_tx_private.detail(p_id uuid,p_role text,p_user uuid,p_session uuid,p_guest text) returns jsonb
language plpgsql security definer set search_path='' as $tx$
 declare o cat_pay_tx_private.orders%rowtype;
 begin
  select * into o from cat_pay_tx_private.orders where id=p_id for share;
  if not found then raise exception 'not_found'; end if;
  perform cat_pay_tx_private.access_order(o,p_role,p_user,p_session,p_guest);
  return cat_pay_tx_private.project(o,p_role);
 end;
$tx$;
create function cat_pay_tx_private.list_orders(p_role text,p_user uuid,p_session uuid,p_before timestamptz,p_before_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $tx$
 declare result jsonb;
 begin
  if p_role is null or p_role not in ('member','owner') or (p_before is null)<>(p_before_id is null) then raise exception 'forbidden'; end if;
  perform cat_pay_tx_private.actor(p_role,p_user,p_session);
  select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'createdAt',o.created_at,'total',o.total,'payment',o.payment,'state',cat_pay_tx_private.state(o)) order by o.created_at desc,o.id desc),'[]'::jsonb) into result
  from (select * from cat_pay_tx_private.orders where (p_role='owner' or member_id=p_user) and (p_before is null or (created_at,id)<(p_before,p_before_id)) order by created_at desc,id desc limit 20) o;
  return result;
 end;
$tx$;

-- User mutations and synthetic-provider evidence share the same order lock and journal.
-- Only the isolated trusted service can supply actor context; no public client grant.
create function cat_pay_tx_private.apply_event(p_id uuid,p_role text,p_user uuid,p_session uuid,p_guest text,p_event uuid,p_expected integer,p_kind text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $tx$
 declare o cat_pay_tx_private.orders%rowtype; a cat_pay_tx_private.attempts%rowtype; prior cat_pay_tx_private.events%rowtype; req jsonb; next_rev integer; event_amount integer; ref text; ready boolean; is_provider boolean; result jsonb;
 begin
  if p_event is null or p_kind is null or p_role is null or jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>4096 then raise exception 'invalid_fields'; end if;
  select * into o from cat_pay_tx_private.orders where id=p_id for update;
  if not found then raise exception 'not_found'; end if;
  is_provider:=p_role='synthetic_provider';
  if is_provider then
   if p_user is not null or p_session is not null or p_guest is not null or p_expected is not null or p_kind not in ('atm_issue','paid','failed','expire','refund_confirm') then raise exception 'forbidden'; end if;
  elsif p_kind='claim' then
   if p_role<>'member' then raise exception 'forbidden'; end if;
   perform cat_pay_tx_private.actor(p_role,p_user,p_session);
   if (o.member_id is not null and o.member_id<>p_user) or p_guest is null or p_guest<>o.guest_hash then raise exception 'not_found'; end if;
  else
   perform cat_pay_tx_private.access_order(o,p_role,p_user,p_session,p_guest);
   if (p_role in ('guest','member') and p_kind not in ('cancel','refund_request')) or (p_role='owner' and p_kind not in ('reconcile','refund_approve','review','authorize_work','start','quality','ship')) then raise exception 'forbidden'; end if;
  end if;
  req:=jsonb_build_object('role',p_role,'actor',p_user,'expected',p_expected,'kind',p_kind,'data',p_data);
  select * into prior from cat_pay_tx_private.events where order_id=p_id and event_id=p_event;
  if found then
   if prior.request is distinct from req then raise exception 'event_conflict'; end if;
   if is_provider then return jsonb_build_object('mode','candidate','id',p_id,'state',cat_pay_tx_private.state(o),'replayed',true); end if;
   return cat_pay_tx_private.project(o,p_role);
  end if;
  if not is_provider and p_expected is distinct from o.revision then raise exception 'stale_revision'; end if;
  if o.revision>=1000 then raise exception 'event_limit'; end if;
  select * into strict a from cat_pay_tx_private.attempts where order_id=p_id for update;
  next_rev:=o.revision+1;
  ready:=o.payment_state='paid' and o.reconcile_state='matched' and o.refund_state='none';
  if p_kind in ('claim','cancel','refund_approve','start','quality','ship') and p_data<>'{}'::jsonb then raise exception 'invalid_fields'; end if;
  if p_kind in ('paid','reconcile','refund_confirm') then
   if not (p_data ?& array['amount','reference']) or (select count(*) from jsonb_object_keys(p_data))<>2 or jsonb_typeof(p_data->'amount') is distinct from 'number' or coalesce(p_data->>'amount','') !~ '^[0-9]{1,7}$' or jsonb_typeof(p_data->'reference') is distinct from 'string' then raise exception 'invalid_fields'; end if;
   event_amount:=(p_data->>'amount')::integer;ref:=p_data->>'reference';
  end if;
  if p_kind='refund_request' then
   if not (p_data ? 'amount') or (select count(*) from jsonb_object_keys(p_data))<>1 or jsonb_typeof(p_data->'amount') is distinct from 'number' or coalesce(p_data->>'amount','') !~ '^[0-9]{1,7}$' then raise exception 'invalid_fields'; end if;
   event_amount:=(p_data->>'amount')::integer;
  end if;
  case p_kind
   when 'claim' then
    if o.member_id is not null then raise exception 'already_claimed'; end if;
    o.member_id:=p_user;
   when 'cancel' then
    if o.payment_state not in ('pending','failed') or o.received<>0 then raise exception 'invalid_transition'; end if;
    o.payment_state:='cancelled';
    -- Do not assert provider closure. Late settlement must still be recorded.
   when 'atm_issue' then
    if p_data<>'{}'::jsonb or o.payment<>'ATM' or o.payment_state<>'pending' or a.atm is not null then raise exception 'invalid_transition'; end if;
    update cat_pay_tx_private.attempts set atm=jsonb_build_object('reference','SIM-ATM-'||p_id::text,'expiresAt',now()+interval '3 days','transferable',false) where order_id=p_id;
   when 'expire' then
    if p_data<>'{}'::jsonb or o.payment_state<>'pending' or a.atm is null or now()<(a.atm->>'expiresAt')::timestamptz then raise exception 'invalid_transition'; end if;
    o.payment_state:='expired';
   when 'failed' then
    if p_data<>'{}'::jsonb or o.payment<>'Credit' or o.payment_state<>'pending' or a.state<>'pending' then raise exception 'invalid_transition'; end if;
    o.payment_state:='failed';
    update cat_pay_tx_private.attempts set state='failed' where order_id=p_id;
   when 'paid' then
    if ref !~ '^SIM-TRADE-[A-Z0-9-]{4,80}$' or event_amount<>o.total or event_amount<>a.amount or (o.payment='ATM' and a.atm is null) then raise exception 'payment_mismatch'; end if;
    if a.state='settled' then
     -- Distinct callback event IDs cannot reapply the same economic event.
     if a.provider_trade is distinct from ref then raise exception 'payment_conflict'; end if;
     return jsonb_build_object('mode','candidate','id',p_id,'state',cat_pay_tx_private.state(o),'replayed',true);
    end if;
    if o.payment_state not in ('pending','failed','cancelled','expired') or o.received<>0 then raise exception 'invalid_transition'; end if;
    if o.payment_state in ('cancelled','expired') or (o.payment='ATM' and now()>=(a.atm->>'expiresAt')::timestamptz) then o.payment_state:='late_paid';o.work_state:='held';else o.payment_state:='paid';end if;
    o.received:=event_amount;o.reconcile_state:='unverified';
    update cat_pay_tx_private.attempts set state='settled',provider_trade=ref where order_id=p_id;
    update cat_pay_tx_private.outbox set state='resolved' where order_id=p_id and kind='payment_intent';
   when 'reconcile' then
    if o.payment_state not in ('paid','late_paid','refunded') or a.state<>'settled' or ref !~ '^SIM-TRADE-[A-Z0-9-]{4,80}$' then raise exception 'invalid_transition'; end if;
    o.reconcile_state:=case when event_amount=o.received and ref=a.provider_trade then 'matched' else 'mismatch' end;
   when 'refund_request' then
    if o.payment_state not in ('paid','late_paid') or o.refund_state<>'none' or o.work_state='shipped' or event_amount<>o.received-o.refunded or event_amount<=0 then raise exception 'invalid_transition'; end if;
    insert into cat_pay_tx_private.refunds(order_id,amount,request_event,state) values(p_id,event_amount,p_event,'requested');
    o.refund_state:='requested';
   when 'refund_approve' then
    if o.refund_state<>'requested' or o.reconcile_state<>'matched' then raise exception 'invalid_transition'; end if;
    update cat_pay_tx_private.refunds set state='queued' where order_id=p_id and state='requested';
    if not found then raise exception 'invalid_transition'; end if;
    insert into cat_pay_tx_private.outbox(order_id,kind,source_event,payload) values(p_id,'refund_intent',p_event,jsonb_build_object('amount',o.received-o.refunded,'providerTrade',a.provider_trade,'mode','candidate'));
    o.refund_state:='queued';
   when 'refund_confirm' then
    if ref !~ '^SIM-REFUND-[A-Z0-9-]{4,80}$' then raise exception 'invalid_reference'; end if;
    if o.refund_state='completed' then
     if not exists(select 1 from cat_pay_tx_private.refunds f where f.order_id=p_id and f.provider_ref=ref and f.amount=event_amount and f.state='completed') then raise exception 'refund_conflict'; end if;
     return jsonb_build_object('mode','candidate','id',p_id,'state',cat_pay_tx_private.state(o),'replayed',true);
    end if;
    if o.refund_state<>'queued' or event_amount<>o.received-o.refunded or event_amount<=0 then raise exception 'invalid_transition'; end if;
    update cat_pay_tx_private.refunds f set state='completed',provider_ref=ref where f.order_id=p_id and f.state='queued' and f.amount=event_amount;
    if not found then raise exception 'refund_conflict'; end if;
    o.refunded:=o.refunded+event_amount;o.refund_state:='completed';o.payment_state:='refunded';o.work_state:='held';
    update cat_pay_tx_private.outbox set state='resolved' where order_id=p_id and kind='refund_intent';
   when 'review' then
    if not ready or o.work_state<>'unreviewed' or p_data is distinct from jsonb_build_object('designHash',o.snapshot->>'designHash','manifestHash',o.snapshot->>'manifestHash') then raise exception 'review_conflict'; end if;
    insert into cat_pay_tx_private.reviews values(p_id,next_rev,p_user,o.snapshot->>'designHash',o.snapshot->>'manifestHash',now());
    insert into cat_pay_tx_private.outbox(order_id,kind,source_event,payload) values(p_id,'work_preview',p_event,jsonb_build_object('designHash',o.snapshot->>'designHash','manifestHash',o.snapshot->>'manifestHash','manufacturingReleased',false));
    o.work_state:='reviewed';
   when 'authorize_work' then
    if not ready or o.work_state<>'reviewed' or o.work_authorization<>'none' or o.received<>o.total or o.refunded<>0 or a.state<>'settled' or a.provider_trade is null or p_data is distinct from jsonb_build_object('designHash',o.snapshot->>'designHash','manifestHash',o.snapshot->>'manifestHash') then raise exception 'review_conflict'; end if;
    if not exists(select 1 from cat_pay_tx_private.reviews r where r.order_id=p_id and r.design_hash=o.snapshot->>'designHash' and r.manifest_hash=o.snapshot->>'manifestHash') or not exists(select 1 from cat_pay_tx_private.outbox b where b.order_id=p_id and b.kind='work_preview' and b.state='held') or not exists(select 1 from cat_pay_tx_private.events e where e.order_id=p_id and e.kind='paid' and e.actor_role='synthetic_provider') then raise exception 'review_conflict'; end if;
    insert into cat_pay_tx_private.work_authorizations(order_id,event_id,revision,owner_id,design_hash,manifest_hash,settled_reference,state)
    values(p_id,p_event,next_rev,p_user,o.snapshot->>'designHash',o.snapshot->>'manifestHash',a.provider_trade,'authorized');
    o.work_authorization:='authorized';
   when 'start' then
    if not ready or o.work_state<>'reviewed' or o.work_authorization<>'authorized' then raise exception 'invalid_transition'; end if;o.work_state:='making';
   when 'quality' then
    if not ready or o.work_state<>'making' or o.work_authorization<>'authorized' then raise exception 'invalid_transition'; end if;o.work_state:='checked';
   when 'ship' then
    if not ready or o.work_state<>'checked' or o.work_authorization<>'authorized' then raise exception 'invalid_transition'; end if;o.work_state:='shipped';
   else raise exception 'invalid_transition';
  end case;
  -- Revocation shares the order lock with every state transition. Never automatically reauthorize.
  if o.work_authorization='authorized' and (o.payment_state<>'paid' or o.reconcile_state<>'matched' or o.refund_state<>'none') then
   update cat_pay_tx_private.work_authorizations set state='revoked',revoked_revision=next_rev where order_id=p_id and state='authorized';
   if not found then raise exception 'review_conflict'; end if;
   update cat_pay_tx_private.outbox set state='revoked' where order_id=p_id and kind='work_preview' and state='held';
   o.work_authorization:='revoked';
   if o.work_state<>'shipped' then o.work_state:='held'; end if;
  end if;
  update cat_pay_tx_private.orders set work_authorization=o.work_authorization,member_id=o.member_id,revision=next_rev,payment_state=o.payment_state,work_state=o.work_state,reconcile_state=o.reconcile_state,refund_state=o.refund_state,received=o.received,refunded=o.refunded where id=p_id returning * into o;
  insert into cat_pay_tx_private.events(order_id,revision,event_id,kind,actor_role,actor_id,request,state) values(p_id,next_rev,p_event,p_kind,p_role,p_user,req,cat_pay_tx_private.state(o));
  if is_provider then return jsonb_build_object('mode','candidate','id',p_id,'state',cat_pay_tx_private.state(o),'replayed',false); end if;
  return cat_pay_tx_private.project(o,p_role);
 end;
$tx$;

create table cat_pay_tx_private.provider_receipts(
 order_id uuid not null references cat_pay_tx_private.orders(id),
 event_id uuid not null,
 evidence jsonb not null,
 result jsonb not null,
 created_at timestamptz not null default now(),
 primary key(order_id,event_id)
);
alter table cat_pay_tx_private.provider_receipts enable row level security;
revoke all on cat_pay_tx_private.provider_receipts from public,anon,authenticated,service_role;
-- No external gateway here. This separate entry point is reserved for isolated synthetic fixtures.
create function cat_pay_tx_private.synthetic_evidence(p_id uuid,p_trade text,p_method text,p_event uuid,p_kind text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $tx$
 declare a cat_pay_tx_private.attempts%rowtype; prior cat_pay_tx_private.provider_receipts%rowtype; evidence jsonb; result jsonb;
 begin
  perform 1 from cat_pay_tx_private.orders where id=p_id for update;
  if not found then raise exception 'not_found'; end if;
  select * into strict a from cat_pay_tx_private.attempts where order_id=p_id;
  if p_trade is distinct from a.trade_no or p_method is distinct from a.method or p_event is null or p_kind is null or p_kind not in ('atm_issue','paid','failed','expire','refund_confirm') then raise exception 'payment_mismatch'; end if;
  evidence:=jsonb_build_object('tradeNo',p_trade,'method',p_method,'kind',p_kind,'data',p_data);
  select * into prior from cat_pay_tx_private.provider_receipts where order_id=p_id and event_id=p_event;
  if found then
   if prior.evidence is distinct from evidence then raise exception 'event_conflict'; end if;
   return prior.result;
  end if;
  result:=cat_pay_tx_private.apply_event(p_id,'synthetic_provider',null,null,null,p_event,null,p_kind,p_data);
  insert into cat_pay_tx_private.provider_receipts(order_id,event_id,evidence,result) values(p_id,p_event,evidence,result);
  return result;
 end;
$tx$;
-- Return policy + historical palette to the server; create_order rechecks active policy and price.
-- Historical policy values must never be changed under the same version identifier.
create function cat_pay_tx_private.quote_context(p_policy text,p_palette uuid) returns jsonb
language plpgsql security definer set search_path='' as $tx$
 declare p cat_pay_tx_private.policies%rowtype; v record;
 begin
  select * into p from cat_pay_tx_private.policies where version=p_policy;
  if not found then raise exception 'policy_unavailable'; end if;
  select id,palette,geometry into v from public.studio_palette_versions where id=p_palette;
  if not found then raise exception 'palette_mismatch'; end if;
  return jsonb_build_object('policy',jsonb_build_object('mode','candidate','approved',true,'version',p.version,'unit',p.unit,'home',p.home,'manual',p.manual,'maxQuantity',p.max_quantity,'delivery',p.delivery,'payments',p.payments),'trustedPalette',jsonb_build_object('id',v.id,'palette',v.palette,'geometry',v.geometry));
 end;
$tx$;
create function cat_pay_tx_private.immutable_policy() returns trigger language plpgsql security invoker set search_path='' as $tx$
 begin
  if (to_jsonb(new)-'active') is distinct from (to_jsonb(old)-'active') then raise exception 'policy_version_immutable'; end if;
  return new;
 end;
$tx$;
create trigger tx_policy_immutable before update on cat_pay_tx_private.policies for each row execute function cat_pay_tx_private.immutable_policy();

create function cat_pay_tx_private.user_event(p_id uuid,p_role text,p_user uuid,p_session uuid,p_guest text,p_event uuid,p_expected integer,p_kind text,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $tx$
 begin
  if p_role is null or p_role not in ('guest','member','owner') then raise exception 'forbidden'; end if;
  return cat_pay_tx_private.apply_event(p_id,p_role,p_user,p_session,p_guest,p_event,p_expected,p_kind,p_data);
 end;
$tx$;

-- Owner-only aggregate for the locked V07 Studio dashboard. Candidate counts only.
-- Owner queue filters use the same predicate for counts and keyset pagination.
create function cat_pay_tx_private.queue_match(o cat_pay_tx_private.orders,p_filter text) returns boolean
language sql stable security invoker set search_path='' as $tx$
 select case p_filter
 when 'all' then true
 when 'awaitingPayment' then o.payment_state='pending'
 when 'awaitingReview' then o.payment_state='paid' and o.reconcile_state='matched' and o.refund_state='none' and (o.work_state='unreviewed' or (o.work_state='reviewed' and o.work_authorization='none'))
 when 'making' then o.payment_state='paid' and o.reconcile_state='matched' and o.refund_state='none' and o.work_authorization='authorized' and o.work_state in ('reviewed','making','checked')
 when 'shipped' then o.work_state='shipped'
 when 'reconcile' then o.payment_state in ('paid','late_paid') and o.reconcile_state<>'matched'
 when 'refunds' then o.refund_state in ('requested','queued')
 when 'exceptions' then o.payment_state='late_paid' or o.reconcile_state='mismatch' or o.refund_state in ('requested','queued') or o.work_authorization='revoked'
 else false end
$tx$;
create function cat_pay_tx_private.owner_queue(p_user uuid,p_session uuid,p_filter text,p_before timestamptz,p_before_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $tx$
 declare result jsonb;
 begin
  perform cat_pay_tx_private.actor('owner',p_user,p_session);
  if p_filter is null or p_filter not in ('all','awaitingPayment','awaitingReview','making','shipped','reconcile','refunds','exceptions') or (p_before is null)<>(p_before_id is null) then raise exception 'invalid_fields';end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'createdAt',o.created_at,'total',o.total,'payment',o.payment,'state',cat_pay_tx_private.state(o)) order by o.created_at desc,o.id desc),'[]'::jsonb) into result
  from (select z.* from cat_pay_tx_private.orders z where cat_pay_tx_private.queue_match(z,p_filter) and (p_before is null or (z.created_at,z.id)<(p_before,p_before_id)) order by z.created_at desc,z.id desc limit 20) o;
  return result;
 end;
$tx$;

create function cat_pay_tx_private.owner_summary(p_user uuid,p_session uuid) returns jsonb
language plpgsql security definer set search_path='' as $tx$
 declare result jsonb;
 begin
  perform cat_pay_tx_private.actor('owner',p_user,p_session);
  select jsonb_build_object('mode','candidate',
   'orders',count(*),
   'awaitingPayment',count(*) filter(where cat_pay_tx_private.queue_match(o,'awaitingPayment')),
   'awaitingReview',count(*) filter(where cat_pay_tx_private.queue_match(o,'awaitingReview')),
   'making',count(*) filter(where cat_pay_tx_private.queue_match(o,'making')),
   'shipped',count(*) filter(where cat_pay_tx_private.queue_match(o,'shipped')),
   'exceptions',count(*) filter(where cat_pay_tx_private.queue_match(o,'exceptions')),
   'awaitingReconcile',count(*) filter(where cat_pay_tx_private.queue_match(o,'reconcile')),
   'awaitingRefund',count(*) filter(where cat_pay_tx_private.queue_match(o,'refunds')),
   'received',coalesce(sum(received),0),'refunded',coalesce(sum(refunded),0),'net',coalesce(sum(received-refunded),0),'manufacturingReleased',false)
  into result from cat_pay_tx_private.orders o;
  return result;
 end;
$tx$;

-- Revoke all implicit/default privileges before exposing the narrow server wrappers.
revoke all on all functions in schema cat_pay_tx_private from public,anon,authenticated,service_role;
grant execute on function cat_pay_tx_private.create_order(uuid,text,uuid,uuid,text,text,jsonb,jsonb,text),cat_pay_tx_private.detail(uuid,text,uuid,uuid,text),cat_pay_tx_private.list_orders(text,uuid,uuid,timestamptz,uuid),cat_pay_tx_private.user_event(uuid,text,uuid,uuid,text,uuid,integer,text,jsonb),cat_pay_tx_private.synthetic_evidence(uuid,text,text,uuid,text,jsonb),cat_pay_tx_private.quote_context(text,uuid),cat_pay_tx_private.owner_summary(uuid,uuid),cat_pay_tx_private.owner_queue(uuid,uuid,text,timestamptz,uuid) to service_role;
create function public.cat_pay_tx_create(p_id uuid,p_role text,p_user uuid,p_session uuid,p_guest text,p_input text,p_snapshot jsonb,p_recipient jsonb,p_trade text) returns jsonb
language sql security invoker set search_path='' as $tx$
 select cat_pay_tx_private.create_order(p_id,p_role,p_user,p_session,p_guest,p_input,p_snapshot,p_recipient,p_trade)
$tx$;
create function public.cat_pay_tx_detail(p_id uuid,p_role text,p_user uuid,p_session uuid,p_guest text) returns jsonb
language sql security invoker set search_path='' as $tx$
 select cat_pay_tx_private.detail(p_id,p_role,p_user,p_session,p_guest)
$tx$;
create function public.cat_pay_tx_list(p_role text,p_user uuid,p_session uuid,p_before timestamptz,p_before_id uuid) returns jsonb
language sql security invoker set search_path='' as $tx$
 select cat_pay_tx_private.list_orders(p_role,p_user,p_session,p_before,p_before_id)
$tx$;
create function public.cat_pay_tx_apply(p_id uuid,p_role text,p_user uuid,p_session uuid,p_guest text,p_event uuid,p_expected integer,p_kind text,p_data jsonb) returns jsonb
language sql security invoker set search_path='' as $tx$
 select cat_pay_tx_private.user_event(p_id,p_role,p_user,p_session,p_guest,p_event,p_expected,p_kind,p_data)
$tx$;
create function public.cat_pay_tx_synthetic_evidence(p_id uuid,p_trade text,p_method text,p_event uuid,p_kind text,p_data jsonb) returns jsonb
language sql security invoker set search_path='' as $tx$
 select cat_pay_tx_private.synthetic_evidence(p_id,p_trade,p_method,p_event,p_kind,p_data)
$tx$;
create function public.cat_pay_tx_quote_context(p_policy text,p_palette uuid) returns jsonb
language sql security invoker set search_path='' as $tx$
 select cat_pay_tx_private.quote_context(p_policy,p_palette)
$tx$;
create function public.cat_pay_tx_owner_summary(p_user uuid,p_session uuid) returns jsonb
language sql security invoker set search_path='' as $tx$
 select cat_pay_tx_private.owner_summary(p_user,p_session)
$tx$;
create function public.cat_pay_tx_owner_queue(p_user uuid,p_session uuid,p_filter text,p_before timestamptz,p_before_id uuid) returns jsonb
language sql security invoker set search_path='' as $tx$
 select cat_pay_tx_private.owner_queue(p_user,p_session,p_filter,p_before,p_before_id)
$tx$;
revoke all on function public.cat_pay_tx_create(uuid,text,uuid,uuid,text,text,jsonb,jsonb,text),public.cat_pay_tx_detail(uuid,text,uuid,uuid,text),public.cat_pay_tx_list(text,uuid,uuid,timestamptz,uuid),public.cat_pay_tx_apply(uuid,text,uuid,uuid,text,uuid,integer,text,jsonb),public.cat_pay_tx_synthetic_evidence(uuid,text,text,uuid,text,jsonb),public.cat_pay_tx_quote_context(text,uuid),public.cat_pay_tx_owner_summary(uuid,uuid),public.cat_pay_tx_owner_queue(uuid,uuid,text,timestamptz,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_tx_create(uuid,text,uuid,uuid,text,text,jsonb,jsonb,text),public.cat_pay_tx_detail(uuid,text,uuid,uuid,text),public.cat_pay_tx_list(text,uuid,uuid,timestamptz,uuid),public.cat_pay_tx_apply(uuid,text,uuid,uuid,text,uuid,integer,text,jsonb),public.cat_pay_tx_synthetic_evidence(uuid,text,text,uuid,text,jsonb),public.cat_pay_tx_quote_context(text,uuid),public.cat_pay_tx_owner_summary(uuid,uuid),public.cat_pay_tx_owner_queue(uuid,uuid,text,timestamptz,uuid) to service_role;
commit;
