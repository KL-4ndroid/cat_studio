// Private subprocess protocol; never deploy as a public HTTP handler.
import fs from 'node:fs/promises';
import path from 'node:path';
import {createRequire} from 'node:module';
import {validateDesign,sha256,LIMITS} from './cat-gallery-contract.mjs';
import {renderGalleryDesign} from './cat-gallery-render-core.mjs';
import {ROOT,trackedRuntime} from './cat-gallery-render-pin.mjs';
import {browserLaunchDiagnostic,safeRenderDiagnostic} from './cat-gallery-render-diagnostics.mjs';
const require=createRequire(import.meta.url);
const max=LIMITS.designBytes+4*1024*1024;
async function input(){
 const chunks=[];let n=0;
 for await(const chunk of process.stdin){n+=chunk.length;if(n>max)throw Error('input_limit');chunks.push(chunk);}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
const MIME={'.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.html':'text/html','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.woff2':'font/woff2','.woff':'font/woff','.avif':'image/avif'};
let browser,context,stage='input';
try{
 const {design,settings,manifest,exe,playwrightPath,sandbox}=await input();
 const {snapshot}=validateDesign(design);
 if(settings?.renderer!=='catlab-2d-v1'||!['natural','flat'].includes(settings.pigment)||typeof settings.pearls!=='boolean'||typeof sandbox!=='boolean')throw Error('invalid_render');
 stage='manifest';
 async function checked(name){
  if(!trackedRuntime(name)||!Object.hasOwn(manifest,name))throw Error('asset_denied');
  const bytes=await fs.readFile(path.join(ROOT,name));if(sha256(bytes)!==manifest[name])throw Error('asset_changed');return bytes;
 }
 const source=(await checked('index.html')).toString('utf8'),bridge=(await checked('cat-gallery-render-bridge.js')).toString('utf8'),anchor='\ncloudCustomer50();\n})();';
 if(source.split(anchor).length!==2)throw Error('renderer_anchor');
 const html=source.replace(anchor,()=>'\n'+bridge+anchor);
 const {chromium}=require(playwrightPath),origin='http://cat-gallery-render.invalid';
 stage='launch_other';
 browser=await chromium.launch({headless:true,executablePath:exe,chromiumSandbox:sandbox,args:['--disable-background-networking','--disable-sync','--no-first-run']});
 stage='context';
 context=await browser.newContext({viewport:{width:1024,height:768},deviceScaleFactor:1,serviceWorkers:'block',acceptDownloads:false});
 await context.routeWebSocket('**/*',ws=>ws.close());
 const page=await context.newPage(),errors=[];
 page.on('pageerror',()=>errors.push(true));
 await context.route('**/*',async route=>{
  try{
   const req=route.request(),u=new URL(req.url());
   if(u.origin!==origin||req.method()!=='GET')return route.abort();
   if(u.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{error:'isolated'}});
   if(u.pathname==='/')return route.fulfill({contentType:'text/html; charset=utf-8',body:html});
   const name=decodeURIComponent(u.pathname.slice(1)),type=MIME[path.extname(name).toLowerCase()];
   if(!type||!Object.hasOwn(manifest,name))return route.abort();
   return route.fulfill({contentType:type,body:await checked(name)});
  }catch{return route.abort().catch(()=>{});}
 });
 stage='navigation';
 await page.goto(origin+'/?release=mvp',{waitUntil:'domcontentloaded',timeout:20000});
 stage='fixture';
 await page.waitForFunction(()=>!!window.__galleryRenderFixture,{},{timeout:15000});
 stage='render';
 const r=await renderGalleryDesign(page,snapshot,settings);
 if(errors.length){stage='page_error';throw Error('renderer_page_error');}
 // Output one bounded private JSON message. Never emit design, source, or diagnostics.
 process.stdout.write(JSON.stringify({webp:r.webp.toString('base64'),designHash:r.designHash,mediaHash:r.mediaHash}));
}catch(e){console.error('CAT_RENDER_STAGE '+safeRenderDiagnostic(stage==='launch_other'?browserLaunchDiagnostic(e):stage));process.exitCode=1;}
finally{await context?.close().catch(()=>{});await browser?.close().catch(()=>{});}
