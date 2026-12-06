-- PHOTO-05. Private original archive metadata. Separate from immutable calibration photos.
begin;
create table public.studio_display_source_reservations(
 work_id uuid not null, revision integer not null,
 sha256 text not null check(sha256 ~ '^[a-f0-9]{64}$'),
 bytes integer not null check(bytes between 67 and 12582912),
 mime text not null check(mime in ('image/png','image/webp')),
 width integer not null check(width between 1 and 24000000),
 height integer not null check(height between 1 and 24000000),
 actor uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 primary key(work_id,revision), foreign key(work_id,revision) references public.studio_inspiration_display_photos(work_id,revision),
 check(width::bigint*height<=24000000)
);
create table public.studio_display_source_verified(
 work_id uuid not null, revision integer not null,
 actor uuid references auth.users(id) on delete set null,
 verified_at timestamptz not null default now(),
 primary key(work_id,revision),foreign key(work_id,revision) references public.studio_display_source_reservations(work_id,revision)
);
create index studio_display_source_reservation_actor_idx on public.studio_display_source_reservations(actor);
create index studio_display_source_verified_actor_idx on public.studio_display_source_verified(actor);
alter table public.studio_display_source_reservations enable row level security;
alter table public.studio_display_source_verified enable row level security;
revoke all on public.studio_display_source_reservations,public.studio_display_source_verified from public,anon,authenticated,service_role;
grant select,insert on public.studio_display_source_reservations,public.studio_display_source_verified to service_role;
create function public.studio_display_source_status(p_actor uuid,p_id text,p_revision integer)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 return (select jsonb_build_object('id',w.legacy_id,'revision',s.revision,'sha256',s.sha256,'bytes',s.bytes,'mime',s.mime,'width',s.width,'height',s.height,'verified',exists(select 1 from public.studio_display_source_verified v where v.work_id=s.work_id and v.revision=s.revision))
 from public.studio_display_source_reservations s join public.studio_physical_works w on w.id=s.work_id where w.legacy_id=p_id and s.revision=p_revision);
end $$;
create function public.studio_display_source_reserve(p_actor uuid,p_id text,p_revision integer,p_sha text,p_bytes integer,p_mime text,p_width integer,p_height integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare wid uuid; s public.studio_display_source_reservations%rowtype;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 if p_id is null or p_id !~ '^(0[1-9]|1[0-9])$' or p_revision is null or p_revision not between 1 and 20 or p_sha is null or p_sha !~ '^[a-f0-9]{64}$' or p_bytes is null or p_bytes not between 67 and 12582912 or p_mime is null or p_mime not in ('image/png','image/webp') or p_width is null or p_height is null or p_width<1 or p_height<1 or p_width::bigint*p_height>24000000 then raise exception 'physical_invalid_display_photo';end if;
 perform pg_catalog.pg_advisory_xact_lock(51405,1);
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 select id into wid from public.studio_physical_works where legacy_id=p_id;
 if wid is null or not exists(select 1 from public.studio_inspiration_display_photos where work_id=wid and revision=p_revision) then raise exception 'physical_invalid_display_photo';end if;
 select * into s from public.studio_display_source_reservations where work_id=wid and revision=p_revision;
 if found then
  if (s.sha256,s.bytes,s.mime,s.width,s.height) is distinct from (p_sha,p_bytes,p_mime,p_width,p_height) then raise exception 'physical_photo_conflict';end if;
 else
  insert into public.studio_display_source_reservations(work_id,revision,sha256,bytes,mime,width,height,actor) values(wid,p_revision,p_sha,p_bytes,p_mime,p_width,p_height,p_actor);
 end if;
 return public.studio_display_source_status(p_actor,p_id,p_revision);
end $$;
create function public.studio_display_source_confirm(p_actor uuid,p_id text,p_revision integer,p_sha text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare wid uuid;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 perform pg_catalog.pg_advisory_xact_lock(51405,1);
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 select id into wid from public.studio_physical_works where legacy_id=p_id;
 if not exists(select 1 from public.studio_display_source_reservations where work_id=wid and revision=p_revision and sha256=p_sha) then raise exception 'physical_invalid_display_photo';end if;
 insert into public.studio_display_source_verified(work_id,revision,actor) values(wid,p_revision,p_actor) on conflict do nothing;
 return public.studio_display_source_status(p_actor,p_id,p_revision);
end $$;
create or replace function public.studio_display_photo_status(p_actor uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',w.legacy_id,'name',w.name,'event',coalesce(e.event_no,0),'published',coalesce(e.revision,0),'visible',coalesce(e.enabled,true),'versions',coalesce((select jsonb_agg(jsonb_build_object('revision',p.revision,'sha256',p.sha256,'bytes',octet_length(p.png),'createdAt',p.created_at,'source',(select jsonb_build_object('sha256',s.sha256,'bytes',s.bytes,'mime',s.mime,'width',s.width,'height',s.height,'verified',exists(select 1 from public.studio_display_source_verified v where v.work_id=s.work_id and v.revision=s.revision)) from public.studio_display_source_reservations s where s.work_id=p.work_id and s.revision=p.revision)) order by p.revision desc) from public.studio_inspiration_display_photos p where p.work_id=w.id),'[]'::jsonb)) order by w.display_no),'[]'::jsonb)
 from public.studio_physical_works w left join lateral (select event_no,revision,enabled from public.studio_inspiration_display_events where work_id=w.id order by event_no desc limit 1) e on true where w.legacy_id is not null);
end $$;
revoke all on function public.studio_display_source_status(uuid,text,integer),public.studio_display_source_reserve(uuid,text,integer,text,integer,text,integer,integer),public.studio_display_source_confirm(uuid,text,integer,text) from public,anon,authenticated,service_role;
grant execute on function public.studio_display_source_status(uuid,text,integer),public.studio_display_source_reserve(uuid,text,integer,text,integer,text,integer,integer),public.studio_display_source_confirm(uuid,text,integer,text) to service_role;
notify pgrst,'reload schema';
commit;
