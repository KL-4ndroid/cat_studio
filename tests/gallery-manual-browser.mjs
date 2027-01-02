// B browser candidate: real existing 2D capture and opaque-origin reference, mock HTTP.
import {mockGalleryCms} from './gallery-cms-fixture.mjs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import sharp from 'sharp';
const {chromium,webkit}=createRequire(import.meta.url)(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const engine=process.env.CAT_BROWSER||'chromium',browser=await(engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{headless:true}:{headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
const hash=b=>createHash('sha256').update(b).digest('hex');
const ctx=await browser.newContext({viewport:{width:390,height:844},acceptDownloads:true});
const p=await ctx.newPage(),posts=[],apiFrameRequests=[];
await mockGalleryCms(p);
await p.route('**/api/account?**',r=>r.fulfill({json:{enabled:false,signup:false,claim:false}}));
let submitted=null,candidate=null,receipt=null,item=null,failReference=true;const childNetwork=[];p.on('request',r=>{try{if(r.frame()!==p.mainFrame()&&/^https?:/.test(r.url()))childNetwork.push(new URL(r.url()).pathname)}catch{}});
const caps={submissions:true,management:true,publicRead:false,largeUpload:false,publish:true,remix:false,manualReview:true};
try{
 let sourceRequests=0;
 await p.route(/\/\?galleryReference=1$/,async r=>{
  sourceRequests++;if(failReference)return r.fulfill({status:403,body:'protected preview'});
  const response=await r.fetch();const html=await response.text();
  // Hosting injection must never run or invalidate the trusted editor source.
  return r.fulfill({response,body:html.replace('</body>','<script src="/hosting-toolbar.js"></script><script>throw Error("injected toolbar")</script></body>')});
 });
 await p.route('**/api/studio?**',r=>{
  if(r.request().frame()!==p.mainFrame())apiFrameRequests.push('studio');
  const action=new URL(r.request().url()).searchParams.get('action');
  return action==='login'?r.fulfill({json:{role:'owner',accessToken:'fixture-token'}}):action==='orders'?r.fulfill({json:{orders:[],next:null}}):action==='work'?r.fulfill({json:{configured:false}}):r.fulfill({status:503,json:{error:'isolated'}});
 });
 await p.route('**/api/gallery?**',async r=>{
  const req=r.request(),action=new URL(req.url()).searchParams.get('action');
  if(req.frame()!==p.mainFrame())apiFrameRequests.push(action);
  if(action==='capabilities')return r.fulfill({json:caps});
  const body=req.postDataJSON();posts.push({action,body});
  if(action==='submit'){if(submitted)assert.deepEqual(body,submitted);else submitted=body;return r.fulfill({json:{publicId:body.publicId,revision:1,seq:1}});}
  if(action==='manual-image'){
   assert.equal(body.publicId,submitted.publicId);assert.equal(body.expected,1);assert.equal(body.revision,1);
   if(posts.filter(x=>x.action===action).length===1)return r.fulfill({status:503,json:{error:'unavailable'}});
   const initial=posts.find(x=>x.action===action).body;assert.deepEqual(body,initial);
   candidate=await sharp(Buffer.from(body.data,'base64')).webp({quality:90}).toBuffer();
   receipt={state:'ready',hash:hash(candidate)};
   return r.fulfill({json:receipt});
  }
  assert.equal(req.headers()['authorization'],'Bearer fixture-token');
  if(action==='owner-list')return r.fulfill({json:{items:[item],next:null}});
  if(action==='owner-detail')return r.fulfill({json:{...item,story:submitted.submission.story,consent:submitted.submission.consent,history:[],events:[]}});
  if(action==='manual-owner-preview')return r.fulfill({json:{publicId:item.publicId,revision:1,seq:item.seq,design:submitted.submission.design,render:submitted.submission.render,designHash:'1'.repeat(64),contentHash:'2'.repeat(64),mediaHash:receipt.hash,verified:item.review==='approve',image:{mime:'image/webp',data:candidate.toString('base64')}}});
  if(action==='manual-owner-approve'){assert.equal(body.compared,true);assert.equal(body.mediaHash,receipt.hash);assert.equal(body.designHash,'1'.repeat(64));assert.equal(body.contentHash,'2'.repeat(64));assert.equal(body.expected,item.seq);item.review='approve';item.seq++;return r.fulfill({json:{publicId:item.publicId,seq:item.seq}});}
  if(action==='manual-owner-publish'){assert.equal(item.review,'approve');assert.equal(body.mediaHash,receipt.hash);assert.equal(body.expected,item.seq);item.seq++;item.visibility='published';item.published=1;return r.fulfill({json:{publicId:item.publicId,seq:item.seq}});}
  assert.fail('unexpected gallery route '+action);
 });
 await p.goto('http://127.0.0.1:8765/?release=mvp');await p.waitForFunction(()=>!document.getElementById('v42Editor').inert&&!!document.getElementById('cloud50Status'));
 await p.locator('[data-tool=bucket][data-ready=true]').waitFor();await p.locator('#drawPalette [data-draw-color]').nth(2).click();await p.locator('#drawTool [data-tool=brush]').click();
 const draw=p.locator('#drawSvg');await draw.scrollIntoViewIfNeeded();const points=await draw.evaluate(s=>[[47,66],[60,66],[65,75]].map(([x,y])=>{const q=new DOMPoint(x*1.38,y*1.38+55).matrixTransform(s.getScreenCTM());return [q.x,q.y]}));await p.mouse.move(...points[0]);await p.mouse.down();for(const q of points.slice(1))await p.mouse.move(...q,{steps:8});await p.mouse.up();
 await p.locator('#v42DoneTop').click();await p.locator('#v42Share').click();await p.locator('#catGalleryOpen').click();
 assert(await p.locator('#catGalleryRemix').isHidden());
 const storage=()=>p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])));
 const before=await storage();
 await p.locator('#catGalleryTitle').fill('Manual synthetic');await p.locator('#catGalleryStory').fill('QA');await p.locator('#catGalleryConsent').check();await p.locator('#catGalleryPrepare').click();
 await p.locator('#catGalleryBackup').waitFor({state:'visible'});assert.equal(posts.length,0);
 const code=await p.locator('#catGalleryCode').inputValue();
 const download=p.waitForEvent('download');await p.locator('#catGalleryRecovery').click();const file=await download;
 const fs=await import('node:fs/promises');const backup=await fs.readFile(await file.path());assert(!backup.includes(Buffer.from(code.split('.')[1])));
 assert(backup.toString('utf8').startsWith('CAT-GALLERY-RECOVERY-V2\n'));
 await p.locator('#catGallerySaved').check();await p.locator('#catGallerySend').click();
 await p.waitForFunction(()=>document.getElementById('catGallerySend').textContent==='重試同一份投稿');await p.locator('#catGallerySend').click();await p.waitForFunction(()=>document.getElementById('catGallerySend').textContent==='已送出');
 assert.equal(submitted.submission.consent.remix,false);assert(submitted.submission.design.left.drawing.length>0);assert.deepEqual(await storage(),before);
 const encoded=await p.evaluate(async({backup,code})=>{const c=await import('/cat-gallery-client.mjs');const pending=await c.restoreRecovery(new Blob([Uint8Array.from(atob(backup),x=>x.charCodeAt(0))]),code);return pending.manualMedia.data;},{backup:backup.toString('base64'),code});
 assert.equal(encoded,posts.find(x=>x.action==='manual-image').body.data);
 item={publicId:submitted.publicId,seq:1,latest:1,published:null,visibility:'private',review:'submitted',blockedThrough:0,title:'Manual synthetic',author:''};
 await p.goto('http://127.0.0.1:8765/studio.html');await p.locator('#email').fill('fixture@example.test');await p.locator('#password').fill('fixture');await p.locator('#loginForm button').click();await p.locator('#studioNav').waitFor({state:'visible'});await p.waitForFunction(()=>document.querySelector('#studioNav').getAttribute('aria-busy')==='false');
 await p.locator('#studioNav [data-studio-view="gallery"]').click();await p.locator('#sgList button').click();
 await p.locator('#sgPreviewStatus').filter({hasText:'原稿比對圖產生失敗'}).waitFor({state:'visible',timeout:40000});
 assert(await p.locator('#sgPreviewImage').isVisible());assert(await p.locator('#sgApprove').isDisabled());assert(await p.locator('#sgPublish').isDisabled());assert(await p.locator('#sgManualCompared').isHidden());failReference=false;
 await p.locator('#sgPreviewRefresh').click();
 await p.locator('#sgManualCompare img').waitFor({state:'visible',timeout:40000});assert(await p.locator('#sgPreviewImage').isVisible());assert(await p.locator('#sgApprove').isDisabled());assert(await p.locator('#sgPublish').isDisabled());assert.deepEqual(apiFrameRequests,[]);
 assert.deepEqual(childNetwork,[]);assert.equal(await p.locator('#sgList button').getAttribute('aria-pressed'),'true');
 assert.equal(await p.locator('.sg-records[open]').count(),0);
 for(const width of [320,390,1280]){
  await p.setViewportSize({width,height:844});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  const images=await p.locator('#sgPreviewGrid img').evaluateAll(es=>es.map(e=>({x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y,w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height})));
  assert(images.every(i=>i.w>0&&Math.abs(i.w/i.h-2)<.1));assert(width===1280?Math.abs(images[0].y-images[1].y)<4:images[1].y>images[0].y);
  assert(await p.locator('#sgApprove,#sgPublish,#sgReject,#sgPreviewRefresh').evaluateAll(es=>es.every(e=>e.getBoundingClientRect().height>=44)));
  await fs.mkdir('gallery-ui-results',{recursive:true});await p.locator('#sgDetail').screenshot({path:'gallery-ui-results/'+engine+'-studio-review-'+width+'.png',animations:'disabled'});
 }
 await p.setViewportSize({width:390,height:844});
 const ref=await p.locator('#sgManualCompare img').evaluate(async el=>{const r=await fetch(el.src);return Array.from(new Uint8Array(await r.arrayBuffer()));});
 const a=await sharp(candidate).ensureAlpha().raw().toBuffer(),b=await sharp(Buffer.from(ref)).ensureAlpha().raw().toBuffer();assert.equal(a.length,b.length);
 let sum=0;for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]-b[i]);assert(sum/a.length<6,'reference artwork divergence');
 const successfulSourceRequests=sourceRequests;assert(successfulSourceRequests>=2);assert.equal(posts.filter(x=>x.action==='manual-owner-preview').length,2);
 await p.locator('#sgManualCompared').check();assert(await p.locator('#sgApprove').isEnabled());
 await p.locator('#sgApprove').click();await p.locator('#confirmNo').click();assert.equal(posts.filter(x=>x.action==='manual-owner-approve').length,0);
 await p.locator('#sgApprove').click();await p.locator('#confirmYes').click();await p.locator('#sgList button').filter({hasText:'已審核'}).click();await p.locator('#sgManualCompare img').waitFor({state:'visible',timeout:40000});assert(await p.locator('#sgPublish').isEnabled());assert.equal(sourceRequests,successfulSourceRequests,'static source reused after approval');assert.equal(posts.filter(x=>x.action==='manual-owner-publish').length,0);
 await p.locator('#sgPublish').click();await p.locator('#confirmYes').click();await p.locator('#sgList button').filter({hasText:'已公開'}).waitFor({state:'visible'});
 assert.equal(posts.filter(x=>x.action==='manual-owner-publish').length,1);
 await p.locator('#studioNav [data-studio-view="production"]').click();assert.equal(await p.locator('#sgManualCompare img').getAttribute('src'),null);assert.equal(await p.locator('iframe[title="私人原始設計比對"]').count(),0);
 console.log('PASS B '+engine+' frozen capture, recovery/retry, opaque reference, owner compare and distinct publish; mock HTTP only');
}finally{await ctx.close();await browser.close();}
