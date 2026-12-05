-- CAL-VISIBILITY: visibility history independent of reviewed publication version.
begin;
create table public.studio_inspiration_visibility(
 work_id uuid not null references public.studio_physical_works(id),
 event_no integer not null check(event_no>0),
 enabled boolean not null,
 actor uuid references auth.users(id) on delete set null,
 created_at timestamptz not null default now(),
 primary key(work_id,event_no)
);
create index studio_inspiration_visibility_actor_idx on public.studio_inspiration_visibility(actor);
alter table public.studio_inspiration_visibility enable row level security;
revoke all on public.studio_inspiration_visibility from public,anon,authenticated,service_role;
grant select,insert on public.studio_inspiration_visibility to service_role;
create or replace function public.studio_physical_publication_status()
returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',w.legacy_id,'workId',w.id,'latest',coalesce(v.revision,0),
  'reviewed',exists(select 1 from public.studio_physical_reviews r where r.work_id=w.id and r.revision=v.revision),
  'compatible',public.studio_palette_state_compatible(v.palette_version,c.active_version,v.calibration->'productionDesign'),
  'withinLimit',coalesce(octet_length((v.calibration->'productionDesign')::text)<=100000,false),
  'event',coalesce(p.event_no,0),'published',p.revision,
  'enabled',coalesce(vis.enabled,true),'visibilityEvent',coalesce(vis.event_no,0),
  'publishedCompatible',public.studio_palette_state_compatible(pv.palette_version,c.active_version,pv.calibration->'productionDesign'),
  'visible',coalesce(vis.enabled,true) and public.studio_palette_state_compatible(pv.palette_version,c.active_version,pv.calibration->'productionDesign'),
  'history',coalesce((select jsonb_agg(distinct e.revision order by e.revision) from public.studio_physical_publications e where e.work_id=w.id and e.revision is not null),'[]'::jsonb)
 ) order by w.display_no),'[]'::jsonb)
 from public.studio_physical_works w
 cross join public.studio_config c
 left join lateral (select revision,palette_version,calibration from public.studio_physical_revisions where work_id=w.id order by revision desc limit 1) v on true
 left join lateral (select event_no,revision from public.studio_physical_publications where work_id=w.id order by event_no desc limit 1) p on true
 left join public.studio_physical_revisions pv on pv.work_id=w.id and pv.revision=p.revision
 left join lateral (select enabled,event_no from public.studio_inspiration_visibility where work_id=w.id order by event_no desc limit 1) vis on true
 where w.legacy_id is not null and c.singleton;
$$;
create or replace function public.studio_physical_public_feed()
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('paletteVersion',c.active_version,'hiddenIds',coalesce((select jsonb_agg(w.legacy_id order by w.display_no) from public.studio_physical_works w join lateral (select enabled from public.studio_inspiration_visibility where work_id=w.id order by event_no desc limit 1) vis on true where w.legacy_id is not null and not vis.enabled),'[]'::jsonb),'items',coalesce((
 select jsonb_agg(jsonb_build_object('id',w.legacy_id,'revision',r.revision,'state',r.calibration->'productionDesign',
 'displayHex', (select jsonb_agg(x->>'displayHex' order by pos) from jsonb_array_elements(r.calibration->'rows') with ordinality as e(x,pos) where coalesce(x->>'deleted','false')<>'true')
 ) order by w.display_no)
 from public.studio_physical_works w
 join lateral (select revision from public.studio_physical_publications where work_id=w.id order by event_no desc limit 1) p on true
 join public.studio_physical_revisions r on r.work_id=w.id and r.revision=p.revision
 join public.studio_physical_reviews rv on rv.work_id=r.work_id and rv.revision=r.revision
 left join lateral (select enabled from public.studio_inspiration_visibility where work_id=w.id order by event_no desc limit 1) vis on true
 where w.legacy_id is not null and coalesce(vis.enabled,true) and public.studio_palette_state_compatible(r.palette_version,c.active_version,r.calibration->'productionDesign')
 ),'[]'::jsonb)) from public.studio_config c where c.singleton;
$$;

create function public.studio_inspiration_set_visibility(p_actor uuid,p_items jsonb)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare item jsonb; wid uuid; old_event integer; old_enabled boolean; target boolean; active_version uuid; published integer; v public.studio_physical_revisions%rowtype;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 19 then raise exception 'physical_invalid_visibility';end if;
 if exists(select 1 from jsonb_array_elements(p_items) x where jsonb_typeof(x)<>'object' or coalesce(x->>'workId','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' or coalesce(x->>'expected','') !~ '^[0-9]{1,9}$' or jsonb_typeof(x->'enabled') is distinct from 'boolean') then raise exception 'physical_invalid_visibility';end if;
 if (select count(distinct x->>'workId') from jsonb_array_elements(p_items) x)<>jsonb_array_length(p_items) then raise exception 'physical_invalid_visibility';end if;
 perform pg_catalog.pg_advisory_xact_lock(51404,1);
 perform pg_catalog.pg_advisory_xact_lock(470050);
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 select c.active_version into strict active_version from public.studio_config c where singleton;
 for item in select x from jsonb_array_elements(p_items) x order by x->>'workId' loop
  wid:=(item->>'workId')::uuid;target:=(item->>'enabled')::boolean;
  if not exists(select 1 from public.studio_physical_works where id=wid and legacy_id is not null) then raise exception 'physical_invalid_visibility';end if;
  select e.event_no,e.enabled into old_event,old_enabled from public.studio_inspiration_visibility e where e.work_id=wid order by e.event_no desc limit 1;
  old_event:=coalesce(old_event,0);old_enabled:=coalesce(old_enabled,true);
  if old_event<>(item->>'expected')::integer then raise exception 'physical_version_conflict';end if;
  if old_enabled=target then continue;end if;
  if target then
   select revision into published from public.studio_physical_publications where work_id=wid order by event_no desc limit 1;
   if published is not null then
    select r.* into v from public.studio_physical_revisions r join public.studio_physical_reviews rv using(work_id,revision) where r.work_id=wid and r.revision=published;
    if not found or not public.studio_palette_state_compatible(v.palette_version,active_version,v.calibration->'productionDesign') then raise exception 'visibility_palette_incompatible';end if;
   end if;
  end if;
  insert into public.studio_inspiration_visibility(work_id,event_no,enabled,actor) values(wid,old_event+1,target,p_actor);
 end loop;
 return public.studio_physical_publication_status();
end $$;
revoke all on function public.studio_inspiration_set_visibility(uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.studio_inspiration_set_visibility(uuid,jsonb) to service_role;
notify pgrst, 'reload schema';
commit;
