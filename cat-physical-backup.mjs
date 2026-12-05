// Portable backup validation/preview; actual import transaction is isolated in cat-physical-local.mjs.
import {seedCatalog,registerWork,appendRevision,MAX_WORKS} from './cat-physical-catalog.mjs';
import {normalizeGeometry} from './cat-calibration-renderer.mjs';
import {sha256,validateLocalPhotos} from './cat-physical-local.mjs';
export const FORMAT='CAT-LAB-PHYSICAL-BACKUP',MAX_BACKUP_BYTES=64*1024*1024;
const PHOTO_LIMIT=12*1024*1024,HEX=/^[a-f0-9]{64}$/;
const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b),fail=m=>{throw Error(m)};
const plain=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
const stamp=s=>typeof s==='string'&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString()===s;
function rawKey(k){return typeof k==='string'&&k.length<=6000&&(k==='cat-lab-calibration-v1'||k.startsWith('cat-lab-calibration-v1:')||k.startsWith('cat-lab-local-calibration-v1:'))}
function validateRaw(entries){if(!Array.isArray(entries)||entries.length>2000)fail('舊草稿索引數量不符');const seen=new Set();let size=0;return entries.map(e=>{if(!plain(e)||!rawKey(e.key)||seen.has(e.key)||typeof e.value!=='string'||(size+=e.value.length)>16*1024*1024)fail('舊草稿備份格式或容量不符');seen.add(e.key);return {key:e.key,value:e.value}})}
async function encode(blob){const bytes=new Uint8Array(await blob.arrayBuffer());let s='';for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));return {type:blob.type,base64:btoa(s)}}
function decode(entry,limit,types){if(!plain(entry)||!types.includes(entry.type)||typeof entry.base64!=='string'||entry.base64.length>Math.ceil(limit/3)*4||entry.base64.length%4!==0||/[^A-Za-z0-9+/=]/.test(entry.base64)||!/^[^=]*={0,2}$/.test(entry.base64))fail('照片編碼不符');const s=atob(entry.base64);if(!s.length||s.length>limit)fail('照片容量不符');return new Blob([Uint8Array.from(s,c=>c.charCodeAt(0))],{type:entry.type})}
const identity=m=>seedCatalog(m).works.map(w=>({id:w.id,sha256:w.photo.sha256,bytes:w.photo.bytes,width:w.photo.width,height:w.photo.height}));
async function validateImage(blob,w,h){let im;try{im=await createImageBitmap(blob,{imageOrientation:'from-image'});if(im.width!==w||im.height!==h||w*h>24000000)fail('照片尺寸不符')}finally{im?.close()}}
const archiveId=id=>typeof id==='string'&&/^(backup-[a-f0-9]{64}|snapshot-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/.test(id);
const workId=id=>typeof id==='string'&&/^(0[1-9]|[1-9][0-9]{1,5})$/.test(id);
function validateHistory(input,model){
 if(!Array.isArray(input)||input.length>500)fail('歷史封存數量不符');
 const ids=new Set(),counts=new Map();
 return input.map(a=>{
  if(!plain(a)||!archiveId(a.id)||ids.has(a.id)||!['backup','snapshot'].includes(a.kind)||!a.id.startsWith(a.kind+'-')||!stamp(a.createdAt)||!stamp(a.savedAt)||!Array.isArray(a.items)||a.items.length>MAX_WORKS||a.kind==='snapshot'&&a.items.length!==1)fail('歷史封存格式不符');
  ids.add(a.id);const perGroup=new Set(),sourceIds=new Set();
  const items=a.items.map(x=>{
   if(!plain(x)||!workId(x.id)||!workId(x.sourceId)||perGroup.has(x.id)||sourceIds.has(x.sourceId)||typeof x.name!=='string'||!x.name.trim()||x.name.length>60||!plain(x.revision))fail('歷史作品識別不符');
   perGroup.add(x.id);sourceIds.add(x.sourceId);const n=(counts.get(x.id)||0)+1;if(n>50)fail('作品歷史超過 50 筆');counts.set(x.id,n);
   const w=model.works.find(w=>w.id===x.id),r=x.revision;if(!w||r.photoSha!==w.photo.sha256||!stamp(r.createdAt)||r.number!==1||r.parent!==null||r.review!==null||typeof r.sourceApproved!=='boolean'||r.geometry==null||r.originalDesign?.name!==x.name)fail('歷史照片或版本不符');
   // Names can differ for the same photo imported from another device; validate with the historical name, not the new label.
   const isolated={format:model.format,version:model.version,works:[{...w,originalName:x.name,revisions:[]}]};
   const rebuilt=appendRevision(isolated,x.id,r,r.createdAt).works[0].revisions[0];
   if(!equal(r.originalDesign,rebuilt.originalDesign)||!equal(r.productionDesign,rebuilt.productionDesign)||!equal(r.rows,rebuilt.rows))fail('歷史設計快照不符：'+x.id);
   return {id:x.id,sourceId:x.sourceId,name:x.name,revision:rebuilt};
  });
  return {id:a.id,kind:a.kind,createdAt:a.createdAt,savedAt:a.savedAt,items,rawDrafts:validateRaw(a.rawDrafts??[])};
 })
}
export async function buildBackup({manifest,paletteVersion,palette,geometry,records,localPhotos,rawDrafts=[],history=[],createdAt}){
 if(!stamp(createdAt))fail('備份時間格式不符');
 let size=0;const photos=[];
 for(const e of localPhotos){size+=e.source.size+e.normalized.size;if(size>40*1024*1024)fail('本機照片合計超過單份備份容量，請先分別下載照片');photos.push({id:e.id,name:e.name,photo:e.photo,sourceSha:e.sourceSha,sourceWidth:e.sourceWidth,sourceHeight:e.sourceHeight,source:await encode(e.source),normalized:await encode(e.normalized)})}
 // Keep portable history flat: exact original imported files remain separately downloadable on the source device.
 const portable=history.map(({id,kind,createdAt,savedAt,items,rawDrafts})=>({id,kind,createdAt,savedAt,items,rawDrafts:rawDrafts??[]}));
 const data={format:FORMAT,version:2,createdAt,legacyPhotos:identity(manifest),paletteVersion,palette,geometry:normalizeGeometry(geometry),records,localPhotos:photos,rawDrafts:validateRaw(rawDrafts),history:portable};
 const blob=new Blob([JSON.stringify(data)],{type:'application/json'});if(blob.size>MAX_BACKUP_BYTES)fail('備份超過 64 MB 上限');
 await inspectBackup(blob,manifest);return blob
}
export async function inspectBackup(blob,manifest){
 if(!(blob instanceof Blob)||!blob.size||blob.size>MAX_BACKUP_BYTES)fail('請選擇 64 MB 以下的 CAT LAB 備份');
 let data;try{data=JSON.parse(await blob.text())}catch{fail('備份不是有效 JSON')}
 if(!plain(data)||data.format!==FORMAT||![1,2].includes(data.version)||!stamp(data.createdAt)||!equal(data.legacyPhotos,identity(manifest))||!Array.isArray(data.localPhotos)||data.localPhotos.length>MAX_WORKS-19||!Array.isArray(data.records)||data.records.length>MAX_WORKS)fail('備份格式或原始 19 張照片版本不符');
 const entries=[],seenHashes=new Set(data.legacyPhotos.map(p=>p.sha256));let model=seedCatalog(manifest);
 for(const e of data.localPhotos){
  if(!plain(e)||!HEX.test(e.sourceSha)||!Number.isSafeInteger(e.sourceWidth)||!Number.isSafeInteger(e.sourceHeight)||e.sourceWidth<1||e.sourceHeight<1||e.sourceWidth*e.sourceHeight>24000000||!plain(e.photo))fail('照片資料不符');
  const source=decode(e.source,PHOTO_LIMIT,['image/png','image/jpeg','image/webp']),normalized=decode(e.normalized,2000000,['image/png']);
  if(await sha256(source)!==e.sourceSha||await sha256(normalized)!==e.photo.sha256||normalized.size!==e.photo.bytes)fail('照片 SHA256 不符：'+e.id);
  if(seenHashes.has(e.sourceSha)||seenHashes.has(e.photo.sha256))fail('重複照片：'+e.id);
  await validateImage(source,e.sourceWidth,e.sourceHeight);await validateImage(normalized,256,280);seenHashes.add(e.sourceSha);seenHashes.add(e.photo.sha256);
  model=registerWork(model,{id:e.id,name:e.name,photo:e.photo});entries.push({id:e.id,name:e.name,photo:e.photo,sourceSha:e.sourceSha,sourceWidth:e.sourceWidth,sourceHeight:e.sourceHeight,source,normalized})
 }
 const verified=await validateLocalPhotos(manifest,entries);if(verified.errors.length)fail('本機照片驗證失敗');
 const seen=new Set();for(const r of data.records){if(!plain(r)||seen.has(r.id)||typeof r.approved!=='boolean')fail('重複或無效草稿');seen.add(r.id);const w=model.works.find(w=>w.id===r.id);if(!w||r.name!==w.originalName)fail('作品名稱或編號不符');model=appendRevision(model,r.id,{photoSha:r.photoSha,paletteVersion:data.paletteVersion,palette:data.palette,geometry:data.geometry,rows:r.rows,sourceApproved:r.approved},data.createdAt)}
 if(!data.records.length){const item=model.works[0];if(!Array.isArray(data.palette)||!data.palette.length||!data.geometry||!['number','string'].includes(typeof data.paletteVersion))fail('缺少色票或幾何版本');}
 const rawDrafts=validateRaw(data.rawDrafts),history=validateHistory(data.version===2?data.history:[],model);
 return {createdAt:data.createdAt,paletteVersion:data.paletteVersion,palette:data.palette,geometry:data.geometry,model,entries,rawDrafts,history,summary:{historyArchives:history.length,historyVersions:history.reduce((n,a)=>n+a.items.length,0),legacyPhotos:19,localPhotos:entries.length,drafts:data.records.length,confirmed:data.records.filter(r=>r.approved).length,oldKeys:rawDrafts.length}}
}
