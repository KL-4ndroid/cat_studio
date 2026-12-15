'use strict';
const $=id=>document.getElementById(id);
const form=$('checkout'), parts=[...document.querySelectorAll('[data-step]')], steps=[...$('progress').children];
const titles=['將我的貓咪帶回家','配送與聯絡資料','確認訂製與付款','訂製結果'];
const subtitles=['把你的設計變成一副手工耳環。','只使用測試資料，不會送出。','核對規格、金額與付款方式。','所有狀態皆為本機模擬。'];
let current=0, testId=null, frozen=null;
const money=n=>'NT$ '+n.toLocaleString('zh-TW');
const delivery=()=>form.elements.delivery.value;
const price=()=>{const qty=Number($('qty').value),subtotal=800*qty,shipping=delivery()==='home'?80:0;return {qty,subtotal,shipping,total:subtotal+shipping};};
let snapshot=null;
try{const raw=sessionStorage.getItem('cat-checkout-demo-v1');if(raw&&raw.length<4_000_000){const d=JSON.parse(raw);if(d.design?.format==='MILUBANBAN-CAT-DESIGN-V4'&&d.design.version===4&&Array.isArray(d.images)&&d.images.length===2&&d.images.every(s=>typeof s==='string'&&s.startsWith('<svg')&&s.length<1_000_000)){snapshot=d;const pair=document.createElement('div');pair.className='pair';d.images.forEach((svg,i)=>{const im=document.createElement('img');im.alt=i?'右耳設計':'左耳設計';im.width=140;im.height=140;im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);pair.append(im);});$('art').replaceChildren(pair);$('design-title').textContent=String(d.design.title||'我的專屬貓咪').slice(0,40);$('design-code').textContent=String(d.design.code||'').slice(0,80)+' · '+(d.pearls?'有珍珠':'無珍珠');}}}catch{}
function sync(){const p=price();$('subtotal').textContent=money(p.subtotal);$('shipping').textContent=money(p.shipping);$('total').textContent=money(p.total);$('address-wrap').hidden=delivery()!=='home';$('address').required=delivery()==='home';}
function showError(msg){$('error').hidden=!msg;$('error').textContent=msg||'';}
function review(){const info=[['配戴方式',form.elements.hardware.value==='clip'?'斑斑耳夾':'耳針'],['數量',price().qty+' 副'],['珍珠',snapshot?(snapshot.pearls?'保留珍珠':'無珍珠'):'示範作品'],['收件人',$('name').value],['聯絡手機',$('phone').value],['通知信箱',$('email').value],['配送',delivery()==='home'?'宅配・'+$('address').value:'工作室取件'],['合計',money(price().total)]];const dl=$('review');dl.replaceChildren();for(const [k,v] of info){const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;row.append(dt,dd);dl.append(row);}}
function go(n){if(n<0||n>3)return;current=n;parts.forEach((el,i)=>el.hidden=i!==n);steps.forEach((el,i)=>i===n?el.setAttribute('aria-current','step'):el.removeAttribute('aria-current'));$('heading').textContent=titles[n];$('subtitle').textContent=subtitles[n];if(n===2){review();$('confirm').checked=false;}if(n===3){$('sim').hidden=false;$('outcome').hidden=true;}showError('');$('heading').focus();window.scrollTo(0,0);}
function validShipping(){for(const id of ['name','phone','email',...(delivery()==='home'?['address']:[])]){const el=$(id);if(!el.value.trim()||!el.checkValidity()){el.reportValidity();el.focus();showError('請填寫完整的測試配送資料。');return false;}}return true;}
form.addEventListener('submit',e=>e.preventDefault());
form.addEventListener('change',sync);
form.querySelectorAll('[data-next]').forEach(btn=>btn.addEventListener('click',()=>{const n=Number(btn.dataset.next);if(n===2&&!validShipping())return;go(n);}));
form.querySelectorAll('[data-prev]').forEach(btn=>btn.addEventListener('click',()=>go(Number(btn.dataset.prev))));
$('fill').addEventListener('click',()=>{$('name').value='測試顧客';$('phone').value='0900000000';$('email').value='customer@example.invalid';$('address').value='測試市測試區測試路1號（非真實地址）';});
$('pay').addEventListener('click',()=>{if(current!==2||!validShipping())return;if(!$('confirm').checked){$('confirm').reportValidity();showError('請先確認測試訂製內容。');return;}frozen={...price(),payment:form.elements.payment.value,hardware:form.elements.hardware.value};testId='DEMO-'+crypto.randomUUID().slice(0,8).toUpperCase();go(3);});
form.querySelectorAll('[data-result]').forEach(btn=>btn.addEventListener('click',()=>{if(current!==3||!frozen||!testId)return;const result=btn.dataset.result;$('sim').hidden=true;$('outcome').hidden=false;const messages={success:['模擬付款成功','僅為測試結果，不代表收款，也不會建立製作任務。'],pending:['模擬待付款','ATM 取號不等於付款，正式版需等待伺服器確認。'],failed:['模擬付款未完成','沒有扣款。可返回確認頁重試。']};$('result-title').textContent=messages[result][0];$('result-msg').textContent=messages[result][1];$('test-order').textContent=testId+' · '+money(frozen.total);$('retry').hidden=result==='success';$('result-title').tabIndex=-1;$('result-title').focus();}));
$('retry').addEventListener('click',()=>{frozen=null;testId=null;go(2);});sync();
