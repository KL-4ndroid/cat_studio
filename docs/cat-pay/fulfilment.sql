-- CAT LAB checkout, additive candidate. Requires the published CAT CMS tables
-- public.studio_members, public.cat_account_session_active and public.studio_config. No legacy cat_orders rows, grants or RPCs change.
-- Only the backend, after verifying account/session or provider evidence, may
-- call these RPCs. Never accept a caller-selected account or owner in HTTP.
begin;
set local search_path = '';
set local lock_timeout = '5s';

create schema if not exists cat_shop_private;
revoke all on schema cat_shop_private from public, anon, authenticated, service_role;
grant usage on schema cat_shop_private to service_role;

-- Legacy pay_mark_paid only addresses cat_orders.orders. This separate ledger
-- prevents old routes from accidentally paying or exposing the new orders.
create table if not exists cat_shop_private.orders (
  id uuid primary key default gen_random_uuid(),
  mode text not null check (mode in ('stage','production')),
  request_id uuid not null,
  access_hash text not null check (access_hash ~ '^[0-9a-f]{64}$'),
  payload_hash text not null check (payload_hash ~ '^[0-9a-f]{64}$'),
  account_id uuid,
  trade_no text not null unique check (trade_no ~ '^[A-Za-z0-9]{1,20}$'),
  provider_trade_no text check (provider_trade_no ~ '^[A-Za-z0-9]{1,20}$'),
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment','pending_confirm','making','completed','shipped','picked_up')),
  payment text not null check (payment in ('Credit','ATM')),
  total integer not null check (total between 1 and 510000),
  cat_name text not null check (char_length(cat_name) <= 60),
  design jsonb not null check (jsonb_typeof(design) = 'object' and design <> '{}'::jsonb),
  customer jsonb not null check (jsonb_typeof(customer) = 'object'),
  price_snapshot jsonb not null check (jsonb_typeof(price_snapshot) = 'object'),
  atm_info jsonb,
  created_at timestamptz not null default clock_timestamp(),
  paid_at timestamptz,
  history jsonb not null check (jsonb_typeof(history) = 'array'),
  unique (mode, request_id),
  unique (mode, provider_trade_no),
  check (mode = 'production' or status in ('awaiting_payment','pending_confirm')),
  check ((paid_at is null) = (status = 'awaiting_payment')),
  check (paid_at is null or provider_trade_no is not null),
  check (atm_info is null or (payment = 'ATM' and provider_trade_no is not null))
);
create index if not exists shop_orders_by_date
  on cat_shop_private.orders(mode, created_at desc);
create index if not exists shop_orders_by_throttle
  on cat_shop_private.orders(mode, (price_snapshot->>'throttleKey'), created_at desc)
  where price_snapshot ? 'throttleKey';
create index if not exists shop_orders_by_account
  on cat_shop_private.orders(mode, account_id, created_at desc) where account_id is not null;

-- One revocable lease per order/status. No email addresses or message bodies
-- in this log. The provider must also deduplicate on trade_no + status.
create table if not exists cat_shop_private.mail (
  order_id uuid not null references cat_shop_private.orders(id),
  status text not null,
  claim uuid not null,
  claimed_at timestamptz not null default clock_timestamp(),
  sent_at timestamptz,
  failed_at timestamptz,
  primary key (order_id,status),
  check (sent_at is null or failed_at is null)
);
alter table cat_shop_private.orders enable row level security;
alter table cat_shop_private.mail enable row level security;
revoke all on cat_shop_private.orders, cat_shop_private.mail from public, anon, authenticated, service_role;

create or replace function cat_shop_private.require_owner(p_owner uuid, p_session uuid)
returns void language plpgsql security invoker set search_path = '' as $$
begin
  if public.cat_account_session_active(p_owner,p_session) is distinct from true then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  perform 1 from public.studio_members
    where user_id = p_owner and active and role = 'owner' for share;
  if not found then raise exception 'forbidden' using errcode = '42501'; end if;
end $$;

-- Explicit projections avoid leaking hashes and keep 60-row lists small.
create or replace function cat_shop_private.project(o cat_shop_private.orders, full_detail boolean)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'id',o.id,'mode',o.mode,'request_id',o.request_id,'account_id',o.account_id,
    'trade_no',o.trade_no,'provider_trade_no',o.provider_trade_no,'status',o.status,
    'created_at',o.created_at,'paid_at',o.paid_at,'cat_name',o.cat_name,
    'payment',o.payment,'total',o.total,'price_snapshot',o.price_snapshot - 'throttleKey',
    'mail_sent',exists(select 1 from cat_shop_private.mail m
      where m.order_id = o.id and m.status = o.status and m.sent_at is not null)
  ) || case when full_detail then jsonb_build_object(
    'history',o.history,'design',o.design,'customer',o.customer,'atm_info',o.atm_info
  ) else '{}'::jsonb end
$$;

create or replace function cat_shop_private.create_order(
  p_mode text, p_request_id uuid, p_access_hash text, p_account uuid,
  p_payload_hash text, p_trade_no text, p_total integer, p_payment text,
  p_cat_name text, p_design jsonb, p_customer jsonb, p_price_snapshot jsonb, p_session uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o cat_shop_private.orders;
  spec text := p_price_snapshot->>'spec';
  side text := p_price_snapshot->>'side';
  store jsonb := p_customer->'store';
  commerce jsonb;
  revision bigint;
  unit integer;
  shipping integer;
begin
  if p_account is not null then
    if public.cat_account_session_active(p_account,p_session) is distinct from true then
      raise exception 'unauthorized' using errcode = '42501';
    end if;
  elsif p_session is not null then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  -- Serialize retries before checking mutable catalogue values. The unique
  -- index remains the final guard. A retry never rewrites the original order.
  perform pg_advisory_xact_lock(hashtextextended('shop:' || p_mode || ':' || p_request_id::text, 0));
  select * into o from cat_shop_private.orders
    where mode = p_mode and request_id = p_request_id for update;
  if found then
    if o.account_id is distinct from p_account or o.access_hash is distinct from p_access_hash
       or o.payload_hash is distinct from p_payload_hash then
      raise exception 'request_conflict';
    end if;
    return cat_shop_private.project(o, true);
  end if;

  if (
    ((spec = 'pair' and side = 'both') or (spec = 'single' and side in ('left','right')))
    and p_price_snapshot->>'hardware' in ('clip','pin')
    and jsonb_typeof(p_price_snapshot->'qty') = 'number'
    and p_price_snapshot->>'qty' ~ '^[1-5]$'
    and jsonb_typeof(p_price_snapshot->'render') = 'object'
    and p_price_snapshot->>'tradeDate' ~ '^[0-9]{4}/[0-9]{2}/[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$'
    and jsonb_typeof(store->'verified') = 'boolean'
    and store->>'id' ~ '^[0-9]{6}$'
    and btrim(store->>'name') <> '' and btrim(store->>'address') <> ''
    and btrim(p_customer->>'name') <> '' and btrim(p_customer->>'phone') <> ''
    and btrim(p_customer->>'email') <> ''
  ) is not true then raise exception 'invalid_fields'; end if;

  if p_price_snapshot ? 'throttleKey' then
    if (p_price_snapshot->>'throttleKey' ~ '^[a-f0-9]{64}$') is not true then raise exception 'invalid_fields'; end if;
    perform pg_advisory_xact_lock(hashtextextended('shop:rate:' || p_mode || ':' || (p_price_snapshot->>'throttleKey'), 0));
    if (select count(*) from cat_shop_private.orders t where t.mode = p_mode
          and t.price_snapshot ? 'throttleKey'
          and t.price_snapshot->>'throttleKey' = p_price_snapshot->>'throttleKey'
          and t.created_at > clock_timestamp() - interval '1 minute') >= 5 then
      raise exception 'rate_limited';
    end if;
  end if;
  if p_price_snapshot ? 'paletteVersion' then
    perform 1 from public.studio_config
      where singleton and active_version = (p_price_snapshot->>'paletteVersion')::uuid for share;
    if not found then raise exception 'palette_changed'; end if;
  end if;
  -- Lock the active release pointer until the immutable price is committed.
  -- No fallback to demo values when CMS is unavailable or unpublished.
  select a.revision, r.payload->'commerce' into revision, commerce
    from cat_cms.config_active a join cat_cms.config_releases r on r.id = a.release_id
    where a.scope = 'site' for share of a;
  if not found or (commerce->>'shippingMethod') is distinct from 'seven_eleven' then
    raise exception 'quote_unavailable';
  end if;
  unit := (commerce->>(case when spec = 'single' then 'singlePrice' else 'pairPrice' end))::integer;
  shipping := (commerce->>'shippingFee')::integer;
  if (unit between 1 and 100000 and shipping between 0 and 10000
      and p_price_snapshot->'revision' = to_jsonb(revision)
      and p_price_snapshot->'unit' = to_jsonb(unit)
      and p_price_snapshot->'shipping' = to_jsonb(shipping)
      and p_total = unit * (p_price_snapshot->>'qty')::integer + shipping) is not true then
    raise exception 'quote_changed';
  end if;
  insert into cat_shop_private.orders(
    mode,request_id,access_hash,account_id,payload_hash,trade_no,total,payment,
    cat_name,design,customer,price_snapshot,history
  ) values (
    p_mode,p_request_id,p_access_hash,p_account,p_payload_hash,p_trade_no,p_total,p_payment,
    p_cat_name,p_design,p_customer,p_price_snapshot,
    jsonb_build_array(jsonb_build_object('status','awaiting_payment','at',clock_timestamp()))
  ) returning * into o;
  return cat_shop_private.project(o, true);
end $$;

create or replace function cat_shop_private.get_order(p_mode text,p_trade_no text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select cat_shop_private.project(o, true) from cat_shop_private.orders o
    where o.mode = p_mode and o.trade_no = p_trade_no
$$;
create or replace function cat_shop_private.receipt(p_mode text,p_request_id uuid,p_access_hash text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select cat_shop_private.project(o, true) from cat_shop_private.orders o
    where o.mode = p_mode and o.request_id = p_request_id and o.access_hash = p_access_hash
$$;
create or replace function cat_shop_private.owner_get(p_mode text,p_trade_no text,p_owner uuid,p_session uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  perform cat_shop_private.require_owner(p_owner,p_session);
  return cat_shop_private.get_order(p_mode,p_trade_no);
end $$;
create or replace function cat_shop_private.list_orders(
  p_mode text,p_account uuid,p_owner uuid,p_before timestamptz,p_session uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
begin
  if (p_account is null) = (p_owner is null) then raise exception 'forbidden' using errcode = '42501'; end if;
  if p_owner is not null then
    perform cat_shop_private.require_owner(p_owner,p_session);
  elsif public.cat_account_session_active(p_account,p_session) is distinct from true then
    raise exception 'unauthorized' using errcode = '42501';
  end if;
  return (select coalesce(jsonb_agg(cat_shop_private.project(s.o, false)
    order by (s.o).created_at desc,(s.o).id desc),'[]'::jsonb)
    from (
      select o from cat_shop_private.orders o
       where o.mode = p_mode and (p_owner is not null or o.account_id = p_account)
         and (p_before is null or o.created_at < p_before)
       order by o.created_at desc, o.id desc limit 60
    ) as s);
end $$;

-- The server verifies the signed provider response first. An ATM issue notice
-- is not payment. Reserve the provider identifier for this order only.
create or replace function cat_shop_private.atm(
  p_mode text,p_trade_no text,p_total integer,p_provider text,p_info jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o cat_shop_private.orders;
  expires date;
begin
  select * into o from cat_shop_private.orders
    where mode = p_mode and trade_no = p_trade_no for update;
  if not found or o.payment <> 'ATM' or p_total is distinct from o.total
     or p_provider is null or (o.provider_trade_no is not null and p_provider <> o.provider_trade_no) then
    raise exception 'payment_conflict';
  end if;
  if o.atm_info is not null then
    if o.atm_info is distinct from p_info then raise exception 'payment_conflict'; end if;
    return cat_shop_private.project(o,true);
  end if;
  -- A successful payment notification can arrive before the issue notice.
  -- Never reopen a paid order or expose new transfer instructions after that.
  if o.paid_at is not null then return cat_shop_private.project(o,true); end if;
  if (jsonb_typeof(p_info) = 'object'
      and p_info - array['bank','account','expires'] = '{}'::jsonb
      and p_info->>'bank' ~ '^[0-9]{3}$'
      and p_info->>'account' ~ '^[0-9]{1,16}$'
      and p_info->>'expires' ~ '^[0-9]{4}(/[0-9]{2}/|-[0-9]{2}-)[0-9]{2}$') is not true then
    raise exception 'invalid_atm';
  end if;
  expires := replace(p_info->>'expires','/','-')::date;
  if expires < (clock_timestamp() at time zone 'Asia/Taipei')::date then raise exception 'atm_expired'; end if;
  update cat_shop_private.orders set atm_info = p_info, provider_trade_no = p_provider
   where id = o.id returning * into o;
  return cat_shop_private.project(o, true);
end $$;

create or replace function cat_shop_private.mark_paid(
  p_mode text,p_trade_no text,p_total integer,p_provider text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o cat_shop_private.orders;
  stamp timestamptz;
begin
  select * into o from cat_shop_private.orders
    where mode = p_mode and trade_no = p_trade_no for update;
  if not found or o.total is distinct from p_total or p_provider is null
     or (o.provider_trade_no is not null and o.provider_trade_no <> p_provider) then
    raise exception 'payment_conflict';
  end if;
  if o.paid_at is not null then
    if o.provider_trade_no is distinct from p_provider then raise exception 'payment_conflict'; end if;
    return cat_shop_private.project(o,true);
  end if;
  if o.status <> 'awaiting_payment' then raise exception 'invalid_transition'; end if;
  stamp := clock_timestamp();
  update cat_shop_private.orders
    set status = 'pending_confirm', provider_trade_no = p_provider, paid_at = stamp,
        history = history || jsonb_build_object('status','pending_confirm','at',stamp)
    where id = o.id returning * into o;
  return cat_shop_private.project(o,true);
end $$;

create or replace function cat_shop_private.advance(
  p_mode text,p_trade_no text,p_owner uuid,p_from text,p_to text,p_session uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  o cat_shop_private.orders;
begin
  perform cat_shop_private.require_owner(p_owner,p_session);
  if p_mode is distinct from 'production' or ((p_from,p_to) in (
    ('pending_confirm','making'),('making','completed'),
    ('completed','shipped'),('shipped','picked_up')
  )) is not true then raise exception 'invalid_transition'; end if;
  select * into o from cat_shop_private.orders
    where mode = p_mode and trade_no = p_trade_no for update;
  if not found or o.status is distinct from p_from or o.paid_at is null then
    raise exception 'invalid_transition';
  end if;
  if exists(select 1 from cat_shop_private.mail m where m.order_id = o.id and m.status = p_from
    and m.sent_at is null and m.failed_at is null and m.claimed_at > clock_timestamp() - interval '5 minutes') then
    raise exception 'mail_busy';
  end if;
  update cat_shop_private.orders set status = p_to,
    history = history || jsonb_build_object('status',p_to,'at',clock_timestamp(),'owner',p_owner)
    where id = o.id returning * into o;
  return cat_shop_private.project(o,true);
end $$;

create or replace function cat_shop_private.mail_event(
  p_mode text,p_trade_no text,p_status text,p_action text,p_claim uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  o cat_shop_private.orders;
  stamp timestamptz;
begin
  if p_mode is distinct from 'production' or p_claim is null then return false; end if;
  select * into o from cat_shop_private.orders
    where mode = p_mode and trade_no = p_trade_no for update;
  if not found or o.paid_at is null or o.status is distinct from p_status then return false; end if;
  stamp := clock_timestamp();
  if p_action = 'claim' then
    insert into cat_shop_private.mail as m (order_id,status,claim,claimed_at)
      values (o.id,p_status,p_claim,stamp)
      on conflict(order_id,status) do update
        set claim = excluded.claim, claimed_at = excluded.claimed_at, failed_at = null
        where m.sent_at is null and m.claim <> excluded.claim
          and (m.failed_at is not null or m.claimed_at <= stamp - interval '5 minutes');
  elsif p_action in ('sent','fail') then
    update cat_shop_private.mail
       set sent_at = case when p_action = 'sent' then stamp end,
           failed_at = case when p_action = 'fail' then stamp end
     where order_id = o.id and status = p_status and claim = p_claim
       and sent_at is null and failed_at is null;
  else
    return false;
  end if;
  return found;
end $$;

-- Only the non-privileged wrappers are in the exposed schema.
create or replace function public.pay_shop_create(
  p_mode text,p_request_id uuid,p_access_hash text,p_account uuid,p_payload_hash text,p_trade_no text,
  p_total integer,p_payment text,p_cat_name text,p_design jsonb,p_customer jsonb,p_price_snapshot jsonb,p_session uuid default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select cat_shop_private.create_order(p_mode,p_request_id,p_access_hash,p_account,p_payload_hash,p_trade_no,
    p_total,p_payment,p_cat_name,p_design,p_customer,p_price_snapshot,p_session)
$$;
create or replace function public.pay_shop_get(
  p_mode text,p_trade_no text)
returns jsonb language sql security invoker set search_path = '' as $$
  select cat_shop_private.get_order(p_mode,p_trade_no)
$$;
create or replace function public.pay_shop_receipt(
  p_mode text,p_request_id uuid,p_access_hash text)
returns jsonb language sql security invoker set search_path = '' as $$
  select cat_shop_private.receipt(p_mode,p_request_id,p_access_hash)
$$;
create or replace function public.pay_shop_owner_get(
  p_mode text,p_trade_no text,p_owner uuid,p_session uuid default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select cat_shop_private.owner_get(p_mode,p_trade_no,p_owner,p_session)
$$;
create or replace function public.pay_shop_list(
  p_mode text,p_account uuid,p_owner uuid,p_before timestamptz default null,p_session uuid default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select cat_shop_private.list_orders(p_mode,p_account,p_owner,p_before,p_session)
$$;
create or replace function public.pay_shop_atm(
  p_mode text,p_trade_no text,p_total integer,p_provider text,p_info jsonb)
returns jsonb language sql security invoker set search_path = '' as $$
  select cat_shop_private.atm(p_mode,p_trade_no,p_total,p_provider,p_info)
$$;
create or replace function public.pay_shop_mark_paid(
  p_mode text,p_trade_no text,p_total integer,p_provider text)
returns jsonb language sql security invoker set search_path = '' as $$
  select cat_shop_private.mark_paid(p_mode,p_trade_no,p_total,p_provider)
$$;
create or replace function public.pay_shop_advance(
  p_mode text,p_trade_no text,p_owner uuid,p_from text,p_to text,p_session uuid default null)
returns jsonb language sql security invoker set search_path = '' as $$
  select cat_shop_private.advance(p_mode,p_trade_no,p_owner,p_from,p_to,p_session)
$$;
create or replace function public.pay_shop_mail(
  p_mode text,p_trade_no text,p_status text,p_action text,p_claim uuid)
returns boolean language sql security invoker set search_path = '' as $$
  select cat_shop_private.mail_event(p_mode,p_trade_no,p_status,p_action,p_claim)
$$;

-- Revoke defaults even in installations that automatically grant new routines.
revoke all on function cat_shop_private.require_owner(uuid,uuid),
  cat_shop_private.project(cat_shop_private.orders,boolean) from public, anon, authenticated, service_role;
revoke all on function public.pay_shop_create(text,uuid,text,uuid,text,text,integer,text,text,jsonb,jsonb,jsonb,uuid),
  cat_shop_private.create_order(text,uuid,text,uuid,text,text,integer,text,text,jsonb,jsonb,jsonb,uuid) from public, anon, authenticated, service_role;
grant execute on function public.pay_shop_create(text,uuid,text,uuid,text,text,integer,text,text,jsonb,jsonb,jsonb,uuid),
  cat_shop_private.create_order(text,uuid,text,uuid,text,text,integer,text,text,jsonb,jsonb,jsonb,uuid) to service_role;
revoke all on function public.pay_shop_get(text,text),
  cat_shop_private.get_order(text,text) from public, anon, authenticated, service_role;
grant execute on function public.pay_shop_get(text,text),
  cat_shop_private.get_order(text,text) to service_role;
revoke all on function public.pay_shop_receipt(text,uuid,text),
  cat_shop_private.receipt(text,uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.pay_shop_receipt(text,uuid,text),
  cat_shop_private.receipt(text,uuid,text) to service_role;
revoke all on function public.pay_shop_owner_get(text,text,uuid,uuid),
  cat_shop_private.owner_get(text,text,uuid,uuid) from public, anon, authenticated, service_role;
grant execute on function public.pay_shop_owner_get(text,text,uuid,uuid),
  cat_shop_private.owner_get(text,text,uuid,uuid) to service_role;
revoke all on function public.pay_shop_list(text,uuid,uuid,timestamptz,uuid),
  cat_shop_private.list_orders(text,uuid,uuid,timestamptz,uuid) from public, anon, authenticated, service_role;
grant execute on function public.pay_shop_list(text,uuid,uuid,timestamptz,uuid),
  cat_shop_private.list_orders(text,uuid,uuid,timestamptz,uuid) to service_role;
revoke all on function public.pay_shop_atm(text,text,integer,text,jsonb),
  cat_shop_private.atm(text,text,integer,text,jsonb) from public, anon, authenticated, service_role;
grant execute on function public.pay_shop_atm(text,text,integer,text,jsonb),
  cat_shop_private.atm(text,text,integer,text,jsonb) to service_role;
revoke all on function public.pay_shop_mark_paid(text,text,integer,text),
  cat_shop_private.mark_paid(text,text,integer,text) from public, anon, authenticated, service_role;
grant execute on function public.pay_shop_mark_paid(text,text,integer,text),
  cat_shop_private.mark_paid(text,text,integer,text) to service_role;
revoke all on function public.pay_shop_advance(text,text,uuid,text,text,uuid),
  cat_shop_private.advance(text,text,uuid,text,text,uuid) from public, anon, authenticated, service_role;
grant execute on function public.pay_shop_advance(text,text,uuid,text,text,uuid),
  cat_shop_private.advance(text,text,uuid,text,text,uuid) to service_role;
revoke all on function public.pay_shop_mail(text,text,text,text,uuid),
  cat_shop_private.mail_event(text,text,text,text,uuid) from public, anon, authenticated, service_role;
grant execute on function public.pay_shop_mail(text,text,text,text,uuid),
  cat_shop_private.mail_event(text,text,text,text,uuid) to service_role;
commit;
