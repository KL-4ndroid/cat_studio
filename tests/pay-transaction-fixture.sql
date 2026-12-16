-- Disposable PostgreSQL test fixture only. Never install in hosted or existing Supabase.
-- Run on a NEW database named cat_pay_tx_test with no real data.
do $tx$
 begin
  if current_database()<>'cat_pay_tx_test' then raise exception 'disposable_database_required'; end if;
 end;
$tx$;
create schema auth;
create table auth.users(id uuid primary key,email_confirmed_at timestamptz,is_anonymous boolean not null default false,role text not null default 'authenticated',banned_until timestamptz);
create table auth.sessions(id uuid primary key,user_id uuid not null references auth.users(id),not_after timestamptz);
create table public.studio_members(user_id uuid primary key references auth.users(id),role text not null,active boolean not null);
create table public.studio_palette_versions(id uuid primary key,palette jsonb not null,geometry jsonb not null);
create function public.cat_account_session_active(p_actor uuid,p_session uuid) returns boolean
language sql stable set search_path='' as $tx$
 select exists(select 1 from auth.sessions s where s.id=p_session and s.user_id=p_actor and (s.not_after is null or s.not_after>now()))
$tx$;
-- These are stubs of the existing authority tables only; they do NOT validate real Supabase Auth.
