// Server-only orchestration; NOT an HTTP endpoint. Trusted adapters are supplied by the operator.
import {validateDesign,sha256} from './cat-gallery-contract.mjs';
import {assertStillImage} from './cat-physical-image-format.mjs';
import sharp from 'sharp';
const HASH=/^[0-9a-f]{64}$/,UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const fail=()=>{throw Error('unverified_design');};
export async function verifyGalleryRender({publicId,expected,revision,rendererSha,rpc,render,put,read}){
 if(!UUID.test(publicId)||!Number.isSafeInteger(expected)||expected<1||!Number.isSafeInteger(revision)||revision<1||!HASH.test(rendererSha))fail();
 const args={p_id:publicId,p_expected:expected,p_revision:revision};
 const job=await rpc('render_input',args);
 if(job.publicId!==publicId||job.seq!==expected||job.revision!==revision||!HASH.test(job.contentHash)||job.render?.renderer!=='catlab-2d-v1'||!['flat','natural'].includes(job.render?.pigment)||typeof job.render?.pearls!=='boolean')fail();
 const d=validateDesign(job.design);if(d.hash!==job.designHash)fail();
 // Only the isolated original renderer is allowed to supply bytes here; never accept HTTP guest media.
 const result=await render(d.snapshot,job.render),bytes=result.webp;
 if(!Buffer.isBuffer(bytes)||bytes.length>1000000||result.designHash!==job.designHash||sha256(bytes)!==result.mediaHash)fail();
 assertStillImage(bytes,'image/webp');
 const meta=await sharp(bytes,{failOn:'warning',limitInputPixels:1024*512}).metadata();
 if(meta.format!=='webp'||meta.width!==1024||meta.height!==512||(meta.pages??1)!==1||meta.exif||meta.icc)fail();
 const key=publicId+'/'+result.mediaHash+'.webp';
 await put(key,bytes); // create-only, retry may encounter the same content-addressed key
 const stored=await read(key);
 if(!Buffer.isBuffer(stored)||!stored.equals(bytes))fail();
 // Recheck DB revision and approval under lock after render and upload. No publication side effect.
 return rpc('render_commit',{...args,p_design_hash:job.designHash,p_content_hash:job.contentHash,p_media_hash:result.mediaHash,p_renderer_sha:rendererSha});
}
