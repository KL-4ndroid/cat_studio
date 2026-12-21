// CFG04 Owner diagnostic UI. Never auto-submit, never store credentials or bearer.
const ROOT='https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const labels={atm_issued_candidate:'ATM 取號通知已保存（非付款）',atm_not_confirmed:'ATM 取號未確認',atm_query_unverified:'ATM 查詢回應待核實',simulation_ignored:'模擬付款已排除',not_confirmed:'付款未確認',payment_reported:'收到付款證據（僅診斷）',unknown_or_failed:'查詢未知或失敗'};
const sources={atm_notice:'取號通知',atm_query:'ATM 查詢',return_url:'付款通知',query_response:'交易查詢'};
const messages={not_found:'測試 API 尚未開放。',stage_forbidden:'尚未取得指定 Owner 測試資格。',forbidden:'無權操作。',unauthorized:'登入已失效，請重新登入。',stage_not_found:'找不到屬於此管理者的測試單。',stage_limit:'已達測試配額，請勿重複操作。',stage_query_deferred:'官方查詢尚未開放。',stage_conflict:'請求與已保存的測試單不一致。',rate_limited:'操作過於頻繁。'};
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
const btn=t=>{const b=el('button',t);b.type='button';return b};
function validateAttempt(v,id){
 if(!v||v.id!==id||!UUID.test(id)||v.mode!=='stage'||v.merchantId!=='3002607'||!/^CTS[0-9A-F]{16}$/.test(v.tradeNo||'')||v.total!==880||!['Credit','ATM'].includes(v.payment)||v.atmExpiryDays!==3||v.manufacturingReleased!==false||v.canPersistPayment!==false||v.state!=='awaiting_stage_payment'||!Array.isArray(v.evidence)||v.evidence.length>32||v.evidence.some(e=>!Object.hasOwn(labels,e?.classification)||!Object.hasOwn(sources,e?.source)||!(/^[a-f0-9]{64}$/).test(e.digest||'')||!Number.isFinite(Date.parse(e.receivedAt))))throw Error('stage_unavailable');
 return v;
}
function validateForm(f,a){
 const keys=['MerchantID','MerchantTradeNo','MerchantTradeDate','PaymentType','TotalAmount','TradeDesc','ItemName','ReturnURL','ClientBackURL','ChoosePayment','EncryptType','CheckMacValue',...(a.payment==='ATM'?['ExpireDate','PaymentInfoURL']:[])];
 if(f?.url!==ROOT||!f.fields||Object.keys(f.fields).length!==keys.length||keys.some(k=>!Object.hasOwn(f.fields,k)||typeof f.fields[k]!=='string'||f.fields[k].length>200))throw Error('stage_unavailable');
 const x=f.fields;
 if(x.MerchantID!==a.merchantId||x.MerchantTradeNo!==a.tradeNo||x.MerchantTradeDate!==a.tradeDate||x.PaymentType!=='aio'||x.TotalAmount!=='880'||x.ChoosePayment!==a.payment||x.EncryptType!=='1'||!/^[A-Fa-f0-9]{64}$/.test(x.CheckMacValue)||x.ReturnURL!==location.origin+'/api/pay-stage?action=payment-notice'||x.ClientBackURL!==location.origin+'/checkout-stage.html?return=1'||(a.payment==='ATM'&&(x.ExpireDate!=='3'||x.PaymentInfoURL!==location.origin+'/api/pay-stage?action=atm-notice')))throw Error('stage_unavailable');
 return x;
}
export function mountOfficialStageStudio({host,getSession}){
 let epoch=0,controller=null;
 function reset(){epoch++;controller?.abort();controller=null;for(const i of host.querySelectorAll('input'))i.value='';host.replaceChildren();}
 async function open(){
  reset();const e=epoch,s=getSession();
  const active=()=>{const n=getSession();return e===epoch&&n.epoch===s.epoch&&n.token===s.token&&n.role==='owner'&&n.view==='payment'&&!!s.token};
  if(!active()||location.protocol!=='https:'||window.parent!==window)return;
  let busy=false,pending=null,current=null,prepared=null;
  const h=el('h2','綠界官方測試中心'),intro=el('p','固定合成測試 NT$880；不使用顧客資料或正式金鑰。請只使用綠界官方測試卡，勿填真實卡號或實際轉帳。任何結果都不得放行製作。');
  const status=el('p','尚未建立測試交易；API 及資格尚未確認。');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const controls=el('section'),credit=btn('建立信用卡測試單'),atm=btn('建立 ATM 測試單'),retry=btn('以原請求重試'),discard=btn('放棄本次未確認請求');
  retry.hidden=discard.hidden=true;controls.append(el('h3','建立測試交易'),credit,atm,retry,discard);
  const recovery=el('section'),label=el('label','測試請求 ID（可重新讀取既有測試單）'),idInput=el('input');idInput.type='text';idInput.autocomplete='off';idInput.spellcheck=false;idInput.maxLength=36;label.append(idInput);
  const read=btn('讀取測試單');recovery.append(label,read);
  const result=el('section'),external=el('div');result.hidden=true;
  host.append(h,intro,controls,recovery,status,result,external);
  const buttons=()=>{for(const b of host.querySelectorAll('button'))b.disabled=busy;credit.disabled=atm.disabled=busy||!!pending;retry.hidden=discard.hidden=!pending;retry.disabled=discard.disabled=busy;};
  async function call(op,data){
   if(!active())throw Error('unauthorized');controller=new AbortController();
   const r=await fetch('/api/pay-stage?action='+op,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+s.token},body:JSON.stringify(data),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(45000)])});
   const v=await r.json();if(!r.ok)throw Error(Object.hasOwn(messages,v?.error)?v.error:'stage_unavailable');return v;
  }
  function clearForm(){prepared=null;external.replaceChildren();host.querySelector('[aria-label="付款頁交接診斷"]')?.remove();}
  function render(){
   result.replaceChildren();result.hidden=!current;
   if(!current)return;
   result.append(el('h3','測試交易診斷'),el('p','請求 ID：'+current.id),el('p','交易編號：'+current.tradeNo),el('p',(current.payment==='Credit'?'信用卡':'ATM')+' · NT$880 · 僅測試'),el('p','正式付款與製作：關閉'));
   const list=el('ul');for(const v of current.evidence){list.append(el('li',sources[v.source]+'：'+labels[v.classification]+' · '+v.receivedAt));}
   if(!current.evidence.length)list.append(el('li','尚無已保存的診斷證據。'));
   result.append(list);
   const refresh=btn('更新診斷紀錄'),query=btn('查詢綠界付款狀態');refresh.onclick=()=>load(current.id);query.onclick=()=>runQuery('payment');result.append(refresh,query);
   if(current.payment==='ATM'){const aq=btn('查詢 ATM 取號資料');aq.onclick=()=>runQuery('atm');result.append(aq);}
   buttons();
  }
  function showForm(f,a){
   clearForm();if(f===null)return;const fields=validateForm(f,a);prepared=fields;
   const form=el('form');form.method='POST';form.action=ROOT;form.target='_blank';form.rel='noopener noreferrer';form.autocomplete='off';
   for(const [name,value] of Object.entries(fields)){const i=el('input');i.type='hidden';i.name=name;i.value=value;form.append(i);}
   const submit=btn('前往綠界官方測試付款頁（新分頁）');submit.type='submit';
   form.append(el('p','請使用官方測試資料。開啟後保留本頁，以便查閱診斷紀錄。'),submit);
   const diag=el('ol');diag.setAttribute('aria-label','付款頁交接診斷');diag.setAttribute('aria-live','polite');
   const stages=['Click','Submit','Session','Form guard','User activation','Popup','Opener','POST form','Native submit','Outcome'];
   const rows=stages.map((name,i)=>{const row=el('li');row.textContent='D'+String(i+1).padStart(2,'0')+' '+name+': WAIT';diag.append(row);return row;});
   const mark=(i,value)=>{rows[i-1].textContent='D'+String(i).padStart(2,'0')+' '+stages[i-1]+': '+value;};
   // Only fixed classifications and booleans; never capture credentials or form fields.
   submit.addEventListener('click',ev=>mark(1,ev.isTrusted?'TRUSTED':'UNTRUSTED'));
   form.onsubmit=ev=>{
    mark(2,'ENTERED');
    if(!active()){mark(3,'DENIED');mark(10,'SESSION_GUARD');ev.preventDefault();return;}
    mark(3,'PASS');
    if(busy||prepared!==fields||form.action!==ROOT){mark(4,busy?'BUSY':prepared!==fields?'NOT_PREPARED':'ACTION_MISMATCH');mark(10,'FORM_GUARD');ev.preventDefault();return;}
    mark(4,'PASS');mark(5,navigator.userActivation?.isActive===true?'ACTIVE':navigator.userActivation?.isActive===false?'INACTIVE':'UNAVAILABLE');
    // Explicit user gesture, one native POST with the exact validated fields.
    ev.preventDefault();
    // Reserve a browsing context synchronously, before consuming the one-shot form.
    let popup;
    mark(6,'CALLING');
    try{popup=window.open('about:blank','_blank');mark(6,popup?'OPENED':'BLOCKED');}catch{mark(6,'EXCEPTION');}
    if(!popup){mark(10,'NO_POPUP_NO_POST');status.textContent='瀏覽器未開啟新分頁；尚未送出付款表單。請允許彈出視窗後使用原測試單，不要重新建單。';return;}
    prepared=null;submit.disabled=true;
    try{
     mark(7,'ENTERED');popup.opener=null;
     if(popup.opener!==null)throw Error('stage_unavailable');
     mark(7,'PASS');mark(8,'ENTERED');const doc=popup.document;
     const meta=doc.createElement('meta');meta.name='referrer';meta.content='no-referrer';doc.head.append(meta);
     const post=doc.createElement('form');post.method='POST';post.action=ROOT;post.target='_self';post.rel='noreferrer';post.autocomplete='off';
     for(const [name,value] of Object.entries(fields)){const i=doc.createElement('input');i.type='hidden';i.name=name;i.value=value;post.append(i);}
     doc.body.append(post);
     // Do not mutate or detach the submitted form; navigation owns its lifetime.
     mark(8,'PASS');mark(9,'CALLING');popup.HTMLFormElement.prototype.submit.call(post);mark(9,'RETURNED');mark(10,'SUBMIT_CALLED_NOT_CONFIRMED');
     status.textContent='已送出開啟測試付款頁請求；若未顯示付款頁，請停止並保留請求 ID，不要重送。不代表付款成功。';
    }catch{mark(10,'HANDOFF_EXCEPTION');try{popup.close();}catch{}status.textContent='無法確認付款頁交接；請停止並保留請求 ID，不要重新建單或重送。';}
    for(const i of form.querySelectorAll('input'))i.value='';external.replaceChildren();
   };
   external.append(form);result.after(diag);
  }
  async function create(payment){
   if(busy||!active())return;
   if(!pending){pending={requestId:crypto.randomUUID(),payment};idInput.value=pending.requestId;current=null;clearForm();render();}
   busy=true;buttons();status.textContent='正在確認測試單…';
   try{const v=await call('create',pending);if(!active())return;const a=validateAttempt(v?.attempt,pending.requestId);if(a.payment!==pending.payment)throw Error('stage_unavailable');current=a;showForm(v.form,a);pending=null;status.textContent='測試單已建立；尚未確認任何付款。';}
   catch(err){if(active()){clearForm();status.textContent=(messages[err.message]||'無法確認測試單是否建立。')+' 保留原請求 ID，不自動重送。';}}
   finally{if(active()){busy=false;render();buttons();}}
  }
  async function load(id){
   if(busy||!active())return;if(!UUID.test(id||'')){status.textContent='請輸入完整測試請求 ID。';return;}
   busy=true;clearForm();buttons();status.textContent='正在讀取診斷紀錄…';
   try{const v=await call('read',{id});if(!active())return;current=validateAttempt(v,id);if(pending?.requestId===id)pending=null;idInput.value=id;status.textContent='已讀取診斷資料；不代表正式付款。';}
   catch(err){if(active()){current=null;status.textContent=messages[err.message]||'無法讀取診斷紀錄。';}}
   finally{if(active()){busy=false;render();buttons();}}
  }
  async function runQuery(kind){
   if(busy||!active()||!current)return;const id=current.id;busy=true;clearForm();buttons();status.textContent='正在查詢綠界測試環境…';
   try{const v=await call('query',{id,kind});if(!active())return;if(!Object.hasOwn(labels,v?.classification)||v.canPersistPayment!==false||v.manufacturingReleased!==false)throw Error('stage_unavailable');
    current=validateAttempt(await call('read',{id}),id);if(!active())return;status.textContent=labels[v.classification]+'；不代表正式付款。';}
   catch(err){if(active())status.textContent=(messages[err.message]||'查詢未確認。')+' 不會自動重送。';}
   finally{if(active()){busy=false;render();buttons();}}
  }
  credit.onclick=()=>create('Credit');atm.onclick=()=>create('ATM');retry.onclick=()=>{if(pending)void create(pending.payment);};
  discard.onclick=()=>{if(!busy&&pending){pending=null;clearForm();status.textContent='已放棄未確認請求（不刪除伺服器可能已建立的測試單）。';buttons();}};
  read.onclick=()=>load(idInput.value.trim());buttons();
 }
 window.addEventListener('pagehide',reset);return Object.freeze({open,reset});
}
