import {txCall,txAuth,txLocalOrders,txMarkClaimed} from './cat-pay-tx-client.mjs';
import {mountTxWorkbench} from './cat-pay-tx-workbench.mjs';
const $=id=>document.getElementById(id);
let authenticated=false,actorId=null,epoch=0,panel=null,busy=false;
const params=new URLSearchParams(location.search),role=params.get('role')||'guest';
if(location.protocol!=='http:'||location.hostname!=='127.0.0.1'||!['guest','member','owner'].includes(role)){
 $('tx-login').hidden=true;$('tx-back').hidden=true;$('tx-host').textContent='交易候選僅供本機隔離環境使用。';
}else{
 $('tx-heading').textContent=role==='owner'?'工作室訂單管理':role==='member'?'會員訂單':'訪客訂單';
 $('tx-login').hidden=role==='guest';
 const status=t=>$('tx-login-status').textContent=t;
 function reset(){epoch++;authenticated=false;actorId=null;panel?.destroy();panel=null;$('tx-password').value='';}
 function mount(){
  const e=epoch;const active=()=>e===epoch&&(role==='guest'||authenticated);
  panel=mountTxWorkbench({host:$('tx-host'),role,isActive:active,localOrders:txLocalOrders,onClaim:txMarkClaimed,call:async(op,body)=>{
   if(!active())throw Error('unauthorized');
   try{return op==='guest-detail'?await txCall('guest','detail',body):await txCall(role,op,body,null,actorId);}
   catch(err){if(active()&&err.message==='unauthorized'&&role!=='guest'){reset();status('登入已失效，請重新登入。');}throw err;}
  }});void panel.refresh();
 }
 async function run(fn){if(busy)return;busy=true;$('tx-connect').disabled=true;$('tx-disconnect').disabled=true;try{await fn();}catch{reset();status('本機身份尚未確認，請檢查測試帳號與隔離服務。');}finally{busy=false;$('tx-connect').disabled=false;$('tx-disconnect').disabled=false;}}
 $('tx-connect').onclick=()=>run(async()=>{const email=$('tx-email').value.trim(),password=$('tx-password').value;reset();const v=await txAuth('login',{email,password,role});if(v.authenticated!==true||v.role!==role)throw Error('unauthorized');actorId=v.userId;authenticated=true;status('已登入本機測試帳號。');mount();});
 $('tx-disconnect').onclick=()=>run(async()=>{reset();await txAuth('logout');status('已登出本機測試帳號。');});
 if(role==='guest')mount();else void run(async()=>{const v=await txAuth('session');if(v.authenticated===true&&v.role===role){actorId=v.userId;authenticated=true;status('已登入本機測試帳號。');mount();}else status('請登入本機測試帳號。');});
 window.addEventListener('pagehide',reset);
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
}
