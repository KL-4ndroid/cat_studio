// Owner review center with private, version-bound preview. Existing Studio session only; no token persistence.
import {renderManualReference,warmManualReference} from './cat-gallery-manual-reference.mjs';
export function mountStudioGallery({getSession,run,ask}){
 const $=id=>document.getElementById(id),host=$('studioGalleryCenter');
 let generation=0,offset=0,next=null,selection=null,previewUrl=null,previewReady=false,publishEnabled=false,historyBefore=null,eventsBefore=null;
 let manualMode=false,manualInput=null,referenceUrl=null,renderAbort=null;
 const compare=document.createElement('section');compare.hidden=true;compare.id='sgManualCompare';compare.className='sg-image-card';
 const label=document.createElement('h4');label.textContent='02　原稿獨立比對圖';
 const reference=document.createElement('img');reference.alt='原始設計獨立比對圖';reference.width=1024;reference.height=512;reference.style.cssText='display:block;max-width:100%;height:auto';reference.hidden=true;
 const checkLabel=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.id='sgManualCompared';
 checkLabel.append(check,' 我已比對兩張設計圖，確認左右耳花紋、顏色、底材、珍珠及顯示設定相符。');
 checkLabel.className='sg-compare-check';checkLabel.hidden=true;
 compare.append(label,reference);
 const candidateCard=document.createElement('section');candidateCard.className='sg-image-card';candidateCard.hidden=true;
 const candidateLabel=document.createElement('h4');candidateLabel.textContent='01　顧客投稿圖';candidateLabel.hidden=true;
 const candidateImage=$('sgPreviewImage'),grid=$('sgPreviewGrid');
 grid.append(candidateCard,compare);candidateCard.append(candidateLabel,candidateImage);
 grid.after(checkLabel);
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
 function referenceDiagnostic(e){const codes={reference_source_unavailable:'R01',reference_source_invalid:'R02',preview_timeout:'R03',invalid_reference:'R04',reference_bootstrap:'R05',reference_render:'R06'};return codes[e?.message]?'（'+codes[e.message]+'）':'';}
 function clearPreview(){renderAbort?.abort();renderAbort=null;if(referenceUrl)URL.revokeObjectURL(referenceUrl);referenceUrl=null;reference.removeAttribute('src');reference.hidden=true;compare.hidden=true;candidateLabel.hidden=true;candidateCard.hidden=true;checkLabel.hidden=true;check.checked=false;manualInput=null;if(previewUrl)URL.revokeObjectURL(previewUrl);previewUrl=null;previewReady=false;$('sgPreviewImage').removeAttribute('src');$('sgPreviewImage').hidden=true;$('sgPreviewStatus').textContent='';$('sgPreviewPanel').hidden=true;controls();}
 function controls(){const v=selection,eligible=!!v&&v.latest>v.blockedThrough,pending=eligible&&v.review==='submitted';$('sgApprove').disabled=!pending||!previewReady||(manualMode&&!check.checked);$('sgReject').disabled=!pending;$('sgPublish').disabled=!eligible||!previewReady||v.review!=='approve'||v.published===v.latest||!publishEnabled||(manualMode&&manualInput?.verified!==true);$('sgPreviewRequest').hidden=manualMode;$('sgPreviewRefresh').textContent=manualMode?'重新載入比對圖':'更新預覽狀態';$('sgPreviewRequest').disabled=!eligible||previewReady||v.review==='reject';$('sgPreviewRefresh').disabled=!eligible;$('sgHide').hidden=v?.visibility!=='published';$('sgFeature').hidden=v?.visibility!=='published';$('sgFeature').textContent=v?.featured?'取消精選':'設為精選';}
 function clearDetail(){selection=null;historyBefore=null;eventsBefore=null;$('sgHistoryMore').hidden=true;$('sgEventsMore').hidden=true;$('sgHistoryStatus').textContent='';clearPreview();$('sgDetail').hidden=true;$('sgEmpty').hidden=false;for(const b of $('sgList').querySelectorAll('button'))b.setAttribute('aria-pressed','false');for(const id of ['sgName','sgMeta','sgStory','sgConsent','sgHistory','sgEvents'])$(id).replaceChildren();}
 function reset(){generation++;offset=0;next=null;clearDetail();host.hidden=true;$('sgList').replaceChildren();status('');}
 function pageControls(){$('sgPrev').disabled=offset===0;$('sgNext').disabled=next===null;}
 async function load(at=0){
  const g=++generation,s=getSession();if(!alive(g,s))return;offset=at;next=null;clearDetail();$('sgList').replaceChildren();pageControls();status('正在讀取作品…');
  try{const v=await request('owner-list',{offset,filter:$('sgFilter').value},g,s);if(!Array.isArray(v.items)||v.items.length>20||v.next!==null&&v.next!==offset+20)throw Error('格式不符');next=v.next;
   for(const item of v.items){const b=node('button',(item.title||'未命名')+'｜'+(item.author||'匿名')+'｜'+(labels[item.visibility]||'')+' · '+(labels[item.review]||''));b.type='button';b.setAttribute('aria-pressed','false');b.onclick=()=>void run(()=>detail(item,b));$('sgList').append(b);}
   status(v.items.length?'本頁 '+v.items.length+' 件作品':'目前沒有符合條件的作品');pageControls();
  }catch(e){if(alive(g,s)){status(e.status===404?'藝廊管理尚未開放。':e.status===403||e.status===401?'目前無管理權限，請重新確認登入。':'作品清單無法讀取，請重新整理。');}}
 }
 async function preview(queue=false){
  const v=selection,g=generation,s=getSession();if(!v||!alive(g,s))return;
  clearPreview();$('sgPreviewPanel').hidden=false;
  if(v.latest<=v.blockedThrough){$('sgPreviewStatus').textContent='此版本已撤回或封鎖，不可重新審核。';return;}
  const b={publicId:v.publicId,expected:v.seq,revision:v.latest};$('sgPreviewStatus').textContent='正在確認私人預覽…';
  let stage='input';
  try{
   if(manualMode){
    // Fetch only static trusted renderer code in parallel with the private request.
    void warmManualReference().catch(()=>{});
    const snapshot=await request('manual-owner-preview',b,g,s);
    if(snapshot.publicId!==v.publicId||snapshot.seq!==v.seq||snapshot.revision!==v.latest||typeof snapshot.verified!=='boolean'||![snapshot.designHash,snapshot.contentHash,snapshot.mediaHash].every(x=>typeof x==='string'&&/^[0-9a-f]{64}$/.test(x)))throw Error('invalid snapshot');
    stage='image';$('sgPreviewStatus').textContent='正在讀取顧客投稿圖…';
    const media=snapshot.image;
    if(media?.mime!=='image/webp'||typeof media.data!=='string'||!media.data.length||media.data.length>4*Math.ceil(2000000/3)||media.data.length%4!==0||!/^[A-Za-z0-9+/]+={0,2}$/.test(media.data))throw Error('invalid image');
    const raw=Uint8Array.from(atob(media.data),c=>c.charCodeAt(0));if(raw.length>2000000)throw Error('invalid image');
    const blob=new Blob([raw],{type:'image/webp'});
    const hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer()))].map(n=>n.toString(16).padStart(2,'0')).join('');
    if(hash!==snapshot.mediaHash||!alive(g,s)||selection!==v)throw Error('image mismatch');
    async function decode(blob){
     const url=URL.createObjectURL(blob);
     try{const img=new Image();img.src=url;await img.decode();if(img.naturalWidth!==1024||img.naturalHeight!==512)throw Error('invalid image dimensions');return url;}
     catch(e){URL.revokeObjectURL(url);throw e;}
    }
    const customer=await decode(blob);
    if(!alive(g,s)||selection!==v){URL.revokeObjectURL(customer);return;}
    previewUrl=customer;candidateImage.src=customer;candidateImage.hidden=false;candidateLabel.hidden=false;candidateCard.hidden=false;
    stage='reference';$('sgPreviewStatus').textContent='投稿圖已確認，正在產生原稿比對圖…';
    const ctrl=new AbortController();renderAbort=ctrl;
    const independent=await renderManualReference({design:snapshot.design,render:snapshot.render},{signal:ctrl.signal});
    if(!alive(g,s)||selection!==v||ctrl.signal.aborted)return;
    const url=await decode(independent);
    if(!alive(g,s)||selection!==v||ctrl.signal.aborted){URL.revokeObjectURL(url);return;}
    referenceUrl=url;manualInput={designHash:snapshot.designHash,contentHash:snapshot.contentHash,mediaHash:snapshot.mediaHash,verified:snapshot.verified};
    reference.src=referenceUrl;reference.hidden=false;compare.hidden=false;checkLabel.hidden=v.review!=='submitted';previewReady=true;
    $('sgPreviewStatus').textContent=snapshot.verified?'人工核驗已完成，可以另行確認發布。':'比對兩張圖，確認相符後勾選。';
    if(alive(g,s))controls();return;
   }
   const result=await request(queue?'owner-preview-request':'owner-preview',b,g,s);
   if(result.state==='ready'){const blob=await request('owner-preview-image',b,g,s,true);if(blob.type!=='image/webp'||blob.size>2000000)throw Error('invalid image');const url=URL.createObjectURL(blob);try{const img=new Image();img.src=url;await img.decode();if(!alive(g,s)||selection!==v){URL.revokeObjectURL(url);return;}if(img.naturalWidth!==1024||img.naturalHeight!==512)throw Error('invalid image dimensions');previewUrl=url;$('sgPreviewImage').src=url;$('sgPreviewImage').hidden=false;candidateCard.hidden=false;previewReady=true;$('sgPreviewStatus').textContent='本版本設計圖已核驗。';}catch(e){URL.revokeObjectURL(url);throw e;}}
   else $('sgPreviewStatus').textContent=result.state==='running'?'正在產生設計預覽，請更新狀態。':result.state==='failed'?'預覽處理失敗，可重新準備設計預覽。':result.state==='queued'?'已提出預覽請求，等待可信渲染服務。請稍後更新狀態。':'尚未產生預覽，請準備設計預覽。';
  }catch(e){if(alive(g,s)&&selection===v){
   $('sgPreviewStatus').textContent=e.code==='stale_revision'?'作品版本已變更，請重新整理清單。':e.status===401||e.status===403?'預覽授權失敗，請確認登入與測試網址。':e.status===404&&stage==='input'?'無法取得本版本原稿，請確認圖片已儲存及人工核驗已啟用。':e.code==='unverified_design'?'本版本圖片或雜湊不符，不能審核。':stage==='reference'?'投稿圖已顯示，但原稿比對圖產生失敗。請重試預覽；審核及發布仍鎖定。'+referenceDiagnostic(e):stage==='image'?'無法讀取或驗證投稿圖片，請重試預覽。':'無法取得私人設計原稿，請重試預覽。';
  }}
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
 async function detail(item,button){
  const g=++generation,s=getSession();clearDetail();status('正在讀取作品內容…');
  try{const v=await request('owner-detail',{publicId:item.publicId,expected:item.seq},g,s);if(v.publicId!==item.publicId||v.seq!==item.seq||!Array.isArray(v.history)||!Array.isArray(v.events))throw Error('版本不符');selection=v;
   for(const b of $('sgList').querySelectorAll('button'))b.setAttribute('aria-pressed',String(b===button));
   $('sgEmpty').hidden=true;
   $('sgName').textContent=v.title;$('sgMeta').textContent=(v.author||'匿名')+'｜'+(labels[v.visibility]||'')+' · '+(labels[v.review]||'')+'｜最新版本 '+v.latest+(v.published?'｜公開版本 '+v.published:'');
   $('sgStory').textContent=v.story||'（未填寫故事）';$('sgConsent').textContent='公開授權：'+(v.consent?.public?'同意':'否')+'｜複作：'+(v.consent?.remix&&!v.revokedRemix?'同意':'否');
   $('sgHistory').replaceChildren(...v.history.map(x=>historyNode('revisions',x)));$('sgEvents').replaceChildren(...v.events.map(x=>historyNode('events',x)));
   historyBefore=v.historyLimited===true?v.history.at(-1)?.revision:null;eventsBefore=v.eventsLimited===true?v.events.at(-1)?.seq:null;historyControls();
   $('sgDetail').hidden=false;status('已讀取作品資料。');$('sgName').focus({preventScroll:true});if(matchMedia('(max-width:700px)').matches)$('sgDetail').scrollIntoView({block:'start',behavior:'auto'});await preview();
  }catch(e){if(alive(g,s))status(e.code==='stale_revision'?'作品已更新，請重新整理清單。':'無法讀取作品，請重新整理。');}
 }
 $('sgResourcesRefresh').onclick=()=>void run(async()=>{
  const g=generation,s=getSession(),out=$('sgResourcesStatus');out.textContent='正在讀取本次執行個體統計…';
  try{const v=await request('owner-resources',{},g,s);if(!alive(g,s))return;
   if(v.scope!=='instance'||!v.cache||!Number.isFinite(v.cache.bytes)||!Number.isFinite(v.cache.hits))throw Error('invalid resource data');
   const c=v.cache;out.textContent='快取 '+c.entries+'/'+c.maxEntries+' 張 · '+(c.bytes/1048576).toFixed(2)+'/'+(c.maxBytes/1048576)+' MiB；命中 '+c.hits+' 次、未命中 '+c.misses+' 次、合併 '+c.coalesced+' 次；批次 '+v.batches+' 次、限流 '+v.limited+' 次。'+(c.hitRate===null?' 尚無樣本。':' 本執行個體命中率 '+Math.round(c.hitRate*100)+'%。');
  }catch{if(alive(g,s))out.textContent='目前無法取得統計，請使用平台用量後台。';}
 });
 $('sgReload').onclick=()=>void run(()=>load(offset));$('sgFilter').onchange=()=>void run(()=>load(0));$('sgPrev').onclick=()=>void run(()=>load(Math.max(0,offset-20)));$('sgNext').onclick=()=>{if(next!==null)void run(()=>load(next));};
 $('sgHistoryMore').onclick=()=>void run(()=>more('revisions'));$('sgEventsMore').onclick=()=>void run(()=>more('events'));
 $('sgPreviewRequest').onclick=()=>void run(()=>preview(true));$('sgPreviewRefresh').onclick=()=>void run(()=>preview());
 for(const [id,action] of [['sgApprove','approve'],['sgReject','reject'],['sgPublish','publish'],['sgHide','hide'],['sgFeature','feature']])$(id).onclick=()=>void run(()=>operate(action));
 return {reset,open:async()=>{host.hidden=false;$('sgResourcesStatus').textContent='尚未查詢。';$('sgResources').open=false;publishEnabled=false;manualMode=false;const s=getSession();const capabilities=(async()=>{try{const r=await fetch('/api/gallery?action=capabilities',{cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});if(r.ok){const caps=await r.json(),now=getSession();if(now.epoch!==s.epoch||now.token!==s.token||now.view!=='gallery')return;publishEnabled=caps.publish===true;manualMode=caps.manualReview===true;}}catch{}})();await Promise.all([capabilities,load(0)]);controls();}};
}
