// CFG05-E1: Owner-only opt-in diagnostics. Existing /api/checkout remains hard-off.
// No provider form, payment action, real work release, persisted token or PII.
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i,HASH=/^[a-f0-9]{64}$/;
const states={pending:'等待付款證據',awaiting_confirmation:'等待交易確認',matched_evidence_candidate:'雙來源證據一致（僅診斷）',exception:'對帳異常，維持暫停',cancelled:'本地取消',expired:'本地到期',late_evidence:'延遲付款證據，需人工確認'};
const errors={not_found:'交易中心尚未開放，或找不到這筆訂單。',forbidden:'沒有操作權限。',unauthorized:'登入已失效。',revision_conflict:'版本已變更，請重新讀取後再確認。',review_conflict:'目前證據不符合審核或預覽條件。',closure_conflict:'目前狀態無法取消。',expiry_unverified:'尚不能判定到期。',query_limit:'查詢過於頻繁或已達配額。',query_deferred:'外部交易查詢尚未開放。'};
const el=(tag,t)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;return e};
const button=t=>{const b=el('button',t);b.type='button';return b};
function checked(v,id){
 if(v?.orderId!==id||!UUID.test(id)||!/^CP[A-Z0-9]{16}$/.test(v.tradeNo||'')||!Number.isSafeInteger(v.total)||v.total<1||v.total>1000000||!['Credit','ATM'].includes(v.payment)||!Number.isInteger(v.revision)||v.revision<0||v.revision>1000||!Object.hasOwn(states,v.paymentState)||!['open','cancelled','expired'].includes(v.closure)||!['unverified','matched_candidate','conflict'].includes(v.reconcileState)||!['held','reviewed_preview'].includes(v.workState)||!Number.isInteger(v.evidenceCount)||v.evidenceCount<0||v.evidenceCount>32||!HASH.test(v.designHash||'')||!HASH.test(v.manifestHash||'')||v.received!==0||v.canPersistPayment!==false||v.manufacturingReleased!==false||v.acceptNewPayments!==false)throw Error('ledger_unavailable');
 if(v.workState==='reviewed_preview'&&(v.paymentState!=='matched_evidence_candidate'||v.reconcileState!=='matched_candidate'||v.closure!=='open'))throw Error('ledger_unavailable');
 return v;
}
export function mountProductionCandidateStudio({host,getSession}){
 let epoch=0,controller=null;
 function reset(){epoch++;controller?.abort();controller=null;host.replaceChildren();}
 async function open(){
  reset();const e=epoch,s=getSession(),active=()=>{const n=getSession();return e===epoch&&n.epoch===s.epoch&&n.token===s.token&&n.role==='owner'&&n.view==='payment'&&!!s.token};
  if(!active()||location.protocol!=='https:'||window.parent!==window)return;
  let busy=false,current=null,pending=null;
  const status=el('p','請輸入隔離測試訂單 ID。');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const label=el('label','訂單 ID'),input=el('input');input.type='text';input.autocomplete='off';input.spellcheck=false;input.maxLength=36;label.append(input);
  const read=button('讀取訂單'),retry=button('以原審核請求重試'),discard=button('清除待確認請求');
  const result=el('section'),preview=el('section');retry.hidden=discard.hidden=true;
  host.append(el('h2','正式交易候選｜管理驗收'),el('p','僅隔離診斷。正式收款、退款與製作均關閉；請勿使用顧客資料。'),label,read,retry,discard,status,result,preview);
  const toggle=()=>{for(const b of host.querySelectorAll('button'))b.disabled=busy;input.disabled=busy||!!pending;read.disabled=busy||!!pending;retry.hidden=discard.hidden=!pending;for(const b of result.querySelectorAll('button'))b.disabled=busy||!!pending;};
  async function call(op,data){
   if(!active())throw Error('unauthorized');
   controller=new AbortController();
   const r=await fetch('/api/checkout?action=candidate-'+op,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+s.token},body:JSON.stringify(data),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(20000)])});
   const v=await r.json();if(!r.ok)throw Error(Object.hasOwn(errors,v?.error)?v.error:'ledger_unavailable');return v;
  }
  function render(){
   result.replaceChildren();preview.replaceChildren();if(!current)return;
   const v=current;
   result.append(el('h3','交易診斷'),el('p','交易編號：'+v.tradeNo),el('p','NT$ '+v.total.toLocaleString('zh-TW')+' · '+(v.payment==='Credit'?'信用卡':'ATM')),el('p',states[v.paymentState]),el('p','證據 '+v.evidenceCount+' 筆 · 版本 '+v.revision),el('p',v.workState==='reviewed_preview'?'人工審核完成；僅可預覽':'製作暫停'));
   const query=button('查詢交易證據');query.onclick=()=>run(async()=>{current=checked(await call('query',{id:v.orderId}),v.orderId);render();status.textContent='已更新診斷；不代表正式入帳。';});result.append(query);
   if(v.paymentState==='matched_evidence_candidate'&&v.workState==='held'){
    const review=button('確認設計與材料審核');review.onclick=()=>mutate('review',{designHash:v.designHash,manifestHash:v.manifestHash});result.append(review);
   }
   if(v.closure==='open'&&v.paymentState==='pending'){
    const cancel=button('本地取消（非退款）');cancel.onclick=()=>mutate('cancel',{});result.append(cancel);
    if(v.payment==='ATM'){const expire=button('確認本地到期');expire.onclick=()=>mutate('expire',{});result.append(expire);}
   }
   if(v.workState==='reviewed_preview'){
    const work=button('讀取製作預覽');work.onclick=()=>run(async()=>{
     const p=await call('work',{id:v.orderId,expected:v.revision});
     if(p?.manufacturingReleased!==false||p.revision!==v.revision||p.workState!=='reviewed_preview'||p.packet?.kind!=='CAT-PAY-WORK-PREVIEW'||p.packet.sourceOrderId!==v.orderId||p.packet.designHash!==v.designHash||p.packet.manifestHash!==v.manifestHash||p.packet.manufacturingReleased!==false||!HASH.test(p.packetHash||''))throw Error('review_conflict');
     preview.replaceChildren(el('h3','製作資料預覽（未放行）'),el('p','資料摘要：'+p.packetHash),el('p','此預覽不得作為實際製作單。'));status.textContent='已核對版本與預覽摘要。';
    });result.append(work);
   }
  }
  async function run(fn){if(busy||!active())return;busy=true;toggle();try{await fn();}catch(e){if(active()){preview.replaceChildren();status.textContent=(errors[e.message]||'資料暫時無法讀取。')+(pending?' 保留原請求 ID，請重試或清除後重新讀取。':'');if(!pending){current=null;render();}}}finally{busy=false;if(active())toggle();}}
  async function readState(){const id=input.value.trim();if(!UUID.test(id)){status.textContent='請輸入有效的訂單 ID。';return;}current=null;render();current=checked(await call('state',{id}),id);if(!active())return;render();status.textContent='已讀取最新交易診斷。';}
  async function submitPending(){const p=pending;if(!p)return;const v=checked(await call('apply',p),p.id);if(!active())return;pending=null;current=v;render();status.textContent='已保存診斷操作；正式收款與製作仍關閉。';}
  function mutate(kind,data){if(!current||pending||busy||!active())return;pending={id:current.orderId,event:{eventId:crypto.randomUUID(),expected:current.revision,kind,data}};preview.replaceChildren();void run(submitPending);}
  read.onclick=()=>run(readState);retry.onclick=()=>run(submitPending);discard.onclick=()=>{if(busy||!active())return;pending=null;current=null;render();toggle();status.textContent='已清除待確認請求，請重新讀取訂單。';};
  input.oninput=()=>{if(!busy&&!pending){current=null;render();}};
  toggle();
 }
 return {open,reset};
}
