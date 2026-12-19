// Read-only, opaque-origin snapshot renderer. No credentials or persistent media.
export function mountOrderPreview(host,packet,signal){
 const status=document.createElement('p');status.textContent='雙耳預覽載入中';host.append(status);
 const r=packet.render;
 if(r?.renderer!=='catlab-2d-v1'||!['natural','flat'].includes(r.pigment)||typeof r.pearls!=='boolean'){status.textContent='原始預覽不可用，請核對設計資料。';return;}
 const frame=document.createElement('iframe');frame.hidden=true;frame.setAttribute('sandbox','allow-scripts');frame.referrerPolicy='no-referrer';frame.title='隔離設計渲染器';
 const nonce=crypto.randomUUID();let url,timer,done=false;
 function stop(){clearTimeout(timer);window.removeEventListener('message',receive);frame.remove();}
 function fail(){if(done)return;done=true;stop();status.textContent='原始預覽不可用，請核對設計資料。';}
 function receive(e){if(done||signal.aborted||e.source!==frame.contentWindow||e.origin!=='null'||e.data?.type!=='cat-gallery-manual-rendered'||e.data.nonce!==nonce)return;
 const b=e.data.blob;if(!(b instanceof Blob)||b.type!=='image/png'||b.size<1||b.size>2000000){fail();return;}
 done=true;stop();url=URL.createObjectURL(b);const img=document.createElement('img');img.alt='原始設計雙耳預覽';img.style.maxWidth='100%';img.src=url;img.onerror=()=>{img.remove();status.textContent='原始預覽不可用，請核對設計資料。';};status.textContent='左耳／右耳 · 僅供設計核對';host.append(img);
 }
 if(signal.aborted)return;
 signal.addEventListener('abort',()=>{done=true;stop();if(url)URL.revokeObjectURL(url);host.replaceChildren();},{once:true});
 window.addEventListener('message',receive);frame.addEventListener('load',()=>{if(!done&&!signal.aborted)frame.contentWindow.postMessage({type:'cat-gallery-manual-render',nonce,design:packet.design,render:r},'*');},{once:true});
 timer=setTimeout(fail,15000);frame.src='/index.html?release=mvp&galleryManualPreview=1';host.append(frame);
}
