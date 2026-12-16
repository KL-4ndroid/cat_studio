import {txCall,txLocalOrders,txMarkClaimed} from './cat-pay-tx-client.mjs';
import {mountTxWorkbench} from './cat-pay-tx-workbench.mjs';
const $=id=>document.getElementById(id);
let jwt=null,epoch=0,panel=null;
const params=new URLSearchParams(location.search),role=params.get('role')||'guest';
if(location.protocol!=='http:'||location.hostname!=='127.0.0.1'||!['guest','member','owner'].includes(role)){
 $('tx-login').hidden=true;$('tx-back').hidden=true;$('tx-host').textContent='交易候選僅供本機隔離環境使用。';
}else{
 $('tx-heading').textContent=role==='owner'?'工作室訂單管理':role==='member'?'會員訂單':'訪客訂單';
 $('tx-login').hidden=role==='guest';
 function reset(){epoch++;jwt=null;panel?.destroy();panel=null;$('tx-jwt').value='';}
 function mount(){
  const e=epoch;const active=()=>e===epoch&&(role==='guest'||!!jwt);
  panel=mountTxWorkbench({host:$('tx-host'),role,isActive:active,localOrders:txLocalOrders,onClaim:txMarkClaimed,call:(op,body)=>{
   if(!active())throw Error('unauthorized');return op==='guest-detail'?txCall('guest','detail',body):txCall(role,op,body,jwt);
  }});void panel.refresh();
 }
 $('tx-connect').onclick=()=>{const token=$('tx-jwt').value.trim();reset();if(!token){$('tx-login-status').textContent='請輸入本機測試身份憑證。';return;}jwt=token;$('tx-login-status').textContent='身份由本機 Supabase 與交易 RPC 驗證。';mount();};
 $('tx-disconnect').onclick=()=>{reset();$('tx-login-status').textContent='已清除身份及畫面資料。';};
 if(role==='guest')mount();
 window.addEventListener('pagehide',reset);
}
