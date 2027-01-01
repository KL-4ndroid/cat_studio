-- Run only against a NEW local DB. No HTTP, real payments or live data.
-- psql -X -v ON_ERROR_STOP=1 -d cat_pay_shop_test -f tests/fulfilment-postgres.sql
\set ON_ERROR_STOP on
do $$
begin
  if current_database() not in ('cat_pay_shop_test','cat_pay_tx_test')
     or to_regnamespace('cat_shop_private') is not null
     or to_regnamespace('cat_orders') is not null
     or to_regnamespace('cat_cms') is not null
     or to_regclass('public.studio_members') is not null then
    raise exception 'empty_disposable_database_required';
  end if;
  if not exists(select from pg_roles where rolname='anon') then create role anon nologin; end if;
  if not exists(select from pg_roles where rolname='authenticated') then create role authenticated nologin; end if;
  if not exists(select from pg_roles where rolname='service_role') then create role service_role nologin bypassrls; end if;
end $$;
set plpgsql.check_asserts = on;

create table public.studio_config(singleton boolean primary key,active_version uuid);
insert into public.studio_config values (true,'00000000-0000-4000-8000-000000000042');
-- Deterministic substitute for the installed ACC user + session check.
create function public.test_session(actor uuid) returns uuid language sql strict as $$
  select ('10000000' || substr(actor::text,9))::uuid
$$;
create function public.cat_account_session_active(p_actor uuid,p_session uuid)
returns boolean language sql as $$
  select p_actor is not null and p_session = public.test_session(p_actor)
$$;
create table public.studio_members(user_id uuid primary key,role text not null,active boolean not null);
insert into public.studio_members values
 ('00000000-0000-4000-8000-000000000001','owner',true),
 ('00000000-0000-4000-8000-000000000002','staff',true),
 ('00000000-0000-4000-8000-000000000003','owner',false);
create schema cat_cms;
create table cat_cms.config_active(scope text primary key,release_id bigint,revision bigint);
create table cat_cms.config_releases(id bigint primary key,payload jsonb);
insert into cat_cms.config_active values ('site',1,1);
insert into cat_cms.config_releases values
 (1,'{"commerce":{"singlePrice":450,"pairPrice":880,"shippingFee":0,"shippingMethod":"seven_eleven"}}'),
 (2,'{"commerce":{"singlePrice":450,"pairPrice":880,"shippingFee":80,"shippingMethod":"seven_eleven"}}');

-- Seed only the disposable fixture. The new bundle may not rewrite the old
-- ledger or let the old authority mark new orders paid.
\ir ../docs/cat-pay/orders-formal-candidate.sql
insert into cat_orders.orders(trade_no,total,payment,customer,price_snapshot)
 values ('LEGACY01',880,'Credit','{}','{}');
\ir ../docs/cat-pay/fulfilment.sql

do $$
declare
  role_name text;
  r record;
begin
  assert (select count(*)=9 from pg_proc where pronamespace='public'::regnamespace
          and proname like 'pay_shop_%' and not prosecdef);
  for r in select oid,pronamespace from pg_proc where pronamespace='cat_shop_private'::regnamespace
    or (pronamespace='public'::regnamespace and proname like 'pay_shop_%') loop
    assert not has_function_privilege('anon',r.oid,'execute');
    assert not has_function_privilege('authenticated',r.oid,'execute');
    if r.pronamespace='public'::regnamespace then
      assert has_function_privilege('service_role',r.oid,'execute');
    end if;
  end loop;
  foreach role_name in array array['anon','authenticated','service_role'] loop
    assert not exists (
      select 1 from pg_class
       where relnamespace='cat_shop_private'::regnamespace and relkind='r'
         and (not relrowsecurity or has_table_privilege(role_name,oid,'select,insert,update,delete,truncate,references,trigger'))
    );
  end loop;
end $$;
set role anon;
do $$
begin
  begin perform public.pay_shop_get('production','A1'); raise exception 'unexpected direct grant';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
set role authenticated;
do $$
begin
  begin perform public.pay_shop_list('production',null,null); raise exception 'unexpected direct grant';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- Ordinary SECURITY INVOKER test helper. No elevated permissions.
create function public.test_shop_create(
 p_mode text,p_trade text,p_id uuid,p_account uuid default null,
 p_method text default 'Credit',p_unit int default 450,p_qty int default 2,
 p_total int default 900,p_access text default repeat('a',64),p_payload text default repeat('b',64),
 p_side text default 'left',p_rev int default 1,p_shipping int default 0,p_extra jsonb default '{}')
returns jsonb language sql security invoker set search_path='' as $$
  select public.pay_shop_create(
    p_mode,p_id,p_access,p_account,p_payload,p_trade,p_total,p_method,'SYNTHETIC',
    '{"version":4}', '{"name":"TEST","phone":"0900000000","email":"cat@example.invalid","store":{"id":"012345","name":"SAMPLE","address":"SAMPLE","verified":true}}',
    jsonb_build_object('qty',p_qty,'spec','single','side',p_side,'hardware','pin','unit',p_unit,
      'shipping',p_shipping,'revision',p_rev,'render','{"pearls":true}'::jsonb,'tradeDate','2026/12/31 14:20:30') || p_extra, public.test_session(p_account)
  )
$$;
revoke all on function public.test_shop_create from public,anon,authenticated;
grant execute on function public.test_shop_create to service_role;

set role service_role;
do $$
declare
  req uuid := '00000000-0000-4000-8000-000000000010';
  member uuid := '00000000-0000-4000-8000-000000000011';
  owner_id uuid := '00000000-0000-4000-8000-000000000001';
  staff uuid := '00000000-0000-4000-8000-000000000002';
  inactive uuid := '00000000-0000-4000-8000-000000000003';
  a jsonb;
  b jsonb;
  rows jsonb;
begin
  begin perform 1 from cat_shop_private.orders; raise exception 'unexpected direct grant';
  exception when insufficient_privilege then null; end;
  a := public.test_shop_create('production','A1',req,member);
  assert a->>'status'='awaiting_payment' and a->>'account_id'=member::text and a->>'request_id'=req::text;
  assert a->>'total'='900' and a#>>'{price_snapshot,qty}'='2' and a#>>'{customer,store,id}'='012345';
  assert not (a ?| array['access_hash','payload_hash','claim']);
  assert public.test_shop_create('production','NEWNUMBER',req,member) = a;
  assert public.pay_shop_get('production','NEWNUMBER') is null;
  assert public.pay_shop_get('stage','A1') is null;
  assert public.pay_shop_receipt('production',req,repeat('a',64)) = a;
  assert public.pay_shop_receipt('production',req,repeat('c',64)) is null;
  assert public.pay_shop_receipt('stage',req,repeat('a',64)) is null;
  begin perform public.test_shop_create('production','X',req,null);
    raise exception 'wrong account accepted'; exception when raise_exception then assert sqlerrm='request_conflict'; end;
  begin perform public.test_shop_create('production','X',req,member,p_access=>repeat('c',64));
    raise exception 'wrong access accepted'; exception when raise_exception then assert sqlerrm='request_conflict'; end;
  begin perform public.test_shop_create('production','X',req,member,p_payload=>repeat('c',64));
    raise exception 'wrong payload accepted'; exception when raise_exception then assert sqlerrm='request_conflict'; end;
  begin perform public.test_shop_create('production','X',gen_random_uuid(),p_total=>899);
    raise exception 'wrong total accepted'; exception when raise_exception then assert sqlerrm='quote_changed'; end;
  begin perform public.test_shop_create('production','X',gen_random_uuid(),p_side=>'both');
    raise exception 'ambiguous side accepted'; exception when raise_exception then assert sqlerrm='invalid_fields'; end;
  begin perform public.test_shop_create('production','X',gen_random_uuid(),p_qty=>6,p_total=>2700);
    raise exception 'bad quantity accepted'; exception when raise_exception then assert sqlerrm='invalid_fields'; end;

  b := public.test_shop_create('stage','S1',req,member);
  assert a->>'id' <> b->>'id';
  assert public.pay_shop_get('production','S1') is null;
  assert public.pay_shop_owner_get('production','A1',owner_id,public.test_session(owner_id))=a;
  assert public.pay_shop_list('production',staff,null,null,public.test_session(staff))='[]'::jsonb;
  rows := public.pay_shop_list('production',member,null,null,public.test_session(member));
  assert jsonb_array_length(rows)=1 and rows#>>'{0,trade_no}'='A1';
  assert not ((rows->0) ?| array['customer','design','atm_info','access_hash','payload_hash']);
  assert public.pay_shop_list('production',member,null,(a->>'created_at')::timestamptz,public.test_session(member))='[]'::jsonb;
  assert public.pay_shop_list('production',null,owner_id,null,public.test_session(owner_id))=rows;
  begin perform public.pay_shop_list('production',member,null,null,public.test_session(staff));
    raise exception 'cross-account session'; exception when insufficient_privilege then null; end;
  begin perform public.pay_shop_owner_get('production','A1',owner_id,null);
    raise exception 'missing owner session'; exception when insufficient_privilege then null; end;
  begin perform public.pay_shop_list('production',null,null); raise exception 'missing identity';
  exception when insufficient_privilege then null; end;
  begin perform public.pay_shop_list('production',member,owner_id); raise exception 'mixed identity';
  exception when insufficient_privilege then null; end;
  begin perform public.pay_shop_owner_get('production','A1',staff,public.test_session(staff)); raise exception 'staff access';
  exception when insufficient_privilege then null; end;
  begin perform public.pay_shop_list('production',null,inactive,null,public.test_session(inactive)); raise exception 'inactive owner access';
  exception when insufficient_privilege then null; end;

  perform public.pay_mark_paid('A1','123');
  assert public.pay_shop_get('production','A1')=a;
  assert not public.pay_shop_mail('production','A1','awaiting_payment','claim',gen_random_uuid());
  begin perform public.pay_shop_advance('production','A1',owner_id,'pending_confirm','making',public.test_session(owner_id));
    raise exception 'unpaid release'; exception when raise_exception then assert sqlerrm='invalid_transition'; end;
  begin perform public.pay_shop_mark_paid('production','A1',899,'123');
    raise exception 'amount mismatch'; exception when raise_exception then assert sqlerrm='payment_conflict'; end;
  begin perform public.pay_shop_mark_paid('stage','A1',900,'123');
    raise exception 'cross-mode receipt'; exception when raise_exception then assert sqlerrm='payment_conflict'; end;

  b := public.pay_shop_mark_paid('stage','S1',900,'123');
  assert b->>'status'='pending_confirm' and b->>'paid_at' is not null;
  assert not public.pay_shop_mail('stage','S1','pending_confirm','claim',gen_random_uuid());
  begin perform public.pay_shop_advance('stage','S1',owner_id,'pending_confirm','making',public.test_session(owner_id));
    raise exception 'stage release'; exception when raise_exception then assert sqlerrm='invalid_transition'; end;
  a := public.pay_shop_mark_paid('production','A1',900,'123');
  assert a->>'status'='pending_confirm' and a->>'provider_trade_no'='123';
  assert jsonb_array_length(a->'history')=2;
  assert public.pay_shop_mark_paid('production','A1',900,'123')=a;
  begin perform public.pay_shop_mark_paid('production','A1',900,'456');
    raise exception 'provider mismatch'; exception when raise_exception then assert sqlerrm='payment_conflict'; end;
  perform public.test_shop_create('production','A2',gen_random_uuid());
  begin perform public.pay_shop_mark_paid('production','A2',900,'123');
    raise exception 'provider reused'; exception when unique_violation then null; end;
  assert public.pay_shop_get('production','A2')->>'status'='awaiting_payment';
end $$;
reset role;

-- A re-install must not mutate existing rows or event history.
\ir ../docs/cat-pay/fulfilment.sql
update cat_cms.config_active set release_id=2,revision=2 where scope='site';
set role service_role;
do $$
declare
  req uuid := '00000000-0000-4000-8000-000000000010';
  member uuid := '00000000-0000-4000-8000-000000000011';
  owner_id uuid := '00000000-0000-4000-8000-000000000001';
  staff uuid := '00000000-0000-4000-8000-000000000002';
  c1 uuid := gen_random_uuid();
  c2 uuid := gen_random_uuid();
  a jsonb;
  b jsonb;
  atm jsonb := jsonb_build_object('bank','012','account','0123456789012345',
                  'expires',to_char((now() at time zone 'Asia/Taipei') + interval '1 day','YYYY/MM/DD'));
begin
  a := public.test_shop_create('production','X',req,member);
  assert a->>'trade_no'='A1' and a->>'status'='pending_confirm' and a->>'total'='900';
  begin perform public.test_shop_create('production','X',gen_random_uuid());
    raise exception 'stale quote'; exception when raise_exception then assert sqlerrm='quote_changed'; end;
  perform public.test_shop_create('production','ATM1',gen_random_uuid(),
    p_method=>'ATM',p_total=>980,p_rev=>2,p_shipping=>80);
  begin perform public.pay_shop_atm('production','ATM1',980,'A123',atm||'{"expires":"2001/01/01"}');
    raise exception 'expired account'; exception when raise_exception then assert sqlerrm='atm_expired'; end;
  begin perform public.pay_shop_atm('production','ATM1',978,'A123',atm);
    raise exception 'bad ATM total'; exception when raise_exception then assert sqlerrm='payment_conflict'; end;
  begin perform public.pay_shop_atm('production','A2',900,'A123',atm);
    raise exception 'non-ATM'; exception when raise_exception then assert sqlerrm='payment_conflict'; end;
  b := public.pay_shop_atm('production','ATM1',980,'A123',atm);
  assert b->'atm_info'=atm and b->>'status'='awaiting_payment' and b->>'paid_at' is null;
  assert public.pay_shop_atm('production','ATM1',980,'A123',atm)=b;
  begin perform public.pay_shop_atm('production','ATM1',980,'A123',atm||'{"bank":"013"}');
    raise exception 'overwritten ATM'; exception when raise_exception then assert sqlerrm='payment_conflict'; end;
  begin perform public.pay_shop_mark_paid('production','ATM1',980,'A124');
    raise exception 'ATM provider changed'; exception when raise_exception then assert sqlerrm='payment_conflict'; end;
  b := public.pay_shop_mark_paid('production','ATM1',980,'A123');
  assert b->>'status'='pending_confirm' and b->>'paid_at' is not null;
  assert public.pay_shop_atm('production','ATM1',980,'A123',atm)=b;

  assert public.pay_shop_mail('production','A1','pending_confirm','claim',c1);
  assert not public.pay_shop_mail('production','A1','pending_confirm','claim',c1);
  assert not public.pay_shop_mail('production','A1','pending_confirm','claim',c2);
  assert not public.pay_shop_mail('production','A1','pending_confirm','sent',c2);
  assert public.pay_shop_mail('production','A1','pending_confirm','fail',c1);
  assert public.pay_shop_mail('production','A1','pending_confirm','claim',c2);
  assert not public.pay_shop_mail('production','A1','pending_confirm','sent',c1);
  assert public.pay_shop_mail('production','A1','pending_confirm','sent',c2);
  assert not public.pay_shop_mail('production','A1','pending_confirm','claim',gen_random_uuid());
  assert public.pay_shop_get('production','A1')->>'mail_sent'='true';
  begin perform public.pay_shop_advance('production','A1',staff,'pending_confirm','making',public.test_session(staff));
    raise exception 'staff release'; exception when insufficient_privilege then null; end;
  begin perform public.pay_shop_advance('production','A1',owner_id,'pending_confirm','shipped',public.test_session(owner_id));
    raise exception 'skipped state'; exception when raise_exception then assert sqlerrm='invalid_transition'; end;
  b := public.pay_shop_advance('production','A1',owner_id,'pending_confirm','making',public.test_session(owner_id));
  assert b->>'status'='making' and b->>'mail_sent'='false';
  assert not public.pay_shop_mail('production','A1','pending_confirm','claim',c1);
  begin perform public.pay_shop_advance('production','A1',owner_id,'pending_confirm','making',public.test_session(owner_id));
    raise exception 'stale state'; exception when raise_exception then assert sqlerrm='invalid_transition'; end;
  perform public.pay_shop_advance('production','A1',owner_id,'making','completed',public.test_session(owner_id));
  perform public.pay_shop_advance('production','A1',owner_id,'completed','shipped',public.test_session(owner_id));
  b := public.pay_shop_advance('production','A1',owner_id,'shipped','picked_up',public.test_session(owner_id));
  assert b->>'status'='picked_up' and jsonb_array_length(b->'history')=6;
  assert public.pay_shop_mark_paid('production','A1',900,'123')=b;
end $$;
reset role;
do $$
begin
  assert (select count(*)=1 from cat_orders.orders);
  assert (select status='awaiting_payment' from cat_orders.orders where trade_no='LEGACY01');
  assert (select count(*)=4 from cat_shop_private.orders);
  assert (select count(*)=1 from cat_shop_private.mail where sent_at is not null);
end $$;

set role service_role;
do $$
declare
  req uuid := gen_random_uuid();
  extra jsonb := jsonb_build_object('throttleKey',repeat('f',64),'paletteVersion','00000000-0000-4000-8000-000000000042');
  a jsonb;
  owner_id uuid := '00000000-0000-4000-8000-000000000001';
  batch jsonb;
begin
  begin perform public.test_shop_create('production','PAL',gen_random_uuid(),p_rev=>2,p_shipping=>80,
      p_total=>980,p_extra=>jsonb_build_object('paletteVersion',gen_random_uuid()));
    raise exception 'stale palette'; exception when raise_exception then assert sqlerrm='palette_changed'; end;
  a := public.test_shop_create('production','R1',req,p_rev=>2,p_shipping=>80,p_total=>980,p_extra=>extra);
  assert not ((a->'price_snapshot') ? 'throttleKey');
  for i in 2..5 loop
    perform public.test_shop_create('production','R'||i,gen_random_uuid(),p_rev=>2,p_shipping=>80,p_total=>980,p_extra=>extra);
  end loop;
  assert public.test_shop_create('production','R0',req,p_rev=>2,p_shipping=>80,p_total=>980,p_extra=>extra)=a;
  begin perform public.test_shop_create('production','R6',gen_random_uuid(),p_rev=>2,p_shipping=>80,p_total=>980,p_extra=>extra);
    raise exception 'missing rate limit'; exception when raise_exception then assert sqlerrm='rate_limited'; end;
  for i in 1..63 loop
    perform public.test_shop_create('stage','L'||i,gen_random_uuid(),p_rev=>2,p_shipping=>80,p_total=>980);
  end loop;
  batch := public.pay_shop_list('stage',null,owner_id,null,public.test_session(owner_id));
  assert jsonb_array_length(batch)=60;
  assert jsonb_array_length(public.pay_shop_list('stage',null,owner_id,
      (batch#>>'{59,created_at}')::timestamptz,public.test_session(owner_id)))=4;
end $$;
reset role;
