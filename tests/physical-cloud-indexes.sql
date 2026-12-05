-- Ensure exact covering indexes are valid, not partial, and use the intended columns.
do $$declare n integer;begin
 select count(*) into n from pg_indexes where schemaname='public' and (
 (indexname='studio_physical_works_created_by_idx' and tablename='studio_physical_works' and indexdef like '%USING btree (created_by)') or
 (indexname='studio_physical_revisions_created_by_idx' and tablename='studio_physical_revisions' and indexdef like '%USING btree (created_by)') or
 (indexname='studio_physical_revisions_palette_version_idx' and tablename='studio_physical_revisions' and indexdef like '%USING btree (palette_version)') or
 (indexname='studio_physical_revisions_parent_idx' and tablename='studio_physical_revisions' and indexdef like '%USING btree (work_id, parent_revision)') or
 (indexname='studio_physical_reviews_reviewed_by_idx' and tablename='studio_physical_reviews' and indexdef like '%USING btree (reviewed_by)'));
 if n<>5 then raise exception 'expected five physical foreign key indexes';end if;
 if exists(select 1 from pg_index i join pg_class c on c.oid=i.indexrelid join pg_namespace s on s.oid=c.relnamespace where s.nspname='public' and c.relname in ('studio_physical_works_created_by_idx','studio_physical_revisions_created_by_idx','studio_physical_revisions_palette_version_idx','studio_physical_revisions_parent_idx','studio_physical_reviews_reviewed_by_idx') and (not i.indisvalid or not i.indisready or i.indpred is not null)) then raise exception 'invalid physical index';end if;
end $$;
select 'PASS physical FK indexes' as result;
