// V1.4a.2a server-only candidate. Existing staff() authenticated the request; feature flag checked by api/studio.js.
// No upload, signed URL, create, delete, public publication or customer data operations in this batch.
import {createHash} from 'node:crypto';
import {seedCatalog,registerWork,appendRevision} from './cat-physical-catalog.mjs';
import {createRequire} from 'node:module';
const manifest=createRequire(import.meta.url)('./inspiration-assets/manifest.json');
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,HEX=/^[a-f0-9]{64}$/;
const WORK_FIELDS='id,display_no,name,legacy_id,normalized_sha,normalized_bytes,created_at';
const HISTORY_FIELDS='revision,parent_revision,palette_version,photo_sha,created_at';
export async function physicalAction({c,a,user,req,action,call,fail,payload,versionById,pub,geometry,canonical}){
 const id=()=>{const v=req.query?.id;if(typeof v!=='string'||!UUID.test(v))fail(400,'作品識別碼不符');return v};
 const work=async id=>{const r=await call(c,'/rest/v1/studio_physical_works?id=eq.'+id+'&select='+WORK_FIELDS,user);if(!r?.length)fail(404,'找不到實體作品');return r[0]};
 const rev=()=>{const v=req.query?.revision;if(typeof v!=='string'||!/^([1-9]|[1-4][0-9]|50)$/.test(v))fail(400,'歷史版本不符');return Number(v)};
 if(req.method==='GET'&&action==='physical-list'){
  const raw=req.query?.offset??'0';if(typeof raw!=='string'||!/^\d{1,6}$/.test(raw)||Number(raw)>100000)fail(400,'分頁格式不符');const offset=Number(raw);
  const rows=await call(c,'/rest/v1/studio_physical_works?select='+WORK_FIELDS+'&order=display_no.asc,id.asc&limit=50&offset='+offset,user);
  return {works:rows,next:rows.length===50?offset+50:null};
 }
 if(req.method==='GET'&&action==='physical-work'){
  const w=await work(id());const revisions=await call(c,'/rest/v1/studio_physical_revisions?work_id=eq.'+w.id+'&select='+HISTORY_FIELDS+'&order=revision.desc&limit=50',user);
  const reviews=await call(c,'/rest/v1/studio_physical_reviews?work_id=eq.'+w.id+'&select=revision,reviewed_at&order=revision.desc&limit=50',user);
  return {work:w,revisions,reviews};
 }
 if(req.method==='GET'&&action==='physical-revision'){
  const w=await work(id()),n=rev();const rows=await call(c,'/rest/v1/studio_physical_revisions?work_id=eq.'+w.id+'&revision=eq.'+n+'&select='+HISTORY_FIELDS+',calibration',user);
  if(!rows?.length)fail(404,'找不到歷史版本');return rows[0];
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
