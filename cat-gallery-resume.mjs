import {galleryRequest,restoreRecovery,submitPending} from './cat-gallery-client.mjs';
const $=id=>document.getElementById(id);
let pending=null,caps=null,busy=false,done=false;
const say=s=>{$('grStatus').textContent=s;};
function reset(){pending=null;done=false;$('grCode').value='';$('grFile').value='';$('grTitle').textContent='';$('grStory').textContent='';$('grRemix').textContent='';$('grConsent').checked=false;$('grReview').hidden=true;$('grProgress').hidden=true;$('grSend').textContent='恢復投稿';}
function sync(){$('grRead').disabled=busy;$('grFile').disabled=busy;$('grCode').disabled=busy;$('grReset').disabled=busy;$('grSend').disabled=busy||done||!pending||!$('grConsent').checked;$('grConsent').disabled=busy||done;}
$('grReset').onclick=()=>{if(!busy){reset();sync();say('已清除本次備份。');}};
$('grFile').onchange=$('grCode').oninput=()=>{pending=null;done=false;$('grReview').hidden=true;$('grConsent').checked=false;sync();};
$('grConsent').onchange=sync;
$('grForm').onsubmit=async e=>{e.preventDefault();if(busy)return;pending=null;done=false;$('grReview').hidden=true;busy=true;sync();try{pending=await restoreRecovery($('grFile').files[0],$('grCode').value);const s=JSON.parse(pending.submissionJson);$('grTitle').textContent=s.title;$('grStory').textContent=s.story||'（沒有故事）';$('grRemix').textContent=s.consent.remix?'原授權：允許複作':'原授權：不允許複作';$('grCode').value='';$('grConsent').checked=false;$('grReview').hidden=false;say('備份檔完整性已檢查，尚未上傳。請確認公開授權。');}catch{say('備份檔或管理碼不符，請使用原投稿時保存的兩份資料。');}finally{busy=false;sync();}};
$('grSend').onclick=async()=>{if(busy||done||!pending||!$('grConsent').checked)return;busy=true;sync();$('grProgress').hidden=false;try{await submitPending(pending,{largeUpload:caps.largeUpload===true,manualReview:caps.manualReview===true,onProgress:({done,total,phase})=>{$('grProgress').max=total;$('grProgress').value=done;say(phase==='verify'?'正在核對完整設計…':'正在恢復投稿 '+done+' / '+total);}});done=true;pending=null;$('grFile').value='';say('已確認收到同一份投稿。作品仍需審核及發布，請保留私人管理碼。');$('grSend').textContent='已確認投稿';}catch{say('尚未確認完成，請保留備份與管理碼，再試一次。若已更新管理碼或暫存過期，請先至作品管理查詢。');$('grSend').textContent='重試同一份投稿';}finally{busy=false;sync();}};
async function init(){
 if(busy)return;
 busy=true;sync();
 $('grRetry').hidden=true;
 $('gmLogin').hidden=true;
 const back=$('grBack');
 back.href='./';back.textContent='‹ 返回創作';
 say('正在確認投稿服務…');
 try{
  caps=await galleryRequest('capabilities');
  const management=caps?.management===true;
  if(management){back.href='./gallery-manage.html';back.textContent='‹ 返回作品管理';}
  if(caps?.submissions===true&&management){
   $('gmLogin').hidden=false;
   say('選取原備份檔並輸入私人管理碼。');
  }else if(management){
   say('目前暫停投稿。若需要查詢或撤回先前的作品，請返回作品管理。');
  }else{
   say('目前無法恢復投稿，作品管理尚未開放。請保留投稿備份檔與私人管理碼，稍後再試。');
  }
 }catch{
  say('目前無法連線至投稿服務，請重新連線。');
  $('grRetry').hidden=false;
 }finally{busy=false;sync();}
}
$('grRetry').onclick=init;await init();
