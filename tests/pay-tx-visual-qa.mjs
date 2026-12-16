// QA03: actual browser -> local harness -> real disposable Supabase.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
const sizes=[{width:320,height:568},{width:390,height:844},{width:1280,height:800},{width:844,height:390}];
export async function runTxVisualQA({h,member,owner,orderId,providerRef,engine}){
 if(!['chromium','webkit'].includes(engine))throw Error('invalid_engine');
 // Keep index.html authoritative; generated PAY source must not drift.
 const editor=await readFile(new URL('../index.html',import.meta.url),'utf8');
 const adapter=await readFile(new URL('../cat-pay-npr-preview.mjs',import.meta.url),'utf8');
 const calibration=await readFile(new URL('../cat-calibration-renderer.mjs',import.meta.url),'utf8');
 const between=(s,a,b)=>{const start=s.indexOf(a),end=s.indexOf(b,start+a.length);assert(start>=0&&end>start,'missing NPR source marker');return s.slice(start+a.length,end).trim();};
 assert.equal(between(adapter,'// BEGIN INDEX NPR CORE','// END INDEX NPR CORE'),'const nprMaterialFields='+between(editor,'const nprMaterialFields=','// Preserve the frozen original renderer'),'NPR core drift');
 assert.equal(between(adapter,'// BEGIN INDEX NPR DISPLAY','// END INDEX NPR DISPLAY'),'function paintCatDisplay'+between(editor,'function paintCatDisplay','function seamPath'),'NPR display drift');
 assert.equal(between(calibration,'function paintCat(id,x,','export const normalizeGeometry'),between(editor,'function paintCat(id,x,','function renderPreview()'),'CAT6 renderer drift');
 const pw=createRequire(import.meta.url)(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
 const browser=await pw[engine].launch({headless:true}),dir='pay-tx-visual-results/'+engine,manifest=[];
 await mkdir(dir,{recursive:true});
 const errors=[],blocked=[];
 async function context(session){
  const ctx=await browser.newContext({viewport:sizes[1]});
  await ctx.route('**/*',r=>{const url=r.request().url();if(url.startsWith(h.local+'/')||url.startsWith('data:')||url.startsWith('blob:'))return r.continue();blocked.push(new URL(url).origin);return r.abort();});
  if(session){const [name,value]=session.cookie.split('=');await ctx.addCookies([{name,value,domain:'127.0.0.1',path:'/api/pay-tx',httpOnly:true,sameSite:'Strict'}]);}
  const p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));return {ctx,p};
 }
 async function capture(p,id,v){
  if(id.startsWith('V08-')||id.startsWith('V09-'))await p.locator('[data-preview-state=ready]').waitFor();
  await p.setViewportSize(v);await p.evaluate(()=>window.scrollTo(0,0));
  await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].filter(x=>x.getClientRects().length).map(x=>x.decode().catch(()=>{})));});
  const metrics=await p.evaluate(()=>{
   const visible=x=>x.getClientRects().length&&getComputedStyle(x).visibility!=='hidden';
   const buttons=[...document.querySelectorAll('button')].filter(visible);
   return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,background:getComputedStyle(document.documentElement).backgroundColor,shortButtons:buttons.filter(x=>x.getBoundingClientRect().height<43.5).map(x=>x.textContent.trim().slice(0,70)),smallInputs:[...document.querySelectorAll('input:not([type=radio]):not([type=checkbox]),select')].filter(visible).filter(x=>parseFloat(getComputedStyle(x).fontSize)<16).length,images:[...document.images].filter(visible).map(x=>({alt:x.alt,loaded:x.complete&&x.naturalWidth>0}))};
  });
  const file=id+'-'+v.width+'x'+v.height+'.png';
  await p.screenshot({path:dir+'/'+file,fullPage:true,animations:'disabled'});
  manifest.push({id,engine,viewport:v,fixture:'synthetic-tx-v1',sha:process.env.GITHUB_SHA||'local',file,metrics});
  assert(metrics.scrollWidth<=metrics.width+1,id+' horizontal overflow '+JSON.stringify(metrics));
  assert.equal(metrics.smallInputs,0,id+' input size');assert.deepEqual(metrics.shortButtons,[],id+' button targets');
  assert.equal(metrics.background,'rgb(252, 249, 242)',id+' background palette');
  assert(metrics.images.every(x=>x.loaded),id+' broken image');
  if(new URL(p.url()).pathname==='/pay-tx.html'){
   const ui=await p.evaluate(()=>{
    const header=document.querySelector('header');
    const nodes=[header.querySelector('a'),header.querySelector('span:nth-child(2)'),header.querySelector('.tag')];
    const lines=nodes.map(el=>{
     const range=document.createRange();range.selectNodeContents(el.firstChild);
     return new Set([...range.getClientRects()].map(r=>Math.round(r.top))).size;
    });
    const fields=[...document.querySelectorAll('dt')].filter(el=>['付款方式','對帳','退款'].includes(el.textContent)).map(el=>[el.textContent,el.nextElementSibling?.textContent]);
    return {lines,fields};
   });
   if(v.width<=360)assert.deepEqual(ui.lines,[1,1,1],id+' header wrapping');
   const allowed={付款方式:['信用卡','ATM 轉帳'],對帳:['待對帳','對帳相符','對帳異常・暫停'],退款:['無退款','退款申請中','退款待確認','演練已退款']};
   for(const [name,value] of ui.fields)assert(allowed[name].includes(value),id+' unlocalized field '+name);
   if(id.startsWith('V08-')||id.startsWith('V09-')){
    for(const name of Object.keys(allowed))assert(ui.fields.some(([key])=>key===name),id+' missing '+name);
   }
   if(id.startsWith('V08-')||id.startsWith('V09-')){
    const art=await p.locator('.mock-art img').evaluateAll(imgs=>imgs.map(img=>{
     const svg=new DOMParser().parseFromString(decodeURIComponent(img.getAttribute('src').split(',')[1]),'image/svg+xml');
     return {alt:img.alt,pigment:img.dataset.pigment,patterns:svg.querySelectorAll('[data-pigment-profile="npr-02.2"]').length,pearls:svg.querySelectorAll('[data-pearl2d] circle').length,nose:svg.querySelectorAll('[data-cat-nose]').length,rear:!!svg.querySelector('path[d^="M67 92 L67 110"],ellipse[cy="27"][rx="14"]'),bad:!!svg.querySelector('parsererror')};
    }));
    // Current real local fixture has exactly three pearls per ear, natural mode.
    assert.deepEqual(art.map(x=>x.alt),['左耳設計核對圖','右耳設計核對圖'],id+' ear order');
    assert(art.every(x=>x.pearls===3&&x.nose===1&&!x.rear&&!x.bad),id+' accessory preview '+JSON.stringify(art));
    assert(art.every(x=>x.pigment==='natural'&&x.patterns>0),id+' locked natural pigment');
    assert.equal(await p.getByText('依鎖定作品的自然紋理設定繪製；仍須人工核對。',{exact:true}).count(),1,id+' natural review label');
    if(id.startsWith('V08-')){
     const palette=await p.locator('dt').filter({hasText:/^色票版本$/}).evaluateAll(nodes=>nodes.map(n=>n.nextElementSibling.textContent));
     assert.deepEqual(palette,['0ca70000-0000-4000-8000-000000000001'],id+' locked palette version');
     assert.equal(await p.locator('.tx-pigment-swatch').count(),2,id+' physical pigment swatches');
    }else{
     assert.equal(await p.locator('dt').filter({hasText:/^色票版本$/}).count(),0,id+' owner-only palette version');
     assert.equal(await p.locator('.tx-pigment-swatch').count(),0,id+' owner-only swatches');
    }
   }
  }
 }
 async function step(p,index,id){for(const v of sizes){await p.locator('#progress [aria-current=step]').waitFor();assert.equal(await p.locator('#progress li').nth(index).getAttribute('aria-current'),'step');await capture(p,id,v);}}
 try{
  const {ctx,p}=await context();
  await p.goto(h.local+'/');await p.locator('#tx-start').click();await p.waitForURL('**/checkout-demo.html?tx=1');
  await p.getByText('本機交易候選 · 不連線綠界、不收款、不放行製作。只接受合成資料。',{exact:true}).waitFor();await p.locator('#pay').waitFor({state:'hidden'});assert.equal(await p.locator('#art img').count(),2);
  assert.equal(await p.locator('#art').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(240, 231, 218)');
  await step(p,0,'V02-design');
  await p.locator('[data-next="1"]').click();await p.locator('#fill').click();await step(p,1,'V03-delivery');
  await p.locator('[data-next="2"]').click();await p.locator('#confirm').check();
  await step(p,2,'V03-payment');
  await p.locator('#tx-purchase-role').selectOption('member');await p.locator('#tx-login-fields').waitFor();await capture(p,'V03-member-login',sizes[1]);await p.locator('#tx-purchase-role').selectOption('guest');
  await p.locator('#pay').click();await p.getByText('已建立交易候選訂單',{exact:true}).waitFor();
  await step(p,3,'V04-pending');
  await p.locator('#tx-orders').click();await p.locator('.mock-order').first().click();
  await p.getByRole('heading',{name:'我的專屬貓咪'}).waitFor();
  for(const v of sizes)await capture(p,'V09-guest-pending',v);
  await ctx.close();
  // V01 B05: real editor gesture -> bounded handoff -> authoritative guest create.
  const editorRun=await context(),ep=editorRun.p;
  await ep.goto(h.local+'/');await ep.locator('#tx-editor').click();await ep.waitForURL('**/editor.html?checkout-preview=1&checkout-tx=1');
  await ep.locator('#catB02Start').click();await ep.locator('#v42Editor:not([inert])').waitFor();
  await ep.locator('#drawSvg').scrollIntoViewIfNeeded();
  const draw=async(x,y)=>{
   const points=await ep.locator('#drawSvg').evaluate((svg,[x,y])=>[[x,y],[x+6,y+3]].map(([a,b])=>{const p=new DOMPoint(a*1.38,55+b*1.38).matrixTransform(svg.getScreenCTM());return {x:p.x,y:p.y};}),[x,y]);
   await ep.mouse.move(points[0].x,points[0].y);await ep.mouse.down();await ep.mouse.move(points[1].x,points[1].y,{steps:8});await ep.mouse.up();
  };
  await draw(48,45);
  await ep.locator('#v42Mode [data-focus=right]').click();await ep.locator('#drawSvg').scrollIntoViewIfNeeded();await draw(92,45);
  await ep.locator('#v42DoneTop').click();await ep.locator('#v42Finish').waitFor();
  // The approved Clay finish page collapses optional naming by default.
  await ep.locator('#v42Finish details.clay-naming > summary').click();
  await ep.locator('#v42Name').fill('V01 合成雙耳');
  await ep.screenshot({path:dir+'/V01-editor-finish-390x844.png',fullPage:true,animations:'disabled'});
  manifest.push({id:'V01-editor-finish',engine,viewport:sizes[1],fixture:'synthetic-tx-v1',sha:process.env.GITHUB_SHA||'local',file:'V01-editor-finish-390x844.png'});
  // Follow the real customer disclosure before the manufacturing information button.
  await ep.locator('#v42Finish details.clay-appearance > summary').click();
  await ep.locator('#v42Order').click();await ep.locator('#catCheckoutDemo').click();await ep.waitForURL('**/checkout-demo.html?tx=1');
  const handoff=await ep.evaluate(()=>JSON.parse(sessionStorage.getItem('cat-checkout-demo-v1')));
  assert.equal(handoff.design.same,false);assert(handoff.design.left.drawing.length>0&&handoff.design.right.drawing.length>0);
  assert.notDeepEqual(handoff.design.left.drawing,handoff.design.right.drawing);
  assert.deepEqual(handoff.txContext,{paletteVersion:'0ca70000-0000-4000-8000-000000000001',policyVersion:'synthetic-tx-v1'});
  assert.equal(handoff.design.title,'V01 合成雙耳');assert.equal(handoff.images.length,2);assert(handoff.images.every(s=>s.length<1000000));
  await step(ep,0,'V01-editor-checkout');await ep.locator('[data-next="1"]').click();await ep.locator('#fill').click();await ep.locator('[data-next="2"]').click();await ep.locator('#confirm').check();
  const created=ep.waitForResponse(r=>r.url()===h.local+'/api/pay-tx/guest?op=create'&&r.request().method()==='POST');
  await ep.locator('#pay').click();const createResponse=await created;assert.equal(createResponse.status(),200);
  const submitted=createResponse.request().postDataJSON(),receipt=await createResponse.json();
  const fields=['format','version','revision','same','left','right','geometry','palette'];
  assert.deepEqual(submitted.design,Object.fromEntries(fields.map(k=>[k,handoff.design[k]])));assert.deepEqual(submitted.render,handoff.render);
  assert.equal(submitted.paletteVersion,handoff.txContext.paletteVersion);assert.equal(submitted.policyVersion,'synthetic-tx-v1');assert.equal(receipt.state.manufacturingReleased,false);assert.equal(receipt.total,880);
  await ep.getByText('已建立交易候選訂單',{exact:true}).waitFor();
  const detail=await ep.evaluate(async({id,accessToken})=>{const r=await fetch('/api/pay-tx/guest?op=detail',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,accessToken}),credentials:'omit'});return {status:r.status,body:await r.json()};},{id:receipt.id,accessToken:submitted.accessToken});
  assert.equal(detail.status,200);assert.deepEqual(detail.body.design,submitted.design);assert.deepEqual(detail.body.render,submitted.render);assert.equal(detail.body.state.manufacturingReleased,false);
  await editorRun.ctx.close();
  const own=await context(owner),op=own.p;
  await op.goto(h.local+'/pay-tx.html?role=owner');
  await op.locator('.tx-metric').first().waitFor();await op.locator('.tx-workbench[aria-busy="false"]').waitFor();
  for(const v of sizes)await capture(op,'V07-owner-queue',v);
  await op.locator('.tx-controls label input').first().fill(orderId);
  await op.getByRole('button',{name:'查詢指定訂單',exact:true}).click();
  await op.getByRole('heading',{name:'鎖定實體顏料'}).waitFor();
  await op.locator('[data-preview-state=ready]').waitFor();assert.equal(await op.locator('.mock-art img').count(),2);
  for(const v of sizes)await capture(op,'V08-owner-material',v);
  await op.getByLabel('合成付款交易參考').fill(providerRef);
  await op.getByRole('button',{name:'演練對帳',exact:true}).click();await op.locator('.tx-workbench[aria-busy="false"]').waitFor();
  await op.getByRole('button',{name:'確認鎖定設計及顏料',exact:true}).click();await op.locator('.tx-workbench[aria-busy="false"]').waitFor();
  await op.getByRole('button',{name:'授權模擬製作交接',exact:true}).click();await op.locator('.tx-workbench[aria-busy="false"]').waitFor();
  await capture(op,'V08-authorized',sizes[1]);
  await op.getByRole('button',{name:'開始製作演練',exact:true}).click();await op.locator('.tx-workbench[aria-busy="false"]').waitFor();
  await op.getByRole('button',{name:'完成品檢演練',exact:true}).waitFor();
  await own.ctx.close();
  const mem=await context(member),mp=mem.p;
  await mp.goto(h.local+'/pay-tx.html?role=member');
  await mp.locator('.mock-order').first().waitFor();await mp.locator('.tx-workbench[aria-busy="false"]').waitFor();
  await mp.locator('.tx-controls label input').first().fill(orderId);
  await mp.getByRole('button',{name:'查詢指定訂單',exact:true}).click();
  await mp.getByText('製作演練中',{exact:true}).waitFor();
  assert.equal(await mp.locator('.mock-progress [aria-current=step]').count(),1);
  await mp.locator('[data-preview-state=ready]').waitFor();assert.equal(await mp.locator('.mock-art img').count(),2);
  for(const v of sizes)await capture(mp,'V09-member-making',v);
  await mem.ctx.close();
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
  console.log('QA03 '+engine+': '+manifest.length+' screenshots; checkout, guest, owner, member, actual local Supabase; layout checks PASS');
 }finally{await writeFile(dir+'/manifest.json',JSON.stringify({manifest,errors,blocked},null,2));await browser.close();}
}
