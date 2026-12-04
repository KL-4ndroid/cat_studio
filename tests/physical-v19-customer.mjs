import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const browser=await chromium.launch({executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim(),headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const dir='physical-v19-results',root='http://127.0.0.1:8765/';
const report={format:'CAT-LAB-PHYSICAL-V1.9-CUSTOMER-QA',results:[],releaseEligible:false,limitations:'Chromium software GPU; mobile emulation; mocked unavailable API; no physical iOS/Safari or live orders.'};
await fs.mkdir(dir,{recursive:true});
const run=async(name,fn)=>{try{await fn();report.results.push({name,status:'pass'})}catch(e){report.results.push({name,status:'fail',message:String(e.stack||e)})}};
const snapshot=p=>p.evaluate(()=>JSON.stringify({design:designPayload(),state,pair,storage:localStorage.getItem(pairKey),saved:localStorage.getItem(savedKey)}));
const waitCanvas=async(p,engine,head)=>{await p.waitForFunction(({engine,head})=>{const c=document.querySelector('#v2DialogArt canvas');return c&&!c.hidden&&c.width>0&&c.height>0&&c.dataset.previewEngine===engine&&c.dataset.previewHeadOnly===String(head)},{engine,head},{timeout:25000});};
const close=async p=>{await p.locator('#v2Dialog .catux-close').click();await p.waitForFunction(()=>!document.getElementById('v2Dialog').open);};
async function setup(mobile,mode,{failCandidate=false,old=null}={}){
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:900},deviceScaleFactor:mobile?2:1,isMobile:mobile,hasTouch:mobile,acceptDownloads:true});
 const page=await context.newPage(),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push({url:r.url(),method:r.method()}));
 await page.route('**/api/studio?**',r=>r.fulfill({status:503,contentType:'application/json',body:'{"error":"isolated QA; no real backend"}'}));
 if(failCandidate)await page.route('**/cat-preview-3d-physical-v19.js*',r=>r.abort());
 await page.goto(root+(mode?'?preview=physical-v19':''),{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>typeof fullDesign==='function'&&!document.getElementById('v42Editor').inert&&!!document.getElementById('cloud50Status'));
 if(old){await page.locator('#importDesign').setInputFiles({name:'previous-v4.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(old))});await page.waitForFunction(d=>pair.same===d.same&&JSON.stringify(pair.left.drawing)===JSON.stringify(d.left.drawing)&&JSON.stringify(pair.right.drawing)===JSON.stringify(d.right.drawing),old);}
 return {context,page,errors,requests};
}
let old;
try{
 await run('create V4 compatibility fixture',async()=>{
  const x=await setup(false,false);try{old=await x.page.evaluate(()=>{const d=fullDesign(),ids=d.palette.filter(x=>x.enabled!==false).map(x=>x.id);d.same=false;d.left={...d.left,drawing:[{tool:'brush',color:ids[0],width:6,points:[[60,55],[65,58],[68,60]]}]};d.right={...d.right,drawing:[{tool:'shape',color:ids[1],width:8,points:[[84,55],[96,60],[88,70],[84,55]]}]};d.title='V4 QA fixture';if(!validDesign(d))throw Error('invalid V4 fixture');return d});assert.equal(old.version,4)}finally{await x.context.close()}
 });
 for(const mobile of [false,true]){
  const name=mobile?'mobile-emulated':'desktop';
  await run(name+' V4 import, preview, pair controls, base, finish and unchanged data',async()=>{
   assert.ok(old);const x=await setup(mobile,true,{old}),p=x.page;
   try{
    const before=await snapshot(p);
    await p.locator(mobile?'#lab46Preview':'#v2PreviewDesktop').click();
    await p.locator('#v2Dialog [data-v2-view="3d"]').click();await waitCanvas(p,'physical-v19',true);
    await p.locator('#v55Separate').click();await p.locator('#v55ActiveR').click();await p.keyboard.press('ArrowRight');
    await p.locator('#v55Link').click();await p.locator('#v2ResetOrbit').click();
    await p.locator('#v2Dialog [data-v2-ear="L"]').click();await waitCanvas(p,'physical-v19',true);
    await p.locator('#v2Dialog [data-v2-ear="R"]').click();await waitCanvas(p,'physical-v19',true);
    await p.locator('#v2Dialog [data-v2-view="base"]').click();await waitCanvas(p,'physical-v19',true);
    await p.locator('#v2Dialog [data-v2-view="design"]').click();
    await p.waitForFunction(()=>!document.querySelector('#v2DialogArt canvas')&&!!document.querySelector('#v2DialogArt svg'));
    await close(p);assert.equal(await snapshot(p),before,'preview mutated old artwork');
    await p.locator('#v42DoneTop').click();await p.locator('#v55Finish3D').click();await waitCanvas(p,'physical-v19',false);
    await p.screenshot({path:dir+'/'+name+'-finish.png',fullPage:true});await close(p);
    assert.equal(await snapshot(p),before,'finish preview mutated old artwork');
    await p.locator('#v42EditAgain').click();assert.equal(await snapshot(p),before,'return to editing mutated old artwork');
    assert.deepEqual(x.errors,[]);assert.ok(!x.requests.some(r=>r.method==='POST'&&r.url.includes('/api/studio')));
   }finally{await x.context.close()}
  });
 }
 await run('rollback URL uses unchanged legacy renderer',async()=>{
  assert.ok(old);const x=await setup(false,false,{old});try{const before=await snapshot(x.page);await x.page.locator('#v2PreviewDesktop').click();await x.page.locator('#v2Dialog [data-v2-view="3d"]').click();await waitCanvas(x.page,'legacy',false);await close(x.page);assert.equal(await snapshot(x.page),before);assert.ok(!x.requests.some(r=>r.url.includes('cat-preview-3d-physical-v19.js')));assert.deepEqual(x.errors,[])}finally{await x.context.close()}
 });
 await run('candidate loading failure falls back to 2D without data change',async()=>{
  assert.ok(old);const x=await setup(false,true,{failCandidate:true,old});try{const before=await snapshot(x.page);await x.page.locator('#v2PreviewDesktop').click();await x.page.locator('#v2Dialog [data-v2-view="3d"]').click();await x.page.waitForFunction(()=>document.getElementById('v2OrbitStatus').textContent.includes('已切回設計圖')&&!!document.querySelector('#v2DialogArt svg'));await close(x.page);assert.equal(await snapshot(x.page),before);assert.deepEqual(x.errors,[])}finally{await x.context.close()}
 });
}finally{
 report.passed=report.results.filter(r=>r.status==='pass').length;report.failed=report.results.length-report.passed;
 await fs.writeFile(dir+'/customer-qa.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));await browser.close();
}
if(report.results.length!==5||report.failed)process.exitCode=1;
