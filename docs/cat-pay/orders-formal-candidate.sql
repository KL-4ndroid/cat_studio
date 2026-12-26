-- CAT-PAY formal orders. Owner approved 2026-12-27. Flag remains off.
-- Single transaction, new schema only, no existing tables touched.
begin;
create schema if not exists cat_orders;
create table if not exists cat_orders.orders (
  id uuid primary key default gen_random_uuid(),
  trade_no text unique not null,
  provider_trade_no text,
  status text not null default 'awaiting_payment'
    check (status in ('awaiting_payment','pending_confirm','making','completed','shipped','picked_up','cancelled','refunded')),
  total integer not null check (total > 0),
  payment text not null check (payment in ('Credit','ATM')),
  cat_name text, design jsonb, customer jsonb not null,
  price_snapshot jsonb not null,
  history jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);
create table if not exists cat_orders.email_log (
  id bigint generated always as identity primary key,
  order_id uuid references cat_orders.orders(id),
  status text, recipient text, subject text, simulated boolean not null default true,
  created_at timestamptz not null default now()
);
alter table cat_orders.orders enable row level security;
alter table cat_orders.email_log enable row level security;
revoke all on schema cat_orders from public, anon, authenticated;
revoke all on all tables in schema cat_orders from public, anon, authenticated;

create or replace function public.pay_create_order(p_trade_no text,p_total int,p_payment text,p_cat_name text,p_design jsonb,p_customer jsonb,p_price_snapshot jsonb)
returns jsonb language plpgsql security definer set search_path=cat_orders,public as $$
declare r cat_orders.orders;
begin
 insert into cat_orders.orders(trade_no,total,payment,cat_name,design,customer,price_snapshot,history)
 values(p_trade_no,p_total,p_payment,p_cat_name,p_design,p_customer,p_price_snapshot,jsonb_build_array(jsonb_build_object('status','awaiting_payment','at',now())))
 on conflict (trade_no) do update set trade_no=excluded.trade_no returning * into r;
 return jsonb_build_object('trade_no',r.trade_no,'total',r.total,'status',r.status);
end $$;
create or replace function public.pay_get_order(p_trade_no text)
returns jsonb language sql security definer set search_path=cat_orders,public as $$
 select jsonb_build_object('trade_no',trade_no,'total',total,'status',status) from cat_orders.orders where trade_no=p_trade_no $$;
create or replace function public.pay_mark_paid(p_trade_no text,p_provider_trade_no text)
returns jsonb language plpgsql security definer set search_path=cat_orders,public as $$
declare r cat_orders.orders;
begin
 update cat_orders.orders set status='pending_confirm',provider_trade_no=p_provider_trade_no,paid_at=now(),
  history=history||jsonb_build_array(jsonb_build_object('status','pending_confirm','at',now()))
 where trade_no=p_trade_no and status='awaiting_payment' returning * into r;
 if r.id is null then select * into r from cat_orders.orders where trade_no=p_trade_no; end if;
 return jsonb_build_object('trade_no',r.trade_no,'status',r.status);
end $$;
revoke all on function public.pay_create_order(text,int,text,text,jsonb,jsonb,jsonb) from public,anon,authenticated;
revoke all on function public.pay_get_order(text) from public,anon,authenticated;
revoke all on function public.pay_mark_paid(text,text) from public,anon,authenticated;
grant execute on function public.pay_create_order(text,int,text,text,jsonb,jsonb,jsonb) to service_role;
grant execute on function public.pay_get_order(text) to service_role;
grant execute on function public.pay_mark_paid(text,text) to service_role;
commit;
