// UI-only synthetic fixture; real auth and transaction acceptance is separate.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {vaultSnapshot} from '../cat-account-vault.mjs';
const require=createRequire(import.meta.url),{chromium,webkit}=require(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const engine=process.env.CAT_BROWSER||'chromium',browser=await(engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{headless:true}:{headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
await fs.mkdir('gallery-ui-results',{recursive:true});
const context='b'.repeat(64),itemId='e81c0231-156a-4b29-baa2-98b3a2df93ee',root='http://127.0.0.1:8765/';
let member=false,saved=null,claimed=false,createCalls=0,claimCalls=0,readCalls=0,imports=0;
try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'}),p=await ctx.newPage(),errors=[];
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/api/studio?**',r=>r.fulfill({status:503,json:{error:'isolated'}}));
 await p.route('**/api/gallery?**',r=>r.fulfill({json:{publicRead:true,management:true,submissions:true,manualReview:true}}));
 await p.route('**/api/account?**',async r=>{
  const req=r.request(),action=new URL(req.url()).searchParams.get('action'),b=req.postDataJSON(),ok=json=>r.fulfill({json}),deny=(status,error)=>r.fulfill({status,json:{error}});
  if(action==='capabilities')return ok({enabled:true,signup:true,claim:true,private:true,member:true,intake:true,write:true,vault:true,vaultWrite:true,importStatus:true});
  if(action==='session-mode')return ok(member?{mode:'member',context}:{mode:'guest'});
  if(action==='vault-create'){
   createCalls++;assert.equal(typeof b.code,'string');assert.equal(b.code.startsWith('CAT1.'),true);
   if(createCalls===1){saved=b;return deny(503,'account_unavailable');}
   assert.equal(b.code===saved.code,true,'retry changes credential');return ok({id:b.code.split('.')[1],status:'saved',expiresAt:'2027-12-11T00:00:00Z'});
  }
  if(action==='vault-read'){readCalls++;if(claimed||!saved||b.code!==saved.code)return deny(404,'not_found');return ok({id:b.code.split('.')[1],name:saved.name,design:saved.design,render:saved.render,expiresAt:'2027-12-11T00:00:00Z'});}
  if(action==='vault-claim'){assert.equal(member&&req.headers()['x-cat-account-context']===context,true);assert.equal(b.code===saved.code,true);claimCalls++;claimed=true;return ok({itemId,status:'claimed'});}
  if(action==='import-one'){imports++;return deny(400,'unexpected_import');}
  if(action==='collection-import-status'){assert.equal(member&&req.headers()['x-cat-account-context']===context,true);assert.equal(Object.keys(b).join(','),'hashes');assert(b.hashes.length<=30);if(!claimed||!saved)return ok({items:[]});const h=vaultSnapshot(saved.code.split('.')[1],{name:saved.name,design:saved.design,render:saved.render}).p_input_hash;return ok({items:b.hashes.includes(h)?[{hash:h,itemId}]:[]});}
  if(action==='list-account')return ok({items:[],nextCursor:null});
  return deny(401,'unauthorized');
 });
 await p.goto(root);await p.locator('#catAccountEntry').waitFor({state:'attached'});
 await p.locator('#v42DoneTop').click();await p.locator('#v42Name').fill('Private vault QA');await p.locator('#v42SaveFinal').click();
 await p.locator('#v42FinishGallery').click();await p.locator('#catDeviceTab').click();
 const card=p.locator('#v42GalleryGrid .v42-gallery-card').first();await card.locator('.cat-device-vault').click();
 const code=p.locator('#catVaultCode');await p.waitForFunction(()=>document.getElementById('catVaultCode').value.startsWith('CAT1.'));
 assert.equal(await code.getAttribute('type'),'password');assert.equal(await p.locator('#catVaultCreate').isDisabled(),true);assert.equal(createCalls,0);
 assert.equal(await p.evaluate(()=>localStorage.getItem('cat-private-vault-codes-v1')),null);
 await p.locator('#catVaultRemember').check();await p.locator('#catVaultCreate').click();await p.locator('#catVaultStatus').filter({hasText:'暫時無法使用'}).waitFor();
 assert.equal(createCalls,1);assert.equal(await p.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('cat-private-vault-codes-v1')))[0].confirmed),false);
 // First save may have committed before its response. Restart the entire page.
 await p.goto(root+'?release=mvp#my-cats');await p.locator('#catDeviceTab').click();await p.locator('.cat-device-vault').first().click();await p.locator('#catVaultStatus').filter({hasText:'上次保存結果尚未確認'}).waitFor();assert.equal((await code.inputValue())===saved.code,true);assert.equal(await p.locator('#catVaultRemember').isChecked(),true);
 await p.locator('#catVaultCreate').click();await p.locator('#catVaultStatus').filter({hasText:'私人保存成功'}).waitFor();
 assert.equal(createCalls,2);assert.equal(await p.evaluate(()=>Object.values(JSON.parse(localStorage.getItem('cat-private-vault-codes-v1')))[0].confirmed),true);
 for(const viewport of [{width:320,height:568},{width:390,height:844},{width:844,height:390},{width:1280,height:800}]){
  await p.setViewportSize(viewport);assert.equal(await p.locator('.cat-vault-dialog').evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
 }
 await p.setViewportSize({width:390,height:844});await p.screenshot({path:'gallery-ui-results/'+engine+'-vault-masked.png'});
 await p.locator('#catVaultClose').click();assert.equal(await code.inputValue(),'');
 await p.reload();await p.locator('#catAccountEntry').waitFor({state:'attached'});await p.goto(root+'?release=mvp#my-cats');await p.locator('#v42Gallery').waitFor({state:'visible'});await p.locator('#catDeviceTab').click();await p.locator('.cat-device-vault').first().click();
 await p.locator('#catVaultStatus').filter({hasText:'已建立私人保存'}).waitFor();assert.equal((await code.inputValue())===saved.code,true);assert.equal(await code.getAttribute('type'),'password');
 await p.locator('#catVaultRead').click();await p.locator('#catVaultStatus').filter({hasText:'找到'}).waitFor();assert.equal(readCalls,1);assert.equal(await p.locator('#catVaultClaim').isVisible(),false);await p.locator('#catVaultClose').click();
 member=true;await p.goto(root+'#my-cats');await p.locator('#catDeviceTab').click();await p.locator('.cat-device-join').first().click();await p.getByRole('button',{name:'加入帳號',exact:true}).click();
 await p.locator('.cat-device-join:disabled').first().waitFor();assert.equal(claimCalls,1);assert.equal(imports,0);assert.equal(await p.evaluate(()=>Object.keys(JSON.parse(localStorage.getItem('cat-private-vault-codes-v1'))).length),0);
 await p.goto(root+'?release=mvp#my-cats');await p.locator('#v42Gallery').waitFor({state:'visible'});await p.locator('#catDeviceTab').click();await p.locator('.cat-device-join:disabled').first().waitFor();assert.equal(claimCalls,1);assert.equal(imports,0);assert.equal(await p.locator('.cat-device-vault').count(),0);
 assert.deepEqual(errors,[]);console.log('PASS '+engine+' vault explicit create, same-token full-navigation interrupted retry, opt-in storage, masked reopen, read, authenticated claim, local retention, reloaded owner receipt status (fixture)');
 await ctx.close();
}finally{await browser.close();}
