-- GAL-07c-3 B candidate. Additive SQL for disposable tests only.
-- No automatic proof or publication is written by these RPCs.
begin;
create table public.gallery_manual_media (
 public_id uuid not null,
 revision integer not null,
 design_hash text not null check(design_hash ~ '^[0-9a-f]{64}$'),
 content_hash text not null check(content_hash ~ '^[0-9a-f]{64}$'),
 render_settings jsonb not null check(jsonb_typeof(render_settings)='object'),
 media_hash text not null check(media_hash ~ '^[0-9a-f]{64}$'),
 object_key text not null,
 stored_at timestamptz,
 verified_by uuid references auth.users(id),
 verified_at timestamptz,
 verified_seq integer check(verified_seq>0),
 primary key(public_id,revision),
 foreign key(public_id,revision) references public.gallery_revisions(public_id,revision),
 check(object_key=public_id::text||'/'||media_hash||'.webp'),
 check((verified_by is null)=(verified_at is null) and (verified_by is null)=(verified_seq is null)),
 check(verified_by is null or stored_at is not null)
);
alter table public.gallery_manual_media enable row level security;
revoke all on public.gallery_manual_media from public,anon,authenticated,service_role;
grant select,insert on public.gallery_manual_media to service_role;
grant update(stored_at,verified_by,verified_at,verified_seq) on public.gallery_manual_media to service_role;

-- Called only after server canonical raster validation. Reserve before uploading bytes:
-- exactly one immutable image hash per revision. A different image needs a new revision.
create function public.gallery_manual_reserve(p_id uuid,p_expected integer,p_revision integer,p_management_hash text,p_media_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype; m public.gallery_manual_media%rowtype;
begin
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found or w.management_hash is distinct from p_management_hash then raise exception 'not_found';end if;
 if w.seq is distinct from p_expected or w.latest is distinct from p_revision then raise exception 'stale_revision';end if;
 if w.latest<=w.blocked_through or exists(select 1 from public.gallery_events where public_id=p_id and revision=p_revision and action in ('approve','reject')) then raise exception 'invalid_transition';end if;
 if coalesce(p_media_hash,'') !~ '^[0-9a-f]{64}$' then raise exception 'unverified_design';end if;
 select * into strict r from public.gallery_revisions where public_id=p_id and revision=p_revision;
 insert into public.gallery_manual_media(public_id,revision,design_hash,content_hash,render_settings,media_hash,object_key)
 values(p_id,p_revision,r.design_hash,r.content_hash,r.content->'render',p_media_hash,p_id::text||'/'||p_media_hash||'.webp')
 on conflict(public_id,revision) do nothing;
 select * into strict m from public.gallery_manual_media where public_id=p_id and revision=p_revision;
 if m.media_hash is distinct from p_media_hash or m.design_hash is distinct from r.design_hash or m.content_hash is distinct from r.content_hash or m.render_settings is distinct from r.content->'render' then raise exception 'request_conflict';end if;
 return jsonb_build_object('key',m.object_key,'hash',m.media_hash,'stored',m.stored_at is not null);
end $$;

-- Only the trusted service, after actual Storage byte-for-byte readback, may mark ready.
-- Existence of Storage metadata alone is not a byte-integrity check.
create function public.gallery_manual_stored(p_id uuid,p_expected integer,p_revision integer,p_management_hash text,p_media_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare m jsonb;
begin
 m:=public.gallery_manual_reserve(p_id,p_expected,p_revision,p_management_hash,p_media_hash);
 if not exists(select 1 from storage.objects where bucket_id='gallery-private' and name=m->>'key') then raise exception 'unverified_design';end if;
 update public.gallery_manual_media set stored_at=coalesce(stored_at,now()) where public_id=p_id and revision=p_revision;
 return jsonb_build_object('state','ready','hash',p_media_hash);
end $$;

-- Owner independently renders immutable V4 + settings locally and compares to candidate.
-- Raw design is never provided by the public or guest media endpoint.
create function public.gallery_manual_owner_input(p_actor uuid,p_id uuid,p_expected integer,p_revision integer)
 returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype; m public.gallery_manual_media%rowtype;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 select * into w from public.gallery_works where public_id=p_id;
 if not found then raise exception 'not_found';end if;
 if w.seq is distinct from p_expected or w.latest is distinct from p_revision then raise exception 'stale_revision';end if;
 if w.latest<=w.blocked_through then raise exception 'invalid_transition';end if;
 select * into strict r from public.gallery_revisions where public_id=p_id and revision=p_revision;
 select * into m from public.gallery_manual_media where public_id=p_id and revision=p_revision;
 if not found or m.stored_at is null or m.design_hash is distinct from r.design_hash or m.content_hash is distinct from r.content_hash or m.render_settings is distinct from r.content->'render' or not exists(select 1 from storage.objects where bucket_id='gallery-private' and name=m.object_key) then raise exception 'unverified_design';end if;
 return jsonb_build_object('publicId',p_id,'seq',w.seq,'revision',p_revision,'design',r.content->'design','render',m.render_settings,'designHash',m.design_hash,'contentHash',m.content_hash,'mediaHash',m.media_hash,'key',m.object_key,'verified',m.verified_at is not null);
end $$;

-- Explicit manual comparison acknowledgement and review are atomic; no publication.
-- All supplied hashes must be from the same current immutable owner preview.
create function public.gallery_manual_approve(p_actor uuid,p_id uuid,p_expected integer,p_revision integer,p_design_hash text,p_content_hash text,p_media_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; v jsonb;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found then raise exception 'not_found';end if;
 v:=public.gallery_manual_owner_input(p_actor,p_id,p_expected,p_revision);
 if v->>'designHash' is distinct from p_design_hash or v->>'contentHash' is distinct from p_content_hash or v->>'mediaHash' is distinct from p_media_hash or v->>'verified' is distinct from 'false' then raise exception 'unverified_design';end if;
 update public.gallery_manual_media set verified_by=p_actor,verified_at=now(),verified_seq=p_expected+1 where public_id=p_id and revision=p_revision and verified_at is null;
 if not found then raise exception 'invalid_transition';end if;
 return public.gallery_transition(p_id,p_expected,'approve',p_revision,p_actor,null,null);
end $$;
revoke all on function public.gallery_manual_reserve(uuid,integer,integer,text,text),public.gallery_manual_stored(uuid,integer,integer,text,text),public.gallery_manual_owner_input(uuid,uuid,integer,integer),public.gallery_manual_approve(uuid,uuid,integer,integer,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.gallery_manual_reserve(uuid,integer,integer,text,text),public.gallery_manual_stored(uuid,integer,integer,text,text),public.gallery_manual_owner_input(uuid,uuid,integer,integer),public.gallery_manual_approve(uuid,uuid,integer,integer,text,text,text) to service_role;

-- B publishing is a separate explicit owner action. Never call the automatic
-- publish_verified/transition('publish') route or insert a renderer proof.
create function public.gallery_manual_publish(p_actor uuid,p_id uuid,p_expected integer,p_revision integer,p_media_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; m public.gallery_manual_media%rowtype; v jsonb;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found then raise exception 'not_found';end if;
 v:=public.gallery_manual_owner_input(p_actor,p_id,p_expected,p_revision);
 select * into strict m from public.gallery_manual_media where public_id=p_id and revision=p_revision;
 if m.verified_at is null or m.media_hash is distinct from p_media_hash
  or not exists(select 1 from public.gallery_events e where e.public_id=p_id and e.revision=p_revision and e.seq=m.verified_seq and e.actor=m.verified_by and e.action='approve')
  or exists(select 1 from public.gallery_events e where e.public_id=p_id and e.revision=p_revision and e.action='reject')
  or w.published is not distinct from p_revision then raise exception 'invalid_transition';end if;
 update public.gallery_works set published=p_revision,visibility='published',published_at=now(),featured=false,revoked_remix=true,seq=w.seq+1 where public_id=p_id;
 insert into public.gallery_events(public_id,seq,revision,action,actor) values(p_id,w.seq+1,p_revision,'publish',p_actor);
 return jsonb_build_object('publicId',p_id,'seq',w.seq+1);
end $$;

-- One shared manual eligibility predicate, with no raw design exposed to public.
create function public.gallery_manual_public_detail(p_id uuid)
 returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('publicId',w.public_id,'title',r.content->>'title','displayName',coalesce(nullif(r.content->>'author',''),'匿名創作者'),
 'story',coalesce(r.content->>'story',''),'designImage','/api/gallery?action=design-image&id='||w.public_id::text||'&revision='||r.revision::text,
 'featured',w.featured,'publishedAt',w.published_at,'remixAllowed',false)
 from public.gallery_works w join public.gallery_revisions r on r.public_id=w.public_id and r.revision=w.published
 join public.gallery_manual_media m on m.public_id=r.public_id and m.revision=r.revision and m.design_hash=r.design_hash and m.content_hash=r.content_hash and m.render_settings=r.content->'render'
 join storage.objects o on o.bucket_id='gallery-private' and o.name=m.object_key
 where w.public_id=p_id and w.visibility='published' and r.revision>w.blocked_through and r.content->'consent'->'public'='true'::jsonb
 and m.stored_at is not null and m.verified_at is not null
 and exists(select 1 from public.gallery_events e where e.public_id=w.public_id and e.revision=r.revision and e.seq=m.verified_seq and e.actor=m.verified_by and e.action='approve')
 and exists(select 1 from public.gallery_events e where e.public_id=w.public_id and e.revision=r.revision and e.action='publish')
 and not exists(select 1 from public.gallery_events e where e.public_id=w.public_id and e.revision=r.revision and e.action='reject')
 $$;
create function public.gallery_manual_public_media(p_id uuid,p_revision integer)
 returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('key',m.object_key,'hash',m.media_hash)
 from public.gallery_works w join public.gallery_manual_media m on m.public_id=w.public_id and m.revision=w.published
 where w.public_id=p_id and w.published=p_revision and public.gallery_manual_public_detail(p_id) is not null
 $$;
create function public.gallery_manual_public_list(p_filter text,p_before_at timestamptz,p_before_id uuid)
 returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare items jsonb; n integer;
begin
 if p_filter is null or p_filter not in ('all','featured') or (p_before_at is null)<>(p_before_id is null) then raise exception 'invalid_submission';end if;
 with eligible as (
 select w.public_id,w.published_at,public.gallery_manual_public_detail(w.public_id) as detail
 from public.gallery_works w
 where w.visibility='published' and (p_filter='all' or w.featured)
 and (p_before_at is null or (w.published_at,w.public_id)<(p_before_at,p_before_id))
 and public.gallery_manual_public_detail(w.public_id) is not null
 order by w.published_at desc,w.public_id desc limit 13
 )
 select coalesce(jsonb_agg(detail-'story' order by published_at desc,public_id desc),'[]'::jsonb),count(*)::integer into items,n from eligible;
 if n>12 then items:=items-12;end if;
 return jsonb_build_object('items',items,'next',case when n>12 then jsonb_build_object('publishedAt',items->11->>'publishedAt','publicId',items->11->>'publicId') else null end);
end $$;
revoke all on function public.gallery_manual_publish(uuid,uuid,integer,integer,text),public.gallery_manual_public_detail(uuid),public.gallery_manual_public_media(uuid,integer),public.gallery_manual_public_list(text,timestamptz,uuid) from public,anon,authenticated,service_role;
grant execute on function public.gallery_manual_publish(uuid,uuid,integer,integer,text),public.gallery_manual_public_detail(uuid),public.gallery_manual_public_media(uuid,integer),public.gallery_manual_public_list(text,timestamptz,uuid) to service_role;

-- Rate gate before raster decoding. Authentication and current-state checks
-- precede budget consumption; each successful gate commits in its own RPC.
create function public.gallery_manual_upload_gate(p_id uuid,p_expected integer,p_revision integer,p_management_hash text,p_bucket text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; n integer;
begin
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found or w.management_hash is distinct from p_management_hash then raise exception 'not_found';end if;
 if w.seq is distinct from p_expected or w.latest is distinct from p_revision then raise exception 'stale_revision';end if;
 if w.latest<=w.blocked_through or exists(select 1 from public.gallery_events where public_id=p_id and revision=p_revision and action in ('approve','reject')) then raise exception 'invalid_transition';end if;
 if coalesce(p_bucket,'') !~ '^[0-9a-f]{64}$' then raise exception 'invalid_submission';end if;
 insert into public.gallery_rate(bucket,hits,reset_at) values(p_bucket,1,now()+interval '1 hour')
 on conflict(bucket) do update set hits=case when gallery_rate.reset_at<=now() then 1 else gallery_rate.hits+1 end,
 reset_at=case when gallery_rate.reset_at<=now() then now()+interval '1 hour' else gallery_rate.reset_at end returning hits into n;
 if n>30 then raise exception 'rate_limited';end if;
 return jsonb_build_object('allowed',true);
end $$;
revoke all on function public.gallery_manual_upload_gate(uuid,integer,integer,text,text) from public,anon,authenticated,service_role;
grant execute on function public.gallery_manual_upload_gate(uuid,integer,integer,text,text) to service_role;

-- Story-only edits can reuse the identical private raster, not approval evidence.
-- The trusted server must read back the source raster before committing this RPC.
create function public.gallery_manual_metadata_media(p_id uuid,p_management_hash text,p_expected integer,p_request uuid)
 returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype; m public.gallery_manual_media%rowtype;
begin
 select * into w from public.gallery_works where public_id=p_id;
 if not found or w.management_hash is distinct from p_management_hash then raise exception 'not_found';end if;
 select * into r from public.gallery_revisions where request_id=p_request;
 if found then
  if r.public_id is distinct from p_id then raise exception 'not_found';end if;
 else
  if w.seq is distinct from p_expected then raise exception 'stale_revision';end if;
  select * into strict r from public.gallery_revisions where public_id=p_id and revision=w.latest;
 end if;
 select * into m from public.gallery_manual_media where public_id=p_id and revision=r.revision;
 if not found or m.stored_at is null or m.design_hash is distinct from r.design_hash or m.content_hash is distinct from r.content_hash or m.render_settings is distinct from r.content->'render' or not exists(select 1 from storage.objects where bucket_id='gallery-private' and name=m.object_key) then raise exception 'unverified_design';end if;
 return jsonb_build_object('key',m.object_key,'mediaHash',m.media_hash,'revision',r.revision);
end $$;
create function public.gallery_manual_revise_story(p_id uuid,p_management_hash text,p_expected integer,p_request uuid,p_content jsonb,p_content_hash text,p_design_hash text,p_media_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; base jsonb; source jsonb; receipt jsonb; m public.gallery_manual_media%rowtype; n integer;
begin
 if p_request is null then raise exception 'invalid_submission';end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_request::text,202607));
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found or w.management_hash is distinct from p_management_hash then raise exception 'not_found';end if;
 base:=public.gallery_metadata_input(p_id,p_management_hash,p_expected,p_request);
 source:=public.gallery_manual_metadata_media(p_id,p_management_hash,p_expected,p_request);
 if source->>'mediaHash' is distinct from p_media_hash or base->>'designHash' is distinct from p_design_hash or base->'design' is distinct from p_content->'design' or base->'render' is distinct from p_content->'render' or p_content->'consent'->'remix' is distinct from 'false'::jsonb then raise exception 'unverified_design';end if;
 receipt:=public.gallery_revise(p_id,p_management_hash,p_expected,p_request,p_content,p_content_hash,p_design_hash);
 n:=(receipt->>'revision')::integer;
 insert into public.gallery_manual_media(public_id,revision,design_hash,content_hash,render_settings,media_hash,object_key,stored_at)
 values(p_id,n,p_design_hash,p_content_hash,p_content->'render',p_media_hash,source->>'key',now())
 on conflict(public_id,revision) do nothing;
 select * into strict m from public.gallery_manual_media where public_id=p_id and revision=n;
 if m.media_hash is distinct from p_media_hash or m.design_hash is distinct from p_design_hash or m.content_hash is distinct from p_content_hash or m.render_settings is distinct from p_content->'render' or m.stored_at is null then raise exception 'request_conflict';end if;
 return receipt;
end $$;
revoke all on function public.gallery_manual_metadata_media(uuid,text,integer,uuid),public.gallery_manual_revise_story(uuid,text,integer,uuid,jsonb,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.gallery_manual_metadata_media(uuid,text,integer,uuid),public.gallery_manual_revise_story(uuid,text,integer,uuid,jsonb,text,text,text) to service_role;
commit;
