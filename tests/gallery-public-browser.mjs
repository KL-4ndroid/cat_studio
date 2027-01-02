import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import sharp from 'sharp';
import {createServer} from 'node:http';
const {chromium,webkit}=createRequire(import.meta.url)(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const engine=process.env.CAT_BROWSER||'chromium',browser=await(engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{headless:true}:{headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
const webp=await sharp({create:{width:1024,height:512,channels:3,background:'#f5f1e8'}}).webp().toBuffer();
const items=Array.from({length:25},(_,i)=>{const publicId='e81c0231-156a-4b29-baa2-'+String(100000000000+i);return {publicId,title:i===0?'<img src=x onerror=alert(1)>':'作品 '+i,displayName:'匿名創作者',featured:i%3===0,publishedAt:'2026-01-02T03:04:05.123456+00:00',designImage:'/api/gallery?action=design-image&id='+publicId+'&revision=1',remixAllowed:false};});
async function imageReady(p,selector){const end=Date.now()+15000;while(Date.now()<end){if(await p.locator(selector).evaluate(e=>e.complete&&e.naturalWidth===1024))return;await new Promise(r=>setTimeout(r,50));}throw Error('image did not decode: '+selector);}
await fs.mkdir('gallery-ui-results',{recursive:true});
try{
 for(const width of [320,375,390,430,768,1280]){
 const ctx=await browser.newContext({viewport:{width,height:844},isMobile:width<700,hasTouch:width<700}),p=await ctx.newPage(),calls=[],errors=[];let enabled=true,withdrawn=false,empty=false,weak=false;let blockedBoot=null;
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/api/gallery?**',async route=>{const u=new URL(route.request().url()),actual=u.searchParams.get('action'),boot=actual==='bootstrap',action=boot?(u.searchParams.has('id')?'detail':'list'):actual;calls.push(actual);
 const caps={publicRead:enabled,management:true,remix:false};const result=v=>route.fulfill({json:boot?{capabilities:caps,result:v}:v});
 const headers=await route.request().allHeaders();assert.equal(headers.authorization,undefined);assert.equal(headers['x-gallery-management'],undefined);
 if(boot&&!enabled)return result(null);
 if(action==='capabilities')throw Error('sequential capabilities request');
 if(boot&&blockedBoot)await blockedBoot;
 if(action==='list'){assert.equal(route.request().method(),'GET');if(weak)return route.fulfill({status:503,json:{error:'unavailable'}});if(empty)return result({items:[],next:null});const f=u.searchParams.get('filter'),pool=items.filter(x=>!(withdrawn&&x===items[0])&&(f!=='featured'||x.featured)),before=u.searchParams.get('beforeId'),start=before?pool.findIndex(x=>x.publicId===before)+1:0;const page=pool.slice(start,start+12),last=page.at(-1);return result({items:page,next:start+12<pool.length?{publicId:last.publicId,publishedAt:last.publishedAt}:null});}
 if(action==='detail'){if(withdrawn)return boot?result(null):route.fulfill({status:404,json:{error:'not_found'}});return result({...items[0],story:'第一行\n第二行'});}
 if(action==='design-image'){if(withdrawn||u.searchParams.get('id')===items[1].publicId)return route.fulfill({status:404,json:{error:'not_found'}});return route.fulfill({body:webp,contentType:'image/webp'});}
 throw Error('unexpected '+action);});
 let releaseBoot;blockedBoot=new Promise(resolve=>releaseBoot=resolve);
 await p.goto('http://127.0.0.1:8765/gallery.html',{waitUntil:'domcontentloaded'});await p.locator('#cgLoading').waitFor({state:'visible'});assert.equal(await p.locator('#cgGrid .work').count(),0);releaseBoot();blockedBoot=null;
 await p.locator('#cgGrid .work').first().waitFor({state:'visible'});assert.equal(calls.filter(a=>a==='bootstrap').length,1);assert.equal(calls.filter(a=>a==='capabilities'||a==='list').length,0);assert(await p.locator('#cgLoading').isHidden());assert.equal(await p.locator('#cgGrid .work').count(),12);assert.equal(await p.locator('#cgGrid .work h2').first().textContent(),items[0].title);assert.equal(await p.locator('#cgGrid .work h2 img').count(),0);assert.equal(await p.locator('#cgGrid img[loading=lazy]').count(),12-(width<=700?2:3));assert.equal(await p.locator('#cgGrid img[loading=eager]').count(),width<=700?2:3);assert.equal(await p.locator('#cgGrid img[fetchpriority=high]').count(),1);await imageReady(p,'#cgGrid .work:first-child img');await p.locator('#cgGrid .work').nth(1).locator('.image-unavailable').waitFor({state:'visible'});
 assert.equal(await p.evaluate(()=>getComputedStyle(document.getElementById('cgGrid')).gridTemplateColumns.split(' ').length),width<=760?1:3);assert.equal(await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0);
 const visual=await p.locator('#cgGrid .work').first().evaluate(e=>{const art=e.querySelector('.art'),img=e.querySelector('img'),r=art.getBoundingClientRect();return {bg:getComputedStyle(e).backgroundColor,radius:parseFloat(getComputedStyle(e).borderRadius),ratio:r.width/r.height,fit:getComputedStyle(img).objectFit,imageBg:getComputedStyle(art).backgroundColor};});
 assert.equal(visual.bg,'rgba(0, 0, 0, 0)');assert.equal(visual.radius,0);assert(Math.abs(visual.ratio-2)<.02);assert.equal(visual.fit,'contain');assert.equal(visual.imageBg,'rgb(239, 221, 208)');
 // The unified plum palette applies to the selected filter, including after a switch.
 const checkFilter=async id=>{
   const pressed=p.locator('.filters button[aria-pressed=true]');
   assert.equal(await pressed.count(),1);
   assert.deepEqual(await pressed.evaluate(e=>[e.id,getComputedStyle(e).backgroundColor,getComputedStyle(e).color]),
     [id,'rgb(92, 53, 64)','rgb(253, 248, 242)']);
 };
 await checkFilter('cgAll');
 assert(await p.locator('.filters button').evaluateAll(bs=>bs.every(b=>b.getBoundingClientRect().height>=44)));
 await p.screenshot({path:'gallery-ui-results/'+engine+'-'+width+'-feed.png'});
 await p.locator('#cgMore').click();await p.locator('#cgGrid .work').nth(23).waitFor({state:'visible'});await p.locator('#cgMore').click();await p.locator('#cgGrid .work').nth(24).waitFor({state:'visible'});assert.equal(await p.locator('#cgGrid .work').count(),25);
 await p.locator('#cgFeatured').click();await p.locator('#cgGrid .work').first().waitFor({state:'visible'});assert.equal(await p.locator('#cgGrid .work').count(),9);await checkFilter('cgFeatured');await p.locator('#cgAll').click();await p.locator('#cgGrid .work').nth(11).waitFor({state:'visible'});await p.locator('#cgGrid .work').first().click();await p.locator('#cgDetail').waitFor({state:'visible'});assert.equal(await p.locator('#cgStory').textContent(),'第一行\n第二行');await imageReady(p,'#cgImage');assert.equal(await p.locator('#cgTitle img').count(),0);assert.equal(await p.locator('#cgDetail').evaluate(e=>getComputedStyle(e).backgroundColor),'rgba(0, 0, 0, 0)');assert(await p.locator('.detail-actions a,.detail-actions button').evaluateAll(bs=>bs.every(b=>b.getBoundingClientRect().height>=44)));assert.equal(await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0);await p.screenshot({path:'gallery-ui-results/'+engine+'-'+width+'-detail.png'});
 withdrawn=true;await p.reload();await p.locator('#cgStatus').filter({hasText:'未公開或已撤回'}).waitFor({state:'visible'});assert.equal(await p.locator('#cgDetail').isVisible(),false);assert.equal(await p.locator('#cgStory').textContent(),'');
 if(width===390){weak=true;await p.goto('http://127.0.0.1:8765/gallery.html');await p.locator('#cgRetry').waitFor({state:'visible'});weak=false;empty=true;await p.locator('#cgRetry').click();await p.locator('#cgStatus').filter({hasText:'目前還沒有公開作品'}).waitFor({state:'visible'});assert.equal(await p.locator('#cgGrid .work').count(),0);empty=false;console.log('PASS public gallery '+engine+' weak network retry and empty state');}

 enabled=false;const count=calls.filter(x=>x==='list'||x==='detail'||x==='design-image').length;await p.goto('http://127.0.0.1:8765/gallery.html');await p.locator('#cgStatus').filter({hasText:'尚未開放'}).waitFor({state:'visible'});assert.equal(calls.filter(x=>x==='list'||x==='detail'||x==='design-image').length,count);assert.equal(await p.locator('#cgGrid .work').count(),0);assert.deepEqual(errors,[]);console.log('PASS public gallery '+engine+' '+width+' layout, pagination, filter, literal story, withdrawal and flag off');await ctx.close();
 }
 const files=new Map();
 for(const name of ['gallery.html','cat-gallery-public.mjs','cat-gallery-public.css','cat-gallery-remix-client.mjs','cat-clay.css'])files.set('/'+name,await fs.readFile(name));
 const protectedCalls=[];let maxBatch=4,denyBatch=false;
 const server=createServer((req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1');
  if(u.pathname==='/auth-fixture'){res.writeHead(200,{'Set-Cookie':'preview_access_fixture=allowed; Path=/; HttpOnly; SameSite=Lax','Content-Type':'application/json'});return res.end('{}');}
  if(u.pathname==='/api/gallery'){
   const a=u.searchParams.get('action'),allowed=(req.headers.cookie||'').includes('preview_access_fixture=allowed');
   protectedCalls.push({a,allowed,authorization:!!req.headers.authorization,management:!!req.headers['x-gallery-management']});
   if(!allowed){res.writeHead(401,{'Content-Type':'application/json'});return res.end('{"error":"preview_auth_required"}');}
   if(a==='bootstrap'){res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({capabilities:{publicRead:true,management:true,remix:false,imageBatch:true},result:{items:items.slice(0,12),next:null}}));}
   if(a==='image-batch'){
    const targets=u.searchParams.get('targets').split(',');assert(targets.length<=maxBatch&&targets.length>=1);if(denyBatch){res.writeHead(429,{'Content-Type':'application/json','Retry-After':'60'});return res.end('{"error":"rate_limited"}');}protectedCalls.at(-1).targets=targets;
    res.writeHead(200,{'Content-Type':'application/json'});return res.end(JSON.stringify({items:targets.map(t=>{const [publicId,revision]=t.split(':');return {publicId,revision:Number(revision),status:'ok',mime:'image/webp',data:webp.toString('base64')};})}));
   }
   if(a==='design-image'){res.writeHead(200,{'Content-Type':'image/webp'});return res.end(webp);}
   res.writeHead(404);return res.end();
  }
  const bytes=files.get(u.pathname);if(!bytes){res.writeHead(404);return res.end();}
  res.writeHead(200,{'Content-Type':u.pathname.endsWith('.mjs')?'text/javascript':u.pathname.endsWith('.css')?'text/css':'text/html'});res.end(bytes);
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const protectedCtx=await browser.newContext({viewport:{width:390,height:844}});
 try{
  const p=await protectedCtx.newPage();await p.goto('http://127.0.0.1:'+server.address().port+'/gallery.html');
  await p.locator('#cgStatus').filter({hasText:'目前無法連線至藝廊'}).waitFor({state:'visible'});assert.equal(await p.locator('#cgGrid .work').count(),0);
  await p.evaluate(()=>fetch('/auth-fixture',{credentials:'same-origin'}).then(r=>r.json()));
  await p.locator('#cgRetry').click();await p.locator('#cgGrid .work').first().waitFor({state:'visible'});await imageReady(p,'#cgGrid .work:first-child img');
  assert.deepEqual(protectedCalls.filter(x=>x.a==='bootstrap').map(x=>x.allowed),[false,true]);assert(protectedCalls.some(x=>x.a==='image-batch'&&x.allowed));assert.equal(protectedCalls.filter(x=>x.a==='design-image').length,0);assert(protectedCalls.filter(x=>x.a==='image-batch').every(x=>x.targets.length<=4));assert(await p.locator('#cgGrid .work').first().locator('img').evaluate(e=>e.src.startsWith('blob:')));assert(protectedCalls.every(x=>!x.authorization&&!x.management));
  const policy=await p.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');assert.match(policy,/img-src 'self' blob:;/);assert.match(policy,/script-src 'self';/);assert.match(policy,/connect-src 'self';/);
  maxBatch=6;await p.setViewportSize({width:1280,height:900});await p.reload();await imageReady(p,'#cgGrid .work:first-child img');assert(protectedCalls.some(x=>x.a==='image-batch'&&x.targets?.length>=1));
  denyBatch=true;await p.reload();await p.locator('#cgGrid .work:first-child .image-unavailable').waitFor({state:'visible'});assert.equal(protectedCalls.filter(x=>x.a==='design-image').length,0);
  console.log('PASS '+engine+' actual loopback protected cookie denial/retry/bootstrap, viewport batch, 429 no fanout, no Studio credentials');
 }finally{await protectedCtx.close();await new Promise(resolve=>server.close(resolve));}
}finally{await browser.close();}
