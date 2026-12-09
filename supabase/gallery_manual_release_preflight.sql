-- GAL-07c-4 B: read-only catalog preflight for exact v1 + manual review schema.
-- No customer rows, credentials, RPC mutation, or schema changes. Run as trusted DB operator.
-- An empty/missing gallery schema is NOT a pass.
with expected_tables(name,service_privs) as (
 values ('gallery_design_proofs','SELECT,INSERT'),
    ('gallery_events','SELECT,INSERT'),
    ('gallery_manual_media','SELECT,INSERT'),
    ('gallery_preview_requests','SELECT,INSERT,UPDATE'),
    ('gallery_rate','SELECT,INSERT,UPDATE'),
    ('gallery_revisions','SELECT,INSERT'),
    ('gallery_stage_chunks','SELECT,INSERT,DELETE'),
    ('gallery_stages','SELECT,INSERT,DELETE'),
    ('gallery_works','SELECT,INSERT,UPDATE')
), expected_functions(signature) as (
 values ('gallery_manage_read(uuid, text)'),
    ('gallery_metadata_input(uuid, text, integer, uuid)'),
    ('gallery_manual_reserve(uuid, integer, integer, text, text)'),
    ('gallery_manual_stored(uuid, integer, integer, text, text)'),
    ('gallery_manual_owner_input(uuid, uuid, integer, integer)'),
    ('gallery_manual_approve(uuid, uuid, integer, integer, text, text, text)'),
    ('gallery_manual_publish(uuid, uuid, integer, integer, text)'),
    ('gallery_manual_public_detail(uuid)'),
    ('gallery_manual_public_media(uuid, integer)'),
    ('gallery_manual_public_list(text, timestamp with time zone, uuid)'),
    ('gallery_manual_upload_gate(uuid, integer, integer, text, text)'),
    ('gallery_manual_metadata_media(uuid, text, integer, uuid)'),
    ('gallery_manual_revise_story(uuid, text, integer, uuid, jsonb, text, text, text)'),
    ('gallery_owner_detail(uuid, uuid, integer)'),
    ('gallery_owner_history(uuid, uuid, integer, text, integer)'),
    ('gallery_owner_list(uuid, integer, text)'),
    ('gallery_owner_preview(uuid, uuid, integer, integer, text, boolean)'),
    ('gallery_preview_claim(uuid, text)'),
    ('gallery_preview_complete(uuid, integer, integer, uuid, text, text, text, text)'),
    ('gallery_preview_fail(uuid, integer, integer, uuid)'),
    ('gallery_public_detail(uuid)'),
    ('gallery_public_list(text, timestamp with time zone, uuid)'),
    ('gallery_public_media(uuid, integer)'),
    ('gallery_publish_verified(uuid, integer, integer, uuid, text)'),
    ('gallery_remix_current(uuid, integer, text)'),
    ('gallery_remix_input(uuid, integer, text)'),
    ('gallery_render_commit(uuid, integer, integer, text, text, text, text)'),
    ('gallery_render_input(uuid, integer, integer)'),
    ('gallery_review_verified(uuid, uuid, integer, integer, text, text)'),
    ('gallery_revise(uuid, text, integer, uuid, jsonb, text, text)'),
    ('gallery_rotate_management(uuid, integer, text, text)'),
    ('gallery_stage_finish(uuid, uuid, text, text, jsonb, text, text)'),
    ('gallery_stage_info(uuid, uuid, text)'),
    ('gallery_stage_part(uuid, uuid, text, integer)'),
    ('gallery_stage_put(uuid, uuid, text, integer, text, text)'),
    ('gallery_stage_reserve(uuid, uuid, text, text, integer, text, integer)'),
    ('gallery_submit(uuid, uuid, text, jsonb, text, text, text)'),
    ('gallery_transition(uuid, integer, text, integer, uuid, text, boolean)')
), actual_tables as (
 select c.oid,c.relname::text as name,c.relrowsecurity,c.relkind
 from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace
 where n.nspname='public' and c.relname like 'gallery\_%' escape '\' and c.relkind in ('r','p','v','m','f')
), actual_functions as (
 select p.oid,p.proname::text||'('||pg_catalog.oidvectortypes(p.proargtypes)||')' as signature,
 p.prosecdef,p.proconfig
 from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname like 'gallery\_%' escape '\'
), checks as (
 select 'tables_exact' as check_id,
 (select array_agg(name order by name) from actual_tables) is not distinct from
 (select array_agg(name order by name) from expected_tables) as passed
 union all select 'table_rls', not exists(
 select 1 from expected_tables e left join actual_tables a using(name)
 where a.oid is null or a.relkind<>'r' or not a.relrowsecurity)
 union all select 'browser_table_and_column_denial',not exists(
 select 1 from actual_tables a cross join (values ('anon'),('authenticated')) r(role_name)
 cross join (values ('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER')) v(priv)
 where pg_catalog.has_table_privilege(r.role_name,a.oid,v.priv)
 or (v.priv in ('SELECT','INSERT','UPDATE','REFERENCES') and
 case when v.priv in ('SELECT','INSERT','UPDATE','REFERENCES') then pg_catalog.has_any_column_privilege(r.role_name,a.oid,v.priv) else false end))
 union all select 'service_table_grants_exact',not exists(
 select 1 from expected_tables e left join actual_tables a using(name)
 cross join (values ('SELECT'),('INSERT'),('UPDATE'),('DELETE'),('TRUNCATE'),('REFERENCES'),('TRIGGER')) v(priv)
 where a.oid is null or pg_catalog.has_table_privilege('service_role',a.oid,v.priv) is distinct from (v.priv=any(string_to_array(e.service_privs,','))))
 union all select 'stage_receipt_only_update',coalesce((
 select pg_catalog.has_column_privilege('service_role',a.oid,'receipt','UPDATE')
 and not exists(select 1 from pg_catalog.pg_attribute col where col.attrelid=a.oid and col.attnum>0 and not col.attisdropped and col.attname<>'receipt'
 and pg_catalog.has_column_privilege('service_role',a.oid,col.attnum,'UPDATE'))
 from actual_tables a where a.name='gallery_stages'),false)
 union all select 'manual_media_exact_column_update',coalesce((
 select not exists(select 1 from pg_catalog.pg_attribute col where col.attrelid=a.oid and col.attnum>0 and not col.attisdropped
 and (pg_catalog.has_column_privilege('service_role',a.oid,col.attnum,'UPDATE') is distinct from
 (col.attname::text=any(array['stored_at','verified_by','verified_at','verified_seq']::text[]))))
 and (select count(*) from pg_catalog.pg_attribute col where col.attrelid=a.oid and col.attnum>0 and not col.attisdropped and col.attname::text=any(array['stored_at','verified_by','verified_at','verified_seq']::text[]))=4
 from actual_tables a where a.name='gallery_manual_media'),false)
 union all select 'functions_exact',
 (select array_agg(signature order by signature) from actual_functions) is not distinct from
 (select array_agg(signature order by signature) from expected_functions)
 union all select 'functions_invoker_and_empty_search_path',not exists(
 select 1 from expected_functions e left join actual_functions a using(signature)
 where a.oid is null or a.prosecdef or not coalesce(a.proconfig @> array['search_path=""']::text[],false))
 union all select 'service_only_rpc',not exists(
 select 1 from actual_functions a where pg_catalog.has_function_privilege('anon',a.oid,'EXECUTE') or pg_catalog.has_function_privilege('authenticated',a.oid,'EXECUTE')
 or not pg_catalog.has_function_privilege('service_role',a.oid,'EXECUTE'))
 union all select 'private_bucket',coalesce((
 select not public and file_size_limit=64000000 and allowed_mime_types @> array['application/json','image/webp']::text[] and cardinality(allowed_mime_types)=2
 from storage.buckets where id='gallery-private'),false)
 union all select 'storage_restrictive_policy',exists(
 select 1 from pg_catalog.pg_policies where schemaname='storage' and tablename='objects'
 and policyname='gallery_storage_browser_deny' and permissive='RESTRICTIVE' and cmd='ALL'
 and roles @> array['anon','authenticated']::name[] and cardinality(roles)=2
 and qual is not null and with_check is not null)
 union all select 'active_owner_membership_dependency',coalesce(pg_catalog.to_regclass('public.studio_members') is not null,false)
 union all select 'critical_indexes',not exists(
 select 1 from (values ('gallery_public_feed_idx'),('gallery_events_review_idx'),('gallery_stage_bucket_idx')) e(name)
 where not exists(select 1 from pg_catalog.pg_class c join pg_catalog.pg_namespace n on n.oid=c.relnamespace join pg_catalog.pg_index i on i.indexrelid=c.oid where n.nspname='public' and c.relname=e.name and i.indisvalid and i.indisready))
)
select jsonb_build_object('ok',bool_and(passed),'checks',jsonb_agg(jsonb_build_object('id',check_id,'pass',passed) order by check_id)) from checks;
