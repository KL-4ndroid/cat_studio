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
 begin update public.studio_physical_works set name='changed';raise exception 'work name mutable';exception when insufficient_privilege then null;end;
 begin update public.studio_physical_revisions set calibration='{}';raise exception 'revision mutable';exception when insufficient_privilege then null;end;
 begin delete from public.studio_physical_works;raise exception 'delete allowed';exception when insufficient_privilege then null;end;
end $$;
select public.studio_physical_review('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000020',1);
-- Reserve without creating a public or internal work.
select public.studio_physical_reserve_upload('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000040','new',repeat('d',64),repeat('e',64),'image/png',500,100,200,300);
select public.studio_physical_reserve_upload('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000040','new',repeat('d',64),repeat('e',64),'image/png',500,100,200,300);
do $$begin
 if (select count(*) from public.studio_physical_uploads)<>1 or (select count(*) from public.studio_physical_works)<>1 then raise exception 'reserve created work or duplicate';end if;
 begin perform public.studio_physical_reserve_upload('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000040','new',repeat('d',64),repeat('e',64),'image/png',500,100,200,300);raise exception 'other actor resumed';exception when raise_exception then if sqlerrm<>'physical_request_conflict' then raise;end if;end;
 begin perform public.studio_physical_reserve_upload('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000041','dup',repeat('f',64),repeat('d',64),'image/png',500,100,200,300);raise exception 'cross hash duplicate';exception when raise_exception then if sqlerrm<>'physical_photo_conflict' then raise;end if;end;
 begin perform public.studio_physical_reserve_upload('00000000-0000-0000-0000-000000000003','00000000-0000-0000-0000-000000000041','inactive',repeat('f',64),repeat('1',64),'image/png',500,100,200,300);raise exception 'inactive reserved';exception when raise_exception then if sqlerrm<>'forbidden' then raise;end if;end;
 begin perform public.studio_physical_reserve_upload('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000041','too big',repeat('f',64),repeat('1',64),'image/png',12582913,100,200,300);raise exception 'oversize reserved';exception when raise_exception then if sqlerrm<>'physical_invalid_upload' then raise;end if;end;
end $$;
-- Commit must never create a work without both immutable final keys. Fixture objects are not real image bytes.
do $$declare rid uuid;begin
 select id into rid from public.studio_physical_uploads where request_id='00000000-0000-0000-0000-000000000040';
 begin perform public.studio_physical_commit_upload('00000000-0000-0000-0000-000000000002',rid,repeat('d',64),repeat('e',64));raise exception 'incomplete upload committed';exception when raise_exception then if sqlerrm<>'physical_upload_incomplete' then raise;end if;end;
 insert into storage.objects(bucket_id,name) values('studio-physical-private',rid::text||'/original'),('studio-physical-private',rid::text||'/normalized.png');
 begin perform public.studio_physical_commit_upload('00000000-0000-0000-0000-000000000001',rid,repeat('d',64),repeat('e',64));raise exception 'wrong actor committed';exception when raise_exception then if sqlerrm<>'forbidden' then raise;end if;end;
 begin perform public.studio_physical_commit_upload('00000000-0000-0000-0000-000000000002',rid,repeat('f',64),repeat('e',64));raise exception 'wrong hash committed';exception when raise_exception then if sqlerrm<>'physical_photo_conflict' then raise;end if;end;
 perform public.studio_physical_commit_upload('00000000-0000-0000-0000-000000000002',rid,repeat('d',64),repeat('e',64));
 perform public.studio_physical_commit_upload('00000000-0000-0000-0000-000000000002',rid,repeat('d',64),repeat('e',64));
 if (select count(*) from public.studio_physical_works)<>2 or not exists(select 1 from public.studio_physical_works where id=rid and display_no=20 and source_key=rid::text||'/original') then raise exception 'commit idempotency or numbering failed';end if;
end $$;
reset role;
-- Expired reservation fixture: committed work's final paths must never be listed.
update public.studio_physical_uploads set expires_at=now()-interval '25 hours' where request_id='00000000-0000-0000-0000-000000000040';
insert into storage.objects(bucket_id,name) select 'studio-physical-private','staging/'||id::text||'/original' from public.studio_physical_uploads where request_id='00000000-0000-0000-0000-000000000040';
insert into public.studio_physical_uploads(id,request_id,actor,name,source_sha,normalized_sha,source_mime,source_bytes,source_width,source_height,normalized_bytes,expires_at)
values ('00000000-0000-0000-0000-000000000050','00000000-0000-0000-0000-000000000051','00000000-0000-0000-0000-000000000002','expired',repeat('1',64),repeat('2',64),'image/png',500,100,200,300,now()-interval '25 hours'),
('00000000-0000-0000-0000-000000000052','00000000-0000-0000-0000-000000000053','00000000-0000-0000-0000-000000000002','live',repeat('3',64),repeat('4',64),'image/png',500,100,200,300,now()+interval '2 hours');
insert into storage.objects(bucket_id,name) values('studio-physical-private','00000000-0000-0000-0000-000000000050/original'),('studio-physical-private','staging/00000000-0000-0000-0000-000000000050/normalized.png'),('studio-physical-private','00000000-0000-0000-0000-000000000050/unrelated');
set role service_role;
do $$declare rid uuid;p jsonb;begin
 select id into rid from public.studio_physical_uploads where request_id='00000000-0000-0000-0000-000000000040';
 p:=public.studio_physical_cleanup_plan('00000000-0000-0000-0000-000000000001',rid);
 if p->'committed'<>'true'::jsonb or p->'keys'<>jsonb_build_array('staging/'||rid::text||'/original') then raise exception 'committed paths not protected';end if;
 p:=public.studio_physical_cleanup_plan('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000050');
 if p->'committed'<>'false'::jsonb or jsonb_array_length(p->'keys')<>2 or (p->'keys') ? '00000000-0000-0000-0000-000000000050/unrelated' then raise exception 'orphan plan invalid';end if;
 begin perform public.studio_physical_cleanup_plan('00000000-0000-0000-0000-000000000002',rid);raise exception 'staff cleanup allowed';exception when raise_exception then if sqlerrm<>'forbidden' then raise;end if;end;
 begin perform public.studio_physical_cleanup_plan('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000052');raise exception 'live cleanup allowed';exception when raise_exception then if sqlerrm<>'physical_cleanup_not_ready' then raise;end if;end;
 begin perform public.studio_physical_commit_upload('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000050',repeat('1',64),repeat('2',64));raise exception 'expired commit allowed';exception when raise_exception then if sqlerrm<>'physical_upload_expired' then raise;end if;end;
end $$;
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
 if (select count(*) from public.studio_physical_works)<>2 or (select count(*) from public.studio_physical_revisions)<>1 or (select count(*) from public.studio_physical_reviews)<>1 then raise exception 'staff missing';end if;
 if exists(select 1 from storage.objects where bucket_id='studio-physical-private') then raise exception 'staff direct storage leak';end if;
 begin perform count(*) from public.studio_physical_uploads;raise exception 'staff reservation leak';exception when insufficient_privilege then null;end;
 begin perform public.studio_physical_reserve_upload('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000041','spoof',repeat('f',64),repeat('1',64),'image/png',500,100,200,300);raise exception 'staff reservation rpc spoof';exception when insufficient_privilege then null;end;
 begin perform public.studio_physical_commit_upload('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000040',repeat('d',64),repeat('e',64));raise exception 'staff commit rpc spoof';exception when insufficient_privilege then null;end;
 begin perform public.studio_physical_cleanup_plan('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000050');raise exception 'direct cleanup rpc allowed';exception when insufficient_privilege then null;end;
 begin update public.studio_physical_works set name='bad';raise exception 'staff direct write';exception when insufficient_privilege then null;end;
 begin perform public.studio_physical_review('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000020',1);raise exception 'rpc spoof';exception when insufficient_privilege then null;end;
end $$;
reset role;
select 'PASS physical cloud security' as result;
