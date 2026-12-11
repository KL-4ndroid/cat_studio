// Real loopback-only Supabase REST / Auth / Storage / transaction fixtures.
// No hosted calls, no real customer data, no public API enabled.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import sharp from 'sharp';
import {credentialHash,validateSubmission,CONSENT_VERSION} from '../cat-gallery-contract.mjs';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
const cfg=JSON.parse(fs.readFileSync(process.env.CAT_LOCAL_STATUS,'utf8'));
assert.equal(cfg.API_URL,'http://127.0.0.1:54321');
assert.match(cfg.DB_URL,/^postgresql:\/\/postgres:[^@]+@127\.0\.0\.1:54322\/postgres$/);
const hash=b=>createHash('sha256').update(b).digest('hex'),secret=randomBytes(32),token=randomBytes(32).toString('base64url');
const quote=v=>"'"+String(v).replaceAll("'","''")+"'";
const sql=q=>execFileSync('psql',[cfg.DB_URL,'-X','-qAt','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
async function call(path,{method='GET',key=cfg.SERVICE_ROLE_KEY,token=key,body,raw=false,headers={}}={}){return fetch(cfg.API_URL+path,{method,headers:{apikey:key,Authorization:'Bearer '+token,...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},...(body===undefined?{}:{body:raw?body:JSON.stringify(body)}),redirect:'error',signal:AbortSignal.timeout(30000)});}
async function rpc(name,body,{error,token,key}={}){const r=await call('/rest/v1/rpc/gallery_'+name,{method:'POST',body,token,key});const v=await r.json();if(error){assert(!r.ok,name+' unexpectedly succeeded');if(typeof error==='string')assert.equal(v.message,error);return v;}assert(r.ok,name+' HTTP '+r.status+' '+(v?.message||''));return v;}
async function user(role){const email=role+'-'+randomUUID()+'@example.test',password=randomBytes(24).toString('hex');let r=await call('/auth/v1/admin/users',{method:'POST',body:{email,password,email_confirm:true}});assert(r.ok);const id=(await r.json()).id;if(role!=='outsider')sql('insert into public.studio_members(user_id,role,active) values('+quote(id)+','+quote(role==='inactive'?'owner':role)+','+(role!=='inactive')+')');r=await call('/auth/v1/token?grant_type=password',{method:'POST',key:cfg.ANON_KEY,body:{email,password}});assert(r.ok);return {id,token:(await r.json()).access_token};}
const id=randomUUID(),other=randomUUID(),management=credentialHash(id,token,secret),wrong=credentialHash(id,randomBytes(32).toString('base64url'),secret),bucket=hash(randomBytes(32));
const ear={mode:1,cols:['cream','cream','cream'],zones:Object.fromEntries(['leftEar','rightEar','leftForehead','rightForehead','centerForehead','leftCheek','rightCheek','muzzle'].map(k=>[k,0])),join:'meet',finish:'solid',muzzle:0,stripe:0,unpaintedBase:true,drawing:[]};
const design={format:'MILUBANBAN-CAT-DESIGN-V4',version:4,revision:'5.0.1',same:true,left:ear,right:ear,geometry:normalizeGeometry({}),palette:[{id:'cream',name:'奶油白',hex:'#E9D9C8',enabled:true,code:'PRIVATE'}]};
const sub=(story='')=>validateSubmission({requestId:randomUUID(),design,title:'合成作品',story,consent:{version:CONSENT_VERSION,public:true,remix:true},render:{renderer:'catlab-2d-v1',pigment:'natural',pearls:true}});
const fields=s=>({p_request:s.requestId,p_content:s.content,p_content_hash:s.contentHash,p_design_hash:s.content.designHash});
const ok=s=>console.log('PASS '+s);
async function main(){
 // Exact schema catalog gate, evaluated only in the disposable local stack.
 const auditPath=new URL('../supabase/gallery_release_preflight.sql',import.meta.url);
 const auditSource=fs.readFileSync(auditPath,'utf8');
 const catalog=JSON.parse(sql(auditSource));
 assert.equal(catalog.ok,true,JSON.stringify(catalog.checks.filter(c=>!c.pass)));
 assert.equal(catalog.checks.length,12);
 // Prove a browser-role column grant is detected, then roll back the synthetic drift.
 const drift=JSON.parse(sql('begin; grant select(management_hash) on public.gallery_works to anon; '+auditSource+' rollback;'));
 assert.equal(drift.ok,false);assert.equal(drift.checks.find(c=>c.id==='browser_table_and_column_denial').pass,false);
 assert.equal(JSON.parse(sql(auditSource)).ok,true);
 ok('GAL-07c exact catalog audit, private RLS/storage and RPC grants; synthetic permission drift rejected and rolled back');
 let ready=false;for(let i=0;i<40;i++){const r=await call('/rest/v1/rpc/gallery_public_detail',{method:'POST',body:{p_id:id}});if(r.ok){assert.equal(await r.json(),null);ready=true;break;}await r.body?.cancel();await new Promise(r=>setTimeout(r,200));}assert(ready,'REST schema unavailable');
 const owner=await user('owner'),staff=await user('staff'),inactive=await user('inactive'),outsider=await user('outsider');
 const cloudRollback=sql(fs.readFileSync(new URL('./gallery-cloud-rollback.sql',import.meta.url),'utf8'));
 assert.match(cloudRollback,/PASS cloud SQL synthetic/);
 assert.equal(sql('select count(*) from public.gallery_works'),'0');
 assert.equal(sql('select count(*) from public.gallery_rate'),'0');
 ok('exact cloud rollback probe rehearsed with synthetic local owner and no residual data');
 const first=sub(),args={p_id:id,p_management_hash:management,p_bucket:bucket,...fields(first)};
 const [x,y]=await Promise.all([rpc('submit',args),rpc('submit',args)]);assert.deepEqual(x,y);assert.equal(x.revision,1);assert.equal(sql('select count(*) from public.gallery_works'),'1');await rpc('submit',{...args,p_management_hash:wrong},{error:'not_found'});await rpc('submit',{...args,p_content_hash:'0'.repeat(64)},{error:'request_conflict'});await rpc('submit',{...args,p_id:other},{error:'not_found'});ok('concurrent replay, scoped credential, request conflict');
 const detail=()=>rpc('public_detail',{p_id:id});
 assert.equal(await detail(),null);
 const move=(action,seq,revision=1,actor=null,mg=management,enabled=null)=>({p_id:id,p_expected:seq,p_action:action,p_revision:revision,p_actor:actor,p_management_hash:mg,p_enabled:enabled});
 for(const u of [staff,inactive,outsider])await rpc('transition',move('approve',1,1,u.id),{error:'forbidden'});
 for(const u of [owner,staff,inactive,outsider]){const creds={token:u.token,key:cfg.ANON_KEY};await rpc('public_detail',{p_id:id},{...creds,error:true});await rpc('transition',move('approve',1,1,u.id),{...creds,error:true});const r=await call('/rest/v1/gallery_revisions?select=*',creds);assert(!r.ok);}
 await rpc('public_detail',{p_id:id},{key:cfg.ANON_KEY,error:true});
 assert.equal(sql("select count(*) from pg_class where relnamespace='public'::regnamespace and relname in ('gallery_works','gallery_revisions','gallery_events','gallery_design_proofs','gallery_rate') and relrowsecurity"),'5');
 assert.equal(sql("select count(*) from pg_proc where pronamespace='public'::regnamespace and proname in ('gallery_submit','gallery_revise','gallery_transition','gallery_public_detail') and prosecdef"),'0');
 ok('real Auth membership, browser RPC/table deny, RLS and invoker');
 await rpc('transition',move('publish',1,1,owner.id),{error:'invalid_transition'});
 await rpc('transition',move('approve',1,1,owner.id));assert.equal(await detail(),null);
 await rpc('transition',move('publish',2,1,owner.id),{error:'unverified_design'});
 const png=await sharp({create:{width:64,height:64,channels:3,background:'#e9d9c8'}}).webp({quality:90}).toBuffer(),sha=hash(png),key=id+'/'+sha+'.webp';
 const uploaded=await call('/storage/v1/object/gallery-private/'+key,{method:'POST',body:png,raw:true,headers:{'Content-Type':'image/webp','x-upsert':'false'}});assert(uploaded.ok,'fixture media upload '+uploaded.status);
 const read=await call('/storage/v1/object/authenticated/gallery-private/'+key);assert(read.ok);assert.equal(hash(Buffer.from(await read.arrayBuffer())),sha);
 for(const credentials of [{key:cfg.ANON_KEY},...([owner,staff,outsider].map(u=>({key:cfg.ANON_KEY,token:u.token})))]){const r=await call('/storage/v1/object/authenticated/gallery-private/'+key,credentials);assert(!r.ok);const put=await call('/storage/v1/object/gallery-private/'+id+'/forbidden.webp',{...credentials,method:'POST',body:png,raw:true,headers:{'Content-Type':'image/webp'}});assert(!put.ok);}
 await rpc('transition',move('publish',2,1,owner.id),{error:'unverified_design'});
 // Synthetic verifier proof fixture ONLY. Production renderer correspondence is not implemented.
 sql("insert into public.gallery_design_proofs(public_id,revision,design_hash,content_hash,media_hash,object_key,verified_by) values("+[id,1,first.content.designHash,first.contentHash,sha,key,owner.id].map(quote).join(',')+")");
 await rpc('transition',move('publish',2,1,owner.id));const pub=await detail();assert.equal(pub.title,'合成作品');assert.equal(pub.displayName,'匿名創作者');assert.equal(pub.remixAllowed,true);assert.deepEqual(Object.keys(pub).sort(),['publicId','title','displayName','story','designImage','featured','publishedAt','remixAllowed'].sort());assert(!JSON.stringify(pub).includes('PRIVATE'));
 ok('private real Storage bytes, raw upload insufficient, owner publication and allowlisted projection');
 const second=sub('新的故事');const rev={p_id:id,p_management_hash:management,p_expected:3,...fields(second)};
 await rpc('revise',{...rev,p_management_hash:wrong},{error:'not_found'});const v=await rpc('revise',rev);assert.equal(v.revision,2);assert.deepEqual(await rpc('revise',rev),v);assert.equal((await detail()).story,'');
 await rpc('transition',move('withdraw',3),{error:'stale_revision'});
 await rpc('transition',move('revoke_remix',4));assert.equal((await detail()).remixAllowed,false);
 await rpc('transition',move('approve',5,2,owner.id),{error:'invalid_transition'});
 await rpc('transition',move('withdraw',5));assert.equal(await detail(),null);
 await rpc('transition',move('publish',6,2,owner.id),{error:'invalid_transition'});
 assert.equal(sql('select count(*) from public.gallery_revisions'),'2');assert.equal(sql("select content->>'story' from public.gallery_revisions where revision=1"),'');
 assert.equal(sql("select count(*) from public.gallery_events where public_id="+quote(id)),'6');
 const before=sql("select content_hash from public.gallery_revisions where public_id="+quote(id)+" and revision=1");
 assert.equal(before,first.contentHash);
 ok('immutable revisions, stale CAS, revoke pending consent, immediate withdraw and audit');
 const more=()=>{const pid=randomUUID();return {p_id:pid,p_management_hash:credentialHash(pid,token,secret),p_bucket:bucket,...fields(sub())};};
 await rpc('submit',more());await rpc('submit',more());await rpc('submit',more(),{error:'rate_limited'});
 assert.equal(sql('select count(*) from public.gallery_works'),'3');assert.equal(sql('select count(*) from public.studio_orders'),'0');
 assert.equal(sql("select has_table_privilege('service_role','public.gallery_revisions','UPDATE')::text"),'false');
 assert.equal(sql("select has_table_privilege('service_role','public.gallery_events','DELETE')::text"),'false');
 ok('bounded submission rate, no order creation, append-only privileges');

 // GAL-02b real handler with injected local-only transport.
 const {galleryHandler}=await import('../cat-gallery-api.mjs');
 const fetchOrig=globalThis.fetch,origin='https://gallery-fixture.example.test',fake='https://gallery-fixture.supabase.co';
 const env={SUPABASE_URL:fake,SUPABASE_ANON_KEY:cfg.ANON_KEY,SUPABASE_SERVICE_ROLE_KEY:cfg.SERVICE_ROLE_KEY,GALLERY_MANAGEMENT_SECRET:secret.toString('hex'),GALLERY_ORIGIN:origin,GALLERY_SUBMISSIONS_ENABLED:'1',GALLERY_MANAGEMENT_ENABLED:'1',GALLERY_MODERATION_ENABLED:'1',GALLERY_PUBLIC_ENABLED:'1'};
 globalThis.fetch=(input,opts)=>{const u=new URL(input);assert.equal(u.origin,fake);return fetchOrig(cfg.API_URL+u.pathname+u.search,{...opts,redirect:'error'});};
 const api=async(action,{method='POST',body,query={},managementToken=token,auth,flags=env,status=200,requestOrigin=origin,fixtureIp='192.0.2.42'}={})=>{const r={code:0,headers:{},value:null,setHeader(k,v){this.headers[k]=v},status(c){this.code=c;return this},json(v){this.value=v;return this},send(v){this.value=v;return this}};await galleryHandler({method,query:{action,...query},headers:{origin:requestOrigin,'content-type':'application/json','x-gallery-management':managementToken,'x-vercel-forwarded-for':fixtureIp,...(auth?{authorization:'Bearer '+auth}:{})},body},r,flags);assert.equal(r.code,status,action+' '+JSON.stringify(r.value));assert.match(r.headers['Cache-Control'],/no-store/);return r.value;};
 try{
  const pid=randomUUID(),i={requestId:randomUUID(),design,title:'API 合成作品',consent:{version:CONSENT_VERSION,public:true},render:{renderer:'catlab-2d-v1',pigment:'natural',pearls:true}},b={publicId:pid,submission:i};
  assert.deepEqual(await api('capabilities',{method:'GET',flags:{}}),{submissions:false,management:false,publicRead:false,largeUpload:false,publish:false,remix:false});
  await api('submit',{body:b,flags:{},status:404});await api('submit',{body:b,requestOrigin:'https://foreign.example.test',status:403});await api('submit',{body:{...b,actor:owner.id},status:400});
  const created=await api('submit',{body:b});assert.equal(created.publicId,pid);assert.deepEqual(await api('submit',{body:b}),created);
  await api('manage-read',{body:{publicId:pid},managementToken:randomBytes(32).toString('base64url'),status:404});
  const managed=await api('manage-read',{body:{publicId:pid}});assert.equal(managed.visibility,'private');assert.equal(managed.review,'submitted');assert(!JSON.stringify(managed).includes('PRIVATE'));
  await api('detail',{method:'GET',query:{id:pid},status:404});
  const reviewFixture={publicId:pid,expected:1,revision:1,decision:'approve'},pinFixture={...env,GALLERY_RENDERER_SHA:'a'.repeat(64)};
  await api('owner-review',{body:reviewFixture,auth:staff.token,flags:pinFixture,status:403});
  await api('owner-review',{body:reviewFixture,auth:inactive.token,flags:pinFixture,status:403});
  await api('owner-review',{body:reviewFixture,flags:pinFixture,status:401});
  await api('owner-review',{body:reviewFixture,auth:owner.token,flags:pinFixture,status:409});
  await api('approve',{body:{publicId:pid,expected:1,revision:1},auth:owner.token,status:404});
  // Historical synthetic proof fixture: use service-only transition, never an HTTP bypass.
  const fixtureApprove=async(expected,revision)=>{const r=await fetchOrig(cfg.API_URL+'/rest/v1/rpc/gallery_transition',{method:'POST',headers:{apikey:cfg.SERVICE_ROLE_KEY,Authorization:'Bearer '+cfg.SERVICE_ROLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_id:pid,p_expected:expected,p_action:'approve',p_revision:revision,p_actor:owner.id,p_management_hash:null,p_enabled:null})});assert(r.ok);};
  await fixtureApprove(1,1);
  await api('publish',{body:{publicId:pid,expected:2,revision:1},auth:owner.token,status:404});
  const candidate=validateSubmission(i),pkey=pid+'/'+sha+'.webp';
  // A synthetic proof inserted by the isolated test, NOT a production proof writer.
  const upload=await fetchOrig(cfg.API_URL+'/storage/v1/object/gallery-private/'+pkey,{method:'POST',headers:{apikey:cfg.SERVICE_ROLE_KEY,Authorization:'Bearer '+cfg.SERVICE_ROLE_KEY,'Content-Type':'image/webp','x-upsert':'false'},body:png});assert(upload.ok);
  sql("insert into public.gallery_design_proofs(public_id,revision,design_hash,content_hash,media_hash,object_key,verified_by) values("+[pid,1,candidate.content.designHash,candidate.contentHash,sha,pkey,owner.id].map(quote).join(',')+")");
  const publish=await fetchOrig(cfg.API_URL+'/rest/v1/rpc/gallery_transition',{method:'POST',headers:{apikey:cfg.SERVICE_ROLE_KEY,Authorization:'Bearer '+cfg.SERVICE_ROLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_id:pid,p_expected:2,p_action:'publish',p_revision:1,p_actor:owner.id,p_management_hash:null,p_enabled:null})});assert(publish.ok);
  const detail=await api('detail',{method:'GET',query:{id:pid}});assert.equal(detail.title,'API 合成作品');
  const bytes=await api('design-image',{method:'GET',query:{id:pid,revision:'1'}});assert.equal(hash(bytes),sha);
  await api('design-image',{method:'GET',query:{id:pid,revision:'2'},status:404});
  const edited={...i,requestId:randomUUID(),story:'新故事'};
  await api('revise',{body:{publicId:pid,expected:3,submission:edited}});
  await fixtureApprove(4,2);
  const reuse=await fetchOrig(cfg.API_URL+'/rest/v1/rpc/gallery_transition',{method:'POST',headers:{apikey:cfg.SERVICE_ROLE_KEY,Authorization:'Bearer '+cfg.SERVICE_ROLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_id:pid,p_expected:5,p_action:'publish',p_revision:2,p_actor:owner.id,p_management_hash:null,p_enabled:null})});assert(reuse.ok,'reuse publish '+reuse.status);
  assert.equal(sql("select count(distinct object_key) from public.gallery_design_proofs where public_id="+quote(pid)),'1');
  assert.equal((await api('detail',{method:'GET',query:{id:pid}})).story,'新故事');
  assert.equal(hash(await api('design-image',{method:'GET',query:{id:pid,revision:'2'}})),sha);
  await api('design-image',{method:'GET',query:{id:pid,revision:'1'},status:404});
  const changed={...edited,requestId:randomUUID(),render:{...edited.render,pearls:false}};
  await api('revise',{body:{publicId:pid,expected:6,submission:changed}});
  await fixtureApprove(7,3);
  const denied=await fetchOrig(cfg.API_URL+'/rest/v1/rpc/gallery_transition',{method:'POST',headers:{apikey:cfg.SERVICE_ROLE_KEY,Authorization:'Bearer '+cfg.SERVICE_ROLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_id:pid,p_expected:8,p_action:'publish',p_revision:3,p_actor:owner.id,p_management_hash:null,p_enabled:null})});assert(!denied.ok);assert.equal((await denied.json()).message,'unverified_design');
  ok('same-work WebP reuse after story revision; changed render rejected; stale media denied');
  const paused={...env,GALLERY_SUBMISSIONS_ENABLED:'0',GALLERY_PUBLIC_ENABLED:'0'};
  await api('submit',{body:b,flags:paused,status:404});
  await api('withdraw',{body:{publicId:pid,expected:8},flags:paused});
  await api('detail',{method:'GET',query:{id:pid},status:404});await api('design-image',{method:'GET',query:{id:pid,revision:'1'},status:404});
  ok('real gallery handler default off, origin, guest/owner auth, publication disabled, private image hash and withdrawal');
  // Stage a genuine V4 design exceeding the inline body cap, using a different source bucket.
  const largePid=randomUUID(),largeReq=randomUUID(),largeDesign=structuredClone(design);
  largeDesign.same=false;
  largeDesign.left.drawing=Array.from({length:6},()=>({tool:'brush',color:'cream',width:2,points:Array.from({length:8192},()=>[60.123456789,55.123456789])}));
  const largeSubmission={...i,requestId:largeReq,design:largeDesign},raw=Buffer.from(JSON.stringify(largeSubmission)),rawHash=hash(raw);
  assert(raw.length>950000);
  const largeEnv={...env,GALLERY_LARGE_UPLOAD_ENABLED:'1'},ids={publicId:largePid,requestId:largeReq},reserve={...ids,totalBytes:raw.length,rawHash};
  await api('submit',{body:{publicId:largePid,submission:largeSubmission},status:413});
  await api('stage-reserve',{body:reserve,status:404});
  const reserved=await api('stage-reserve',{body:reserve,flags:largeEnv});assert.deepEqual(reserved.received,[]);
  await api('stage-status',{body:ids,flags:largeEnv,managementToken:randomBytes(32).toString('base64url'),status:404});
  await api('stage-finish',{body:ids,flags:largeEnv,status:409});
  await api('stage-reserve',{body:{...reserve,rawHash:'0'.repeat(64)},flags:largeEnv,status:409});
  const chunks=Array.from({length:Math.ceil(raw.length/512000)},(_,part)=>{const chunk=raw.subarray(part*512000,(part+1)*512000);return {...ids,part,data:chunk.toString('base64'),hash:hash(chunk)};});
  await api('stage-put',{body:{...chunks[0],hash:'0'.repeat(64)},flags:largeEnv,status:400});
  for(const chunk of chunks.slice().reverse())await api('stage-put',{body:chunk,flags:largeEnv});
  await api('stage-put',{body:chunks[0],flags:largeEnv});
  const complete=await api('stage-status',{body:ids,flags:largeEnv});assert.deepEqual(complete.received,chunks.map(c=>c.part));
  const committed=await api('stage-finish',{body:ids,flags:largeEnv});assert.equal(committed.publicId,largePid);
  assert.deepEqual(await api('stage-finish',{body:ids,flags:largeEnv}),committed);
  assert.equal(sql('select count(*) from public.gallery_stage_chunks where request_id='+quote(largeReq)),'0');
  assert.equal(sql('select design_hash from public.gallery_revisions where public_id='+quote(largePid)),validateSubmission(largeSubmission).content.designHash);
  assert.equal(sql('select count(*) from public.studio_orders'),'0');
  await api('detail',{method:'GET',query:{id:largePid},status:404});
  const direct=await fetchOrig(cfg.API_URL+'/rest/v1/gallery_stage_chunks?select=part',{headers:{apikey:cfg.ANON_KEY,Authorization:'Bearer '+owner.token}});assert(!direct.ok);
  const directRpc=await fetchOrig(cfg.API_URL+'/rest/v1/rpc/gallery_stage_info',{method:'POST',headers:{apikey:cfg.ANON_KEY,Authorization:'Bearer '+owner.token,'Content-Type':'application/json'},body:JSON.stringify({p_request:largeReq,p_id:largePid,p_management_hash:credentialHash(largePid,token,secret)})});assert(!directRpc.ok);
  ok('large V4 staged upload, out-of-order retry, scoped access, exact hash, atomic commit and temporary cleanup');
  const largeNewToken=randomBytes(32).toString('base64url');
  await api('rotate-management',{body:{publicId:largePid,expected:committed.seq,newToken:largeNewToken},flags:largeEnv});
  for(const action of ['stage-reserve','stage-status','stage-put','stage-finish']){
   const b=action==='stage-reserve'?reserve:action==='stage-put'?chunks[0]:ids;
   await api(action,{body:b,flags:largeEnv,status:404});
  }
  assert.equal((await api('manage-read',{body:{publicId:largePid},managementToken:largeNewToken})).latest,1);
  ok('old credential cannot access prior stage reservation or receipt after rotation');

  // Real server worker boundary, with actual original renderer in a local isolated browser.
  const {verifyGalleryRender,processGalleryPreview}=await import('../cat-gallery-render-worker.mjs');
  const {renderGalleryDesign}=await import('../cat-gallery-render-core.mjs');
  const {createRequire}=await import('node:module');
  const {chromium}=createRequire(import.meta.url)(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
  const source=fs.readFileSync(new URL('../index.html',import.meta.url),'utf8'),bridge=fs.readFileSync(new URL('../cat-gallery-render-bridge.js',import.meta.url),'utf8');
  const rendererSha=hash(Buffer.from(source+'\0'+bridge)),anchor='\ncloudCustomer50();\n})();';
  assert.equal(source.split(anchor).length,2);
  const renderHtml=source.replace(anchor,()=>'\n'+bridge+anchor),root='http://127.0.0.1:8765';
  const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
  const context=await browser.newContext({viewport:{width:1024,height:768},deviceScaleFactor:1,serviceWorkers:'block'});
  const page=await context.newPage();
  try{
   await page.route('**/*',async route=>{const req=route.request(),url=new URL(req.url());if(url.origin!==root||req.method()!=='GET')return route.abort();if(url.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{error:'isolated'}});if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:renderHtml});return route.continue();});
   await page.goto(root+'/?release=mvp');await page.waitForFunction(()=>!!window.__galleryRenderFixture);
   const wid=randomUUID(),baseDesign=await page.evaluate(()=>window.__galleryRenderFixture.snapshot());
   const {inspirationCatalog,makeInspirationState}=await import('../cat-inspiration-v1.mjs');
   const ear=makeInspirationState(inspirationCatalog[0],baseDesign.palette,baseDesign.left);
   const wi={...i,requestId:randomUUID(),consent:{...i.consent,remix:true},design:{...baseDesign,same:true,left:ear,right:structuredClone(ear)}};
   await api('submit',{body:{publicId:wid,submission:wi}});
   const opts={publicId:wid,expected:2,revision:1,rendererSha,rpc,render:(d,s)=>renderGalleryDesign(page,d,s),
    put:async(k,bytes)=>{const r=await fetchOrig(cfg.API_URL+'/storage/v1/object/gallery-private/'+k,{method:'POST',headers:{apikey:cfg.SERVICE_ROLE_KEY,Authorization:'Bearer '+cfg.SERVICE_ROLE_KEY,'Content-Type':'image/webp','x-upsert':'false'},body:bytes});if(!r.ok){const v=await r.json();assert(r.status===409||v?.statusCode==='409'||v?.statusCode==='Duplicate','storage put '+r.status);}},
    read:async k=>{const r=await fetchOrig(cfg.API_URL+'/storage/v1/object/authenticated/gallery-private/'+k,{headers:{apikey:cfg.SERVICE_ROLE_KEY,Authorization:'Bearer '+cfg.SERVICE_ROLE_KEY}});assert(r.ok);return Buffer.from(await r.arrayBuffer());}};
   const directWorker=async(name,b,key=cfg.SERVICE_ROLE_KEY,auth=key)=>{const r=await fetchOrig(cfg.API_URL+'/rest/v1/rpc/gallery_'+name,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+auth,'Content-Type':'application/json'},body:JSON.stringify(b)});return {ok:r.ok,value:await r.json()};};
   const notApproved=await directWorker('render_input',{p_id:wid,p_expected:1,p_revision:1});assert(!notApproved.ok);assert.equal(notApproved.value.message,'forbidden');
   const publishEnv={...env,GALLERY_PUBLISH_ENABLED:'1',GALLERY_RENDERER_SHA:rendererSha};
   const pre={publicId:wid,expected:1,revision:1};
   await api('owner-review',{body:{...pre,decision:'approve'},auth:owner.token,flags:publishEnv,status:409});
   await api('owner-preview-request',{body:pre,auth:staff.token,flags:publishEnv,status:403});
   assert.deepEqual(await api('owner-preview',{body:pre,auth:owner.token,flags:publishEnv}),{state:'missing'});
   assert.deepEqual(await api('owner-preview-request',{body:pre,auth:owner.token,flags:publishEnv}),{state:'queued'});
   await api('publish',{body:pre,auth:owner.token,flags:publishEnv,status:409});
   // Guest cannot submit proof or call the privileged RPC, even with an owner browser JWT.
   await api('render-commit',{body:{publicId:wid,revision:1},auth:owner.token,flags:publishEnv,status:404});
   assert(!(await directWorker('render_input',{p_id:wid,p_expected:2,p_revision:1},cfg.ANON_KEY,owner.token)).ok);
   // rpc() uses global fetch: fake host adapter expects only fake origin; use the local fetch for this trusted job.
   const workerRpc=async(name,b)=>{const r=await fetchOrig(cfg.API_URL+'/rest/v1/rpc/gallery_'+name,{method:'POST',headers:{apikey:cfg.SERVICE_ROLE_KEY,Authorization:'Bearer '+cfg.SERVICE_ROLE_KEY,'Content-Type':'application/json'},body:JSON.stringify(b)});const v=await r.json();if(!r.ok)throw Error(v.message);return v;};
   const claimArgs={p_renderer_sha:rendererSha};
   assert(!(await directWorker('preview_claim',{...claimArgs,p_lease:randomUUID()},cfg.ANON_KEY,owner.token)).ok);
   const lease1=randomUUID(),lease2=randomUUID(),claim=await workerRpc('preview_claim',{...claimArgs,p_lease:lease1});assert.equal(claim.publicId,wid);
   assert.equal(await workerRpc('preview_claim',{...claimArgs,p_lease:lease2}),null);
   assert.deepEqual(await api('owner-preview',{body:pre,auth:owner.token,flags:publishEnv}),{state:'running'});
   const failArgs={p_id:wid,p_expected:1,p_revision:1,p_lease:lease1};
   assert.equal((await workerRpc('preview_fail',failArgs)).state,'queued');
   assert.equal(await workerRpc('preview_claim',{...claimArgs,p_lease:lease2}),null);
   sql("update public.gallery_preview_requests set next_attempt=now()-interval '1 second' where public_id="+quote(wid));
   const second=await workerRpc('preview_claim',{...claimArgs,p_lease:lease2});assert.equal(second.attempt,2);
   sql("update public.gallery_preview_requests set lease_until=now()-interval '1 second' where public_id="+quote(wid));
   await assert.rejects(workerRpc('preview_fail',{...failArgs,p_lease:lease2}),/stale_revision/);
   await assert.rejects(workerRpc('preview_complete',{...failArgs,p_lease:lease2,p_design_hash:'0'.repeat(64),p_content_hash:'0'.repeat(64),p_media_hash:'0'.repeat(64),p_renderer_sha:rendererSha}),/stale_revision/);
   const job=await processGalleryPreview({...opts,rpc:workerRpc,lease:randomUUID()});assert.deepEqual(job,{state:'done'});
   const proof={rendererSha,mediaHash:sql('select media_hash from public.gallery_design_proofs where public_id='+quote(wid))};
   assert.equal(await workerRpc('preview_claim',{...claimArgs,p_lease:randomUUID()}),null);
   ok('exclusive preview claim, backoff, expired lease fencing and automated original renderer');
   assert.deepEqual(await api('owner-preview',{body:pre,auth:owner.token,flags:publishEnv}),{state:'ready'});
   assert.equal(hash(await api('owner-preview-image',{body:pre,auth:owner.token,flags:publishEnv})),proof.mediaHash);
   await api('owner-preview-image',{body:pre,auth:staff.token,flags:publishEnv,status:403});
   await api('design-image',{method:'GET',query:{id:wid,revision:'1'},status:404});
   await api('approve',{body:pre,auth:owner.token,flags:publishEnv,status:404});
   await api('publish',{body:pre,auth:owner.token,flags:publishEnv,status:409});
   await api('owner-review',{body:{...pre,decision:'approve'},auth:owner.token,flags:publishEnv});
   ok('owner request pre-review trusted private WebP, no public access, verified review gate');
   await api('detail',{method:'GET',query:{id:wid},status:404});
   await api('publish',{body:{publicId:wid,expected:2,revision:1},auth:owner.token,flags:{...publishEnv,GALLERY_RENDERER_SHA:'0'.repeat(64)},status:409});
   await api('publish',{body:{publicId:wid,expected:2,revision:1},auth:staff.token,flags:publishEnv,status:403});
   await api('publish',{body:{publicId:wid,expected:2,revision:1},auth:owner.token,flags:publishEnv});
   const bytes=await api('design-image',{method:'GET',query:{id:wid,revision:'1'}});assert.equal(hash(bytes),proof.mediaHash);
   const remixEnv={...publishEnv,GALLERY_REMIX_ENABLED:'1'},rq={id:wid,revision:'1'},rargs={p_id:wid,p_revision:1,p_bucket:hash('remix-test-bucket')};
   await api('remix',{method:'GET',query:rq,status:404});
   await api('remix',{method:'GET',query:rq,flags:{...remixEnv,GALLERY_PUBLIC_ENABLED:'0'},status:404});
   await api('remix',{method:'GET',query:{...rq,revision:'01'},flags:remixEnv,status:400});
   await api('remix',{method:'GET',query:{...rq,extra:'x'},flags:remixEnv,status:400});
   await api('remix',{method:'GET',query:{...rq,revision:'2'},flags:remixEnv,status:404});
   const copy=await api('remix',{method:'GET',query:rq,flags:remixEnv});
   assert.equal(copy.format,'CAT-GALLERY-REMIX-V1');assert.deepEqual(copy.source,{publicId:wid,revision:1,title:wi.title,displayName:'匿名創作者'});
   assert(copy.design.palette.every(c=>/^remix-color-\d{3}$/.test(c.id)&&!Object.hasOwn(c,'code')));
   assert(!Object.hasOwn(copy.design.left,'name'));assert(!Object.hasOwn(copy,'contentHash'));assert(!Object.hasOwn(copy,'consent'));
   assert.equal((await renderGalleryDesign(page,copy.design,copy.render)).mediaHash,proof.mediaHash);
   for(const auth of [cfg.ANON_KEY,owner.token,staff.token]){
    assert(!(await directWorker('remix_input',rargs,cfg.ANON_KEY,auth)).ok);
    assert(!(await directWorker('remix_current',{p_id:wid,p_revision:1,p_content_hash:'0'.repeat(64)},cfg.ANON_KEY,auth)).ok);
   }
   assert.equal(await workerRpc('remix_current',{p_id:wid,p_revision:1,p_content_hash:'0'.repeat(64)}),false);
   const rateBucket=hash('remix-rate-limit-fixture');
   sql("insert into public.gallery_rate(bucket,hits,reset_at) values("+quote(rateBucket)+",30,now()+interval '1 hour')");
   assert.deepEqual(await workerRpc('remix_input',{...rargs,p_bucket:rateBucket}),{limited:true});
   sql("update public.gallery_rate set reset_at=now()-interval '1 second' where bucket="+quote(rateBucket));
   assert.equal((await workerRpc('remix_input',{...rargs,p_bucket:rateBucket})).publicId,wid);
   ok('service-only authorized revision remix, default off, rate limit, private field stripping and original WebP identity');
   await assert.rejects(verifyGalleryRender({...opts,rpc:workerRpc}),/stale_revision/);
   const edit={publicId:wid,expected:3,requestId:randomUUID(),title:'故事修改測試',author:'',story:'只改故事',consent:{version:CONSENT_VERSION,public:true,remix:false}};
   await api('revise-story',{body:edit,managementToken:randomBytes(32).toString('base64url'),status:404});
   await api('revise-story',{body:{...edit,design:wi.design},status:400});
   assert(!(await directWorker('metadata_input',{p_id:wid,p_management_hash:credentialHash(wid,token,secret),p_expected:3,p_request:edit.requestId},cfg.ANON_KEY,owner.token)).ok);
   const rev=await api('revise-story',{body:edit});assert.equal(rev.revision,2);
   assert.deepEqual(await api('revise-story',{body:edit}),rev);
   await api('revise-story',{body:{...edit,story:'不同故事'},status:409});
   await api('revise-story',{body:{...edit,requestId:randomUUID()},status:409});
   assert.equal((await api('detail',{method:'GET',query:{id:wid}})).title,wi.title);
   assert.equal((await api('remix',{method:'GET',query:rq,flags:remixEnv})).source.title,wi.title);
   await api('remix',{method:'GET',query:{...rq,revision:'2'},flags:remixEnv,status:404});
   assert.equal(sql('select count(distinct design_hash) from public.gallery_revisions where public_id='+quote(wid)),'1');
   const managed=await api('manage-read',{body:{publicId:wid}});assert.equal(managed.story,'只改故事');assert(!Object.hasOwn(managed,'design'));assert(!Object.hasOwn(managed,'managementHash'));
   assert.deepEqual(await api('owner-preview',{body:{publicId:wid,expected:4,revision:2},auth:owner.token,flags:publishEnv}),{state:'ready'});
   await api('owner-review',{body:{publicId:wid,expected:4,revision:2,decision:'approve'},auth:owner.token,flags:publishEnv});
   await api('publish',{body:{publicId:wid,expected:5,revision:2},auth:owner.token,flags:publishEnv});
   await api('remix',{method:'GET',query:rq,flags:remixEnv,status:404});
   await api('remix',{method:'GET',query:{...rq,revision:'2'},flags:remixEnv,status:404});
   assert.equal(hash(await api('design-image',{method:'GET',query:{id:wid,revision:'2'}})),proof.mediaHash);
   assert.equal(sql('select count(distinct object_key) from public.gallery_design_proofs where public_id='+quote(wid)),'1');
   ok('metadata-only revision, exact replay, cross credential denial, immutable design and trusted WebP reuse');
   const listing=await api('owner-list',{body:{offset:0,filter:'published'},auth:owner.token});assert(listing.items.some(x=>x.publicId===wid));assert(listing.items.length<=20);assert(!JSON.stringify(listing).includes('management_hash'));
   for(const u of [staff,inactive,outsider]){await api('owner-list',{body:{offset:0,filter:'all'},auth:u.token,status:403});await api('owner-detail',{body:{publicId:wid,expected:6},auth:u.token,status:403});}
   await api('owner-list',{body:{offset:0,filter:'all'},status:401});
   await api('owner-list',{body:{offset:0,filter:'all',actor:owner.id},auth:owner.token,status:400});
   await api('owner-detail',{body:{publicId:wid,expected:5},auth:owner.token,status:409});
   const ownDetail=await api('owner-detail',{body:{publicId:wid,expected:6},auth:owner.token});assert.equal(ownDetail.history.length,2);assert.equal(ownDetail.story,'只改故事');assert.equal(ownDetail.events.length,6);assert(!Object.hasOwn(ownDetail,'design'));assert(!JSON.stringify(ownDetail).includes(credentialHash(wid,token,secret)));
   assert(!(await directWorker('owner_detail',{p_actor:owner.id,p_id:wid,p_expected:6},cfg.ANON_KEY,owner.token)).ok);
   ok('owner list and history projection, staff/inactive/anonymous denial, stale CAS, no raw design or credential');
   const nextToken=randomBytes(32).toString('base64url'),rot={publicId:wid,expected:6,newToken:nextToken},pausedRotate={...publishEnv,GALLERY_SUBMISSIONS_ENABLED:'0'};
   await api('rotate-management',{body:rot,managementToken:randomBytes(32).toString('base64url'),flags:pausedRotate,status:404});
   assert(!(await directWorker('rotate_management',{p_id:wid,p_expected:6,p_old_hash:credentialHash(wid,token,secret),p_new_hash:credentialHash(wid,nextToken,secret)},cfg.ANON_KEY,owner.token)).ok);
   const rotated=await api('rotate-management',{body:rot,flags:pausedRotate});assert.equal(rotated.seq,7);
   assert.deepEqual(await api('rotate-management',{body:rot,flags:pausedRotate}),rotated);
   await api('manage-read',{body:{publicId:wid},status:404});
   await api('withdraw',{body:{publicId:wid,expected:7},flags:pausedRotate,status:404});
   assert.equal((await api('manage-read',{body:{publicId:wid},managementToken:nextToken})).visibility,'published');
   assert.equal(hash(await api('design-image',{method:'GET',query:{id:wid,revision:'2'}})),proof.mediaHash);
   await api('feature',{body:{publicId:wid,expected:7,enabled:true},auth:staff.token,flags:publishEnv,status:403});
   await api('feature',{body:{publicId:wid,expected:7,enabled:true},auth:owner.token,flags:publishEnv});
   assert.equal((await api('detail',{method:'GET',query:{id:wid}})).featured,true);
   await api('feature',{body:{publicId:wid,expected:7,enabled:false},auth:owner.token,flags:publishEnv,status:409});
   await api('feature',{body:{publicId:wid,expected:8,enabled:false},auth:owner.token,flags:publishEnv});
   assert.equal((await api('detail',{method:'GET',query:{id:wid}})).featured,false);
   await api('withdraw',{body:{publicId:wid,expected:9},managementToken:nextToken,flags:pausedRotate});
   ok('rotation old credential invalid, exact lost receipt replay, new credential withdrawal during intake pause, public artwork unchanged');
   await api('design-image',{method:'GET',query:{id:wid,revision:'1'},status:404});
   ok('actual original renderer to private WebP, trusted proof, explicit pinned owner publish and withdrawal');
   const largePre={publicId:largePid,expected:committed.seq+1,revision:1};
   await api('owner-preview-request',{body:largePre,auth:owner.token,flags:publishEnv});
   for(let attempt=1;attempt<=3;attempt++){
    const lease=randomUUID(),job=await workerRpc('preview_claim',{p_lease:lease,p_renderer_sha:rendererSha});
    assert.equal(job.publicId,largePid);assert.equal(job.attempt,attempt);
    const result=await workerRpc('preview_fail',{p_id:largePid,p_expected:largePre.expected,p_revision:1,p_lease:lease});
    assert.equal(result.state,attempt===3?'failed':'queued');
    sql("update public.gallery_preview_requests set next_attempt=now()-interval '1 second' where public_id="+quote(largePid));
   }
   assert.equal(await workerRpc('preview_claim',{p_lease:randomUUID(),p_renderer_sha:rendererSha}),null);
   assert.deepEqual(await api('owner-preview',{body:largePre,auth:owner.token,flags:publishEnv}),{state:'failed'});
   assert.deepEqual(await api('owner-preview-request',{body:largePre,auth:owner.token,flags:publishEnv}),{state:'queued'});
   await api('withdraw',{body:{publicId:largePid,expected:largePre.expected},managementToken:largeNewToken});
   assert.equal(await workerRpc('preview_claim',{p_lease:randomUUID(),p_renderer_sha:rendererSha}),null);
   ok('three-attempt retry cap, explicit owner requeue and withdrawn job exclusion');
   // Synthetic long history on withdrawn fixture only. No real data, all original rows preserved.
   sql("begin; insert into public.gallery_revisions(public_id,revision,request_id,content,content_hash,design_hash) select r.public_id,g,gen_random_uuid(),r.content,r.content_hash,r.design_hash from public.gallery_revisions r cross join generate_series(3,23) g where r.public_id="+quote(wid)+" and r.revision=2; insert into public.gallery_events(public_id,seq,revision,action) select "+quote(wid)+"::uuid,g,23,'rotate_management' from generate_series(11,52) g; update public.gallery_works set seq=52,latest=23 where public_id="+quote(wid)+"; commit;");
   const long=await api('owner-detail',{body:{publicId:wid,expected:52},auth:owner.token});assert.equal(long.history.length,20);assert.equal(long.events.length,40);assert(long.historyLimited&&long.eventsLimited);
   const args={publicId:wid,expected:52,kind:'revisions',before:long.history.at(-1).revision};
   const old=await api('owner-history',{body:args,auth:owner.token});assert.deepEqual(old.items.map(x=>x.revision),[3,2,1]);assert.equal(old.nextBefore,null);
   const ev=await api('owner-history',{body:{...args,kind:'events',before:long.events.at(-1).seq},auth:owner.token});assert.deepEqual(ev.items.map(x=>x.seq),Array.from({length:12},(_,i)=>12-i));assert.equal(ev.nextBefore,null);
   assert(!JSON.stringify(old).includes('designHash'));assert(!JSON.stringify(ev).includes(owner.id));
   for(const u of [staff,inactive,outsider])await api('owner-history',{body:args,auth:u.token,status:403});
   await api('owner-history',{body:args,status:401});await api('owner-history',{body:{...args,expected:51},auth:owner.token,status:409});
   await api('owner-history',{body:{...args,before:0},auth:owner.token,status:400});await api('owner-history',{body:{...args,before:24},auth:owner.token,status:400});
   assert(!(await directWorker('owner_history',{p_actor:owner.id,p_id:wid,p_expected:52,p_kind:'revisions',p_before:4},cfg.ANON_KEY,owner.token)).ok);
   ok('complete keyset history beyond initial limits, ordered no gaps, stale and role denial');

   // GAL-07b: actual new child process + actual service adapter, on this disposable DB only.
   const {createRendererPin}=await import('../cat-gallery-render-pin.mjs');
   const {createProcessRenderer}=await import('../cat-gallery-render-process.mjs');
   const {createGalleryWorkerTransport}=await import('../cat-gallery-render-transport.mjs');
   const independentPin=await createRendererPin({playwrightPath:process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright',imageSha:'b'.repeat(64)});
   const independentTransport=createGalleryWorkerTransport({url:fake,serviceKey:cfg.SERVICE_ROLE_KEY,fetchImpl:(input,opts)=>{
    const u=new URL(input);assert.equal(u.origin,fake);return fetchOrig(cfg.API_URL+u.pathname+u.search,opts);
   }});
   const independentId=randomUUID(),independentSubmission=sub('worker fixture only'),independentEnv={...publishEnv,GALLERY_RENDERER_SHA:independentPin.rendererSha};
   // The global fetch guard is deliberately restricted to the fake HTTPS API host.
   // Direct fixture setup must use the existing loopback-only worker RPC adapter.
   const independentCreated=await workerRpc('submit',{p_id:independentId,p_management_hash:credentialHash(independentId,token,secret),p_bucket:hash(randomBytes(32)),...fields(independentSubmission)});
   assert.equal(independentCreated.publicId,independentId);assert.equal(independentCreated.revision,1);
   const independentPre={publicId:independentId,expected:1,revision:1};
   assert.deepEqual(await api('owner-preview-request',{body:independentPre,auth:owner.token,flags:independentEnv}),{state:'queued'});
   // Only fixed stage labels and allowlisted error categories in isolated logs.
   // No customer payload, URL, credential or raw upstream exception.
   const workerCodes=new Set(['renderer_failed','renderer_timeout','renderer_protocol','renderer_output_limit','renderer_start','worker_rpc_failed','worker_put_failed','worker_read_failed','worker_response_limit','worker_response','worker_key','unverified_design']);
   const stage=async(name,fn)=>{try{const result=await fn();console.log('GAL-07b stage '+name+' OK');return result;}catch(e){console.log('GAL-07b stage '+name+' FAILED '+(workerCodes.has(e?.message)?e.message:'unexpected'));throw e;}};
   const processRender=createProcessRenderer(independentPin,{sandbox:false,browserPath:process.env.PLAYWRIGHT_BROWSERS_PATH});
   const independentOpts={rendererSha:independentPin.rendererSha,
    rpc:(name,b)=>stage(name,()=>independentTransport.rpc(name,b)),
    render:(d,s)=>stage('render',()=>processRender(d,s)),
    put:(k,b)=>stage('put',()=>independentTransport.put(k,b)),
    read:k=>stage('read',()=>independentTransport.read(k))};
   assert.deepEqual(await processGalleryPreview({...independentOpts,lease:randomUUID()}),{state:'done'});
   assert.deepEqual(await processGalleryPreview({...independentOpts,lease:randomUUID()}),{state:'idle'});
   assert.deepEqual(await api('owner-preview',{body:independentPre,auth:owner.token,flags:independentEnv}),{state:'ready'});
   const privateImage=await api('owner-preview-image',{body:independentPre,auth:owner.token,flags:independentEnv});
   const independentProof=sql('select media_hash from public.gallery_design_proofs where public_id='+quote(independentId)+' and renderer_sha='+quote(independentPin.rendererSha));
   assert.equal(hash(privateImage),independentProof);assert.match(independentProof,/^[a-f0-9]{64}$/);
   await api('detail',{method:'GET',query:{id:independentId},status:404});
   await api('publish',{body:independentPre,auth:owner.token,flags:independentEnv,status:409});
   await api('owner-review',{body:{...independentPre,decision:'approve'},auth:owner.token,flags:independentEnv});
   await api('publish',{body:{...independentPre,expected:2},auth:owner.token,flags:independentEnv});
   assert.equal(hash(await api('design-image',{method:'GET',query:{id:independentId,revision:'1'}})),independentProof);
   // GAL-07c-2a recovery rehearsal: synthetic work in disposable loopback CI ONLY.
   // Back up real media separately from DB metadata; never delete storage metadata with SQL.
   assert.equal(cfg.API_URL,'http://127.0.0.1:54321');
   const recoveryKey=independentId+'/'+independentProof+'.webp';
   const recoveryDir=fs.mkdtempSync(path.join(process.env.RUNNER_TEMP,'cat-gallery-recovery-'));
   try{
    const savedMedia=await independentTransport.read(recoveryKey);
    assert.equal(hash(savedMedia),independentProof);
    fs.writeFileSync(path.join(recoveryDir,'media.webp'),savedMedia,{mode:0o600});
    const removed=await fetchOrig(cfg.API_URL+'/storage/v1/object/gallery-private',{method:'DELETE',headers:{apikey:cfg.SERVICE_ROLE_KEY,Authorization:'Bearer '+cfg.SERVICE_ROLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({prefixes:[recoveryKey]}),redirect:'error',signal:AbortSignal.timeout(12000)});
    assert(removed.ok,'synthetic storage delete HTTP '+removed.status);await removed.body?.cancel();
    assert.equal(sql('select count(*) from storage.objects where bucket_id=\'gallery-private\' and name='+quote(recoveryKey)),'0');
    await api('detail',{method:'GET',query:{id:independentId},status:404});
    await api('design-image',{method:'GET',query:{id:independentId,revision:'1'},status:404});
    const restoredMedia=fs.readFileSync(path.join(recoveryDir,'media.webp'));
    assert.equal(hash(restoredMedia),independentProof);
    await independentTransport.put(recoveryKey,restoredMedia);
    assert.deepEqual(await independentTransport.read(recoveryKey),savedMedia);
    assert.equal(hash(await api('design-image',{method:'GET',query:{id:independentId,revision:'1'}})),independentProof);
    ok('GAL-07c synthetic Storage loss fails closed; separate byte backup restores exact public proof image');
    await api('withdraw',{body:{publicId:independentId,expected:3}});
    await api('design-image',{method:'GET',query:{id:independentId,revision:'1'},status:404});
    // Restore the withdrawn work's immutable rows in an actual constrained DB transaction.
    // Other works, owner Auth rows, rate buckets, stage uploads, storage metadata untouched.
    const tables=['gallery_works','gallery_revisions','gallery_events','gallery_design_proofs','gallery_preview_requests'];
    const rowId=quote(independentId);
    const snapshot=()=>sql('select jsonb_build_object('+tables.map(t=>quote(t)+",coalesce((select jsonb_agg(to_jsonb(x) order by to_jsonb(x)::text) from public."+t+" x where public_id="+rowId+"),'[]'::jsonb)").join(',')+')');
    const savedRows=snapshot(),parsed=JSON.parse(savedRows);
    assert.equal(parsed.gallery_works.length,1);assert.equal(parsed.gallery_works[0].visibility,'withdrawn');assert.equal(parsed.gallery_works[0].published,null);
    assert(parsed.gallery_revisions.length&&parsed.gallery_events.length&&parsed.gallery_design_proofs.length&&parsed.gallery_preview_requests.length);
    fs.writeFileSync(path.join(recoveryDir,'rows.json'),savedRows,{mode:0o600});
    const recovered=fs.readFileSync(path.join(recoveryDir,'rows.json'),'utf8');assert.equal(hash(recovered),hash(savedRows));
    const restoreJson=quote(recovered)+'::jsonb';
    const insert=t=>'insert into public.'+t+' select * from jsonb_populate_recordset(null::public.'+t+','+restoreJson+'->'+quote(t)+');';
    const deletes=tables.slice().reverse().map(t=>'delete from public.'+t+' where public_id='+rowId+';').join('\n');
    sql('begin; set constraints all deferred; '+deletes+'\n'+tables.map(insert).join('\n')+'\n set constraints all immediate; commit;');
    assert.equal(snapshot(),savedRows);
    assert.equal((await api('manage-read',{body:{publicId:independentId}})).visibility,'withdrawn');
    await api('detail',{method:'GET',query:{id:independentId},status:404});
    await api('design-image',{method:'GET',query:{id:independentId,revision:'1'},status:404});
    assert.deepEqual(await independentTransport.read(recoveryKey),savedMedia);
    assert(!(await directWorker('public_detail',{p_id:independentId},cfg.ANON_KEY,cfg.ANON_KEY)).ok);
    ok('GAL-07c constrained synthetic work row recovery preserves exact revisions, credential, proof, queue and withdrawal');
   }finally{fs.rmSync(recoveryDir,{recursive:true,force:true});}
   ok('GAL-07b real independent child + bounded service adapter + queue lease + verified private WebP + explicit owner publish and withdrawal');

   // Synthetic feed fixtures only: real tiny private Storage objects, duplicate timestamps.
   const feedIds=Array.from({length:25},()=>randomUUID()).sort().reverse();
   const badIds=Array.from({length:3},()=>randomUUID());
   const fixtureIds=[...feedIds,...badIds],stamp='2026-01-02T03:04:05.123456+00:00';
   for(let start=0;start<fixtureIds.length;start+=5)await Promise.all(fixtureIds.slice(start,start+5).map(async fid=>{
    const r=await fetchOrig(cfg.API_URL+'/storage/v1/object/gallery-private/'+fid+'/'+sha+'.webp',{method:'POST',headers:{apikey:cfg.SERVICE_ROLE_KEY,Authorization:'Bearer '+cfg.SERVICE_ROLE_KEY,'Content-Type':'image/webp','x-upsert':'false'},body:png});assert(r.ok);
   }));
   const inserts=fixtureIds.map((fid,i)=>{
    const q=quote(fid),key=quote(fid+'/'+sha+'.webp'),featured=i<25&&i%3===0;
    return "insert into public.gallery_works(public_id,management_hash,seq,latest) values("+q+","+quote(credentialHash(fid,token,secret))+",3,1);"+
     "insert into public.gallery_revisions(public_id,revision,request_id,content,content_hash,design_hash) select "+q+",1,gen_random_uuid(),content,content_hash,design_hash from public.gallery_revisions where public_id=" +quote(wid)+" and revision="+(i<2?1:2)+";"+
     (i===25?"":"insert into public.gallery_design_proofs(public_id,revision,design_hash,content_hash,media_hash,object_key,verified_by,renderer_sha) select "+q+",1,design_hash,content_hash,"+quote(sha)+","+key+","+quote(owner.id)+","+quote(rendererSha)+" from public.gallery_revisions where public_id="+q+";")+
     (i===26?"":"insert into public.gallery_events(public_id,seq,revision,action,actor) values("+q+",2,1,'approve',"+quote(owner.id)+");")+
     (i===27?"":"update public.gallery_works set published=1,visibility='published',published_at="+quote(stamp)+",featured="+featured+" where public_id="+q+";");
   });
   sql('begin;'+inserts.join('')+'commit;');
   // Filter fixture IDs because earlier tests may leave unrelated published synthetic works.
   const readFeed=async(filter,flags=env)=>{let next=null,seen=[],round=0;do{const page=await api('list',{method:'GET',query:{filter,...(next?{beforeAt:next.publishedAt,beforeId:next.publicId}:{})},flags});assert(page.items.length<=12);for(const x of page.items){assert.deepEqual(Object.keys(x).sort(),['publicId','title','displayName','designImage','featured','publishedAt','remixAllowed'].sort());assert(!seen.includes(x.publicId));seen.push(x.publicId);}next=page.next;assert(++round<10);}while(next);return seen;};
   assert.deepEqual((await readFeed('all')).filter(x=>fixtureIds.includes(x)),feedIds);
   assert.deepEqual((await readFeed('featured')).filter(x=>fixtureIds.includes(x)),feedIds.filter((_,i)=>i%3===0));
   await api('list',{method:'GET',query:{filter:'invalid'},status:400});
   await api('list',{method:'GET',query:{beforeId:feedIds[0]},status:400});
   await api('list',{method:'GET',query:{beforeAt:'invalid',beforeId:feedIds[0]},status:400});
   await api('list',{method:'GET',query:{filter:'all'},flags:{...env,GALLERY_PUBLIC_ENABLED:'0'},status:404});
   const feedRemix=id=>api('remix',{method:'GET',query:{id,revision:'1'},flags:remixEnv});
   assert.equal((await feedRemix(feedIds[0])).source.publicId,feedIds[0]);
   assert.equal((await feedRemix(feedIds[1])).source.publicId,feedIds[1]);
   await api('revoke-remix',{body:{publicId:feedIds[1],expected:3}});
   await api('remix',{method:'GET',query:{id:feedIds[1],revision:'1'},flags:remixEnv,status:404});
   assert.equal((await api('detail',{method:'GET',query:{id:feedIds[1]}})).remixAllowed,false);
   await api('withdraw',{body:{publicId:feedIds[0],expected:3}});
   await api('remix',{method:'GET',query:{id:feedIds[0],revision:'1'},flags:remixEnv,status:404});
   assert(!(await readFeed('all')).includes(feedIds[0]));
   await api('detail',{method:'GET',query:{id:feedIds[0]},status:404});
   await api('design-image',{method:'GET',query:{id:feedIds[0],revision:'1'},status:404});
   assert(!(await directWorker('public_list',{p_filter:'all',p_before_at:null,p_before_id:null},cfg.ANON_KEY,cfg.ANON_KEY)).ok);
   ok('public feed 25 published fixtures, exact timestamp keyset, featured, invalid proof and consent visibility, withdrawal and direct RPC denial');

   // B migration candidate applies ONLY after all original schema gates, on disposable loopback.
   sql(fs.readFileSync(new URL('../supabase/gallery_manual_review.sql',import.meta.url),'utf8'));
   const manualAuditSource=fs.readFileSync(new URL('../supabase/gallery_manual_release_preflight.sql',import.meta.url),'utf8');
   const manualAudit=JSON.parse(sql(manualAuditSource));
   assert.equal(manualAudit.checks.length,13);assert.equal(manualAudit.ok,true,JSON.stringify(manualAudit.checks.filter(c=>!c.pass)));
   const manualDrift=JSON.parse(sql('begin; grant update(media_hash) on public.gallery_manual_media to service_role; '+manualAuditSource+' rollback;'));
   assert.equal(manualDrift.ok,false);assert.equal(manualDrift.checks.find(c=>c.id==='manual_media_exact_column_update').pass,false);
   const browserDrift=JSON.parse(sql('begin; grant select(media_hash) on public.gallery_manual_media to anon; '+manualAuditSource+' rollback;'));
   assert.equal(browserDrift.ok,false);assert.equal(browserDrift.checks.find(c=>c.id==='browser_table_and_column_denial').pass,false);
   assert.equal(JSON.parse(sql(manualAuditSource)).ok,true);
   ok('B exact catalog 9 tables / 38 RPC, manual update columns, browser grant drift rejection and rollback');
   sql("notify pgrst, 'reload schema'");
   let manualReady=false;
   for(let i=0;i<40;i++){
    const r=await fetchOrig(cfg.API_URL+'/rest/v1/rpc/gallery_manual_public_detail',{method:'POST',headers:{apikey:cfg.SERVICE_ROLE_KEY,Authorization:'Bearer '+cfg.SERVICE_ROLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_id:randomUUID()})});
    if(r.ok){assert.equal(await r.json(),null);manualReady=true;break;}await r.body?.cancel();await new Promise(r=>setTimeout(r,200));
   }
   assert(manualReady,'manual RPC schema not visible');
   const {testManualGallery}=await import('./gallery-manual-local.mjs');
   // Distinct RFC 5737 documentation IP for the new synthetic customer. No rate-limit bypass.
   await testManualGallery({api:(action,opts)=>api(action,{...opts,fixtureIp:'192.0.2.43'}),sql,owner,staff,inactive,outsider,env,design,fetchOrig,cfg});

   // GAL-06b: scale the real loopback DB and Storage, not the browser's mocked list.
   // All media are synthetic tiny fixtures uploaded through the Storage API; never edit storage.objects.
   const scaleCount=1000,scaleIds=Array.from({length:scaleCount+8},()=>randomUUID()).sort().reverse();
   const scaleStamp='2026-01-03T03:04:05.123456+00:00';
   const tUpload=performance.now();
   for(let start=0;start<scaleIds.length;start+=12)await Promise.all(scaleIds.slice(start,start+12).map(async fid=>{
    const r=await fetchOrig(cfg.API_URL+'/storage/v1/object/gallery-private/'+fid+'/'+sha+'.webp',{method:'POST',headers:{apikey:cfg.SERVICE_ROLE_KEY,Authorization:'Bearer '+cfg.SERVICE_ROLE_KEY,'Content-Type':'image/webp','x-upsert':'false'},body:png,signal:AbortSignal.timeout(30000)});
    assert(r.ok,'scale fixture Storage upload '+r.status);await r.body?.cancel();
   }));
   const uploadMs=Math.round(performance.now()-tUpload);
   // One transaction, set-based insert; test only, disposable database, no customer data.
   const tSeed=performance.now();
   sql(`begin;
     create temporary table gal_scale_fixture on commit drop as
      select value::uuid as id, ord::integer-1 as i from jsonb_array_elements_text(${quote(JSON.stringify(scaleIds))}::jsonb) with ordinality as x(value,ord);
     insert into public.gallery_works(public_id,management_hash,seq,latest)
      select id,${quote(hash('synthetic-scale-fixture'))},3,1 from gal_scale_fixture;
     insert into public.gallery_revisions(public_id,revision,request_id,content,content_hash,design_hash)
      select f.id,1,gen_random_uuid(),r.content,r.content_hash,r.design_hash from gal_scale_fixture f
       cross join public.gallery_revisions r where r.public_id=${quote(wid)} and r.revision=2;
     insert into public.gallery_design_proofs(public_id,revision,design_hash,content_hash,media_hash,object_key,verified_by,renderer_sha)
      select f.id,1,r.design_hash,r.content_hash,${quote(sha)},f.id::text||'/'||${quote(sha)}||'.webp',${quote(owner.id)},${quote(rendererSha)}
       from gal_scale_fixture f join public.gallery_revisions r on r.public_id=f.id and r.revision=1 where f.i not in (1000,1001);
     insert into public.gallery_events(public_id,seq,revision,action,actor)
      select id,2,1,'approve',${quote(owner.id)} from gal_scale_fixture where i not in (1002,1003);
     update public.gallery_works w set published=1,visibility='published',published_at=${quote(scaleStamp)},featured=(f.i%10=0)
       from gal_scale_fixture f where w.public_id=f.id and f.i not in (1004,1005,1006,1007);
     commit; analyze public.gallery_works; analyze public.gallery_revisions; analyze public.gallery_design_proofs; analyze public.gallery_events;`);
   const seedMs=Math.round(performance.now()-tSeed),scaleSet=new Set(scaleIds),expected=scaleIds.slice(0,scaleCount),report={count:scaleCount,uploadMs,seedMs,filters:[]};
   const timedFeed=async(filter,expectedIds)=>{
    let cursor=null,rounds=0;const seen=new Set(),actual=[],latencies=[],started=performance.now();
    do{
     const t=performance.now(),v=await api('list',{method:'GET',query:{filter,...(cursor?{beforeAt:cursor.publishedAt,beforeId:cursor.publicId}:{})}});
     latencies.push(performance.now()-t);assert(v.items.length<=12);
     for(const row of v.items){
      assert(!seen.has(row.publicId),'duplicate scale cursor row');seen.add(row.publicId);
      assert.deepEqual(Object.keys(row).sort(),['publicId','title','displayName','designImage','featured','publishedAt','remixAllowed'].sort());
      assert(!JSON.stringify(row).includes('PRIVATE'));
      if(scaleSet.has(row.publicId))actual.push(row.publicId);
     }
     if(v.next){assert.equal(v.items.length,12);assert.equal(v.next.publicId,v.items.at(-1).publicId);assert.equal(v.next.publishedAt,v.items.at(-1).publishedAt);}
     cursor=v.next;assert(++rounds<=Math.ceil((scaleCount+100)/12)+1,'unbounded cursor');
    }while(cursor);
    assert.deepEqual(actual,expectedIds,'complete scale keyset order and publication exclusion');
    const sorted=latencies.slice().sort((a,b)=>a-b);
    report.filters.push({filter,eligible:actual.length,requests:rounds,totalMs:Math.round(performance.now()-started),p50Ms:Math.round(sorted[Math.ceil(sorted.length*.5)-1]),p95Ms:Math.round(sorted[Math.ceil(sorted.length*.95)-1]),maxMs:Math.round(sorted.at(-1))});
   };
   await timedFeed('all',expected);await timedFeed('featured',expected.filter((_,i)=>i%10===0));
   // Validate a deep cursor and exact public detail parity on real data.
   const row=(await api('list',{method:'GET',query:{filter:'all',beforeAt:scaleStamp,beforeId:expected[899]}})).items[0];
   assert.equal(row.publicId,expected[900]);const detailScale=await api('detail',{method:'GET',query:{id:row.publicId}});const {story:unusedStory,...projected}=detailScale;assert.deepEqual(row,projected);
   for(const hiddenId of scaleIds.slice(scaleCount))await api('detail',{method:'GET',query:{id:hiddenId},status:404});
   assert(!(await directWorker('public_list',{p_filter:'all',p_before_at:scaleStamp,p_before_id:expected[899]},cfg.ANON_KEY,cfg.ANON_KEY)).ok);
   // Capture an actual planner result for the indexed keyset lookup, not a claimed plan for the full RPC.
   const plan=JSON.parse(sql(`explain (analyze,buffers,format json) select public_id,published_at from public.gallery_works where visibility='published' and (published_at,public_id)<(${quote(scaleStamp)}::timestamptz,${quote(expected[899])}::uuid) order by published_at desc,public_id desc limit 13`));
   report.keysetPlan=plan[0];report.scope='isolated loopback DB + REST + real synthetic Storage objects; not hosted timing';
   fs.mkdirSync('gallery-db-results',{recursive:true});fs.writeFileSync('gallery-db-results/scale-report.json',JSON.stringify(report,null,2));
   console.log('GAL-06b scale metrics '+JSON.stringify({count:report.count,uploadMs,seedMs,filters:report.filters}));
   ok('GAL-06b real loopback 1000 works, full keyset, featured, invalid proof/approval/private exclusion, deep detail parity, browser role denial');

  }finally{await context.close();await browser.close();}

 }finally{globalThis.fetch=fetchOrig;}

}
await main();
