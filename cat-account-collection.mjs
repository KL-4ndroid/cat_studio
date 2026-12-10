// ACC-04/05: progressive enhancement, no persistent account credentials,
// no automatic legacy upload or public image generation.
const $=id=>document.getElementById(id);
const messages={unauthorized:'登入已失效，請重新登入。',request_conflict:'登入狀態或保存請求已變更，請重新確認。',stale_revision:'另一個裝置已更新作品。請先查看最新版本，避免覆蓋。',collection_full:'帳號收藏已達 30 份上限。',design_too_large:'設計超過雲端容量上限，請下載 JSON 保留。',invalid_submission:'設計格式或外觀設定不符合雲端規格。',invalid_fields:'資料格式不符。',rate_limited:'操作太頻繁，請稍後再試。',not_found:'無法開啟這份作品。',account_unavailable:'會員服務暫時無法使用。',network_error:'連線中斷，尚未確認雲端結果。'};
const error=e=>messages[e?.code]||messages.network_error;
function node(tag,text,cls){const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;return e;}
function button(text,fn){const b=node('button',text,'quiet-btn');b.type='button';b.addEventListener('click',fn);return b;}
function link(text){const a=node('a',text,'quiet-btn');a.href='./account.html';return a;}
async function request(action,body={},context=null){
 let r;try{r=await fetch('./api/account?action='+encodeURIComponent(action),{method:'POST',headers:{'Content-Type':'application/json',...(context?{'x-cat-account-context':context}:{})},body:JSON.stringify(body),credentials:'same-origin',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)})}catch{throw Object.assign(Error('network_error'),{code:'network_error'})}
 let v;try{v=await r.json()}catch{throw Object.assign(Error('account_unavailable'),{code:'account_unavailable'})}
 if(!r.ok)throw Object.assign(Error('request failed'),{code:v?.error||'account_unavailable'});
 return v;
}
const marker=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const conflict=()=>Object.assign(Error('request_conflict'),{code:'request_conflict'});
export function localImportSnapshot(d){
 if(d?.remixMeta)throw Object.assign(Error('invalid_submission'),{code:'invalid_submission'});
 const {format,version,revision,same,left,right,geometry,palette}=d;
 return {design:structuredClone({format,version,revision,same,left,right,geometry,palette}),name:String(d.title||d.left?.name||'我的貓咪').trim().slice(0,40)||'我的貓咪',render:{renderer:'catlab-2d-v1',pigment:'natural',pearls:true}};
}
export async function mountAccountCollection(opts){
 const caps=await request('capabilities').catch(()=>null);if(caps?.private!==true||caps.enabled!==true)return;
 let context=null,epoch=0,busy=false,selected=null,previewUrl=null,pending=null,active=null,cursor=null,loaded=0,authChecked=false,canvasRevision=0;
 const panel=node('section',null,'cat-account-collection');panel.setAttribute('aria-label','帳號收藏');
 const title=node('h3','帳號收藏'),notice=node('p','正在確認登入狀態…');notice.setAttribute('role','status');
 const access=link('登入／管理帳號'),refresh=button('重新整理',()=>refreshAccount(true)),list=node('div',null,'cat-account-list');
 const more=button('載入更多',()=>withBusy(()=>loadPage(false)));more.hidden=true;
 const detail=node('section',null,'cat-account-detail');detail.hidden=true;
 const detailTitle=node('h4'),preview=node('img');preview.alt='私人作品雙耳預覽';preview.hidden=true;
 const dl=button('下載設計檔',()=>withBusy(async()=>{await verifyCurrent();if(selected)opts.download(selected)}));
 const open=button('開啟本機副本',()=>withBusy(async()=>{const c=await verifyCurrent(),g=epoch;if(selected){const current=selected;await opts.openLocalCopy(current,()=>verifySame(c,g));}}));
 detail.append(detailTitle,preview,dl,open,button('關閉預覽',clearDetail));
 const importPanel=node('section',null,'cat-account-import');importPanel.hidden=true;
 const importTitle=node('h4','匯入一件此裝置收藏'),select=node('select');select.setAttribute('aria-label','選擇一份本機收藏');
 const importHint=node('p','只上傳選取的作品，保留原件。舊收藏沒有外觀設定紀錄，使用自然紋理及珍珠。');
 const importButton=button('匯入選取作品',()=>withBusy(importOne));importPanel.append(importTitle,select,importHint,importButton);
 panel.append(title,notice,access,refresh,list,more,detail,importPanel);opts.localGrid.before(panel,node('h3','此裝置收藏'));
 const top=link('我的貓咪／登入');top.id='catAccountEntry';$('catGalleryPublicLink')?.before(top);
 const saveNotice=node('p','','cat-account-save-status');saveNotice.setAttribute('role','status');$('v42SaveFinal').parentElement.after(saveNotice);
 const quickNotice=node('p','','cat-account-save-status');quickNotice.setAttribute('role','status');$('v42SaveQuick').parentElement.after(quickNotice);
 const say=s=>{notice.textContent=s;};
 const saveSay=s=>{saveNotice.textContent=s;quickNotice.textContent=s;};
 function clearDetail(){selected=null;detail.hidden=true;preview.hidden=true;preview.removeAttribute('src');detailTitle.textContent='';if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;}
 function clearList(){clearDetail();list.replaceChildren();cursor=null;loaded=0;more.hidden=true;}
 function resetContext(){epoch++;context=null;pending=null;active=null;authChecked=false;clearList();importPanel.hidden=true;select.replaceChildren();saveSay('');}
 async function withBusy(fn){if(busy)return;busy=true;try{await fn()}catch(e){if(e?.code==='unauthorized'||e?.code==='request_conflict')resetContext();say(error(e));}finally{busy=false;}}
 async function probe(){
  try{const v=await request('status');if(!v.authenticated||!marker(v.context))throw conflict();return v.context;}
  catch(e){if(e.code==='unauthorized')return null;throw e;}
 }
 async function verifyCurrent(){
  const current=context,g=epoch;const next=await probe();
  if(!current||next!==current||g!==epoch||document.visibilityState==='hidden'){resetContext();throw conflict();}
  return current;
 }
 async function verifySame(c,g){if(c!==context||g!==epoch)throw conflict();await verifyCurrent();if(c!==context||g!==epoch)throw conflict();}
 function refillLocal(){
  select.replaceChildren(new Option('選擇一份作品',''));
  opts.localItems().slice(0,30).forEach((d,i)=>select.add(new Option(String(d.title||d.left?.name||'我的貓咪').slice(0,40),String(i))));
  importButton.disabled=select.options.length<=1;
 }
 async function refreshAccount(showList=false){
  const g=++epoch;clearList();importPanel.hidden=true;authChecked=false;say('正在確認登入狀態…');
  let next;try{next=await probe()}catch(e){if(g===epoch){say(error(e));saveSay('無法確認登入，收藏仍可保存在此裝置。');}return;}
  if(g!==epoch||document.visibilityState==='hidden')return;
  if(next!==context){pending=null;active=null;saveSay('');}context=next;authChecked=true;
  if(!next){say('登入即可跨裝置保存。也可以繼續免登入創作。');return;}
  say('已登入｜只在明確保存或匯入時上傳。');
  refillLocal();importPanel.hidden=false;
  if(showList&&!opts.collection.hidden)await withBusy(()=>loadPage(true));
 }
 async function loadPage(reset){
  if(reset)clearList();
  if(loaded>=60)return;
  const c=await verifyCurrent(),g=epoch;const v=await request('list-private',{cursor:reset?null:cursor},c);
  if(g!==epoch||c!==context||document.visibilityState==='hidden')return;
  for(const item of v.items){
   if(loaded>=60)break;
   const card=node('article',null,'cat-account-card'),name=node('b',item.name),meta=node('p','私人收藏 · '+new Date(item.updatedAt).toLocaleDateString('zh-TW'));
   card.append(name,meta,button('查看作品',()=>withBusy(()=>openDetail(item.itemId))));list.append(card);loaded++;
  }
  cursor=v.nextCursor;more.hidden=!cursor||loaded>=60;
  say(loaded?'帳號收藏｜'+loaded+' 份已載入':'還沒有帳號收藏。完成作品後按收藏，或匯入一件此裝置作品。');
 }
 async function openDetail(id){
  const c=await verifyCurrent(),g=epoch;clearDetail();
  const d=await request('detail-private',{itemId:id},c);
  if(g!==epoch||c!==context||document.visibilityState==='hidden')return;
  selected=d;detailTitle.textContent=d.name+' · 私人收藏';detail.hidden=false;
  try{const svg=opts.renderSnapshot(d.design,d.render);previewUrl=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml'}));preview.src=previewUrl;preview.hidden=false;}catch{say('預覽暫時無法顯示，仍可下載設計檔。');}
 }
 async function write(action,snapshot,slot){
  const c=await verifyCurrent(),g=epoch;
  const key=JSON.stringify([action,slot||null,snapshot]);
  if(pending&&pending.key!==key){if(!await opts.confirm('上次雲端結果尚未確認','建議先重試原本的保存。若變更內容後繼續，可能新增另一份收藏。','繼續這次操作'))return null;if(g!==epoch||c!==context)return null;await verifyCurrent();pending=null;}
  if(!pending)pending={key,requestId:crypto.randomUUID()};
  try{
   const v=await request(action,{...snapshot,...slot,requestId:pending.requestId},c);
   if(g!==epoch||c!==context||document.visibilityState==='hidden')return null;
   pending=null;return v;
  }catch(e){if(!['network_error','account_unavailable','rate_limited'].includes(e.code))pending=null;throw e;}
 }
 async function importOne(){
  if(select.value==='')return;
  const d=opts.localItems()[Number(select.value)];if(!d)return;
  const snap=localImportSnapshot(d),c=await verifyCurrent(),g=epoch;
  if(!await opts.confirm('匯入這一隻貓咪？','只會建立自己的私人副本，不會取得原藝廊作品的管理權，也不會刪除本機原件。','匯入'))return;
  await verifySame(c,g);
  const v=await write('import-one',snap,null);
  if(v){await loadPage(true);say('已匯入帳號收藏，本機原件仍保留。');}
 }
 async function save(e,id){
  // The original listener runs when guest. Authenticated saves keep the local
  // fallback independent of the cloud result.
  if(!context||!authChecked){if(context)saveSay('目前無法確認登入，這次收藏僅保存於此裝置。');return;}
  e.preventDefault();e.stopImmediatePropagation();if(busy)return;
  let local=false,snap;
  try{local=opts.saveLocal();snap=opts.snapshot();}catch(err){saveSay((local?'本機已保存。':'')+error(err));return;}
  if(id==='v42SaveFinal')$(id).dispatchEvent(new CustomEvent('cat-collection-result',{detail:local}));
  const localText=local?'本機已保存，':'本機收藏未成功，請保留草稿或下載 JSON。';
  saveSay(localText+'正在保存到帳號…');
  const g=epoch,canvas=canvasRevision;
  await withBusy(async()=>{
   try{
    const slot=active?{itemId:active.itemId,expected:active.seq}:null;
    const v=await write(slot?'update-private':'save-private',snap,slot);
    if(g!==epoch||canvas!==canvasRevision)return;
    if(!v){saveSay(localText+'尚未確認雲端成功。');return;}
    active={itemId:v.itemId,seq:v.seq};saveSay('已保存到我的貓咪（帳號收藏）。'+(local?' 此裝置副本也已保存。':' 本機收藏未成功。'));
   }catch(err){if(err.code==='unauthorized'||err.code==='request_conflict')resetContext();saveSay(localText+'雲端尚未成功。'+error(err));}
  });
 }
 for(const id of ['v42SaveFinal','v42SaveQuick'])$(id).addEventListener('click',e=>{void save(e,id)},true);
 document.addEventListener('cat-account-canvas-reset',()=>{canvasRevision++;active=null;saveSay('');});
 const observer=new MutationObserver(()=>{if(!opts.collection.hidden)void refreshAccount(true);else clearDetail();});
 observer.observe(opts.collection,{attributes:true,attributeFilter:['hidden']});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){epoch++;clearList();importPanel.hidden=true;authChecked=false;}else void refreshAccount(true);});
 window.addEventListener('pagehide',resetContext);window.addEventListener('pageshow',e=>{if(e.persisted)void refreshAccount(true)});
 try{const channel=new BroadcastChannel('cat-account-auth-v1');channel.onmessage=()=>{resetContext();void refreshAccount(true)};}catch{}
 await refreshAccount(!opts.collection.hidden);
}
