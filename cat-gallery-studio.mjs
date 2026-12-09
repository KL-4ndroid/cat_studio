// Owner review center with private, version-bound preview. Existing Studio session only; no token persistence.
import {renderManualReference} from './cat-gallery-manual-reference.mjs';
export function mountStudioGallery({getSession,run,ask}){
 const $=id=>document.getElementById(id),host=$('studioGalleryCenter');
 let generation=0,offset=0,next=null,selection=null,previewUrl=null,previewReady=false,publishEnabled=false,historyBefore=null,eventsBefore=null;
 let manualMode=false,manualInput=null,referenceUrl=null,renderAbort=null;
 const compare=document.createElement('section');compare.hidden=true;compare.id='sgManualCompare';
 const label=document.createElement('p');label.textContent='依原始設計參數獨立產生的比對圖';
 const reference=document.createElement('img');reference.alt='原始設計獨立比對圖';reference.width=1024;reference.height=512;reference.style.cssText='display:block;max-width:100%;height:auto';reference.hidden=true;
 const checkLabel=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.id='sgManualCompared';
 checkLabel.append(check,' 我已比對兩張設計圖，確認左右耳花紋、顏色、底材、珍珠及顯示設定相符。');
 compare.append(label,reference,checkLabel);$('sgPreviewImage').after(compare);
 const candidateLabel=document.createElement('p');candidateLabel.textContent='顧客提交的設計圖';candidateLabel.hidden=true;$('sgPreviewImage').before(candidateLabel);
 check.onchange=()=>controls();
 const labels={private:'尚未公開',published:'已公開',withdrawn:'已撤回',hidden:'已隱藏',submitted:'待審核',approve:'已審核',reject:'拒絕',submit:'投稿',revise:'修訂',publish:'發布',withdraw:'撤回',hide:'隱藏',revoke_remix:'撤回複作',feature:'精選',rotate_management:'更新管理碼'};
 const node=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el;};
 const status=t=>{$('sgStatus').textContent=t;};
 const alive=(g,s)=>{const c=getSession();return g===generation&&c.epoch===s.epoch&&c.token===s.token&&c.role==='owner'&&c.view==='gallery';};
 async function request(action,body,g,s,binary=false){
  if(!alive(g,s))throw Error('已離開藝廊');
  const r=await fetch('/api/gallery?action='+action,{method:'POST',headers:{Authorization:'Bearer '+s.token,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
  const v=binary&&r.ok?await r.blob():await r.json();if(!alive(g,s))throw Error('操作已取消');if(!r.ok)throw Object.assign(Error('藝廊暫時無法讀取'),{code:v.error,status:r.status});return v;
 }
 function clearPreview(){renderAbort?.abort();renderAbort=null;if(referenceUrl)URL.revokeObjectURL(referenceUrl);referenceUrl=null;reference.removeAttribute('src');reference.hidden=true;compare.hidden=true;candidateLabel.hidden=true;check.checked=false;manualInput=null;if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;previewReady=false;$('sgPreviewImage').removeAttribute('src');$('sgPreviewImage').hidden=true;$('sgPreviewStatus').textContent='';$('sgPreviewPanel').hidden=true;controls();}
 function controls(){const v=selection,eligible=!!v&&v.latest>v.blockedThrough,pending=eligible&&v.review==='submitted';$('sgApprove').disabled=!pending||!previewReady||(manualMode&&!check.checked);$('sgReject').disabled=!pending;$('sgPublish').disabled=!eligible||!previewReady||v.review!=='approve'||v.published===v.latest||!publishEnabled||(manualMode&&manualInput?.verified!==true);$('sgPreviewRequest').hidden=manualMode;$('sgPreviewRequest').disabled=!eligible||previewReady||v.review==='reject';$('sgPreviewRefresh').disabled=!eligible;$('sgHide').hidden=v?.visibility!=='published';$('sgFeature').hidden=v?.visibility!=='published';$('sgFeature').textContent=v?.featured?'取消精選':'設為精選';}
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
 async function preview(queue=false){
  const v=selection,g=generation,s=getSession();if(!v||!alive(g,s))return;
  clearPreview();$('sgPreviewPanel').hidden=false;
  if(v.latest<=v.blockedThrough){$('sgPreviewStatus').textContent='此版本已撤回或封鎖，不可重新審核。';return;}
  const b={publicId:v.publicId,expected:v.seq,revision:v.latest};$('sgPreviewStatus').textContent='正在確認私人預覽…';
  try{
   if(manualMode){
    const snapshot=await request('manual-owner-input',b,g,s);
    if(snapshot.publicId!==v.publicId||snapshot.seq!==v.seq||snapshot.revision!==v.latest||typeof snapshot.verified!=='boolean'||![snapshot.designHash,snapshot.contentHash,snapshot.mediaHash].every(x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x)))throw Error('invalid snapshot');
    const blob=await request('manual-owner-image',b,g,s,true);
    if(blob.type!=='image/webp'||blob.size>2000000)throw Error('invalid image');
    const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))].map(n=>n.toString(16).padStart(2,'0')).join('');
    if(hash!==snapshot.mediaHash||!alive(g,s)||selection!==v)throw Error('image mismatch');
    const ctrl=new AbortController();renderAbort=ctrl;
    const independent=await renderManualReference({design:snapshot.design,render:snapshot.render},{signal:ctrl.signal});
    if(!alive(g,s)||selection!==v||ctrl.signal.aborted)return;
    const urls=[URL.createObjectURL(blob),URL.createObjectURL(independent)];
    try{
     for(const url of urls){const img=new Image();img.src=url;await img.decode();if(img.naturalWidth!==1024||img.naturalHeight!==512)throw Error('invalid image dimensions');}
     if(!alive(g,s)||selection!==v||ctrl.signal.aborted){urls.forEach(url=>URL.revokeObjectURL(url));return;}
     [previewUrl,referenceUrl]=urls;manualInput={designHash:snapshot.designHash,contentHash:snapshot.contentHash,mediaHash:snapshot.mediaHash,verified:snapshot.verified};
     $('sgPreviewImage').src=previewUrl;$('sgPreviewImage').hidden=false;candidateLabel.hidden=false;
     reference.src=referenceUrl;reference.hidden=false;compare.hidden=false;checkLabel.hidden=v.review!=='submitted';previewReady=true;
     $('sgPreviewStatus').textContent=snapshot.verified?'本版本已人工核對，發布仍需另行確認。':'請比對兩張圖，再勾選確認。這不是自動渲染一致性證明。';
    }catch(e){urls.forEach(url=>URL.revokeObjectURL(url));throw e;}
    if(alive(g,s))controls();return;
   }
   const result=await request(queue?'owner-preview-request':'owner-preview',b,g,s);
   if(result.state==='ready'){const blob=await request('owner-preview-image',b,g,s,true);if(blob.type!=='image/webp'||blob.size>2000000)throw Error('invalid image');const url=URL.createObjectURL(blob);try{const img=new Image();img.src=url;await img.decode();if(!alive(g,s)||selection!==v){URL.revokeObjectURL(url);return;}if(img.naturalWidth!==1024||img.naturalHeight!==512)throw Error('invalid image dimensions');previewUrl=url;$('sgPreviewImage').src=url;$('sgPreviewImage').hidden=false;previewReady=true;$('sgPreviewStatus').textContent='本版本設計圖已核驗。';}catch(e){URL.revokeObjectURL(url);throw e;}}
   else $('sgPreviewStatus').textContent=result.state==='running'?'正在產生設計預覽，請更新狀態。':result.state==='failed'?'預覽處理失敗，可重新準備設計預覽。':result.state==='queued'?'已提出預覽請求，等待可信渲染服務。請稍後更新狀態。':'尚未產生預覽，請準備設計預覽。';
  }catch(e){if(alive(g,s))$('sgPreviewStatus').textContent=e.code==='stale_revision'?'作品版本已變更，請重新整理清單。':'私人預覽暫時無法使用或尚未開放。';}
  if(alive(g,s))controls();
 }
 async function operate(action){
  const v=selection,g=generation,s=getSession();if(!v||!alive(g,s))return;
  if(action==='approve'&&$('sgApprove').disabled||action==='reject'&&$('sgReject').disabled||action==='publish'&&$('sgPublish').disabled||action==='hide'&&$('sgHide').hidden||action==='feature'&&$('sgFeature').hidden)return;
  const prompt={approve:['通過審核？','作品仍不會公開。'],reject:['拒絕本版本？','顧客可另行提交新版本。'],publish:['正式發布作品？','本版本設計圖與故事將公開。'],hide:['隱藏作品？','立即停止公開並封鎖目前版本。'],feature:[v.featured?'取消精選？':'設為精選？','僅調整已公開作品的精選狀態。']}[action];
  if(!await ask(prompt[0],prompt[1])||!alive(g,s)||selection!==v)return;
  const base={publicId:v.publicId,expected:v.seq};let route=action,body=base;
  if(manualMode&&action==='approve'){if(!check.checked||!manualInput)return;route='manual-owner-approve';body={...base,revision:v.latest,designHash:manualInput.designHash,contentHash:manualInput.contentHash,mediaHash:manualInput.mediaHash,compared:true};}
  else if(manualMode&&action==='reject'){route='manual-owner-reject';body={...base,revision:v.latest};}
  else if(manualMode&&action==='publish'){if(!manualInput?.verified)return;route='manual-owner-publish';body={...base,revision:v.latest,mediaHash:manualInput.mediaHash};}
  else if(action==='approve'||action==='reject'){route='owner-review';body={...base,revision:v.latest,decision:action};}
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
 $('sgPreviewRequest').onclick=()=>void run(()=>preview(true));$('sgPreviewRefresh').onclick=()=>void run(()=>preview());
 for(const [id,action] of [['sgApprove','approve'],['sgReject','reject'],['sgPublish','publish'],['sgHide','hide'],['sgFeature','feature']])$(id).onclick=()=>void run(()=>operate(action));
 return {reset,open:async()=>{host.hidden=false;publishEnabled=false;manualMode=false;try{const r=await fetch('/api/gallery?action=capabilities',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});if(r.ok){const caps=await r.json();publishEnabled=caps.publish===true;manualMode=caps.manualReview===true;}}catch{}await load(0);}};
}
