import {memberSession,quoteFor,readPending,prepareOrder,resumeOrder} from './cat-pay-hosted-test-client.mjs';
const $=id=>document.getElementById(id),form=$('checkout'),parts=[...form.querySelectorAll('[data-step]')],steps=[...$('progress').children];
const titles=['將我的貓咪帶回家','配送與聯絡資料','確認訂製與付款','訂製結果'];
const subtitles=['確認你的專屬設計與規格。','只填入合成資料。','核對測試規格、價格與付款方式。','伺服器已確認原測試訂單。'];
const money=n=>'NT$ '+n.toLocaleString('zh-TW'), fail=c=>{throw Error(c)};
let session=null,snapshot=null,policy=null,current=0,epoch=0,busy=false,ready=false;
const error=s=>{$('error').hidden=!s;$('error').textContent=s||''};
function locked(message){
 epoch++;ready=false;session=null;snapshot=null;policy=null;form.hidden=true;$('summary').hidden=true;$('art').replaceChildren();$('design-title').textContent='';$('design-code').textContent='';$('review').replaceChildren();$('test-order').textContent='';
 for(const id of ['name','phone','email','address'])$(id).value='';
 $('confirm').checked=false;$('resume').hidden=true;$('reload').hidden=false;$('heading').textContent='測試訂製尚未確認';$('subtitle').textContent=message;error('');
}
function message(e){return ({unauthorized:'請先登入指定測試會員，再重新確認。',forbidden:'這個帳號尚未取得測試資格。',not_found:'受控測試入口尚未開放，或原訂單不存在。',request_conflict:'原測試訂單屬於另一登入身份，或尚未確認。請使用原帳號恢復，勿另建訂單。',palette_mismatch:'色票已更新，請返回創作室核對並重新開啟。',policy_unavailable:'合成價格政策尚未啟用。',design_required:'沒有原作品，請從創作室完成設計後進入。',test_order_limit:'此測試會員已達 20 筆上限。',invalid_storage:'原訂單暫存異常，請先查詢會員訂單，不要重複建立。',network_error:'連線中斷，請重新確認原訂單。'})[e?.message]||'訂單尚未確認。請重新查詢，勿重複建立。';}
function price(){const qty=Number($('qty').value),delivery=form.elements.delivery.value,subtotal=policy.unit*qty,shipping=policy[delivery];return {qty,subtotal,shipping,total:subtotal+shipping};}
function sync(){if(!policy)return;const p=price();$('subtotal').textContent=money(p.subtotal);$('shipping').textContent=money(p.shipping);$('total').textContent=money(p.total);$('address-wrap').hidden=form.elements.delivery.value!=='home';}
function fill(){ $('name').value='測試顧客';$('phone').value='0900000000';$('email').value='customer@example.invalid';$('address').value='測試市測試區測試路1號（非真實地址）';}
function recipient(){return {name:$('name').value,phone:$('phone').value,email:$('email').value,address:form.elements.delivery.value==='home'?$('address').value:''};}
function validShipping(){const r=recipient();return r.name==='測試顧客'&&r.phone==='0900000000'&&r.email==='customer@example.invalid'&&r.address===(form.elements.delivery.value==='home'?'測試市測試區測試路1號（非真實地址）':'');}
function review(){const p=price(),r=recipient();const rows=[['配戴方式',form.elements.hardware.value==='clip'?'斑斑耳夾':'耳針'],['數量',p.qty+' 副'],['珍珠',snapshot.pearls?'保留珍珠':'無珍珠'],['收件人',r.name],['手機',r.phone],['Email',r.email],['配送',r.address||'工作室取件'],['合計',money(p.total)]];const dl=$('review');dl.replaceChildren();for(const [k,v] of rows){const div=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;div.append(dt,dd);dl.append(div);}}
function go(n){current=n;form.hidden=false;parts.forEach((p,i)=>p.hidden=i!==n);steps.forEach((p,i)=>i===n?p.setAttribute('aria-current','step'):p.removeAttribute('aria-current'));$('heading').textContent=titles[n];$('subtitle').textContent=subtitles[n];if(n===2){review();$('confirm').checked=false;}error('');$('heading').focus();window.scrollTo(0,0);}
function receipt(o){ready=false;$('summary').hidden=true;$('resume').hidden=true;$('reload').hidden=false;go(3);$('test-order').textContent=o.id+' · '+money(o.total);}
function showPending(p){ready=false;form.hidden=true;$('summary').hidden=true;$('heading').textContent=p.status==='pending'?'原測試訂單尚待確認':'原測試訂單';$('subtitle').textContent='使用同一會員查詢原訂單。不會另外建立訂單。';$('resume').hidden=false;$('resume').textContent=p.status==='pending'?'恢復原測試訂單':'查詢原測試訂單';$('reload').hidden=false;}
function loadSnapshot(binding){
 let d;try{const raw=sessionStorage.getItem('cat-pay-hosted-test-snapshot-v1');if(!raw||raw.length>=4000000)fail('design_required');d=JSON.parse(raw);}catch{fail('design_required')}
 if(d.hostedBinding!==binding)fail('request_conflict');
 if(d?.design?.format!=='MILUBANBAN-CAT-DESIGN-V4'||d.design.version!==4||d.txContext?.policyVersion!=='hosted-test-v1'||typeof d.txContext?.paletteVersion!=='string'||d.render?.renderer!=='catlab-2d-v1'||!['natural','flat'].includes(d.render.pigment)||d.render.pearls!==d.pearls||!Array.isArray(d.images)||d.images.length!==2||d.images.some(s=>typeof s!=='string'||!s.startsWith('<svg')||s.length>=1000000))fail('design_required');return d;
}
async function init(){
 if(busy)return;busy=true;locked('正在確認登入與原訂單。');const e=epoch;
 try{
  if(location.pathname!=='/checkout-test.html'||location.search||location.protocol!=='https:'||window.parent!==window)fail('not_found');
  const s=await memberSession();if(e!==epoch)return;session=s;const p=readPending();if(p){if(p.binding!==s.binding)fail('request_conflict');showPending(p);return;}
  const d=loadSnapshot(s.binding),q=await quoteFor(d.txContext.paletteVersion,s);if(e!==epoch)return;
  snapshot=d;policy=q.policy;
  const pair=document.createElement('div');pair.className='pair';d.images.forEach((svg,i)=>{const im=document.createElement('img');im.alt=i?'右耳設計':'左耳設計';im.width=140;im.height=140;im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);pair.append(im);});$('art').replaceChildren(pair);$('design-title').textContent=String(d.design.title||'我的專屬貓咪').slice(0,40);$('design-code').textContent=(d.pearls?'有珍珠':'無珍珠')+' · '+(d.render.pigment==='natural'?'自然顏料':'純色');
  $('home-label').textContent='宅配（'+money(policy.home)+'）';$('manual-label').textContent='工作室取件（'+money(policy.manual)+'）';sync();$('summary').hidden=false;$('reload').hidden=true;ready=true;go(0);
 }catch(err){if(e===epoch){locked(message(err));}}finally{busy=false}
}
function bodyOf(){const d=snapshot.design;const design=Object.fromEntries(['format','version','revision','same','left','right','geometry','palette'].map(k=>[k,d[k]]));const accessToken=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');return {requestId:crypto.randomUUID(),accessToken,design,render:{...snapshot.render},hardware:form.elements.hardware.value,quantity:price().qty,delivery:form.elements.delivery.value,payment:form.elements.payment.value,recipient:recipient(),confirmed:true,paletteVersion:snapshot.txContext.paletteVersion,policyVersion:policy.version};}
async function send(resuming=false){
 if(busy||!session||!resuming&&(!ready||current!==2||!validShipping()||!$('confirm').checked)){if(!resuming&&ready)error('請先填入測試配送資料並確認訂製。');return;}
 busy=true;$('pay').disabled=true;$('resume').disabled=true;const e=epoch;
 try{
  const p=resuming?readPending():prepareOrder(bodyOf(),session);if(!p||p.binding!==session.binding)fail('request_conflict');
  const o=await resumeOrder(p,session);if(e===epoch)receipt(o);
 }catch(err){if(e===epoch){let p=null;try{p=readPending()}catch{}if(p&&p.binding===session?.binding)showPending(p);error(message(err));}}
 finally{busy=false;$('pay').disabled=false;$('resume').disabled=false}
}
form.onsubmit=e=>e.preventDefault();form.onchange=sync;$('fill').onclick=fill;
form.querySelectorAll('[data-next]').forEach(b=>b.onclick=()=>{if(!ready||busy)return;const n=Number(b.dataset.next);if(n===2&&!validShipping()){error('請先填入測試資料。');return;}go(n);});
form.querySelectorAll('[data-prev]').forEach(b=>b.onclick=()=>{if(ready&&!busy)go(Number(b.dataset.prev));});
$('pay').onclick=()=>send();$('resume').onclick=()=>send(true);$('reload').onclick=()=>init();
try{const channel=new BroadcastChannel('cat-account-auth-v1');channel.onmessage=()=>locked('登入狀態已變更，請重新確認。');}catch{}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')locked('請重新確認登入狀態。');});window.addEventListener('pagehide',()=>locked('請重新確認登入狀態。'));window.addEventListener('pageshow',e=>{if(e.persisted)void init();});
void init();
