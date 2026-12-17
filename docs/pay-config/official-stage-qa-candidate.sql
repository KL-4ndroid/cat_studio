-- CFG04: isolated official-stage diagnostic attempts, NOT a production migration.
-- No customer PII, production orders, payment authority, or manufacturing release.
begin;
create schema cat_pay_stage_qa_private;
revoke all on schema cat_pay_stage_qa_private from public,anon,authenticated,service_role;
grant usage on schema cat_pay_stage_qa_private to service_role;
create table cat_pay_stage_qa_private.allowed_owners(user_id uuid primary key,active boolean not null default false);
create table cat_pay_stage_qa_private.attempts(
 id uuid primary key, owner_id uuid not null, trade_no text not null unique check(trade_no ~ '^CTS[0-9A-F]{16}$'),
 merchant_id text not null default '3002607' check(merchant_id='3002607'),
 trade_date text not null check(trade_date ~ '^[0-9]{4}/[0-9]{2}/[0-9]{2} [0-9]{2}:[0-9]{2}:[0-9]{2}$'),
 total integer not null default 880 check(total=880), payment text not null check(payment in ('Credit','ATM')),
 atm_expiry_days integer not null default 3 check(atm_expiry_days=3),
 manufacturing_released boolean not null default false check(not manufacturing_released),
 created_at timestamptz not null default now()
);
create table cat_pay_stage_qa_private.evidence(
 trade_no text not null references cat_pay_stage_qa_private.attempts(trade_no),
 source text not null check(source in ('atm_notice','atm_query','return_url','query_response')),
 digest text not null check(digest ~ '^[0-9a-f]{64}$'),
 classification text not null, provider_trade text check(provider_trade ~ '^[0-9]{1,20}$'),
 amount integer not null check(amount=880), received_at timestamptz not null default now(),
 primary key(trade_no,source,digest),
 check((source='atm_notice' and classification in ('atm_issued_candidate','atm_not_confirmed'))
 or (source='atm_query' and classification='atm_query_unverified')
 or (source='return_url' and classification in ('simulation_ignored','not_confirmed','payment_reported'))
 or (source='query_response' and classification in ('not_confirmed','unknown_or_failed','payment_reported')))
);
create table cat_pay_stage_qa_private.query_attempts(
 id bigint generated always as identity primary key,
 trade_no text not null references cat_pay_stage_qa_private.attempts(trade_no),
 kind text not null check(kind in ('atm','payment')), requested_at timestamptz not null default now()
);
alter table cat_pay_stage_qa_private.query_attempts enable row level security;
alter table cat_pay_stage_qa_private.allowed_owners enable row level security;
alter table cat_pay_stage_qa_private.attempts enable row level security;
alter table cat_pay_stage_qa_private.evidence enable row level security;
revoke all on all tables in schema cat_pay_stage_qa_private from public,anon,authenticated,service_role;
create function cat_pay_stage_qa_private.check_owner(p_user uuid,p_session uuid) returns void language plpgsql security definer set search_path='' as $qa$
begin
 perform 1 from auth.users where id=p_user and email_confirmed_at is not null and not is_anonymous and role='authenticated' and (banned_until is null or banned_until<=now()) for share;
 if not found then raise exception 'stage_forbidden'; end if;
 perform 1 from auth.sessions where id=p_session and user_id=p_user and (not_after is null or not_after>now()) for share;
 if not found or public.cat_account_session_active(p_user,p_session) is distinct from true then raise exception 'stage_forbidden'; end if;
 perform 1 from public.studio_members where user_id=p_user and role='owner' and active for share;
 if not found then raise exception 'stage_forbidden'; end if;
 perform 1 from cat_pay_stage_qa_private.allowed_owners where user_id=p_user and active for update;
 if not found then raise exception 'stage_forbidden'; end if;
end;$qa$;
create function cat_pay_stage_qa_private.projection(p_trade text) returns jsonb language sql stable security definer set search_path='' as $qa$
 select jsonb_build_object('id',a.id,'tradeNo',a.trade_no,'tradeDate',a.trade_date,'merchantId',a.merchant_id,'total',a.total,'payment',a.payment,'atmExpiryDays',a.atm_expiry_days,'mode','stage','state','awaiting_stage_payment','manufacturingReleased',false,'canPersistPayment',false,
 'evidence',coalesce((select jsonb_agg(jsonb_build_object('source',e.source,'classification',e.classification,'digest',e.digest,'receivedAt',e.received_at) order by e.received_at,e.source,e.digest) from cat_pay_stage_qa_private.evidence e where e.trade_no=a.trade_no),'[]'::jsonb))
 from cat_pay_stage_qa_private.attempts a where a.trade_no=p_trade
$qa$;
create function cat_pay_stage_qa_private.create_attempt(p_user uuid,p_session uuid,p_id uuid,p_trade text,p_payment text) returns jsonb language plpgsql security definer set search_path='' as $qa$
declare a cat_pay_stage_qa_private.attempts%rowtype;
begin
 perform cat_pay_stage_qa_private.check_owner(p_user,p_session);
 if p_id is null or p_trade is null or p_trade !~ '^CTS[0-9A-F]{16}$' or p_payment is null or p_payment not in ('Credit','ATM') then raise exception 'stage_invalid'; end if;
 -- Global serialized quota. Retry same request does not consume a new slot.
 perform pg_catalog.pg_advisory_xact_lock(485019,4);
 select * into a from cat_pay_stage_qa_private.attempts where id=p_id;
 if found then
  if a.owner_id<>p_user or a.payment<>p_payment then raise exception 'stage_conflict'; end if;
  return cat_pay_stage_qa_private.projection(a.trade_no);
 end if;
 if (select count(*) from cat_pay_stage_qa_private.attempts)>=100 or (select count(*) from cat_pay_stage_qa_private.attempts where created_at>now()-interval '24 hours')>=20 then raise exception 'stage_limit'; end if;
 insert into cat_pay_stage_qa_private.attempts(id,owner_id,trade_no,trade_date,payment) values(p_id,p_user,p_trade,to_char(now() at time zone 'Asia/Taipei','YYYY/MM/DD HH24:MI:SS'),p_payment);
 return cat_pay_stage_qa_private.projection(p_trade);
end;$qa$;
create function cat_pay_stage_qa_private.read_attempt(p_user uuid,p_session uuid,p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $qa$
declare t text;
begin
 perform cat_pay_stage_qa_private.check_owner(p_user,p_session);
 select trade_no into t from cat_pay_stage_qa_private.attempts where id=p_id and owner_id=p_user;
 if not found then raise exception 'stage_not_found'; end if;
 return cat_pay_stage_qa_private.projection(t);
end;$qa$;
-- Service-role boundary for future verified callback/query transport only.
-- Public stage credentials are shared: evidence is diagnostic, never financial authority.
create function cat_pay_stage_qa_private.record_evidence(p_trade text,p_source text,p_digest text,p_classification text,p_provider text,p_amount integer,p_method text) returns text language plpgsql security definer set search_path='' as $qa$
declare a cat_pay_stage_qa_private.attempts%rowtype; e cat_pay_stage_qa_private.evidence%rowtype;
begin
 select * into a from cat_pay_stage_qa_private.attempts where trade_no=p_trade for update;
 if not found or p_amount is distinct from a.total or p_method is distinct from a.payment or (p_source in ('atm_notice','atm_query') and a.payment<>'ATM') then raise exception 'stage_mismatch'; end if;
 if p_source is null or p_digest is null or p_classification is null then raise exception 'stage_invalid'; end if;
 if p_classification in ('payment_reported','atm_issued_candidate') and p_provider is null then raise exception 'stage_invalid'; end if;
 select * into e from cat_pay_stage_qa_private.evidence where trade_no=p_trade and source=p_source and digest=p_digest;
 if found then
  if e.classification is distinct from p_classification or e.provider_trade is distinct from p_provider or e.amount is distinct from p_amount then raise exception 'stage_conflict'; end if;
  return 'already_recorded';
 end if;
 if (select count(*) from cat_pay_stage_qa_private.evidence where trade_no=p_trade)>=32 then raise exception 'stage_limit'; end if;
 insert into cat_pay_stage_qa_private.evidence(trade_no,source,digest,classification,provider_trade,amount) values(p_trade,p_source,p_digest,p_classification,p_provider,p_amount);
 return 'recorded';
end;$qa$;
-- Reserve before any outbound query, including failures; no automatic retry.
create function cat_pay_stage_qa_private.reserve_query(p_user uuid,p_session uuid,p_id uuid,p_kind text) returns jsonb language plpgsql security definer set search_path='' as $qa$
declare a cat_pay_stage_qa_private.attempts%rowtype;
begin
 perform cat_pay_stage_qa_private.check_owner(p_user,p_session);
 select * into a from cat_pay_stage_qa_private.attempts where id=p_id and owner_id=p_user for update;
 if not found then raise exception 'stage_not_found'; end if;
 if p_kind is null or p_kind not in ('atm','payment') or (p_kind='atm' and a.payment<>'ATM') then raise exception 'stage_invalid'; end if;
 perform pg_catalog.pg_advisory_xact_lock(485019,5);
 if exists(select 1 from cat_pay_stage_qa_private.query_attempts where trade_no=a.trade_no and requested_at>now()-interval '60 seconds') or
 (select count(*) from cat_pay_stage_qa_private.query_attempts where trade_no=a.trade_no)>=10 or
 (select count(*) from cat_pay_stage_qa_private.query_attempts where requested_at>now()-interval '24 hours')>=100 then raise exception 'stage_limit'; end if;
 insert into cat_pay_stage_qa_private.query_attempts(trade_no,kind) values(a.trade_no,p_kind);
 return cat_pay_stage_qa_private.projection(a.trade_no);
end;$qa$;
revoke all on all functions in schema cat_pay_stage_qa_private from public,anon,authenticated,service_role;
grant execute on function cat_pay_stage_qa_private.create_attempt(uuid,uuid,uuid,text,text),cat_pay_stage_qa_private.read_attempt(uuid,uuid,uuid),cat_pay_stage_qa_private.projection(text),cat_pay_stage_qa_private.record_evidence(text,text,text,text,text,integer,text) to service_role;
create function public.cat_pay_stage_qa_create(p_user uuid,p_session uuid,p_id uuid,p_trade text,p_payment text) returns jsonb language sql security invoker set search_path='' as $qa$ select cat_pay_stage_qa_private.create_attempt(p_user,p_session,p_id,p_trade,p_payment) $qa$;
create function public.cat_pay_stage_qa_read(p_user uuid,p_session uuid,p_id uuid) returns jsonb language sql security invoker set search_path='' as $qa$ select cat_pay_stage_qa_private.read_attempt(p_user,p_session,p_id) $qa$;
create function public.cat_pay_stage_qa_by_trade(p_trade text) returns jsonb language sql security invoker set search_path='' as $qa$ select cat_pay_stage_qa_private.projection(p_trade) $qa$;
create function public.cat_pay_stage_qa_record(p_trade text,p_source text,p_digest text,p_classification text,p_provider text,p_amount integer,p_method text) returns text language sql security invoker set search_path='' as $qa$ select cat_pay_stage_qa_private.record_evidence(p_trade,p_source,p_digest,p_classification,p_provider,p_amount,p_method) $qa$;
revoke all on function public.cat_pay_stage_qa_create(uuid,uuid,uuid,text,text),public.cat_pay_stage_qa_read(uuid,uuid,uuid),public.cat_pay_stage_qa_by_trade(text),public.cat_pay_stage_qa_record(text,text,text,text,text,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_stage_qa_create(uuid,uuid,uuid,text,text),public.cat_pay_stage_qa_read(uuid,uuid,uuid),public.cat_pay_stage_qa_by_trade(text),public.cat_pay_stage_qa_record(text,text,text,text,text,integer,text) to service_role;
grant execute on function cat_pay_stage_qa_private.reserve_query(uuid,uuid,uuid,text) to service_role;
create function public.cat_pay_stage_qa_reserve_query(p_user uuid,p_session uuid,p_id uuid,p_kind text) returns jsonb language sql security invoker set search_path='' as $qa$ select cat_pay_stage_qa_private.reserve_query(p_user,p_session,p_id,p_kind) $qa$;
revoke all on function public.cat_pay_stage_qa_reserve_query(uuid,uuid,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_pay_stage_qa_reserve_query(uuid,uuid,uuid,text) to service_role;
notify pgrst,'reload schema';
commit;
