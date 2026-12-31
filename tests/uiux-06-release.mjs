import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const browser=await chromium.launch({executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim(),headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const dir='uiux-06-results',root='http://127.0.0.1:8765/';
const source=await fs.readFile('index.html','utf8');
const anchor='cloudCustomer50();';
assert.equal(source.split(anchor).length,2,'QA injection anchor');
// Only injected into the localhost CI response; no production test hook.
const instrumented=source.replace(anchor,`cloudCustomer50();\nwindow.__catQa=Object.freeze({snapshot:()=>JSON.stringify({design:designPayload(),state,pair,storage:localStorage.getItem(pairKey),saved:localStorage.getItem(savedKey)}),matches:d=>pair.same===d.same&&JSON.stringify(pair.left.drawing)===JSON.stringify(d.left.drawing)&&JSON.stringify(pair.right.drawing)===JSON.stringify(d.right.drawing),payload:()=>designPayload(),previewFlags:()=>({public2D:customer2DOnly,physical:physicalPreview19,visual:visualPreview23,stud:studTrial24}),makeFixture:()=>{const d=fullDesign(),ids=d.palette.filter(x=>x.enabled!==false).map(x=>x.id);d.same=false;d.left={...d.left,drawing:[{tool:'brush',color:ids[0],width:6,points:[[60,55],[65,58],[68,60]]}]};d.right={...d.right,drawing:[{tool:'shape',color:ids[1],width:8,points:[[84,55],[96,60],[88,70],[84,55]]}]};d.title='V4 QA fixture';if(!validDesign(d))throw Error('invalid V4 fixture');return d}});`);
const report={format:'CAT-LAB-UIUX-06-RELEASE',baseline:process.env.GITHUB_SHA||'local',results:[],observations:[],releaseEligible:false,limitations:'Chromium only; mobile viewport and touch emulation, mock unavailable API, no real order, no true Safari/Android/QDM embed.'};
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
async function setup(mobile,mode,{failCandidate=false,old=null,cloud=null,cloudDelay=0,viewport=null}={}){
 const context=await browser.newContext({viewport:viewport||(mobile?{width:390,height:844}:{width:1280,height:900}),deviceScaleFactor:mobile?2:1,isMobile:mobile,hasTouch:mobile,acceptDownloads:true});
 const page=await context.newPage(),errors=[],requests=[];
 // Local CI only: count actual draws and explicit WebGL context releases, not merely visible canvas.
 await page.addInitScript(()=>{const stats={created:0,released:0,draws:0},records=new WeakMap(),contexts=new WeakSet();const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){const gl=orig.call(this,type,...args);if(type==='webgl2'&&gl&&!contexts.has(gl)){contexts.add(gl);stats.created++;const rec={draws:0,released:false};records.set(this,rec);this.addEventListener('webglcontextlost',()=>{if(!rec.released){rec.released=true;stats.released++}});const draw=gl.drawElements.bind(gl);gl.drawElements=(...a)=>{const result=draw(...a);rec.draws++;stats.draws++;return result}}return gl};window.__gpuQa={stats,record:c=>records.get(c)||null};});
 page.on('pageerror',e=>errors.push(e.stack||e.message));page.on('request',r=>requests.push({url:r.url(),method:r.method()}));
 await page.route(/^http:\/\/127\.0\.0\.1:8765\/(?:\?.*)?$/,r=>r.fulfill({status:200,contentType:'text/html; charset=utf-8',body:instrumented}));
 await page.route('**/api/studio?**',async r=>{const u=new URL(r.request().url());if(cloud&&u.searchParams.get('action')==='palette'&&r.request().method()==='GET'){if(cloudDelay)await new Promise(resolve=>setTimeout(resolve,cloudDelay));try{await r.fulfill({status:200,contentType:'application/json',body:JSON.stringify(cloud)})}catch(e){if(!cloudDelay)throw e;}return;}await r.fulfill({status:503,contentType:'application/json',body:'{"error":"isolated QA; no real backend"}'})});
 if(failCandidate)await page.route('**/cat-preview-3d-visual-v22.js*',r=>r.abort());
 await page.goto(root+(mode==='plain'?'?ui=legacy':mode==='root'?'':mode==='mvp'?'?release=mvp':mode==='2d'?'?ui=concept1':mode==='v23'?'?preview=visual-v23':mode?'?ui=concept1&preview=visual-v24':'?preview=legacy'),{waitUntil:'domcontentloaded'});
 try{await page.waitForFunction(()=>!!window.__catQa&&!document.getElementById('v42Editor').inert&&!!document.getElementById('cloud50Status'));}catch(e){await page.screenshot({path:dir+'/boot-failure.png',fullPage:true}).catch(()=>{});await context.close();throw Error(String(e)+'; page errors: '+errors.join('; '));}
 if(await page.evaluate(()=>document.documentElement.classList.contains('cat-ui-concept1'))){
  try{assert.ok(await page.evaluate(()=>{const button=document.getElementById('v55Finish3D'),actions=document.querySelector('#v42Finish .c1-finish-preview-settings')||document.querySelector('#v42Finish .c1-finish-main-actions');return button?.isConnected&&actions?.contains(button)&&document.querySelectorAll('#v55Finish3D').length===1&&['查看雙耳 3D 預覽','顯示珍珠配件'].includes(button.getAttribute('aria-label'))&&!!document.getElementById('cloud50Status')}),'Concept 1 startup: preview button must remain attached, unique and labelled')}
  catch(e){await context.close();throw e}
 }
 if(old){await page.locator('#importDesign').setInputFiles({name:'previous-v4.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(old))});await page.waitForFunction(d=>window.__catQa.matches(d),old);}
 return {context,page,errors,requests};
}

const readPayload=p=>p.evaluate(()=>window.__catQa.payload());
const settle=p=>p.waitForFunction(()=>!!window.__catQa&&!document.getElementById('v42Editor').inert&&!!document.getElementById('cloud50Status'));
const checkUI=async(p,concept)=>{
 const state=await p.evaluate(()=>({enabled:document.documentElement.classList.contains('cat-ui-concept1'),primary:getComputedStyle(document.body).getPropertyValue('--c1-primary').trim(),mvp:document.documentElement.classList.contains('cat-mvp'),dock:!!document.getElementById('concept1Actions'),finish:!!document.getElementById('c1CollectionStatus')}));
 assert.equal(state.enabled,concept);assert.equal(state.dock,concept);assert.equal(state.finish,concept);assert.equal(state.primary,concept?(state.mvp?'#386653':'#78614B'):'');
};
const isolated=x=>{assert.deepEqual(x.errors,[]);assert.ok(!x.requests.some(r=>r.method==='POST'&&r.url.includes('/api/studio')))};
let old;
try{
 await run('root defaults to MVP and explicit legacy/Concept 1 remain available',async()=>{
  const x=await setup(false,'root'),p=x.page;
  try{await checkUI(p,true);assert.equal(await p.locator('html.cat-mvp.cat-clay').count(),1);const start=p.locator('#catB02Start');assert.equal(await start.evaluate(el=>getComputedStyle(el).backgroundColor),'rgb(92, 53, 64)');await start.click();old=await p.evaluate(()=>window.__catQa.makeFixture());assert.equal(old.version,4);
   await p.goto(root+'?ui=concept1');await settle(p);await checkUI(p,true);
   await p.goto(root+'?ui=legacy');await settle(p);await checkUI(p,false);isolated(x);
  }finally{await x.context.close()}
 });
 for(const mobile of [true,false]){
  const device=mobile?'mobile':'desktop';
  await run(device+' historical palette and saved work survive switching UI and reload',async()=>{
   assert.ok(old);const previous=structuredClone(old),custom='qa_historical_pigment';previous.palette.push({id:custom,name:'QA historical',hex:'#A1B2C3',enabled:true,code:''});previous.left.drawing[0].color=custom;previous.title='Historical work QA';
   const x=await setup(mobile,true,{old:previous}),p=x.page;
   try{
    await checkUI(p,true);const original=await readPayload(p);
    assert.equal(original.palette.find(c=>c.id===custom).hex,'#A1B2C3');
    const swatch=p.locator('#drawPalette [data-draw-color="'+custom+'"]');
    const first=await swatch.elementHandle();assert.equal(await swatch.evaluate(e=>e.style.backgroundColor),'rgb(161, 178, 195)');
    const changed=structuredClone(previous);const pigment=changed.palette.find(c=>c.id===custom);pigment.name='QA changed pigment';pigment.hex='#D2B3A4';
    changed.palette.push({id:'qa_disabled_pigment',name:'QA disabled',hex:'#123456',enabled:false,code:''});
    const importFixture=async d=>p.locator('#importDesign').setInputFiles({name:'palette-cache-qa.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});
    await importFixture(changed);await p.waitForFunction(()=>document.querySelector('#drawPalette [data-draw-color="qa_historical_pigment"]')?.getAttribute('aria-label')==='QA changed pigment');
    assert.equal(await swatch.evaluate(e=>e.style.backgroundColor),'rgb(210, 179, 164)');assert.equal(await p.locator('#drawPalette [data-draw-color="qa_disabled_pigment"]').count(),0);assert.equal(await first.evaluate(e=>e.isConnected),false);await first.dispose();
    await importFixture(previous);await p.waitForFunction(()=>document.querySelector('#drawPalette [data-draw-color="qa_historical_pigment"]')?.getAttribute('aria-label')==='QA historical');
    assert.deepEqual(await readPayload(p),original);assert.equal(await swatch.evaluate(e=>e.style.backgroundColor),'rgb(161, 178, 195)');
    await p.locator('#v42DoneTop').click();await p.locator('#v42SaveFinal').click();
    await p.waitForFunction(()=>document.getElementById('c1CollectionStatus').textContent==='已收藏於此裝置');
    const saved=await p.evaluate(()=>localStorage.getItem('mb-cat-v4-saved'));assert.ok(saved);
    for(const [query,concept] of [['?ui=legacy&preview=visual-v24',false],['?ui=concept1&preview=visual-v24',true]]){
     await p.goto(root+query);await settle(p);await checkUI(p,concept);
     assert.equal(await p.evaluate(()=>localStorage.getItem('mb-cat-v4-saved')),saved);
     await p.locator('#v42Back').click();await p.locator('[data-open42="0"]').click();
     assert.deepEqual(await readPayload(p),original);
     assert.equal(await p.locator('#v42Name').inputValue(),previous.title);
    }
    isolated(x);
   }finally{await x.context.close()}
  });
  await run(device+' Concept 1 renderer import failure returns to 2D',async()=>{
   assert.ok(old);const x=await setup(mobile,true,{old,failCandidate:true}),p=x.page;
   try{const before=await snapshot(p);await p.locator(mobile?'#lab46Preview':'#v2PreviewDesktop').click();await p.locator('#v2Dialog [data-v2-view="3d"]').click();
    await p.waitForFunction(()=>document.getElementById('v2OrbitStatus').textContent.includes('已切回設計圖')&&!!document.querySelector('#v2DialogArt svg'));
    assert.ok(await p.locator('#c1ViewAngles').isHidden());await p.screenshot({path:dir+'/'+device+'-fallback.png'});await close(p);assert.equal(await snapshot(p),before);isolated(x);
   }finally{await x.context.close()}
  });
  await run(device+' repeated Concept 1 WebGL previews release resources and preserve work',async()=>{
   assert.ok(old);const x=await setup(mobile,true,{old}),p=x.page;
   try{const before=await snapshot(p),stats=await p.evaluate(()=>({...window.__gpuQa.stats}));const rows=[];
    for(let i=0;i<3;i++){
     await p.locator(mobile?'#lab46Preview':'#v2PreviewDesktop').click();await p.locator('#v2Dialog [data-v2-view="3d"]').click();await waitCanvas(p,'visual-v23',true);
     await p.waitForFunction(()=>window.__gpuQa.record(document.querySelector('#v2DialogArt canvas'))?.draws>0);
     const canvas=p.locator('#v2DialogArt canvas'),draws=await canvas.evaluate(c=>window.__gpuQa.record(c).draws);
     await p.locator('#c1Back').click();await p.waitForFunction(n=>window.__gpuQa.record(document.querySelector('#v2DialogArt canvas'))?.draws>n,draws);
     await p.locator('#c1Front').click();await close(p);
     await p.waitForFunction(n=>window.__gpuQa.stats.released>=n,stats.released+i+1,{timeout:10000});
     assert.equal(await snapshot(p),before);rows.push(await p.evaluate(()=>({...window.__gpuQa.stats})));
    }
    const end=rows.at(-1);assert.equal(end.created-stats.created,3);assert.equal(end.released-stats.released,3);
    report.observations.push({device,cycles:rows});isolated(x);
   }finally{await x.context.close()}
  });
 }
 for(const mobile of [true,false]){
  const device=mobile?'mobile':'desktop';
  await run(device+' unsaved draft reload, backup, recovery and storage failure',async()=>{
   assert.ok(old);const previous=structuredClone(old);previous.title='Unsaved recovery QA';
   const x=await setup(mobile,true,{old:previous}),p=x.page;
   try{
    const original=await readPayload(p);
    assert.equal(await p.locator('#c1DraftStatus').getAttribute('data-state'),'saved');
    assert.equal(await p.locator('#c1DraftStatus').textContent(),'已自動保存到這台裝置');
    await p.reload({waitUntil:'domcontentloaded'});await settle(p);
    const blank=await readPayload(p);assert.equal(blank.left.unpaintedBase,true);assert.equal(blank.left.drawing.length,0);
    await p.locator('#v42Back').click();assert.ok(await p.locator('#c1PreviousDraftInfo').textContent().then(t=>t.includes(previous.title)));
    const download=p.waitForEvent('download');await p.locator('#c1PreviousDraftBackup').click();const file=await download;const saved=JSON.parse(await fs.readFile(await file.path(),'utf8'));assert.equal(saved.title,previous.title);assert.deepEqual(saved.left,original.left);assert.deepEqual(saved.right,original.right);assert.deepEqual(saved.palette,original.palette);
    await p.locator('#v43RestoreDraft').click();await p.waitForFunction(d=>window.__catQa.matches(d),previous);assert.deepEqual(await readPayload(p),original);assert.equal(await p.locator('#v42Name').inputValue(),previous.title);
    const prior=await p.evaluate(()=>localStorage.getItem('mb-cat-v4-pair'));
    await p.evaluate(()=>{const orig=Storage.prototype.setItem;window.__restoreDraftQA=()=>{Storage.prototype.setItem=orig;delete window.__restoreDraftQA};Storage.prototype.setItem=function(k,v){if(k==='mb-cat-v4-pair')throw new DOMException('QA quota','QuotaExceededError');return orig.call(this,k,v)}});
    await p.locator('#v42DoneTop').click();
    try{
     await p.locator('#v42Name').fill('Unsaved rename QA');assert.equal(await p.locator('#c1DraftStatus').getAttribute('data-state'),'failed');
     assert.equal(await p.evaluate(()=>localStorage.getItem('mb-cat-v4-pair')),prior);
     await p.locator('#v42EditAgain').click();const dl=p.waitForEvent('download');await p.locator('#c1DraftExport').click();const out=await dl;assert.equal(JSON.parse(await fs.readFile(await out.path(),'utf8')).title,'Unsaved rename QA');
    }finally{await p.evaluate(()=>window.__restoreDraftQA())}
    await p.locator('#v42DoneTop').click();await p.locator('#v42Name').fill('Recovered write QA');assert.equal(await p.locator('#c1DraftStatus').getAttribute('data-state'),'saved');
    assert.equal(await p.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')).draftTitle),'Recovered write QA');
    await p.locator('#v42EditAgain').click();await p.locator('#v42Back').click();await p.locator('#v43RestoreDraft').click();
    await p.locator('#catuxDialog .catux-action').filter({hasText:'保留目前作品'}).click();
    assert.ok(await p.locator('#v42Gallery').isVisible());await p.locator('#v42GalleryBack').click();assert.equal(await p.locator('#v42Name').inputValue(),'Recovered write QA');assert.deepEqual(await readPayload(p),original);
    await p.screenshot({path:dir+'/'+device+'-draft-recovered.png'});isolated(x);
   }finally{await x.context.close()}
  });
 }

 // Public route must be verified at every supported viewport, in addition to the retained explicit 3D tests.
 const publicViewports=[[320,568,true],[375,667,true],[390,844,true],[430,932,true],[760,900,true],[761,900,true],[768,1024,true],[1280,900,true],[844,390,true]];
 for(const [width,height,concept,mvp=false] of [...publicViewports,[1280,900,false],...publicViewports.map(v=>[...v,true])]){
  const mobile=width<=760||height<500,name=width+'x'+height+(mvp?'-mvp':concept?'-concept1':'-default');
  await run(name+' public 2D preview, pearl toggle and exports',async()=>{
   const cloud=mvp&&[320,390,760,768].includes(width)?{version:'00000000-0000-4000-8000-000000000001',palette:[...old.palette,{id:'qa_mvp_pigment',name:'QA only',hex:'#A1B2C3',enabled:true}],geometry:old.geometry}:null;
   const x=await setup(mobile,mvp?'mvp':concept?'2d':'plain',{viewport:{width,height},cloud}),p=x.page;
   if(mvp){await p.locator('[data-tool=bucket][data-ready=true]').waitFor();assert.equal(await p.locator('#catCandidateInspiration').count(),1);assert.equal(await p.locator('#cloud50Submit').count(),0);assert.equal(await p.locator('.cloud50-bar').isVisible(),!cloud);assert.equal((await readPayload(p)).palette.some(c=>c.id==='qa_mvp_pigment'),!!cloud);}
   const obs={device:name,public2D:true,screens:[]};report.observations.push(obs);
   const shot=label=>p.screenshot({path:dir+'/'+name+'-'+label+'.png',animations:'disabled'});
   try{
    const before=await readPayload(p);
    const count=async(selector,n)=>assert.equal(await p.locator(selector+' [data-pearl2d] circle').count(),n);
    const fit=async(selector,n)=>{
     const rows=await p.locator(selector+' [data-pearl2d] circle').evaluateAll(es=>es.map(e=>{
      const r=e.getBoundingClientRect(),svg=e.ownerSVGElement,b=svg.getBoundingClientRect(),group=e.parentElement;
      return {r:{x:r.x,y:r.y,w:r.width,h:r.height},within:r.left>=b.left-1&&r.top>=b.top-1&&r.right<=b.right+1&&r.bottom<=b.bottom+1,center:group.getAttribute('data-pearl2d')!==null};
     }));assert.equal(rows.length,n);assert.ok(rows.every(r=>r.within&&r.r.w>0&&r.r.h>0&&r.center),selector+' pearl clipping or missing geometry');return rows;
    };
    const measure=async(screen,selectors)=>{
     const row=await p.evaluate(({screen,selectors})=>({screen,overflowX:Math.max(0,document.documentElement.scrollWidth-innerWidth),controls:selectors.flatMap(sel=>[...document.querySelectorAll(sel)].filter(e=>e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return {id:e.id,label:e.textContent.trim(),w:r.width,h:r.height,firstScreen:r.left>=-1&&r.top>=-1&&r.right<=innerWidth+1&&r.bottom<=innerHeight+1}}))}),{screen,selectors});
     obs.screens.push(row);assert.equal(row.overflowX,0);assert.ok(row.controls.every(c=>c.w>=43.9&&c.h>=43.9),screen+' small control');
     return row;
    };
    const nose=()=>p.locator('#v2DialogArt [data-cat-nose]').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v*10)/10)}));
    await count('#drawSvg',3);await fit('#drawSvg',3);await shot('editor');
    if(concept&&(width===320||width===390)){
     // Inspect the actual public 2D auxiliary controls, not only the engineering preview route.
     await p.locator('#lab46Colors').click();
     const drawer=p.locator('#lab46Fullpalette'),search=p.locator('#c1PaletteSearch');
     assert.ok(await search.isVisible());assert.equal(await p.locator('#lab46Handle').evaluate(e=>getComputedStyle(e,'::before').backgroundColor),mvp?'rgb(213, 222, 208)':'rgb(217, 207, 194)');
     const swatches=await drawer.locator('[data-lab46-color]').evaluateAll(es=>es.map(e=>[e.dataset.lab46Color,e.style.background]));
     assert.ok(swatches.length>1);
     const colors=await drawer.locator('[data-lab46-color]').first().evaluate(e=>{const r=e.getBoundingClientRect(),b=e.closest('.v42-controls').getBoundingClientRect();return {w:r.width,h:r.height,firstVisible:r.bottom<=Math.min(b.bottom,innerHeight)+1&&r.top>=b.top-1}});
     obs.screens.push({screen:'compact-palette',...colors});assert.ok(colors.w>=44&&colors.h>=44);
     await shot('palette');await p.locator('#lab46Close').click();
     await p.locator('#lab46Size').click();assert.ok(await p.locator('#drawSize').isVisible());assert.equal(await p.locator('#drawSize').evaluate(e=>getComputedStyle(e).accentColor),mvp?'rgb(56, 102, 83)':'rgb(120, 97, 75)');await shot('brush-size');await p.locator('#lab46Size').click();
     await p.locator('#lab46More').click();await shot('more');await p.locator('#lab46Close').click();
     assert.deepEqual(await readPayload(p),before);assert.deepEqual(await p.locator('#drawPalette [data-draw-color]').evaluateAll(es=>es.map(e=>[e.dataset.drawColor,e.style.background])),swatches);
     await p.evaluate(()=>scrollTo(0,0));
    }
    const preview=await p.locator('#lab46Preview').isVisible()?'#lab46Preview':'#v2PreviewDesktop';
    await p.locator(preview).click();
    assert.ok(await p.locator('#v2Pearls').isVisible());assert.equal(await p.locator('#v2Dialog [data-v2-view]:visible').count(),0);await fit('#v2DialogArt',6);
    assert.equal(await p.locator('#v2DialogArt canvas').count(),0);
    const previewLayout=await measure('preview',['#v2Pearls','#v2Dialog [data-v2-ear]','#v2Dialog .catux-close']);assert.equal(previewLayout.controls.length,5);if(concept)assert.ok(previewLayout.controls.every(c=>c.firstScreen),'public preview controls outside first screen');
    await shot('preview-on');const position=await nose();
    await p.locator('#v2Pearls').click();assert.equal(await p.locator('#v2Pearls').getAttribute('aria-checked'),'false');await count('#v2DialogArt',0);assert.deepEqual(await nose(),position,'pearl toggle changed head positioning');await shot('preview-off');
    await p.locator('#v2Pearls').click();await fit('#v2DialogArt',6);
    for(const ear of ['L','R','both']){await p.locator('#v2Dialog [data-v2-ear="'+ear+'"]').click();await fit('#v2DialogArt',ear==='both'?6:3);}
    await close(p);await count('#drawSvg',3);
    await p.locator('#v42DoneTop').click();await fit('#v42FinalArt',6);assert.equal(await p.locator('#v55Finish3D').getAttribute('role'),'switch');
    await p.evaluate(()=>scrollTo(0,0));const finishLayout=await measure('finish',['#v55Finish3D','#v42SaveFinal','#v42Share']);if(concept)assert.ok(finishLayout.controls.every(c=>c.firstScreen),'public finish controls outside first screen');await shot('finish-on');
    await p.locator('#v55Finish3D').click();await count('#v42FinalArt',0);
    const shareBytes=async()=>{
     await p.locator('#v42Share').click();await p.waitForFunction(()=>document.getElementById('cardPreview').naturalWidth===1080&&document.getElementById('cardPreview').naturalHeight===1920&&!document.getElementById('cardDownload').disabled);
     assert.equal(await p.locator('#cardArtwork option[value="3d"]').count(),0);
     const pixel=await p.locator('#cardPreview').evaluate(img=>{const c=document.createElement('canvas');c.width=1;c.height=1;const ctx=c.getContext('2d');ctx.drawImage(img,0,0,1,1,0,0,1,1);return Array.from(ctx.getImageData(0,0,1,1).data)});assert.deepEqual(pixel,concept?[247,243,236,255]:[247,243,234,255],'share card paper color');
     await shot('share-dialog');
     const pending=p.waitForEvent('download');await p.locator('#cardDownload').click();const dl=await pending;const data=await fs.readFile(await dl.path());assert.equal(data.readUInt32BE(16),1080);assert.equal(data.readUInt32BE(20),1920);
     await p.locator('#cardClose').click();return data;
    };
    const orderBytes=async()=>{
     if(!await p.locator('#v42OrderPanel').isVisible())await p.locator('#v42Order').click();
     const pending=p.waitForEvent('download');await p.locator('#v42OrderImage').click();const dl=await pending;const data=await fs.readFile(await dl.path());assert.equal(data.readUInt32BE(16),1040);assert.equal(data.readUInt32BE(20),640);return data;
    };
    // Two real exports in both states at key mobile and desktop widths; other viewports still check UI and payload.
    if(width===390||width===1280){
     const without=await shareBytes(),orderWithout=await orderBytes();
     await p.locator('#v55Finish3D').click();await fit('#v42FinalArt',6);
     const withPearls=await shareBytes(),orderWith=await orderBytes();
     assert.notDeepEqual(without,withPearls,'share PNG should reflect pearl switch');assert.notDeepEqual(orderWithout,orderWith,'order PNG should reflect pearl switch');
     await fs.writeFile(dir+'/'+name+'-share-on.png',withPearls);await fs.writeFile(dir+'/'+name+'-share-off.png',without);await fs.writeFile(dir+'/'+name+'-order-on.png',orderWith);await fs.writeFile(dir+'/'+name+'-order-off.png',orderWithout);
     await p.locator('#v42SaveFinal').click();await p.locator('#v42FinishGallery').click();await fit('#v42GalleryGrid',6);await p.locator('#v42GalleryBack').click();
    }else{await p.locator('#v55Finish3D').click();await fit('#v42FinalArt',6);}
    if(mvp){if(!await p.locator('#v42OrderPanel').isVisible())await p.locator('#v42Order').click();assert.equal(await p.locator('#v42Order').getAttribute('aria-expanded'),'true');assert.equal(await p.locator('#cloud50Submit').count(),0);assert.match(await p.locator('#v42OrderPanel').innerText(),/不會傳送作品或建立訂單/);const manual=await measure('manual-handoff',['#v42OrderImage','#v42OrderSpec']);assert.equal(manual.controls.length,2);await shot('manual-handoff');const pending=p.waitForEvent('download');await p.locator('#v42OrderSpec').click();const dl=await pending,d=JSON.parse(await fs.readFile(await dl.path(),'utf8'));assert.equal(d.format,'MILUBANBAN-CAT-DESIGN-V4');assert.equal(d.version,4);assert.deepEqual(d.left,before.left);assert.deepEqual(d.right,before.right);assert.deepEqual(d.geometry,before.geometry);assert.equal(d.palette.some(c=>c.id==='qa_mvp_pigment'),!!cloud);assert.equal(dl.suggestedFilename(),d.code+'_製作規格.json');}
    await p.locator('#v42EditAgain').click();await count('#drawSvg',3);
    assert.deepEqual(await readPayload(p),before);assert.equal(await p.evaluate(()=>window.__gpuQa.stats.created),0);
    assert.ok(!x.requests.some(r=>/cat-preview-3d.*\.js|cat6-preview\.glb/.test(r.url)),'public 2D path loaded 3D resources');
    isolated(x);
   }catch(e){await shot('failure').catch(()=>{});throw e}finally{await x.context.close()}
  });
 }
 await run('MVP slow published palette times out safely and cannot overwrite a later drawing',async()=>{
  const cloud={version:'00000000-0000-4000-8000-000000000001',palette:[...old.palette,{id:'qa_late_pigment',name:'QA late',hex:'#A1B2C3',enabled:true}],geometry:old.geometry};
  const started=Date.now(),x=await setup(true,'mvp',{cloud,cloudDelay:9000}),p=x.page;
  try{assert.ok(Date.now()-started<8500,'slow palette blocked creative startup');assert.match(await p.locator('.cloud50-bar').innerText(),/內建參考色/);await p.locator('[data-tool=bucket][data-ready=true]').waitFor();const original=await readPayload(p);await p.locator('#v42DoneTop').click();await p.locator('#v42Name').fill('MVP weak connection');await p.waitForTimeout(5500);assert.deepEqual(await readPayload(p),original);assert.equal(await p.locator('#v42Name').inputValue(),'MVP weak connection');assert.equal(await p.locator('#cloud50Submit').count(),0);isolated(x);}finally{await x.context.close()}
 });
 await run('preview policy is explicit and unknown modes stay public 2D',async()=>{
  const x=await setup(false,'plain'),p=x.page;
  try{
   for(const [query,concept,public2D,physical,visual,stud] of [
    ['',true,true,false,false,false],['?utm_source=qa',true,true,false,false,false],['?pigment=flat',true,true,false,false,false],['?ui=legacy',false,true,false,false,false],['?ui=concept1',true,true,false,false,false],['?release=mvp',true,true,false,false,false],['?release=mvp&ui=legacy&preview=visual-v24&paint=0&inspiration=0',true,true,false,false,false],
    ['?ui=concept1&preview=',true,true,false,false,false],['?ui=concept1&preview=unknown',true,true,false,false,false],
    ['?ui=unknown&preview=visual-v24x',false,true,false,false,false],
    ['?ui=concept1&preview=legacy',true,false,false,false,false],
    ['?ui=concept1&preview=physical-v19',true,false,true,false,false],
    ['?ui=concept1&preview=visual-v23',true,false,false,true,false],
    ['?ui=concept1&preview=visual-v24',true,false,false,true,true]
   ]){
    await p.goto(root+query);await settle(p);await checkUI(p,concept);
    if(await p.locator('#catB02Start').isVisible())await p.locator('#catB02Start').click();
    assert.deepEqual(await p.evaluate(()=>window.__catQa.previewFlags()),{public2D,physical,visual,stud});
    if(await p.locator('html.cat-clay').count()){
     // Clay presents the 2D art directly. Check that the legacy command stays
     // out of the toolbar, and test its renderer policy independently.
     assert(public2D);
     assert(await p.locator('#v2PreviewDesktop').isHidden());
     assert(await p.locator('#drawSvg').isVisible());
     assert(await p.locator('#b02EditorPearl').isVisible());
     await p.locator('#v2PreviewDesktop').evaluate(button=>button.click());
    }else await p.locator('#v2PreviewDesktop').click();
    assert.equal(await p.locator('#v2Dialog [data-v2-view]:visible').count(),public2D?0:3);
    assert.equal(await p.locator('#v2Pearls').isVisible(),public2D);
    assert.equal(await p.locator('#v2DialogArt canvas').count(),0);
    assert.equal(await p.locator('#cardArtwork option[value="3d"]').count(),public2D?0:1);
    await close(p);
   }
   assert.ok(!x.requests.some(r=>/cat-preview-3d.*\.js|cat6-preview\.glb/.test(r.url)),'design-only route loaded renderer');isolated(x);
  }finally{await x.context.close()}
 });
 await run('public 2D repeated preview and finish cycles retain unique controls and exactly one switch action',async()=>{
  const x=await setup(true,'2d'),p=x.page;
  try{
   const before=await snapshot(p);
   for(let i=0;i<4;i++){
    await p.locator('#lab46Preview').click();
    const sw=p.locator('#v2Pearls'),finish=p.locator('#v55Finish3D');
    assert.equal(await sw.count(),1);assert.equal(await finish.count(),1);
    assert.equal(await p.locator('#c1ViewAngles').count(),1);
    assert.equal(await sw.getAttribute('aria-checked'),'true');
    await sw.click();assert.equal(await sw.getAttribute('aria-checked'),'false');assert.equal(await finish.getAttribute('aria-checked'),'false');assert.equal(await p.locator('#v2DialogArt [data-pearl2d]').count(),0);
    await close(p);await p.locator('#v42DoneTop').click();assert.equal(await finish.getAttribute('aria-checked'),'false');
    await finish.click();assert.equal(await finish.getAttribute('aria-checked'),'true');assert.equal(await p.locator('#v42FinalArt [data-pearl2d] circle').count(),6);
    await p.locator('#v42EditAgain').click();assert.equal(await snapshot(p),before);
   }
   assert.equal(await p.evaluate(()=>window.__gpuQa.stats.created),0);isolated(x);
  }finally{await x.context.close()}
 });
 await run('Concept 1 design token contrast and keyboard focus',async()=>{
  const x=await setup(false,true),p=x.page;
  try{
   const ratios=await p.evaluate(()=>{
    const token=n=>getComputedStyle(document.body).getPropertyValue('--c1-'+n).trim();
    const lum=hex=>{const c=hex.match(/[a-f0-9]{2}/gi).map(x=>parseInt(x,16)/255).map(v=>v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4));return c[0]*.2126+c[1]*.7152+c[2]*.0722};
    const ratio=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
    return {inkPaper:ratio(token('ink'),token('paper')),inkPanel:ratio(token('ink'),token('panel')),mutedPaper:ratio(token('muted'),token('paper')),whitePrimary:ratio('#ffffff',token('primary')),inkSelected:ratio(token('ink'),token('selected'))};
   });
   for(const [k,r] of Object.entries(ratios))assert.ok(r>=4.5,k+' below 4.5:1');
   await p.locator('#v42DoneTop').focus();assert.equal(await p.evaluate(()=>document.activeElement.id),'v42DoneTop');await p.keyboard.press('Enter');assert.ok(await p.locator('#v42Finish').isVisible());
   await p.locator('#v42EditAgain').focus();await p.keyboard.press('Enter');assert.ok(await p.locator('#v42Editor').isVisible());
   report.observations.push({contrast:ratios,scope:'design tokens only, not exhaustive WCAG audit'});isolated(x);
  }finally{await x.context.close()}
 });
}finally{
 report.passed=report.results.filter(r=>r.status==='pass').length;report.failed=report.results.length-report.passed;
 await fs.writeFile(dir+'/report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));await browser.close();
 if(report.failed||report.results.length!==32)process.exitCode=1;
}
