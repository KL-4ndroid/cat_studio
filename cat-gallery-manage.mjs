import {galleryRequest,parseManagementCode,makeStoryRevision} from './cat-gallery-client.mjs';
const $=id=>document.getElementById(id);
let credentials=null,work=null,caps=null,busy=false,pending=null,confirmAction=null;
const status=s=>{$('gmStatus').textContent=s;};
const messages={not_found:'無法找到作品，請確認管理碼是否正確。',invalid_code:'管理碼格式不正確，請貼上完整私人管理碼。',stale_revision:'作品狀態已變更，請重新查詢後再操作。',network_error:'連線中斷或逾時，尚未確認操作結果。',unavailable:'服務暫時無法使用，請再試一次。',invalid_submission:'請確認作品名稱、暱稱及故事的內容與字數。',invalid_text:'請確認作品名稱、暱稱及故事的內容與字數。',consent_required:'請先確認公開授權。',revision_limit:'今天的修訂次數已達上限。'};
const sayError=e=>status(messages[e?.code]||'操作尚未確認完成，請重新查詢。');
const request=(action,body)=>galleryRequest(action,body,credentials?.token);
function setBusy(v){busy=v;for(const el of document.querySelectorAll('button'))el.disabled=v;}
function validWork(v){return v?.publicId===credentials?.publicId&&Number.isInteger(v.seq)&&v.seq>0&&Number.isInteger(v.latest)&&v.latest>0&&['private','published','withdrawn','hidden'].includes(v.visibility)&&['submitted','approve','reject'].includes(v.review)&&typeof v.title==='string'&&typeof v.story==='string';}
function show(v){
 if(!validWork(v))throw Error('invalid_receipt');work=v;$('gmLogin').hidden=true;$('gmWork').hidden=false;$('gmCode').value='';
 $('gmName').textContent=v.title;$('gmStoryView').textContent=v.story||'（沒有創作故事）';
 const visibility={private:'尚未公開',published:'已公開',withdrawn:'已撤回',hidden:'工作室已隱藏'}[v.visibility];
 const review={submitted:'等待審核',approve:'審核通過，需等待發布',reject:'未通過審核'}[v.review];
 $('gmState').textContent=v.visibility==='published'&&v.published===v.latest?'已公開 · 最新版本':visibility+' · '+review;
 $('gmVersion').textContent='最新版本 '+v.latest+(v.published?'｜公開版本 '+v.published:'');
 $('gmEditOpen').hidden=caps?.submissions!==true;
 $('gmRevoke').hidden=v.revoked?.remix===true||v.consent?.remix!==true;
 $('gmWithdraw').hidden=v.visibility==='withdrawn';
 $('gmEdit').hidden=true;$('gmConfirm').hidden=true;confirmAction=null;pending=null;lockEdit(false);
}
async function load(){const v=await request('manage-read',{publicId:credentials.publicId});show(v);}
function clear(){credentials=null;work=null;pending=null;confirmAction=null;lockEdit(false);$('gmWork').hidden=true;$('gmLogin').hidden=false;$('gmEdit').hidden=true;$('gmConfirm').hidden=true;for(const id of ['gmCode','gmName','gmStoryView','gmTitle','gmAuthor','gmStory','gmState','gmVersion']){const e=$(id);if('value'in e)e.value='';else e.textContent='';}}
$('gmLoginForm').onsubmit=async e=>{e.preventDefault();if(busy)return;try{credentials=parseManagementCode($('gmCode').value);setBusy(true);await load();status('已取得作品狀態。');}catch(e){credentials=null;sayError(e);}finally{setBusy(false);}};
$('gmLogout').onclick=()=>{if(busy)return;clear();status('已離開私人管理。');$('gmCode').focus();};
$('gmRefresh').onclick=async()=>{if(busy||!credentials)return;setBusy(true);try{await load();status('已更新作品狀態。');}catch(e){sayError(e);}finally{setBusy(false);}};
$('gmEditOpen').onclick=()=>{if(!work||busy||pending||!caps?.submissions)return;$('gmTitle').value=work.title;$('gmAuthor').value=work.author||'';$('gmStory').value=work.story;$('gmConsent').checked=false;$('gmRemix').checked=false;$('gmEdit').hidden=false;$('gmTitle').focus();};
$('gmCancel').onclick=()=>{if(busy||pending)return;$('gmEdit').hidden=true;};
function lockEdit(v){for(const id of ['gmTitle','gmAuthor','gmStory','gmConsent','gmRemix'])$(id).disabled=v;$('gmCancel').hidden=v;$('gmSave').textContent=v?'重試同一份修訂':'送交重新審核';}
$('gmEdit').onsubmit=async e=>{e.preventDefault();if(busy||!work||!caps?.submissions)return;try{
 if(!pending)pending=makeStoryRevision({publicId:work.publicId,expected:work.seq,title:$('gmTitle').value,author:$('gmAuthor').value,story:$('gmStory').value,consent:$('gmConsent').checked,remix:$('gmRemix').checked});
 setBusy(true);lockEdit(true);await request('revise-story',pending);await load();lockEdit(false);status('已送交新版本審核，原始設計沒有改變。');
 }catch(e){sayError(e);if(e?.code==='stale_revision')status(messages.stale_revision+' 請按重新查詢。');}finally{setBusy(false);}};
function confirm(action){if(busy||!work)return;confirmAction=action;$('gmConfirmText').textContent=action==='withdraw'?'確定撤回所有公開版本及目前待審核投稿？':'確定撤回複作授權？';$('gmConfirm').hidden=false;$('gmConfirmYes').focus();}
$('gmWithdraw').onclick=()=>confirm('withdraw');$('gmRevoke').onclick=()=>confirm('revoke-remix');
$('gmConfirmNo').onclick=()=>{confirmAction=null;$('gmConfirm').hidden=true;};
$('gmConfirmYes').onclick=async()=>{if(!confirmAction||busy||!work)return;const action=confirmAction;setBusy(true);try{await request(action,{publicId:work.publicId,expected:work.seq});await load();lockEdit(false);status(action==='withdraw'?'已撤回公開及待審核投稿。':'已撤回複作授權。');}catch(e){sayError(e);$('gmConfirm').hidden=true;confirmAction=null;}finally{setBusy(false);}};
try{caps=await galleryRequest('capabilities');if(caps?.management===true){$('gmLogin').hidden=false;status('請輸入私人管理碼。');}else status('目前尚未開放作品管理。');}catch{status('目前無法連線至作品管理服務。');}
