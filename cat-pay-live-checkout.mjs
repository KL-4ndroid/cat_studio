import {session,loadSnapshot,readPending,quoteFor,create,resume,clearConfirmed,detail,list,claim,manage,reservePayment} from './cat-pay-live-client.mjs';
const $=id=>document.getElementById(id),form=$('checkout'),status=$('status'),money=n=>'NT$ '+n.toLocaleString('zh-TW');
const paymentState=v=>v.conflict?'付款狀態需要人工確認，請聯絡工作室':v.refunded?'退款已確認':v.authorizationVoided?'信用卡授權已取消':v.refundRequested?'退款申請已收到，尚未完成退款':v.balance===v.total?'付款已確認，尚未開始製作':v.authorized?'信用卡授權成功，尚未確認請款':v.payment==='ATM'?'等待轉帳付款確認':'等待信用卡付款確認';
const messages={not_found:'找不到訂單，或隔離入口尚未開放。',unauthorized:'請登入原會員再重新確認。',request_conflict:'原訂單身份或版本不一致，請使用原身份恢復。',checkout_disabled:'訂製收款尚未開放。',production_review_required:'營運設定已變更或尚未審核，請重新取得報價。',palette_mismatch:'色票已變更，請返回設計室。',invalid_quote:'此規格或付款方式尚不可用。',design_required:'尚無作品，可查詢原訂單或返回設計室。',invalid_storage:'原訂單暫存異常，請勿另建訂單。'};
let s=null,d=null,q=null,busy=false,epoch=0,selected=null,current=null,lookupToken='',cursor=null;
function invalidate(){q=null;$('recipient').hidden=true;$('confirm').checked=false;$('confirm').disabled=true;$('create').disabled=true;for(const id of ['subtotal','shipping','total'])$(id).textContent='—';$('lead').textContent='';}
function lock(message){
 epoch++;s=null;d=null;current=null;lookupToken='';cursor=null;for(const id of ['recipient-name','recipient-phone','recipient-email','recipient-address'])$(id).value='';$('atm-info').textContent='';$('more').hidden=true;invalidate();for(const id of ['checkout','pending','result','summary','lookup'])$(id).hidden=true;$('identity').hidden=false;$('reload').hidden=!selected;$('orders').replaceChildren();$('art').replaceChildren();$('design-title').textContent='';$('capability').value='';$('lookup-token').value='';status.textContent=message;
}
function setBusy(value){busy=value;for(const id of ['member','guest','reload','resume','quote','lookup-go','list','claim','clear','pay','atm','refund','more'])$(id).disabled=value;for(const id of ['qty','lookup-id','lookup-token'])$(id).disabled=value;for(const i of form.querySelectorAll('input'))i.disabled=value||i.id==='confirm'&&!q||i.id.startsWith('recipient-')&&!q;$('create').disabled=value||!q||!$('confirm').checked;}
function showReceipt(v,p=null,token=''){current=v;lookupToken=p?.role==='guest'?p.token:token;$('result').hidden=false;$('receipt').textContent=v.id+' · '+money(v.total)+' · '+v.quantity+' 副';$('payment-state').textContent=paymentState(v);$('guest-key').hidden=!(p?.role==='guest'&&p.token);$('capability').value=p?.role==='guest'?p.token||'':'';$('clear').hidden=!p||p.status==='pending';$('pay').hidden=!(p?.status==='complete'&&!v.conflict&&!v.authorized&&!v.balance&&!v.refundRequested&&!v.refunded&&!v.authorizationVoided);$('atm').hidden=v.payment!=='ATM';$('refund').hidden=v.conflict||v.refundRequested||v.refunded>0||v.authorizationVoided>0||(!v.authorized&&!v.atmReceived);$('atm-info').textContent='';status.textContent='已讀取訂單。';}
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
  
  s=n;$('identity').hidden=true;$('reload').hidden=false;$('lookup').hidden=false;$('lookup-secret').hidden=false;$('list').hidden=$('claim').hidden=role!=='member';
  if(p&&(p.role!==n.role||p.binding!==n.binding)){status.textContent='有其他身份的原訂單，請使用查詢或會員認領；不會另建新單。';return;}
  if(p){$('pending').hidden=false;$('pending-id').textContent=p.id;status.textContent='請恢復原訂單；不會另建新單。';return;}
  try{snapshot();status.textContent='請確認作品與規格，再取得報價。';}catch(e){if(e.message!=='design_required')throw e;status.textContent=messages.design_required;}
 });
}
function body(){
 const design=Object.fromEntries(['format','version','revision','same','left','right','geometry','palette'].map(k=>[k,d.design[k]]));
 const accessToken=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 return {approvalId:q.approvalId,input:{requestId:crypto.randomUUID(),accessToken,design,render:{...d.render},hardware:form.elements.hardware.value,quantity:q.quantity,delivery:'home',payment:q.payment,recipient:{name:$('recipient-name').value.trim(),phone:$('recipient-phone').value.trim(),email:$('recipient-email').value.trim(),address:$('recipient-address').value.trim()},confirmed:true,paletteVersion:q.paletteVersion,policyVersion:q.policyVersion}};
}
async function recover(active){
 if(!s)throw Error('unauthorized');const v=await resume(s);if(!active())return;
 form.hidden=true;$('summary').hidden=true;$('pending').hidden=false;$('pending-id').textContent=v.id;showReceipt(v,readPending());
}
$('member').onclick=()=>open('member');$('guest').onclick=()=>open('guest');$('reload').onclick=()=>open(selected);
form.onsubmit=e=>e.preventDefault();form.onchange=e=>{if(e.target.id==='confirm')$('create').disabled=busy||!q||!e.target.checked;else if(!e.target.id.startsWith('recipient-'))invalidate();else{$('confirm').checked=false;$('create').disabled=true;}};
$('quote').onclick=()=>run(async active=>{
 if(!s||!d)throw Error('design_required');invalidate();const x=await quoteFor(s,{paletteVersion:d.txContext.paletteVersion,quantity:Number($('qty').value),payment:form.elements.payment.value});if(!active())return;q=x;$('recipient').hidden=false;$('subtotal').textContent=money(x.subtotal);$('shipping').textContent=money(x.shipping);$('total').textContent=money(x.total);$('lead').textContent='製作預估 '+x.leadDaysMin+'–'+x.leadDaysMax+' 天（實際進度以工作室確認為準）。';status.textContent='已取得伺服器報價，請核對。';
});
$('create').onclick=()=>run(async active=>{
 if(!s||!d||!q||!$('confirm').checked)throw Error('invalid_fields');
 const payload=body(),r=payload.input.recipient;if(!r.name||!/^09[0-9]{8}$/.test(r.phone)||!/^\S+@\S+\.\S+$/.test(r.email)||!r.address){status.textContent='請填寫完整的收件資料。';return;}form.hidden=true;$('summary').hidden=true;$('pending').hidden=false;$('pending-id').textContent=payload.input.requestId;
 try{const v=await create(s,payload);if(active())showReceipt(v,readPending());}catch(err){if(active()){let pending;try{pending=readPending();}catch{throw err;}if(!pending){$('pending').hidden=true;form.hidden=false;$('summary').hidden=false;invalidate();status.textContent='尚未建立訂單，請重新取得報價。';return;}}throw err;}finally{for(const id of ['recipient-name','recipient-phone','recipient-email','recipient-address'])$(id).value='';}

});
$('resume').onclick=()=>run(recover);
$('lookup-go').onclick=()=>run(async active=>{if(!s)throw Error('unauthorized');const token=$('lookup-token').value;const v=await detail(s,$('lookup-id').value.trim(),token);if(active()){showReceipt(v,null,token);$('lookup-token').value='';}});
async function page(active,append=false){const v=await list(s,append?cursor:null);if(!active())return;if(!append)$('orders').replaceChildren();cursor=v.nextCursor;$('more').hidden=!cursor;for(const item of v.items){const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=item.id+' · '+money(item.total)+' · '+item.quantity+' 副 · '+paymentState(item);b.onclick=()=>run(async active=>{const latest=await detail(s,item.id);if(active())showReceipt(latest);});$('orders').append(b);}status.textContent=v.items.length?'已讀取會員訂單。':'沒有更多訂單。';}
$('list').onclick=()=>run(a=>page(a));$('more').onclick=()=>run(a=>page(a,true));
$('pay').onclick=()=>run(async active=>{if(!current||!confirm('確認前往綠界付款？請勿重複送出。'))return;$('pay').hidden=true;const f=await reservePayment(s,current);if(!active())return;const node=document.createElement('form');node.method='POST';node.action=f.url;for(const [k,v] of Object.entries(f.fields)){const input=document.createElement('input');input.type='hidden';input.name=k;input.value=v;node.append(input);}document.body.append(node);node.submit();});
$('atm').onclick=()=>run(async active=>{const v=await manage(s,'atm',current.id,lookupToken);if(active())$('atm-info').textContent='銀行 '+v.bankCode+' / 帳號 '+v.account+' / 到期 '+v.expiresOn;});
$('refund').onclick=()=>run(async active=>{if(!confirm('提出退款申請？此操作不代表實際退款。'))return;const v=await manage(s,'refund',current.id,lookupToken);if(active())showReceipt(v,null,lookupToken);});
$('claim').onclick=()=>run(async active=>{const id=$('lookup-id').value.trim(),token=$('lookup-token').value;if(!s||s.role!=='member')throw Error('forbidden');const v=await claim(s,id,token);if(active()){$('lookup-token').value='';const p=readPending();showReceipt(v,p?.role==='member'&&p.id===v.id?p:null);status.textContent='已加入此會員；原訪客憑證失效。';}});
$('clear').onclick=()=>{if(busy)return;try{clearConfirmed();lock('已清除原訂單暫存，可查詢或返回設計室。');}catch(e){status.textContent=messages[e.message]||'尚不能清除。';}};
try{const channel=new BroadcastChannel('cat-account-auth-v1');channel.onmessage=()=>lock('登入狀態已變更，請重新確認。');}catch{}
window.addEventListener('pagehide',()=>lock('請重新確認身份。'));
window.addEventListener('pageshow',e=>{if(e.persisted)lock('請重新確認身份。');});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')lock('請重新確認身份。');});
try{const p=readPending();if(p){selected=p.role;void open(p.role);}}catch(e){lock(messages[e.message]||'暫存異常，請勿另建訂單。');}
