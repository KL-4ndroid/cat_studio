import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const browser=await chromium.launch({executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim(),headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const dir='visual-v23-results',root='http://127.0.0.1:8765/';
const source=await fs.readFile('index.html','utf8');
const anchor='cloudCustomer50();\n})();';
assert.equal(source.split(anchor).length,2,'QA injection anchor');
// Only injected into the localhost CI response; no production test hook.
const instrumented=source.replace(anchor,`cloudCustomer50();\nwindow.__catQa=Object.freeze({snapshot:()=>JSON.stringify({design:designPayload(),state,pair,storage:localStorage.getItem(pairKey),saved:localStorage.getItem(savedKey)}),matches:d=>pair.same===d.same&&JSON.stringify(pair.left.drawing)===JSON.stringify(d.left.drawing)&&JSON.stringify(pair.right.drawing)===JSON.stringify(d.right.drawing),payload:()=>designPayload(),makeFixture:()=>{const d=fullDesign(),ids=d.palette.filter(x=>x.enabled!==false).map(x=>x.id);d.same=false;d.left={...d.left,drawing:[{tool:'brush',color:ids[0],width:6,points:[[60,55],[65,58],[68,60]]}]};d.right={...d.right,drawing:[{tool:'shape',color:ids[1],width:8,points:[[84,55],[96,60],[88,70],[84,55]]}]};d.title='V4 QA fixture';if(!validDesign(d))throw Error('invalid V4 fixture');return d}});\n})();`);
const report={format:'CAT-LAB-V2.3-CUSTOMER-QA',results:[],releaseEligible:false,scope:'Production default URL and explicit legacy rollback; not physical certification.',limitations:'Chromium software GPU; mobile emulation; mocked unavailable API; no physical iOS/Safari or live orders.'};
await fs.mkdir(dir,{recursive:true});
const run=async(name,fn)=>{try{await fn();report.results.push({name,status:'pass'})}catch(e){report.results.push({name,status:'fail',message:String(e.stack||e)})}};
const snapshot=p=>p.evaluate(()=>window.__catQa.snapshot());
const waitCanvas=async(p,engine,head)=>{await p.waitForFunction(({engine,head})=>{const c=document.querySelector('#v2DialogArt canvas');return c&&!c.hidden&&c.width>0&&c.height>0&&c.dataset.previewEngine===engine&&c.dataset.previewHeadOnly===String(head)&&c.dataset.previewPearls===String(engine==='visual-v23'&&!head)},{engine,head},{timeout:25000});};
// Exercise the visible enhanced select rather than the hidden native control.
async function chooseVisible(p,id,value){
 const select=p.locator('#'+id);
 if(await select.inputValue()===value)return;
 const index=await select.evaluate((el,v)=>[...el.options].findIndex(o=>o.value===v),value);
 assert.ok(index>=0,'missing option '+value);
 await p.locator('#'+id+' + .catux-select-trigger').click();
 await p.locator('.catux-options .catux-choice').nth(index).click();
 await p.waitForFunction(({id,value})=>document.getElementById(id).value===value,{id,value});
}
const close=async p=>{await p.locator('#v2Dialog .catux-close').click();await p.waitForFunction(()=>!document.getElementById('v2Dialog').open);};
async function setup(mobile,mode,{failCandidate=false,old=null,cloud=null}={}){
 const context=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:900},deviceScaleFactor:mobile?2:1,isMobile:mobile,hasTouch:mobile,acceptDownloads:true});
 const page=await context.newPage(),errors=[],requests=[];
 // Local CI only: count actual draws and explicit WebGL context releases, not merely visible canvas.
 await page.addInitScript(()=>{const stats={created:0,released:0,draws:0},records=new WeakMap(),contexts=new WeakSet();const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){const gl=orig.call(this,type,...args);if(type==='webgl2'&&gl&&!contexts.has(gl)){contexts.add(gl);stats.created++;const rec={draws:0,released:false};records.set(this,rec);this.addEventListener('webglcontextlost',()=>{if(!rec.released){rec.released=true;stats.released++}});const draw=gl.drawElements.bind(gl);gl.drawElements=(...a)=>{const result=draw(...a);rec.draws++;stats.draws++;return result}}return gl};window.__gpuQa={stats,record:c=>records.get(c)||null};});
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push({url:r.url(),method:r.method()}));
 await page.route(/^http:\/\/127\.0\.0\.1:8765\/(?:\?.*)?$/,r=>r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:instrumented}));
 await page.route('**/api/studio?**',r=>{const u=new URL(r.request().url());return cloud&&u.searchParams.get('action')==='palette'&&r.request().method()==='GET'?r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(cloud)}):r.fulfill({status:503,contentType:'application/json',body:'{"error":"isolated QA; no real backend"}'})});
 if(failCandidate)await page.route('**/cat-preview-3d-visual-v22.js*',r=>r.abort());
 await page.goto(root+(mode==='v23'?'?preview=visual-v23':mode?'?preview=visual-v24':'?preview=legacy'),{waitUntil:'domcontentloaded'});
 try{await page.waitForFunction(()=>!!window.__catQa&&!document.getElementById('v42Editor').inert&&!!document.getElementById('cloud50Status'));}catch(e){await page.screenshot({path:dir+'/boot-failure.png',fullPage:true}).catch(()=>{});await context.close();throw Error(String(e)+'; page errors: '+errors.join('; '));}
 if(old){await page.locator('#importDesign').setInputFiles({name:'previous-v4.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(old))});await page.waitForFunction(d=>window.__catQa.matches(d),old);}
 return {context,page,errors,requests};
}
let old;
try{
 await run('create V4 compatibility fixture',async()=>{
  const x=await setup(false,false);try{old=await x.page.evaluate(()=>window.__catQa.makeFixture());assert.equal(old.version,4)}finally{await x.context.close()}
 });
 for(const mobile of [false,true]){
  const name=mobile?'mobile-emulated':'desktop';
  await run(name+' V4 import, preview, pair controls, base, finish and unchanged data',async()=>{
   assert.ok(old);const x=await setup(mobile,true,{old}),p=x.page;
   try{
    const before=await snapshot(p);
    await p.locator(mobile?'#lab46Preview':'#v2PreviewDesktop').click();
    await p.locator('#v2Dialog [data-v2-view="3d"]').click();await waitCanvas(p,'visual-v23',true);
    await p.locator('#v55Separate').click();await p.locator('#v55ActiveR').click();await p.keyboard.press('ArrowRight');
    await p.locator('#v55Link').click();await p.locator('#v2ResetOrbit').click();
    await p.locator('#v2Dialog [data-v2-ear="L"]').click();await waitCanvas(p,'visual-v23',true);
    await p.locator('#v2Dialog [data-v2-ear="R"]').click();await waitCanvas(p,'visual-v23',true);
    await p.locator('#v2Dialog [data-v2-view="base"]').click();await waitCanvas(p,'visual-v23',true);
    await p.locator('#v2Dialog [data-v2-view="design"]').click();
    await p.waitForFunction(()=>!document.querySelector('#v2DialogArt canvas')&&!!document.querySelector('#v2DialogArt svg'));
    await close(p);assert.equal(await snapshot(p),before,'preview mutated old artwork');
    await p.locator('#v42DoneTop').click();await p.locator('#v55Finish3D').click();await waitCanvas(p,'visual-v23',false);
    await p.waitForFunction(()=>window.__gpuQa.record(document.querySelector('#v2DialogArt canvas'))?.draws>=10);
    await p.screenshot({path:dir+'/'+name+'-finish.png',fullPage:true});await close(p);
    // Both export formats use the same candidate engine as the finish preview.
    await p.locator('#v42Share').click();
    await chooseVisible(p,'cardArtwork','3d');
    for(const [format,height] of [['story',1920],['feed',1350]]){
     await chooseVisible(p,'cardFormat',format);
     await p.waitForFunction(h=>{const img=document.querySelector('#cardPreview');return !document.querySelector('#cardDownload').disabled&&img.complete&&img.naturalWidth===1080&&img.naturalHeight===h},height,{timeout:30000});
     const download= p.waitForEvent('download');await p.locator('#cardDownload').click();const png=await download;
     await png.saveAs(dir+'/'+name+'-'+format+'.png');
     await p.locator('#cardPreview').screenshot({path:dir+'/'+name+'-'+format+'-preview.png'});
    }
    await p.locator('#cardClose').click();
    assert.equal(await snapshot(p),before,'finish preview mutated old artwork');
    await p.locator('#v42EditAgain').click();assert.equal(await snapshot(p),before,'return to editing mutated old artwork');
    assert.deepEqual(x.errors,[]);assert.ok(!x.requests.some(r=>r.method==='POST'&&r.url.includes('/api/studio')));
   }finally{await x.context.close()}
  });
 }
 await run('rollback URL uses unchanged legacy renderer',async()=>{
  assert.ok(old);const x=await setup(false,false,{old});try{const before=await snapshot(x.page);await x.page.locator('#v2PreviewDesktop').click();await x.page.locator('#v2Dialog [data-v2-view="3d"]').click();await waitCanvas(x.page,'legacy',false);await close(x.page);assert.equal(await snapshot(x.page),before);assert.ok(!x.requests.some(r=>r.url.includes('cat-preview-3d-visual-v22.js')));assert.deepEqual(x.errors,[])}finally{await x.context.close()}
 });
 await run('candidate loading failure falls back to 2D without data change',async()=>{
  assert.ok(old);const x=await setup(false,true,{failCandidate:true,old});try{const before=await snapshot(x.page);await x.page.locator('#v2PreviewDesktop').click();await x.page.locator('#v2Dialog [data-v2-view="3d"]').click();await x.page.waitForFunction(()=>document.getElementById('v2OrbitStatus').textContent.includes('已切回設計圖')&&!!document.querySelector('#v2DialogArt svg'));await close(x.page);assert.equal(await snapshot(x.page),before);assert.deepEqual(x.errors,[])}finally{await x.context.close()}
 });
 await run('cloud palette refresh preserves old draft snapshot and blank homepage',async()=>{
  assert.ok(old);const previous=structuredClone(old),custom='qa_historical_pigment';previous.palette.push({id:custom,name:'QA historical',hex:'#A1B2C3',enabled:true,code:''});previous.left.drawing[0].color=custom;previous.title='Historical draft QA';
  const cloud={version:'qa-new-palette',geometry:old.geometry,palette:old.palette.map((p,i)=>({...p,hex:i===0?'#AABBCC':p.hex}))};
  const x=await setup(false,true,{old:previous,cloud}),p=x.page;
  try{
   await p.reload({waitUntil:'domcontentloaded'});await p.waitForFunction(()=>!!window.__catQa&&!document.getElementById('v42Editor').inert);
   const backup=await p.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v43-previous-draft')));
   assert.deepEqual(backup.left.drawing,previous.left.drawing);assert.deepEqual(backup.right.drawing,previous.right.drawing);assert.equal(backup.palette.find(p=>p.id===custom).hex,'#A1B2C3');assert.equal(backup.title,previous.title);
   const blank=await p.evaluate(()=>window.__catQa.payload());assert.equal(blank.left.unpaintedBase,true);assert.equal(blank.left.drawing.length,0);
   await p.locator('#v42Back').click();await p.locator('#v43RestoreDraft').click();await p.waitForFunction(d=>window.__catQa.matches(d),previous);
   const restored=await p.evaluate(()=>window.__catQa.payload());assert.equal(restored.palette.find(p=>p.id===custom).hex,'#A1B2C3');assert.deepEqual(restored.left.drawing,previous.left.drawing);
   assert.deepEqual(x.errors,[]);assert.ok(!x.requests.some(r=>r.method==='POST'&&r.url.includes('/api/studio')));
  }finally{await x.context.close()}
 });
 for(const mobile of [false,true]){
  const device=mobile?'mobile-emulated':'desktop';
  await run(device+' repeated WebGL lifecycle and comparative timing',async()=>{
   assert.ok(old);const performanceRows=[];
   for(const candidate of [false,true]){
    const x=await setup(mobile,candidate,{old}),p=x.page,engine=candidate?'visual-v23':'legacy';
    try{
     const before=await snapshot(p),statsBefore=await p.evaluate(()=>({...window.__gpuQa.stats}));
     for(let cycle=0;cycle<3;cycle++){
      await p.locator(mobile?'#lab46Preview':'#v2PreviewDesktop').click();
      const begin=Date.now();await p.locator('#v2Dialog [data-v2-view="3d"]').click();await waitCanvas(p,engine,candidate);
      await p.waitForFunction(()=>{const c=document.querySelector('#v2DialogArt canvas');return c&&window.__gpuQa.record(c)?.draws>0});
      const readyMs=Date.now()-begin;
      const canvas=p.locator('#v2DialogArt canvas');await canvas.focus();
      const drawsBefore=await canvas.evaluate(c=>window.__gpuQa.record(c).draws);
      const rotateStart=Date.now();await p.keyboard.press('ArrowRight');
      await p.waitForFunction(n=>window.__gpuQa.record(document.querySelector('#v2DialogArt canvas'))?.draws>n,drawsBefore);
      const rotateMs=Date.now()-rotateStart;
      const dimensions=await canvas.evaluate(c=>({width:c.width,height:c.height,cssWidth:c.clientWidth,cssHeight:c.clientHeight,dpr:devicePixelRatio,viewport:innerWidth}));
      assert.ok(dimensions.cssWidth<=dimensions.viewport+2&&dimensions.cssWidth>0&&dimensions.cssHeight>0,'preview exceeds viewport or is empty');
      assert.ok(Math.abs(dimensions.width-Math.round(dimensions.cssWidth*Math.min(dimensions.dpr,2)))<=2,'unexpected backing width');
      await close(p);
      await p.waitForFunction(n=>window.__gpuQa.stats.released>=n,statsBefore.released+cycle+1,{timeout:10000});
      assert.equal(await snapshot(p),before,'preview changed artwork during repeated cycles');
      performanceRows.push({engine,cycle:cycle+1,readyMs,rotateMs,dimensions});
     }
     const end=await p.evaluate(()=>({...window.__gpuQa.stats}));
     assert.equal(end.created-statsBefore.created,3,'unexpected context allocation');
     assert.equal(end.released-statsBefore.released,3,'context not released');
     assert.deepEqual(x.errors,[]);
     assert.ok(!x.requests.some(r=>r.method==='POST'&&r.url.includes('/api/studio')));
    }finally{await x.context.close()}
   }
   report.performance??={};report.performance[device]=performanceRows;
  });
 }
 for(const mobile of [false,true]){
  const device=mobile?'mobile-emulated':'desktop';
  await run(device+' V24 hardware switching, side view and stud export',async()=>{
   const x=await setup(mobile,'stud',{old}),p=x.page;
   try{
    const before=await snapshot(p);
    await p.locator('#v42DoneTop').click();await p.locator('#v55Finish3D').click();await waitCanvas(p,'visual-v23',false);
    const canvas=p.locator('#v2DialogArt canvas');
    await p.locator('#v24Side').click();
    await p.waitForFunction(()=>window.__gpuQa.record(document.querySelector('#v2DialogArt canvas'))?.draws>=10);
    await p.screenshot({path:dir+'/'+device+'-clip-side.png',fullPage:true});
    const draws=await canvas.evaluate(c=>window.__gpuQa.record(c).draws);
    await p.locator('[data-v24-hardware="stud"]').click();
    await p.waitForFunction(n=>{const c=document.querySelector('#v2DialogArt canvas');return c?.dataset.previewHardware==='stud'&&window.__gpuQa.record(c)?.draws>n},draws);
    await p.screenshot({path:dir+'/'+device+'-stud-side.png',fullPage:true});
    await p.locator('#v2ResetOrbit').click();await p.waitForTimeout(250);
    await p.screenshot({path:dir+'/'+device+'-stud-front.png',fullPage:true});
    await p.locator('[data-v24-hardware="clip"]').click();
    assert.equal(await canvas.getAttribute('data-preview-hardware'),'clip');
    await p.locator('[data-v24-hardware="stud"]').click();
    await close(p);assert.equal(await snapshot(p),before);
    await p.locator('#v42Share').click();await chooseVisible(p,'cardArtwork','3d');
    await p.waitForFunction(()=>{const i=document.querySelector('#cardPreview');return !document.querySelector('#cardDownload').disabled&&i.complete&&i.naturalWidth===1080&&i.naturalHeight===1920});
    const dl=p.waitForEvent('download');await p.locator('#cardDownload').click();const png=await dl;assert.ok(png.suggestedFilename().endsWith('_3d_stud.png'));await png.saveAs(dir+'/'+device+'-stud-story.png');
    await p.locator('#cardClose').click();assert.equal(await snapshot(p),before);
    await p.locator('#v42EditAgain').click();
    await p.locator(mobile?'#lab46Preview':'#v2PreviewDesktop').click();await p.locator('#v2Dialog [data-v2-view="3d"]').click();await waitCanvas(p,'visual-v23',true);assert.ok(await p.locator('#v24Hardware').isVisible());assert.equal(await p.locator('#v24Head').getAttribute('aria-pressed'),'true');
    await p.locator('[data-v24-hardware="stud"]').click();await waitCanvas(p,'visual-v23',false);assert.equal(await p.locator('#v2DialogArt canvas').getAttribute('data-preview-hardware'),'stud');
    await p.locator('#v24Side').click();await p.screenshot({path:dir+'/'+device+'-editor-stud.png',fullPage:true});
    await p.locator('[data-v24-hardware="clip"]').click();assert.equal(await p.locator('#v2DialogArt canvas').getAttribute('data-preview-hardware'),'clip');
    await p.locator('#v24Head').click();await waitCanvas(p,'visual-v23',true);
    await p.locator('#v2Dialog [data-v2-view="base"]').click();await waitCanvas(p,'visual-v23',true);assert.ok(!await p.locator('#v24Hardware').isVisible());
    await close(p);assert.equal(await snapshot(p),before);
    assert.deepEqual(x.errors,[]);assert.ok(!x.requests.some(r=>r.method==='POST'&&r.url.includes('/api/studio')));
   }finally{await x.context.close()}
  });
 }
 await run('V23 explicit compatibility URL keeps old preview without selector',async()=>{
  const x=await setup(false,'v23',{old}),p=x.page;
  try{await p.locator('#v42DoneTop').click();await p.locator('#v55Finish3D').click();await waitCanvas(p,'visual-v23',false);assert.ok(!await p.locator('#v24Hardware').isVisible());await close(p);assert.deepEqual(x.errors,[])}finally{await x.context.close()}
 });
 await run('V24 actual CAT6 rear anchor, no backing and exact clip rollback',async()=>{
  const x=await setup(false,'stud',{old});
  try{
   const result=await x.page.evaluate(async()=>{
    const mod=await import('/cat-preview-3d-visual-v22.js');
    const bytes=await (await fetch('/assets/cat6-preview.glb')).arrayBuffer(),h=new DataView(bytes),n=h.getUint32(12,true),j=JSON.parse(new TextDecoder().decode(new Uint8Array(bytes,20,n))),start=28+n;
    const read=(i,T,w)=>{const a=j.accessors[i],b=j.bufferViews[a.bufferView];return new T(bytes,start+(b.byteOffset||0)+(a.byteOffset||0),a.count*w)};
    const pr=j.meshes[0].primitives[0],head={position:read(pr.attributes.POSITION,Float32Array,3).map(x=>x*1000),indices:read(pr.indices,Uint16Array,1)};
    const mesh=mod.studGeometry(head),spec=mod.studSpec;let radius=0,minZ=Infinity,maxZ=-Infinity;
    for(let i=0;i<mesh.position.length;i+=3){radius=Math.max(radius,Math.hypot(mesh.position[i]-spec.x,mesh.position[i+1]-spec.y));minZ=Math.min(minZ,mesh.position[i+2]);maxZ=Math.max(maxZ,mesh.position[i+2])}
    const make=opts=>mod.createPreview(document.createElement('canvas'),()=>{},{fixedSize:[320,320],background:'linen',pearls:true,...opts});
    let a,b;const rows=[];
    try{a=make({});b=make({enableStud:true});const svg='<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512"><rect width="512" height="512" fill="#E9D9C8"/></svg>';await a.setArtwork(svg,'#E9D9C8');await b.setArtwork(svg,'#E9D9C8');
     const px=r=>r.capture().getContext('2d').getImageData(0,0,320,320).data;
     const diff=(a,b)=>{let n=0;for(let i=0;i<a.length;i+=4)if(a[i]!==b[i]||a[i+1]!==b[i+1]||a[i+2]!==b[i+2])n++;return n};
     for(const [name,yaw,pitch,zoom] of [['front',0,0,1],['side',Math.PI/2,0,.65],['back',Math.PI,0,1],['bottom',0,-Math.PI/2,.65]]){
      a.setPose(yaw,pitch,zoom);b.setPose(yaw,pitch,zoom);b.setHardware('clip');const base=px(a),clip=px(b);
      b.setHardware('stud');const stud=px(b);b.setHardware('clip');const restored=px(b);
      rows.push({name,clip:diff(base,clip),restored:diff(base,restored),stud:diff(base,stud)});
     }
    }finally{a?.dispose();b?.dispose()}
    let headMinX=Infinity,headMaxX=-Infinity;for(let i=0;i<head.position.length;i+=3){headMinX=Math.min(headMinX,head.position[i]);headMaxX=Math.max(headMaxX,head.position[i])}
    return {rear:mesh.rear,tip:mesh.tip,radius,minZ,maxZ,rows,spec,presentation:mod.productPresentation,headCenterX:(headMinX+headMaxX)/2};
   });
   assert.equal(result.spec.x,0);assert.equal(result.spec.y,1.6);assert.equal(result.presentation.offsetX,0);assert.equal(result.presentation.y,-4.57);assert.equal(result.presentation.z,2.6);assert.equal(result.presentation.radius,.628);assert.equal(result.presentation.spacing,1.284);assert.ok(Math.abs(result.headCenterX)<=.15,'CAT6 head center mismatch');assert.ok(Number.isFinite(result.rear));assert.ok(Math.abs(result.rear-result.tip-9)<1e-5);assert.ok(result.radius<=.40001);assert.ok(Math.abs(result.maxZ-result.rear-.15)<1e-5);assert.ok(Math.abs(result.minZ-result.tip)<1e-5);
   assert.ok(result.rows.every(r=>r.clip===0&&r.restored===0));assert.ok(result.rows.filter(r=>r.name!=='front').every(r=>r.stud>20));
   report.studGeometry=result;assert.deepEqual(x.errors,[]);
  }finally{await x.context.close()}
 });
 for(const mobile of [false,true]){
  const name=mobile?'mobile':'desktop';
  await run(name+' V24 placement calibrator live geometry and export',async()=>{
   const ctx=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1280,height:900},isMobile:mobile,hasTouch:mobile,acceptDownloads:true});
   const p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
   try{
    await p.goto(root+'hardware-calibration.html');await p.waitForFunction(()=>document.documentElement.dataset.calibrationReady==='true');
    const canvas=p.locator('#model'),capture=()=>canvas.evaluate(c=>c.toDataURL());
    await p.locator('[data-pose="side"]').click();await p.waitForTimeout(200);const baseline=await capture();
    await p.locator('#suggest').click();await p.waitForFunction(()=>JSON.parse(document.getElementById('params').value).stud.y===.5);
    await p.waitForTimeout(200);const adjusted=await capture();assert.notEqual(adjusted,baseline);
    await p.locator('#reference').click();await p.waitForTimeout(200);assert.equal(await capture(),baseline);
    await p.locator('#reference').click();await p.waitForTimeout(200);assert.equal(await capture(),adjusted);
    await p.locator('[data-pose="front"]').click();await p.waitForTimeout(200);await p.screenshot({path:dir+'/'+name+'-calibration-front.png',fullPage:true});
    await p.locator('[data-pose="side"]').click();await p.waitForTimeout(200);await p.screenshot({path:dir+'/'+name+'-calibration-side.png',fullPage:true});
    await p.locator('details summary').click();await p.locator('#pearlZNumber').fill('2.45');await p.locator('#pearlZNumber').blur();
    await p.waitForFunction(()=>JSON.parse(document.getElementById('params').value).pearls.z===2.45&&document.documentElement.dataset.calibrationReady==='true');
    const dl=p.waitForEvent('download');await p.locator('#download').click();const file=await dl;assert.equal(file.suggestedFilename(),'cat-lab-placement.json');
    const data=JSON.parse(await fs.readFile(await file.path(),'utf8'));assert.equal(data.stud.y,.5);assert.equal(data.pearls.y,-4.12);assert.equal(data.pearls.offsetX,.32);assert.equal(data.pearls.z,2.45);
    await p.locator('[data-hardware="clip"]').click();await p.locator('[data-pose="bottom"]').click();await p.waitForTimeout(200);await p.screenshot({path:dir+'/'+name+'-calibration-bottom.png',fullPage:true});
    await p.locator('#resetParams').click();await p.waitForFunction(()=>JSON.parse(document.getElementById('params').value).pearls.y===-4.57&&JSON.parse(document.getElementById('params').value).pearls.offsetX===0&&JSON.parse(document.getElementById('params').value).stud.y===1.6);assert.deepEqual(errors,[]);
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
   }finally{await ctx.close()}
  });
 }
}finally{
 report.passed=report.results.filter(r=>r.status==='pass').length;report.failed=report.results.length-report.passed;
 await fs.writeFile(dir+'/customer-qa.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));await browser.close();
}
if(report.results.length!==14||report.failed)process.exitCode=1;
