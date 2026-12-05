-- V1.4b.4d.2 candidate upgrade script, install only in disposable CI until explicitly authorized.
-- Requires v140/v141. No table or history changes. Keep RPC signature and invoker privileges.
begin;
create or replace function public.studio_physical_append(p_actor uuid,p_work uuid,p_expected integer,p_request uuid,p_hash text,p_palette uuid,p_photo_sha text,p_calibration jsonb,p_parent integer default null)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.studio_physical_works%rowtype; old public.studio_physical_revisions%rowtype; n integer; inserted public.studio_physical_revisions%rowtype;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role in ('owner','staff')) then raise exception 'forbidden'; end if;
 if p_work is null or p_expected is null or p_expected<0 or p_expected>=50 or p_request is null or p_hash is null or p_hash!~'^[a-f0-9]{64}$' or p_palette is null or p_photo_sha is null or p_calibration is null then raise exception 'physical_invalid'; end if;
 -- Global request first, work second; review takes only the existing work lock.
 perform pg_catalog.pg_advisory_xact_lock(51403,pg_catalog.hashtext(p_request::text));
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_work::text,5140));
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role in ('owner','staff')) then raise exception 'forbidden'; end if;
 select * into w from public.studio_physical_works where id=p_work;
 if not found or w.normalized_sha<>p_photo_sha then raise exception 'physical_photo_conflict'; end if;
 select * into old from public.studio_physical_revisions where request_id=p_request;
 if found then
  if old.work_id<>p_work or old.revision<>p_expected+1 or old.parent_revision is distinct from coalesce(p_parent,nullif(p_expected,0)) or old.request_hash<>p_hash or old.created_by is distinct from p_actor or old.palette_version<>p_palette or old.photo_sha<>p_photo_sha or old.calibration<>p_calibration then raise exception 'physical_request_conflict'; end if;
  return to_jsonb(old);
 end if;
 select coalesce(max(revision),0) into n from public.studio_physical_revisions where work_id=p_work;
 if n<>p_expected then raise exception 'physical_version_conflict'; end if;
 if n>=50 or (p_parent is not null and not exists(select 1 from public.studio_physical_revisions where work_id=p_work and revision=p_parent)) then raise exception 'physical_invalid_parent_or_limit'; end if;
 insert into public.studio_physical_revisions(work_id,revision,parent_revision,request_id,request_hash,palette_version,photo_sha,calibration,created_by)
 values(p_work,n+1,coalesce(p_parent,nullif(n,0)),p_request,p_hash,p_palette,p_photo_sha,p_calibration,p_actor) on conflict(request_id) do nothing returning * into inserted;
 if not found then raise exception 'physical_request_conflict'; end if;
 return to_jsonb(inserted);
end $$;
revoke all on function public.studio_physical_append(uuid,uuid,integer,uuid,text,uuid,text,jsonb,integer) from public,anon,authenticated,service_role;
grant execute on function public.studio_physical_append(uuid,uuid,integer,uuid,text,uuid,text,jsonb,integer) to service_role;
commit;
