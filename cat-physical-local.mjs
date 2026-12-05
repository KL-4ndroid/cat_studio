// Local-only photo repository. No network writes, no public asset registration.
import {seedCatalog,registerWork,MAX_WORKS} from './cat-physical-catalog.mjs';
const DB='cat-lab-physical-local-v1',STORE='photos',LIMIT=12*1024*1024;
export async function sha256(blob){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('')}
export async function preparePhoto(file){
 if(!(file instanceof Blob)||file.size<1||file.size>LIMIT||!['image/png','image/jpeg','image/webp'].includes(file.type))throw Error('請選擇 12 MB 以下 PNG、JPEG 或 WebP 照片');
 const h=new Uint8Array(await file.slice(0,12).arrayBuffer()),ascii=(a,b)=>String.fromCharCode(...h.slice(a,b));
 const png=h.length>=8&&[137,80,78,71,13,10,26,10].every((v,i)=>h[i]===v),jpg=h[0]===255&&h[1]===216&&h[2]===255,webp=ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP';
 if(!(file.type==='image/png'&&png||file.type==='image/jpeg'&&jpg||file.type==='image/webp'&&webp))throw Error('照片檔案格式不符');
 let image;try{image=await createImageBitmap(file,{imageOrientation:'from-image'})}catch{throw Error('照片無法解碼')}
 try{if(!image.width||!image.height||image.width*image.height>24000000)throw Error('照片超過 2400 萬像素，請先縮小');
  const c=document.createElement('canvas');c.width=256;c.height=280;const ctx=c.getContext('2d');if(!ctx)throw Error('無法建立照片預覽');const scale=Math.min(c.width/image.width,c.height/image.height),w=image.width*scale,h=image.height*scale;ctx.drawImage(image,(c.width-w)/2,(c.height-h)/2,w,h);
  const normalized=await new Promise((resolve,reject)=>c.toBlob(b=>b?resolve(b):reject(Error('無法轉換 PNG')),'image/png'));
  const [sourceSha,hash]=await Promise.all([sha256(file),sha256(normalized)]);
  return {source:file,sourceSha,normalized,sha:hash,sourceWidth:image.width,sourceHeight:image.height};
 }finally{image.close()}
}
function open(){return new Promise((resolve,reject)=>{const req=indexedDB.open(DB,1);req.onupgradeneeded=()=>{const store=req.result.createObjectStore(STORE,{keyPath:'id'});store.createIndex('sourceSha','sourceSha',{unique:true});store.createIndex('normalizedSha','photo.sha256',{unique:true})};req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error||Error('本機照片庫無法開啟'));req.onblocked=()=>reject(Error('本機照片庫被其他分頁鎖定'))})}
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
