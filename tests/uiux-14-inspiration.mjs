import fs from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url),{chromium}=require(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const root='http://127.0.0.1:8765/',dir='uiux-14-results';await fs.mkdir(dir,{recursive:true});
const manifest=JSON.parse(await fs.readFile('inspiration-assets/expected-manifest.json','utf8'));
const fileExists=async p=>fs.access(p).then(()=>true,()=>false);
const real=await fileExists('inspiration-assets/manifest.json');
if(real){assert.deepEqual(JSON.parse(await fs.readFile('inspiration-assets/manifest.json','utf8')),manifest);for(const p of manifest.photos){const bytes=await fs.readFile('inspiration-assets/'+p.file);assert.equal(bytes.length,p.bytes);assert.equal(createHash('sha256').update(bytes).digest('hex'),p.sha256);assert.equal(bytes.readUInt32BE(16),256);assert.equal(bytes.readUInt32BE(20),280);assert.equal(bytes[25],6)}}
const browser=await chromium.launch({executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim(),headless:true});
const report={format:'CAT-LAB-UIUX-14',sha:process.env.GITHUB_SHA,realPhotosVerified:real,results:[]};
async function run(name,fn){try{await fn();report.results.push({name,status:'pass'})}catch(e){report.results.push({name,status:'fail',message:String(e.stack||e)})}}
async function setup(width,height,mode,reducedMotion='no-preference',photoFeed=true){
 const ctx=await browser.newContext({viewport:{width,height},reducedMotion}),p=await ctx.newPage(),errors=[],requests=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push({url:r.url(),method:r.method()}));
 await p.route('**/api/studio?**',r=>{const action=new URL(r.request().url()).searchParams.get('action');if(action==='display-photo-catalog'&&photoFeed)return r.fulfill({json:{items:[],hiddenIds:[]}});if(action==='calibrated-inspiration')return r.fulfill({json:{paletteVersion:null,items:[],hiddenIds:[]}});return r.fulfill({status:503,json:{error:'isolated QA'}})});
 if(mode!=='real'){
  await p.route('**/inspiration-assets/manifest.json',r=>mode==='mock'?r.fulfill({json:manifest}):r.fulfill({status:404,body:'missing'}));
  await p.route('**/inspiration-assets/cat-*.png',r=>r.fulfill({contentType:'image/svg+xml',body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="280"><rect width="256" height="280" fill="#d9cfc2"/></svg>'}));
 }
 return {p,ctx,errors,requests};
}
async function boot(p,q){await p.goto(root+q);await p.waitForFunction(()=>!document.getElementById('v42Editor').inert&&!!document.getElementById('cloud50Status'))}
async function gallery(p){
 const home=p.locator('#catB02Start'),menu=p.locator('#clayMobileMenu > summary'),link=p.locator('#catPhotoLink');
 if(await home.isVisible())await home.click();
 if(!await link.isVisible()&&await menu.isVisible())await menu.click();
 await link.click();
 await p.locator('#cat14Gallery .cat14-card').first().waitFor({state:'visible'});
}
const data=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')));
function clean(x){assert.deepEqual(x.errors,[]);assert.ok(!x.requests.some(r=>r.method==='POST'&&r.url.includes('/api/studio')));assert.ok(!x.requests.some(r=>/cat-preview-3d.*\.js|cat6-preview\.glb/.test(r.url)))}
try{
 await run('RC1 normal route stays isolated',async()=>{const x=await setup(390,844,'missing');try{await boot(x.p,'?ui=concept1');await x.p.locator('#catPhotoLink').click();assert.equal(await x.p.locator('#cat14Gallery').count(),0);assert.ok(!x.requests.some(r=>r.url.includes('cat-inspiration-v1')||r.url.includes('inspiration-assets')));clean(x)}finally{await x.ctx.close()}});
 await run('missing assets display only editable drafts; expand and cancel replacement',async()=>{const x=await setup(390,844,'missing');const p=x.p;try{await boot(p,'?ui=concept1&inspiration=1');const before=await data(p);await gallery(p);assert.equal(await p.locator('.cat14-card:visible').count(),4);assert.equal(await p.locator('.cat14-toggle:disabled').count(),4);await p.locator('.cat14-more').click();assert.equal(await p.locator('.cat14-card:visible').count(),19);assert.deepEqual(await data(p),before);await p.locator('.cat14-use').first().click();await p.waitForFunction(()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')).left.drawing.length>0);const after=await data(p);await gallery(p);await p.locator('.cat14-use').nth(1).click();await p.locator('#catuxDialog .catux-action').filter({hasText:'保留目前作品'}).click();assert.deepEqual(await data(p),after);await p.screenshot({path:dir+'/mobile-drafts.png'});clean(x)}finally{await x.ctx.close()}});
 await run('photo feed unavailable fails closed even with valid static manifest',async()=>{const x=await setup(390,844,'mock','reduce',false),p=x.p;try{await boot(p,'');const before=await data(p);await gallery(p);await p.locator('.cat14-more').click();assert.equal(await p.locator('.cat14-card:visible').count(),19);assert.equal(await p.locator('.cat14-toggle:disabled').count(),19);assert.deepEqual(await data(p),before);clean(x)}finally{await x.ctx.close()}});
 for(const mode of ['mock',...(real?['real']:[])])await run(mode+' photo decode, manual flip, reduced motion, desktop expand',async()=>{const x=await setup(1280,900,mode,'reduce');const p=x.p;try{await boot(p,'?ui=concept1&inspiration=1');const before=await data(p);await gallery(p);assert.equal(await p.locator('.cat14-card:visible').count(),6);const card=p.locator('.cat14-card').first(),toggle=card.locator('.cat14-toggle');await toggle.waitFor({state:'visible'});await p.waitForFunction(()=>!document.querySelector('.cat14-toggle').disabled);assert.equal(await toggle.getAttribute('aria-pressed'),'false');await toggle.click();assert.equal(await toggle.getAttribute('aria-pressed'),'true');await toggle.click();assert.equal(await toggle.getAttribute('aria-pressed'),'false');await p.locator('.cat14-more').click();assert.equal(await p.locator('.cat14-card:visible').count(),19);assert.equal(await p.locator('.cat14-svg svg').count(),19);assert.deepEqual(await data(p),before);await p.screenshot({path:dir+'/'+mode+'-desktop.png'});clean(x)}finally{await x.ctx.close()}});
 await run('synthetic photo auto flip, user pause and offscreen stop',async()=>{const x=await setup(390,844,'mock');const p=x.p;try{await boot(p,'?ui=concept1&inspiration=1');await gallery(p);await p.locator('.cat14-card').first().scrollIntoViewIfNeeded();await p.evaluate(()=>document.activeElement?.blur());await p.mouse.move(1,1);await p.waitForFunction(()=>Array.from(document.querySelectorAll('.cat14-toggle:not(:disabled)')).some(e=>e.getAttribute('aria-pressed')==='true'),{},{timeout:16000});await p.locator('.cat14-pause').click();const states=()=>p.locator('.cat14-toggle').evaluateAll(es=>es.map(e=>e.getAttribute('aria-pressed')));const stopped=await states();await p.waitForTimeout(8000);assert.deepEqual(await states(),stopped);await p.locator('.cat14-pause').click();await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(1000);const off=await states();await p.waitForTimeout(8000);assert.deepEqual(await states(),off);clean(x)}finally{await x.ctx.close()}});
}finally{await browser.close();await fs.writeFile(dir+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));if(report.results.some(r=>r.status!=='pass'))process.exitCode=1}
