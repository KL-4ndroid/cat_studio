-- PHOTO-06: enforce source archive before first publication on server, preserve historical rollbacks.
begin;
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
  -- New publication requires a verified archive; previously published versions remain restorable.
  if n<>0 and old<>n and not exists(select 1 from public.studio_display_source_verified where work_id=wid and revision=n) and not exists(select 1 from public.studio_inspiration_display_events where work_id=wid and revision=n) then raise exception 'display_source_unverified';end if;
  if old<>n then insert into public.studio_inspiration_display_events(work_id,event_no,revision,actor,enabled) values(wid,ev+1,nullif(n,0),p_actor,coalesce(shown,true));end if;
 end loop;
 return public.studio_display_photo_status(p_actor);
end $$;
notify pgrst,'reload schema';
commit;
