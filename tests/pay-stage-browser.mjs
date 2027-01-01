// Real browser -> local HTTP -> actual disposable PostgreSQL. Gateway is intercepted,
// never contacted. This is NOT official ECPay hosted transaction evidence.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
import {syntheticCheckoutSnapshot} from './pay-stage-fixture.mjs';
import {checkMac,verifyMac} from '../cat-ecpay-checkout.mjs';
import {startStageHarness} from './pay-stage-harness.mjs';
import {repo,q} from './pay-stage-postgres-helper.mjs';
const {chromium,webkit}=createRequire(import.meta.url)(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const engine=process.env.CAT_BROWSER||'chromium', browser=await (engine==='webkit'?webkit:chromium).launch({headless:true});
const config={mode:'stage',merchantId:'3002607',hashKey:'synthetic-key',hashIV:'synthetic-iv',origin:'https://example.invalid'};
const h=await startStageHarness({repo,config});
const pageUrl=h.local+'/checkout-demo.html',gateway='https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5';
const snapshot=syntheticCheckoutSnapshot(normalizeGeometry({}));
let providerIndex=1000000000;
async function callback(fields,overrides={}){
 const f={MerchantID:config.merchantId,MerchantTradeNo:fields.MerchantTradeNo,TradeAmt:fields.TotalAmount,TradeNo:String(providerIndex),RtnCode:'1',SimulatePaid:'0',PaymentType:fields.ChoosePayment==='Credit'?'Credit_CreditCard':'ATM_TAISHIN',...overrides};
 const r=await fetch(h.local+'/api/checkout?op=callback',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({...f,CheckMacValue:checkMac(f,config)})});assert.equal(r.status,200);assert.equal(await r.text(),'1|OK');
}
async function setup(viewport){
 const ctx=await browser.newContext({viewport,hasTouch:viewport.width<700}),p=await ctx.newPage(),posts=[],errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.addInitScript(({origin,snapshot})=>{if(location.origin===origin&&!sessionStorage.getItem('cat-checkout-demo-v1'))sessionStorage.setItem('cat-checkout-demo-v1',JSON.stringify(snapshot));},{origin:h.local,snapshot});
 await p.route('**/*',async r=>{
  const url=r.request().url();
  if(url===gateway){
   const fields=Object.fromEntries(new URLSearchParams(r.request().postData()||''));
   assert.equal(r.request().method(),'POST');assert(verifyMac(fields,config));posts.push(fields);
   return r.fulfill({status:200,contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><h1>隔離金流替身</h1><a id="return" href="'+pageUrl+'?stage=1&return=1&paid=1">返回 CAT LAB</a>'});
  }
  if(url.startsWith(h.local+'/')||url.startsWith('data:'))return r.continue();
  return r.abort();
 });
 return {ctx,p,posts,errors};
}
async function fill(p,{payment='Credit',delivery='home'}={}){
 await p.locator('[data-next="1"]').click();await p.locator('#fill').click();
 if(delivery==='manual')await p.locator('input[name=delivery][value=manual]').check();
 await p.locator('[data-next="2"]').click();
 await p.locator('input[name=payment][value='+payment+']').check();
 await p.locator('#confirm').check();
}
async function layout(p){assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert(await p.locator('#pay').evaluate(e=>e.hidden||!e.getClientRects().length||e.getBoundingClientRect().height>=44));}
await mkdir('pay-ui-results',{recursive:true});
try{
 // Demo remains a separate, network-free journey.
 {const {ctx,p,posts,errors}=await setup({width:390,height:844});await p.goto(pageUrl);await fill(p);await p.locator('#pay').click();await p.locator('[data-result=success]').click();assert.equal(await p.locator('#result-title').textContent(),'模擬付款成功');assert.equal(posts.length,0);assert.deepEqual(errors,[]);await ctx.close();}
 // Complete checkout on three viewport classes; one real server record per flow.
 for(const [i,viewport] of [{width:320,height:568},{width:390,height:844},{width:1280,height:800},{width:844,height:390}].entries()){
  providerIndex++;
  const {ctx,p,posts,errors}=await setup(viewport);
  if(i===0){await p.goto(h.local+'/stage-fixture.html');await p.locator('#stage-fixture-start').click();await p.waitForURL(pageUrl+'?stage=1');}else await p.goto(pageUrl+'?stage=1');await layout(p);assert.equal(await p.locator('#art img').count(),2);
  await p.locator('#qty').selectOption('2');
  await p.screenshot({path:'pay-ui-results/'+engine+'-'+viewport.width+'-design.png',fullPage:true});
  const payment=i===1?'ATM':'Credit',delivery=i===1?'manual':'home';
  await fill(p,{payment,delivery});await layout(p);
  assert.equal(await p.locator('#total').textContent(),delivery==='home'?'NT$1,680':'NT$1,600');
  assert.equal(await p.locator('#shipping').textContent(),delivery==='home'?'NT$80':'免運');
  assert.match(await p.locator('#review').textContent(),delivery==='home'?/宅配/:/另約取貨/);
  await p.screenshot({path:'pay-ui-results/'+engine+'-'+viewport.width+'-review.png',fullPage:true});
  await p.locator('#pay').click();await p.locator('#return').waitFor();
  assert.equal(posts.length,1);const f=posts[0];assert.equal(f.TotalAmount,delivery==='home'?'1680':'1600');assert.equal(f.ChoosePayment,payment);
  assert.equal(f.ClientBackURL,'https://example.invalid/checkout-demo.html?stage=1&return=1');assert(!JSON.stringify(f).includes('測試顧客'));
  await callback(f,{SimulatePaid:'1'});await p.locator('#return').click();await p.getByText('等待測試付款確認',{exact:true}).waitFor();
  assert(await p.locator('#stage-resume').isHidden());
  await callback(f);await callback(f);await p.locator('#stage-refresh').click();await p.getByText('綠界測試付款已確認',{exact:true}).waitFor();await layout(p);
  await p.reload();await p.getByText('綠界測試付款已確認',{exact:true}).waitFor();assert.equal(posts.length,1);assert.deepEqual(errors,[]);
  await p.screenshot({path:'pay-ui-results/'+engine+'-'+viewport.width+'-result.png',fullPage:true});
  if(i===0){await p.evaluate(()=>{const s=JSON.parse(sessionStorage.getItem('cat-checkout-demo-v1'));s.design.title='other';s.design.left.drawing[0].width=9;sessionStorage.setItem('cat-checkout-demo-v1',JSON.stringify(s));});await p.reload();await p.getByText('綠界測試付款已確認',{exact:true}).waitFor();assert.equal(await p.locator('#art img').count(),0);await p.locator('#stage-new').click();await p.getByText('將我的貓咪帶回家',{exact:true}).waitFor();assert.equal(posts.length,1);}
  await ctx.close();
 }
 // Lost create response after DB write: same order resumed; no new request.
 {const {ctx,p,posts,errors}=await setup({width:390,height:844});await p.goto(pageUrl+'?stage=1');await fill(p);
  const before=Number(await q('select count(*) from public.cat_pay_stage_orders'));
  let lost=true;await p.route('**/api/checkout?op=create',async r=>{if(!lost)return r.fallback();lost=false;await r.fetch();return r.abort();});
  await p.locator('#pay').click();await p.getByText('暫時無法確認訂單',{exact:true}).waitFor();
  assert.equal(Number(await q('select count(*) from public.cat_pay_stage_orders')),before+1);
  await p.reload();await p.getByText('等待測試付款確認',{exact:true}).waitFor();
  await p.locator('#stage-resume').click();await p.locator('#return').waitFor();assert.equal(posts.length,1);
  assert.equal(Number(await q('select count(*) from public.cat_pay_stage_orders')),before+1);
  await p.locator('#return').click();await p.getByText('等待測試付款確認',{exact:true}).waitFor();assert(await p.locator('#stage-resume').isHidden());
  assert.deepEqual(errors,[]);await ctx.close();}
 // Return URL alone is not authorization or payment evidence.
 {const {ctx,p}=await setup({width:390,height:844});await p.goto(pageUrl+'?stage=1&return=1&paid=1');await p.getByText('找不到此裝置的訂單憑證',{exact:true}).waitFor();await ctx.close();}
 assert.equal(await q('select count(*) from public.cat_pay_stage_events'),'4');
 console.log(engine+' PASS: demo, 4 viewports, stage returns, status, replay, lost response, forged return; intercepted provider only');
}finally{await browser.close();await h.close();}
