// ACC-05/06 browser contract fixture (not real Auth/DB). The latter are
// independently verified by account-a.yml on a disposable Supabase stack.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const require=createRequire(import.meta.url),{chromium,webkit}=require(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const engine=process.env.CAT_BROWSER||'chromium',browser=await(engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{headless:true}:{headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
await fs.mkdir('gallery-ui-results',{recursive:true});
const itemId='e81c0231-156a-4b29-baa2-98b3a2df93ee',pid='e81c0231-156a-4b29-baa2-98b3a2df93ef',stamp='2026-12-10T10:00:00.000Z',context='a'.repeat(64);
try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[],writes=[],submits=[],images=[];
 let mode='member',privateItem=null,managed=null,guestPosts=0,failedSave=false,initialProbe=true,readBacks=0,failReadback=true,listReads=0;
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/api/studio?**',r=>r.fulfill({status:503,json:{error:'isolated'}}));
 await p.route('**/api/gallery?**',r=>{
  const action=new URL(r.request().url()).searchParams.get('action');
  if(action==='capabilities')return r.fulfill({json:{submissions:true,management:true,manualReview:true,publicRead:true}});
  guestPosts++;return r.fulfill({status:400,json:{error:'unexpected_guest'}});
 });
 await p.route('**/api/account?**',async r=>{
  const req=r.request(),action=new URL(req.url()).searchParams.get('action'),b=req.postDataJSON();
  const ok=json=>r.fulfill({json}),deny=(status,error)=>r.fulfill({status,json:{error}});
  if(action==='capabilities'){assert.equal(req.method(),'GET');assert.equal(req.postData(),null);return ok({enabled:true,signup:true,claim:true,private:true,member:true,intake:true,write:true});}
  if(action==='session-mode'){if(initialProbe){initialProbe=false;return deny(503,'account_unavailable');}return ok(mode==='member'?{mode,context}:{mode});}
  if(action==='refresh')return deny(401,'unauthorized');
  if(mode!=='member'||req.headers()['x-cat-account-context']!==context)return deny(401,'unauthorized');
  if(action==='import-one'){writes.push(b);assert.match(b.requestId,/^[0-9a-f-]{36}$/);return ok({itemId,seq:1,status:'already_saved'});}
  if(action==='save-private'||action==='update-private'){
   writes.push(b);
   if(!failedSave){failedSave=true;return deny(503,'account_unavailable');}
   privateItem={itemId,name:b.name,design:b.design,render:b.render,seq:action==='update-private'?b.expected+1:1,createdAt:stamp,updatedAt:stamp,status:'private'};
   return ok({itemId,seq:privateItem.seq,status:'saved'});
  }
  if(action==='list-account'){if(privateItem&&!managed&&[1,3].includes(++listReads))return ok({items:[],nextCursor:null});return ok({items:managed?[{itemId,publicId:pid,name:managed.title,seq:managed.seq,status:managed.visibility==='withdrawn'?'withdrawn':'submitted',createdAt:stamp,updatedAt:stamp,published:null,latest:managed.latest}]:privateItem?[{itemId,publicId:null,name:privateItem.name,seq:privateItem.seq,status:'private',createdAt:stamp,updatedAt:stamp}]:[],nextCursor:null});}
  if(action==='detail-private'){readBacks++;if(failReadback){failReadback=false;return deny(503,'account_unavailable');}return ok(privateItem);}
  if(action==='submit-member'){
   submits.push(b);assert.equal(b.itemId,itemId);assert.equal(b.expected,2);
   managed={publicId:pid,seq:1,latest:1,published:null,visibility:'private',review:'submitted',title:b.submission.title,author:b.submission.author,story:b.submission.story,mediaReady:false,consent:b.submission.consent};
   return ok({itemId,publicId:pid,revision:1,seq:1,latest:1,status:'submitted'});
  }
  if(action==='manage-member')return ok(managed);
  if(action==='image-member'){images.push(b);managed.mediaReady=true;return ok({state:'ready',hash:'b'.repeat(64)});}
  if(action==='revise-story-member'){managed={...managed,seq:2,latest:2,story:b.story,title:b.title};return ok({publicId:pid,revision:2,seq:2});}
  if(action==='withdraw-member'){managed={...managed,seq:3,visibility:'withdrawn'};return ok({publicId:pid,seq:3});}
  return deny(400,'unexpected_action');
 });
 await p.goto('http://127.0.0.1:8765/?release=mvp');
 await p.locator('#catAccountEntry').waitFor({state:'attached'});
 for(const viewport of [{width:320,height:568},{width:390,height:844},{width:844,height:390},{width:1280,height:800}]){
  await p.setViewportSize(viewport);
  const mobile=viewport.width<900,menu=p.locator('.cat-shared-header .csh-menu summary');
  if(mobile)await menu.click();
  const gallery=p.locator(mobile?'.cat-shared-header a[href="./gallery.html"]':'#catGalleryNav');
  await gallery.waitFor({state:'visible'});
  assert(await gallery.evaluate(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.height>=44}));
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  if(mobile)await menu.click();
 }
 await p.setViewportSize({width:390,height:844});
 await p.locator('#v42DoneTop').click();await p.locator('#v42Name').fill('Member QA');assert.equal(await p.locator('#v42SaveFinal').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(56, 102, 83)');assert(await p.locator('#v42SaveFinal').evaluate(e=>!!(e.compareDocumentPosition(document.getElementById('v42Order'))&Node.DOCUMENT_POSITION_FOLLOWING)));await p.setViewportSize({width:844,height:390});await p.waitForFunction(()=>matchMedia('(orientation:landscape) and (max-height:500px) and (min-width:600px)').matches&&document.querySelector('.c1-finish-showcase')?.firstElementChild?.contains(document.getElementById('v55Finish3D')));await p.evaluate(async()=>{await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));window.scrollTo(0,0);});for(const id of ['v42SaveFinal','v42Share','catGalleryDirect','v55Finish3D','nprFinishSwitch']){const el=p.locator('#'+id);await el.waitFor({state:'visible'});const bounds=await el.evaluate(e=>{const r=e.getBoundingClientRect();return {width:r.width,height:r.height,top:r.top,bottom:r.bottom,left:r.left,right:r.right,innerWidth,innerHeight,parent:e.parentElement.className,scrollY};});assert(bounds.width>=44&&bounds.height>=44&&bounds.top>=0&&bounds.bottom<=bounds.innerHeight+1&&bounds.left>=0&&bounds.right<=bounds.innerWidth+1,id+' outside enabled landscape first screen '+JSON.stringify(bounds));}await p.screenshot({path:'gallery-ui-results/'+engine+'-polish-finish-landscape.png'});await p.setViewportSize({width:390,height:844});await p.screenshot({path:'gallery-ui-results/'+engine+'-polish-finish-mobile.png'});
 await p.locator('#v42SaveFinal').click();
 await p.locator('.cat-account-save-status').filter({hasText:'雲端尚未成功'}).first().waitFor({state:'attached'});
 await p.locator('#v42SaveFinal').click();await p.locator('.cat-account-save-status').filter({hasText:'雲端尚未成功'}).first().waitFor({state:'attached'});
 await p.locator('#v42SaveFinal').click();await p.locator('.cat-account-save-status').filter({hasText:'已保存到我的貓咪'}).first().waitFor({state:'attached'});
 assert.equal(writes.length,3);assert.equal(writes[0].requestId,writes[1].requestId);assert.equal(writes[1].requestId,writes[2].requestId);assert(readBacks>=2,'cloud success requires readback after initial probe and readback failures');assert(listReads>=2,'cloud success must await list projection after a transient empty result');
 await p.goto('http://127.0.0.1:8765/#my-cats');await p.getByRole('button',{name:'查看作品',exact:true}).waitFor({state:'visible'});assert(listReads>=4,'first collection entry automatically retries transient empty list');await p.goto('http://127.0.0.1:8765/?release=mvp#my-cats');await p.getByRole('button',{name:'查看作品',exact:true}).waitFor({state:'visible'});assert.equal(await p.locator('.cat-account-list article').count(),1);assert.equal(await p.locator('#catCloudTab').getAttribute('aria-pressed'),'true');assert.equal(await p.locator('#catCloudTab').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(200, 220, 177)');await p.locator('#catDeviceTab').click();assert.equal(await p.locator('#catCloudCollection').isVisible(),false);assert.equal(await p.locator('#catDeviceTab').getAttribute('aria-pressed'),'true');assert.equal(await p.locator('#catDeviceTab').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(200, 220, 177)');assert.notEqual(await p.locator('#catCloudTab').evaluate(e=>getComputedStyle(e).backgroundColor),'rgb(200, 220, 177)');await p.evaluate(()=>window.scrollTo(0,0));await p.screenshot({path:'gallery-ui-results/'+engine+'-polish-device-collection.png'});assert.equal(await p.locator('#v42GalleryGrid').isVisible(),true);const join=p.locator('#v42GalleryGrid .cat-device-join').first();await join.click();await p.getByRole('button',{name:'加入帳號',exact:true}).click();await p.locator('#v42GalleryGrid .cat-device-join:disabled').first().waitFor({state:'visible'});assert.equal(writes.length,4);assert.equal(await p.locator('#v42GalleryGrid .v42-gallery-card').count()>0,true);await p.screenshot({path:'gallery-ui-results/'+engine+'-collection-direct-join.png'});await p.locator('#catCloudTab').click();assert.equal(await p.locator('#v42GalleryGrid').isVisible(),false);await p.locator('.cat-account-thumb').first().scrollIntoViewIfNeeded();await p.locator('.cat-account-thumb img').first().waitFor({state:'visible'});if(await p.locator('#b02BookNew').count()){assert(await p.locator('#b02BookNew').isVisible());await p.screenshot({path:'gallery-ui-results/'+engine+'-closeout-account-collection-390.png',fullPage:true});}await p.getByRole('button',{name:'查看作品',exact:true}).click();
 await p.getByRole('button',{name:'繼續編輯原收藏',exact:true}).click();
 // Existing app confirmation dialog: choose the affirmative button by its exact text.
 await p.getByRole('button',{name:'編輯原作品',exact:true}).click();
 await p.locator('#v42DoneTop').click();
 await p.locator('#v42SaveFinal').click();await p.locator('.cat-account-save-status').filter({hasText:'已保存到我的貓咪'}).first().waitFor({state:'attached'});
 assert.equal(writes.at(-1).itemId,itemId);assert.equal(writes.at(-1).expected,1);
 await p.locator('#catGalleryDirect').click();await p.locator('#catGalleryTitle').fill('Member QA');await p.locator('#catGalleryStory').fill('貓'.repeat(501));assert.equal(await p.locator('#catGalleryStory').evaluate(e=>e.validity.valid),false);assert.match(await p.locator('#catGalleryCount').textContent(),/501 \/ 500/);await p.locator('#catGalleryStory').fill('🐱'.repeat(500));assert.equal(await p.locator('#catGalleryStory').evaluate(e=>e.validity.valid),true);await p.locator('#catGalleryStory').fill('Member QA story');
 await p.locator('#catGalleryConsent').check();await p.locator('#catGalleryPrepare').click();
 await p.locator('#catGalleryBackup').waitFor({state:'visible'});
 assert.equal(await p.locator('#catGalleryCode').isVisible(),false);assert.equal(await p.locator('#catGalleryCode').inputValue(),'');assert.equal(await p.locator('#catGallerySaved').isVisible(),false);
 assert.equal(submits.length,0);assert.equal(await p.locator('#catGallerySend').isEnabled(),true);
 await p.locator('#catGallerySend').click();await p.waitForFunction(()=>document.getElementById('catGallerySend').textContent==='已送出');
 assert.equal(submits.length,1);assert.equal(images.length,1);assert.equal(guestPosts,0);
 await p.locator('#catGalleryClose').click();await p.locator('#cardClose').click();await p.goto('http://127.0.0.1:8765/#my-cats');
 await p.getByRole('button',{name:'管理作品',exact:true}).click();
 await p.getByLabel('創作故事',{exact:true}).fill('Member revised QA');await p.locator('.cat-account-detail input[type=checkbox]').check();
 await p.getByRole('button',{name:'提交故事修訂',exact:true}).click();await p.locator('.cat-account-collection [role=status]').filter({hasText:'故事已提交'}).waitFor({state:'visible'});
 await p.getByRole('button',{name:'管理作品',exact:true}).click();await p.getByRole('button',{name:'撤回作品',exact:true}).click();await p.getByRole('button',{name:'確認撤回',exact:true}).click();
 await p.locator('.cat-account-collection [role=status]').filter({hasText:'作品已撤回'}).waitFor({state:'visible'});
 for(const viewport of [{width:320,height:568},{width:390,height:844},{width:844,height:390},{width:1280,height:800}]){
  await p.setViewportSize(viewport);assert.equal(await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0);
 }
 await p.screenshot({path:'gallery-ui-results/'+engine+'-account-member-fixture.png'});
 // Select the account tab explicitly so logout does not switch to device storage.
 await p.locator('#catCloudTab').click();
 mode='guest';await p.getByRole('button',{name:'重新整理',exact:true}).click();await p.locator('.cat-account-collection [role=status]').filter({hasText:'登入即可'}).waitFor({state:'visible'});
 assert.equal(await p.locator('.cat-account-list article').count(),0);assert.equal(await p.locator('.cat-account-detail:visible').count(),0);
 await p.goto('http://127.0.0.1:8765/#my-cats');await p.locator('#v42Gallery').waitFor({state:'visible'});await p.locator('#catDeviceTab').waitFor({state:'visible'});await p.locator('#catDeviceTab').click();assert.equal(await p.locator('#catDeviceCollection').isVisible(),true);assert.equal(await p.locator('#catCloudCollection').isVisible(),false);await p.locator('#catCreateNav').click();assert.equal(await p.locator('#v42Editor').isVisible(),true);assert.deepEqual(errors,[]);console.log('PASS '+engine+' member save retry, original edit CAS, member consent/no guest code, management/story/withdrawal, responsive, session UI clear (fixture)');
 // R3 production default Clay path: account-only -> original quick save ->
 // first device copy renders in the real Clay DOM, not the legacy ?release=mvp card.
 mode='member';managed=null;
 await p.evaluate(()=>localStorage.removeItem('mb-cat-v4-saved'));
 // The previous guest scenario ended on the same root URL and explicitly
 // selected the device tab. A hash-only navigation retains that document,
 // including explicitCollection and the in-memory savedDesigns array.
 // Start a genuinely new document while retaining origin storage and fixtures.
 await p.goto('about:blank');
 await p.goto('http://127.0.0.1:8765/#my-cats');
 assert.equal(await p.locator('html').evaluate(e=>e.classList.contains('cat-clay')),true);
 const cloudCard=p.locator('#catCloudCollection .cat-account-card');
 await cloudCard.waitFor({state:'visible'});assert.equal(await cloudCard.count(),1);assert.equal(await p.locator('#catCloudTab').getAttribute('aria-pressed'),'true');
 assert.equal(await p.locator('#v42GalleryGrid .v42-gallery-card').count(),0);
 const before=writes.length,previousSeq=privateItem.seq;
 await cloudCard.getByRole('button',{name:'查看作品',exact:true}).click();
 await p.getByRole('button',{name:'繼續編輯原收藏',exact:true}).click();
 await p.getByRole('button',{name:'編輯原作品',exact:true}).click();
 await p.locator('#v42Editor:not([hidden])').waitFor();
 assert.match(await p.locator('#catEditorCanvasName').textContent(),/Member QA/);
 await p.locator('.ccb-save:visible, #v42SaveQuick:visible').first().click();
 await p.locator('.cat-account-save-status').filter({hasText:'已保存到我的貓咪'}).last().waitFor({state:'attached'});
 assert.equal(writes.length,before+1);assert.equal(writes.at(-1).itemId,itemId);assert.equal(writes.at(-1).expected,previousSeq);
 await p.goto('http://127.0.0.1:8765/#my-cats');await cloudCard.waitFor({state:'visible'});assert.equal(await cloudCard.count(),1);
 await p.locator('#catDeviceTab').click();const localCard=p.locator('#v42GalleryGrid .v42-gallery-card');
 await localCard.waitFor({state:'visible'});assert.equal(await localCard.count(),1);
 assert.equal(await localCard.locator('.v42-quick').count(),0);assert.equal(await localCard.locator('.cat-device-actions').count(),1);
 await p.locator('#catCloudTab').click();await cloudCard.waitFor({state:'visible'});
 await p.getByRole('button',{name:'重新整理',exact:true}).click();await cloudCard.waitFor({state:'visible'});
 // The app consumes #my-cats using replaceState, so reloading the root
 // intentionally opens the home screen. Re-enter collection from that document.
 await p.reload();await p.locator('#catB02Start').waitFor({state:'visible'});
 await p.goto('http://127.0.0.1:8765/#my-cats');await cloudCard.waitFor({state:'visible'});assert.equal(await cloudCard.count(),1);
 await p.screenshot({path:'gallery-ui-results/'+engine+'-r3-clay-original-save-readback.png',fullPage:true});
 // PAY-UX: ordering a saved design uses the existing owner-verified snapshot,
 // does not save another account item or require editing/drawing again.
 const writesBeforeOrder=writes.length;
 await cloudCard.getByRole('button',{name:'訂製這副耳環',exact:true}).click();
 await p.getByRole('button',{name:'確認設計',exact:true}).click();
 await p.locator('#v42Finish:not([hidden])').waitFor();assert.equal(await p.locator('#v42Name').inputValue(),'Member QA');assert.equal(await p.locator('#v42Order').isVisible(),true);assert.equal(writes.length,writesBeforeOrder);
 await p.goto('http://127.0.0.1:8765/#my-cats');await p.locator('#catDeviceTab').click();await localCard.waitFor({state:'visible'});
 await localCard.locator('[data-order42]').click();
 const confirmOrder=p.getByRole('button',{name:'開啟作品',exact:true});if(await confirmOrder.isVisible())await confirmOrder.click();
 await p.locator('#v42Finish:not([hidden])').waitFor();assert.equal(await p.locator('#v42Name').inputValue(),'Member QA');assert.equal(writes.length,writesBeforeOrder);
 await p.goto('http://127.0.0.1:8765/#my-cats');await p.locator('#catCloudTab').click();await cloudCard.waitFor({state:'visible'});console.log('PASS '+engine+' PAY-UX saved cloud/device design to order confirmation without writes');
 mode='guest';await p.getByRole('button',{name:'重新整理',exact:true}).click();await p.locator('.cat-account-collection [role=status]').filter({hasText:'登入即可'}).waitFor({state:'attached'});
 assert.equal(await cloudCard.count(),0);assert.deepEqual(errors,[]);console.log('PASS '+engine+' R3 production Clay original quick-save, first device copy, refresh, reload and logout clearing');
 await ctx.close();
 // Standalone account screen uses synthetic responses only. Verify retry and
 // password visibility without creating accounts or sending mail.
 const authCtx=await browser.newContext({viewport:{width:320,height:568},isMobile:true,hasTouch:true,reducedMotion:'reduce'}),auth=await authCtx.newPage();
 let unavailable=true,capCalls=0;const authPosts=[];
 await auth.route('**/api/account?**',r=>{const a=new URL(r.request().url()).searchParams.get('action');if(a==='capabilities'){capCalls++;return unavailable?r.fulfill({status:503,json:{error:'account_unavailable'}}):r.fulfill({json:{enabled:true,signup:true,claim:true,private:true,member:true}});}authPosts.push(a);return r.fulfill({status:401,json:{error:'unauthorized'}});});
 await auth.goto('http://127.0.0.1:8765/account.html');await auth.locator('#accRetry').waitFor({state:'visible'});assert.equal(await auth.locator('#accGuest').isVisible(),false);unavailable=false;await auth.locator('#accRetry').click();await auth.locator('#accGuest').waitFor({state:'visible'});assert.equal(capCalls,2);
 assert.equal(await auth.locator('.account-password-row:visible').count(),1);assert(await auth.locator('#accLogin button[type=submit]').evaluate(e=>e.getBoundingClientRect().bottom<=innerHeight+1));await auth.locator('#accPassword').fill('fixture-only-password');await auth.getByRole('button',{name:'顯示密碼',exact:true}).click();assert.equal(await auth.locator('#accPassword').getAttribute('type'),'text');await auth.getByRole('button',{name:'隱藏密碼',exact:true}).click();assert.equal(await auth.locator('#accPassword').getAttribute('type'),'password');
 await auth.locator('#accShowSignup').click();assert.equal(await auth.locator('#accPassword').inputValue(),'');assert.equal(await auth.locator('#accSignup').isVisible(),true);await auth.locator('#accSignup [data-back]').click();assert.equal(await auth.evaluate(()=>document.activeElement.id),'accEmail');
 assert(await auth.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));assert(authPosts.every(a=>['status','refresh','recovery-status'].includes(a)));await auth.screenshot({path:'gallery-ui-results/'+engine+'-account-login-fixture.png'});await authCtx.close();
}finally{await browser.close();}
