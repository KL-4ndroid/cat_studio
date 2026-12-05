// V1.4a.2a server-only candidate. Existing staff() authenticated the request; feature flag checked by api/studio.js.
// Gated internal upload lifecycle. No delete, publication or customer data operations.
import {createHash} from 'node:crypto';
import {verifyReservationBytes} from './cat-physical-upload-verify.mjs';
import {decodePhotoPair} from './cat-physical-decode.mjs';
import {persistVerifiedPair,checkPermanentPair} from './cat-physical-upload-finalize.mjs';
import {seedCatalog,registerWork,appendRevision} from './cat-physical-catalog.mjs';
import manifest from './inspiration-assets/manifest.json' with {type:'json'};
export function runtimeReady(){return manifest?.version===1&&Array.isArray(manifest.photos)&&manifest.photos.length===19&&seedCatalog(manifest).works.length===19;}
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,HEX=/^[a-f0-9]{64}$/;
const WORK_FIELDS='id,display_no,name,legacy_id,normalized_sha,normalized_bytes,created_at';
const BUCKET='studio-physical-private',MAX_SOURCE=12*1024*1024,MAX_NORMALIZED=2000000;
const LEGACY_HASHES=new Set(manifest.photos.map(p=>p.sha256));
async function reserveUpload({c,a,req,call,fail,payload}){
 // Separate flag: do NOT enable until finalization and orphan cleanup are verified.
 if(process.env.STUDIO_PHYSICAL_UPLOAD_ENABLED!=='1')fail(503,'照片上傳尚未啟用');
 const b=payload(req),name=typeof b.name==='string'?b.name.trim():'';
 const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
 if(!UUID.test(b.requestId||'')||!name||name.length>60||!HEX.test(b.sourceSha||'')||!HEX.test(b.normalizedSha||'')||!['image/png','image/jpeg','image/webp'].includes(b.mime)||!integer(b.sourceBytes,1,MAX_SOURCE)||!integer(b.normalizedBytes,1,MAX_NORMALIZED)||!integer(b.width,1,24000000)||!integer(b.height,1,24000000)||b.width*b.height>24000000)fail(400,'照片上傳資料不符');
 if(LEGACY_HASHES.has(b.sourceSha)||LEGACY_HASHES.has(b.normalizedSha))fail(409,'此照片已存在於原始19款');
 const r=await call(c,'/rest/v1/rpc/studio_physical_reserve_upload',{method:'POST',body:{p_actor:a.id,p_request:b.requestId,p_name:name,p_source_sha:b.sourceSha,p_normalized_sha:b.normalizedSha,p_mime:b.mime,p_source_bytes:b.sourceBytes,p_width:b.width,p_height:b.height,p_normalized_bytes:b.normalizedBytes}});
 if(!UUID.test(r?.id||'')||r.actor!==a.id||r.request_id!==b.requestId||r.source_sha!==b.sourceSha||r.normalized_sha!==b.normalizedSha||r.name!==name||r.source_mime!==b.mime||r.source_bytes!==b.sourceBytes||r.source_width!==b.width||r.source_height!==b.height||r.normalized_bytes!==b.normalizedBytes||!Number.isFinite(Date.parse(r.expires_at))||Date.parse(r.expires_at)<=Date.now()+2*3600000)fail(502,'上傳預約回應不符');
 // Signed upload capability is restricted to this staging object. Never sign final keys.
 async function sign(file){
  const key='staging/'+r.id+'/'+file,path='/object/upload/sign/'+BUCKET+'/'+key;
  const response=await fetch(c.url+'/storage/v1'+path,{method:'POST',headers:{apikey:c.service,Authorization:'Bearer '+c.service,'Content-Type':'application/json','x-upsert':'false'},body:'{}',signal:AbortSignal.timeout(12000),redirect:'error'});
  let data;try{data=await response.json()}catch{}
  if(!response.ok||typeof data?.url!=='string')fail(502,'無法建立暫存上傳連結，請以同一請求重試');
  let url;try{url=new URL(c.url+'/storage/v1'+data.url)}catch{fail(502,'上傳連結格式不符')}
  if(url.origin!==c.url||url.pathname!=='/storage/v1'+path||!url.searchParams.get('token')||Array.from(url.searchParams.keys()).length!==1||url.hash)fail(502,'上傳連結格式不符');
  return {key,url:url.href};
 }
 const [source,normalized]=await Promise.all([sign('original'),sign('normalized.png')]);
 return {reservationId:r.id,expiresAt:r.expires_at,source,normalized,uploadTokenLifetimeSeconds:7200,finalized:false};
}
async function loadUpload({c,a,req,call,fail,payload}){
 if(process.env.STUDIO_PHYSICAL_UPLOAD_ENABLED!=='1')fail(503,'照片上傳尚未啟用');
 const b=payload(req);if(typeof b.reservationId!=='string'||!UUID.test(b.reservationId))fail(400,'上傳預約識別碼不符');
 const rows=await call(c,'/rest/v1/studio_physical_uploads?id=eq.'+b.reservationId+'&actor=eq.'+a.id+'&select=id,actor,name,source_sha,normalized_sha,source_mime,source_bytes,source_width,source_height,normalized_bytes,expires_at');
 const r=rows?.[0];if(!r||r.actor!==a.id||r.id!==b.reservationId)fail(404,'找不到上傳預約');
 return r;
}
// Recovery lookup is scoped to the authenticated actor, and never signs a URL or writes storage.
async function uploadStatus({c,a,req,call,fail,payload}){
 if(process.env.STUDIO_PHYSICAL_UPLOAD_ENABLED!=='1')fail(503,'照片上傳尚未啟用');
 const b=payload(req);if(typeof b.requestId!=='string'||!UUID.test(b.requestId))fail(400,'上傳請求識別碼不符');
 const rows=await call(c,'/rest/v1/studio_physical_uploads?request_id=eq.'+b.requestId+'&actor=eq.'+a.id+'&select=id,actor,request_id,name,source_sha,normalized_sha,source_mime,source_bytes,source_width,source_height,normalized_bytes,expires_at');
 const r=rows?.[0];if(!r||r.actor!==a.id||r.request_id!==b.requestId)fail(404,'找不到此帳號的上傳預約');
 if(!UUID.test(r.id)||!Number.isFinite(Date.parse(r.expires_at)))fail(502,'上傳預約資料不符');
 const works=await call(c,'/rest/v1/studio_physical_works?id=eq.'+r.id+'&select=id,created_by,source_sha,normalized_sha,display_no');
 const w=works?.[0];if(w&&(w.id!==r.id||w.created_by!==a.id||w.source_sha!==r.source_sha||w.normalized_sha!==r.normalized_sha||!Number.isInteger(w.display_no)||w.display_no<20))fail(409,'既有作品資料與預約不符');
 return {reservationId:r.id,expiresAt:r.expires_at,canResign:Date.parse(r.expires_at)>Date.now()+7500000,committed:!!w,request:{requestId:r.request_id,name:r.name,sourceSha:r.source_sha,normalizedSha:r.normalized_sha,mime:r.source_mime,sourceBytes:r.source_bytes,width:r.source_width,height:r.source_height,normalizedBytes:r.normalized_bytes}};
}
function checkExpiry(r,fail){if(!Number.isFinite(Date.parse(r.expires_at))||Date.parse(r.expires_at)<=Date.now())fail(409,'上傳預約已過期')}
async function decodeUpload(c,r,fail){
 // Do not treat envelope validation alone as full decoding. Missing native runtime fails closed.
 let sharp;try{sharp=(await import('sharp')).default}catch{fail(503,'圖片解碼器尚未就緒')}
 const verified=await verifyReservationBytes(c,r),decoded=await decodePhotoPair(verified,r,sharp);
 return {verified,decoded};
}
async function verifyUpload(ctx){
 const {c,fail}=ctx,r=await loadUpload(ctx);checkExpiry(r,fail);
 const {verified,decoded}=await decodeUpload(c,r,fail);
 return {reservationId:r.id,bytesVerified:true,source:{sha256:verified.source.sha256,bytes:verified.source.size,mime:verified.source.mime,...decoded.source},normalized:{sha256:verified.normalized.sha256,bytes:verified.normalized.size,...decoded.normalized},decoded:true,correspondenceVerified:decoded.correspondenceVerified,finalized:false};
}
async function finalizeUpload(ctx){
 const {c,a,call,fail}=ctx,r=await loadUpload(ctx);
 if(LEGACY_HASHES.has(r.source_sha)||LEGACY_HASHES.has(r.normalized_sha))fail(409,'此照片已存在於原始19款');
 // After a successful commit with a lost response, retry does not require staging files.
 const existing=await call(c,'/rest/v1/studio_physical_works?id=eq.'+r.id+'&select=id,display_no,created_by,source_sha,normalized_sha,source_key,normalized_key');
 if(existing?.length){
  const w=existing[0];if(w.id!==r.id||w.created_by!==a.id||w.source_sha!==r.source_sha||w.normalized_sha!==r.normalized_sha||w.source_key!==r.id+'/original'||w.normalized_key!==r.id+'/normalized.png')fail(409,'既有作品資料與預約不符');
  await checkPermanentPair(c,r);
 }else{
  checkExpiry(r,fail);
  const {verified,decoded}=await decodeUpload(c,r,fail);
  checkExpiry(r,fail);
  await persistVerifiedPair(c,r,verified,decoded);
 }
 // The transaction rechecks membership, hashes, expiry, duplicate photos and final metadata.
 const w=await call(c,'/rest/v1/rpc/studio_physical_commit_upload',{method:'POST',body:{p_actor:a.id,p_reservation:r.id,p_source_sha:r.source_sha,p_normalized_sha:r.normalized_sha}});
 if(w?.id!==r.id||w.created_by!==a.id||!Number.isInteger(w.display_no)||w.display_no<20||w.source_sha!==r.source_sha||w.normalized_sha!==r.normalized_sha||w.source_key!==r.id+'/original'||w.normalized_key!==r.id+'/normalized.png')fail(502,'作品建立結果不符，請以同一預約重試');
 return {reservationId:r.id,finalized:true,work:{id:w.id,display_no:w.display_no,name:w.name,normalized_sha:w.normalized_sha,created_at:w.created_at}};
}
const PHOTO_TTL=60;
async function signPhoto(c,w,kind,fail){
 if(!['original','normalized'].includes(kind))fail(400,'照片類型不符');
 if(w.legacy_id){
  const p=manifest.photos.find(p=>p.id===w.legacy_id);
  if(!p||p.sha256!==w.normalized_sha||p.bytes!==w.normalized_bytes||!/^cat-\d{2}\.png$/.test(p.file))fail(409,'原始照片版本不符');
  // Historical files are already public website assets, not newly uploaded private originals.
  return {workId:w.id,kind,publicLegacy:true,url:'/inspiration-assets/'+p.file,expiresIn:null};
 }
 if(!UUID.test(w.id||''))fail(502,'作品識別不符');
 const key=w.id+'/'+(kind==='original'?'original':'normalized.png'),path='/object/sign/'+BUCKET+'/'+key;
 let r,data;
 try{r=await fetch(c.url+'/storage/v1'+path,{method:'POST',headers:{apikey:c.service,Authorization:'Bearer '+c.service,'Content-Type':'application/json'},body:JSON.stringify({expiresIn:PHOTO_TTL}),redirect:'error',signal:AbortSignal.timeout(12000)});data=await r.json()}catch{fail(502,'無法建立照片連結')}
 if(!r.ok||typeof data?.signedURL!=='string')fail(502,'無法建立照片連結');
 let url;try{url=new URL(c.url+'/storage/v1'+data.signedURL)}catch{fail(502,'照片連結格式不符')}
 if(url.origin!==c.url||url.pathname!=='/storage/v1'+path||!url.searchParams.get('token')||Array.from(url.searchParams.keys()).length!==1||url.hash)fail(502,'照片連結格式不符');
 return {workId:w.id,kind,publicLegacy:false,url:url.href,expiresIn:PHOTO_TTL};
}
async function cleanupUpload({c,a,req,call,fail,payload,action}){
 if(a.role!=='owner')fail(403,'只有管理者可管理暫存清理');
 const b=payload(req);if(typeof b.reservationId!=='string'||!UUID.test(b.reservationId))fail(400,'上傳預約識別碼不符');
 const id=b.reservationId,staging=['staging/'+id+'/original','staging/'+id+'/normalized.png'],final=[id+'/original',id+'/normalized.png'];
 async function plan(){
  const p=await call(c,'/rest/v1/rpc/studio_physical_cleanup_plan',{method:'POST',body:{p_actor:a.id,p_reservation:id}});
  if(p?.reservationId!==id||typeof p.committed!=='boolean'||!Number.isFinite(Date.parse(p.expiresAt))||Date.parse(p.expiresAt)+86400000>Date.now()||!Array.isArray(p.keys)||new Set(p.keys).size!==p.keys.length||p.keys.some(k=>!(p.committed?staging:[...staging,...final]).includes(k)))fail(502,'清理清單不符，未刪除任何照片');
  return {reservationId:id,committed:p.committed,expiresAt:p.expiresAt,keys:p.keys.slice().sort()};
 }
 const p=await plan(),fingerprint=createHash('sha256').update(JSON.stringify(p)).digest('hex');
 if(action==='physical-cleanup-plan')return {...p,fingerprint,deleted:false};
 if(process.env.STUDIO_PHYSICAL_CLEANUP_ENABLED!=='1')fail(503,'照片清理尚未啟用');
 if(b.confirm!==true||b.fingerprint!==fingerprint)fail(409,'清理清單已有變更，請重新確認');
 if(!p.keys.length)return {...p,deleted:false,remaining:[]};
 // No wildcard, no recursive removal, no SQL deletion. All candidate keys were reconstructed and validated.
 let response;try{response=await fetch(c.url+'/storage/v1/object/'+BUCKET,{method:'DELETE',headers:{apikey:c.service,Authorization:'Bearer '+c.service,'Content-Type':'application/json'},body:JSON.stringify({prefixes:p.keys}),redirect:'error',signal:AbortSignal.timeout(20000)})}catch{}
 try{await response?.body?.cancel()}catch{}
 const after=await plan();
 if(after.committed!==p.committed||after.keys.length)fail(409,'清理尚未完整確認，請重新檢查清單');
 return {reservationId:id,committed:p.committed,deleted:true,remaining:[]};
}
const HISTORY_FIELDS='work_id,revision,parent_revision,palette_version,photo_sha,created_at';
export async function physicalAction({c,a,user,req,action,call,fail,payload,versionById,pub,geometry,canonical,legacyMvp=false}){
 const id=()=>{const v=req.query?.id;if(typeof v!=='string'||!UUID.test(v))fail(400,'作品識別碼不符');return v};
 const work=async id=>{const r=await call(c,'/rest/v1/studio_physical_works?id=eq.'+id+'&select='+WORK_FIELDS,user);if(Array.isArray(r)&&r.length===0)fail(404,'找不到實體作品');if(!Array.isArray(r)||r.length!==1||r[0]?.id!==id)fail(502,'作品查詢回應不符');const w=r[0];if(legacyMvp&&!w.legacy_id)fail(404,'找不到MVP實體作品');if(!Number.isInteger(w.display_no)||typeof w.name!=='string'||!w.name.trim()||w.name.length>60||!HEX.test(w.normalized_sha||'')||!Number.isInteger(w.normalized_bytes)||w.normalized_bytes<1||w.normalized_bytes>MAX_NORMALIZED)fail(502,'作品資料不符');if(w.legacy_id===null){if(w.display_no<20)fail(502,'作品編號不符')}else{const p=manifest.photos.find(p=>p.id===w.legacy_id);if(!p||w.display_no!==Number(w.legacy_id)||w.normalized_sha!==p.sha256||w.normalized_bytes!==p.bytes)fail(409,'原始實體照片版本不符')}return w};
 const validRevision=(r,w)=>r?.work_id===w.id&&Number.isInteger(r.revision)&&r.revision>=1&&r.revision<=50&&UUID.test(r.palette_version||'')&&r.photo_sha===w.normalized_sha;
 const rev=()=>{const v=req.query?.revision;if(typeof v!=='string'||!/^([1-9]|[1-4][0-9]|50)$/.test(v))fail(400,'歷史版本不符');return Number(v)};
 if(req.method==='POST'&&action==='physical-upload-status')return uploadStatus({c,a,req,call,fail,payload});
 if(req.method==='POST'&&action==='physical-reserve-upload')return reserveUpload({c,a,req,call,fail,payload});
 if(req.method==='POST'&&action==='physical-verify-upload')return verifyUpload({c,a,req,call,fail,payload});
 if(req.method==='POST'&&action==='physical-finalize-upload')return finalizeUpload({c,a,req,call,fail,payload});
 if(req.method==='POST'&&['physical-cleanup-plan','physical-cleanup-confirm'].includes(action))return cleanupUpload({c,a,req,call,fail,payload,action});
 if(req.method==='GET'&&action==='physical-photo'){
  const kind=req.query?.kind;if(typeof kind!=='string'||!['original','normalized'].includes(kind))fail(400,'照片類型不符');
  return signPhoto(c,await work(id()),kind,fail);
 }
 if(req.method==='GET'&&action==='physical-list'){
  const raw=req.query?.offset??'0';if(typeof raw!=='string'||!/^\d{1,6}$/.test(raw)||Number(raw)>100000)fail(400,'分頁格式不符');const offset=Number(raw);
  const rows=await call(c,'/rest/v1/studio_physical_works?select='+WORK_FIELDS+(legacyMvp?'&legacy_id=not.is.null':'')+'&order=display_no.asc,id.asc&limit=50&offset='+offset,user);
  if(legacyMvp&&(!Array.isArray(rows)||rows.length>19||rows.some(w=>!manifest.photos.some(p=>p.id===w.legacy_id&&Number(p.id)===w.display_no&&p.sha256===w.normalized_sha&&p.bytes===w.normalized_bytes))))fail(502,'MVP作品清單不符');
  return {works:rows,next:rows.length===50?offset+50:null};
 }
 if(req.method==='GET'&&action==='physical-work'){
  const w=await work(id());const revisions=await call(c,'/rest/v1/studio_physical_revisions?work_id=eq.'+w.id+'&select='+HISTORY_FIELDS+'&order=revision.desc&limit=50',user);
  const reviews=await call(c,'/rest/v1/studio_physical_reviews?work_id=eq.'+w.id+'&select=revision,reviewed_at&order=revision.desc&limit=50',user);
  if(!Array.isArray(revisions)||revisions.length>50||!revisions.every(r=>validRevision(r,w))||new Set(revisions.map(r=>r.revision)).size!==revisions.length||!Array.isArray(reviews)||reviews.length>50||!reviews.every(r=>revisions.some(v=>v.revision===r?.revision))||new Set(reviews.map(r=>r.revision)).size!==reviews.length)fail(502,'歷史清單回應不符');
  return {work:w,revisions,reviews};
 }
 if(req.method==='GET'&&action==='physical-revision'){
  const w=await work(id()),n=rev();const rows=await call(c,'/rest/v1/studio_physical_revisions?work_id=eq.'+w.id+'&revision=eq.'+n+'&select='+HISTORY_FIELDS+',calibration',user);
  if(Array.isArray(rows)&&rows.length===0)fail(404,'找不到歷史版本');if(!Array.isArray(rows)||rows.length!==1||!validRevision(rows[0],w)||rows[0].revision!==n)fail(502,'歷史版本查詢回應不符');return rows[0];
 }
 if(req.method==='POST'&&action==='physical-append'){
  const b=payload(req);
  if(!UUID.test(b.workId||'')||!UUID.test(b.requestId||'')||!UUID.test(b.paletteVersion||'')||!HEX.test(b.photoSha||'')||!Number.isInteger(b.expected)||b.expected<0||b.expected>=50||!(b.parent==null||Number.isInteger(b.parent)&&b.parent>=1&&b.parent<=b.expected)||!Array.isArray(b.rows))fail(400,'校正資料格式不符');
  const w=await work(b.workId);if(w.normalized_sha!==b.photoSha)fail(409,'照片版本已有變更');
  const v=await versionById(c,b.paletteVersion);
  let calibration;
  try{
   let model=seedCatalog(manifest);const localId=w.legacy_id??String(w.display_no);
   if(w.legacy_id){const known=model.works.find(x=>x.id===localId);if(!known||known.photo.sha256!==w.normalized_sha||known.photo.bytes!==w.normalized_bytes)fail(409,'原始實體照片版本不符')}
   else model=registerWork(model,{id:localId,name:w.name,photo:{id:localId,file:'cat-'+localId+'.png',sha256:w.normalized_sha,bytes:w.normalized_bytes,width:256,height:280}});
   // Ignore caller palette, geometry, approval and production-design claims. Rebuild from immutable DB version.
   const input={photoSha:w.normalized_sha,paletteVersion:v.id,palette:pub(v.palette),geometry:geometry(v.geometry),rows:b.rows,sourceApproved:false};
   const r=appendRevision(model,localId,input,new Date().toISOString()).works.find(x=>x.id===localId).revisions[0];
   calibration={schema:1,rows:r.rows,palette:r.palette,geometry:r.geometry,originalDesign:r.originalDesign,productionDesign:r.productionDesign};
  }catch(e){if(e.status)throw e;fail(400,'校正花紋或顏料不符')}
  const hash=createHash('sha256').update(canonical({workId:w.id,expected:b.expected,parent:b.parent??null,paletteVersion:v.id,photoSha:b.photoSha,calibration})).digest('hex');
  return call(c,'/rest/v1/rpc/studio_physical_append',{method:'POST',body:{p_actor:a.id,p_work:w.id,p_expected:b.expected,p_request:b.requestId,p_hash:hash,p_palette:v.id,p_photo_sha:b.photoSha,p_calibration:calibration,p_parent:b.parent??null}});
 }
 if(req.method==='POST'&&action==='physical-review'){
  if(a.role!=='owner')fail(403,'只有管理者可審核校正版本');const b=payload(req);
  if(!UUID.test(b.workId||'')||!Number.isInteger(b.revision)||b.revision<1||b.revision>50)fail(400,'審核版本不符');
  const w=await work(b.workId);return call(c,'/rest/v1/rpc/studio_physical_review',{method:'POST',body:{p_actor:a.id,p_work:w.id,p_revision:b.revision}});
 }
 fail(404,'找不到實體作品功能');
}
