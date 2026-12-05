-- Read-only preflight. Run BEFORE studio_v140_physical.sql, on the intended database.
do $$
begin
 if to_regclass('public.studio_members') is null or to_regclass('public.studio_palette_versions') is null or to_regprocedure('public.studio_has_role(text[])') is null then raise exception 'missing STUDIO base schema';end if;
 if not exists(select 1 from pg_proc where oid='public.studio_has_role(text[])'::regprocedure and pronargdefaults=1) or not has_function_privilege('authenticated','public.studio_has_role(text[])','EXECUTE') then raise exception 'member helper incompatible';end if;
 if exists(select 1 from pg_roles where rolname in ('anon','authenticated') and rolbypassrls) or not exists(select 1 from pg_roles where rolname='service_role' and rolbypassrls) then raise exception 'role configuration incompatible';end if;
 if not exists(select 1 from pg_class where oid='storage.objects'::regclass and relrowsecurity) then raise exception 'storage RLS unavailable';end if;
 if not has_table_privilege('service_role','storage.objects','SELECT') then raise exception 'service role cannot inspect storage metadata';end if;
 if exists(select 1 from pg_tables where schemaname='public' and tablename like 'studio_physical_%') or exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'studio_physical_%') or exists(select 1 from storage.buckets where id='studio-physical-private') or exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='physical_storage_browser_deny') then raise exception 'physical installation already exists or conflicts; do not rerun';end if;
end $$;
select 'PASS physical preflight' as result;
