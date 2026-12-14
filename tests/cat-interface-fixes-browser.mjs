import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const {chromium}=require(process.env.CAT_PLAYWRIGHT || path.join(process.env.RUNNER_TEMP,'cat-qa/node_modules/playwright'));
const browser=await chromium.launch({headless:true,executablePath:process.env.CAT_CHROME});
const origin='http://127.0.0.1:8777',root=process.cwd(),evidence=process.env.CAT_INTERFACE_EVIDENCE;
const publicId='e81c0231-156a-4b29-baa2-100000000101';
const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
if(evidence)await fs.mkdir(evidence,{recursive:true});
let passed=0;
const isolated=action=>{
 if(action==='calibrated-inspiration')return {json:{paletteVersion:null,items:[],hiddenIds:[]}};
 return {status:503,json:{error:'unavailable'}};
};
async function run(name,width,touch,fixture,exercise){
 const context=await browser.newContext({viewport:{width,height:width<500?844:900},isMobile:touch,hasTouch:touch,serviceWorkers:'block',reducedMotion:'reduce'});
 const page=await context.newPage(),errors=[],otherOrigins=[];
 page.on('pageerror',e=>errors.push(e.message));
 await context.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin!==origin){otherOrigins.push(url.origin);return route.abort();}
  if(url.pathname.startsWith('/api/'))return route.fulfill(fixture(url.searchParams.get('action'),url.pathname,request.method()));
  if(request.method()!=='GET')return route.abort();
  const file=path.resolve(root,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));
  if(!file.startsWith(root+path.sep))return route.abort();
  try{return route.fulfill({body:await fs.readFile(file),contentType:mime[path.extname(file)]||'application/octet-stream'});}
  catch{return route.fulfill({status:404,body:''});}
 });
 const shot=async label=>{if(evidence)await page.screenshot({path:path.join(evidence,name+'-'+label+'.png'),animations:'disabled'});};
 try{
  await exercise(page,context,shot);
  assert.deepEqual(errors,[]);
  assert.deepEqual(otherOrigins,[]);
  passed++;
  console.log('PASS '+name);
 }finally{await context.close();}
}
const lastDraw=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v4-pair')).left.drawing);
const focus=page=>page.evaluate(()=>document.activeElement.id);
const url=(file='')=>origin+'/'+file;
const fakeCode=publicId+'.'+Buffer.alloc(32).toString('base64url');

async function drawing(page,context,shot,{brand,touch}){
 await page.goto(url('?release=mvp'+(brand?'&brand=b':'')));
 if(brand)await page.locator('#catB02Start').click();
 const canvas=page.locator('#drawSvg'),bucket=page.locator('[data-tool=bucket][data-ready=true]'),colors=page.locator('#drawPalette [data-draw-color]');
 const choose=async i=>{await colors.nth(i).focus();await page.keyboard.press('Enter');return colors.nth(i).getAttribute('data-draw-color');};
 await bucket.waitFor();
 await choose(2);
 await page.locator('#drawSize').evaluate(input=>{input.value='2';input.dispatchEvent(new Event('input',{bubbles:true}));});
 await canvas.scrollIntoViewIfNeeded();
 const pixels=pts=>canvas.evaluate((svg,pts)=>pts.map(([x,y])=>{
  const p=svg.createSVGPoint();p.x=x*1.38;p.y=y*1.38+55;
  const q=p.matrixTransform(svg.getScreenCTM());return {x:q.x,y:q.y};
 }),pts);
 const box=[[47,66],[60,66],[60,88],[47,88],[47,66]];
 const coords=await pixels(box.slice(0,-1).flatMap(([x,y],i)=>Array.from({length:9},(_,j)=>[x+(box[i+1][0]-x)*j/9,y+(box[i+1][1]-y)*j/9])).concat([box.at(-1)]));
 if(touch){
  const cdp=await context.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[coords[0]]});
  for(const point of coords.slice(1))await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[point]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }else{
  await page.mouse.move(coords[0].x,coords[0].y);await page.mouse.down();
  for(const point of coords.slice(1))await page.mouse.move(point.x,point.y);
  await page.mouse.up();
 }
 const outline=await lastDraw(page);
 assert.equal(outline.length,1);
 const fill=await choose(3);
 await bucket.focus();await page.keyboard.press('Enter');
 assert.equal(await focus(page),'drawSvg');
 assert.equal(await bucket.getAttribute('aria-pressed'),'true');
 assert.equal(await canvas.getAttribute('role'),'button');
 assert.equal(await canvas.getAttribute('aria-describedby'),'bucketKeyHelp');
 assert(await page.locator('#bucketKeyHelp').isVisible());
 assert.match(await canvas.ariaSnapshot(),/button "畫布填色"/);
 for(let i=0;i<4;i++){await page.keyboard.press('ArrowLeft');await page.keyboard.press('ArrowDown');}
 await page.keyboard.press('Shift+ArrowLeft');await page.keyboard.press('Shift+ArrowDown');
 assert.match(await page.locator('#bucketKeyStatus').textContent(),/橫向 53，縱向 77/);
 await shot('keyboard-cursor');
 await page.keyboard.press('Enter');
 const filled=await lastDraw(page);
 assert.equal(filled.length,2);
 assert.equal(filled.at(-1).tool,'shape');
 assert.equal(filled.at(-1).color,fill);
 assert.equal(await focus(page),'drawSvg');
 await page.keyboard.press('Escape');
 assert(await bucket.evaluate(el=>el===document.activeElement));
 assert.equal(await page.locator('#bucketKeyHelp').isVisible(),false);
 const undo=page.locator('#drawUndo'),redo=page.locator('#drawRedo');
 await undo.focus();await page.keyboard.press('Enter');
 assert.deepEqual(await lastDraw(page),outline);
 await redo.focus();await page.keyboard.press('Enter');
 assert.deepEqual(await lastDraw(page),filled);
 await undo.focus();await page.keyboard.press('Enter');
 await canvas.scrollIntoViewIfNeeded();
 const [target]=await pixels([[53,77]]);
 if(touch)await page.touchscreen.tap(target.x,target.y);else await page.mouse.click(target.x,target.y);
 assert.deepEqual(await lastDraw(page),filled,'Pointer and keyboard use the same fill');
 const replacement=await choose(4);
 await bucket.focus();await page.keyboard.press('Enter');await page.keyboard.press('Space');
 const recolored=await lastDraw(page);
 assert.equal(recolored.length,2);
 assert.equal(recolored.at(-1).color,replacement);
 for(let i=0;i<4;i++)await page.keyboard.press('ArrowRight');
 await page.keyboard.press('ArrowDown');
 await page.keyboard.press('Enter');
 assert.deepEqual(await lastDraw(page),recolored,'Gold nose remains protected');
 await page.locator('[data-tool=brush]').click();
 assert.equal(await canvas.getAttribute('tabindex'),null);
 assert.equal(await canvas.getAttribute('role'),null);
}

try{
 for(const [width,touch] of [[1280,false],[390,true]]){
  for(const brand of [false,true])await run('bucket-'+width+'-'+(brand?'brand':'default'),width,touch,isolated,
   (page,context,shot)=>drawing(page,context,shot,{brand,touch}));
  for(const submissions of [false,true])for(const management of [false,true]){
   await run('resume-'+width+'-'+Number(submissions)+Number(management),width,touch,action=>{
    assert.equal(action,'capabilities');return {json:{submissions,management}};
   },async(page,_context,shot)=>{
    await page.goto(url('gallery-resume.html'));
    await page.waitForFunction(()=>!document.querySelector('#grStatus').textContent.includes('正在確認'));
    const status=await page.locator('#grStatus').textContent();
    assert.equal(await page.locator('#gmLogin').isVisible(),submissions&&management);
    assert.equal(await page.locator('#grBack').getAttribute('href'),management?'./gallery-manage.html':'./');
    if(!management){assert.match(status,/管理尚未開放/);assert.doesNotMatch(status,/查詢或撤回/);}
    else assert.match(status,submissions?/選取原備份檔/:/查詢或撤回/);
    await shot('capabilities');
   });
  }
  await run('resume-retry-'+width,width,touch,(()=>{let attempts=0;return ()=>++attempts===1?{status:503,json:{error:'unavailable'}}:{json:{submissions:true,management:true}};})(),
   async page=>{
    await page.goto(url('gallery-resume.html'));
    await page.locator('#grRetry').waitFor();
    assert.equal(await page.locator('#grBack').getAttribute('href'),'./');
    await page.locator('#grRetry').click();
    await page.locator('#grForm').waitFor();
    assert.equal(await page.locator('#grBack').getAttribute('href'),'./gallery-manage.html');
   });
  const managementCalls=[];
  await run('management-focus-'+width,width,touch,action=>{
   managementCalls.push(action);
   if(action==='capabilities')return {json:{management:true,submissions:true,manualReview:true}};
   assert.equal(action,'manage-read');
   return {json:{publicId,title:'琥珀小貓',story:'本機驗收作品',seq:1,latest:1,published:1,visibility:'published',review:'approve'}};
  },async(page,_context,shot)=>{
   await page.goto(url('gallery-manage.html'));
   await page.locator('#gmCode').fill(fakeCode);
   await page.locator('#gmCode').press('Enter');
   await page.locator('#gmWork').waitFor();
   assert.equal(await focus(page),'gmName');await shot('lookup');
   await page.locator('#gmRefresh').click();
   await page.waitForFunction(()=>document.querySelector('#gmStatus').textContent==='已更新作品狀態。');
   await page.locator('#gmRotateOpen').focus();await page.keyboard.press('Enter');
   assert.equal(await focus(page),'gmNewCode');
   await page.locator('#gmRotateCancel').focus();await page.keyboard.press('Enter');
   assert.equal(await focus(page),'gmRotateOpen');
   assert.equal(await page.locator('#gmNewCode').inputValue(),'');
   await shot('cancelled-rotation');
   await page.locator('#gmWithdraw').click();
   assert.equal(await focus(page),'gmConfirmNo');
   await page.keyboard.press('Enter');
   assert.equal(await focus(page),'gmWithdraw');
  });
  assert.deepEqual(managementCalls,['capabilities','manage-read','manage-read']);
  await run('account-copy-'+width,width,touch,action=>{
   if(action==='capabilities')return {json:{enabled:true,signup:true}};
   if(action==='status')return {json:{authenticated:false}};
   if(action==='recover')return {json:{}};
   return {status:401,json:{error:'unauthorized'}};
  },async(page,_context,shot)=>{
   await page.goto(url('account.html'));
   const status=page.locator('#accStatus');
   await page.locator('#accShowSignup').waitFor();
   assert.match(await status.textContent(),/請登入/);
   await page.locator('#accShowSignup').click();
   assert.equal(await focus(page),'accSignupEmail');
   assert.match(await status.textContent(),/設定密碼.*完成驗證/);
   await shot('signup');
   await page.locator('#accSignup [data-back]').click();
   assert.equal(await focus(page),'accEmail');assert.match(await status.textContent(),/請登入/);
   await page.locator('#accShowRecover').click();
   assert.equal(await focus(page),'accRecoverEmail');
   assert.match(await status.textContent(),/註冊時使用的電子郵件.*重設連結/);
   await shot('recover');
   await page.locator('#accRecover [data-back]').click();
   assert.equal(await focus(page),'accEmail');assert.match(await status.textContent(),/請登入/);
   await page.locator('#accShowRecover').click();
   await page.locator('#accRecoverEmail').fill('fixture@example.invalid');
   await page.locator('#accRecoverEmail').press('Enter');
   await page.waitForFunction(()=>document.querySelector('#accStatus').textContent.includes('若帳號符合重設條件'));
   assert.equal(await page.locator('#accGuest').isVisible(),true);
  });
 }
 console.log(`PASS ${passed} isolated browser cases`);
}finally{await browser.close();}
