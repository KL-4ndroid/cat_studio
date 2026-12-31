'use strict';
const $=id=>document.getElementById(id);
const form=$('checkout'), parts=[...document.querySelectorAll('[data-step]')], steps=[...$('progress').children];
let catDisplayName='';
const titles=['帶你的貓咪回家','配送與聯絡資料','確認訂製與付款','訂製結果'];
const subtitles=['把你的設計變成一副手工耳環。','填寫收件資訊，方便我們把他送到你身邊。','核對規格、金額與付款方式。','確認你的訂製狀態。'];
let current=0, testId=null, frozen=null;
const money=n=>'NT$'+n.toLocaleString('zh-TW');
const delivery=()=>form.elements.delivery.value;
const commerce=()=>{
 if(form.dataset.fixturePricing)return {pairPrice:800,shippingFee:delivery()==='home'?80:0};
 const c=window.__catCmsCommerce||{},ok=(v,d)=>Number.isInteger(v)&&v>=0?v:d;
 return {singlePrice:ok(c.singlePrice,450),pairPrice:ok(c.pairPrice,880),shippingFee:ok(c.shippingFee,0)};
};
const price=()=>{const c=commerce(),qty=Number($('qty').value),unit=form.elements.spec?.value==='single'?c.singlePrice:c.pairPrice,subtotal=unit*qty,shipping=c.shippingFee;return {qty,unit,subtotal,shipping,total:subtotal+shipping};};
let snapshot=null,snapshotInvalid=false;
const snapshotError='無法讀取原作品預覽，請返回完成作品重新開啟訂製測試。';
try{const raw=sessionStorage.getItem('cat-checkout-demo-v1');snapshotInvalid=raw!==null;if(raw&&raw.length<4_000_000){const d=JSON.parse(raw);if(d.design?.format==='MILUBANBAN-CAT-DESIGN-V4'&&d.design.version===4&&Array.isArray(d.images)&&d.images.length===2&&d.images.every(s=>typeof s==='string'&&s.startsWith('<svg')&&s.length<1_000_000)){snapshot=d;snapshotInvalid=false;const pair=document.createElement('div');pair.className='pair';d.images.forEach((svg,i)=>{const im=document.createElement('img');im.alt=i?'右耳設計':'左耳設計';im.width=140;im.height=140;im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);pair.append(im);});$('art').replaceChildren(pair);const catName=String(d.design.title||'').trim().slice(0,40);catDisplayName=catName;titles[0]=catName?'帶你的'+catName+'回家':'帶你的貓咪回家';$('heading').textContent=titles[0];$('design-title').textContent=catName||'我的專屬貓咪';const productName=catName?'「'+catName+'」耳環':'專屬手工貓咪耳環';const sp=document.getElementById('summary-product');if(sp)sp.textContent=productName;$('design-code').textContent=String(d.design.code||'').slice(0,80)+' · '+(d.pearls?'有珍珠':'無珍珠');}}}catch{snapshot=null;snapshotInvalid=true;}
if(snapshotInvalid){$('art').textContent=snapshotError;$('design-title').textContent='原作品尚未載入';$('design-code').textContent='不會以示範作品替代';}
function sync(){const p=price();$('subtotal').textContent=money(p.subtotal);$('shipping').textContent=p.shipping===0?'免運':money(p.shipping);$('total').textContent=money(p.total);$('line-product').textContent=(form.elements.spec?.value==='single'?'單支':'一副')+' × '+p.qty;const qo=$('qty-out');if(qo)qo.textContent=String(p.qty);$('address-wrap').hidden=true;$('address').required=false;}
function showError(msg){$('error').hidden=!msg;$('error').textContent=msg||'';}
function review(){const info=[['配戴方式',form.elements.hardware.value==='clip'?'斑斑耳夾':'耳針'],['規格',(form.elements.spec?.value==='single'?'單支':'一副')+' × '+price().qty],['珍珠',snapshot?(snapshot.pearls?'保留珍珠':'無珍珠'):'示範作品'],['收件人',$('name').value],['聯絡手機',$('phone').value],['通知信箱',$('email').value],['配送',(form.dataset.fixturePricing?(delivery()==='home'?'宅配':'另約取貨'):'7-ELEVEN 取貨')+'（'+(price().shipping===0?'免運':'運費 '+money(price().shipping))+'）']];const dl=$('review');dl.replaceChildren();for(const [k,v] of info){const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;row.append(dt,dd);dl.append(row);}}
function go(n){if(n<0||n>3)return;current=n;parts.forEach((el,i)=>el.hidden=i!==n);steps.forEach((el,i)=>i===n?el.setAttribute('aria-current','step'):el.removeAttribute('aria-current'));$('heading').textContent=titles[n];$('subtitle').textContent=subtitles[n];if(n===2){review();$('confirm').checked=false;}if(n===3){$('sim').hidden=false;$('outcome').hidden=true;}showError('');$('heading').focus();window.scrollTo(0,0);}
function validShipping(){for(const id of ['name','phone','email']){const el=$(id);if(!el.value.trim()||!el.checkValidity()){el.reportValidity();el.focus();showError('請填寫完整的測試配送資料。');return false;}}return true;}
// Ordinary demonstration is intentionally local, with synthetic recipient fields only.
// No payment, server order or real recipient input in this route.
const clientOnlyDemo=location.search==='';
if(clientOnlyDemo){
 for(const id of ['name','phone','email','address'])$(id).readOnly=true;
 $('notice').textContent='測試版 · 不收款、不建立正式訂單';
 $('fill').textContent='填入測試資料';
 for(const a of document.querySelectorAll('a[href="./?checkout-preview=1"]'))a.href='./';
}
form.addEventListener('submit',e=>e.preventDefault());
form.addEventListener('change',sync);window.addEventListener('cat-cms-config',sync);
form.querySelectorAll('[data-next]').forEach(btn=>btn.addEventListener('click',()=>{if(snapshotInvalid){showError(snapshotError);return;}const n=Number(btn.dataset.next);if(n===2&&!validShipping())return;go(n);}));
form.querySelectorAll('[data-prev]').forEach(btn=>btn.addEventListener('click',()=>go(Number(btn.dataset.prev))));
// Qty stepper owned solely by cat-checkout-art.mjs (avoid double increment).
$('fill').addEventListener('click',()=>{$('name').value='測試顧客';$('phone').value='0900000000';$('email').value='customer@example.invalid';$('address').value='測試市測試區測試路1號（非真實地址）';});
$('pay').addEventListener('click',()=>{if(snapshotInvalid){showError(snapshotError);return;}if(current!==2||!validShipping())return;if(!$('confirm').checked){$('confirm').reportValidity();showError('請先確認測試訂製內容。');return;}if(txRequested){if(txMode)void startTx();else showError('交易候選僅限本機隔離入口。');return;}if(rehearsalMode){void startRehearsal();return;}if(window.CatPayStage.active){void startStage();return;}if(mockMode){void startMock();return;}frozen={...price(),payment:form.elements.payment.value,hardware:form.elements.hardware.value};testId='DEMO-'+(crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&0x3|0x8)).toString(16);})).slice(0,8).toUpperCase();go(3);});
form.querySelectorAll('[data-result]').forEach(btn=>btn.addEventListener('click',()=>{if(current!==3||!frozen||!testId)return;const result=btn.dataset.result;$('sim').hidden=true;$('outcome').hidden=false;const nm=catDisplayName||'你的貓咪';const messages={success:['模擬付款成功','「'+nm+'」完成訂製預覽。本次模擬不代表收款，未建立正式訂單，也不會開始製作。'],pending:['模擬等待轉帳','本次模擬不會建立訂單或保留名額，請勿實際轉帳。'],failed:['模擬付款未完成','這是預覽，未扣款或建單。可返回確認頁再次模擬。']};$('result-title').textContent=messages[result][0];$('result-msg').textContent=messages[result][1];$('test-order').textContent=testId+' · '+money(frozen.total);$('retry').hidden=result==='success';$('result-title').tabIndex=-1;$('result-title').focus();}));
$('retry').addEventListener('click',()=>{frozen=null;testId=null;go(2);});sync();

 // Stage mode is explicitly selected and requires the isolated HTTP service.
 const stage=window.CatPayStage;
 let stageBusy=false,stageRecord=null,stagePaid=false;
 function stageView(title,message,order=null,{resume=false,refresh=true}={}){
  if(current!==3)go(3);
  $('sim').hidden=true;$('outcome').hidden=false;$('retry').hidden=true;
  $('result-title').textContent=title;$('result-msg').textContent=message;
  $('test-order').textContent=order?order.tradeNo+' · '+money(order.total):'';
  $('stage-refresh').hidden=!refresh;$('stage-resume').hidden=!resume;$('stage-new').hidden=!stagePaid;
  $('result-title').tabIndex=-1;$('result-title').focus();
 }
 function stageReceipt(order){
  stagePaid=order.state==='stage_paid';if(stagePaid)stageView('綠界測試付款已確認','伺服器已確認測試付款；沒有真實收款，不會進入正式製作。',order,{refresh:true});
  else stageView('等待測試付款確認','返回付款頁不代表付款成功。請重新查詢伺服器狀態；不會自動再發起付款。',order,{resume:!stageRecord.sent,refresh:true});
 }
 function stageFailure(){
  stagePaid=false;stageView('暫時無法確認訂單','原訂單識別已保留。請重新查詢；若尚未送出付款，可繼續原測試訂單，不會另建新訂單。',null,{resume:!!stageRecord&&!stageRecord.sent,refresh:!!stageRecord});
 }
 function setStageBusy(v){stageBusy=v;$('pay').disabled=v;$('stage-refresh').disabled=v;$('stage-resume').disabled=v;$('stage-new').disabled=v;}
 async function refreshStage(){
  if(stageBusy||!stageRecord)return;setStageBusy(true);
  try{const b=stageRecord.body;const order=stage.validateOrder(await stage.call('status',{requestId:b.requestId,accessToken:b.accessToken}),stageRecord);stageReceipt(order);}
  catch{stageFailure();}finally{setStageBusy(false);}
 }
 async function dispatchStage(){
  if(stageBusy||!stageRecord||stageRecord.sent)return;setStageBusy(true);
  try{
   const response=await stage.call('create',stageRecord.body),order=stage.validateOrder(response.order,stageRecord);
   if(order.state==='stage_paid'){stageReceipt(order);return;}
   if(!response.form)throw Error('missing_form');
   stageView('前往綠界測試付款','正在開啟綠界測試頁。若未跳轉，請返回查詢原訂單，不要重複付款。',order,{refresh:true});
   stage.submit(response.form,order,stageRecord);
   stageRecord={...stageRecord,sent:true};
  }catch{try{stageRecord=stage.read()||stageRecord;}catch{}stageFailure();}finally{setStageBusy(false);}
 }
 async function startStage(){
  if(stageBusy)return;
  if(stageRecord){await refreshStage();return;}
  const values={hardware:form.elements.hardware.value,quantity:price().qty,delivery:delivery(),payment:form.elements.payment.value,recipient:{name:$('name').value,phone:$('phone').value,email:$('email').value,address:delivery()==='home'?$('address').value:''}};
  // Reject actual recipient data before making any request, even on stage.
  if(values.recipient.name!=='測試顧客'||values.recipient.phone!=='0900000000'||values.recipient.email!=='customer@example.invalid'||values.recipient.address!==(delivery()==='home'?'測試市測試區測試路1號（非真實地址）':'')){showError('測試金流只能使用「填入測試資料」提供的合成收件資訊。');return;}
  try{const next={version:1,sent:false,body:stage.bodyOf(snapshot,values)};stage.persist(next);stageRecord=next;}
  catch{showError('無法保存測試訂單，請從完成作品重新進入，並保留原設計檔。');return;}
  await dispatchStage();
 }
 // The legacy isolated fixtures accept pairs and home/manual delivery only.
 // Do not display the public CMS prices or 7-ELEVEN controls for those orders.
 function showFixtureOptions(){
  form.dataset.fixturePricing='stage-v1';
  titles[0]='將我的貓咪帶回家';
  $('heading').textContent=titles[0];
  form.querySelector('[name="spec"]').closest('fieldset').replaceChildren('測試規格 · 一副 NT$800');
  const qty=$('qty');
  qty.closest('.qty-stepper').replaceWith(qty);
  qty.classList.remove('sr-only');
  qty.removeAttribute('aria-hidden');
  qty.removeAttribute('tabindex');
  const group=document.createElement('fieldset'), legend=document.createElement('legend');
  legend.textContent='測試配送方式';
  group.append(legend);
  for(const [value,label] of [['home','宅配 NT$80'],['manual','另約取貨 免運']]){
   const choice=document.createElement('label'),radio=document.createElement('input');
   radio.type='radio';radio.name='delivery';radio.value=value;radio.checked=value==='home';
   choice.append(radio,' '+label);group.append(choice);
  }
  form.querySelector('label[for="delivery"]').remove();
  form.querySelector('.delivery-info').remove();
  $('delivery').replaceWith(group);
  for(const id of ['name','phone','email','address'])$(id).readOnly=true;
  sync();
 }
 if(stage.active){
  showFixtureOptions();
  $('notice').textContent='綠界測試環境 · 不收真實款項、不建立正式製作任務。只接受合成收件資料。';
  $('payment-explanation').textContent='將跳轉至綠界官方測試付款頁。CAT LAB 不接觸信用卡資料。測試結果以伺服器查詢為準。';
  $('pay').textContent='前往綠界測試付款';
  $('checkout-footer').textContent='CAT LAB · MILU BANBAN｜隔離測試訂單，不會正式收款';
  subtitles[1]='僅接受合成測試資料。';subtitles[3]='僅顯示伺服器核實的測試付款結果。';
  $('stage-refresh').addEventListener('click',refreshStage);$('stage-resume').addEventListener('click',dispatchStage);
  $('stage-new').addEventListener('click',()=>{if(stageBusy||!stagePaid)return;try{stage.clear();}catch{showError('無法清除本機查詢憑證，請保留原訂單。');return;}stageRecord=null;stagePaid=false;location.replace('./checkout-demo.html?stage=1');});
  try{
   stageRecord=stage.read();
   if(stageRecord){
    const b=stageRecord.body;
    if(!stage.sameDesign(snapshot,stageRecord)){const note=document.createElement('p');note.textContent='原訂單設計已鎖定；目前裝置預覽不同，不會顯示其他作品。';$('art').replaceChildren(note);$('design-title').textContent='原測試訂單';$('design-code').textContent='設計快照已固定';}
    $('qty').value=String(b.quantity);form.elements.hardware.value=b.hardware;form.elements.delivery.value=b.delivery;form.elements.payment.value=b.payment;sync();
    stageView('正在查詢原測試訂單','不會自動再發起付款。',null,{refresh:false});
    void refreshStage();
   }else if(new URLSearchParams(location.search).has('return')){
    stageView('找不到此裝置的訂單憑證','請回到原付款分頁查詢。僅憑返回網址無法確認付款。',null,{refresh:false});
   }
  }catch{stageView('無法讀取原測試訂單','請保留原分頁與設計檔；不會另建或重複付款。',null,{refresh:false});}
  window.addEventListener('pageshow',e=>{if(e.persisted&&stageRecord){try{stageRecord=stage.read()||stageRecord;}catch{}void refreshStage();}});
 }

 // Keyless workflow: independent tab-local ledger, no API or gateway calls.
 const mockParams=new URLSearchParams(location.search);
 const rehearsalRequested=mockParams.get('rehearsal')==='1';
 const rehearsalMode=rehearsalRequested&&!stage.active&&mockParams.get('mock')!=='1'&&location.protocol==='http:'&&location.hostname==='127.0.0.1';
 const mockMode=!rehearsalRequested&&!stage.active&&mockParams.get('mock')==='1'&&mockParams.getAll('mock').length===1;
 let mockBusy=false;
 async function startMock(){
  if(mockBusy)return;
  if(!snapshot){showError('請先從完成作品或合成測試入口開始。');return;}
  if($('name').value!=='測試顧客'||$('phone').value!=='0900000000'||$('email').value!=='customer@example.invalid'||(delivery()==='home'&&$('address').value!=='測試市測試區測試路1號（非真實地址）')){showError('請使用「填入測試資料」，不要輸入真實個資。');return;}
  mockBusy=true;$('pay').disabled=true;
  try{
   const {addMock}=await import('./cat-pay-mock-store.mjs');
   const o=addMock(snapshot,{hardware:form.elements.hardware.value,quantity:price().qty,delivery:delivery(),payment:form.elements.payment.value});
   go(3);$('sim').hidden=true;$('outcome').hidden=false;$('retry').hidden=true;
   $('result-title').textContent='已建立模擬訂單';$('result-msg').textContent='尚未付款。可在我的訂單查看，再切換金流模擬器操作付款。';
   $('test-order').textContent=o.id+' · '+money(o.total);$('mock-orders').hidden=false;
   $('result-title').tabIndex=-1;$('result-title').focus();
  }catch{showError('無法建立模擬訂單，請確認設計與裝置儲存空間。');}
  finally{mockBusy=false;$('pay').disabled=false;}
 }
 if(mockMode){
  showFixtureOptions();
  $('notice').textContent='無金鑰模擬 · 不連線綠界、不收款、不建立正式製作單。請只使用合成資料。';
  $('payment-explanation').textContent='建立模擬訂單後，在金流模擬器測試付款、ATM、取消與退款。沒有真實轉帳或卡號輸入。';
  $('pay').textContent='建立模擬訂單';$('mock-entry').hidden=false;
  $('checkout-footer').textContent='CAT LAB · 模擬訂單只留在此分頁，不保存收件個資';
 }

 // Persistent rehearsal: local-only, independent from browser mock and external stage.
 let rehearsalBusy=false;
 function rehearsalReceipt(result){
  go(3);$('sim').hidden=true;$('outcome').hidden=false;$('retry').hidden=true;
  $('result-title').textContent='已建立持久化演練訂單';$('result-msg').textContent='尚未付款。此訂單只存在本機演練資料庫，不會進入正式製作。';
  $('test-order').textContent=result.id+' · '+money(result.total);$('rehearsal-orders').hidden=false;
  $('result-title').tabIndex=-1;$('result-title').focus();
 }
 async function startRehearsal(){
  if(rehearsalBusy)return;
  if($('name').value!=='測試顧客'||$('phone').value!=='0900000000'||$('email').value!=='customer@example.invalid'||(delivery()==='home'&&$('address').value!=='測試市測試區測試路1號（非真實地址）')){showError('只能使用合成收件資料。');return;}
  rehearsalBusy=true;$('pay').disabled=true;
  try{
   const client=await import('./cat-pay-rehearsal-client.mjs');
   const member=$('rehearsal-member-token').value.trim()||null;
   const values={hardware:form.elements.hardware.value,quantity:price().qty,delivery:delivery(),payment:form.elements.payment.value,recipient:{name:$('name').value,phone:$('phone').value,email:$('email').value,address:delivery()==='home'?$('address').value:''}};
   const pending=client.prepareRehearsal(stage.bodyOf(snapshot,values),!!member);
   const result=await client.sendRehearsal(pending,member);
   $('rehearsal-member-token').value='';rehearsalReceipt(result);
  }catch(e){showError(e.message==='pending_request_conflict'?'已有尚未確認的原演練訂單，請使用下方「恢復原訂單」；不會另建一筆。':'演練訂單尚未確認，請確認本機服務後重試原訂單。');$('rehearsal-resume').hidden=false;}
  finally{rehearsalBusy=false;$('pay').disabled=false;}
 }
 async function resumeRehearsal(){
  if(rehearsalBusy)return;rehearsalBusy=true;$('rehearsal-resume').disabled=true;
  try{const client=await import('./cat-pay-rehearsal-client.mjs'),pending=client.pendingRehearsal();if(!pending)throw Error('not_found');const member=pending.member?$('rehearsal-member-token').value.trim()||null:null;const result=await client.sendRehearsal(pending,member);$('rehearsal-member-token').value='';rehearsalReceipt(result);document.querySelector('.summary').hidden=true;}
  catch{showError('無法恢復原訂單；若是會員演練，請重新輸入同一合成會員憑證。');}finally{rehearsalBusy=false;$('rehearsal-resume').disabled=false;}
 }
 if(rehearsalMode){
  showFixtureOptions();
  $('notice').textContent='本機持久化演練 · 不連線綠界、不收款、不放行正式製作。只使用合成資料。';
  $('payment-explanation').textContent='建立本機資料庫的演練訂單。訪客可直接建立，會員演練請輸入本機合成憑證。';
  $('pay').textContent='建立演練訂單';$('rehearsal-entry').hidden=false;$('rehearsal-member-wrap').hidden=false;
  $('rehearsal-resume').hidden=false;$('rehearsal-resume').onclick=resumeRehearsal;
  $('checkout-footer').textContent='CAT LAB · 本機資料庫演練 · 無真實金流';
 }else if(rehearsalRequested&&!stage.active){$('notice').textContent='此持久化演練僅允許本機 127.0.0.1 環境。';$('pay').disabled=true;}

 // Authoritative transaction candidate checkout, only served by the local harness.
 const txRequested=new URLSearchParams(location.search).has('tx');
 const txMode=txRequested&&location.protocol==='http:'&&location.hostname==='127.0.0.1'&&new URLSearchParams(location.search).get('tx')==='1'&&!stage.active&&!rehearsalRequested&&!mockMode;
 let txBusy=false;
 function txReceipt(result,role){
  go(3);$('sim').hidden=true;$('outcome').hidden=false;$('retry').hidden=true;
  $('result-title').textContent='已建立交易候選訂單';$('result-msg').textContent='尚未付款。此為本機合成交易，不會正式收款或製作。';
  $('test-order').textContent=result.id+' · '+money(result.total);
  $('tx-orders').href='./pay-tx.html?role='+role;$('tx-orders').hidden=false;$('result-title').tabIndex=-1;$('result-title').focus();
 }
 async function startTx(resume=false){
  if(txBusy)return;txBusy=true;$('pay').disabled=true;$('tx-resume').disabled=true;
  try{
   const client=await import('./cat-pay-tx-client.mjs');
   const role=$('tx-purchase-role').value;let memberId=null;
   if(role==='member'){const session=await client.txAuth('session');if(session.authenticated!==true||session.role!=='member')throw Error('unauthorized');memberId=session.userId;}
   let pending;
   if(resume){pending=client.txPending();if(!pending||pending.role!==role||pending.memberId!==memberId)throw Error('request_conflict');}
   else{
    if(!snapshot?.txContext||snapshot.txContext.policyVersion!=='synthetic-tx-v1'||typeof snapshot.txContext.paletteVersion!=='string')throw Error('design_required');
    const values={hardware:form.elements.hardware.value,quantity:price().qty,delivery:delivery(),payment:form.elements.payment.value,recipient:{name:$('name').value,phone:$('phone').value,email:$('email').value,address:delivery()==='home'?$('address').value:''}};
    const r=values.recipient;if(r.name!=='測試顧客'||r.phone!=='0900000000'||r.email!=='customer@example.invalid'||r.address!==(delivery()==='home'?'測試市測試區測試路1號（非真實地址）':''))throw Error('synthetic_recipient_required');
    pending=client.txPrepare({...stage.bodyOf(snapshot,values),policyVersion:snapshot.txContext.policyVersion,paletteVersion:snapshot.txContext.paletteVersion},role,memberId);
   }
   const result=await client.txCreate(pending);$('tx-checkout-password').value='';txReceipt(result,role);if(resume)document.querySelector('.summary').hidden=true;
  }catch(e){showError(e.message==='request_conflict'?'原訂單尚待確認，請恢復原訂單並使用同一身份。':e.message==='synthetic_recipient_required'?'請使用合成收件資料。':'本機候選訂單未確認，請檢查隔離服務並重試原訂單。');}
  finally{txBusy=false;$('pay').disabled=false;$('tx-resume').disabled=false;}
 }
 if(txMode){
  document.documentElement.classList.add('tx-local');
  showFixtureOptions();
  $('notice').textContent='本機交易候選 · 不連線綠界、不收款、不放行製作。只接受合成資料。';
  $('payment-explanation').textContent='以本機權威交易服務建單；訪客可直接建立，會員可登入本機測試帳號。';
  $('pay').textContent='建立交易候選訂單';$('tx-entry').hidden=false;$('tx-member-wrap').hidden=false;
  $('tx-purchase-role').onchange=()=>{$('tx-login-fields').hidden=$('tx-purchase-role').value!=='member';};
  $('tx-checkout-login').onclick=async()=>{const button=$('tx-checkout-login');button.disabled=true;const password=$('tx-checkout-password').value;$('tx-checkout-password').value='';try{const client=await import('./cat-pay-tx-client.mjs');const v=await client.txAuth('login',{role:'member',email:$('tx-checkout-email').value.trim(),password});if(v.authenticated!==true||v.role!=='member')throw Error('unauthorized');$('tx-checkout-status').textContent='已登入本機測試會員。';}catch{$('tx-checkout-status').textContent='本機登入未完成，請確認測試帳號。';}finally{button.disabled=false;}};
  $('tx-resume').onclick=()=>startTx(true);$('checkout-footer').textContent='CAT LAB · 本機交易候選';
 }else if(txRequested){$('notice').textContent='交易候選僅限本機隔離入口。';$('pay').disabled=true;}
 // QA03: a damaged draft preview must not block recovery of an already locked local order.
 if(snapshotInvalid&&(txMode||rehearsalMode)){
  const note=document.createElement('p');note.className='notice';note.textContent='原作品預覽無法讀取。若有尚待確認的本機訂單，仍可使用同一身份恢復；不會建立新訂單。畫面示意金額不是原訂單金額。';
  parts[0].append(note,$(txMode?'tx-member-wrap':'rehearsal-member-wrap'));
 }
