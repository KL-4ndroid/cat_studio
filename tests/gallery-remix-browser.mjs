import {mockGalleryCms} from './gallery-cms-fixture.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import sharp from 'sharp';
import {validateSubmission,createWork,transition,remixProjection,publicProjection} from '../cat-gallery-contract.mjs';
const {chromium,webkit}=createRequire(import.meta.url)(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const engine=process.env.CAT_BROWSER||'chromium',browser=await(engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{headless:true}:{headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
const root='http://127.0.0.1:8765/',id='e81c0231-156a-4b29-baa2-100000000001',req='e81c0231-156a-4b29-baa2-100000000002',now='2026-12-08T00:00:00.000Z';
const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,acceptDownloads:true}),p=await ctx.newPage(),errors=[],calls=[];
await mockGalleryCms(p);
p.on('pageerror',e=>errors.push(e.message));
const PAIR='mb-cat-v4-pair',SAVED='mb-cat-v4-saved',PRIOR='mb-cat-v43-previous-draft';
const read=()=>p.evaluate(([a,b,c])=>({pair:localStorage.getItem(a),saved:localStorage.getItem(b),prior:localStorage.getItem(c)}),[PAIR,SAVED,PRIOR]);
const boot=async path=>{await p.goto(root+path);await p.locator('#cloud50Status').waitFor({state:'attached'});await p.locator('#v42Editor:not([inert])').waitFor({state:'visible'});await p.locator('[data-tool=bucket][data-ready=true]').waitFor();};
const webp=await sharp({create:{width:1024,height:512,channels:3,background:'#f5f1e8'}}).webp().toBuffer();
let allowed=false,consent=false,withdrawn=false,projection,detail;
try{
 await p.route('**/api/studio?**',r=>r.fulfill({status:503,json:{error:'isolated remix QA'}}));
 await p.route('**/api/gallery?**',async r=>{const u=new URL(r.request().url()),action=u.searchParams.get('action');calls.push(action);assert.equal(r.request().method(),'GET');
 if(action==='capabilities')return r.fulfill({json:{publicRead:true,remix:allowed,management:true,submissions:true,largeUpload:false,publish:false}});
 if(action==='bootstrap')return r.fulfill({json:{capabilities:{publicRead:true,remix:allowed,management:true,submissions:true,largeUpload:false,publish:false},result:{...detail,remixAllowed:consent}}});
 if(action==='detail')return r.fulfill({json:{...detail,remixAllowed:consent}});
 if(action==='design-image')return r.fulfill({body:webp,contentType:'image/webp'});
 if(action==='remix'){assert.equal(u.searchParams.get('id'),id);assert.equal(u.searchParams.get('revision'),'1');assert.equal(r.request().headers()['x-gallery-management'],undefined);return withdrawn?r.fulfill({status:404,json:{error:'not_found'}}):r.fulfill({json:projection});}
 throw Error('unexpected action '+action);});
 await boot('?release=mvp');
 const svg=p.locator('#drawSvg');await svg.scrollIntoViewIfNeeded();const pts=await svg.evaluate(e=>[[47,66],[60,66],[65,75]].map(([x,y])=>{const q=new DOMPoint(x*1.38,y*1.38+55).matrixTransform(e.getScreenCTM());return [q.x,q.y]}));await p.mouse.move(...pts[0]);await p.mouse.down();try{for(const q of pts.slice(1))await p.mouse.move(...q,{steps:8});}finally{await p.mouse.up();}
 const original=JSON.parse((await read()).pair);assert.equal(original.left.drawing.length,1);
 const design={format:'MILUBANBAN-CAT-DESIGN-V4',version:4,revision:'5.0.1',same:false,left:original.left,right:structuredClone(original.right),geometry:original.designGeom,palette:original.designPalette};design.right.drawing[0].width=3;
 const submission=validateSubmission({requestId:req,design,title:'奶茶的靈感',author:'匿名測試者',consent:{version:'gallery-consent-v1',public:true,remix:true},render:{renderer:'catlab-2d-v1',pigment:'flat',pearls:false}});
 let w=createWork(id,submission,now);w=transition(w,{type:'approve',expected:w.seq,revision:1},{role:'owner',now});const rev=w.revisions[0];w=transition(w,{type:'publish',expected:w.seq,revision:1,verifiedDesignHash:rev.content.designHash,verifiedContentHash:rev.contentHash},{role:'owner',now});projection=remixProjection(w,1);detail=publicProjection(w);
 const previous={...design,title:'上次草稿',code:'MB-CAT-PRIOR'};await p.evaluate(([k,v])=>localStorage.setItem(k,JSON.stringify(v)),[PRIOR,previous]);const prior=(await read()).prior;
 const detailUrl='gallery.html?id='+id,entry='?release=mvp&remix='+id+'&revision=1';
 await p.goto(root+detailUrl);await p.locator('#cgDetail').waitFor({state:'visible'});assert.equal(await p.locator('#cgRemix').isVisible(),false);
 allowed=true;await p.reload();await p.locator('#cgDetail').waitFor({state:'visible'});assert.equal(await p.locator('#cgRemix').isVisible(),false);
 consent=true;await p.reload();await p.locator('#cgRemix').waitFor({state:'visible'});assert.equal(new URL(await p.locator('#cgRemix').getAttribute('href')).searchParams.get('revision'),'1');
 await Promise.all([p.waitForURL(root+entry,{waitUntil:'domcontentloaded'}),p.locator('#cgRemix').click()]);await p.locator('#v42Editor:not([inert]) #catRemixStart:enabled').waitFor({state:'visible'});
 const before=await read();assert.equal(before.prior,prior);assert.deepEqual(JSON.parse(before.pair).left,original.left);assert.equal(calls.filter(x=>x==='remix').length,0);
 const confirm=async()=>{await p.locator('#catRemixStart').click();await p.locator('#catuxDialog .catux-action').filter({hasText:'開始複作'}).click();};
 await p.locator('#catRemixStart').click();await p.locator('#catuxDialog .catux-action').filter({hasText:'保留目前作品'}).click();assert.deepEqual(await read(),before);assert.equal(calls.filter(x=>x==='remix').length,0);
 withdrawn=true;await confirm();await p.locator('#catRemixStatus').filter({hasText:'原作已撤回'}).waitFor({state:'visible'});assert.deepEqual(await read(),before);
 withdrawn=false;
 await p.evaluate(k=>{window.__remixSet=Storage.prototype.setItem;Storage.prototype.setItem=function(a,v){if(a===k)throw new DOMException('QA quota','QuotaExceededError');return window.__remixSet.call(this,a,v)}},SAVED);
 try{await confirm();await p.locator('#catRemixStatus').filter({hasText:'無法安全保存草稿'}).waitFor({state:'visible'});assert.deepEqual(await read(),before);}finally{await p.evaluate(()=>{Storage.prototype.setItem=window.__remixSet;delete window.__remixSet;});}
 await confirm();await p.locator('#catRemixEntry').waitFor({state:'hidden'});await p.locator('#catRemixSourceEditor').waitFor({state:'visible'});const after=await read(),pair=JSON.parse(after.pair),backups=JSON.parse(after.saved);assert.equal(after.prior,prior);assert.equal(backups.length,1);assert.deepEqual(backups[0].left,original.left);assert(backups[0].localCopyId);assert.deepEqual(pair.left,projection.design.left);assert.deepEqual(pair.right,projection.design.right);assert.deepEqual(pair.remixMeta.source,projection.source);assert.equal(pair.remixMeta.render.pigment,'flat');assert.equal(pair.remixMeta.render.pearls,false);assert.equal(await p.locator('#nprEditorSwitch').getAttribute('aria-checked'),'false');assert.equal(await p.locator('#catRemixEntry').isVisible(),false);
 assert(!p.url().includes('remix='));await fs.mkdir('gallery-ui-results',{recursive:true});await p.screenshot({path:'gallery-ui-results/'+engine+'-remix-editor.png'});
 await p.locator('#v42DoneTop').click();await p.locator('#catRemixSourceFinish').waitFor({state:'visible'});assert.equal(await p.locator('#v55Finish3D').getAttribute('aria-checked'),'false');
 await p.locator('#v42Name').fill('我的新創作');await p.locator('#v42SaveFinal').click();await p.locator('#c1CollectionStatus').filter({hasText:'已收藏'}).waitFor({state:'visible'});
 const saved=JSON.parse((await read()).saved);assert.equal(saved.length,2);assert.equal(saved[0].remixMeta.id,pair.remixMeta.id);assert.deepEqual(saved[0].remixMeta.source,projection.source);assert.deepEqual(saved[1],backups[0]);
 await p.locator('#v42Order').click();const pending=p.waitForEvent('download');await p.locator('#v42OrderSpec').click();const file=await pending,exported=JSON.parse(await fs.readFile(await file.path(),'utf8'));assert.deepEqual(exported.remixMeta,saved[0].remixMeta);
 await boot('?release=mvp');await p.locator('#catRemixSourceEditor').waitFor({state:'visible'});assert.equal(JSON.parse((await read()).pair).remixMeta.id,pair.remixMeta.id);assert.equal((await read()).prior,prior);
 await p.locator('#v42Back').click();assert.equal(await p.locator('#v42GalleryGrid .cat-remix-attribution').count(),1);assert.deepEqual(errors,[]);console.log('PASS '+engine+' remix gate, cancellation, withdrawal, storage failure, independent backup, source/appearance/save/export/reload');
}finally{await ctx.close();await browser.close();}
