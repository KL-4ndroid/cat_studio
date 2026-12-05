-- CAL-PHOTO: small, versioned display-only PNGs; immutable calibration references are untouched.
begin;
create table public.studio_inspiration_display_photos(
 work_id uuid not null references public.studio_physical_works(id),
 revision integer not null check(revision between 1 and 20),
 sha256 text not null check(sha256 ~ '^[0-9a-f]{64}$'),
 png bytea not null check(octet_length(png) between 67 and 400000),
 actor uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 primary key(work_id,revision),unique(work_id,sha256)
);
create table public.studio_inspiration_display_events(
 work_id uuid not null references public.studio_physical_works(id),
 event_no integer not null check(event_no between 1 and 999999999),
 revision integer,
 actor uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 primary key(work_id,event_no),
 foreign key(work_id,revision) references public.studio_inspiration_display_photos(work_id,revision)
);
create index studio_display_photo_actor_idx on public.studio_inspiration_display_photos(actor);
create index studio_display_event_actor_idx on public.studio_inspiration_display_events(actor);
create index studio_display_event_revision_idx on public.studio_inspiration_display_events(work_id,revision);
alter table public.studio_inspiration_display_photos enable row level security;
alter table public.studio_inspiration_display_events enable row level security;
revoke all on public.studio_inspiration_display_photos,public.studio_inspiration_display_events from public,anon,authenticated,service_role;
grant select,insert on public.studio_inspiration_display_photos,public.studio_inspiration_display_events to service_role;
create function public.studio_display_photo_status(p_actor uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',w.legacy_id,'name',w.name,'event',coalesce(e.event_no,0),'published',coalesce(e.revision,0),'versions',coalesce((select jsonb_agg(jsonb_build_object('revision',p.revision,'sha256',p.sha256,'bytes',octet_length(p.png),'createdAt',p.created_at) order by p.revision desc) from public.studio_inspiration_display_photos p where p.work_id=w.id),'[]'::jsonb)) order by w.display_no),'[]'::jsonb)
 from public.studio_physical_works w left join lateral (select event_no,revision from public.studio_inspiration_display_events where work_id=w.id order by event_no desc limit 1) e on true where w.legacy_id is not null);
end $$;
create function public.studio_display_photo_stage(p_actor uuid,p_id text,p_sha text,p_png text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare wid uuid; n integer; bytes bytea;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 if p_id is null or p_id !~ '^(0[1-9]|1[0-9])$' or p_sha is null or p_sha !~ '^[0-9a-f]{64}$' or p_png is null or length(p_png)>533336 or p_png !~ '^[A-Za-z0-9+/]+={0,2}$' then raise exception 'physical_invalid_display_photo';end if;
 bytes:=pg_catalog.decode(p_png,'base64');
 if octet_length(bytes) not between 67 and 400000 or substring(bytes from 1 for 8)<>pg_catalog.decode('89504e470d0a1a0a','hex') or pg_catalog.encode(pg_catalog.sha256(bytes),'hex')<>p_sha then raise exception 'physical_invalid_display_photo';end if;
 perform pg_catalog.pg_advisory_xact_lock(51405,1);
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 select id into wid from public.studio_physical_works where legacy_id=p_id;
 if wid is null then raise exception 'physical_invalid_display_photo';end if;
 select revision into n from public.studio_inspiration_display_photos where work_id=wid and sha256=p_sha;
 if n is not null then return jsonb_build_object('id',p_id,'revision',n,'sha256',p_sha);end if;
 select coalesce(max(revision),0)+1 into n from public.studio_inspiration_display_photos where work_id=wid;
 if n>20 then raise exception 'display_photo_limit';end if;
 insert into public.studio_inspiration_display_photos(work_id,revision,sha256,png,actor) values(wid,n,p_sha,bytes,p_actor);
 return jsonb_build_object('id',p_id,'revision',n,'sha256',p_sha);
end $$;
create function public.studio_display_photo_publish(p_actor uuid,p_items jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare item jsonb; wid uuid; n integer; ev integer; old integer;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 19 then raise exception 'physical_invalid_display_photo';end if;
 if exists(select 1 from jsonb_array_elements(p_items) x where jsonb_typeof(x)<>'object' or coalesce(x->>'id','') !~ '^(0[1-9]|1[0-9])$' or coalesce(x->>'revision','') !~ '^[0-9]{1,2}$' or coalesce(x->>'expected','') !~ '^[0-9]{1,9}$') or (select count(distinct x->>'id') from jsonb_array_elements(p_items) x)<>jsonb_array_length(p_items) then raise exception 'physical_invalid_display_photo';end if;
 perform pg_catalog.pg_advisory_xact_lock(51405,1);
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 for item in select y from jsonb_array_elements(p_items) y order by y->>'id' loop
  select id into wid from public.studio_physical_works where legacy_id=item->>'id';
  n:=(item->>'revision')::int;
  if wid is null or n>20 or (n<>0 and not exists(select 1 from public.studio_inspiration_display_photos where work_id=wid and revision=n)) then raise exception 'physical_invalid_display_photo';end if;
  select event_no,revision into ev,old from public.studio_inspiration_display_events where work_id=wid order by event_no desc limit 1;
  ev:=coalesce(ev,0);old:=coalesce(old,0);
  if ev<>(item->>'expected')::int then raise exception 'physical_version_conflict';end if;
  if old<>n then insert into public.studio_inspiration_display_events(work_id,event_no,revision,actor) values(wid,ev+1,nullif(n,0),p_actor);end if;
 end loop;
 return public.studio_display_photo_status(p_actor);
end $$;
create function public.studio_display_photo_catalog()
returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',w.legacy_id,'revision',p.revision,'sha256',p.sha256) order by w.display_no),'[]'::jsonb)
 from public.studio_physical_works w
 join lateral (select revision from public.studio_inspiration_display_events where work_id=w.id order by event_no desc limit 1) e on true
 join public.studio_inspiration_display_photos p on p.work_id=w.id and p.revision=e.revision
 left join lateral (select enabled from public.studio_inspiration_visibility where work_id=w.id order by event_no desc limit 1) vis on true
 where w.legacy_id is not null and coalesce(vis.enabled,true);
$$;
create function public.studio_display_photo_read(p_id text,p_revision integer,p_actor uuid default null)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 if p_actor is not null and not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 return (select jsonb_build_object('sha256',p.sha256,'png',pg_catalog.replace(pg_catalog.encode(p.png,'base64'),E'\n',''))
 from public.studio_physical_works w join public.studio_inspiration_display_photos p on p.work_id=w.id
 left join lateral (select revision from public.studio_inspiration_display_events where work_id=w.id order by event_no desc limit 1) e on true
 left join lateral (select enabled from public.studio_inspiration_visibility where work_id=w.id order by event_no desc limit 1) vis on true
 where w.legacy_id=p_id and p.revision=p_revision and (p_actor is not null or (p.revision=e.revision and coalesce(vis.enabled,true))));
end $$;
revoke all on function public.studio_display_photo_status(uuid),public.studio_display_photo_stage(uuid,text,text,text),public.studio_display_photo_publish(uuid,jsonb),public.studio_display_photo_catalog(),public.studio_display_photo_read(text,integer,uuid) from public,anon,authenticated,service_role;
grant execute on function public.studio_display_photo_status(uuid),public.studio_display_photo_stage(uuid,text,text,text),public.studio_display_photo_publish(uuid,jsonb),public.studio_display_photo_catalog(),public.studio_display_photo_read(text,integer,uuid) to service_role;
notify pgrst, 'reload schema';
commit;
