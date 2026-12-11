// ACC-04/05: progressive enhancement, no persistent account credentials,
// no automatic legacy upload or public image generation.
import {captureManualImage,digest,bindGalleryTextLimit} from './cat-gallery-client.mjs';
import {mountVaultUI} from './cat-vault-ui.mjs';
const $=id=>document.getElementById(id);
const messages={unauthorized:'登入已失效，請重新登入。',request_conflict:'登入狀態或保存請求已變更，請重新確認。',stale_revision:'另一個裝置已更新作品。請先查看最新版本，避免覆蓋。',collection_full:'帳號收藏已達 30 份上限。',design_too_large:'設計超過雲端容量上限，請下載 JSON 保留。',invalid_submission:'設計格式或外觀設定不符合雲端規格。',invalid_fields:'資料格式不符。',rate_limited:'操作太頻繁，請稍後再試。',not_found:'無法開啟這份作品。',account_unavailable:'會員服務暫時無法使用。',network_error:'連線中斷，尚未確認雲端結果。'};
const error=e=>messages[e?.code]||messages.network_error;
function node(tag,text,cls){const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;}
function button(text,fn){const b=node('button',text,'quiet-btn');b.type='button';b.addEventListener('click',fn);return b;}
function link(text){const a=node('a',text,'quiet-btn');a.href='./account.html';return a;}
async function request(action,body={},context=null){
 let r;try{r=await fetch('./api/account?action='+encodeURIComponent(action),{...(action==='capabilities'?{method:'GET',credentials:'omit'}:{method:'POST',headers:{'Content-Type':'application/json',...(context?{'x-cat-account-context':context}:{})},body:JSON.stringify(body),credentials:'same-origin'}),cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)})}catch{throw Object.assign(Error('network_error'),{code:'network_error'})}
 let v;try{v=await r.json()}catch{throw Object.assign(Error('account_unavailable'),{code:'account_unavailable'})}
 if(!r.ok)throw Object.assign(Error('request failed'),{code:v?.error||'account_unavailable'});
 return v;
}
const marker=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const conflict=()=>Object.assign(Error('request_conflict'),{code:'request_conflict'});
const JOURNAL='cat-account-unconfirmed-v1';
async function retryKey(context,action,body){return digest(new TextEncoder().encode(JSON.stringify([context,action,body])));}
function readJournal(){try{const v=JSON.parse(sessionStorage.getItem(JOURNAL)||'null');return /^[a-f0-9]{64}$/.test(v?.key||'')&&/^[0-9a-f-]{36}$/.test(v?.requestId||'')?v:null;}catch{return null;}}
function storeJournal(v){try{if(v)sessionStorage.setItem(JOURNAL,JSON.stringify(v));else sessionStorage.removeItem(JOURNAL);}catch{}}
async function requestIdFor(context,action,body,confirm){
 const key=await retryKey(context,action,body),prior=readJournal();
 if(prior?.key===key)return prior.requestId;
 if(prior&&!await confirm('上次雲端結果尚未確認','先到帳號收藏檢查是否已建立作品。若仍要建立不同的作品，請確認繼續。','繼續這次操作'))throw conflict();
 const requestId=crypto.randomUUID();storeJournal({key,requestId});return requestId;
}
async function settleJournal(context,action,body,requestId){
 const key=await retryKey(context,action,body);if(readJournal()?.key===key&&readJournal()?.requestId===requestId)storeJournal(null);
}
export function localImportSnapshot(d){
 if(d?.remixMeta)throw Object.assign(Error('invalid_submission'),{code:'invalid_submission'});
 const {format,version,revision,same,left,right,geometry,palette}=d;
 return {design:structuredClone({format,version,revision,same,left,right,geometry,palette}),name:String(d.title||d.left?.name||'我的貓咪').trim().slice(0,40)||'我的貓咪',render:{renderer:'catlab-2d-v1',pigment:'natural',pearls:true}};
}
// Stable per-snapshot request id. The existing SQL ledger scopes it to the
// verified owner and checks the canonical input hash on every replay.
export async function localImportRequestId(snapshot){
 const h=await digest(new TextEncoder().encode(JSON.stringify(['cat-local-import-v1',snapshot])));
 return h.slice(0,8)+'-'+h.slice(8,12)+'-4'+h.slice(13,16)+'-8'+h.slice(17,20)+'-'+h.slice(20,32);
}
// Match the server's strict canonical input hash; only hashes leave the device
// during receipt lookup, not the local designs themselves.
function canonicalLocal(v){if(Array.isArray(v))return '['+v.map(canonicalLocal).join(',')+']';if(v!==null&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonicalLocal(v[k])).join(',')+'}';return JSON.stringify(v);}
export async function localImportHash(snap){const designHash=await digest(new TextEncoder().encode(canonicalLocal(snap.design)));return digest(new TextEncoder().encode(canonicalLocal({operation:'import',item:null,expected:null,name:snap.name,designHash,render:snap.render})));}
export async function mountAccountCollection(opts){
 const caps=await request('capabilities');if(caps?.private!==true||caps.enabled!==true)return null;
 let context=null,epoch=0,busy=false,selected=null,previewUrl=null,pending=null,active=null,cursor=null,loaded=0,authChecked=false,canvasRevision=0,canvasAccount=null;
 const panel=node('section',null,'cat-account-collection');panel.setAttribute('aria-label','帳號收藏');
 const title=node('h3','帳號收藏（跨裝置）'),notice=node('p','正在確認登入狀態…');notice.setAttribute('role','status');
 const access=link('會員登入／帳號管理'),refresh=button('重新整理',()=>refreshAccount(true)),list=node('div',null,'cat-account-list');
 const more=button('載入更多',()=>withBusy(()=>loadPage(false)));more.hidden=true;
 const detail=node('section',null,'cat-account-detail');detail.hidden=true;
 const detailTitle=node('h4'),preview=node('img');preview.alt='私人作品雙耳預覽';preview.hidden=true;
 const dl=button('下載設計檔',()=>withBusy(async()=>{await verifyCurrent();if(selected)opts.download(selected)}));
 const open=button('開啟本機副本',()=>withBusy(async()=>{const c=await verifyCurrent(),g=epoch;if(selected){const current=selected;await opts.openLocalCopy(current,()=>verifySame(c,g));}}));
 const edit=button('繼續編輯原收藏',()=>withBusy(async()=>{if(!selected||caps.write===false)return;const c=await verifyCurrent(),g=epoch,current=selected;if(await opts.openLocalCopy(current,()=>verifySame(c,g),true)){if(c===context){active={itemId:current.itemId,seq:current.seq};canvasAccount=c;}}}));edit.hidden=caps.write===false;
 detail.append(detailTitle,preview,dl,edit,open,button('關閉預覽',closeDetail));
 const management=node('section',null,'cat-account-detail');management.hidden=true;
 const empty=node('section',null,'cat-cloud-empty');empty.hidden=true;const emptyHint=node('p');empty.append(node('h4','這裡還沒有貓咪'),emptyHint,button('查看裝置收藏',()=>{selectCollection('device',true);deviceTab.focus();}));
 const claimLink=link('使用藝廊管理碼加入作品');claimLink.hidden=true;const accountTools=node('div',null,'cat-collection-tools');accountTools.append(access,claimLink,refresh);panel.append(title,notice,empty,list,more,detail,management,accountTools);const localTitle=node('h3','此裝置收藏（僅此瀏覽器）'),localPanel=node('section',null,'cat-device-collection');localPanel.id='catDeviceCollection';localPanel.setAttribute('aria-labelledby','catDeviceTitle');localTitle.id='catDeviceTitle';panel.id='catCloudCollection';
 const switcher=node('div',null,'cat-collection-switch');switcher.setAttribute('role','group');switcher.setAttribute('aria-label','收藏位置');
 let activeCollection='account',explicitCollection=false;
 const accountTab=button('帳號收藏',()=>selectCollection('account',true)),deviceTab=button('裝置收藏',()=>selectCollection('device',true));accountTab.id='catCloudTab';deviceTab.id='catDeviceTab';accountTab.setAttribute('aria-controls',panel.id);deviceTab.setAttribute('aria-controls',localPanel.id);switcher.append(accountTab,deviceTab);
 const selectCollection=(which,explicit=false)=>{if(explicit)explicitCollection=true;activeCollection=which;accountTab.setAttribute('aria-pressed',String(which==='account'));deviceTab.setAttribute('aria-pressed',String(which==='device'));panel.hidden=which!=='account';localPanel.hidden=which!=='device';if(which==='device'){clearDetail();clearThumbs();}else observeThumbs();};
 opts.localGrid.before(switcher,panel,localPanel);localPanel.append(localTitle);
 const deviceCount=$('c1GalleryCount');if(deviceCount)localPanel.append(deviceCount);const localNotice=node('p','作品只留在此裝置，除非你選擇加入帳號。','cat-device-notice');localNotice.setAttribute('role','status');localPanel.append(localNotice,opts.localGrid);const localAccess=link('會員登入');localPanel.append(localAccess);const imports=new Map();
 accountTab.setAttribute('aria-pressed','true');deviceTab.setAttribute('aria-pressed','false');localPanel.hidden=true;
 const top=link('會員登入／帳號管理');top.id='catAccountEntry';$('catGalleryPublicLink')?.before(top);const nav=$('catAccountNav');if(nav)nav.hidden=false;
 const saveNotice=node('p','','cat-account-save-status');saveNotice.setAttribute('role','status');$('v42SaveFinal').parentElement.after(saveNotice);
 const quickNotice=node('p','','cat-account-save-status');quickNotice.setAttribute('role','status');$('v42SaveQuick').parentElement.after(quickNotice);
 const say=s=>{notice.textContent=s;};const localSay=s=>{localNotice.textContent=s;};
 const saveSay=s=>{saveNotice.textContent=s;quickNotice.textContent=s;};
 const vault=caps.vault===true?mountVaultUI({request,identity:()=>authChecked&&context,writeEnabled:caps.vaultWrite===true,claim:async code=>{
  const c=await verifyCurrent(),g=epoch;const v=await request('vault-claim',{code},c);await verifySame(c,g);await loadPage(true);localSay('已將私人雲端作品加入帳號。');return v;
 },openCopy:opts.openLocalCopy,onChange:(snap,v)=>{if(snap&&v?.itemId)imports.set(JSON.stringify(snap),v.itemId);refreshDeviceCards();}}):null;
 if(vault){const find=button('使用保管碼找回貓咪',()=>vault.openFind(find));accountTools.append(find);const findLocal=button('使用保管碼找回貓咪',()=>vault.openFind(findLocal));localPanel.append(findLocal);}
 let detailTrigger=null;function closeDetail(){clearDetail();if(detailTrigger?.isConnected)detailTrigger.focus();detailTrigger=null;}
 function clearDetail(){management.replaceChildren();management.hidden=true;selected=null;detail.hidden=true;preview.hidden=true;preview.removeAttribute('src');detailTitle.textContent='';if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;}
 // Read only visible cards, at most one private preview request at a time.
 // Never persist design pixels, raw account snapshots or blob URLs.
 const thumbs=new Map(),thumbUrls=new Map(),thumbQueue=new Set();let thumbObserver=null,thumbGeneration=0,thumbRunning=false;
 function clearThumbs(){thumbGeneration++;thumbObserver?.disconnect();thumbQueue.clear();for(const [el,url] of thumbUrls){const img=el.querySelector('img');img?.removeAttribute('src');if(img)img.hidden=true;URL.revokeObjectURL(url);}thumbUrls.clear();}
 function observeThumbs(){
  if(typeof IntersectionObserver!=='function'||!context||!authChecked||opts.collection.hidden||activeCollection!=='account'||document.visibilityState==='hidden')return;
  thumbObserver??=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting&&!thumbUrls.has(entry.target)){thumbQueue.add(entry.target);thumbObserver.unobserve(entry.target);}}void drainThumbs();},{rootMargin:'0px',threshold:.15});
  for(const el of thumbs.keys())if(!thumbUrls.has(el))thumbObserver.observe(el);
 }
 async function drainThumbs(){
  if(thumbRunning)return;thumbRunning=true;
  try{while(thumbQueue.size){const el=thumbQueue.values().next().value;thumbQueue.delete(el);const item=thumbs.get(el),c=context,g=epoch,t=thumbGeneration;
   const current=()=>c&&g===epoch&&t===thumbGeneration&&c===context&&authChecked&&activeCollection==='account'&&!opts.collection.hidden&&document.visibilityState!=='hidden'&&el.isConnected&&thumbs.has(el);
   if(!item||!current())continue;
   try{const d=await request(item.publicId?'snapshot-member':'detail-private',item.publicId?{publicId:item.publicId,expected:item.seq}:{itemId:item.itemId},c);
    if(!current())continue;await verifySame(c,g);if(!current())continue;
    const svg=opts.renderSnapshot(d.design,d.render);if(!current())continue;
    const img=el.querySelector('img'),url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));thumbUrls.set(el,url);img.src=url;img.hidden=false;
   }catch{ /* preview optional; full owner-verified detail remains available */ }
  }}finally{thumbRunning=false;}
 }
 function clearList(){clearDetail();clearThumbs();thumbs.clear();list.replaceChildren();cursor=null;loaded=0;more.hidden=true;empty.hidden=true;}
 function resetContext(){vault?.clear();claimLink.hidden=true;epoch++;context=null;pending=null;active=null;authChecked=false;clearList();imports.clear();refreshDeviceCards();saveSay('');}
 async function withBusy(fn){if(busy)return;busy=true;try{await fn()}catch(e){if(e?.code==='unauthorized'||e?.code==='request_conflict')resetContext();say(error(e));if(activeCollection==='device')localSay(error(e));}finally{busy=false;}}
 async function probe(){
  const v=await request('session-mode');
  if(v.mode==='guest')return null;
  if(v.mode==='member'&&marker(v.context))return v.context;
  if(v.mode==='expired'){
   // Refresh only while a browser lock can serialize cookie rotation. Never
   // reinterpret an expired member session as an anonymous submission.
   if(navigator.locks?.request){
    const next=await navigator.locks.request('cat-account-session-v1',async()=>{
     const again=await request('session-mode');if(again.mode!=='expired')return again;
     await request('refresh');return request('session-mode');
    });
    if(next.mode==='member'&&marker(next.context))return next.context;
   }
   throw Object.assign(Error('unauthorized'),{code:'unauthorized'});
  }
  throw conflict();
 }
 async function verifyCurrent(){
  const current=context,g=epoch;const next=await probe();
  if(!current||next!==current||g!==epoch||document.visibilityState==='hidden'){resetContext();throw conflict();}
  return current;
 }
 async function verifySame(c,g){if(c!==context||g!==epoch)throw conflict();await verifyCurrent();if(c!==context||g!==epoch)throw conflict();}
 function refreshDeviceCards(){
  const signed=authChecked&&!!context;access.textContent=localAccess.textContent=top.textContent=signed?'帳號管理':'會員登入';
  const cards=[...opts.localGrid.querySelectorAll('.v42-gallery-card')],items=opts.localItems();
  deviceTab.textContent='裝置收藏 '+items.length;
  cards.forEach((card,i)=>{
   const d=items[i];if(!d)return;
   let actions=card.querySelector('.cat-device-actions');if(!actions){actions=node('div',null,'cat-device-actions');card.querySelector('.v42-quick').before(actions);}
   actions.replaceChildren();const status=node('p','此裝置收藏','cat-device-state');actions.append(status);
   if(d.remixMeta)return;
   const snap=localImportSnapshot(d),fingerprint=JSON.stringify(snap),joined=imports.has(fingerprint);
   if(vault&&!joined){const code=button('保管碼',()=>vault.openFor(snap,code));code.classList.add('cat-device-vault');actions.append(code);}
   if(!signed||caps.write===false)return;
   status.textContent=joined?'已加入帳號 · 保留裝置副本':'尚可加入帳號';
   const add=button(joined?'已加入帳號':'加入帳號收藏',()=>withBusy(()=>importOne(d)));add.classList.add('cat-device-join');add.disabled=joined;actions.insertBefore(add,actions.querySelector('.cat-device-vault'));
  });
 }
 async function checkImportStatus(){
  if(caps.importStatus!==true||!context||!authChecked||opts.collection.hidden)return;
  const c=context,g=epoch,keys=new Map();
  try{
   for(const d of opts.localItems().slice(0,30)){if(d.remixMeta)continue;const snap=localImportSnapshot(d),hash=await localImportHash(snap);keys.set(hash,JSON.stringify(snap));}
   if(!keys.size||g!==epoch||c!==context)return;
   await verifySame(c,g);const v=await request('collection-import-status',{hashes:[...keys.keys()]},c);
   if(g!==epoch||c!==context||document.visibilityState==='hidden')return;
   for(const item of v.items||[])if(keys.has(item.hash)&&typeof item.itemId==='string')imports.set(keys.get(item.hash),item.itemId);
   refreshDeviceCards();
  }catch{ /* optional status only: write path still verifies owner and idempotency */ }
 }
 async function refreshAccount(showList=false){
  const g=++epoch;clearList();claimLink.hidden=true;authChecked=false;refreshDeviceCards();say('正在確認登入狀態…');
  let next;try{next=await probe()}catch(e){if(g===epoch){say(error(e));saveSay('無法確認登入，收藏仍可保存在此裝置。');}return;}
  if(g!==epoch||document.visibilityState==='hidden')return;
  if(next!==context){pending=null;active=null;imports.clear();saveSay('');}context=next;authChecked=true;claimLink.hidden=!next||caps.claim!==true;refreshDeviceCards();
  if(!next){if(!explicitCollection)selectCollection('device');say('登入即可跨裝置保存。也可以繼續免登入創作。');return;}if(!explicitCollection)selectCollection('account');
  say('已登入｜只在明確保存或匯入時上傳。');
  if(showList&&!opts.collection.hidden){await withBusy(()=>loadPage(true));await checkImportStatus();}
 }
 async function loadPage(reset){
  if(reset)clearList();
  if(loaded>=60)return;
  const c=await verifyCurrent(),g=epoch;const v=await request(caps.member?'list-account':'list-private',{cursor:reset?null:cursor},c);
  if(g!==epoch||c!==context||document.visibilityState==='hidden')return;
  for(const item of v.items){
   if(loaded>=60)break;
   const card=node('article',null,'cat-account-card'),name=node('b',item.name),meta=node('p',statusLabel(item)+' · '+new Date(item.updatedAt).toLocaleDateString('zh-TW'));
   const art=node('div',null,'cat-account-thumb'),img=node('img');img.alt='';img.hidden=true;art.append(img);thumbs.set(art,item);const summary=node('div',null,'cat-account-card-summary');summary.append(name,meta);card.append(art,summary,button(item.publicId?'管理作品':'查看作品',()=>{detailTrigger=card.querySelector('button');return withBusy(()=>item.publicId?openMember(item.publicId):openDetail(item.itemId));}));list.append(card);loaded++;
  }
  cursor=v.nextCursor;more.hidden=!cursor||loaded>=60;observeThumbs();
  empty.hidden=loaded>0;emptyHint.textContent=opts.localItems().length?'裝置中有 '+opts.localItems().length+' 隻貓咪，可以選擇加入帳號。':'完成創作後，將喜歡的貓咪收藏到這裡。';say(loaded?'已載入 '+loaded+' 份帳號作品':'已登入會員');
 }
 function statusLabel(v){
  const labels={private:'私人收藏',submitted:'等待審核',approved:'已通過審核，尚未發布',rejected:'未通過審核',published:'已公開',hidden:'暫停展示',withdrawn:'已撤回'};
  return (labels[v.status]||'作品')+(v.published&&v.published!==v.latest?' · 舊版仍公開':'');
 }
 async function openMember(pid){
  const c=await verifyCurrent(),g=epoch;clearDetail();
  const v=await request('manage-member',{publicId:pid},c);if(g!==epoch||c!==context||activeCollection!=='account')return;
  const state=v.visibility==='withdrawn'?'withdrawn':v.visibility==='hidden'?'hidden':v.published===v.latest?'published':v.review==='approve'?'approved':v.review==='reject'?'rejected':'submitted';
  const heading=node('h4',v.title),label=node('p',statusLabel({...v,status:state})),story=node('textarea');story.value=v.story;story.maxLength=500;story.rows=4;story.setAttribute('aria-label','創作故事');
  const author=node('input');author.value=v.author;author.maxLength=24;author.setAttribute('aria-label','創作者暱稱');
  const name=node('input');name.value=v.title;name.maxLength=40;name.setAttribute('aria-label','作品名稱');
  const labelField=(control,label,id,max)=>{control.id=id;control.maxLength=max*2;const visible=node('label',label+'（最多 '+max+' 字）');visible.htmlFor=id;bindGalleryTextLimit(control,max);return [visible,control];};const fields=[...labelField(name,'作品名稱','catMemberTitle',40),...labelField(author,'創作者暱稱','catMemberAuthor',24),...labelField(story,'創作故事','catMemberStory',500)];
   const confirmLabel=node('label','重新提交後，作品須經工作室審核才可發布。'),consent=node('input');consent.type='checkbox';confirmLabel.prepend(consent);
  management.append(heading,label);
  if(v.mediaReady&&caps.intake===true){
   management.append(node('p','修改名稱、暱稱或故事，不會更改原始設計。'),...fields,confirmLabel,button('提交故事修訂',()=>withBusy(async()=>{
    if(![name,author,story].every(el=>el.reportValidity()))return;if(!consent.checked){say('請先確認公開授權。');return;}
    await verifySame(c,g);
    const out=await write('revise-story-member',{publicId:pid,expected:v.seq,title:name.value,author:author.value,story:story.value,consent:{version:'gallery-consent-v1',public:true,remix:false}},null);
    if(out){await loadPage(true);say('故事已提交重新審核；已公開的舊版不會被自動替換。');}
   })));
  }
  if(!v.mediaReady&&state==='submitted'&&caps.intake===true){
   management.append(node('p','這份投稿的設計圖尚未傳送完成。'),button('補傳本版本設計圖',()=>withBusy(async()=>{
    await verifySame(c,g);const d=await request('snapshot-member',{publicId:pid,expected:v.seq},c);
    if(g!==epoch||c!==context)return;const image=await captureManualImage(opts.renderSnapshot(d.design,d.render));await verifySame(c,g);
    await request('image-member',{publicId:pid,expected:v.seq,revision:v.latest,...image},c);
    if(g===epoch){await openMember(pid);say('設計圖已傳送，等待工作室審核。');}
   })));
  }
  management.append(button('下載原始設計檔',()=>withBusy(async()=>{
   await verifySame(c,g);const d=await request('snapshot-member',{publicId:pid,expected:v.seq},c);await verifySame(c,g);opts.download({...d,name:v.title});
  })));
  if(state!=='withdrawn')management.append(button('撤回作品',()=>withBusy(async()=>{
   if(!await opts.confirm('撤回這隻貓咪？','公開展示及待審核版本將停止，作品仍保留在你的帳號。','確認撤回'))return;
   await verifySame(c,g);await request('withdraw-member',{publicId:pid,expected:v.seq},c);if(g===epoch){await loadPage(true);say('作品已撤回。');}
  })));
  management.append(button('關閉管理',closeDetail));management.hidden=false;heading.tabIndex=-1;heading.focus({preventScroll:true});heading.scrollIntoView({block:'nearest'});
 }
 async function openDetail(id){
  const c=await verifyCurrent(),g=epoch;clearDetail();
  const d=await request('detail-private',{itemId:id},c);
  if(g!==epoch||c!==context||document.visibilityState==='hidden'||activeCollection!=='account')return;
  selected=d;detailTitle.textContent=d.name+' · 私人收藏';detail.hidden=false;detailTitle.tabIndex=-1;detailTitle.focus({preventScroll:true});detailTitle.scrollIntoView({block:'nearest'});
  try{const svg=opts.renderSnapshot(d.design,d.render);previewUrl=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));preview.src=previewUrl;preview.hidden=false;}catch{say('預覽暫時無法顯示，仍可下載設計檔。');}
 }
 async function write(action,snapshot,slot){
  const c=await verifyCurrent(),g=epoch;
  const key=await retryKey(c,action,{...snapshot,...slot});
  if(pending&&pending.key!==key){if(!await opts.confirm('上次雲端結果尚未確認','建議先重試原本的保存。若變更內容後繼續，可能新增另一份收藏。','繼續這次操作'))return null;if(g!==epoch||c!==context)return null;await verifyCurrent();pending=null;}
  if(!pending){const requestId=await requestIdFor(c,action,{...snapshot,...slot},opts.confirm);await verifySame(c,g);pending={key,requestId};}
  try{
   const v=await request(action,{...snapshot,...slot,requestId:pending.requestId},c);
   if(g!==epoch||c!==context||document.visibilityState==='hidden')return null;
   await settleJournal(c,action,{...snapshot,...slot},pending.requestId);pending=null;return v;
  }catch(e){if(!['network_error','account_unavailable','rate_limited'].includes(e.code)){if(pending)await settleJournal(c,action,{...snapshot,...slot},pending.requestId);pending=null;}throw e;}
 }
 async function importOne(d){
  if(!opts.localItems().includes(d)||caps.write===false)return;
  const snap=localImportSnapshot(d),fingerprint=JSON.stringify(snap),c=await verifyCurrent(),g=epoch;
  if(caps.importStatus===true)await checkImportStatus();if(imports.has(fingerprint)){localSay('這隻貓咪已加入目前帳號，裝置原件仍保留。');return;}
  if(!await opts.confirm('加入「'+snap.name+'」到帳號？','建立私人帳號收藏，裝置原件仍保留，不會投稿或公開。舊作品使用自然紋理及珍珠。','加入帳號'))return;
  await verifySame(c,g);const code=vault?await vault.codeFor(snap):null;const requestId=await localImportRequestId(snap);await verifySame(c,g);
  if(code&&caps.vaultWrite!==true)throw Object.assign(Error('account_unavailable'),{code:'account_unavailable'});const v=code?await request('vault-claim',{code},c):await request('import-one',{...snap,requestId},c);
  if(g!==epoch||c!==context||document.visibilityState==='hidden')return;
  if(!(code?['claimed','already_joined']:['saved','already_saved']).includes(v.status)||typeof v.itemId!=='string')throw conflict();if(code)await vault.forgetFor(snap);
  imports.set(fingerprint,v.itemId);refreshDeviceCards();localSay('「'+snap.name+'」已加入帳號，裝置原件仍保留。');
  await loadPage(true);
 }
 async function save(e,id){
  // The original listener runs when guest. Authenticated saves keep the local
  // fallback independent of the cloud result.
  if(caps.write===false)return;
  if(!context||!authChecked){if(!authChecked)saveSay('目前無法確認登入，這次收藏僅保存於此裝置。');return;}
  e.preventDefault();e.stopImmediatePropagation();if(busy)return;
  let local=false,snap;
  try{local=opts.saveLocal();snap=opts.snapshot();}catch(err){saveSay((local?'本機已保存。':'')+error(err));return;}
  if(id==='v42SaveFinal')$(id).dispatchEvent(new CustomEvent('cat-collection-result',{detail:local}));
  const localText=local?'本機已保存，':'本機收藏未成功，請保留草稿或下載 JSON。';
  saveSay(localText+'正在保存到帳號…');
  const g=epoch,canvas=canvasRevision;
  await withBusy(async()=>{
   try{
    if(canvasAccount&&canvasAccount!==context)throw conflict();
    const slot=active?{itemId:active.itemId,expected:active.seq}:null;
    const v=await write(slot?'update-private':'save-private',snap,slot);
    if(g!==epoch||canvas!==canvasRevision)return;
    if(!v){saveSay(localText+'尚未確認雲端成功。');return;}
    active={itemId:v.itemId,seq:v.seq};canvasAccount=context;saveSay('已保存到我的貓咪（帳號收藏）。'+(local?' 此裝置副本也已保存。':' 本機收藏未成功。'));
   }catch(err){if(err.code==='unauthorized'||err.code==='request_conflict')resetContext();saveSay(localText+'雲端尚未成功。'+error(err));}
  });
 }
 for(const id of ['v42SaveFinal','v42SaveQuick'])$(id).addEventListener('click',e=>{void save(e,id)},true);
 document.addEventListener('cat-account-canvas-reset',()=>{canvasRevision++;active=null;canvasAccount=null;saveSay('');});
 const observer=new MutationObserver(()=>{if(!opts.collection.hidden)void refreshAccount(true);else{clearDetail();clearThumbs();}});const deviceObserver=new MutationObserver(()=>refreshDeviceCards());deviceObserver.observe(opts.localGrid,{childList:true});
 observer.observe(opts.collection,{attributes:true,attributeFilter:['hidden']});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){epoch++;clearList();claimLink.hidden=true;authChecked=false;refreshDeviceCards();}else void refreshAccount(true);});
 window.addEventListener('pagehide',resetContext);window.addEventListener('pageshow',e=>{if(e.persisted)void refreshAccount(true)});
 try{const channel=new BroadcastChannel('cat-account-auth-v1');channel.onmessage=()=>{storeJournal(null);resetContext();void refreshAccount(true)};}catch{}
 await refreshAccount(!opts.collection.hidden);
 return {async prepareMember(){
  const next=await probe();if(!next){if(context)throw conflict();return null;}
  if(caps.member!==true||caps.intake!==true)throw Object.assign(Error('account_unavailable'),{code:'account_unavailable'});
  if((context&&next!==context)||(canvasAccount&&canvasAccount!==next))throw conflict();context=next;authChecked=true;
  const c=next,g=epoch,canvas=canvasRevision,slot=active?{itemId:active.itemId,expected:active.seq}:{itemId:null,expected:null};
  return {slot,async submit(submission,image,progress){
   await verifySame(c,g);if(canvas!==canvasRevision)throw conflict();
   const {requestId:ignored,...content}=submission,body={...slot,submission:content};
   const requestId=await requestIdFor(c,'submit-member',body,opts.confirm);await verifySame(c,g);
   progress('正在送出帳號投稿…');let v;
   try{v=await request('submit-member',{...slot,submission:{...content,requestId}},c);}catch(e){if(!['network_error','account_unavailable','rate_limited'].includes(e.code))await settleJournal(c,'submit-member',body,requestId);throw e;}
   if(g!==epoch||c!==context)throw conflict();
   // A successful submission consumes the private item. Never overwrite it as a private snapshot.
   active=null;
   const current=await request('manage-member',{publicId:v.publicId},c);await verifySame(c,g);
   if(!current.mediaReady&&current.latest===v.revision&&current.visibility==='private'&&current.review==='submitted'){
    progress('正在傳送本版本設計圖…');await request('image-member',{publicId:v.publicId,expected:current.seq,revision:v.revision,...image},c);
   }
   await verifySame(c,g);await settleJournal(c,'submit-member',body,requestId);return v;
  }};
 }};
}
