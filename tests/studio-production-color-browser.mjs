import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url),{chromium}=require(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
try{for(const width of [390,1280]){
 const p=await browser.newPage({viewport:{width,height:844}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 await p.route('http://127.0.0.1:8765/qa-production',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta name="viewport" content="width=device-width"><button id="compare">比對</button><p id="status"></p><div id="rows"></div>'}));await p.goto('http://127.0.0.1:8765/qa-production');
 await p.evaluate(async()=>{const {mountProductionColorAudit}=await import('/cat-production-color-audit.mjs');const f=window.fixture={role:'staff',calls:0,order:{design:{palette:[{id:'blue',name:'藍',hex:'#005DFA',code:'571'},{id:'red',name:'紅',hex:'#DE182F',code:'546'}]}},live:[{id:'blue',name:'藍',hex:'#0011FA',code:'571',enabled:false}],fail:false,defer:false};f.before=JSON.stringify(f.order);f.app=mountProductionColorAudit({host:document.querySelector('#rows'),status:document.querySelector('#status'),button:document.querySelector('#compare'),getOrder:()=>f.order,getRole:()=>f.role,earColors:()=>({left:['blue'],right:['red']}),getCurrent:async()=>{f.calls++;if(f.fail)throw Error('fixture unavailable');if(f.defer)await new Promise(r=>f.release=r);return {version:'v2',palette:f.live}}});f.app.open()});
 assert(await p.locator('#compare').isHidden());assert.match(await p.locator('#rows').innerText(),/#005DFA · 顏料 571/);assert.equal(await p.evaluate(()=>fixture.calls),0);
 await p.evaluate(()=>{fixture.role='owner';fixture.app.open()});await p.locator('#compare').click();await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('已與目前'));
 assert.match(await p.locator('#rows').innerText(),/目前色 #0011FA.*ΔE00/);assert.match(await p.locator('#rows').innerText(),/目前已停用/);assert.match(await p.locator('#rows').innerText(),/目前色票已移除/);assert(await p.evaluate(()=>JSON.stringify(fixture.order)===fixture.before));
 await p.evaluate(()=>fixture.fail=true);await p.locator('#compare').click();await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('無法核對'));assert(!(await p.locator('#rows').innerText()).includes('#0011FA'));
 await p.evaluate(()=>{fixture.fail=false;fixture.defer=true});await p.locator('#compare').click();await p.waitForFunction(()=>typeof fixture.release==='function');await p.evaluate(()=>{fixture.app.reset();fixture.order=null;fixture.role='staff';fixture.release()});assert.equal(await p.locator('#rows').innerText(),'');assert(await p.locator('#compare').isHidden());assert.deepEqual(errors,[]);
 console.log('PASS COLOR-04 production snapshot '+width+' historical color, owner comparison, fail closed and stale-session reset');await p.close();
}}finally{await browser.close()}
