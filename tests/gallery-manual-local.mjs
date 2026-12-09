// Run after original local-stack regression, with the additive migration installed.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {randomUUID,randomBytes} from 'node:crypto';
import sharp from 'sharp';
import {validateSubmission,credentialHash,sha256} from '../cat-gallery-contract.mjs';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
import {normalizeManualCandidate} from '../cat-gallery-manual.mjs';
import {galleryHandler} from '../cat-gallery-api.mjs';
const cfg=JSON.parse(fs.readFileSync(process.env.CAT_LOCAL_STATUS,'utf8'));
assert.equal(cfg.API_URL,'http://127.0.0.1:54321');assert.match(cfg.DB_URL,/^postgresql:\/\/postgres:[^@]+@127\.0\.0\.1:54322\/postgres$/);
const sql=q=>execFileSync('psql',[cfg.DB_URL,'-X','-qAt','-v','ON_ERROR_STOP=1','-c',q],{encoding:'utf8'}).trim();
const quote=v=>"'"+String(v).replaceAll("'","''")+"'";
const real=globalThis.fetch,origin='https://fixture.test',db='https://fixture.supabase.co',secret=randomBytes(32),token=randomBytes(32).toString('base64url'),pid=randomUUID();
const env={SUPABASE_URL:db,SUPABASE_ANON_KEY:cfg.ANON_KEY,SUPABASE_SERVICE_ROLE_KEY:cfg.SERVICE_ROLE_KEY,GALLERY_MANAGEMENT_SECRET:secret.toString('hex'),GALLERY_ORIGIN:origin,GALLERY_MANUAL_REVIEW_ENABLED:'1',GALLERY_MANAGEMENT_ENABLED:'1',GALLERY_SUBMISSIONS_ENABLED:'1',GALLERY_MODERATION_ENABLED:'1',GALLERY_PUBLISH_ENABLED:'1',GALLERY_PUBLIC_ENABLED:'1',GALLERY_LARGE_UPLOAD_ENABLED:'1',GALLERY_REMIX_ENABLED:'1'};
globalThis.fetch=(u,o)=>{assert.equal(new URL(u).origin,db);return real(cfg.API_URL+new URL(u).pathname+new URL(u).search,o);};
async function raw(p,{method='GET',key=cfg.SERVICE_ROLE_KEY,auth=key,body}={}){return real(cfg.API_URL+p,{method,headers:{apikey:key,Authorization:'Bearer '+auth,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error'});}
async function user(role){const email=role+'-'+randomUUID()+'@example.test',password=randomBytes(24).toString('hex');let r=await raw('/auth/v1/admin/users',{method:'POST',body:{email,password,email_confirm:true}});assert(r.ok);const id=(await r.json()).id;if(role!=='outsider')sql('insert into public.studio_members(user_id,role,active) values('+quote(id)+','+quote(role==='inactive'?'owner':role)+','+(role!=='inactive')+')');r=await raw('/auth/v1/token?grant_type=password',{method:'POST',key:cfg.ANON_KEY,body:{email,password}});assert(r.ok);return {id,token:(await r.json()).access_token};}
async function api(action,body,{method='POST',status=200,auth,mg=token,query={},config=env}={}){
 const result={status:0,headers:{},value:null};
 const res={setHeader(k,v){result.headers[k]=v;},status(n){result.status=n;return this;},json(v){result.value=v;return this;},send(v){result.value=v;return this;}};
 await galleryHandler({method,query:{action,...query},headers:{origin,'content-type':'application/json','x-gallery-management':mg,'x-vercel-forwarded-for':'192.0.2.81',...(auth?{authorization:'Bearer '+auth}:{})},body},res,config);
 assert.equal(result.status,status,action+' '+JSON.stringify(Buffer.isBuffer(result.value)?'binary':result.value));assert.match(result.headers['Cache-Control'],/no-store/);return result.value;
}
// PostgREST may reload its schema cache asynchronously after additive SQL DDL.
let schemaReady=false;
for(let i=0;i<40;i++){
 const r=await raw('/rest/v1/rpc/gallery_manual_input',{method:'POST',body:{p_actor:randomUUID(),p_id:randomUUID(),p_expected:1,p_revision:1}});
 const v=await r.json();
 if(v.message==='forbidden'){schemaReady=true;break;}
 if(v.code!=='PGRST202')throw Error('unexpected manual schema readiness response '+r.status);
 await new Promise(r=>setTimeout(r,250));
}
assert(schemaReady,'manual schema cache unavailable');
const audit=fs.readFileSync(new URL('../supabase/gallery_manual_preflight.sql',import.meta.url),'utf8');
const report=JSON.parse(sql(audit));assert.equal(report.ok,true,JSON.stringify(report.checks.filter(c=>!c.pass)));assert.equal(report.checks.length,14);
const drift=JSON.parse(sql('begin; grant update(media_hash) on public.gallery_manual_candidates to service_role; '+audit+' rollback;'));
assert.equal(drift.ok,false);assert.equal(drift.checks.find(c=>c.id==='manual_candidate_immutable_columns').pass,false);
assert.equal(JSON.parse(sql(audit)).ok,true);
console.log('PASS B exact 9-table 31-RPC catalog audit, manual provenance, immutable candidate grants and rolled-back drift');
const owner=await user('owner'),staff=await user('staff'),inactive=await user('inactive'),outsider=await user('outsider');
const ear={mode:1,cols:['cream','cream','cream'],zones:Object.fromEntries(['leftEar','rightEar','leftForehead','rightForehead','centerForehead','leftCheek','rightCheek','muzzle'].map(k=>[k,0])),join:'meet',finish:'solid',muzzle:0,stripe:0,unpaintedBase:true,drawing:[]};
const design={format:'MILUBANBAN-CAT-DESIGN-V4',version:4,revision:'5.0.1',same:true,left:ear,right:ear,geometry:normalizeGeometry({}),palette:[{id:'cream',name:'QA',hex:'#E9D9C8',enabled:true}]};
const submission={requestId:randomUUID(),design,title:'QA manual image',story:'',consent:{version:'gallery-consent-v1',public:true,remix:false},render:{renderer:'catlab-2d-v1',pigment:'natural',pearls:true}};
const s=validateSubmission(submission),q={publicId:pid,expected:1,revision:1},own={auth:owner.token};
const png=await sharp({create:{width:1024,height:512,channels:4,background:'#e9d9c8'}}).png().toBuffer(),data=png.toString('base64'),media={...q,mime:'image/png',data};
const normalized=await normalizeManualCandidate(data,'image/png');
await assert.rejects(normalizeManualCandidate(data+'!','image/png'));
await assert.rejects(normalizeManualCandidate(data,'image/svg+xml'));
const caps=await api('capabilities',null,{method:'GET'});assert.equal(caps.manualReview,true);assert.equal(caps.largeUpload,false);assert.equal(caps.remix,false);
await api('manual-image',media,{status:404,config:{...env,GALLERY_MANUAL_REVIEW_ENABLED:'0'}});
await api('submit',{publicId:pid,submission});
await api('manual-image',media,{mg:randomBytes(32).toString('base64url'),status:404});
await api('manual-image',{...media,expected:2},{status:409});
await api('manual-image',{...media,data:'bad'},{status:400});
const missing=await api('manual-owner-input',q,own);assert.equal(missing.state,'missing');assert.equal(missing.designHash,s.content.designHash);
await api('manual-owner-review',{...q,decision:'approve',designHash:missing.designHash,contentHash:missing.contentHash,mediaHash:null,confirmed:true},{...own,status:409});
const receipt=await api('manual-image',media);assert.equal(receipt.mediaHash,normalized.hash);assert.deepEqual(await api('manual-image',media),receipt);
const alternate=await sharp({create:{width:1024,height:512,channels:4,background:'#b0a394'}}).png().toBuffer();
await api('manual-image',{...media,data:alternate.toString('base64')},{status:409});
for(const u of [staff,inactive,outsider])await api('manual-owner-input',q,{auth:u.token,status:403});
const v=await api('manual-owner-input',q,own);assert.equal(v.state,'ready');assert.equal(v.mediaHash,normalized.hash);assert.deepEqual(v.design,s.content.design);assert(!('key'in v));
const read=await api('manual-owner-image',q,own);assert.deepEqual(read,normalized.webp);
const key=pid+'/'+normalized.hash+'.webp';
const denied=await raw('/storage/v1/object/authenticated/gallery-private/'+key,{key:cfg.ANON_KEY,auth:owner.token});assert(!denied.ok);
for(const u of [owner,staff,outsider]){const r=await raw('/rest/v1/rpc/gallery_manual_input',{method:'POST',key:cfg.ANON_KEY,auth:u.token,body:{p_actor:owner.id,p_id:pid,p_expected:1,p_revision:1}});assert(!r.ok);}
assert.equal(sql("select count(*) from public.gallery_design_proofs where public_id="+quote(pid)),'0');
const review={...q,decision:'approve',designHash:v.designHash,contentHash:v.contentHash,mediaHash:v.mediaHash,confirmed:true};
await api('manual-owner-review',{...review,confirmed:false},{...own,status:409});await api('manual-owner-review',{...review,mediaHash:'a'.repeat(64)},{...own,status:409});await api('publish',q,{...own,status:409});await api('owner-preview-request',q,{...own,status:404});
await api('manual-owner-review',review,own);
assert.equal(sql("select count(*) from public.gallery_design_proofs where public_id="+quote(pid)+" and manual_verified and renderer_sha is null"),'1');
await api('detail',null,{method:'GET',query:{id:pid},status:404});
await api('publish',{...q,expected:2},own);
const detail=await api('detail',null,{method:'GET',query:{id:pid}});assert.equal(detail.publicId,pid);assert(!('design'in detail));assert.equal(detail.remixAllowed,false);
assert.deepEqual(await api('design-image',null,{method:'GET',query:{id:pid,revision:'1'}}),normalized.webp);
await api('remix',null,{method:'GET',query:{id:pid,revision:'1'},status:404});
// Story-only revision must reuse the identical candidate bytes, NOT inherit the
// previous version's manual approval. The currently published version stays unchanged.
const storyRev={publicId:pid,expected:3,requestId:randomUUID(),title:'QA revised title',author:'',story:'QA second story',consent:submission.consent};
const changed=await api('revise-story',storyRev);assert.equal(changed.revision,2);assert.equal(changed.seq,4);
assert.equal((await api('detail',null,{method:'GET',query:{id:pid}})).title,submission.title);
const q2={publicId:pid,expected:4,revision:2},v2=await api('manual-owner-input',q2,own);
assert.equal(v2.state,'ready');assert.equal(v2.mediaHash,v.mediaHash);assert.equal(v2.designHash,v.designHash);assert.notEqual(v2.contentHash,v.contentHash);
assert.deepEqual(await api('manual-owner-image',q2,own),normalized.webp);
assert.equal(sql("select count(*) from public.gallery_design_proofs where public_id="+quote(pid)+" and revision=2"),'0');
await api('publish',q2,{...own,status:409});
await api('manual-owner-review',{...q2,decision:'approve',confirmed:true,designHash:v.designHash,contentHash:v.contentHash,mediaHash:v.mediaHash},{...own,status:409});
await api('manual-owner-review',{...q2,decision:'approve',confirmed:true,designHash:v2.designHash,contentHash:v2.contentHash,mediaHash:v2.mediaHash},own);
await api('publish',{...q2,expected:5},own);
assert.equal((await api('detail',null,{method:'GET',query:{id:pid}})).title,storyRev.title);
assert.deepEqual(await api('design-image',null,{method:'GET',query:{id:pid,revision:'2'}}),normalized.webp);
await api('design-image',null,{method:'GET',query:{id:pid,revision:'1'},status:404});
await api('withdraw',{publicId:pid,expected:6});await api('detail',null,{method:'GET',query:{id:pid},status:404});await api('design-image',null,{method:'GET',query:{id:pid,revision:'2'},status:404});
await api('manual-owner-input',{...q2,expected:7},{...own,status:409});
console.log('PASS B metadata-only revision reuses exact private bytes but requires new content-bound manual approval and publish');
assert.equal(sql("select relrowsecurity from pg_class where oid='public.gallery_manual_candidates'::regclass"),'t');
assert.equal(sql("select count(*) from pg_proc where pronamespace='public'::regnamespace and proname like 'gallery_manual_%' and (prosecdef or has_function_privilege('anon',oid,'EXECUTE') or has_function_privilege('authenticated',oid,'EXECUTE') or not has_function_privilege('service_role',oid,'EXECUTE'))"),'0');
console.log('PASS B manual candidate normalization, scoped immutable reservation, real private storage, owner comparison confirmation, proof provenance, separate publish, withdrawal and held features denied (synthetic image; UI comparison not tested)');
