import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {sanitizeManualImage,storeManualImage} from '../cat-gallery-manual-media.mjs';
import {sha256} from '../cat-gallery-contract.mjs';
const publicId='00000000-0000-4000-8000-000000000001';
const png=async(width=1024,height=512)=>sharp({create:{width,height,channels:4,background:{r:231,g:217,b:200,alpha:0.8}}}).png().toBuffer();
const valid=await png();
test('still raster becomes one exact-size metadata-free WebP',async()=>{
 const r=await sanitizeManualImage(valid.toString('base64'),'image/png');
 const m=await sharp(r.bytes).metadata();
 assert.equal(m.format,'webp');assert.equal(m.width,1024);assert.equal(m.height,512);
 assert.equal(m.pages??1,1);assert.ok(!m.exif&&!m.icc&&!m.xmp&&!m.iptc);
 assert.equal(r.hash,sha256(r.bytes));
 assert.deepEqual(await sanitizeManualImage(valid.toString('base64'),'image/png'),r);
});
test('reject wrong mime, vector, dimensions, appended bytes, truncated and oversized inputs',async()=>{
 for(const [bytes,mime] of [[valid,'image/webp'],[Buffer.from('<svg/>'),'image/svg+xml'],[await png(512,512),'image/png'],[Buffer.concat([valid,Buffer.from('junk')]),'image/png'],[valid.subarray(0,40),'image/png'],[Buffer.alloc(650001),'image/png']]){
  await assert.rejects(sanitizeManualImage(bytes.toString('base64'),mime),/invalid_submission/);
 }
 await assert.rejects(sanitizeManualImage('AA==\n','image/png'),/invalid_submission/);
});
const make=({corrupt=false,conflict=false,stored=false}={})=>{
 const calls=[];let object;
 const input={publicId,expected:1,revision:1,managementHash:'1'.repeat(64),data:valid.toString('base64'),mime:'image/png',
 rpc:async(name,args)=>{calls.push(name);assert.equal(args.p_revision,1);assert.equal(args.p_expected,1);
  if(name==='manual_reserve'){
   if(conflict)throw Error('request_conflict');
   if(stored)object=(await sanitizeManualImage(input.data,input.mime)).bytes;
   return {key:publicId+'/'+args.p_media_hash+'.webp',hash:args.p_media_hash,stored};
  }
  if(name==='manual_stored')return {state:'ready',hash:args.p_media_hash};
  assert.fail('unexpected RPC');
 },
 put:async(key,bytes)=>{calls.push('put');assert.equal(key,publicId+'/'+sha256(bytes)+'.webp');object=bytes;},
 read:async()=>{calls.push('read');return corrupt?Buffer.from('bad'):object;}
 };
 return {calls,input};
};
test('reserve -> create-only adapter -> readback -> ready, no auto proof',async()=>{
 const x=make();assert.equal((await storeManualImage(x.input)).state,'ready');
 assert.deepEqual(x.calls,['manual_reserve','put','read','manual_stored']);
 const retry=make({stored:true});await storeManualImage(retry.input);
 assert.deepEqual(retry.calls,['manual_reserve','read','manual_stored']);
});
test('reservation conflict or corrupted readback cannot mark ready',async()=>{
 const conflict=make({conflict:true});await assert.rejects(storeManualImage(conflict.input),/request_conflict/);
 assert.deepEqual(conflict.calls,['manual_reserve']);
 const bad=make({corrupt:true});await assert.rejects(storeManualImage(bad.input),/unverified_design/);
 assert.deepEqual(bad.calls,['manual_reserve','put','read']);
});
