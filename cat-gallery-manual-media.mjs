// GAL-07c-3 B: server-only image sanitation and manual evidence transport.
import sharp from 'sharp';
import {assertStillImage} from './cat-physical-image-format.mjs';
import {sha256} from './cat-gallery-contract.mjs';
const WIDTH=1024,HEIGHT=512,MAX_INPUT=650000,MAX_OUTPUT=1000000;
const HASH=/^[0-9a-f]{64}$/,UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const fail=()=>{throw Object.assign(new Error('invalid_submission'),{code:'invalid_submission'});};
const unverified=()=>{throw Object.assign(new Error('unverified_design'),{code:'unverified_design'});};
export async function sanitizeManualImage(data,mime){
 if(!['image/png','image/webp'].includes(mime)||typeof data!=='string'||!data.length||data.length>4*Math.ceil(MAX_INPUT/3)||!/^[A-Za-z0-9+/]+={0,2}$/.test(data)||data.length%4!==0)fail();
 const input=Buffer.from(data,'base64');
 if(input.length>MAX_INPUT||input.toString('base64')!==data)fail();
 try{
  assertStillImage(input,mime);
  const decoder=sharp(input,{failOn:'warning',limitInputPixels:WIDTH*HEIGHT,sequentialRead:true});
  const meta=await decoder.metadata();
  if(meta.format!==(mime==='image/png'?'png':'webp')||meta.width!==WIDTH||meta.height!==HEIGHT||(meta.pages??1)!==1||(meta.orientation??1)!==1)fail();
  // Full raster decode, then a new WebP with no embedded metadata. Do not resize,
  // recolor, adjust a drawing, accept vectors, or preserve user-supplied payloads.
  const bytes=await decoder.webp({quality:90}).toBuffer();
  if(bytes.length>MAX_OUTPUT)fail();
  assertStillImage(bytes,'image/webp');
  const out=await sharp(bytes,{failOn:'warning',limitInputPixels:WIDTH*HEIGHT}).metadata();
  if(out.width!==WIDTH||out.height!==HEIGHT||out.format!=='webp'||(out.pages??1)!==1||out.exif||out.icc||out.xmp||out.iptc)fail();
  return {bytes,hash:sha256(bytes)};
 }catch{fail();}
}

// Caller supplies trusted server-only RPC and private Storage adapters.
// Reserve exact hash before uploading, require create-only put and exact readback.
// Never create an automatic renderer proof. No public activation.
export async function storeManualImage({publicId,expected,revision,managementHash,data,mime,rpc,put,read}){
 if(!UUID.test(publicId||'')||!Number.isInteger(expected)||expected<1||expected>2147483646||!Number.isInteger(revision)||revision<1||revision>2147483646||!HASH.test(managementHash||''))fail();
 const {bytes,hash}=await sanitizeManualImage(data,mime);
 const args={p_id:publicId,p_expected:expected,p_revision:revision,p_management_hash:managementHash,p_media_hash:hash};
 const reserved=await rpc('manual_reserve',args);
 const key=publicId+'/'+hash+'.webp';
 if(reserved?.key!==key||reserved.hash!==hash||typeof reserved.stored!=='boolean')unverified();
 if(!reserved.stored)await put(key,bytes);
 const actual=await read(key);
 if(!Buffer.isBuffer(actual)||actual.length!==bytes.length||!actual.equals(bytes))unverified();
 const result=await rpc('manual_stored',args);
 if(result?.state!=='ready'||result.hash!==hash)unverified();
 return result;
}
