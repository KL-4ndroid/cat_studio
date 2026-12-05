-- CAL-PALETTE-01: manage current catalog, never mutate historic palettes/designs.
begin;
create function public.studio_palette_state_compatible(p_old uuid,p_current uuid,p_state jsonb)
returns boolean language sql stable security invoker set search_path='' as $$
 select coalesce((select o.geometry=c.geometry and jsonb_typeof(p_state)='object'
 and not exists(
  select 1 from (select jsonb_array_elements_text(p_state->'cols') id union select x->>'color' from jsonb_array_elements(p_state->'drawing') x) used
  where not exists(select 1 from jsonb_array_elements(o.palette) op cross join jsonb_array_elements(c.palette) np
   where op->>'id'=used.id and np->>'id'=used.id and coalesce(op->>'enabled','true')='true' and coalesce(np->>'enabled','true')='true' and op->>'code'=np->>'code' and op->>'name'=np->>'name')
 )
 from public.studio_palette_versions o cross join public.studio_palette_versions c where o.id=p_old and c.id=p_current),false);
$$;
revoke all on function public.studio_palette_state_compatible(uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.studio_palette_state_compatible(uuid,uuid,jsonb) to service_role;
create or replace function public.studio_physical_publication_status()
returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',w.legacy_id,'workId',w.id,'latest',coalesce(v.revision,0),
  'reviewed',exists(select 1 from public.studio_physical_reviews r where r.work_id=w.id and r.revision=v.revision),
  'compatible',public.studio_palette_state_compatible(v.palette_version,c.active_version,v.calibration->'productionDesign'),
  'withinLimit',coalesce(octet_length((v.calibration->'productionDesign')::text)<=100000,false),
  'event',coalesce(p.event_no,0),'published',p.revision,
  'visible',public.studio_palette_state_compatible(pv.palette_version,c.active_version,pv.calibration->'productionDesign'),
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
   if not found or not public.studio_palette_state_compatible(v.palette_version,active_version,v.calibration->'productionDesign') or v.calibration->>'schema' is distinct from '1' or jsonb_typeof(v.calibration->'productionDesign') is distinct from 'object' or jsonb_typeof(v.calibration->'rows') is distinct from 'array' or octet_length((v.calibration->'productionDesign')::text)>100000 then raise exception 'physical_invalid_publication';end if;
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
 where w.legacy_id is not null and public.studio_palette_state_compatible(r.palette_version,c.active_version,r.calibration->'productionDesign')
 ),'[]'::jsonb)) from public.studio_config c where c.singleton;
$$;
create function public.studio_manage_palette(p_actor uuid,p_expected uuid,p_palette jsonb)
returns uuid language plpgsql security invoker set search_path='' as $$
declare old_id uuid; old_p jsonb; old_g jsonb; next_id uuid; before_items jsonb; after_items jsonb;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 if p_expected is null or jsonb_typeof(p_palette) is distinct from 'array' or jsonb_array_length(p_palette) not between 1 and 100 then raise exception 'palette_adjust_invalid';end if;
 if exists(select 1 from jsonb_array_elements(p_palette) p where jsonb_typeof(p)<>'object' or not(p ?& array['id','name','hex','code','enabled']) or (select count(*) from jsonb_object_keys(p))<>5 or coalesce(p->>'id','') !~ '^[A-Za-z0-9_-]{1,48}$' or jsonb_typeof(p->'name')<>'string' or length(trim(p->>'name')) not between 1 and 30 or jsonb_typeof(p->'code')<>'string' or length(p->>'code')>40 or jsonb_typeof(p->'enabled')<>'boolean' or coalesce(p->>'hex','') !~ '^#[0-9A-F]{6}$' or (p->>'enabled'='true' and length(trim(p->>'code'))=0)) then raise exception 'palette_adjust_invalid';end if;
 if (select count(distinct p->>'id') from jsonb_array_elements(p_palette) p)<>jsonb_array_length(p_palette) or exists(select 1 from jsonb_array_elements(p_palette) p where p->>'code'<>'' group by upper(p->>'code') having count(*)>1) or not exists(select 1 from jsonb_array_elements(p_palette) p where p->>'enabled'='true') then raise exception 'palette_adjust_invalid';end if;
 -- Serialize against publication batches and existing palette publisher. No historical rows are updated.
 perform pg_catalog.pg_advisory_xact_lock(51404,1);
 perform pg_catalog.pg_advisory_xact_lock(470050);
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 select v.id,v.palette,v.geometry into strict old_id,old_p,old_g from public.studio_config c join public.studio_palette_versions v on v.id=c.active_version where c.singleton;
 if old_id is distinct from p_expected then raise exception 'palette_changed';end if;
 if exists(select 1 from jsonb_array_elements(p_palette) n join jsonb_array_elements(old_p) o on n->>'id'=o->>'id' where n->>'name' is distinct from o->>'name' or n->>'code' is distinct from o->>'code') then raise exception 'palette_adjust_invalid';end if;
 if exists(select 1 from jsonb_array_elements(p_palette) n where not exists(select 1 from jsonb_array_elements(old_p) o where o->>'id'=n->>'id') and exists(select 1 from public.studio_palette_versions v cross join lateral jsonb_array_elements(v.palette) p where p->>'id'=n->>'id')) then raise exception 'palette_adjust_invalid';end if;
 if old_p=p_palette then return old_id;end if;
 before_items:=public.studio_physical_public_feed()->'items';
 next_id:=public.studio_publish(p_actor,p_palette,old_g);
 after_items:=public.studio_physical_public_feed()->'items';
 if before_items is distinct from after_items then raise exception 'palette_in_use';end if;
 return next_id;
end $$;
revoke all on function public.studio_manage_palette(uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.studio_manage_palette(uuid,uuid,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
