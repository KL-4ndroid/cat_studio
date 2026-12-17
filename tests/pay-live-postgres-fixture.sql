-- ONLY the fast disposable PostgreSQL CI; not a Supabase Vault substitute.
do $f$ begin if current_database()<>'cat_pay_tx_test' then raise exception 'disposable_database_required';end if;end $f$;
alter table auth.sessions add column created_at timestamptz not null default now();
-- Existing hosted-test QA created studio_config in this disposable DB.
do $f$ begin if to_regclass('public.studio_config') is null then raise exception 'studio_config_fixture_required';end if;end $f$;
create schema vault;
create table vault.stub_secrets(id uuid primary key default gen_random_uuid(),secret text not null);
create view vault.decrypted_secrets as select id,secret as decrypted_secret from vault.stub_secrets;
create function vault.create_secret(p_secret text,p_name text,p_description text) returns uuid language sql as $f$ insert into vault.stub_secrets(secret) values(p_secret) returning id $f$;
