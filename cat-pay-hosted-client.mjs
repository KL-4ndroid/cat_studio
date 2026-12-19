import {memberSession,memberCall} from './cat-pay-hosted-test-client.mjs';
import {el,orderLabel,showOrder} from './cat-pay-hosted-test-detail.mjs';
const $=id=>document.getElementById(id);let session=null,cursor=null,epoch=0,busy=false,detailEpoch=0;
const status=s=>$('payStatus').textContent=s;
function clear(){epoch++;detailEpoch++;session=null;cursor=null;for(const id of ['payList','payDetail']){$(id).replaceChildren();$(id).hidden=true;}$('payMore').hidden=true;}
async function details(id,e){const d=++detailEpoch;try{const fresh=await memberSession();if(e!==epoch||d!==detailEpoch)return;if(fresh.context!==session.context||fresh.binding!==session.binding)throw Error('request_conflict');const v=await memberCall('member-detail',{id},fresh);if(e!==epoch||d!==detailEpoch)return;if(v.id!==id)throw Error('invalid_receipt');await showOrder($('payDetail'),v,()=>e===epoch&&d===detailEpoch);}
catch{if(e===epoch&&d===detailEpoch){clear();status('身份或訂單尚未確認，請重新登入或查詢。');}}}
async function run(more=false){
 if(busy)return;busy=true;if(!more)clear();const e=epoch;
 try{
  const s=await memberSession();if(e!==epoch)return;
  if(more&&(!session||s.context!==session.context||s.binding!==session.binding))throw Error('request_conflict');session=s;
  const v=await memberCall('member-list',{cursor:more?cursor:null},s);if(e!==epoch)return;if(!Array.isArray(v.items))throw Error('invalid_receipt');
  const host=$('payList');if(!more)host.replaceChildren(el('h2','我的測試訂單'));
  for(const o of v.items){const b=el('button',orderLabel(o));b.type='button';b.className='pay-hosted-order';const date=typeof o.createdAt==='string'&&Number.isFinite(Date.parse(o.createdAt))?new Intl.DateTimeFormat('zh-TW',{dateStyle:'medium',timeZone:'Asia/Taipei'}).format(new Date(o.createdAt)):'日期未提供';b.prepend(el('strong','客製貓咪耳環 · '));b.append(el('small',date+' · '+(Number.isInteger(o.quantity)&&o.quantity>=1&&o.quantity<=5?o.quantity+' 副':'數量請查看明細')),el('small',o.id));b.onclick=()=>details(o.id,e);host.append(b);}
  if(!more&&!v.items.length)host.append(el('p','目前沒有測試訂單。'));
  cursor=v.nextCursor;host.hidden=false;$('payMore').hidden=!cursor;status('已確認測試會員。所有訂單均不收款、不放行製作。');
 }catch(err){if(e===epoch){clear();status(err.message==='unauthorized'?'請先登入指定測試會員。':'測試訂單服務尚未開放、資格不足或暫時無法確認。');}}finally{busy=false}
}
$('payReload').onclick=()=>run();$('payMore').onclick=()=>run(true);
try{const c=new BroadcastChannel('cat-account-auth-v1');c.onmessage=()=>{clear();status('登入狀態已變更，請重新確認。');};}catch{}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){clear();status('請重新確認登入狀態。');}});
window.addEventListener('pagehide',clear);window.addEventListener('pageshow',e=>{if(e.persisted)void run();});void run();
