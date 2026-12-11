// Isolated visual evidence only: same-engine official inspiration recipes, no production requests.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import sharp from 'sharp';
import {inspirationCatalog} from '../cat-inspiration-v1.mjs';
import {sha256} from '../cat-gallery-contract.mjs';
const {chromium,webkit}=createRequire(import.meta.url)(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const engine=process.env.CAT_BROWSER||'chromium',root='http://127.0.0.1:8765',dir='gallery-render-results/'+engine,out='gallery-ui-results';
const report=JSON.parse(await fs.readFile(dir+'/report.json','utf8'));
assert.equal(report.engine,engine);assert.equal(report.fixtureOnly,true);assert.equal(report.count,19);
assert.equal(report.rendererSourceSha,sha256(await fs.readFile('index.html','utf8')));
const choices=['01','02','03','05','11','19'];
const artworks=new Map(),items=[];
for(const [i,id] of choices.entries()){
 const recipe=inspirationCatalog.find(r=>r.id===id),bytes=await fs.readFile(dir+'/'+id+'.webp');
 const entry=report.report.find(r=>r.id===id),meta=await sharp(bytes).metadata();
 assert(recipe&&entry&&entry.bytes===bytes.length&&entry.mae<6);
 assert.equal(meta.format,'webp');assert.equal(meta.width,1024);assert.equal(meta.height,512);
 const publicId='e81c0231-156a-4b29-baa2-'+String(200000000000+i);
 artworks.set(publicId,bytes);
 items.push({publicId,title:recipe.name,displayName:'工作室測試花色',featured:i===0,publishedAt:'2026-01-02T03:04:05.123456+00:00',designImage:'/api/gallery?action=design-image&id='+publicId+'&revision=1',remixAllowed:false});
}
assert.equal(new Set([...artworks.values()].map(b=>sha256(b))).size,choices.length);
const browser=await(engine==='webkit'?webkit:chromium).launch(engine==='webkit'?{headless:true}:{headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim()});
const results=[];
await fs.mkdir(out,{recursive:true});
try{
 for(const [width,height] of [[320,568],[375,667],[390,844],[430,932],[568,320],[844,390],[768,1024],[1024,768],[1280,900]]){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:width<700,hasTouch:width<900,deviceScaleFactor:1,reducedMotion:'reduce',serviceWorkers:'block'}),page=await ctx.newPage(),errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
   await page.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    requests.push({method:req.method(),path:u.pathname,origin:u.origin});
    if(u.origin!==root||req.method()!=='GET')return route.abort();
    if(u.pathname!=='/api/gallery')return u.pathname.startsWith('/api/')?route.abort():route.continue();
    const actual=u.searchParams.get('action'),id=u.searchParams.get('id'),boot=actual==='bootstrap',action=boot?(id?'detail':'list'):actual;const result=v=>route.fulfill({json:boot?{capabilities:{publicRead:true,management:false,remix:false},result:v}:v});
    if(action==='capabilities')return route.fulfill({json:{publicRead:true,management:false}});
    if(action==='list')return result({items,next:null});
    if(action==='detail'){const item=items.find(x=>x.publicId===id);if(!item)return route.fulfill({status:404});return result({...item,story:'這是工作室用來檢查藝廊版型的花色範例。\n從原始 CAT LAB 設計渲染，並非顧客公開作品。'});}
    if(action==='design-image'&&artworks.has(id)&&u.searchParams.get('revision')==='1')return route.fulfill({body:artworks.get(id),contentType:'image/webp'});
    return route.fulfill({status:404});
   });
   await page.goto(root+'/gallery.html');await page.locator('#cgGrid .work').last().waitFor({state:'visible'});
   const cards=page.locator('#cgGrid .work');assert.equal(await cards.count(),choices.length);
   for(let i=0;i<choices.length;i++){const card=cards.nth(i),img=card.locator('img');await img.scrollIntoViewIfNeeded();await img.evaluate(e=>e.decode());assert.equal(await img.evaluate(e=>e.naturalWidth),1024);assert.equal(await img.evaluate(e=>e.naturalHeight),512);assert.equal(await card.locator('h2').textContent(),items[i].title);}
   await page.evaluate(()=>scrollTo(0,0));
   const metrics=await page.evaluate(()=>({overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),columns:getComputedStyle(document.getElementById('cgGrid')).gridTemplateColumns.split(' ').length,art:[...document.querySelectorAll('#cgGrid .work .art')].map(e=>{const r=e.getBoundingClientRect();return {width:r.width,height:r.height,fit:getComputedStyle(e.querySelector('img')).objectFit};})}));
   assert.equal(metrics.overflow,0);assert.equal(metrics.columns,width<=700?2:3);assert(metrics.art.every(a=>Math.abs(a.width/a.height-2)<.025&&a.fit==='contain'));
   await page.screenshot({path:out+'/'+engine+'-'+width+'x'+height+'-artwork-feed.png',fullPage:true});
   await cards.first().click();await page.locator('#cgDetail').waitFor({state:'visible'});await page.locator('#cgImage').evaluate(e=>e.decode());
   assert.equal(await page.locator('#cgTitle').textContent(),items[0].title);assert.equal(await page.locator('#cgImage').evaluate(e=>e.naturalWidth),1024);
   assert.equal(await page.evaluate(()=>Math.max(0,document.documentElement.scrollWidth-innerWidth)),0);
   assert.equal(await page.locator('#cgManage').isVisible(),false);
   assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);
   await page.screenshot({path:out+'/'+engine+'-'+width+'x'+height+'-artwork-detail.png',fullPage:true});
   assert.deepEqual(errors,[]);assert(requests.every(r=>r.method==='GET'&&r.origin===root));assert(!requests.some(r=>/cat-preview-3d|cat-gallery-render|cat6-preview\.glb/.test(r.path)));
   results.push({width,height,status:'pass',metrics});console.log('PASS COZY-06b '+engine+' '+width+'x'+height+' original artwork cards/detail, GET only, no storage/renderer');
  }finally{await ctx.close();}
 }
}finally{await browser.close();await fs.writeFile(out+'/'+engine+'-artwork-report.json',JSON.stringify({engine,fixtureOnly:true,physicalDevice:false,rendererSourceSha:report.rendererSourceSha,recipes:choices,results},null,2));}
