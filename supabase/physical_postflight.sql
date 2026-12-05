-- Read-only installation acceptance. Does not create users, works, or objects.
do $$
declare t text; f record; n integer; expected_names text[]:=array['studio_physical_append','studio_physical_review','studio_physical_reserve_upload','studio_physical_commit_upload','studio_physical_cleanup_plan']; has_pub boolean:=to_regclass('public.studio_physical_publications') is not null;
begin
 foreach t in array array['studio_physical_works','studio_physical_revisions','studio_physical_reviews','studio_physical_uploads'] loop
  if not exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname=t and c.relrowsecurity) then raise exception 'missing RLS: %',t;end if;
  if has_table_privilege('anon','public.'||t,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE') or has_any_column_privilege('anon','public.'||t,'SELECT,INSERT,UPDATE,REFERENCES') or has_table_privilege('authenticated','public.'||t,'INSERT,UPDATE,DELETE,TRUNCATE') or has_any_column_privilege('authenticated','public.'||t,'INSERT,UPDATE,REFERENCES') then raise exception 'unexpected client privilege: %',t;end if;
  if has_table_privilege('authenticated','public.'||t,'SELECT') is distinct from (t<>'studio_physical_uploads') then raise exception 'member read grant mismatch: %',t;end if;
  if t='studio_physical_uploads' and has_any_column_privilege('authenticated','public.'||t,'SELECT') then raise exception 'upload metadata exposed';end if;
  if not has_table_privilege('service_role','public.'||t,'SELECT') or not has_table_privilege('service_role','public.'||t,'INSERT') or has_table_privilege('service_role','public.'||t,'UPDATE,DELETE,TRUNCATE') then raise exception 'service privilege mismatch: %',t;end if;
  if has_any_column_privilege('service_role','public.'||t,'UPDATE') then raise exception 'immutable history or metadata has update grant';end if;
 end loop;
 select count(*) into n from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace where ns.nspname='public' and p.proname like 'studio_physical_%';
 if has_pub then
  expected_names:=expected_names||array['studio_physical_publication_status','studio_physical_publish','studio_physical_public_feed'];
  t:='studio_physical_publications';
  if not exists(select 1 from pg_class c join pg_namespace ns on ns.oid=c.relnamespace where ns.nspname='public' and c.relname=t and c.relrowsecurity) or exists(select 1 from pg_policies where schemaname='public' and tablename=t) then raise exception 'publication RLS mismatch';end if;
  if has_table_privilege('anon','public.'||t,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or has_any_column_privilege('anon','public.'||t,'SELECT,INSERT,UPDATE,REFERENCES') or has_table_privilege('authenticated','public.'||t,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or has_any_column_privilege('authenticated','public.'||t,'SELECT,INSERT,UPDATE,REFERENCES') then raise exception 'publication exposed to client';end if;
  if not has_table_privilege('service_role','public.'||t,'SELECT') or not has_table_privilege('service_role','public.'||t,'INSERT') or has_table_privilege('service_role','public.'||t,'UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') or has_any_column_privilege('service_role','public.'||t,'UPDATE,REFERENCES') then raise exception 'publication history privilege mismatch';end if;
 end if;
 if n<>cardinality(expected_names) or (select count(distinct p.proname) from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace where ns.nspname='public' and p.proname=any(expected_names))<>cardinality(expected_names) then raise exception 'physical RPC set mismatch: %',n;end if;
 for f in select p.oid,p.proname,p.prosecdef,p.proconfig from pg_proc p join pg_namespace ns on ns.oid=p.pronamespace where ns.nspname='public' and p.proname like 'studio_physical_%' loop
  if f.prosecdef or not coalesce(f.proconfig @> array['search_path=""'],false) or has_function_privilege('anon',f.oid,'EXECUTE') or has_function_privilege('authenticated',f.oid,'EXECUTE') or not has_function_privilege('service_role',f.oid,'EXECUTE') then raise exception 'RPC privilege or search path mismatch: %',f.proname;end if;
 end loop;
 if not exists(select 1 from storage.buckets where id='studio-physical-private' and public=false and file_size_limit=12582912 and allowed_mime_types @> array['image/png','image/jpeg','image/webp'] and cardinality(allowed_mime_types)=3) then raise exception 'private bucket configuration mismatch';end if;
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='physical_storage_browser_deny' and permissive='RESTRICTIVE' and cmd='ALL' and roles @> array['anon','authenticated']::name[] and qual like '%studio-physical-private%' and with_check like '%studio-physical-private%') then raise exception 'storage deny policy missing';end if;
 if (select count(*) from pg_policies where schemaname='public' and tablename in ('studio_physical_works','studio_physical_revisions','studio_physical_reviews','studio_physical_uploads'))<>3 then raise exception 'unexpected physical table policies';end if;
end $$;
select 'PASS physical postflight' as result;
