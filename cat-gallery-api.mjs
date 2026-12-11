// GAL-02b isolated candidate. No public activation or renderer proof writer.
import {createHmac} from 'node:crypto';
import {isIP} from 'node:net';
import {credentialHash,validateSubmission,LIMITS,sha256,remixProjection} from './cat-gallery-contract.mjs';
import {manifest,decodeChunk,assembleStage} from './cat-gallery-stage.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const HASH=/^[0-9a-f]{64}$/;
const error=(status,code)=>{throw Object.assign(new Error(code),{status,code});};
const on=(env,k)=>env[k]==='1';
const cfg=env=>{const {SUPABASE_URL:url,SUPABASE_ANON_KEY:anon,SUPABASE_SERVICE_ROLE_KEY:service,GALLERY_MANAGEMENT_SECRET:hex,GALLERY_ORIGIN:origin}=env;if(!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url||'')||!anon||!service||!HASH.test(hex||'')||!/^https:\/\/[a-z0-9.-]+(?::\d+)?$/i.test(origin||''))error(503,'unavailable');return {url:url.replace(/\/$/,''),anon,service,secret:Buffer.from(hex,'hex'),origin};};
const obj=x=>x&&typeof x==='object'&&!Array.isArray(x)&&[Object.prototype,null].includes(Object.getPrototypeOf(x));
function fields(v,required,optional=[]){if(!obj(v)||required.some(k=>!Object.hasOwn(v,k))||Object.keys(v).some(k=>!required.includes(k)&&!optional.includes(k)))error(400,'invalid_fields');}
function body(req){let b=req.body;if(typeof b==='string'){if(Buffer.byteLength(b)>LIMITS.inlineBytes)error(413,'staged_upload_required');try{b=JSON.parse(b)}catch{error(400,'invalid_json');}}if(!obj(b))error(400,'invalid_json');if(Buffer.byteLength(JSON.stringify(b))>LIMITS.inlineBytes)error(413,'staged_upload_required');return b;}
function id(v){if(typeof v!=='string'||!UUID.test(v))error(400,'invalid_id');return v;}
function seq(v){if(!Number.isInteger(v)||v<1||v>2147483646)error(400,'invalid_revision');return v;}
function token(req){const v=req.headers?.['x-gallery-management'];if(typeof v!=='string')error(404,'not_found');return v;}
function proof(c,req,pid){try{return credentialHash(pid,token(req),c.secret)}catch{error(404,'not_found');}}
function rate(c,req,scope='gallery-rate-v1'){const ip=req.headers?.['x-vercel-forwarded-for'];const first=typeof ip==='string'?ip.split(',')[0].trim():'';return createHmac('sha256',c.secret).update(scope+'\0'+(isIP(first)?first:'unknown')).digest('hex');}
const errors={not_found:404,request_conflict:409,stale_revision:409,invalid_transition:409,unverified_design:409,forbidden:403,rate_limited:429,invalid_submission:400,invalid_action:400,revision_limit:429,gallery_capacity:503,invalid_chunk:400,incomplete_upload:409};
async function call(c,path,{method='GET',body,auth=c.service,key=c.service,binary=false}={}){const r=await fetch(c.url+path,{method,headers:{apikey:key,Authorization:'Bearer '+auth,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',signal:AbortSignal.timeout(12000)});if(binary){if(!r.ok){await r.body?.cancel();error(404,'not_found');}const max=2000000,reader=r.body?.getReader();if(!reader)error(404,'not_found');const chunks=[];let n=0;try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.length;if(n>max)error(404,'not_found');chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}return Buffer.concat(chunks,n);}
 let v;try{v=await r.json()}catch{error(502,'unavailable');}if(!r.ok){if(path==='/auth/v1/user')error(401,'unauthorized');const code=v?.message;if(Object.hasOwn(errors,code))error(errors[code],code);if(v?.code==='23505')error(404,'not_found');error(502,'unavailable');}return v;}
const rpc=(c,name,b)=>call(c,'/rest/v1/rpc/gallery_'+name,{method:'POST',body:b});
export async function putManual(c,key,bytes){
 const r=await fetch(c.url+'/storage/v1/object/gallery-private/'+key,{method:'POST',headers:{apikey:c.service,Authorization:'Bearer '+c.service,'Content-Type':'image/webp','x-upsert':'false'},body:bytes,redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!r.ok&&r.status!==409){
  // Storage versions may return 400 with a Duplicate code. Never overwrite.
  let v;try{v=await r.json()}catch{error(502,'unavailable');}
  if(r.status!==400||!(['Duplicate','ResourceAlreadyExists','23505'].includes(v?.code)||['409','Duplicate'].includes(String(v?.statusCode))))error(502,'unavailable');
 }else await r.body?.cancel();
}
export async function readManual(c,pid,v){
 if(!v||!HASH.test(v.mediaHash||'')||v.key!==pid+'/'+v.mediaHash+'.webp')error(409,'unverified_design');
 const bytes=await call(c,'/storage/v1/object/authenticated/gallery-private/'+v.key,{binary:true});
 if(sha256(bytes)!==v.mediaHash||bytes.length<20||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP'||bytes.readUInt32LE(4)+8!==bytes.length)error(409,'unverified_design');
 return bytes;
}
async function owner(c,req){const t=typeof req.headers?.authorization==='string'?req.headers.authorization.match(/^Bearer ([A-Za-z0-9._-]{1,8192})$/)?.[1]:null;if(!t)error(401,'unauthorized');const u=await call(c,'/auth/v1/user',{auth:t,key:c.anon});if(!UUID.test(u?.id||''))error(401,'unauthorized');return u.id;}
function validated(b){try{return validateSubmission(b)}catch(e){error(e.code==='design_too_large'?413:400,e.code==='design_too_large'?'staged_upload_required':'invalid_submission');}}
// Public B media only: immutable, already-verified bytes, never authorization.
const publicImageCache=new Map(),CACHE_MAX_BYTES=8*1024*1024,CACHE_MAX_ENTRIES=64,CACHE_TTL=60000;
let cacheBytes=0;
function removeCached(key){const entry=publicImageCache.get(key);if(entry){cacheBytes-=entry.bytes.length;publicImageCache.delete(key);}}
function cachedImage(key){
 const entry=publicImageCache.get(key);if(!entry)return null;
 if(entry.expires<=Date.now()){removeCached(key);return null;}
 publicImageCache.delete(key);publicImageCache.set(key,entry);return entry.bytes;
}
function rememberImage(key,bytes){
 if(bytes.length>CACHE_MAX_BYTES)return;
 const now=Date.now();for(const [k,v] of publicImageCache)if(v.expires<=now)removeCached(k);
 removeCached(key);while(publicImageCache.size>=CACHE_MAX_ENTRIES||cacheBytes+bytes.length>CACHE_MAX_BYTES)removeCached(publicImageCache.keys().next().value);
 publicImageCache.set(key,{bytes,expires:now+CACHE_TTL});cacheBytes+=bytes.length;
}
// ECO: bounded instance-local safeguards. They never replace fresh DB eligibility.
const pendingImages=new Map(),readBudgets=new Map();
const counters={hits:0,misses:0,coalesced:0,batches:0,limited:0};
const BATCH_MAX=6,BATCH_IMAGE_MAX=256*1024,INFLIGHT_MAX=16,READ_LIMIT=600,READ_WINDOW=60000,READ_BUCKETS=2048;
function publicBudget(c,req,cost,res){
 const raw=req.headers?.['x-vercel-forwarded-for'],ip=typeof raw==='string'?raw.split(',')[0].trim():'';
 // Only the platform IP header is used; no client X-Forwarded-For or persistent IP log.
 // Missing platform header cannot share one global visitor bucket.
 if(!isIP(ip))return;
 const key=rate(c,req,'gallery-public-eco-v1'),now=Date.now();
 let v=readBudgets.get(key);
 if(!v||v.until<=now){
  if(readBudgets.size>=READ_BUCKETS){for(const [k,b] of readBudgets)if(b.until<=now)readBudgets.delete(k);}
  if(readBudgets.size>=READ_BUCKETS){counters.limited++;res.setHeader('Retry-After','60');error(429,'rate_limited');}
  v={used:0,until:now+READ_WINDOW};readBudgets.set(key,v);
 }
 if(v.used+cost>READ_LIMIT){counters.limited++;res.setHeader('Retry-After',String(Math.max(1,Math.ceil((v.until-now)/1000))));error(429,'rate_limited');}
 v.used+=cost;
}
async function eligibleMedia(c,manual,pid,revision){
 const media=await rpc(c,manual?'manual_public_media':'public_media',{p_id:pid,p_revision:revision});
 if(!media||!HASH.test(media.hash||'')||media.key!==pid+'/'+media.hash+'.webp')error(404,'not_found');
 return media;
}
function sameMedia(a,b){return a.hash===b.hash&&a.key===b.key;}
async function verifiedBytes(c,media,manual){
 const key=c.url+'\0'+media.key+'\0'+media.hash;
 const hit=manual?cachedImage(key):null;
 if(hit){counters.hits++;return {bytes:hit,key,cache:'HIT'};}
 const existing=manual?pendingImages.get(key):null;
 if(existing){counters.coalesced++;return {bytes:await existing,key,cache:'COALESCED'};}
 if(manual&&pendingImages.size>=INFLIGHT_MAX)error(503,'unavailable');
 if(manual)counters.misses++;
 const download=(async()=>{
  const bytes=await call(c,'/storage/v1/object/authenticated/gallery-private/'+media.key,{binary:true});
  if(sha256(bytes)!==media.hash||bytes.length<20||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP'||bytes.readUInt32LE(4)+8!==bytes.length)error(404,'not_found');
  return bytes;
 })();
 if(manual)pendingImages.set(key,download);
 try{return {bytes:await download,key,cache:'MISS'};}finally{if(manual&&pendingImages.get(key)===download)pendingImages.delete(key);}
}
function batchTargets(raw){
 if(typeof raw!=='string'||raw.length>300)error(400,'invalid_fields');
 const targets=raw.split(',');if(!targets.length||targets.length>BATCH_MAX||new Set(targets).size!==targets.length)error(400,'invalid_fields');
 return targets.map(t=>{const [pid,r,...extra]=t.split(':');if(extra.length||!r||String(Number(r))!==r)error(400,'invalid_revision');return {publicId:id(pid),revision:seq(Number(r))};});
}
function resourceSnapshot(){
 const total=counters.hits+counters.misses+counters.coalesced;
 return {scope:'instance',cache:{entries:publicImageCache.size,bytes:cacheBytes,maxEntries:CACHE_MAX_ENTRIES,maxBytes:CACHE_MAX_BYTES,ttlSeconds:CACHE_TTL/1000,hits:counters.hits,misses:counters.misses,coalesced:counters.coalesced,hitRate:total?counters.hits/total:null},batches:counters.batches,limited:counters.limited,accountUsage:null};
}
function publicTiming(res,start,cache){res.setHeader('Server-Timing','gallery;dur='+Math.round(performance.now()-start)+(cache?', gallery_cache;desc="'+cache+'"':''));}
const submitArgs=s=>({p_request:s.requestId,p_content:s.content,p_content_hash:s.contentHash,p_design_hash:s.content.designHash});
export async function galleryHandler(req,res,env=process.env){
 res.setHeader('Cache-Control','no-store, max-age=0');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');
 try{
  const action=req.query?.action;if(typeof action!=='string')error(404,'not_found');
  // Management stays available when intake/public reads are disabled; explicit flag is required on first deployment.
  const manual=on(env,'GALLERY_MANUAL_REVIEW_ENABLED');
  const intake=on(env,'GALLERY_SUBMISSIONS_ENABLED'),management=on(env,'GALLERY_MANAGEMENT_ENABLED'),publicRead=on(env,'GALLERY_PUBLIC_ENABLED'),moderation=on(env,'GALLERY_MODERATION_ENABLED'),large=!manual&&on(env,'GALLERY_LARGE_UPLOAD_ENABLED'),publish=on(env,'GALLERY_PUBLISH_ENABLED')&&(manual||HASH.test(env.GALLERY_RENDERER_SHA||''));
  const capabilities=()=>{let ready=false;try{cfg(env);ready=true}catch{}return {submissions:ready&&intake&&management,management:ready&&management,publicRead:ready&&publicRead,largeUpload:ready&&intake&&management&&large,publish:ready&&moderation&&publish,remix:ready&&!manual&&publicRead&&on(env,'GALLERY_REMIX_ENABLED'),...(manual?{manualReview:true,imageBatch:ready&&publicRead}:{})};};
  if(req.method==='GET'&&action==='capabilities')return res.status(200).json(capabilities());
  // Initial page in one request. Disabled or unconfigured deployments never read works.
  if(req.method==='GET'&&action==='bootstrap'){
   const start=performance.now(),q=req.query;fields(q,['action'],['filter','id']);
   const detail=Object.hasOwn(q,'id');if(detail&&Object.hasOwn(q,'filter'))error(400,'invalid_submission');
   const filter=q.filter??'all';if(!['all','featured'].includes(filter))error(400,'invalid_submission');
   const pid=detail?id(q.id):null,caps=capabilities();let result=null;
   if(caps.publicRead){const c=cfg(env);if(manual)publicBudget(c,req,1,res);result=detail?await rpc(c,manual?'manual_public_detail':'public_detail',{p_id:pid}):await rpc(c,manual?'manual_public_list':'public_list',{p_filter:filter,p_before_at:null,p_before_id:null});}
   publicTiming(res,start);return res.status(200).json({capabilities:caps,result});
  }
  if(!intake&&!management&&!publicRead&&!moderation)error(404,'not_found');
  const c=cfg(env);
  if(req.method==='POST'){
   if(req.headers?.origin!==c.origin)error(403,'forbidden');
   if(typeof req.headers?.['content-type']!=='string'||!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']))error(415,'unsupported_media');
   const b=body(req);
   if(action==='manual-image'){
    if(!manual||!intake||!management)error(404,'not_found');
    fields(b,['publicId','expected','revision','mime','data']);
    const pid=id(b.publicId),expected=seq(b.expected),revision=seq(b.revision),mg=proof(c,req,pid);
    const gate=await rpc(c,'manual_upload_gate',{p_id:pid,p_expected:expected,p_revision:revision,p_management_hash:mg,p_bucket:rate(c,req,'gallery-manual-media-v1')});if(gate?.allowed!==true)error(403,'forbidden');
    try{
     const {storeManualImage}=await import('./cat-gallery-manual-media.mjs');
     const result=await storeManualImage({publicId:pid,expected,revision,managementHash:mg,mime:b.mime,data:b.data,rpc:(n,a)=>rpc(c,n,a),put:(k,v)=>putManual(c,k,v),read:k=>call(c,'/storage/v1/object/authenticated/gallery-private/'+k,{binary:true})});
     return res.status(200).json(result);
    }catch(e){if(e.code==='invalid_submission')error(400,e.code);if(e.code==='unverified_design')error(409,e.code);throw e;}
   }
   if(['manual-owner-input','manual-owner-image','manual-owner-preview','manual-owner-approve','manual-owner-publish'].includes(action)){
    if(!manual||!moderation||(action==='manual-owner-publish'&&!publish))error(404,'not_found');
    const isApprove=action==='manual-owner-approve',isPublish=action==='manual-owner-publish';
    fields(b,['publicId','expected','revision',...(isApprove?['designHash','contentHash','mediaHash','compared']:isPublish?['mediaHash']:[])]);
    if(isApprove&&(b.compared!==true||![b.designHash,b.contentHash,b.mediaHash].every(x=>typeof x==='string'&&HASH.test(x))))error(400,'invalid_submission');
    if(isPublish&&(typeof b.mediaHash!=='string'||!HASH.test(b.mediaHash)))error(400,'invalid_submission');
    const pid=id(b.publicId),actor=await owner(c,req),args={p_actor:actor,p_id:pid,p_expected:seq(b.expected),p_revision:seq(b.revision)};
    const v=await rpc(c,'manual_owner_input',args),bytes=await readManual(c,pid,v);
    if((isApprove||isPublish)&&v.mediaHash!==b.mediaHash)error(409,'unverified_design');
    if(isApprove){if(v.designHash!==b.designHash||v.contentHash!==b.contentHash)error(409,'unverified_design');return res.status(200).json(await rpc(c,'manual_approve',{...args,p_design_hash:b.designHash,p_content_hash:b.contentHash,p_media_hash:b.mediaHash}));}
    if(isPublish)return res.status(200).json(await rpc(c,'manual_publish',{...args,p_media_hash:b.mediaHash}));
    const current=await rpc(c,'manual_owner_input',args);
    if(current.mediaHash!==v.mediaHash||current.contentHash!==v.contentHash||current.designHash!==v.designHash||current.key!==v.key)error(409,'unverified_design');
    if(action==='manual-owner-image'){res.setHeader('Content-Type','image/webp');return res.status(200).send(bytes);}
    const {key,...snapshot}=current;
    // One authenticated request, one Storage read and the same post-read CAS.
    return res.status(200).json(action==='manual-owner-preview'?{...snapshot,image:{mime:'image/webp',data:bytes.toString('base64')}}:snapshot);
   }
   if(action==='manual-owner-reject'){
    if(!manual||!moderation)error(404,'not_found');
    fields(b,['publicId','expected','revision']);
    return res.status(200).json(await rpc(c,'transition',{p_id:id(b.publicId),p_expected:seq(b.expected),p_action:'reject',p_revision:seq(b.revision),p_actor:await owner(c,req),p_management_hash:null,p_enabled:null}));
   }
   if(['stage-reserve','stage-status','stage-put','stage-finish'].includes(action)){
    if(!intake||!management||!large)error(404,'not_found');
    const required=['publicId','requestId'];
    fields(b,action==='stage-reserve'?[...required,'totalBytes','rawHash']:action==='stage-put'?[...required,'part','data','hash']:required,action==='stage-reserve'?['expected']:[]);
    const pid=id(b.publicId),args={p_id:pid,p_request:id(b.requestId),p_management_hash:proof(c,req,pid)};
    if(action==='stage-reserve'){const m=manifest(b.totalBytes,b.rawHash);return res.status(200).json(await rpc(c,'stage_reserve',{...args,p_bucket:rate(c,req),p_total:m.totalBytes,p_raw_hash:m.rawHash,p_expected:b.expected===undefined?null:seq(b.expected)}));}
    if(action==='stage-status')return res.status(200).json(await rpc(c,'stage_info',args));
    if(action==='stage-put'){if(!Number.isInteger(b.part)||b.part<0||b.part>125)error(400,'invalid_chunk');decodeChunk(b.data,b.hash);return res.status(200).json(await rpc(c,'stage_put',{...args,p_part:b.part,p_data:b.data,p_hash:b.hash}));}
    const info=await rpc(c,'stage_info',args);
    if(info.receipt)return res.status(200).json(info.receipt);
    const s=await assembleStage(info,part=>rpc(c,'stage_part',{...args,p_part:part}));
    return res.status(200).json(await rpc(c,'stage_finish',{...args,p_raw_hash:info.rawHash,p_content:s.content,p_content_hash:s.contentHash,p_design_hash:s.content.designHash}));
   }
   if(action==='submit'||action==='revise'){
    if(!intake||!management)error(404,'not_found');
    fields(b,action==='submit'?['publicId','submission']:['publicId','submission','expected']);
    const pid=id(b.publicId),mg=proof(c,req,pid),s=validated(b.submission);
    if(manual&&s.content.consent.remix!==false)error(400,'invalid_submission');
    const args={p_id:pid,p_management_hash:mg,...submitArgs(s)};
    const v=action==='submit'?await rpc(c,'submit',{...args,p_bucket:rate(c,req)}):await rpc(c,'revise',{...args,p_expected:seq(b.expected)});
    return res.status(200).json(v);
   }
   if(action==='revise-story'){
    if(!intake||!management)error(404,'not_found');
    fields(b,['publicId','expected','requestId','title','author','story','consent']);
    const pid=id(b.publicId),mg=proof(c,req,pid),expected=seq(b.expected),requestId=id(b.requestId);
    fields(b.consent,['version','public','remix']);
    if(b.consent.version!=='gallery-consent-v1'||b.consent.public!==true||typeof b.consent.remix!=='boolean'||typeof b.title!=='string'||![...b.title].length||[...b.title].length>40||typeof b.author!=='string'||[...b.author].length>24||typeof b.story!=='string'||[...b.story].length>500)error(400,'invalid_submission');
    if(manual&&b.consent.remix!==false)error(400,'invalid_submission');
    const base=await rpc(c,'metadata_input',{p_id:pid,p_management_hash:mg,p_expected:expected,p_request:requestId});
    const s=validated({requestId,design:base.design,render:base.render,title:b.title,author:b.author,story:b.story,consent:b.consent});
    if(s.content.designHash!==base.designHash)error(409,'unverified_design');
    const args={p_id:pid,p_management_hash:mg,p_expected:expected,...submitArgs(s)};
    if(manual){const m=await rpc(c,'manual_metadata_media',{p_id:pid,p_management_hash:mg,p_expected:expected,p_request:requestId});await readManual(c,pid,m);return res.status(200).json(await rpc(c,'manual_revise_story',{...args,p_media_hash:m.mediaHash}));}
    return res.status(200).json(await rpc(c,'revise',args));
   }
   if(['owner-preview','owner-preview-request','owner-preview-image','owner-review'].includes(action)){
    if(manual||!moderation||!HASH.test(env.GALLERY_RENDERER_SHA||''))error(404,'not_found');
    const actor=await owner(c,req),review=action==='owner-review';
    fields(b,review?['publicId','expected','revision','decision']:['publicId','expected','revision']);
    const pid=id(b.publicId),args={p_actor:actor,p_id:pid,p_expected:seq(b.expected),p_revision:seq(b.revision),p_renderer_sha:env.GALLERY_RENDERER_SHA};
    if(review){if(!['approve','reject'].includes(b.decision))error(400,'invalid_action');return res.status(200).json(await rpc(c,'review_verified',{...args,p_action:b.decision}));}
    const params={...args,p_request:action==='owner-preview-request'},v=await rpc(c,'owner_preview',params);
    if(action!=='owner-preview-image')return res.status(200).json({state:v.state});
    if(v.state!=='ready'||!HASH.test(v.hash||'')||v.key!==pid+'/'+v.hash+'.webp')error(404,'not_found');
    const bytes=await call(c,'/storage/v1/object/authenticated/gallery-private/'+v.key,{binary:true});
    if(sha256(bytes)!==v.hash||bytes.length<20||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP'||bytes.readUInt32LE(4)+8!==bytes.length)error(404,'not_found');
    const current=await rpc(c,'owner_preview',params);if(current.state!=='ready'||current.hash!==v.hash||current.key!==v.key)error(404,'not_found');
    res.setHeader('Content-Type','image/webp');return res.status(200).send(bytes);
   }
   if(action==='feature'){
    if(!moderation)error(404,'not_found');fields(b,['publicId','expected','enabled']);if(typeof b.enabled!=='boolean')error(400,'invalid_submission');
    const actor=await owner(c,req);return res.status(200).json(await rpc(c,'transition',{p_id:id(b.publicId),p_expected:seq(b.expected),p_action:'feature',p_revision:null,p_actor:actor,p_management_hash:null,p_enabled:b.enabled}));
   }
   if(action==='owner-history'){
    if(!moderation)error(404,'not_found');fields(b,['publicId','expected','kind','before']);
    const actor=await owner(c,req);if(!['revisions','events'].includes(b.kind)||!Number.isInteger(b.before)||b.before<2||b.before>2147483646)error(400,'invalid_submission');
    return res.status(200).json(await rpc(c,'owner_history',{p_actor:actor,p_id:id(b.publicId),p_expected:seq(b.expected),p_kind:b.kind,p_before:b.before}));
   }
   if(action==='owner-resources'){
    if(!manual||!moderation)error(404,'not_found');fields(b,[]);const actor=await owner(c,req);
    // Reuse the existing active-owner RPC. Never expose its private result or any keys.
    await rpc(c,'owner_list',{p_actor:actor,p_offset:0,p_filter:'pending'});
    return res.status(200).json(resourceSnapshot());
   }
   if(action==='owner-list'||action==='owner-detail'){
    if(!moderation)error(404,'not_found');
    const actor=await owner(c,req);
    if(action==='owner-list'){fields(b,['offset','filter']);if(!Number.isInteger(b.offset)||b.offset<0||b.offset>1000||!['all','pending','published','closed'].includes(b.filter))error(400,'invalid_submission');return res.status(200).json(await rpc(c,'owner_list',{p_actor:actor,p_offset:b.offset,p_filter:b.filter}));}
    fields(b,['publicId','expected']);return res.status(200).json(await rpc(c,'owner_detail',{p_actor:actor,p_id:id(b.publicId),p_expected:seq(b.expected)}));
   }
   if(action==='rotate-management'){
    if(!management)error(404,'not_found');fields(b,['publicId','expected','newToken']);
    const pid=id(b.publicId),old=proof(c,req,pid);let next;
    try{next=credentialHash(pid,b.newToken,c.secret)}catch{error(400,'invalid_submission');}
    return res.status(200).json(await rpc(c,'rotate_management',{p_id:pid,p_expected:seq(b.expected),p_old_hash:old,p_new_hash:next}));
   }
   if(action==='manage-read'){
    if(!management)error(404,'not_found');fields(b,['publicId']);const pid=id(b.publicId);
    const v=await rpc(c,'manage_read',{p_id:pid,p_management_hash:proof(c,req,pid)});return res.status(200).json(v);
   }
   if(['withdraw','revoke-remix'].includes(action)){
    if(!management||(manual&&action==='revoke-remix'))error(404,'not_found');fields(b,['publicId','expected']);const pid=id(b.publicId);
    return res.status(200).json(await rpc(c,'transition',{p_id:pid,p_expected:seq(b.expected),p_action:action.replace('-','_'),p_revision:null,p_actor:null,p_management_hash:proof(c,req,pid),p_enabled:null}));
   }
   if(action==='publish'){
    if(manual||!moderation||!publish)error(404,'not_found');
    fields(b,['publicId','expected','revision']);const actor=await owner(c,req);
    return res.status(200).json(await rpc(c,'publish_verified',{p_id:id(b.publicId),p_expected:seq(b.expected),p_revision:seq(b.revision),p_actor:actor,p_renderer_sha:env.GALLERY_RENDERER_SHA}));
   }
   if(action==='hide'){
    if(!moderation)error(404,'not_found');fields(b,['publicId','expected']);
    const actor=await owner(c,req);
    return res.status(200).json(await rpc(c,'transition',{p_id:id(b.publicId),p_expected:seq(b.expected),p_action:'hide',p_revision:null,p_actor:actor,p_management_hash:null,p_enabled:null}));
   }
  }
  if(req.method==='GET'&&publicRead&&action==='list'){
   const q=req.query;fields(q,['action'],['filter','beforeAt','beforeId']);
   const filter=q.filter??'all',at=q.beforeAt??null,rawId=q.beforeId??null;
   if(!['all','featured'].includes(filter)||(at===null)!==(rawId===null))error(400,'invalid_submission');
   if(at!==null&&(typeof at!=='string'||! /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/.test(at)||!Number.isFinite(Date.parse(at))))error(400,'invalid_submission');
   if(manual)publicBudget(c,req,1,res);return res.status(200).json(await rpc(c,manual?'manual_public_list':'public_list',{p_filter:filter,p_before_at:at,p_before_id:rawId===null?null:id(rawId)}));
  }
  if(req.method==='GET'&&publicRead&&action==='detail'){
   const pid=id(req.query.id);if(manual)publicBudget(c,req,1,res);const v=await rpc(c,manual?'manual_public_detail':'public_detail',{p_id:pid});if(!v)error(404,'not_found');return res.status(200).json(v);
  }
  if(req.method==='GET'&&publicRead&&!manual&&on(env,'GALLERY_REMIX_ENABLED')&&action==='remix'){
   const q=req.query;fields(q,['action','id','revision']);const pid=id(q.id),revision=Number(q.revision);
   if(typeof q.revision!=='string'||String(revision)!==q.revision)error(400,'invalid_revision');seq(revision);
   const args={p_id:pid,p_revision:revision},source=await rpc(c,'remix_input',{...args,p_bucket:rate(c,req,'gallery-remix-rate-v1')});
   if(source?.limited===true)error(429,'rate_limited');
   if(!source||source.publicId!==pid||source.revision!==revision||!HASH.test(source.contentHash||''))error(404,'not_found');
   let copy;try{copy=remixProjection({publicId:pid,published:revision,visibility:'published',revoked:{remix:false},revisions:[{number:revision,review:'approved',content:source.content,contentHash:source.contentHash}]},revision);}catch{error(404,'not_found');}
   if(Buffer.byteLength(JSON.stringify(copy))>LIMITS.inlineBytes)error(404,'not_found');
   if(await rpc(c,'remix_current',{...args,p_content_hash:source.contentHash})!==true)error(404,'not_found');
   return res.status(200).json(copy);
  }
  if(req.method==='GET'&&publicRead&&manual&&action==='image-batch'){
   fields(req.query,['action','targets']);const targets=batchTargets(req.query.targets);publicBudget(c,req,targets.length,res);counters.batches++;
   const start=performance.now();
   // First verify each item, then fetch only matching immutable bytes. Failures are per item.
   const prepared=await Promise.all(targets.map(async t=>{
    try{const media=await eligibleMedia(c,true,t.publicId,t.revision),result=await verifiedBytes(c,media,true);
     return {t,media,result};
    }catch(e){return {t,error:e.status===404?'not_found':'retry'};}
   }));
   // Recheck ALL successful entries after shared/batched downloads, including cache hits.
   const items=await Promise.all(prepared.map(async x=>{
    const t=x.t;if(x.error)return {...t,status:x.error};
    try{const current=await eligibleMedia(c,true,t.publicId,t.revision);
     if(!sameMedia(current,x.media))return {...t,status:'not_found'};
     const {bytes,key,cache}=x.result;
     if(cache!=='HIT')rememberImage(key,bytes);
     if(bytes.length>BATCH_IMAGE_MAX)return {...t,status:'single'};
     return {...t,status:'ok',mime:'image/webp',data:bytes.toString('base64')};
    }catch(e){return {...t,status:e.status===404?'not_found':'retry'};}
   }));
   publicTiming(res,start);return res.status(200).json({items});
  }
  if(req.method==='GET'&&publicRead&&action==='design-image'){
   fields(req.query,['action','id','revision']);
   const pid=id(req.query.id),revision=Number(req.query.revision);if(typeof req.query.revision!=='string'||String(revision)!==req.query.revision)error(400,'invalid_revision');seq(revision);
   if(manual)publicBudget(c,req,1,res);
   const start=performance.now(),media=await eligibleMedia(c,manual,pid,revision);
   const {bytes,key,cache}=await verifiedBytes(c,media,manual);
   if(cache!=='HIT'){
    const current=await eligibleMedia(c,manual,pid,revision);if(!sameMedia(current,media))error(404,'not_found');
    if(manual)rememberImage(key,bytes);
   }
   publicTiming(res,start,cache);res.setHeader('Content-Type','image/webp');return res.status(200).send(bytes);
  }
  error(404,'not_found');
 }catch(e){const status=Number.isInteger(e?.status)?e.status:502;return res.status(status).json({error:status===502?'unavailable':e.code||'unavailable'});}
}
