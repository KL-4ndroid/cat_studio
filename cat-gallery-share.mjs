import {makePending,makeSubmission,submitPending,galleryRequest,recoveryFile,captureManualImage,bindGalleryTextLimit} from './cat-gallery-client.mjs';
const LABELS={preview_too_large:'這份設計圖超出目前圖片傳輸上限，請先下載原始設計檔。',invalid_preview:'尚未取得本版本設計圖，請保留原稿並重新準備投稿。',remix_attribution_pending:'複作作品目前可收藏、下載及繼續創作；公開投稿需待來源標示功能開放。',network_error:'連線中斷或逾時。請使用下方按鈕重試，同一份投稿不會重複建立。',unavailable:'服務暫時無法使用，請保留原始設計及管理碼。',rate_limited:'今天的投稿次數已達上限，請稍後再試。',staged_upload_required:'這件作品較大，目前大型投稿尚未開放。請保留原始設計檔。',design_too_large:'作品超出目前傳輸上限，請保留原始設計檔。',invalid_submission:'作品格式暫時無法接受，請保留原始設計檔。',request_conflict:'這份投稿的內容或版本不符，請保留原稿及管理碼。',invalid_text:'請確認作品名稱、暱稱與故事的字數。',consent_required:'請先確認公開授權。',invalid_render:'目前顯示模式不支援投稿，請使用自然紋理或純色。',secure_context_required:'此瀏覽器無法建立安全管理碼，請先下載設計檔。'};
export function mountGalleryShare({finish,collection,snapshot,renderSnapshot,publicGalleryHref='./gallery.html',accountBridge=()=>null}){
 if(!finish||document.getElementById('catGalleryShare'))return;
 const dialog=document.getElementById('catFinishShareDialog'),shareLayout=dialog?.querySelector('.c1-share-layout'),shareControls=dialog?.querySelector('.c1-share-controls');
 const host=document.createElement('section');host.id='catGalleryShare';host.hidden=true;host.className='cat-gallery-share';
 host.innerHTML='<div class="cat-gallery-intro"><span>CAT GALLERY</span><h3>讓你的貓咪，也有自己的故事。</h3><p>不需要購買或註冊會員。作品經審核及發布後才會公開。</p><button type="button" class="action" id="catGalleryOpen" aria-expanded="false" aria-controls="catGalleryForm">分享至故事藝廊</button></div><form id="catGalleryForm" hidden><fieldset id="catGalleryFields"><label for="catGalleryTitle">作品名稱（必填，最多 40 字）</label><input id="catGalleryTitle" maxlength="80" required placeholder="例如：奶茶的午後"><label for="catGalleryAuthor">創作者暱稱（選填，最多 24 字）</label><input id="catGalleryAuthor" maxlength="48" placeholder="留白即匿名"><label for="catGalleryStory">創作故事（選填，最多 500 字）</label><textarea id="catGalleryStory" aria-describedby="catGalleryCount" maxlength="1000" rows="4" placeholder="為什麼想畫這隻貓咪？"></textarea><p class="cat-gallery-count" id="catGalleryCount">0 / 500 字</p><label class="cat-gallery-check"><input type="checkbox" id="catGalleryConsent" required>我同意作品設計圖、名稱、暱稱及故事經工作室審核後公開，可日後撤回。</label><label class="cat-gallery-check"><input type="checkbox" id="catGalleryRemix">允許其他創作者以我的設計為靈感重新創作（選填）。</label><p>請勿填寫個人聯絡資料或不適合公開的資訊。</p><button type="submit" class="action" id="catGalleryPrepare">準備投稿</button></fieldset><div id="catGalleryBackup" hidden><h4>先保存私人管理碼</h4><p>管理碼可用於查詢或撤回作品。請勿分享給其他人；遺失後無法保證找回。它不是公開作品網址。</p><label for="catGalleryCode">私人管理碼</label><input id="catGalleryCode" type="text" readonly autocomplete="off" spellcheck="false"><button type="button" class="action" id="catGalleryCopy">複製管理碼</button><button type="button" class="action" id="catGalleryRecovery">下載投稿備份檔（不含管理碼）</button><p>若網路中斷或關閉頁面，可用備份檔與管理碼恢復同一份投稿。備份檔含私人設計及故事，請自行妥善保存。</p><label class="cat-gallery-check"><input type="checkbox" id="catGallerySaved">我已保存管理碼</label><button type="button" class="action primary" id="catGallerySend" disabled>送出投稿</button><button type="button" class="quiet-btn" id="catGalleryBack">返回修改</button></div><p id="catGalleryStatus" role="status" aria-live="polite"></p><progress id="catGalleryProgress" max="1" value="0" hidden></progress><button type="button" class="quiet-btn" id="catGalleryClose">關閉分享</button></form>';
 if(shareLayout)shareLayout.before(host);else finish.append(host);
 const collectionLinks=document.createElement('nav');collectionLinks.className='cat-collection-links';collectionLinks.setAttribute('aria-label','作品管理與藝廊');if(collection)collection.append(collectionLinks);const destinations=[shareControls||finish,collection?collectionLinks:null];
 const manageLinks=destinations.filter(Boolean).map(section=>{const link=document.createElement('a');link.className='cat-gallery-manage-link';link.href='./gallery-manage.html';link.target='_blank';link.rel='noopener noreferrer';link.textContent='管理已投稿的藝廊作品';link.hidden=true;section.append(link);return link;});

 const publicLinks=[document.getElementById('catGalleryPublicLink'),document.getElementById('catGalleryNav'),...(destinations.filter(Boolean).map(section=>{const link=document.createElement('a');link.className='cat-gallery-public-link';link.target='_blank';link.rel='noopener noreferrer';link.textContent='探索貓咪故事藝廊';link.hidden=true;section.append(link);return link;}))].filter(Boolean);
 publicLinks.forEach(link=>{link.href=publicGalleryHref;});
 void galleryRequest('capabilities').then(v=>{publicLinks.forEach(link=>{link.hidden=v?.publicRead!==true;});}).catch(()=>{}).finally(()=>document.getElementById('catGalleryPending')?.remove());
 const q=id=>host.querySelector('#'+id),form=q('catGalleryForm'),open=q('catGalleryOpen'),fields=q('catGalleryFields'),backup=q('catGalleryBackup'),status=q('catGalleryStatus'),progress=q('catGalleryProgress'),send=q('catGallerySend'),saved=q('catGallerySaved'),back=q('catGalleryBack');
 const direct=document.createElement('button');direct.type='button';direct.id='catGalleryDirect';direct.className='quiet-btn';direct.textContent='投稿至藝廊';direct.hidden=true;document.getElementById('v42Share')?.parentElement.append(direct);if(dialog){direct.setAttribute('aria-haspopup','dialog');direct.setAttribute('aria-controls',dialog.id);}direct.onclick=()=>{if(busy)return;if(dialog&&!dialog.open)document.getElementById('v42Share').click();formOpen(true);};
 let caps=null,pending=null,memberPending=null,busy=false,attempted=false,completed=false,checking=false;
 function say(s){status.textContent=s;}
 const guestBackupNodes=[...backup.children].filter(n=>n!==send&&n!==back);
 const memberHint=document.createElement('p');memberHint.hidden=true;memberHint.textContent='投稿將直接加入你的帳號，不需要保存私人管理碼。作品仍須經工作室審核才能公開。';backup.prepend(memberHint);
 const setMemberMode=value=>{memberHint.hidden=!value;guestBackupNodes.forEach(n=>n.hidden=value);};
 function checkReady(){send.disabled=busy||completed||(!memberPending&&!saved.checked);}
 function reset(){pending=null;memberPending=null;setMemberMode(false);attempted=false;completed=false;backup.hidden=true;fields.hidden=false;fields.disabled=false;saved.checked=false;q('catGalleryCode').value='';progress.hidden=true;progress.value=0;back.hidden=false;send.textContent='送出投稿';say('');checkReady();}
 async function capabilities(){
  if((finish.hidden&&(!collection||collection.hidden))||checking||caps)return;checking=true;
  try{const v=await galleryRequest('capabilities');if(v?.management===true){caps=v;q('catGalleryRemix').checked=false;q('catGalleryRemix').closest('label').hidden=v.manualReview===true;manageLinks.forEach(link=>{link.hidden=false;});host.hidden=v.submissions!==true;direct.hidden=v.submissions!==true;}}catch{}finally{checking=false;}
 }
 function formOpen(show,focus=true){
  form.hidden=!show;open.setAttribute('aria-expanded',String(show));
  if(shareLayout)shareLayout.hidden=show;
  if(!focus)return;
  if(show){if(!pending&&!memberPending){q('catGalleryTitle').value=document.getElementById('v42Name')?.value||'';checkTitle();q('catGalleryTitle').focus();}else (memberPending?send:q('catGalleryCode')).focus();}
  else open.focus();
 }
 function lockDialog(value){const close=dialog?.querySelector('#cardClose');if(close)close.disabled=value;}
 if(dialog){q('catGalleryClose').textContent='返回分享選項';dialog.addEventListener('cancel',e=>{if(busy)e.preventDefault();});dialog.addEventListener('close',()=>{formOpen(false,false);});}
 function invalidateMember(){if(!memberPending)return;memberPending=null;completed=false;attempted=false;setMemberMode(false);backup.hidden=true;fields.hidden=false;fields.disabled=false;fields.querySelectorAll('input,textarea').forEach(el=>{if(el.type==='checkbox')el.checked=false;else el.value='';});checkTitle();checkAuthor();checkStory();say('登入狀態或頁面已變更，請到我的貓咪確認是否已收件，再重新準備。');checkReady();}
 try{const channel=new BroadcastChannel('cat-account-auth-v1');channel.onmessage=invalidateMember;}catch{}
 window.addEventListener('pagehide',invalidateMember);
 const observer=new MutationObserver(capabilities);observer.observe(finish,{attributes:true,attributeFilter:['hidden']});if(collection)observer.observe(collection,{attributes:true,attributeFilter:['hidden']});void capabilities();
 open.onclick=()=>{if(busy)return;formOpen(form.hidden);};
 q('catGalleryClose').onclick=()=>{if(busy)return;formOpen(false);};
 const checkTitle=bindGalleryTextLimit(q('catGalleryTitle'),40),checkAuthor=bindGalleryTextLimit(q('catGalleryAuthor'),24),checkStory=bindGalleryTextLimit(q('catGalleryStory'),500,q('catGalleryCount'));
 form.onsubmit=async e=>{e.preventDefault();if(pending||memberPending||busy)return;if(![checkTitle(),checkAuthor(),checkStory()].every(Boolean)){form.reportValidity();return;}busy=true;lockDialog(true);fields.disabled=true;open.disabled=true;q('catGalleryClose').disabled=true;try{
  const s=snapshot();
  const values={...s,title:q('catGalleryTitle').value,author:q('catGalleryAuthor').value,story:q('catGalleryStory').value,consent:q('catGalleryConsent').checked,remix:caps?.manualReview===true?false:q('catGalleryRemix').checked};
  const bridge=await accountBridge();
  if(bridge?.unavailable)throw Object.assign(Error('account_unavailable'),{code:'account_unavailable'});
  const member=bridge?await bridge.prepareMember():null;
  if(member){
   // No guest token, public id or guest pending object is ever created for members.
   const submission=makeSubmission({...values,remix:false});
   say('正在準備本版本的設計圖…');
   const image=await captureManualImage(renderSnapshot(submission.design,submission.render));
   memberPending={member,submission,image};
   fields.hidden=true;fields.disabled=true;backup.hidden=false;setMemberMode(true);say('確認送出後，這隻貓咪會直接加入你的帳號。');checkReady();return;
  }
  const frozen=makePending(values);
  if(caps?.manualReview===true){
   const {design,render}=JSON.parse(frozen.submissionJson);
   say('正在準備本版本的設計圖…');
   pending=Object.freeze({...frozen,manualMedia:await captureManualImage(renderSnapshot(design,render))});
  }else pending=frozen;
  fields.hidden=true;fields.disabled=true;backup.hidden=false;q('catGalleryCode').value=pending.publicId+'.'+pending.token;q('catGalleryCode').focus();say('確認保存管理碼後，才會傳送作品。');checkReady();
 }catch(e){pending=null;memberPending=null;setMemberMode(false);fields.disabled=false;say(LABELS[e.code]||'無法準備投稿，請先保留設計檔。');}finally{busy=false;lockDialog(false);open.disabled=false;q('catGalleryClose').disabled=false;checkReady();}};
 q('catGalleryCopy').onclick=async()=>{const input=q('catGalleryCode');input.focus();input.select();try{await navigator.clipboard.writeText(input.value);say('管理碼已複製，請保存在安全位置。');}catch{say('請手動複製選取的管理碼。');}};
 q('catGalleryRecovery').onclick=async()=>{if(!pending||busy)return;try{const blob=await recoveryFile(pending),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='CAT-GALLERY-'+pending.publicId+'.catgallery';a.click();setTimeout(()=>URL.revokeObjectURL(url),4000);say('已發起備份檔下載；請另外保存私人管理碼。');}catch{say('無法產生備份檔，請保留此頁與原始設計。');}};
 saved.onchange=checkReady;
 back.onclick=()=>{if(busy||attempted)return;reset();q('catGalleryTitle').focus();};
 send.onclick=async()=>{if((!pending&&!memberPending)||busy||completed||(!memberPending&&!saved.checked))return;attempted=true;busy=true;lockDialog(true);back.hidden=true;open.disabled=true;q('catGalleryClose').disabled=true;saved.disabled=true;progress.hidden=false;checkReady();send.textContent='投稿中…';
  try{if(memberPending){const frozenMember=memberPending;await frozenMember.member.submit(frozenMember.submission,frozenMember.image,say);if(memberPending!==frozenMember)return;completed=true;send.textContent='已送出';say('已收到你的作品，已加入我的貓咪，等待工作室審核。現在尚未公開，也沒有建立訂單或付款。');progress.value=progress.max;return;}
   await submitPending(pending,{largeUpload:caps?.largeUpload===true,manualReview:caps?.manualReview===true,onProgress:({done,total,phase})=>{progress.max=total;progress.value=done;say(phase==='image'?'正在傳送本版本設計圖…':phase==='verify'?'正在核對完整設計…':phase==='upload'?'傳輸設計 '+done+' / '+total:'正在送出作品…');}});
   completed=true;send.textContent='已送出';say('已收到你的作品，等待工作室審核。現在尚未公開，也沒有建立訂單或付款。請保留私人管理碼；也可登入會員帳號後，使用管理碼加入我的貓咪。');progress.value=progress.max;
  }catch(e){send.textContent='重試同一份投稿';say(memberPending?(e.code==='unauthorized'?'登入已失效。請重新登入後到我的貓咪確認投稿狀態，避免重複投稿。':e.code==='request_conflict'||e.code==='stale_revision'?'作品或登入狀態已變更，請返回我的貓咪查看最新版本，保留原稿。':'投稿尚未確認完成，請重試同一份投稿；也可至我的貓咪確認是否已收件。'):(LABELS[e.code]||'投稿尚未確認完成，請保留原稿與管理碼，再試一次。'));}
  finally{busy=false;lockDialog(false);open.disabled=false;q('catGalleryClose').disabled=false;saved.disabled=completed;checkReady();}
 };
}
