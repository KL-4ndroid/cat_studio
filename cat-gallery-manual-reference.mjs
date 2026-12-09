// The original 2D renderer runs in a one-shot, opaque-origin sandbox, never in
// Studio's credential-bearing DOM. No URL contains the private design or token.
export function renderManualReference(design,render,{signal}={}){
 return new Promise((resolve,reject)=>{
  if(signal?.aborted){reject(Error('cancelled'));return;}
  const frame=document.createElement('iframe'),nonce=crypto.randomUUID();
  let done=false;
  frame.hidden=true;frame.title='私人設計唯讀核對';frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';
  const finish=(error,blob)=>{
   if(done)return;done=true;clearTimeout(timer);window.removeEventListener('message',message);signal?.removeEventListener('abort',abort);frame.remove();error?reject(Error(error)):resolve(blob);
  };
  const abort=()=>finish('cancelled');
  const message=e=>{
   const v=e.data;if(e.source!==frame.contentWindow||e.origin!=='null'||v?.type!=='cat-gallery-manual-reference-result-v1'||v.nonce!==nonce)return;
   if(v.error||!(v.blob instanceof Blob)||v.blob.type!=='image/png'||v.blob.size<1||v.blob.size>2000000){finish('reference unavailable');return;}
   finish(null,v.blob);
  };
  const timer=setTimeout(()=>finish('reference timeout'),25000);
  signal?.addEventListener('abort',abort,{once:true});window.addEventListener('message',message);
  frame.addEventListener('load',()=>{if(!done)frame.contentWindow?.postMessage({type:'cat-gallery-manual-reference-v1',nonce,design,render},'*');},{once:true});
  frame.src=new URL('./index.html?release=mvp&gallery-review=1',location.href).href;document.body.append(frame);
 });
}
