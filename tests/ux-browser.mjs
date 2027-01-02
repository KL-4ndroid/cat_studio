// Browser-only fixtures. Deny every request outside this checkout, including CDN traffic.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile, mkdir } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CMS_DEFAULTS } from '../cat-cms-core.mjs';

const require = createRequire(import.meta.url);
const module = require(process.env.CAT_PLAYWRIGHT_PATH || 'playwright');
const pw = module.pw || module;
const app = 'https://ux.invalid';
const root = fileURLToPath(new URL('../',import.meta.url));
const shots = process.env.CAT_SHOP_SCREEN_DIR;
const konva = process.env.CAT_KONVA_PATH;
const mime = {'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript',
  '.css':'text/css','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml',
  '.json':'application/json','.woff2':'font/woff2'};
const id = 'e81c0231-156a-4b29-baa2-100000000001';
const item = { publicId:id, title:'栗子',displayName:'匿名',featured:false,remixAllowed:false,story:'耳朵上的黑斑',
  publishedAt:'2026-12-30T01:00:00Z',designImage:'/api/gallery?action=design-image&id='+id+'&revision=1' };
const caps = {publicRead:true,management:true,remix:false};
const collection = p=>p.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v4-saved')||'[]'));
const ink = p=>p.evaluate(()=>({marks:window.__catEditor.state.drawing,
  ear:document.querySelector('#v42Mode [aria-pressed=true]')?.dataset.focus,
  undo:!document.querySelector('#drawUndo').disabled,redo:!document.querySelector('#drawRedo').disabled}));
async function scene(t,width=1280,height=720,engine='chromium'){
  const browser=await pw[engine].launch({headless:true});
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width,height},hasTouch:width<700,isMobile:width<700,
    reducedMotion:'reduce',locale:'zh-TW',serviceWorkers:'block'});
  p.setDefaultTimeout(5500);
  const state={boots:0,feed:'ready',member:false,mode:null,errors:[],writes:[]};
  p.on('pageerror',e=>state.errors.push(e.message));
  await p.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url()),action=u.searchParams.get('action');
    const json=(json,status=200)=>route.fulfill({json,status});
    if(konva&&u.href==='https://unpkg.com/konva@9.3.16/konva.min.js')
      return route.fulfill({path:konva,contentType:'text/javascript'});
    if(u.origin!==app)return route.abort();
    if(u.pathname==='/api/config')return json({config:CMS_DEFAULTS,revision:1});
    if(u.pathname==='/api/account'){
      if(action==='capabilities')return json({enabled:true,private:true,write:true});
      if(action==='session-mode')return json(state.member?{mode:'member',context:state.member.repeat(64)}:{mode:'guest'});
      if(action==='list-private'){
        if(req.headers()['x-cat-account-context']!==state.member.repeat(64))return json({},403);
        return json({items:[{itemId:id,name:'私人作品 '+state.member,seq:1,updatedAt:item.publishedAt}],nextCursor:null});
      }
    }
    if(req.method()!=='GET'){state.writes.push(u.pathname);return json({},403);}
    if(u.pathname==='/api/checkout'&&u.searchParams.get('op')==='capabilities'){
      if(state.mode==='unknown')return json({},503);
      return json({open:!!state.mode,mode:state.mode,revision:1,commerce:CMS_DEFAULTS.commerce,
        member:state.mode==='stage',...(state.mode==='stage'&&{memberBinding:'fixture-only'})});
    }
    if(u.pathname==='/api/gallery'){
      if(action==='capabilities')return json({...caps,submissions:true,intake:true,enabled:true});
      if(action==='design-image'){
        const image=await galleryFixture(t);
        return route.fulfill({contentType:image.mime,body:Buffer.from(image.data,'base64')});
      }
      if(action==='bootstrap'){
        state.boots++;
        if(state.feed==='slow'){state.release=()=>json({capabilities:caps,result:{items:[],next:null}}).catch(()=>{});return;}
        if(state.feed==='error')return json({},503);
        if(state.feed==='denied')return json({},403);
        const empty=state.feed==='empty';
        return json({capabilities:caps,result:u.searchParams.has('id')?(empty?null:item):{items:empty?[]:[item],next:null}});
      }
    }
    const file=resolve(root,u.pathname.slice(1)||'index.html'),type=mime[extname(file)];
    if(file.startsWith(root)&&type){
      const body=await readFile(file).catch(()=>null);
      if(body)return route.fulfill({contentType:type,body});
    }
    return json({error:'offline'},404);
  });
  const shot=async label=>{
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),label);
    if(!shots)return;
    await mkdir(shots,{recursive:true});
    await p.waitForTimeout(230); // Let the mobile tap highlight fade in evidence.
    await p.screenshot({mask:[p.locator('#contact:visible')],maskColor:'#e4d3c9',
      path:resolve(shots,[engine,width,label].join('-')+'.png')});
  };
  const go=path=>p.goto(app+path,{waitUntil:'load'});
  return {p,state,go,shot};
}

async function drawRight(p){
  await p.click('#catB02Start');
  await p.click('#v42Mode [data-focus=right]');
  await p.click('#drawPalette [aria-label*="黑"]');
  await p.click(konva?'#konvaMount':'#drawSvg');
  const right=await ink(p);
  assert.equal(right.ear,'right');
  assert.equal(right.marks.length,1);
  assert(right.undo);
  return right;
}

// Use a synthetic two-ear design rendered by this checkout for the feed.
let fixture;
function galleryFixture(t){
  return fixture??=renderFixture(t);
}
async function renderFixture(t){
  const {go,p}=await scene(t);
  try{
    await go('/');await drawRight(p);await p.click('#v42Done');
    return await p.evaluate(async()=>{
      const {captureManualImage}=await import('./cat-gallery-client.mjs');
      const art=[...document.querySelectorAll('#v42FinalArt figure svg')].map((node,i)=>{
        const svg=node.cloneNode(true);
        svg.setAttribute('x',i?'199':'37');svg.setAttribute('y','22');
        svg.setAttribute('width','128');svg.setAttribute('height','138');
        return svg.outerHTML;
      });
      return captureManualImage('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 364 182" width="1024" height="512"><rect width="364" height="182" fill="#f5f1e8"/>'+art.join('')+'</svg>');
    });
  }finally{await p.context().browser().close();}
}

test('A01–03, A07 · heart, cancel, local failure and retry, gallery and back',async t=>{
  const {p,go,state,shot}=await scene(t);
  await go('/');
  const right=await drawRight(p);
  const heart=p.getByRole('link',{name:'我的收藏',exact:true}).first();
  await heart.click();
  assert.equal(await p.evaluate(()=>document.activeElement.innerText),'留在畫室');
  await shot('A01');
  await p.keyboard.press('Enter');
  assert.deepEqual(await ink(p),right);
  await p.click('#drawUndo');assert.equal((await ink(p)).marks.length,0);
  await p.click('#drawRedo');assert.deepEqual(await ink(p),right);
  await p.click('.ch2-nav [href="./gallery.html"]');
  await p.keyboard.press('Escape');assert.deepEqual(await ink(p),right);
  await p.evaluate(()=>{
    const put=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(k==='mb-cat-v4-saved'){Storage.prototype.setItem=put;throw new DOMException('quota','QuotaExceededError');}
      return put.call(this,k,v);
    };
  });
  await heart.click();await p.getByText('收藏到此裝置並繼續').click();
  await p.locator('.catux-dialog [role=alert]').waitFor();
  assert.deepEqual(await ink(p),right);
  assert.equal((await collection(p)).length,0);await shot('A02-error');
  await p.locator('.catux-dialog').getByText('重試收藏').click();
  await p.locator('.clay-book-work').waitFor();
  const saved=await collection(p);
  assert.equal(saved.length,1);assert.deepEqual(saved[0].right.drawing,right.marks);
  assert.equal(saved[0].left.drawing.length,0);
  await shot('A02-saved');
  await galleryFixture(t);
  await p.click('.ch2-nav [href="./gallery.html"]');
  await p.locator('#cgGrid .work img').evaluate(img=>img.decode());await shot('A07');
  await p.goBack();await p.locator('#catB02Start').waitFor();
  await heart.click();await p.locator('.clay-book-work').waitFor();
  assert.deepEqual(await collection(p),saved);
  assert.deepEqual(state.writes,[]);assert.deepEqual(state.errors,[]);
});

test('A03 · account collection refreshes only the current context',async t=>{
  const {go,p,state}=await scene(t);
  state.member='a';await go('/');
  await p.click('.ch2-icons [data-my-cats]');await p.getByText('私人作品 a').waitFor();
  state.member='b';
  await p.evaluate(()=>new BroadcastChannel('cat-account-auth-v1').postMessage('change'));
  await p.getByText('私人作品 b').waitFor();
  assert.equal(await p.getByText('私人作品 a').count(),0);
  assert.equal(await p.locator('#catCloudTab').getAttribute('aria-pressed'),'true');
  assert.deepEqual(state.errors,[]);
});

for(const [width,engine] of [[320,'chromium'],[1280,'chromium'],[390,'webkit']]){
  test('A04, A06 · gallery, classic, empty and withdrawn · '+engine+' '+width,async t=>{
    const {go,p,state,shot}=await scene(t,width,844,engine);
    await galleryFixture(t);
    await go('/gallery.html');
    await p.locator('#cgGrid .work').waitFor();
    assert.equal(state.boots,1);
    assert.equal(await p.locator('#cgGrid .work img').evaluate(async img=>{await img.decode();return img.naturalWidth;}),1024);
    await shot('A04');
    await p.click('#cgGrid .work');
    await p.locator('#cgTitle').filter({hasText:item.title}).waitFor();
    await p.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined}));
    await p.click('#cgShare');
    assert.equal(await p.inputValue('#cgLink'),app+'/gallery.html?id='+id);
    state.feed='empty';
    await p.goBack();await p.getByText(/目前還沒有公開作品/).waitFor();await shot('A04-empty');
    assert.equal(await p.locator('#cgGrid .work').count(),0);
    await p.goForward();await p.getByText(/已撤回/).waitFor();
    assert(await p.isHidden('#cgDetail'));assert.equal(await p.inputValue('#cgLink'),'');await shot('A06');
    state.feed='denied';await p.reload();await p.locator('#cgRetry').waitFor();
    assert(await p.isHidden('#cgDetail'));
    state.feed='ready';await go('/gallery.html?look=classic');
    await p.locator('#cgGrid .work').waitFor();
    assert.deepEqual(state.errors,[]);assert.deepEqual(state.writes,[]);
  });
}
test('A04 · optional gallery links may be absent',async t=>{
  const {go,p,state}=await scene(t);
  state.feed='empty';
  const page=await readFile(resolve(root,'gallery.html'),'utf8');
  await p.route(app+'/gallery.html',r=>r.fulfill({contentType:mime['.html'],body:page
    .replace(/<header class="bar">.*?<\/header>/s,'').replace(/<a data-gallery-inspiration .*?<\/a>/s,'')}));
  await go('/gallery.html');
  await p.getByText(/目前還沒有公開作品/).waitFor();
  assert.equal(state.boots,1);assert.deepEqual(state.errors,[]);
});

test('A05 · timeout, retry, late response and failure',async t=>{
  const {go,p,state,shot}=await scene(t,320,568);
  await galleryFixture(t);
  state.feed='slow';await go('/gallery.html');
  await p.locator('#cgLoading').waitFor();
  await p.locator('#cgRetry').waitFor({timeout:10500});
  assert(await p.isVisible('[data-gallery-inspiration]'));await shot('A05');
  state.feed='ready';await p.click('#cgRetry');await p.locator('#cgGrid .work').waitFor();
  await state.release();assert.equal(await p.locator('#cgGrid .work').count(),1);
  state.feed='error';await p.reload();await p.locator('#cgRetry').waitFor();
  state.feed='empty';await p.click('#cgRetry');await p.getByText(/目前還沒有公開作品/).waitFor();
  assert.equal(state.boots,4);assert.deepEqual(state.errors,[]);
});

test('A02 · renaming on exit preserves the previous local copy',async t=>{
  const {go,p,state}=await scene(t);
  await go('/');await drawRight(p);
  await p.click('#v42SaveQuick');
  const [original]=await collection(p);
  await p.click('#v42Done');
  await p.fill('#catCatNameInput','栗子');
  await p.click('.ch2-icons [data-my-cats]');
  await p.getByText('收藏到此裝置並繼續').click();
  await p.locator('.clay-book-work').first().waitFor();
  const saved=await collection(p);
  assert.equal(saved.length,2);assert.deepEqual(saved[1],original);
  assert.equal(saved[0].title,'栗子');
  assert.deepEqual(state.writes,[]);assert.deepEqual(state.errors,[]);
});

for(const [width,height,engine] of [[390,844,'webkit'],[1280,720,'chromium'],[320,568,'chromium']]){
  test('B01–04 · public mode, finish and lookup · '+engine+' '+width,async t=>{
    const {go,p,shot,state}=await scene(t,width,height,engine);
    await go('/');
    const status=p.locator('#catShopStatus');
    await status.filter({hasText:'暫未接單'}).waitFor();
    await shot('B01');
    if(width<900){await p.click('.csh-menu summary');await shot('B04');}
    await p.getByRole('link',{name:'查詢訂單',exact:true}).click();
    await p.locator('#restore summary').click();await p.locator('#code').waitFor();
    assert.match(await p.innerText('#codeHint'),/私人管理碼/);await shot('B04-guest');
    await go('/');
    await drawRight(p);
    await p.click('.ccb-confirm:visible, #v42Done:visible');
    await p.fill('#catCatNameInput','栗子');
    assert.equal(await p.innerText('#v42Order'),'預覽訂製流程');
    assert(await p.isVisible('#cozyOrderHint'));
    assert.match(await p.innerText('#cozyOrderHint'),/暫未接單/);
    assert.equal(await p.locator('#v42Finish .primary:visible').count(),1);
    assert.equal(await p.locator('#v42FinalArt figure:visible').count(),2);
    await p.locator('#v42Order').scrollIntoViewIfNeeded();
    await shot('B03');
    await p.focus('#v42Order');
    for(const id of ['v42SaveFinal','v42EditAgain','catFinishMore']){
      await p.keyboard.press('Tab');
      assert.equal(await p.evaluate(()=>document.activeElement.closest('[id]').id),id);
    }
    await p.keyboard.press('Enter');
    await p.locator('#catGalleryDirect').waitFor();
    await p.keyboard.press('Tab');assert(await p.isVisible('#v42Share:focus'));
    await p.keyboard.press('Tab');assert(await p.isVisible('#catGalleryDirect:focus'));
    await shot('B03-more');
    await p.keyboard.press('Escape');
    assert(await p.isVisible('#catFinishMore summary:focus'));assert(await p.isHidden('#v42Share'));
    await p.keyboard.press('Enter');
    await p.click('#catGalleryDirect');
    await p.locator('#catGalleryConsent').waitFor();
    assert(!await p.isChecked('#catGalleryConsent'));
    await p.keyboard.press('Escape');
    await p.locator('#catFinishMore summary:focus').waitFor();
    assert(await p.isHidden('#catFinishShareDialog'));
    assert.deepEqual(state.errors,[]);assert.deepEqual(state.writes,[]);
  });
}
test('B02 · unknown, stage and production display modes use read-only checks',async t=>{
  const {go,p,state,shot}=await scene(t);
  for(const [mode,message,cta] of [['unknown','無法確認','預覽訂製流程'],['stage','綠界測試','測試訂製流程'],['production','開放訂製','選擇訂製規格']]){
    state.mode=mode;
    await go('/');await p.locator('#catShopStatus').filter({hasText:message}).waitFor();
    await shot('B02-'+mode);
    await p.click('#catB02Start');await p.click('#v42Done');
    assert.equal(await p.innerText('#v42Order'),cta);
    assert((await p.innerText('#cozyOrderHint')).includes(message));
    assert(!(await p.content()).includes('fixture-only'));
  }
  assert.deepEqual(state.errors,[]);assert.deepEqual(state.writes,[]);
});

for(const [width,height,engine] of [[1280,720,'chromium'],[390,844,'webkit'],[320,568,'chromium']]){
  test('C01–02 · reset view, cancel clear and undo · '+engine+' '+width,{skip:!konva&&'Set CAT_KONVA_PATH to the local Konva 9.3.16 fixture'},async t=>{
    const {go,p,shot,state}=await scene(t,width,height,engine);
    await go('/');
    await p.click('#catB02Start');
    await p.click('#v42Mode [data-focus=left]');
    await p.click('#konvaMount');
    await p.click('#v42Mode [data-focus=right]');
    await p.click('#konvaMount');
    const model=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')));
    const view=()=>p.evaluate(()=>window.__konvaEditor.view);
    const before=await model(),history=await ink(p);
    assert.equal(before.left.drawing.length,1);
    assert.equal(before.right.drawing.length,1);
    assert.equal(history.ear,'right');assert(history.undo);
    const reset=p.getByRole('button',{name:'原尺寸'});
    const clear=p.locator('#v42Blank');
    assert(await clear.isVisible());
    assert(!await clear.evaluate(b=>!!b.closest('#canvasZoom')));
    if(width===1280){
      const original=await view();
      await p.getByRole('button',{name:'放大畫面'}).click();
      const r=await p.locator('#konvaMount').boundingBox();
      await p.mouse.move(r.x+r.width/2,r.y+r.height/2);await p.mouse.down({button:'middle'});
      await p.mouse.move(r.x+r.width/2+40,r.y+r.height/2+15);await p.mouse.up({button:'middle'});
      const zoomed=await view();assert(zoomed.s>original.s);assert.notEqual(zoomed.x,original.x);
      await shot('C01-zoomed');await reset.click();assert.deepEqual(await view(),original);
      assert.deepEqual(await model(),before);assert.deepEqual(await ink(p),history);
      await shot('C01-reset');await p.getByRole('button',{name:'放大畫面'}).click();
    }else{
      assert(await p.isHidden('#canvasZoom'));await reset.tap();
    }
    const currentView=await view();
    await shot('C02-editor');
    if(width<700)await clear.tap();else await clear.click();
    await p.getByText('清除右耳花紋？').waitFor();await shot('C02-confirm');
    await p.getByText('繼續畫',{exact:true}).click();
    assert.deepEqual(await view(),currentView);assert.deepEqual(await model(),before);
    assert.deepEqual(await ink(p),history);
    await clear.focus();await p.keyboard.press('Space');
    await p.locator('.catux-dialog').getByText('清除花紋',{exact:true}).click();
    assert.equal((await ink(p)).marks.length,0);
    assert.deepEqual((await model()).left.drawing,before.left.drawing);
    await p.click('#drawUndo');
    assert.deepEqual((await model()).right.drawing,before.right.drawing);
    assert.equal((await ink(p)).ear,'right');
    assert.deepEqual(state.errors,[]);assert.deepEqual(state.writes,[]);
  });
}

test('C03–05 · asymmetric single, same-side limits and return to review',async t=>{
  const {go,p,shot,state}=await scene(t,320,568);
  await go('/');const right=await drawRight(p);
  await p.click('.ccb-confirm:visible, #v42Done:visible');
  await p.fill('#catCatNameInput','栗子');await p.click('#v42Order');
  await p.locator('#shop').waitFor();
  const snapshot=await p.evaluate(()=>JSON.parse(sessionStorage.getItem('cat-shop-snapshot-v1')));
  assert.deepEqual(snapshot.design.right.drawing,right.marks);
  assert.equal(snapshot.design.left.drawing.length,0);
  const total=async amount=>assert.equal(await p.innerText('#total'),'NT$'+amount);
  const hint=async text=>assert.equal(await p.textContent('#quantityHint'),text);
  await total('880');assert(await p.isDisabled('#minus'));
  await p.click('[value=single]');await p.click('#next');
  assert(await p.isVisible('[name=side]:focus'));await shot('C03-missing');
  await p.click('[value=right]');await p.click('[value=pin]');await total('450');
  await p.click('#plus');await total('900');await hint('右耳 × 2，兩支都是右耳');
  assert(await p.isVisible('#right'));assert(await p.isHidden('#left'));
  assert.equal(await p.locator('#right').evaluate(e=>decodeURIComponent(e.src.split(',')[1])),snapshot.images[1]);
  await shot('C03-right');
  await p.locator('#right').scrollIntoViewIfNeeded();await shot('C03-thumbnail');
  await p.click('[value=left]');await hint('左耳 × 2，兩支都是左耳');
  assert(await p.isVisible('#left'));assert(await p.isHidden('#right'));
  await p.click('[value=pair]');await hint('');await total('1,760');
  assert.equal(await p.locator('.art img:visible').count(),2);
  await p.click('#minus');await total('880');
  await p.click('[value=single]');await p.click('[value=right]');
  for(let i=1;i<5;i++)await p.click('#plus');
  assert(await p.isDisabled('#plus'));await total('2,250');await hint('右耳 × 5，五支都是右耳');
  await shot('C04-max');
  for(let i=5;i>2;i--)await p.click('#minus');
  await p.click('#next');await p.click('[value="000001"]');await p.click('#next');
  await p.click('[value=ATM]');await total('900');assert.match(await p.innerText('#items'),/右耳單支 × 2/);
  await p.click('#edit');await p.click('#minus');await hint('');await total('450');
  await p.click('#next');assert(await p.isChecked('[value="000001"]'));
  await p.click('#next');assert(await p.isChecked('[value=ATM]'));
  await total('450');assert.match(await p.innerText('#items'),/右耳單支 × 1/);
  await p.click('#next');assert(await p.isVisible('#agree:focus'));await shot('C05-review');
  assert.deepEqual(state.errors,[]);assert.deepEqual(state.writes,[]);
});
