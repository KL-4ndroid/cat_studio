import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
import {verifyDisplaySource,displaySourceAction} from '../cat-physical-display-source.mjs';
const sha=b=>createHash('sha256').update(b).digest('hex');
const width=320,height=350,raw=Buffer.alloc(width*height*4);
for(let y=25;y<300;y++)for(let x=20;x<300;x++){const i=(y*width+x)*4;raw.set([160,90,70,255],i)}
const png=await sharp(raw,{raw:{width,height,channels:4}}).png().toBuffer(),webp=await sharp(raw,{raw:{width,height,channels:4}}).webp({lossless:true}).toBuffer();
const meta=(b,mime='image/png')=>({id:'01',revision:1,sha256:sha(b),bytes:b.length,mime,width,height,verified:false});
const source=meta(png);
test('verifies exact original bytes, transparency and dimensions for PNG and WebP',async()=>{
 assert.equal(await verifyDisplaySource(png,source),true);
 assert.equal(await verifyDisplaySource(webp,meta(webp,'image/webp')),true);
 await assert.rejects(verifyDisplaySource(png,{...source,sha256:'a'.repeat(64)}),{status:422});
 await assert.rejects(verifyDisplaySource(png,{...source,width:321}),{status:422});
 await assert.rejects(verifyDisplaySource(png,{...source,mime:'image/webp'}),{status:422});
 const opaque=await sharp({create:{width,height,channels:3,background:'red'}}).png().toBuffer();
 await assert.rejects(verifyDisplaySource(opaque,meta(opaque)),{status:422});
 const broken=Buffer.from(png);broken[broken.length-5]^=255;
 await assert.rejects(verifyDisplaySource(broken,meta(broken)),{status:422});
});
const url='https://test-project.supabase.co',bucket='studio-physical-private',suffix='01/1/'+source.sha256+'.png',stage='display-source-staging/'+suffix,final='display-source/'+suffix;
function fixture(){
 let record=null;const blobs=new Map(),requests=[],calls=[];
 const c={url,service:'mock-service'},a={id:'test-actor',role:'owner'};
 const call=async(c,path,{body})=>{
  calls.push(path);
  if(path.endsWith('_reserve')){record??={...source};return record}
  if(path.endsWith('_status'))return record;
  if(path.endsWith('_confirm')){assert.equal(body.p_sha,record.sha256);record={...record,verified:true};return record}
  throw Error('unexpected RPC '+path);
 };
 const fetcher=async(u,init)=>{
  const p=new URL(u);assert.equal(p.origin,url);assert.equal(init.headers.Authorization,'Bearer mock-service');assert.equal(init.redirect,'error');
  requests.push([init.method??'GET',p.pathname]);
  const prefix='/storage/v1/object/';
  assert(p.pathname.startsWith(prefix));const rest=p.pathname.slice(prefix.length);
  if(rest.startsWith('upload/sign/')){assert.equal(init.headers['x-upsert'],'false');return Response.json({url:'/object/upload/sign/'+bucket+'/'+stage+'?token=mock'})}
  if(rest.startsWith('sign/'))return Response.json({signedURL:'/object/sign/'+bucket+'/'+final+'?token=mock'});
  if(rest.startsWith('authenticated/')){const k=rest.slice(('authenticated/'+bucket+'/').length),b=blobs.get(k);return b?new Response(b,{headers:{'content-type':'image/png','content-length':String(b.length)}}):new Response(null,{status:404})}
  if(rest===bucket+'/'+final&&init.method==='POST'){assert.equal(init.headers['x-upsert'],'false');if(blobs.has(final))return new Response(null,{status:409});blobs.set(final,Buffer.from(init.body));return Response.json({ok:true})}
  throw Error('unexpected storage path '+rest);
 };
 const run=(action,body={},method='POST',role='owner',fetchOverride=fetcher)=>displaySourceAction({c,a:{...a,role},req:{method,body,query:body},action,call,payload:r=>r.body},fetchOverride);
 return {run,blobs,requests,calls,record:()=>record};
}
process.env.STUDIO_DISPLAY_PHOTOS_ENABLED='1';
test('private archive is reserved, exact-verified, idempotent and downloadable only after verification',async()=>{
 const x=fixture();
 const reserved=await x.run('display-photo-source-reserve',source);
 assert.equal(reserved.upload.key,stage);assert.equal(reserved.source.verified,false);
 await assert.rejects(x.run('display-photo-source-download',{id:'01',revision:'1'},'GET'),{status:409});
 await assert.rejects(x.run('display-photo-source-finalize',{id:'01',revision:1,sha256:source.sha256}),{status:409});
 assert.equal(x.record().verified,false);
 x.blobs.set(stage,png);
 const result=await x.run('display-photo-source-finalize',{id:'01',revision:1,sha256:source.sha256});
 assert.equal(result.source.verified,true);assert.deepEqual(x.blobs.get(final),png);
 const before=x.requests.filter(([m,p])=>m==='POST'&&p.endsWith('/'+final)).length;
 await x.run('display-photo-source-finalize',{id:'01',revision:1,sha256:source.sha256});
 assert.equal(x.requests.filter(([m,p])=>m==='POST'&&p.endsWith('/'+final)).length,before);
 assert.equal((await x.run('display-photo-source-reserve',source)).upload,null);
 assert.equal((await x.run('display-photo-source-download',{id:'01',revision:'1'},'GET')).download.key,final);
 await assert.rejects(x.run('display-photo-source-download',{id:'01',revision:'1'},'GET','maker'),{status:403});
});
test('bad staged data never becomes a verified archive or permanent object',async()=>{
 const x=fixture();await x.run('display-photo-source-reserve',source);const bad=Buffer.from(png);bad[30]^=1;x.blobs.set(stage,bad);
 await assert.rejects(x.run('display-photo-source-finalize',{id:'01',revision:1,sha256:source.sha256}),{status:422});
 assert(!x.blobs.has(final));assert.equal(x.record().verified,false);
});
test('invalid version and untrusted signed path are rejected',async()=>{
 const x=fixture();
 await assert.rejects(x.run('display-photo-source-reserve',{...source,id:'../'}),{status:400});
 await assert.rejects(x.run('display-photo-source-reserve',source,'POST','owner',async()=>Response.json({url:'/object/upload/sign/other/path?token=mock'})),{status:502});
});
