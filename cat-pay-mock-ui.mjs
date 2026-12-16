import {readMock,applyMock} from './cat-pay-mock-store.mjs';
import {mockTotals,transitionMock} from './cat-pay-mock.mjs';
const $=id=>document.getElementById(id);
const payment={pending:'等待付款',failed:'付款未完成',cancelled:'已取消',expired:'已逾期',paid:'模擬已付款',late_paid:'異常入帳・暫停製作',refunded:'模擬已退款'};
const fulfillment={unreviewed:'尚未核對',reviewed:'設計核對完成',making:'製作中',checked:'品檢完成',shipped:'已出貨（模擬）',held:'暫停製作'};
const refund={none:'無',requested:'退款申請中',approved:'待模擬退款',completed:'已模擬退款'};
const reconcile={unverified:'未對帳',matched:'對帳相符',mismatch:'對帳異常'};
const events={atm_issue:'模擬 ATM 取號',paid:'模擬付款入帳',failed:'模擬信用卡失敗',expire:'模擬到期',refund_confirm:'模擬退款入帳',reconcile:'核對款項',cancel:'取消未付款訂單',refund_request:'申請全額退款',refund_approve:'核准退款申請',review:'核對設計規格',start:'開始製作（模擬）',quality:'完成品檢（模擬）',ship:'完成出貨（模擬）'};
const groups={customer:['cancel','refund_request'],provider:['atm_issue','paid','failed','expire','refund_confirm'],owner:['reconcile','refund_approve','review','start','quality','ship']};
let role='customer',selected=null;
const money=n=>'NT$ '+n.toLocaleString('zh-TW');
function el(tag,text,cls){const x=document.createElement(tag);if(text!==undefined)x.textContent=text;if(cls)x.className=cls;return x;}
function error(message=''){$('mock-error').textContent=message;$('mock-error').hidden=!message;}
function evt(o,type,extra={}){
 const at=type==='expire'&&o.atm?new Date(Math.max(Date.now(),Date.parse(o.atm.expiresAt))).toISOString():new Date().toISOString();
 const v={id:crypto.randomUUID(),expected:o.revision,type,at};
 if(type==='paid')Object.assign(v,{amount:o.total,reference:'SIM-TRADE-'+o.id.slice(4)});
 if(type==='refund_request')v.amount=o.received-o.refunded;
 if(type==='refund_confirm')v.amount=o.refundAmount;
 if(type==='reconcile')Object.assign(v,{amount:o.received,reference:o.providerReference});
 return Object.assign(v,extra);
}
function operate(o,type,extra){try{applyMock(o.id,evt(o,type,extra),role);error();render();}catch{error('目前狀態不允許此操作，請重新核對訂單。');render();}}
function render(){
 let rows;try{rows=readMock();}catch{error('無法讀取模擬資料。未修改任何訂單。');return;}
 if(!rows.some(r=>r.order.id===selected))selected=rows.at(-1)?.order.id||null;
 for(const key of Object.keys(groups))$(key+'-tab').setAttribute('aria-pressed',String(key===role));
 $('mock-heading').textContent={customer:'我的訂單',provider:'金流模擬器',owner:'工作室訂單管理'}[role];
 $('mock-description').textContent={customer:'查看本分頁的訂製進度、取消與退款申請。',provider:'只模擬金流事件，沒有真實交易。',owner:'核對款項及作品，模擬接單、品檢及出貨。'}[role];
 const metrics=$('metrics');metrics.hidden=role!=='owner';metrics.replaceChildren();
 const totals=mockTotals(rows.map(r=>r.order));for(const [name,value] of [['測試訂單',totals.orders],['模擬入帳',money(totals.received)],['模擬退款',money(totals.refunded)],['模擬淨額',money(totals.net)],['待處理異常',totals.exceptions]]){const cell=el('div');cell.append(el('small',name),el('strong',String(value)));metrics.append(cell);}
 const list=$('orders');list.replaceChildren();
 if(!rows.length)list.append(el('p','尚無測試訂單，請先完成四步結帳。','muted'));
 for(const {order:o} of [...rows].reverse()){
  const button=el('button',payment[o.paymentState]+' · '+money(o.total),'mock-order');button.type='button';button.setAttribute('aria-pressed',String(selected===o.id));button.append(el('span',o.id),el('span',fulfillment[o.fulfillment]));button.onclick=()=>{selected=o.id;error();render();};list.append(button);
 }
 const detail=$('mock-detail');detail.replaceChildren();const row=rows.find(r=>r.order.id===selected);
 if(!row){detail.append(el('p','請先選擇測試訂單。'));return;}
 const o=row.order;detail.append(el('p',o.id,'mock-order-id'),el('p',payment[o.paymentState],'mock-state'));
 const art=el('div',undefined,'mock-art');
 for(const [i,s] of row.snapshot.images.entries()){if(typeof s!=='string'||!s.startsWith('<svg'))continue;const img=el('img');img.alt=i?'右耳設計':'左耳設計';img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s);art.append(img);}detail.append(art);
 const d=el('dl');const values=[['配戴方式',o.hardware==='clip'?'斑斑耳夾':'耳針'],['數量',o.quantity+' 副'],['珍珠',o.pearls?'有':'無'],['付款',o.payment==='ATM'?'ATM':'信用卡'],['訂單金額',money(o.total)],['模擬入帳',money(o.received)],['模擬退款',money(o.refunded)],['對帳',reconcile[o.reconcileState]],['製作進度',fulfillment[o.fulfillment]],['退款',refund[o.refundState]]];
 if(o.atm)values.push(['模擬取號',o.atm.reference],['測試到期',new Date(o.atm.expiresAt).toLocaleString('zh-TW')],['轉帳說明','非真實帳號，不可轉帳']);
 for(const [k,v] of values){const line=el('div');line.append(el('dt',k),el('dd',v));d.append(line);}detail.append(d);
 const controls=el('div',undefined,'mock-controls');
 for(const type of groups[role]){
  try{transitionMock(o,evt(o,type),role);}catch{continue;}
  const button=el('button',events[type],type==='cancel'||type==='refund_request'?'secondary':'');button.type='button';button.dataset.event=type;button.onclick=()=>operate(o,type);controls.append(button);
  if(type==='reconcile'){const mismatch=el('button','模擬對帳金額不符','secondary');mismatch.type='button';mismatch.dataset.event='mismatch';mismatch.onclick=()=>operate(o,type,{amount:o.received+1});controls.append(mismatch);}
 }
 detail.append(controls);
 if(role==='owner'){const download=el('button','下載鎖定設計 JSON','secondary');download.type='button';download.onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({mode:'mock',design:row.snapshot.design,render:row.snapshot.render,hardware:o.hardware,quantity:o.quantity},null,2)],{type:'application/json'}));const a=el('a');a.href=url;a.download=o.id+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};detail.append(download);}
 detail.append(el('h2','操作紀錄'));const hist=el('ol',undefined,'mock-history');for(const e of o.history)hist.append(el('li',events[e.type]+' · '+new Date(e.at).toLocaleString('zh-TW')));detail.append(hist);
}
for(const key of Object.keys(groups))$(key+'-tab').onclick=()=>{role=key;error();render();$('mock-heading').focus();};
render();
for(const key of Object.keys(groups))$(key+'-tab').disabled=false;
