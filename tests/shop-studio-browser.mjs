// Playwright, synthetic data and routed local files only. No external services.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {syntheticCheckoutSnapshot} from './pay-stage-fixture.mjs';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';

const require = createRequire(import.meta.url);
const module = require(process.env.CAT_PLAYWRIGHT_PATH || 'playwright');
const pw = module.pw || module;
const app = 'https://shop.invalid';
const root = fileURLToPath(new URL('../',import.meta.url));
const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css'};
const contact = 'synthetic@example.invalid';
const order = {
  tradeNo:'CAT00000001234', status:'awaiting_payment', mode:'stage', createdAt:'2026-01-01T08:30:00Z',
  total:900, unit:450, shipping:0, spec:'single', side:'right', hardware:'clip', qty:2,
  catName:'栗子 <b>測試</b>', payment:'ATM', paidAt:null, canAdvance:false, canNotify:false, mailSent:false,
};
function detail(item) {
  const {design,render} = syntheticCheckoutSnapshot(normalizeGeometry({}));
  design.palette[0].code = 'DO_NOT_TRUST';
  return {
    ...item, design, render,
    customer:{name:'合成資料',phone:'0900000000',email:contact,
      store:{name:'測試門市',id:'000001',address:'範例地址',verified:false,source:'map'}},
    materials: {left:[{name:'左耳',hex:'#ffffff',code:'L01'}],right:[{name:'右耳',hex:'#EEEEEE',code:'R02'}]},
  };
}

for (const [engine,width,height] of [['chromium',320,568],['webkit',390,844],['chromium',1280,800]]) {
  test('order desk · '+engine+' '+width, async t=>{
    const browser=await pw[engine].launch({headless:true});
    t.after(()=>browser.close());
    const ctx=await browser.newContext({viewport:{width,height},hasTouch:width<700,isMobile:width<700,serviceWorkers:'block'});
    const page=await ctx.newPage();
    const events=[],failed=[],outbound=[];
    let current={...order},role='owner',expired=false,blockDetail=false,unblock,empty=true,unpaid=true;
    page.on('pageerror',e=>failed.push(e.message));
    page.setDefaultTimeout(7000);
    await ctx.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      if (url.origin!==app) {outbound.push(url.origin);return route.abort();}
      if (url.pathname==='/api/studio') {
        const action=url.searchParams.get('action');
        const data={login:{accessToken:'synthetic',role},orders:{orders:[],next:null},logout:{},work:{configured:false}};
        return data[action]?route.fulfill({json:data[action]}):route.fulfill({status:503,json:{error:'offline'}});
      }
      if (url.pathname==='/api/checkout') {
        assert.equal(req.method(),'POST');
        assert.equal(req.headers().authorization,'Bearer synthetic');
        const op=url.searchParams.get('op'),body=req.postDataJSON();
        events.push(op);
        if(expired)return route.fulfill({status:401,json:{error:'unauthorized'}});
        if(op==='owner-list'){
          assert.deepEqual(body,{});
          return route.fulfill({json:{mode:current.mode,orders:empty?[]:[current],nextBefore:null}});
        }
        if(op==='owner-advance'){
          assert.deepEqual(body,{tradeNo:current.tradeNo,from:'pending_confirm',to:'making',storeConfirmed:true});
          current.status='making';
        } else {
          assert.deepEqual(body,{tradeNo:current.tradeNo});
          if(op==='owner-notify'){current.mailSent=true;current.canNotify=false;}
          else if(op==='owner-reconcile'){
            if(unpaid)return route.fulfill({status:409,json:{error:'not_paid'}});
            current.status='pending_confirm';
            current.paidAt='2026-01-01T08:30:30Z';
            current.canAdvance=current.canNotify=true; // Stage must refuse these, even on inconsistent data.
          } else {assert.equal(op,'owner-detail');}
        }
        if (blockDetail) await new Promise(done=>{unblock=done});
        return route.fulfill({json:{order:detail(current)}}).catch(()=>{});
      }
      const local=resolve(root,url.pathname.slice(1)),contentType=mime[extname(local)];
      if (local.startsWith(root) && root.endsWith(sep) && contentType && req.method()==='GET') {
        return route.fulfill({body:await readFile(local),contentType});
      }
      return route.fulfill({status:404,json:{error:'offline'}});
    });
    const el=s=>page.locator(s);
    const host=el('#studioShopCenter'),nav=el('#studioNav [data-studio-view=shop]');
    const button=name=>host.getByRole('button',{name,exact:true});
    const login=async()=>{
      await el('#email').fill(contact);
      await el('#password').fill('synthetic-only');
      await el('#loginForm button').click();
      await el('#studioNav[aria-busy=false]').waitFor();
    };
    const waitOrder=()=>host.getByRole('img',{name:'右耳設計'}).waitFor();
    const fit=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
    const shot=async tag=>{
      if(process.env.CAT_SHOP_SHOTS)await page.screenshot({path:resolve(process.env.CAT_SHOP_SHOTS,'desk-'+engine+'-'+width+'-'+tag+'.png')});
    };
    await page.goto(app+'/studio.html');
    await login();
    assert.equal(await el('#studioNav [data-studio-view=payment]').isVisible(),false);
    await nav.click();
    await host.getByText('目前沒有訂單。').waitFor();
    empty=false;
    await button('重新整理').click();
    await el('.shop-order').click();
    await waitOrder();await fit();
    assert.equal(await host.getByRole('img').count(),1);
    assert.match(await host.textContent(),/R02/);
    assert.match(await host.textContent(),/付款確認時間/);
    assert.match(await host.textContent(),/地圖選取/);
    assert.match(await host.textContent(),/出貨前請人工複核/);
    assert.doesNotMatch(await host.textContent(),/DO_NOT_TRUST|L01|synthetic@example/);
    assert.match(await host.textContent(),/栗子 <b>測試<\/b>/);
    assert.equal(await host.locator('h3 b').count(),0);
    await host.getByText('查看收件人與聯絡資料').click();
    await host.getByText(contact).waitFor();
    await button('向綠界查詢付款').click();
    await el('#confirmNo').click();
    assert(!events.includes('owner-reconcile'));
    const beforeReconcile=events.length;
    await button('向綠界查詢付款').click();
    await el('#confirmYes').click();
    await host.getByText(/尚未確認付款。/).waitFor();
    assert(await host.locator('.shop-order').isVisible());
    assert.match(await host.locator('.shop-order').textContent(),/待付款/);
    assert.doesNotMatch(await host.textContent(),/範例地址|synthetic@example|確認接單並開始製作|重試通知/);
    assert.deepEqual(events.slice(beforeReconcile),['owner-reconcile']);
    await host.locator('.shop-order').click();
    await waitOrder();
    unpaid=false;
    await button('向綠界查詢付款').click();
    await el('#confirmYes').click();
    await waitOrder();
    await host.getByText('已付款，待確認',{exact:true}).last().waitFor();
    assert.doesNotMatch(await host.textContent(),/確認接單並開始製作|重試通知|synthetic@example/);
    await shot('stage');
    await el('#studioNav [data-studio-view=production]').click();
    assert.equal(await host.textContent(),'');
    current={...current,mode:'production',spec:'pair',side:'both',unit:880,qty:1,total:880,canAdvance:false};
    current.catName='栗子';
    await nav.click();
    await el('.shop-order').click();await waitOrder();
    await fit();await shot('pair');
    assert.equal(await host.getByRole('img').count(),2);
    assert.doesNotMatch(await host.textContent(),/確認接單並開始製作/);
    await button('重試通知').click();
    await el('#confirmYes').click();
    await host.getByText('已寄出').waitFor();
    assert.deepEqual(events.filter(x=>x==='owner-notify'),['owner-notify']);
    current.canAdvance=true;
    await button('‹ 返回訂單').click();
    await el('.shop-order').click();
    await button('確認接單並開始製作').waitFor();
    assert(await button('確認接單並開始製作').isDisabled());
    await host.getByRole('checkbox').check();
    await button('確認接單並開始製作').click();
    await el('#confirmNo').click();
    assert(!events.includes('owner-advance'));
    await button('確認接單並開始製作').click();
    await el('#confirmYes').click();
    await button('標記製作完成').waitFor();
    assert.deepEqual(events.filter(x=>x==='owner-advance'),['owner-advance']);
    await host.getByText('查看收件人與聯絡資料').click();
    await host.getByText(contact).waitFor();
    await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
    assert.doesNotMatch(await host.textContent(),/範例地址|栗子|synthetic@example/);
    await button('重新讀取訂單').click();
    blockDetail=true;
    await Promise.all([page.waitForRequest(/owner-detail/), el('.shop-order').click()]);
    assert(unblock);
    await el('#logout').click();
    await el('#loginForm').waitFor();
    unblock();
    assert.equal(await host.textContent(),'');
    assert.equal(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]).includes('synthetic@example')),false);
    blockDetail=false; role='staff';
    await login();assert.equal(await nav.isVisible(),false);
    await el('#logout').click();
    await el('#loginForm').waitFor();
    role='owner';expired=true;
    await login();await nav.click();
    await el('#loginForm').waitFor();
    assert.equal(await host.textContent(),'');
    assert.deepEqual(outbound,[]);
    assert.deepEqual(failed,[]);
  });
}
