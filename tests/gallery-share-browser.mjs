import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url),{chromium,webkit}=require(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const engine=process.env.CAT_BROWSER||'chromium',browser=await(engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{headless:true}:{headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
try{
 for(const enabled of [false,true]){
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),p=await ctx.newPage(),errors=[],posts=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/api/studio?**',r=>r.fulfill({status:503,json:{error:'isolated'}}));
 await p.route('**/api/gallery?**',async r=>{const req=r.request(),action=new URL(req.url()).searchParams.get('action');if(action==='capabilities')return r.fulfill({json:{submissions:enabled,management:enabled,largeUpload:true}});assert.equal(action,'submit');assert(enabled);posts.push({body:req.postDataJSON(),token:req.headers()['x-gallery-management'],url:req.url()});if(posts.length===1)return r.fulfill({status:503,json:{error:'unavailable'}});return r.fulfill({json:{publicId:posts[0].body.publicId,revision:1,seq:1}});});
 await p.goto('http://127.0.0.1:8765/?release=mvp');await p.waitForFunction(()=>!document.getElementById('v42Editor').inert&&!!document.getElementById('cloud50Status'));
 await p.locator('#v42DoneTop').click();await p.locator('#catGalleryShare').waitFor({state:'attached'});
 if(!enabled){await p.waitForTimeout(400);assert.equal(await p.locator('#catGalleryShare').isVisible(),false);assert.equal(posts.length,0);await ctx.close();continue;}
 await p.locator('#catGalleryOpen').click();
 const before=await p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)])));
 await p.locator('#catGalleryTitle').fill('奶茶的午後');await p.locator('#catGalleryStory').fill('測試故事');assert.equal(await p.locator('#catGalleryConsent').isChecked(),false);assert.equal(await p.locator('#catGalleryRemix').isChecked(),false);
 await p.locator('#catGalleryConsent').check();await p.locator('#catGalleryPrepare').click();assert.equal(posts.length,0);assert.equal(await p.locator('#catGallerySend').isDisabled(),true);assert.match(await p.locator('#catGalleryCode').inputValue(),/^[a-f0-9-]{36}\.[A-Za-z0-9_-]{43}$/);
 await p.locator('#catGallerySaved').check();await p.locator('#catGallerySend').click();await p.waitForFunction(()=>document.getElementById('catGallerySend').textContent==='重試同一份投稿');
 await p.locator('#catGallerySend').click();await p.waitForFunction(()=>document.getElementById('catGallerySend').textContent==='已送出');assert.deepEqual(posts[0],posts[1]);assert(!posts[0].url.includes(posts[0].token));assert.equal(posts[0].body.submission.author,'');assert.equal(posts[0].body.submission.consent.remix,false);assert.equal(posts[0].body.submission.design.format,'MILUBANBAN-CAT-DESIGN-V4');
 assert.deepEqual(await p.evaluate(()=>Object.fromEntries(Object.keys(localStorage).map(k=>[k,localStorage.getItem(k)]))),before);assert.equal(await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0);assert.deepEqual(errors,[]);
 await p.locator('#catGalleryClose').click();assert(await p.locator('#v42SaveFinal').isVisible());assert(await p.locator('#v42Share').isVisible());console.log('PASS '+engine+' consent default off, no upload before backup, anonymous, retry identity, no draft rewrite or overflow');await ctx.close();
 }

 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),p=await ctx.newPage(),calls=[],errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 const publicId='e81c0231-156a-4b29-baa2-98b3a2df93ee',token='A'.repeat(43),code=publicId+'.'+token;
 let v={publicId,seq:1,latest:1,published:1,visibility:'published',review:'approve',title:'原始故事',author:'',story:'原始內容',consent:{version:'gallery-consent-v1',public:true,remix:true},revoked:{remix:false}};
 let edits=0,allowIntake=true,forceConflict=false;
 await p.route('**/api/gallery?**',async r=>{const req=r.request(),action=new URL(req.url()).searchParams.get('action');if(action==='capabilities')return r.fulfill({json:{management:true,submissions:allowIntake}});
  assert.equal(req.method(),'POST');assert(!req.url().includes(token));assert.equal(req.headers()['x-gallery-management'],token);const b=req.postDataJSON();calls.push({action,b});
  if(action==='manage-read')return r.fulfill({json:v});
  if(action==='revise-story'){assert(!Object.hasOwn(b,'design'));if(forceConflict)return r.fulfill({status:409,json:{error:'stale_revision'}});assert.equal(b.expected,1);if(++edits===1)return r.fulfill({status:503,json:{error:'unavailable'}});v={...v,seq:2,latest:2,review:'submitted',title:b.title,story:b.story,consent:b.consent};return r.fulfill({json:{publicId,seq:2,revision:2}});}
  if(action==='withdraw'){assert.equal(b.expected,2);v={...v,seq:3,published:null,visibility:'withdrawn'};return r.fulfill({json:{publicId,seq:3}});}
  throw Error('unexpected action');});
 await p.goto('http://127.0.0.1:8765/gallery-manage.html');await p.locator('#gmCode').fill(code);await p.locator('#gmQuery').click();await p.locator('#gmEditOpen').click();assert.equal(await p.locator('#gmConsent').isChecked(),false);assert.equal(await p.locator('#gmRemix').isChecked(),false);await p.locator('#gmTitle').fill('新故事');await p.locator('#gmStory').fill('新的內容');await p.locator('#gmConsent').check();await p.locator('#gmSave').click();await p.waitForFunction(()=>document.getElementById('gmStatus').textContent.includes('暫時'));await p.locator('#gmSave').click();await p.waitForFunction(()=>document.getElementById('gmStatus').textContent.includes('已送交'));
 assert.deepEqual(calls.filter(x=>x.action==='revise-story')[0],calls.filter(x=>x.action==='revise-story')[1]);assert.match(await p.locator('#gmVersion').textContent(),/公開版本 1/);
 forceConflict=true;await p.locator('#gmEditOpen').click();await p.locator('#gmConsent').check();await p.locator('#gmSave').click();await p.waitForFunction(()=>document.getElementById('gmStatus').textContent.includes('狀態已變更'));await p.locator('#gmRefresh').click();await p.waitForFunction(()=>document.getElementById('gmStatus').textContent.includes('已更新'));await p.locator('#gmEditOpen').click();assert.equal(await p.locator('#gmTitle').isEnabled(),true);assert.equal(await p.locator('#gmConsent').isEnabled(),true);await p.locator('#gmCancel').click();
 await p.locator('#gmWithdraw').click();await p.locator('#gmConfirmNo').click();assert.equal(calls.filter(x=>x.action==='withdraw').length,0);await p.locator('#gmWithdraw').click();await p.locator('#gmConfirmYes').click();await p.waitForFunction(()=>document.getElementById('gmStatus').textContent.includes('已撤回'));
 assert.equal(await p.locator('#gmCode').inputValue(),'');assert.equal(await p.evaluate(()=>localStorage.length),0);assert.equal(await p.evaluate(()=>sessionStorage.length),0);assert.equal(await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0);
 await p.locator('#gmLogout').click();assert.equal(await p.locator('#gmWork').isVisible(),false);
 allowIntake=false;await p.reload();await p.locator('#gmCode').fill(code);await p.locator('#gmQuery').click();await p.locator('#gmWork').waitFor({state:'visible'});assert.equal(await p.locator('#gmEditOpen').isVisible(),false);assert.match(await p.locator('#gmState').textContent(),/已撤回/);assert.deepEqual(errors,[]);
 console.log('PASS '+engine+' private code management after reload, exact revision retry, withdraw confirmation, intake off, no credential persistence');await ctx.close();

}finally{await browser.close();}
