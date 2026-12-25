-- CAT-CMS A06/A07 RPC candidate. LOCAL Supabase only.
-- DO NOT apply to formal DB without separate Owner authorization.
-- Prerequisite: cms-a-candidate.sql already applied locally (2026-12-25 Owner PC).
-- Design: tables stay RLS-deny / no direct grants. Only SECURITY DEFINER RPCs
-- in public schema are exposed via PostgREST. Owner = row in cat_cms.owners.
create table if not exists cat_cms.owners(
  user_id uuid primary key,
  created_at timestamptz not null default now()
);
alter table cat_cms.owners enable row level security;
revoke all on cat_cms.owners from anon, authenticated;
insert into cat_cms.config_active(scope, revision) values ('site', 0)
  on conflict (scope) do nothing;

create or replace function cat_cms.assert_owner() returns uuid
language plpgsql security definer set search_path = cat_cms, public as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not exists (select 1 from cat_cms.owners o where o.user_id = uid) then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return uid;
end $$;

create or replace function cat_cms.check_payload(p jsonb) returns void
language plpgsql immutable set search_path = cat_cms, public as $$
begin
  if p is null or jsonb_typeof(p) <> 'object' or pg_column_size(p) > 32768
     or (p->>'schemaVersion') is distinct from '1'
     or exists (select 1 from jsonb_object_keys(p) k
                where k not in ('schemaVersion','home','completion','notice',
                                'checkout','designer','announcement','flags')) then
    raise exception 'invalid_payload' using errcode = '22023';
  end if;
end $$;

-- Public read: active release only, never draft.
create or replace function public.cms_public_config() returns jsonb
language sql security definer set search_path = cat_cms, public as $$
  select jsonb_build_object('revision', a.revision, 'config', r.payload)
  from cat_cms.config_active a
  left join cat_cms.config_releases r on r.id = a.release_id
  where a.scope = 'site'
$$;

create or replace function public.cms_admin_state() returns jsonb
language plpgsql security definer set search_path = cat_cms, public as $$
declare uid uuid := cat_cms.assert_owner(); result jsonb;
begin
  select jsonb_build_object(
    'revision', a.revision,
    'active', r.payload,
    'draft', d.payload,
    'history', coalesce((select jsonb_agg(jsonb_build_object(
        'id', h.id, 'releaseVersion', h.release_version, 'checksum', h.checksum,
        'createdAt', h.created_at, 'restoredFrom', h.restored_from)
        order by h.release_version desc)
      from cat_cms.config_releases h), '[]'::jsonb))
  into result
  from cat_cms.config_active a
  left join cat_cms.config_releases r on r.id = a.release_id
  left join cat_cms.config_drafts d on d.scope = 'site'
  where a.scope = 'site';
  return result;
end $$;

-- A07: owner-only draft preview projection.
create or replace function public.cms_preview() returns jsonb
language plpgsql security definer set search_path = cat_cms, public as $$
declare uid uuid := cat_cms.assert_owner(); result jsonb;
begin
  select jsonb_build_object('draft', d.payload is not null, 'revision', a.revision,
                            'config', coalesce(d.payload, r.payload))
  into result
  from cat_cms.config_active a
  left join cat_cms.config_releases r on r.id = a.release_id
  left join cat_cms.config_drafts d on d.scope = 'site'
  where a.scope = 'site';
  return result;
end $$;

create or replace function public.cms_save_draft(p_payload jsonb, p_base_revision bigint)
returns jsonb language plpgsql security definer set search_path = cat_cms, public as $$
declare uid uuid := cat_cms.assert_owner(); cur bigint;
begin
  perform cat_cms.check_payload(p_payload);
  select revision into cur from cat_cms.config_active where scope = 'site' for update;
  if cur is distinct from p_base_revision then raise exception 'cas' using errcode = '40001'; end if;
  insert into cat_cms.config_drafts(scope, payload, base_release_id, revision, updated_by, updated_at)
  values ('site', p_payload, null, cur, uid, now())
  on conflict (scope) do update set payload = excluded.payload, revision = excluded.revision,
    updated_by = excluded.updated_by, updated_at = now();
  insert into cat_cms.config_events(actor_id, action, target_scope)
  values (uid, 'save_draft', 'site');
  return jsonb_build_object('revision', cur);
end $$;

create or replace function public.cms_discard_draft() returns jsonb
language plpgsql security definer set search_path = cat_cms, public as $$
declare uid uuid := cat_cms.assert_owner();
begin
  delete from cat_cms.config_drafts where scope = 'site';
  insert into cat_cms.config_events(actor_id, action, target_scope)
  values (uid, 'discard_draft', 'site');
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.cms_publish(p_request_id text, p_checksum text, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = cat_cms, public as $$
declare uid uuid := cat_cms.assert_owner(); cur bigint; draft jsonb; new_id bigint;
begin
  if p_request_id is null or length(p_request_id) not between 1 and 128
     or p_checksum !~ '^[0-9a-f]{16}$'
     or (p_reason is not null and char_length(p_reason) > 200) then
    raise exception 'invalid_request' using errcode = '22023';
  end if;
  select revision into cur from cat_cms.config_active where scope = 'site' for update;
  if exists (select 1 from cat_cms.config_events e where e.request_id = p_request_id) then
    return jsonb_build_object('revision', cur, 'idempotent', true);
  end if;
  select payload into draft from cat_cms.config_drafts where scope = 'site';
  if draft is null then raise exception 'no_draft' using errcode = '22023'; end if;
  perform cat_cms.check_payload(draft);
  insert into cat_cms.config_releases(release_version, schema_version, payload, checksum, created_by, reason)
  values (cur + 1, 1, draft, p_checksum, uid, p_reason) returning id into new_id;
  update cat_cms.config_active set release_id = new_id, revision = cur + 1, updated_at = now()
  where scope = 'site';
  delete from cat_cms.config_drafts where scope = 'site';
  insert into cat_cms.config_events(actor_id, action, target_scope, release_id, request_id, reason)
  values (uid, 'publish', 'site', new_id, p_request_id, p_reason);
  return jsonb_build_object('revision', cur + 1, 'checksum', p_checksum);
end $$;

create or replace function public.cms_restore(p_release_id bigint, p_reason text default null)
returns jsonb language plpgsql security definer set search_path = cat_cms, public as $$
declare uid uuid := cat_cms.assert_owner(); cur bigint; old record; new_id bigint;
begin
  if p_reason is not null and char_length(p_reason) > 200 then
    raise exception 'invalid_request' using errcode = '22023';
  end if;
  select revision into cur from cat_cms.config_active where scope = 'site' for update;
  select * into old from cat_cms.config_releases where id = p_release_id;
  if not found then raise exception 'not_found' using errcode = '22023'; end if;
  insert into cat_cms.config_releases(release_version, schema_version, payload, checksum, created_by, reason, restored_from)
  values (cur + 1, 1, old.payload, old.checksum, uid, p_reason, old.id) returning id into new_id;
  update cat_cms.config_active set release_id = new_id, revision = cur + 1, updated_at = now()
  where scope = 'site';
  insert into cat_cms.config_events(actor_id, action, target_scope, release_id, reason)
  values (uid, 'restore', 'site', new_id, p_reason);
  return jsonb_build_object('revision', cur + 1, 'restoredFrom', old.id);
end $$;

revoke all on function cat_cms.assert_owner(), cat_cms.check_payload(jsonb) from public, anon, authenticated;
revoke all on function public.cms_public_config(), public.cms_admin_state(), public.cms_preview(),
  public.cms_save_draft(jsonb, bigint), public.cms_discard_draft(),
  public.cms_publish(text, text, text), public.cms_restore(bigint, text)
  from public, anon, authenticated;
grant execute on function public.cms_public_config() to anon, authenticated;
grant execute on function public.cms_admin_state(), public.cms_preview(),
  public.cms_save_draft(jsonb, bigint), public.cms_discard_draft(),
  public.cms_publish(text, text, text), public.cms_restore(bigint, text)
  to authenticated;
-- Owner enrolment (LOCAL only, run manually after creating local test user):
-- insert into cat_cms.owners(user_id) select id from auth.users where email = '<local-owner-email>';
