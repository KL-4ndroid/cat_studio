import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url),{chromium,webkit}=require(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const pigment=process.env.CAT_PIGMENT==='natural'||process.env.CAT_PIGMENT==='default',cozy=process.env.CAT_THEME==='cozy';
const mvpRoute=cozy?('?release=mvp&theme=cozy'+(pigment?'':'&pigment=flat')):process.env.CAT_PIGMENT==='default'?'?look=classic':pigment?'?release=mvp&pigment=natural':'?pigment=flat&look=classic';
const engine=process.env.CAT_BROWSER||'chromium',browser=await (engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{headless:true}:{headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
const dir=pigment?'mvp-05-results/natural':'mvp-05-results',root='http://127.0.0.1:8765/';await fs.mkdir(dir,{recursive:true});
const get=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')));
const report={engine,theme:'cozy',explicitThemeRoute:cozy,physicalDevice:false,results:[]};

// Direct helper verification: field spatial correlation and actual pre-encoding channel values.
// Mock only the PNG encoder, not the production field or pixel generation.
async function verifyRefinement(){
 const source=await fs.readFile(new URL('../index.html',import.meta.url),'utf8');
 const a=source.indexOf('const nprMaterialFields='),b=source.indexOf('function pigmentShapeSize(',a);
 assert(a>=0&&b>a);
 let captured=null;
 const document={createElement:()=>({getContext:()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:p=>{captured=p.data.slice()}}),toDataURL:()=> 'data:image/png;base64,TEST'})};
 const api=new Function('document',source.slice(a,b)+';return {nprField,nprMaterialTile};')(document);
 for(const hex of ['#C8A27C','#E8D9C6','#3B3530']){
  const old=api.nprField(hex,false),fine=api.nprField(hex,true),micro=api.nprField(hex,2);
  assert.equal(old.length,112*104);assert.equal(fine.length,280*260);assert.equal(micro.length,560*520);assert.equal(api.nprField(hex,2),micro);
  function roughness(field,w,h,lag){let n=0,sum=0,sq=0;for(let y=0;y<h;y++)for(let x=0;x<w-lag;x++){const v=field[y*w+x],d=v-field[y*w+x+lag];sum+=d*d;sq+=v*v;n++;}return sum/Math.max(sq,1e-9);}
  const oldAt=roughness(old,112,104,2),newAt=roughness(fine,280,260,5);
  assert(newAt>oldAt*2,'refined field must vary on smaller spatial scales');
  const microAt=roughness(micro,560,520,10);assert(microAt>newAt*1.2,'micro field must vary on smaller spatial scales than 02.1');
  function sample(tier,edge,refined){api.nprMaterialTile(hex,tier,edge,refined);assert(captured);const base=parseInt(hex.slice(1,3),16);let min=255,max=0,sum=0,sq=0;for(let i=0;i<captured.length;i+=4){const v=captured[i]-base;min=Math.min(min,v);max=Math.max(max,v);sum+=v;sq+=v*v;assert.equal(captured[i+3],255);}const count=captured.length/4;return {min,max,mean:sum/count,rms:Math.sqrt(sq/count)};}
  const before=sample(3,false,false),after=sample(3,false,true),reduced=sample(3,false,2),edge=sample(3,true,2);
  assert(after.rms/before.rms>=.20&&after.rms/before.rms<=.43,JSON.stringify({hex,before,after}));
  assert(reduced.rms/after.rms>=.32&&reduced.rms/after.rms<=.68,JSON.stringify({hex,after,reduced}));
  assert(Math.abs(edge.mean-reduced.mean)<=.8,JSON.stringify({hex,reduced,edge}));
  assert(Math.max(Math.abs(reduced.min),Math.abs(reduced.max))<=5);
  console.log('PASS NPR-02.2 scale/amplitude/edge '+hex+' rmsRatioTo021='+(reduced.rms/after.rms).toFixed(3)+' spatialRatioTo021='+(microAt/newAt).toFixed(2));
 }
}
await verifyRefinement();

async function journey(width,height,mobile){
 const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1,acceptDownloads:true,reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[],requests=[];
 p.on('pageerror',e=>errors.push(e.stack||e.message));p.on('request',r=>requests.push({url:r.url(),method:r.method()}));
 await p.route('**/api/studio?**',r=>r.fulfill(new URL(r.request().url()).searchParams.get('action')==='calibrated-inspiration'?{json:{paletteVersion:null,items:[],hiddenIds:['06','12']}}:{status:503,json:{error:'isolated MVP QA'}}));
 const shot=n=>p.screenshot({path:dir+'/'+engine+'-'+width+'-'+n+'.png',animations:'disabled'});
 const boot=async q=>{await p.goto(root+q);await p.waitForFunction(()=>!document.getElementById('v42Editor').inert&&!!document.getElementById('cloud50Status'));};
 const button=t=>p.locator('#drawTool [data-tool='+t+']');
 const pick=async i=>{const b=p.locator('#drawPalette [data-draw-color]').nth(i),id=await b.getAttribute('data-draw-color');await b.click();return id};
 const xy=async pts=>{await p.locator('#drawSvg').scrollIntoViewIfNeeded();return p.locator('#drawSvg').evaluate((s,pts)=>pts.map(([x,y])=>{const q=new DOMPoint(x*1.38,y*1.38+55).matrixTransform(s.getScreenCTM());return [q.x,q.y]}),pts)};
 const draw=async pts=>{const coords=await xy(pts);await p.mouse.move(...coords[0]);await p.mouse.down();for(const pt of coords.slice(1))await p.mouse.move(...pt,{steps:8});await p.mouse.up()};
 const tap=async(x,y)=>{const [pt]=await xy([[x,y]]);if(mobile)await p.touchscreen.tap(...pt);else await p.mouse.click(...pt)};
 const download=async(selector)=>{const pending=p.waitForEvent('download');await p.locator(selector).click();const dl=await pending;return {name:dl.suggestedFilename(),bytes:await fs.readFile(await dl.path())}};
 const checkPng=(d,w,h)=>{assert.equal(d.bytes.readUInt32BE(16),w);assert.equal(d.bytes.readUInt32BE(20),h);};
 const decide=t=>p.locator('#catuxDialog .catux-action').filter({hasText:t}).click();
 const selectFile=async d=>p.locator('#importDesign').setInputFiles({name:'mvp.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(d))});
 try{
  await boot(mvpRoute);assert.equal(await p.locator('html.cat-cozy').count(),1);await button('bucket').filter({hasText:'油漆'}).waitFor();await p.locator('[data-tool=bucket][data-ready=true]').waitFor();
  assert.equal(await p.locator('#cloud50Submit').count(),0);assert.equal((await get(p)).left.drawing.length,0);await shot('editor');
  const beforeInterrupt=await get(p),beforeArt=await p.locator('#drawSvg').innerHTML();
  if(pigment){
   await p.locator('#drawSvg').evaluate(svg=>{window.__uxStableHead=svg.querySelector('[data-cat-nose]');});
   await pick(1);await button('erase').click();await pick(2);await button('brush').click();
   assert(await p.locator('#drawSvg').evaluate(svg=>window.__uxStableHead===svg.querySelector('[data-cat-nose]')),'tool/palette selection replaced unchanged SVG');
   assert.equal(await p.locator('#drawSvg').innerHTML(),beforeArt);assert.deepEqual(await get(p),beforeInterrupt);
  }
  const [start,end]=await xy([[47,66],[60,66]]);await p.mouse.move(...start);await p.mouse.down();await p.mouse.move(...end,{steps:8});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
  await p.evaluate(()=>window.dispatchEvent(new Event('blur')));await p.mouse.up();
  assert.deepEqual(await get(p),beforeInterrupt);assert.equal(await p.locator('#drawSvg').innerHTML(),beforeArt);assert.equal(await p.locator('#drawUndo').isEnabled(),false);
  console.log('PASS UX-FINAL interrupted stroke rollback and responsive tool selection '+engine+' '+width);
  if(mobile&&engine==='chromium'){
   // CDP dispatches native browser touch input, including a second active finger.
   const cdp=await ctx.newCDPSession(p);
   const svg=p.locator('#drawSvg'),initial=await svg.getAttribute('viewBox');
   const rect=await svg.boundingBox();assert(rect&&rect.width>80&&rect.height>80);
   const x=rect.x+rect.width/2,y=rect.y+rect.height/2,gap=Math.min(rect.width,rect.height)*.12;
   const finger=(id,x,y)=>({id,x,y,radiusX:3,radiusY:3,force:1});
   const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
   try{
    await send('touchStart',[finger(1,x-gap,y)]);
    await send('touchMove',[finger(1,x-gap-3,y+3)]);
    await send('touchStart',[finger(1,x-gap-3,y+3),finger(2,x+gap,y)]);
    await send('touchMove',[finger(1,x-gap*1.7,y+3),finger(2,x+gap*1.7,y)]);
    await p.waitForFunction(v=>document.getElementById('drawSvg').getAttribute('viewBox')!==v,initial);
    assert.deepEqual(await get(p),beforeInterrupt,'pinch must not save first-finger stroke');
    await send('touchEnd',[finger(2,x+gap*1.7,y)]);
    await send('touchMove',[finger(2,x+gap*1.9,y+8)]);
    await send('touchEnd',[]);
    assert.deepEqual(await get(p),beforeInterrupt,'remaining finger must not become a stroke');
    await p.locator('#lab53Reset').click();assert.equal(await svg.getAttribute('viewBox'),initial);
    await send('touchStart',[finger(3,x-gap,y)]);
    await send('touchMove',[finger(3,x-gap/2,y+5)]);
    await send('touchCancel',[]);
    assert.deepEqual(await get(p),beforeInterrupt,'touchcancel must not save a stroke');
    await p.locator('#lab53Zoom').click();assert.notEqual(await svg.getAttribute('viewBox'),initial);
    await p.locator('#lab53Pan').click();assert.equal(await p.locator('#lab53Pan').getAttribute('aria-pressed'),'true');
    await svg.scrollIntoViewIfNeeded();
    const panRect=await svg.boundingBox();assert(panRect);
    const px=panRect.x+panRect.width/2,py=panRect.y+panRect.height/2,dx=Math.min(panRect.width,panRect.height)*.18;
    assert(await svg.evaluate((el,pt)=>el.contains(document.elementFromPoint(...pt)),[px,py]),'pan start must hit visible canvas');
    const zoomed=await svg.getAttribute('viewBox');
    await send('touchStart',[finger(4,px,py)]);
    for(let i=1;i<=4;i++)await send('touchMove',[finger(4,px-dx*i/4,py+dx*i/8)]);
    await p.waitForFunction(v=>document.getElementById('drawSvg').getAttribute('viewBox')!==v,zoomed,{timeout:5000});
    await send('touchEnd',[]);
    assert.notEqual(await svg.getAttribute('viewBox'),zoomed,'single-finger pan must move zoomed canvas');
    assert.deepEqual(await get(p),beforeInterrupt);
    await p.locator('#lab53Pan').click();await p.locator('#lab53Reset').click();
    assert.equal(await svg.getAttribute('viewBox'),initial);
    // A normal tap after all gesture cancellations must commit exactly one operation.
    await tap(53,77);assert.equal((await get(p)).left.drawing.length,1);
    await p.locator('#drawUndo').click();assert.deepEqual((await get(p)).left.drawing,beforeInterrupt.left.drawing);
    console.log('PASS UX-FINAL native mobile pinch, remaining finger, touchcancel, pan, reset and recovery '+width);
   }finally{await cdp.detach();}
  }

  await pick(2);await button('brush').click();await p.locator('#drawSize').evaluate(el=>{el.value='2';el.dispatchEvent(new Event('input',{bubbles:true}))});
  await draw([[47,66],[60,66],[60,88]]);await draw([[60,88],[47,88],[47,66]]);assert.equal((await get(p)).left.drawing.length,2);
  const color=await pick(3);await button('bucket').click();await tap(53,77);let d=await get(p);assert.equal(d.left.drawing.length,3);assert.equal(d.left.drawing[2].color,color);assert.deepEqual(d.left,d.right);
  // Display changes are visual-only. Verify reversible SVG and byte-identical saved design.
  const sw=p.locator('#nprEditorSwitch'),pattern=p.locator('#drawSvg pattern[data-pigment-profile="npr-02.2"]');
  assert(await sw.isVisible());assert.equal(await sw.getAttribute('aria-checked'),String(pigment));
  const savedBefore=await p.evaluate(()=>({pair:localStorage.getItem('mb-cat-v4-pair'),collection:localStorage.getItem('mb-cat-v4-saved')})),artBefore=await p.locator('#drawSvg').innerHTML(),undoBefore=await p.locator('#drawUndo').isEnabled();
  await sw.click();assert.equal(await sw.getAttribute('aria-checked'),String(!pigment));assert.equal((await pattern.count())>0,!pigment);assert.deepEqual(await get(p),d);
  assert.deepEqual(await p.evaluate(()=>({pair:localStorage.getItem('mb-cat-v4-pair'),collection:localStorage.getItem('mb-cat-v4-saved')})),savedBefore);
  const preview=mobile?'#lab46Preview':'#v2PreviewDesktop';await p.locator(preview).click();await p.locator('#v2Dialog').waitFor({state:'visible'});
  const ps=p.locator('#nprPreviewSwitch');assert.equal(await ps.getAttribute('aria-checked'),String(!pigment));assert.equal((await p.locator('#v2DialogArt pattern[data-pigment-profile="npr-02.2"]').count())>0,!pigment);
  await ps.click();assert.equal(await ps.getAttribute('aria-checked'),String(pigment));assert.equal((await p.locator('#v2DialogArt pattern[data-pigment-profile="npr-02.2"]').count())>0,pigment);
  await p.locator('#v2Dialog').evaluate(el=>el.close());assert.equal(await sw.getAttribute('aria-checked'),String(pigment));assert.equal(await p.locator('#drawSvg').innerHTML(),artBefore);assert.equal(await p.locator('#drawUndo').isEnabled(),undoBefore);assert.deepEqual(await get(p),d);assert.deepEqual(await p.evaluate(()=>({pair:localStorage.getItem('mb-cat-v4-pair'),collection:localStorage.getItem('mb-cat-v4-saved')})),savedBefore);
  console.log('PASS NPR display-only editor/preview toggle '+engine+' '+width);
  if(pigment){
   const evidence=await p.locator('#drawSvg').evaluate(async svg=>{
    const paths=[...svg.querySelectorAll('path[fill]')].filter(x=>/^url\(#drawCatpigment-/.test(x.getAttribute('fill'))),shape=paths.at(-1);
    if(!shape)throw Error('missing natural pigment fill');
    const id=shape.getAttribute('fill').slice(5,-1),pattern=svg.querySelector('#'+id);
    if(!pattern)throw Error('missing pattern');
    // A swatch references only this self-contained pattern. Copying all live defs
     // needlessly schedules unrelated embedded PNG decodes in WebKit.
     const source=pattern.querySelector('image')?.getAttribute('href');
     if(!source?.startsWith('data:image/png;base64,'))throw Error('missing pigment PNG');
     const tileImage=new Image();tileImage.src=source;await tileImage.decode();
     if(tileImage.naturalWidth!==560||tileImage.naturalHeight!==520)throw Error('unexpected NPR-02.2 tile dimensions');
     const tileCanvas=document.createElement('canvas');tileCanvas.width=560;tileCanvas.height=520;
     const tileCtx=tileCanvas.getContext('2d');tileCtx.drawImage(tileImage,0,0);
     const tilePixels=tileCtx.getImageData(0,0,560,520).data;let tileMin=255,tileMax=0;
     for(let i=0;i<tilePixels.length;i+=4){if(tilePixels[i+3]!==255)throw Error('unexpected tile alpha');tileMin=Math.min(tileMin,tilePixels[i]);tileMax=Math.max(tileMax,tilePixels[i]);}
     if(tileMax<=tileMin)throw Error('decoded source tile is flat');
     const defs=document.createElementNS(svg.namespaceURI,'defs'),root=document.createElementNS(svg.namespaceURI,'svg');defs.append(pattern.cloneNode(true));
    root.setAttribute('xmlns',svg.namespaceURI);root.setAttribute('width','140');root.setAttribute('height','130');root.append(defs);
    const rect=document.createElementNS(svg.namespaceURI,'rect');rect.setAttribute('width','140');rect.setAttribute('height','130');rect.setAttribute('fill','url(#'+id+')');root.append(rect);
    const img=new Image();img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(root));await img.decode();
     // The outer SVG decode can precede nested image paint readiness. Wait for
     // two rendering frames before sampling; keep every pixel threshold intact.
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     const canvas=document.createElement('canvas');canvas.width=140;canvas.height=130;const ctx=canvas.getContext('2d');ctx.drawImage(img,0,0);
    const data=ctx.getImageData(30,20,85,80).data;let lo=255,hi=0;for(let i=0;i<data.length;i+=4){if(data[i+3]!==255)throw Error('unexpected alpha');const l=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2];lo=Math.min(lo,l);hi=Math.max(hi,l);}
    const all=ctx.getImageData(0,0,140,130).data,base=pattern.querySelector('rect').getAttribute('fill'),rgb=[1,3,5].map(i=>parseInt(base.slice(i,i+2),16)),sums=[0,0,0];let changed=0,adjacent=0;
    for(let y=0;y<130;y++)for(let x=0;x<140;x++){const i=(y*140+x)*4;for(let k=0;k<3;k++)sums[k]+=all[i+k];if(Math.max(...rgb.map((v,k)=>Math.abs(v-all[i+k])))>=1)changed++;if(x>0)adjacent+=Math.abs(all[i]-all[i-4]);}
    const meanDrift=Math.max(...sums.map((v,k)=>Math.abs(v/(140*130)-rgb[k])));
    return {sourceTileRange:tileMax-tileMin,range:hi-lo,meanDrift,coverage:changed/(140*130),adjacent:adjacent/(139*130),tile:pattern.querySelector('image')?.getAttribute('href')?.startsWith('data:image/png;base64,'),tone:pattern.dataset.pigmentTone,nose:svg.querySelector('[data-cat-nose]').getAttribute('fill'),fineBrush:[...svg.querySelectorAll('path[stroke-width="2"]')].some(x=>/^#[0-9a-f]{6}$/i.test(x.getAttribute('stroke')||''))};
   });
   assert(evidence.range>=1&&evidence.range<=10,JSON.stringify(evidence));assert(evidence.tile&&evidence.meanDrift<=2&&evidence.coverage>.05&&evidence.adjacent<3,JSON.stringify(evidence));assert(evidence.fineBrush);assert.equal(evidence.nose,'url(#draw-gold)');assert.deepEqual(await get(p),d);await shot('natural-pigment');
   // Compare the actual composed drawing SVG, not just a standalone swatch.
   const raster=await p.locator('#drawSvg').evaluate(async svg=>{
    const natural=svg.cloneNode(true),flat=svg.cloneNode(true),colors=new Map();
    for(const pattern of flat.querySelectorAll('pattern[data-pigment-tone]')){
     colors.set('url(#'+pattern.id+')',pattern.querySelector('rect').getAttribute('fill'));
     pattern.remove();
    }
    for(const el of flat.querySelectorAll('[fill],[stroke]'))for(const attr of ['fill','stroke']){
     const c=colors.get(el.getAttribute(attr));if(c)el.setAttribute(attr,c);
    }
    const render=async root=>{
     root.setAttribute('width','330');root.setAttribute('height','340');
     const image=new Image();image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(root));await image.decode();
     const canvas=document.createElement('canvas');canvas.width=330;canvas.height=340;const ctx=canvas.getContext('2d');ctx.drawImage(image,0,0);
     return {pixels:ctx.getImageData(0,0,330,340).data,png:canvas.toDataURL('image/png')};
    };
    const a=await render(natural),b=await render(flat);let changed=0,maxDelta=0,alphaChanged=0,outerChanged=0;
    for(let i=0;i<a.pixels.length;i+=4){
     const x=(i/4)%330,y=Math.floor(i/4/330),delta=Math.max(...[0,1,2].map(k=>Math.abs(a.pixels[i+k]-b.pixels[i+k])));
     if(delta>=2)changed++;maxDelta=Math.max(maxDelta,delta);if(a.pixels[i+3]!==b.pixels[i+3])alphaChanged++;
     if((x<12||x>=318||y<12||y>=328)&&delta)outerChanged++;
    }
    return {changed,maxDelta,alphaChanged,outerChanged,natural:a.png,flat:b.png};
   });
   assert(raster.changed>20&&raster.maxDelta>=2&&raster.maxDelta<=32,JSON.stringify({changed:raster.changed,maxDelta:raster.maxDelta}));
   assert.equal(raster.alphaChanged,0);assert.equal(raster.outerChanged,0);
   for(const key of ['natural','flat'])await fs.writeFile(dir+'/'+engine+'-'+width+'-composed-'+key+'.png',Buffer.from(raster[key].split(',')[1],'base64'));
   // Input focus may add an accessibility cursor without changing the artwork.
   const artwork=()=>p.locator('#drawSvg').evaluate(svg=>{
    const copy=svg.cloneNode(true);
    copy.querySelector('.bucket-key-marker')?.remove();
    return copy.innerHTML;
   });
   const stable=await artwork();
   await p.locator('#drawUndo').click();await p.locator('#drawRedo').click();
   assert.deepEqual(await get(p),d);assert.equal(await artwork(),stable);
   // Real eraser operation on the filled region: mask retained, undo exactly restores.
   await button('erase').click();await draw([[51,76],[56,80]]);
   const erased=await get(p);assert.equal(erased.left.drawing.at(-1).tool,'erase');assert.equal(erased.left.drawing.length,4);
   assert.ok(await p.locator('#drawSvg mask[id^="drawCaterase"]').count()>0);
   assert.ok(await p.locator('#drawSvg pattern[data-pigment-tone]').count()>0);
   await p.locator('#drawUndo').click();assert.deepEqual(await get(p),d);assert.equal(await artwork(),stable);
   // Default-width brush should show pigment before pointerup, with no design write.
   await button('brush').click();
   await p.locator('#drawSize').evaluate(el=>{el.value='9';el.dispatchEvent(new Event('input',{bubbles:true}))});
   const [a,b]=await xy([[80,60],[97,70]]);
   await p.mouse.move(...a);await p.mouse.down();await p.mouse.move(...b,{steps:8});
   await p.locator('#drawSvg path[stroke-width="9"][stroke^="url(#drawCatpigment-"]').waitFor();
   assert.deepEqual(await get(p),d);
   await p.mouse.up();assert.equal((await get(p)).left.drawing.at(-1).width,9);
   assert.ok(await p.locator('#drawSvg pattern[data-pigment-profile="npr-02.2"]').count()>0);
   assert.ok(await p.locator('#drawSvg pattern[data-pigment-tone$="-edge"]').count()>0);
   await shot('natural-brush');
   await p.locator('#drawUndo').click();assert.deepEqual(await get(p),d);
   await p.locator('#drawSize').evaluate(el=>{el.value='2';el.dispatchEvent(new Event('input',{bubbles:true}))});
   await button('bucket').click();
   console.log('PASS NPR-02.2 live normal brush, color mean/smooth coverage '+engine+' '+width+' '+JSON.stringify(evidence));
   console.log('PASS NPR composed SVG, erase/undo, deterministic render '+engine+' '+width+' changed='+raster.changed+' maxDelta='+raster.maxDelta);
  }else assert.equal(await p.locator('#drawSvg pattern[data-pigment-tone]').count(),0);
  await p.locator('#v42Mode [data-focus=right]').click();const right=await pick(4);await tap(53,77);d=await get(p);assert.equal(d.same,false);assert.equal(d.right.drawing[2].color,right);assert.equal(d.left.drawing[2].color,color);
  await p.locator('#drawUndo').click();await p.locator('#drawRedo').click();assert.deepEqual((await get(p)).right,d.right);
  await p.locator('#v42DoneTop').focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>document.activeElement.id==='v42Finish');const finishSw=p.locator('#nprFinishSwitch'),finishArt=p.locator('#v42FinalArt'),beforeFinish=await get(p),beforeFinishArt=await finishArt.innerHTML();assert.equal(await finishSw.getAttribute('aria-checked'),String(pigment));await finishSw.click();assert.equal(await finishSw.getAttribute('aria-checked'),String(!pigment));assert.equal((await finishArt.locator('pattern[data-pigment-profile="npr-02.2"]').count())>0,!pigment);assert.deepEqual(await get(p),beforeFinish);await finishSw.click();assert.equal(await finishArt.innerHTML(),beforeFinishArt);assert.deepEqual(await get(p),beforeFinish);console.log('PASS NPR finish toggle '+engine+' '+width);await p.locator('#v42Name').fill('MVP '+engine);const saveBefore=await p.evaluate(()=>localStorage.getItem('mb-cat-v4-saved'));await p.evaluate(()=>{const original=Storage.prototype.setItem;window.__jakubSetItem=original;Storage.prototype.setItem=function(k,v){if(k==='mb-cat-v4-saved')throw new DOMException('QA quota','QuotaExceededError');return original.call(this,k,v)}});try{await p.locator('#v42SaveFinal').click();await p.waitForFunction(()=>document.getElementById('c1CollectionStatus').textContent.includes('本次未能收藏'));await p.locator('#v42Name').fill('MVP '+engine+' retry');assert.match(await p.locator('#c1CollectionStatus').textContent(),/本次未能收藏/);assert.equal(await p.evaluate(()=>localStorage.getItem('mb-cat-v4-saved')),saveBefore);assert.deepEqual((await get(p)).left,beforeFinish.left);await shot('jakub-storage-error');}finally{await p.evaluate(()=>{Storage.prototype.setItem=window.__jakubSetItem;delete window.__jakubSetItem});}await p.locator('#v42Name').fill('MVP '+engine);await p.locator('#v42SaveFinal').click();await p.waitForFunction(()=>document.getElementById('c1CollectionStatus').textContent==='已收藏於此裝置');await p.locator('#v42Order').click();await shot('handoff');
  const handoffState=await get(p),handoffCode=await p.locator('#v42HandoffCode').textContent();assert.match(handoffCode,/^MB-CAT-[0-9A-Z]{7}$/);assert.match(await p.locator('#v42HandoffHint').textContent(),/重新下載兩份檔案/);assert.match(await p.locator('#v42OrderPanel').innerText(),/不會傳送作品或建立訂單/);
  const image=await download('#v42OrderImage');checkPng(image,1040,640);assert.equal(image.name,handoffCode+'_貓咪耳環.png');
  const imagePath='mvp-05-results/'+engine+'-'+width+'-order-flat.png';
  if(!pigment)await fs.writeFile(imagePath,image.bytes);
  else{
   const flat=await fs.readFile(imagePath);
   const comparison=await p.evaluate(async ([a,b])=>{
    async function read(src){const img=new Image();img.src='data:image/png;base64,'+src;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);return ctx.getImageData(0,0,c.width,c.height).data;}
    const x=await read(a),y=await read(b);let changed=0;for(let i=0;i<x.length;i+=4)if(Math.max(Math.abs(x[i]-y[i]),Math.abs(x[i+1]-y[i+1]),Math.abs(x[i+2]-y[i+2]))>=1)changed++;return changed;
   },[image.bytes.toString('base64'),flat.toString('base64')]);assert(comparison>100,'export must preserve natural pigment pixels: '+comparison);
   await fs.writeFile(dir+'/'+engine+'-'+width+'-order-natural.png',image.bytes);console.log('PASS NPR exported pigment pixels '+engine+' '+width+' changed='+comparison);
  }
  const json=await download('#v42OrderSpec'),original=JSON.parse(json.bytes);assert.equal(original.title,'MVP '+engine);assert.deepEqual(original.left,d.left);assert.deepEqual(original.right,d.right);assert.equal(original.code,handoffCode);assert.equal(json.name,handoffCode+'_製作規格.json');assert.deepEqual(await get(p),handoffState);console.log('PASS UX-FINAL manual handoff identifier and exact saved design '+engine+' '+width);
  await p.locator('#v42Share').click();await p.waitForFunction(()=>document.getElementById('cardPreview').naturalWidth===1080&&!document.getElementById('cardDownload').disabled);
  checkPng(await download('#cardDownload'),1080,1920);
  await p.locator('#cardFormat').evaluate(el=>{el.value='feed';el.dispatchEvent(new Event('change',{bubbles:true}))});await p.waitForFunction(()=>document.getElementById('cardPreview').naturalHeight===1350&&!document.getElementById('cardDownload').disabled);
  checkPng(await download('#cardDownload'),1080,1350);await shot('share');await p.locator('#cardClose').click();
  await p.locator('#v42EditAgain').focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>document.activeElement.id==='v42Editor');await p.locator('#v42Back').focus();await p.keyboard.press('Enter');await p.waitForFunction(()=>document.activeElement.id==='v42Gallery');const before=await get(p),savedBeforeImport=await p.evaluate(()=>localStorage.getItem('mb-cat-v4-saved'));
  await p.locator('#importDesign').setInputFiles({name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{invalid')});await p.waitForFunction(()=>document.getElementById('v42GalleryActionError').textContent.includes('JSON 設計檔'));await p.waitForFunction(()=>!document.getElementById('toast').classList.contains('show'));assert.match(await p.locator('#v42GalleryActionError').innerText(),/重新選擇/);assert.deepEqual(await get(p),before);assert.equal(await p.evaluate(()=>localStorage.getItem('mb-cat-v4-saved')),savedBeforeImport);await shot('jakub-import-error');console.log('PASS JAKUB-05A focus and persistent import/storage recovery '+engine+' '+width);
  const alternative={...original,title:'Imported QA',left:{...original.left,drawing:[]},right:{...original.right,drawing:[]}};
  await selectFile(alternative);await decide('保留目前作品');assert.deepEqual(await get(p),before);assert.equal(await p.locator('#v42GalleryActionError').textContent(),'');
  await selectFile(alternative);await decide('匯入設計');await p.waitForFunction(()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')).left.drawing.length===0);
  const altered=await get(p);await p.locator('#v42Back').click();await p.locator('#v42GalleryGrid [data-open42]').first().click();await decide('保留目前作品');assert.deepEqual(await get(p),altered);
  await p.locator('#v42GalleryGrid [data-open42]').first().click();await decide('開啟作品');await p.waitForFunction(()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')).left.drawing.length===3);assert.deepEqual((await get(p)).right,original.right);
  // Same-origin fallback and reload must keep saved original intact.
  const saved=await p.evaluate(()=>localStorage.getItem('mb-cat-v4-saved'));await boot('?ui=legacy');assert.equal(await p.locator('html.cat-mvp').count(),0);assert.equal(await p.locator('#nprEditorSwitch').isVisible(),false);assert.equal(await p.evaluate(()=>localStorage.getItem('mb-cat-v4-saved')),saved);await boot('?release=mvp');assert.equal(await p.locator('html.cat-mvp').count(),1);assert.equal(await p.locator('#nprEditorSwitch').getAttribute('aria-checked'),'true');assert.equal(await p.evaluate(()=>localStorage.getItem('mb-cat-v4-saved')),saved);await boot(mvpRoute);assert.equal(await p.evaluate(()=>localStorage.getItem('mb-cat-v4-saved')),saved);
  await p.locator('#v42Back').click();await p.locator('#v42GalleryGrid [data-open42]').first().click();await p.waitForFunction(()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')).left.drawing.length===3);assert.deepEqual((await get(p)).right,original.right);
  await p.locator('#catPhotoLink').click();await p.locator('#cat14Gallery .cat14-card').first().waitFor({state:'visible'});await p.locator('.cat14-more').click();assert.equal(await p.locator('.cat14-card:visible').count(),17);for(const id of ['06','12'])assert.equal(await p.locator('[data-inspiration-id="'+id+'"]').count(),0);await shot('inspiration');
  await p.locator('.cat14-use').first().click();await decide('保留目前作品');assert.deepEqual((await get(p)).right,original.right);
  assert.deepEqual(errors,[]);assert(!requests.some(r=>r.method==='POST'&&r.url.includes('/api/studio')));assert(!requests.some(r=>/cat-preview-3d.*\.js|cat6-preview\.glb/.test(r.url)));assert.equal(await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0);
 }catch(e){await shot('failure').catch(()=>{});throw e}finally{await ctx.close()}
}

// Real pointer stress on a populated draft: preserve existing SVG nodes and pixels
// while painting; the original renderer would replace them on every animation frame.
async function stressLive(width,height,mobile){
 const ctx=await browser.newContext({viewport:{width,height},isMobile:mobile,hasTouch:mobile,deviceScaleFactor:mobile?2:1}),p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/api/studio?**',r=>r.fulfill(new URL(r.request().url()).searchParams.get('action')==='calibrated-inspiration'?{json:{paletteVersion:null,items:[],hiddenIds:[]}}:{status:503,json:{error:'isolated NPR QA'}}));
 try{
  const boot=async()=>{await p.goto(root+mvpRoute);await p.locator('[data-tool=bucket][data-ready=true]').waitFor();assert.equal(await p.locator('html.cat-cozy').count(),1);};
  await boot();
  const fixture=await p.evaluate(()=>{
   const key='mb-cat-v4-pair',d=JSON.parse(localStorage.getItem(key)),colors=[...document.querySelectorAll('#drawPalette [data-draw-color]')].slice(0,12).map(b=>b.dataset.drawColor);
   if(colors.length<8)throw Error('stress palette too small');
   const round=n=>Math.round(n*10)/10;
   d.left.drawing=Array.from({length:48},(_,i)=>({tool:i%13===12?'erase':'brush',color:colors[i%colors.length],width:6+i%4*2,points:Array.from({length:24},(_,j)=>[round(40+j*2.5),round(54+i%9*4+Math.sin(j/4+i)*4)])}));
   d.left.name='NPR synthetic stress';d.right=structuredClone(d.left);d.same=true;d.active='left';
   localStorage.setItem(key,JSON.stringify(d));return d.left.drawing;
  });
  // Opening a new page intentionally creates a blank canvas and archives the old draft.
  // Recover through the same public control a customer uses, not a private state bypass.
  await boot();assert.equal((await get(p)).left.drawing.length,0);
  const archived=await p.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v43-previous-draft')||'null'));
  assert.deepEqual(archived?.left?.drawing,fixture);
  await p.locator('#v42Back').click();
  await p.locator('#v43RestoreDraft').click();
  await p.waitForFunction(()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')).left.drawing.length===48);
  assert.deepEqual((await get(p)).left.drawing,fixture);
  const canvas=p.locator('#drawSvg');
  const runStroke=async(tool)=>{
   await p.locator('#drawTool [data-tool='+tool+']').click();
   await p.locator('#drawSize').evaluate(el=>{el.value='9';el.dispatchEvent(new Event('input',{bubbles:true}));});
   await canvas.scrollIntoViewIfNeeded();
   const coords=await canvas.evaluate(svg=>[[45,60],[55,62],[65,65],[76,68],[89,70],[96,78]].map(([x,y])=>{const q=new DOMPoint(x*1.38,y*1.38+55).matrixTransform(svg.getScreenCTM());return [q.x,q.y]}));
   // Observe public pointer events independently of the application's private IIFE.
   await canvas.evaluate(svg=>{const points=[],record=e=>{const samples=e.type==='pointermove'?(e.getCoalescedEvents?.()||[]):[];for(const sample of samples.length?samples:[e]){const p=new DOMPoint(sample.clientX,sample.clientY).matrixTransform(svg.getScreenCTM().inverse()),pt=[Math.round(p.x/1.38*10)/10,Math.round((p.y-55)/1.38*10)/10].map(v=>Math.max(-100,Math.min(240,v)));if(!points.length||Math.hypot(pt[0]-points.at(-1)[0],pt[1]-points.at(-1)[1])>=.7)points.push(pt);}};window.__nprProbe={points,record};svg.addEventListener('pointerdown',record,true);svg.addEventListener('pointermove',record,true);});
   await p.mouse.move(...coords[0]);await p.mouse.down();await p.mouse.move(...coords[1],{steps:3});
   await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
   await canvas.evaluate((svg,tool)=>{const probe=window.__nprProbe,expected=probe.points.map((pt,i)=>(i?'L':'M')+pt.join(' ')).join(' ')+(probe.points.length===1?' l.01 0':'');const group=svg.querySelector('g[clip-path="url(#drawCatclip)"]');const candidates=tool==='erase'?[...svg.querySelectorAll('#drawCaterase48 path')]:[...group.children].filter(n=>n.localName==='path');const pending=candidates.filter(n=>n.getAttribute('d')===expected).at(-1);if(!pending||probe.points.length<2)throw Error('no matching pending stroke: '+expected);window.__nprMounted={defs:svg.querySelector('pattern[data-pigment-profile="npr-02.2"]'),head:svg.querySelector('[data-cat-nose]'),group,pending,initial:expected,mutations:0};const f=window.__nprMounted;f.observer=new MutationObserver(records=>f.mutations+=records.filter(r=>r.type==='childList').length);f.observer.observe(svg,{subtree:true,childList:true});},tool);
   const start=Date.now();
   for(const point of coords.slice(2)){await p.mouse.move(...point,{steps:5});await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));}
   const metrics=await canvas.evaluate(svg=>{const f=window.__nprMounted,probe=window.__nprProbe;f.observer.disconnect();svg.removeEventListener('pointerdown',probe.record,true);svg.removeEventListener('pointermove',probe.record,true);const expected=probe.points.map((pt,i)=>(i?'L':'M')+pt.join(' ')).join(' ');return {stable:!!f.defs&&f.defs.isConnected&&f.head===svg.querySelector('[data-cat-nose]')&&f.group===svg.querySelector('g[clip-path="url(#drawCatclip)"]'),childList:f.mutations,updated:f.pending.isConnected&&f.pending.getAttribute('d')!==f.initial,exact:f.pending.getAttribute('d')===expected};});
   assert(metrics.stable&&metrics.childList===0&&metrics.updated&&metrics.exact,JSON.stringify({tool,metrics}));assert.deepEqual((await get(p)).left.drawing,fixture);
   await p.mouse.up();const committed=(await get(p)).left.drawing;assert.equal(committed.length,49);assert.deepEqual(committed.slice(0,48),fixture);assert.equal(committed.at(-1).tool,tool);
   await p.locator('#drawUndo').click();assert.deepEqual((await get(p)).left.drawing,fixture);
   console.log('PASS NPR-02.2 live stress '+engine+' '+width+' '+tool+' 48 existing ops, no SVG child replacement; interaction ms='+ (Date.now()-start));
  };
  await runStroke('brush');await runStroke('erase');
  assert.deepEqual(errors,[]);
 }finally{await ctx.close();}
}

try{for(const [w,h,m] of [[390,844,true],[1280,900,false]]){try{await journey(w,h,m);if(pigment)await stressLive(w,h,m);report.results.push({width:w,status:'pass'});console.log('PASS MVP cross-engine '+engine+' '+w)}catch(e){report.results.push({width:w,status:'fail',message:String(e.stack||e)});console.error(String(e.stack||e));}}}finally{await browser.close();await fs.writeFile(dir+'/'+engine+'-report.json',JSON.stringify(report,null,2));if(report.results.some(r=>r.status!=='pass'))process.exitCode=1}
