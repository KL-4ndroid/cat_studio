// B: ephemeral, opaque-origin renderer, never receives session token or management code.
export function renderManualReference(snapshot,{signal}={}){
 return new Promise((resolve,reject)=>{
  const iframe=document.createElement('iframe'),nonce=crypto.randomUUID();
  iframe.hidden=true;iframe.setAttribute('sandbox','allow-scripts');iframe.referrerPolicy='no-referrer';
  iframe.title='私人原始設計比對';iframe.src='./?release=mvp&galleryManualPreview=1';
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
