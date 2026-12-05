// Local-only photo repository. No network writes, no public asset registration.
import {seedCatalog,registerWork,MAX_WORKS} from './cat-physical-catalog.mjs';
import {assertStillImage} from './cat-physical-image-format.mjs';
const DB='cat-lab-physical-local-v1',STORE='photos',ARCHIVE='history',LIMIT=12*1024*1024;
export async function sha256(blob){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('')}
export async function preparePhoto(file){
 if(!(file instanceof Blob)||file.size<1||file.size>LIMIT||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('請選擇 12 MB 以下 PNG、JPEG 或 WebP 照片');
 const h=new Uint8Array(await file.slice(0,12).arrayBuffer()),ascii=(a,b)=>String.fromCharCode(...h.slice(a,b));
 const png=h.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>h[i]===v),jpg=h[0]===255&&h[1]===216&&h[2]===255,webp=ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP';
 if(!(file.type==='image/png'&&png||file.type==='image/jpeg'&&jpg||file.type==='image/webp'&&webp))throw Error('照片檔案格式不符');
 assertStillImage(new Uint8Array(await file.arrayBuffer()),file.type);
 let image;try{image=await createImageBitmap(file,{imageOrientation:'from-image'})}catch{throw Error('照片無法解碼')}
 try{if(!image.width||!image.height||image.width*image.height>24000000)throw Error('照片超過 2400 萬像素，請先縮小');
  const c=document.createElement('canvas');c.width=256;c.height=280;const ctx=c.getContext('2d');if(!ctx)throw Error('無法建立照片預覽');const scale=Math.min(c.width/image.width,c.height/image.height),w=image.width*scale,h=image.height*scale;if(Math.min(w,h)<1)throw Error('照片比例過於狹長，請選擇適合校正的照片');ctx.drawImage(image,(c.width-w)/2,(c.height-h)/2,w,h);
  const normalized=await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('無法轉換 PNG')),'image/png'));
  const [sourceSha,hash]=await Promise.all([sha256(file),sha256(normalized)]);
  return {source:file,sourceSha,normalized,sha:hash,sourceWidth:image.width,sourceHeight:image.height};
 }finally{image.close()}
}
function open(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB,2);req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains(STORE)){const store=req.result.createObjectStore(STORE,{keyPath:'id'});store.createIndex('sourceSha','sourceSha',{unique:true});store.createIndex('normalizedSha','photo.sha256',{unique:true})}if(!req.result.objectStoreNames.contains(ARCHIVE))req.result.createObjectStore(ARCHIVE,{keyPath:'id'})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||Error('本機照片庫無法開啟'));req.onblocked=()=>reject(Error('本機照片庫被其他分頁鎖定'))})}
async function transaction(mode,run){const db=await open();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode);let result,error;tx.oncomplete=()=>resolve(result);tx.onabort=tx.onerror=()=>reject(error||tx.error||Error('本機照片庫交易失敗'));const done=v=>{result=v};const fail=e=>{error=e;try{tx.abort()}catch{reject(e)}};try{run(tx.objectStore(STORE),done,fail)}catch(e){fail(e)}})}finally{db.close()}}
export function getLocalPhotos(){return transaction('readonly',(store,done)=>{const q=store.getAll();q.onsuccess=()=>done(q.result)})}
export async function createLocalPhoto(manifest,name,prepared){
 if(typeof name!=='string'||!name.trim()||name.trim().length>60)throw Error('請填寫 1–60 字作品名稱');
 const {source,sourceSha,normalized,sha,sourceWidth,sourceHeight}=prepared;
 if(!(source instanceof Blob)||!(normalized instanceof Blob)||source.size>LIMIT||normalized.type!=='image/png'||await sha256(source)!==sourceSha||await sha256(normalized)!==sha)throw Error('照片識別驗證失敗');
 const seed=seedCatalog(manifest);
 return transaction('readwrite',(store,done,fail)=>{const q=store.getAll();q.onsuccess=()=>{try{
  const old=q.result;let model=seed;for(const e of old)model=registerWork(model,{id:e.id,name:e.name,photo:e.photo});
  if(model.works.length>=MAX_WORKS)throw Error('作品數量已達上限');
  const hashes=new Set([...model.works.map(w=>w.photo.sha256),...old.map(e=>e.sourceSha)]);
  if(hashes.has(sourceSha)||hashes.has(sha))throw Error('已存在相同照片（檔案識別碼重複）');
  const id=String(Math.max(...model.works.map(w=>Number(w.id)))+1),photo={id,file:'cat-'+id+'.png',sha256:sha,bytes:normalized.size,width:256,height:280};
  const next=registerWork(model,{id,name,photo}),w=next.works.at(-1),entry={id:w.id,name:w.name,photo:w.photo,sourceSha,source,normalized,sourceWidth,sourceHeight};
  store.add(entry);done(entry);
 }catch(e){fail(e)}}})
}
export async function validateLocalPhotos(manifest,entries){
 let model=seedCatalog(manifest);const valid=[],errors=[];
 for(const e of entries){try{
  if(!(e.normalized instanceof Blob)||e.normalized.type!=='image/png'||e.normalized.size!==e.photo.bytes||await sha256(e.normalized)!==e.photo.sha256||!(e.source instanceof Blob)||e.source.size<1||e.source.size>LIMIT||!/^[a-f0-9]{64}$/.test(e.sourceSha))throw Error('照片內容不符');
  model=registerWork(model,{id:e.id,name:e.name,photo:e.photo});valid.push(e);
 }catch{errors.push(String(e?.id??'?'))}}
 return {valid,errors};
}

export const photoSignature=entries=>JSON.stringify(entries.map(e=>[e.id,e.sourceSha,e.photo.sha256,e.name]).sort((a,b)=>a[0].localeCompare(b[0])));
export function planRestore(manifest,existing,incoming){
 let model=seedCatalog(manifest);for(const e of existing)model=registerWork(model,{id:e.id,name:e.name,photo:e.photo});
 const all=existing.slice(),added=[],mapping={},used=new Set(model.works.map(w=>w.id));let next=Math.max(...Array.from(used,Number),19)+1;
 for(const e of incoming){const same=all.find(x=>x.sourceSha===e.sourceSha&&x.photo.sha256===e.photo.sha256);
  if(same){mapping[e.id]=same.id;continue}
  if(all.some(x=>[x.sourceSha,x.photo.sha256].includes(e.sourceSha)||[x.sourceSha,x.photo.sha256].includes(e.photo.sha256)))throw Error('照片識別部分重複，請人工核對：'+e.id);
  let id=e.id;if(used.has(id)){while(used.has(String(next)))next++;id=String(next++)}
  const photo={...e.photo,id,file:'cat-'+id+'.png'},entry={...e,id,photo};model=registerWork(model,{id,name:e.name,photo});used.add(id);all.push(entry);added.push(entry);mapping[e.id]=id;
 }
 return {mapping,added};
}
function enforceHistory(archives,extra){const counts=new Map();for(const a of [...archives,extra])for(const r of a.items){const n=(counts.get(r.id)||0)+1;if(n>50)throw Error('作品 '+r.id+' 歷史版本已達 50 筆，請先備份');counts.set(r.id,n)}if(archives.length>=500)throw Error('歷史封存已達 500 筆')}
async function historyTx(mode,run){const db=await open();try{return await new Promise((resolve,reject)=>{const tx=db.transaction([STORE,ARCHIVE],mode);let value,error;const done=v=>value=v,fail=e=>{error=e;try{tx.abort()}catch{reject(e)}};tx.oncomplete=()=>resolve(value);tx.onerror=tx.onabort=()=>reject(error||tx.error||Error('歷史資料交易失敗'));try{run(tx.objectStore(STORE),tx.objectStore(ARCHIVE),done,fail)}catch(e){fail(e)}})}finally{db.close()}}
export function getHistory(){return historyTx('readonly',(_,h,done)=>{const q=h.getAll();q.onsuccess=()=>done(q.result)})}
export function getBackupSnapshot(){return historyTx('readonly',(photos,h,done)=>{const p=photos.getAll(),a=h.getAll();let n=0;const ready=()=>{if(++n===2)done({photos:p.result,history:a.result})};p.onsuccess=ready;a.onsuccess=ready})}
// Only an inspected backup is accepted by the workbench. Recompute the plan in the same transaction.
export async function restoreVerifiedBackup(manifest,inspected,blob,expectedPhotos){
 const id='backup-'+await sha256(blob);
 return historyTx('readwrite',(photos,h,done,fail)=>{const p=photos.getAll(),a=h.getAll();let ready=0;const commit=()=>{if(++ready!==2)return;try{
  const existing=p.result,archives=a.result;if(archives.some(x=>x.id===id)){done({duplicate:true,added:[],mapping:{}});return}
  if(photoSignature(existing)!==expectedPhotos)throw Error('照片庫已變更，請重新檢查備份');
  const plan=planRestore(manifest,existing,inspected.entries),items=inspected.model.works.flatMap(w=>w.revisions.map(r=>({id:plan.mapping[w.id]??w.id,sourceId:w.id,name:w.name,revision:r})));
  const archive={id,kind:'backup',createdAt:inspected.createdAt,savedAt:new Date().toISOString(),items,sourceBackup:blob,rawDrafts:inspected.rawDrafts};
  const pending=[],known=new Map(archives.map(a=>[a.id,a]));
  // Archive identity is stable across devices; remap the work ID but retain sourceId and the original historical name.
  const comparable=a=>JSON.stringify({id:a.id,kind:a.kind,createdAt:a.createdAt,items:a.items,rawDrafts:a.rawDrafts??[]});
  for(const group of inspected.history??[]){const mapped={...group,items:group.items.map(x=>({...x,id:plan.mapping[x.id]??x.id}))},prior=known.get(mapped.id);
   if(prior){if(comparable(prior)!==comparable(mapped))throw Error('歷史版本識別衝突，未匯入：'+mapped.id);continue}
   enforceHistory([...archives,...pending],mapped);pending.push(mapped);known.set(mapped.id,mapped)
  }
  // The current drafts are one additional historical archive; no existing draft is overwritten.
  enforceHistory([...archives,...pending],archive);for(const e of plan.added)photos.add(e);for(const a of pending)h.add(a);h.add(archive);done({duplicate:false,added:plan.added,mapping:plan.mapping,historyAdded:pending.length})
 }catch(e){fail(e)}};p.onsuccess=commit;a.onsuccess=commit})
}
export function saveHistoryItem(item){const archive={id:'snapshot-'+crypto.randomUUID(),kind:'snapshot',createdAt:new Date().toISOString(),savedAt:new Date().toISOString(),items:[structuredClone(item)]};return historyTx('readwrite',(_,h,done,fail)=>{const q=h.getAll();q.onsuccess=()=>{try{enforceHistory(q.result,archive);h.add(archive);done(archive)}catch(e){fail(e)}}})}
