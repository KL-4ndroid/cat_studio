import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {encodeGalleryPreview,PREVIEW_SPEC} from '../cat-gallery-preview.mjs';
import {sha256} from '../cat-gallery-contract.mjs';
test('one bounded WebP, canonical dimensions and preserved alpha; no embedded metadata',async()=>{
 const data=Buffer.alloc(1024*512*4);
 for(let y=0;y<512;y++)for(let x=0;x<1024;x++){let i=(y*1024+x)*4;data[i]=180+(x%17);data[i+1]=140+(y%11);data[i+2]=90;data[i+3]=x<100?0:255;}
 const png=await sharp(data,{raw:{width:1024,height:512,channels:4}}).png().toBuffer();
 const out=await encodeGalleryPreview(png,'image/png'),m=await sharp(out.webp).metadata();
 assert.equal(m.format,'webp');assert.equal(m.width,1024);assert.equal(m.height,512);assert.equal(m.hasAlpha,true);assert.equal(m.exif,undefined);assert.equal(m.icc,undefined);assert.equal(out.hash,sha256(out.webp));assert.ok(out.webp.length<=PREVIEW_SPEC.maxOutputBytes);
 const raw=await sharp(out.webp).ensureAlpha().raw().toBuffer();assert.equal(raw[3],0);assert.equal(raw[400*4+3],255);
});
test('reject arbitrary, oversized, wrong dimensions and invalid mime',async()=>{
 const small=await sharp({create:{width:64,height:64,channels:3,background:'#fff'}}).png().toBuffer();
 await assert.rejects(encodeGalleryPreview(small,'image/png'),/dimensions/);
 await assert.rejects(encodeGalleryPreview(Buffer.from('<svg/>'),'image/png'));
 await assert.rejects(encodeGalleryPreview(small,'image/jpeg'));
 await assert.rejects(encodeGalleryPreview(Buffer.alloc(2000001),'image/png'),/invalid_preview/);
});
