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
commit;
