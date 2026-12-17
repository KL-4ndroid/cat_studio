// Public release smoke: only read actual deployed assets/API; all changes are synthetic local browser state.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url),{chromium}=require(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const origin='https://catstudio-ivory.vercel.app',url=origin+'/',dir='mvp-06-results';
await fs.mkdir(dir,{recursive:true});
const hash=x=>createHash('sha256').update(x).digest('hex'),expected=hash(await fs.readFile('index.html'));
let verified=false;
for(let i=0;i<15;i++){
 try{const res=await fetch(url,{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});if(res.ok&&hash(Buffer.from(await res.arrayBuffer()))===expected){verified=true;break}}catch{}
 if(i<14)await new Promise(r=>setTimeout(r,8000));
}
assert(verified,'deployed HTML does not match this checkout; do not certify a different deployment');
console.log('PASS deployed index exact SHA256 '+expected);
 // Account capability discovery is public/read-only; no session or credentials.
 const accountURL=origin+'/api/account?action=';
 const capsResponse=await fetch(accountURL+'capabilities',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
 assert.equal(capsResponse.status,200);assert.match(capsResponse.headers.get('cache-control')||'',/no-store/i);assert.equal(capsResponse.headers.get('set-cookie'),null);
 const accountCaps=await capsResponse.json();assert.equal(typeof accountCaps.enabled,'boolean');assert.equal(typeof accountCaps.signup,'boolean');assert.equal(typeof accountCaps.claim,'boolean');
 if(accountCaps.enabled&&accountCaps.private===true){
  const read=async(action,body={},source=origin)=>fetch(accountURL+action,{method:'POST',headers:{Origin:source,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
  const guest=await read('session-mode');assert.equal(guest.status,200);assert.deepEqual(await guest.json(),{mode:'guest'});assert.match(guest.headers.get('cache-control')||'',/no-store/i);assert.equal(guest.headers.get('set-cookie'),null);
  const cross=await read('session-mode',{},'https://invalid.example');assert.equal(cross.status,403);
  for(const action of ['list-account','save-private','submit-member','withdraw-member']){
   const denied=await read(action);assert.equal(denied.status,401,action+' must deny anonymous access');assert.equal(denied.headers.get('set-cookie'),null);
  }
  if(accountCaps.claim){const denied=await read('claim',{code:'invalid',requestId:'c55566b0-6afd-45a0-a210-b00fb8206a90'});assert.equal(denied.status,401);assert.equal(denied.headers.get('set-cookie'),null);}
 }
 console.log('PASS hosted Account capabilities and anonymous boundary '+JSON.stringify(accountCaps));

const browser=await chromium.launch({executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim(),headless:true});
try{for(const pigment of [false,true])for(const [width,height,mobile] of [[390,844,true],[1280,900,false]]){
 const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,acceptDownloads:true,reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[],writes=[],external=[],three=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/cat-preview-3d.*\.js|cat6-preview\.glb/.test(r.url()))three.push(r.url())});
 await ctx.route('**/*',async r=>{const req=r.request(),u=new URL(req.url());
  if(!['GET','HEAD','OPTIONS'].includes(req.method())){
   // Only the empty, same-origin anonymous session probe is read-only. All
   // other non-read requests are still blocked and fail the regression.
   const h=await req.allHeaders();
   if(accountCaps.enabled&&accountCaps.private===true&&req.method()==='POST'&&u.href===accountURL+'session-mode'&&req.postData()==='{}'&&h.origin===origin&&!h.cookie&&!h.authorization&&!h['x-cat-account-context']){
    try{const probe=await r.fetch({maxRedirects:0,timeout:10000});
     assert.equal(probe.status(),200);assert.deepEqual(await probe.json(),{mode:'guest'});assert.match(probe.headers()['cache-control']||'',/no-store/i);assert.equal(probe.headers()['set-cookie'],undefined);
     return r.fulfill({response:probe});
    }catch(e){errors.push('anonymous session probe: '+e.message);return r.abort();}
   }
   writes.push(req.method()+' '+u.pathname+' '+u.search);return r.abort();
  }
  if(u.protocol==='http:'||u.protocol==='https:'){if(u.origin!==origin){external.push(u.origin);return r.abort()}}
  return r.continue();
 });
 try{
  const feedResponse=p.waitForResponse(r=>r.url()===origin+'/api/studio?action=calibrated-inspiration').then(r=>({r}),error=>({error}));
  const response=await p.goto(url+(pigment?'?utm_source=chatgpt.com':'?pigment=flat&utm_source=instagram'),{waitUntil:'domcontentloaded'});assert.equal(response.status(),200);assert.equal(hash(await response.body()),expected);
  await p.waitForFunction(()=>!document.getElementById('v42Editor').inert&&!!document.getElementById('cloud50Status'));
  await p.locator('#catB02Start').click();
  await p.locator('[data-tool=bucket][data-ready=true]').waitFor();assert.equal(await p.locator('#cloud50Submit').count(),0);assert.equal(await p.locator('html.cat-mvp').count(),1);
  const paletteFallback=await p.locator('.cloud50-bar').isVisible();
  const pick=p.locator('#drawPalette [data-draw-color]').nth(1);await pick.click();await p.locator('#drawTool [data-tool=brush]').click();
  await p.locator('#drawSvg').scrollIntoViewIfNeeded();const pts=await p.locator('#drawSvg').evaluate(s=>[[47,66],[60,66],[60,88]].map(([x,y])=>{const q=new DOMPoint(x*1.38,y*1.38+55).matrixTransform(s.getScreenCTM());return [q.x,q.y]}));
  await p.mouse.move(...pts[0]);await p.mouse.down();for(const pt of pts.slice(1))await p.mouse.move(...pt,{steps:8});await p.mouse.up();
  const pair=await p.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')));assert.equal(pair.left.drawing.length,1);
  const count=await p.locator('#drawSvg pattern[data-pigment-profile="npr-02.2"]').count();assert(pigment?count>0:count===0,'deployed pigment mode mismatch');const sw=p.locator('#nprEditorSwitch'),tools=p.locator('#lab46More');if(await tools.isVisible())await tools.click();assert.equal(await sw.getAttribute('aria-checked'),String(pigment));await sw.click();assert.equal((await p.locator('#drawSvg pattern[data-pigment-profile="npr-02.2"]').count())>0,!pigment);assert.deepEqual(await p.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair'))),pair);await sw.click();assert.equal(await sw.getAttribute('aria-checked'),String(pigment));if(await p.locator('#lab46Close').isVisible())await p.locator('#lab46Close').click();
  await p.screenshot({path:dir+'/'+width+(pigment?'-natural':'')+'-editor.png'});await p.locator('#v42DoneTop').click();await p.locator('.clay-naming > summary').click();await p.locator('#v42Name').fill('MVP release synthetic QA');await p.locator('.clay-appearance > summary').click();await p.locator('#v42Order').click();
  await p.locator('#catCheckoutSimulation').waitFor({state:'visible'});assert.equal(await p.locator('#catCheckoutDemo').count(),0);
  const backup=p.locator('#v42OrderPanel .cat-order-info details').first();assert.equal(await backup.evaluate(e=>e.open),false);await backup.locator('summary').click();
  const download=async id=>{const pending=p.waitForEvent('download');await p.locator(id).click();const f=await pending;return fs.readFile(await f.path())};
  const png=await download('#v42OrderImage');assert.equal(png.readUInt32BE(16),1040);assert.equal(png.readUInt32BE(20),640);
  const design=JSON.parse(await download('#v42OrderSpec'));assert.equal(design.format,'MILUBANBAN-CAT-DESIGN-V4');assert.deepEqual(design.left,pair.left);assert.deepEqual(design.right,pair.right);
  await p.screenshot({path:dir+'/'+width+(pigment?'-natural':'')+'-handoff.png'});
  await p.locator('.clay-craft-back').click();await p.locator('#v42EditAgain').click();if(await p.locator('#clayMobileMenu > summary').isVisible())await p.locator('#clayMobileMenu > summary').click();await p.locator('#catPhotoLink').click();const outcome=await feedResponse;if(outcome.error)throw outcome.error;const feed=outcome.r;assert.equal(feed.status(),200);const data=await feed.json();assert(Array.isArray(data.hiddenIds));await p.locator('#cat14Gallery .cat14-note').waitFor({state:'visible'});if(await p.locator('.cat14-more').isVisible())await p.locator('.cat14-more').click();assert.equal(await p.locator('.cat14-card:visible').count(),19-data.hiddenIds.length);for(const id of data.hiddenIds)assert.equal(await p.locator('[data-inspiration-id="'+id+'"]').count(),0);
  await p.locator('#v42DoneTop').click();await p.locator('#v42Order').click();
  // Read-only deployed smoke: open the actual local simulation in the same tab
  // after completing manual export and inspiration checks.
  await p.locator('#catCheckoutSimulation').click();await p.waitForURL(u=>u.pathname==='/checkout-demo.html'&&u.search==='');await p.locator('#art .pair img').nth(1).waitFor();
  assert.match(await p.locator('#design-code').textContent(),new RegExp(design.code));await p.locator('[data-next="1"]').click();await p.locator('#fill').click();await p.locator('[data-next="2"]').click();await p.locator('#confirm').check();await p.locator('#pay').click();await p.locator('[data-result="success"]').click();await p.getByRole('heading',{name:'模擬付款成功',exact:true}).waitFor();
  await p.screenshot({path:dir+'/'+width+(pigment?'-natural':'')+'-demo-result.png'});
  assert.deepEqual(errors,[]);assert.deepEqual(writes,[]);assert.deepEqual(three,[]);assert.equal(await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0);
  console.log('PASS hosted MVP '+width+(pigment?' NPR-02.2':' pure')+' palette='+ (paletteFallback?'reference fallback':'published')+' external origins blocked='+new Set(external).size);
 }finally{await ctx.close()}
}}finally{await browser.close()}
