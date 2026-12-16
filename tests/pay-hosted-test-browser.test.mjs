// Actual Chromium/WebKit UI against an intercepted HTTPS origin and synthetic Auth/REST.
// Distinct from real local Supabase CI and from hosted/Muse acceptance.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,extname} from 'node:path';
import {hostedFixture} from './pay-hosted-test-fixture.mjs';
import {hostedContext} from '../cat-pay-hosted-boundary.mjs';
const engine=process.env.CAT_QA03_ENGINE;
if(!['chromium','webkit'].includes(engine)||!process.env.RUNNER_TEMP||process.env.PAY_DISPOSABLE_DB!=='1')throw Error('isolated_browser_required');
const pw=createRequire(import.meta.url)(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const base=fileURLToPath(new URL('../',import.meta.url)),types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon','.woff2':'font/woff2'};
test('hosted QA browser: actual editor, four steps, lost create response, same-order recovery, member and owner review',async()=>{
 const f=hostedFixture(),browser=await pw[engine].launch({headless:true}),dir='pay-tx-visual-results/'+engine+'/hosted-test-ui',manifest=[],errors=[],blocked=[];
 await mkdir(dir,{recursive:true});const ctx=await browser.newContext({viewport:{width:390,height:844}});
 let lose=true;
 const cookie=async actor=>ctx.addCookies([{name:'__Host-cat-account-access',value:actor.jwt,url:f.origin,httpOnly:true,secure:true,sameSite:'Lax'}]);
 const actorFrom=headers=>f.byToken.get(String(headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith('__Host-cat-account-access='))?.slice('__Host-cat-account-access='.length));
 await cookie(f.actors.member);
 await ctx.route('**/*',async route=>{
  const req=route.request(),u=new URL(req.url());
  if(['data:','blob:'].includes(u.protocol))return route.continue();
  if(u.origin!==f.origin){blocked.push(u.origin);return route.abort();}
  const action=u.searchParams.get('action'),headers=await req.allHeaders(),json=(body,status=200)=>route.fulfill({status,contentType:'application/json',body:JSON.stringify(body)});
  if(u.pathname==='/api/pay-test'){
   const result=await f.invoke(action||'',req.postDataJSON(),{actor:null,method:req.method(),headers:{...headers,host:u.host,origin:headers.origin},query:Object.fromEntries(u.searchParams)});
   if(action==='create'&&result.status===200&&lose){lose=false;return route.abort('failed');}
   return route.fulfill({status:result.status,headers:{...result.headers,'Content-Type':'application/json'},body:JSON.stringify(result.body)});
  }
  if(u.pathname==='/api/account'){
   if(action==='status'){const a=actorFrom(headers);return a?.active?json({authenticated:true,context:hostedContext(f.service,a)}):json({error:'unauthorized'},401);}
   if(action==='capabilities')return json({enabled:false,signup:false,claim:false});
   return json({error:'not_found'},404);
  }
  if(u.pathname==='/api/studio'&&action==='palette')return json({version:f.paletteVersion,palette:f.design.palette,geometry:f.design.geometry});
  if(u.pathname.startsWith('/api/'))return json({error:'not_found'},404);
  if(u.pathname==='/_qa-owner.html')return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/cat-pay-hosted.css"><main id="owner"></main>'});
  const path=resolve(base,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname))),mime=types[extname(path)];
  if(!path.startsWith(base)||!mime)return route.fulfill({status:404,body:''});
  try{return route.fulfill({status:200,contentType:mime,body:await readFile(path)});}catch{return route.fulfill({status:404,body:''});}
 });
 const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
 async function shot(id){const file=id+'.png';await p.screenshot({path:dir+'/'+file,fullPage:true,animations:'disabled'});manifest.push({id,file,engine,fixture:'mock HTTPS/Auth/REST',viewport:p.viewportSize(),sha:process.env.GITHUB_SHA||'local'});}
 try{
  await p.goto(f.origin+'/?checkout-hosted-test=1');await p.locator('#catB02Start').click();await p.locator('#v42Editor:not([inert])').waitFor();await p.locator('#drawSvg').scrollIntoViewIfNeeded();
  const draw=async(x,y)=>{const points=await p.locator('#drawSvg').evaluate((svg,[x,y])=>[[x,y],[x+6,y+3]].map(([a,b])=>{const q=new DOMPoint(a*1.38,55+b*1.38).matrixTransform(svg.getScreenCTM());return{x:q.x,y:q.y};}),[x,y]);await p.mouse.move(points[0].x,points[0].y);await p.mouse.down();await p.mouse.move(points[1].x,points[1].y,{steps:8});await p.mouse.up();};
  await draw(48,45);await p.locator('#v42Mode [data-focus=right]').click();await p.locator('#drawSvg').scrollIntoViewIfNeeded();await draw(92,45);
  await p.locator('#v42DoneTop').click();await p.locator('#v42Finish').waitFor();
  await p.locator('#v42Finish details.clay-naming > summary').click();await p.locator('#v42Name').fill('合成測試雙耳');
  await p.locator('#v42Finish details.clay-appearance > summary').click();await p.locator('#v42Order').click();await p.locator('#catCheckoutDemo').click();await p.waitForURL('**/checkout-test.html');await p.locator('#checkout:not([hidden])').waitFor();
  const snap=await p.evaluate(()=>JSON.parse(sessionStorage.getItem('cat-pay-hosted-test-snapshot-v1')));
  assert.equal(snap.design.same,false);assert(snap.design.left.drawing.length&&snap.design.right.drawing.length);assert.notDeepEqual(snap.design.left.drawing,snap.design.right.drawing);assert.equal(snap.txContext.paletteVersion,f.paletteVersion);assert.equal(snap.txContext.policyVersion,'hosted-test-v1');
  assert.equal(await p.locator('#art img').count(),2);assert.equal(await p.locator('#total').textContent(),'NT$ 880');await shot('A04-step1');
  await p.locator('[data-next="1"]').click();await p.locator('#fill').click();assert(await p.locator('#name').getAttribute('readonly')!==null);await shot('A04-step2');
  await p.locator('[data-next="2"]').click();await p.locator('#confirm').check();await shot('A04-step3');
  await p.locator('#pay').click();await p.locator('#resume').waitFor();assert.equal(f.orders.size,1);assert.equal(f.createCount(),1);
  const original=[...f.orders.values()][0];assert.equal(original.p_snapshot.pricing.total,880);assert.deepEqual(original.p_snapshot.render,snap.render);
  assert.deepEqual(original.p_snapshot.design,Object.fromEntries(['format','version','revision','same','left','right','geometry','palette'].map(k=>[k,snap.design[k]])));
  await p.reload();await p.locator('#resume').waitFor();await p.locator('#resume').click();await p.getByRole('heading',{name:'測試訂單已建立',exact:true}).waitFor();assert((await p.locator('#test-order').textContent()).includes(original.p_id));assert.equal(f.createCount(),1);await shot('A05-recovered');
  await p.goto(f.origin+'/orders.html');await p.locator('.pay-hosted-order').first().click();await p.locator('#payDetail .pay-hosted-pair img').nth(1).waitFor();await shot('A05-member-detail');
  await cookie(f.actors.other);await p.reload();await p.getByText('目前沒有測試訂單。',{exact:true}).waitFor();
  await p.goto(f.origin+'/checkout-test.html');await p.getByText(/原測試訂單屬於另一登入身份/).waitFor();assert.equal(await p.locator('#checkout').isVisible(),false);assert.equal(f.createCount(),1);
  // Verify the actual owner view module in a minimal controlled browser host; real Studio login is Muse scope.
  await p.goto(f.origin+'/_qa-owner.html');
  await p.evaluate(async token=>{const {mountHostedTestStudio}=await import('/cat-pay-hosted-test-studio.mjs');const view=mountHostedTestStudio({host:document.getElementById('owner'),getSession:()=>({token,role:'owner',epoch:1,view:'payment'})});await view.open();},f.actors.owner.jwt);
  await p.locator('#owner button.order').first().click();await p.getByRole('heading',{name:'製作資料核對（唯讀）',exact:true}).waitFor();await p.locator('#owner .pay-hosted-pair img').nth(1).waitFor();assert((await p.locator('#owner').textContent()).includes('SYNTHETIC-001'));assert.equal(await p.getByRole('button',{name:/放行|退款|扣款/}).count(),0);await shot('A06-owner-detail');
  f.actors.owner.allowed=false;await p.getByRole('button',{name:'重新確認',exact:true}).click();await p.getByText('測試入口未開放或管理員資格未確認。',{exact:true}).waitFor();assert.equal(await p.locator('#owner .pay-hosted-pair img').count(),0);
  assert.equal(f.orders.size,1);assert.deepEqual(errors,[]);assert(!blocked.some(x=>/ecpay|supabase/i.test(x)));
  console.log('Hosted UI mock HTTPS '+engine+': real editor + 4 steps + ambiguous response recovery + cross-account + owner review PASS');
 }finally{await writeFile(dir+'/manifest.json',JSON.stringify({manifest,errors,blocked},null,2));await browser.close();}
});
