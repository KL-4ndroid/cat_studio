// Local-only candidate workbench. Never expose through a tunnel or Vercel.
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {once} from 'node:events';
import {pathToFileURL} from 'node:url';
import {makeTransactionCandidate,localTransactionRepo} from '../cat-pay-transaction-service.mjs';
import {makeLocalTxSession} from '../cat-pay-tx-local-auth.mjs';
import {localCandidateIdentity,makeTransactionHttp} from '../cat-pay-transaction-http.mjs';
import {syntheticCheckoutSnapshot} from './pay-stage-fixture.mjs';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
import {canonical} from '../cat-gallery-contract.mjs';
const assets=new Map([
 ['/checkout-demo.html','text/html; charset=utf-8'],['/pay-tx.html','text/html; charset=utf-8'],
 ...['cat-checkout-demo.css','cat-pay-mock.css','cat-pay-tx-ui.css'].map(n=>['/'+n,'text/css; charset=utf-8']),
 ...['cat-checkout-stage.js','cat-checkout-demo.js','cat-pay-tx-client.mjs','cat-pay-tx-page.mjs','cat-pay-tx-workbench.mjs','studio-render.js','cat-calibration-renderer.mjs','cat-pay-npr-preview.mjs'].map(n=>['/'+n,'text/javascript; charset=utf-8']),
 ...['cat-ui-concept1.css','cat-gallery-share.css','cat-cozy-craft.css','cat-account-collection.css','cat-clay.css','cat-inspiration-v1.css'].map(n=>['/'+n,'text/css; charset=utf-8']),
 ...['render-v2-material.js','cat-production-check.js','cat-viewport.js','cat-creative.js','cat-calibration-bucket.mjs','cat-inspiration-v1.mjs','cat-gallery-share.mjs','cat-account-collection.mjs','cat-gallery-client.mjs'].map(n=>['/'+n,'text/javascript; charset=utf-8']),
 ...['oat','calico','pink','tuxedo','honey','cocoa'].map(n=>['/assets/cat-b02/'+n+'.webp','image/webp']),
 ...['cat-colors-red-green-gray','cat-colors-yellow-lilac','cat-colors-warm-brown','cat-finished-calico','cat-finished-beige','cat-finished-gray-tabby','cat-lab-clay-paper'].map(n=>['/assets/'+n+'.webp','image/webp']),
 ['/inspiration-assets/manifest.json','application/json; charset=utf-8'],
 ...Array.from({length:19},(_,i)=>['/inspiration-assets/cat-'+String(i+1).padStart(2,'0')+'.png','image/png'])
]);
export async function startTxHarness({repo,identity,secret,paletteVersion,authConfig,port=0}){
 if(typeof identity!=='function'||!repo||!Buffer.isBuffer(secret)||secret.length<32||!/^[0-9a-f-]{36}$/.test(paletteVersion||''))throw Error('invalid_local_setup');
 const policyVersion='synthetic-tx-v1',ctx=await repo.quoteContext({p_policy:policyVersion,p_palette:paletteVersion});
 const snapshot=syntheticCheckoutSnapshot(normalizeGeometry({}));
 if(ctx?.policy?.unit!==800||ctx.policy.home!==80||ctx.policy.manual!==0||ctx.policy.maxQuantity!==5||ctx.trustedPalette?.id!==paletteVersion||canonical(ctx.trustedPalette.geometry)!==canonical(snapshot.design.geometry))throw Error('synthetic_fixture_required');
 const pub=p=>({id:p.id,name:p.name,hex:p.hex.toUpperCase(),enabled:true});const sort=a=>a.map(pub).sort((x,y)=>x.id.localeCompare(y.id));
 if(canonical(sort(ctx.trustedPalette.palette.filter(p=>p.enabled===true)))!==canonical(sort(snapshot.design.palette)))throw Error('synthetic_fixture_required');
 snapshot.txContext={paletteVersion,policyVersion};
 const editorSource=await readFile(new URL('../index.html',import.meta.url),'utf8');
 // Only the editor needs existing inline scripts/styles; hash the exact script bodies.
 const hashes=[...editorSource.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].filter(m=>!(/\bsrc\s*=/i.test(m[1]))).map(m=>"'sha256-"+createHash('sha256').update(m[2].replace(/\r\n?/g,'\n')).digest('base64')+"'");
 if(!hashes.length)throw Error('editor_scripts_required');
 const editorCsp="default-src 'none'; script-src 'self' "+hashes.join(' ')+"; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'";
 const publicQuote={version:paletteVersion,palette:sort(ctx.trustedPalette.palette.filter(p=>p.enabled===true)),geometry:snapshot.design.geometry,txContext:{paletteVersion,policyVersion}};
 const service=makeTransactionCandidate({mode:'candidate',repo,secret});
 let origin,api,auth;
 const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex, nofollow');
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'");
  if(!origin||req.headers.host!==new URL(origin).host){res.statusCode=403;res.end('local only');return;}
  const u=new URL(req.url,origin);
  if(u.pathname==='/api/pay-tx/auth'){if(!auth){res.statusCode=404;res.end('local login unavailable');return;}return auth.handler(req,res);}
  if(u.pathname.startsWith('/api/pay-tx/'))return api(req,res);
  if(req.method!=='GET'){res.statusCode=405;res.end('local only');return;}
  if(u.pathname==='/editor.html'){
   if(u.searchParams.size!==2||u.searchParams.get('checkout-preview')!=='1'||u.searchParams.get('checkout-tx')!=='1'){res.statusCode=404;res.end('local editor entry required');return;}
   res.setHeader('Content-Security-Policy',editorCsp);res.setHeader('Content-Type','text/html; charset=utf-8');res.end(editorSource);return;
  }
  if(u.pathname==='/api/studio'&&u.searchParams.size===1&&u.searchParams.get('action')==='palette'){
   res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(publicQuote));return;
  }
  if(u.pathname==='/'){
   res.setHeader('Content-Type','text/html; charset=utf-8');
   res.end('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CAT LAB 交易候選</title><link rel="stylesheet" href="/cat-checkout-demo.css"><main class="paper"><h1>CAT LAB 交易候選</h1><p>只使用本機獨立資料庫、合成作品與測試帳號。無真實金流。</p><button id="tx-start">開始四步結帳</button><a class="link" id="tx-editor" href="/editor.html?checkout-preview=1&amp;checkout-tx=1">從創作室開始（合成測試）</a><a class="link" href="/pay-tx.html?role=guest">訪客訂單</a><a class="link" href="/pay-tx.html?role=member">會員訂單</a><a class="link" href="/pay-tx.html?role=owner">工作室訂單</a><p id="tx-error" role="alert"></p></main><script src="/tx-fixture.js" defer></script></html>');return;
  }
  if(u.pathname==='/tx-fixture.js'){
   res.setHeader('Content-Type','text/javascript; charset=utf-8');res.end("document.getElementById('tx-start').addEventListener('click',()=>{try{sessionStorage.setItem('cat-checkout-demo-v1',JSON.stringify("+JSON.stringify(snapshot)+"));location.assign('/checkout-demo.html?tx=1');}catch{document.getElementById('tx-error').textContent='無法保存合成作品。';}});");return;
  }
  if(!assets.has(u.pathname)){res.statusCode=404;res.end('not found');return;}
  try{res.setHeader('Content-Type',assets.get(u.pathname));res.end(await readFile(new URL('..'+u.pathname,import.meta.url)));}catch{res.statusCode=404;res.end('not found');}
 });
 server.listen(port,'127.0.0.1');await once(server,'listening');origin='http://127.0.0.1:'+server.address().port;
 auth=authConfig?makeLocalTxSession({...authConfig,identity,service,origin}):null;
 api=makeTransactionHttp({service,identity:auth?auth.authenticate:identity,origin});
 return {local:origin,close:()=>new Promise(resolve=>server.close(resolve))};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(process.env.PAY_DISPOSABLE_DB!=='1'||process.env.PAY_TX_LOCAL!=='1')throw Error('explicit_disposable_candidate_required');
 const url=process.env.PAY_TX_DB_URL,serviceKey=process.env.PAY_TX_DB_SERVICE_KEY,anon=process.env.PAY_TX_DB_ANON_KEY,secret=Buffer.from(process.env.PAY_TX_LOCAL_SECRET||'','hex');
 const repo=localTransactionRepo({url,serviceKey}),identity=localCandidateIdentity({url,anon,serviceKey});
 const h=await startTxHarness({repo,identity,secret,paletteVersion:process.env.PAY_TX_FIXTURE_PALETTE,authConfig:{url,anon},port:8769});console.log('Local synthetic transaction workbench: '+h.local+'/');
}
