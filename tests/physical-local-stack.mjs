// Disposable local Supabase integration. No hosted credentials, no external API access.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash,randomUUID,randomBytes} from 'node:crypto';
import {createRequire} from 'node:module';
import sharp from 'sharp';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
import {original,regions} from '../cat-calibration-core.mjs';
const require=createRequire(import.meta.url),handler=require('../api/studio.js');
const state=JSON.parse(fs.readFileSync(process.env.CAT_LOCAL_STATUS,'utf8'));
const local='http://127.0.0.1:54321',fake='https://cat-local-fixture.supabase.co';
assert.equal(state.API_URL,local);
assert.match(state.DB_URL,/^postgresql:\/\/postgres:[^@]+@127\.0\.0\.1:54322\/postgres$/);
assert(state.ANON_KEY&&state.SERVICE_ROLE_KEY);
Object.assign(process.env,{SUPABASE_URL:fake,SUPABASE_ANON_KEY:state.ANON_KEY,SUPABASE_SERVICE_ROLE_KEY:state.SERVICE_ROLE_KEY,STUDIO_RATE_SECRET:randomBytes(32).toString('hex'),STUDIO_PHYSICAL_ENABLED:'1',STUDIO_PHYSICAL_UPLOAD_ENABLED:'1',STUDIO_PHYSICAL_CLEANUP_ENABLED:'1'});
const realFetch=globalThis.fetch;
globalThis.fetch=(input,opts={})=>{const u=new URL(input);assert.equal(u.origin,fake,'test forbids any nonlocal destination');assert(!u.username&&!u.password);return realFetch(local+u.pathname+u.search,{...opts,redirect:'error'})};
const uuid=v=>{assert.match(v,/^[0-9a-f-]{36}$/);return v};
const quote=v=>"'"+String(v).replaceAll("'","''")+"'";
function sql(q){return execFileSync('psql',[state.DB_URL,'-X','-qAt','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()}
async function request(path,{method='GET',token=state.SERVICE_ROLE_KEY,key=state.SERVICE_ROLE_KEY,body,raw=false,headers={}}={}){
 const r=await fetch(fake+path,{method,headers:{apikey:key,Authorization:'Bearer '+token,...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},...(body===undefined?{}:{body:raw?body:JSON.stringify(body)}),signal:AbortSignal.timeout(30000)});
 return r;
}
async function user(role){
 const email=role+'-'+randomUUID()+'@example.test',password=randomBytes(32).toString('hex');
 const r=await request('/auth/v1/admin/users',{method:'POST',body:{email,password,email_confirm:true}});
 assert.equal(r.status,200,'create local auth fixture');const id=uuid((await r.json()).id);
 if(role!=='nonmember')sql("insert into public.studio_members(user_id,role,active) values("+quote(id)+","+quote(role==='inactive'?'staff':role)+","+(role!=='inactive')+")");
 const session=await request('/auth/v1/token?grant_type=password',{method:'POST',token:state.ANON_KEY,key:state.ANON_KEY,body:{email,password}});
 assert.equal(session.status,200,'real Auth login');const token=(await session.json()).access_token;assert(token);
 return {id,token,email,password};
}
async function api(action,{method='GET',token,query={},body,status=200}={}){
 const out={code:0,headers:{},data:null,setHeader(k,v){this.headers[k]=v},status(v){this.code=v;return this},json(v){this.data=v;return this},send(v){this.data=v;return this}};
 await handler({method,query:{action,...query},headers:token?{authorization:'Bearer '+token}:{},body},out);
 if(Array.isArray(status))assert(status.includes(out.code),action+' unexpected status '+out.code);else assert.equal(out.code,status,action+' unexpected status '+out.code+(out.data?.error?' '+out.data.error:''));
 assert.equal(out.headers['Cache-Control'],'no-store');
 return Array.isArray(status)?{code:out.code,data:out.data}:out.data;
}
const ok=s=>console.log('PASS '+s),hash=b=>createHash('sha256').update(b).digest('hex');
const bucket='studio-physical-private';
async function main(){
 // Candidate upgrade applies only to the validated loopback DB; never to hosted projects.
 execFileSync('psql',[state.DB_URL,'-X','-q','-v','ON_ERROR_STOP=1','-f','supabase/studio_v142_physical_request_lock.sql'],{stdio:['ignore','pipe','pipe']});
 execFileSync('psql',[state.DB_URL,'-X','-q','-v','ON_ERROR_STOP=1','-f','supabase/studio_v143_physical_immutable_name.sql'],{stdio:['ignore','pipe','pipe']});
 execFileSync('psql',[state.DB_URL,'-X','-q','-v','ON_ERROR_STOP=1','-f','supabase/physical_postflight.sql'],{stdio:['ignore','pipe','pipe']});
 // Complete PHOTO migrations on the isolated loopback DB before exercising the API.
 for(const migration of ['studio_v149_display_photo_visibility.sql','studio_v150_display_photo_sources.sql','studio_v151_display_source_webp.sql','studio_v152_display_source_publish_guard.sql'])execFileSync('psql',[state.DB_URL,'-X','-q','-v','ON_ERROR_STOP=1','-f','supabase/'+migration],{stdio:['ignore','pipe','pipe']});
 let ready=false;for(let i=0;i<30;i++){const response=await request('/rest/v1/rpc/studio_display_photo_feed',{method:'POST',body:{}});if(response.ok){assert.deepEqual(await response.json(),{items:[],hiddenIds:[]});ready=true;break}await response.body?.cancel();await new Promise(r=>setTimeout(r,200));}assert(ready,'PHOTO migrations not visible through real REST');
 assert.equal(sql('select count(*) from public.studio_physical_works'),'0');
 const owner=await user('owner'),staff=await user('staff'),outsider=await user('nonmember'),inactive=await user('inactive');
 const login=await api('login',{method:'POST',body:{email:staff.email,password:staff.password}});assert.equal(login.role,'staff');assert(login.accessToken);
 await api('physical-list',{status:401});await api('physical-list',{token:outsider.token,status:403});await api('physical-list',{token:inactive.token,status:403});ok('real Auth login and member gates');
 const palette=[{id:'cream',name:'奶油白',hex:'#F3E9DA',enabled:true,code:'T01'},{id:'rust',name:'焦糖',hex:'#A36348',enabled:true,code:'T02'}],geometry=normalizeGeometry({}),version=randomUUID();
 sql('insert into public.studio_palette_versions(id,palette,geometry) values('+quote(version)+','+quote(JSON.stringify(palette))+'::jsonb,'+quote(JSON.stringify(geometry))+'::jsonb)');
 sql('insert into public.studio_config(singleton,active_version) values(true,'+quote(version)+')');
 const source=await sharp({create:{width:320,height:350,channels:3,background:'#b88d75'}}).jpeg().toBuffer(),normalized=await sharp(source).resize(256,280).png().toBuffer();
 const body={requestId:randomUUID(),name:'CI synthetic cat',sourceSha:hash(source),normalizedSha:hash(normalized),mime:'image/jpeg',sourceBytes:source.length,width:320,height:350,normalizedBytes:normalized.length};
 const reserve=await api('physical-reserve-upload',{method:'POST',token:staff.token,body});const id=uuid(reserve.reservationId);assert.equal(reserve.finalized,false);
 const retry=await api('physical-reserve-upload',{method:'POST',token:staff.token,body});assert.equal(retry.reservationId,id);const recovered=await api('physical-upload-status',{method:'POST',token:staff.token,body:{requestId:body.requestId}});assert.deepEqual(recovered.request,body);assert.equal(recovered.committed,false);await api('physical-upload-status',{method:'POST',token:owner.token,body:{requestId:body.requestId},status:404});
 const finalize=opts=>api('physical-finalize-upload',{method:'POST',token:staff.token,body:{reservationId:id},...opts});
 await finalize({status:409});ok('reservation replay and incomplete upload rejection');
 for(const [cap,bytes,mime] of [[reserve.source,source,'image/jpeg'],[reserve.normalized,normalized,'image/png']]){
  assert.equal(new URL(cap.url).origin,fake);
  const r=await fetch(cap.url,{method:'PUT',headers:{'Content-Type':mime,'x-upsert':'false'},body:bytes,signal:AbortSignal.timeout(20000)});
  assert(r.ok,'signed upload HTTP '+r.status);
 }
 const verified=await api('physical-verify-upload',{method:'POST',token:staff.token,body:{reservationId:id}});assert.equal(verified.decoded,true);assert.equal(verified.correspondenceVerified,true);assert.equal(verified.source.width,320);assert.equal(verified.normalized.width,256);ok('real signed upload and complete native decode');
 const completed=await finalize();assert.equal(completed.work.id,id);assert.equal(completed.work.display_no,20);assert.equal((await finalize()).work.id,id);
 assert.equal(sql('select count(*) from public.studio_physical_works'),'1');assert.equal((await api('physical-upload-status',{method:'POST',token:staff.token,body:{requestId:body.requestId}})).committed,true);ok('permanent original bytes, actor-scoped recovery and idempotent SQL commit');
 const pub=palette.map(({code,...p})=>p),item={id:'20',name:body.name,recipe:[]},rows=regions(item,original(item,pub),pub);
 const draft={workId:id,requestId:randomUUID(),expected:0,paletteVersion:version,photoSha:body.normalizedSha,rows};
 const rev=await api('physical-append',{method:'POST',token:staff.token,body:draft});assert.equal(rev.revision,1);assert.equal((await api('physical-append',{method:'POST',token:staff.token,body:draft})).revision,1);
 await api('physical-append',{method:'POST',token:staff.token,body:{...draft,requestId:randomUUID()},status:409});
 await api('physical-review',{method:'POST',token:staff.token,body:{workId:id,revision:1},status:403});await api('physical-review',{method:'POST',token:owner.token,body:{workId:id,revision:1}});
 const detail=await api('physical-work',{token:owner.token,query:{id}});assert.equal(detail.revisions.length,1);assert.equal(detail.reviews.length,1);ok('real REST revision, replay, conflict and owner review');
 for(const [kind,file,bytes] of [['original','original',source],['normalized','normalized.png',normalized]]){
  for(const token of [state.ANON_KEY,outsider.token,staff.token]){
   const denied=await request('/storage/v1/object/authenticated/'+bucket+'/'+id+'/'+file,{token,key:state.ANON_KEY});assert(!denied.ok,'direct private download unexpectedly allowed');await denied.body?.cancel();
  }
  const link=await api('physical-photo',{token:owner.token,query:{id,kind}});assert.equal(link.expiresIn,60);assert.equal(link.publicLegacy,false);const r=await fetch(link.url);assert(r.ok,'signed download HTTP '+r.status);assert.equal(hash(Buffer.from(await r.arrayBuffer())),hash(bytes));
 }
 const hidden=await request('/rest/v1/studio_physical_works?select=id',{token:outsider.token,key:state.ANON_KEY});assert.equal(hidden.status,200);assert.deepEqual(await hidden.json(),[]);ok('populated private storage isolation and signed downloads');
 const cleanup=(action,body,status=200,token=owner.token)=>api(action,{method:'POST',token,body,status});
 await cleanup('physical-cleanup-plan',{reservationId:id},409);
 await cleanup('physical-cleanup-plan',{reservationId:id},403,staff.token);
 // Test-only time shift in disposable local DB; no hosted rows or storage metadata touched.
 sql('update public.studio_physical_uploads set expires_at=now()-interval '+quote('25 hours')+' where id='+quote(id));
 const plan=await cleanup('physical-cleanup-plan',{reservationId:id});assert.equal(plan.committed,true);assert.deepEqual(plan.keys.sort(),['staging/'+id+'/normalized.png','staging/'+id+'/original']);
 await cleanup('physical-cleanup-confirm',{reservationId:id,confirm:true,fingerprint:'wrong'},409);
 const done=await cleanup('physical-cleanup-confirm',{reservationId:id,confirm:true,fingerprint:plan.fingerprint});assert.equal(done.deleted,true);
 assert.equal(sql('select count(*) from storage.objects where bucket_id='+quote(bucket)),'2');
 assert.equal((await finalize()).work.id,id);ok('owner cleanup protects committed files and retry after staging removal');
 // Separate expired uncommitted reservation: only its own staging is removed.
 const second=await sharp({create:{width:256,height:280,channels:4,background:'#8aa8ab'}}).png().toBuffer();
 const b={requestId:randomUUID(),name:'CI orphan',sourceSha:hash(second),normalizedSha:hash(second),mime:'image/png',sourceBytes:second.length,width:256,height:280,normalizedBytes:second.length};
 const rr=await api('physical-reserve-upload',{method:'POST',token:staff.token,body:b});const orphan=uuid(rr.reservationId);
 const put=await fetch(rr.source.url,{method:'PUT',headers:{'Content-Type':'image/png','x-upsert':'false'},body:second});assert(put.ok);
 sql('update public.studio_physical_uploads set expires_at=now()-interval '+quote('25 hours')+' where id='+quote(orphan));
 const op=await cleanup('physical-cleanup-plan',{reservationId:orphan});assert.equal(op.committed,false);assert.deepEqual(op.keys,['staging/'+orphan+'/original']);
 await cleanup('physical-cleanup-confirm',{reservationId:orphan,confirm:true,fingerprint:op.fingerprint});
 assert.equal(sql('select count(*) from storage.objects where bucket_id='+quote(bucket)),'2');assert.equal(sql('select count(*) from public.studio_physical_works'),'1');ok('orphan cleanup leaves committed work and bytes untouched');
 // A second synthetic metadata-only work is isolated to this disposable DB. Append does not read its storage.
 const id2=randomUUID(),sha2=hash(second);sql('insert into public.studio_physical_works(id,display_no,name,source_sha,normalized_sha,source_mime,source_bytes,source_width,source_height,normalized_bytes,source_key,normalized_key,created_by) values('+[quote(id2),'21',quote('CI race cat'),quote(sha2),quote(sha2),quote('image/png'),String(second.length),'256','280',String(second.length),quote(id2+'/original'),quote(id2+'/normalized.png'),quote(staff.id)].join(',')+')');
 const shared=randomUUID(),a={...draft,requestId:shared,expected:1},b2={...draft,workId:id2,requestId:shared,expected:0,photoSha:sha2},append=body=>api('physical-append',{method:'POST',token:staff.token,body,status:[200,409]});
 const outcomes=await Promise.all([append(a),append(b2)]);assert.deepEqual(outcomes.map(x=>x.code).sort(),[200,409]);assert.equal(sql('select count(*) from public.studio_physical_revisions where request_id='+quote(shared)),'1');const winner=outcomes[0].code===200?a:b2,loser=winner===a?b2:a;const same=await append(winner);assert.equal(same.code,200);assert.equal(same.data.work_id,winner.workId);assert.equal((await append(loser)).code,409);ok('real REST global UUID conflict and replay across two works');
 for(let n=0;n<2;n++)execFileSync('psql',[state.DB_URL,'-X','-q','-v','ON_ERROR_STOP=1','-f','supabase/studio_mvp_legacy_seed.sql'],{stdio:['ignore','pipe','pipe']});
 assert.equal(sql('select count(*) from public.studio_physical_works where legacy_id is not null'),'19');
 process.env.STUDIO_PHYSICAL_MVP_ENABLED='1';
 const legacy=await api('physical-list',{token:owner.token});assert.equal(legacy.works.length,19);assert(legacy.works.every(w=>w.legacy_id));
 await api('physical-list',{token:staff.token,status:403});await api('physical-work',{token:owner.token,query:{id},status:404});await api('physical-reserve-upload',{method:'POST',token:owner.token,body,status:503});await api('physical-cleanup-plan',{method:'POST',token:owner.token,body:{reservationId:id},status:503});
 const first=legacy.works[0],{inspirationCatalog}=await import('../cat-inspiration-v1.mjs'),item01=inspirationCatalog[0];
 assert.equal(first.name,item01.name);const photo=await api('physical-photo',{token:owner.token,query:{id:first.id,kind:'normalized'}});assert.equal(photo.url,'/inspiration-assets/cat-01.png');assert.equal(photo.publicLegacy,true);
 const rows01=regions(item01,original(item01,pub),pub),v1=await api('physical-append',{method:'POST',token:owner.token,body:{workId:first.id,requestId:randomUUID(),expected:0,paletteVersion:version,photoSha:first.normalized_sha,rows:rows01}});assert.equal(v1.revision,1);await api('physical-review',{method:'POST',token:owner.token,body:{workId:first.id,revision:1}});const read=await api('physical-revision',{token:owner.token,query:{id:first.id,revision:'1'}});assert.deepEqual(read.calibration,v1.calibration);ok('MVP owner-only 19 immutable legacy works and real cloud calibration');
 // Independent Auth session, not a reused token or local draft; all changes live only in the disposable DB.
 const secondSession=await request('/auth/v1/token?grant_type=password',{method:'POST',token:state.ANON_KEY,key:state.ANON_KEY,body:{email:owner.email,password:owner.password}});
 assert.equal(secondSession.status,200);const token2=(await secondSession.json()).access_token;assert(token2&&token2!==owner.token);
 const elsewhere=await api('physical-revision',{token:token2,query:{id:first.id,revision:'1'}});assert.deepEqual(elsewhere.calibration,v1.calibration);
 const changed=structuredClone(elsewhere.calibration.rows);assert(changed.length>0);changed[0].displayHex=changed[0].displayHex==='#A1B2C3'?'#B2C3D4':'#A1B2C3';
 const base={workId:first.id,paletteVersion:version,photoSha:first.normalized_sha};
 const v2=await api('physical-append',{method:'POST',token:token2,body:{...base,requestId:randomUUID(),expected:1,parent:1,rows:changed}});assert.equal(v2.revision,2);assert.equal(v2.calibration.rows[0].displayHex,changed[0].displayHex);
 const fromFirstSession=await api('physical-revision',{token:owner.token,query:{id:first.id,revision:'2'}});assert.deepEqual(fromFirstSession.calibration,v2.calibration);
 const restored=await api('physical-append',{method:'POST',token:token2,body:{...base,requestId:randomUUID(),expected:2,parent:1,rows:elsewhere.calibration.rows}});assert.equal(restored.revision,3);assert.equal(restored.parent_revision,1);assert.deepEqual(restored.calibration,v1.calibration);
 const historic=await api('physical-revision',{token:owner.token,query:{id:first.id,revision:'1'}});assert.deepEqual(historic.calibration,v1.calibration);
 const middle=await api('physical-revision',{token:owner.token,query:{id:first.id,revision:'2'}});assert.deepEqual(middle.calibration,v2.calibration);
 const current=await api('physical-revision',{token:owner.token,query:{id:first.id,revision:'3'}});assert.deepEqual(current.calibration,v1.calibration);
 const history=await api('physical-work',{token:owner.token,query:{id:first.id}});assert.deepEqual(history.revisions.map(x=>x.revision),[3,2,1]);assert.equal(history.reviews.length,1);assert.equal(history.reviews[0].revision,1);
 ok('MVP independent real Auth sessions read saved versions and restore v1 as v3 without modifying history');
 // Publication candidate: installation must not publish existing reviewed works.
 const rawFeed=await request('/rest/v1/rpc/studio_physical_public_feed',{method:'POST',body:{}});if(!rawFeed.ok){const e=await rawFeed.json();throw Error('publication RPC '+rawFeed.status+' '+String(e.code)+' '+String(e.message).slice(0,200))}assert.equal((await rawFeed.json()).items.length,0);
 assert.equal((await api('calibrated-inspiration')).items.length,0);assert.equal((await api('physical-publication-status',{token:owner.token})).configured,false);process.env.STUDIO_PHYSICAL_PUBLICATION_ENABLED='1';
 const feed=()=>api('calibrated-inspiration'),stat=()=>api('physical-publication-status',{token:owner.token}),publish=(items,mode='publish',status=200,token=owner.token)=>api('physical-publish',{method:'POST',token,body:{mode,items},status});
 assert.equal((await feed()).items.length,0);assert.equal((await stat()).works.length,19);await api('physical-publication-status',{token:staff.token,status:403});await api('physical-publication-status',{status:401});await publish([{workId:first.id,revision:3,expected:0}],'publish',400);await publish([{workId:first.id,revision:1,expected:0}],'publish',409);
 await api('physical-review',{method:'POST',token:owner.token,body:{workId:first.id,revision:3}});await publish([{workId:first.id,revision:3,expected:0}],'publish',403,staff.token);
 const secondWork=legacy.works[1];const rows02=regions(inspirationCatalog[1],original(inspirationCatalog[1],pub),pub);const b02={workId:secondWork.id,requestId:randomUUID(),expected:0,paletteVersion:version,photoSha:secondWork.normalized_sha,rows:rows02};await api('physical-append',{method:'POST',token:owner.token,body:b02});
 const pair=[{workId:first.id,revision:3,expected:0},{workId:secondWork.id,revision:1,expected:0}];await publish(pair,'publish',400);assert.equal((await feed()).items.length,0);await api('physical-review',{method:'POST',token:owner.token,body:{workId:secondWork.id,revision:1}});await publish(pair);let f=await feed();assert.equal(f.items.length,2);assert.deepEqual(f.items[0].state,restored.calibration.productionDesign);assert.deepEqual(Object.keys(f.items[0]).sort(),['displayHex','id','revision','state']);assert.equal(f.items[0].displayHex.length,f.items[0].state.drawing.length+1);assert.equal(f.paletteVersion,version);await publish(pair,'publish',409);assert.equal(sql('select count(*) from public.studio_physical_publications'),'2');
 const v4=await api('physical-append',{method:'POST',token:owner.token,body:{...base,requestId:randomUUID(),expected:3,parent:3,rows:changed}});assert.equal(v4.revision,4);assert.equal((await feed()).items[0].revision,3);await api('physical-review',{method:'POST',token:owner.token,body:{workId:first.id,revision:4}});await publish([{workId:first.id,revision:4,expected:1}]);assert.equal((await feed()).items[0].revision,4);await publish([{workId:first.id,revision:3,expected:2}],'rollback');assert.equal((await feed()).items[0].revision,3);await publish([{workId:first.id,revision:0,expected:3}],'rollback');assert.equal((await feed()).items.length,1);assert.equal(sql('select count(*) from public.studio_physical_revisions where work_id='+quote(first.id)),'4');
 for(const token of [state.ANON_KEY,owner.token,staff.token]){const raw=await request('/rest/v1/studio_physical_publications?select=*',{token,key:state.ANON_KEY});assert(!raw.ok);const rpc=await request('/rest/v1/rpc/studio_physical_public_feed',{method:'POST',token,key:state.ANON_KEY,body:{}});assert(!rpc.ok)}
 ok('CAL-PUB owner reviewed latest atomic batch, public projection, version isolation, rollback, ACL');
 process.env.STUDIO_PALETTE_ADJUST_ENABLED='1';const config=await api('palette-adjust-config',{token:owner.token});assert.equal(config.version,version);await api('palette-adjust-config',{token:staff.token,status:403});
 const editColor={expected:version,changes:{cream:'#E4D9CA'}};await api('palette-adjust-publish',{method:'POST',token:staff.token,body:editColor,status:403});await api('palette-adjust-publish',{method:'POST',token:owner.token,body:{expected:version,changes:{invented:'#000000'}},status:400});
 const oldPublic=await feed();const adjusted=await api('palette-adjust-publish',{method:'POST',token:owner.token,body:editColor});assert.notEqual(adjusted.version,version);const newPublic=await feed();assert.equal(newPublic.paletteVersion,adjusted.version);assert.deepEqual(newPublic.items,oldPublic.items);const currentPalette=await api('palette');assert.equal(currentPalette.palette.find(p=>p.id==='cream').hex,'#E4D9CA');assert.deepEqual(currentPalette.geometry,geometry);
 const after=await stat();assert.equal(after.works.find(w=>w.workId===secondWork.id).visible,true);assert.equal(after.works.find(w=>w.workId===first.id).compatible,true);
 await api('palette-adjust-publish',{method:'POST',token:owner.token,body:editColor,status:409});assert.deepEqual((await api('physical-revision',{token:owner.token,query:{id:first.id,revision:'1'}})).calibration,v1.calibration);
 const config2=await api('palette-adjust-config',{token:owner.token});assert.equal(config2.palette.find(p=>p.id==='cream').code,'T01');assert.equal(config2.palette.find(p=>p.id==='cream').name,'奶油白');
 await publish([{workId:first.id,revision:4,expected:4}]);assert.equal((await feed()).items.length,2);const raw=await request('/rest/v1/rpc/studio_publish_color_adjustment',{method:'POST',token:owner.token,key:state.ANON_KEY,body:{p_actor:owner.id,p_expected:adjusted.version,p_changes:{cream:'#111111'}}});assert(!raw.ok);ok('CAL-COLOR hex-only owner CAS, published gallery preserved, historic calibration immutable');
 const prev=await api('palette-adjust-config',{token:owner.token}),beforeFeed=await feed(),usedIds=new Set(Object.keys(prev.used));assert(usedIds.size>0);const usedId=[...usedIds][0],newPigment={id:'p_new_test',name:'新色',code:'NEW01',hex:'#ABCDEF',enabled:true},manage=(palette,expected=prev.version,token=owner.token,status=200)=>api('palette-manage-publish',{method:'POST',token,body:{expected,palette},status});
 await manage([...prev.palette,newPigment],prev.version,staff.token,403);await manage(prev.palette.map(p=>({...p,enabled:false})),prev.version,owner.token,400);
 await manage(prev.palette.map(p=>p.id===usedId?{...p,enabled:false}:p),prev.version,owner.token,409);await manage(prev.palette.filter(p=>p.id!==usedId),prev.version,owner.token,409);
 const added=await manage([...prev.palette,newPigment]);assert.notEqual(added.version,prev.version);assert.deepEqual((await feed()).items,beforeFeed.items);assert((await api('palette')).palette.some(p=>p.id===newPigment.id));await manage([...prev.palette,newPigment],prev.version,owner.token,409);
 const next=await api('palette-adjust-config',{token:owner.token});const disabled=await manage(next.palette.map(p=>p.id===newPigment.id?{...p,enabled:false}:p),next.version);assert(!(await api('palette')).palette.some(p=>p.id===newPigment.id));assert((await api('palette-adjust-config',{token:owner.token})).palette.some(p=>p.id===newPigment.id&&p.enabled===false));assert.deepEqual((await feed()).items,beforeFeed.items);
 const off=await api('palette-adjust-config',{token:owner.token});const enabled=await manage(off.palette.map(p=>p.id===newPigment.id?{...p,enabled:true}:p),disabled.version);assert((await api('palette')).palette.some(p=>p.id===newPigment.id));const on=await api('palette-adjust-config',{token:owner.token});await manage(on.palette.filter(p=>p.id!==newPigment.id),enabled.version);assert(!(await api('palette-adjust-config',{token:owner.token})).palette.some(p=>p.id===newPigment.id));assert.deepEqual((await feed()).items,beforeFeed.items);assert.equal(sql('select count(*) from public.studio_palette_versions where id='+quote(added.version)+' and palette @> '+quote(JSON.stringify([newPigment]))+'::jsonb'),'1');
 const direct=await request('/rest/v1/rpc/studio_manage_palette',{method:'POST',token:owner.token,key:state.ANON_KEY,body:{p_actor:owner.id,p_expected:enabled.version,p_palette:prev.palette}});assert(!direct.ok);ok('CAL-PALETTE add disable reenable remove, live-use protection, stale CAS and immutable history');
 const visStat=await stat(),liveBefore=await feed(),firstVis=visStat.works.find(x=>x.id===liveBefore.items[0].id),secondVis=visStat.works.find(x=>x.id===liveBefore.items[1].id),visibility=(items,token=owner.token,status=200)=>api('physical-visibility',{method:'POST',token,body:{items},status});
 assert.equal(firstVis.enabled,true);assert.deepEqual(liveBefore.hiddenIds,[]);const offItems=[firstVis,secondVis].map(x=>({workId:x.workId,expected:x.visibilityEvent,enabled:false}));await visibility(offItems,staff.token,403);await visibility([{...offItems[0],expected:99},offItems[1]],owner.token,409);assert.equal((await feed()).items.length,2);
 await visibility(offItems);const hiddenFeed=await feed();assert.deepEqual(hiddenFeed.items,[]);assert.deepEqual(hiddenFeed.hiddenIds,[firstVis.id,secondVis.id]);const hs=await stat();assert.equal(hs.works.find(x=>x.id===firstVis.id).published,firstVis.published);assert.equal(hs.works.find(x=>x.id===firstVis.id).enabled,false);assert.deepEqual((await api('palette-adjust-config',{token:owner.token})).used,{});
 const latestConfig=await api('palette-adjust-config',{token:owner.token}),usedColor=liveBefore.items[0].state.cols[0],disableColor=latestConfig.palette.map(p=>p.id===usedColor?{...p,enabled:false}:p);const paletteOff=await manage(disableColor,latestConfig.version);
 await visibility([{workId:firstVis.workId,expected:1,enabled:true}],owner.token,409);assert.deepEqual((await feed()).hiddenIds,hiddenFeed.hiddenIds);
 await manage(latestConfig.palette,paletteOff.version);await visibility(offItems.map(x=>({...x,expected:1,enabled:true})));assert.deepEqual((await feed()).items,liveBefore.items);assert.deepEqual((await feed()).hiddenIds,[]);
 const visDirect=await request('/rest/v1/rpc/studio_inspiration_set_visibility',{method:'POST',token:owner.token,key:state.ANON_KEY,body:{p_actor:owner.id,p_items:offItems}});assert(!visDirect.ok);ok('CAL-VISIBILITY batch hide, palette release, incompatible reenable blocked, restore same revision and ACL');
 process.env.STUDIO_DISPLAY_PHOTOS_ENABLED='1';
 const photoStatus=()=>api('display-photo-status',{token:owner.token}),photoCatalog=()=>api('display-photo-catalog'),stage=(id,png,token=owner.token,status=200)=>api('display-photo-stage',{method:'POST',token,body:{id,png},status}),photoPublish=(items,token=owner.token,status=200)=>api('display-photo-publish',{method:'POST',token,body:{items},status});
 const blank=Buffer.alloc(256*280*4);for(let y=35;y<230;y++)for(let x=25;x<230;x++){const k=(y*256+x)*4;blank[k]=155;blank[k+1]=110;blank[k+2]=85;blank[k+3]=255;}const photoA=(await sharp(blank,{raw:{width:256,height:280,channels:4}}).png().toBuffer()).toString('base64');blank[4*(100*256+100)]=200;const photoB=(await sharp(blank,{raw:{width:256,height:280,channels:4}}).png().toBuffer()).toString('base64');
 const beforePhotos=await photoStatus(),beforeFeedPhotos=await feed();assert.equal(beforePhotos.works.length,19);assert.deepEqual((await photoCatalog()).items,[]);await api('display-photo-status',{status:401});await api('display-photo-status',{token:staff.token,status:403});await stage('01',photoA,staff.token,403);await stage('01','not-a-png',owner.token,400);const one=await stage('01',photoA),two=await stage('02',photoB);assert.equal((await stage('01',photoA)).revision,one.revision);assert.deepEqual((await photoCatalog()).items,[]);await api('display-photo',{query:{id:'01',revision:one.revision},status:404});const preview=await api('display-photo-preview',{token:owner.token,query:{id:'01',revision:one.revision}});assert.equal(createHash('sha256').update(Buffer.from(preview.png,'base64')).digest('hex'),one.sha256);
 const firstBatch=[{id:'01',revision:one.revision,expected:0},{id:'02',revision:two.revision,expected:0}];
 await photoPublish(firstBatch,owner.token,409);assert.deepEqual((await photoCatalog()).items,[]);
 const reserveSource=(body,token=owner.token,status=200)=>api('display-photo-source-reserve',{method:'POST',token,body,status});
 const finishSource=(body,token=owner.token,status=200)=>api('display-photo-source-finalize',{method:'POST',token,body,status});
 const archive=async(id,revision,bytes,mime,width,height)=>{
  const body={id,revision,sha256:hash(bytes),bytes:bytes.length,mime,width,height};
  await reserveSource(body,staff.token,403);const res=await reserveSource(body);assert.equal(res.source.verified,false);assert.equal(res.source.sha256,body.sha256);assert.equal(new URL(res.upload.url).origin,fake);
  await finishSource({id,revision,sha256:body.sha256},owner.token,409);
  await api('display-photo-source-download',{token:owner.token,query:{id,revision:String(revision)},status:409});
  const put=await fetch(res.upload.url,{method:'PUT',headers:{'Content-Type':mime,'x-upsert':'false'},body:bytes});assert(put.ok,'display signed upload HTTP '+put.status);await put.body?.cancel();
  const verified=await finishSource({id,revision,sha256:body.sha256});assert.equal(verified.source.verified,true);assert.equal((await finishSource({id,revision,sha256:body.sha256})).source.sha256,body.sha256);assert.equal((await reserveSource(body)).upload,null);
  await reserveSource({...body,sha256:'f'.repeat(64)},owner.token,409);
  const download=await api('display-photo-source-download',{token:owner.token,query:{id,revision:String(revision)}});const response=await fetch(download.download.url);assert(response.ok);assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);
  for(const token of [state.ANON_KEY,staff.token,outsider.token,owner.token]){const denied=await request('/storage/v1/object/authenticated/'+bucket+'/'+download.download.key,{token,key:state.ANON_KEY});assert(!denied.ok,'archive accessible without signed capability');await denied.body?.cancel();}
  await api('display-photo-source-download',{token:staff.token,query:{id,revision:String(revision)},status:403});return body;
 };
 const highA=await sharp(Buffer.from(photoA,'base64')).resize(512,560).png().toBuffer(),highB=await sharp(Buffer.from(photoB,'base64')).resize(512,560).webp({lossless:true}).toBuffer();
 await archive('01',one.revision,highA,'image/png',512,560);await photoPublish(firstBatch,owner.token,409);assert.deepEqual((await photoCatalog()).items,[]);
 await archive('02',two.revision,highB,'image/webp',512,560);
 assert.equal((await photoStatus()).works.find(w=>w.id==='01').versions[0].source.verified,true);
 ok('PHOTO-06 real PNG/WebP signed upload, complete decode, exact original download, immutable archive and atomic publish guard');
 const rawConflict=await request('/rest/v1/rpc/studio_display_photo_publish',{method:'POST',body:{p_actor:owner.id,p_items:[{id:'01',revision:one.revision,expected:0},{id:'02',revision:two.revision,expected:99}]}});const rawError=await rawConflict.json();assert.equal(rawError.message,'physical_version_conflict','disposable SQL diagnostic '+JSON.stringify(rawError)); await photoPublish([{id:'01',revision:one.revision,expected:0},{id:'02',revision:two.revision,expected:99}],owner.token,409);assert.deepEqual((await photoCatalog()).items,[]);await photoPublish([{id:'01',revision:one.revision,expected:0},{id:'02',revision:two.revision,expected:0}]);assert.equal((await photoCatalog()).items.length,2);const publicPNG=await api('display-photo',{query:{id:'01',revision:one.revision}});assert.equal(createHash('sha256').update(publicPNG).digest('hex'),one.sha256);
 const photoVis=(await stat()).works.find(w=>w.id==='01');await visibility([{workId:photoVis.workId,expected:photoVis.visibilityEvent,enabled:false}]);assert(!(await photoCatalog()).items.some(x=>x.id==='01'));await api('display-photo',{query:{id:'01',revision:one.revision},status:404});await visibility([{workId:photoVis.workId,expected:photoVis.visibilityEvent+1,enabled:true}]);assert.equal((await photoCatalog()).items.length,2);
 const photoToggle=(id,expected,enabled,token=owner.token,status=200)=>api('display-photo-visibility',{method:'POST',token,body:{id,expected,enabled},status});
 await photoToggle('01',1,false,staff.token,403);await photoToggle('01',99,false,owner.token,409);await photoToggle('01',1,false);assert.deepEqual((await photoCatalog()).hiddenIds,['01']);assert(!(await photoCatalog()).items.some(x=>x.id==='01'));assert.deepEqual(await feed(),beforeFeedPhotos);await api('display-photo',{query:{id:'01',revision:one.revision},status:404});await photoToggle('01',2,true);assert.deepEqual((await photoCatalog()).hiddenIds,[]);assert.equal((await photoCatalog()).items.length,2);
 const replacement=await stage('01',photoB);await archive('01',replacement.revision,highB,'image/webp',512,560);await photoPublish([{id:'01',revision:replacement.revision,expected:3}]);await api('display-photo',{query:{id:'01',revision:one.revision},status:404});await photoPublish([{id:'01',revision:one.revision,expected:4}]);assert.equal((await photoCatalog()).items.find(x=>x.id==='01').revision,one.revision);await photoPublish([{id:'01',revision:0,expected:5}]);assert(!(await photoCatalog()).items.some(x=>x.id==='01'));assert.deepEqual((await feed()),beforeFeedPhotos);assert.equal((await photoStatus()).works.find(w=>w.id==='01').versions.length,2);
 const directPhoto=await request('/rest/v1/studio_inspiration_display_photos?select=revision',{token:owner.token,key:state.ANON_KEY});assert(!directPhoto.ok);ok('CAL-PHOTO staged private PNG, atomic batch, owner ACL, visibility, immutable history and restore');
}
try{await main()}catch(e){console.error('Local integration failed:',e instanceof Error?e.message:'unknown error');process.exitCode=1}
