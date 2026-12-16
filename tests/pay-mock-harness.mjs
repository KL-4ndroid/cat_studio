// Standalone no-key, no-database, loopback-only mock workspace.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {pathToFileURL} from 'node:url';
import {syntheticCheckoutSnapshot} from './pay-stage-fixture.mjs';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
const assets=new Map([
 ['/checkout-demo.html','text/html; charset=utf-8'],['/pay-mock.html','text/html; charset=utf-8'],
 ['/cat-checkout-demo.css','text/css; charset=utf-8'],['/cat-pay-mock.css','text/css; charset=utf-8'],
 ['/cat-checkout-demo.js','text/javascript; charset=utf-8'],['/cat-checkout-stage.js','text/javascript; charset=utf-8'],
 ['/cat-pay-mock.mjs','text/javascript; charset=utf-8'],['/cat-pay-mock-store.mjs','text/javascript; charset=utf-8'],['/cat-pay-mock-ui.mjs','text/javascript; charset=utf-8'],
 ['/assets/cat-b02/calico.webp','image/webp']
]);
export async function startMockHarness(port=0){
 const snapshot=syntheticCheckoutSnapshot(normalizeGeometry({}));
 const server=createServer(async(req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1');
  res.setHeader('Cache-Control','private, no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex,nofollow');
  // Deny all connections and form submissions, even if somebody changes the query string.
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'");
  if(req.method!=='GET'){res.statusCode=405;res.end('mock only');return;}
  if(u.pathname==='/'||u.pathname==='/mock-fixture.html'){
   res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CAT LAB 無金鑰模擬</title><link rel="stylesheet" href="/cat-checkout-demo.css"><main class="paper"><h1>CAT LAB 無金鑰模擬</h1><p>合成作品・沒有真實金流、資料庫或個資。</p><button id="mock-fixture-start">開始測試訂製</button><a class="link" href="/pay-mock.html">查看模擬工作室</a><p id="mock-fixture-error" role="alert"></p></main><script src="/mock-fixture.js" defer></script></html>');return;
  }
  if(u.pathname==='/mock-fixture.js'){
   res.setHeader('Content-Type','text/javascript; charset=utf-8');res.end("document.getElementById('mock-fixture-start').addEventListener('click',()=>{try{sessionStorage.setItem('cat-checkout-demo-v1',JSON.stringify("+JSON.stringify(snapshot)+"));location.assign('/checkout-demo.html?mock=1');}catch{document.getElementById('mock-fixture-error').textContent='無法保存合成作品。';}});");return;
  }
  if(!assets.has(u.pathname)){res.statusCode=404;res.end('not found');return;}
  try{res.setHeader('Content-Type',assets.get(u.pathname));res.end(await readFile(new URL('..'+u.pathname,import.meta.url)));}catch{res.statusCode=404;res.end('not found');}
 });
 server.listen(port,'127.0.0.1');await once(server,'listening');
 return {local:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(resolve=>server.close(resolve))};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){const h=await startMockHarness(8767);console.log('No-key local mock: '+h.local+'/ (no network gateway or DB)');}
