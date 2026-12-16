import {rehearsalCall,localRehearsalOrders} from './cat-pay-rehearsal-client.mjs';
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const money=x=>'NT$ '+Number(x).toLocaleString('zh-TW');
const payments={pending:'等待付款',failed:'付款未完成',cancelled:'已取消',expired:'已逾期',paid:'演練已付款',late_paid:'異常入帳・暫停',refunded:'演練已退款'};
const work={unreviewed:'待核對',reviewed:'設計已核對',making:'製作演練中',checked:'品檢完成',shipped:'出貨演練完成',held:'暫停'};
const labels={cancel:'取消未付款訂單',refund_request:'申請全額退款',atm_issue:'演練 ATM 取號',paid:'演練入帳',failed:'演練信用卡失敗',expire:'確認已逾期',refund_confirm:'演練退款確認',reconcile:'對帳相符',refund_approve:'核准退款',review:'核對鎖定設計',start:'開始製作演練',quality:'完成品檢演練',ship:'完成出貨演練'};
const state={token:null,current:null,rows:[],cursor:null,busy:false,pendingEvent:null};
function error(t=''){$('rehearsal-error').textContent=t;$('rehearsal-error').hidden=!t;}
function failure(e){const messages={not_found:'找不到訂單或沒有此權限。',forbidden:'此演練身份沒有操作權限。',stale_revision:'訂單已由其他操作更新，請重新查詢。',invalid_transition:'目前訂單狀態不允許此操作。',event_conflict:'操作識別衝突，請重新查詢。',provider_reference_conflict:'交易識別已使用，請重新查詢。',rehearsal_unavailable:'本機資料庫尚未就緒，或暫時無法連線。'};error(messages[e.message]||'操作未完成，請確認本機演練環境及憑證。');}
async function run(fn){if(state.busy)return;state.busy=true;error();try{await fn();}catch(e){failure(e);}finally{state.busy=false;}}
function button(text,fn,cls='secondary'){const b=el('button',text,cls);b.type='button';b.onclick=fn;return b;}
function clearIdentity(){if(state.busy)return;state.token=null;state.current=null;state.rows=[];state.cursor=null;state.pendingEvent=null;$('rehearsal-token').value='';$('rehearsal-id').value='';renderRows();renderDetail();error();}
function selectedToken(){return $('rehearsal-token').value.trim()||state.token;}
async function detail(id,token){
 if(!token)throw Error('not_found');
 const o=await rehearsalCall('detail',{id},token);
 if(o?.mode!=='rehearsal'||o.state?.manufacturingReleased!==false)throw Error('rehearsal_unavailable');
 if(state.token!==token){state.rows=[];state.cursor=null;renderRows();}
 if(state.current?.id!==id||state.token!==token)state.pendingEvent=null;
 state.current=o;state.token=token;$('rehearsal-id').value=id;$('rehearsal-token').value='';renderDetail();
}
function renderLocal(){
 const root=$('rehearsal-local');root.replaceChildren();
 let rows;try{rows=localRehearsalOrders();}catch{error('無法讀取本機訂單憑證。');return;}
 if(!rows.length)root.append(el('p','尚無本分頁訂單。','muted'));
 for(const r of [...rows].reverse())root.append(button(r.id,()=>run(()=>detail(r.id,r.member?selectedToken():r.token)),'mock-order'));
}
async function list(next=false){
 const token=selectedToken();if(!token)throw Error('not_found');
 const cursor=next?state.cursor:null;
 const v=await rehearsalCall('list',{cursor},token);
 if(!Array.isArray(v.items))throw Error('rehearsal_unavailable');
 if(state.token!==token){state.current=null;state.pendingEvent=null;renderDetail();}
 state.token=token;$('rehearsal-token').value='';
 state.rows=next?[...state.rows,...v.items]:v.items;state.cursor=v.nextCursor;renderRows();
}
function renderRows(){
 const root=$('rehearsal-rows');root.replaceChildren();
 if(!state.rows.length)root.append(el('p','尚未取得清單。','muted'));
 for(const o of state.rows){const b=button((payments[o.state.paymentState]||'狀態待核對')+' · '+money(o.total),()=>run(()=>detail(o.id,state.token)),'mock-order');b.append(el('span',o.id));root.append(b);}
 $('rehearsal-more').hidden=!state.cursor;
}
function available(o){
 const s=o.state,r=o.viewerRole,p=s.paymentState,w=s.fulfillment,f=s.refundState,ready=p==='paid'&&s.reconcileState==='matched'&&f==='none',events=[];
 if(r==='guest'||r==='member'){
  if(['pending','failed'].includes(p)&&s.received===0)events.push('cancel');
  if(['paid','late_paid'].includes(p)&&f==='none'&&w!=='shipped'&&s.received>s.refunded)events.push('refund_request');
 }
 if(r==='provider'){
  if(o.payment==='ATM'&&p==='pending'&&!s.atm)events.push('atm_issue');
  if(['pending','failed','cancelled','expired'].includes(p)&&s.received===0&&(o.payment!=='ATM'||s.atm))events.push('paid');
  if(o.payment==='Credit'&&p==='pending')events.push('failed');
  if(p==='pending'&&s.atm&&Date.parse(s.atm.expiresAt)<=Date.now())events.push('expire');
  if(f==='approved'&&s.reconcileState==='matched')events.push('refund_confirm');
 }
 if(r==='owner'){
  if(['paid','late_paid','refunded'].includes(p))events.push('reconcile');
  if(f==='requested'&&s.reconcileState==='matched')events.push('refund_approve');
  if(ready){const e={unreviewed:'review',reviewed:'start',making:'quality',checked:'ship'}[w];if(e)events.push(e);}
 }
 return events;
}
function eventFor(o,kind,mismatch=false){
 const s=o.state,e={eventId:crypto.randomUUID(),expected:s.revision,kind,amount:null,reference:null};
 if(kind==='paid'){e.amount=o.total;e.reference='SIM-TRADE-'+o.id.toUpperCase();}
 if(kind==='reconcile'){e.amount=s.received+(mismatch?1:0);e.reference=s.providerReference;}
 if(kind==='refund_request')e.amount=s.received-s.refunded;
 if(kind==='refund_confirm'){e.amount=s.refundAmount;e.reference='SIM-REFUND-'+o.id.toUpperCase();}
 if(kind==='review')e.reference=o.designHash;
 return e;
}
async function apply(kind,mismatch=false){
 const o=state.current,token=state.token;if(!o||!token)return;
 const event=eventFor(o,kind,mismatch),signature=JSON.stringify([o.id,kind,mismatch,o.state.revision]);
 if(state.pendingEvent&&state.pendingEvent.signature!==signature)throw Error('request_conflict');
 if(!state.pendingEvent)state.pendingEvent={signature,event};
 try{
  const result=await rehearsalCall('apply',{id:o.id,event:state.pendingEvent.event},token);
  if(result?.mode!=='rehearsal'||result.state?.manufacturingReleased!==false)throw Error('rehearsal_unavailable');
  state.current=result;state.pendingEvent=null;renderDetail();
 }catch(e){
  if(['not_found','forbidden','stale_revision','invalid_transition','event_conflict','provider_reference_conflict','invalid_amount','invalid_reference'].includes(e.message))state.pendingEvent=null;
  throw e;
 }
}
function renderDetail(){
 const root=$('rehearsal-detail-panel');root.replaceChildren();const o=state.current;if(!o){root.append(el('p','請先選擇訂單。'));return;}
 const s=o.state;root.append(el('p',o.id,'mock-order-id'),el('p',payments[s.paymentState]||'狀態待核對','mock-state'));
 const progress=el('ol',undefined,'mock-progress');progress.setAttribute('aria-label','演練訂製進度');
 const track=[['paid','付款確認'],['reviewed','核對作品'],['making','製作'],['checked','品檢'],['shipped','出貨']];
 const steps=['unreviewed','reviewed','making','checked','shipped'];
 const activeIndex=s.paymentState==='paid'?Math.max(0,steps.indexOf(s.fulfillment)):-1;
 const halted=['cancelled','expired','late_paid','refunded','failed'].includes(s.paymentState)||s.fulfillment==='held'||s.refundState!=='none'||s.reconcileState==='mismatch';
 for(const [i,[key,label]] of track.entries()){const li=el('li',label);if(!halted&&i<=activeIndex)li.dataset.done='true';if(!halted&&i===activeIndex)li.setAttribute('aria-current','step');progress.append(li);}
 root.append(progress);
 if(halted)root.append(el('p','目前訂單暫停或已結束，請以實際付款、退款及製作狀態為準。','muted'));
 if(o.viewerRole==='guest'&&state.token){
  const recovery=el('details');recovery.append(el('summary','保存此筆演練訂單查詢憑證'));
  recovery.append(el('p','憑證僅適用此筆訂單。請勿公開、放入網址或傳給他人。此處是本機合成資料，不是正式會員帳密。','muted'));
  recovery.append(button('下載本筆演練查詢憑證',()=>{const payload={mode:'rehearsal',id:o.id,accessToken:state.token};const url=URL.createObjectURL(new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}));const a=el('a');a.href=url;a.download='CAT-rehearsal-access-'+o.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}));
  root.append(recovery);
 }
 const d=el('dl'),rows=[['演練身份',o.viewerRole],['數量',o.quantity+' 副'],['付款方式',o.payment],['訂單金額',money(o.total)],['演練入帳',money(s.received)],['演練退款',money(s.refunded)],['對帳',s.reconcileState],['製作',work[s.fulfillment]||'待核對'],['版本',String(s.revision)]];
 if(o.hardware)rows.push(['配戴方式',o.hardware==='clip'?'斑斑耳夾':'耳針'],['珍珠',o.render?.pearls?'有':'無'],['鎖定設計雜湊',o.designHash]);
 if(s.atm)rows.push(['合成 ATM 識別',s.atm.reference],['演練到期',s.atm.expiresAt],['轉帳','不可實際轉帳']);
 for(const [k,v] of rows){const r=el('div');r.append(el('dt',k),el('dd',v));d.append(r);}root.append(d);
 root.append(button('重新查詢此訂單',()=>run(async()=>{await detail(o.id,state.token);state.pendingEvent=null;})));
 for(const kind of available(o)){root.append(button(labels[kind],()=>run(()=>apply(kind)),''));if(kind==='reconcile')root.append(button('演練對帳不符',()=>run(()=>apply(kind,true))));}
 if(o.viewerRole==='owner'&&o.design){root.append(button('下載鎖定設計 JSON',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({mode:'rehearsal',design:o.design,designHash:o.designHash,render:o.render,hardware:o.hardware,quantity:o.quantity},null,2)],{type:'application/json'}));const a=el('a');a.href=url;a.download=o.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}));}
 root.append(el('h2','伺服器操作歷史'));const h=el('ol',undefined,'mock-history');for(const e of o.history||[])h.append(el('li',(labels[e.kind]||e.kind)+' · '+e.at));root.append(h);
}
$('rehearsal-list').onclick=()=>run(()=>list());
$('rehearsal-more').onclick=()=>run(()=>list(true));
$('rehearsal-detail').onclick=()=>run(()=>detail($('rehearsal-id').value.trim(),selectedToken()));
$('rehearsal-logout').onclick=clearIdentity;
renderLocal();renderRows();renderDetail();
