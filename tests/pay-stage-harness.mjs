// Disposable local test runner, NOT a hosted API deployment.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {makeStageCheckout} from '../cat-pay-stage-service.mjs';
import {makeStageHttp} from '../cat-pay-stage-http.mjs';
import {localStageRepository} from '../cat-pay-stage-repository.mjs';
import {pathToFileURL} from 'node:url';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
import {syntheticCheckoutSnapshot} from './pay-stage-fixture.mjs';
const assets=new Map([
 ['/checkout-demo.html','text/html; charset=utf-8'],
 ['/cat-checkout-demo.css','text/css; charset=utf-8'],
 ['/cat-checkout-demo.js','text/javascript; charset=utf-8'],
 ['/cat-checkout-stage.js','text/javascript; charset=utf-8'],
 ['/assets/cat-b02/calico.webp','image/webp'],
 ['/pay-mock.html','text/html; charset=utf-8'],
 ['/cat-pay-mock.css','text/css; charset=utf-8'],
 ['/cat-pay-mock.mjs','text/javascript; charset=utf-8'],
 ['/cat-pay-mock-store.mjs','text/javascript; charset=utf-8'],
 ['/cat-pay-mock-ui.mjs','text/javascript; charset=utf-8']
]);
export async function startStageHarness({repo,config,port=0,browserOrigin=null}){
 if(config.mode!=='stage')throw Error('stage_only');
 const service=makeStageCheckout({repo,config});
 let api;
 const server=createServer(async(req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1');
  if(u.pathname==='/api/checkout')return api(req,res);
  res.setHeader('Cache-Control','private, no-store');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex, nofollow');res.setHeader('Referrer-Policy','no-referrer');
  // Synthetic design only, no imported customer data or credentials.
  if(req.method==='GET'&&u.pathname==='/stage-fixture.html'){
   res.setHeader('Content-Type','text/html; charset=utf-8');res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; base-uri 'none'; frame-ancestors 'none'");
   res.end('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CAT LAB 隔離測試</title><link rel="stylesheet" href="/cat-checkout-demo.css"><main class="paper"><h1>CAT LAB 綠界測試專用入口</h1><p>只使用合成作品與測試資料。尚未正式收款。</p><button id="stage-fixture-start">開始測試訂製</button><p id="stage-fixture-error" role="alert"></p></main><script src="/stage-fixture.js" defer></script></html>');return;
  }
  if(req.method==='GET'&&u.pathname==='/stage-fixture.js'){
   res.setHeader('Content-Type','text/javascript; charset=utf-8');
   res.end("document.getElementById('stage-fixture-start').addEventListener('click',()=>{try{sessionStorage.setItem('cat-checkout-demo-v1',JSON.stringify("+JSON.stringify(syntheticCheckoutSnapshot(normalizeGeometry({})))+"));location.assign('/checkout-demo.html?stage=1');}catch{document.getElementById('stage-fixture-error').textContent='無法保存測試作品。';}});");return;
  }
  if(req.method!=='GET'||!assets.has(u.pathname)){res.statusCode=404;res.end('not found');return;}
  try{res.setHeader('Content-Type',assets.get(u.pathname));res.end(await readFile(new URL('..'+u.pathname,import.meta.url)));}
  catch{res.statusCode=404;res.end('not found');}
 });
 server.listen(port,'127.0.0.1');await once(server,'listening');
 const local='http://127.0.0.1:'+server.address().port;
 const origin=browserOrigin||local;
 api=makeStageHttp({service,origin,allowLoopback:!browserOrigin});
 return {server,local,service,close:()=>new Promise(resolve=>server.close(resolve))};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 // A public HTTPS endpoint requires an independently approved and configured reverse proxy.
 // No tunnel is created by this script; never bind to a public interface.
 if(process.env.PAY_STAGE_LOCAL_RUN!=='1'||process.env.PAY_DISPOSABLE_DB!=='1')throw Error('explicit_disposable_stage_required');
 const origin=process.env.PAY_STAGE_PUBLIC_ORIGIN;
 const parsed=new URL(origin);if(parsed.protocol!=='https:'||parsed.origin!==origin)throw Error('public_https_origin_required');
 const repo=localStageRepository({url:process.env.PAY_STAGE_DB_URL,serviceKey:process.env.PAY_STAGE_DB_SERVICE_KEY});
 // Published ECPay test merchant only; never use actual merchant credentials here.
 const config={mode:'stage',merchantId:'3002607',hashKey:'pwFHCqoQZGmho4w6',hashIV:'EkRm7iFT261dpevs',origin};
 const h=await startStageHarness({repo,config,port:8766,browserOrigin:origin});
 console.log('Local stage harness bound to '+h.local+'; no public tunnel created.');
}
