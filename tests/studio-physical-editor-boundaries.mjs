// Isolated editor fixture using actual STUDIO HTML, renderer and pointer handlers.
// No live API, credentials, writes, or private photos.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url),{chromium}=require(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const root='http://127.0.0.1:8765/',html=fs.readFileSync(new URL('../studio.html',import.meta.url),'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'');
const browser=await chromium.launch({executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim(),headless:true});
try{for(const width of [320,390,1280]){
 const ctx=await browser.newContext({viewport:{width,height:844}}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept());
 await p.route(root+'studio.html?editor-boundary=1',r=>r.fulfill({contentType:'text/html',body:html}));
 await p.goto(root+'studio.html?editor-boundary=1');await p.addScriptTag({url:root+'cat-studio-physical-editor-v1.js'});
 await p.evaluate(async()=>{
  const host=document.querySelector('#physicalEditor'),center=document.querySelector('#physicalCenter');center.replaceChildren(host);center.hidden=false;document.querySelector('main').replaceChildren(center);
  const model=await import('/cat-studio-physical-snapshot.mjs'),core=await import('/cat-calibration-core.mjs'),{normalizeGeometry}=await import('/cat-calibration-renderer.mjs'),{rasterBucket}=await import('/cat-calibration-bucket.mjs');
  const palette=[{id:'cream',name:'奶油白',hex:'#F3E9DA',enabled:true},{id:'rust',name:'焦糖',hex:'#A36348',enabled:true}],version='00000000-0000-0000-0000-000000000010',geometry=normalizeGeometry({}),blob=await (await fetch('/inspiration-assets/cat-01.png')).blob(),sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),v=>v.toString(16).padStart(2,'0')).join('');
  const work={id:'00000000-0000-0000-0000-000000000020',display_no:1,legacy_id:'01',name:'蜜糖三花',normalized_sha:sha};
  const config={palette,version,geometry},requests=[],completed=[];
  let activeWork=work;
  const calibration=d=>({schema:1,rows:d.rows,palette:d.palette,geometry:d.geometry,originalDesign:d.originalDesign,productionDesign:d.productionDesign});
  const editor=window.CatStudioPhysicalEditorV1.mount({getToken:()=> 'isolated-fixture',requestApi:async(action,b)=>{if(action==='palette')return config;if(action!=='physical-append')throw Error('unexpected action');requests.push(structuredClone(b));const d=model.buildDraft(activeWork,{...model.initialDraft(activeWork,config),rows:b.rows});return {work_id:activeWork.id,revision:b.expected+1,parent_revision:b.parent??(b.expected||null),request_id:b.requestId,palette_version:b.paletteVersion,photo_sha:b.photoSha,calibration:calibration(d)}},onSaved:(w,n)=>completed.push(n),onClose:()=>{}});
  window.fixture={editor,requests,completed,config,work,model,core,rasterBucket,blob,async startLarge(n){activeWork={...work,display_no:20,legacy_id:null,name:'容量測試'};const d=model.initialDraft(activeWork,config),points=Array.from({length:8192},()=>[123.45,123.45]),rows=[...d.rows,...Array.from({length:n},(_,i)=>core.newPattern('brush',points,6,palette[0],'容量測試 '+i))];const v=model.buildDraft(activeWork,{...d,rows});await editor.start(activeWork,{n:1,model:v},1,blob)}};
  await editor.start(work,null,0,blob);
 });
 const ed=id=>p.locator('#physicalEditor'+id),count=()=>ed('Region').locator('option').count(),draw=async(points)=>{await ed('DesignStage').scrollIntoViewIfNeeded();const coords=await ed('Design').evaluate((h,pts)=>{const m=h.shadowRoot.querySelector('svg').getScreenCTM();return pts.map(([x,y])=>{const q=new DOMPoint(x*1.38,y*1.38+55).matrixTransform(m);return [q.x,q.y]})},points);await p.mouse.move(...coords[0]);await p.mouse.down();for(const point of coords.slice(1))await p.mouse.move(...point);await p.mouse.up()};
 const baseline=await count();assert(baseline>1);await ed('Region').selectOption('0');const initial=(await ed('Hex').inputValue()).toLowerCase();
 for(let i=1;i<=25;i++)await ed('Hex').fill('#'+i.toString(16).padStart(6,'0'));
 for(let i=0;i<20;i++){assert(await ed('Undo').isEnabled());await ed('Undo').click()}
 assert(await ed('Undo').isDisabled());assert.equal((await ed('Hex').inputValue()).toLowerCase(),'#000005');
 for(let i=0;i<20;i++){assert(await ed('Redo').isEnabled());await ed('Redo').click()}
 assert(await ed('Redo').isDisabled());assert.equal((await ed('Hex').inputValue()).toLowerCase(),'#000019');
 await ed('Hex').fill(initial);await ed('Region').selectOption('1');const originalLabel=await ed('Region').locator('option[value="1"]').textContent();await ed('Delete').click();assert.equal(await count(),baseline-1);assert.equal(await ed('Region').locator('option[value="1"]').count(),0);await ed('Undo').click();assert.equal(await count(),baseline);assert.equal(await ed('Region').locator('option[value="1"]').textContent(),originalLabel);await ed('Redo').click();assert.equal(await count(),baseline-1);
 await ed('Region').selectOption('0');await ed('Tool').selectOption('shape');await draw([[65,52]]);assert.equal(await count(),baseline-1);await draw([[65,52],[76,52],[75,62],[65,52]]);assert.equal(await count(),baseline);assert.equal(await ed('Region').inputValue(),String(baseline));await ed('Tool').selectOption('select');assert.equal(await ed('Design').evaluate(h=>getComputedStyle(h).touchAction),'auto');
 // Browser raster behavior: a hole is complex; erasing the boundary opens a loop.
 const result=await p.evaluate(()=>{const {rasterBucket}=window.fixture,head='M0 0H140V130H0Z',loop={row:1,op:{tool:'brush',width:2,points:[[40,40],[60,40],[60,60],[40,60],[40,40]]}},island={row:2,op:{tool:'brush',width:3,points:[[50,50]]}},erase={row:2,op:{tool:'erase',width:8,points:[[50,37],[50,43]]}};return {closed:rasterBucket(head,[loop],[45,45]),complex:rasterBucket(head,[loop,island],[45,45]),open:rasterBucket(head,[loop,erase],[45,45]),erased:rasterBucket(head,[loop,erase],[50,40]),stillPainted:rasterBucket(head,[loop,erase],[40,50])}});
 assert.equal(result.closed.kind,'fill');assert.equal(result.complex.reason,'complex');assert.equal(result.open.reason,'open');assert.equal(result.erased.reason,'open');assert.deepEqual(result.stillPainted,{kind:'recolor',row:1});
 assert.equal(await p.evaluate(()=>window.fixture.requests.length),0);await ed('Save').click();await p.waitForFunction(()=>window.fixture.completed.length===1);
 const payload=await p.evaluate(()=>window.fixture.requests[0]);assert.equal(payload.rows.length,baseline+1);assert.equal(payload.rows[1].label,originalLabel);assert.equal(payload.rows[1].deleted,true);assert.equal(payload.rows.at(-1).tool,'shape');assert(payload.rows.at(-1).points.length>=3);
 assert(await ed('').isHidden());console.log('PASS cloud legacy tombstone shape undo/redo and bucket boundaries '+width);
 if(width===320){for(const [n,msg] of [[6,'資料庫容量'],[8,'950 KB']]){
  await p.evaluate(n=>window.fixture.startLarge(n),n);assert.equal(await count(),n+1);const before=await ed('Design').evaluate(h=>h.shadowRoot.querySelector('svg').outerHTML.length);
  await ed('Save').click();assert((await ed('Status').textContent()).includes(msg));assert(await ed('Pigment').isEnabled());assert(await ed('Save').isEnabled());assert.equal(await count(),n+1);assert.equal(await ed('Design').evaluate(h=>h.shadowRoot.querySelector('svg').outerHTML.length),before);assert.equal(await p.evaluate(()=>window.fixture.requests.length),1);await ed('Cancel').click();assert(await ed('').isHidden());
 }console.log('PASS cloud oversized drafts retained without request')}
 assert.deepEqual(errors,[]);await ctx.close()
}}finally{await browser.close()}
