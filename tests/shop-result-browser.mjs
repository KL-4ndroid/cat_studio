// The real receipt page and real navigation. Test-only API responses, no external traffic.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {randomUUID,randomBytes} from 'node:crypto';

const require=createRequire(import.meta.url);
const module=require(process.env.CAT_PLAYWRIGHT_PATH || 'playwright');
const pw=module.pw || module;
const origin='https://shop.invalid', root=fileURLToPath(new URL('../',import.meta.url));
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.mjs':'text/javascript'};
const key='cat-shop-receipt-v1';
const fixture={
  tradeNo:'CPTEST123',catName:'栗子 <b>手作</b>',mode:'production',member:false,
  status:'awaiting_payment',payment:'ATM',total:900,spec:'single',side:'right',
  qty:2,unit:450,shipping:0,hardware:'pin',paidAt:null,createdAt:'2026-01-01T03:30:00Z',
};
const atm={bank:'123',account:'000000012345',expires:'2099/01/04'};
const paidAt='2026-01-01T03:45:00Z';

for(const [engine,width,height] of [['chromium',320,568],['webkit',390,844],['chromium',1280,800]]) {
  test('guest + member order recovery · '+engine+' '+width,async t=>{
    const browser=await pw[engine].launch({headless:true});
    t.after(()=>browser.close());
    const ctx=await browser.newContext({viewport:{width,height},hasTouch:width<700,isMobile:width<700,serviceWorkers:'block'});
    const page=await ctx.newPage(), issues=[], requests=[], outbound=[];
    page.setDefaultTimeout(6000);
    page.on('pageerror',e=>issues.push(e.message));
    const receipt={requestId:randomUUID(),accessToken:randomBytes(32).toString('base64url'),tradeNo:''};
    const secret=receipt.requestId+'.'+receipt.accessToken;
    const eqSecret=s=>s.includes(receipt.accessToken)||s.includes(receipt.requestId);
    let current={...fixture},status=200,block=false,release;
    await page.addInitScript(()=>{window.violations=[];document.addEventListener('securitypolicyviolation', e=>window.violations.push([e.violatedDirective,e.sourceFile,e.lineNumber,e.blockedURI,e.sample?.slice(0,20)]));});
    await ctx.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url());
      assert(!eqSecret(url.href));
      if(url.origin!==origin){outbound.push(url.origin);return route.abort();}
      if(url.pathname==='/api/account'){
        const action=url.searchParams.get('action');
        assert(['capabilities','status'].includes(action));
        return route.fulfill({json:action==='capabilities'?{enabled:true}:{authenticated:true,context:'a'.repeat(64)}});
      }
      if(url.pathname==='/api/pay-test' && url.searchParams.get('action')==='session'){
        return route.fulfill({status:404,json:{error:'not_found'}});
      }
      if(url.pathname==='/api/checkout'){
        const op=url.searchParams.get('op');
        assert.equal(req.method(),'POST');
        assert(!req.headers()['referer']);
        assert(['member-list','member-detail','status'].includes(op));
        requests.push(op);
        const input=req.postDataJSON();
        if(op==='status'){
          assert(input.requestId===receipt.requestId && input.accessToken===receipt.accessToken);
          assert.deepEqual(Object.keys(input).sort(),['accessToken','requestId']);
        }
        if(status!==200)return route.fulfill({status,json:{error:status===401?'unauthorized':'not_found'}});
        if(block)await new Promise(done=>{release=done;});
        if(op==='member-list'){
          const {atm:_,...row}=current;
          if(input.before)assert.equal(input.before,current.createdAt);
          return route.fulfill({json:{mode:current.mode,orders:input.before?[]:[row],nextBefore:input.before?null:row.createdAt}});
        }
        if(op==='member-detail')assert.deepEqual(input,{tradeNo:current.tradeNo});
        return route.fulfill({json:{order:current}}).catch(()=>{});
      }
      if(url.pathname==='/')return route.fulfill({contentType:mime['.html'],body:'<p>Home</p>'});
      const local=resolve(root,url.pathname.slice(1)),contentType=mime[extname(local)];
      if(req.method()==='GET' && contentType && root.endsWith(sep) && local.startsWith(root))
        return route.fulfill({body:await readFile(local),contentType});
      return route.fulfill({status:404,json:{error:'offline'}});
    });
    const el=s=>page.locator(s);
    const name=n=>page.getByText(n,{exact:true});
    const result=el('#result');
    const fit=async()=>{
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      await page.evaluate(()=>scrollTo(0,document.documentElement.scrollHeight));
      assert(await el('main .primary:visible').count()<=1);
      await page.evaluate(()=>scrollTo(0,0));
    };
    const shot=async tag=>{
      if(process.env.CAT_SHOP_SHOTS)await page.screenshot({caret:'initial',mask:[el('.receipt dd:nth-of-type(2)')],maskColor:'#e4d3c9',fullPage:true,path:resolve(process.env.CAT_SHOP_SHOTS,'result-'+engine+'-'+width+'-'+tag+'.png')});
    };
    const stored=()=>page.evaluate(k=>sessionStorage.getItem(k),key);
    const update=async v=>page.evaluate(([k,v])=>sessionStorage.setItem(k,JSON.stringify(v)),[key,v]);
    await page.goto(origin+'/order-result.html?RtnCode=1');
    assert.equal(requests.length,0);
    assert.match(await el('#status').textContent(),/不代表付款已完成/);
    await el('#restore summary').click();
    await el('#code').fill('invalid');
    await el('#recover button').click();
    assert.match(await el('#status').textContent(),/格式不正確/);
    assert.equal(requests.length,0);
    status=404;
    await el('#code').fill(secret);
    await el('#recover button').click();
    await page.getByText(/尚未查到訂單/).waitFor();
    assert.equal(await result.textContent(),'');
    assert.equal(await el('#code').inputValue(),'');
    assert(!eqSecret(await page.content()));
    status=200;
    await el('#restore summary').click();
    await el('#code').fill(secret);
    await el('#recover button').click();
    await name('等待付款確認').waitFor();
    assert.equal(await stored(),null);
    assert.equal(await el('#code').inputValue(),'');
    assert.equal(await result.locator('dd b').count(),0);
    assert.match(await result.textContent(),/栗子 <b>手作<\/b>/);
    assert.match(await result.textContent(),/右耳單支 × 2 · 耳針/);
    assert(!eqSecret(await page.content()));
    await fit();
    await update(receipt);
    await page.reload();
    await name('尚未前往綠界？回到原訂單').waitFor();
    assert.equal(await el('#result a').getAttribute('href'),'./checkout.html');
    assert.deepEqual(await el('main .primary:visible').allTextContents(),['重新查詢付款與進度']);
    assert(await page.getByText(/關閉分頁前，請先保存訪客查詢碼/).isVisible());
    assert.equal(requests.filter(x=>x==='status').length,3);
    await name('保存訪客查詢碼').click();
    const code=el('#result input');
    await code.waitFor();
    assert.equal(await code.getAttribute('type'),'password');
    await name('顯示查詢碼').click();
    assert((await code.inputValue())===secret);
    await name('保存訪客查詢碼').click();
    await page.waitForFunction(()=>document.querySelector('#result input').value==='');
    current={...fixture,atm:{...atm,expires:'2099/02/31'}};
    await name('重新查詢付款與進度').click();
    await name('等待付款確認').waitFor();
    assert.equal(await name('查看 ATM 轉帳資料').count(),0);
    assert(!(await result.textContent()).includes(atm.account));
    current={...fixture,catName:'栗子',atm};
    await name('重新查詢付款與進度').click();
    await name('等待 ATM 轉帳').waitFor();
    assert.equal(await result.locator('a').count(),0);
    assert(!(await result.textContent()).includes(atm.account));
    await name('查看 ATM 轉帳資料').click();
    await name(atm.account).waitFor();
    await fit();
    current={...current,atm:{...atm,expires:'2001/01/01'}};
    await name('重新查詢付款與進度').click();
    await name('轉帳期限已過').waitFor();
    assert.equal(await el('main .primary:visible').count(),1);
    assert(await el('#issue').isVisible());
    assert(await name('重新查詢付款與進度').isVisible());
    assert.equal(await el('nav.links a[target="_blank"]').getAttribute('href'),'https://www.instagram.com/wapiti.earring/');
    assert.equal(await name('查看 ATM 轉帳資料').count(),0);
    assert(!(await result.textContent()).includes(atm.account));
    current={...current,atm};
    assert.deepEqual(await page.evaluate(()=>window.violations),[]);
    // Playwright captures inject a transient inline style in WebKit. Exercise
    // CSP before taking the first screenshot. Keep the page policy enforced.
    await fit();await shot('expired');
    await name('重新查詢付款與進度').click();
    await name('等待 ATM 轉帳').waitFor();
    await fit();await shot('pending');
    assert.match(await result.innerText(),/2099\/01\/04/);
    assert.equal(await el('main .primary:visible').count(),1);
    await name('查看 ATM 轉帳資料').click();
    await name(atm.account).waitFor();
    await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
    assert.equal(await result.textContent(),'');
    assert(!eqSecret(await page.content()));
    assert(await stored());
    current={...current,mode:'stage'};
    await el('#current').click();
    await name('測試 · 等待 ATM 轉帳').waitFor();
    assert(!((await result.textContent()).includes(atm.account)));
    assert.equal(await name('查看 ATM 轉帳資料').count(),0);
    current={...fixture,tradeNo:'OTHER',status:'pending_confirm',paidAt};
    await update({...receipt,tradeNo:fixture.tradeNo});
    await page.reload();
    await el('#status.error').waitFor();
    assert.equal(await result.textContent(),'');
    status=404;
    await el('#current').click();
    await page.getByText(/尚未查到訂單/).waitFor();
    assert(await stored());
    status=200;
    current={...current,tradeNo:fixture.tradeNo,paidAt:null};
    await el('#current').click();
    await el('#status.error').waitFor();
    assert.equal(await result.textContent(),'');
    current={...current,catName:'栗子',paidAt,member:true};
    await el('#current').click();
    await name('付款已確認').waitFor();
    await name('付款確認時間').waitFor();
    assert.match(await result.innerText(),/等待工作室確認接單/);
    assert.equal(await name('保存訪客查詢碼').count(),0);
    assert.equal(await result.locator('a').count(),0);
    assert.deepEqual(await el('main button:visible').allTextContents(),['查看會員訂單','繼續創作','訂單協助']);
    assert.deepEqual(await el('main .primary:visible').allTextContents(),['查看會員訂單']);
    assert(!await el('#options').isVisible());
    await fit();
    await shot('confirmed');
    for (const id of ['member','continue','help']) {
      await page.keyboard.press('Tab');
      assert(await el('#'+id).evaluate(e=>e===document.activeElement && getComputedStyle(e).outlineStyle!=='none'));
    }
    await page.keyboard.press('Enter');
    assert.equal(await el('#help').getAttribute('aria-expanded'),'true');
    assert(await el('#refresh').isVisible());
    assert(await el('.links a[target="_blank"]').isVisible());
    for (const id of ['issue','home','login','code']) assert(!await el('#'+id).isVisible());
    assert(!await el('#restore').isVisible());
    await el('#refresh').click();
    await name('付款已確認').waitFor();
    assert(!await el('#options').isVisible());
    await el('#continue').click();
    assert(await el('#forget').isVisible());
    assert.match(await el('#forgetHint').textContent(),/會員訂單/);
    await el('#cancel').click();
    assert(await stored());
    await page.waitForFunction(()=>document.activeElement===document.getElementById('continue'));
    await el('#continue').click();
    await el('#clear').click();
    await page.waitForURL(origin+'/');
    assert.equal(await stored(),null);
    // Check the same layout with a synthetic Stage card receipt.
    current={...current,mode:'stage',payment:'Credit',side:'both',spec:'pair',qty:1,unit:880,total:880,hardware:'clip'};
    await update({...receipt,tradeNo:current.tradeNo});
    await page.goto(origin+'/order-result.html');
    await name('測試 · 付款已確認').waitFor();
    await name('僅供測試。請勿實際轉帳，工作室不會製作。').waitFor();
    assert.deepEqual(await el('main button:visible').allTextContents(),['查看會員訂單','繼續創作','訂單協助']);
    await shot('stage-confirmed');
    current={...current,member:false};
    await page.reload();
    await name('保存訪客查詢碼').waitFor();
    await fit();
    assert(!await el('#member').isVisible());
    await el('#help').click();
    await el('#restore summary').click();
    await el('#code').fill('partial');
    await el('#help').click();
    assert.equal(await el('#code').inputValue(),'');
    await el('#help').click();
    assert(!await el('#code').isVisible());
    await el('#help').click();
    await el('#continue').click();
    assert.match(await el('#forgetHint').textContent(),/保存訪客查詢碼/);
    assert.equal(await el('#clear').textContent(),'清除紀錄並繼續創作');
    await el('#clear').click();
    await page.waitForURL(origin+'/');
    assert.equal(await stored(),null);
    current={...current,mode:'production',member:true};
    await page.goto(origin+'/account.html');
    await el('#accMember').waitFor();
    assert(await el('.account-nav a[href="./order-result.html"]').isVisible());
    await el('#accTestStatus[hidden]').waitFor({state:'attached'});
    assert.equal(await el('#accTestStatus').textContent(),'');
    assert.equal(await el('#accOrdersEntry').isVisible(),false);
    assert.deepEqual(await page.evaluate(()=>window.violations),[]);
    await el('#accMember a[href="./order-result.html#member"]').click();
    await page.waitForURL(origin+'/order-result.html#member');
    await el('.member-order').waitFor();
    assert(!await el('#restore').isVisible());
    await fit();
    await name('較早的訂單').click();
    await name('目前沒有其他訂單。').waitFor();
    await el('#member').click();
    await el('.member-order').click();
    await name('付款已確認').waitFor();
    assert(!await el('#continue').isVisible());
    assert(!await el('#options').isVisible());
    await el('#member').click();
    current={...fixture,member:true,atm};
    await el('.member-order').click();
    await name('等待 ATM 轉帳').waitFor();
    assert.equal(await name('保存訪客查詢碼').count(),0);
    await name('查看 ATM 轉帳資料').click();
    await name(atm.account).waitFor();
    await page.evaluate(()=>new BroadcastChannel('cat-account-auth-v1').postMessage('logout'));
    await page.getByText(/訂單資料已隱藏/).waitFor();
    assert.equal(await result.textContent(),'');
    status=401;
    await el('#member').click();
    await page.getByText(/請先登入下單時使用的帳號/).waitFor();
    status=200;
    await el('#member').click();
    await el('.member-order').waitFor();
    assert(!await el('#restore').isVisible());
    block=true;
    await Promise.all([page.waitForRequest(/member-detail/),el('.member-order').click()]);
    await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')));
    release();
    await page.waitForFunction(()=>!document.querySelector('#member').disabled);
    assert.equal(await result.textContent(),'');
    assert(!eqSecret(await page.evaluate(()=>JSON.stringify([localStorage,sessionStorage]))));
    assert.deepEqual(outbound,[]);
    assert.deepEqual(issues,[]);
  });
}
