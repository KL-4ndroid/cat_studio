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
 action text not null check(action in ('submit','revise','approve','reject','publish','withdraw','hide','revoke_remix','feature','rotate_management')),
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
 renderer_sha text check(renderer_sha ~ '^[0-9a-f]{64}$'),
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


-- GAL-02b-3: bounded, private, append-only temporary JSON chunks; never a public object.
create table public.gallery_stages (
 request_id uuid primary key,
 public_id uuid not null,
 management_hash text not null check(management_hash ~ '^[0-9a-f]{64}$'),
 bucket text not null check(bucket ~ '^[0-9a-f]{64}$'),
 total_bytes integer not null check(total_bytes between 950001 and 64065536),
 raw_hash text not null check(raw_hash ~ '^[0-9a-f]{64}$'),
 expected integer check(expected>0),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '24 hours',
 receipt jsonb
);
create table public.gallery_stage_chunks (
 request_id uuid not null references public.gallery_stages(request_id) on delete cascade,
 part integer not null check(part>=0 and part<126),
 bytes bytea not null check(octet_length(bytes) between 1 and 512000),
 part_hash text not null check(part_hash ~ '^[0-9a-f]{64}$'),
 primary key(request_id,part),
 check(encode(pg_catalog.sha256(bytes),'hex')=part_hash)
);
create index gallery_stage_bucket_idx on public.gallery_stages(bucket,created_at);
alter table public.gallery_stages enable row level security;
alter table public.gallery_stage_chunks enable row level security;
revoke all on public.gallery_stages,public.gallery_stage_chunks from public,anon,authenticated,service_role;
grant select,insert,delete on public.gallery_stages,public.gallery_stage_chunks to service_role;
grant update(receipt) on public.gallery_stages to service_role;
create function public.gallery_stage_info(p_request uuid,p_id uuid,p_management_hash text)
 returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare s public.gallery_stages%rowtype;
begin
 select * into s from public.gallery_stages where request_id=p_request;
 if not found or s.public_id is distinct from p_id or s.management_hash is distinct from p_management_hash or exists(select 1 from public.gallery_works where public_id=p_id and management_hash is distinct from p_management_hash) or (s.receipt is null and s.expires_at<=now()) then raise exception 'not_found';end if;
 return jsonb_build_object('requestId',s.request_id,'publicId',s.public_id,'totalBytes',s.total_bytes,'rawHash',s.raw_hash,'expected',s.expected,'receipt',s.receipt,'received',coalesce((select jsonb_agg(part order by part) from public.gallery_stage_chunks where request_id=p_request),'[]'::jsonb));
end $$;
create function public.gallery_stage_reserve(p_request uuid,p_id uuid,p_management_hash text,p_bucket text,p_total integer,p_raw_hash text,p_expected integer)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare s public.gallery_stages%rowtype;
begin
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
create function public.gallery_stage_put(p_request uuid,p_id uuid,p_management_hash text,p_part integer,p_data text,p_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare s public.gallery_stages%rowtype; prior public.gallery_stage_chunks%rowtype; b bytea; want integer;
begin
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
create function public.gallery_stage_part(p_request uuid,p_id uuid,p_management_hash text,p_part integer)
 returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare s public.gallery_stages%rowtype; c public.gallery_stage_chunks%rowtype;
begin
 select * into s from public.gallery_stages where request_id=p_request;
 if not found or s.public_id is distinct from p_id or s.management_hash is distinct from p_management_hash or exists(select 1 from public.gallery_works where public_id=p_id and management_hash is distinct from p_management_hash) or s.receipt is not null or s.expires_at<=now() then raise exception 'not_found';end if;
 select * into c from public.gallery_stage_chunks where request_id=p_request and part=p_part;
 if not found then raise exception 'incomplete_upload';end if;
 return jsonb_build_object('part',c.part,'data',encode(c.bytes,'base64'),'hash',c.part_hash);
end $$;
create function public.gallery_stage_finish(p_request uuid,p_id uuid,p_management_hash text,p_raw_hash text,p_content jsonb,p_content_hash text,p_design_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare s public.gallery_stages%rowtype; result jsonb; n bigint; total bigint;
begin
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
revoke all on function public.gallery_stage_info(uuid,uuid,text),public.gallery_stage_reserve(uuid,uuid,text,text,integer,text,integer),public.gallery_stage_put(uuid,uuid,text,integer,text,text),public.gallery_stage_part(uuid,uuid,text,integer),public.gallery_stage_finish(uuid,uuid,text,text,jsonb,text,text) from public,anon,authenticated,service_role;
grant execute on function public.gallery_stage_info(uuid,uuid,text),public.gallery_stage_reserve(uuid,uuid,text,text,integer,text,integer),public.gallery_stage_put(uuid,uuid,text,integer,text,text),public.gallery_stage_part(uuid,uuid,text,integer),public.gallery_stage_finish(uuid,uuid,text,text,jsonb,text,text) to service_role;

-- Trusted server worker boundary. No guest or browser role can fetch the render snapshot or commit evidence.

-- Explicit owner request for private pre-review rendering. One request per revision, no raw bytes.
create table public.gallery_preview_requests(
 public_id uuid not null,revision integer not null,expected integer not null,
 requested_by uuid not null references auth.users(id),created_at timestamptz not null default now(),
 renderer_sha text not null check(renderer_sha ~ '^[0-9a-f]{64}$'),
 state text not null default 'queued' check(state in ('queued','running','failed','done')),
 attempts integer not null default 0 check(attempts between 0 and 3),
 lease uuid,lease_until timestamptz,next_attempt timestamptz not null default now(),
 check((state='running' and lease is not null and lease_until is not null) or (state<>'running' and lease is null and lease_until is null)),
 primary key(public_id,revision),
 foreign key(public_id,revision) references public.gallery_revisions(public_id,revision)
);
alter table public.gallery_preview_requests enable row level security;
revoke all on public.gallery_preview_requests from public,anon,authenticated,service_role;
grant select,insert,update on public.gallery_preview_requests to service_role;

create function public.gallery_render_input(p_id uuid,p_expected integer,p_revision integer)
 returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype; reviewer uuid;
begin
 select * into w from public.gallery_works where public_id=p_id;
 if not found then raise exception 'not_found';end if;
 if w.seq is distinct from p_expected or w.latest is distinct from p_revision then raise exception 'stale_revision';end if;
 if w.latest<=w.blocked_through then raise exception 'invalid_transition';end if;
 select e.actor into reviewer from public.gallery_events e where e.public_id=p_id and e.revision=p_revision and e.action='approve' order by e.seq desc limit 1;
 if reviewer is null and not exists(select 1 from public.gallery_events where public_id=p_id and revision=p_revision and action='reject') then
  select requested_by into reviewer from public.gallery_preview_requests where public_id=p_id and revision=p_revision and expected=p_expected;
 end if;
 if not exists(select 1 from public.studio_members where user_id=reviewer and active and role='owner') then raise exception 'forbidden';end if;
 select * into r from public.gallery_revisions where public_id=p_id and revision=p_revision;
 return jsonb_build_object('publicId',p_id,'revision',p_revision,'seq',w.seq,'design',r.content->'design','render',r.content->'render','designHash',r.design_hash,'contentHash',r.content_hash);
end $$;
create function public.gallery_render_commit(p_id uuid,p_expected integer,p_revision integer,p_design_hash text,p_content_hash text,p_media_hash text,p_renderer_sha text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; v public.gallery_design_proofs%rowtype; snapshot jsonb; reviewer uuid; k text;
begin
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found then raise exception 'not_found';end if;
 snapshot:=public.gallery_render_input(p_id,p_expected,p_revision);
 if snapshot->>'designHash' is distinct from p_design_hash or snapshot->>'contentHash' is distinct from p_content_hash or coalesce(p_media_hash,'') !~ '^[0-9a-f]{64}$' or coalesce(p_renderer_sha,'') !~ '^[0-9a-f]{64}$' then raise exception 'unverified_design';end if;
 select e.actor into reviewer from public.gallery_events e where e.public_id=p_id and e.revision=p_revision and e.action='approve' order by e.seq desc limit 1;
 if reviewer is null and not exists(select 1 from public.gallery_events where public_id=p_id and revision=p_revision and action='reject') then
  select requested_by into reviewer from public.gallery_preview_requests where public_id=p_id and revision=p_revision and expected=p_expected;
 end if;
 k:=p_id::text||'/'||p_media_hash||'.webp';
 if not exists(select 1 from storage.objects where bucket_id='gallery-private' and name=k) then raise exception 'unverified_design';end if;
 insert into public.gallery_design_proofs(public_id,revision,design_hash,content_hash,media_hash,object_key,verified_by,renderer_sha)
 values(p_id,p_revision,p_design_hash,p_content_hash,p_media_hash,k,reviewer,p_renderer_sha)
 on conflict(public_id,revision) do nothing;
 select * into v from public.gallery_design_proofs where public_id=p_id and revision=p_revision;
 if v.design_hash is distinct from p_design_hash or v.content_hash is distinct from p_content_hash or v.media_hash is distinct from p_media_hash or v.renderer_sha is distinct from p_renderer_sha then raise exception 'request_conflict';end if;
 return jsonb_build_object('publicId',p_id,'revision',p_revision,'mediaHash',v.media_hash,'rendererSha',v.renderer_sha);
end $$;
create function public.gallery_publish_verified(p_id uuid,p_expected integer,p_revision integer,p_actor uuid,p_renderer_sha text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found then raise exception 'not_found';end if;
 if w.seq is distinct from p_expected or w.latest is distinct from p_revision then raise exception 'stale_revision';end if;
 if coalesce(p_renderer_sha,'') !~ '^[0-9a-f]{64}$' then raise exception 'unverified_design';end if;
 perform public.gallery_render_input(p_id,p_expected,p_revision);
 select * into r from public.gallery_revisions where public_id=p_id and revision=p_revision;
 -- Reuse only the same work, identical visual settings, and the pinned trusted renderer.
 insert into public.gallery_design_proofs(public_id,revision,design_hash,content_hash,media_hash,object_key,verified_by,renderer_sha)
 select p_id,p_revision,r.design_hash,r.content_hash,v.media_hash,v.object_key,v.verified_by,v.renderer_sha
 from public.gallery_design_proofs v join public.gallery_revisions prior on prior.public_id=v.public_id and prior.revision=v.revision
 join storage.objects o on o.bucket_id='gallery-private' and o.name=v.object_key
 where v.public_id=p_id and v.design_hash=r.design_hash and v.design_hash=prior.design_hash and v.content_hash=prior.content_hash
 and prior.content->'render'=r.content->'render' and v.renderer_sha=p_renderer_sha
 order by v.revision desc limit 1 on conflict(public_id,revision) do nothing;
 if not exists(select 1 from public.gallery_design_proofs v join storage.objects o on o.bucket_id='gallery-private' and o.name=v.object_key where v.public_id=p_id and v.revision=p_revision and v.design_hash=r.design_hash and v.content_hash=r.content_hash and v.renderer_sha=p_renderer_sha) then raise exception 'unverified_design';end if;
 return public.gallery_transition(p_id,p_expected,'publish',p_revision,p_actor,null,null);
end $$;
revoke all on function public.gallery_render_input(uuid,integer,integer),public.gallery_render_commit(uuid,integer,integer,text,text,text,text),public.gallery_publish_verified(uuid,integer,integer,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.gallery_render_input(uuid,integer,integer),public.gallery_render_commit(uuid,integer,integer,text,text,text,text),public.gallery_publish_verified(uuid,integer,integer,uuid,text) to service_role;



-- Metadata-only revisions read the immutable design server-side, never return raw V4 to browser.
create function public.gallery_metadata_input(p_id uuid,p_management_hash text,p_expected integer,p_request uuid)
 returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype;
begin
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
revoke all on function public.gallery_metadata_input(uuid,text,integer,uuid) from public,anon,authenticated,service_role;
grant execute on function public.gallery_metadata_input(uuid,text,integer,uuid) to service_role;


-- Rotation requires old proof and independent new proof. Lost receipt replay requires knowledge of the new proof.
create function public.gallery_rotate_management(p_id uuid,p_expected integer,p_old_hash text,p_new_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype;
begin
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
revoke all on function public.gallery_rotate_management(uuid,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function public.gallery_rotate_management(uuid,integer,text,text) to service_role;


-- GAL-04a: owner-only, bounded metadata projections; no design JSON or management hash.
create function public.gallery_owner_list(p_actor uuid,p_offset integer,p_filter text)
 returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare result jsonb; n integer;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 if p_offset is null or p_offset<0 or p_offset>1000 or p_filter is null or p_filter not in ('all','pending','published','closed') then raise exception 'invalid_submission';end if;
 with candidates as (
 select w.public_id,w.seq,w.latest,w.published,w.visibility,w.featured,w.blocked_through,r.created_at,r.content->>'title' as title,r.content->>'author' as author,
 coalesce((select e.action from public.gallery_events e where e.public_id=w.public_id and e.revision=w.latest and e.action in ('approve','reject') order by e.seq desc limit 1),'submitted') as review
 from public.gallery_works w join public.gallery_revisions r on r.public_id=w.public_id and r.revision=w.latest
 ), page as (
 select * from candidates c where p_filter='all' or (p_filter='pending' and c.latest>c.blocked_through and c.review='submitted') or (p_filter='published' and c.visibility='published') or (p_filter='closed' and c.visibility in ('hidden','withdrawn'))
 order by created_at desc,public_id desc offset p_offset limit 21
 )
 select coalesce(jsonb_agg(jsonb_build_object('publicId',public_id,'seq',seq,'latest',latest,'published',published,'visibility',visibility,'featured',featured,'review',review,'title',title,'author',author,'updatedAt',created_at) order by created_at desc,public_id desc),'[]'::jsonb),count(*)::integer into result,n from page;
 if n>20 then result:=result-20;end if;
 return jsonb_build_object('items',result,'next',case when n>20 then p_offset+20 else null end);
end $$;
create function public.gallery_owner_detail(p_actor uuid,p_id uuid,p_expected integer)
 returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype; review text; history jsonb; events jsonb;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 select * into w from public.gallery_works where public_id=p_id;
 if not found then raise exception 'not_found';end if;
 if w.seq is distinct from p_expected then raise exception 'stale_revision';end if;
 select * into r from public.gallery_revisions where public_id=p_id and revision=w.latest;
 select e.action into review from public.gallery_events e where e.public_id=p_id and e.revision=w.latest and e.action in ('approve','reject') order by e.seq desc limit 1;
 select coalesce(jsonb_agg(jsonb_build_object('revision',v.revision,'title',v.content->>'title','author',v.content->>'author','story',v.content->>'story','createdAt',v.created_at) order by v.revision desc),'[]'::jsonb) into history
 from (select * from public.gallery_revisions where public_id=p_id order by revision desc limit 20) v;
 select coalesce(jsonb_agg(jsonb_build_object('seq',e.seq,'revision',e.revision,'action',e.action,'createdAt',e.created_at) order by e.seq desc),'[]'::jsonb) into events
 from (select * from public.gallery_events where public_id=p_id order by seq desc limit 40) e;
 return jsonb_build_object('publicId',w.public_id,'seq',w.seq,'latest',w.latest,'published',w.published,'visibility',w.visibility,'featured',w.featured,'blockedThrough',w.blocked_through,'review',coalesce(review,'submitted'),'title',r.content->>'title','author',r.content->>'author','story',r.content->>'story','consent',r.content->'consent','revokedRemix',w.revoked_remix,'render',r.content->'render','history',history,'events',events,'historyLimited',w.latest>20,'eventsLimited',w.seq>40);
end $$;
revoke all on function public.gallery_owner_list(uuid,integer,text),public.gallery_owner_detail(uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.gallery_owner_list(uuid,integer,text),public.gallery_owner_detail(uuid,uuid,integer) to service_role;


create function public.gallery_owner_preview(p_actor uuid,p_id uuid,p_expected integer,p_revision integer,p_renderer_sha text,p_request boolean)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype; v public.gallery_design_proofs%rowtype; q public.gallery_preview_requests%rowtype;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 if coalesce(p_renderer_sha,'') !~ '^[0-9a-f]{64}$' then raise exception 'unverified_design';end if;
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found then raise exception 'not_found';end if;
 if w.seq is distinct from p_expected or w.latest is distinct from p_revision then raise exception 'stale_revision';end if;
 if w.latest<=w.blocked_through then raise exception 'invalid_transition';end if;
 select * into r from public.gallery_revisions where public_id=p_id and revision=p_revision;
 select v0.* into v from public.gallery_design_proofs v0 join public.gallery_revisions prior on prior.public_id=v0.public_id and prior.revision=v0.revision
 join storage.objects o on o.bucket_id='gallery-private' and o.name=v0.object_key
 where v0.public_id=p_id and v0.design_hash=r.design_hash and v0.design_hash=prior.design_hash and v0.content_hash=prior.content_hash
 and prior.content->'render'=r.content->'render' and v0.renderer_sha=p_renderer_sha order by v0.revision desc limit 1;
 if found then return jsonb_build_object('state','ready','hash',v.media_hash,'key',v.object_key);end if;
 if p_request then
  if exists(select 1 from public.gallery_events where public_id=p_id and revision=p_revision and action='reject') then raise exception 'invalid_transition';end if;
  insert into public.gallery_preview_requests(public_id,revision,expected,requested_by,renderer_sha) values(p_id,p_revision,p_expected,p_actor,p_renderer_sha)
  on conflict(public_id,revision) do update set expected=excluded.expected,requested_by=excluded.requested_by,renderer_sha=excluded.renderer_sha,created_at=now(),state='queued',attempts=0,lease=null,lease_until=null,next_attempt=now()
  where gallery_preview_requests.expected<>excluded.expected or gallery_preview_requests.renderer_sha<>excluded.renderer_sha or gallery_preview_requests.state='failed' or (gallery_preview_requests.state='running' and gallery_preview_requests.lease_until<=now() and gallery_preview_requests.attempts>=3);
 end if;
 select * into q from public.gallery_preview_requests where public_id=p_id and revision=p_revision and expected=p_expected;
 return jsonb_build_object('state',case when not found or q.renderer_sha is distinct from p_renderer_sha then 'missing' when q.state='failed' or (q.state='running' and q.attempts>=3 and q.lease_until<=now()) then 'failed' when q.state='running' and q.lease_until>now() then 'running' else 'queued' end);
end $$;
create function public.gallery_review_verified(p_actor uuid,p_id uuid,p_expected integer,p_revision integer,p_action text,p_renderer_sha text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare preview jsonb;
begin
 if p_action not in ('approve','reject') then raise exception 'invalid_action';end if;
 preview:=public.gallery_owner_preview(p_actor,p_id,p_expected,p_revision,p_renderer_sha,false);
 if p_action='approve' and preview->>'state'<>'ready' then raise exception 'unverified_design';end if;
 return public.gallery_transition(p_id,p_expected,p_action,p_revision,p_actor,null,null);
end $$;
revoke all on function public.gallery_owner_preview(uuid,uuid,integer,integer,text,boolean),public.gallery_review_verified(uuid,uuid,integer,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function public.gallery_owner_preview(uuid,uuid,integer,integer,text,boolean),public.gallery_review_verified(uuid,uuid,integer,integer,text,text) to service_role;


-- Claim one current job; a lease is a fencing token, not a browser credential.
create function public.gallery_preview_claim(p_lease uuid,p_renderer_sha text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare q public.gallery_preview_requests%rowtype;
begin
 if p_lease is null or coalesce(p_renderer_sha,'') !~ '^[0-9a-f]{64}$' then raise exception 'invalid_submission';end if;
 select j.* into q from public.gallery_preview_requests j
 join public.gallery_works w on w.public_id=j.public_id and w.latest=j.revision and w.seq=j.expected and w.latest>w.blocked_through
 join public.studio_members m on m.user_id=j.requested_by and m.active and m.role='owner'
 where j.renderer_sha=p_renderer_sha and j.attempts<3 and j.next_attempt<=now()
 and (j.state='queued' or (j.state='running' and j.lease_until<=now()))
 and not exists(select 1 from public.gallery_events e where e.public_id=j.public_id and e.revision=j.revision and e.action='reject')
 and not exists(select 1 from public.gallery_design_proofs p where p.public_id=j.public_id and p.revision=j.revision)
 order by j.created_at,j.public_id,j.revision limit 1 for update of j skip locked;
 if not found then return null;end if;
 update public.gallery_preview_requests set state='running',attempts=q.attempts+1,lease=p_lease,lease_until=now()+interval '3 minutes'
 where public_id=q.public_id and revision=q.revision;
 return jsonb_build_object('publicId',q.public_id,'revision',q.revision,'expected',q.expected,'lease',p_lease,'attempt',q.attempts+1);
end $$;
create function public.gallery_preview_complete(p_id uuid,p_expected integer,p_revision integer,p_lease uuid,p_design_hash text,p_content_hash text,p_media_hash text,p_renderer_sha text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare q public.gallery_preview_requests%rowtype; result jsonb;
begin
 -- Same lock ordering as owner_preview: work first, then queue.
 perform 1 from public.gallery_works where public_id=p_id for update;
 select * into q from public.gallery_preview_requests where public_id=p_id and revision=p_revision for update;
 if not found or q.expected is distinct from p_expected or q.renderer_sha is distinct from p_renderer_sha or q.state<>'running' or q.lease is distinct from p_lease or q.lease_until<=clock_timestamp() then raise exception 'stale_revision';end if;
 result:=public.gallery_render_commit(p_id,p_expected,p_revision,p_design_hash,p_content_hash,p_media_hash,p_renderer_sha);
 update public.gallery_preview_requests set state='done',lease=null,lease_until=null where public_id=p_id and revision=p_revision;
 return result;
end $$;
create function public.gallery_preview_fail(p_id uuid,p_expected integer,p_revision integer,p_lease uuid)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare q public.gallery_preview_requests%rowtype; next_state text;
begin
 select * into q from public.gallery_preview_requests where public_id=p_id and revision=p_revision for update;
 if not found or q.expected is distinct from p_expected or q.state<>'running' or q.lease is distinct from p_lease or q.lease_until<=clock_timestamp() then raise exception 'stale_revision';end if;
 next_state:=case when q.attempts>=3 then 'failed' else 'queued' end;
 update public.gallery_preview_requests set state=next_state,lease=null,lease_until=null,next_attempt=now()+make_interval(secs=>30*q.attempts) where public_id=p_id and revision=p_revision;
 return jsonb_build_object('state',next_state);
end $$;
revoke all on function public.gallery_preview_claim(uuid,text),public.gallery_preview_complete(uuid,integer,integer,uuid,text,text,text,text),public.gallery_preview_fail(uuid,integer,integer,uuid) from public,anon,authenticated,service_role;
grant execute on function public.gallery_preview_claim(uuid,text),public.gallery_preview_complete(uuid,integer,integer,uuid,text,text,text,text),public.gallery_preview_fail(uuid,integer,integer,uuid) to service_role;


-- Owner-only keyset pagination. Bind every page to the selected work sequence.
create function public.gallery_owner_history(p_actor uuid,p_id uuid,p_expected integer,p_kind text,p_before integer)
 returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; items jsonb; n integer; cap integer; cursor_key text;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 if p_kind is null or p_kind not in ('revisions','events') or p_before is null or p_before<2 then raise exception 'invalid_submission';end if;
 select * into w from public.gallery_works where public_id=p_id;
 if not found then raise exception 'not_found';end if;
 if w.seq is distinct from p_expected then raise exception 'stale_revision';end if;
 if p_kind='revisions' then
  cap:=20;cursor_key:='revision';
  if p_before>w.latest then raise exception 'invalid_submission';end if;
  select coalesce(jsonb_agg(jsonb_build_object('revision',v.revision,'title',v.content->>'title','author',v.content->>'author','story',v.content->>'story','createdAt',v.created_at) order by v.revision desc),'[]'::jsonb),count(*)::integer into items,n
  from (select revision,content,created_at from public.gallery_revisions where public_id=p_id and revision<p_before order by revision desc limit 21) v;
 else
  cap:=40;cursor_key:='seq';
  if p_before>w.seq then raise exception 'invalid_submission';end if;
  select coalesce(jsonb_agg(jsonb_build_object('seq',e.seq,'revision',e.revision,'action',e.action,'createdAt',e.created_at) order by e.seq desc),'[]'::jsonb),count(*)::integer into items,n
  from (select seq,revision,action,created_at from public.gallery_events where public_id=p_id and seq<p_before order by seq desc limit 41) e;
 end if;
 if n>cap then items:=items-cap;end if;
 return jsonb_build_object('publicId',p_id,'seq',w.seq,'kind',p_kind,'items',items,'nextBefore',case when n>cap then (items->(cap-1)->>cursor_key)::integer else null end);
end $$;
revoke all on function public.gallery_owner_history(uuid,uuid,integer,text,integer) from public,anon,authenticated,service_role;
grant execute on function public.gallery_owner_history(uuid,uuid,integer,text,integer) to service_role;


-- Public feed: exactly the existing publication projection, never private snapshots.
-- Exclusive timestamp/UUID keyset retains PostgreSQL timestamp precision.
create function public.gallery_public_list(p_filter text,p_before_at timestamptz,p_before_id uuid)
 returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare items jsonb; n integer;
begin
 if p_filter is null or p_filter not in ('all','featured') or (p_before_at is null)<>(p_before_id is null) then raise exception 'invalid_submission';end if;
 with eligible as (
  select w.public_id,w.published_at
  from public.gallery_works w
  join public.gallery_revisions r on r.public_id=w.public_id and r.revision=w.published
  join public.gallery_design_proofs v on v.public_id=r.public_id and v.revision=r.revision and v.design_hash=r.design_hash and v.content_hash=r.content_hash
  join storage.objects o on o.bucket_id='gallery-private' and o.name=v.object_key
  where w.visibility='published' and r.content->'consent'->'public'='true'::jsonb
   and exists(select 1 from public.gallery_events e where e.public_id=w.public_id and e.revision=r.revision and e.action='approve')
   and (p_filter='all' or w.featured)
   and (p_before_at is null or (w.published_at,w.public_id)<(p_before_at,p_before_id))
  order by w.published_at desc,w.public_id desc limit 13
 )
 select coalesce(jsonb_agg(public.gallery_public_detail(public_id)-'story' order by published_at desc,public_id desc),'[]'::jsonb),count(*)::integer into items,n from eligible;
 if n>12 then items:=items-12;end if;
 return jsonb_build_object('items',items,'next',case when n>12 then jsonb_build_object('publishedAt',items->11->>'publishedAt','publicId',items->11->>'publicId') else null end);
end $$;
revoke all on function public.gallery_public_list(text,timestamptz,uuid) from public,anon,authenticated,service_role;
grant execute on function public.gallery_public_list(text,timestamptz,uuid) to service_role;

-- GAL-05b-2: service-only bounded remix, on unpublished candidate schema.
create function public.gallery_remix_current(p_id uuid,p_revision integer,p_content_hash text)
 returns boolean language sql stable security invoker set search_path='' as $$
 select exists(
  select 1 from public.gallery_works w
  join public.gallery_revisions r on r.public_id=w.public_id and r.revision=w.published
  where w.public_id=p_id and w.published=p_revision and w.visibility='published'
   and not w.revoked_remix and r.content->'consent'->'remix'='true'::jsonb
   and r.content_hash=p_content_hash and public.gallery_public_detail(p_id) is not null
 )
 $$;
create function public.gallery_remix_input(p_id uuid,p_revision integer,p_bucket text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare n integer; result jsonb;
begin
 if p_id is null or p_revision is null or p_revision<1 or coalesce(p_bucket,'') !~ '^[0-9a-f]{64}$'
 then raise exception 'invalid_submission';end if;
 insert into public.gallery_rate(bucket,hits,reset_at) values(p_bucket,1,now()+interval '1 hour')
 on conflict(bucket) do update set hits=case when gallery_rate.reset_at<=now() then 1 else least(31,gallery_rate.hits+1) end,
 reset_at=case when gallery_rate.reset_at<=now() then now()+interval '1 hour' else gallery_rate.reset_at end
 returning hits into n;
 if n>30 then return jsonb_build_object('limited',true);end if;
 select jsonb_build_object('publicId',w.public_id,'revision',r.revision,'content',r.content,'contentHash',r.content_hash)
 into result from public.gallery_works w
 join public.gallery_revisions r on r.public_id=w.public_id and r.revision=w.published
 where w.public_id=p_id and r.revision=p_revision
 and public.gallery_remix_current(p_id,p_revision,r.content_hash)
 and octet_length(r.content::text)<=900000;
 return result;
end $$;
revoke all on function public.gallery_remix_current(uuid,integer,text),public.gallery_remix_input(uuid,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.gallery_remix_current(uuid,integer,text),public.gallery_remix_input(uuid,integer,text) to service_role;

notify pgrst,'reload schema';
commit;
