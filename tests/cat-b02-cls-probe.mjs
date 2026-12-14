// R07-08/E06/H06 isolated diagnostic, no runtime hooks or external requests.
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const {chromium,webkit}=createRequire(import.meta.url)(process.env.RUNNER_TEMP+'/cat-qa/node_modules/playwright');
const sha=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const root=process.cwd(),out=process.env.CAT_CLS_OUTPUT||'cls-evidence',route='/?release=mvp&brand=b';
await fs.mkdir(out,{recursive:true});
const mime={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2'};
const server=http.createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,'http://127.0.0.1'),a=u.searchParams.get('action');
  if(u.pathname.startsWith('/api/')){
   let data={error:'isolated fixture'},status=503;
   if(u.pathname==='/api/studio'&&a==='calibrated-inspiration'){status=200;data={paletteVersion:null,items:[],hiddenIds:[]}}
   if(u.pathname==='/api/gallery'&&a==='capabilities'){status=200;data={submissions:false,management:false,publicRead:true,largeUpload:false,publish:false}}
   if(u.pathname==='/api/account'&&a==='capabilities'){status=200;data={enabled:true,signup:true,claim:false,private:false,member:false,intake:false,write:false}}
   if(u.pathname==='/api/account'&&a==='session-mode'){status=200;data={mode:'guest'}}
   if(u.pathname==='/api/account'&&['status','refresh','recovery-status'].includes(a)){status=401;data={error:'unauthorized'}}
   res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'});return res.end(JSON.stringify(data));
  }
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end()}
  const file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));
  if(!file.startsWith(root+path.sep)||file.includes('/.git/')){res.writeHead(403);return res.end()}
  const bytes=await fs.readFile(file),ext=path.extname(file);
  res.writeHead(200,{'Content-Type':mime[ext]||'application/octet-stream','Content-Length':bytes.length,'Cache-Control':ext==='.html'?'no-store':'public, max-age=300'});
  res.end(req.method==='HEAD'?undefined:bytes);
 }catch{res.writeHead(404);res.end()}
});
await new Promise(r=>server.listen(8765,'127.0.0.1',r));
const origin='http://127.0.0.1:8765',url=origin+route;
const report={sha,approvalBaseline:'ab56df5c63d1d44d3ade664ccaba109e0761dd80',sourceIndexSHA256:createHash('sha256').update(await fs.readFile('index.html')).digest('hex'),started:new Date().toISOString(),conditions:{cold:'fresh browser context, normal localhost',warm:'same context after prime navigation, static assets cached 300 seconds, HTML no-store',slow:'fresh context, Chromium CDP 150ms latency, 10Mbps down/2Mbps up; localhost API fixtures',measurement:'observer installed before document scripts; no user input before measurement; through load + 3000ms; max CLS session window; no filtering except hadRecentInput per metric',diagnostic:'separate filmstrip samples, not included in benchmark medians',backend:'localhost fixtures only; no real accounts or data'},samples:[],diagnostic:[],visual:[],failures:[]};
const sizes=[[390,844],[1280,900]];
function observer(diagnostic){
 const m=window.__clsProbe={cls:null,lcp:null,lcpElement:null,shifts:[],events:[],frames:[]};
 const node=n=>n?{tag:n.tagName||null,id:n.id||null,cls:typeof n.className==='string'?n.className:null}:null;
 const ev=(type,data)=>m.events.push({ms:performance.now(),type,...data});
 let start=-Infinity,last=-Infinity,sum=0;
 if(PerformanceObserver.supportedEntryTypes.includes('layout-shift')){
  m.cls=0;new PerformanceObserver(list=>{for(const e of list.getEntries()){
   m.shifts.push({ms:e.startTime,value:e.value,hadRecentInput:e.hadRecentInput,sources:(e.sources||[]).map(s=>({node:node(s.node),previous:s.previousRect.toJSON(),current:s.currentRect.toJSON()}))});
   if(e.hadRecentInput)continue;
   if(e.startTime-last>1000||e.startTime-start>5000){start=e.startTime;sum=0}last=e.startTime;sum+=e.value;m.cls=Math.max(m.cls,sum);
  }}).observe({type:'layout-shift',buffered:true});
 }
 if(PerformanceObserver.supportedEntryTypes.includes('largest-contentful-paint'))new PerformanceObserver(list=>{for(const e of list.getEntries()){m.lcp=e.startTime;m.lcpElement=node(e.element)}}).observe({type:'largest-contentful-paint',buffered:true});
 if(!diagnostic)return;
 const selectors=['html','body','.site-header','.brand','main.shell','footer.footer','#catB02Home','#v42Editor'];
 document.addEventListener('DOMContentLoaded',()=>ev('DOMContentLoaded',{}),{once:true});
 window.addEventListener('load',()=>ev('window-load',{}),{once:true});
 document.addEventListener('load',e=>{if(e.target.tagName==='LINK')ev('css-load',{href:e.target.href})},true);
 new MutationObserver(list=>{
  for(const x of list){
   const n=x.target;
   if(x.type==='attributes'&&n.matches?.(selectors.join(',')))ev('attribute',{node:node(n),attr:x.attributeName,old:x.oldValue,value:n.getAttribute(x.attributeName)});
   if(x.type==='childList'){
    const added=[...x.addedNodes].filter(n=>n.nodeType===1&&(n.matches?.(selectors.join(',')+',link[rel=stylesheet],script')||n.id==='catB02Home'));
    if(added.length)ev('insert',{parent:node(n),nodes:added.map(node)});
   }
  }
 }).observe(document,{subtree:true,childList:true,attributes:true,attributeOldValue:true,attributeFilter:['class','hidden','style','media','data-cat-view']});
 let prev='';
 const frame=()=>{
  const state=Object.fromEntries(selectors.map(s=>{const n=document.querySelector(s);if(!n)return[s,null];const r=n.getBoundingClientRect();return[s,{x:r.x,y:r.y,w:r.width,h:r.height,display:getComputedStyle(n).display,cls:node(n).cls}]}));
  const sig=JSON.stringify(state);if(sig!==prev){m.frames.push({ms:performance.now(),state});prev=sig}
  if(performance.now()<15000)requestAnimationFrame(frame);
 };
 requestAnimationFrame(frame);
}
async function sample(browser,engine,w,h,condition,i,diagnostic=false){
 const name=[engine,w+'x'+h,condition,i,diagnostic?'trace':'bench'].join('-');
 const ctx=await browser.newContext({viewport:{width:w,height:h},isMobile:w<761,hasTouch:w<761,deviceScaleFactor:1,reducedMotion:'reduce'});
 const p=await ctx.newPage(),errors=[],requests=[],cache=[],frames=[];let cdp=null,frameWrites=[];
 p.on('pageerror',e=>errors.push(String(e)));p.on('request',r=>requests.push({url:r.url(),method:r.method()}));
 await p.addInitScript(observer,diagnostic);
 try{
  if(engine==='chromium'){
   cdp=await ctx.newCDPSession(p);await cdp.send('Network.enable');
   cdp.on('Network.responseReceived',e=>{if(e.response.fromDiskCache||e.response.fromPrefetchCache)cache.push(e.response.url)});
   cdp.on('Network.requestServedFromCache',e=>cache.push(e.requestId));
   if(condition==='slow')await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:1250000,uploadThroughput:250000,connectionType:'cellular4g'});
   if(diagnostic){
    await fs.mkdir(out+'/'+name,{recursive:true});
    cdp.on('Page.screencastFrame',e=>{const file='frame-'+String(frames.length).padStart(4,'0')+'.jpg';frames.push({file,metadata:e.metadata});frameWrites.push(fs.writeFile(out+'/'+name+'/'+file,Buffer.from(e.data,'base64')));void cdp.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{})});
    await cdp.send('Page.enable');await cdp.send('Page.startScreencast',{format:'jpeg',quality:72,maxWidth:w,maxHeight:h,everyNthFrame:1});
   }
  }
  if(condition==='warm'){await p.goto(url,{waitUntil:'load',timeout:45000});await p.waitForTimeout(1200);cache.length=0;requests.length=0;errors.length=0}
  const started=new Date().toISOString();
  await p.goto(url,{waitUntil:'load',timeout:45000});
  await p.waitForTimeout(3000);
  const data=await p.evaluate(()=>({metrics:window.__clsProbe,resources:performance.getEntriesByType('resource').map(e=>({name:e.name,initiator:e.initiatorType,start:e.startTime,responseEnd:e.responseEnd,transferSize:e.transferSize,encodedBodySize:e.encodedBodySize})),navigation:performance.getEntriesByType('navigation')[0]?.toJSON(),fonts:document.fonts.status,viewport:{width:innerWidth,height:innerHeight},cta:(()=>{const e=document.getElementById('catB02Start'),r=e?.getBoundingClientRect();return r?{x:r.x,y:r.y,w:r.width,h:r.height,bottom:r.bottom}:null})(),overflow:Math.max(0,document.documentElement.scrollWidth-innerWidth),home:!!document.getElementById('catB02Home'),homeMarkup:document.getElementById('catB02Home')?.innerHTML||null,geometry:Object.fromEntries(['.site-header','.brand','main.shell','#catB02Home','.b02-hero','.b02-scene','#catB02Title','#catB02Start','.b02-steps','.b02-photos'].map(q=>{const e=document.querySelector(q),r=e?.getBoundingClientRect();return[q,r?{x:r.x,y:r.y,w:r.width,h:r.height,font:getComputedStyle(e).fontSize}:null]})),photos:[...document.querySelectorAll('#catB02Home img')].map(e=>({src:e.getAttribute('src'),complete:e.complete,naturalWidth:e.naturalWidth})),css:[...document.querySelectorAll('link[rel=stylesheet]')].map(e=>({href:e.href,media:e.media,loaded:!!e.sheet}))}));
  if(diagnostic&&cdp){await cdp.send('Page.stopScreencast');await Promise.all(frameWrites);await fs.writeFile(out+'/'+name+'/index.json',JSON.stringify({frames,timeOrigin:data.navigation?.startTime,started},null,2))}
  const external=requests.filter(r=>!r.url.startsWith(origin+'/')&&!r.url.startsWith('data:')&&!r.url.startsWith('blob:'));
  const valid=!!data.home&&!!data.cta&&errors.length===0&&external.length===0;
  const rec={name,sha,engine,browser:browser.version(),condition,iteration:i,started,ended:new Date().toISOString(),width:w,height:h,valid,invalidReason:valid?null:{errors,external,home:data.home,cta:data.cta},cache,requests,...data,homeMarkupSHA256:data.homeMarkup?createHash('sha256').update(data.homeMarkup).digest('hex'):null};delete rec.homeMarkup;
  if(diagnostic||i===1){
   await p.screenshot({path:out+'/'+name+'-first.png',animations:'disabled'});
   await p.screenshot({path:out+'/'+name+'-full.png',fullPage:true,animations:'disabled'});
  }
  return rec;
 }catch(e){return {name,sha,engine,condition,iteration:i,width:w,height:h,valid:false,invalidReason:String(e.stack||e),errors,requests}}
 finally{await ctx.close()}
}
try{
 const browser=await chromium.launch({headless:true,executablePath:execFileSync('which',['google-chrome'],{encoding:'utf8'}).trim(),args:['--disable-background-networking']});
 try{
  for(const [w,h] of sizes)for(const [condition,count] of [['cold',5],['warm',3],['slow',3]])for(let i=1;i<=count;i++){
   const rec=await sample(browser,'chromium',w,h,condition,i);report.samples.push(rec);console.log(JSON.stringify({name:rec.name,valid:rec.valid,cls:rec.metrics?.cls,lcp:rec.metrics?.lcp,reason:rec.invalidReason}));await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));
  }
  for(const condition of ['cold','slow'])report.diagnostic.push(await sample(browser,'chromium',1280,900,condition,1,true));
 }finally{await browser.close()}
 const wb=await webkit.launch({headless:true});
 try{for(const [w,h] of sizes)report.visual.push(await sample(wb,'webkit',w,h,'cold',1))}
 finally{await wb.close()}
}finally{
 report.ended=new Date().toISOString();
 report.groups=[];
 for(const [w,h] of sizes)for(const condition of ['cold','warm','slow']){
  const all=report.samples.filter(x=>x.width===w&&x.condition===condition),valid=all.filter(x=>x.valid&&Number.isFinite(x.metrics?.cls)&&Number.isFinite(x.metrics?.lcp)),ls=valid.map(x=>x.metrics.lcp).sort((a,b)=>a-b),median=ls.length?(ls[(ls.length-1)>>1]+ls[ls.length>>1])/2:null;
  report.groups.push({w,h,condition,total:all.length,valid:valid.length,clsMax:valid.length?Math.max(...valid.map(x=>x.metrics.cls)):null,lcpMedian:median,absoluteGate:valid.length===all.length&&all.length===(condition==='cold'?5:3)&&valid.every(x=>x.metrics.cls<=.1)&&median<=2500});
 }
 await fs.writeFile(out+'/report.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify({sha,groups:report.groups,diagnostic:report.diagnostic.map(x=>({name:x.name,valid:x.valid,cls:x.metrics?.cls,lcp:x.metrics?.lcp,shifts:x.metrics?.shifts})),visual:report.visual.map(x=>({name:x.name,valid:x.valid,cls:x.metrics?.cls,lcp:x.metrics?.lcp}))}));
 await new Promise(r=>server.close(r));
}
