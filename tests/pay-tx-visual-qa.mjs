// QA03: actual browser -> local harness -> real disposable Supabase.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
const sizes=[{width:320,height:568},{width:390,height:844},{width:1280,height:800},{width:844,height:390}];
export async function runTxVisualQA({h,member,owner,orderId,providerRef,engine}){
 if(!['chromium','webkit'].includes(engine))throw Error('invalid_engine');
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
  const own=await context(owner),op=own.p;
  await op.goto(h.local+'/pay-tx.html?role=owner');
  await op.locator('.tx-metric').first().waitFor();await op.locator('.tx-workbench[aria-busy="false"]').waitFor();
  for(const v of sizes)await capture(op,'V07-owner-queue',v);
  await op.locator('.tx-controls label input').first().fill(orderId);
  await op.getByRole('button',{name:'查詢指定訂單',exact:true}).click();
  await op.getByRole('heading',{name:'鎖定實體顏料'}).waitFor();
  assert.equal(await op.locator('.mock-art img').count(),2);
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
  assert.equal(await mp.locator('.mock-art img').count(),2);
  for(const v of sizes)await capture(mp,'V09-member-making',v);
  await mem.ctx.close();
  assert.deepEqual(errors,[]);assert.deepEqual(blocked,[]);
  console.log('QA03 '+engine+': '+manifest.length+' screenshots; checkout, guest, owner, member, actual local Supabase; layout checks PASS');
 }finally{await writeFile(dir+'/manifest.json',JSON.stringify({manifest,errors,blocked},null,2));await browser.close();}
}
