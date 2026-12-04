import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const root=process.env.CAT_PERF_URL||'http://127.0.0.1:8765/',label=process.env.CAT_PERF_LABEL||'head',sha=process.env.CAT_PERF_SHA||process.env.GITHUB_SHA||'local',dir='uiux-10-results';
await fs.mkdir(dir,{recursive:true});
const executablePath=execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim();
const browser=await chromium.launch({executablePath,headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const report={format:'CAT-LAB-UIUX-10-PERF',sha,label,environment:{browser:browser.version(),driver:'playwright 1.51.1',gpu:'SwiftShader software',paletteMock:'503 with fixed 150ms delay',repetitions:3,network:'local HTTP; no bandwidth throttling',mobileCPUThrottle:2,desktopCPUThrottle:1},samples:[],failures:[],summary:[],limitations:'Lab measurements, not real mobile hardware or network; no real backend; timings include browser automation overhead where specified; no fixed FPS or production SLA claim.'};
const round=n=>Math.round(n*10)/10;
const quantile=(xs,q)=>{const a=xs.slice().sort((a,b)=>a-b);return round(a[Math.ceil(q*a.length)-1])};
async function measure(fn){const t=performance.now();await fn();return round(performance.now()-t)}
async function frames(p){await p.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))}
async function storage(p){return p.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')))}
async function sample(mobile,iteration){
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:900},deviceScaleFactor:mobile?2:1,isMobile:mobile,hasTouch:mobile,acceptDownloads:true});
 const p=await context.newPage(),cdp=await context.newCDPSession(p),errors=[],requests=[];
 p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push({url:r.url(),method:r.method()}));
 try{
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:mobile?2:1});
  await p.addInitScript(()=>{
   const stats={created:0,released:0,draws:0},records=new WeakMap(),contexts=new WeakSet(),tasks=[];
   try{new PerformanceObserver(list=>tasks.push(...list.getEntries().map(e=>({start:e.startTime,duration:e.duration})))).observe({type:'longtask',buffered:true})}catch(_){}
   const orig=HTMLCanvasElement.prototype.getContext;
   HTMLCanvasElement.prototype.getContext=function(type,...args){const gl=orig.call(this,type,...args);if(type==='webgl2'&&gl&&!contexts.has(gl)){contexts.add(gl);stats.created++;const rec={draws:0,released:false};records.set(this,rec);this.addEventListener('webglcontextlost',()=>{if(!rec.released){rec.released=true;stats.released++}});const draw=gl.drawElements.bind(gl);gl.drawElements=(...a)=>{const out=draw(...a);rec.draws++;stats.draws++;return out}}return gl};
   window.__catPerf={stats,record:c=>records.get(c)||null,tasks,ready:null,commit:null,paletteMutations:0};
   const observer=new MutationObserver(()=>{const ed=document.getElementById('v42Editor');if(window.__catPerf.ready===null&&ed&&!ed.inert&&document.getElementById('cloud50Status'))window.__catPerf.ready=performance.now()});
   observer.observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['inert']});
  });
  await p.route('**/api/studio?**',async r=>{const url=new URL(r.request().url());if(url.searchParams.get('action')==='palette')await new Promise(resolve=>setTimeout(resolve,150));await r.fulfill({status:503,contentType:'application/json',body:'{"error":"isolated performance QA"}'})});
  const startup=await measure(async()=>{await p.goto(root+'?ui=concept1&preview=visual-v24',{waitUntil:'domcontentloaded'});await p.waitForFunction(()=>window.__catPerf?.ready!==null&&!document.getElementById('v42Editor').inert);await frames(p)});
  const start=await p.evaluate(()=>{const nav=performance.getEntriesByType('navigation')[0],resources=performance.getEntriesByType('resource');return {readyMs:window.__catPerf.ready,domContentLoadedMs:nav.domContentLoadedEventEnd,documentBytes:nav.encodedBodySize,resources:resources.map(r=>({path:new URL(r.name).pathname,encodedBytes:r.encodedBodySize,transferBytes:r.transferSize,duration:r.duration})),longTasks:window.__catPerf.tasks.slice()}});
  const blank=await storage(p);assert.equal(blank.left.drawing.length,0);assert.equal(blank.left.unpaintedBase,true);
  assert.ok(!requests.some(r=>/cat-preview-3d-visual-v22\.js|cat6-preview\.glb/.test(r.url)),'3D resources loaded before explicit preview');
  await p.locator('#drawTool [data-tool="brush"]').click();
  await p.evaluate(()=>{const palette=document.getElementById('drawPalette');new MutationObserver(list=>{window.__catPerf.paletteMutations+=list.filter(r=>r.type==='childList').length}).observe(palette,{childList:true})});
  const strokes=[],commitFrames=[];
  for(let i=0;i<16;i++){
   const n=(await storage(p)).left.drawing.length;
   await p.locator('#drawSvg').scrollIntoViewIfNeeded();
   const coords=await p.locator('#drawSvg').evaluate((svg,i)=>[[60,53],[65,57],[70,60],[75,63]].map(([x,y])=>{const q=new DOMPoint((x+(i%4)*2)*1.38,(y+Math.floor(i/4)*2)*1.38+55).matrixTransform(svg.getScreenCTM());return {x:Math.round(q.x),y:Math.round(q.y)}}),i);
   await p.evaluate(()=>{window.__catPerf.commit=null;document.getElementById('drawSvg').addEventListener('pointerup',()=>{const t=performance.now();requestAnimationFrame(()=>requestAnimationFrame(()=>{window.__catPerf.commit=performance.now()-t}))},{once:true,capture:true})});
   strokes.push(await measure(async()=>{
    if(mobile){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[coords[0]]});for(const pt of coords.slice(1))await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[pt]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
    else{await p.mouse.move(coords[0].x,coords[0].y);await p.mouse.down();for(const pt of coords.slice(1))await p.mouse.move(pt.x,pt.y);await p.mouse.up()}
    await p.waitForFunction(n=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')).left.drawing.length===n+1,n);
    await p.waitForFunction(()=>Number.isFinite(window.__catPerf.commit));
   }));
   commitFrames.push(await p.evaluate(()=>window.__catPerf.commit));
  }
  const artwork=await storage(p),paletteMutations=await p.evaluate(()=>window.__catPerf.paletteMutations);
  if(label==='head')assert.equal(paletteMutations,0,'unchanged palette rebuilt during fixed strokes');
  const previewBtn=mobile?'#lab46Preview':'#v2PreviewDesktop';
  const preview=[],rotation=[];
  for(let i=0;i<3;i++){
   await p.locator(previewBtn).click();
   preview.push(await measure(async()=>{await p.locator('#v2Dialog [data-v2-view="3d"]').click();await p.waitForFunction(()=>{const c=document.querySelector('#v2DialogArt canvas');return c?.dataset.previewEngine==='visual-v23'&&c.dataset.previewHeadOnly==='true'&&window.__catPerf.record(c)?.draws>0},{},{timeout:30000});await frames(p)}));
   const count=await p.evaluate(()=>window.__catPerf.record(document.querySelector('#v2DialogArt canvas')).draws);
   rotation.push(await measure(async()=>{await p.locator('#c1Back').click();await p.waitForFunction(n=>window.__catPerf.record(document.querySelector('#v2DialogArt canvas'))?.draws>n,count);await frames(p)}));
   await p.locator('#v2Dialog .catux-close').click();await p.waitForFunction(n=>window.__catPerf.stats.released===n,i+1,{timeout:10000});
   assert.deepEqual(await storage(p),artwork);
  }
  await p.locator('#v42DoneTop').click();
  const cardReady=()=>p.waitForFunction(()=>{const img=document.getElementById('cardPreview');return img.complete&&img.naturalWidth===1080&&img.naturalHeight===1920&&!document.getElementById('cardDownload').disabled},{},{timeout:30000});
  const cardDesign=await measure(async()=>{await p.locator('#v42Share').click();await cardReady();await frames(p)});
  const card3D=await measure(async()=>{await p.locator('#cardArtwork + .catux-select-trigger').click();await p.locator('.catux-options .catux-choice').nth(1).click();await p.waitForFunction(()=>document.getElementById('cardArtwork').value==='3d');await cardReady();await frames(p)});
  await p.locator('#cardClose').click();await p.locator('#v42EditAgain').click();assert.deepEqual(await storage(p),artwork);
  const final=await p.evaluate(()=>({gpu:{...window.__catPerf.stats},longTasks:window.__catPerf.tasks,resources:performance.getEntriesByType('resource').map(r=>({path:new URL(r.name).pathname,encodedBytes:r.encodedBodySize,transferBytes:r.transferSize,duration:r.duration}))}));
  assert.equal(final.gpu.created,final.gpu.released,'WebGL contexts not released');assert.deepEqual(errors,[]);assert.ok(!requests.some(r=>r.method==='POST'&&r.url.includes('/api/studio')));
  return {device:mobile?'mobile':'desktop',iteration,startupAutomationMs:startup,readyMs:round(start.readyMs),domContentLoadedMs:round(start.domContentLoadedMs),documentBytes:start.documentBytes,initialResources:start.resources,initialLongTasks:start.longTasks,strokeAutomationMs:strokes,commitToSecondFrameMs:commitFrames,paletteChildListMutations:paletteMutations,first3dMs:preview[0],warm3dMs:preview.slice(1),rotationMs:rotation,cardDesignMs:cardDesign,card3dMs:card3D,final};
 }finally{await context.close()}
}
try{
 for(let i=1;i<=3;i++)for(const mobile of [true,false]){
  try{report.samples.push(await sample(mobile,i));console.log('sample',mobile?'mobile':'desktop',i,'PASS')}
  catch(e){report.failures.push({device:mobile?'mobile':'desktop',iteration:i,message:String(e.stack||e)});console.log('sample failed',String(e.message))}
 }
 for(const device of ['mobile','desktop']){
  const a=report.samples.filter(s=>s.device===device);if(!a.length)continue;
  const flat=k=>a.flatMap(s=>s[k]);
  const stats=k=>({median:quantile(flat(k),.5),p90:quantile(flat(k),.9),max:quantile(flat(k),1)});
  report.summary.push({device,samples:a.length,readyMs:stats('readyMs'),startupAutomationMs:stats('startupAutomationMs'),firstStrokeMs:{median:quantile(a.map(s=>s.strokeAutomationMs[0]),.5)},strokeAutomationMs:stats('strokeAutomationMs'),commitToSecondFrameMs:stats('commitToSecondFrameMs'),first3dMs:stats('first3dMs'),warm3dMs:stats('warm3dMs'),rotationMs:stats('rotationMs'),cardDesignMs:stats('cardDesignMs'),card3dMs:stats('card3dMs'),paletteChildListMutations:stats('paletteChildListMutations'),initialEncodedBytes:quantile(a.map(s=>s.documentBytes+s.initialResources.reduce((n,r)=>n+r.encodedBytes,0)),.5),initialLongTaskCount:quantile(a.map(s=>s.initialLongTasks.length),.5),totalLongTaskCount:quantile(a.map(s=>s.final.longTasks.length),.5)});
 }
}finally{
 await fs.writeFile(dir+'/'+label+'.json',JSON.stringify(report,null,2));console.log(JSON.stringify({format:report.format,sha,label,environment:report.environment,summary:report.summary,failures:report.failures}));await browser.close();
 if(report.failures.length||report.samples.length!==6)process.exitCode=1;
}
