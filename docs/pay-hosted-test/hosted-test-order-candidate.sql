-- REVIEW CANDIDATE ONLY; DO NOT INSTALL without separate Owner approval, backup and CI.
-- Source: supabase/pay_transaction_candidate.sql Git blob f025d4de44d1d7665b82490318f8c7e17c03802a
-- Hosted test order create/read only. Empty actor/policy tables: disabled by default. No real payments or production release.
begin;
create schema cat_pay_test_private;
revoke all on schema cat_pay_test_private from public,anon,authenticated,service_role;
grant usage on schema cat_pay_test_private to service_role;
create table cat_pay_test_private.policies(
 version text primary key check(version='hosted-test-v1'),
 unit integer not null check(unit between 1 and 100000),
 home integer not null check(home between 0 and 100000),
 manual integer not null check(manual between 0 and 100000),
 max_quantity integer not null check(max_quantity between 1 and 5),
 delivery text[] not null check(cardinality(delivery)>0 and delivery <@ array['home','manual']::text[]),
 payments text[] not null check(cardinality(payments)>0 and payments <@ array['Credit','ATM']::text[]),
 active boolean not null default false
);
-- Intentionally no approved policy seeded.
create table cat_pay_test_private.orders(
 id uuid primary key,
 mode text not null default 'candidate' check(mode='candidate'),
 test_only boolean not null default true check(test_only),
 member_id uuid,
 guest_hash text not null check(guest_hash ~ '^[0-9a-f]{64}$'),
 input_hash text not null check(input_hash ~ '^[0-9a-f]{64}$'),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=1100000),
 policy_version text not null references cat_pay_test_private.policies(version),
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
 check(member_id is not null and revision=0 and payment_state='pending' and work_state='unreviewed' and reconcile_state='unverified' and refund_state='none' and received=0 and refunded=0 and work_authorization='none'),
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
create index tx_orders_member on cat_pay_test_private.orders(member_id,created_at desc,id desc);
create index tx_orders_created on cat_pay_test_private.orders(created_at desc,id desc);
create table cat_pay_test_private.recipients(
 order_id uuid primary key references cat_pay_test_private.orders(id),
 recipient jsonb not null check(jsonb_typeof(recipient)='object' and octet_length(recipient::text)<4096),
 check((recipient->>'name') is not distinct from '測試顧客'),
 check((recipient->>'phone') is not distinct from '0900000000'),
 check((recipient->>'email') is not distinct from 'customer@example.invalid'),
 check(coalesce(recipient->>'address','!') in ('','測試市測試區測試路1號（非真實地址）'))
);
-- One attempt per order until provider query/close semantics are verified. Never re-charge on ambiguity.
create table cat_pay_test_private.attempts(
 order_id uuid primary key references cat_pay_test_private.orders(id),
 trade_no text not null unique check(trade_no ~ '^SIM-[A-Z0-9]{16}$'),
 amount integer not null check(amount>0),
 method text not null check(method in ('Credit','ATM')),
 state text not null default 'pending' check(state='pending'),
 provider_trade text unique check(provider_trade is null),
 atm jsonb check(atm is null),
 created_at timestamptz not null default now()
);
create table cat_pay_test_private.events(
 order_id uuid not null references cat_pay_test_private.orders(id),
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
create table cat_pay_test_private.outbox(
 order_id uuid not null references cat_pay_test_private.orders(id),
 kind text not null check(kind='payment_intent'),
 source_event uuid,
 payload jsonb not null,
 state text not null default 'held' check(state='held'),
 created_at timestamptz not null default now(),
 primary key(order_id,kind)
);
-- Held messages cannot be dispatched by this candidate. No worker/scheduler.
create table cat_pay_test_private.test_actors(
 user_id uuid primary key references auth.users(id) on delete cascade,
 role text not null check(role in ('member','owner')),
 active boolean not null default false
);
do $tx$
 declare n text;
 begin
  foreach n in array array['policies','orders','recipients','attempts','events','outbox','test_actors'] loop
   execute format('alter table cat_pay_test_private.%I enable row level security',n);
   execute format('revoke all on cat_pay_test_private.%I from public,anon,authenticated,service_role',n);
  end loop;
 end;
$tx$;
create function cat_pay_test_private.actor(p_role text,p_user uuid,p_session uuid) returns void
language plpgsql security definer set search_path='' as $tx$
 begin
  if p_role is null or p_role not in ('member','owner') or p_user is null or p_session is null then raise exception 'forbidden'; end if;
  perform 1 from auth.users where id=p_user and email_confirmed_at is not null and is_anonymous is false and role='authenticated' and (banned_until is null or banned_until<=now()) for share;
  if not found then raise exception 'unauthorized'; end if;
  perform 1 from auth.sessions where id=p_session and user_id=p_user and (not_after is null or not_after>now()) for share;
  if not found then raise exception 'unauthorized'; end if;
  if public.cat_account_session_active(p_user,p_session) is distinct from true then raise exception 'unauthorized'; end if;
  perform 1 from cat_pay_test_private.test_actors where user_id=p_user and role=p_role and active for update;
  if not found then raise exception 'forbidden'; end if;
  if p_role='owner' then
   perform 1 from public.studio_members where user_id=p_user and active and role='owner' for share;
   if not found then raise exception 'forbidden'; end if;
  end if;
 end;
$tx$;
create function cat_pay_test_private.access_order(o cat_pay_test_private.orders,p_role text,p_user uuid,p_session uuid,p_guest text) returns void
language plpgsql security definer set search_path='' as $tx$
 begin
  perform cat_pay_test_private.actor(p_role,p_user,p_session);
  if p_role='owner' then return; end if;
  if p_role='member' and o.member_id=p_user then return; end if;
  if p_role='guest' and o.member_id is null and p_guest is not null and o.guest_hash=p_guest then return; end if;
  raise exception 'not_found';
 end;
$tx$;
create function cat_pay_test_private.state(o cat_pay_test_private.orders) returns jsonb
language sql stable security invoker set search_path='' as $tx$
 select jsonb_build_object('revision',o.revision,'paymentState',o.payment_state,'workState',o.work_state,'reconcileState',o.reconcile_state,'refundState',o.refund_state,'received',o.received,'refunded',o.refunded,'workAuthorization',o.work_authorization,'manufacturingReleased',false)
$tx$;
create function cat_pay_test_private.project(o cat_pay_test_private.orders,p_role text) returns jsonb
language sql stable security invoker set search_path='' as $tx$
 select jsonb_build_object('id',o.id,'mode','candidate','testOnly',true,'createdAt',o.created_at,'total',o.total,'quantity',o.quantity,'delivery',o.delivery,'payment',o.payment,'state',cat_pay_test_private.state(o),
 'design',o.snapshot->'design','designHash',o.snapshot->>'designHash','render',o.snapshot->'render','hardware',o.snapshot->>'hardware','pricing',o.snapshot->'pricing',
 'materials',case when p_role='owner' then o.snapshot->'materials' else null end,
 'manifestHash',case when p_role='owner' then o.snapshot->>'manifestHash' else null end,
 'atm',(select a.atm from cat_pay_test_private.attempts a where a.order_id=o.id),
 'history',(select coalesce(jsonb_agg(jsonb_build_object('revision',e.revision,'kind',e.kind,'at',e.created_at) order by e.revision),'[]'::jsonb) from cat_pay_test_private.events e where e.order_id=o.id))
$tx$;
create function cat_pay_test_private.create_order(p_id uuid,p_role text,p_user uuid,p_session uuid,p_guest text,p_input text,p_snapshot jsonb,p_recipient jsonb,p_trade text) returns jsonb
language plpgsql security definer set search_path='' as $tx$
 declare o cat_pay_test_private.orders%rowtype; p cat_pay_test_private.policies%rowtype; v record; q integer; shipping integer; total integer; pv uuid; actual jsonb; provided jsonb;
 begin
  if p_role is distinct from 'member' then raise exception 'forbidden'; end if;
  perform cat_pay_test_private.actor(p_role,p_user,p_session);
  if p_guest is null or p_guest !~ '^[0-9a-f]{64}$' or p_input is null or p_input !~ '^[0-9a-f]{64}$' then raise exception 'invalid_fields'; end if;
  -- Existing request is resolved before consulting mutable active policy. Original price stays immutable.
  select * into o from cat_pay_test_private.orders where id=p_id for update;
  if found then
   perform cat_pay_test_private.access_order(o,p_role,p_user,p_session,p_guest);
   if o.input_hash is distinct from p_input or o.snapshot is distinct from p_snapshot or o.guest_hash is distinct from p_guest or (select recipient from cat_pay_test_private.recipients where order_id=p_id) is distinct from p_recipient then raise exception 'request_conflict'; end if;
   return cat_pay_test_private.project(o,p_role);
  end if;
  if (select count(*) from cat_pay_test_private.orders where member_id=p_user)>=20 then raise exception 'test_order_limit'; end if;
  select * into p from cat_pay_test_private.policies where version=p_snapshot->'pricing'->>'version' and active for share;
  if not found then raise exception 'policy_unavailable'; end if;
  q:=(p_snapshot->>'quantity')::integer;pv:=(p_snapshot->'materials'->>'paletteVersion')::uuid;
  if q is null or q not between 1 and p.max_quantity or coalesce(p_snapshot->>'delivery','')<>all(p.delivery) or coalesce(p_snapshot->>'payment','')<>all(p.payments) then raise exception 'invalid_quote'; end if;
  shipping:=case when p_snapshot->>'delivery'='home' then p.home else p.manual end;total:=p.unit*q+shipping;
  if p_snapshot->'pricing' is distinct from jsonb_build_object('version',p.version,'unit',p.unit,'subtotal',p.unit*q,'shipping',shipping,'total',total,'currency','TWD') then raise exception 'invalid_quote'; end if;
  if p_recipient is distinct from jsonb_build_object('name','測試顧客','phone','0900000000','email','customer@example.invalid','address',case when p_snapshot->>'delivery'='home' then '測試市測試區測試路1號（非真實地址）' else '' end) then raise exception 'synthetic_recipient_required'; end if;
  perform 1 from public.studio_config where singleton and active_version=pv for share;
  if not found then raise exception 'palette_mismatch'; end if;
  select id,palette,geometry into v from public.studio_palette_versions where id=pv for share;
  if not found or v.geometry::jsonb is distinct from p_snapshot->'design'->'geometry' then raise exception 'palette_mismatch'; end if;
  -- Compare normalized enabled palette. Physical codes originate in the trusted DB version.
  select jsonb_agg(jsonb_build_object('id',a->>'id','name',a->>'name','hex',upper(a->>'hex')) order by a->>'id') into actual from jsonb_array_elements(v.palette::jsonb) a where a->>'enabled'='true';
  select jsonb_agg(jsonb_build_object('id',a->>'id','name',a->>'name','hex',upper(a->>'hex')) order by a->>'id') into provided from jsonb_array_elements(p_snapshot->'design'->'palette') a;
  if actual is null or actual is distinct from provided then raise exception 'palette_mismatch'; end if;
  if exists(select 1 from jsonb_array_elements((p_snapshot->'materials'->'left')||(p_snapshot->'materials'->'right')) m where not exists(select 1 from jsonb_array_elements(v.palette::jsonb) a where a->>'enabled'='true' and a->>'id'=m->>'id' and trim(a->>'code')=m->>'code' and upper(a->>'hex')=m->>'hex')) then raise exception 'palette_mismatch'; end if;
  insert into cat_pay_test_private.orders(id,member_id,guest_hash,input_hash,snapshot,policy_version,palette_version,quantity,total,payment,delivery)
  values(p_id,p_user,p_guest,p_input,p_snapshot,p.version,pv,q,total,p_snapshot->>'payment',p_snapshot->>'delivery') on conflict(id) do nothing;
  if not found then
   select * into strict o from cat_pay_test_private.orders where id=p_id for update;
   perform cat_pay_test_private.access_order(o,p_role,p_user,p_session,p_guest);
   if o.input_hash is distinct from p_input or o.snapshot is distinct from p_snapshot or o.guest_hash is distinct from p_guest or (select recipient from cat_pay_test_private.recipients where order_id=p_id) is distinct from p_recipient then raise exception 'request_conflict'; end if;
   return cat_pay_test_private.project(o,p_role);
  end if;
  insert into cat_pay_test_private.recipients values(p_id,p_recipient);
  insert into cat_pay_test_private.attempts(order_id,trade_no,amount,method) values(p_id,p_trade,total,p_snapshot->>'payment');
  insert into cat_pay_test_private.outbox(order_id,kind,payload) values(p_id,'payment_intent',jsonb_build_object('tradeNo',p_trade,'amount',total,'method',p_snapshot->>'payment','mode','candidate'));
  select * into strict o from cat_pay_test_private.orders where id=p_id;
  return cat_pay_test_private.project(o,p_role);
 end;
$tx$;
create function cat_pay_test_private.detail(p_id uuid,p_role text,p_user uuid,p_session uuid,p_guest text) returns jsonb
language plpgsql security definer set search_path='' as $tx$
 declare o cat_pay_test_private.orders%rowtype;
 begin
  -- Keep the same actor-before-order lock order as create_order.
  perform cat_pay_test_private.actor(p_role,p_user,p_session);
  select * into o from cat_pay_test_private.orders where id=p_id for share;
  if not found then raise exception 'not_found'; end if;
  perform cat_pay_test_private.access_order(o,p_role,p_user,p_session,p_guest);
  return cat_pay_test_private.project(o,p_role);
 end;
$tx$;
create function cat_pay_test_private.list_orders(p_role text,p_user uuid,p_session uuid,p_before timestamptz,p_before_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $tx$
 declare result jsonb;
 begin
  if p_role is null or p_role not in ('member','owner') or (p_before is null)<>(p_before_id is null) then raise exception 'forbidden'; end if;
  perform cat_pay_test_private.actor(p_role,p_user,p_session);
  select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'testOnly',true,'createdAt',o.created_at,'total',o.total,'payment',o.payment,'state',cat_pay_test_private.state(o)) order by o.created_at desc,o.id desc),'[]'::jsonb) into result
  from (select * from cat_pay_test_private.orders where (p_role='owner' or member_id=p_user) and (p_before is null or (created_at,id)<(p_before,p_before_id)) order by created_at desc,id desc limit 20) o;
  return result;
 end;
$tx$;

create function cat_pay_test_private.quote_context(p_role text,p_user uuid,p_session uuid,p_policy text,p_palette uuid) returns jsonb
language plpgsql security definer set search_path='' as $tx$
 declare p cat_pay_test_private.policies%rowtype; v record;
 begin
  perform cat_pay_test_private.actor(p_role,p_user,p_session);
  select * into p from cat_pay_test_private.policies where version=p_policy;
  if not found then raise exception 'policy_unavailable'; end if;
  select id,palette,geometry into v from public.studio_palette_versions where id=p_palette;
  if not found then raise exception 'palette_mismatch'; end if;
  return jsonb_build_object('policy',jsonb_build_object('mode','candidate','approved',true,'version',p.version,'unit',p.unit,'home',p.home,'manual',p.manual,'maxQuantity',p.max_quantity,'delivery',p.delivery,'payments',p.payments),'trustedPalette',jsonb_build_object('id',v.id,'palette',v.palette,'geometry',v.geometry));
 end;
$tx$;
create function cat_pay_test_private.immutable_policy() returns trigger language plpgsql security invoker set search_path='' as $tx$
 begin
  if (to_jsonb(new)-'active') is distinct from (to_jsonb(old)-'active') then raise exception 'policy_version_immutable'; end if;
  return new;
 end;
$tx$;
create trigger tx_policy_immutable before update on cat_pay_test_private.policies for each row execute function cat_pay_test_private.immutable_policy();

revoke all on all functions in schema cat_pay_test_private from public,anon,authenticated,service_role;
grant execute on function cat_pay_test_private.create_order(uuid,text,uuid,uuid,text,text,jsonb,jsonb,text) to service_role;
create function public.cat_pay_test_create(p_id uuid,p_role text,p_user uuid,p_session uuid,p_guest text,p_input text,p_snapshot jsonb,p_recipient jsonb,p_trade text) returns jsonb
language sql security invoker set search_path='' as $tx$
 select cat_pay_test_private.create_order(p_id,p_role,p_user,p_session,p_guest,p_input,p_snapshot,p_recipient,p_trade)
$tx$;
revoke all on function public.cat_pay_test_create(uuid,text,uuid,uuid,text,text,jsonb,jsonb,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_test_create(uuid,text,uuid,uuid,text,text,jsonb,jsonb,text) to service_role;
grant execute on function cat_pay_test_private.detail(uuid,text,uuid,uuid,text) to service_role;
create function public.cat_pay_test_detail(p_id uuid,p_role text,p_user uuid,p_session uuid,p_guest text) returns jsonb
language sql security invoker set search_path='' as $tx$
 select cat_pay_test_private.detail(p_id,p_role,p_user,p_session,p_guest)
$tx$;
revoke all on function public.cat_pay_test_detail(uuid,text,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_test_detail(uuid,text,uuid,uuid,text) to service_role;
grant execute on function cat_pay_test_private.list_orders(text,uuid,uuid,timestamptz,uuid) to service_role;
create function public.cat_pay_test_list(p_role text,p_user uuid,p_session uuid,p_before timestamptz,p_before_id uuid) returns jsonb
language sql security invoker set search_path='' as $tx$
 select cat_pay_test_private.list_orders(p_role,p_user,p_session,p_before,p_before_id)
$tx$;
revoke all on function public.cat_pay_test_list(text,uuid,uuid,timestamptz,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_test_list(text,uuid,uuid,timestamptz,uuid) to service_role;
grant execute on function cat_pay_test_private.quote_context(text,uuid,uuid,text,uuid) to service_role;
create function public.cat_pay_test_quote_context(p_role text,p_user uuid,p_session uuid,p_policy text,p_palette uuid) returns jsonb
language sql security invoker set search_path='' as $tx$
 select cat_pay_test_private.quote_context(p_role,p_user,p_session,p_policy,p_palette)
$tx$;
revoke all on function public.cat_pay_test_quote_context(text,uuid,uuid,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_test_quote_context(text,uuid,uuid,text,uuid) to service_role;
commit;
