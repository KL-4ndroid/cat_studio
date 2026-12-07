-- GAL-02a candidate schema. Only install in disposable CI until explicit release approval.
begin;
create table public.gallery_works (
 public_id uuid primary key,
 management_hash text not null check(management_hash ~ '^[0-9a-f]{64}$'),
 seq integer not null default 1 check(seq>0),
 latest integer not null default 1 check(latest>0),
 published integer,
 visibility text not null default 'private' check(visibility in ('private','published','withdrawn','hidden')),
 blocked_through integer not null default 0 check(blocked_through>=0 and blocked_through<=latest),
 featured boolean not null default false,
 revoked_remix boolean not null default false,
 published_at timestamptz,
 created_at timestamptz not null default now(),
 check((visibility='published')=(published is not null)),
 check((published is null)=(published_at is null)),
 check(published is null or (published>=1 and published<=latest)),
 check(not featured or visibility='published')
);
create table public.gallery_revisions (
 public_id uuid not null references public.gallery_works(public_id),
 revision integer not null check(revision>0),
 request_id uuid not null unique,
 content jsonb not null check(jsonb_typeof(content)='object'),
 content_hash text not null check(content_hash ~ '^[0-9a-f]{64}$'),
 design_hash text not null check(design_hash ~ '^[0-9a-f]{64}$'),
 created_at timestamptz not null default now(),
 primary key(public_id,revision),
 check(coalesce(content->>'designHash','')=design_hash),
 check((content->'consent'->'public') is not distinct from 'true'::jsonb),
 check(coalesce(content->'consent'->>'version','')='gallery-consent-v1'),
 check(coalesce(length(content->>'title'),0) between 1 and 40)
);
alter table public.gallery_works add constraint gallery_latest_fk foreign key(public_id,latest) references public.gallery_revisions(public_id,revision) deferrable initially deferred;
alter table public.gallery_works add constraint gallery_published_fk foreign key(public_id,published) references public.gallery_revisions(public_id,revision);
create table public.gallery_events (
 public_id uuid not null references public.gallery_works(public_id),
 seq integer not null check(seq>0),
 revision integer not null,
 action text not null check(action in ('submit','revise','approve','reject','publish','withdraw','hide','revoke_remix','feature')),
 actor uuid references auth.users(id),
 created_at timestamptz not null default now(),
 primary key(public_id,seq),
 foreign key(public_id,revision) references public.gallery_revisions(public_id,revision)
);
-- Only the future trusted media verifier may insert a proof. The raw upload alone is not evidence.
create table public.gallery_design_proofs (
 public_id uuid not null,
 revision integer not null,
 design_hash text not null check(design_hash ~ '^[0-9a-f]{64}$'),
 content_hash text not null check(content_hash ~ '^[0-9a-f]{64}$'),
 media_hash text not null check(media_hash ~ '^[0-9a-f]{64}$'),
 object_key text not null,
 verified_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 primary key(public_id,revision),
 foreign key(public_id,revision) references public.gallery_revisions(public_id,revision),
 check(object_key=public_id::text||'/'||media_hash||'.webp')
);
create index gallery_public_feed_idx on public.gallery_works(published_at desc,public_id desc) where visibility='published';
create index gallery_events_review_idx on public.gallery_events(public_id,revision,seq desc) where action in ('approve','reject');
create table public.gallery_rate (
 bucket text primary key check(bucket ~ '^[0-9a-f]{64}$'),
 hits integer not null check(hits>0),
 reset_at timestamptz not null
);
alter table public.gallery_works enable row level security;
alter table public.gallery_revisions enable row level security;
alter table public.gallery_events enable row level security;
alter table public.gallery_design_proofs enable row level security;
alter table public.gallery_rate enable row level security;
revoke all on public.gallery_works,public.gallery_revisions,public.gallery_events,public.gallery_design_proofs,public.gallery_rate from public,anon,authenticated,service_role;
grant select,insert,update on public.gallery_works,public.gallery_rate to service_role;
grant select,insert on public.gallery_revisions,public.gallery_events,public.gallery_design_proofs to service_role;
-- Use the existing active owner membership. No new privileges for browser roles.
grant select(user_id,role,active) on public.studio_members to service_role;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('gallery-private','gallery-private',false,64000000,array['application/json','image/webp']);
create policy gallery_storage_browser_deny on storage.objects as restrictive for all to anon,authenticated
 using(bucket_id<>'gallery-private') with check(bucket_id<>'gallery-private');

-- p_management_hash is derived by the trusted server from the guest secret and work ID.
-- The server validates GAL-01 canonical content before calling; SQL independently checks critical state.
create function public.gallery_submit(p_id uuid,p_request uuid,p_management_hash text,p_content jsonb,p_content_hash text,p_design_hash text,p_bucket text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.gallery_revisions%rowtype; w public.gallery_works%rowtype; n integer;
begin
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
create function public.gallery_revise(p_id uuid,p_management_hash text,p_expected integer,p_request uuid,p_content jsonb,p_content_hash text,p_design_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype; n integer;
begin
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
create function public.gallery_transition(p_id uuid,p_expected integer,p_action text,p_revision integer,p_actor uuid,p_management_hash text,p_enabled boolean default null)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype; review text;
begin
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
   insert into public.gallery_design_proofs(public_id,revision,design_hash,content_hash,media_hash,object_key,verified_by)
   select p_id,w.latest,r.design_hash,r.content_hash,v.media_hash,v.object_key,v.verified_by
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
-- Server-only projection. No raw design, internal keys, actor, token, order or private metadata.
create function public.gallery_public_detail(p_id uuid)
 returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('publicId',w.public_id,'title',r.content->>'title','displayName',coalesce(nullif(r.content->>'author',''),'匿名創作者'),
 'story',coalesce(r.content->>'story',''),'designImage','/api/gallery?action=design-image&id='||w.public_id::text||'&revision='||r.revision::text,
 'featured',w.featured,'publishedAt',w.published_at,'remixAllowed',coalesce(r.content->'consent'->'remix'='true'::jsonb,false) and not w.revoked_remix)
 from public.gallery_works w join public.gallery_revisions r on r.public_id=w.public_id and r.revision=w.published
 join public.gallery_design_proofs v on v.public_id=r.public_id and v.revision=r.revision and v.design_hash=r.design_hash and v.content_hash=r.content_hash
 join storage.objects o on o.bucket_id='gallery-private' and o.name=v.object_key
 where w.public_id=p_id and w.visibility='published' and r.content->'consent'->'public'='true'::jsonb
 and exists(select 1 from public.gallery_events e where e.public_id=w.public_id and e.revision=r.revision and e.action='approve')
 $$;
revoke all on function public.gallery_submit(uuid,uuid,text,jsonb,text,text,text),public.gallery_revise(uuid,text,integer,uuid,jsonb,text,text),public.gallery_transition(uuid,integer,text,integer,uuid,text,boolean),public.gallery_public_detail(uuid) from public,anon,authenticated,service_role;
grant execute on function public.gallery_submit(uuid,uuid,text,jsonb,text,text,text),public.gallery_revise(uuid,text,integer,uuid,jsonb,text,text),public.gallery_transition(uuid,integer,text,integer,uuid,text,boolean),public.gallery_public_detail(uuid) to service_role;

-- GAL-02b: authenticated guest metadata and strictly current public media proof.
create function public.gallery_manage_read(p_id uuid,p_management_hash text)
 returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype; review text;
begin
 select * into w from public.gallery_works where public_id=p_id;
 if not found or w.management_hash is distinct from p_management_hash then raise exception 'not_found';end if;
 select * into r from public.gallery_revisions where public_id=p_id and revision=w.latest;
 select action into review from public.gallery_events where public_id=p_id and revision=w.latest and action in ('approve','reject') order by seq desc limit 1;
 return jsonb_build_object('publicId',w.public_id,'seq',w.seq,'latest',w.latest,'published',w.published,'visibility',w.visibility,'review',coalesce(review,'submitted'),'title',r.content->>'title','author',r.content->>'author','story',r.content->>'story','consent',r.content->'consent','revoked',jsonb_build_object('remix',w.revoked_remix));
end $$;
create function public.gallery_public_media(p_id uuid,p_revision integer)
 returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('key',v.object_key,'hash',v.media_hash)
 from public.gallery_works w join public.gallery_design_proofs v on v.public_id=w.public_id and v.revision=w.published
 where w.public_id=p_id and w.published=p_revision and public.gallery_public_detail(p_id) is not null
 $$;
revoke all on function public.gallery_manage_read(uuid,text),public.gallery_public_media(uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.gallery_manage_read(uuid,text),public.gallery_public_media(uuid,integer) to service_role;

notify pgrst,'reload schema';
commit;
