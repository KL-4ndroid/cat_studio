// Candidate trusted rendering worker: local checkout only, synthetic/official recipes only in CI.
// Never execute guest-provided markup or open a guest-supplied URL.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {validateDesign,sha256,renderIdentity} from './cat-gallery-contract.mjs';
import {encodeGalleryPreview} from './cat-gallery-preview.mjs';
import {inspirationCatalog,makeInspirationState} from './cat-inspiration-v1.mjs';
import sharp from 'sharp';
const root='http://127.0.0.1:8765',engine=process.env.CAT_BROWSER||'chromium';
const require=createRequire(import.meta.url),{chromium,webkit}=require(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const source=await fs.readFile(new URL('./index.html',import.meta.url),'utf8'),bridge=await fs.readFile(new URL('./cat-gallery-render-bridge.js',import.meta.url),'utf8');
const anchor='\ncloudCustomer50();\n})();';
assert.equal(source.split(anchor).length,2,'pinned editor injection anchor must be unique');
const html=source.replace(anchor,()=>'\n'+bridge+anchor);
const browser=await(engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{headless:true}:{headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
const ctx=await browser.newContext({viewport:{width:1024,height:768},deviceScaleFactor:1,serviceWorkers:'block'}),page=await ctx.newPage();
const errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
const dir='gallery-render-results/'+engine;await fs.mkdir(dir,{recursive:true});
try{
 await page.route('**/*',async route=>{
  const req=route.request(),url=new URL(req.url());
  if(url.origin!==root)return route.abort();
  if(req.method()!=='GET')return route.abort();
  if(url.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{error:'isolated renderer'}});
  if(url.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
  return route.continue();
 });
 await page.goto(root+'/?release=mvp');await page.waitForFunction(()=>!!window.__galleryRenderFixture);
 const before=await page.evaluate(()=>({design:window.__galleryRenderFixture.snapshot(),storage:Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]))}));
 const base=validateDesign(before.design).snapshot,report=[];
 const natural={renderer:'catlab-2d-v1',pigment:'natural',pearls:true},flat={...natural,pigment:'flat'};
 async function render(d,settings){
  const {snapshot,hash}=validateDesign(d);
  const image=await page.evaluate(async({snapshot,settings})=>{
   const svg=window.__galleryRenderFixture.svg(snapshot,settings);
   const uri=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
   try{
    const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('render decode failed'));img.src=uri;});
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;const c=canvas.getContext('2d');c.drawImage(img,0,0,1024,512);
    return {data:canvas.toDataURL('image/png').split(',')[1],natural:svg.includes('data-pigment-profile="npr-02.2"'),nose:svg.includes('data-cat-nose'),svgBytes:svg.length};
   }finally{URL.revokeObjectURL(uri);}
  },{snapshot,settings});
  assert(image.nose,'original gold nose missing');assert.equal(image.natural,settings.pigment==='natural');
  const png=Buffer.from(image.data,'base64'),out=await encodeGalleryPreview(png,'image/png');
  const p=await sharp(png).ensureAlpha().raw().toBuffer(),w=await sharp(out.webp).ensureAlpha().raw().toBuffer();
  assert.equal(p.length,w.length);let sum=0,nonBackground=0;
  for(let i=0;i<p.length;i+=4){for(let k=0;k<3;k++)sum+=Math.abs(p[i+k]-w[i+k]);assert.equal(p[i+3],w[i+3]);if(Math.abs(p[i]-245)+Math.abs(p[i+1]-241)+Math.abs(p[i+2]-232)>25)nonBackground++;}
  const mae=sum/(p.length*.75);assert(nonBackground>5000,'blank art');assert(mae<6,'WebP visual difference '+mae);
  return {webp:out.webp,mediaHash:out.hash,designHash:hash,renderIdentity:renderIdentity({designHash:hash,render:settings}),mae,svgBytes:image.svgBytes};
 }
 for(const item of inspirationCatalog){
  const left=makeInspirationState(item,base.palette,base.left),d={...base,left,right:structuredClone(left),same:true};
  const out=await render(d,natural);
  await fs.writeFile(dir+'/'+item.id+'.webp',out.webp);
  report.push({id:item.id,bytes:out.webp.length,mae:Number(out.mae.toFixed(4)),renderIdentity:out.renderIdentity});
  console.log('PASS original 2D recipe '+item.id+' WebP bytes='+out.webp.length+' MAE='+out.mae.toFixed(4));
 }
 assert.equal(report.length,19);
 const left=makeInspirationState(inspirationCatalog[0],base.palette,base.left),right=makeInspirationState(inspirationCatalog[5],base.palette,base.left);
 const d={...base,left,right,same:false},n=await render(d,natural),f=await render(d,flat),p=await render(d,{...natural,pearls:false}),repeat=await render(d,natural);
 assert.notEqual(n.mediaHash,f.mediaHash);assert.notEqual(n.mediaHash,p.mediaHash);assert.equal(n.mediaHash,repeat.mediaHash);
 assert.notEqual(n.renderIdentity,f.renderIdentity);assert.notEqual(n.renderIdentity,p.renderIdentity);
 const swapped=await render({...d,left:right,right:left},natural);assert.notEqual(n.mediaHash,swapped.mediaHash);
 const after=await page.evaluate(()=>({design:window.__galleryRenderFixture.snapshot(),storage:Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]))}));
 assert.deepEqual(after,before,'renderer must not rewrite editor snapshot/localStorage');assert.deepEqual(errors,[]);
 console.log('PASS same-engine deterministic bytes, asymmetric ears, NPR/flat, pearls, original draft/storage unchanged');
 await fs.writeFile(dir+'/report.json',JSON.stringify({engine,fixtureOnly:true,physicalDevice:false,rendererSourceSha:sha256(source),count:report.length,report},null,2));
}finally{await ctx.close();await browser.close();}
