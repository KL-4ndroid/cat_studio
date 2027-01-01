// Actual Chromium/WebKit UI over isolated loopback TLS and synthetic Auth/REST.
// Distinct from real local Supabase CI and from hosted/Muse acceptance.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {createServer} from 'node:https';
import {execFileSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {hostedFixture} from './pay-hosted-test-fixture.mjs';
import {hostedContext} from '../cat-pay-hosted-boundary.mjs';
const engine=process.env.CAT_QA03_ENGINE;
if(!['chromium','webkit'].includes(engine)||!process.env.RUNNER_TEMP||process.env.PAY_DISPOSABLE_DB!=='1')throw Error('isolated_browser_required');
const pw=createRequire(import.meta.url)(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const base=fileURLToPath(new URL('../',import.meta.url)),types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon','.woff2':'font/woff2'};
test('hosted QA browser: actual editor, four steps, lost create response, same-order recovery, member and owner review',async()=>{
 const dir='pay-tx-visual-results/'+engine+'/hosted-test-ui',manifest=[],errors=[],blocked=[],requests=[];
 await mkdir(dir,{recursive:true});
 const tlsDir=await mkdtemp(join(tmpdir(),'cat-pay-tls-'));
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-keyout',join(tlsDir,'key.pem'),'-out',join(tlsDir,'cert.pem'),'-days','1','-subj','/CN=127.0.0.1','-addext','subjectAltName=IP:127.0.0.1'],{stdio:'ignore'});
 let f,lose=true,lockedRequest=null;
 const actorFrom=headers=>f.byToken.get(String(headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('__Host-cat-account-access='))?.slice('__Host-cat-account-access='.length));
 const server=createServer({key:await readFile(join(tlsDir,'key.pem')),cert:await readFile(join(tlsDir,'cert.pem'))},async(req,res)=>{
  const send=(status,type,data,headers={})=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store',...headers});res.end(data);};
  const json=(v,status=200,headers={})=>send(status,'application/json',JSON.stringify(v),headers);
  try{
   if(!f||req.headers.host!==new URL(f.origin).host)return json({error:'forbidden'},403);
   const u=new URL(req.url,f.origin),action=u.searchParams.get('action'),headers=req.headers;
   const actor=actorFrom(headers);
   if(u.pathname==='/api/pay-test'||u.pathname==='/api/account'){
    // Do not log cookies, tokens, contexts, or request bodies.
    const log={route:u.pathname,action,method:req.method,originMatches:headers.origin===f.origin,cookiePresent:!!actor,authorizationPresent:typeof headers.authorization==='string'};
    requests.push(log);
    if(u.pathname==='/api/account'){
     if(action==='status'){const ok=req.method==='POST'&&headers.origin===f.origin&&actor?.active;log.status=ok?200:401;return ok?json({authenticated:true,context:hostedContext(f.service,actor)}):json({error:'unauthorized'},401);}
     if(action==='capabilities')return json({enabled:false,signup:false,claim:false});
     return json({error:'not_found'},404);
    }
    let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>1000000)return json({error:'body_too_large'},413);chunks.push(chunk);}
    const b=JSON.parse(Buffer.concat(chunks).toString('utf8')||'null');
    const result=await f.invoke(action||'',b,{actor:null,method:req.method,headers:{...headers,host:headers.host,origin:headers.origin},query:Object.fromEntries(u.searchParams)});
    log.status=result.status;log.code=result.body?.error??null;
    if(action==='create'&&result.status===200&&lose){
     const payload=JSON.stringify(b);if(lockedRequest===null)lockedRequest=payload;else assert.equal(payload,lockedRequest,'automatic transport replay must preserve exact body');
     log.responseLost=true;return res.destroy();
    }
    return json(result.body,result.status,result.headers);
   }
   if(u.pathname==='/api/studio'&&action==='palette')return json({version:f.paletteVersion,palette:f.design.palette,geometry:f.design.geometry});
   // The actual editor lazily requests this public feed; use an isolated, valid
   // empty calibration feed instead of a generic 404. Never access live Studio.
   if(u.pathname==='/api/studio'&&action==='calibrated-inspiration'&&req.method==='GET')return json({hiddenIds:[],paletteVersion:f.paletteVersion,items:[]});
   if(u.pathname.startsWith('/api/'))return json({error:'not_found'},404);
   if(u.pathname==='/_qa-owner.html')return send(200,'text/html; charset=utf-8','<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/cat-pay-hosted.css"><main id="owner"></main>');
   const path=resolve(base,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname))),mime=types[extname(path)];
   if(!path.startsWith(base)||!mime)return send(404,'text/plain','');
   try{return send(200,mime,await readFile(path));}catch{return send(404,'text/plain','');}
  }catch{if(!res.headersSent)json({error:'fixture_error'},500);else res.destroy();}
 });
 await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
 f=hostedFixture('https://127.0.0.1:'+server.address().port);
 const browser=await pw[engine].launch({headless:true});
 // Trust exception is confined to this isolated, ephemeral certificate. No real hosts are reached.
 const ctx=await browser.newContext({viewport:{width:390,height:844},ignoreHTTPSErrors:true});
 const cookie=async actor=>ctx.addCookies([{name:'__Host-cat-account-access',value:actor.jwt,url:f.origin,httpOnly:true,secure:true,sameSite:'Lax'}]);
 await cookie(f.actors.member);
 await ctx.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin===f.origin||['data:','blob:'].includes(u.protocol))return route.continue();blocked.push(u.origin);return route.abort();});
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
 async function shot(id){const file=id+'.png';await p.screenshot({path:dir+'/'+file,fullPage:true,animations:'disabled'});manifest.push({id,file,engine,fixture:'loopback TLS / synthetic Auth/REST',viewport:p.viewportSize(),sha:process.env.GITHUB_SHA||'local'});}
 try{
  await checkStageNavigation(browser,f.origin);
  // MOB-FIX01 R2. A fresh touch context without cookies, live services or a shared draft.
  const phone=await browser.newContext({viewport:{width:390,height:700},hasTouch:true,isMobile:true,deviceScaleFactor:2,ignoreHTTPSErrors:true});
  try{
   await phone.route('**/*',route=>{const u=new URL(route.request().url());if(u.origin===f.origin||['data:','blob:'].includes(u.protocol))return route.continue();blocked.push(u.origin);return route.abort();});
   const q=await phone.newPage();q.on('pageerror',e=>errors.push(e.message));
   await q.goto(f.origin+'/',{waitUntil:'networkidle'});await q.locator('#catB02Start').click();
   const surface=q.locator('#drawSvg');await surface.waitFor({state:'visible'});await surface.scrollIntoViewIfNeeded();
   const strokes=()=>q.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')).left.drawing);
   const count=(await strokes()).length;
   const at=await surface.evaluate(e=>{const r=e.getBoundingClientRect();return {x:r.left+r.width*.45,y:r.top+r.height*.44};});
   await q.touchscreen.tap(at.x,at.y);assert.equal((await strokes()).length,count+1,'browser touch tap commits one dot');
   if(engine==='chromium'){
    // Use browser-routed touch input, including actual pointer capture and hit testing.
    const session=await phone.newCDPSession(q);
    const touch=(type,points)=>session.send('Input.dispatchTouchEvent',{type,touchPoints:points});
    const finger=(dx,dy,id=1)=>({x:at.x+dx,y:at.y+dy,id});
    const previous=(await strokes()).length;
    for(let line=0;line<4;line++){
     await touch('touchStart',[finger(-36,line*6)]);
     for(let i=1;i<=8;i++)await touch('touchMove',[finger(-36+i*9,line*6+Math.sin(i)*7)]);
     await touch('touchEnd',[]);
    }
    const lines=(await strokes()).slice(previous);
    assert.equal(lines.length,4,'four consecutive browser touch strokes survive');
    assert(lines.every(op=>op.points.length>3&&op.points.at(-1)[0]-op.points[0][0]>15),'continuous touch paths reach their ends');
    const view=await surface.getAttribute('viewBox');
    await touch('touchStart',[finger(-20,0)]);await touch('touchStart',[finger(-20,0),finger(20,0,2)]);
    for(let i=1;i<=5;i++)await touch('touchMove',[finger(-20-i*4,0),finger(20+i*4,0,2)]);
    await touch('touchEnd',[]);
    assert.notEqual(await surface.getAttribute('viewBox'),view,'browser two-finger pinch changes view');
    assert.equal((await strokes()).length,previous+4,'no unwanted stroke on a pinch');
    await q.locator('#lab53Reset').evaluate(e=>e.click());assert.equal(await surface.getAttribute('viewBox'),view);
    // Vertical swipes over the palette must scroll the page. Its horizontal color strip remains scrollable.
    await q.evaluate(()=>window.scrollTo(0,0));
    await q.locator('#drawPalette').evaluate(e=>e.scrollIntoView({block:'center'}));
    const bar=await q.locator('#drawPalette').boundingBox();
    const scroll=await q.evaluate(()=>({top:scrollY,max:document.documentElement.scrollHeight-innerHeight}));
    const sign=scroll.top>scroll.max/2?1:-1;
    assert(scroll.max>0,'short phone has a real scroll range');
    const overBar=dy=>({x:bar.x+bar.width*.35,y:bar.y+bar.height/2+sign*dy,id:3});
    await touch('touchStart',[overBar(0)]);
    for(let i=1;i<=6;i++)await touch('touchMove',[overBar(i*10)]);
    await touch('touchEnd',[]);await q.waitForFunction(y=>Math.abs(scrollY-y)>3,scroll.top,{timeout:3500});
    assert.equal((await strokes()).length,previous+4,'page scrolling cannot paint');await session.detach();
    console.log('MOB-R2 Chromium browser-routed four strokes + pinch + palette scroll PASS');
   }
   await surface.evaluate(e=>e.scrollIntoView({block:'center'}));
   await q.waitForTimeout(350);
   // High-rate sequences use controlled PointerEvents in both engines. Only capture
   // for synthetic IDs is simulated. A real browser tap above is tested separately.
   for(const mode of ['natural','flat']){
    if(mode==='flat')await q.locator('#nprEditorSwitch').evaluate(e=>e.click());
    assert.equal(await q.locator('#nprEditorSwitch').getAttribute('aria-checked'),String(mode==='natural'));
    const result=await surface.evaluate(async e=>{
     const tick=()=>new Promise(ok=>requestAnimationFrame(ok));
     const ops=()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')).left.drawing;
     const original=e.setPointerCapture;e.setPointerCapture=function(id){if(id<8000)return original.call(this,id);};
     const pos=(x,y)=>new DOMPoint(x*1.38,55+y*1.38).matrixTransform(e.getScreenCTM());
     const fire=(type,id,x,y,target=e)=>{
      const pt=pos(x,y);target.dispatchEvent(new PointerEvent(type,{pointerId:id,isPrimary:id!==8002,pointerType:'touch',button:0,buttons:type==='pointerup'?0:1,clientX:pt.x,clientY:pt.y,bubbles:true,cancelable:true}));
     };
     const down=()=>fire('pointerdown',8001,45,50),move=x=>fire('pointermove',8001,x,50),up=()=>fire('pointerup',8001,85,50);
     const ink=()=>e.parentElement.querySelector('.touch-ink:not([hidden])');
     const prior=ops().length,root=e.querySelector('#drawCatclip'),before=e.getAttribute('viewBox');
     const oldThumb=document.querySelector('#v42Mode [data-ear-thumb] svg');
     try{
      down();move(55);await tick();const canvas=ink();
      if(!canvas)throw Error('missing mobile ink preview');
      const rect=canvas.getBoundingClientRect(),pt=pos(50,50);
      const alpha=canvas.getContext('2d').getImageData((pt.x-rect.x)*canvas.width/rect.width,(pt.y-rect.y)*canvas.height/rect.height,1,1).data[3];
      const pendingUncommitted=ops().length===prior;
      fire('lostpointercapture',8001,55,50,e.querySelector('[data-cat-nose]'));
      for(let x=56;x<=84;x++)move(x);
      up();
      for(let j=0;j<7;j++){down();for(let i=1;i<=20;i++)move(45+i*2);up();}
      const batch=ops().slice(prior),thumbRetained=document.querySelector('#v42Mode [data-ear-thumb] svg')===oldThumb;
      const afterBatch=ops().length;
      down();move(54);fire('pointercancel',8001,54,50);
      const cancelled=ops().length===afterBatch&&!ink();
      down();move(60);await tick();fire('pointerdown',8002,80,50);
      const zoom=new MutationObserver(()=>{});zoom.observe(e,{attributes:true,attributeFilter:['viewBox']});
      for(let i=1;i<=18;i++)fire('pointermove',8002,80+i,50);
      const synchronous=zoom.takeRecords().length;
      fire('pointerup',8002,98,50);up();const flushed=zoom.takeRecords().length;zoom.disconnect();
      const after=e.getAttribute('viewBox');
      const pinchClean=ops().length===afterBatch&&!ink()&&e.querySelector('#drawCatclip')===root;
      document.querySelector('#lab53Reset').click();await tick();await tick();
      const reset=e.getAttribute('viewBox')===before;
      down();move(68);up();
      const resumed=ops().length===afterBatch+1&&!ink();
      return {alpha,pendingUncommitted,thumbRetained,cancelled,synchronous,flushed,zoomed:before!==after,pinchClean,reset,resumed,lines:batch.map(o=>[o.points[0][0],o.points.at(-1)[0],o.points.length])};
     }finally{delete e.setPointerCapture;}
    });
    assert(result.alpha>0&&result.pendingUncommitted,mode+' visible ink before release');
    assert.equal(result.lines.length,8,mode+' eight strokes in a burst');
    assert(result.lines.every(([a,b,n])=>Math.abs(a-45)<1&&Math.abs(b-85)<1&&n>=20),mode+' all lines continuous');
    assert(result.thumbRetained&&result.cancelled&&result.resumed,mode+' deferred thumbnails, cancel and resume');
    assert.deepEqual([result.synchronous,result.flushed,result.zoomed,result.pinchClean,result.reset],[0,1,true,true,true],mode+' coalesced pinch retains art, flushes and resets');
    const pathBefore=await surface.evaluate(e=>[...e.querySelectorAll('g[clip-path="url(#drawCatclip)"] > path[stroke-linejoin="round"]')].at(-1)?.outerHTML);
    assert(pathBefore?.includes('stroke-width='));await q.locator('#drawUndo').evaluate(e=>e.click());await q.locator('#drawRedo').evaluate(e=>e.click());
    const replay=await surface.evaluate(e=>[...e.querySelectorAll('g[clip-path="url(#drawCatclip)"] > path[stroke-linejoin="round"]')].at(-1)?.outerHTML);
    assert.equal(pathBefore,replay,mode+' committed touch ink is the canonical smoothed SVG');
    console.log('MOB-R2 '+engine+' '+mode+' touch preview, 8 continuous lines, cancel, 18 moves to 1 pinch update, resume and undo/redo PASS');
   }
   // Drain lazy public reads before closing the touch page (WebKit reports aborted fetches as page errors).
   await q.waitForLoadState('networkidle');
  }finally{await phone.close();}
  // MUSE-FIX03: desktop first-frame and capability-delay visual regression.
  const desktop=await ctx.newPage();await desktop.setViewportSize({width:1280,height:844});
  let releaseDesktop;const desktopGate=new Promise(ok=>{releaseDesktop=ok;});
  let releaseCaps;const capsGate=new Promise(ok=>{releaseCaps=ok;});
  try{
   await desktop.route('**/cat-creative.js*',async route=>{await desktopGate;await route.continue();});
   await desktop.route('**/api/account?action=*',async route=>{const action=new URL(route.request().url()).searchParams.get('action');if(action==='capabilities'){await capsGate;return route.fulfill({json:{enabled:true,private:true,write:false}});}if(action==='session-mode')return route.fulfill({json:{mode:'member',context:'a'.repeat(64)}});return route.fulfill({status:404,json:{error:'not_found'}});});
   const visible=async selector=>{const el=desktop.locator(selector);await el.waitFor({state:'visible'});assert(await el.evaluate(e=>{const r=e.getBoundingClientRect();return r.width>0&&r.height>0&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))&&[e,...(function*(n){while(n.parentElement){n=n.parentElement;yield n;}})(e)].every(n=>{const s=getComputedStyle(n);return s.visibility==='visible'&&Number(s.opacity)>0;});}));};
   const accountLink='.ch2-icons a[href="./account.html"]',galleryLink='.ch2-nav a[href="./gallery.html"]';
   await desktop.goto(f.origin+'/',{waitUntil:'commit'});
   await visible(accountLink);await visible(galleryLink);
   releaseDesktop();await desktop.locator('#catNavStartup').waitFor({state:'detached'});
   await visible(accountLink);releaseCaps();
   await desktop.locator('.cat-account-collection .cat-collection-tools a:first-child').waitFor({state:'attached'});
   await visible(accountLink);await desktop.locator('#catAccountPending').waitFor({state:'detached'});
  }finally{releaseDesktop();releaseCaps();await desktop.waitForLoadState('networkidle').catch(()=>{});await desktop.close();}
  // MUSE-FIX02: isolated delayed identity response; no private collection writes.
  const identity=await ctx.newPage();
  let releaseStartup;const startupGate=new Promise(ok=>{releaseStartup=ok;});
  let releaseIdentity;const identityGate=new Promise(ok=>{releaseIdentity=ok;});
  try{
   await identity.route('**/api/account?action=*',async route=>{
    const action=new URL(route.request().url()).searchParams.get('action');
    if(action==='capabilities')return route.fulfill({json:{enabled:true,private:true,write:false}});
    if(action==='session-mode'){await identityGate;return route.fulfill({json:{mode:'member',context:'a'.repeat(64)}});}
    return route.fulfill({status:404,json:{error:'not_found'}});
   });
   await identity.route('**/cat-creative.js*',async route=>{await startupGate;await route.continue();});
   await identity.goto(f.origin+'/',{waitUntil:'commit'});
   await identity.locator('.cat-shared-header .csh-menu summary').waitFor({state:'visible'});
   assert(await identity.locator('.cat-shared-header .csh-menu summary').evaluate(e=>e.getBoundingClientRect().height>=44));
   releaseStartup();
   await identity.locator('#catNavStartup').waitFor({state:'detached'});await identity.locator('.cat-shared-header .csh-menu summary').waitFor({state:'visible'});
   assert.equal(await identity.locator('#catNavStartup').count(),0);
   await identity.locator('.cat-account-collection .cat-collection-tools a:first-child').waitFor({state:'attached'});
   assert.equal(await identity.locator('.cat-account-collection .cat-collection-tools a:first-child').textContent(),'帳號');
   assert.equal(await identity.locator('#catAccountNav').textContent(),'帳號');
   releaseIdentity();
   await identity.waitForFunction(()=>document.querySelector('.cat-account-collection .cat-collection-tools a:first-child')?.textContent==='帳號管理');
   assert.equal(await identity.locator('#catAccountNav').textContent(),'已登入 · 帳號');
   // Force a one-shot collection rendering exception after verified identity.
   await identity.evaluate(()=>{const grid=document.getElementById('v42GalleryGrid'),original=grid.querySelectorAll;grid.querySelectorAll=function(...args){if(document.getElementById('catAccountNav').textContent==='已登入 · 帳號'){delete grid.querySelectorAll;throw Error('synthetic collection render failure');}return original.apply(this,args);};document.dispatchEvent(new Event('visibilitychange'));});
   await identity.waitForFunction(()=>document.body.textContent.includes('收藏暫時無法載入。請按重新整理再試。'));
   assert.equal(await identity.locator('.cat-account-collection .cat-collection-tools a:first-child').textContent(),'帳號');
   assert.equal(await identity.locator('#catAccountNav').textContent(),'帳號');
   await identity.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
   await identity.waitForFunction(()=>document.querySelector('.cat-account-collection .cat-collection-tools a:first-child')?.textContent==='帳號管理');
   assert.equal(await identity.locator('#catAccountNav').textContent(),'已登入 · 帳號');
  }finally{releaseStartup();releaseIdentity();await identity.waitForLoadState('networkidle').catch(()=>{});await identity.close();}
  await p.goto(f.origin+'/?checkout-hosted-test=1');await p.locator('#catImportHome').waitFor();assert.match(await p.locator('#catB02Title').textContent(),/把他的花色，畫進日常/);assert.match(await p.locator('#catB02Start').textContent(),/開始畫貓咪/);assert.match(await p.locator('.ch2-sub').textContent(),/親手畫一副貓咪耳環/);await shot('PAY-UX-home');
  await p.locator('#importDesign').setInputFiles({name:'fixture-cat.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({...f.snap.design,title:'匯入驗收'}))});
  await p.locator('#v42Editor:not([hidden])').waitFor();assert.equal(await p.locator('#v42Name').inputValue(),'匯入驗收');await shot('FIX03-json-import');
  await p.waitForLoadState('networkidle');await p.reload();await p.locator('#catResumeDraftHome').waitFor();assert.match(await p.locator('#catResumeDraftLabel').textContent(),/匯入驗收/);assert.match(await p.locator('#catResumeDraftLabel').textContent(),/不是帳號收藏/);assert.match(await p.locator('#catResumeDraftLabel').textContent(),/不保留復原／重做歷史/);await p.locator('#catResumeDraftHome').click();await p.locator('#v42Editor:not([hidden])').waitFor();assert.equal(await p.locator('#v42Name').inputValue(),'匯入驗收');assert.match(await p.locator('#catEditorCanvasName').textContent(),/匯入驗收/);await shot('FIX03-draft-recovery');
  // Regression: existing archived unnamed draft must not be presented as the new saved work.
  await p.evaluate(()=>{const key='mb-cat-v43-previous-draft',archive=JSON.parse(localStorage.getItem(key));if(!archive)throw Error('missing draft fixture');const pairKey='mb-cat-v4-pair',pair=JSON.parse(localStorage.getItem(pairKey));localStorage.setItem(key,JSON.stringify({...archive,title:''}));localStorage.setItem('mb-cat-v4-saved',JSON.stringify([{...archive,title:'新已收藏作品'}]));localStorage.setItem(pairKey,JSON.stringify({...pair,draftTitle:'新已收藏作品'}));});
  await p.waitForLoadState('networkidle');await p.reload();await p.locator('#catResumeDraftHome').waitFor();assert.match(await p.locator('#catResumeDraftLabel').textContent(),/未命名作品/);assert.doesNotMatch(await p.locator('#catResumeDraftLabel').textContent(),/新已收藏作品/);await shot('FIX03-archived-draft-label');await p.locator('#catResumeDraftHome').click();await p.locator('#v42Editor:not([hidden])').waitFor();assert.equal(await p.locator('#v42Name').inputValue(),'');assert.match(await p.locator('#catEditorCanvasName').textContent(),/未命名作品/);assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v4-saved'))[0].title),'新已收藏作品');
  await p.locator('#v42Editor:not([inert])').waitFor();await p.locator('#drawSvg').scrollIntoViewIfNeeded();
  const sizes=[{width:320,height:568},{width:390,height:844},{width:844,height:390},{width:1280,height:800}];
  async function viewportShots(label){for(const size of sizes){await p.setViewportSize(size);await p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));await p.evaluate(()=>window.scrollTo(0,0));assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label+' overflow '+size.width);await shot(label+'-'+size.width);}}
  await viewportShots('FIX06-editor');
  const svg=p.locator('#drawSvg'),originalView=await svg.getAttribute('viewBox');
  const options=p.locator('#clayViewOptions');if(!await options.evaluate(e=>e.open))await options.locator('summary').click();
  await p.locator('#lab53Zoom').click();assert.notEqual(await svg.getAttribute('viewBox'),originalView);
  await p.locator('#lab53Pan').click();const zoomed=await svg.getAttribute('viewBox'),art=await svg.innerHTML();
  await svg.scrollIntoViewIfNeeded();const rect=await svg.boundingBox();
  await p.mouse.move(rect.x+rect.width/2,rect.y+rect.height/2);await p.mouse.down();await p.mouse.move(rect.x+rect.width/2+30,rect.y+rect.height/2+15,{steps:8});await p.mouse.up();
  assert.notEqual(await svg.getAttribute('viewBox'),zoomed);assert.equal(await svg.innerHTML(),art,'pan must not draw');
  await p.locator('#lab53Reset').click();assert.equal(await svg.getAttribute('viewBox'),originalView);assert.equal(await p.locator('#lab53Pan').getAttribute('aria-pressed'),'false');
  await shot('FIX02-desktop-zoom-reset');await options.locator('summary').click();await p.setViewportSize({width:390,height:844});
  // MOB-01: height-only viewport transitions model a toolbar geometry change,
  // not physical iOS Safari. Assert actual SVG scale, size and viewBox through scroll.
  const frames=()=>p.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok))));
  const stageMetrics=()=>svg.evaluate(e=>{const r=e.getBoundingClientRect(),m=e.getScreenCTM();return {w:r.width,h:r.height,a:m.a,d:m.d,view:e.getAttribute('viewBox')};});
  await frames();const stable=await stageMetrics();
  for(const height of [720,668,844]){
   await p.setViewportSize({width:390,height});await frames();
   for(const bottom of [false,true]){
    await p.evaluate(bottom=>window.scrollTo(0,bottom?document.documentElement.scrollHeight:0),bottom);await frames();
    const actual=await stageMetrics();assert.equal(actual.view,stable.view,'MOB-01 viewBox stable');
    for(const k of ['w','h','a','d'])assert(Math.abs(actual[k]-stable[k])<.1,'MOB-01 '+k+' stable at '+height);
   }
  }
  await p.evaluate(()=>window.scrollTo(0,0));await shot('MOB01-mobile-stable-stage');
  // MOB-02: preserve the completed SVG from stroke start through multiple frames.
  // Exercise natural and flat display, coalesced samples, cancel, canonical history replay.
  const strokeStatus=()=>p.locator('#drawStatus').textContent();
  const lastBrush=()=>svg.evaluate(e=>{const g=e.querySelector('g[clip-path="url(#drawCatclip)"]'),h=[...g.children].find(n=>n.getAttribute('d')==='M35 48 Q43 31 54 33');let n=h.previousElementSibling;if(n?.hasAttribute('data-pigment-coat'))n=n.previousElementSibling;return n?.outerHTML;});
  const switchTexture=async()=>{await p.locator('#nprEditorSwitch').click();};
  assert.equal(await p.locator('#nprEditorSwitch').getAttribute('aria-checked'),'true');
  for(const mode of ['natural','flat']){
   if(mode==='flat')await switchTexture();
   await svg.scrollIntoViewIfNeeded();await frames();
   const before=await strokeStatus();
   const points=await svg.evaluate(e=>[[44,42],[49,43],[54,45],[59,47],[64,48]].map(([x,y])=>{const q=new DOMPoint(x*1.38,55+y*1.38).matrixTransform(e.getScreenCTM());return{x:q.x,y:q.y};}));
   await svg.evaluate(e=>{e.__mobRoot=e.querySelector('#drawCatclip');e.addEventListener('pointerdown',ev=>{e.__mobPointer=ev.pointerId;},{once:true});});
   await p.mouse.move(points[0].x,points[0].y);await p.mouse.down();await frames();
   assert(await svg.evaluate(e=>e.__mobRoot===e.querySelector('#drawCatclip')),mode+' retained SVG on start');
   const start=await lastBrush();assert.match(start,/stroke-linecap="round"/);
   const reads=await svg.evaluate((e,pts)=>{
    let reads=0;const original=e.getScreenCTM;e.getScreenCTM=function(){reads++;return original.call(this);};
    try{const ev=new PointerEvent('pointermove',{pointerId:e.__mobPointer,pointerType:'mouse',bubbles:true,cancelable:true,clientX:pts.at(-1).x,clientY:pts.at(-1).y});
     Object.defineProperty(ev,'getCoalescedEvents',{value:()=>pts.map(q=>({clientX:q.x,clientY:q.y}))});e.dispatchEvent(ev);return reads;
    }finally{delete e.getScreenCTM;}
   },points.slice(1,4));
   assert.equal(reads,1,mode+' one coordinate transform per coalesced event');await frames();
   assert(await svg.evaluate(e=>e.__mobRoot===e.querySelector('#drawCatclip')),mode+' retained SVG during movement');assert.notEqual(await lastBrush(),start);
   await p.mouse.move(points[4].x,points[4].y);await p.mouse.up();await frames();
   assert.notEqual(await strokeStatus(),before);const committed=await lastBrush();
   await p.locator('#drawUndo').evaluate(e=>e.click());await frames();assert.equal(await strokeStatus(),before);
   await p.locator('#drawRedo').evaluate(e=>e.click());await frames();assert.equal(await lastBrush(),committed,mode+' replay matches committed path');
   await p.locator('#drawUndo').evaluate(e=>e.click());await frames();assert.equal(await strokeStatus(),before);
   await svg.scrollIntoViewIfNeeded();await p.mouse.move(points[0].x,points[0].y);await svg.evaluate(e=>e.addEventListener('pointerdown',ev=>{e.__mobPointer=ev.pointerId;},{once:true}));await p.mouse.down();await frames();
   await svg.evaluate(e=>e.dispatchEvent(new PointerEvent('pointercancel',{pointerId:e.__mobPointer,pointerType:'mouse',bubbles:true})));await p.mouse.up();await frames();assert.equal(await strokeStatus(),before,mode+' cancelled stroke not committed');
  }
  await switchTexture();assert.equal(await p.locator('#nprEditorSwitch').getAttribute('aria-checked'),'true');
  // Synthetic touch sequence: a second finger cancels the first pending brush;
  // the pinch changes only viewBox. Browser device hardware is not claimed.
  const priorPinch=await strokeStatus();await svg.scrollIntoViewIfNeeded();
  const pinch=await svg.evaluate(e=>{
   const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2,before=e.getAttribute('viewBox');
   const original=e.setPointerCapture;e.setPointerCapture=function(id){if(id<9000)return original.call(this,id);};
   const fire=(type,id,dx)=>e.dispatchEvent(new PointerEvent(type,{pointerId:id,pointerType:'touch',button:0,buttons:type==='pointerup'?0:1,clientX:x+dx,clientY:y,bubbles:true,cancelable:true}));
   try{fire('pointerdown',9001,-20);fire('pointerdown',9002,20);fire('pointermove',9002,60);fire('pointerup',9002,60);fire('pointerup',9001,-20);return {before,after:e.getAttribute('viewBox')};}
   finally{delete e.setPointerCapture;}
  });
  assert.notEqual(pinch.after,pinch.before,'pinch still zooms');assert.equal(await strokeStatus(),priorPinch,'pinch does not draw');
  if(!await options.evaluate(e=>e.open))await options.locator('summary').click();
  await p.locator('#lab53Reset').click();assert.equal(await svg.getAttribute('viewBox'),pinch.before);await options.locator('summary').click();
  await shot('MOB02-mobile-brush-regression');
  const draw=async(x,y)=>{const points=await p.locator('#drawSvg').evaluate((svg,[x,y])=>[[x,y],[x+6,y+3]].map(([a,b])=>{const q=new DOMPoint(a*1.38,55+b*1.38).matrixTransform(svg.getScreenCTM());return{x:q.x,y:q.y};}),[x,y]);await p.mouse.move(points[0].x,points[0].y);await p.mouse.down();await p.mouse.move(points[1].x,points[1].y,{steps:8});await p.mouse.up();};
  await draw(48,45);
  await p.locator('[data-tool=bucket][data-ready=true]').waitFor({state:'attached'});
  // The transaction fixture deliberately has one pigment. Test enclosed fill
  // with that pigment rather than inventing a second trusted checkout color.
  await svg.scrollIntoViewIfNeeded();
  const loop=await svg.evaluate(e=>[[35,35],[60,35],[60,60],[35,60],[35,35]].map(([x,y])=>{const q=new DOMPoint(x*1.38,55+y*1.38).matrixTransform(e.getScreenCTM());return{x:q.x,y:q.y};}));
  await p.mouse.move(loop[0].x,loop[0].y);await p.mouse.down();for(const pt of loop.slice(1))await p.mouse.move(pt.x,pt.y,{steps:12});await p.mouse.up();
  await p.locator('[data-tool=bucket][data-ready=true]').click();
  await svg.scrollIntoViewIfNeeded();
  const tapArt=async(x,y)=>{const pt=await svg.evaluate((e,[x,y])=>{const q=new DOMPoint(x*1.38,55+y*1.38).matrixTransform(e.getScreenCTM());return{x:q.x,y:q.y};},[x,y]);await p.mouse.click(pt.x,pt.y);};
  await tapArt(70,85);
  assert.match(await p.locator('#toast').textContent(),/還沒封閉|請點選/);
  await tapArt(42,42);
  assert.equal(await p.locator('#toast').textContent(),'已填滿花紋');
  await p.locator('#drawTool [data-tool=brush]').click();
  await p.locator('#v42Mode [data-focus=right]').click();await p.locator('#drawSvg').scrollIntoViewIfNeeded();await draw(92,45);
  await p.locator('.ccb-confirm:visible, #v42Done:visible, #v42DoneTop:visible').first().click();await p.locator('#v42Finish').waitFor();
  await p.locator('#catCatNameInput').fill('合成測試雙耳');assert.equal(await p.locator('#v42Name').inputValue(),'合成測試雙耳');
  // Order is the visible first action, not nested in the closed appearance disclosure.
  const order=p.locator('#v42Order');assert.equal(await order.isVisible(),true);assert.equal(await order.evaluate(e=>e.closest('details')===null),true);assert.equal(await order.evaluate(e=>!!(e.compareDocumentPosition(document.getElementById('v42SaveFinal'))&Node.DOCUMENT_POSITION_FOLLOWING)),true);assert.equal((await order.textContent()).trim(),'預覽訂製流程');await viewportShots('PAY-UX-finish');await p.setViewportSize({width:390,height:844});await p.evaluate(()=>window.scrollTo(0,0));assert(await order.evaluate(e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.top>=0&&r.bottom<=innerHeight+1}),'primary CTA within first mobile viewport');await order.click();await p.locator('#catCheckoutDemo').waitFor({state:'visible'});assert.match(await p.locator('#catOrderGuide').textContent(),/不會收款/);await shot('PAY-UX-order-entry');await p.waitForLoadState('networkidle');await p.locator('#catCheckoutDemo').click();await p.waitForURL('**/checkout-test.html');await p.locator('#checkout:not([hidden])').waitFor();
  const snap=await p.evaluate(()=>JSON.parse(sessionStorage.getItem('cat-pay-hosted-test-snapshot-v1')));
  assert.equal(snap.design.same,false);assert(snap.design.left.drawing.length&&snap.design.right.drawing.length);assert.notDeepEqual(snap.design.left.drawing,snap.design.right.drawing);assert.equal(snap.txContext.paletteVersion,f.paletteVersion);assert.equal(snap.txContext.policyVersion,'hosted-test-v1');
  assert.equal(await p.locator('#art img').count(),2);assert.equal(await p.locator('#total').textContent(),'NT$ 880');await viewportShots('FIX06-checkout-step1');await p.setViewportSize({width:390,height:844});await shot('A04-step1');
  await p.locator('[data-next="1"]').click();await p.locator('#fill').click();assert(await p.locator('#name').getAttribute('readonly')!==null);await viewportShots('FIX06-checkout-step2');await p.setViewportSize({width:390,height:844});await shot('A04-step2');
  await p.locator('[data-next="2"]').click();await p.locator('#confirm').check();await viewportShots('FIX06-checkout-step3');await p.setViewportSize({width:390,height:844});await shot('A04-step3');
  await p.locator('#pay').click();await p.locator('#resume').waitFor();assert.equal(f.orders.size,1);const createAttempts=f.createCount();assert(createAttempts>=1);assert.equal(requests.filter(x=>x.action==='create'&&x.responseLost).length,createAttempts);lose=false;
  const original=[...f.orders.values()][0];assert.equal(original.p_snapshot.pricing.total,880);assert.deepEqual(original.p_snapshot.render,snap.render);
  assert.deepEqual(original.p_snapshot.design,Object.fromEntries(['format','version','revision','same','left','right','geometry','palette'].map(k=>[k,snap.design[k]])));
  await p.reload();await p.locator('#resume').waitFor();await p.locator('#resume').click();await p.getByRole('heading',{name:'測試訂單已建立',exact:true}).waitFor();assert((await p.locator('#test-order').textContent()).includes(original.p_id));assert.equal(f.createCount(),createAttempts);await shot('A05-recovered');
  await p.goto(f.origin+'/orders.html');await p.locator('.pay-hosted-order').first().click();await p.locator('#payDetail .pay-hosted-pair img').nth(1).waitFor();await viewportShots('FIX06-member-detail');await p.setViewportSize({width:390,height:844});await shot('A05-member-detail');
  await cookie(f.actors.other);await p.reload();await p.getByText('目前沒有測試訂單。',{exact:true}).waitFor();
  await p.goto(f.origin+'/checkout-test.html');await p.getByText(/原測試訂單屬於另一登入身份/).waitFor();assert.equal(await p.locator('#checkout').isVisible(),false);assert.equal(f.createCount(),createAttempts);
  // Verify the actual owner view module in a minimal controlled browser host; real Studio login is Muse scope.
  await p.goto(f.origin+'/_qa-owner.html');
  await p.evaluate(async token=>{const {mountHostedTestStudio}=await import('/cat-pay-hosted-test-studio.mjs');const view=mountHostedTestStudio({host:document.getElementById('owner'),getSession:()=>({token,role:'owner',epoch:1,view:'payment'})});await view.open();},f.actors.owner.jwt);
  await p.locator('#owner button.order').first().click();await p.getByRole('heading',{name:'製作資料核對（唯讀）',exact:true}).waitFor();await p.locator('#owner .pay-hosted-pair img').nth(1).waitFor();assert((await p.locator('#owner').textContent()).includes('SYNTHETIC-001'));assert.equal(await p.getByRole('button',{name:/放行|退款|扣款/}).count(),0);await shot('A06-owner-detail');
  f.actors.owner.allowed=false;await p.getByRole('button',{name:'重新確認',exact:true}).click();await p.getByText('測試入口未開放或管理員資格未確認。',{exact:true}).waitFor();assert.equal(await p.locator('#owner .pay-hosted-pair img').count(),0);
  // The new guest path checks availability, then stays entirely in preview.
  // Keep the legacy disconnected demo as an independent regression with the same artwork.
  await ctx.clearCookies();
  const finishGuest=async query=>{
   await p.goto(f.origin+'/'+query,{waitUntil:'networkidle'});
   await p.locator('#catB02Start').click();
   await p.locator('#drawSvg').click();
   await p.locator('.ccb-confirm:visible, #v42Done:visible, #v42DoneTop:visible').first().click();
   await p.locator('#v42Finish').waitFor();
   assert.equal(await p.locator('#catCheckoutDemo').count(),0);
  };
  const publicOrder=p.locator('#v42Order[data-shop-checkout="true"]');
  for(const [query,expected] of [['',true],['?utm_source=instagram&utm_medium=social&fbclid=synthetic',true],['?pigment=flat&utm_campaign=synthetic',true],['?checkout-hosted-test=1&utm_source=chatgpt.com',false],['?checkout-tx=1&utm_source=chatgpt.com',false],['?unknown_control=1&utm_source=chatgpt.com',false]]){
   await finishGuest(query);
   assert.equal(await publicOrder.isVisible(),expected,query||'clean root');
   assert.equal(await p.locator('#catCheckoutSimulation').count(),0);
  }
  await finishGuest('?utm_source=chatgpt.com');
  await viewportShots('PAY-UX-polished-order');
  await p.setViewportSize({width:390,height:844});await p.evaluate(()=>window.scrollTo(0,0));
  assert(await publicOrder.evaluate(e=>{const r=e.getBoundingClientRect();return r.width>=44&&r.height>=44&&r.top>=0&&r.bottom<=innerHeight+1}),'guest CTA in first mobile viewport');
  await shot('PAY-UX-ordinary-simulation-entry');
  const guestCalls=[];
  const trackGuest=r=>{
   const u=new URL(r.url());
   if(['data:','blob:'].includes(u.protocol))return;
   if(u.origin!==f.origin||r.method()!=='GET'||u.pathname.startsWith('/api/'))guestCalls.push([r.method(),u.origin,u.pathname,u.search]);
  };
  await p.waitForLoadState('networkidle');p.on('request',trackGuest);
  await publicOrder.click();await p.waitForURL(f.origin+'/checkout.html');
  await p.locator('#shop').waitFor();
  assert.equal(await p.locator('#mode').innerText(),'訂製預覽');
  assert.match(await p.locator('#notice').textContent(),/不收款、不建單/);
  assert.equal(await p.locator('.art img:visible').count(),2);
  assert.equal(await p.locator('#total').innerText(),'NT$880');
  await p.locator('#next').click();
  for(const id of ['name','phone','email'])assert(await p.locator('#'+id).evaluate(e=>e.readOnly));
  await p.locator('[name=store][value="000001"]').check();
  await p.locator('#next').click();
  assert(await p.locator('.help a[href^="https://www.instagram.com/"]').isVisible());
  assert.equal(await p.locator('#s3 details[open]').count(),0);
  await p.locator('#agree').check();await p.locator('#next').click();await p.locator('#status').click();
  assert.match(await p.locator('h1').innerText(),/預覽.*付款已確認/);
  await p.waitForLoadState('networkidle');p.off('request',trackGuest);
  assert.deepEqual(guestCalls,[['GET',f.origin,'/api/checkout','?op=capabilities'],['GET',f.origin,'/api/config','']]);
  assert.equal(f.orders.size,1);assert.equal(f.createCount(),createAttempts);
  const ordinaryCode=await p.evaluate(()=>{
   const data=JSON.parse(sessionStorage.getItem('cat-shop-snapshot-v1'));
   if(!data?.design?.left?.drawing?.length||data.images.length!==2)throw Error('guest artwork lost');
   sessionStorage.setItem('cat-checkout-demo-v1',JSON.stringify(data));
   return data.design.code;
  });
  assert(ordinaryCode?.startsWith('MB-CAT-'));
  const demoNetwork=[];const observeDemo=r=>{if(r.url().includes('/api/')||r.method()!=='GET'||!r.url().startsWith(f.origin+'/')&&!r.url().startsWith('data:')&&!r.url().startsWith('blob:'))demoNetwork.push({url:r.url(),method:r.method()});};
  p.on('request',observeDemo);await p.goto(f.origin+'/checkout-demo.html');
  assert.equal(await p.locator('#art .pair img').count(),2);assert.match(await p.locator('#design-code').textContent(),new RegExp(ordinaryCode));assert.equal(await p.locator('#total').textContent(),'NT$880');await shot('PAY-UX-demo-step1');
  await p.locator('[data-next="1"]').click();for(const id of ['name','phone','email','address'])assert.equal(await p.locator('#'+id).evaluate(e=>e.readOnly),true);await p.locator('#fill').click();await p.locator('[data-next="2"]').click();await p.locator('#confirm').check();await p.locator('#pay').click();
  await p.locator('[data-result="success"]').click();await p.getByRole('heading',{name:'模擬付款成功',exact:true}).waitFor();assert.match(await p.locator('#result-msg').textContent(),/不代表收款/);assert.match(await p.locator('#test-order').textContent(),/^DEMO-/);await shot('PAY-UX-demo-result');p.off('request',observeDemo);assert.deepEqual(demoNetwork,[],'no checkout API or payment gateway traffic');assert.equal(f.orders.size,1);assert.equal(f.createCount(),createAttempts);
  await cookie(f.actors.outsider);await p.goto(f.origin+'/?checkout-hosted-test=1');await p.locator('#catB02Start').click();await p.locator('.ccb-confirm:visible, #v42Done:visible, #v42DoneTop:visible').first().click();await p.locator('#v42Order').click();await p.getByText(/未取得測試資格/).waitFor();assert.equal(await p.locator('#catCheckoutDemo').isVisible(),false);await shot('PAY-UX-ineligible');await p.waitForLoadState('networkidle');
  // Complete the final document's in-flight public reads before checking errors.
  await p.waitForLoadState('networkidle');
  // Owner settings module: same isolated HTTPS page, no provider or actual Vault access.
  await p.goto(f.origin+'/_qa-owner.html');
  const cfgStates=Object.fromEntries(['stage','production'].map(mode=>[mode,{mode,version:0,configured:false,policyVersion:0,policy:null,verification:'not_verified',productionAvailable:false,acceptNewPayments:false,manufacturingReleased:false,encryptionReady:true}]));
  let cfgConflict=false,cfgWrites=0;
  await p.route('**/api/pay-config?action=*',async route=>{
   const req=route.request(),b=req.postDataJSON(),op=new URL(req.url()).searchParams.get('action'),v=cfgStates[b.mode];
   assert.equal(req.method(),'POST');assert.equal(req.headers().authorization,'Bearer synthetic-config-owner');assert(v);
   if(op==='save-credentials'){cfgWrites++;assert.deepEqual(b.credentials,{merchantId:'9000000001',hashKey:'SyntheticKey0001',hashIV:'SyntheticIV00001'});if(cfgConflict)return route.fulfill({status:409,json:{error:'cfg_conflict'}});assert.equal(b.expected,v.version);v.version++;v.configured=true;}
   else if(op==='save-policy'){cfgWrites++;assert.equal(b.expected,v.policyVersion);v.policyVersion++;v.policy=b.policy;}
   else assert.equal(op,'status');
   await route.fulfill({status:200,json:v});
  });
  await p.evaluate(async()=>{const {mountPaymentConfig}=await import('/cat-pay-config-studio.mjs');window.cfgSession={token:'synthetic-config-owner',role:'owner',epoch:1,view:'payment'};window.cfgPanel=mountPaymentConfig({host:document.getElementById('owner'),getSession:()=>window.cfgSession});await window.cfgPanel.open();});
  await p.getByText('已讀取設定；正式收款仍關閉。',{exact:true}).waitFor();
  await p.getByLabel('MerchantID｜特店編號').fill('9000000001');await p.getByLabel('HashKey｜串接金鑰').fill('SyntheticKey0001');await p.getByLabel('HashIV｜串接金鑰').fill('SyntheticIV00001');
  await p.getByRole('button',{name:'加密儲存金鑰'}).click();await p.getByText('已保存並核對新版；正式收款仍關閉。',{exact:true}).waitFor();
  assert.equal(await p.getByLabel('HashKey｜串接金鑰').inputValue(),'');assert.equal(await p.getByLabel('HashIV｜串接金鑰').inputValue(),'');assert.equal(await p.getByLabel('MerchantID｜特店編號').inputValue(),'');
  await p.getByRole('button',{name:'正式環境',exact:true}).click();await p.getByText('已讀取設定；正式收款仍關閉。',{exact:true}).waitFor();assert.equal(cfgStates.production.version,0);
  for(const [label,value] of [['每副售價（NT$）','800'],['宅配運費（NT$）','80'],['單筆數量上限','5'],['製作最短天數','7'],['製作最長天數','14'],['ATM 付款期限（天）','3']])await p.getByLabel(label,{exact:true}).fill(value);
  await p.getByLabel('信用卡',{exact:true}).check();await p.getByRole('button',{name:'儲存政策草稿'}).click();await p.getByText('已保存並核對新版；正式收款仍關閉。',{exact:true}).waitFor();assert.equal(cfgStates.production.policyVersion,1);
  await p.getByRole('button',{name:'測試環境',exact:true}).click();await p.getByText('已讀取設定；正式收款仍關閉。',{exact:true}).waitFor();cfgConflict=true;
  await p.getByLabel('MerchantID｜特店編號').fill('9000000001');await p.getByLabel('HashKey｜串接金鑰').fill('SyntheticKey0001');await p.getByLabel('HashIV｜串接金鑰').fill('SyntheticIV00001');await p.getByRole('button',{name:'加密儲存金鑰'}).click();await p.getByText(/設定版本已變更/).waitFor();assert.equal(await p.getByLabel('HashKey｜串接金鑰').count(),0);assert.equal(cfgWrites,3);
  await p.getByRole('button',{name:'重新讀取'}).click();await p.getByText('已讀取設定；正式收款仍關閉。',{exact:true}).waitFor();
  await p.getByLabel('HashKey｜串接金鑰').fill('SyntheticKey0001');await p.evaluate(()=>{window.cfgSession.epoch++;window.cfgPanel.reset();});assert.equal(await p.locator('#owner input').count(),0);
  await p.evaluate(async()=>{window.cfgSession.role='staff';await window.cfgPanel.open();});assert.equal(await p.locator('#owner input').count(),0);
  assert.equal(cfgStates.stage.version,1);assert.equal(cfgWrites,3);
  console.log('PAY-CFG browser: mode isolation, write-only fields, version readback, conflict, reset and staff denial PASS');
  // Official stage Owner center: all provider requests intercepted in the browser.
  // No actual ECPay transaction, no live credentials, no hosted writes.
  await p.goto(f.origin+'/_qa-owner.html');
  let stageAttempt=null,createIds=[],lost=true,providerPosts=0,badForm=false;
  const stageURL='https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5';
  await ctx.route(stageURL,async route=>{
   providerPosts++;assert.equal(route.request().method(),'POST');const body=new URLSearchParams(route.request().postData());
   assert.equal(body.get('MerchantID'),'3002607');assert.equal(body.get('TotalAmount'),'880');assert.equal(body.get('ChoosePayment'),'ATM');assert.equal(body.get('MerchantTradeNo'),stageAttempt.tradeNo);
   assert.equal(body.get('PaymentInfoURL'),f.origin+'/api/pay-stage?action=atm-notice');assert.equal(body.get('ReturnURL'),f.origin+'/api/pay-stage?action=payment-notice');
   assert(!body.has('HashKey')&&!body.has('HashIV'));await route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><h1>Isolated stage form fixture</h1>'});
  });
  await p.route('**/api/pay-stage?action=*',async route=>{
   const req=route.request(),b=req.postDataJSON(),op=new URL(req.url()).searchParams.get('action');
   assert.equal(req.headers().authorization,'Bearer synthetic-stage-owner');
   if(op==='create'){
    createIds.push(b.requestId);stageAttempt={id:b.requestId,tradeNo:'CTS0123456789ABCDEF',tradeDate:'2026/12/31 10:00:00',merchantId:'3002607',total:880,payment:b.payment,atmExpiryDays:3,mode:'stage',state:'awaiting_stage_payment',manufacturingReleased:false,canPersistPayment:false,evidence:[]};
    if(lost){lost=false;return route.fulfill({status:503,json:{error:'stage_unavailable'}});}
    const fields={MerchantID:'3002607',MerchantTradeNo:stageAttempt.tradeNo,MerchantTradeDate:stageAttempt.tradeDate,PaymentType:'aio',TotalAmount:'880',TradeDesc:'CAT LAB 客製耳環',ItemName:'CAT LAB 客製貓咪耳環',ReturnURL:f.origin+'/api/pay-stage?action=payment-notice',ClientBackURL:f.origin+'/checkout-stage.html?return=1',ChoosePayment:b.payment,EncryptType:'1',CheckMacValue:'A'.repeat(64),...(b.payment==='ATM'?{ExpireDate:'3',PaymentInfoURL:f.origin+'/api/pay-stage?action=atm-notice'}:{})};
    return route.fulfill({status:200,json:{attempt:stageAttempt,form:{url:badForm?'https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5':stageURL,fields}}});
   }
   assert.equal(b.id,stageAttempt.id);
   if(op==='query'){assert.equal(b.kind,'atm');stageAttempt.evidence=[{source:'atm_query',classification:'atm_query_unverified',digest:'b'.repeat(64),receivedAt:'2026-12-17T12:00:00Z'}];return route.fulfill({status:200,json:{classification:'atm_query_unverified',canPersistPayment:false,manufacturingReleased:false}});}
   assert.equal(op,'read');await route.fulfill({status:200,json:stageAttempt});
  });
  await p.evaluate(async()=>{const {mountOfficialStageStudio}=await import('/cat-pay-official-stage-studio.mjs');window.stageSession={token:'synthetic-stage-owner',role:'owner',epoch:1,view:'payment'};window.stagePanel=mountOfficialStageStudio({host:document.getElementById('owner'),getSession:()=>window.stageSession});await window.stagePanel.open();});
  await p.getByRole('button',{name:'建立 ATM 測試單',exact:true}).click();await p.getByText(/保留原請求 ID/).waitFor();assert.equal(providerPosts,0);
  await p.getByRole('button',{name:'以原請求重試',exact:true}).click();await p.getByText('測試單已建立；尚未確認任何付款。',{exact:true}).waitFor();assert.equal(createIds.length,2);assert.equal(createIds[0],createIds[1]);assert.equal(providerPosts,0);
  await viewportShots('CFG04-owner-stage');
  await p.setViewportSize({width:390,height:844});
  const diag=p.getByRole('list',{name:'付款頁交接診斷'});
  await diag.getByText('D02 Submit: WAIT',{exact:true}).waitFor();
  await p.evaluate(()=>{window.stageSession={...window.stageSession,epoch:window.stageSession.epoch+1};});
  await p.getByRole('button',{name:'前往綠界官方測試付款頁（新分頁）',exact:true}).click();
  await diag.getByText('D10 Outcome: SESSION_GUARD',{exact:true}).waitFor();
  assert.equal(providerPosts,0);assert.equal(createIds.length,2);
  await p.evaluate(()=>{window.stageSession={...window.stageSession,epoch:window.stageSession.epoch-1};document.querySelector('#owner form').action='https://example.invalid/';});
  await p.getByRole('button',{name:'前往綠界官方測試付款頁（新分頁）',exact:true}).click();
  await diag.getByText('D04 Form guard: ACTION_MISMATCH',{exact:true}).waitFor();
  assert.equal(providerPosts,0);
  await p.evaluate(url=>{document.querySelector('#owner form').action=url;},stageURL);
  // Handoff: blocked popup must not consume the prepared form or create another attempt.
  await p.evaluate(()=>{window.originalStageOpen=window.open;window.open=()=>null;});
  await p.getByRole('button',{name:'前往綠界官方測試付款頁（新分頁）',exact:true}).click();
  await p.getByText(/瀏覽器未開啟新分頁；尚未送出付款表單/).waitFor();
  await diag.getByText('D06 Popup: BLOCKED',{exact:true}).waitFor();
  await diag.getByText('D10 Outcome: NO_POPUP_NO_POST',{exact:true}).waitFor();
  assert.equal(providerPosts,0);assert.equal(createIds.length,2);assert.equal(await p.locator('#owner form').count(),1);
  await p.evaluate(()=>{window.open=window.originalStageOpen;delete window.originalStageOpen;});
  const popup=ctx.waitForEvent('page');await p.getByRole('button',{name:'前往綠界官方測試付款頁（新分頁）',exact:true}).click();const stagePage=await popup;await stagePage.getByRole('heading',{name:'Isolated stage form fixture'}).waitFor();assert.equal(providerPosts,1);assert.equal(createIds.length,2);assert.equal(await stagePage.evaluate(()=>window.opener===null),true);await stagePage.close();
  await diag.getByText('D09 Native submit: RETURNED',{exact:true}).waitFor();
  await diag.getByText('D10 Outcome: SUBMIT_CALLED_NOT_CONFIRMED',{exact:true}).waitFor();
  assert.equal(await p.locator('#owner form').count(),0);
  await p.getByRole('button',{name:'查詢 ATM 取號資料',exact:true}).click();await p.getByText('ATM 查詢回應待核實；不代表正式付款。',{exact:true}).waitFor();
  await p.getByRole('button',{name:'更新診斷紀錄',exact:true}).click();await p.getByText('已讀取診斷資料；不代表正式付款。',{exact:true}).waitFor();
  assert.equal(await p.locator('#owner form').count(),0);assert.equal(providerPosts,1);
  badForm=true;await p.getByRole('button',{name:'建立信用卡測試單',exact:true}).click();await p.getByText(/保留原請求 ID/).waitFor();assert.equal(await p.locator('#owner form').count(),0);assert.equal(providerPosts,1);
  await p.evaluate(async()=>{window.stageSession.role='staff';window.stageSession.epoch++;window.stagePanel.reset();await window.stagePanel.open();});assert.equal(await p.locator('#owner button').count(),0);
  await p.goto(f.origin+'/checkout-stage.html?return=1');assert.match(await p.locator('main').textContent(),/不代表付款成功/);assert.equal(await p.locator('script,form').count(),0);
  console.log('CFG04 browser: same-ID retry, explicit intercepted stage POST, inert return, query diagnostics, wrong endpoint and staff denial PASS');
  // CFG05-E1 owner-only lifecycle panel; intercepted API, no provider or live route.
  await p.goto(f.origin+'/_qa-owner.html');
  const productionId='abca0000-0000-4000-8000-000000000001';
  let prod={orderId:productionId,tradeNo:'CP0123456789ABCDEF',total:880,payment:'Credit',revision:2,closure:'open',paymentState:'matched_evidence_candidate',reconcileState:'matched_candidate',workState:'held',evidenceCount:2,received:0,canPersistPayment:false,manufacturingReleased:false,acceptNewPayments:false,designHash:'a'.repeat(64),manifestHash:'b'.repeat(64)},lostReview=true,reviewIds=[];
  await p.route('**/api/checkout?action=candidate-*',async route=>{
   const req=route.request(),op=new URL(req.url()).searchParams.get('action'),b=req.postDataJSON();
   assert.equal(req.headers().authorization,'Bearer synthetic-production-owner');assert.equal(b.id,productionId);
   if(op==='candidate-apply'){
    reviewIds.push(b.event.eventId);assert.equal(b.event.expected,2);assert.equal(b.event.kind,'review');
    prod={...prod,revision:3,workState:'reviewed_preview'};
    if(lostReview){lostReview=false;return route.fulfill({status:503,json:{error:'ledger_unavailable'}});}
   }
   if(op==='candidate-work')return route.fulfill({status:200,json:{revision:3,workState:'reviewed_preview',manufacturingReleased:false,packetHash:'c'.repeat(64),packet:{kind:'CAT-PAY-WORK-PREVIEW',sourceOrderId:productionId,designHash:prod.designHash,manifestHash:prod.manifestHash,manufacturingReleased:false}}});
   if(op==='candidate-query')prod={...prod,revision:4,paymentState:'exception',reconcileState:'conflict',workState:'held'};
   return route.fulfill({status:200,json:prod});
  });
  await p.evaluate(async()=>{const {mountProductionCandidateStudio}=await import('/cat-pay-production-studio.mjs');window.prodSession={token:'synthetic-production-owner',role:'owner',epoch:1,view:'payment'};window.prodPanel=mountProductionCandidateStudio({host:document.getElementById('owner'),getSession:()=>window.prodSession});await window.prodPanel.open();});
  await p.getByLabel('訂單 ID',{exact:true}).fill(productionId);
  await p.getByRole('button',{name:'讀取訂單',exact:true}).click();
  await p.getByText('雙來源證據一致（僅診斷）',{exact:true}).waitFor();
  await viewportShots('CFG05-E1-owner');
  await p.getByRole('button',{name:'確認設計與材料審核',exact:true}).click();await p.getByText(/保留原請求 ID/).waitFor();
  await p.getByRole('button',{name:'以原審核請求重試',exact:true}).click();await p.getByRole('button',{name:'讀取製作預覽',exact:true}).waitFor();
  assert.equal(reviewIds.length,2);assert.equal(reviewIds[0],reviewIds[1]);
  await p.getByRole('button',{name:'讀取製作預覽',exact:true}).click();await p.getByText('製作資料預覽（未放行）',{exact:true}).waitFor();
  await p.getByRole('button',{name:'查詢交易證據',exact:true}).click();await p.getByText('對帳異常，維持暫停',{exact:true}).waitFor();assert.equal(await p.getByText('製作資料預覽（未放行）',{exact:true}).count(),0);
  await p.evaluate(async()=>{window.prodSession.role='staff';window.prodSession.epoch++;window.prodPanel.reset();await window.prodPanel.open();});assert.equal(await p.locator('#owner button').count(),0);
  console.log('CFG05-E1 browser: same-event retry, revision preview, conflict removal, staff denial PASS');
  // CFG05-E2B actual candidate checkout page; isolated intercepted customer API.
  const candidateOrders=new Map(),candidateReview='abca0000-0000-4000-8000-000000000002',candidateBinding='d'.repeat(64);
  let candidateCreates=0,lostCandidate=true,accountBinding=candidateBinding;
  await p.route('**/api/checkout?action=candidate-*-*',async route=>{
   const req=route.request(),parts=new URL(req.url()).searchParams.get('action').split('-'),role=parts[1],op=parts[2],b=req.postDataJSON();
   const flags={testOnly:true,externalPayments:false,manufacturingReleased:false};
   if(op==='session')return route.fulfill({json:{...flags,role:'member',binding:accountBinding}});
   if(role==='member'&&req.headers()['x-cat-candidate-binding']!==accountBinding)return route.fulfill({status:409,json:{error:'request_conflict'}});
   if(op==='quote')return route.fulfill({json:{...flags,reviewId:candidateReview,policyVersion:'cfg-production-1',paletteVersion:b.paletteVersion,quantity:b.quantity,payment:b.payment,unit:800,subtotal:800*b.quantity,shipping:b.quantity>=2?0:80,total:800*b.quantity+(b.quantity>=2?0:80),leadDaysMin:7,leadDaysMax:14,atmExpiryDays:3,paymentMethods:['Credit','ATM'],maxQuantity:5}});
   if(op==='create'){
    candidateCreates++;const i=b.input;assert.equal(b.reviewId,candidateReview);assert.equal(i.recipient.email,'customer@example.invalid');assert.equal(i.quantity,2);
    const v={...flags,id:i.requestId,mode:'production-candidate',total:1600,quantity:2,payment:i.payment,revision:0,paymentState:'pending',pricing:{version:i.policyVersion,unit:800,subtotal:1600,shipping:0,total:1600,currency:'TWD'}};
    candidateOrders.set(v.id,{role,token:i.accessToken,binding:accountBinding,v});
    if(lostCandidate){lostCandidate=false;return route.fulfill({status:503,json:{error:'ledger_unavailable'}});}
    return route.fulfill({json:v});
   }
   if(op==='list')return route.fulfill({json:{...flags,items:[...candidateOrders.values()].filter(x=>x.role==='member'&&x.binding===accountBinding).map(x=>x.v)}});
   const x=candidateOrders.get(b.id);if(!x)return route.fulfill({status:404,json:{error:'not_found'}});
   if(op==='claim'&&role==='member'&&x.role==='guest'&&x.token===b.accessToken){x.role='member';x.binding=accountBinding;x.token=null;return route.fulfill({json:x.v});}
   if(op==='detail'&&x.role===role&&(role==='member'?x.binding===accountBinding:x.token===b.accessToken))return route.fulfill({json:x.v});
   return route.fulfill({status:404,json:{error:'not_found'}});
  });
  await p.evaluate(s=>sessionStorage.setItem('cat-pay-production-snapshot-v1',JSON.stringify({...s,txContext:{paletteVersion:s.txContext.paletteVersion}})),snap);
  await p.goto(f.origin+'/checkout-candidate.html');await p.getByRole('button',{name:'訪客訂製／查詢',exact:true}).click();
  await p.locator('#checkout:not([hidden])').waitFor();await p.locator('#qty').selectOption('2');await p.getByRole('button',{name:'取得伺服器報價',exact:true}).click();await p.getByText('已取得伺服器報價，請核對。',{exact:true}).waitFor();assert.equal(await p.locator('#total').textContent(),'NT$ 1,600');await viewportShots('CFG05-E2B-customer');
  await p.locator('#confirm').check();await p.getByRole('button',{name:'建立隔離測試訂單',exact:true}).click();await p.getByText(/操作尚未確認/).waitFor();assert.equal(candidateCreates,1);
  await p.reload();await p.getByRole('button',{name:'恢復原訂單',exact:true}).click();await p.getByText('已讀取訂單診斷。',{exact:true}).waitFor();assert.equal(candidateCreates,1);
  const pendingCandidate=await p.evaluate(()=>JSON.parse(sessionStorage.getItem('cat-pay-production-pending-v1')));assert.equal(pendingCandidate.status,'complete');assert.equal(await p.locator('#capability').inputValue(),pendingCandidate.token);assert(!Object.hasOwn(pendingCandidate,'body'));
  await p.getByRole('button',{name:'已保存原訂單，清除本頁暫存',exact:true}).click();await p.getByRole('button',{name:'會員訂製／查詢',exact:true}).click();
  await p.locator('#lookup-id').fill(pendingCandidate.id);await p.locator('#lookup-token').fill(pendingCandidate.token);await p.getByRole('button',{name:'將訪客訂單加入此會員',exact:true}).click();await p.getByText('已加入此會員；原訪客憑證失效。',{exact:true}).waitFor();
  await p.getByRole('button',{name:'我的會員訂單',exact:true}).click();await p.getByText('已讀取會員訂單。',{exact:true}).waitFor();
  console.log('CFG05-E2B browser: quote, lost response recovery, guest capability, member claim/list, no provider POST PASS');
  // B4/B5 independent live UI candidate; all responses intercepted, provider traffic forbidden.
  const liveOrders=new Map(),liveBinding='e'.repeat(64);let liveCreates=0;
  await p.route('**/api/checkout?action=guest-*',async route=>{
   const op=new URL(route.request().url()).searchParams.get('action'),b=route.request().postDataJSON();
   if(op==='guest-quote')return route.fulfill({json:{approvalId:candidateReview,policyVersion:'cfg-production-1',paletteVersion:b.paletteVersion,quantity:b.quantity,payment:b.payment,unit:800,subtotal:800*b.quantity,shipping:80,total:800*b.quantity+80,leadDaysMin:7,leadDaysMax:14}});
   if(op==='guest-create'){liveCreates++;const i=b.input;assert.equal(i.recipient.email,'live-test@example.invalid');const v={id:i.requestId,mode:'production',total:880,quantity:1,payment:i.payment,revision:0,pricing:{version:i.policyVersion,unit:800,subtotal:800,shipping:80,total:880,currency:'TWD'},authorized:0,captured:0,atmReceived:0,refunded:0,authorizationVoided:0,balance:0,conflict:false,refundRequested:false,bankPayoutVerified:false,manufacturingReleased:false};liveOrders.set(v.id,v);return route.fulfill({status:503,json:{error:'ledger_unavailable'}});}
   if(op==='guest-detail'&&liveOrders.has(b.id))return route.fulfill({json:liveOrders.get(b.id)});
   return route.fulfill({status:503,json:{error:'checkout_disabled'}});
  });
  await p.evaluate(s=>sessionStorage.setItem('cat-pay-live-snapshot-v1',JSON.stringify(s)),snap);
  await p.goto(f.origin+'/checkout-live.html');await p.getByRole('button',{name:'訪客訂製／查詢',exact:true}).click();
  await p.getByRole('button',{name:'取得伺服器報價',exact:true}).click();await p.locator('#recipient:not([hidden])').waitFor();
  await p.locator('#recipient-name').fill('合成測試');await p.locator('#recipient-phone').fill('0900000000');await p.locator('#recipient-email').fill('live-test@example.invalid');await p.locator('#recipient-address').fill('合成地址');
  await p.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='cat-pay-live-recovery-v1')throw new DOMException('synthetic quota','QuotaExceededError');return original.call(this,k,v);};window.restoreStorage=()=>{Storage.prototype.setItem=original;};});
  await p.locator('#confirm').check();await p.getByRole('button',{name:'建立訂單',exact:true}).click();
  await p.getByText('尚未建立訂單，請重新取得報價。',{exact:true}).waitFor();
  assert.equal(liveCreates,0);assert.equal(await p.evaluate(()=>sessionStorage.getItem('cat-pay-live-recovery-v1')),null);
  await p.evaluate(()=>window.restoreStorage());
  await p.getByRole('button',{name:'取得伺服器報價',exact:true}).click();await p.locator('#recipient:not([hidden])').waitFor();
  await p.locator('#recipient-name').fill('合成測試');await p.locator('#recipient-phone').fill('0900000000');await p.locator('#recipient-email').fill('live-test@example.invalid');await p.locator('#recipient-address').fill('合成地址');
  await p.locator('#confirm').check();await p.getByRole('button',{name:'建立訂單',exact:true}).click();await p.getByText(/操作尚未確認/).waitFor();
  const lp=await p.evaluate(()=>sessionStorage.getItem('cat-pay-live-recovery-v1'));assert(!lp.includes('live-test@example.invalid')&&!lp.includes('合成地址'));assert.equal(liveCreates,1);
  await p.reload();await p.getByRole('button',{name:'恢復原訂單',exact:true}).click();await p.getByText('已讀取訂單。',{exact:true}).waitFor();assert.equal(liveCreates,1);
  const lv=[...liveOrders.values()][0];let validPreview=false,recipientRequested=false,releaseRecipient;
  await p.goto(f.origin+'/_qa-owner.html');
  await p.route('**/api/checkout?action=owner-*',async route=>{const op=new URL(route.request().url()).searchParams.get('action');assert.equal(route.request().headers().authorization,'Bearer synthetic-live-owner');if(op==='owner-recipient'){recipientRequested=true;await new Promise(resolve=>{releaseRecipient=resolve;});return route.fulfill({json:{name:'SYNTHETIC_PRIVATE_NAME',phone:'0900000000',email:'private@example.invalid',address:'synthetic'}});}if(op==='owner-list')return route.fulfill({json:{items:[lv],nextCursor:null}});if(op==='owner-order')return route.fulfill({json:{order:lv,tradeNo:'CL0123456789ABCDEF',work:{packetHash:'a'.repeat(64),packet:{kind:'CAT-PAY-WORK-PREVIEW',sourceOrderId:lv.id,hardware:'clip',quantity:1,design:validPreview?snap.design:{},render:validPreview?snap.render:undefined,materials:{left:[],right:[]},manufacturingReleased:false}},review:null,evidence:[],queries:[],recipientAvailable:true,manufacturingReleased:false}});return route.fulfill({status:403,json:{error:'forbidden'}});});
  await p.evaluate(async()=>{const {mountLiveStudio}=await import('/cat-pay-live-studio.mjs');window.liveSession={token:'synthetic-live-owner',role:'owner',epoch:1,view:'payment'};window.livePanel=mountLiveStudio({host:document.getElementById('owner'),getSession:()=>window.liveSession});await window.livePanel.open();});
  await p.getByRole('button',{name:'讀取訂單列表',exact:true}).click();await p.getByRole('button',{name:lv.id+' · NT$ 880',exact:true}).click();await p.getByText('顏料與設計資料',{exact:true}).waitFor();
  assert.equal(await p.getByText('原始預覽不可用，請核對設計資料。',{exact:true}).count(),1);
  validPreview=true;
  await p.getByRole('button',{name:lv.id+' · NT$ 880',exact:true}).click();
  const liveOrderArt=p.getByRole('img',{name:'原始設計雙耳預覽',exact:true});
  await liveOrderArt.waitFor({timeout:20000});
  await liveOrderArt.evaluate(img=>img.decode());
  assert.equal(await liveOrderArt.evaluate(img=>img.naturalWidth),1024);
  assert.equal(await liveOrderArt.evaluate(img=>img.naturalHeight),512);
  assert.equal(await p.locator('#owner iframe').count(),0);
  await p.evaluate(()=>Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'}));
  p.once('dialog',dialog=>dialog.accept());
  await p.getByRole('button',{name:'查看客服用收件資訊',exact:true}).click();
  for(let i=0;i<100&&!recipientRequested;i++)await new Promise(resolve=>setTimeout(resolve,50));
  assert.equal(recipientRequested,true);
  await p.evaluate(()=>{Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});document.dispatchEvent(new Event('visibilitychange'));Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});document.dispatchEvent(new Event('visibilitychange'));});
  releaseRecipient();
  await p.getByRole('button',{name:'查看客服用收件資訊',exact:true}).waitFor();
  for(let i=0;i<100&&await p.getByRole('button',{name:'查看客服用收件資訊',exact:true}).isDisabled();i++)await new Promise(resolve=>setTimeout(resolve,50));
  assert.equal(await p.getByRole('button',{name:'查看客服用收件資訊',exact:true}).isDisabled(),false);
  assert.equal(await p.getByText('SYNTHETIC_PRIVATE_NAME',{exact:true}).count(),0);
  await p.evaluate(()=>delete document.visibilityState);
  const previewUrl=await liveOrderArt.getAttribute('src');
  await p.evaluate(()=>window.livePanel.reset());
  assert.equal(await p.locator('#owner img').count(),0);
  assert.equal(await p.evaluate(async url=>{try{await fetch(url);return false;}catch{return true;}},previewUrl),true);
  await p.evaluate(async()=>{window.liveSession.role='staff';window.liveSession.epoch++;window.livePanel.reset();await window.livePanel.open();});assert.equal(await p.locator('#owner button').count(),0);
  console.log('CFG06-B4/B5 live candidate recovery without PII storage, no duplicate create, owner list/detail/staff denial PASS');
  assert.equal(f.orders.size,1);assert.equal(f.createCount(),createAttempts);assert.deepEqual(errors,[]);assert(!blocked.some(x=>/ecpay|supabase/i.test(x)));
  console.log('Hosted UI loopback TLS '+engine+': real editor + 4 steps + ambiguous response recovery + cross-account + owner review PASS');
 }finally{await writeFile(dir+'/manifest.json',JSON.stringify({manifest,errors,blocked,requests},null,2));console.log('TLS fixture request diagnostics: '+JSON.stringify(requests));await browser.close();server.closeAllConnections();await new Promise(ok=>server.close(ok));await rm(tlsDir,{recursive:true,force:true});}
});

// PAY-STAGE-NAV-01: use the actual HTTPS Studio shell, not the isolated panel fixture.
async function checkStageNavigation(browser,origin){
 const context=await browser.newContext({viewport:{width:390,height:844},ignoreHTTPSErrors:true});
 const page=await context.newPage(),errors=[],unexpected=[],production=[];
 page.on('pageerror',err=>errors.push(err.message));
 page.setDefaultTimeout(10000);
 let role='owner',imports=0,release;
 const firstImport=new Promise(resolve=>{release=resolve});
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());
  if(['data:','blob:'].includes(u.protocol))return route.continue();
  if(u.origin!==origin){unexpected.push('external');return route.abort()}
  if(u.pathname==='/cat-pay-official-stage-studio.mjs'){
   imports++;
   if(imports===1)await firstImport;
   if(imports===2)return route.fulfill({status:503,contentType:'text/javascript',body:''});
  }
  if(u.pathname==='/api/studio'){
   const action=u.searchParams.get('action');
   if(action==='login')return route.fulfill({json:{role,accessToken:'synthetic-nav-'+role}});
   if(action==='logout')return route.fulfill({json:{}});
   production.push(action);
   if(action==='orders')return route.fulfill({json:{orders:[],next:null}});
   if(['work','rules-history','presets-admin'].includes(action))return route.fulfill({status:503,json:{error:'fixture_unavailable'}});
  }
  if(u.pathname.startsWith('/api/')){unexpected.push(u.pathname);return route.abort()}
  return route.continue();
 });
 const host=page.locator('#studioPayCenter'),nav=page.locator('#studioNav');
 const payment=nav.locator('button[data-studio-view="payment"]');
 const login=async()=>{
  await page.fill('#email','nav@example.invalid');
  await page.fill('#password','synthetic-nav');
  await page.click('#loginForm button[type=submit]');
 };
 const visit=async query=>{await page.goto(origin+'/studio.html'+query);await login()};
 const idle=()=>page.locator('#studioNav[aria-busy="false"]:visible').waitFor();
 const ready=async()=>{
  await host.getByText('建立信用卡測試單',{exact:true}).waitFor();
  await idle();
  assert.equal(await payment.getAttribute('aria-pressed'),'true');
  assert.equal(await host.locator('h2').count(),1);
  assert.match(await host.innerText(),/NT\$880/);
  assert.match(await host.innerText(),/測試請求 ID/);
  assert.ok(await host.getByText('讀取測試單',{exact:true}).isVisible());
 };
 try{
  // NAV-01..04: no orders dependency, no work/rules/presets dependency, rapid taps while loading.
  await visit('?pay-stage=1');
  await host.getByRole('status').waitFor();
  assert.match(await host.innerText(),/正在載入/);
  assert.ok(await payment.isDisabled());
  await payment.evaluate(button=>{button.click();button.click()});
  release();
  await ready();
  assert.equal(imports,1);
  assert.deepEqual(production,[]);
  // NAV-05..06: a failed import must be recoverable, including engines caching failures.
  await visit('?pay-stage=1');
  const retry=host.getByRole('button',{name:'重新載入測試中心'});
  await retry.waitFor();
  assert.match(await host.innerText(),/測試中心載入失敗/);
  await retry.click();
  await ready();
  assert.equal(imports,3);
  assert.deepEqual(production,[]);
  // The legacy view can still be opened explicitly. A work/config outage must not trap the Owner there.
  await nav.locator('button[data-studio-view="production"]').click();
  await idle();
  assert.deepEqual(production,['orders','work','rules-history','presets-admin']);
  await payment.click();
  await ready();
  // NAV-10: a logged-out Owner must leave no controls for the next session.
  await page.click('#logout');
  await page.locator('#login:visible').waitFor();
  assert.equal(await host.locator('button').count(),0);
  role='staff';
  await login();
  await idle();
  assert.ok(await payment.isHidden());
  assert.ok(await host.isHidden());
  assert.equal(await host.locator('button').count(),0);
  // NAV-07..09: default Owner route and non-exact Stage URLs stay on production.
  role='owner';
  for(const query of ['', '?pay-stage=1&extra=1','?pay-stage=0']){
   await visit(query);
   await idle();
   assert.equal(await page.locator('body').getAttribute('data-studio-view'),'production');
   assert.ok(await payment.isHidden());
   assert.ok(await host.isHidden());
  }
  // NAV-11..12: no Stage API, checkout, outbound requests or uncaught page errors.
  assert.ok(production.includes('orders'));
  assert.equal(imports,3);
  assert.deepEqual(unexpected,[]);
  assert.deepEqual(errors,[]);
  console.log('PAY-STAGE-NAV-01 NAV-01..12',engine,'PASS');
 }finally{release();await context.close()}
}
