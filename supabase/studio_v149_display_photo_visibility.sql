-- PHOTO-04: independent photo visibility; append-only, preserve current revision and original calibration.
begin;
alter table public.studio_inspiration_display_events add column enabled boolean not null default true;
create or replace function public.studio_display_photo_status(p_actor uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 return (select coalesce(jsonb_agg(jsonb_build_object('id',w.legacy_id,'name',w.name,'event',coalesce(e.event_no,0),'published',coalesce(e.revision,0),'visible',coalesce(e.enabled,true),'versions',coalesce((select jsonb_agg(jsonb_build_object('revision',p.revision,'sha256',p.sha256,'bytes',octet_length(p.png),'createdAt',p.created_at) order by p.revision desc) from public.studio_inspiration_display_photos p where p.work_id=w.id),'[]'::jsonb)) order by w.display_no),'[]'::jsonb)
 from public.studio_physical_works w left join lateral (select event_no,revision,enabled from public.studio_inspiration_display_events where work_id=w.id order by event_no desc limit 1) e on true where w.legacy_id is not null);
end $$;
create or replace function public.studio_display_photo_publish(p_actor uuid,p_items jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare item jsonb; wid uuid; n integer; ev integer; old integer; shown boolean;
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
  select event_no,revision,enabled into ev,old,shown from public.studio_inspiration_display_events where work_id=wid order by event_no desc limit 1;
  ev:=coalesce(ev,0);old:=coalesce(old,0);
  if ev<>(item->>'expected')::int then raise exception 'physical_version_conflict';end if;
  if old<>n then insert into public.studio_inspiration_display_events(work_id,event_no,revision,actor,enabled) values(wid,ev+1,nullif(n,0),p_actor,coalesce(shown,true));end if;
 end loop;
 return public.studio_display_photo_status(p_actor);
end $$;
create or replace function public.studio_display_photo_catalog()
returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',w.legacy_id,'revision',p.revision,'sha256',p.sha256) order by w.display_no),'[]'::jsonb)
 from public.studio_physical_works w
 join lateral (select revision,enabled from public.studio_inspiration_display_events where work_id=w.id order by event_no desc limit 1) e on true
 join public.studio_inspiration_display_photos p on p.work_id=w.id and p.revision=e.revision
 left join lateral (select enabled from public.studio_inspiration_visibility where work_id=w.id order by event_no desc limit 1) vis on true
 where w.legacy_id is not null and coalesce(vis.enabled,true) and e.enabled;
$$;
create or replace function public.studio_display_photo_read(p_id text,p_revision integer,p_actor uuid default null)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 if p_actor is not null and not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 return (select jsonb_build_object('sha256',p.sha256,'png',pg_catalog.replace(pg_catalog.encode(p.png,'base64'),E'\n',''))
 from public.studio_physical_works w join public.studio_inspiration_display_photos p on p.work_id=w.id
 left join lateral (select revision,enabled from public.studio_inspiration_display_events where work_id=w.id order by event_no desc limit 1) e on true
 left join lateral (select enabled from public.studio_inspiration_visibility where work_id=w.id order by event_no desc limit 1) vis on true
 where w.legacy_id=p_id and p.revision=p_revision and (p_actor is not null or (p.revision=e.revision and coalesce(vis.enabled,true) and e.enabled)));
end $$;
create function public.studio_display_photo_visibility(p_actor uuid,p_id text,p_expected integer,p_enabled boolean)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare wid uuid; ev integer; rev integer; shown boolean;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 if p_id is null or p_id !~ '^(0[1-9]|1[0-9])$' or p_expected is null or p_expected<0 or p_expected>999999999 or p_enabled is null then raise exception 'physical_invalid_display_photo';end if;
 perform pg_catalog.pg_advisory_xact_lock(51405,1);
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 select id into wid from public.studio_physical_works where legacy_id=p_id;
 if wid is null then raise exception 'physical_invalid_display_photo';end if;
 select event_no,revision,enabled into ev,rev,shown from public.studio_inspiration_display_events where work_id=wid order by event_no desc limit 1;
 ev:=coalesce(ev,0);shown:=coalesce(shown,true);
 if ev<>p_expected then raise exception 'physical_version_conflict';end if;
 if shown<>p_enabled then insert into public.studio_inspiration_display_events(work_id,event_no,revision,actor,enabled) values(wid,ev+1,rev,p_actor,p_enabled);end if;
 return public.studio_display_photo_status(p_actor);
end $$;
create function public.studio_display_photo_feed()
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('items',public.studio_display_photo_catalog(),'hiddenIds',coalesce((select jsonb_agg(w.legacy_id order by w.display_no) from public.studio_physical_works w join lateral(select enabled from public.studio_inspiration_display_events where work_id=w.id order by event_no desc limit 1)e on true where w.legacy_id is not null and not e.enabled),'[]'::jsonb));
$$;
revoke all on function public.studio_display_photo_visibility(uuid,text,integer,boolean),public.studio_display_photo_feed() from public,anon,authenticated,service_role;
grant execute on function public.studio_display_photo_visibility(uuid,text,integer,boolean),public.studio_display_photo_feed() to service_role;
notify pgrst, 'reload schema';
commit;
