import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url),{chromium,webkit}=require(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const engine=process.env.CAT_BROWSER||'chromium';assert(['chromium','webkit'].includes(engine));
const browser=await (engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{headless:true}:{headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
const dir='cozy-results';await fs.mkdir(dir,{recursive:true});
const results=[];
const pair=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')));
async function journey(w,h,cozy){
 const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:w<=760||h<500,hasTouch:w<=760||h<500,deviceScaleFactor:1,reducedMotion:'reduce',acceptDownloads:true});
 const p=await ctx.newPage(),errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push({url:r.url(),method:r.method()}));
 await p.route('**/api/studio?**',r=>r.fulfill(new URL(r.request().url()).searchParams.get('action')==='calibrated-inspiration'?{json:{paletteVersion:null,items:[],hiddenIds:[]}}:{status:503,json:{error:'isolated COZY QA'}}));
 await p.route('**/api/gallery?**',r=>{const req=r.request();assert.equal(req.method(),'GET','disabled gallery must never POST');assert.equal(new URL(req.url()).searchParams.get('action'),'capabilities');return r.fulfill({json:{submissions:false,management:false,publicRead:false,largeUpload:false,publish:false}});});
 const shot=async n=>p.screenshot({path:dir+'/'+w+'x'+h+'-'+(cozy?'cozy':'baseline')+'-'+n+'.png',animations:'disabled'});
 try{
  await p.goto('http://127.0.0.1:8765/?release=mvp'+(cozy?'&theme=cozy':''));
  await p.waitForFunction(()=>!document.getElementById('v42Editor').inert&&!!document.getElementById('cloud50Status'));
  await p.locator('[data-tool=bucket][data-ready=true]').waitFor();
  assert.equal(await p.locator('html.cat-cozy').count(),cozy?1:0);
  if(cozy)await p.waitForFunction(()=>getComputedStyle(document.body).getPropertyValue('--cozy-primary').trim()==='#78614B');
  const metrics=await p.evaluate(()=>{const svg=document.getElementById('drawSvg'),r=svg.getBoundingClientRect();return {w:r.width,h:r.height,top:r.top,overflow:document.documentElement.scrollWidth-innerWidth,tool:[...document.querySelectorAll('#drawTool button')].filter(b=>b.getBoundingClientRect().width>0).map(b=>{const q=b.getBoundingClientRect();return [q.width,q.height]}),bg:getComputedStyle(svg.parentElement).backgroundColor}});
  assert(metrics.overflow<=1);assert(metrics.w>80&&metrics.h>80);assert(metrics.tool.length>=3&&metrics.tool.every(([w,h])=>w>=44&&h>=44));
  const initial=await pair(p);if(cozy)assert.equal(await p.locator('#v42Hint').textContent(),'先挑個顏色，再畫第一筆。');await shot('editor');
  const sw=p.locator('#drawPalette [data-draw-color]').nth(2);await sw.click();await p.locator('#drawTool [data-tool=erase]').click();await p.locator('#drawTool [data-tool=brush]').click();assert.deepEqual(await pair(p),initial);
  if(cozy){
   assert.equal(await sw.getAttribute('aria-pressed'),'true');
   assert.equal(await sw.evaluate(e=>getComputedStyle(e,'::after').width),'16px');
   assert.equal(await sw.evaluate(e=>getComputedStyle(e).backgroundColor),await sw.evaluate(e=>e.style.backgroundColor));
   if(w<=760){await p.locator('#lab46Colors').click();await p.waitForFunction(()=>document.getElementById('v42Editor').classList.contains('lab46-sheet-open'));assert.equal(await p.locator('#lab46Fullpalette button[aria-pressed=true]').count(),1);await shot('palette-sheet');await p.locator('#lab46Close').click();assert.equal(await p.locator('#v42Editor').evaluate(e=>e.classList.contains('lab46-sheet-open')),false);assert.deepEqual(await pair(p),initial);}
   const rule=await p.locator('#drawTool [data-tool=brush]').evaluate(e=>({duration:getComputedStyle(e).transitionDuration,radius:getComputedStyle(e).borderRadius}));
   assert.equal(rule.duration,'0s');assert.equal(rule.radius,'14px');
   await p.emulateMedia({reducedMotion:'no-preference'});
   assert(await p.locator('#drawTool [data-tool=brush]').evaluate(e=>getComputedStyle(e).transitionDuration.includes('0.15s')));
   await p.emulateMedia({reducedMotion:'reduce'});
  }
  const svg=p.locator('#drawSvg');await svg.scrollIntoViewIfNeeded();const coords=await svg.evaluate(s=>[[47,66],[60,66],[65,75]].map(([x,y])=>{const q=new DOMPoint(x*1.38,y*1.38+55).matrixTransform(s.getScreenCTM());return [q.x,q.y]}));
  await p.mouse.move(...coords[0]);await p.mouse.down();for(const q of coords.slice(1))await p.mouse.move(...q,{steps:8});await p.mouse.up();const drawn=await pair(p);assert.equal(drawn.left.drawing.length,1);await shot('drawing');
  if(cozy){
   const before=await pair(p),snapshot=await svg.innerHTML(),view=await svg.getAttribute('viewBox'),color=await p.locator('#drawPalette [aria-pressed=true]').getAttribute('data-draw-color'),texture=await p.locator('#nprEditorSwitch').getAttribute('aria-checked');await svg.evaluate(e=>{window.__cozyCanvas=e;window.__cozyNose=e.querySelector('[data-cat-nose]')});
   for(const next of ['classic','cozy']){await p.locator('#catAppearance [data-cat-theme='+next+']').click();await p.waitForFunction(v=>document.documentElement.classList.contains('cat-cozy')===(v==='cozy')&&document.querySelector('#catAppearance [data-cat-theme='+v+']').getAttribute('aria-pressed')==='true',next);assert.equal(await p.evaluate(()=>localStorage.getItem('mb-cat-ui-theme-v1')),next);assert.equal(await p.locator('#v42Order').evaluate(e=>!!e.closest('.cozy-order-entry')),next==='cozy');assert.equal(await p.locator('#v42GalleryTitle').textContent(),next==='cozy'?'我的貓咪手帳':'我的貓咪收藏冊');assert.deepEqual(await pair(p),before);assert.equal(await svg.innerHTML(),snapshot);assert.equal(await svg.getAttribute('viewBox'),view);assert(await svg.evaluate(e=>e===window.__cozyCanvas&&e.querySelector('[data-cat-nose]')===window.__cozyNose));assert.equal(await p.locator('#drawPalette [aria-pressed=true]').getAttribute('data-draw-color'),color);assert.equal(await p.locator('#nprEditorSwitch').getAttribute('aria-checked'),texture);}
   await p.locator('#drawUndo').click();assert.equal((await pair(p)).left.drawing.length,0);await p.locator('#drawRedo').click();assert.deepEqual(await pair(p),before);await shot('appearance');
  }
  await p.locator('#v42DoneTop').focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>document.activeElement.id==='v42Finish');if(await p.locator('#catGalleryPublicLink').count()){await p.locator('#catGalleryShare').waitFor({state:'attached'});assert.equal(await p.locator('#catGalleryShare').isVisible(),false);assert.equal(await p.locator('#catGalleryOpen').isVisible(),false);assert.equal(await p.locator('#catGalleryPublicLink').isVisible(),false);assert.equal(await p.locator('.cat-gallery-manage-link:visible,.cat-gallery-public-link:visible').count(),0);}await shot('finish');
  await p.locator('#v42Name').fill('Cozy QA');
  if(cozy){
   const placement=await p.locator('#v42Order').evaluate(e=>{const r=e.getBoundingClientRect();return {early:!!(e.compareDocumentPosition(document.getElementById('v42SaveFinal'))&Node.DOCUMENT_POSITION_FOLLOWING),bottom:r.bottom,top:r.top,h:r.height,unique:document.querySelectorAll('#v42Order').length===1}});
   assert(placement.early&&placement.unique&&placement.h>=44);
   await p.evaluate(()=>window.scrollTo(0,0));if(w===390&&h===844)assert(await p.locator('#v42Order').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight),'order entry outside first mobile screen');
   assert.equal(await p.locator('#v42Order').getAttribute('aria-expanded'),'false');
   await p.locator('#v42Order').click();await p.waitForFunction(()=>document.activeElement.id==='v42OrderPanel');
   assert.equal(await p.locator('#v42Order').getAttribute('aria-expanded'),'true');
   assert(await p.locator('#v42OrderImage').isVisible()&&await p.locator('#v42OrderSpec').isVisible());
   const reminder=p.locator('.c1-finish-order > details');assert.equal(await reminder.count(),1);assert.match(await reminder.locator(':scope > summary').textContent(),/手工製作提醒/);await p.waitForFunction(()=>{const s=document.querySelector('.c1-finish-order > details > summary');return s&&!/讀取規則|初步檢查/.test(s.textContent)});assert.match(await reminder.textContent(),/工作室|提醒/);
   const named=await pair(p);assert.equal(named.draftTitle,'Cozy QA');assert.deepEqual(named,{...drawn,draftTitle:'Cozy QA'});
   const download=p.waitForEvent('download');await p.locator('#v42OrderSpec').click();const file=await download;assert(file.suggestedFilename().endsWith('_製作規格.json'));const design=JSON.parse(await fs.readFile(await file.path(),'utf8'));assert(design.code);assert.equal(design.title,named.draftTitle);assert.deepEqual(design.left,named.left);assert.deepEqual(design.right,named.right);assert.deepEqual(await pair(p),named);
   await shot('order-handoff');
   await p.locator('#v42Name').scrollIntoViewIfNeeded();
   const saved=await p.evaluate(()=>localStorage.getItem('mb-cat-v4-saved'));
   await p.evaluate(()=>{window.__cozySetItem=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='mb-cat-v4-saved')throw new DOMException('QA quota','QuotaExceededError');return window.__cozySetItem.call(this,k,v)}});
   try{await p.locator('#v42SaveFinal').click();await p.waitForFunction(()=>document.getElementById('c1CollectionStatus').textContent.includes('本次未能收藏'));assert.equal(await p.locator('#c1CollectionStatus').getAttribute('data-cozy-saved'),'false');assert.equal(await p.evaluate(()=>localStorage.getItem('mb-cat-v4-saved')),saved);}finally{await p.evaluate(()=>{Storage.prototype.setItem=window.__cozySetItem;delete window.__cozySetItem});}
  }
  await p.locator('#v42SaveFinal').click();await p.waitForFunction(()=>document.getElementById('c1CollectionStatus').textContent==='已收藏於此裝置');
  if(cozy){assert.equal(await p.locator('#c1CollectionStatus').getAttribute('data-cozy-saved'),'true');assert.equal(await p.locator('#c1CollectionStatus').evaluate(e=>e.getAnimations().length),0);await shot('saved');await p.emulateMedia({reducedMotion:'no-preference'});await p.locator('#v42SaveFinal').click();await p.waitForFunction(()=>document.getElementById('c1CollectionStatus').getAnimations().some(a=>a.playState==='running'));await p.waitForFunction(()=>document.getElementById('c1CollectionStatus').getAnimations().length===0);await p.emulateMedia({reducedMotion:'reduce'});}

  await p.locator('#v42FinishGallery').click();await p.waitForFunction(()=>document.activeElement.id==='v42Gallery');assert.equal(await p.locator('.cat-gallery-manage-link:visible,.cat-gallery-public-link:visible').count(),0);await shot('collection');
  assert.equal(await p.locator('#v42GalleryGrid [data-open42]').count(),1);
  if(cozy){assert.equal(await p.locator('#v42GalleryTitle').textContent(),'我的貓咪手帳');const layout=await p.locator('#v42GalleryGrid').evaluate(e=>({cols:getComputedStyle(e).gridTemplateColumns,grid:e.getBoundingClientRect().width,card:e.firstElementChild.getBoundingClientRect().width}));if(w<=430)assert(Math.abs(layout.grid-layout.card)<2,'journal mobile card should fill grid');assert(await p.locator('#v42GalleryGrid button').evaluateAll(bs=>bs.every(b=>{const r=b.getBoundingClientRect();return r.width>=44&&r.height>=44})));}
  assert((await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth))<=1);
  if(cozy){
   await p.locator('#v42GalleryBack').click();await p.waitForFunction(()=>document.activeElement.id==='v42Finish');
   await p.locator('#v42EditAgain').click();await p.waitForFunction(()=>document.activeElement.id==='v42Editor');
   const beforeInspiration=await pair(p);
   await p.locator('#catPhotoLink').click();const gallery=p.locator('#cat14Gallery');await gallery.locator('.cat14-card').first().waitFor({state:'visible'});
   assert.equal(await gallery.locator('.cat14-title').textContent(),'貓咪花色靈感簿');
   assert.match(await gallery.locator('.cat14-intro').textContent(),/空白畫布/);
   assert.equal(await gallery.locator('.cat14-use').first().textContent(),'用這款開始畫');
   assert(await gallery.locator('.cat14-use:visible').evaluateAll(bs=>bs.every(b=>b.getBoundingClientRect().height>=44)));
   assert.equal(await gallery.locator('.cat14-photo').first().evaluate(e=>getComputedStyle(e).transitionDuration),'0s');
   await shot('inspiration');
   await p.locator('#c1InspirationReturn').click();await p.locator('#catAppearance [data-cat-theme=classic]').click();await p.waitForFunction(()=>document.querySelector('#cat14Gallery .cat14-title').textContent==='從畫布到耳環');assert.equal(await gallery.locator('.cat14-use').first().textContent(),'以此花色開始');assert.deepEqual(await pair(p),beforeInspiration);await p.locator('#catAppearance [data-cat-theme=cozy]').click();await p.waitForFunction(()=>document.querySelector('#cat14Gallery .cat14-title').textContent==='貓咪花色靈感簿');assert.deepEqual(await pair(p),beforeInspiration);
   await gallery.locator('.cat14-use').first().click();await p.locator('#catuxDialog .catux-action').filter({hasText:'保留目前作品'}).click();
   assert.deepEqual(await pair(p),beforeInspiration);
   await gallery.locator('.cat14-use').first().click();await p.locator('#catuxDialog .catux-action').filter({hasText:'使用花色'}).click();await p.waitForFunction(()=>document.activeElement.id==='v42Editor'&&JSON.parse(localStorage.getItem('mb-cat-v4-pair')).draftTitle!==''&&JSON.parse(localStorage.getItem('mb-cat-v4-pair')).draftTitle!=='Cozy QA');
   assert.notDeepEqual(await pair(p),beforeInspiration);
  }
  assert.deepEqual(errors,[]);assert(!requests.some(r=>r.method==='POST'||/cat-preview-3d.*\.js/.test(r.url)));assert.equal(requests.some(r=>r.url.includes('/cat-cozy-craft.css')),cozy,'theme asset isolation');
  return {metrics,initial,drawn:drawn.left.drawing.map(({tool,color,width})=>({tool,color,width}))};
 }finally{await ctx.close();}
}

async function appearanceReliability(){
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1,reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[],cases=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/api/studio?**',r=>r.fulfill(new URL(r.request().url()).searchParams.get('action')==='calibrated-inspiration'?{json:{paletteVersion:null,items:[],hiddenIds:[]}}:{status:503,json:{error:'isolated COZY QA'}}));
 await p.route('**/api/gallery?**',r=>{const req=r.request();assert.equal(req.method(),'GET','disabled gallery must never POST');assert.equal(new URL(req.url()).searchParams.get('action'),'capabilities');return r.fulfill({json:{submissions:false,management:false,publicRead:false,largeUpload:false,publish:false}});});
 const base='http://127.0.0.1:8765/',route='**/cat-cozy-craft.css*';
 const boot=async query=>{await p.goto(base+query);await p.locator('[data-tool=bucket][data-ready=true]').waitFor();await p.waitForFunction(()=>!document.getElementById('v42Editor').inert&&!!document.getElementById('cloud50Status'));};
 const btn=value=>p.locator('#catAppearance [data-cat-theme='+value+']');
 const active=async value=>{await p.waitForFunction(v=>document.documentElement.classList.contains('cat-cozy')===(v==='cozy')&&document.querySelector('#catAppearance [data-cat-theme='+v+']').getAttribute('aria-pressed')==='true'&&!document.getElementById('catAppearanceChoices').hasAttribute('aria-busy'),value);};
 const svg=p.locator('#drawSvg'),status=p.locator('#catAppearanceStatus');
 const snapshot=async()=>({pair:await pair(p),svg:await svg.innerHTML(),view:await svg.getAttribute('viewBox'),saved:await p.evaluate(()=>localStorage.getItem('mb-cat-v4-saved')),pref:await p.evaluate(()=>localStorage.getItem('mb-cat-ui-theme-v1'))});
 try{
  await boot('?release=mvp');await active('classic');assert.equal(await p.locator('#catCozyStyle').count(),0);
  const start=await snapshot(),url=p.url();
  await p.route(route,r=>r.abort());await btn('cozy').click();await p.waitForFunction(()=>document.getElementById('catAppearanceStatus').textContent.includes('暫時無法載入'));await active('classic');assert.deepEqual(await snapshot(),start);assert.equal(p.url(),url);assert.equal(await p.locator('#catCozyStyle').count(),0);cases.push('cold stylesheet failure preserves draft');
  await p.unroute(route);
  // Keep the stylesheet response unresolved past the actual eight-second deadline.
  let unblock,entered;const pending=new Promise(r=>unblock=r),seen=new Promise(r=>entered=r);let held;
  await p.route(route,async r=>{entered();await pending;await r.abort().catch(()=>{});});
  try{const began=Date.now();await btn('cozy').click();await Promise.race([seen,new Promise((_,reject)=>{held=setTimeout(()=>reject(Error('CSS request not observed')),3000)})]);clearTimeout(held);await p.waitForFunction(()=>document.getElementById('catAppearanceChoices').getAttribute('aria-busy')==='true');await active('classic');assert(Date.now()-began>=7500,'timeout returned before deadline');assert.match(await status.textContent(),/暫時無法載入/);assert.deepEqual(await snapshot(),start);assert.equal(await p.locator('#catCozyStyle').count(),0);assert.equal(p.url(),url);cases.push('real CSS timeout preserves draft');}finally{clearTimeout(held);unblock();await p.unroute(route);}
  await btn('cozy').click();await active('cozy');assert.deepEqual(await snapshot(),{...start,pref:'cozy'});assert.equal(new URL(p.url()).searchParams.get('theme'),'cozy');cases.push('cold retry and persisted preference');
  // Deliberate page navigation is only used for the new-session preference check.
  await boot('?release=mvp');await active('cozy');await p.waitForFunction(()=>getComputedStyle(document.body).getPropertyValue('--cozy-primary').trim()==='#78614B');cases.push('reopen saved cozy');
  await boot('?release=mvp&theme=classic');await active('classic');assert.equal(await p.evaluate(()=>localStorage.getItem('mb-cat-ui-theme-v1')),'cozy');assert.equal(await p.locator('#catCozyStyle').count(),0);cases.push('explicit classic override');
  await p.evaluate(()=>{window.__themeSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='mb-cat-ui-theme-v1')throw new DOMException('QA denied','QuotaExceededError');return window.__themeSet.call(this,k,v)}});
  const denied=await snapshot();
  try{await btn('cozy').click();await active('cozy');assert.match(await status.textContent(),/無法記住偏好/);assert.deepEqual(await snapshot(),denied);}finally{await p.evaluate(()=>{Storage.prototype.setItem=window.__themeSet;delete window.__themeSet});}cases.push('preference storage denied');
  await btn('classic').click();await active('classic');
  await svg.scrollIntoViewIfNeeded();const pts=await svg.evaluate(e=>[[47,66],[60,66]].map(([x,y])=>{const p=new DOMPoint(x*1.38,y*1.38+55).matrixTransform(e.getScreenCTM());return [p.x,p.y]}));
  await p.mouse.move(...pts[0]);await p.mouse.down();
  try{await p.mouse.move(...pts[1],{steps:8});await btn('cozy').evaluate(e=>e.click());assert.equal(await p.locator('html.cat-cozy').count(),0);assert.equal(await p.evaluate(()=>localStorage.getItem('mb-cat-ui-theme-v1')),'classic');}finally{await p.mouse.up();}
  assert.equal((await pair(p)).left.drawing.length,1);cases.push('active drawing cannot switch');
  const drawn=await snapshot();await btn('cozy').click();await active('cozy');assert.deepEqual(await snapshot(),{...drawn,pref:'cozy'});await p.locator('#drawUndo').click();assert.equal((await pair(p)).left.drawing.length,0);await p.locator('#drawRedo').click();assert.deepEqual(await pair(p),drawn.pair);cases.push('switch preserves drawing and undo');
  await p.route(route,r=>r.abort());await boot('?release=mvp&theme=cozy');await active('classic');assert.match(await status.textContent(),/暫時無法載入/);assert.equal(await p.locator('#catCozyStyle').count(),0);await p.unroute(route);await btn('cozy').click();await active('cozy');cases.push('startup CSS failure and recovery');
  await p.goto(base+'?ui=legacy&theme=cozy');await p.waitForFunction(()=>!document.getElementById('v42Editor').inert&&!!document.getElementById('cloud50Status'));assert.equal(await p.locator('html.cat-cozy').count(),0);assert.equal(await p.locator('#catAppearance').count(),0);assert.equal(await p.locator('#catCozyStyle').count(),0);cases.push('legacy isolation');
  assert.deepEqual(errors,[]);return {status:'pass',cases};
 }finally{await ctx.close();}
}

let reliability;
try{for(const [w,h] of [[320,568],[390,844],[844,390],[1280,900]]){try{const a=await journey(w,h,false),b=await journey(w,h,true);for(const k of ['w','h','top'])assert(Math.abs(a.metrics[k]-b.metrics[k])<=1,'canvas geometry changed '+k);assert.equal(a.metrics.bg,b.metrics.bg);assert.deepEqual(a.initial,b.initial);assert.deepEqual(a.drawn,b.drawn);results.push({w,h,status:'pass',baseline:a.metrics,cozy:b.metrics});}catch(e){results.push({w,h,status:'fail',error:e.stack});console.error(e.stack)}}try{reliability=await appearanceReliability();}catch(e){reliability={status:'fail',error:e.stack};console.error(e.stack);}}finally{await browser.close();await fs.writeFile(dir+'/report.json',JSON.stringify({engine,physicalDevice:false,results,reliability},null,2));if(results.some(r=>r.status!=='pass')||reliability?.status!=='pass')process.exitCode=1;}
