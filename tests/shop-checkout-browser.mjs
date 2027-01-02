// App served from this checkout in an ephemeral browser. All requests, including
// map and payment submissions, are intercepted. Never contact ECPay or a real DB.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { CMS_DEFAULTS } from '../cat-cms-core.mjs';
import { quote, customer } from '../cat-shop-domain.mjs';
import { mapForm, paymentForm, returnStore } from '../cat-shop-provider.mjs';

const require = createRequire(import.meta.url);
const module = require(process.env.CAT_PLAYWRIGHT_PATH || 'playwright');
const pw = module.pw || module;
const app = 'https://shop.invalid';
const root = fileURLToPath(new URL('../', import.meta.url));
const mime = { '.html':'text/html; charset=utf-8', '.mjs':'text/javascript', '.js':'text/javascript',
  '.css':'text/css', '.png':'image/png', '.webp':'image/webp', '.jpg':'image/jpeg', '.svg':'image/svg+xml',
  '.json':'application/json', '.woff2':'font/woff2' };
const shots = process.env.CAT_SHOP_SCREEN_DIR;
const snap = 'cat-shop-snapshot-v1', receipt = 'cat-shop-receipt-v1';
const customerMock = { name:'測試顧客', phone:'0900000000', email:'customer@example.invalid' };
const ready = '#shop[aria-busy="false"]';
const done = '.ccb-confirm:visible, #v42Done:visible';
const click = async (p, s) => {
  const el = p.locator(s).first();
  await (p.viewportSize().width < 700 ? el.tap() : el.click());
};
async function scene(t, engine, width, height, mode = null) {
  const b = await pw[engine].launch({ headless: true });
  t.after(() => b.close());
  const ctx = await b.newContext({ viewport:{width,height}, hasTouch:width<700, isMobile:width<700,
    reducedMotion:'reduce', locale:'zh-TW', serviceWorkers:'block' });
  const p = await ctx.newPage();
  const cfg = { mode, origin:app, merchantId:'1', logisticsId:'2', logistics:'UNIMARTC2C',
    service:randomUUID(), hashKey:randomUUID(), hashIV:randomUUID(), liveEnabled:mode==='production' };
  const state = { calls:[], submitted:[], maps:[], payment:[], errors:[], revision:1, member:mode==='stage',
    commerce:{ ...CMS_DEFAULTS.commerce }, order:null, failCreate:false, lostResponse:false };
  p.setDefaultTimeout(10000);
  p.on('pageerror', e => state.errors.push(e.message));
  const log = async (label, actionVisible = true) => {
    await p.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true, label);
    if (actionVisible) {
      assert(await p.locator('#next').evaluate(el => {
        const r = el.getBoundingClientRect();
        return r.top >= 0 && r.bottom <= innerHeight + 1 && r.height >= 44;
      }), label + ' primary action visible');
    }
    if (shots) {
      await mkdir(shots, { recursive:true });
      await p.waitForTimeout(250); // allow native touch highlight to fade before the evidence capture
      await p.screenshot({mask:[p.locator('#contact:visible')],path:resolve(shots, [engine, width, mode || 'preview',label].join('-') + '.png')});
    }
  };
  const press = s => click(p, s);
  async function render(route) {
    const req = route.request(), u = new URL(req.url()), op = u.searchParams.get('op');
    const json = (body, status=200) => route.fulfill({status, json:body});
    if (u.origin !== app) {
      if (req.method() !== 'POST') return route.abort();
      const fields = Object.fromEntries(new URLSearchParams(req.postData()));
      if (u.href === state.map?.url) {
        state.maps.push(fields);
        const reply = { MerchantTradeNo:fields.MerchantTradeNo, MerchantID:fields.MerchantID,
          ExtraData:fields.ExtraData, LogisticsSubType:fields.LogisticsSubType, CVSStoreName:'測試門市',
          CVSStoreID:state.newStore || '012345', CVSAddress:'測試市測試路 1 號' };
        // Simulate the provider's cross-origin form submission to the real callback builder.
        const html = '<!doctype html><form method="post" action="' + app + '/api/checkout?op=map-return">'
          + Object.entries(reply).map(([k, v]) => '<input name="' + k + '" value="' + v + '">').join('')
          + '</form><script>document.forms[0].submit()</script>';
        return route.fulfill({contentType:'text/html; charset=utf-8', body:html});
      }
      if (u.href === state.form?.url) {
        state.payment.push(fields);
        return route.fulfill({contentType:'text/html',body:'<title>Payment intercepted</title>'});
      }
      state.errors.push('unexpected third-party POST');
      return route.abort();
    }
    if (u.pathname === '/api/config') return json({config:CMS_DEFAULTS, revision:1});
    if (u.pathname === '/api/checkout') {
      state.calls.push(op);
      if (op === 'capabilities') {
        assert.equal(req.method(),'GET');
        return json({open:Boolean(mode), mode, member:state.member,
          ...(state.member && {memberBinding:'session-binding'}), revision:state.revision, commerce:state.commerce});
      }
      assert(mode);
      assert.equal(req.method(),'POST');
      if (op === 'map-return') {
        const headers = {};
        let html;
        returnStore({headers:req.headers(),body:req.postData()}, {
          setHeader(k,v) { headers[k] = v; }, status(n) { assert.equal(n,200); return this; },
          send(s) { html=s; },
        },cfg);
        return route.fulfill({headers,body:html});
      }
      assert.equal(req.headers().origin,app,'same-origin checkout request');
      const input = req.postDataJSON();
      if (op === 'map') {
        assert.deepEqual(input,{});
        state.map = mapForm(cfg);
        return json(state.map);
      }
      if (op === 'quote') return json(quote(input,state,cfg));
      if (op === 'create') {
        state.submitted.push(input);
        customer(input,cfg);
        assert.equal(input.member,state.member);
        assert.equal(input.memberBinding,state.member ? 'session-binding' : undefined);
        assert.equal(input.confirmed,true);
        if (state.failCreate) {
          state.failCreate = false;
          state.commerce.shippingFee = 80;
          state.revision++;
          return json({error:'quote_changed'},409);
        }
        assert.equal(input.quoteId, quote(input,state,cfg).quoteId);
        assert.equal(input.total, quote(input,state,cfg).total);
        state.order = { mode, status:'awaiting_payment', payment:input.payment, tradeNo:'CTTEST001', total:input.total };
        state.form = paymentForm({...state.order, trade_no:state.order.tradeNo,
          price_snapshot:{tradeDate:'2026/12/30 10:30:00'}},cfg);
        if (state.lostResponse) return route.abort();
        return json({order:state.order, form:state.form});
      }
      if (op === 'status' || op === 'resume') {
        const {requestId,accessToken}=state.submitted.at(-1);
        assert.deepEqual(input,{requestId,accessToken});
        if (!state.order) return json({error:'not_found'},404);
        return json({order:state.order,...(op==='resume' && {form:state.form})});
      }
      throw Error('unexpected checkout operation');
    }
    const filename=resolve(root, u.pathname.slice(1)||'index.html'), type=mime[extname(filename)];
    if (req.method() === 'GET' && filename.startsWith(root) && type) {
      const body=await readFile(filename).catch(()=>null);
      if (body) return route.fulfill({contentType:type,body});
    }
    return json({error:'offline'},404);
  }
  await ctx.route('**/*', route => render(route).catch(async e => {
    state.errors.push(e.message.slice(0,150));
    await route.abort().catch(()=>{});
  }));
  const start = async (qs='') => {
    await p.goto(app+'/'+qs,{waitUntil:'networkidle'});
    if (!qs.includes('draw=1')) await press('#catB02Start');
    await press('#drawSvg');
    await press(done);
    await p.locator('#catCatNameInput').fill('栗子');
    await press('#v42Order');
    await p.waitForURL(app+'/checkout.html');
    await p.locator('#shop').waitFor();
    const d=await p.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),snap);
    assert.equal(d.design.title,'栗子');
    assert(d.design.left.drawing.length>0);
    assert.equal(await p.locator('.art img:visible').count(),2);
    return d;
  };
  return {p,start,press,log,state};
}

for (const [engine,width,height] of [
  ['chromium',390,844],['webkit',390,844],['chromium',320,568],['chromium',1280,800],
]) {
  test('shop · disconnected preview and artwork return · '+engine+' '+width, async t=>{
    const {p,start,press,log,state}=await scene(t,engine,width,height);
    await start(width===390?'?draw=1':width===320?'?utm_source=synthetic':'');
    assert.equal(await p.locator('#total').innerText(),'NT$880');
    await log('01-spec');
    await press('[name=spec][value=single]');
    await press('#next');
    assert(await p.locator('#alert').isVisible());
    await press('[value=right]');
    await press('#plus');
    await press('[value=pin]');
    assert.equal(await p.locator('#total').innerText(),'NT$900');
    assert.equal(await p.locator('.art img:visible').count(),1);
    assert(await p.locator('#right').isVisible());
    await press('#next');
    await log('02-pickup');
    await press('#next');
    assert(await p.locator('#alert').isVisible());
    assert(await p.locator('#phone').evaluate(el=>el.readOnly));
    await press('[name=store][value="000001"]');
    await press('#next');
    await log('03-confirm');
    await press('#back');
    assert(await p.locator('[name=store][value="000001"]').isChecked());
    await press('#next');
    await press('#next');
    assert(await p.locator('#alert').isVisible());
    await press('#agree');
    await press('#next');
    assert.match(await p.locator('h1').innerText(),/正在確認付款/);
    await press('#status');
    await log('04-result',false);
    assert.match(await p.locator('h1').innerText(),/預覽.*付款已確認/);
    await press('#reset');
    await press('#next');
    await press('#next');
    await press('[value=ATM]');
    await press('#agree');
    await press('#next');
    assert.match(await p.locator('h1').innerText(),/等待轉帳/);
    assert.match(await p.innerText('#resultText'),/沒有收款或建立訂單/);
    assert.equal(await p.innerText('#orderLookup'),'查詢其他訂單');
    await log('05-atm',false);
    await press('#status');
    assert.match(await p.innerText('#resultText'),/沒有收款或建立訂單/);
    assert.equal(await p.evaluate(k=>sessionStorage.getItem(k),receipt),null);
    assert.equal(state.payment.length+state.submitted.length,0);
    await log('06-atm-confirmed',false);
    await press('#back');
    await p.locator('#drawSvg').waitFor();
    await press(done);
    assert.equal(await p.locator('#catCatNameInput').inputValue(),'栗子');
    assert(await p.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')).left.drawing.length > 0));
    // Independent GETs on landing, checkout and return to the studio.
    assert.deepEqual(state.calls,['capabilities','capabilities','capabilities']);
    assert.deepEqual(state.errors,[]);
  });
}

for (const engine of ['chromium','webkit']) {
  test('shop · same-tab map, ATM re-quote, lost response and explicit resume · '+engine, async t=>{
    const {p,start,press,state,log}=await scene(t,engine,390,844,'stage');
    const d=await start();
    await press('[value=single]');
    await press('[value=right]');
    await press('[value=pin]');
    await press('#plus');
    await press('#next');
    await press('#map');
    await p.locator('#selected:not(:empty)').waitFor();
    assert.deepEqual(state.maps,[state.map.fields]);
    assert.equal(state.maps[0].IsCollection,'N');
    assert.equal(state.maps[0].LogisticsSubType,'UNIMARTC2C');
    assert.equal(state.maps[0].MerchantTradeNo.length,20);
    assert(state.maps[0].ExtraData);
    assert.equal(await p.evaluate(()=>sessionStorage.getItem('cat-shop-map-result-v1')),null);
    assert.equal(await p.locator('#total').innerText(),'NT$900');
    assert.match(await p.locator('#selected').innerText(),/測試門市/);
    assert(await p.locator('#name').evaluate(el=>el.readOnly));
    await log('map-selected');
    await press('#next');
    await p.locator(ready).waitFor();
    await press('#agree');
    await press('[value=ATM]');
    await p.locator(ready).waitFor();
    assert(!await p.locator('#agree').isChecked());
    state.failCreate=true;
    await press('#agree');
    await press('#next');
    await p.locator('#alert').waitFor();
    assert.equal(await p.locator('#total').innerText(),'NT$980');
    assert.equal(await p.locator('#shipping').innerText(),'NT$80');
    assert(!await p.locator('#agree').isChecked());
    await log('new-quote');
    // Before resubmission, change the pickup location in the same tab. The
    // earlier quote conflict saved a receipt, but the server has no order yet.
    state.newStore='065432';
    await press('#back');
    await press('#map');
    await p.locator('#selected').filter({hasText:'065432'}).waitFor();
    assert.equal(state.maps.length,2);
    assert.equal(state.calls.at(-1),'status');
    assert.equal(await p.evaluate(()=>sessionStorage.getItem('cat-shop-map-result-v1')),null);
    assert.equal(await p.locator('[value=ATM]').isChecked(),true);
    await press('#next');
    await p.locator(ready).waitFor();
    assert(!await p.locator('#agree').isChecked());
    assert.equal(await p.locator('#total').innerText(),'NT$980');
    state.lostResponse=true;
    await press('#agree');
    await press('#next');
    await p.locator('#checkAgain').waitFor();
    assert.equal(state.submitted.length,2);
    const [before,after]=state.submitted;
    assert.equal(before.requestId,after.requestId);
    assert.equal(before.accessToken,after.accessToken);
    assert.deepEqual(after.customer,customerMock);
    assert.deepEqual(after.design,d.design);
    assert.deepEqual(after.render,d.render);
    assert.equal(after.side,'right');
    assert.equal(after.qty,2);
    assert.equal(after.hardware,'pin');
    assert.equal(before.store.id,'012345');
    assert.equal(after.store.id,'065432');
    assert(after.store.proof);
    const record=await p.evaluate(k=>JSON.parse(sessionStorage.getItem(k)),receipt);
    assert.deepEqual(record,{requestId:after.requestId, accessToken:after.accessToken, tradeNo:''});
    await p.reload();
    await p.locator('#resume').waitFor();
    assert.equal(state.payment.length,0);
    assert(!state.calls.includes('resume'));
    await press('#resume');
    await p.waitForURL('https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5');
    assert.deepEqual(state.payment,[state.form.fields]);
    assert.equal(state.payment[0].ChoosePayment,'ATM');
    assert.equal(state.payment[0].PaymentInfoURL,app+'/api/checkout?op=atm');
    await p.goto(app+'/checkout.html');
    await p.locator('#receipt').waitFor();
    assert(!await p.locator('#shop').isVisible());
    assert(!await p.locator('#resume').isVisible());
    assert.equal(state.submitted.length,2);
    assert.deepEqual(state.errors,[]);
  });
}

test('shop · guest manual store with contact validation and credit form, entirely intercepted', async t=>{
  const {p,start,press,state,log}=await scene(t,'chromium',390,844,'production');
  await start();
  await press('#next');
  await press('#manual');
  assert(await p.locator('#name').isEditable());
  await p.setViewportSize({width:320,height:568});
  await press('#next');
  assert(await p.locator('#alert').isVisible());
  assert(await p.locator('#storeId').evaluate(el=>{
    const hint=document.getElementById(el.getAttribute('aria-describedby'));
    return document.activeElement===el && el.getBoundingClientRect().top>=0 &&
      hint.getBoundingClientRect().bottom<=document.querySelector('footer').getBoundingClientRect().top;
  }), 'invalid field and hint remain together above checkout footer');
  await p.setViewportSize({width:390,height:844});
  const fields={storeId:'001234',storeName:'合成門市',storeAddress:'合成市合成區合成路 1 號',...customerMock};
  for (const [key,v] of Object.entries(fields)) await p.locator('#'+key).fill(v);
  await p.evaluate(()=>scrollTo(0,0));
  await log('manual');
  await press('#next');
  await p.locator(ready).waitFor();
  await log('confirm');
  await press('#agree');
  await press('#next');
  await p.waitForURL('https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5');
  assert.deepEqual(state.payment,[state.form.fields]);
  assert.equal(state.payment[0].ChoosePayment,'Credit');
  assert.equal(state.submitted.length,1);
  assert.equal(state.submitted[0].member,false);
  assert.deepEqual(state.submitted[0].customer,customerMock);
  assert.deepEqual(state.submitted[0].store,{id:fields.storeId,name:fields.storeName,address:fields.storeAddress});
  assert.deepEqual(state.errors,[]);
});

test('shop · incomplete stage identity stays in local preview', async t=>{
  const {p,start,press,state}=await scene(t,'chromium',390,844,'stage');
  state.member=false;
  await start();
  assert.equal(await p.locator('#mode').innerText(),'訂製預覽');
  await press('#next');
  assert(!await p.locator('#map').isVisible());
  await press('[name=store][value="000001"]');
  await press('#next');
  await press('#agree');
  await press('#next');
  assert.match(await p.locator('h1').innerText(),/預覽/);
  assert.deepEqual(state.calls,['capabilities','capabilities']);
  assert.equal(state.submitted.length,0);
  assert.equal(state.payment.length,0);
  assert.deepEqual(state.errors,[]);
});

test('shop · preserve opt-in candidates, reject ambiguous routes and missing designs', async t=>{
  const {p,press,state}=await scene(t,'chromium',390,844);
  for (const [query,expected] of [
    ['?checkout-hosted-test=1',true],['?checkout-candidate=1',true],['?checkout-live=1',true],
    ['?checkout-preview=1',true],['?checkout-hosted-test=1&draw=1',false],['?draw=1&draw=1',false],
    ['?unknown_control=1',false],['?checkout-tx=1&utm_source=example',false],
  ]) {
    await p.goto(app+'/'+query,{waitUntil:'networkidle'});
    if (!query.includes('draw=1')) await press('#catB02Start');
    await press(done);
    assert.equal(await p.locator('#v42Order').getAttribute('data-shop-checkout'),null,query);
    assert.equal(await p.locator('#catCheckoutDemo').count(),Number(expected),query);
  }
  await p.goto(app+'/checkout.html',{waitUntil:'networkidle'});
  assert(!await p.locator('#shop').isVisible());
  assert.match(await p.locator('#loading').innerText(),/無法載入/);
  assert.deepEqual(state.calls,[]);
  assert.deepEqual(state.errors,[]);
});
