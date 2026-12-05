import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {createRequire} from 'node:module';
import {decodePhotoPair} from '../cat-physical-decode.mjs';import {checkImageEnvelope} from '../cat-physical-upload-verify.mjs';
const req=createRequire(import.meta.url),sharp=req(process.env.CAT_DECODER_MODULE||'sharp');
const root=new URL('../inspiration-assets/',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',root),'utf8'));
const png=fs.readFileSync(new URL('cat-01.png',root)),obj=(bytes,mime)=>({bytes,mime});
const normalized=obj(png,'image/png');
const standard=async bytes=>obj(await sharp(bytes).autoOrient().toColourspace('srgb').ensureAlpha().resize(256,280,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).png().toBuffer(),'image/png');
const pair=(bytes,mime,width,height,n=normalized)=>decodePhotoPair({source:obj(bytes,mime),normalized:n},{source_mime:mime,source_width:width,source_height:height},sharp);
test('all 19 original assets completely decode, no changes to bytes',async()=>{for(const p of manifest.photos){const b=fs.readFileSync(new URL(p.file,root)),before=Buffer.from(b);const v=await pair(b,'image/png',256,280,obj(b,'image/png'));assert.equal(v.decoded,true);assert.equal(v.source.width,256);assert.equal(v.normalized.height,280);assert.deepEqual(b,before)}});
test('JPEG and WebP full pixels and EXIF orientation',async()=>{const input=sharp({create:{width:100,height:200,channels:3,background:'#D6A58A'}});const jpg=await input.clone().withMetadata({orientation:6}).jpeg().toBuffer();const webp=await input.clone().webp().toBuffer();assert.equal((await pair(jpg,'image/jpeg',200,100,await standard(jpg))).source.orientation,6);assert.equal((await pair(webp,'image/webp',100,200,await standard(webp))).correspondenceVerified,true);await assert.rejects(pair(jpg,'image/jpeg',100,200),e=>e.status===422)});
test('wrong declared format, dimensions, normalized dimensions and missing decoder rejected',async()=>{await assert.rejects(pair(png,'image/jpeg',256,280),e=>e.status===422);await assert.rejects(pair(png,'image/png',255,280),e=>e.status===422);const tiny=await sharp({create:{width:20,height:20,channels:4,background:'#ffffff'}}).png().toBuffer();await assert.rejects(pair(png,'image/png',256,280,obj(tiny,'image/png')),e=>e.status===422);await assert.rejects(decodePhotoPair({}, {},null),e=>e.status===503)});
test('valid PNG envelope with corrupted compressed pixels must fail actual decoding',async()=>{const bad=Buffer.from(png);let p=8;while(p+12<bad.length&&bad.toString('ascii',p+4,p+8)!=='IDAT')p+=12+bad.readUInt32BE(p);assert.equal(bad.toString('ascii',p+4,p+8),'IDAT');bad.fill(0,p+8,p+8+bad.readUInt32BE(p));assert.deepEqual(checkImageEnvelope(bad,'image/png',{normalized:true}),{width:256,height:280});await assert.rejects(pair(bad,'image/png',256,280),e=>e.status===422)});
test('truncated JPEG and invalid source pixel limit rejected',async()=>{const jpg=await sharp({create:{width:100,height:200,channels:3,background:'#abc'}}).jpeg().toBuffer();await assert.rejects(pair(jpg.subarray(0,Math.floor(jpg.length/2)),'image/jpeg',100,200),e=>e.status===422);await assert.rejects(pair(png,'image/png',10000,10000),e=>e.status===422)});

test('valid independent hashes and dimensions cannot substitute a different photo, crop, opacity or orientation',async()=>{
 const src=await sharp({create:{width:256,height:280,channels:4,background:'#b88d75'}}).composite([{input:Buffer.from('<svg width="80" height="120"><rect width="80" height="120" fill="#25374c"/></svg>'),top:15,left:20}]).png().toBuffer();
 const other=await sharp({create:{width:256,height:280,channels:4,background:'#809bad'}}).png().toBuffer(),flip=await sharp(src).flop().png().toBuffer(),blank=await sharp({create:{width:256,height:280,channels:4,background:{r:0,g:0,b:0,alpha:0}}}).png().toBuffer();
 assert.equal((await pair(src,'image/png',256,280,obj(src,'image/png'))).correspondenceVerified,true);
 const crop=await sharp(src).extract({left:40,top:40,width:160,height:180}).resize(256,280).png().toBuffer();
 for(const b of [other,flip,blank,crop])await assert.rejects(pair(src,'image/png',256,280,obj(b,'image/png')),e=>e.status===422&&e.message.includes('內容不符'));
 await assert.rejects(pair(blank,'image/png',256,280,obj(blank,'image/png')),e=>e.status===422);
});
test('APNG and WebP animation container flags rejected even if a decoder would read one frame',async()=>{
 const chunk=Buffer.alloc(20);chunk.writeUInt32BE(8);chunk.write('acTL',4);chunk.writeUInt32BE(1,8);
 const apng=Buffer.concat([png.subarray(0,33),chunk,png.subarray(33)]);
 assert.throws(()=>checkImageEnvelope(apng,'image/png'),e=>e.status===422&&e.message.includes('動畫'));
 await assert.rejects(pair(apng,'image/png',256,280),e=>e.status===422);
 const webp=await sharp(png).webp().toBuffer(),anim=Buffer.alloc(14);anim.write('ANIM');anim.writeUInt32LE(6,4);const marked=Buffer.concat([webp,anim]);marked.writeUInt32LE(marked.length-8,4);
 assert.throws(()=>checkImageEnvelope(marked,'image/webp'),e=>e.status===422&&e.message.includes('動畫'));
 await assert.rejects(pair(marked,'image/webp',256,280),e=>e.status===422);
});
