-- Disposable database candidate ONLY. Not a migration or approval for hosted application.
-- Stage orders cannot produce production state or manufacturing tasks.
begin;
create table public.cat_pay_stage_orders(
 request_id uuid primary key,
 access_hash text not null check(access_hash ~ '^[0-9a-f]{64}$'),
 input_hash text not null check(input_hash ~ '^[0-9a-f]{64}$'),
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object' and octet_length(snapshot::text)<=1100000),
 trade_no text not null unique check(trade_no ~ '^CTS[0-9A-F]{16}$'),
 trade_date text not null check(trade_date ~ '^[0-9]{4}/[0-9]{2}/[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$'),
 merchant_id text not null check(merchant_id ~ '^[0-9]{1,10}$'),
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
create table public.cat_pay_stage_events(
 trade_no text primary key references public.cat_pay_stage_orders(trade_no) on delete restrict,
 merchant_id text not null check(merchant_id ~ '^[0-9]{1,10}$'),
 provider_trade text not null check(provider_trade ~ '^[0-9]{1,32}$'),
 total integer not null check(total between 800 and 4080),
 created_at timestamptz not null default now(),
 unique(merchant_id,provider_trade)
);
alter table public.cat_pay_stage_orders enable row level security;
alter table public.cat_pay_stage_events enable row level security;
revoke all on public.cat_pay_stage_orders,public.cat_pay_stage_events from public,anon,authenticated,service_role;
grant select,insert on public.cat_pay_stage_orders,public.cat_pay_stage_events to service_role;

create function public.cat_pay_stage_projection(p_request uuid) returns jsonb language sql stable security invoker set search_path='' as $pay_stage$
 select jsonb_build_object('requestId',o.request_id,'tradeNo',o.trade_no,'tradeDate',o.trade_date,'merchantId',o.merchant_id,'total',o.total,'payment',o.payment,'state',case when e.trade_no is null then 'awaiting_stage_payment' else 'stage_paid' end)
 from public.cat_pay_stage_orders o left join public.cat_pay_stage_events e on e.trade_no=o.trade_no where o.request_id=p_request
$pay_stage$;
create function public.cat_pay_stage_create(p_request uuid,p_access text,p_input text,p_snapshot jsonb,p_trade text,p_date text,p_merchant text,p_quantity integer,p_delivery text,p_total integer,p_payment text) returns jsonb language plpgsql security invoker set search_path='' as $pay_stage$
 declare o public.cat_pay_stage_orders%rowtype;
 begin
  insert into public.cat_pay_stage_orders(request_id,access_hash,input_hash,snapshot,trade_no,trade_date,merchant_id,quantity,delivery,total,payment)
   values(p_request,p_access,p_input,p_snapshot,p_trade,p_date,p_merchant,p_quantity,p_delivery,p_total,p_payment) on conflict(request_id) do nothing;
  select * into strict o from public.cat_pay_stage_orders where request_id=p_request;
  if o.access_hash is distinct from p_access then raise exception 'not_found'; end if;
  if o.input_hash is distinct from p_input or o.snapshot is distinct from p_snapshot or o.merchant_id is distinct from p_merchant or o.total is distinct from p_total or o.payment is distinct from p_payment then raise exception 'request_conflict'; end if;
  return public.cat_pay_stage_projection(o.request_id);
 end;
$pay_stage$;
create function public.cat_pay_stage_status(p_request uuid,p_access text) returns jsonb language sql stable security invoker set search_path='' as $pay_stage$
 select public.cat_pay_stage_projection(o.request_id) from public.cat_pay_stage_orders o where o.request_id=p_request and o.access_hash=p_access
$pay_stage$;
create function public.cat_pay_stage_by_trade(p_trade text) returns jsonb language sql stable security invoker set search_path='' as $pay_stage$
 select public.cat_pay_stage_projection(o.request_id) from public.cat_pay_stage_orders o where o.trade_no=p_trade
$pay_stage$;
create function public.cat_pay_stage_record(p_trade text,p_provider_trade text,p_total integer,p_merchant text) returns text language plpgsql security invoker set search_path='' as $pay_stage$
 declare o public.cat_pay_stage_orders%rowtype; e public.cat_pay_stage_events%rowtype; changed integer;
 begin
  select * into o from public.cat_pay_stage_orders where trade_no=p_trade;
  if not found or o.total is distinct from p_total or o.merchant_id is distinct from p_merchant then raise exception 'payment_mismatch'; end if;
  insert into public.cat_pay_stage_events(trade_no,merchant_id,provider_trade,total) values(p_trade,p_merchant,p_provider_trade,p_total) on conflict do nothing;
  get diagnostics changed=row_count;
  select * into e from public.cat_pay_stage_events where trade_no=p_trade;
  if not found or e.provider_trade is distinct from p_provider_trade or e.merchant_id is distinct from p_merchant or e.total is distinct from p_total then raise exception 'payment_conflict'; end if;
  return case when changed=1 then 'recorded' else 'already_recorded' end;
 end;
$pay_stage$;
revoke all on function public.cat_pay_stage_projection(uuid), public.cat_pay_stage_create(uuid,text,text,jsonb,text,text,text,integer,text,integer,text), public.cat_pay_stage_status(uuid,text), public.cat_pay_stage_by_trade(text), public.cat_pay_stage_record(text,text,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_stage_projection(uuid), public.cat_pay_stage_create(uuid,text,text,jsonb,text,text,text,integer,text,integer,text), public.cat_pay_stage_status(uuid,text), public.cat_pay_stage_by_trade(text), public.cat_pay_stage_record(text,text,integer,text) to service_role;
commit;
