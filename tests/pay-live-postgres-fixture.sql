-- ONLY the fast disposable PostgreSQL CI; not a Supabase Vault substitute.
do $f$ begin if current_database()<>'cat_pay_tx_test' then raise exception 'disposable_database_required';end if;end $f$;
alter table auth.sessions add column created_at timestamptz not null default now();
create table public.studio_config(singleton boolean primary key check(singleton),active_version uuid not null references public.studio_palette_versions(id));
create schema vault;
create table vault.stub_secrets(id uuid primary key default gen_random_uuid(),secret text not null);
create view vault.decrypted_secrets as select id,secret as decrypted_secret from vault.stub_secrets;
create function vault.create_secret(p_secret text,p_name text,p_description text) returns uuid language sql as $f$ insert into vault.stub_secrets(secret) values(p_secret) returning id $f$;
