// Server-side bounded byte verification. This is NOT a full image decoder or publication authorization.
import {createHash} from 'node:crypto';
import {assertStillImage} from './cat-physical-image-format.mjs';
const BUCKET='studio-physical-private',MAX_SOURCE=12*1024*1024,MAX_NORMALIZED=2000000;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEX=/^[a-f0-9]{64}$/;
const PNG=Buffer.from([137,80,78,71,13,10,26,10]);
const error=(status,message)=>{throw Object.assign(Error(message),{status})};
const requireValue=(ok,message)=>{if(!ok)error(422,message)};
function crc32(bytes){let c=0xffffffff;for(const v of bytes){c^=v;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0)}return (c^0xffffffff)>>>0}
export function checkImageEnvelope(bytes,mime,{normalized=false}={}){
 if(!Buffer.isBuffer(bytes))error(422,'照片內容不符');
 const png=bytes.length>=45&&bytes.subarray(0,8).equals(PNG),jpeg=bytes.length>=4&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255,webp=bytes.length>=20&&bytes.toString('ascii',0,4)==='RIFF'&&bytes.toString('ascii',8,12)==='WEBP';
 if(mime==='image/png'&&png){
  requireValue(bytes.readUInt32BE(8)===13&&bytes.toString('ascii',12,16)==='IHDR'&&crc32(bytes.subarray(12,29))===bytes.readUInt32BE(29),'PNG 標頭不符');
  const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
  requireValue(width>0&&height>0&&width*height<=24000000,'PNG 尺寸超過限制');
  requireValue(bytes.subarray(-12).equals(Buffer.from('0000000049454e44ae426082','hex')),'PNG 結尾不符');
  if(normalized)requireValue(width===256&&height===280,'標準照片必須為 256 × 280 PNG');
  try{assertStillImage(bytes,mime)}catch(e){error(422,e.message)}
  return {width,height};
 }
 if(!normalized&&mime==='image/jpeg'&&jpeg){requireValue(bytes[bytes.length-2]===255&&bytes.at(-1)===217,'JPEG 結尾不符');return null}
 if(!normalized&&mime==='image/webp'&&webp){requireValue(bytes.readUInt32LE(4)+8===bytes.length,'WebP 容器長度不符');try{assertStillImage(bytes,mime)}catch(e){error(422,e.message)}return null}
 error(422,'照片實際格式與申報不符');
}
export async function readVerifiedObject(c,{id,file,size,hash,mime,normalized=false,location='staging'},fetcher=fetch){
 if(!['staging','final'].includes(location)||!UUID.test(id||'')||file!==(normalized?'normalized.png':'original')||!Number.isSafeInteger(size)||size<1||size>(normalized?MAX_NORMALIZED:MAX_SOURCE)||!HEX.test(hash||'')||normalized&&mime!=='image/png'||!['image/png','image/jpeg','image/webp'].includes(mime))error(502,'上傳預約內容不符');
 const path='/storage/v1/object/authenticated/'+BUCKET+'/'+(location==='staging'?'staging/':'')+id+'/'+file;
 let response;try{response=await fetcher(c.url+path,{method:'GET',headers:{apikey:c.service,Authorization:'Bearer '+c.service,Accept:'application/octet-stream'},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)})}catch{error(502,'無法讀取暫存照片，請重試')}
 if(response.status===404||response.status===400)error(409,'暫存照片尚未完整上傳');
 if(!response.ok||!response.body)error(502,'無法讀取暫存照片，請重試');
 const reader=response.body.getReader(),chunks=[],digest=createHash('sha256');let n=0,finished=false;
 try{
  const type=(response.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
  requireValue(type===mime||type==='application/octet-stream','照片 MIME 不符');
  const length=response.headers.get('content-length');if(length!==null)requireValue(/^\d+$/.test(length)&&Number(length)===size,'照片容量不符');
  for(;;){const {done,value}=await reader.read();if(done){finished=true;break}n+=value.byteLength;requireValue(n<=size,'照片容量超過申報');const b=Buffer.from(value);digest.update(b);chunks.push(b)}
  requireValue(n===size,'照片容量不符');requireValue(digest.digest('hex')===hash,'照片 SHA256 不符');
  const bytes=Buffer.concat(chunks,n),dimensions=checkImageEnvelope(bytes,mime,{normalized});
  return {bytes,dimensions,sha256:hash,size,mime};
 }catch(e){if(e.status)throw e;error(502,'暫存照片傳輸中斷，請重試')}
 finally{if(!finished)try{await reader.cancel()}catch{}reader.releaseLock()}
}
export async function verifyReservationBytes(c,r,fetcher=fetch){
 const source=await readVerifiedObject(c,{id:r.id,file:'original',size:r.source_bytes,hash:r.source_sha,mime:r.source_mime},fetcher);
 const normalized=await readVerifiedObject(c,{id:r.id,file:'normalized.png',size:r.normalized_bytes,hash:r.normalized_sha,mime:'image/png',normalized:true},fetcher);
 // Source dimensions may depend on EXIF orientation; only report header values, never accept as decoded dimensions.
 return {source,normalized};
}
