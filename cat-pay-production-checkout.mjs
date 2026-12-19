import {session,loadSnapshot,readPending,quoteFor,prepare,resume,clearConfirmed,detail,list,claim} from './cat-pay-production-client.mjs';
const $=id=>document.getElementById(id),form=$('checkout'),status=$('status'),money=n=>'NT$ '+n.toLocaleString('zh-TW');
const states={pending:'等待付款證據',awaiting_confirmation:'等待交易確認',matched_evidence_candidate:'雙來源證據一致（僅診斷）',exception:'對帳異常，維持暫停',cancelled:'本地取消',expired:'本地到期',late_evidence:'延遲付款證據，需人工確認'};
const messages={not_found:'找不到訂單，或隔離入口尚未開放。',unauthorized:'請登入原會員再重新確認。',request_conflict:'原訂單身份或版本不一致，請使用原身份恢復。',production_review_required:'營運設定已變更或尚未審核，請重新取得報價。',palette_mismatch:'色票已變更，請返回設計室。',invalid_quote:'此規格或付款方式尚不可用。',design_required:'尚無作品，可查詢原訂單或返回設計室。',invalid_storage:'原訂單暫存異常，請勿另建訂單。'};
let s=null,d=null,q=null,busy=false,epoch=0,selected=null;
function invalidate(){q=null;$('confirm').checked=false;$('confirm').disabled=true;$('create').disabled=true;for(const id of ['subtotal','shipping','total'])$(id).textContent='—';$('lead').textContent='';}
function lock(message){
 epoch++;s=null;d=null;invalidate();for(const id of ['checkout','pending','result','summary','lookup'])$(id).hidden=true;$('identity').hidden=false;$('reload').hidden=!selected;$('orders').replaceChildren();$('art').replaceChildren();$('design-title').textContent='';$('capability').value='';$('lookup-token').value='';status.textContent=message;
}
function setBusy(value){busy=value;for(const id of ['member','guest','reload','resume','quote','lookup-go','list','claim','clear'])$(id).disabled=value;for(const id of ['qty','lookup-id','lookup-token'])$(id).disabled=value;for(const i of form.querySelectorAll('input'))i.disabled=value||i.id==='confirm'&&!q;$('create').disabled=value||!q||!$('confirm').checked;}
function showReceipt(v,p=null){$('result').hidden=false;$('receipt').textContent=v.id+' · '+money(v.total)+' · '+v.quantity+' 副';$('payment-state').textContent=states[v.paymentState]+'；不代表正式收款。';$('guest-key').hidden=!(p?.role==='guest'&&p.token);$('capability').value=p?.role==='guest'?p.token||'':'';$('clear').hidden=p?.status!=='complete';status.textContent='已讀取訂單診斷。';}
function snapshot(){d=loadSnapshot();$('art').replaceChildren();const pair=document.createElement('div');pair.className='pair';for(const [i,svg] of d.images.entries()){const img=document.createElement('img');img.alt=i?'右耳設計':'左耳設計';img.width=140;img.height=140;img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);pair.append(img);}$('art').append(pair);$('design-title').textContent=String(d.design.title||'我的專屬貓咪').slice(0,40);$('summary').hidden=false;form.hidden=false;}
async function run(fn){
 if(busy)return;const e=epoch;setBusy(true);
 try{await fn(()=>e===epoch);}catch(err){if(e===epoch){status.textContent=messages[err.message]||'操作尚未確認，請查詢原訂單，勿重複建立。';}}
 finally{setBusy(false);}
}
async function open(role){
 if(busy)return;selected=role;lock('正在確認身份…');
 await run(async active=>{
  const n=await session(role);if(!active())return;const p=readPending();
  if(p&&(p.role!==n.role||p.binding!==n.binding))throw Error('request_conflict');
  s=n;$('identity').hidden=true;$('reload').hidden=false;$('lookup').hidden=false;$('lookup-secret').hidden=false;$('list').hidden=$('claim').hidden=role!=='member';
  if(p){$('pending').hidden=false;$('pending-id').textContent=p.id;status.textContent='請恢復原訂單；不會另建新單。';return;}
  try{snapshot();status.textContent='請確認作品與規格，再取得報價。';}catch(e){if(e.message!=='design_required')throw e;status.textContent=messages.design_required;}
 });
}
function body(){
 const design=Object.fromEntries(['format','version','revision','same','left','right','geometry','palette'].map(k=>[k,d.design[k]]));
 const accessToken=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 return {reviewId:q.reviewId,input:{requestId:crypto.randomUUID(),accessToken,design,render:{...d.render},hardware:form.elements.hardware.value,quantity:q.quantity,delivery:'home',payment:q.payment,recipient:{name:'測試顧客',phone:'0900000000',email:'customer@example.invalid',address:'測試市測試區測試路1號（非真實地址）'},confirmed:true,paletteVersion:q.paletteVersion,policyVersion:q.policyVersion}};
}
async function recover(active){
 if(!s)throw Error('unauthorized');const v=await resume(s);if(!active())return;
 form.hidden=true;$('summary').hidden=true;$('pending').hidden=false;$('pending-id').textContent=v.id;showReceipt(v,readPending());
}
$('member').onclick=()=>open('member');$('guest').onclick=()=>open('guest');$('reload').onclick=()=>open(selected);
form.onsubmit=e=>e.preventDefault();form.onchange=e=>{if(e.target.id==='confirm')$('create').disabled=busy||!q||!e.target.checked;else invalidate();};
$('quote').onclick=()=>run(async active=>{
 if(!s||!d)throw Error('design_required');invalidate();const x=await quoteFor(s,{paletteVersion:d.txContext.paletteVersion,quantity:Number($('qty').value),payment:form.elements.payment.value});if(!active())return;q=x;$('subtotal').textContent=money(x.subtotal);$('shipping').textContent=money(x.shipping);$('total').textContent=money(x.total);$('lead').textContent='製作預估 '+x.leadDaysMin+'–'+x.leadDaysMax+' 天；目前僅驗收。';status.textContent='已取得伺服器報價，請核對。';
});
$('create').onclick=()=>run(async active=>{
 if(!s||!d||!q||!$('confirm').checked)throw Error('invalid_fields');
 const p=prepare(s,body());form.hidden=true;$('summary').hidden=true;$('pending').hidden=false;$('pending-id').textContent=p.id;
 await recover(active);
});
$('resume').onclick=()=>run(recover);
$('lookup-go').onclick=()=>run(async active=>{if(!s)throw Error('unauthorized');const token=$('lookup-token').value;const v=await detail(s,$('lookup-id').value.trim(),token);if(active()){showReceipt(v);$('lookup-token').value='';}});
$('list').onclick=()=>run(async active=>{const rows=await list(s);if(!active())return;$('orders').replaceChildren();for(const v of rows){const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=v.id+' · '+money(v.total);b.onclick=()=>run(async active=>{if(!s||s.role!=='member')throw Error('unauthorized');const latest=await detail(s,v.id);if(active())showReceipt(latest);});$('orders').append(b);}status.textContent=rows.length?'已讀取會員訂單。':'尚無會員測試訂單。';});
$('claim').onclick=()=>run(async active=>{const id=$('lookup-id').value.trim(),token=$('lookup-token').value;if(!s||s.role!=='member')throw Error('forbidden');const v=await claim(s,id,token);if(active()){$('lookup-token').value='';showReceipt(v);status.textContent='已加入此會員；原訪客憑證失效。';}});
$('clear').onclick=()=>{if(busy)return;try{clearConfirmed();lock('已清除原訂單暫存，可查詢或返回設計室。');}catch(e){status.textContent=messages[e.message]||'尚不能清除。';}};
try{const channel=new BroadcastChannel('cat-account-auth-v1');channel.onmessage=()=>lock('登入狀態已變更，請重新確認。');}catch{}
window.addEventListener('pagehide',()=>lock('請重新確認身份。'));
window.addEventListener('pageshow',e=>{if(e.persisted)lock('請重新確認身份。');});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')lock('請重新確認身份。');});
try{const p=readPending();if(p){selected=p.role;void open(p.role);}}catch(e){lock(messages[e.message]||'暫存異常，請勿另建訂單。');}
