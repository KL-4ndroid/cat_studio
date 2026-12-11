// B: fetch fixed same-origin editor source once, execute only approved scripts
// offline in an opaque sandbox. Never send owner credentials or management codes.
const assets=['render-v2-material.js','cat-production-check.js','cat-viewport.js','cat-creative.js'];
let documentPromise;
async function source(path,signal){
 try{
  // Use canonical root instead of /index.html (which a static host may redirect).
  const r=await fetch(new URL(path,location.origin+'/'),{credentials:'same-origin',mode:'same-origin',redirect:'follow',cache:'default',signal});
  if(!r.ok||new URL(r.url).origin!==location.origin)throw Error('reference_source_unavailable');
  const text=await r.text();if(!text||text.length>1500000)throw Error('reference_source_invalid');return text;
 }catch(e){throw Error(e.message==='reference_source_invalid'?'reference_source_invalid':'reference_source_unavailable');}
}
async function offlineDocument(signal){
 const [html,...scripts]=await Promise.all([source('/?galleryReference=1',signal),...assets.map(p=>source(p,signal))]);
 if(!html.includes('function galleryManualSnapshotSvg')||!html.includes('cat-gallery-manual-parent'))throw Error('reference_source_invalid');
 // An inert template prevents speculative resource loads while parsing. Extract
 // only the existing editor script; ignore hosting toolbar/injected scripts.
 const tpl=document.createElement('template');
 tpl.innerHTML=html;
 const root=tpl.content;
 const main=[...root.querySelectorAll('script:not([src])')].filter(s=>s.textContent.includes('function galleryManualSnapshotSvg')&&s.textContent.includes('cat-gallery-manual-rendered'));
 if(main.length!==1||scripts.some(s=>/<\/script/i.test(s)||/^\s*</.test(s)))throw Error('reference_source_invalid');
 const editor=main[0].textContent;
 if(/<\/script/i.test(editor))throw Error('reference_source_invalid');
 for(const el of root.querySelectorAll('script,link,meta,base,iframe,object,embed'))el.remove();
 for(const el of root.querySelectorAll('[src],[srcset],[poster]')){el.removeAttribute('src');el.removeAttribute('srcset');el.removeAttribute('poster');}
 // Retain the editor's original DOM and exact rendering JS, not host injections,
 // external CSS or unrelated script requests. Layout is not used for rasterizing SVG.
 const origin=location.origin;
 const csp="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
 const bootstrap="window.addEventListener('error',()=>window.parent.postMessage({type:'cat-gallery-manual-bootstrap-error'}, "+JSON.stringify(origin)+"));";
 return '<!doctype html><html lang="zh-Hant" class="cat-mvp cat-ui-concept1 cat-cozy"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="'+csp+'"><meta name="cat-gallery-manual-parent" content="'+origin+'"><style id="concept1Style"></style><script>'+bootstrap+'<\/script></head><body>'+tpl.innerHTML+scripts.concat(editor).map(s=>'<script>'+s+'<\/script>').join('')+'</body></html>';
}
export function warmManualReference(){
 if(!documentPromise)documentPromise=offlineDocument(AbortSignal.timeout(12000)).catch(e=>{documentPromise=null;throw e;});
 return documentPromise;
}
export async function renderManualReference(snapshot,{signal}={}){
 const html=await warmManualReference();
 if(signal?.aborted)throw Error('preview_cancelled');
 return new Promise((resolve,reject)=>{
  const iframe=document.createElement('iframe'),nonce=crypto.randomUUID();
  iframe.hidden=true;iframe.setAttribute('sandbox','allow-scripts');iframe.referrerPolicy='no-referrer';
  iframe.title='私人原始設計比對';iframe.srcdoc=html;
  let done=false,sent=false;
  const finish=(err,blob)=>{if(done)return;done=true;clearTimeout(timer);window.removeEventListener('message',message);signal?.removeEventListener('abort',abort);iframe.remove();if(err)reject(err);else resolve(blob);};
  const abort=()=>finish(Error('preview_cancelled'));
  const message=e=>{
   if(e.source!==iframe.contentWindow||e.origin!=='null')return;
   if(e.data?.type==='cat-gallery-manual-bootstrap-error'){finish(Error('reference_bootstrap'));return;}
   if(e.data?.type==='cat-gallery-manual-ready'&&!sent){sent=true;iframe.contentWindow.postMessage({type:'cat-gallery-manual-render',nonce,design:snapshot.design,render:snapshot.render},'*');return;}
   if(e.data?.type!=='cat-gallery-manual-rendered'||e.data.nonce!==nonce)return;
   const blob=e.data.blob;
   if(e.data.failed)finish(Error('reference_render'));
   else if(!(blob instanceof Blob)||blob.type!=='image/png'||blob.size<1||blob.size>2000000)finish(Error('invalid_reference'));
   else finish(null,blob);
  };
  const timer=setTimeout(()=>finish(Error('preview_timeout')),20000);
  window.addEventListener('message',message);signal?.addEventListener('abort',abort,{once:true});
  if(signal?.aborted){abort();return;}document.body.append(iframe);
 });
}
