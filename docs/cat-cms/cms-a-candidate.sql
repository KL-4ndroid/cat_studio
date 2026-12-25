-- CAT-CMS A candidate only. DO NOT apply to formal DB without separate Owner authorization.
-- Offline-reviewed 2026-12-25; NOT executed against any database (Docker/Supabase deferred by Owner).
create schema if not exists cat_cms;
create table if not exists cat_cms.config_drafts(
  scope text primary key check (scope = 'site'),
  payload jsonb not null check (pg_column_size(payload) <= 32768),
  base_release_id bigint,
  revision bigint not null default 0 check (revision >= 0),
  updated_by uuid,
  updated_at timestamptz not null default now()
);
create table if not exists cat_cms.config_releases(
  id bigint generated always as identity primary key,
  release_version bigint not null unique check (release_version >= 0),
  schema_version int not null check (schema_version = 1),
  payload jsonb not null check (pg_column_size(payload) <= 32768),
  checksum text not null check (checksum ~ '^[0-9a-f]{16}$'),
  created_by uuid,
  created_at timestamptz not null default now(),
  reason text check (reason is null or char_length(reason) <= 200),
  restored_from bigint references cat_cms.config_releases(id)
);
create table if not exists cat_cms.config_active(
  scope text primary key check (scope = 'site'),
  release_id bigint references cat_cms.config_releases(id),
  revision bigint not null default 0 check (revision >= 0),
  updated_at timestamptz not null default now()
);
create table if not exists cat_cms.config_events(
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null check (action in ('save_draft','discard_draft','publish','restore')),
  target_scope text check (target_scope is null or target_scope = 'site'),
  release_id bigint references cat_cms.config_releases(id),
  request_id text unique,
  reason text check (reason is null or char_length(reason) <= 200),
  created_at timestamptz not null default now()
);
create index if not exists config_events_created_idx on cat_cms.config_events(created_at desc);
alter table cat_cms.config_drafts enable row level security;
alter table cat_cms.config_releases enable row level security;
alter table cat_cms.config_active enable row level security;
alter table cat_cms.config_events enable row level security;
revoke all on all tables in schema cat_cms from anon, authenticated;
-- No policies on purpose: direct table access denied; service-side RPC design
-- (role check + CAS + atomic publish) still requires real local Auth/DB verification.
