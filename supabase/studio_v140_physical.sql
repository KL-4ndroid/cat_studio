-- UIUX-14e V1.4a candidate installation script (not yet applied to Supabase).
-- Internal works, immutable revision history, private originals. No public publishing.
begin;
create table public.studio_physical_works (
 id uuid primary key default gen_random_uuid(),
 display_no integer not null unique check(display_no between 1 and 999999),
 name text not null check(length(btrim(name)) between 1 and 60),
 legacy_id text unique check(legacy_id ~ '^(0[1-9]|1[0-9])$'),
 source_sha text not null check(source_sha ~ '^[a-f0-9]{64}$'),
 normalized_sha text not null unique check(normalized_sha ~ '^[a-f0-9]{64}$'),
 source_mime text not null check(source_mime in ('image/png','image/jpeg','image/webp')),
 source_bytes integer not null check(source_bytes between 1 and 12582912),
 source_width integer not null check(source_width between 1 and 24000000),
 source_height integer not null check(source_height between 1 and 24000000),
 normalized_bytes integer not null check(normalized_bytes between 1 and 2000000),
 source_key text unique,
 normalized_key text unique,
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 check(source_width::bigint*source_height<=24000000),
 check((legacy_id is not null and display_no=legacy_id::integer and source_key is null and normalized_key is null)
 or (legacy_id is null and display_no>=20 and source_key is not null and normalized_key is not null
 and source_key=id::text||'/original' and normalized_key=id::text||'/normalized.png'))
);
create unique index studio_physical_source_hash on public.studio_physical_works(source_sha);
create table public.studio_physical_revisions (
 work_id uuid not null references public.studio_physical_works(id),
 revision integer not null check(revision between 1 and 50),
 parent_revision integer,
 request_id uuid not null unique,
 request_hash text not null check(request_hash ~ '^[a-f0-9]{64}$'),
 palette_version uuid not null references public.studio_palette_versions(id),
 photo_sha text not null check(photo_sha ~ '^[a-f0-9]{64}$'),
 calibration jsonb not null check(jsonb_typeof(calibration)='object' and octet_length(calibration::text)<=1500000),
 created_by uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 primary key(work_id,revision),
 foreign key(work_id,parent_revision) references public.studio_physical_revisions(work_id,revision),
 check(parent_revision is null or parent_revision<revision)
);
-- Review is separate from immutable snapshot. No public pointer or publication endpoint.
create table public.studio_physical_reviews (
 work_id uuid not null,
 revision integer not null,
 reviewed_by uuid references auth.users(id) on delete set null,
 reviewed_at timestamptz not null default now(),
 primary key(work_id,revision),
 foreign key(work_id,revision) references public.studio_physical_revisions(work_id,revision)
);
alter table public.studio_physical_works enable row level security;
alter table public.studio_physical_revisions enable row level security;
alter table public.studio_physical_reviews enable row level security;
revoke all on public.studio_physical_works,public.studio_physical_revisions,public.studio_physical_reviews from public,anon,authenticated,service_role;
grant select on public.studio_physical_works,public.studio_physical_revisions,public.studio_physical_reviews to authenticated;
create policy physical_works_read on public.studio_physical_works for select to authenticated using((select public.studio_has_role()));
create policy physical_revisions_read on public.studio_physical_revisions for select to authenticated using((select public.studio_has_role()));
create policy physical_reviews_read on public.studio_physical_reviews for select to authenticated using((select public.studio_has_role()));
-- Server-side API must validate actual bytes, pigment IDs, geometry, rows, auth and membership.
-- Service-only writes; no direct authenticated writes, no DELETE and no UPDATE on revision/review.
grant select,insert on public.studio_physical_works,public.studio_physical_revisions,public.studio_physical_reviews to service_role;
grant update(name) on public.studio_physical_works to service_role;
grant select(user_id,role,active) on public.studio_members to service_role;
-- Deliberately fail if bucket already exists; do not mutate unrelated existing bucket.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('studio-physical-private','studio-physical-private',false,12582912,array['image/png','image/jpeg','image/webp']);
-- Restrictive policy blocks browser access even if another permissive policy exists.
create policy physical_storage_browser_deny on storage.objects as restrictive for all to anon,authenticated
 using(bucket_id<>'studio-physical-private') with check(bucket_id<>'studio-physical-private');
-- Append snapshot: membership rechecked in transaction, optimistic expected revision, idempotent request.
-- Security invoker, service_role only. The future API must compute canonical request hash.
create function public.studio_physical_append(p_actor uuid,p_work uuid,p_expected integer,p_request uuid,p_hash text,p_palette uuid,p_photo_sha text,p_calibration jsonb,p_parent integer default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.studio_physical_works%rowtype; old public.studio_physical_revisions%rowtype; n integer; inserted public.studio_physical_revisions%rowtype;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role in ('owner','staff')) then raise exception 'forbidden'; end if;
 if p_expected is null or p_expected<0 or p_request is null or p_hash is null or p_hash!~'^[a-f0-9]{64}$' or p_palette is null or p_photo_sha is null or p_calibration is null then raise exception 'physical_invalid'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_work::text,5140));
 select * into w from public.studio_physical_works where id=p_work;
 if not found or w.normalized_sha<>p_photo_sha then raise exception 'physical_photo_conflict'; end if;
 select * into old from public.studio_physical_revisions where request_id=p_request;
 if found then
  if old.work_id<>p_work or old.request_hash<>p_hash or old.created_by is distinct from p_actor or old.palette_version<>p_palette or old.photo_sha<>p_photo_sha or old.calibration<>p_calibration then raise exception 'physical_request_conflict'; end if;
  return to_jsonb(old);
 end if;
 select coalesce(max(revision),0) into n from public.studio_physical_revisions where work_id=p_work;
 if n<>p_expected then raise exception 'physical_version_conflict'; end if;
 if n>=50 or (p_parent is not null and not exists(select 1 from public.studio_physical_revisions where work_id=p_work and revision=p_parent)) then raise exception 'physical_invalid_parent_or_limit'; end if;
 insert into public.studio_physical_revisions(work_id,revision,parent_revision,request_id,request_hash,palette_version,photo_sha,calibration,created_by)
 values(p_work,n+1,coalesce(p_parent,nullif(n,0)),p_request,p_hash,p_palette,p_photo_sha,p_calibration,p_actor) returning * into inserted;
 return to_jsonb(inserted);
end $$;
revoke all on function public.studio_physical_append(uuid,uuid,integer,uuid,text,uuid,text,jsonb,integer) from public,anon,authenticated,service_role;
grant execute on function public.studio_physical_append(uuid,uuid,integer,uuid,text,uuid,text,jsonb,integer) to service_role;
create function public.studio_physical_review(p_actor uuid,p_work uuid,p_revision integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare n integer; reviewed public.studio_physical_reviews%rowtype;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_work::text,5140));
 select max(revision) into n from public.studio_physical_revisions where work_id=p_work;
 if n is null or p_revision is distinct from n then raise exception 'physical_version_conflict'; end if;
 insert into public.studio_physical_reviews(work_id,revision,reviewed_by) values(p_work,p_revision,p_actor)
 on conflict(work_id,revision) do nothing;
 select * into reviewed from public.studio_physical_reviews where work_id=p_work and revision=p_revision;
 return to_jsonb(reviewed);
end $$;
revoke all on function public.studio_physical_review(uuid,uuid,integer) from public,anon,authenticated,service_role;
grant execute on function public.studio_physical_review(uuid,uuid,integer) to service_role;
-- Upload reservations are private staging metadata only, never visible as works.
create table public.studio_physical_uploads (
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null unique,
 actor uuid references auth.users(id) on delete set null,
 name text not null check(length(btrim(name)) between 1 and 60),
 source_sha text not null check(source_sha ~ '^[a-f0-9]{64}$'),
 normalized_sha text not null check(normalized_sha ~ '^[a-f0-9]{64}$'),
 source_mime text not null check(source_mime in ('image/png','image/jpeg','image/webp')),
 source_bytes integer not null check(source_bytes between 1 and 12582912),
 source_width integer not null check(source_width between 1 and 24000000),
 source_height integer not null check(source_height between 1 and 24000000),
 normalized_bytes integer not null check(normalized_bytes between 1 and 2000000),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default (now()+interval '24 hours'),
 check(source_width::bigint*source_height<=24000000)
);
create index studio_physical_upload_actor_idx on public.studio_physical_uploads(actor,created_at);
create index studio_physical_upload_expiry_idx on public.studio_physical_uploads(expires_at);
alter table public.studio_physical_uploads enable row level security;
revoke all on public.studio_physical_uploads from public,anon,authenticated,service_role;
grant select,insert on public.studio_physical_uploads to service_role;
create function public.studio_physical_reserve_upload(p_actor uuid,p_request uuid,p_name text,p_source_sha text,p_normalized_sha text,p_mime text,p_source_bytes integer,p_width integer,p_height integer,p_normalized_bytes integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.studio_physical_uploads%rowtype;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role in ('owner','staff')) then raise exception 'forbidden';end if;
 if p_request is null or p_name is null or length(btrim(p_name)) not between 1 and 60 or p_source_sha is null or p_source_sha!~'^[a-f0-9]{64}$' or p_normalized_sha is null or p_normalized_sha!~'^[a-f0-9]{64}$' or p_mime is null or p_mime not in ('image/png','image/jpeg','image/webp') or p_source_bytes is null or p_source_bytes not between 1 and 12582912 or p_width is null or p_width not between 1 and 24000000 or p_height is null or p_height not between 1 and 24000000 or p_width::bigint*p_height>24000000 or p_normalized_bytes is null or p_normalized_bytes not between 1 and 2000000 then raise exception 'physical_invalid_upload';end if;
 -- Global reservation lock serializes duplicate detection and per-actor quota.
 perform pg_catalog.pg_advisory_xact_lock(731289,51402);
 select * into r from public.studio_physical_uploads where request_id=p_request;
 if found then
  if r.actor is distinct from p_actor or r.name<>btrim(p_name) or r.source_sha<>p_source_sha or r.normalized_sha<>p_normalized_sha or r.source_mime<>p_mime or r.source_bytes<>p_source_bytes or r.source_width<>p_width or r.source_height<>p_height or r.normalized_bytes<>p_normalized_bytes then raise exception 'physical_request_conflict';end if;
  if r.expires_at<=clock_timestamp()+interval '2 hours 5 minutes' then raise exception 'physical_upload_expired';end if;
  return to_jsonb(r);
 end if;
 if exists(select 1 from public.studio_physical_works where source_sha in (p_source_sha,p_normalized_sha) or normalized_sha in (p_source_sha,p_normalized_sha)) then raise exception 'physical_photo_conflict';end if;
 if exists(select 1 from public.studio_physical_uploads where expires_at>now() and (source_sha in (p_source_sha,p_normalized_sha) or normalized_sha in (p_source_sha,p_normalized_sha))) then raise exception 'physical_photo_conflict';end if;
 if (select count(*) from public.studio_physical_uploads where actor=p_actor and created_at>now()-interval '24 hours')>=20 then raise exception 'physical_upload_rate_limited';end if;
 insert into public.studio_physical_uploads(request_id,actor,name,source_sha,normalized_sha,source_mime,source_bytes,source_width,source_height,normalized_bytes)
 values(p_request,p_actor,btrim(p_name),p_source_sha,p_normalized_sha,p_mime,p_source_bytes,p_width,p_height,p_normalized_bytes) returning * into r;
 return to_jsonb(r);
end $$;
revoke all on function public.studio_physical_reserve_upload(uuid,uuid,text,text,text,text,integer,integer,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.studio_physical_reserve_upload(uuid,uuid,text,text,text,text,integer,integer,integer,integer) to service_role;
-- Service-only final commit contract. API calls this only after full decode and immutable final-object read-back.
create function public.studio_physical_commit_upload(p_actor uuid,p_reservation uuid,p_source_sha text,p_normalized_sha text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.studio_physical_uploads%rowtype; w public.studio_physical_works%rowtype; n integer;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role in ('owner','staff')) then raise exception 'forbidden';end if;
 perform pg_catalog.pg_advisory_xact_lock(731289,51402);
 select * into r from public.studio_physical_uploads where id=p_reservation;
 if not found or r.actor is distinct from p_actor then raise exception 'forbidden';end if;
 if r.source_sha is distinct from p_source_sha or r.normalized_sha is distinct from p_normalized_sha then raise exception 'physical_photo_conflict';end if;
 select * into w from public.studio_physical_works where id=r.id;
 if found then
  if w.source_sha is distinct from r.source_sha or w.normalized_sha is distinct from r.normalized_sha or w.created_by is distinct from p_actor then raise exception 'physical_request_conflict';end if;
  return to_jsonb(w);
 end if;
 if r.expires_at<=clock_timestamp() then raise exception 'physical_upload_expired';end if;
 -- Never trust caller paths. Actual byte/decode and no-overwrite final storage write are server prerequisites.
 if (select count(distinct name) from storage.objects where bucket_id='studio-physical-private' and name in (r.id::text||'/original',r.id::text||'/normalized.png'))<>2 then raise exception 'physical_upload_incomplete';end if;
 if exists(select 1 from public.studio_physical_works where source_sha in (r.source_sha,r.normalized_sha) or normalized_sha in (r.source_sha,r.normalized_sha)) then raise exception 'physical_photo_conflict';end if;
 if (select count(*) from public.studio_physical_works where legacy_id is null)>=481 then raise exception 'physical_work_limit';end if;
 select greatest(19,coalesce(max(display_no),19))+1 into n from public.studio_physical_works;
 if n>999999 then raise exception 'physical_work_limit';end if;
 insert into public.studio_physical_works(id,display_no,name,source_sha,normalized_sha,source_mime,source_bytes,source_width,source_height,normalized_bytes,source_key,normalized_key,created_by)
 values(r.id,n,r.name,r.source_sha,r.normalized_sha,r.source_mime,r.source_bytes,r.source_width,r.source_height,r.normalized_bytes,r.id::text||'/original',r.id::text||'/normalized.png',p_actor) returning * into w;
 return to_jsonb(w);
end $$;
revoke all on function public.studio_physical_commit_upload(uuid,uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.studio_physical_commit_upload(uuid,uuid,text,text) to service_role;
-- Cleanup plan reads metadata only. Do not delete storage.objects directly.
-- The immutable expiry and 24h grace ensure no active signed upload or valid new commit can remain.
create function public.studio_physical_cleanup_plan(p_actor uuid,p_reservation uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.studio_physical_uploads%rowtype; committed boolean; keys jsonb;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 perform pg_catalog.pg_advisory_xact_lock(731289,51402);
 select * into r from public.studio_physical_uploads where id=p_reservation;
 if not found then raise exception 'physical_invalid_reservation';end if;
 if r.expires_at+interval '24 hours'>clock_timestamp() then raise exception 'physical_cleanup_not_ready';end if;
 select exists(select 1 from public.studio_physical_works where id=r.id) into committed;
 select coalesce(jsonb_agg(name order by name),'[]'::jsonb) into keys from (
  select distinct o.name from storage.objects o
  where o.bucket_id='studio-physical-private'
  and (o.name in ('staging/'||r.id::text||'/original','staging/'||r.id::text||'/normalized.png')
   or (not committed and o.name in (r.id::text||'/original',r.id::text||'/normalized.png')
    and not exists(select 1 from public.studio_physical_works w where w.source_key=o.name or w.normalized_key=o.name)))
 ) candidates;
 return jsonb_build_object('reservationId',r.id,'committed',committed,'keys',keys,'expiresAt',r.expires_at);
end $$;
revoke all on function public.studio_physical_cleanup_plan(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.studio_physical_cleanup_plan(uuid,uuid) to service_role;
commit;
