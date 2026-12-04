import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const browser=await chromium.launch({executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim(),headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const dir='uiux-02-results',root='http://127.0.0.1:8765/';
const source=await fs.readFile('index.html','utf8');
const anchor='cloudCustomer50();\n})();';
assert.equal(source.split(anchor).length,2,'QA injection anchor');
// Only injected into the localhost CI response; no production test hook.
const instrumented=source.replace(anchor,`cloudCustomer50();\nwindow.__catQa=Object.freeze({snapshot:()=>JSON.stringify({design:designPayload(),state,pair,storage:localStorage.getItem(pairKey),saved:localStorage.getItem(savedKey)}),matches:d=>pair.same===d.same&&JSON.stringify(pair.left.drawing)===JSON.stringify(d.left.drawing)&&JSON.stringify(pair.right.drawing)===JSON.stringify(d.right.drawing),payload:()=>designPayload(),makeFixture:()=>{const d=fullDesign(),ids=d.palette.filter(x=>x.enabled!==false).map(x=>x.id);d.same=false;d.left={...d.left,drawing:[{tool:'brush',color:ids[0],width:6,points:[[60,55],[65,58],[68,60]]}]};d.right={...d.right,drawing:[{tool:'shape',color:ids[1],width:8,points:[[84,55],[96,60],[88,70],[84,55]]}]};d.title='V4 QA fixture';if(!validDesign(d))throw Error('invalid V4 fixture');return d}});\n})();`);
const report={format:'CAT-LAB-UIUX-02-CANDIDATE',baseline:process.env.GITHUB_SHA||'local',results:[],observations:[],releaseEligible:false,limitations:'Chromium only; mobile viewport and touch emulation, mock unavailable API, no real order, no true Safari/Android/QDM embed.'};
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
async function setup(mobile,mode,{failCandidate=false,old=null,cloud=null,viewport=null}={}){
 const context=await browser.newContext({viewport:viewport||(mobile?{width:390,height:844}:{width:1280,height:900}),deviceScaleFactor:mobile?2:1,isMobile:mobile,hasTouch:mobile,acceptDownloads:true});
 const page=await context.newPage(),errors=[],requests=[];
 // Local CI only: count actual draws and explicit WebGL context releases, not merely visible canvas.
 await page.addInitScript(()=>{const stats={created:0,released:0,draws:0},records=new WeakMap(),contexts=new WeakSet();const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){const gl=orig.call(this,type,...args);if(type==='webgl2'&&gl&&!contexts.has(gl)){contexts.add(gl);stats.created++;const rec={draws:0,released:false};records.set(this,rec);this.addEventListener('webglcontextlost',()=>{if(!rec.released){rec.released=true;stats.released++}});const draw=gl.drawElements.bind(gl);gl.drawElements=(...a)=>{const result=draw(...a);rec.draws++;stats.draws++;return result}}return gl};window.__gpuQa={stats,record:c=>records.get(c)||null};});
 page.on('pageerror',e=>errors.push(e.stack||e.message));page.on('request',r=>requests.push({url:r.url(),method:r.method()}));
 await page.route(/^http:\/\/127\.0\.0\.1:8765\/(?:\?.*)?$/,r=>r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:instrumented}));
 await page.route('**/api/studio?**',r=>{const u=new URL(r.request().url());return cloud&&u.searchParams.get('action')==='palette'&&r.request().method()==='GET'?r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(cloud)}):r.fulfill({status:503,contentType:'application/json',body:'{"error":"isolated QA; no real backend"}'})});
 if(failCandidate)await page.route('**/cat-preview-3d-visual-v22.js*',r=>r.abort());
 await page.goto(root+(mode==='v23'?'?preview=visual-v23':mode?'?ui=concept1&preview=visual-v24':'?preview=legacy'),{waitUntil:'domcontentloaded'});
 try{await page.waitForFunction(()=>!!window.__catQa&&!document.getElementById('v42Editor').inert&&!!document.getElementById('cloud50Status'));}catch(e){await page.screenshot({path:dir+'/boot-failure.png',fullPage:true}).catch(()=>{});await context.close();throw Error(String(e)+'; page errors: '+errors.join('; '));}
 if(await page.evaluate(()=>document.documentElement.classList.contains('cat-ui-concept1'))){
  try{assert.ok(await page.evaluate(()=>{const button=document.getElementById('v55Finish3D'),actions=document.querySelector('#v42Finish .c1-finish-main-actions');return button?.isConnected&&actions?.contains(button)&&document.querySelectorAll('#v55Finish3D').length===1&&button.getAttribute('aria-label')==='查看雙耳 3D 預覽'&&!!document.getElementById('cloud50Status')}),'Concept 1 startup: preview button must remain attached, unique and labelled')}
  catch(e){await context.close();throw e}
 }
 if(old){await page.locator('#importDesign').setInputFiles({name:'previous-v4.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(old))});await page.waitForFunction(d=>window.__catQa.matches(d),old);}
 return {context,page,errors,requests};
}
const sizes=[[320,568],[375,667],[390,844],[430,932],[760,900],[761,900],[768,1024],[1280,900],[844,390]];
const core=['#v42Back','#v42DoneTop','#v2PreviewDesktop','#lab46Preview','#lab46Focus','#v42Mode button','#lab53ViewTools button','#drawTool button','#drawUndo','#drawRedo','#lab46Colors','#lab46More','#drawPalette [data-draw-color]'];
const shot=(p,n)=>p.screenshot({path:dir+'/'+n+'.png',animations:'disabled'});
async function measure(p,screen,selectors){
 return p.evaluate(({screen,selectors})=>{
  const box=e=>{const r=e.getBoundingClientRect();return {x:Math.round(r.x*10)/10,y:Math.round(r.y*10)/10,w:Math.round(r.width*10)/10,h:Math.round(r.height*10)/10}};
  const visible=e=>e.getClientRects().length>0&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none';
  const controls=selectors.flatMap(s=>[...document.querySelectorAll(s)].filter(visible).map(e=>{const b=box(e);return {selector:s,id:e.id||null,label:(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,45),...b,firstScreen:b.x>=-1&&b.y>=-1&&b.x+b.w<=innerWidth+1&&b.y+b.h<=innerHeight+1,small:b.w<44||b.h<44}}));
  const svg=document.getElementById('drawSvg'),stage=document.querySelector('.draw-stage'),art=document.getElementById('v2DialogArt');
  let effectiveHead=null;
  if(svg&&visible(svg)){const m=svg.getScreenCTM();if(m){const points=[[33,70],[164,203]].map(([x,y])=>new DOMPoint(x,y).matrixTransform(m));effectiveHead={w:Math.round(Math.abs(points[1].x-points[0].x)*10)/10,h:Math.round(Math.abs(points[1].y-points[0].y)*10)/10,method:'fixed CAT6 nominal artwork rectangle projected by SVG CTM, not measured silhouette'}}}
  return {screen,viewport:{w:innerWidth,h:innerHeight},document:{w:document.documentElement.scrollWidth,h:document.documentElement.scrollHeight},overflowX:Math.max(0,document.documentElement.scrollWidth-innerWidth),mobileClass:document.body.classList.contains('lab46-mobile'),canvas:svg&&visible(svg)?box(svg):null,stage:stage&&visible(stage)?box(stage):null,art:art&&visible(art)?box(art):null,effectiveHead,controls,focus:document.activeElement?.id||null};
 },{screen,selectors});
}
async function stroke(p,mobile,context,tool='brush'){
 await p.locator('#drawTool [data-tool="'+tool+'"]').click();
 await p.locator('#drawSvg').scrollIntoViewIfNeeded();
 const coords=await p.locator('#drawSvg').evaluate(svg=>[[65,55],[68,58],[72,61],[77,62]].map(([x,y])=>{const pt=new DOMPoint(x*1.38,y*1.38+55).matrixTransform(svg.getScreenCTM());return {x:Math.round(pt.x),y:Math.round(pt.y)}}));
 if(mobile){const cdp=await context.newCDPSession(p);try{await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[coords[0]]});for(const pt of coords.slice(1))await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[pt]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}finally{await cdp.detach()}}
 else{await p.mouse.move(coords[0].x,coords[0].y);await p.mouse.down();for(const pt of coords.slice(1))await p.mouse.move(pt.x,pt.y,{steps:4});await p.mouse.up()}
}
const payload=p=>p.evaluate(()=>window.__catQa.payload());
try{
 for(const [width,height] of sizes){
  const name=width+'x'+height,mobile=width<=760||height<500;
  await run(name+' concept1 journey',async()=>{
   const x=await setup(mobile,true,{viewport:{width,height}}),p=x.page,obs={device:name,measurements:[],steps:[]};
   report.observations.push(obs);
   const step=async(n,fn)=>{try{await fn();obs.steps.push({name:n,status:'pass'})}catch(e){obs.steps.push({name:n,status:'fail',message:String(e.message||e)});await shot(p,name+'-failure').catch(()=>{});throw e}};
   try{
    await p.evaluate(()=>window.scrollTo(0,0));await p.waitForTimeout(150);
    assert.ok(await p.evaluate(()=>document.documentElement.classList.contains('cat-ui-concept1')&&getComputedStyle(document.body).getPropertyValue('--c1-primary').trim()==='#78614B'));obs.measurements.push(await measure(p,'editor',core));await shot(p,name+'-editor');const m=obs.measurements[0];assert.equal(m.overflowX,0);if(width<=430){assert.ok(m.effectiveHead.h>=210,'short viewport still crushes artwork');assert.ok(m.canvas.y<=215,'too much space before canvas');const mainTools=m.controls.filter(c=>c.selector==='#drawTool button');assert.ok(mainTools.length>=3&&mainTools.every(c=>c.firstScreen&&!c.small),'primary drawing tools not fully visible');if(width>=375)assert.ok(m.controls.some(c=>c.selector==='#drawPalette [data-draw-color]'&&c.firstScreen),'no first-screen swatch');}
    await step('responsive action placement',async()=>{
     const placement=await p.evaluate(()=>{const done=document.getElementById('v42DoneTop'),preview=document.getElementById('lab46Preview'),dock=document.getElementById('concept1Actions'),head=document.querySelector('#v42Editor .v42-editor-head');return {inDock:dock.contains(done)&&dock.contains(preview),inHead:head.contains(done)&&head.contains(preview),hidden:dock.hidden,afterTools:!!(document.getElementById('v42MobileTools').compareDocumentPosition(dock)&Node.DOCUMENT_POSITION_FOLLOWING),unique:document.querySelectorAll('#v42DoneTop').length===1&&document.querySelectorAll('#lab46Preview').length===1}});
     assert.ok(placement.unique&&placement.afterTools);
     if(width<=760){
      const compact=height<=820||(width>=400&&height<=880);
      assert.ok(compact?placement.inHead&&placement.hidden:placement.inDock&&!placement.hidden,'wrong adaptive action location');
      const a=await measure(p,'primary-actions',['#lab46Preview','#v42DoneTop']);obs.measurements.push(a);
      assert.equal(a.controls.length,2);assert.ok(a.controls.every(c=>!c.small&&c.firstScreen),'primary actions not fully visible');
      assert.ok(await p.evaluate(()=>['lab46Preview','v42DoneTop'].every(id=>{const e=document.getElementById(id),r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})), 'action obstructed');
     }else assert.ok(placement.inHead&&placement.hidden);
    });
    await step('blank default',async()=>{const d=await payload(p);assert.equal(d.left.drawing.length,0);assert.equal(d.right.drawing.length,0);assert.equal(d.left.unpaintedBase,true)});
    await step('select palette',async()=>{
     const originalSwatch=await p.locator('#drawPalette [data-draw-color]').nth(1).elementHandle();
     if(await p.locator('#lab46Colors').isVisible()){
      await p.locator('#lab46Colors').click();obs.measurements.push(await measure(p,'palette',['#lab46Close','#lab46Handle','#lab46Tabs button','#lab46Fullpalette button']));await shot(p,name+'-palette');await p.locator('#lab46Fullpalette [data-lab46-color]').nth(1).click();
     }else await p.locator('#drawPalette [data-draw-color]').nth(1).click();
     assert.ok(await originalSwatch.evaluate(e=>e.isConnected&&e.getAttribute('aria-pressed')==='true'),'selection must reuse original palette node');await originalSwatch.dispose();
     assert.equal(await p.locator('#drawPalette [aria-pressed="true"]').count(),1);
    });
    await step('draw undo redo',async()=>{
     const swatches=await p.locator('#drawPalette [data-draw-color]').elementHandles();
     const before=await payload(p);await stroke(p,mobile,x.context);await p.waitForFunction(n=>window.__catQa.payload().left.drawing.length>n,before.left.drawing.length,{timeout:5000});
     const after=await payload(p);assert.ok(after.left.drawing.length>before.left.drawing.length);await p.locator('#drawUndo').click();assert.deepEqual((await payload(p)).left.drawing,before.left.drawing);await p.locator('#drawRedo').click();assert.deepEqual((await payload(p)).left.drawing,after.left.drawing);
     for(const swatch of swatches){assert.ok(await swatch.evaluate(e=>e.isConnected),'drawing and undo/redo must not rebuild unchanged palette');await swatch.dispose();}
    });
    if(width===390)await step('palette search and session recent selections',async()=>{
     const before=await payload(p);
     await p.locator('#lab46Colors').click();
     const drawer=p.locator('#lab46Fullpalette'),search=p.locator('#c1PaletteSearch'),recent=p.locator('#c1RecentColors');
     const original=await drawer.locator('[data-lab46-color]').evaluateAll(es=>es.map(e=>({id:e.dataset.lab46Color,label:e.getAttribute('aria-label'),color:e.style.background})));
     assert.ok(original.length>=2);
     const picked=original[1];
     assert.ok(await recent.locator('[data-c1-recent]').count()>=1);
     await search.fill('___no_such_color___');assert.equal(await drawer.locator('[data-lab46-color]:visible').count(),0);
     assert.ok((await p.locator('#c1PaletteResult').textContent()).includes('沒有符合'));
     await search.fill(picked.label);assert.ok(await drawer.locator('[data-lab46-color]:visible').count()>=1);
     assert.ok(await drawer.locator('[data-lab46-color]:visible').evaluateAll((es,q)=>es.every(e=>e.getAttribute('aria-label').toLocaleLowerCase().includes(q)),picked.label.toLocaleLowerCase()));
     await search.fill('');assert.equal(await drawer.locator('[data-lab46-color]:visible').count(),original.length);
     await shot(p,name+'-palette-assist');
     await drawer.locator('[data-lab46-color]').nth(0).click();assert.equal(await p.evaluate(()=>document.activeElement.id),'lab46Colors');
     await p.locator('#lab46Colors').click();
     const recentIds=await recent.locator('[data-c1-recent]').evaluateAll(es=>es.map(e=>e.dataset.c1Recent));
     assert.equal(recentIds[0],original[0].id);assert.ok(recentIds.includes(picked.id));assert.equal(new Set(recentIds).size,recentIds.length);
     await recent.locator('[data-c1-recent]').nth(1).click();assert.equal(await p.locator('#drawPalette [aria-pressed="true"]').getAttribute('data-draw-color'),picked.id);
     assert.deepEqual(await payload(p),before,'color selection must not edit artwork');
     assert.deepEqual(await p.locator('#drawPalette [data-draw-color]').evaluateAll(es=>es.map(e=>({id:e.dataset.drawColor,label:e.getAttribute('aria-label'),color:e.style.background}))),original);
    });
    await step('optional real product inspiration and return',async()=>{
     const before=await snapshot(p);
     assert.ok(await p.locator('#v42Editor').isVisible());assert.ok(await p.locator('#catPhotoLink').isVisible());
     await p.locator('#catPhotoLink').click();
     await p.waitForFunction(()=>document.activeElement.id==='cat-color-photos');
     const gallery=p.locator('#cat-color-photos');
     assert.ok(await gallery.evaluate(e=>{const a=e.querySelector('.cat-photo-grid--finished'),b=e.querySelector('.cat-photo-grid:not(.cat-photo-grid--finished)');return !!(a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING)&&e.querySelectorAll('img').length===6}));
     assert.deepEqual(await gallery.locator('.cat-photo-grid--finished img').evaluateAll(es=>es.map(e=>e.getAttribute('src'))),['./assets/cat-finished-calico.webp','./assets/cat-finished-beige.webp','./assets/cat-finished-gray-tabby.webp']);
     await p.waitForFunction(()=>[...document.querySelectorAll('#cat-color-photos .cat-photo-grid--finished img')].every(i=>i.complete&&i.naturalWidth>0),{},{timeout:15000});
     const photo=await measure(p,'inspiration',['#c1InspirationReturn','#cat-color-photos>a']);obs.measurements.push(photo);assert.equal(photo.overflowX,0);assert.ok(photo.controls.every(c=>!c.small));
     await shot(p,name+'-inspiration');
     await p.locator('#c1InspirationReturn').click();assert.equal(await p.evaluate(()=>document.activeElement.id),'v42Editor');assert.equal(await snapshot(p),before);
     await p.evaluate(()=>window.scrollTo(0,0));
    });
    await step('left and right ears',async()=>{
     await p.locator('#v42Mode [data-focus="left"]').click();const d=await payload(p);assert.equal(d.same,false);await p.locator('#v42Mode [data-focus="right"]').click();assert.deepEqual((await payload(p)).left.drawing,d.left.drawing);await p.locator('#v42Mode [data-focus="left"]').click();
    });
    if(await p.locator('#lab53Zoom').isVisible())await step('zoom and reset',async()=>{
     const oldView=await p.locator('#drawSvg').getAttribute('viewBox');await p.locator('#lab53Zoom').click();assert.notEqual(await p.locator('#drawSvg').getAttribute('viewBox'),oldView);await p.locator('#lab53Reset').click();assert.equal(await p.locator('#drawSvg').getAttribute('viewBox'),oldView);
    });
    if(width===390)await step('touch pinch pan cancel and drawing modes',async()=>{
     const p0=await payload(p);
     const svg=p.locator('#drawSvg'),view=()=>svg.getAttribute('viewBox');
     await p.locator('#drawTool [data-tool="brush"]').click();await svg.scrollIntoViewIfNeeded();
     const originalView=await view();
     const point=async(x,y)=>svg.evaluate((e,[x,y])=>{const r=e.getBoundingClientRect();return {x:Math.round(r.left+r.width*x),y:Math.round(r.top+r.height*y)}},[x,y]);
     const cdp=await x.context.newCDPSession(p);
     const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
     try{
      const a={...await point(.42,.49),id:0},b={...await point(.58,.49),id:1};
      await send('touchStart',[a]);await send('touchStart',[a,b]);
      await send('touchMove',[{...await point(.27,.49),id:0},{...await point(.73,.49),id:1}]);await send('touchEnd',[]);
      assert.notEqual(await view(),originalView,'pinch did not zoom');
      assert.deepEqual(await payload(p),p0,'second finger committed a paint stroke');
      const zoomed=await view();await p.locator('#lab53Pan').click();await svg.scrollIntoViewIfNeeded();
      await send('touchStart',[{...await point(.48,.48),id:0}]);await send('touchMove',[{...await point(.60,.55),id:0}]);await send('touchEnd',[]);
      assert.notEqual(await view(),zoomed,'pan did not move viewport');assert.deepEqual(await payload(p),p0,'pan changed artwork');
      await p.locator('#lab53Pan').click();await p.locator('#lab53Reset').click();assert.equal(await view(),originalView);
      await svg.scrollIntoViewIfNeeded();await send('touchStart',[{...await point(.48,.48),id:0}]);await send('touchMove',[{...await point(.55,.55),id:0}]);await send('touchCancel',[]);
      assert.deepEqual(await payload(p),p0,'cancelled stroke persisted');
     }finally{await cdp.detach()}
     for(const tool of ['shape','erase']){
      await stroke(p,true,x.context,tool);
      await p.waitForFunction(n=>window.__catQa.payload().left.drawing.length>n,p0.left.drawing.length,{timeout:5000});
      assert.equal((await payload(p)).left.drawing.at(-1).tool,tool);
      await p.locator('#drawUndo').click();assert.deepEqual((await payload(p)).left.drawing,p0.left.drawing);
     }
     await p.locator('#lab46Focus').click();assert.equal(await p.locator('#lab46Focus').getAttribute('aria-pressed'),'true');await p.locator('#lab46Focus').click();assert.equal(await p.locator('#lab46Focus').getAttribute('aria-pressed'),'false');
     await p.locator('#lab46Colors').click();assert.equal(await p.locator('#v42Editor .v42-canvas').evaluate(e=>e.inert),true);await p.keyboard.press('Escape');assert.equal(await p.locator('#v42Editor .v42-canvas').evaluate(e=>e.inert),false);assert.equal(await p.evaluate(()=>document.activeElement.id),'lab46Colors');
     // Height change must keep a single action node and artwork unchanged.
     const beforeResize=await payload(p);
     await p.setViewportSize({width:390,height:650});
     await p.waitForFunction(()=>document.querySelector('.v42-editor-head.concept1-compact-actions')?.contains(document.getElementById('v42DoneTop'))&&document.getElementById('concept1Actions').hidden);
     await p.evaluate(()=>window.scrollTo(0,0));const short=await measure(p,'short-resize',['#lab46Preview','#v42DoneTop']);assert.ok(short.controls.length===2&&short.controls.every(c=>c.firstScreen&&!c.small));
     await p.setViewportSize({width:390,height:844});
     await p.waitForFunction(()=>document.getElementById('concept1Actions').contains(document.getElementById('v42DoneTop'))&&!document.getElementById('concept1Actions').hidden);
     assert.deepEqual(await payload(p),beforeResize);
     await p.setViewportSize({width:800,height:900});await p.waitForFunction(()=>!document.body.classList.contains('lab46-mobile')&&document.getElementById('concept1Actions').hidden&&document.querySelector('.v42-editor-head').contains(document.getElementById('v42DoneTop')));
     await p.setViewportSize({width:390,height:844});await p.waitForFunction(()=>document.body.classList.contains('lab46-mobile')&&document.getElementById('concept1Actions').contains(document.getElementById('v42DoneTop')));
     assert.deepEqual((await payload(p)).left.drawing,p0.left.drawing);await p.evaluate(()=>window.scrollTo(0,0));await shot(p,name+'-workspace');
    });
    await step('3D hardware and return',async()=>{
     const before=await snapshot(p);await p.locator(await p.locator('#lab46Preview').isVisible()?'#lab46Preview':'#v2PreviewDesktop').click();await p.locator('#v2Dialog [data-v2-view="3d"]').click();await waitCanvas(p,'visual-v23',true);await p.locator('[data-v24-hardware="stud"]').click();await waitCanvas(p,'visual-v23',false);
     await p.locator('#v2Dialog').evaluate(e=>e.scrollTop=0);
     const previewLayout=await p.evaluate(()=>{const d=document.getElementById('v2Dialog'),a=document.getElementById('v2DialogArt'),m=d.querySelector('[aria-label="預覽模式"]'),h=document.getElementById('v24Hardware'),v=document.getElementById('c1ViewAngles'),r=a.getBoundingClientRect();return {ordered:!!(m.compareDocumentPosition(a)&Node.DOCUMENT_POSITION_FOLLOWING)&&!!(a.compareDocumentPosition(h)&Node.DOCUMENT_POSITION_FOLLOWING)&&!!(h.compareDocumentPosition(v)&Node.DOCUMENT_POSITION_FOLLOWING),height:r.height,top:r.top,bottom:r.bottom,unique:d.querySelectorAll('#v24Side').length===1&&d.querySelectorAll('#v2ResetOrbit').length===1}});
     assert.ok(previewLayout.ordered&&previewLayout.unique);if(width<=760&&height>=568){assert.ok(previewLayout.top<220&&previewLayout.bottom<=height+1,'product not visible near top');assert.ok(previewLayout.height>=210);}
     const product=await measure(p,'3d-stud',['#v2Dialog .catux-close','#v2Dialog .v2-options button']);obs.measurements.push(product);await shot(p,name+'-3d-stud');
     const essential=product.controls.filter(c=>['c1Front','v24Side','c1Back','v2ResetOrbit'].includes(c.id)||['純貓頭','耳夾版','耳針版'].includes(c.label));
     if((width<=430&&height>=568)||(width>=600&&height<=500)){
      assert.equal(essential.length,7,'missing essential product actions');assert.ok(essential.every(c=>c.firstScreen&&!c.small),'product controls outside first screen');
      assert.ok(await p.evaluate(()=>[...document.querySelectorAll('#v24Hardware button,#c1ViewAngles button')].filter(e=>!e.hidden).every(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})), 'product control obstructed');
     }
     if(width>=600&&height<=500){assert.ok(await p.evaluate(()=>{const a=document.querySelector('.c1-preview-stage').getBoundingClientRect(),b=document.querySelector('.c1-preview-actions').getBoundingClientRect();return a.right<=b.left&&Math.abs(a.top-b.top)<2}),'landscape columns overlap');}
     const renderCanvas=p.locator('#v2DialogArt canvas');
     await p.locator('#c1Front').click();await p.waitForTimeout(150);const front=await renderCanvas.screenshot();
     await p.locator('#v24Side').click();await p.waitForTimeout(150);const side=await renderCanvas.screenshot();await shot(p,name+'-3d-side');
     await p.locator('#c1Back').click();await p.waitForTimeout(150);const back=await renderCanvas.screenshot();
     assert.notDeepEqual(front,side,'side shortcut did not change displayed pixels');assert.notDeepEqual(front,back,'back shortcut did not change displayed pixels');
     await p.locator('#c1Front').click();await p.waitForTimeout(120);
     if(width===390){await p.locator('#v55Separate').click();await p.locator('#v55ActiveR').click();await p.keyboard.press('ArrowRight');await p.locator('#v55Link').click();await p.locator('#v2Dialog [data-v2-view="base"]').click();await waitCanvas(p,'visual-v23',true);assert.ok(await p.locator('#v24Hardware').isHidden());await p.locator('#c1Back').click();await p.locator('#v2Dialog [data-v2-view="3d"]').click();await waitCanvas(p,'visual-v23',false);}
     await p.locator('[data-v24-hardware="clip"]').click();await p.locator('#v2ResetOrbit').click();await p.waitForTimeout(150);await shot(p,name+'-3d-clip');await close(p);assert.equal(await snapshot(p),before);
    });
    await step('finish and share',async()=>{
     const before=await payload(p);await p.locator('#v42DoneTop').click();await p.locator('#v42Name').fill('UIUX QA');await p.locator('#v42Name').blur();await p.evaluate(()=>window.scrollTo(0,0));obs.measurements.push(await measure(p,'finish',['#v55Finish3D','#v42Order','#v42SaveFinal','#v42Share','#v42EditAgain','#v42FinishGallery']));await shot(p,name+'-finish');
     const finish=obs.measurements.at(-1);
     assert.ok(finish.controls.every(c=>!c.small),'finish action target too small');
     if(width<=430||(width>=600&&height<=500)){const primary=finish.controls.filter(c=>['v55Finish3D','v42SaveFinal','v42Share'].includes(c.id));assert.equal(primary.length,3);assert.ok(primary.every(c=>c.firstScreen&&!c.small),'preview/save/share outside first screen');assert.ok(await p.evaluate(()=>['v55Finish3D','v42SaveFinal','v42Share'].every(id=>{const e=document.getElementById(id),r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))})),'finish action obstructed');}
     assert.ok(await p.locator('#c1CollectionStatus').textContent().then(t=>t.includes('尚未收藏')));
     await p.locator('#v42SaveFinal').click();await p.waitForFunction(()=>document.getElementById('c1CollectionStatus').textContent==='已收藏於此裝置');
     if(width===390){
      await p.locator('#v42Name').fill('UIUX QA renamed');await p.waitForFunction(()=>document.getElementById('c1CollectionStatus').textContent.includes('名稱已修改'));
      // Fail only the collection key in this isolated browser, not real storage.
      await p.evaluate(()=>{const orig=Storage.prototype.setItem;window.__restoreCollectionQA=()=>{Storage.prototype.setItem=orig;delete window.__restoreCollectionQA};Storage.prototype.setItem=function(key,value){if(key==='mb-cat-v4-saved')throw new DOMException('QA quota','QuotaExceededError');return orig.call(this,key,value)}});
      try{await p.locator('#v42SaveFinal').click();await p.waitForFunction(()=>document.getElementById('c1CollectionStatus').textContent.includes('本次未能收藏'));assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v4-saved'))[0].title),'UIUX QA');}finally{await p.evaluate(()=>window.__restoreCollectionQA())}
      await p.locator('#v42SaveFinal').click();await p.waitForFunction(()=>document.getElementById('c1CollectionStatus').textContent==='已收藏於此裝置');
      await p.locator('#v42FinishGallery').click();assert.ok(await p.locator('#c1GalleryCount').textContent().then(t=>t.includes('1 / 30')));
      assert.equal(await p.locator('#v42GalleryGrid .v42-gallery-card').count(),1);assert.ok(await p.locator('#v42GalleryGrid').textContent().then(t=>t.includes('UIUX QA renamed')));await shot(p,name+'-gallery');
      await p.locator('[data-del42="0"]').click();await shot(p,name+'-delete-confirm');assert.equal(await p.locator('#catuxDialog .catux-mark').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(243, 224, 225)');await p.locator('#catuxDialog .catux-action').filter({hasText:'保留作品'}).click();assert.equal(await p.locator('#v42GalleryGrid .v42-gallery-card').count(),1);
      await p.locator('#v42GalleryBack').click();assert.ok(await p.locator('#v42Finish').isVisible());assert.deepEqual(await payload(p),before);
     }await p.locator('#v42Share').click();await p.waitForFunction(()=>document.getElementById('cardPreview')?.naturalWidth===1080&&!document.getElementById('cardDownload').disabled,{},{timeout:30000});await shot(p,name+'-share');assert.ok(await p.locator('.c1-share-dialog').isVisible());
     if(width===390||width===1280){
      const download=async(format,artMode,height)=>{await chooseVisible(p,'cardFormat',format);await chooseVisible(p,'cardArtwork',artMode);await p.waitForFunction(h=>{const i=document.getElementById('cardPreview');return !document.getElementById('cardDownload').disabled&&i.complete&&i.naturalWidth===1080&&i.naturalHeight===h},height,{timeout:30000});const dl=p.waitForEvent('download');await p.locator('#cardDownload').click();const f=await dl;assert.ok(f.suggestedFilename().includes('_'+format+'_'+artMode));const bytes=await fs.readFile(await f.path());assert.equal(bytes.readUInt32BE(16),1080);assert.equal(bytes.readUInt32BE(20),height);await f.saveAs(dir+'/'+name+'-'+format+'-'+artMode+'.png');};
      await download('feed','design',1350);await download('story','3d',1920);
     }
     if(width===390){
      await p.evaluate(()=>{const orig=HTMLCanvasElement.prototype.toBlob;window.__restoreCardQA=()=>{HTMLCanvasElement.prototype.toBlob=orig;delete window.__restoreCardQA};HTMLCanvasElement.prototype.toBlob=function(cb,...args){if(this.width===1080){queueMicrotask(()=>cb(null));return}return orig.call(this,cb,...args)}});
      try{await chooseVisible(p,'cardArtwork','design');await p.waitForFunction(()=>!document.getElementById('c1CardRetry').hidden);assert.ok(await p.locator('#cardDownload').isDisabled());assert.ok(await p.locator('#cardShare').isDisabled());}finally{await p.evaluate(()=>window.__restoreCardQA())}
      await p.locator('#c1CardRetry').click();await p.waitForFunction(()=>document.getElementById('cardPreview')?.naturalWidth===1080&&!document.getElementById('cardDownload').disabled&&document.getElementById('c1CardRetry').hidden);
     }
     await p.locator('#cardClose').click();
     await p.locator('#v42Order').click();assert.ok(await p.locator('#v42OrderPanel').isVisible());await p.locator('#v42EditAgain').click();assert.deepEqual(await payload(p),before);
     if(width===390){const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v4-saved'))[0]);await p.locator('#v42Back').click();await p.locator('#importDesign').setInputFiles({name:'uiux-collection.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(saved))});await p.waitForFunction(d=>window.__catQa.matches(d),saved);assert.ok(await p.locator('#v42Editor').isVisible());assert.equal(await p.locator('#v42Name').inputValue(),'UIUX QA renamed');}
    });
    await step('layout overflow and minimum preview targets',async()=>{for(const m of obs.measurements)assert.equal(m.overflowX,0,m.screen);const art=obs.measurements.find(m=>m.screen==='3d-stud');assert.ok(art.controls.every(c=>!c.small),'preview control below 44px');if(width<=760){assert.ok(await p.evaluate(()=>{const a=document.getElementById('v42MobileTools'),b=document.getElementById('lab53ViewTools');return !!(a.compareDocumentPosition(b)&Node.DOCUMENT_POSITION_FOLLOWING)}));}});
    await step('isolated no real order',async()=>{assert.deepEqual(x.errors,[]);assert.ok(!x.requests.some(r=>r.method==='POST'&&r.url.includes('/api/studio')))});
   }finally{await x.context.close()}
  });
 }
}finally{
 report.passed=report.results.filter(r=>r.status==='pass').length;report.failed=report.results.length-report.passed;
 await fs.writeFile(dir+'/report.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify({format:report.format,passed:report.passed,failed:report.failed,results:report.results,measurements:report.observations.map(o=>({device:o.device,screens:o.measurements.map(m=>({screen:m.screen,viewport:m.viewport,overflowX:m.overflowX,canvas:m.canvas,effectiveHead:m.effectiveHead,art:m.art,controlCount:m.controls.length,small:m.controls.filter(c=>c.small).map(c=>({label:c.label,w:c.w,h:c.h})),belowFold:m.controls.filter(c=>!c.firstScreen).map(c=>c.label)})),steps:o.steps}))}));
 await browser.close();
 if(report.failed||report.results.length!==sizes.length)process.exitCode=1;
}
