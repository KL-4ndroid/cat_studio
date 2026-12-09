// Actual Chromium browser test of B owner-side reference + review controls.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {createHash,randomUUID} from 'node:crypto';
import path from 'node:path';
import sharp from 'sharp';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
const require=createRequire(import.meta.url),{chromium}=require(path.join(process.env.RUNNER_TEMP,'cat-qa','node_modules','playwright'));
const browser=await chromium.launch({headless:true});
const ctx=await browser.newContext({viewport:{width:390,height:844}}),page=await ctx.newPage();
const origin='http://127.0.0.1:8765',pid=randomUUID(),hash='a'.repeat(64),contentHash='b'.repeat(64);
const ear={mode:1,cols:['cream','cream','cream'],zones:Object.fromEntries(['leftEar','rightEar','leftForehead','rightForehead','centerForehead','leftCheek','rightCheek','muzzle'].map(k=>[k,0])),join:'meet',finish:'solid',muzzle:0,stripe:0,unpaintedBase:true,drawing:[]};
const design={format:'MILUBANBAN-CAT-DESIGN-V4',version:4,revision:'5.0.1',same:false,left:{...ear,drawing:[{tool:'brush',color:'ochre',width:14,points:[[42,42],[52,52],[63,61],[78,65],[87,58]]}]},right:ear,geometry:normalizeGeometry({}),palette:[{id:'cream',name:'QA',hex:'#E9D9C8',enabled:true},{id:'ochre',name:'QA',hex:'#C8A27C',enabled:true}]};
const render={renderer:'catlab-2d-v1',pigment:'natural',pearls:true};
try{
 await page.route(origin+'/qa-manual-studio',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><html><body></body></html>'}));
 await page.goto(origin+'/qa-manual-studio');
 await page.evaluate(()=>localStorage.setItem('mb-cat-v4-pair','QA sentinel - do not modify'));
 const result=await page.evaluate(async({design,render})=>{
  const {renderManualReference}=await import('/cat-gallery-manual-reference.mjs');
  const png=await renderManualReference(design,render);
  return [...new Uint8Array(await png.arrayBuffer())];
 },{design,render});
 const png=Buffer.from(result),m=await sharp(png).metadata();assert.equal(m.width,1024);assert.equal(m.height,512);
 const pixels=await sharp(png).removeAlpha().raw().toBuffer();let nonBackground=0;for(let i=0;i<pixels.length;i+=3)if(Math.abs(pixels[i]-245)+Math.abs(pixels[i+1]-241)+Math.abs(pixels[i+2]-232)>25)nonBackground++;assert(nonBackground>5000,'reference must display real artwork');
 assert.equal(await page.evaluate(()=>localStorage.getItem('mb-cat-v4-pair')),'QA sentinel - do not modify');
 assert.equal(await page.locator('iframe').count(),0);
 const webp=await sharp(png).webp({quality:90}).toBuffer(),mediaHash=createHash('sha256').update(webp).digest('hex');
 let work={publicId:pid,seq:1,latest:1,blockedThrough:0,review:'submitted',visibility:'private',published:null,featured:false,title:'QA',author:'',story:'',consent:{public:true,remix:false},history:[],events:[]},reviews=0,publishes=0,ready=true;
 await page.route('**/api/gallery?*',async route=>{
  const action=new URL(route.request().url()).searchParams.get('action'),b=route.request().postDataJSON?.();
  const json=body=>route.fulfill({json:body});
  if(action==='capabilities')return json({manualReview:true,publish:true});
  if(action==='owner-list')return json({items:[work],next:null});
  if(action==='owner-detail')return json(work);
  if(action==='manual-owner-input')return json({publicId:pid,seq:work.seq,revision:1,design,render,designHash:hash,contentHash,state:ready?'ready':'missing',mediaHash:ready?mediaHash:null});
  if(action==='manual-owner-image')return route.fulfill({contentType:'image/webp',body:webp});
  if(action==='manual-owner-review'){assert.equal(b.confirmed,true);assert.equal(b.mediaHash,mediaHash);assert.equal(b.designHash,hash);assert.equal(b.contentHash,contentHash);assert.equal(b.expected,work.seq);reviews++;work={...work,seq:2,review:'approve'};return json({publicId:pid,seq:2});}
  if(action==='publish'){assert.equal(b.expected,2);publishes++;work={...work,seq:3,published:1,visibility:'published'};return json({publicId:pid,seq:3});}
  throw Error('unexpected action '+action);
 });
 await page.evaluate(async()=>{
  const html=await (await fetch('/studio.html')).text(),doc=new DOMParser().parseFromString(html,'text/html');
  document.body.append(doc.getElementById('studioGalleryCenter'));
  const {mountStudioGallery}=await import('/cat-gallery-studio.mjs');
  window.qaGallery=mountStudioGallery({getSession:()=>({token:'synthetic-token',role:'owner',epoch:1,view:'gallery'}),run:async fn=>fn(),ask:async()=>true});
  await window.qaGallery.open();
 });
 await page.locator('#sgList button').first().click();
 await page.locator('#sgReferenceImage:not([hidden])').waitFor({timeout:35000});
 assert.equal(await page.locator('#sgApprove').isDisabled(),true);assert.equal(await page.locator('#sgPublish').isDisabled(),true);assert.equal(await page.locator('#sgPreviewRequest').isHidden(),true);
 await page.locator('#sgManualConfirm').check();assert.equal(await page.locator('#sgApprove').isEnabled(),true);
 // Refresh resets the manual confirmation, even for the same revision.
 await page.locator('#sgPreviewRefresh').click();await page.locator('#sgReferenceImage:not([hidden])').waitFor({timeout:35000});
 assert.equal(await page.locator('#sgManualConfirm').isChecked(),false);assert.equal(await page.locator('#sgApprove').isDisabled(),true);
 await page.locator('#sgManualConfirm').check();await page.locator('#sgApprove').click();
 await page.waitForFunction(()=>document.getElementById('sgDetail').hidden);assert.equal(reviews,1);assert.equal(publishes,0);
 await page.locator('#sgList button').first().click();await page.locator('#sgReferenceImage:not([hidden])').waitFor({timeout:35000});
 assert.equal(await page.locator('#sgPublish').isEnabled(),true);await page.locator('#sgPublish').click();
 await page.waitForFunction(()=>document.getElementById('sgDetail').hidden);assert.equal(publishes,1);
 ready=false;await page.locator('#sgList button').first().click();await page.waitForFunction(()=>document.getElementById('sgPreviewStatus').textContent.includes('尚未收到完整圖片'));
 assert.equal(await page.locator('#sgApprove').isDisabled(),true);assert.equal(await page.locator('#sgPublish').isDisabled(),true);
 await page.evaluate(()=>window.qaGallery.reset());assert.equal(await page.locator('iframe').count(),0);assert.equal(await page.locator('#sgReferenceImage').getAttribute('src'),null);
 assert.equal(await page.evaluate(()=>localStorage.getItem('mb-cat-v4-pair')),'QA sentinel - do not modify');
 console.log('PASS B actual sandboxed original 2D reference, nonblank raster, unchanged draft, exact manual confirmation, refresh reset, separate publish and missing image fail closed');
}finally{await ctx.close();await browser.close();}
