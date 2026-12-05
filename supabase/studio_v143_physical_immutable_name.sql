-- V1.4b.4d.3: immutable names; no rename endpoint or history rewrite.
begin;
revoke update(name) on public.studio_physical_works from service_role;
commit;
