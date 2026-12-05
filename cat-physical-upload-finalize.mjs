// Permanent object persistence: write verified buffers only, never overwrite or delete.
import {createHash} from 'node:crypto';
import {readVerifiedObject} from './cat-physical-upload-verify.mjs';
const BUCKET='studio-physical-private',UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
const specs=r=>[{id:r.id,file:'original',size:r.source_bytes,hash:r.source_sha,mime:r.source_mime,normalized:false,location:'final'},{id:r.id,file:'normalized.png',size:r.normalized_bytes,hash:r.normalized_sha,mime:'image/png',normalized:true,location:'final'}];
async function allChecked(tasks){const results=await Promise.allSettled(tasks);const bad=results.find(x=>x.status==='rejected');if(bad)throw bad.reason;return results.map(x=>x.value)}
export async function checkPermanentPair(c,r,fetcher=fetch){return allChecked(specs(r).map(s=>readVerifiedObject(c,s,fetcher)))}
export async function persistVerifiedPair(c,r,verified,decoded,fetcher=fetch){
 if(!UUID.test(r.id||'')||decoded?.decoded!==true||decoded.correspondenceVerified!==true||decoded.source.width!==r.source_width||decoded.source.height!==r.source_height||decoded.normalized.width!==256||decoded.normalized.height!==280)fail(422,'照片尚未完整解碼');
 const entries=specs(r).map((s,i)=>({s,bytes:(i?verified.normalized:verified.source)?.bytes}));
 for(const {s,bytes} of entries)if(!Buffer.isBuffer(bytes)||bytes.length!==s.size||createHash('sha256').update(bytes).digest('hex')!==s.hash)fail(422,'永久照片內容與驗證結果不符');
 await allChecked(entries.map(async({s,bytes})=>{
  let response;
  try{response=await fetcher(c.url+'/storage/v1/object/'+BUCKET+'/'+s.id+'/'+s.file,{method:'POST',headers:{apikey:c.service,Authorization:'Bearer '+c.service,'Content-Type':s.mime,'x-upsert':'false','cache-control':'no-store'},body:bytes,redirect:'error',signal:AbortSignal.timeout(20000)})}catch{}
  // 400/409 may mean already exists. Even a lost response can follow a successful upload.
  // Only exact read-back is accepted; never trust an upload status or replace a different file.
  if(response&&!response.ok&&![400,409,429,500,502,503,504].includes(response.status))fail(502,'永久照片儲存未完成');
  try{await response?.body?.cancel()}catch{}
  try{await readVerifiedObject(c,s,fetcher)}catch(e){if(e.status===422)fail(409,'永久照片已存在但內容不同，未覆寫');if(e.status===409)fail(409,'永久照片尚未完整保存，請以同一預約重試');throw e}
 }));
 return {persisted:true};
}
