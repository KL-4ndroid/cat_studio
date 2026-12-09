// Owner review center with private, version-bound preview. Existing Studio session only; no token persistence.
import {renderManualReference} from './cat-gallery-manual-reference.mjs';
export function mountStudioGallery({getSession,run,ask}){
 const $=id=>document.getElementById(id),host=$('studioGalleryCenter');
 let generation=0,offset=0,next=null,selection=null,previewUrl=null,referenceUrl=null,previewReady=false,publishEnabled=false,manual=false,manualMeta=null,referenceAbort=null,historyBefore=null,eventsBefore=null;
 const HASH=/^[a-f0-9]{64}$/;
 const labels={private:'尚未公開',published:'已公開',withdrawn:'已撤回',hidden:'已隱藏',submitted:'待審核',approve:'已審核',reject:'拒絕',submit:'投稿',revise:'修訂',publish:'發布',withdraw:'撤回',hide:'隱藏',revoke_remix:'撤回複作',feature:'精選',rotate_management:'更新管理碼'};
 const node=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el;};
 const status=t=>{$('sgStatus').textContent=t;};
 const alive=(g,s)=>{const c=getSession();return g===generation&&c.epoch===s.epoch&&c.token===s.token&&c.role==='owner'&&c.view==='gallery';};
 async function request(action,body,g,s,binary=false){
  if(!alive(g,s))throw Error('已離開藝廊');
  const r=await fetch('/api/gallery?action='+action,{method:'POST',headers:{Authorization:'Bearer '+s.token,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
  const v=binary&&r.ok?await r.blob():await r.json();if(!alive(g,s))throw Error('操作已取消');if(!r.ok)throw Object.assign(Error('藝廊暫時無法讀取'),{code:v.error,status:r.status});return v;
 }
 function clearPreview(){referenceAbort?.abort();referenceAbort=null;if(previewUrl)URL.revokeObjectURL(previewUrl);if(referenceUrl)URL.revokeObjectURL(referenceUrl);previewUrl=referenceUrl=null;manualMeta=null;previewReady=false;for(const id of ['sgPreviewImage','sgReferenceImage']){$(id).removeAttribute('src');$(id).hidden=true;}$('sgManualCompare').hidden=true;$('sgManualConfirm').checked=false;$('sgReferencePanel').hidden=true;$('sgPreviewStatus').textContent='';$('sgPreviewPanel').hidden=true;controls();}
 function controls(){const v=selection,eligible=!!v&&v.latest>v.blockedThrough,pending=eligible&&v.review==='submitted';$('sgApprove').disabled=!pending||!previewReady||(manual&&!$('sgManualConfirm').checked);$('sgReject').disabled=!pending||(manual&&!manualMeta);$('sgPublish').disabled=!eligible||!previewReady||v.review!=='approve'||v.published===v.latest||!publishEnabled;$('sgPreviewRequest').hidden=manual;$('sgPreviewRequest').disabled=!eligible||previewReady||v.review==='reject';$('sgPreviewRefresh').disabled=!eligible;$('sgHide').hidden=v?.visibility!=='published';$('sgFeature').hidden=v?.visibility!=='published';$('sgFeature').textContent=v?.featured?'取消精選':'設為精選';}
 function clearDetail(){selection=null;historyBefore=null;eventsBefore=null;$('sgHistoryMore').hidden=true;$('sgEventsMore').hidden=true;$('sgHistoryStatus').textContent='';clearPreview();$('sgDetail').hidden=true;for(const id of ['sgName','sgMeta','sgStory','sgConsent','sgHistory','sgEvents'])$(id).replaceChildren();}
 function reset(){generation++;offset=0;next=null;clearDetail();host.hidden=true;$('sgList').replaceChildren();status('');}
 function pageControls(){$('sgPrev').disabled=offset===0;$('sgNext').disabled=next===null;}
 async function load(at=0){
  const g=++generation,s=getSession();if(!alive(g,s))return;offset=at;next=null;clearDetail();$('sgList').replaceChildren();pageControls();status('正在讀取作品…');
  try{const v=await request('owner-list',{offset,filter:$('sgFilter').value},g,s);if(!Array.isArray(v.items)||v.items.length>20||v.next!==null&&v.next!==offset+20)throw Error('格式不符');next=v.next;
   for(const item of v.items){const b=node('button',(item.title||'未命名')+'｜'+(item.author||'匿名')+'｜'+(labels[item.visibility]||'')+' · '+(labels[item.review]||''));b.type='button';b.onclick=()=>void run(()=>detail(item));$('sgList').append(b);}
   status(v.items.length?'本頁 '+v.items.length+' 件作品':'目前沒有符合條件的作品');pageControls();
  }catch(e){if(alive(g,s)){status(e.status===404?'藝廊管理尚未開放。':e.status===403||e.status===401?'目前無管理權限，請重新確認登入。':'作品清單無法讀取，請重新整理。');}}
 }
 async function decoded(blob,type){
  if(blob.type!==type||blob.size<1||blob.size>2000000)throw Error('invalid image');
  const url=URL.createObjectURL(blob);
  try{const img=new Image();img.src=url;await img.decode();if(img.naturalWidth!==1024||img.naturalHeight!==512)throw Error('invalid image dimensions');return url;}catch(e){URL.revokeObjectURL(url);throw e;}
 }
 async function manualPreview(v,b,g,s){
  const m=await request('manual-owner-input',b,g,s);
  if(m.publicId!==b.publicId||m.seq!==b.expected||m.revision!==b.revision||!HASH.test(m.designHash||'')||!HASH.test(m.contentHash||'')||!['missing','ready'].includes(m.state)||m.state==='ready'&&!HASH.test(m.mediaHash||'')||!m.design||!m.render)throw Error('invalid reference');
  if(!alive(g,s)||selection!==v)return;
  manualMeta={designHash:m.designHash,contentHash:m.contentHash,mediaHash:m.mediaHash};
  if(m.state!=='ready'){$('sgPreviewStatus').textContent='尚未收到完整圖片。可以拒絕投稿，但不能通過審核或發布。';return;}
  referenceAbort=new AbortController();
  let u,r;
  try{
   const candidate=await request('manual-owner-image',b,g,s,true);
   const digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await candidate.arrayBuffer()))].map(x=>x.toString(16).padStart(2,'0')).join('');
   if(digest!==m.mediaHash)throw Error('candidate hash mismatch');
   u=await decoded(candidate,'image/webp');
   const reference=await renderManualReference(m.design,m.render,{signal:referenceAbort.signal});
   r=await decoded(reference,'image/png');
   if(!alive(g,s)||selection!==v)return;
   previewUrl=u;referenceUrl=r;u=r=null;
   $('sgPreviewImage').src=previewUrl;$('sgPreviewImage').hidden=false;
   $('sgReferenceImage').src=referenceUrl;$('sgReferenceImage').hidden=false;
   $('sgReferencePanel').hidden=false;$('sgManualCompare').hidden=v.review!=='submitted';
   previewReady=true;$('sgPreviewStatus').textContent=v.review==='approve'?'本版本已完成人工審核；仍需明確發布。':'請比對兩張圖片的左右耳、花紋、顏色與珍珠；這不是自動一致性驗證。';
  }finally{if(u)URL.revokeObjectURL(u);if(r)URL.revokeObjectURL(r);}
 }
 async function preview(queue=false){
  const v=selection,g=generation,s=getSession();if(!v||!alive(g,s))return;
  clearPreview();$('sgPreviewPanel').hidden=false;
  if(v.latest<=v.blockedThrough){$('sgPreviewStatus').textContent='此版本已撤回或封鎖，不可重新審核。';return;}
  const b={publicId:v.publicId,expected:v.seq,revision:v.latest};$('sgPreviewStatus').textContent='正在確認私人預覽…';
  try{
   if(manual){await manualPreview(v,b,g,s);if(alive(g,s))controls();return;}
   const result=await request(queue?'owner-preview-request':'owner-preview',b,g,s);
   if(result.state==='ready'){const blob=await request('owner-preview-image',b,g,s,true);if(blob.type!=='image/webp'||blob.size>2000000)throw Error('invalid image');const url=URL.createObjectURL(blob);try{const img=new Image();img.src=url;await img.decode();if(!alive(g,s)||selection!==v){URL.revokeObjectURL(url);return;}if(img.naturalWidth!==1024||img.naturalHeight!==512)throw Error('invalid image dimensions');previewUrl=url;$('sgPreviewImage').src=url;$('sgPreviewImage').hidden=false;previewReady=true;$('sgPreviewStatus').textContent='本版本設計圖已核驗。';}catch(e){URL.revokeObjectURL(url);throw e;}}
   else $('sgPreviewStatus').textContent=result.state==='running'?'正在產生設計預覽，請更新狀態。':result.state==='failed'?'預覽處理失敗，可重新準備設計預覽。':result.state==='queued'?'已提出預覽請求，等待可信渲染服務。請稍後更新狀態。':'尚未產生預覽，請準備設計預覽。';
  }catch(e){if(alive(g,s))$('sgPreviewStatus').textContent=e.code==='stale_revision'?'作品版本已變更，請重新整理清單。':'私人預覽暫時無法使用或尚未開放。';}
  if(alive(g,s))controls();
 }
 async function operate(action){
  const v=selection,g=generation,s=getSession();if(!v||!alive(g,s))return;
  if(action==='approve'&&$('sgApprove').disabled||action==='reject'&&$('sgReject').disabled||action==='publish'&&$('sgPublish').disabled||action==='hide'&&$('sgHide').hidden||action==='feature'&&$('sgFeature').hidden)return;
  const prompt={approve:['通過審核？',manual?'你已人工確認原始設計與投稿圖片一致。作品仍不會公開。':'作品仍不會公開。'],reject:['拒絕本版本？','顧客可另行提交新版本。'],publish:['正式發布作品？','本版本設計圖與故事將公開。'],hide:['隱藏作品？','立即停止公開並封鎖目前版本。'],feature:[v.featured?'取消精選？':'設為精選？','僅調整已公開作品的精選狀態。']}[action];
  if(!await ask(prompt[0],prompt[1])||!alive(g,s)||selection!==v)return;
  const base={publicId:v.publicId,expected:v.seq};let route=action,body=base;
  if(action==='approve'||action==='reject'){
   if(manual){if(!manualMeta||action==='approve'&&(!previewReady||!$('sgManualConfirm').checked))return;route='manual-owner-review';body={...base,revision:v.latest,decision:action,...manualMeta,confirmed:action==='approve'};}
   else{route='owner-review';body={...base,revision:v.latest,decision:action};}
  }
  else if(action==='publish')body={...base,revision:v.latest};
  else if(action==='feature')body={...base,enabled:!v.featured};
  try{const receipt=await request(route,body,g,s);if(receipt.publicId!==v.publicId||receipt.seq<=v.seq)throw Error('invalid receipt');await load(offset);status('操作完成，清單已更新。');}
  catch(e){if(alive(g,s)){clearDetail();status('操作尚未確認完成，請重新整理清單核對最新狀態。');}}
 }
 function historyNode(kind,x){return node('p',kind==='revisions'?'版本 '+x.revision+'｜'+x.title+'｜'+(x.author||'匿名')+'\n'+(x.story||'（無故事）'):'#'+x.seq+'｜'+(labels[x.action]||x.action)+'｜v'+x.revision);}
 function historyControls(){$('sgHistoryMore').hidden=!Number.isInteger(historyBefore)||historyBefore<2;$('sgEventsMore').hidden=!Number.isInteger(eventsBefore)||eventsBefore<2;}
 async function more(kind){
  const v=selection,g=generation,s=getSession(),revisions=kind==='revisions',before=revisions?historyBefore:eventsBefore,key=revisions?'revision':'seq',target=$(revisions?'sgHistory':'sgEvents');
  if(!v||!alive(g,s)||!Number.isInteger(before)||before<2)return;
  const label=$('sgHistoryStatus');label.textContent='正在讀取更早紀錄…';
  try{
   const result=await request('owner-history',{publicId:v.publicId,expected:v.seq,kind,before},g,s);
   if(!alive(g,s)||selection!==v)return;
   if(result.publicId!==v.publicId||result.seq!==v.seq||result.kind!==kind||!Array.isArray(result.items)||result.items.length>(revisions?20:40)||result.items.some((x,i)=>!Number.isInteger(x[key])||x[key]<1||x[key]>=(i?result.items[i-1][key]:before))||result.nextBefore!==null&&(result.items.length===0||result.nextBefore!==result.items.at(-1)[key]||result.nextBefore<2))throw Error('invalid history page');
   target.append(...result.items.map(x=>historyNode(kind,x)));
   if(revisions)historyBefore=result.nextBefore;else eventsBefore=result.nextBefore;
   historyControls();label.textContent=result.nextBefore===null?'已讀取至最早紀錄。':'已載入更早紀錄。';
  }catch(e){if(alive(g,s)&&selection===v){if(e.code==='stale_revision'||e.status===401||e.status===403){clearDetail();status('作品或權限已變更，請重新整理清單。');}else label.textContent='無法讀取更早紀錄，請重試。';}}
 }
 async function detail(item){
  const g=++generation,s=getSession();clearDetail();status('正在讀取作品內容…');
  try{const v=await request('owner-detail',{publicId:item.publicId,expected:item.seq},g,s);if(v.publicId!==item.publicId||v.seq!==item.seq||!Array.isArray(v.history)||!Array.isArray(v.events))throw Error('版本不符');selection=v;
   $('sgName').textContent=v.title;$('sgMeta').textContent=(v.author||'匿名')+'｜'+(labels[v.visibility]||'')+' · '+(labels[v.review]||'')+'｜最新版本 '+v.latest+(v.published?'｜公開版本 '+v.published:'');
   $('sgStory').textContent=v.story||'（未填寫故事）';$('sgConsent').textContent='公開授權：'+(v.consent?.public?'同意':'否')+'｜複作：'+(v.consent?.remix&&!v.revokedRemix?'同意':'否');
   $('sgHistory').replaceChildren(...v.history.map(x=>historyNode('revisions',x)));$('sgEvents').replaceChildren(...v.events.map(x=>historyNode('events',x)));
   historyBefore=v.historyLimited===true?v.history.at(-1)?.revision:null;eventsBefore=v.eventsLimited===true?v.events.at(-1)?.seq:null;historyControls();
   $('sgDetail').hidden=false;status('已讀取作品資料。');await preview();
  }catch(e){if(alive(g,s))status(e.code==='stale_revision'?'作品已更新，請重新整理清單。':'無法讀取作品，請重新整理。');}
 }
 $('sgReload').onclick=()=>void run(()=>load(offset));$('sgFilter').onchange=()=>void run(()=>load(0));$('sgPrev').onclick=()=>void run(()=>load(Math.max(0,offset-20)));$('sgNext').onclick=()=>{if(next!==null)void run(()=>load(next));};
 $('sgHistoryMore').onclick=()=>void run(()=>more('revisions'));$('sgEventsMore').onclick=()=>void run(()=>more('events'));
 $('sgManualConfirm').onchange=controls;
 $('sgPreviewRequest').onclick=()=>void run(()=>preview(true));$('sgPreviewRefresh').onclick=()=>void run(()=>preview());
 for(const [id,action] of [['sgApprove','approve'],['sgReject','reject'],['sgPublish','publish'],['sgHide','hide'],['sgFeature','feature']])$(id).onclick=()=>void run(()=>operate(action));
 return {reset,open:async()=>{host.hidden=false;publishEnabled=false;manual=false;try{const r=await fetch('/api/gallery?action=capabilities',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});if(r.ok){const caps=await r.json();publishEnabled=caps.publish===true;manual=caps.manualReview===true;}}catch{}$('sgPreviewCaption').textContent=manual?'顧客投稿圖片':'本版本雙耳設計圖';await load(0);}};
}
