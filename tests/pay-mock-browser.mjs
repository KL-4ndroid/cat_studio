import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {startMockHarness} from './pay-mock-harness.mjs';
import {syntheticCheckoutSnapshot} from './pay-stage-fixture.mjs';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
const {chromium,webkit}=createRequire(import.meta.url)(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const engine=process.env.CAT_BROWSER||'chromium',browser=await(engine==='webkit'?webkit:chromium).launch({headless:true});
const h=await startMockHarness();
const snapshot=syntheticCheckoutSnapshot(normalizeGeometry({}));
await mkdir('pay-ui-results',{recursive:true});
try{
 for(const viewport of [{width:320,height:568},{width:390,height:844},{width:1280,height:800}]){
  const ctx=await browser.newContext({viewport}),p=await ctx.newPage(),errors=[],blocked=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>{const u=r.request().url();if(u.startsWith(h.local+'/api/')||!u.startsWith(h.local+'/')&&!u.startsWith('data:')){blocked.push(u);return r.abort();}return r.continue();});
  await p.addInitScript(({origin,snapshot})=>{if(location.origin===origin&&!sessionStorage.getItem('cat-checkout-demo-v1'))sessionStorage.setItem('cat-checkout-demo-v1',JSON.stringify(snapshot));},{origin:h.local,snapshot});
  async function order(payment){await p.goto(h.local+'/checkout-demo.html?mock=1');await p.locator('[data-next="1"]').click();await p.locator('#fill').click();await p.locator('[data-next="2"]').click();await p.locator('input[name=payment][value='+payment+']').check();await p.locator('#confirm').check();await p.locator('#pay').click();await p.getByText('已建立模擬訂單',{exact:true}).waitFor();await p.locator('#mock-orders').click();await p.locator('.mock-order').first().waitFor();await p.locator('#mock-detail .mock-order-id').waitFor();}
  const act=async type=>{const target=p.locator('[data-event="'+type+'"]');try{await target.click({timeout:10000});}catch(e){console.log('mock debug:',await p.locator('#mock-heading').textContent(),await p.locator('#mock-detail').textContent(),errors);throw e;}};
  await p.goto(h.local+'/');await p.locator('#mock-fixture-start').click();await p.waitForURL(h.local+'/checkout-demo.html?mock=1');
  await order('Credit');await p.locator('#owner-tab').click();assert.equal(await p.locator('[data-event=start]').count(),0);
  await p.locator('#provider-tab').click();await act('paid');await p.locator('#owner-tab').click();await act('mismatch');assert.equal(await p.locator('[data-event=review]').count(),0);await act('reconcile');for(const type of ['review','start','quality','ship'])await act(type);
  assert(await p.locator('#mock-detail').getByText('已出貨（模擬）',{exact:true}).isVisible());
  await p.screenshot({path:'pay-ui-results/'+engine+'-mock-owner-'+viewport.width+'.png',fullPage:true});
  await order('ATM');await p.locator('#provider-tab').click();await act('atm_issue');assert(await p.getByText('非真實帳號，不可轉帳',{exact:true}).isVisible());await act('expire');await act('paid');await p.locator('#owner-tab').click();await act('reconcile');assert.equal(await p.locator('[data-event=review]').count(),0);
  await p.locator('#customer-tab').click();await act('refund_request');await p.locator('#owner-tab').click();await act('refund_approve');await p.locator('#provider-tab').click();await act('refund_confirm');assert(await p.locator('#mock-detail').getByText('模擬已退款',{exact:true}).isVisible());
  await p.reload();await p.locator('#mock-detail').getByText('模擬已退款',{exact:true}).waitFor();assert.equal(await p.locator('.mock-order').count(),2);
  const stored=await p.evaluate(()=>JSON.parse(sessionStorage.getItem('cat-pay-keyless-v1')));assert.equal(stored.length,2);assert(stored.every(r=>r.order.mode==='mock'&&!r.order.manufacturingReleased));assert(!JSON.stringify(stored).includes('customer@example.invalid'));assert(!JSON.stringify(stored).includes('0900000000'));
  await p.screenshot({path:'pay-ui-results/'+engine+'-mock-customer-'+viewport.width+'.png',fullPage:true});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);await ctx.close();
 }
 console.log(engine+' keyless PASS: checkout, role simulation, payment, ATM expiry, late payment, refund, reconciliation, production, reload; zero API/gateway traffic');
}finally{await browser.close();await h.close();}
