// Shared owner/customer workbench; only an injected local candidate API can supply data.
import {renderPayPreview} from './cat-pay-npr-preview.mjs';
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
const add=(p,tag,text,cls)=>{const n=el(tag,text,cls);p.append(n);return n;};
const money=n=>'NT$ '+Number(n).toLocaleString('zh-TW');
const payment={pending:'等待付款',failed:'付款未完成',cancelled:'已取消',expired:'已逾期',paid:'演練已付款',late_paid:'異常入帳・暫停',refunded:'演練已退款'};
const work={unreviewed:'待核對作品',reviewed:'設計已核對',making:'製作演練中',checked:'品檢完成',shipped:'出貨演練完成',held:'暫停製作'};
// QA03-F02: display labels only; keep original state values for authority and actions.
const paymentMethod={Credit:'信用卡',ATM:'ATM 轉帳'},reconcile={unverified:'待對帳',matched:'對帳相符',mismatch:'對帳異常・暫停'},refund={none:'無退款',requested:'退款申請中',queued:'退款待確認',completed:'演練已退款'};
const display=(labels,value)=>Object.hasOwn(labels,value)?labels[value]:'狀態未確認';
const labels={cancel:'取消未付款訂單',claim:'綁定到此會員',refund_request:'申請全額退款',reconcile:'演練對帳',refund_approve:'核准退款',review:'確認鎖定設計及顏料',authorize_work:'授權模擬製作交接',start:'開始製作演練',quality:'完成品檢演練',ship:'完成出貨演練'};
const msg={not_found:'找不到訂單或沒有權限。',forbidden:'此身份沒有權限。',unauthorized:'登入已失效，請重新輸入本機測試登入憑證。',stale_revision:'訂單已更新，請重新讀取。',review_conflict:'作品或顏料核對不符。',already_claimed:'訂單已歸戶。',invalid_transition:'目前狀態不允許操作。'};
function button(p,label,fn,cls='secondary'){const b=add(p,'button',label,cls);b.type='button';b.onclick=fn;return b;}
function pair(p,k,v){const d=el('div');d.append(el('dt',k),el('dd',String(v??'—')));p.append(d);}
function download(name,value){const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));const a=el('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function actions(o,role){
 const s=o.state,a=[],paid=s.paymentState==='paid'&&s.reconcileState==='matched'&&s.refundState==='none';
 if(['guest','member'].includes(role)){
  if(['pending','failed'].includes(s.paymentState)&&!s.received)a.push('cancel');
  if(['paid','late_paid'].includes(s.paymentState)&&s.refundState==='none'&&s.workState!=='shipped'&&s.received>s.refunded)a.push('refund_request');
 }else if(role==='owner'){
  if(['paid','late_paid','refunded'].includes(s.paymentState))a.push('reconcile');
  if(s.refundState==='requested'&&s.reconcileState==='matched')a.push('refund_approve');
  if(paid){const k=s.workState==='unreviewed'?'review':s.workState==='reviewed'&&s.workAuthorization==='none'?'authorize_work':s.workAuthorization==='authorized'?{reviewed:'start',making:'quality',checked:'ship'}[s.workState]:null;if(k)a.push(k);}
 }
 return a;
}
export function mountTxWorkbench({host,role,call,isActive=()=>true,localOrders=()=>[],onClaim=()=>{}}){
 let epoch=0,busy=false,order=null,guestToken=null,cursor=null,rows=[],pending=null,filter='all';
 const root=add(host,'section',undefined,'tx-workbench'),notice=add(root,'p','本機交易候選・合成資料・不收款、不放行正式製作。','notice');
 const error=add(root,'p','');error.setAttribute('role','alert');
 const metrics=add(root,'div',undefined,'mock-metrics');
 const controls=add(root,'div',undefined,'tx-controls');
 const layout=add(root,'div',undefined,'mock-layout');
 const left=add(layout,'section',undefined,'paper'),right=add(layout,'section',undefined,'paper');
 const list=add(left,'div'),detail=add(right,'div');
 const idLabel=add(controls,'label','訂單識別碼');const id=add(idLabel,'input');id.autocomplete='off';id.maxLength=36;
 const capLabel=add(controls,'label','單筆訪客查詢憑證');const cap=add(capLabel,'input');cap.type='password';cap.autocomplete='off';cap.maxLength=43;cap.hidden=role==='owner';capLabel.hidden=role==='owner';
 const alive=e=>e===epoch&&isActive()&&root.isConnected;
 const clear=()=>{epoch++;busy=false;root.setAttribute('aria-busy','false');order=null;guestToken=null;pending=null;cursor=null;rows=[];cap.value='';id.value='';metrics.replaceChildren();list.replaceChildren();detail.replaceChildren();error.textContent='';};
 async function run(fn){if(busy||!isActive())return;const e=epoch;busy=true;root.setAttribute('aria-busy','true');error.textContent='';try{await fn(e);}catch(x){if(alive(e))error.textContent=msg[x.message]||'操作尚未確認，請重新查詢或重試原操作。';}finally{if(alive(e)){busy=false;root.setAttribute('aria-busy','false');}}}
 function setOrder(o,token=null){if(o?.mode!=='candidate'||o.state?.manufacturingReleased!==false)throw Error('invalid_receipt');if(order?.id!==o.id)pending=null;order=o;guestToken=token;id.value=o.id;cap.value='';renderDetail();}
 async function getDetail(e,oid,token=null){const o=await call('detail',role==='guest'?{id:oid,accessToken:token}:{id:oid});if(alive(e)){setOrder(o,token);pending=null;}}
 async function refreshList(e,more=false){
  const v=await call(role==='owner'?'queue':'list',role==='owner'?{filter,cursor:more?cursor:null}:{cursor:more?cursor:null});if(!alive(e))return;
  if(!Array.isArray(v.items))throw Error('invalid_receipt');rows=more?[...rows,...v.items.filter(o=>!rows.some(x=>x.id===o.id))]:v.items;cursor=v.nextCursor;renderList();
 }
 async function summary(e){if(role!=='owner')return;const v=await call('summary',{});if(!alive(e))return;if(v.mode!=='candidate'||v.manufacturingReleased!==false)throw Error('invalid_receipt');metrics.replaceChildren();for(const [k,n,f] of [['等待付款',v.awaitingPayment,'awaitingPayment'],['待核對作品',v.awaitingReview,'awaitingReview'],['製作中',v.making,'making'],['已完成出貨',v.shipped,'shipped'],['待對帳',v.awaitingReconcile,'reconcile'],['退款待辦',v.awaitingRefund,'refunds'],['待處理異常',v.exceptions,'exceptions'],['演練淨額',money(v.net),null]]){const box=f?button(metrics,k,()=>run(async e=>{filter=filter===f?'all':f;cursor=null;await refreshList(e);await summary(e);}), 'tx-metric'):add(metrics,'div');if(f){box.setAttribute('aria-pressed',String(filter===f));}else add(box,'small',k);add(box,'strong',String(n));}const totals=add(metrics,'div',undefined,'tx-totals');add(totals,'small','累計演練入帳 '+money(v.received)+' ／ 累計演練退款 '+money(v.refunded));}
 function renderList(){list.replaceChildren();add(list,'h3',role==='guest'?'本分頁訂單':'訂單清單');
  if(role==='owner'&&filter!=='all')button(list,'顯示全部訂單',()=>run(async e=>{filter='all';cursor=null;await refreshList(e);await summary(e);}));
  const items=role==='guest'?localOrders().filter(o=>o.role==='guest'):rows;
  if(!items.length)add(list,'p','目前沒有可查看的訂單。','muted');
  for(const o of items){const b=button(list,o.state?(payment[o.state.paymentState]||'待核對')+' · '+money(o.total):o.id,()=>run(e=>getDetail(e,o.id,o.accessToken??null)),'mock-order');if(o.state)add(b,'span',o.id);}
  if(role!=='guest'&&cursor)button(list,'載入下一頁',()=>run(e=>refreshList(e,true)));
 }
 function renderDetail(){
  detail.replaceChildren();const o=order;if(!o){add(detail,'p','請先選擇訂單。');return;}
  const s=o.state;add(detail,'h2','我的專屬貓咪');add(detail,'p',o.id,'mock-order-id');add(detail,'p',payment[s.paymentState]||'待確認','mock-state');
  // Render only the validated, locked snapshot; discard stale asynchronous previews.
  if(o.design){
   const preview=add(detail,'div');preview.dataset.previewState='loading';
   const note=add(preview,'p','正在準備設計核對圖…','muted');
   const current=()=>preview.isConnected&&order===o&&isActive();
   void (async()=>{
    try{
     if(!globalThis.StudioRender50?.create||o.render?.renderer!=='catlab-2d-v1'||!['natural','flat'].includes(o.render.pigment)||typeof o.render.pearls!=='boolean')throw Error('invalid_render');
     globalThis.StudioRender50.create(o.design);
     const art=el('div',undefined,'mock-art'),modes=[];
     for(const side of ['left','right']){
      if(!current())return;
      const st=side==='right'&&!o.design.same?o.design.right:o.design.left;
      const result=await renderPayPreview(st,o.design.palette,o.design.geometry,o.render);
      if(!current())return;
      const img=el('img');img.alt=side==='left'?'左耳設計核對圖':'右耳設計核對圖';img.dataset.pigment=result.mode;
      img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(result.svg);await img.decode();
      if(!current())return;art.append(img);modes.push(result.mode);
     }
     preview.prepend(art);note.textContent=modes.includes('fallback')?'部分自然紋理暫不可用，已標示純色替代核對圖；仍須人工核對。':o.render.pigment==='natural'?'依鎖定作品的自然紋理設定繪製；仍須人工核對。':'純色核對圖；依鎖定作品與珍珠設定，仍須人工核對。';
     if(modes.includes('fallback'))for(const img of art.querySelectorAll('img'))if(img.dataset.pigment==='fallback')img.alt+='（純色替代）';
     preview.dataset.previewState='ready';
    }catch{if(current()){note.textContent='設計預覽暫不可用；不以其他作品替代。';preview.dataset.previewState='unavailable';}}
   })();
  }
  const track=add(detail,'ol',undefined,'mock-progress');track.setAttribute('aria-label','訂製進度');
  const blocked=s.paymentState!=='paid'||s.reconcileState!=='matched'||s.refundState!=='none'||s.workState==='held';
  const i=['unreviewed','reviewed','making','checked','shipped'].indexOf(s.workState);
  ['付款','核對','製作','品檢','出貨'].forEach((label,j)=>{const li=add(track,'li',label);if(!blocked&&j<=i)li.dataset.done='true';if(!blocked&&j===i)li.setAttribute('aria-current','step');});
  if(blocked)add(detail,'p','目前未達完整付款／製作條件，請以實際交易狀態為準。','muted');
  const d=add(detail,'dl');for(const [k,v] of [['配戴方式',o.hardware==='clip'?'斑斑耳夾':'耳針'],['數量',o.quantity+' 副'],['珍珠',o.render?.pearls?'每耳 3 顆':'無'],['訂單金額',money(o.total)],['付款方式',display(paymentMethod,o.payment)],['製作',work[s.workState]],['對帳',display(reconcile,s.reconcileState)],['退款',display(refund,s.refundState)],['交接授權',({none:'尚未授權',authorized:'僅限演練授權',revoked:'已撤銷・禁止繼續'})[s.workAuthorization]||'尚未確認'],['版本',s.revision]])pair(d,k,v);
  if(o.atm){pair(d,'合成 ATM',o.atm.reference);pair(d,'到期',o.atm.expiresAt);pair(d,'轉帳','不可實際轉帳');}
  if(role==='owner'&&o.materials){
   add(detail,'h3','鎖定實體顏料');pair(d,'底材',o.materials.base);pair(d,'色票版本',o.materials.paletteVersion||'尚未確認');
   for(const side of ['left','right']){add(detail,'h4',side==='left'?'左耳':'右耳');for(const p of o.materials[side]||[]){const dl=add(detail,'dl');pair(dl,p.name,p.code+' · '+p.hex);
    if(typeof p.hex==='string'&&/^#[0-9a-f]{6}$/i.test(p.hex)){const swatch=el('img',undefined,'tx-pigment-swatch');swatch.alt='';swatch.width=18;swatch.height=18;swatch.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18"><rect width="18" height="18" rx="3" fill="'+p.hex+'"/></svg>');dl.firstElementChild.firstElementChild.prepend(swatch);}
   }}
   add(detail,'p','候選色彩可能包含被覆蓋筆畫；須人工核對。','muted');
  }
  button(detail,'重新查詢',()=>run(e=>getDetail(e,o.id,guestToken)));
  if(role==='guest'&&guestToken)button(detail,'保存此筆私人查詢憑證',()=>download('CAT-candidate-access-'+o.id+'.json',{mode:'candidate',id:o.id,accessToken:guestToken}));
  for(const k of actions(o,role)){
   if(k==='reconcile'){const f=add(detail,'label','合成付款交易參考');const ref=add(f,'input');ref.autocomplete='off';ref.maxLength=90;const a=add(detail,'label','合成對帳金額');const amount=add(a,'input');amount.type='number';amount.min='0';amount.value=String(s.received);button(detail,labels[k],()=>run(e=>mutate(e,k,{amount:Number(amount.value),reference:ref.value.trim()})));continue;}
   const data=k==='refund_request'?{amount:s.received-s.refunded}:['review','authorize_work'].includes(k)?{designHash:o.designHash,manifestHash:o.manifestHash}:{};
   button(detail,labels[k],()=>run(e=>mutate(e,k,data)));
  }
  if(role==='owner'&&s.paymentState==='paid'&&s.reconcileState==='matched'&&s.refundState==='none'&&['reviewed','making','checked','shipped'].includes(s.workState))button(detail,'下載製作交接預覽（非製作單）',()=>run(async e=>{const v=await call('packet',{id:o.id});if(alive(e)&&v.packet?.manufacturingReleased===false)download('CAT-PAY-WORK-PREVIEW-'+o.id+'.json',v);}));
  add(detail,'h3','伺服器操作紀錄');const h=add(detail,'ol',undefined,'mock-history');for(const event of o.history||[])add(h,'li',event.revision+' · '+(labels[event.kind]||event.kind)+' · '+event.at);
 }
 async function mutate(e,kind,data){
  const o=order;if(!o)return;const signature=JSON.stringify([o.id,o.state.revision,kind,data]);
  if(pending&&pending.signature!==signature)throw Error('request_conflict');
  pending??={signature,event:{eventId:crypto.randomUUID(),expected:o.state.revision,kind,data}};
  try{const v=await call('apply',{id:o.id,event:pending.event,...(role==='guest'?{accessToken:guestToken}:{})});if(!alive(e))return;setOrder(v,guestToken);pending=null;if(role==='owner'){await summary(e);await refreshList(e);}}
  catch(x){if(['not_found','forbidden','unauthorized','stale_revision','invalid_transition','review_conflict','event_conflict'].includes(x.message))pending=null;throw x;}
 }
 button(controls,'查詢指定訂單',()=>run(e=>getDetail(e,id.value.trim(),cap.value.trim())));
 if(role!=='guest')button(controls,'重新讀取清單',()=>run(async e=>{await refreshList(e);await summary(e);}));
 if(role==='member'){
  // Read guest revision explicitly, then claim under verified member identity. No role switching.
  button(controls,'將訪客訂單綁定到此會員',()=>run(async e=>{
   const oid=id.value.trim(),token=cap.value.trim();if(!token)throw Error('not_found');
   // A lost claim response may have revoked the guest capability already. Retry the exact event.
   if(pending&&pending.claimId!==oid)throw Error('request_conflict');
   if(!pending){const guest=await call('guest-detail',{id:oid,accessToken:token});if(!alive(e))return;pending={claimId:oid,signature:JSON.stringify([oid,guest.state.revision,'claim']),event:{eventId:crypto.randomUUID(),expected:guest.state.revision,kind:'claim',data:{}}};}
   const v=await call('apply',{id:oid,accessToken:token,event:pending.event});if(!alive(e))return;
   pending=null;try{onClaim(oid);}catch{}setOrder(v);await refreshList(e);
  }));
 }
 renderList();renderDetail();
 return {clear,refresh:()=>run(async e=>{if(role!=='guest'){await refreshList(e);await summary(e);}else renderList();}),destroy:()=>{clear();root.remove();}};
}
