// GAL-06a: mock 100 and 1000 public rows, exercise real browser gallery DOM.
// No customer data, no production calls, no client renderer or persistent cache.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import sharp from 'sharp';
const {chromium,webkit}=createRequire(import.meta.url)(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const engine=process.env.CAT_BROWSER||'chromium',browser=await(engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{headless:true}:{headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
const webp=await sharp({create:{width:1024,height:512,channels:3,background:'#f5f1e8'}}).webp().toBuffer(),root='http://127.0.0.1:8765/',reports=[];
await fs.mkdir('gallery-ui-results',{recursive:true});
try{
 for(const size of [100,1000,10000]){
  const items=Array.from({length:size},(_,i)=>{const publicId='e81c0231-156a-4b29-baa2-'+String(100000000000+i);return {publicId,title:'測試作品 '+i,displayName:'匿名創作者',featured:i%7===0,publishedAt:new Date(Date.UTC(2026,0,2,0,0,0)-i*1000).toISOString(),designImage:'/api/gallery?action=design-image&id='+publicId+'&revision=1',remixAllowed:false};});
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true}),p=await ctx.newPage(),errors=[],listCalls=[],imgCalls=[],assets=[];
  let failNext=false;const started=Date.now();
  p.on('pageerror',e=>errors.push(e.message));
  p.on('request',r=>{assets.push(new URL(r.url()).pathname);});
  await p.route('**/api/gallery?**',async r=>{const u=new URL(r.request().url()),actual=u.searchParams.get('action'),boot=actual==='bootstrap',a=boot?'list':actual;assert.equal(r.request().method(),'GET');
   if(a==='capabilities')return r.fulfill({json:{publicRead:true,management:false,remix:false}});
   if(a==='design-image'){imgCalls.push(u.searchParams.get('id'));return r.fulfill({body:webp,contentType:'image/webp'});}
   assert.equal(a,'list');const filter=u.searchParams.get('filter'),before=u.searchParams.get('beforeId'),at=u.searchParams.get('beforeAt');listCalls.push({filter,before,at});
   if(failNext){failNext=false;return r.fulfill({status:503,json:{error:'unavailable'}});}
   const pool=items.filter(x=>filter!=='featured'||x.featured),index=before?pool.findIndex(x=>x.publicId===before):-1;
   if(before){assert(index>=0);assert.equal(at,pool[index].publishedAt);}else assert.equal(at,null);
   const page=pool.slice(index+1,index+13),last=page.at(-1);const result={items:page,next:index+1+page.length<pool.length?{publicId:last.publicId,publishedAt:last.publishedAt}:null};return r.fulfill({json:boot?{capabilities:{publicRead:true,management:false,remix:false},result}:result});
  });
  await p.goto(root+'gallery.html');const cards=p.locator('#cgGrid .work'),more=p.locator('#cgMore'),prev=p.locator('#cgPrevBatch'),note=p.locator('#cgBatchNote');
  const waitNote=async(batch,count)=>{await note.filter({hasText:'第 '+batch+' 批・顯示 '+count+' 件作品'}).waitFor({state:'visible'});assert.equal(await cards.count(),count);assert.equal(await p.locator('#cgGrid img[loading=lazy][decoding=async]').count(),Math.max(0,count-2));assert.equal(await p.locator('#cgGrid img[loading=eager][decoding=async]').count(),Math.min(2,count));assert.equal(await p.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0);};
  await waitNote(1,12);const firstBatchMs=Date.now()-started;
  let peak=12,visited=12,batch=1,count=12,first=0;
  // Test failure when moving across the batch boundary, not only first-page retry.
  const visitLimit=size===10000?120:size;
  while(visited<visitLimit){
   if(visited===60){
    failNext=true;await more.click();await p.locator('#cgRetry').waitFor({state:'visible'});await waitNote(1,60);assert.equal(await cards.first().locator('h2').textContent(),items[0].title);await p.locator('#cgRetry').click();
   }else await more.click();
   if(count===60){batch++;count=0;first=visited;}
   const added=Math.min(12,size-visited);count+=added;visited+=added;peak=Math.max(peak,count);
   await waitNote(batch,count);
   assert.equal(await cards.first().locator('h2').textContent(),items[first].title);assert.equal(await cards.last().locator('h2').textContent(),items[visited-1].title);
   assert.equal(new Set(await cards.evaluateAll(es=>es.map(e=>e.getAttribute('href')))).size,count);
  }
  assert.equal(await more.isVisible(),size===10000);assert.equal(await prev.isVisible(),true);
  assert.equal(peak,60);assert.equal(listCalls.length,Math.ceil(visitLimit/12)+1);
  await prev.click();await waitNote(batch-1,12);assert.equal(await cards.first().locator('h2').textContent(),items[(batch-2)*60].title);
  await p.locator('#cgFeatured').click();await waitNote(1,12);assert.equal(await prev.isVisible(),false);assert.equal(await cards.nth(1).locator('h2').textContent(),items[7].title);
  assert.equal(await p.locator('canvas,svg').count(),0);assert(!assets.some(a=>/renderer|render-runner|preview-3d|index\.html/.test(a)));
  assert.deepEqual(await p.evaluate(()=>({local:localStorage.length,session:sessionStorage.length})),{local:0,session:0});assert.deepEqual(errors,[]);
  reports.push({size,firstBatchMs,elapsedMs:Date.now()-started,peakCards:peak,listRequests:listCalls.length,imageRequests:imgCalls.length,loadedAll:visited===size,visited,scope:'synthetic route fixture; not hosted throughput'});
  await p.screenshot({path:'gallery-ui-results/'+engine+'-scale-'+size+'.png'});await ctx.close();console.log('PASS '+engine+' GAL-06a '+size+' works, 60-card cap, retry and previous/filter reset');
 }
 await fs.writeFile('gallery-ui-results/'+engine+'-scale-report.json',JSON.stringify(reports,null,2));
}finally{await browser.close();}
