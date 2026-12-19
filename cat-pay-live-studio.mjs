// CFG06-B5 owner-only order management candidate; no payment mutation or manufacturing route.
import {mountOrderPreview} from './cat-pay-live-preview.mjs';
import {validReceipt} from './cat-pay-live-client.mjs';
const ID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const HASH=/^[a-f0-9]{64}$/;
const node=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e;};
const btn=(t,f)=>{const e=node('button',t);e.type='button';e.onclick=f;return e;};
const amt=n=>'NT$ '+n.toLocaleString('zh-TW');
const state={reserved:'等待證據',observed:'已取得證據',unknown_or_failed:'結果不明'};
const errors={unauthorized:'登入已失效。',forbidden:'無權限。',cfg_reauthentication_required:'請以密碼重新登入後再操作。',checkout_disabled:'正式服務尚未開放。',not_found:'服務尚未開放或找不到此訂單。',query_unavailable:'查詢未確認，請重新讀取訂單與查詢紀錄，不要自動重送。',review_conflict:'證據或設計版本已變更，不可審核。',revision_conflict:'版本已變更，請重新讀取。'};
export function mountLiveStudio({host,getSession}){
 let epoch=0,controller=null,lifecycle=null;
 function reset(){epoch++;lifecycle?.abort();lifecycle=null;controller?.abort();controller=null;host.replaceChildren();}
 async function open(){
  reset();const e=epoch,s=getSession(),active=()=>{const n=getSession();return e===epoch&&s.token&&n.token===s.token&&n.epoch===s.epoch&&n.role==='owner'&&n.view==='payment';};
  if(!active()||location.protocol!=='https:'||window.parent!==window)return;
  lifecycle=new AbortController();const lifecycleSignal=lifecycle.signal;
  let busy=false,cursor=null,current=null,visibilityEpoch=0,previewController=null;
  lifecycleSignal.addEventListener('abort',()=>previewController?.abort(),{once:true});
  const status=node('p','請讀取訂單。');status.setAttribute('role','status');
  const list=node('section'),detail=node('section'),privateBox=node('section');const input=node('input');input.maxLength=36;input.autocomplete='off';const label=node('label','訂單 ID');label.append(input);
  const reload=btn('讀取訂單列表',()=>run(()=>page(false))),more=btn('更多訂單',()=>run(()=>page(true)));more.hidden=true;
  const read=btn('讀取指定訂單',()=>run(()=>order(input.value.trim())));
  host.append(node('h2','客製訂單管理'),node('p','正式服務候選；出貨、請款、退款執行及製作放行尚未開放。'),reload,more,list,label,read,status,detail,privateBox);
  const wipe=()=>privateBox.replaceChildren();
  async function call(action,data){if(!active())throw Error('unauthorized');controller=new AbortController();const r=await fetch('/api/checkout?action=owner-'+action,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+s.token},body:JSON.stringify(data),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(25000)])});const v=await r.json();if(!active())throw Error('unauthorized');if(!r.ok)throw Error(v?.error||'ledger_unavailable');return v;}
  function toggle(){for(const b of host.querySelectorAll('button'))b.disabled=busy;input.disabled=busy;}
  async function run(fn){if(busy||!active())return;busy=true;wipe();toggle();try{await fn();}catch(err){if(active()){current=null;previewController?.abort();detail.replaceChildren();status.textContent=errors[err.message]||'操作尚未確認，請重新讀取。';}}finally{busy=false;if(active())toggle();}}
  async function page(append){const v=await call('list',{cursor:append?cursor:null,limit:20});if(!Array.isArray(v?.items)||v.items.length>20||v.nextCursor!==null&&(!ID.test(v.nextCursor)||v.nextCursor!==v.items.at(-1)?.id))throw Error('ledger_unavailable');if(!append)list.replaceChildren();for(const raw of v.items){const x=validReceipt(raw,raw.id);list.append(btn(x.id+' · '+amt(x.total),()=>run(()=>order(x.id))));}cursor=v.nextCursor;more.hidden=!cursor;status.textContent=v.items.length?'已讀取訂單。':'沒有更多訂單。';}
  async function order(id){if(!ID.test(id))throw Error('invalid_fields');const v=await call('order',{id}),o=validReceipt(v?.order,id),p=v?.work?.packet;if(v.manufacturingReleased!==false||p?.sourceOrderId!==id||p.manufacturingReleased!==false||p.kind!=='CAT-PAY-WORK-PREVIEW'||!HASH.test(v.work.packetHash||'')||!Array.isArray(v.evidence)||v.evidence.length>20||!Array.isArray(v.queries)||v.queries.length>20)throw Error('ledger_unavailable');previewController?.abort();previewController=new AbortController();current=v;input.value=id;detail.replaceChildren(node('h3','交易 '+v.tradeNo),node('p',amt(o.total)+' · '+o.payment+' · '+o.quantity+' 副'),node('p','授權 '+amt(o.authorized)+' / 請款 '+amt(o.captured)+' / ATM '+amt(o.atmReceived)+' / 退款 '+amt(o.refunded)),node('p','已確認交易餘額 '+amt(o.balance)+(o.conflict?' · 證據異常':'')+(o.refundRequested?' · 已申請退款':'')),node('p','銀行撥款未驗證 · 製作未放行 · 版本 '+o.revision),node('h3','顏料與設計資料'),node('p',(p.hardware==='clip'?'耳夾':'耳針')+' · '+p.quantity+' 副'));
   const art=node('section');detail.append(art);mountOrderPreview(art,p,previewController.signal);
   for(const side of ['left','right']){const rows=p.materials?.[side];if(!Array.isArray(rows))throw Error('ledger_unavailable');detail.append(node('h4',side==='left'?'左耳':'右耳'));for(const m of rows)detail.append(node('p',String(m.code||m.id)+' · '+String(m.name||'')+' · '+String(m.hex||'')));}
   const design=node('details');design.append(node('summary','檢視原始設計資料'),node('pre',JSON.stringify(p.design,null,2)));detail.append(design,node('h3','查詢紀錄'));
   for(const q of v.queries)detail.append(node('p',q.kind+' · '+(state[q.state]||'未知')+' · '+q.createdAt+(q.failureStage?' · '+q.failureStage:'')));
   detail.append(node('h3','交易證據'));for(const ev of v.evidence)detail.append(node('p',ev.source+' · '+ev.classification+' · '+ev.createdAt));
   for(const kind of (o.payment==='Credit'?['payment','credit_detail']:['payment']))detail.append(btn(kind==='payment'?'查詢付款證據':'查詢信用卡明細',()=>run(async()=>{if(!confirm('確認發出一次查詢？'))return;await call('query',{id,eventId:crypto.randomUUID(),kind});await order(id);})));
   detail.append(node('p',v.review?.current?'設計已審核（未放行）':'待設計審核'));
   if(!o.conflict&&!o.refundRequested&&o.balance===o.total&&!v.review?.current)detail.append(btn('確認設計審核（非製作放行）',()=>run(async()=>{if(!confirm('核對雙耳設計及材料，確認僅審核設計？'))return;await call('review',{id,eventId:crypto.randomUUID(),expected:o.revision,packetHash:v.work.packetHash,confirmation:'REVIEW_DESIGN_ONLY'});await order(id);})));
   if(v.recipientAvailable)detail.append(btn('查看客服用收件資訊',()=>run(async()=>{if(!confirm('確認因客服需求查看收件資訊？此操作會留下紀錄。'))return;const visibleAt=visibilityEpoch;if(document.visibilityState!=='visible')return;const r=await call('recipient',{id,eventId:crypto.randomUUID(),purpose:'customer_support'});if(!active()||document.visibilityState!=='visible'||visibleAt!==visibilityEpoch)return;privateBox.replaceChildren(node('h3','收件資料'),...['name','phone','email','address'].map(k=>node('p',String(r[k]||''))),btn('隱藏收件資料',wipe));})));
   status.textContent='已讀取最新資料。';
  }
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&active()){visibilityEpoch++;wipe();}},{signal:lifecycleSignal});
  window.addEventListener('pagehide',()=>{if(active())reset();},{once:true,signal:lifecycleSignal});toggle();
 }
 return {open,reset};
}
