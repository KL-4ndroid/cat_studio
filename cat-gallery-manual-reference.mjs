// B: read trusted static source in the authenticated parent, then execute offline
// in an opaque-origin frame. Protected Preview never has to authorize child requests.
const assets=['render-v2-material.js','cat-production-check.js','cat-viewport.js','cat-creative.js'];
async function source(path,signal){
 const r=await fetch(new URL(path,location.origin+'/'),{credentials:'same-origin',redirect:'error',cache:'no-store',signal});
 if(!r.ok)throw Error('reference_source_unavailable');
 const text=await r.text();if(!text||text.length>1500000)throw Error('reference_source_invalid');return text;
}
async function offlineDocument(signal){
 const [html,...scripts]=await Promise.all([source('index.html',signal),...assets.map(p=>source(p,signal))]);
 if(!html.includes('function galleryManualSnapshotSvg')||!html.includes('cat-gallery-manual-parent'))throw Error('reference_source_invalid');
 // Parse only fixed same-origin deployment assets, never customer content.
 const doc=new DOMParser().parseFromString(html.replace(/(<img\b[^>]*?)\s+src="[^"]*"/gi,'$1'),'text/html');
 const external=[...doc.querySelectorAll('script[src]')];
 if(external.length!==assets.length)throw Error('reference_source_invalid');
 for(const [i,script] of external.entries()){
  if(new URL(script.getAttribute('src'),location.origin+'/').pathname!=='/'+assets[i]||/<\/script/i.test(scripts[i]))throw Error('reference_source_invalid');
  script.removeAttribute('src');script.textContent=scripts[i];
 }
 for(const link of doc.querySelectorAll('link')){
  if(link.id==='concept1Style'){const style=doc.createElement('style');style.id=link.id;link.replaceWith(style);}else link.remove();
 }
 const marker=doc.createElement('meta');marker.name='cat-gallery-manual-parent';marker.content=location.origin;
 const csp=doc.createElement('meta');csp.httpEquiv='Content-Security-Policy';
 csp.content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; connect-src 'none'; frame-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
 doc.head.prepend(csp,marker);
 return '<!doctype html>'+doc.documentElement.outerHTML;
}
export async function renderManualReference(snapshot,{signal}={}){
 const html=await offlineDocument(AbortSignal.timeout(12000));
 if(signal?.aborted)throw Error('preview_cancelled');
 return new Promise((resolve,reject)=>{
  const iframe=document.createElement('iframe'),nonce=crypto.randomUUID();
  iframe.hidden=true;iframe.setAttribute('sandbox','allow-scripts');iframe.referrerPolicy='no-referrer';
  iframe.title='私人原始設計比對';iframe.srcdoc=html;
  let done=false;
  const finish=(err,blob)=>{if(done)return;done=true;clearTimeout(timer);window.removeEventListener('message',message);signal?.removeEventListener('abort',abort);iframe.remove();if(err)reject(err);else resolve(blob);};
  const abort=()=>finish(Error('preview_cancelled'));
  const message=e=>{
   if(e.source!==iframe.contentWindow||e.origin!=='null'||e.data?.type!=='cat-gallery-manual-rendered'||e.data.nonce!==nonce)return;
   const blob=e.data.blob;
   if(e.data.failed||!(blob instanceof Blob)||blob.type!=='image/png'||blob.size<1||blob.size>2000000)finish(Error('invalid_reference'));
   else finish(null,blob);
  };
  const timer=setTimeout(()=>finish(Error('preview_timeout')),20000);
  window.addEventListener('message',message);signal?.addEventListener('abort',abort,{once:true});
  iframe.addEventListener('load',()=>{if(!done)iframe.contentWindow?.postMessage({type:'cat-gallery-manual-render',nonce,design:snapshot.design,render:snapshot.render},'*');},{once:true});
  if(signal?.aborted){abort();return;}document.body.append(iframe);
 });
}
