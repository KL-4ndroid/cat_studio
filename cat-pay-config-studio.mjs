// PAY-CFG Owner-only candidate. No secret persistence in browser, no live payment controls.
const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e};
const button=text=>{const b=el('button',text);b.type='button';return b};
const messages={cfg_reauthentication_required:'請登出並重新以密碼登入，5 分鐘內完成儲存。',cfg_conflict:'設定版本已變更，請重新讀取後再輸入。',cfg_invalid:'欄位格式不符，請重新確認。',encryption_unavailable:'伺服器加密尚未完成設定。',not_found:'金流設定尚未開放。',unauthorized:'登入已失效，請重新登入。',forbidden:'沒有管理者設定權限。',cfg_limit:'版本或儲存次數達上限。',rate_limited:'操作過於頻繁，請稍後再試。'};
export function mountPaymentConfig({host,getSession}){
 let epoch=0,controller=null;
 function reset(){epoch++;controller?.abort();controller=null;for(const i of host.querySelectorAll('input'))i.value='';host.replaceChildren();}
 async function open(){
  reset();const e=epoch,s=getSession();
  const active=()=>{const n=getSession();return e===epoch&&n.epoch===s.epoch&&n.token===s.token&&n.role==='owner'&&n.view==='payment'&&!!s.token};
  if(!active()||location.protocol!=='https:'||window.parent!==window)return;
  let mode='stage',snapshot=null,busy=false;
  const title=el('h2','金流與營運設定'),intro=el('p','金鑰只可更新，不可回讀。測試與正式環境分開；儲存設定不會啟用正式收款。');
  const modes=el('div'),stage=button('測試環境'),production=button('正式環境'),reload=button('重新讀取');modes.className='pay-cfg-modes';modes.append(stage,production,reload);
  const status=el('p','正在確認管理者資格…');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  const body=el('div');body.className='pay-cfg-content';host.append(title,intro,modes,status,body);
  const field=(label,type='text')=>{const l=el('label',label),i=el('input');i.type=type;i.autocomplete='off';i.spellcheck=false;l.append(i);return {l,i}};
  const render=()=>{
   for(const i of body.querySelectorAll('input'))i.value='';body.replaceChildren();
   stage.setAttribute('aria-pressed',String(mode==='stage'));production.setAttribute('aria-pressed',String(mode==='production'));
   if(!snapshot)return;
   const credentials=el('section'),ct=el('h3','綠界串接資料');
   const credentialStatus=el('p',snapshot.configured?'已保存加密版本 v'+snapshot.version+'（未驗證連線）':'尚未設定');
   const form=el('form');form.autocomplete='off';
   const merchant=field('MerchantID｜特店編號'),key=field('HashKey｜串接金鑰','password'),iv=field('HashIV｜串接金鑰','password');
   merchant.i.inputMode='numeric';merchant.i.maxLength=10;merchant.i.pattern='[0-9]{1,10}';
   for(const i of [key.i,iv.i]){i.minLength=i.maxLength=16;i.autocomplete='new-password';}
   for(const i of [merchant.i,key.i,iv.i])i.required=true;
   const save=button('加密儲存金鑰');save.type='submit';save.disabled=!snapshot.encryptionReady;
   form.append(merchant.l,key.l,iv.l,save);
   credentials.append(ct,credentialStatus,el('p','更換時須一次填入完整三項，不會顯示已儲存值。'),form);
   if(!snapshot.encryptionReady)credentials.append(el('p','伺服器加密主金鑰尚未設定，暫不能儲存。'));
   const policy=el('section'),pt=el('h3','商品與配送政策（草稿）'),pform=el('form'),fields={};
   const defs=[['unitPrice','每副售價（NT$）',1,100000],['homeShipping','宅配運費（NT$）',0,10000],['freeShippingThreshold','免運門檻（留空表示不設定）',1,1000000],['maxQuantity','單筆數量上限',1,100],['leadDaysMin','製作最短天數',1,365],['leadDaysMax','製作最長天數',1,365],['atmExpiryDays','ATM 付款期限（天）',1,60]];
   pform.autocomplete='off';
   for(const [k,label,min,max] of defs){const f=field(label,'number');f.i.min=min;f.i.max=max;f.i.step=1;f.i.inputMode='numeric';f.i.required=k!=='freeShippingThreshold';f.i.value=snapshot.policy?.[k]??'';fields[k]=f.i;pform.append(f.l);}
   const credit=field('信用卡','checkbox'),atm=field('ATM 虛擬帳號','checkbox');
   credit.i.checked=snapshot.policy?.paymentMethods?.includes('Credit')??false;atm.i.checked=snapshot.policy?.paymentMethods?.includes('ATM')??false;
   const savePolicy=button('儲存政策草稿');savePolicy.type='submit';pform.append(credit.l,atm.l,savePolicy);
   policy.append(pt,el('p',snapshot.policyVersion?'草稿版本 v'+snapshot.policyVersion:'尚未設定正式營運政策'),pform,el('p','草稿不會改變現有商品報價或已成立訂單。'));
   const live=el('section');live.append(el('h3','正式收款：關閉'),el('p','需官方金流、正式訂單及安全驗收通過，再由管理者獨立核准啟用。'));
   body.append(credentials,policy,live);
   form.onsubmit=async ev=>{ev.preventDefault();if(!active()||busy||!snapshot?.encryptionReady)return;const data={mode,expected:snapshot.version,credentials:{merchantId:merchant.i.value,hashKey:key.i.value,hashIV:iv.i.value}};for(const i of [merchant.i,key.i,iv.i])i.value='';await mutate('save-credentials',data);};
   pform.onsubmit=async ev=>{ev.preventDefault();if(!active()||busy||!snapshot)return;const draft=Object.fromEntries(Object.entries(fields).map(([k,i])=>[k,k==='freeShippingThreshold'&&i.value===''?null:Number(i.value)]));draft.paymentMethods=[...(credit.i.checked?['Credit']:[]),...(atm.i.checked?['ATM']:[])];await mutate('save-policy',{mode,expected:snapshot.policyVersion,policy:draft});};
  };
  function check(v){if(v?.mode!==mode||typeof v.configured!=='boolean'||typeof v.encryptionReady!=='boolean'||!Number.isInteger(v.version)||!Number.isInteger(v.policyVersion)||v.productionAvailable!==false||v.acceptNewPayments!==false||v.manufacturingReleased!==false||v.verification!=='not_verified')throw Error('configuration_unavailable');return v;}
  async function call(op,data){if(!active())throw Error('unauthorized');controller=new AbortController();const r=await fetch('/api/pay-config?action='+op,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+s.token},body:JSON.stringify(data),credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(30000)])});const v=await r.json();if(!r.ok)throw Error(Object.hasOwn(messages,v?.error)?v.error:'configuration_unavailable');return check(v);}
  const lock=v=>{busy=v;for(const b of [stage,production,reload])b.disabled=v;for(const i of body.querySelectorAll('input,button'))i.disabled=v;};
  async function load(){if(busy||!active())return;lock(true);snapshot=null;render();status.textContent='正在讀取設定…';try{const v=await call('status',{mode});if(!active())return;snapshot=v;status.textContent='已讀取設定；正式收款仍關閉。';}catch(err){if(active())status.textContent=messages[err.message]||'暫時無法確認設定，請重新讀取。';}finally{if(active()){lock(false);render();}}}
  async function mutate(op,data){lock(true);status.textContent='正在加密／保存…';try{const saved=await call(op,data);if(!active())return;const v=await call('status',{mode});if(!active())return;const field=op==='save-credentials'?'version':'policyVersion';if(saved[field]!==data.expected+1||v[field]!==saved[field])throw Error('cfg_conflict');snapshot=v;status.textContent='已保存並核對新版；正式收款仍關閉。';}catch(err){if(active()){snapshot=null;status.textContent=(messages[err.message]||'無法確認是否儲存成功。')+' 請重新讀取，不會自動重送。';}}finally{if(active()){lock(false);render();}}}
  stage.onclick=()=>{if(!busy&&mode!=='stage'){mode='stage';void load();}};production.onclick=()=>{if(!busy&&mode!=='production'){mode='production';void load();}};reload.onclick=()=>load();
  await load();
 }
 window.addEventListener('pagehide',reset);
 return Object.freeze({open,reset});
}
