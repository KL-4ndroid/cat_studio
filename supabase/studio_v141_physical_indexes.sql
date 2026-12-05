-- Additive follow-up to studio_v140_physical. No data or privilege changes.
begin;
create index studio_physical_works_created_by_idx on public.studio_physical_works(created_by);
create index studio_physical_revisions_created_by_idx on public.studio_physical_revisions(created_by);
create index studio_physical_revisions_palette_version_idx on public.studio_physical_revisions(palette_version);
create index studio_physical_revisions_parent_idx on public.studio_physical_revisions(work_id,parent_revision);
create index studio_physical_reviews_reviewed_by_idx on public.studio_physical_reviews(reviewed_by);
commit;
