\set ON_ERROR_STOP on
insert into auth.users(id) values ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002'),('00000000-0000-0000-0000-000000000003'),('00000000-0000-0000-0000-000000000004');
insert into public.studio_members(user_id,role,active) values ('00000000-0000-0000-0000-000000000001','owner',true),('00000000-0000-0000-0000-000000000002','staff',true),('00000000-0000-0000-0000-000000000003','staff',false);
insert into public.studio_palette_versions(id,palette,geometry) values ('00000000-0000-0000-0000-000000000010','[]','{}');
insert into storage.buckets(id,name,public) values('other','other',false);
insert into storage.objects(bucket_id,name) values ('studio-physical-private','private'),('other','other');
set role service_role;
insert into public.studio_physical_works(id,display_no,name,legacy_id,source_sha,normalized_sha,source_mime,source_bytes,source_width,source_height,normalized_bytes)
values ('00000000-0000-0000-0000-000000000020',1,'legacy','01',repeat('a',64),repeat('a',64),'image/png',1,256,280,1);
select public.studio_physical_append('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000020',0,'00000000-0000-0000-0000-000000000031',repeat('b',64),'00000000-0000-0000-0000-000000000010',repeat('a',64),'{"rows":[]}'::jsonb);
select public.studio_physical_append('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000020',0,'00000000-0000-0000-0000-000000000031',repeat('b',64),'00000000-0000-0000-0000-000000000010',repeat('a',64),'{"rows":[]}'::jsonb);
do $$begin
 if (select count(*) from public.studio_physical_revisions)<>1 then raise exception 'idempotency failed';end if;
 begin perform public.studio_physical_append('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000020',1,'00000000-0000-0000-0000-000000000032',repeat('c',64),'00000000-0000-0000-0000-000000000010',repeat('a',64),'{}');raise exception 'inactive allowed';exception when raise_exception then if sqlerrm<>'forbidden' then raise;end if;end;
 begin perform public.studio_physical_append('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000020',0,'00000000-0000-0000-0000-000000000032',repeat('c',64),'00000000-0000-0000-0000-000000000010',repeat('a',64),'{}');raise exception 'stale allowed';exception when raise_exception then if sqlerrm<>'physical_version_conflict' then raise;end if;end;
 begin perform public.studio_physical_review('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000020',1);raise exception 'staff reviewed';exception when raise_exception then if sqlerrm<>'forbidden' then raise;end if;end;
 begin update public.studio_physical_revisions set calibration='{}';raise exception 'revision mutable';exception when insufficient_privilege then null;end;
 begin delete from public.studio_physical_works;raise exception 'delete allowed';exception when insufficient_privilege then null;end;
end $$;
select public.studio_physical_review('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000020',1);
reset role;
set role anon;
do $$begin
 begin perform count(*) from public.studio_physical_works;raise exception 'anon read';exception when insufficient_privilege then null;end;
 if (select count(*) from storage.objects)<>1 or exists(select 1 from storage.objects where bucket_id='studio-physical-private') then raise exception 'private storage leaked';end if;
 begin insert into storage.objects(bucket_id,name) values('studio-physical-private','evil');raise exception 'anon uploaded';exception when insufficient_privilege then null;end;
end $$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004',false);
do $$begin if (select count(*) from public.studio_physical_works)<>0 or (select count(*) from public.studio_physical_revisions)<>0 or (select count(*) from public.studio_physical_reviews)<>0 then raise exception 'nonmember leak';end if;end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000003',false);
do $$begin if (select count(*) from public.studio_physical_works)<>0 then raise exception 'inactive leak';end if;end $$;
select set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000002',false);
do $$begin
 if (select count(*) from public.studio_physical_works)<>1 or (select count(*) from public.studio_physical_revisions)<>1 or (select count(*) from public.studio_physical_reviews)<>1 then raise exception 'staff missing';end if;
 if exists(select 1 from storage.objects where bucket_id='studio-physical-private') then raise exception 'staff direct storage leak';end if;
 begin update public.studio_physical_works set name='bad';raise exception 'staff direct write';exception when insufficient_privilege then null;end;
 begin perform public.studio_physical_review('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000020',1);raise exception 'rpc spoof';exception when insufficient_privilege then null;end;
end $$;
reset role;
select 'PASS physical cloud security' as result;
