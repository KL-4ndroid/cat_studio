import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';

const require=createRequire(import.meta.url);
const {chromium,webkit}=require(process.env.CAT_PLAYWRIGHT || path.join(process.env.RUNNER_TEMP,'cat-qa/node_modules/playwright'));
const useWebKit=process.env.CAT_BROWSER==='webkit';
const browser=useWebKit?await webkit.launch({headless:true}):await chromium.launch({headless:true,executablePath:process.env.CAT_CHROME});
const server=process.env.CAT_INTERFACE_ORIGIN;
const origin=server||'http://127.0.0.1:8777',root=process.cwd(),evidence=process.env.CAT_INTERFACE_EVIDENCE;
const publicId='e81c0231-156a-4b29-baa2-100000000101';
const mime={'.html':'text/html; charset=utf-8','.mjs':'text/javascript','.js':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png'};
if(evidence)await fs.mkdir(evidence,{recursive:true});
let passed=0;
const isolated=action=>{
 if(action==='calibrated-inspiration')return {json:{paletteVersion:null,items:[],hiddenIds:[]}};
 return {status:503,json:{error:'unavailable'}};
};
async function run(name,width,touch,fixture,exercise){
 const context=await browser.newContext({viewport:{width,height:width===320?568:width<500?844:900},isMobile:touch,hasTouch:touch,serviceWorkers:'block',reducedMotion:'reduce'});
 const page=await context.newPage(),errors=[],otherOrigins=[];
 page.on('pageerror',e=>errors.push(e.message));
 await context.route('**/*',async route=>{
  const request=route.request(),url=new URL(request.url());
  if(url.origin!==origin){otherOrigins.push(url.origin);return route.abort();}
  if(url.pathname.startsWith('/api/'))return route.fulfill(fixture(url.searchParams.get('action'),url.pathname,request.method()));
  if(request.method()!=='GET')return route.abort();
  if(server)return route.continue();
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

async function inFirstViewport(page,selector){
 const rect=await page.locator(selector).evaluate(node=>{
  const {x,y,right,bottom,width,height}=node.getBoundingClientRect();
  return {x,y,right,bottom,width,height,viewportWidth:innerWidth,viewportHeight:innerHeight};
 });
 assert(rect.x>=0&&rect.y>=0&&rect.right<=rect.viewportWidth&&rect.bottom<=rect.viewportHeight,selector+' must fit the first viewport');
 assert(rect.width>=44&&rect.height>=44,selector+' must have a touch target of at least 44px');
}
async function drawing(page,context,shot,{brand,touch,clay=false}){
 await page.goto(url('?release=mvp'+(brand?'&brand=b':'')+(clay?'&look=clay':'')));
 if(clay){
  assert.equal(await page.locator('html.cat-clay').count(),1);
  await inFirstViewport(page,'#catB02Start');
  if(touch){
   const menu=page.locator('#clayMobileMenu'),summary=menu.locator('summary'),collection=menu.locator('#catCollectionNav');
   await inFirstViewport(page,'#clayMobileMenu > summary');
   assert.equal(await collection.isVisible(),false);
   await summary.press('Enter');
   assert(await collection.isVisible());
   await collection.focus();
   await page.keyboard.press('Escape');
   assert.equal(await summary.evaluate(node=>node===document.activeElement),true);
   assert.equal(await collection.isVisible(),false);
  }else assert.equal(await page.locator('#clayMobileMenu').count(),0);
  await shot('home');
 }else assert.equal(await page.locator('html.cat-clay').count(),0);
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
 if(touch&&!useWebKit){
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
 const redoInDrawer=clay&&touch;
 if(redoInDrawer)await page.locator('#lab46More').tap();
 await redo.focus();await page.keyboard.press('Enter');
 if(redoInDrawer)await page.keyboard.press('Escape');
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
 if(clay)await finishClayCandidate(page,shot,touch);
}

async function finishClayCandidate(page,shot,touch){
 await page.evaluate(()=>scrollTo(0,0));
 await inFirstViewport(page,'#v42DoneTop');
 assert.equal(await page.locator('#v42Done:visible').count(),0);
 await shot('editor');
 if(touch){
  const more=page.locator('#lab46More');
  for(const id of ['drawUndo','drawPalette','drawTool','v42Mode'])
   await inFirstViewport(page,'#'+id);
  for(const id of ['b02EditorPearl','drawSize','drawRedo'])
   assert.equal(await page.locator('#'+id).isVisible(),false);
  await more.tap();
  const sheet=page.getByRole('dialog',{name:'更多創作工具'});
  await sheet.waitFor();
  for(const id of ['lab46Preview','lab46Focus','lab46Sym','nprEditorSwitch','b02EditorPearl','drawSize','drawRedo'])
   assert(await sheet.locator('#'+id).isVisible(),id+' remains in the mobile tools');
  const pearl=sheet.locator('#b02EditorPearl');
  const checked=await pearl.getAttribute('aria-checked');
  await pearl.click();
  assert.notEqual(await pearl.getAttribute('aria-checked'),checked);
  await pearl.click();
  const size=sheet.locator('#drawSize'),width=await size.inputValue();
  await size.press('ArrowRight');
  assert.equal(await size.inputValue(),String(Number(width)+1));
  await size.press('ArrowLeft');
  await page.keyboard.press('Escape');
  assert.equal(await focus(page),'lab46More');
  const viewOptions=page.locator('#clayViewOptions');
  assert.equal(await viewOptions.getAttribute('open'),null);
  await viewOptions.locator('summary').tap();
  const zoom=page.locator('#lab53Zoom'),reset=page.locator('#lab53Reset');
  await zoom.tap();
  assert(await reset.isEnabled());
  await reset.tap();
  assert(await reset.isDisabled());
  await viewOptions.locator('summary').tap();
 }
 const beforeFinish=await lastDraw(page);
 const done=page.locator('#v42DoneTop');
 if(touch)await done.tap();else await done.click();
 await page.locator('#v42Finish').waitFor();
 assert.equal(await page.locator('#v42Finish .v55-finish-pair figure').count(),2);
 await inFirstViewport(page,'#v42SaveFinal');
 await shot('finish');
 const appearance=page.locator('.clay-appearance');
 assert.equal(await appearance.getAttribute('open'),null);
 await appearance.locator(':scope > summary').click();
 assert(await appearance.locator('#nprFinishSwitch').isVisible());
 assert(await appearance.locator('#v55Finish3D').isVisible());
 assert(await appearance.locator('#v42Order').isVisible());
 await appearance.locator(':scope > summary').click();
 assert.equal(await appearance.getAttribute('open'),null);
 const naming=page.locator('.clay-naming');
 assert.equal(await naming.getAttribute('open'),null);
 assert.equal(await naming.locator('input').isVisible(),false);
 await page.locator('#v42SaveFinal').click();
 assert.equal(await page.locator('#v42SaveFinal').getAttribute('data-finish-saved'),'true');
 await naming.locator('summary').press('Enter');
 await page.locator('#v42Name').fill('橘光小貓');
 await page.locator('#v42SaveFinal').click();
 const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('mb-cat-v4-saved')||'[]'));
 assert.deepEqual(saved.find(item=>item.title==='橘光小貓')?.left.drawing,beforeFinish);
 await page.locator('#v42Share').click();
 await page.locator('#cardDownload:enabled').waitFor();
 const result=page.waitForEvent('download',{timeout:10000});
 await page.locator('#cardDownload').click();
 const png=await fs.readFile(await (await result).path());
 assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 await page.locator('#cardClose').click();
 assert.equal(await focus(page),'v42Share');
 await page.locator('#v42EditAgain').click();
 assert.deepEqual(await lastDraw(page),beforeFinish);
 await page.locator('#v42Editor').waitFor();
 if(touch){
  const menu=page.locator('#clayMobileMenu');
  await menu.locator('summary').tap();
  await menu.locator('#catCollectionNav').tap();
  await page.locator('#v42Gallery').waitFor();
  assert.equal(await menu.getAttribute('open'),null);
  assert.equal(await menu.locator('#catCollectionNav').getAttribute('aria-current'),'page');
  await page.locator('#v42GalleryBack').click();
  await page.locator('#v42Editor').waitFor();
  assert.equal(await menu.getAttribute('open'),null);
  assert.deepEqual(await lastDraw(page),beforeFinish);
 }
}

try{
 for(const [width,touch] of [[1280,false],[390,true]]){
  for(const brand of [false,true])await run('bucket-'+width+'-'+(brand?'brand':'default'),width,touch,isolated,
   (page,context,shot)=>drawing(page,context,shot,{brand,touch}));
  await run('clay-journey-'+width,width,touch,isolated,
   (page,context,shot)=>drawing(page,context,shot,{brand:true,touch,clay:true}));
  if(process.env.CAT_INTERFACE_DRAWING_ONLY==='1')continue;
  for(const submissions of [false,true])for(const management of [false,true]){
   await run('resume-'+width+'-'+Number(submissions)+Number(management),width,touch,action=>{
    assert.equal(action,'capabilities');return {json:{submissions,management}};
   },async(page,_context,shot)=>{
    await page.goto(url('gallery-resume.html'));
    await page.locator('#grStatus').filter({hasNotText:'正在確認'}).waitFor();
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
   await page.locator('#gmStatus').filter({hasText:'已更新作品狀態。'}).waitFor();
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
   await status.filter({hasText:'若帳號符合重設條件'}).waitFor();
   assert.equal(await page.locator('#accGuest').isVisible(),true);
  });
 }
 await run('clay-journey-320',320,true,isolated,
  (page,context,shot)=>drawing(page,context,shot,{brand:true,touch:true,clay:true}));
 console.log(`PASS ${passed} isolated browser cases`);
}finally{await browser.close();}
