-- SCOPE-B-01 / GAL-07c-3: additive manual image verification candidate.
-- Install in disposable local CI only; hosted migration requires separate approval.
begin;
alter table public.gallery_design_proofs add column manual_verified boolean not null default false,
 add constraint gallery_manual_proof_no_renderer check(not manual_verified or renderer_sha is null);
create table public.gallery_manual_candidates (
 public_id uuid not null, revision integer not null,
 media_hash text not null check(media_hash ~ '^[0-9a-f]{64}$'),
 created_at timestamptz not null default now(),
 primary key(public_id,revision),
 foreign key(public_id,revision) references public.gallery_revisions(public_id,revision)
);
alter table public.gallery_manual_candidates enable row level security;
revoke all on public.gallery_manual_candidates from public,anon,authenticated,service_role;
grant select,insert on public.gallery_manual_candidates to service_role;

-- A scoped guest can reserve exactly ONE normalized image hash per current revision.
-- Reservation precedes Storage upload to bound objects and prevent arbitrary paths.
create function public.gallery_manual_reserve(p_id uuid,p_management_hash text,p_expected integer,p_revision integer,p_media_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; v public.gallery_manual_candidates%rowtype;
begin
 if coalesce(p_media_hash,'') !~ '^[0-9a-f]{64}$' then raise exception 'invalid_submission';end if;
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found or w.management_hash is distinct from p_management_hash then raise exception 'not_found';end if;
 if w.seq is distinct from p_expected or w.latest is distinct from p_revision then raise exception 'stale_revision';end if;
 if w.latest<=w.blocked_through or exists(select 1 from public.gallery_events where public_id=p_id and revision=p_revision and action in ('approve','reject')) then raise exception 'invalid_transition';end if;
 insert into public.gallery_manual_candidates(public_id,revision,media_hash) values(p_id,p_revision,p_media_hash) on conflict(public_id,revision) do nothing;
 select * into v from public.gallery_manual_candidates where public_id=p_id and revision=p_revision;
 if v.media_hash is distinct from p_media_hash then raise exception 'request_conflict';end if;
 return jsonb_build_object('publicId',p_id,'revision',p_revision,'mediaHash',p_media_hash,'key',p_id::text||'/'||p_media_hash||'.webp');
end $$;

-- Only a verified active owner receives the private immutable design.
-- Metadata-only revisions may reuse an earlier candidate of the SAME work/design/render.
-- This is never a proof; it remains a candidate until a human reviews the exact revision.
create function public.gallery_manual_input(p_actor uuid,p_id uuid,p_expected integer,p_revision integer)
 returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; r public.gallery_revisions%rowtype; v public.gallery_manual_candidates%rowtype; k text; ready boolean;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 select * into w from public.gallery_works where public_id=p_id;
 if not found then raise exception 'not_found';end if;
 if w.seq is distinct from p_expected or w.latest is distinct from p_revision then raise exception 'stale_revision';end if;
 if w.latest<=w.blocked_through then raise exception 'invalid_transition';end if;
 select * into r from public.gallery_revisions where public_id=p_id and revision=p_revision;
 select a.* into v from public.gallery_manual_candidates a join public.gallery_revisions prior on prior.public_id=a.public_id and prior.revision=a.revision
 where a.public_id=p_id and a.revision<=p_revision and prior.design_hash=r.design_hash and prior.content->'render'=r.content->'render'
 order by a.revision desc limit 1;
 k:=p_id::text||'/'||v.media_hash||'.webp';
 ready:=k is not null and exists(select 1 from storage.objects where bucket_id='gallery-private' and name=k);
 return jsonb_build_object('publicId',p_id,'seq',w.seq,'revision',p_revision,'design',r.content->'design','render',r.content->'render','designHash',r.design_hash,'contentHash',r.content_hash,
 'state',case when ready then 'ready' else 'missing' end,'mediaHash',case when ready then v.media_hash else null end,'key',case when ready then k else null end);
end $$;

-- The trusted server must first read/hash the normalized candidate bytes and
-- obtain explicit owner confirmation of a visual comparison. This RPC is not
-- an automatic image/design correspondence verifier. No synthetic renderer SHA.
create function public.gallery_manual_review(p_actor uuid,p_id uuid,p_expected integer,p_revision integer,p_action text,p_design_hash text,p_content_hash text,p_media_hash text)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; v jsonb;
begin
 if p_action is null or p_action not in ('approve','reject') then raise exception 'invalid_action';end if;
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found then raise exception 'not_found';end if;
 v:=public.gallery_manual_input(p_actor,p_id,p_expected,p_revision);
 if v->>'designHash' is distinct from p_design_hash or v->>'contentHash' is distinct from p_content_hash then raise exception 'unverified_design';end if;
 if p_action='approve' then
  if v->>'state'<>'ready' or coalesce(p_media_hash,'') !~ '^[0-9a-f]{64}$' or v->>'mediaHash' is distinct from p_media_hash then raise exception 'unverified_design';end if;
  insert into public.gallery_design_proofs(public_id,revision,design_hash,content_hash,media_hash,object_key,verified_by,renderer_sha,manual_verified)
   values(p_id,p_revision,p_design_hash,p_content_hash,p_media_hash,v->>'key',p_actor,null,true)
   on conflict(public_id,revision) do nothing;
  if not exists(select 1 from public.gallery_design_proofs where public_id=p_id and revision=p_revision and manual_verified and renderer_sha is null and design_hash=p_design_hash and content_hash=p_content_hash and media_hash=p_media_hash and verified_by=p_actor) then raise exception 'request_conflict';end if;
 end if;
 return public.gallery_transition(p_id,p_expected,p_action,p_revision,p_actor,null,null);
end $$;

create function public.gallery_manual_publish(p_actor uuid,p_id uuid,p_expected integer,p_revision integer)
 returns jsonb language plpgsql security invoker set search_path='' as $$
declare w public.gallery_works%rowtype; v jsonb;
begin
 if not exists(select 1 from public.studio_members where user_id=p_actor and active and role='owner') then raise exception 'forbidden';end if;
 select * into w from public.gallery_works where public_id=p_id for update;
 if not found then raise exception 'not_found';end if;
 v:=public.gallery_manual_input(p_actor,p_id,p_expected,p_revision);
 if v->>'state'<>'ready' or not exists(
  select 1 from public.gallery_design_proofs p join public.gallery_events e on e.public_id=p.public_id and e.revision=p.revision and e.action='approve' and e.actor=p.verified_by
  where p.public_id=p_id and p.revision=p_revision and p.manual_verified and p.renderer_sha is null
  and p.design_hash=v->>'designHash' and p.content_hash=v->>'contentHash' and p.media_hash=v->>'mediaHash' and p.object_key=v->>'key'
 ) then raise exception 'unverified_design';end if;
 return public.gallery_transition(p_id,p_expected,'publish',p_revision,p_actor,null,null);
end $$;
revoke all on function public.gallery_manual_reserve(uuid,text,integer,integer,text),public.gallery_manual_input(uuid,uuid,integer,integer),public.gallery_manual_review(uuid,uuid,integer,integer,text,text,text,text),public.gallery_manual_publish(uuid,uuid,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.gallery_manual_reserve(uuid,text,integer,integer,text),public.gallery_manual_input(uuid,uuid,integer,integer),public.gallery_manual_review(uuid,uuid,integer,integer,text,text,text,text),public.gallery_manual_publish(uuid,uuid,integer,integer) to service_role;
commit;
