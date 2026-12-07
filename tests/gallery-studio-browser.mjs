// Existing Studio login/nav, synthetic fixtures only.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
const {chromium}=createRequire(import.meta.url)(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
try{
 for(const role of ['owner','staff']){
 const ctx=await browser.newContext({viewport:{width:390,height:844}}),p=await ctx.newPage(),errors=[],requests=[];
 p.on('pageerror',e=>errors.push(e.message));
 const item={publicId:'e81c0231-156a-4b29-baa2-98b3a2df93ee',seq:1,latest:1,published:null,visibility:'private',review:'submitted',blockedThrough:0,title:'<img src=x onerror=alert(1)>',author:''};
 await p.route('**/api/studio?**',async route=>{const action=new URL(route.request().url()).searchParams.get('action');const json=action==='login'?{role,accessToken:'fixture-token'}:action==='orders'?{orders:[],next:null}:action==='work'?{configured:false}:{};return route.fulfill({json});});
 await p.route('**/api/gallery?**',async route=>{const req=route.request(),action=new URL(req.url()).searchParams.get('action');assert.equal(role,'owner');if(action==='capabilities')return route.fulfill({json:{publish:false}});assert.equal(req.headers()['authorization'],'Bearer fixture-token');requests.push(action);if(action==='owner-preview')return route.fulfill({json:{state:'missing'}});if(action==='owner-preview-request')return route.fulfill({json:{state:'queued'}});return route.fulfill({json:action==='owner-list'?{items:[item],next:null}:{...item,story:'私人故事',consent:{public:true,remix:false},history:[{revision:1,title:item.title,story:'私人故事'}],events:[{seq:1,revision:1,action:'submit'}]}});});
 await p.goto('http://127.0.0.1:8765/studio.html');await p.locator('#email').fill('fixture@example.test');await p.locator('#password').fill('fixture');await p.locator('#loginForm button').click();await p.locator('#studioNav').waitFor({state:'visible'});await p.waitForFunction(()=>document.querySelector('#studioNav').getAttribute('aria-busy')==='false');
 const nav=p.locator('#studioNav [data-studio-view="gallery"]');
 if(role==='staff'){assert.equal(await nav.isVisible(),false);assert.equal(requests.length,0);}
 else{await nav.click();await p.locator('#sgList button').click();await p.locator('#sgDetail').waitFor({state:'visible'});assert.equal(await p.locator('#sgName').textContent(),item.title);assert.equal(await p.locator('#sgName img').count(),0);assert.equal(await p.locator('#sgStory').textContent(),'私人故事');await p.locator('#sgPreviewStatus').filter({hasText:'尚未產生'}).waitFor({state:'visible'});assert(await p.locator('#sgApprove').isDisabled());assert(await p.locator('#sgPublish').isDisabled());await p.locator('#sgPreviewRequest').click();await p.locator('#sgPreviewStatus').filter({hasText:'等待可信渲染'}).waitFor({state:'visible'});assert.equal(await p.locator('#orders').isVisible(),false);assert.equal(await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0);
 await p.locator('#studioNav [data-studio-view="production"]').click();assert.equal(await p.locator('#studioGalleryCenter').isVisible(),false);assert.equal(await p.locator('#sgStory').textContent(),'');assert.equal(await p.locator('#orders').isVisible(),true);assert.deepEqual(requests,['owner-list','owner-detail','owner-preview','owner-preview-request']);}
 await p.locator('#logout').click();await p.locator('#login').waitFor({state:'visible'});assert.equal(await p.locator('#sgStory').textContent(),'');assert.deepEqual(errors,[]);console.log('PASS studio gallery '+role+' existing login, role gate, literal text, navigation reset and logout');await ctx.close();
 }
}finally{await browser.close();}
