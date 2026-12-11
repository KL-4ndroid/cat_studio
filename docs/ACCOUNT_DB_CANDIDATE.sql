-- ACC-02/03 SQL REVIEW CANDIDATE — NOT an installed or numbered migration.
-- Only tests/account-ownership-local.mjs may apply this to a disposable loopback stack.
-- Do not apply on hosted/production. Generate real migration with Supabase CLI after
-- isolated apply/rebuild/rollback and whole-account management/release gates.
-- No actual code/token/Email in audit. Existing works/revisions/media unchanged.
begin;
-- Require the exact existing guest RPC baseline before replacing any body.
do $baseline$
declare expected record; actual record;
begin
 for expected in select * from (values
  ('public.gallery_submit(uuid,uuid,text,jsonb,text,text,text)','ffb9dc4c67b416ae30bf7fddfd68ec2229e323d04d3b7b219fa19ee96ed01f76','v'),
  ('public.gallery_revise(uuid,text,integer,uuid,jsonb,text,text)','42c494110218c26296359c3e5d581f991720f4ad52ebe76c842a5274a61531d7','v'),
  ('public.gallery_transition(uuid,integer,text,integer,uuid,text,boolean)','7f96f939ac7b7648cfa8eabf1df41bf6b730e352ed95cac529839a0e3846ee79','v'),
  ('public.gallery_manage_read(uuid,text)','cced59634dd6b1b5d9cc7d31413c61f5931843f75abdc83e9414dc1a4850fd76','s'),
  ('public.gallery_stage_info(uuid,uuid,text)','a5fadc2d3743fecfc6a1f9eca4f28b904764d70ab4886f0d51363246a8ef4512','s'),
  ('public.gallery_stage_reserve(uuid,uuid,text,text,integer,text,integer)','77679bc5a8ea73cae8b506fee1525377f3f5d7631706eb702a68eba5781473a8','v'),
  ('public.gallery_stage_put(uuid,uuid,text,integer,text,text)','18b51c4daeb73a8999f91e88bfbabef255e0db6a8353be216a1eca4b2e0317de','v'),
  ('public.gallery_stage_part(uuid,uuid,text,integer)','6a05222152eb3d6ed50c0a3309621e88761e18c559cfc58188d776109a02c633','s'),
  ('public.gallery_stage_finish(uuid,uuid,text,text,jsonb,text,text)','e6f5e6d7cedd439ff0bb0d3de186dd6c9c1464673d0ba89297550b06cf84202e','v'),
  ('public.gallery_metadata_input(uuid,text,integer,uuid)','dbcbabb374692dd3971c5944ee74e7a8cc6bf97c5fa78945f1c57208bb3b87a5','s'),
  ('public.gallery_rotate_management(uuid,integer,text,text)','65a2b14afae50009041e9724489ef2a9981dd57d1a968106eb3762e561ef351e','v'),
  ('public.gallery_manual_reserve(uuid,integer,integer,text,text)','9510cf759992302d75a839b127863fd6c8862fb24eda4a2a0e285b2ce80d50ed','v'),
  ('public.gallery_manual_stored(uuid,integer,integer,text,text)','f97f9fe5854f2101eac0923deb174bc748c82f25c785a2f0fd6ab90f29e4caf6','v'),
  ('public.gallery_manual_upload_gate(uuid,integer,integer,text,text)','c379bc1ff45c41c3b46dfb1575fba6f7c3854db5afb2c3609bf0aac711033168','v'),
  ('public.gallery_manual_metadata_media(uuid,text,integer,uuid)','cbbaa761b632a4097d610a2c61381057f0a6b05d69bf1a840e3210770336440b','s'),
  ('public.gallery_manual_revise_story(uuid,text,integer,uuid,jsonb,text,text,text)','0480fb5fc542b1d9f3112fa97e1446c23e065849e14f3b7edaa0f8046c7929d0','v')
 ) as v(signature,digest,volatility)
 loop
  select p.prosecdef, p.provolatile::text as volatility,
   encode(sha256(convert_to(btrim(replace(p.prosrc,E'\r\n',E'\n'),E' \t\r\n'),'UTF8')),'hex') as digest
   into actual from pg_catalog.pg_proc p where p.oid=pg_catalog.to_regprocedure(expected.signature);
  if not found or actual.prosecdef or actual.volatility is distinct from expected.volatility or actual.digest is distinct from expected.digest then
   raise exception 'account_baseline_mismatch: %',expected.signature;
  end if;
 end loop;
 -- No silently added management-hash RPCs: extend the explicit inventory first.
 if (select count(*) from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
     where n.nspname='public' and p.proname like 'gallery_%'
       and (p.prosrc like '%management_hash%' or p.prosrc like '%p_old_hash%'))<>16 then
  raise exception 'account_guest_inventory_mismatch';
 end if;
end $baseline$;

create schema cat_account_internal;
revoke all on schema cat_account_internal from public,anon,authenticated,service_role;
grant usage on schema cat_account_internal to service_role;

create table public.cat_account_items (
 id uuid primary key default pg_catalog.gen_random_uuid(),
 owner_user_id uuid not null references auth.users(id) on delete restrict,
 gallery_public_id uuid unique references public.gallery_works(public_id) on delete restrict,
 private_design jsonb,
 private_design_hash text,
 name text check(name is null or length(name) between 1 and 40),
 seq integer not null default 1 check(seq>0),
 request_id uuid not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 claimed_at timestamptz,
 unique(owner_user_id,request_id),
 unique(id,owner_user_id),
 check(
  (gallery_public_id is not null and private_design is null and private_design_hash is null)
  or
  (gallery_public_id is null and claimed_at is null and private_design is not null
   and jsonb_typeof(private_design)='object'
   and coalesce(private_design->>'format','')='MILUBANBAN-CAT-DESIGN-V4'
   and (private_design->'version') is not distinct from '4'::jsonb
   and octet_length(private_design::text)<=950000
   and private_design_hash is not null and private_design_hash ~ '^[0-9a-f]{64}$')
 )
);
create index cat_account_items_owner_order_idx on public.cat_account_items(owner_user_id,updated_at desc,id desc);

create table public.cat_account_claim_events (
 actor_id uuid not null references auth.users(id) on delete restrict,
 request_id uuid not null,
 item_id uuid not null,
 result text not null check(result in ('claimed','already_joined')),
 created_at timestamptz not null default now(),
 primary key(actor_id,request_id),
 foreign key(item_id,actor_id) references public.cat_account_items(id,owner_user_id) on delete restrict
);
alter table public.cat_account_items enable row level security;
alter table public.cat_account_claim_events enable row level security;
revoke all on public.cat_account_items,public.cat_account_claim_events from public,anon,authenticated,service_role;
-- No browser policies. Only trusted server role can select/insert. No update or delete
-- of ownership or audit. Future private save/update uses a separately reviewed RPC/grant.
grant select,insert on public.cat_account_items,public.cat_account_claim_events to service_role;

-- Existing hosted service_role cannot SELECT auth.users or auth.sessions.
-- Narrow private SECURITY DEFINER exception: check only the two supplied UUIDs and
-- return a boolean, acquire row SHARE locks for the transaction; no general Auth grants.
create function cat_account_internal.session_valid(p_actor uuid,p_session uuid)
 returns boolean language plpgsql security definer set search_path='' as $$
begin
 if p_actor is null or p_session is null then return false;end if;
 perform 1 from auth.users u
  where u.id=p_actor and u.role='authenticated' and u.email_confirmed_at is not null
   and u.email is not null and u.email<>'' and not u.is_anonymous
   and u.deleted_at is null and (u.banned_until is null or u.banned_until<=clock_timestamp())
  for share;
 if not found then return false;end if;
 perform 1 from auth.sessions s where s.id=p_session and s.user_id=p_actor
  and (s.not_after is null or s.not_after>clock_timestamp()) for share;
 return found;
end $$;
revoke all on function cat_account_internal.session_valid(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function cat_account_internal.session_valid(uuid,uuid) to service_role;

create function public.cat_account_session_active(p_actor uuid,p_session uuid)
 returns boolean language sql security invoker set search_path='' as $$
 select cat_account_internal.session_valid(p_actor,p_session)
$$;
revoke all on function public.cat_account_session_active(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_account_session_active(uuid,uuid) to service_role;

-- Serialize all guest RPCs (including legacy stage/read/replay) with claim per work.
-- This lock must be acquired BEFORE any guest work/request/stage lock. Claim additionally
-- takes the existing gallery_works row FOR UPDATE. Owner moderation uses existing locks.
create function cat_account_internal.lock_work(p_id uuid)
 returns void language plpgsql security invoker set search_path='' as $$
begin
 -- PostgREST uses READ COMMITTED. An older REPEATABLE READ snapshot could miss a newly claimed item after waiting on the advisory lock; reject non-default isolation rather than authorize stale ownership.
 if pg_catalog.current_setting('transaction_isolation')<>'read committed' then raise exception 'account_isolation_required';end if;
 if p_id is null then raise exception 'not_found';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_id::text,20261210));
end $$;
create function cat_account_internal.guest_guard(p_id uuid)
 returns void language plpgsql security invoker set search_path='' as $$
begin
 perform cat_account_internal.lock_work(p_id);
 if exists(select 1 from public.cat_account_items where gallery_public_id=p_id) then
  raise exception 'not_found';
 end if;
end $$;
revoke all on function cat_account_internal.lock_work(uuid),cat_account_internal.guest_guard(uuid) from public,anon,authenticated,service_role;
grant execute on function cat_account_internal.lock_work(uuid),cat_account_internal.guest_guard(uuid) to service_role;

-- Reuse existing gallery_rate with server-derived domain-separated HMAC buckets:
-- cat-account-claim-actor-v1 + verified UUID; cat-account-claim-ip-v1 + trusted IP.
-- Candidate initial rate: 10/account/hour, 30/IP/hour; no effect on legacy submit buckets.
-- Rejected guesses return a generic result rather than raising (so counters commit).
create function cat_account_internal.claim_budget(p_actor_bucket text,p_ip_bucket text)
 returns boolean language plpgsql security invoker set search_path='' as $$
declare b text; n integer; allowed boolean:=true;
begin
 if coalesce(p_actor_bucket,'') !~ '^[0-9a-f]{64}$' or coalesce(p_ip_bucket,'') !~ '^[0-9a-f]{64}$'
 or p_actor_bucket=p_ip_bucket then raise exception 'invalid_submission';end if;
 for b in select x from unnest(array[p_actor_bucket,p_ip_bucket]) as t(x) order by x loop
  insert into public.gallery_rate(bucket,hits,reset_at) values(b,1,now()+interval '1 hour')
   on conflict(bucket) do update set
    hits=case when gallery_rate.reset_at<=now() then 1 else least(gallery_rate.hits,30)+1 end,
    reset_at=case when gallery_rate.reset_at<=now() then now()+interval '1 hour' else gallery_rate.reset_at end
   returning hits into n;
  if n>(case when b=p_actor_bucket then 10 else 30 end) then allowed:=false;end if;
 end loop;
 return allowed;
end $$;
revoke all on function cat_account_internal.claim_budget(text,text) from public,anon,authenticated,service_role;
grant execute on function cat_account_internal.claim_budget(text,text) to service_role;

create function public.cat_account_claim(p_actor uuid,p_session uuid,p_id uuid,p_request uuid,p_management_hash text,p_actor_bucket text,p_ip_bucket text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; item public.cat_account_items%rowtype; prior public.cat_account_claim_events%rowtype; result text;
begin
 if not cat_account_internal.session_valid(p_actor,p_session) then raise exception 'unauthorized';end if;
 if p_id is null or p_request is null or coalesce(p_management_hash,'') !~ '^[0-9a-f]{64}$' then raise exception 'invalid_submission';end if;
 if not cat_account_internal.claim_budget(p_actor_bucket,p_ip_bucket) then return jsonb_build_object('error','rate_limited');end if;
 -- Request lock before work lock; same actor/request cannot race across two work IDs.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor::text||':'||p_request::text,20261211));
 perform cat_account_internal.lock_work(p_id);
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found or w.management_hash is distinct from p_management_hash then return jsonb_build_object('error','not_found');end if;
 select * into prior from public.cat_account_claim_events where actor_id=p_actor and request_id=p_request;
 if found then
  select * into item from public.cat_account_items where id=prior.item_id and owner_user_id=p_actor;
  if not found or item.gallery_public_id is distinct from p_id then return jsonb_build_object('error','request_conflict');end if;
  return jsonb_build_object('itemId',item.id,'publicId',p_id,'status','already_joined');
 end if;
 select * into item from public.cat_account_items where gallery_public_id=p_id;
 if found then
  if item.owner_user_id is distinct from p_actor then return jsonb_build_object('error','not_found');end if;
  result:='already_joined';
 else
  -- No change to original gallery ID, seq, visibility, latest revision, media, story or hash.
  -- Legacy guard is authoritative even if an obsolete trusted caller supplies the old hash.
  if exists(select 1 from public.cat_account_items where owner_user_id=p_actor and request_id=p_request) then
   return jsonb_build_object('error','request_conflict');
  end if;
  insert into public.cat_account_items(owner_user_id,gallery_public_id,request_id,claimed_at)
   values(p_actor,p_id,p_request,now()) returning * into item;
  result:='claimed';
 end if;
 insert into public.cat_account_claim_events(actor_id,request_id,item_id,result)
  values(p_actor,p_request,item.id,result);
 return jsonb_build_object('itemId',item.id,'publicId',p_id,'status',result);
end $$;
revoke all on function public.cat_account_claim(uuid,uuid,uuid,uuid,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_account_claim(uuid,uuid,uuid,uuid,text,text,text) to service_role;

-- Every function below is copied from the verified source, with only an early guard
-- and (for former STABLE reads) VOLATILE semantics added to permit transaction locking.
-- No owner moderation guard for non-guest actions; no change to original business logic.
create or replace function public.gallery_submit(p_id uuid,p_request uuid,p_management_hash text,p_content jsonb,p_content_hash text,p_design_hash text,p_bucket text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.gallery_revisions%rowtype; w public.gallery_works%rowtype; n integer;
begin
 perform cat_account_internal.guest_guard(p_id);
 if p_id is null or p_request is null or coalesce(p_management_hash,'') !~ '^[0-9a-f]{64}$' or coalesce(p_bucket,'') !~ '^[0-9a-f]{64}$' or coalesce(p_content_hash,'') !~ '^[0-9a-f]{64}$' or coalesce(p_design_hash,'') !~ '^[0-9a-f]{64}$' then raise exception 'invalid_submission';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request::text,202607));
 select * into r from public.gallery_revisions where request_id=p_request;
 if found then
  select * into w from public.gallery_works where public_id=r.public_id;
  if w.public_id is distinct from p_id or w.management_hash is distinct from p_management_hash then raise exception 'not_found';end if;
  if r.content_hash is distinct from p_content_hash or r.content is distinct from p_content then raise exception 'request_conflict';end if;
  return jsonb_build_object('publicId',w.public_id,'revision',r.revision,'seq',w.seq);
 end if;
 if exists(select 1 from public.gallery_works where public_id=p_id) then raise exception 'not_found';end if;
 insert into public.gallery_rate(bucket,hits,reset_at) values(p_bucket,1,now()+interval '1 day')
 on conflict(bucket) do update set hits=case when gallery_rate.reset_at<=now() then 1 else gallery_rate.hits+1 end,
 reset_at=case when gallery_rate.reset_at<=now() then now()+interval '1 day' else gallery_rate.reset_at end returning hits into n;
 if n>3 then raise exception 'rate_limited';end if;
 perform pg_catalog.pg_advisory_xact_lock(202607,1);
 if (select count(*) from public.gallery_works)>=1000 then raise exception 'gallery_capacity';end if;
 insert into public.gallery_works(public_id,management_hash) values(p_id,p_management_hash);
 insert into public.gallery_revisions(public_id,revision,request_id,content,content_hash,design_hash) values(p_id,1,p_request,p_content,p_content_hash,p_design_hash);
 insert into public.gallery_events(public_id,seq,revision,action) values(p_id,1,1,'submit');
 return jsonb_build_object('publicId',p_id,'revision',1,'seq',1);
end $$;

create or replace function public.gallery_revise(p_id uuid,p_management_hash text,p_expected integer,p_request uuid,p_content jsonb,p_content_hash text,p_design_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype; n integer;
begin
 perform cat_account_internal.guest_guard(p_id);
 if p_request is null then raise exception 'invalid_submission';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request::text,202607));
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found or w.management_hash is distinct from p_management_hash then raise exception 'not_found';end if;
 select * into r from public.gallery_revisions where request_id=p_request;
 if found then
  if r.public_id is distinct from p_id then raise exception 'not_found';end if;
  if r.content_hash is distinct from p_content_hash or r.content is distinct from p_content then raise exception 'request_conflict';end if;
  return jsonb_build_object('publicId',p_id,'revision',r.revision,'seq',w.seq);
 end if;
 if w.seq is distinct from p_expected then raise exception 'stale_revision';end if;
 if (select count(*) from public.gallery_revisions where public_id=p_id and created_at>=now()-interval '1 day')>=20 then raise exception 'revision_limit';end if;
 n:=w.latest+1;
 insert into public.gallery_revisions(public_id,revision,request_id,content,content_hash,design_hash) values(p_id,n,p_request,p_content,p_content_hash,p_design_hash);
 update public.gallery_works set latest=n,seq=w.seq+1 where public_id=p_id;
 insert into public.gallery_events(public_id,seq,revision,action) values(p_id,w.seq+1,n,'revise');
 return jsonb_build_object('publicId',p_id,'revision',n,'seq',w.seq+1);
end $$;

create or replace function public.gallery_transition(p_id uuid,p_expected integer,p_action text,p_revision integer,p_actor uuid,p_management_hash text,p_enabled boolean default null)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype; review text;
begin
 if p_action in ('withdraw','revoke_remix') then perform cat_account_internal.guest_guard(p_id);end if;
 if p_action in ('approve','reject','publish','hide','feature') then
  if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 elsif p_action in ('withdraw','revoke_remix') then
  if p_actor is not null then raise exception 'forbidden';end if;
 else raise exception 'invalid_action';end if;
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found then raise exception 'not_found';end if;
 if p_action in ('withdraw','revoke_remix') and w.management_hash is distinct from p_management_hash then raise exception 'not_found';end if;
 if w.seq is distinct from p_expected then raise exception 'stale_revision';end if;
 if p_action in ('approve','reject','publish') then
  if p_revision is distinct from w.latest or w.latest<=w.blocked_through then raise exception 'invalid_transition';end if;
  select * into r from public.gallery_revisions where public_id=p_id and revision=w.latest;
  select action into review from public.gallery_events where public_id=p_id and revision=w.latest and action in ('approve','reject') order by seq desc limit 1;
  if p_action in ('approve','reject') and review is not null then raise exception 'invalid_transition';end if;
  if p_action='publish' then
   if review is distinct from 'approve' or w.published=w.latest then raise exception 'invalid_transition';end if;
   -- Reuse verified bytes within the same work only for identical design and render settings.
   -- The new content revision still requires explicit approval and publish.
   insert into public.gallery_design_proofs(public_id,revision,design_hash,content_hash,media_hash,object_key,verified_by,renderer_sha)
   select p_id,w.latest,r.design_hash,r.content_hash,v.media_hash,v.object_key,v.verified_by,v.renderer_sha
   from public.gallery_design_proofs v join public.gallery_revisions prior on prior.public_id=v.public_id and prior.revision=v.revision
   join storage.objects o on o.bucket_id='gallery-private' and o.name=v.object_key
   where v.public_id=p_id and v.design_hash=r.design_hash and v.design_hash=prior.design_hash and v.content_hash=prior.content_hash
   and prior.content->'render'=r.content->'render'
   order by v.revision desc limit 1
   on conflict(public_id,revision) do nothing;
   if not exists(select 1 from public.gallery_design_proofs v join storage.objects o on o.bucket_id='gallery-private' and o.name=v.object_key where v.public_id=p_id and v.revision=w.latest and v.design_hash=r.design_hash and v.content_hash=r.content_hash) then raise exception 'unverified_design';end if;
   update public.gallery_works set published=w.latest,visibility='published',published_at=now(),featured=false,revoked_remix=false where public_id=p_id;
  end if;
 elsif p_action in ('withdraw','hide') then
  update public.gallery_works set published=null,published_at=null,visibility=case when p_action='withdraw' then 'withdrawn' else 'hidden' end,blocked_through=w.latest,featured=false,
   revoked_remix=case when p_action='withdraw' then true else w.revoked_remix end where public_id=p_id;
 elsif p_action='feature' then
  if w.visibility<>'published' or p_enabled is null then raise exception 'invalid_transition';end if;
  update public.gallery_works set featured=p_enabled where public_id=p_id;
 else
  update public.gallery_works set blocked_through=w.latest,revoked_remix=w.revoked_remix or p_action='revoke_remix' where public_id=p_id;
 end if;
 update public.gallery_works set seq=w.seq+1 where public_id=p_id;
 insert into public.gallery_events(public_id,seq,revision,action,actor) values(p_id,w.seq+1,w.latest,p_action,p_actor);
 return jsonb_build_object('publicId',p_id,'seq',w.seq+1);
end $$;

create or replace function public.gallery_manage_read(p_id uuid,p_management_hash text)
 returns jsonb language plpgsql volatile security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype; review text;
begin
 perform cat_account_internal.guest_guard(p_id);
 select * into w from public.gallery_works where public_id=p_id;
 if not found or w.management_hash is distinct from p_management_hash then raise exception 'not_found';end if;
 select * into r from public.gallery_revisions where public_id=p_id and revision=w.latest;
 select action into review from public.gallery_events where public_id=p_id and revision=w.latest and action in ('approve','reject') order by seq desc limit 1;
 return jsonb_build_object('publicId',w.public_id,'seq',w.seq,'latest',w.latest,'published',w.published,'visibility',w.visibility,'review',coalesce(review,'submitted'),'title',r.content->>'title','author',r.content->>'author','story',r.content->>'story','consent',r.content->'consent','revoked',jsonb_build_object('remix',w.revoked_remix));
end $$;

create or replace function public.gallery_stage_info(p_request uuid,p_id uuid,p_management_hash text)
 returns jsonb language plpgsql volatile security invoker set search_path='' as $$
declare s public.gallery_stages%rowtype;
begin
 perform cat_account_internal.guest_guard(p_id);
 select * into s from public.gallery_stages where request_id=p_request;
 if not found or s.public_id is distinct from p_id or s.management_hash is distinct from p_management_hash or exists(select 1 from public.gallery_works where public_id=p_id and management_hash is distinct from p_management_hash) or (s.receipt is null and s.expires_at<=now()) then raise exception 'not_found';end if;
 return jsonb_build_object('requestId',s.request_id,'publicId',s.public_id,'totalBytes',s.total_bytes,'rawHash',s.raw_hash,'expected',s.expected,'receipt',s.receipt,'received',coalesce((select jsonb_agg(part order by part) from public.gallery_stage_chunks where request_id=p_request),'[]'::jsonb));
end $$;

create or replace function public.gallery_stage_reserve(p_request uuid,p_id uuid,p_management_hash text,p_bucket text,p_total integer,p_raw_hash text,p_expected integer)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare s public.gallery_stages%rowtype;
begin
 perform cat_account_internal.guest_guard(p_id);
 if p_request is null or p_id is null or coalesce(p_management_hash,'') !~ '^[0-9a-f]{64}$' or coalesce(p_bucket,'') !~ '^[0-9a-f]{64}$' or coalesce(p_raw_hash,'') !~ '^[0-9a-f]{64}$' or p_total is null or p_total not between 950001 and 64065536 or (p_expected is not null and p_expected<1) then raise exception 'invalid_submission';end if;
 perform pg_catalog.pg_advisory_xact_lock(202607,2);
 select * into s from public.gallery_stages where request_id=p_request for update;
 if found then
  if s.public_id is distinct from p_id or s.management_hash is distinct from p_management_hash or exists(select 1 from public.gallery_works where public_id=p_id and management_hash is distinct from p_management_hash) then raise exception 'not_found';end if;
  if s.total_bytes is distinct from p_total or s.raw_hash is distinct from p_raw_hash or s.expected is distinct from p_expected then raise exception 'request_conflict';end if;
  return public.gallery_stage_info(p_request,p_id,p_management_hash);
 end if;
 -- Only abandoned temporary chunks are deleted, never gallery revisions or committed receipts.
 delete from public.gallery_stages where receipt is null and expires_at<=now();
 if p_expected is null then
  if exists(select 1 from public.gallery_works where public_id=p_id) then raise exception 'not_found';end if;
 else
  if not exists(select 1 from public.gallery_works where public_id=p_id and management_hash=p_management_hash and seq=p_expected) then raise exception 'not_found';end if;
 end if;
 if exists(select 1 from public.gallery_revisions where request_id=p_request) then raise exception 'request_conflict';end if;
 if (select count(*) from public.gallery_stages where bucket=p_bucket and created_at>now()-interval '1 day')>=3 then raise exception 'rate_limited';end if;
 if (select coalesce(sum(total_bytes),0) from public.gallery_stages where receipt is null)+p_total>128131072 then raise exception 'gallery_capacity';end if;
 insert into public.gallery_stages(request_id,public_id,management_hash,bucket,total_bytes,raw_hash,expected) values(p_request,p_id,p_management_hash,p_bucket,p_total,p_raw_hash,p_expected);
 return public.gallery_stage_info(p_request,p_id,p_management_hash);
end $$;

create or replace function public.gallery_stage_put(p_request uuid,p_id uuid,p_management_hash text,p_part integer,p_data text,p_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare s public.gallery_stages%rowtype; prior public.gallery_stage_chunks%rowtype; b bytea; want integer;
begin
 perform cat_account_internal.guest_guard(p_id);
 select * into s from public.gallery_stages where request_id=p_request for update;
 if not found or s.public_id is distinct from p_id or s.management_hash is distinct from p_management_hash or exists(select 1 from public.gallery_works where public_id=p_id and management_hash is distinct from p_management_hash) or (s.receipt is null and s.expires_at<=now()) then raise exception 'not_found';end if;
 if s.receipt is not null then return public.gallery_stage_info(p_request,p_id,p_management_hash);end if;
 if p_part is null or p_part<0 or p_part>=(s.total_bytes+511999)/512000 or p_data is null or length(p_data)>682668 or coalesce(p_hash,'') !~ '^[0-9a-f]{64}$' then raise exception 'invalid_chunk';end if;
 want:=least(512000,s.total_bytes-p_part*512000);
 b:=decode(p_data,'base64');
 if octet_length(b)<>want or encode(pg_catalog.sha256(b),'hex')<>p_hash then raise exception 'invalid_chunk';end if;
 select * into prior from public.gallery_stage_chunks where request_id=p_request and part=p_part;
 if found then
  if prior.part_hash is distinct from p_hash or prior.bytes is distinct from b then raise exception 'request_conflict';end if;
 else
  insert into public.gallery_stage_chunks(request_id,part,bytes,part_hash) values(p_request,p_part,b,p_hash);
 end if;
 return public.gallery_stage_info(p_request,p_id,p_management_hash);
end $$;

create or replace function public.gallery_stage_part(p_request uuid,p_id uuid,p_management_hash text,p_part integer)
 returns jsonb language plpgsql volatile security invoker set search_path='' as $$
declare s public.gallery_stages%rowtype; c public.gallery_stage_chunks%rowtype;
begin
 perform cat_account_internal.guest_guard(p_id);
 select * into s from public.gallery_stages where request_id=p_request;
 if not found or s.public_id is distinct from p_id or s.management_hash is distinct from p_management_hash or exists(select 1 from public.gallery_works where public_id=p_id and management_hash is distinct from p_management_hash) or s.receipt is not null or s.expires_at<=now() then raise exception 'not_found';end if;
 select * into c from public.gallery_stage_chunks where request_id=p_request and part=p_part;
 if not found then raise exception 'incomplete_upload';end if;
 return jsonb_build_object('part',c.part,'data',encode(c.bytes,'base64'),'hash',c.part_hash);
end $$;

create or replace function public.gallery_stage_finish(p_request uuid,p_id uuid,p_management_hash text,p_raw_hash text,p_content jsonb,p_content_hash text,p_design_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare s public.gallery_stages%rowtype; result jsonb; n bigint; total bigint;
begin
 perform cat_account_internal.guest_guard(p_id);
 select * into s from public.gallery_stages where request_id=p_request for update;
 if not found or s.public_id is distinct from p_id or s.management_hash is distinct from p_management_hash or exists(select 1 from public.gallery_works where public_id=p_id and management_hash is distinct from p_management_hash) or (s.receipt is null and s.expires_at<=now()) then raise exception 'not_found';end if;
 if s.raw_hash is distinct from p_raw_hash then raise exception 'request_conflict';end if;
 if s.receipt is not null then return s.receipt;end if;
 select count(*),coalesce(sum(octet_length(bytes)),0) into n,total from public.gallery_stage_chunks where request_id=p_request;
 if n<>(s.total_bytes+511999)/512000 or total<>s.total_bytes then raise exception 'incomplete_upload';end if;
 -- Server has validated exact staged bytes and full V4 before invoking this service-only transaction.
 if s.expected is null then result:=public.gallery_submit(p_id,p_request,p_management_hash,p_content,p_content_hash,p_design_hash,s.bucket);
 else result:=public.gallery_revise(p_id,p_management_hash,s.expected,p_request,p_content,p_content_hash,p_design_hash);end if;
 update public.gallery_stages set receipt=result where request_id=p_request;
 delete from public.gallery_stage_chunks where request_id=p_request;
 return result;
end $$;

create or replace function public.gallery_metadata_input(p_id uuid,p_management_hash text,p_expected integer,p_request uuid)
 returns jsonb language plpgsql volatile security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype;
begin
 perform cat_account_internal.guest_guard(p_id);
 select * into w from public.gallery_works where public_id=p_id;
 if not found or w.management_hash is distinct from p_management_hash then raise exception 'not_found';end if;
 select * into r from public.gallery_revisions where request_id=p_request;
 if found then
  if r.public_id is distinct from p_id then raise exception 'not_found';end if;
 else
  if w.seq is distinct from p_expected then raise exception 'stale_revision';end if;
  select * into r from public.gallery_revisions where public_id=p_id and revision=w.latest;
 end if;
 return jsonb_build_object('design',r.content->'design','render',r.content->'render','designHash',r.design_hash);
end $$;

create or replace function public.gallery_rotate_management(p_id uuid,p_expected integer,p_old_hash text,p_new_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype;
begin
 perform cat_account_internal.guest_guard(p_id);
 if coalesce(p_old_hash,'') !~ '^[0-9a-f]{64}$' or coalesce(p_new_hash,'') !~ '^[0-9a-f]{64}$' or p_old_hash=p_new_hash or p_expected is null or p_expected<1 or p_expected>=2147483647 then raise exception 'invalid_submission';end if;
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found then raise exception 'not_found';end if;
 if w.management_hash=p_new_hash and exists(select 1 from public.gallery_events where public_id=p_id and seq=p_expected+1 and action='rotate_management') then
  return jsonb_build_object('publicId',p_id,'seq',w.seq);
 end if;
 if w.management_hash is distinct from p_old_hash then raise exception 'not_found';end if;
 if w.seq is distinct from p_expected then raise exception 'stale_revision';end if;
 update public.gallery_works set management_hash=p_new_hash,seq=w.seq+1 where public_id=p_id;
 insert into public.gallery_events(public_id,seq,revision,action) values(p_id,w.seq+1,w.latest,'rotate_management');
 return jsonb_build_object('publicId',p_id,'seq',w.seq+1);
end $$;

create or replace function public.gallery_manual_reserve(p_id uuid,p_expected integer,p_revision integer,p_management_hash text,p_media_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype; m public.gallery_manual_media%rowtype;
begin
 perform cat_account_internal.guest_guard(p_id);
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found or w.management_hash is distinct from p_management_hash then raise exception 'not_found';end if;
 if w.seq is distinct from p_expected or w.latest is distinct from p_revision then raise exception 'stale_revision';end if;
 if w.latest<=w.blocked_through or exists(select 1 from public.gallery_events where public_id=p_id and revision=p_revision and action in ('approve','reject')) then raise exception 'invalid_transition';end if;
 if coalesce(p_media_hash,'') !~ '^[0-9a-f]{64}$' then raise exception 'unverified_design';end if;
 select * into strict r from public.gallery_revisions where public_id=p_id and revision=p_revision;
 insert into public.gallery_manual_media(public_id,revision,design_hash,content_hash,render_settings,media_hash,object_key)
 values(p_id,p_revision,r.design_hash,r.content_hash,r.content->'render',p_media_hash,p_id::text||'/'||p_media_hash||'.webp')
 on conflict(public_id,revision) do nothing;
 select * into strict m from public.gallery_manual_media where public_id=p_id and revision=p_revision;
 if m.media_hash is distinct from p_media_hash or m.design_hash is distinct from r.design_hash or m.content_hash is distinct from r.content_hash or m.render_settings is distinct from r.content->'render' then raise exception 'request_conflict';end if;
 return jsonb_build_object('key',m.object_key,'hash',m.media_hash,'stored',m.stored_at is not null);
end $$;

create or replace function public.gallery_manual_stored(p_id uuid,p_expected integer,p_revision integer,p_management_hash text,p_media_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare m jsonb;
begin
 perform cat_account_internal.guest_guard(p_id);
 m:=public.gallery_manual_reserve(p_id,p_expected,p_revision,p_management_hash,p_media_hash);
 if not exists(select 1 from storage.objects where bucket_id='gallery-private' and name=m->>'key') then raise exception 'unverified_design';end if;
 update public.gallery_manual_media set stored_at=coalesce(stored_at,now()) where public_id=p_id and revision=p_revision;
 return jsonb_build_object('state','ready','hash',p_media_hash);
end $$;

create or replace function public.gallery_manual_upload_gate(p_id uuid,p_expected integer,p_revision integer,p_management_hash text,p_bucket text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; n integer;
begin
 perform cat_account_internal.guest_guard(p_id);
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found or w.management_hash is distinct from p_management_hash then raise exception 'not_found';end if;
 if w.seq is distinct from p_expected or w.latest is distinct from p_revision then raise exception 'stale_revision';end if;
 if w.latest<=w.blocked_through or exists(select 1 from public.gallery_events where public_id=p_id and revision=p_revision and action in ('approve','reject')) then raise exception 'invalid_transition';end if;
 if coalesce(p_bucket,'') !~ '^[0-9a-f]{64}$' then raise exception 'invalid_submission';end if;
 insert into public.gallery_rate(bucket,hits,reset_at) values(p_bucket,1,now()+interval '1 hour')
 on conflict(bucket) do update set hits=case when gallery_rate.reset_at<=now() then 1 else gallery_rate.hits+1 end,
 reset_at=case when gallery_rate.reset_at<=now() then now()+interval '1 hour' else gallery_rate.reset_at end returning hits into n;
 if n>30 then raise exception 'rate_limited';end if;
 return jsonb_build_object('allowed',true);
end $$;

create or replace function public.gallery_manual_metadata_media(p_id uuid,p_management_hash text,p_expected integer,p_request uuid)
 returns jsonb language plpgsql volatile security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype; m public.gallery_manual_media%rowtype;
begin
 perform cat_account_internal.guest_guard(p_id);
 select * into w from public.gallery_works where public_id=p_id;
 if not found or w.management_hash is distinct from p_management_hash then raise exception 'not_found';end if;
 select * into r from public.gallery_revisions where request_id=p_request;
 if found then
  if r.public_id is distinct from p_id then raise exception 'not_found';end if;
 else
  if w.seq is distinct from p_expected then raise exception 'stale_revision';end if;
  select * into strict r from public.gallery_revisions where public_id=p_id and revision=w.latest;
 end if;
 select * into m from public.gallery_manual_media where public_id=p_id and revision=r.revision;
 if not found or m.stored_at is null or m.design_hash is distinct from r.design_hash or m.content_hash is distinct from r.content_hash or m.render_settings is distinct from r.content->'render' or not exists(select 1 from storage.objects where bucket_id='gallery-private' and name=m.object_key) then raise exception 'unverified_design';end if;
 return jsonb_build_object('key',m.object_key,'mediaHash',m.media_hash,'revision',r.revision);
end $$;

create or replace function public.gallery_manual_revise_story(p_id uuid,p_management_hash text,p_expected integer,p_request uuid,p_content jsonb,p_content_hash text,p_design_hash text,p_media_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; base jsonb; source jsonb; receipt jsonb; m public.gallery_manual_media%rowtype; n integer;
begin
 perform cat_account_internal.guest_guard(p_id);
 if p_request is null then raise exception 'invalid_submission';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request::text,202607));
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found or w.management_hash is distinct from p_management_hash then raise exception 'not_found';end if;
 base:=public.gallery_metadata_input(p_id,p_management_hash,p_expected,p_request);
 source:=public.gallery_manual_metadata_media(p_id,p_management_hash,p_expected,p_request);
 if source->>'mediaHash' is distinct from p_media_hash or base->>'designHash' is distinct from p_design_hash or base->'design' is distinct from p_content->'design' or base->'render' is distinct from p_content->'render' or p_content->'consent'->'remix' is distinct from 'false'::jsonb then raise exception 'unverified_design';end if;
 receipt:=public.gallery_revise(p_id,p_management_hash,p_expected,p_request,p_content,p_content_hash,p_design_hash);
 n:=(receipt->>'revision')::integer;
 insert into public.gallery_manual_media(public_id,revision,design_hash,content_hash,render_settings,media_hash,object_key,stored_at)
 values(p_id,n,p_design_hash,p_content_hash,p_content->'render',p_media_hash,source->>'key',now())
 on conflict(public_id,revision) do nothing;
 select * into strict m from public.gallery_manual_media where public_id=p_id and revision=n;
 if m.media_hash is distinct from p_media_hash or m.design_hash is distinct from p_design_hash or m.content_hash is distinct from p_content_hash or m.render_settings is distinct from p_content->'render' or m.stored_at is null then raise exception 'request_conflict';end if;
 return receipt;
end $$;
commit;
