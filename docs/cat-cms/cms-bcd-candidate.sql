-- CAT-CMS B/C/D local candidate. Apply ONLY to local Supabase. Not applied to formal DB.
create schema if not exists cat_cms;
create table if not exists cat_cms.order_snapshots (
  order_id text primary key, spec text not null check (spec in ('single','pair')),
  quantity int not null check (quantity between 1 and 20),
  wearing text not null check (wearing in ('pin','clip')),
  unit_price int not null check (unit_price > 0),
  shipping_fee int not null check (shipping_fee >= 0),
  shipping_method text not null check (shipping_method = 'seven_eleven'),
  total int not null check (total >= 0),
  terms_version text not null, config_checksum text not null,
  customer_confirmed_at timestamptz not null, created_at timestamptz not null default now());
create table if not exists cat_cms.media_assets (
  id text primary key, slot text not null, state text not null check (state in ('draft','published','withdrawn')),
  format text not null check (format in ('png','jpeg','webp','gif')),
  size_bytes int not null check (size_bytes > 0), created_at timestamptz not null default now());
alter table cat_cms.order_snapshots enable row level security;
alter table cat_cms.media_assets enable row level security;
revoke all on cat_cms.order_snapshots, cat_cms.media_assets from anon, authenticated;
