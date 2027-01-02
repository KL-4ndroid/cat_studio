// Public, static image gallery. No renderer, raw design, credentials or persistent cache.
import {targetFromImage} from './cat-gallery-remix-client.mjs';
const $=id=>document.getElementById(id),UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const at=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/;
const query=new URLSearchParams(location.search),id=query.get('id'),invalidId=query.has('id')&&(!UUID.test(id||'')||query.getAll('id').length!==1);
// Five keyset pages per visible batch; never keep more than sixty artwork cards mounted.
const PAGE_SIZE=12,PAGES_PER_BATCH=5;
const clayGallery=query.get('look')!=='classic';
const galleryHref=(publicId)=>{
 const params=new URLSearchParams();
 if(publicId)params.set('id',publicId);
 if(!clayGallery)params.set('look','classic');
 return './gallery.html'+(params.size?'?'+params:'');
};
if(clayGallery){
 document.documentElement.classList.add('cat-clay','cat-clay-public');
 const style=document.createElement('link');style.rel='stylesheet';style.href='./cat-clay.css';document.head.append(style);
 const studio='./',bar=document.querySelector('.bar'),nav=bar?.querySelector('nav'),brand=bar?.querySelector('.brand');
 if(brand){
  brand.href=studio;
  brand.replaceChildren(nodeForBrand('CAT LAB'),nodeForBrand('MILU BANBAN'));
 }
 function nodeForBrand(text){const span=document.createElement('span');span.textContent=text;return span;}
 // Account and studio links are ordinary HTML. Optional navigation must
 // never prevent the feed from starting.
 const inspiration=document.querySelector('[data-gallery-inspiration]');
 if(inspiration){
  inspiration.href=studio+'#b02Inspiration';inspiration.className='clay-inspiration-link';
  document.querySelector('footer')?.prepend(inspiration);
 }
 for(const back of document.querySelectorAll('.back'))back.href=galleryHref();
 if(nav){
  const narrow=matchMedia('(max-width:760px)'),menu=document.createElement('details'),summary=document.createElement('summary');
  summary.textContent='選單';menu.append(summary);bar.append(menu);
  const place=()=>{const active=document.activeElement;menu.open=false;if(narrow.matches)menu.append(nav);else menu.before(nav);if(nav.contains(active)&&narrow.matches)summary.focus();else if(nav.contains(active))active.focus();};
  narrow.addEventListener('change',place);place();
  menu.addEventListener('keydown',e=>{if(e.key==='Escape'&&menu.open){e.preventDefault();menu.open=false;summary.focus();}});
  document.addEventListener('pointerdown',e=>{if(menu.open&&!menu.contains(e.target))menu.open=false;});
 }
}

let generation=0,controller=null,filter='all',next=null,busy=false,seen=new Set(),current=null,batchStart=null,backStack=[],pagesInBatch=0,retryMode=null,resumeNeeded=false;
const say=s=>{$('cgStatus').textContent=s;};
const node=(tag,t,cls)=>{const n=document.createElement(tag);if(t!==undefined)n.textContent=t;if(cls)n.className=cls;return n;};
function cursor(v){return v&&UUID.test(v.publicId||'')&&typeof v.publishedAt==='string'&&at.test(v.publishedAt)&&Number.isFinite(Date.parse(v.publishedAt));}
function valid(v,detail=false){
 if(!cursor(v)||typeof v.title!=='string'||[...v.title].length>40||typeof v.displayName!=='string'||[...v.displayName].length>24||typeof v.featured!=='boolean'||typeof v.remixAllowed!=='boolean'||(detail&&(typeof v.story!=='string'||[...v.story].length>500)))return false;
 return typeof v.designImage==='string'&&new RegExp('^/api/gallery\\?action=design-image&id='+v.publicId+'&revision=[1-9][0-9]{0,9}$').test(v.designImage);
}
// Same-origin cookies are needed by protected Vercel Preview; the API still accepts anonymous public GETs. Never attach Studio tokens or management credentials.
async function request(action,params,signal){const q=new URLSearchParams({action,...params});const r=await fetch('/api/gallery?'+q,{cache:'no-store',credentials:'same-origin',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.any([signal,AbortSignal.timeout(8000)])});if(!r.ok)throw Object.assign(Error('unavailable'),{status:r.status});return r.json();}
function clear(){resetImageQueue();batchEnabled=false;document.title='CAT GALLERY｜貓咪故事藝廊';$('cgManage').hidden=true;controller?.abort();controller=new AbortController();generation++;busy=false;next=null;seen=new Set();current=null;batchStart=null;backStack=[];pagesInBatch=0;retryMode=null;$('cgPrevBatch').hidden=true;$('cgBatchNote').textContent='';$('cgGrid').replaceChildren();$('cgImage').removeAttribute('src');$('cgImage').alt='';$('cgImage').hidden=false;$('cgDetail').querySelector('.image-unavailable')?.remove();$('cgDetail').hidden=true;$('cgFeed').hidden=true;$('cgLoading').hidden=true;$('cgMore').hidden=true;$('cgRetry').hidden=true;$('cgReturn').hidden=true;$('cgLink').hidden=true;$('cgLink').value='';$('cgRemixEntry').hidden=true;$('cgRemix').removeAttribute('href');for(const k of ['cgTitle','cgAuthor','cgStory'])$(k).textContent='';return {g:generation,signal:controller.signal};}
// ECO: viewport-driven, at most one batch in flight, at most 4/6 targets.
let batchEnabled=false,imageEpoch=0,imageObserver=null,imageTimer=null,imageController=new AbortController(),imageBusy=false;
const waitingImages=new Map(),imageUrls=new Set();
function resetImageQueue(){
 imageEpoch++;imageController.abort();imageController=new AbortController();
 imageObserver?.disconnect();imageObserver=null;clearTimeout(imageTimer);imageTimer=null;imageBusy=false;waitingImages.clear();
 for(const url of imageUrls)URL.revokeObjectURL(url);imageUrls.clear();
}
function scheduleImages(){
 if(imageBusy||imageTimer!==null||!waitingImages.size)return;
 imageTimer=setTimeout(()=>{imageTimer=null;void flushImages();},24);
}
function observeImage(img,v){
 if(!batchEnabled||!('IntersectionObserver' in window)){img.src=v.designImage;return;}
 img.dataset.galleryTarget=v.publicId+':'+new URL(v.designImage,location.href).searchParams.get('revision');
 img.dataset.gallerySource=v.designImage;
 if(!imageObserver)imageObserver=new IntersectionObserver(entries=>{
  for(const e of entries)if(e.isIntersecting){imageObserver.unobserve(e.target);waitingImages.set(e.target.dataset.galleryTarget,e.target);}
  scheduleImages();
 },{rootMargin:'180px 0px'});
 imageObserver.observe(img);
}
async function flushImages(){
 if(imageBusy||!waitingImages.size)return;
 const epoch=imageEpoch,limit=matchMedia('(max-width:700px)').matches?4:6,signal=imageController.signal;
 const targets=[...waitingImages.entries()].slice(0,limit);
 for(const [key] of targets)waitingImages.delete(key);
 imageBusy=true;
 const active=img=>epoch===imageEpoch&&img.isConnected&&!signal.aborted;
 const fallback=img=>{if(active(img))img.src=img.dataset.gallerySource;};
 try{
  const result=await request('image-batch',{targets:targets.map(([key])=>key).join(',')},signal);
  if(epoch!==imageEpoch)return;
  if(!Array.isArray(result?.items)||result.items.length!==targets.length)throw Error('invalid batch');
  const items=new Map(result.items.map(x=>[x.publicId+':'+x.revision,x]));
  if(items.size!==targets.length||targets.some(([key])=>!items.has(key)))throw Error('invalid batch targets');
  for(const [key,img] of targets){
   if(!active(img))continue;
   const x=items.get(key);
   if(x.status==='not_found'){imageError(img,img.parentElement);continue;}
   if(x.status!=='ok'){fallback(img);continue;}
   try{
    if(x.mime!=='image/webp'||typeof x.data!=='string'||x.data.length>4*Math.ceil(256*1024/3)||x.data.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(x.data))throw Error('invalid image');
    const bytes=Uint8Array.from(atob(x.data),c=>c.charCodeAt(0));
    if(!bytes.length||bytes.length>256*1024)throw Error('invalid bytes');
    const url=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));imageUrls.add(url);img.src=url;
   }catch{fallback(img);}
  }
 }catch(e){
  if(epoch!==imageEpoch||signal.aborted)return;
  // Do not amplify throttled or denied requests into individual image traffic.
  for(const [,img] of targets)if(active(img)){
   if([401,403,404,429].includes(e.status))imageError(img,img.parentElement);else fallback(img);
  }
 }finally{if(epoch===imageEpoch){imageBusy=false;scheduleImages();}}
}
function imageError(img,art){img.hidden=true;art.querySelector('.image-unavailable')?.remove();art.append(node('span','設計圖暫時無法顯示','image-unavailable'));}
function card(v,priority=false,first=false){const a=node('a',undefined,'work');a.href=galleryHref(v.publicId);const art=node('div',undefined,'art'),img=node('img');img.width=1024;img.height=512;img.loading=priority?'eager':'lazy';img.decoding='async';if(first)img.setAttribute('fetchpriority','high');img.alt=v.title+'的雙耳設計圖';img.addEventListener('error',()=>imageError(img,art),{once:true});observeImage(img,v);art.append(img);a.append(art);if(v.featured)a.append(node('span','工作室精選','pick'));a.append(node('h2',v.title),node('p',v.displayName,'author'));return a;}
function buttons(){$('cgAll').setAttribute('aria-pressed',String(filter==='all'));$('cgFeatured').setAttribute('aria-pressed',String(filter==='featured'));$('cgMore').hidden=next===null;$('cgMore').disabled=busy;$('cgMore').textContent=pagesInBatch>=PAGES_PER_BATCH?'看下一批作品':'看更多作品';$('cgPrevBatch').hidden=backStack.length===0;$('cgPrevBatch').disabled=busy;$('cgBatchNote').textContent=seen.size?'第 '+(backStack.length+1)+' 批・顯示 '+seen.size+' 件作品':'';}
async function page(g,signal,mode='append',initial){
 if(busy||mode==='previous'&&!backStack.length||mode==='next'&&!next)return;
 busy=true;buttons();$('cgRetry').hidden=true;retryMode=null;say('正在讀取作品…');
 const replacing=mode!=='append',old=mode==='previous'?backStack.at(-1):next;
 try{
  const v=initial!==undefined?initial:await request('list',{filter,...(old?{beforeAt:old.publishedAt,beforeId:old.publicId}:{})},signal);
  if(g!==generation)return;
  if(!Array.isArray(v.items)||v.items.length>PAGE_SIZE||v.items.some(x=>!valid(x))||new Set(v.items.map(x=>x.publicId)).size!==v.items.length||v.next!==null&&(!cursor(v.next)||v.items.length!==PAGE_SIZE||v.items.at(-1).publicId!==v.next.publicId||v.items.at(-1).publishedAt!==v.next.publishedAt))throw Error('invalid feed');
  if(v.next&&old&&v.next.publicId===old.publicId&&v.next.publishedAt===old.publishedAt)throw Error('invalid cursor');
  // Prepare new nodes before replacing the current view; on failure the old batch remains.
  if(replacing)resetImageQueue();
  const fresh=replacing?new Set():new Set(seen),fragment=document.createDocumentFragment();
  const eagerCount=matchMedia('(max-width:700px)').matches?2:3;
  for(const item of v.items)if(!fresh.has(item.publicId)){const position=fresh.size;fresh.add(item.publicId);fragment.append(card(item,position<eagerCount,position===0));}
  if(fresh.size>PAGE_SIZE*PAGES_PER_BATCH)throw Error('batch overflow');
  if(replacing){
   if(mode==='next'){backStack.push(batchStart);batchStart=old;}
   else{batchStart=backStack.pop();}
   // Revoke old object URLs, cancel old batches, then observe new cards.
   $('cgGrid').replaceChildren(fragment);pagesInBatch=1;
  }else{$('cgGrid').append(fragment);pagesInBatch++;}
  seen=fresh;next=v.next;$('cgLoading').hidden=true;$('cgFeed').hidden=false;
  say(seen.size?'':filter==='featured'?'目前還沒有精選作品。':'目前還沒有公開作品，期待你的創作。');
  if(replacing){$('cgGrid').focus({preventScroll:true});$('cgGrid').scrollIntoView({block:'start',behavior:'auto'});}
 }catch(e){if(g===generation){
  if(e.status===404){clear();say('故事藝廊目前尚未開放。');return;}
  $('cgLoading').hidden=true;retryMode=initial===undefined?mode:null;say(e.status===401||e.status===403?'目前無法連線至藝廊，請重新整理或稍後再試。':'暫時無法讀取作品，請再試一次。');$('cgRetry').hidden=false;
 }}
 finally{if(g===generation){busy=false;buttons();}}
}
async function load(){
 const {g,signal}=clear();say('正在確認藝廊服務…');$('cgIntro').hidden=false;
 if(invalidId){say('這個作品連結無效，請返回故事藝廊。');$('cgReturn').hidden=false;return;}
 $('cgLoading').hidden=!!id;
 try{const boot=await request('bootstrap',id?{id}:{filter},signal);if(g!==generation)return;const c=boot?.capabilities;
  if(typeof c?.publicRead!=='boolean'||typeof c?.management!=='boolean')throw Error('invalid capabilities');
  $('cgManage').hidden=c.management!==true;batchEnabled=c.imageBatch===true;
  if(!c.publicRead){$('cgLoading').hidden=true;say('故事藝廊目前尚未開放。');return;}
  if(!id){if(!boot.result)throw Error('invalid feed');await page(g,signal,'append',boot.result);return;}
  const v=boot.result;if(v===null)throw Object.assign(Error('not_found'),{status:404});if(!valid(v,true)||v.publicId!==id)throw Error('invalid detail');
  current=v;if(c?.remix===true&&v.remixAllowed===true){try{const t=targetFromImage(v.publicId,v.designImage),url=new URL('./',location.href);url.searchParams.set('release','mvp');url.searchParams.set('remix',t.publicId);url.searchParams.set('revision',String(t.revision));$('cgRemix').href=url.href;$('cgRemixEntry').hidden=false;}catch{}}$('cgTitle').textContent=v.title;$('cgAuthor').textContent=v.displayName;$('cgStory').textContent=v.story||'（創作者沒有留下文字故事。）';$('cgTag').hidden=!v.featured;
  const img=$('cgImage');img.setAttribute('fetchpriority','high');img.alt=v.title+'的雙耳設計圖';img.onerror=()=>{if(g===generation)imageError(img,img.parentElement);};img.src=v.designImage;$('cgIntro').hidden=true;$('cgDetail').hidden=false;say('');document.title=v.title+'｜CAT GALLERY';
 }catch(e){if(g!==generation)return;clear();say(e.name==='TimeoutError'?'讀取時間較久，請重新整理，或先看看品牌實體花色靈感。':e.status===404?'這件作品目前未公開或已撤回。':e.status===401||e.status===403?'目前無法連線至藝廊，請重新整理或稍後再試。':'暫時無法讀取藝廊，請再試一次。');$('cgRetry').hidden=e.status===404;$('cgReturn').hidden=e.status!==404;}
}
function choose(f){if(id||f===filter&&$('cgFeed').hidden===false)return;filter=f;void load();}
$('cgAll').onclick=()=>choose('all');$('cgFeatured').onclick=()=>choose('featured');$('cgMore').onclick=()=>{if(next&&!busy&&controller)void page(generation,controller.signal,pagesInBatch>=PAGES_PER_BATCH?'next':'append');};$('cgPrevBatch').onclick=()=>{if(!busy&&controller&&backStack.length)void page(generation,controller.signal,'previous');};$('cgRetry').onclick=()=>{if(busy)return;if(retryMode&&controller)void page(generation,controller.signal,retryMode);else void load();};
$('cgShare').onclick=async()=>{if(!current)return;const g=generation,url=new URL('./gallery.html',location.href);url.searchParams.set('id',current.publicId);try{await navigator.clipboard.writeText(url.href);if(g!==generation)return;say('已複製公開作品連結。');}catch{if(g!==generation)return;$('cgLink').value=url.href;$('cgLink').hidden=false;$('cgLink').focus();$('cgLink').select();say('請複製此公開作品連結。');}};
// Clear public content while hidden as before. Coalesce pageshow + visibilitychange
// into a single fresh bootstrap; never display a withdrawn cached listing.
function suspend(){if(resumeNeeded)return;resumeNeeded=true;clear();say('返回時重新確認作品狀態。');}
function resume(){if(!resumeNeeded||document.visibilityState==='hidden')return;resumeNeeded=false;void load();}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')suspend();else resume();});
window.addEventListener('pagehide',suspend);
window.addEventListener('pageshow',e=>{if(e.persisted)resume();});
if(document.visibilityState==='hidden')suspend();else void load();
