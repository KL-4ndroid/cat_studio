// Loopback-only persistent rehearsal. No hosted endpoint and no ECPay credentials.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {pathToFileURL} from 'node:url';
import {makeRehearsalService,localRehearsalRepo} from '../cat-pay-rehearsal.mjs';
import {makeRehearsalHttp} from '../cat-pay-rehearsal-http.mjs';
import {syntheticCheckoutSnapshot} from './pay-stage-fixture.mjs';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
const assets=new Map([
 ['/checkout-demo.html','text/html; charset=utf-8'],['/pay-rehearsal.html','text/html; charset=utf-8'],
 ['/cat-checkout-demo.css','text/css; charset=utf-8'],['/cat-pay-mock.css','text/css; charset=utf-8'],
 ['/cat-checkout-demo.js','text/javascript; charset=utf-8'],['/cat-checkout-stage.js','text/javascript; charset=utf-8'],
 ['/cat-pay-rehearsal-client.mjs','text/javascript; charset=utf-8'],['/cat-pay-rehearsal-ui.mjs','text/javascript; charset=utf-8'],
 ['/assets/cat-b02/calico.webp','image/webp']
]);
export async function startRehearsalHarness({repo,port=0}){
 const snapshot=syntheticCheckoutSnapshot(normalizeGeometry({})),service=makeRehearsalService({repo,mode:'rehearsal'});
 let api,origin;
 const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex, nofollow');
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'");
  if(!origin||req.headers.host!==new URL(origin).host){res.statusCode=403;res.end('local only');return;}
  const u=new URL(req.url,origin);
  if(u.pathname==='/api/pay-rehearsal')return api(req,res);
  if(req.method!=='GET'){res.statusCode=405;res.end('rehearsal only');return;}
  if(u.pathname==='/'){
   res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CAT LAB 持久化演練</title><link rel="stylesheet" href="/cat-checkout-demo.css"><main class="paper"><h1>CAT LAB 持久化演練</h1><p>獨立本機資料庫・只用合成角色、作品與交易，不收款。</p><button id="rehearsal-fixture-start">開始訂製演練</button><a class="link" href="/pay-rehearsal.html">開啟訂單工作區</a><p id="fixture-error" role="alert"></p></main><script src="/rehearsal-fixture.js" defer></script></html>');return;
  }
  if(u.pathname==='/rehearsal-fixture.js'){
   res.setHeader('Content-Type','text/javascript; charset=utf-8');
   res.end("document.getElementById('rehearsal-fixture-start').addEventListener('click',()=>{try{sessionStorage.setItem('cat-checkout-demo-v1',JSON.stringify("+JSON.stringify(snapshot)+"));location.assign('/checkout-demo.html?rehearsal=1');}catch{document.getElementById('fixture-error').textContent='無法保存合成作品。';}});");return;
  }
  if(!assets.has(u.pathname)){res.statusCode=404;res.end('not found');return;}
  try{res.setHeader('Content-Type',assets.get(u.pathname));res.end(await readFile(new URL('..'+u.pathname,import.meta.url)));}catch{res.statusCode=404;res.end('not found');}
 });
 server.listen(port,'127.0.0.1');await once(server,'listening');origin='http://127.0.0.1:'+server.address().port;
 api=makeRehearsalHttp({service,origin});
 return {local:origin,close:()=>new Promise(resolve=>server.close(resolve))};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(process.env.PAY_REHEARSAL_LOCAL!=='1'||process.env.PAY_DISPOSABLE_DB!=='1')throw Error('explicit_disposable_rehearsal_required');
 const repo=localRehearsalRepo({url:process.env.PAY_REHEARSAL_DB_URL,serviceKey:process.env.PAY_REHEARSAL_DB_SERVICE_KEY});
 const h=await startRehearsalHarness({repo,port:8768});console.log('Local synthetic rehearsal: '+h.local+'/');
}
