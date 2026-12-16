import {el,orderLabel,showOrder} from './cat-pay-hosted-test-detail.mjs';
// Uses only existing Studio in-memory bearer. No account-table grant, no payment action.
export function mountHostedTestStudio({host,getSession}){
 let epoch=0,detailEpoch=0;
 function reset(){epoch++;detailEpoch++;host.replaceChildren();}
 async function open(){
  reset();const e=epoch,s=getSession();
  const active=()=>{const n=getSession();return e===epoch&&n.epoch===s.epoch&&n.token===s.token&&n.role==='owner'&&n.view==='payment'&&!!s.token;};
  if(!active()||location.protocol!=='https:'||window.parent!==window)return;
  host.append(el('h2','正式站測試訂單・唯讀'),el('p','只核對合成訂單與鎖定設計。沒有付款、退款、製作放行操作。'));
  const status=el('p','正在核對測試資格…'),list=el('div'),detail=el('div'),more=el('button','載入更多'),reload=el('button','重新確認');
  status.setAttribute('role','status');more.type=reload.type='button';more.hidden=true;detail.hidden=true;host.append(status,reload,list,more,detail);
  let cursor=null,busy=false;
  async function call(op,body){
   if(!active()||!['owner-session','owner-list','owner-detail'].includes(op))throw Error('forbidden');
   const r=await fetch('/api/pay-test?action='+op,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+s.token},body:JSON.stringify(body),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(25000)});
   const v=await r.json();if(!r.ok)throw Error(v?.error||'transaction_unavailable');return v;
  }
  async function inspect(id){const d=++detailEpoch;try{const o=await call('owner-detail',{id});if(!active()||d!==detailEpoch)return;if(o.id!==id)throw Error('invalid_receipt');await showOrder(detail,o,()=>active()&&d===detailEpoch,{owner:true});}catch{if(active()&&d===detailEpoch){detail.replaceChildren();detail.hidden=true;status.textContent='訂單或管理員資格尚未確認。';}}}
  async function load(append=false){
   if(busy)return;busy=true;more.disabled=reload.disabled=true;
   try{
    if(!append){detailEpoch++;detail.replaceChildren();detail.hidden=true;list.replaceChildren();cursor=null;const q=await call('owner-session',{});if(q.testOnly!==true||q.role!=='owner'||q.externalPayments!==false||q.manufacturingReleased!==false)throw Error('forbidden');}
    const v=await call('owner-list',{cursor});if(!active())return;if(!Array.isArray(v.items))throw Error('invalid_receipt');
    for(const o of v.items){const b=el('button',orderLabel(o)+' · '+o.id);b.type='button';b.className='order';b.onclick=()=>inspect(o.id);list.append(b);}
    if(!append&&!v.items.length)list.append(el('p','目前沒有測試訂單。'));
    cursor=v.nextCursor;more.hidden=!cursor;status.textContent='已確認指定測試管理者。';
   }catch{if(active()){detailEpoch++;list.replaceChildren();detail.replaceChildren();detail.hidden=true;more.hidden=true;status.textContent='測試入口未開放或管理員資格未確認。';}}
   finally{busy=false;if(active())more.disabled=reload.disabled=false;}
  }
  more.onclick=()=>load(true);reload.onclick=()=>load();await load();
 }
 return Object.freeze({open,reset});
}
