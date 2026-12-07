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
}finally{await browser.close();}
