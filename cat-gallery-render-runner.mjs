// Candidate trusted rendering worker: local checkout only, synthetic/official recipes only in CI.
// Never execute guest-provided markup or open a guest-supplied URL.
import fs from 'node:fs/promises';
import {mockGalleryCms} from './tests/gallery-cms-fixture.mjs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {validateDesign,sha256,renderIdentity,validateSubmission,createWork,transition,remixProjection} from './cat-gallery-contract.mjs';
import {encodeGalleryPreview} from './cat-gallery-preview.mjs';
import {inspirationCatalog,makeInspirationState} from './cat-inspiration-v1.mjs';
import {renderGalleryDesign} from './cat-gallery-render-core.mjs';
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
 await mockGalleryCms(page);
 await page.goto(root+'/?release=mvp');await page.waitForFunction(()=>!!window.__galleryRenderFixture);
 const before=await page.evaluate(()=>({design:window.__galleryRenderFixture.snapshot(),storage:Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]))}));
 const base=validateDesign(before.design).snapshot,report=[];
 const natural={renderer:'catlab-2d-v1',pigment:'natural',pearls:true},flat={...natural,pigment:'flat'};
 const render=(d,settings)=>renderGalleryDesign(page,d,settings);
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
 // Prove anonymizing palette IDs/names cannot change rendered art, using the original renderer.
 const remixNow='2026-12-08T00:00:00.000Z',remixId='e81c0231-156a-4b29-baa2-200000000001';
 const remixCases=[{design:d,settings:natural},{design:d,settings:flat},{design:{...d,left:makeInspirationState(inspirationCatalog[10],base.palette,base.left),right:makeInspirationState(inspirationCatalog[18],base.palette,base.left)},settings:{...natural,pearls:false}}];
 for(const [i,c] of remixCases.entries()){
  const submitted=validateSubmission({requestId:'e81c0231-156a-4b29-baa2-200000000002',design:c.design,title:'工作室測試花色',consent:{version:'gallery-consent-v1',public:true,remix:true},render:c.settings});
  let w=createWork(remixId,submitted,remixNow);w=transition(w,{type:'approve',expected:1,revision:1},{role:'owner',now:remixNow});w=transition(w,{type:'publish',expected:2,revision:1,verifiedDesignHash:submitted.content.designHash,verifiedContentHash:submitted.contentHash},{role:'owner',now:remixNow});
  const copy=remixProjection(w,1),original=await render(c.design,c.settings),anonymized=await render(copy.design,copy.render);
  assert.equal(anonymized.mediaHash,original.mediaHash,'remix changes original rendered artwork '+i);
  console.log('PASS GAL-05b-1 anonymized drawing same-engine WebP bytes '+engine+' case='+i);
 }
 const after=await page.evaluate(()=>({design:window.__galleryRenderFixture.snapshot(),storage:Object.fromEntries(Object.keys(localStorage).sort().map(k=>[k,localStorage.getItem(k)]))}));
 assert.deepEqual(after,before,'renderer must not rewrite editor snapshot/localStorage');assert.deepEqual(errors,[]);
 console.log('PASS same-engine deterministic bytes, asymmetric ears, NPR/flat, pearls, original draft/storage unchanged');
 await fs.writeFile(dir+'/report.json',JSON.stringify({engine,fixtureOnly:true,physicalDevice:false,rendererSourceSha:sha256(source),count:report.length,report},null,2));
}finally{await ctx.close();await browser.close();}
