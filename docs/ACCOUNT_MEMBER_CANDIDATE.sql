-- ACC-04/06 member Gallery REVIEW CANDIDATE; apply after exact A and private
-- candidates on a disposable stack only. No production migration or flag changes.
begin;
create table public.cat_account_submission_requests (
 owner_user_id uuid not null,
 request_id uuid not null,
 item_id uuid not null,
 public_id uuid not null references public.gallery_works(public_id) on delete restrict,
 content_hash text not null check(content_hash ~ '^[0-9a-f]{64}$'),
 source_item_id uuid,
 source_seq integer,
 created_at timestamptz not null default now(),
 primary key(owner_user_id,request_id),
 unique(public_id),
 foreign key(item_id,owner_user_id) references public.cat_account_items(id,owner_user_id) on delete restrict,
 check((source_item_id is null and source_seq is null) or (source_item_id is not null and source_seq>0 and source_item_id=item_id))
);
alter table public.cat_account_submission_requests enable row level security;
revoke all on public.cat_account_submission_requests from public,anon,authenticated,service_role;
grant select,insert on public.cat_account_submission_requests to service_role;

-- Complete the shared lock protocol for legacy guest paths, including reads.
create or replace function cat_account_internal.guest_guard(p_id uuid)
returns void language plpgsql security invoker set search_path='' as $$
begin
 perform cat_account_internal.lock_work(p_id);
 perform 1 from public.gallery_works where public_id=p_id for update;
 if exists(select 1 from public.cat_account_items where gallery_public_id=p_id) then raise exception 'not_found';end if;
end $$;

-- Account management uses verified actor/session and immutable ownership, never
-- looks up, passes, or accepts an old management hash. Same work lock as guest guard.
create function cat_account_internal.member_guard(p_actor uuid,p_session uuid,p_id uuid)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if not cat_account_internal.session_valid(p_actor,p_session) then raise exception 'unauthorized';end if;
 perform cat_account_internal.lock_work(p_id);
 if not exists(select 1 from public.cat_account_items where gallery_public_id=p_id and owner_user_id=p_actor) then raise exception 'not_found';end if;
 perform 1 from public.gallery_works where public_id=p_id for update;
 if not found then raise exception 'not_found';end if;
end $$;
revoke all on function cat_account_internal.member_guard(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function cat_account_internal.member_guard(uuid,uuid,uuid) to service_role;

-- Only this private definer may convert an existing private item into its Gallery
-- link. No broad service_role UPDATE on gallery_public_id/owner_user_id. The
-- public invoker wrapper is service-only; verified session, owner and CAS are
-- rechecked here, and the entire submission, binding and receipt are atomic.
-- The existing Gallery schema requires a 64-hex management_hash: a random
-- non-issued sentinel is written for new member works, never returned or used.
create function cat_account_internal.submit_member(p_actor uuid,p_session uuid,p_request uuid,p_item uuid,p_expected integer,p_content jsonb,p_content_hash text,p_design_hash text,p_bucket text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare item public.cat_account_items%rowtype; prior public.cat_account_submission_requests%rowtype; pid uuid; n integer; w public.gallery_works%rowtype;
begin
 if not cat_account_internal.session_valid(p_actor,p_session) then raise exception 'unauthorized';end if;
 if pg_catalog.current_setting('transaction_isolation')<>'read committed' then raise exception 'account_isolation_required';end if;
 if p_request is null or (p_item is null)<>(p_expected is null) or (p_expected is not null and (p_expected<1 or p_expected>=2147483647))
 or coalesce(p_content_hash,'') !~ '^[0-9a-f]{64}$' or coalesce(p_design_hash,'') !~ '^[0-9a-f]{64}$' or coalesce(p_bucket,'') !~ '^[0-9a-f]{64}$'
 or p_content is null or jsonb_typeof(p_content)<>'object'
 or p_content->'consent'->'public' is distinct from 'true'::jsonb or p_content->'consent'->'remix' is distinct from 'false'::jsonb
 or p_content->'consent'->>'version' is distinct from 'gallery-consent-v1'
 or p_content->>'designHash' is distinct from p_design_hash
 or p_content->'design'->>'format' is distinct from 'MILUBANBAN-CAT-DESIGN-V4'
 or p_content->'design'->'version' is distinct from '4'::jsonb
 or p_content->'render'->>'renderer' is distinct from 'catlab-2d-v1'
 or coalesce(p_content->'render'->>'pigment','') not in ('natural','flat')
 or jsonb_typeof(p_content->'render'->'pearls') is distinct from 'boolean'
 then raise exception 'invalid_submission';end if;
 if octet_length((p_content->'design')::text)>950000 then raise exception 'design_too_large';end if;
 -- Serialize same actor/request with claim, then quota/collection edits, then work.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor::text||':'||p_request::text,20261211));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_actor::text,20261212));
 select * into prior from public.cat_account_submission_requests where owner_user_id=p_actor and request_id=p_request;
 if found then
  if prior.source_item_id is distinct from p_item or prior.source_seq is distinct from p_expected or prior.content_hash is distinct from p_content_hash
   or not exists(select 1 from public.gallery_revisions where public_id=prior.public_id and revision=1 and content=p_content) then raise exception 'request_conflict';end if;
  perform cat_account_internal.member_guard(p_actor,p_session,prior.public_id);
  select * into strict w from public.gallery_works where public_id=prior.public_id;
  return jsonb_build_object('itemId',prior.item_id,'publicId',w.public_id,'revision',1,'seq',w.seq,'latest',w.latest,'status','already_submitted');
 end if;
 if exists(select 1 from public.cat_account_private_requests where owner_user_id=p_actor and request_id=p_request)
 or exists(select 1 from public.cat_account_claim_events where actor_id=p_actor and request_id=p_request)
 or exists(select 1 from public.cat_account_items where owner_user_id=p_actor and request_id=p_request) then raise exception 'request_conflict';end if;
 if p_item is not null then
  select * into item from public.cat_account_items where id=p_item and owner_user_id=p_actor and gallery_public_id is null for update;
  if not found then raise exception 'not_found';end if;
  if item.seq is distinct from p_expected then raise exception 'stale_revision';end if;
  if item.private_design is distinct from p_content->'design' or item.private_design_hash is distinct from p_design_hash
   or item.private_render is distinct from p_content->'render' then raise exception 'request_conflict';end if;
 end if;
 -- Preserve Gallery's shared request, IP budget and global capacity guards.
 pid:=pg_catalog.gen_random_uuid();
 perform cat_account_internal.lock_work(pid);
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request::text,202607));
 if exists(select 1 from public.gallery_revisions where request_id=p_request) then raise exception 'not_found';end if;
 insert into public.gallery_rate(bucket,hits,reset_at) values(p_bucket,1,now()+interval '1 day')
 on conflict(bucket) do update set hits=case when gallery_rate.reset_at<=now() then 1 else gallery_rate.hits+1 end,
 reset_at=case when gallery_rate.reset_at<=now() then now()+interval '1 day' else gallery_rate.reset_at end returning hits into n;
 if n>3 then raise exception 'rate_limited';end if;
 perform pg_catalog.pg_advisory_xact_lock(202607,1);
 if (select count(*) from public.gallery_works)>=1000 then raise exception 'gallery_capacity';end if;
 insert into public.gallery_works(public_id,management_hash) values(pid,encode(sha256(convert_to(pg_catalog.gen_random_uuid()::text||pg_catalog.gen_random_uuid()::text,'UTF8')),'hex'));
 insert into public.gallery_revisions(public_id,revision,request_id,content,content_hash,design_hash) values(pid,1,p_request,p_content,p_content_hash,p_design_hash);
 insert into public.gallery_events(public_id,seq,revision,action,actor) values(pid,1,1,'submit',p_actor);
 if p_item is null then
  insert into public.cat_account_items(owner_user_id,gallery_public_id,request_id,claimed_at) values(p_actor,pid,p_request,now()) returning * into item;
 else
  update public.cat_account_items set gallery_public_id=pid,private_design=null,private_design_hash=null,private_render=null,
   seq=seq+1,updated_at=clock_timestamp(),claimed_at=now()
   where id=p_item and owner_user_id=p_actor and gallery_public_id is null returning * into item;
  if not found then raise exception 'request_conflict';end if;
 end if;
 insert into public.cat_account_submission_requests(owner_user_id,request_id,item_id,public_id,content_hash,source_item_id,source_seq)
 values(p_actor,p_request,item.id,pid,p_content_hash,p_item,p_expected);
 return jsonb_build_object('itemId',item.id,'publicId',pid,'revision',1,'seq',1,'latest',1,'status','submitted');
end $$;
revoke all on function cat_account_internal.submit_member(uuid,uuid,uuid,uuid,integer,jsonb,text,text,text) from public,anon,authenticated,service_role;
grant execute on function cat_account_internal.submit_member(uuid,uuid,uuid,uuid,integer,jsonb,text,text,text) to service_role;
create function public.cat_account_submit_member(p_actor uuid,p_session uuid,p_request uuid,p_item uuid,p_expected integer,p_content jsonb,p_content_hash text,p_design_hash text,p_bucket text)
returns jsonb language sql security invoker set search_path='' as $$
 select cat_account_internal.submit_member(p_actor,p_session,p_request,p_item,p_expected,p_content,p_content_hash,p_design_hash,p_bucket)
$$;

-- Account withdrawal must work even if new intake is stopped. The state change
-- matches the existing guest withdraw transition; no owner moderation grant.
create function public.cat_account_withdraw(p_actor uuid,p_session uuid,p_id uuid,p_expected integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype;
begin
 perform cat_account_internal.member_guard(p_actor,p_session,p_id);
 select * into strict w from public.gallery_works where public_id=p_id for update;
 if w.seq is distinct from p_expected then raise exception 'stale_revision';end if;
 update public.gallery_works set published=null,published_at=null,visibility='withdrawn',blocked_through=w.latest,featured=false,
  revoked_remix=true,seq=w.seq+1 where public_id=p_id;
 insert into public.gallery_events(public_id,seq,revision,action,actor) values(p_id,w.seq+1,w.latest,'withdraw',p_actor);
 return jsonb_build_object('publicId',p_id,'seq',w.seq+1);
end $$;

create function public.cat_account_manage_read(p_actor uuid,p_session uuid,p_id uuid)
 returns jsonb language plpgsql volatile security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype; review text;
begin
 perform cat_account_internal.member_guard(p_actor,p_session,p_id);
 select * into w from public.gallery_works where public_id=p_id;
 if not found then raise exception 'not_found';end if;
 select * into r from public.gallery_revisions where public_id=p_id and revision=w.latest;
 select action into review from public.gallery_events where public_id=p_id and revision=w.latest and action in ('approve','reject') order by seq desc limit 1;
 return jsonb_build_object('publicId',w.public_id,'seq',w.seq,'latest',w.latest,'published',w.published,'visibility',w.visibility,'review',coalesce(review,'submitted'),'title',r.content->>'title','author',r.content->>'author','story',r.content->>'story','consent',r.content->'consent','revoked',jsonb_build_object('remix',w.revoked_remix),'mediaReady',exists(select 1 from public.gallery_manual_media m join storage.objects o on o.bucket_id='gallery-private' and o.name=m.object_key where m.public_id=w.public_id and m.revision=w.latest and m.stored_at is not null and m.design_hash=r.design_hash and m.content_hash=r.content_hash and m.render_settings=r.content->'render'));
end $$;

create function public.cat_account_manual_upload_gate(p_actor uuid,p_session uuid,p_id uuid,p_expected integer,p_revision integer,p_bucket text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; n integer;
begin
 perform cat_account_internal.member_guard(p_actor,p_session,p_id);
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found then raise exception 'not_found';end if;
 if w.seq is distinct from p_expected or w.latest is distinct from p_revision then raise exception 'stale_revision';end if;
 if w.latest<=w.blocked_through or exists(select 1 from public.gallery_events where public_id=p_id and revision=p_revision and action in ('approve','reject')) then raise exception 'invalid_transition';end if;
 if coalesce(p_bucket,'') !~ '^[0-9a-f]{64}$' then raise exception 'invalid_submission';end if;
 insert into public.gallery_rate(bucket,hits,reset_at) values(p_bucket,1,now()+interval '1 hour')
 on conflict(bucket) do update set hits=case when gallery_rate.reset_at<=now() then 1 else gallery_rate.hits+1 end,
 reset_at=case when gallery_rate.reset_at<=now() then now()+interval '1 hour' else gallery_rate.reset_at end returning hits into n;
 if n>30 then raise exception 'rate_limited';end if;
 return jsonb_build_object('allowed',true);
end $$;

create function public.cat_account_manual_reserve(p_actor uuid,p_session uuid,p_id uuid,p_expected integer,p_revision integer,p_media_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype; m public.gallery_manual_media%rowtype;
begin
 perform cat_account_internal.member_guard(p_actor,p_session,p_id);
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found then raise exception 'not_found';end if;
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

create function public.cat_account_manual_stored(p_actor uuid,p_session uuid,p_id uuid,p_expected integer,p_revision integer,p_media_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare m jsonb;
begin
 perform cat_account_internal.member_guard(p_actor,p_session,p_id);
 m:=public.cat_account_manual_reserve(p_actor,p_session,p_id,p_expected,p_revision,p_media_hash);
 if not exists(select 1 from storage.objects where bucket_id='gallery-private' and name=m->>'key') then raise exception 'unverified_design';end if;
 update public.gallery_manual_media set stored_at=coalesce(stored_at,now()) where public_id=p_id and revision=p_revision;
 return jsonb_build_object('state','ready','hash',p_media_hash);
end $$;

-- Unified metadata list, immutable cursor and bounded page. Never return a
-- management hash, private design, story body, storage key or account UUID.
create function public.cat_account_list(p_actor uuid,p_session uuid,p_before timestamptz,p_before_id uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare items jsonb; has_more boolean;
begin
 if not cat_account_internal.session_valid(p_actor,p_session) then raise exception 'unauthorized';end if;
 if (p_before is null)<>(p_before_id is null) then raise exception 'invalid_submission';end if;
 with page as (
  select i.id,i.name,i.seq as item_seq,i.created_at,i.updated_at,i.gallery_public_id
  from public.cat_account_items i where i.owner_user_id=p_actor
  and (p_before is null or (i.created_at,i.id)<(p_before,p_before_id))
  order by i.created_at desc,i.id desc limit 13
 ), visible as (select * from page order by created_at desc,id desc limit 12),
 projected as (
  select v.id,v.created_at,jsonb_build_object('itemId',v.id,'name',coalesce(r.content->>'title',v.name),'seq',coalesce(w.seq,v.item_seq),
   'createdAt',v.created_at,'updatedAt',greatest(v.updated_at,e.created_at),'publicId',v.gallery_public_id,
   'status',case when w.public_id is null then 'private' when w.visibility='withdrawn' then 'withdrawn' when w.visibility='hidden' then 'hidden'
    when w.published=w.latest then 'published' when review.action='reject' then 'rejected' when review.action='approve' then 'approved' else 'submitted' end,
   'published',w.published,'latest',w.latest) as payload
  from visible v left join public.gallery_works w on w.public_id=v.gallery_public_id
  left join public.gallery_revisions r on r.public_id=w.public_id and r.revision=w.latest
  left join public.gallery_events e on e.public_id=w.public_id and e.seq=w.seq
  left join lateral (select action from public.gallery_events where public_id=w.public_id and revision=w.latest and action in ('approve','reject') order by seq desc limit 1) review on true
 )
 select coalesce((select jsonb_agg(payload order by created_at desc,id desc) from projected),'[]'::jsonb),
 (select count(*)>12 from page) into items,has_more;
 return jsonb_build_object('items',items,'hasMore',has_more);
end $$;
revoke all on function public.cat_account_submit_member(uuid,uuid,uuid,uuid,integer,jsonb,text,text,text),
 public.cat_account_withdraw(uuid,uuid,uuid,integer),public.cat_account_manage_read(uuid,uuid,uuid),
 public.cat_account_manual_upload_gate(uuid,uuid,uuid,integer,integer,text),
 public.cat_account_manual_reserve(uuid,uuid,uuid,integer,integer,text),
 public.cat_account_manual_stored(uuid,uuid,uuid,integer,integer,text),
 public.cat_account_list(uuid,uuid,timestamptz,uuid) from public,anon,authenticated,service_role;
grant execute on function public.cat_account_submit_member(uuid,uuid,uuid,uuid,integer,jsonb,text,text,text),
 public.cat_account_withdraw(uuid,uuid,uuid,integer),public.cat_account_manage_read(uuid,uuid,uuid),
 public.cat_account_manual_upload_gate(uuid,uuid,uuid,integer,integer,text),
 public.cat_account_manual_reserve(uuid,uuid,uuid,integer,integer,text),
 public.cat_account_manual_stored(uuid,uuid,uuid,integer,integer,text),
 public.cat_account_list(uuid,uuid,timestamptz,uuid) to service_role;

create function public.cat_account_metadata_input(p_actor uuid,p_session uuid,p_id uuid,p_expected integer,p_request uuid)
 returns jsonb language plpgsql volatile security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype;
begin
 perform cat_account_internal.member_guard(p_actor,p_session,p_id);
 select * into w from public.gallery_works where public_id=p_id;
 if not found then raise exception 'not_found';end if;
 select * into r from public.gallery_revisions where request_id=p_request;
 if found then
  if r.public_id is distinct from p_id then raise exception 'not_found';end if;
 else
  if w.seq is distinct from p_expected then raise exception 'stale_revision';end if;
  select * into r from public.gallery_revisions where public_id=p_id and revision=w.latest;
 end if;
 return jsonb_build_object('design',r.content->'design','render',r.content->'render','designHash',r.design_hash);
end $$;

create function public.cat_account_manual_metadata_media(p_actor uuid,p_session uuid,p_id uuid,p_expected integer,p_request uuid)
 returns jsonb language plpgsql volatile security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype; m public.gallery_manual_media%rowtype;
begin
 perform cat_account_internal.member_guard(p_actor,p_session,p_id);
 select * into w from public.gallery_works where public_id=p_id;
 if not found then raise exception 'not_found';end if;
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

create function public.cat_account_manual_revise_story(p_actor uuid,p_session uuid,p_id uuid,p_expected integer,p_request uuid,p_content jsonb,p_content_hash text,p_design_hash text,p_media_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; base jsonb; source jsonb; receipt jsonb; m public.gallery_manual_media%rowtype; r public.gallery_revisions%rowtype; n integer;
begin
 perform cat_account_internal.member_guard(p_actor,p_session,p_id);
 if p_request is null then raise exception 'invalid_submission';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request::text,202607));
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found then raise exception 'not_found';end if;
 base:=public.cat_account_metadata_input(p_actor,p_session,p_id,p_expected,p_request);
 source:=public.cat_account_manual_metadata_media(p_actor,p_session,p_id,p_expected,p_request);
 if source->>'mediaHash' is distinct from p_media_hash or base->>'designHash' is distinct from p_design_hash or base->'design' is distinct from p_content->'design' or base->'render' is distinct from p_content->'render' or p_content->'consent'->'remix' is distinct from 'false'::jsonb then raise exception 'unverified_design';end if;
 -- The metadata/media checks above bind the original immutable design and
 -- render settings and exact verified media to this transaction. Preserve old
 -- published revision until a separate Studio owner approval and publication.
 select * into r from public.gallery_revisions where request_id=p_request;
 if found then
  if r.public_id is distinct from p_id then raise exception 'not_found';end if;
  if r.content_hash is distinct from p_content_hash or r.content is distinct from p_content then raise exception 'request_conflict';end if;
  receipt:=jsonb_build_object('publicId',p_id,'revision',r.revision,'seq',w.seq);
 else
  if w.seq is distinct from p_expected then raise exception 'stale_revision';end if;
  if (select count(*) from public.gallery_revisions where public_id=p_id and created_at>=now()-interval '1 day')>=20 then raise exception 'revision_limit';end if;
  n:=w.latest+1;
  insert into public.gallery_revisions(public_id,revision,request_id,content,content_hash,design_hash) values(p_id,n,p_request,p_content,p_content_hash,p_design_hash);
  update public.gallery_works set latest=n,seq=w.seq+1 where public_id=p_id;
  insert into public.gallery_events(public_id,seq,revision,action,actor) values(p_id,w.seq+1,n,'revise',p_actor);
  receipt:=jsonb_build_object('publicId',p_id,'revision',n,'seq',w.seq+1);
 end if;
 n:=(receipt->>'revision')::integer;
 insert into public.gallery_manual_media(public_id,revision,design_hash,content_hash,render_settings,media_hash,object_key,stored_at)
 values(p_id,n,p_design_hash,p_content_hash,p_content->'render',p_media_hash,source->>'key',now())
 on conflict(public_id,revision) do nothing;
 select * into strict m from public.gallery_manual_media where public_id=p_id and revision=n;
 if m.media_hash is distinct from p_media_hash or m.design_hash is distinct from p_design_hash or m.content_hash is distinct from p_content_hash or m.render_settings is distinct from p_content->'render' or m.stored_at is null then raise exception 'request_conflict';end if;
 return receipt;
end $$;

revoke all on function public.cat_account_metadata_input(uuid,uuid,uuid,integer,uuid),public.cat_account_manual_metadata_media(uuid,uuid,uuid,integer,uuid),
 public.cat_account_manual_revise_story(uuid,uuid,uuid,integer,uuid,jsonb,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.cat_account_metadata_input(uuid,uuid,uuid,integer,uuid),public.cat_account_manual_metadata_media(uuid,uuid,uuid,integer,uuid),
 public.cat_account_manual_revise_story(uuid,uuid,uuid,integer,uuid,jsonb,text,text,text) to service_role;

commit;
