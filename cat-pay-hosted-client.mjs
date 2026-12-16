// Future read-only member order page. Current deployed discovery always disables it.
const $=id=>document.getElementById(id);
const pay={pending:'等待付款',failed:'付款未完成',cancelled:'已取消',expired:'已逾期',paid:'付款已確認',late_paid:'異常入帳・待核對',refunded:'已退款'};
const work={unreviewed:'待核對作品',reviewed:'設計已核對',making:'製作中',checked:'品質檢查完成',shipped:'已出貨',held:'暫停'};
let context=null,cursor=null,epoch=0,busy=false;
const text=(tag,s)=>{const n=document.createElement(tag);n.textContent=s;return n;};
function clear(){epoch++;context=null;cursor=null;$('payList').replaceChildren();$('payDetail').replaceChildren();$('payList').hidden=true;$('payDetail').hidden=true;$('payMore').hidden=true;}
async function request(path,action,body=null,ctx=null){
 const r=await fetch(path+'?action='+action,body===null?{method:'GET',credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)}:{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json',...(ctx?{'x-cat-account-context':ctx}:{})},body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
 const v=await r.json();if(!r.ok)throw Error(v.error||'order_unavailable');return v;
}
async function confirmSession(){
 const s=await request('./api/account','status',{});if(s.authenticated!==true||!/^[a-f0-9]{64}$/.test(s.context||''))throw Error('unauthorized');return s.context;
}
const status=s=>$('payStatus').textContent=s;
function orderText(o){return (pay[o.state?.paymentState]||'待確認')+' · '+(work[o.state?.workState]||'待確認')+' · NT$'+o.total.toLocaleString('zh-TW');}
async function details(id,e){
 try{
  const v=await request('./api/checkout','member-detail',{id},context);
  if(e!==epoch)return;
  const host=$('payDetail');host.replaceChildren(text('h2','訂製詳細資料'),text('p',v.id),text('p',orderText(v)),text('p','數量：'+v.quantity+' 副'),text('p','付款方式：'+v.payment));
  const ol=text('ol','');ol.className='pay-hosted-progress';
  for(const label of ['付款','核對','製作','品檢','出貨'])ol.append(text('li',label));
  const valid=v.state.paymentState==='paid'&&v.state.workState!=='held',i=['unreviewed','reviewed','making','checked','shipped'].indexOf(v.state.workState);
  if(valid&&i>=0)Array.from(ol.children).forEach((n,j)=>{if(j<=i)n.dataset.done='true';if(j===i)n.setAttribute('aria-current','step');});
  host.append(ol);host.hidden=false;
 }catch{if(e===epoch){clear();status('身份或訂單狀態尚未確認，請重新登入或確認。');}}
}
async function list(e,more=false){
 const r=await request('./api/checkout','member-list',{cursor:more?cursor:null},context);
 if(e!==epoch)return;
 if(!Array.isArray(r.items))throw Error('order_unavailable');
 const host=$('payList');if(!more)host.replaceChildren(text('h2','訂單清單'));
 for(const o of r.items){const button=text('button',orderText(o));button.type='button';button.className='pay-hosted-order';button.append(text('small',o.id));button.onclick=()=>details(o.id,e);host.append(button);}
 if(!more&&!r.items.length)host.append(text('p','目前沒有訂單。'));
 cursor=r.nextCursor;host.hidden=false;$('payMore').hidden=!cursor;status('已確認會員訂單。');
}
async function run(more=false){
 if(busy)return;busy=true;
 if(!more)clear();const e=epoch;
 try{
  if(!more){const caps=await request('./api/checkout','capabilities');if(e!==epoch)return;if(caps.enabled!==true||caps.memberOrders!==true){status('訂製服務尚未開放。你仍可自由創作或管理原有作品。');return;}const next=await confirmSession();if(e!==epoch)return;context=next;}
  await list(e,more);
 }catch(err){if(e===epoch){clear();status(err.message==='unauthorized'?'請先登入會員帳號。':'訂單服務暫時無法確認。');}}finally{busy=false;}
}
$('payReload').onclick=()=>run();$('payMore').onclick=()=>run(true);
try{const channel=new BroadcastChannel('cat-account-auth-v1');channel.onmessage=()=>{clear();status('登入狀態已變更，請重新確認。');};}catch{}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){clear();status('請重新確認登入狀態。');}});
window.addEventListener('pagehide',clear);window.addEventListener('pageshow',e=>{if(e.persisted){clear();status('請重新確認登入狀態。');}});
void run();
