-- PHOTO-05: valid lossless WebP may be shorter than a PNG header+footer. Full server decode remains required.
begin;
alter table public.studio_display_source_reservations drop constraint studio_display_source_reservations_bytes_check;
alter table public.studio_display_source_reservations add constraint studio_display_source_reservations_bytes_check check(bytes between 20 and 12582912);
create or replace function public.studio_display_source_reserve(p_actor uuid,p_id text,p_revision integer,p_sha text,p_bytes integer,p_mime text,p_width integer,p_height integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare wid uuid; s public.studio_display_source_reservations%rowtype;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 if p_id is null or p_id !~ '^(0[1-9]|1[0-9])$' or p_revision is null or p_revision not between 1 and 20 or p_sha is null or p_sha !~ '^[a-f0-9]{64}$' or p_bytes is null or p_bytes not between 20 and 12582912 or p_mime is null or p_mime not in ('image/png','image/webp') or p_width is null or p_height is null or p_width<1 or p_height<1 or p_width::bigint*p_height>24000000 then raise exception 'physical_invalid_display_photo';end if;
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
notify pgrst,'reload schema';
commit;
