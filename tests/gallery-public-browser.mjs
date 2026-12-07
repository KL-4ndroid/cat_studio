import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import sharp from 'sharp';
const {chromium,webkit}=createRequire(import.meta.url)(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const engine=process.env.CAT_BROWSER||'chromium',browser=await(engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{headless:true}:{headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
const webp=await sharp({create:{width:1024,height:512,channels:3,background:'#f5f1e8'}}).webp().toBuffer();
const items=Array.from({length:25},(_,i)=>{const publicId='e81c0231-156a-4b29-baa2-'+String(100000000000+i);return {publicId,title:i===0?'<img src=x onerror=alert(1)>':'作品 '+i,displayName:'匿名創作者',featured:i%3===0,publishedAt:'2026-01-02T03:04:05.123456+00:00',designImage:'/api/gallery?action=design-image&id='+publicId+'&revision=1',remixAllowed:false};});
try{
 for(const width of [320,375,390,430,768,1280]){
 const ctx=await browser.newContext({viewport:{width,height:844},isMobile:width<700,hasTouch:width<700}),p=await ctx.newPage(),calls=[],errors=[];let enabled=true,withdrawn=false,empty=false,weak=false;
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/api/gallery?**',async route=>{const u=new URL(route.request().url()),action=u.searchParams.get('action');calls.push(action);
 if(action==='capabilities')return route.fulfill({json:{publicRead:enabled,management:true}});
 if(action==='list'){assert.equal(route.request().method(),'GET');if(weak)return route.fulfill({status:503,json:{error:'unavailable'}});if(empty)return route.fulfill({json:{items:[],next:null}});const f=u.searchParams.get('filter'),pool=items.filter(x=>!(withdrawn&&x===items[0])&&(f!=='featured'||x.featured)),before=u.searchParams.get('beforeId'),start=before?pool.findIndex(x=>x.publicId===before)+1:0;const page=pool.slice(start,start+12),last=page.at(-1);return route.fulfill({json:{items:page,next:start+12<pool.length?{publicId:last.publicId,publishedAt:last.publishedAt}:null}});}
 if(action==='detail'){if(withdrawn)return route.fulfill({status:404,json:{error:'not_found'}});return route.fulfill({json:{...items[0],story:'第一行\n第二行'}});}
 if(action==='design-image'){if(withdrawn||u.searchParams.get('id')===items[1].publicId)return route.fulfill({status:404,json:{error:'not_found'}});return route.fulfill({body:webp,contentType:'image/webp'});}
 throw Error('unexpected '+action);});
 await p.goto('http://127.0.0.1:8765/gallery.html');await p.locator('#cgGrid .work').first().waitFor({state:'visible'});assert.equal(await p.locator('#cgGrid .work').count(),12);assert.equal(await p.locator('#cgGrid .work h2').first().textContent(),items[0].title);assert.equal(await p.locator('#cgGrid .work h2 img').count(),0);assert.equal(await p.locator('#cgGrid img[loading=lazy]').count(),12);await p.waitForFunction(()=>document.querySelector('#cgGrid img')?.naturalWidth===1024);await p.locator('#cgGrid .work').nth(1).locator('.image-unavailable').waitFor({state:'visible'});
 assert.equal(await p.evaluate(()=>getComputedStyle(document.getElementById('cgGrid')).gridTemplateColumns.split(' ').length),width<=700?2:3);assert.equal(await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0);
 await p.locator('#cgMore').click();await p.locator('#cgGrid .work').nth(23).waitFor({state:'visible'});await p.locator('#cgMore').click();await p.locator('#cgGrid .work').nth(24).waitFor({state:'visible'});assert.equal(await p.locator('#cgGrid .work').count(),25);
 await p.locator('#cgFeatured').click();await p.locator('#cgGrid .work').first().waitFor({state:'visible'});assert.equal(await p.locator('#cgGrid .work').count(),9);await p.locator('#cgAll').click();await p.locator('#cgGrid .work').nth(11).waitFor({state:'visible'});await p.locator('#cgGrid .work').first().click();await p.locator('#cgDetail').waitFor({state:'visible'});assert.equal(await p.locator('#cgStory').textContent(),'第一行\n第二行');await p.waitForFunction(()=>document.getElementById('cgImage').naturalWidth===1024);assert.equal(await p.locator('#cgTitle img').count(),0);
 withdrawn=true;await p.reload();await p.locator('#cgStatus').filter({hasText:'未公開或已撤回'}).waitFor({state:'visible'});assert.equal(await p.locator('#cgDetail').isVisible(),false);assert.equal(await p.locator('#cgStory').textContent(),'');
 if(width===390){weak=true;await p.goto('http://127.0.0.1:8765/gallery.html');await p.locator('#cgRetry').waitFor({state:'visible'});weak=false;empty=true;await p.locator('#cgRetry').click();await p.locator('#cgStatus').filter({hasText:'目前還沒有公開作品'}).waitFor({state:'visible'});assert.equal(await p.locator('#cgGrid .work').count(),0);empty=false;console.log('PASS public gallery '+engine+' weak network retry and empty state');}
 enabled=false;const count=calls.filter(x=>x==='list'||x==='detail').length;await p.goto('http://127.0.0.1:8765/gallery.html');await p.locator('#cgStatus').filter({hasText:'尚未開放'}).waitFor({state:'visible'});assert.equal(calls.filter(x=>x==='list'||x==='detail').length,count);assert.equal(await p.locator('#cgGrid .work').count(),0);assert.deepEqual(errors,[]);console.log('PASS public gallery '+engine+' '+width+' layout, pagination, filter, literal story, withdrawal and flag off');await ctx.close();
 }
}finally{await browser.close();}
