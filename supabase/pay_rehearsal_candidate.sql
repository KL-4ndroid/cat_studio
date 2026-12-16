-- KEYLESS persistent rehearsal. Disposable database ONLY; never install on hosted DB.
begin;
create schema cat_pay_rehearsal_private;
revoke all on schema cat_pay_rehearsal_private from public,anon,authenticated,service_role;
grant usage on schema cat_pay_rehearsal_private to service_role;
create table cat_pay_rehearsal_private.cat_pay_rehearsal_actors(
 token_hash text primary key check(token_hash ~ '^[0-9a-f]{64}$'),
 actor_id uuid not null,
 role text not null check(role in ('member','owner','provider')),
 active boolean not null default true
);
create table cat_pay_rehearsal_private.cat_pay_rehearsal_orders(
 id uuid primary key,
 guest_hash text not null check(guest_hash ~ '^[0-9a-f]{64}$'),
 member_id uuid,
 input_hash text not null check(input_hash ~ '^[0-9a-f]{64}$'),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=1100000),
 quantity integer not null check(quantity between 1 and 5),
 delivery text not null check(delivery in ('home','manual')),
 total integer not null check(total=quantity*800+case when delivery='home' then 80 else 0 end),
 payment text not null check(payment in ('Credit','ATM')),
 created_at timestamptz not null default now(),
 check((snapshot->>'priceVersion') is not distinct from 'stage-v1'),
 check((snapshot->>'manufacturingVerified') is not distinct from 'false'),
 check((snapshot->'quote'->>'total') is not distinct from total::text),
 check((snapshot->'quote'->>'quantity') is not distinct from quantity::text),
 check((snapshot->>'delivery') is not distinct from delivery),
 check((snapshot->>'payment') is not distinct from payment),
 check((snapshot->'recipient'->>'name') is not distinct from '測試顧客'),
 check((snapshot->'recipient'->>'phone') is not distinct from '0900000000'),
 check((snapshot->'recipient'->>'email') is not distinct from 'customer@example.invalid'),
 check((snapshot->'recipient'->>'address') is not distinct from case when delivery='home' then '測試市測試區測試路1號（非真實地址）' else '' end)
);
create table cat_pay_rehearsal_private.cat_pay_rehearsal_events(
 order_id uuid not null references cat_pay_rehearsal_private.cat_pay_rehearsal_orders(id),
 revision integer not null check(revision between 1 and 100),
 event_id uuid not null,
 kind text not null check(kind in ('atm_issue','paid','failed','expire','cancel','reconcile','refund_request','refund_approve','refund_confirm','review','start','quality','ship')),
 actor_role text not null check(actor_role in ('guest','member','owner','provider')),
 actor_id uuid,
 amount integer,
 reference text,
 request jsonb not null,
 state jsonb not null check(jsonb_typeof(state)='object' and (state->>'manufacturingReleased') is not distinct from 'false'),
 created_at timestamptz not null default now(),
 primary key(order_id,revision),unique(order_id,event_id)
);
create unique index cat_pay_rehearsal_payment_ref on cat_pay_rehearsal_private.cat_pay_rehearsal_events(reference) where kind='paid';
alter table cat_pay_rehearsal_private.cat_pay_rehearsal_actors enable row level security;
alter table cat_pay_rehearsal_private.cat_pay_rehearsal_orders enable row level security;
alter table cat_pay_rehearsal_private.cat_pay_rehearsal_events enable row level security;
revoke all on cat_pay_rehearsal_private.cat_pay_rehearsal_actors,cat_pay_rehearsal_private.cat_pay_rehearsal_orders,cat_pay_rehearsal_private.cat_pay_rehearsal_events from public,anon,authenticated,service_role;
-- Only a disposable database administrator provisions synthetic actor capabilities.
create function cat_pay_rehearsal_private.cat_pay_rehearsal_state(p_id uuid) returns jsonb
language sql stable security definer set search_path='' as $pay_rehearsal$
 select coalesce((select e.state from cat_pay_rehearsal_private.cat_pay_rehearsal_events e where e.order_id=p_id order by e.revision desc limit 1),
 jsonb_build_object('revision',0,'paymentState','pending','fulfillment','unreviewed','refundState','none','received',0,'refunded',0,'refundAmount',0,'reconcileState','unverified','atm',null,'providerReference',null,'manufacturingReleased',false))
$pay_rehearsal$;
create function cat_pay_rehearsal_private.cat_pay_rehearsal_actor(p_id uuid,p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $pay_rehearsal$
 declare a cat_pay_rehearsal_private.cat_pay_rehearsal_actors%rowtype; o cat_pay_rehearsal_private.cat_pay_rehearsal_orders%rowtype;
 begin
  if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' then raise exception 'not_found'; end if;
  select * into o from cat_pay_rehearsal_private.cat_pay_rehearsal_orders where id=p_id;
  if not found then raise exception 'not_found'; end if;
  select * into a from cat_pay_rehearsal_private.cat_pay_rehearsal_actors where token_hash=p_hash and active for share;
  if found and (a.role in ('owner','provider') or (a.role='member' and a.actor_id=o.member_id)) then
   return jsonb_build_object('role',a.role,'actorId',a.actor_id);
  end if;
  if o.member_id is null and o.guest_hash=p_hash then return jsonb_build_object('role','guest','actorId',null); end if;
  raise exception 'not_found';
 end;
$pay_rehearsal$;
create function cat_pay_rehearsal_private.cat_pay_rehearsal_detail(p_id uuid,p_hash text) returns jsonb
language plpgsql security definer set search_path='' as $pay_rehearsal$
 declare a jsonb; o cat_pay_rehearsal_private.cat_pay_rehearsal_orders%rowtype; h jsonb;
 begin
  select * into o from cat_pay_rehearsal_private.cat_pay_rehearsal_orders where id=p_id for share;
  if not found then raise exception 'not_found'; end if;
  a:=cat_pay_rehearsal_private.cat_pay_rehearsal_actor(p_id,p_hash);
  select coalesce(jsonb_agg(jsonb_build_object('revision',revision,'kind',kind,'at',created_at) order by revision),'[]'::jsonb) into h from cat_pay_rehearsal_private.cat_pay_rehearsal_events where order_id=p_id;
  return jsonb_build_object('id',o.id,'mode','rehearsal','viewerRole',a->>'role','quantity',o.quantity,'delivery',o.delivery,'total',o.total,'payment',o.payment,'createdAt',o.created_at,'state',cat_pay_rehearsal_private.cat_pay_rehearsal_state(o.id),'history',h,
    'design',case when a->>'role'='provider' then null else o.snapshot->'design' end,
    'render',case when a->>'role'='provider' then null else o.snapshot->'render' end,
    'hardware',case when a->>'role'='provider' then null else o.snapshot->>'hardware' end,
    'designHash',case when a->>'role'='provider' then null else o.snapshot->>'designHash' end);
 end;
$pay_rehearsal$;
create function cat_pay_rehearsal_private.cat_pay_rehearsal_create(p_id uuid,p_guest text,p_member_token text,p_input text,p_snapshot jsonb,p_quantity integer,p_delivery text,p_total integer,p_payment text) returns jsonb
language plpgsql security definer set search_path='' as $pay_rehearsal$
 declare o cat_pay_rehearsal_private.cat_pay_rehearsal_orders%rowtype; member uuid; lookup text;
 begin
  if p_member_token is not null then
   select actor_id into member from cat_pay_rehearsal_private.cat_pay_rehearsal_actors where token_hash=p_member_token and role='member' and active for share;
   if not found then raise exception 'not_found'; end if;
  end if;
  lookup:=coalesce(p_member_token,p_guest);
  insert into cat_pay_rehearsal_private.cat_pay_rehearsal_orders(id,guest_hash,member_id,input_hash,snapshot,quantity,delivery,total,payment)
  values(p_id,p_guest,member,p_input,p_snapshot,p_quantity,p_delivery,p_total,p_payment) on conflict(id) do nothing;
  select * into strict o from cat_pay_rehearsal_private.cat_pay_rehearsal_orders where id=p_id;
  if o.guest_hash is distinct from p_guest or o.member_id is distinct from member then raise exception 'not_found'; end if;
  if o.input_hash is distinct from p_input or o.snapshot is distinct from p_snapshot or o.total is distinct from p_total or o.payment is distinct from p_payment or o.quantity is distinct from p_quantity or o.delivery is distinct from p_delivery then raise exception 'request_conflict'; end if;
  return cat_pay_rehearsal_private.cat_pay_rehearsal_detail(p_id,lookup);
 end;
$pay_rehearsal$;
create function cat_pay_rehearsal_private.cat_pay_rehearsal_list(p_hash text,p_before timestamptz default null,p_before_id uuid default null) returns jsonb
language plpgsql security definer set search_path='' as $pay_rehearsal$
 declare a cat_pay_rehearsal_private.cat_pay_rehearsal_actors%rowtype; result jsonb;
 begin
  if (p_before is null)<>(p_before_id is null) then raise exception 'invalid_cursor'; end if;
  select * into a from cat_pay_rehearsal_private.cat_pay_rehearsal_actors where token_hash=p_hash and active and role in ('member','owner') for share;
  if not found then raise exception 'not_found'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('id',o.id,'total',o.total,'payment',o.payment,'createdAt',o.created_at,'state',cat_pay_rehearsal_private.cat_pay_rehearsal_state(o.id)) order by o.created_at desc,o.id desc),'[]'::jsonb) into result
  from (select * from cat_pay_rehearsal_private.cat_pay_rehearsal_orders where (a.role='owner' or member_id=a.actor_id) and (p_before is null or (created_at,id)<(p_before,p_before_id)) order by created_at desc,id desc limit 20) o;
  return result;
 end;
$pay_rehearsal$;
create function cat_pay_rehearsal_private.cat_pay_rehearsal_apply(p_id uuid,p_hash text,p_event uuid,p_expected integer,p_kind text,p_amount integer default null,p_reference text default null) returns jsonb
language plpgsql security definer set search_path='' as $pay_rehearsal$
 declare o cat_pay_rehearsal_private.cat_pay_rehearsal_orders%rowtype; a jsonb; s jsonb; old cat_pay_rehearsal_private.cat_pay_rehearsal_events%rowtype; r text; rev integer; pay text; work text; refund text; received integer; refunded integer; ready boolean; request jsonb;
 begin
  select * into o from cat_pay_rehearsal_private.cat_pay_rehearsal_orders where id=p_id for update;
  if not found then raise exception 'not_found'; end if;
  a:=cat_pay_rehearsal_private.cat_pay_rehearsal_actor(p_id,p_hash); r:=a->>'role';
  if p_kind is null or not (
    (r in ('guest','member') and p_kind in ('cancel','refund_request')) or
    (r='owner' and p_kind in ('reconcile','refund_approve','review','start','quality','ship')) or
    (r='provider' and p_kind in ('atm_issue','paid','failed','expire','refund_confirm'))
  ) then raise exception 'forbidden'; end if;
  request:=jsonb_build_object('expected',p_expected,'kind',p_kind,'amount',p_amount,'reference',p_reference,'actor',a);
  select * into old from cat_pay_rehearsal_private.cat_pay_rehearsal_events where order_id=p_id and event_id=p_event;
  if found then
   if old.request is distinct from request then raise exception 'event_conflict'; end if;
   return cat_pay_rehearsal_private.cat_pay_rehearsal_detail(p_id,p_hash);
  end if;
  s:=cat_pay_rehearsal_private.cat_pay_rehearsal_state(p_id);rev:=(s->>'revision')::integer;
  if p_expected is distinct from rev then raise exception 'stale_revision'; end if;
  if rev>=100 then raise exception 'event_limit'; end if;
  pay:=s->>'paymentState';work:=s->>'fulfillment';refund:=s->>'refundState';
  received:=(s->>'received')::integer;refunded:=(s->>'refunded')::integer;
  ready:=pay='paid' and s->>'reconcileState'='matched' and refund='none';
  if p_kind in ('paid','reconcile','refund_request','refund_confirm') and (p_amount is null or p_amount<0) then raise exception 'invalid_amount'; end if;
  if p_kind not in ('paid','reconcile','refund_request','refund_confirm') and p_amount is not null then raise exception 'invalid_amount'; end if;
  if p_kind not in ('paid','reconcile','refund_confirm','review') and p_reference is not null then raise exception 'invalid_reference'; end if;
  if p_reference is not null and length(p_reference)>100 then raise exception 'invalid_reference'; end if;
  case p_kind
   when 'atm_issue' then
    if o.payment<>'ATM' or pay<>'pending' or s->'atm'<>'null'::jsonb then raise exception 'invalid_transition'; end if;
    s:=s||jsonb_build_object('atm',jsonb_build_object('reference','SIM-ATM-'||o.id::text,'expiresAt',now()+interval '3 days','transferable',false));
   when 'paid' then
    if pay not in ('pending','failed','cancelled','expired') or received<>0 or p_amount<>o.total or p_reference is null or p_reference !~ '^SIM-[A-Z0-9-]{4,80}$' or (o.payment='ATM' and s->'atm'='null'::jsonb) then raise exception 'invalid_transition'; end if;
    s:=s||jsonb_build_object('received',p_amount,'providerReference',p_reference,'reconcileState','unverified','paymentState',case when pay in ('cancelled','expired') then 'late_paid' else 'paid' end,'fulfillment',case when pay in ('cancelled','expired') then 'held' else work end);
   when 'failed' then
    if o.payment<>'Credit' or pay<>'pending' then raise exception 'invalid_transition'; end if;s:=s||jsonb_build_object('paymentState','failed');
   when 'expire' then
    if pay<>'pending' or s->'atm'='null'::jsonb or now()<(s->'atm'->>'expiresAt')::timestamptz then raise exception 'invalid_transition'; end if;s:=s||jsonb_build_object('paymentState','expired');
   when 'cancel' then
    if pay not in ('pending','failed') or received<>0 then raise exception 'invalid_transition'; end if;s:=s||jsonb_build_object('paymentState','cancelled');
   when 'reconcile' then
    if pay not in ('paid','late_paid','refunded') then raise exception 'invalid_transition'; end if;
    s:=s||jsonb_build_object('reconcileState',case when p_amount=received and p_reference is not distinct from s->>'providerReference' then 'matched' else 'mismatch' end);
   when 'refund_request' then
    if pay not in ('paid','late_paid') or refund<>'none' or work='shipped' or p_amount<>received-refunded or p_amount<=0 then raise exception 'invalid_transition'; end if;s:=s||jsonb_build_object('refundState','requested','refundAmount',p_amount);
   when 'refund_approve' then
    if refund<>'requested' or s->>'reconcileState'<>'matched' then raise exception 'invalid_transition'; end if;s:=s||jsonb_build_object('refundState','approved');
   when 'refund_confirm' then
    if refund<>'approved' or s->>'reconcileState'<>'matched' or p_amount<>(s->>'refundAmount')::integer or refunded+p_amount>received or p_reference is null or p_reference !~ '^SIM-REFUND-[A-Z0-9-]{4,80}$' then raise exception 'invalid_transition'; end if;
    s:=s||jsonb_build_object('refundState','completed','paymentState','refunded','refunded',refunded+p_amount,'fulfillment','held','refundReference',p_reference);
   when 'review' then
    if not ready or work<>'unreviewed' or p_reference is distinct from o.snapshot->>'designHash' then raise exception 'invalid_transition'; end if;s:=s||jsonb_build_object('fulfillment','reviewed','reviewedDesignHash',p_reference);
   when 'start' then
    if not ready or work<>'reviewed' then raise exception 'invalid_transition'; end if;s:=s||jsonb_build_object('fulfillment','making');
   when 'quality' then
    if not ready or work<>'making' then raise exception 'invalid_transition'; end if;s:=s||jsonb_build_object('fulfillment','checked');
   when 'ship' then
    if not ready or work<>'checked' then raise exception 'invalid_transition'; end if;s:=s||jsonb_build_object('fulfillment','shipped');
   else raise exception 'invalid_transition';
  end case;
  s:=s||jsonb_build_object('revision',rev+1,'manufacturingReleased',false);
  if (s->>'refunded')::integer>(s->>'received')::integer or (s->>'received')::integer>o.total then raise exception 'invariant'; end if;
  insert into cat_pay_rehearsal_private.cat_pay_rehearsal_events(order_id,revision,event_id,kind,actor_role,actor_id,amount,reference,request,state)
  values(p_id,rev+1,p_event,p_kind,r,(a->>'actorId')::uuid,p_amount,p_reference,request,s);
  return cat_pay_rehearsal_private.cat_pay_rehearsal_detail(p_id,p_hash);
 end;
$pay_rehearsal$;
create unique index cat_pay_rehearsal_refund_ref on cat_pay_rehearsal_private.cat_pay_rehearsal_events(reference) where kind='refund_confirm';
revoke all on function cat_pay_rehearsal_private.cat_pay_rehearsal_state(uuid),cat_pay_rehearsal_private.cat_pay_rehearsal_actor(uuid,text),cat_pay_rehearsal_private.cat_pay_rehearsal_detail(uuid,text),cat_pay_rehearsal_private.cat_pay_rehearsal_create(uuid,text,text,text,jsonb,integer,text,integer,text),cat_pay_rehearsal_private.cat_pay_rehearsal_list(text,timestamptz,uuid),cat_pay_rehearsal_private.cat_pay_rehearsal_apply(uuid,text,uuid,integer,text,integer,text) from public,anon,authenticated,service_role;
grant execute on function cat_pay_rehearsal_private.cat_pay_rehearsal_detail(uuid,text),cat_pay_rehearsal_private.cat_pay_rehearsal_create(uuid,text,text,text,jsonb,integer,text,integer,text),cat_pay_rehearsal_private.cat_pay_rehearsal_list(text,timestamptz,uuid),cat_pay_rehearsal_private.cat_pay_rehearsal_apply(uuid,text,uuid,integer,text,integer,text) to service_role;
-- Public REST entry points are invoker wrappers, executable only by the service role.
create function public.cat_pay_rehearsal_detail(p_id uuid,p_hash text) returns jsonb
language sql security invoker set search_path='' as $pay_rehearsal$
 select cat_pay_rehearsal_private.cat_pay_rehearsal_detail(p_id,p_hash)
$pay_rehearsal$;
create function public.cat_pay_rehearsal_create(p_id uuid,p_guest text,p_member_token text,p_input text,p_snapshot jsonb,p_quantity integer,p_delivery text,p_total integer,p_payment text) returns jsonb
language sql security invoker set search_path='' as $pay_rehearsal$
 select cat_pay_rehearsal_private.cat_pay_rehearsal_create(p_id,p_guest,p_member_token,p_input,p_snapshot,p_quantity,p_delivery,p_total,p_payment)
$pay_rehearsal$;
create function public.cat_pay_rehearsal_list(p_hash text,p_before timestamptz default null,p_before_id uuid default null) returns jsonb
language sql security invoker set search_path='' as $pay_rehearsal$
 select cat_pay_rehearsal_private.cat_pay_rehearsal_list(p_hash,p_before,p_before_id)
$pay_rehearsal$;
create function public.cat_pay_rehearsal_apply(p_id uuid,p_hash text,p_event uuid,p_expected integer,p_kind text,p_amount integer default null,p_reference text default null) returns jsonb
language sql security invoker set search_path='' as $pay_rehearsal$
 select cat_pay_rehearsal_private.cat_pay_rehearsal_apply(p_id,p_hash,p_event,p_expected,p_kind,p_amount,p_reference)
$pay_rehearsal$;
revoke all on function public.cat_pay_rehearsal_detail(uuid,text),public.cat_pay_rehearsal_create(uuid,text,text,text,jsonb,integer,text,integer,text),public.cat_pay_rehearsal_list(text,timestamptz,uuid),public.cat_pay_rehearsal_apply(uuid,text,uuid,integer,text,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_rehearsal_detail(uuid,text),public.cat_pay_rehearsal_create(uuid,text,text,text,jsonb,integer,text,integer,text),public.cat_pay_rehearsal_list(text,timestamptz,uuid),public.cat_pay_rehearsal_apply(uuid,text,uuid,integer,text,integer,text) to service_role;
commit;
