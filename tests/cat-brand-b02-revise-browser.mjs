import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const {chromium,webkit}=createRequire(import.meta.url)(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const engine=process.env.CAT_BROWSER||'chromium';
const browser=await(engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{headless:true}:{headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
const dir='cat-b02-results/'+engine,sha=process.env.GITHUB_SHA||'local',base='http://127.0.0.1:8765/',baseline='http://127.0.0.1:8766/';
await fs.mkdir(dir,{recursive:true});
const report={sha,engine,browser:browser.version(),environment:'isolated localhost, actual candidate runtime, API fixtures only, no production account/data',started:new Date().toISOString(),cases:[],screenshots:[],performance:[],assets:[],limitations:['Desktop browser mobile viewport emulation, not physical iPhone.','Public gallery empty fixture and account guest fixture; actual authenticated/hosted checks separate.','LCP/CLS laboratory observer where supported; draw timing includes automation.']};
const fail=[];
const result=async(name,fn)=>{const start=report.screenshots.length;let status='PASS';try{const data=await fn();report.cases.push({name,status,...data});console.log('PASS',name)}catch(e){status='FAIL';report.cases.push({name,status,error:String(e.stack||e)});fail.push(name);console.error('FAIL',name,String(e.message))}finally{for(const screenshot of report.screenshots.slice(start)){screenshot.caseName=name;screenshot.result=status}}};
const widths=[[320,568],[360,800],[390,844],[430,932],[768,1024],[1280,900],[844,390]];
const context=async(w,h,root=base)=>{
 const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:w<=760||h<500,hasTouch:w<=760||h<500,reducedMotion:'reduce',deviceScaleFactor:1,acceptDownloads:true});
 const p=await ctx.newPage(),errors=[],outside=[],writes=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(()=>{const m=window.__b02Metrics={lcp:null,cls:null,clsSession:null,shifts:[],lcpElement:null};let start=-Infinity,last=-Infinity,sum=0;try{new PerformanceObserver(l=>{for(const e of l.getEntries()){m.lcp=e.startTime;m.lcpElement=e.element?.id||e.element?.tagName||null}}).observe({type:'largest-contentful-paint',buffered:true})}catch{}try{if(!PerformanceObserver.supportedEntryTypes.includes('layout-shift'))return;m.cls=0;m.clsSession=0;new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput){m.cls+=e.value;if(e.startTime-last>1000||e.startTime-start>5000){start=e.startTime;sum=0;}last=e.startTime;sum+=e.value;m.clsSession=Math.max(m.clsSession,sum);m.shifts.push({ms:e.startTime,value:e.value,sources:(e.sources||[]).map(s=>({id:s.node?.id||null,tag:s.node?.tagName||null,cls:typeof s.node?.className==='string'?s.node.className:null,previous:s.previousRect?.toJSON(),current:s.currentRect?.toJSON()}))});}}).observe({type:'layout-shift',buffered:true})}catch{m.cls=null;m.clsSession=null}});
 await p.route('**/*',route=>{
  const req=route.request(),u=new URL(req.url());
  if(u.origin!==new URL(root).origin){outside.push(u.origin);return route.abort()}
  if(!u.pathname.startsWith('/api/'))return route.continue();
  const a=u.searchParams.get('action');
  if(u.pathname==='/api/studio')return route.fulfill(a==='calibrated-inspiration'?{json:{paletteVersion:null,items:[],hiddenIds:[]}}:{status:503,json:{error:'isolated fixture'}});
  if(u.pathname==='/api/gallery'){
   if(a==='bootstrap')return route.fulfill({json:{capabilities:{publicRead:true,management:false,remix:false},result:{items:[],next:null}}});
   if(a==='capabilities')return route.fulfill({json:{submissions:false,management:false,publicRead:true,largeUpload:false,publish:false}});
  }
  if(u.pathname==='/api/account'){
   if(a==='capabilities')return route.fulfill({json:{enabled:true,signup:true,claim:false,private:false,member:false,intake:false,write:false}});
   if(a==='session-mode')return route.fulfill({json:{mode:'guest'}});
   if(['status','refresh','recovery-status'].includes(a))return route.fulfill({status:401,json:{error:'unauthorized'}});
  }
  if(req.method()!=='GET')writes.push({path:u.pathname,action:a});
  return route.fulfill({status:403,json:{error:'fixture blocked'}});
 });
 return {ctx,p,errors,outside,writes};
};
const rect=async(p,sel)=>p.locator(sel).evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom,font:parseFloat(getComputedStyle(e).fontSize)}});
const overflow=p=>p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth));
const ready=async(p)=>{await p.waitForFunction(()=>!!document.getElementById('cloud50Status')&&getComputedStyle(document.body).getPropertyValue('--cozy-primary').trim()==='#386653');await p.waitForFunction(()=>!document.getElementById('v42Editor').inert)};
const shot=async(p,page,w,h,full=false)=>{
 const file=page+'-'+w+'x'+h+(full?'-full':'-first')+'.png';
 await p.evaluate(()=>window.scrollTo(0,0));await p.screenshot({path:dir+'/'+file,fullPage:full,animations:'disabled'});
 report.screenshots.push({file,sha,url:p.url(),viewport:{width:w,height:h},fullPage:full,captured:new Date().toISOString(),scope:'actual candidate static runtime with isolated API fixtures; no real account/production data'});
};
const timings=async(p)=>p.evaluate(()=>({...window.__b02Metrics,encodedBytes:performance.getEntriesByType('navigation').concat(performance.getEntriesByType('resource')).reduce((sum,e)=>sum+(e.encodedBodySize||0),0),resourceCount:performance.getEntriesByType('resource').length}));
const pair=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')));
async function draw(p){
 const svg=p.locator('#drawSvg');await svg.scrollIntoViewIfNeeded();const coords=await svg.evaluate(s=>[[47,66],[60,66],[65,75]].map(([x,y])=>{const q=new DOMPoint(x*1.38,y*1.38+55).matrixTransform(s.getScreenCTM());return [q.x,q.y]}));
 const before=await pair(p),t=performance.now();await p.mouse.move(...coords[0]);await p.mouse.down();for(const q of coords.slice(1))await p.mouse.move(...q,{steps:8});await p.mouse.up();await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
 const after=await pair(p);assert.equal(after.left.drawing.length,before.left.drawing.length+1);return performance.now()-t;
}
try{
 await result('R07-03 six immutable source assets',async()=>{
  const m=JSON.parse(await fs.readFile('assets/cat-b02/manifest.json','utf8'));assert.equal(Object.keys(m.files).length,6);
  for(const [name,v] of Object.entries(m.files)){const bytes=await fs.readFile('assets/cat-b02/'+name);assert.equal(bytes.length,v.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),v.sha256);report.assets.push({name,...v})}
  return {count:6,bytes:report.assets.reduce((sum,v)=>sum+v.bytes,0)};
 });
 for(const [w,h] of widths)await result('R07-02/04/05/06 viewport '+w+'x'+h,async()=>{
  const {ctx,p,errors,outside,writes}=await context(w,h);const capture=w===390||w===1280||h===390;
  try{
   await p.goto(base+'?release=mvp&brand=b');await ready(p);await p.locator('#catB02Home').waitFor({state:'visible'});assert(await p.locator('#v42Editor').isHidden());
   const cta=await rect(p,'#catB02Start'),title=await rect(p,'#catB02Title');
   if(capture)await shot(p,'home',w,h);
   assert(cta.h>=48&&cta.w>=44&&cta.bottom<=h+1&&cta.y>=0,'CTA not wholly above fold '+JSON.stringify(cta));
   assert(w<=760?title.font>=32&&title.font<=36:title.font>=48&&title.font<=62,'headline font');
   assert.equal(await p.locator('#catB02Home .b02-polaroids figure').count(),3);assert.equal(await p.locator('#catB02Home .b02-photos figure').count(),6);assert.equal(await p.locator('.b02-steps li').count(),3);
   assert.equal(await overflow(p),0);
   if(w===1280){const scene=await rect(p,'.b02-scene'),copy=await rect(p,'.b02-copy');assert(scene.x>=copy.x+copy.w-1,'desktop hero not two columns')}
   for(const img of await p.locator('#catB02Home img').all()){await img.scrollIntoViewIfNeeded();await img.evaluate(e=>e.decode());assert(await img.evaluate(e=>e.naturalWidth>0))}
   if(capture)await shot(p,'home',w,h,true);
   await p.evaluate(()=>window.scrollTo(0,0));await p.locator('#catB02Start').click();
   await p.locator('#v42Editor').waitFor({state:'visible'});assert(await p.locator('#catB02Home').isHidden());await p.locator('[data-tool=bucket][data-ready=true]').waitFor();
   assert.equal(await overflow(p),0);
   const tools=await p.locator('#drawTool button').evaluateAll(es=>es.filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return {label:e.getAttribute('aria-label')||e.textContent,w:r.width,h:r.height}}));
   assert(tools.length>=4&&tools.every(e=>e.w>=44&&e.h>=44),'primary touch targets');
   const canvas=await rect(p,'#drawSvg');assert(canvas.w>=80&&canvas.h>=80);
   if(capture){await shot(p,'editor',w,h);await shot(p,'editor',w,h,true)}
   const pearl=p.locator('#b02EditorPearl'),old=await pearl.getAttribute('aria-checked');const pairBefore=await pair(p);await pearl.click();assert.notEqual(await pearl.getAttribute('aria-checked'),old);assert.deepEqual(await pair(p),pairBefore);await pearl.click();assert.equal(await pearl.getAttribute('aria-checked'),old);
   await p.locator('#drawTool [data-tool=brush]').click();const drawMs=await draw(p);
   await p.locator('#drawUndo').click();assert.equal((await pair(p)).left.drawing.length,0);await p.locator('#drawRedo').click();assert.equal((await pair(p)).left.drawing.length,1);
   await p.locator('#v42DoneTop').click();await p.locator('#v42Finish').waitFor({state:'visible'});
   assert.equal(await p.locator('#v42FinalArt .v55-finish-pair figure').count(),2);assert.equal(await overflow(p),0);
   assert.match(await p.locator('#c1CollectionStatus').textContent(),/尚未收藏/);
   await p.locator('#v42Name').fill('B02 isolated QA');if(capture){await shot(p,'finish',w,h);await shot(p,'finish',w,h,true)}
   await p.locator('#v42SaveFinal').click();await p.waitForFunction(()=>JSON.parse(localStorage.getItem('mb-cat-v4-saved')||'[]').some(d=>d.title==='B02 isolated QA'));
   await p.locator('#v42FinishGallery').click();await p.locator('#v42Gallery').waitFor({state:'visible'});
   if(await p.locator('#catDeviceTab').isVisible())await p.locator('#catDeviceTab').click();
   await p.locator('#v42GalleryGrid .v42-gallery-card').first().waitFor({state:'visible'});assert.equal(await overflow(p),0);
   if(capture){await shot(p,'collection',w,h);await shot(p,'collection',w,h,true)}
   assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);assert.deepEqual(writes,[]);
   return {cta,title,tools,canvas,drawAutomationMs:drawMs};
  }finally{await ctx.close()}
 });
 for(const [w,h] of widths)await result('R07-07 gallery/account '+w+'x'+h,async()=>{
  const {ctx,p,errors,outside,writes}=await context(w,h);const capture=w===390||w===1280||h===390;
  try{
   await p.goto(base+'gallery.html');await p.locator('#cgIntro').waitFor({state:'visible'});await p.waitForFunction(()=>document.getElementById('cgLoading').hidden);assert.equal(await overflow(p),0);assert(await p.locator('.clay-inspiration-link').isVisible());if(capture){await shot(p,'gallery-empty-fixture',w,h);await shot(p,'gallery-empty-fixture',w,h,true)}
   await p.goto(base+'account.html');await p.locator('#accGuest').waitFor({state:'visible'});assert.equal(await overflow(p),0);assert((await rect(p,'#accLogin button[type=submit]')).h>=44);if(capture){await shot(p,'account-guest-fixture',w,h);await shot(p,'account-guest-fixture',w,h,true)}
   assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);assert.deepEqual(writes,[]);
  }finally{await ctx.close()}
 });
 for(const [w,h] of [[390,844],[1280,900]])await result('CAT-B02 drawing update and finish return '+w+'x'+h,async()=>{
  const {ctx,p,errors,outside,writes}=await context(w,h);
  try{
   await p.goto(base+'?release=mvp&brand=b');await ready(p);
   await p.locator('#catB02Start').click();
   const canvas=p.locator('#drawSvg');
   const thumbs=p.locator('#v42Mode [data-ear-thumb] svg');
   const markup=()=>canvas.evaluate(svg=>svg.innerHTML);
   const empty=await pair(p),emptyCanvas=await markup();
   await draw(p);
   const painted=await pair(p),paintedCanvas=await markup();
   assert.deepEqual(painted.left,painted.right);
   assert.notEqual(paintedCanvas,emptyCanvas);
   await p.locator('#drawUndo').click();
   assert.deepEqual(await pair(p),empty);
   assert.equal(await markup(),emptyCanvas);
   await p.locator('#drawRedo').click();
   assert.deepEqual(await pair(p),painted);
   assert.equal(await markup(),paintedCanvas,'Committed canvas must match the full redraw after history changes');

   await p.locator('#v42Mode [data-focus=left]').click();
   const originalRight=await thumbs.nth(1).evaluate(svg=>svg.outerHTML);
   await draw(p);
   const split=await pair(p);
   assert.equal(split.same,false);
   assert.deepEqual(split.right,painted.right);
   assert.equal(await thumbs.nth(1).evaluate(svg=>svg.outerHTML),originalRight);
   assert.equal(split.left.drawing.length,painted.left.drawing.length+1);
   const splitCanvas=await markup();

   await p.locator('#v42DoneTop').click();
   const edit=p.locator('#v42EditAgain'),rectangle=await rect(p,'#v42EditAgain');
   assert(rectangle.y>=0&&rectangle.bottom<=h&&rectangle.h>=44,'Return action must be reachable on the first completion screen');

   await p.locator('#v42Order').click();
   const image=p.waitForEvent('download');
   await p.locator('#v42OrderImage').click();
   const bytes=await fs.readFile(await (await image).path());
   assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
   const design=p.waitForEvent('download');
   await p.locator('#v42OrderSpec').click();
   const data=JSON.parse(await fs.readFile(await (await design).path(),'utf8'));
   assert.deepEqual(data.left,split.left);
   assert.deepEqual(data.right,split.right);

   await edit.click();
   assert.deepEqual(await pair(p),split);
   assert.equal(await markup(),splitCanvas);
   assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);assert.deepEqual(writes,[]);
  }finally{await ctx.close();}
 });

 await result('R07-08 first visible homepage CTA before editor bootstrap',async()=>{
  const {ctx,p,errors,outside,writes}=await context(390,844);
  let release,seenResolve;const blocked=new Promise(r=>release=r),seen=new Promise(r=>seenResolve=r);
  try{
   await p.route('**/cat-creative.js',async route=>{seenResolve();await blocked;return route.continue()});
   await p.goto(base+'?release=mvp&brand=b',{waitUntil:'commit'});
   await Promise.race([seen,p.waitForTimeout(15000).then(()=>{throw Error('bootstrap script not intercepted')})]);
   await p.locator('#catB02Start').waitFor({state:'visible'});
   assert.equal(await p.locator('#cloud50Status').count(),0);
   await p.locator('#catB02Start').click();release();
   await ready(p);await p.locator('#v42Editor').waitFor({state:'visible'});
   assert(await p.locator('#catB02Home').isHidden());assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);assert.deepEqual(writes,[]);
  }finally{release();await ctx.close()}
 });
 await result('R07-01 route isolation, R07-06 empty collection',async()=>{
  const {ctx,p,errors,outside}=await context(390,844);
  try{
   await p.goto(base+'?release=mvp');await ready(p);assert.equal(await p.locator('#catB02Home').count(),0);assert(await p.locator('#v42Editor').isVisible());
   await p.goto(base+'?release=mvp&brand=b#my-cats');await ready(p);assert.equal(await p.locator('#catB02Home').count(),0);assert(await p.locator('#v42Gallery').isVisible());if(await p.locator('#catDeviceTab').isVisible())await p.locator('#catDeviceTab').click();
   await p.locator('[data-b02-start]').waitFor({state:'visible'});await shot(p,'collection-empty',390,844);await p.locator('[data-b02-start]').click();assert(await p.locator('#v42Editor').isVisible());
   assert.deepEqual(errors,[]);assert.deepEqual(outside,[]);
  }finally{await ctx.close()}
 });
 await result('R07-08 home keyboard, contrast and completion motion',async()=>{
  const {ctx,p}=await context(390,844);
  try{
   await p.goto(base+'?release=mvp&brand=b');await ready(p);await p.locator('#catB02Start').focus();assert.equal(await p.evaluate(()=>document.activeElement.id),'catB02Start');
   const contrast=await p.locator('#catB02Start').evaluate(e=>{const s=getComputedStyle(e),lum=v=>{const c=v.match(/\d+(?:\.\d+)?/g).slice(0,3).map(n=>Number(n)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};const a=lum(s.color),b=lum(s.backgroundColor);return(Math.max(a,b)+.05)/(Math.min(a,b)+.05)});
   assert(contrast>=4.5);await p.keyboard.press('Enter');assert(await p.locator('#v42Editor').isVisible());assert.equal(await p.evaluate(()=>document.activeElement.id),'v42EditorTitle');
   await p.emulateMedia({reducedMotion:'no-preference'});await p.locator('#v42DoneTop').click();await p.locator('#v42Finish').waitFor({state:'visible'});
   const durations=()=>p.locator('#v42Finish :is(.v42-final-art,.c1-finish-heading,.cozy-finish-stamp)').evaluateAll(es=>es.flatMap(e=>getComputedStyle(e).animationDuration.split(',').map(x=>x.trim().endsWith('ms')?parseFloat(x):parseFloat(x)*1000)));
   const normal=await durations();assert(normal.every(x=>x<=350),'completion exceeds 350ms');await p.emulateMedia({reducedMotion:'reduce'});const reduced=await durations();assert(reduced.every(x=>x===0),'reduced motion not respected');return {ctaContrast:contrast,normalMs:normal,reducedMs:reduced};
  }finally{await ctx.close()}
 });
 for(const [w,h] of [[320,568],[390,844],[430,932],[844,390],[1280,900]])await result('P04 closeout 0/1/multiple and draft protection '+w+'x'+h,async()=>{
  const {ctx,p,errors,writes,outside}=await context(w,h);
  const cards=p.locator('#v42GalleryGrid .v42-gallery-card');
  const check=async(label)=>{assert.equal(await overflow(p),0);assert(await p.locator('.b02-book-title').isVisible());await shot(p,label,w,h);await shot(p,label,w,h,true);const targets=await p.locator('#v42Gallery button:visible,#v42Gallery a:visible').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return {name:e.textContent,w:r.width,h:r.height}}));assert(targets.every(e=>e.w>=44&&e.h>=44),JSON.stringify(targets.filter(e=>e.w<44||e.h<44)));};
  const save=async name=>{await p.locator('#v42DoneTop').click();await p.locator('#v42Name').fill(name);await p.locator('#v42SaveFinal').click();await p.waitForFunction(n=>JSON.parse(localStorage.getItem('mb-cat-v4-saved')||'[]').some(d=>d.title===n),name);await p.locator('#v42FinishGallery').click();};
  try{
   await p.goto(base+'?release=mvp#my-cats');await ready(p);await p.locator('[data-b02-start]').waitFor();assert.equal(await cards.count(),0);assert(await p.locator('#b02BookNew').isHidden());await check('collection-zero');
   await p.locator('[data-b02-start]').click();await p.locator('#drawTool [data-tool=brush]').click();await draw(p);await save('QA 第一隻');assert.equal(await cards.count(),1);await check('collection-one');
   await p.locator('#b02BookNew').click();await p.locator('#v42Editor').waitFor({state:'visible'});assert.equal((await pair(p)).left.drawing.length,0);
   await p.locator('#drawTool [data-tool=brush]').click();await draw(p);const draft=await pair(p);await p.locator('#v42Back').click();await p.locator('#b02BookNew').click();await p.getByRole('button',{name:'取消',exact:true}).click();assert(await p.locator('#v42Gallery').isVisible());assert.deepEqual(await pair(p),draft);
   await p.locator('#b02BookNew').click();await p.getByRole('button',{name:'繼續目前創作',exact:true}).click();assert(await p.locator('#v42Editor').isVisible());assert.deepEqual(await pair(p),draft);
   await p.locator('#drawTool [data-tool=brush]').click();await draw(p);await save('QA 第二隻');assert.equal(await cards.count(),2);await check('collection-multiple');assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);assert.deepEqual(outside,[]);
  }finally{await ctx.close()}
 });
 for(const [w,h] of [[390,844],[1280,900]])await result('R07-08 homepage load '+w+'x'+h,async()=>{
  const {ctx,p}=await context(w,h);try{await p.goto(base+'?release=mvp&brand=b');await ready(p);await p.locator('#catB02Home').waitFor();await p.waitForTimeout(1200);const data=await timings(p);report.performance.push({label:'candidate-home',viewport:{width:w,height:h},...data});await shot(p,'home-load',w,h);return data;}finally{await ctx.close()}
 });
 for(const [w,h] of [[390,844],[1280,900]])for(const [label,root] of [['main',baseline],['candidate',base]])await result('R07-08 lab comparison '+label+' '+w+'x'+h,async()=>{
  const {ctx,p}=await context(w,h,root);try{await p.goto(root+'?release=mvp');await p.waitForFunction(()=>!!document.getElementById('cloud50Status')&&!document.getElementById('v42Editor').inert);await p.locator('[data-tool=bucket][data-ready=true]').waitFor();await p.waitForTimeout(1000);const metrics=await timings(p);await p.locator('#drawTool [data-tool=brush]').click();const drawMs=await draw(p);const data={label,viewport:{width:w,height:h},...metrics,drawAutomationMs:drawMs};report.performance.push(data);return data}finally{await ctx.close()}
 });
}finally{
 report.finished=new Date().toISOString();report.failed=fail;await fs.writeFile(dir+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify({sha,engine,cases:report.cases.map(x=>({name:x.name,status:x.status,error:x.error?.split('\n')[0]})),screenshots:report.screenshots.length,performance:report.performance}));await browser.close();if(fail.length)process.exitCode=1;
}
