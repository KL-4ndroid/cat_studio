import fs from 'node:fs/promises';import assert from 'node:assert/strict';import {createRequire} from 'node:module';import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url),{chromium}=require(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const browser=await chromium.launch({executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim(),headless:true});
const root='http://127.0.0.1:8765/',dir='calibration-results';await fs.mkdir(dir,{recursive:true});
const get=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')));
// The shared mobile header replaces the original photo link. Use the editor shortcut.
async function openInspiration(p,width){
 if(width>760){await p.locator('#catPhotoLink').click();return}
 await p.locator('#lab46More').click();
 await p.locator('#catCandidateInspiration').click();
 if(await p.locator('#lab46Close').isVisible())await p.locator('#lab46Close').click();
}
try{for(const [width,height,mobile,mvp] of [[1280,900,false,false],[390,844,true,false],[1280,900,false,true],[390,844,true,true]]){
 const ctx=await browser.newContext({viewport:{width,height},hasTouch:mobile,acceptDownloads:true,reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push({url:r.url(),method:r.method()}));await p.route('**/api/studio?**',r=>r.fulfill(new URL(r.request().url()).searchParams.get('action')==='calibrated-inspiration'?{json:{paletteVersion:null,items:[],hiddenIds:[]}}:{status:503,json:{error:'isolated QA'}}));
 const boot=async q=>{await p.goto(root+q);await p.waitForFunction(()=>!document.getElementById('v42Editor').inert&&!!document.getElementById('cloud50Status'))};
 await boot('?ui=concept1');assert.equal(await p.locator('#drawTool [data-tool=shape]').count(),1);assert.equal(await p.locator('#drawTool [data-tool=bucket]').count(),0);assert(!requests.some(r=>r.url.includes('cat-calibration-bucket')));
 await boot(mvp?'?release=mvp':'?ui=concept1&candidate=1');if(mvp){assert.equal(await p.locator('#cloud50Submit').count(),0);assert.equal(await p.locator('html.cat-mvp').count(),1)}await p.locator('[data-tool=bucket][data-ready=true]').waitFor();assert.equal(await p.locator('#drawTool [data-tool=shape]').count(),0);assert.equal(await p.locator('#catAdvancedShape').count(),1);assert.equal((await get(p)).left.drawing.length,0);assert.equal(await p.locator('#catCandidateInspiration').count(),1);assert.equal(await p.locator('#cat14Gallery').count(),1);
 const tool=async t=>p.locator('#drawTool [data-tool='+t+']').click();
 const pick=async i=>{
  const swatch=p.locator('#drawPalette [data-draw-color]').nth(i);
  const id=await swatch.getAttribute('data-draw-color');
  if(mobile)await swatch.tap();else await swatch.click();
  await swatch.and(p.locator('[aria-pressed=true]')).waitFor({state:'visible'});
  assert.equal(await swatch.getAttribute('data-draw-color'),id);
  return id;
 };
 const xy=async pts=>{await p.locator('#drawSvg').scrollIntoViewIfNeeded();return p.locator('#drawSvg').evaluate((s,pts)=>pts.map(([x,y])=>{const q=new DOMPoint(x*1.38,y*1.38+55).matrixTransform(s.getScreenCTM());return [q.x,q.y]}),pts)};
 const draw=async pts=>{const coords=await xy(pts);await p.mouse.move(...coords[0]);await p.mouse.down();for(const pt of coords.slice(1))await p.mouse.move(...pt,{steps:8});await p.mouse.up()};
 // Read geometry from the SVG, but exercise the topmost input layer like a real finger.
 const tap=async(x,y)=>{
  const [[px,py]]=await xy([[x,y]]);
  if(!mobile){await p.mouse.click(px,py);return}
  const layer=await p.locator('#konvaMount').count() ? '#konvaMount' : '#drawSvg';
  assert(await p.locator(layer).evaluate((el,[x,y])=>el.contains(document.elementFromPoint(x,y)),[px,py]),'tap hits drawing surface');
  await p.touchscreen.tap(px,py);
  assert.equal(await p.evaluate(()=>window.__catEditor.drawPointer),null,'touch has ended');
 };
 await pick(2);await tool('brush');await p.locator('#drawSize').evaluate(el=>{el.value='2';el.dispatchEvent(new Event('input',{bubbles:true}))});
 await draw([[47,66],[60,66],[60,88]]);await draw([[60,88],[47,88],[47,66]]);let d=await get(p);assert.equal(d.left.drawing.length,2);assert.deepEqual(d.left,d.right);
 const fill=await pick(3);await tool('bucket');assert.equal(await p.locator('#v42SizeMount').isVisible(),false,'bucket mode hides size panel');assert.equal(await p.locator('#lab46Size').isVisible(),false,'bucket mode hides mobile size button');assert.equal(await p.locator('#lab46Sym').isVisible(),false,'bucket mode hides mirror button');await tap(53,77);d=await get(p);assert.equal(d.left.drawing.length,3);assert.equal(d.left.drawing[2].tool,'shape');assert.equal(d.left.drawing[2].color,fill);assert.deepEqual(d.left,d.right);
 const filled=structuredClone(d.left.drawing);const recolor=await pick(4);
 if(mobile&&!mvp&&await p.locator('#konvaMount canvas').count()){
  // A second finger must cancel the pending bucket action without cancelling the next tap.
  const session=await ctx.newCDPSession(p);
  try{
   const touch=(type,touchPoints)=>session.send('Input.dispatchTouchEvent',{type,touchPoints});
   const [[x,y]]=await xy([[53,77]]),a={x,y,id:0},b={x:x+65,y,id:1};
   await touch('touchStart',[a]);await touch('touchStart',[a,b]);
   await touch('touchMove',[a,{...b,x:x+80}]);await touch('touchEnd',[]);
   assert.equal(await p.evaluate(()=>window.__catEditor.drawPointer),null);
   assert.deepEqual((await get(p)).left.drawing,filled);
  }finally{await session.detach()}
 }
 await tap(53,77);d=await get(p);assert.equal(d.left.drawing.length,3);assert.equal(d.left.drawing[2].color,recolor);await p.locator('#drawUndo').click();assert.deepEqual((await get(p)).left.drawing,filled);await p.locator('#drawRedo').click();assert.equal((await get(p)).left.drawing[2].color,recolor);
 const before=await get(p);await tap(85,58);assert.deepEqual(await get(p),before);await tap(70.7,80);assert.deepEqual(await get(p),before);
 // A dragged gesture in bucket mode is not a fill.
 await draw([[53,77],[85,58]]);assert.deepEqual(await get(p),before);await tool('brush');if(mobile){assert.equal(await p.locator('#lab46Size').isVisible(),true,'brush restores mobile size button');assert.equal(await p.locator('#lab46Sym').isVisible(),true,'brush restores mirror button')}else assert.equal(await p.locator('#v42SizeMount').isVisible(),true,'brush restores size panel');await tool('bucket');
 await p.locator('#v42Mode [data-focus=right]').click();const rightColor=await pick(5);await tap(53,77);d=await get(p);assert.equal(d.same,false);assert.equal(d.left.drawing[2].color,recolor);assert.equal(d.right.drawing[2].color,rightColor);assert.equal(d.left.drawing.length,3);assert.equal(d.right.drawing.length,3);
 const beforeReload=await get(p);
 await p.reload();await p.waitForFunction(()=>!document.getElementById('v42Editor').inert&&!!document.getElementById('cloud50Status'));await p.locator('[data-tool=bucket][data-ready=true]').waitFor();
 // Existing RC1 opens a blank canvas, preserving the previous meaningful design in its recovery slot.
 const recovery=await p.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v43-previous-draft')));assert.deepEqual(recovery.left,beforeReload.left);assert.deepEqual(recovery.right,beforeReload.right);assert.equal(recovery.same,false);
 await p.locator('#v42Back').click();await p.locator('#v43RestoreDraft').click();await p.locator('#v42Editor').waitFor({state:'visible'});d=await get(p);assert.deepEqual(d.left,beforeReload.left);assert.deepEqual(d.right,beforeReload.right);assert.equal(d.right.drawing[2].color,rightColor);assert.equal(d.left.drawing[2].color,recolor);
 await p.locator('#v42DoneTop').click();await p.locator('#v42SaveFinal').click();const saved=await p.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v4-saved')));assert.equal(saved[0].right.drawing[2].color,rightColor);assert(saved[0].left.drawing.every(o=>['brush','shape','erase'].includes(o.tool)));
 await p.locator('#v42Order').click();if(mvp){assert.equal(await p.locator('#cloud50Submit').count(),0);assert.match(await p.locator('#v42OrderPanel').innerText(),/不會傳送作品或建立訂單/);const contact=p.locator('#v42OrderPanel').getByRole('link',{name:'透過 Instagram 私訊洽詢製作'});assert(await contact.isVisible());assert.equal(await contact.getAttribute('href'),'https://www.instagram.com/wapiti.earring/');assert.equal(await contact.getAttribute('target'),'_blank');assert.equal(await contact.getAttribute('rel'),'noopener noreferrer');const img=p.waitForEvent('download');await p.locator('#v42OrderImage').click();const image=await img,b=await fs.readFile(await image.path());assert.equal(b.readUInt32BE(16),1040);assert.equal(b.readUInt32BE(20),640)}const pending=p.waitForEvent('download');await p.locator('#v42OrderSpec').click();const dl=await pending;const exported=JSON.parse(await fs.readFile(await dl.path(),'utf8'));assert.equal(exported.format,'MILUBANBAN-CAT-DESIGN-V4');assert.equal(exported.left.drawing[2].color,recolor);assert.equal(exported.right.drawing[2].color,rightColor);
 await p.locator('#v42Share').click();await p.waitForFunction(()=>document.getElementById('cardPreview').naturalWidth===1080&&!document.getElementById('cardDownload').disabled);const png=p.waitForEvent('download');await p.locator('#cardDownload').click();const file=await png,bytes=await fs.readFile(await file.path());assert.equal(bytes.readUInt32BE(16),1080);assert.equal(bytes.readUInt32BE(20),1920);await p.locator('#cardClose').click();
 await p.screenshot({path:dir+'/customer-bucket-'+(mvp?'mvp-':'')+width+'.png',fullPage:true});
 await p.locator('#v42EditAgain').click();const beforeGallery=await get(p);await openInspiration(p,width);await p.locator('#cat14Gallery .cat14-card').first().waitFor({state:'visible'});assert.equal(await p.locator('.cat14-card:visible').count(),mobile?4:6);await p.locator('.cat14-more').click();assert.equal(await p.locator('.cat14-card:visible').count(),19);assert.deepEqual(await get(p),beforeGallery);
 await p.locator('.cat14-use').first().click();await p.locator('#catuxDialog .catux-action').filter({hasText:'保留目前作品'}).click();assert.deepEqual(await get(p),beforeGallery);
 await p.locator('.cat14-use').first().click();await p.locator('#catuxDialog .catux-action').filter({hasText:'使用花色'}).click();await p.waitForFunction(()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')).left.name==='蜜糖三花');
 const draft=await get(p);assert.equal(draft.same,true);assert(draft.left.drawing.length>0);const target=draft.left.drawing[0].color;const swatches=await p.locator('#drawPalette [data-draw-color]').evaluateAll(bs=>bs.map(b=>b.dataset.drawColor));const replacement=await pick(swatches.findIndex(id=>id!==target));await tool('bucket');await tap(42,34);const after=await get(p);assert.equal(after.left.drawing[0].color,replacement);assert.deepEqual(after.left,after.right);await p.locator('#drawUndo').click();assert.deepEqual((await get(p)).left,draft.left);
 // Old paint-only link now shows the same gallery; explicit inspiration=0 remains a rollback switch.
 await boot('?ui=concept1&paint=1');assert.equal(await p.locator('#catCandidateInspiration').count(),1);await boot('?ui=concept1&candidate=1&inspiration=0');assert.equal(await p.locator('#cat14Gallery').count(),0);await p.locator('[data-tool=bucket][data-ready=true]').waitFor();
assert.deepEqual(errors,[]);assert(!requests.some(r=>r.method==='POST'&&r.url.includes('/api/studio')));await ctx.close();console.log('PASS customer bucket '+(mvp?'MVP ':'')+width)}
 // Real customer browser with isolated published feed: display swatch stays visual-only; apply uses real pigment.
 for(const width of [390,1280]){
 const ctx=await browser.newContext({viewport:{width,height:844},reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[],requests=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>requests.push({method:r.method(),url:r.url()}));
 const {normalizeGeometry}=await import('../cat-calibration-renderer.mjs'),{inspirationCatalog}=await import('../cat-inspiration-v1.mjs'),{original}=await import('../cat-calibration-core.mjs');
 const palette=[{id:'cream',name:'奶油白',hex:'#F3E9DA',enabled:true},{id:'rust',name:'焦糖',hex:'#A36348',enabled:true}],version='00000000-0000-4000-8000-000000000100',geometry=normalizeGeometry({}),state=original(inspirationCatalog[0],palette);
 state.drawing[0].color='rust';state.drawing[0].points=[[40,40],[60,40],[50,55]];const displayHex=['#A1B2C3',...state.drawing.map(()=> '#112233')],item={id:'01',revision:4,state,displayHex};
 let mode='published';await p.route('**/api/studio?**',async r=>{const a=new URL(r.request().url()).searchParams.get('action');if(a==='palette')return r.fulfill({json:{version,palette,geometry}});if(a==='display-photo-catalog')return r.fulfill({json:{items:['hidden','photo-hidden'].includes(mode)?[]:[{id:'01',revision:2,sha256:'a'.repeat(64)}],hiddenIds:mode==='photo-hidden'?['01']:[]}});if(a==='display-photo')return r.fulfill({contentType:'image/png',body:await fs.readFile('inspiration-assets/cat-01.png')});if(a==='calibrated-inspiration')return r.fulfill(mode==='offline'?{status:503,json:{error:'offline'}}:{json:{paletteVersion:mode==='mismatch'?'different':version,items:mode==='hidden'?[]:[item],hiddenIds:mode==='hidden'?['01','06','12']:[]}});return r.fulfill({status:503,json:{error:'fixture'}})});
 const boot=async(expectCards=true)=>{await p.goto(root+'?release=mvp');await p.waitForFunction(()=>!document.getElementById('v42Editor').inert&&!!document.getElementById('cloud50Status'));await openInspiration(p,width);if(expectCards)await p.locator('#cat14Gallery .cat14-card').first().waitFor({state:'visible'});else await p.locator('#cat14Gallery').filter({hasText:'暫時無法確認花色供應狀態'}).waitFor({state:'visible'})};
 await boot();assert.equal(await p.locator('.cat14-card[data-calibrated]').count(),1);const card=p.locator('.cat14-card').first();assert.equal(await card.getAttribute('data-calibrated'),'4');await p.waitForFunction(()=>{const img=document.querySelector('.cat14-card .cat14-photo img');return img?.complete&&img.naturalWidth===256});assert.match(await card.locator('.cat14-photo img').getAttribute('src'),/action=display-photo&id=01&revision=2/);assert.match(await p.locator('.cat14-card').nth(1).locator('.cat14-photo img').getAttribute('src'),/inspiration-assets\/cat-02\.png/);assert.match(await card.locator('.cat14-svg').innerHTML(),/#A1B2C3/i);const before=await get(p);assert.equal(before.left.drawing.length,0);await card.locator('.cat14-use').click();await p.waitForFunction(()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')).left.name==='蜜糖三花');const saved=await get(p);assert.deepEqual(saved.left.drawing,state.drawing);assert.deepEqual(saved.right,saved.left);assert(saved.designPalette.every(c=>!c.id.startsWith('pubdisplay_')));assert(saved.designPalette.some(c=>c.id==='rust'&&c.hex==='#A36348'));await p.locator('#v42DoneTop').click();await p.locator('#v42SaveFinal').click();const collection=await p.evaluate(()=>localStorage.getItem('mb-cat-v4-saved'));
 mode='photo-hidden';await boot();assert.equal(await p.locator('.cat14-card[data-calibrated]').count(),1);assert.equal(await p.locator('.cat14-card').first().locator('.cat14-photo img').count(),0);assert.equal(await p.locator('.cat14-card').first().locator('.cat14-use').isEnabled(),true);await p.locator('.cat14-more').click();assert.equal(await p.locator('.cat14-card:visible').count(),19);
 mode='hidden';await boot();await p.locator('.cat14-more').click();assert.equal(await p.locator('.cat14-card:visible').count(),16);for(const id of ['01','06','12'])assert.equal(await p.locator('[data-inspiration-id="'+id+'"]').count(),0);for(const m of ['mismatch','offline']){mode=m;await boot(m!=='offline');assert.equal(await p.locator('.cat14-card[data-calibrated]').count(),0);assert.equal(await p.evaluate(()=>localStorage.getItem('mb-cat-v4-saved')),collection);}
 assert.deepEqual(errors,[]);assert(!requests.some(r=>r.method==='POST'&&r.url.includes('/api/studio')));await ctx.close();console.log('PASS published customer display/real pigment, mismatch and offline fallback '+width);
 }
 // Dense input benchmark (non-destructive, report timing without claiming real device latency).
 const ctx=await browser.newContext(),p=await ctx.newPage();await p.goto(root+'inspiration-calibration.html');const perf=await p.evaluate(async()=>{const {rasterBucket}=await import('/cat-calibration-bucket.mjs'),head='M10 10 H130 V120 H10 Z',ops=Array.from({length:120},(_,i)=>({row:i+1,op:{tool:'brush',width:2,points:Array.from({length:80},(_,j)=>[20+(j%20),20+i*.3])}}));const t=performance.now(),r=rasterBucket(head,ops,[25,25]);return {ms:performance.now()-t,ops:120,points:9600,kind:r.kind}});assert.equal(perf.kind,'recolor');await fs.writeFile(dir+'/customer-bucket-perf.json',JSON.stringify(perf,null,2));console.log('BUCKET PERF '+JSON.stringify(perf));await ctx.close();
}finally{await browser.close()}
