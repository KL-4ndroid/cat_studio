-- CAL-COLOR-01: only HEX may differ; identity, order, pigment codes, enabled, names and geometry must match.
begin;
create function public.studio_palette_compatible(p_old uuid,p_current uuid)
returns boolean language sql stable security invoker set search_path='' as $$
 select coalesce((select o.geometry=c.geometry and
 (select jsonb_agg(x-'hex' order by ord) from jsonb_array_elements(o.palette) with ordinality e(x,ord)) =
 (select jsonb_agg(x-'hex' order by ord) from jsonb_array_elements(c.palette) with ordinality e(x,ord))
 from public.studio_palette_versions o cross join public.studio_palette_versions c where o.id=p_old and c.id=p_current),false);
$$;
revoke all on function public.studio_palette_compatible(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.studio_palette_compatible(uuid,uuid) to service_role;
create function public.studio_publish_color_adjustment(p_actor uuid,p_expected uuid,p_changes jsonb)
returns uuid language plpgsql security invoker set search_path='' as $$
declare active_id uuid; old_palette jsonb; old_geometry jsonb; next_palette jsonb;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 if p_expected is null or jsonb_typeof(p_changes) is distinct from 'object' then raise exception 'palette_adjust_invalid';end if;
 if (select count(*) from jsonb_object_keys(p_changes)) not between 1 and 100 then raise exception 'palette_adjust_invalid';end if;
 perform pg_catalog.pg_advisory_xact_lock(470050);
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 select c.active_version,v.palette,v.geometry into strict active_id,old_palette,old_geometry from public.studio_config c join public.studio_palette_versions v on v.id=c.active_version where c.singleton;
 if active_id is distinct from p_expected then raise exception 'palette_changed';end if;
 if exists(select 1 from jsonb_each(p_changes) e(key,value) where jsonb_typeof(value)<>'string' or (value#>>'{}') !~ '^#[0-9a-fA-F]{6}$' or not exists(select 1 from jsonb_array_elements(old_palette) p where p->>'id'=key and coalesce(p->>'enabled','true')='true')) then raise exception 'palette_adjust_invalid';end if;
 select jsonb_agg(case when p_changes ? (p->>'id') then jsonb_set(p,'{hex}',to_jsonb(upper(p_changes->>(p->>'id'))),false) else p end order by ord) into next_palette from jsonb_array_elements(old_palette) with ordinality e(p,ord);
 if next_palette=old_palette then return active_id;end if;
 -- Reuses existing owner-checked immutable version publisher under the same transaction lock.
 return public.studio_publish(p_actor,next_palette,old_geometry);
end $$;
revoke all on function public.studio_publish_color_adjustment(uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.studio_publish_color_adjustment(uuid,uuid,jsonb) to service_role;
create or replace function public.studio_physical_publication_status()
returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',w.legacy_id,'workId',w.id,'latest',coalesce(v.revision,0),
  'reviewed',exists(select 1 from public.studio_physical_reviews r where r.work_id=w.id and r.revision=v.revision),
  'compatible',public.studio_palette_compatible(v.palette_version,c.active_version),
  'withinLimit',coalesce(octet_length((v.calibration->'productionDesign')::text)<=100000,false),
  'event',coalesce(p.event_no,0),'published',p.revision,
  'visible',public.studio_palette_compatible(pv.palette_version,c.active_version),
  'history',coalesce((select jsonb_agg(distinct e.revision order by e.revision) from public.studio_physical_publications e where e.work_id=w.id and e.revision is not null),'[]'::jsonb)
 ) order by w.display_no),'[]'::jsonb)
 from public.studio_physical_works w
 cross join public.studio_config c
 left join lateral (select revision,palette_version,calibration from public.studio_physical_revisions where work_id=w.id order by revision desc limit 1) v on true
 left join lateral (select event_no,revision from public.studio_physical_publications where work_id=w.id order by event_no desc limit 1) p on true
 left join public.studio_physical_revisions pv on pv.work_id=w.id and pv.revision=p.revision
 where w.legacy_id is not null and c.singleton;
$$;
create or replace function public.studio_physical_publish(p_actor uuid,p_mode text,p_items jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare item jsonb; wid uuid; n integer; expected integer; event integer; current_revision integer; latest integer; active_version uuid; v public.studio_physical_revisions%rowtype;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 if p_mode is null or p_mode not in ('publish','rollback') or jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 19 then raise exception 'physical_invalid_publication';end if;
 if p_mode='rollback' and jsonb_array_length(p_items)<>1 then raise exception 'physical_invalid_publication';end if;
 if exists(select 1 from jsonb_array_elements(p_items) x where jsonb_typeof(x)<>'object' or coalesce(x->>'workId','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' or coalesce(x->>'expected','') !~ '^[0-9]{1,9}$' or coalesce(x->>'revision','') !~ '^[0-9]{1,2}$') then raise exception 'physical_invalid_publication';end if;
 if (select count(distinct x->>'workId') from jsonb_array_elements(p_items) x)<>jsonb_array_length(p_items) then raise exception 'physical_invalid_publication';end if;
 -- Serialize batches, then take existing work locks in UUID order; append/review use same work lock.
 perform pg_catalog.pg_advisory_xact_lock(51404,1);
 for item in select x from jsonb_array_elements(p_items) x order by x->>'workId' loop
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended((item->>'workId')::uuid::text,5140));
 end loop;
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 select c.active_version into strict active_version from public.studio_config c where singleton;
 for item in select x from jsonb_array_elements(p_items) x order by x->>'workId' loop
  wid:=(item->>'workId')::uuid;n:=(item->>'revision')::integer;expected:=(item->>'expected')::integer;
  if not exists(select 1 from public.studio_physical_works where id=wid and legacy_id is not null) then raise exception 'physical_invalid_publication';end if;
  select e.event_no,e.revision into event,current_revision from public.studio_physical_publications e where e.work_id=wid order by e.event_no desc limit 1;
  event:=coalesce(event,0);
  if event<>expected then raise exception 'physical_version_conflict';end if;
  select max(revision) into latest from public.studio_physical_revisions where work_id=wid;
  if n<0 or n>50 or (p_mode='publish' and (n=0 or n is distinct from latest)) then raise exception 'physical_version_conflict';end if;
  if p_mode='rollback' and n<>0 and not exists(select 1 from public.studio_physical_publications e where e.work_id=wid and e.revision=n) then raise exception 'physical_invalid_publication';end if;
  if n<>0 then
   select r.* into v from public.studio_physical_revisions r join public.studio_physical_reviews rv using(work_id,revision) where r.work_id=wid and r.revision=n;
   if not found or not public.studio_palette_compatible(v.palette_version,active_version) or v.calibration->>'schema' is distinct from '1' or jsonb_typeof(v.calibration->'productionDesign') is distinct from 'object' or jsonb_typeof(v.calibration->'rows') is distinct from 'array' or octet_length((v.calibration->'productionDesign')::text)>100000 then raise exception 'physical_invalid_publication';end if;
  end if;
  if current_revision is not distinct from nullif(n,0) then continue;end if;
  insert into public.studio_physical_publications(work_id,event_no,revision,actor) values(wid,event+1,nullif(n,0),p_actor);
 end loop;
 return public.studio_physical_publication_status();
end $$;
-- Read only released, reviewed versions, with no actor, internal IDs, source samples or notes.
create or replace function public.studio_physical_public_feed()
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('paletteVersion',c.active_version,'items',coalesce((
 select jsonb_agg(jsonb_build_object('id',w.legacy_id,'revision',r.revision,'state',r.calibration->'productionDesign',
 'displayHex', (select jsonb_agg(x->>'displayHex' order by pos) from jsonb_array_elements(r.calibration->'rows') with ordinality as e(x,pos) where coalesce(x->>'deleted','false')<>'true')
 ) order by w.display_no)
 from public.studio_physical_works w
 join lateral (select revision from public.studio_physical_publications where work_id=w.id order by event_no desc limit 1) p on true
 join public.studio_physical_revisions r on r.work_id=w.id and r.revision=p.revision
 join public.studio_physical_reviews rv on rv.work_id=r.work_id and rv.revision=r.revision
 where w.legacy_id is not null and public.studio_palette_compatible(r.palette_version,c.active_version)
 ),'[]'::jsonb)) from public.studio_config c where c.singleton;
$$;
notify pgrst, 'reload schema';
commit;
