// Stage-only browser controller. No secrets in URL, no card data, no production gateway.
(function(){
'use strict';
const key='cat-pay-stage-pending-v1', gateway='https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5';
const params=new URLSearchParams(location.search);
const active=params.get('stage')==='1'&&params.getAll('stage').length===1;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const token=/^[A-Za-z0-9_-]{43}$/;
function read(){const raw=sessionStorage.getItem(key);if(!raw)return null;if(raw.length>1_100_000)throw Error('invalid_session');const v=JSON.parse(raw);if(v.version!==1||!uuid.test(v.body?.requestId||'')||!token.test(v.body?.accessToken||'')||typeof v.sent!=='boolean')throw Error('invalid_session');return v;}
function persist(v){const raw=JSON.stringify(v);if(new TextEncoder().encode(JSON.stringify(v.body)).length>958192||raw.length>1_100_000)throw Error('design_too_large');sessionStorage.setItem(key,raw);}
function clear(){sessionStorage.removeItem(key);}
function sameDesign(snapshot,record){try{const d=snapshot.design,b=record.body,selected=Object.fromEntries(['format','version','revision','same','left','right','geometry','palette'].map(k=>[k,d[k]]));return JSON.stringify(selected)===JSON.stringify(b.design)&&JSON.stringify(snapshot.render)===JSON.stringify(b.render);}catch{return false;}}
function newToken(){return btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');}
function bodyOf(snapshot,values){
 if(!snapshot?.design||!snapshot.render||!['natural','flat'].includes(snapshot.render.pigment)||snapshot.render.pearls!==snapshot.pearls)throw Error('design_required');
 const d=snapshot.design,design=Object.fromEntries(['format','version','revision','same','left','right','geometry','palette'].map(k=>[k,d[k]]));
 return {requestId:crypto.randomUUID(),accessToken:newToken(),design,render:{renderer:snapshot.render.renderer,pigment:snapshot.render.pigment,pearls:snapshot.render.pearls},hardware:values.hardware,quantity:values.quantity,delivery:values.delivery,payment:values.payment,recipient:values.recipient,confirmed:true};
}
async function call(op,body){
 const r=await fetch('/api/checkout?op='+op,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),credentials:'same-origin',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});
 if(!r.ok){const e=Error('stage_unavailable');e.status=r.status;throw e;}return r.json();
}
function validateOrder(order,record){
 const b=record.body,total=b.quantity*800+(b.delivery==='home'?80:0);
 if(!order||order.mode!=='stage'||order.manufacturingReleased!==false||order.requestId!==b.requestId||!/^CTS[0-9A-F]{16}$/.test(order.tradeNo)||order.total!==total||order.payment!==b.payment||!['awaiting_stage_payment','stage_paid'].includes(order.state))throw Error('invalid_order_response');
 return order;
}
function validateForm(form,order){
 const f=form?.fields, keys=['MerchantID','MerchantTradeNo','MerchantTradeDate','PaymentType','TotalAmount','TradeDesc','ItemName','ReturnURL','ClientBackURL','ChoosePayment','EncryptType','CheckMacValue'];
 if(form?.url!==gateway||!f||Object.keys(f).length!==keys.length||keys.some(k=>typeof f[k]!=='string')||!/^\d{1,10}$/.test(f.MerchantID)||f.MerchantTradeNo!==order.tradeNo||f.TotalAmount!==String(order.total)||f.PaymentType!=='aio'||f.ChoosePayment!==order.payment||f.EncryptType!=='1'||!/^[A-F0-9]{64}$/.test(f.CheckMacValue))throw Error('invalid_gateway');
 const back=new URL(f.ClientBackURL),ret=new URL(f.ReturnURL);
 if(back.protocol!=='https:'||(location.protocol==='https:'&&back.origin!==location.origin)||ret.origin!==back.origin||back.username||back.password||ret.username||ret.password||back.pathname!=='/checkout-demo.html'||back.search!=='?stage=1&return=1'||ret.pathname!=='/api/checkout'||ret.search!=='?op=callback')throw Error('invalid_gateway');
 return f;
}
function submit(form,order,record){
 if(record.sent)throw Error('already_dispatched');
 const f=validateForm(form,order),node=document.createElement('form');node.method='POST';node.action=gateway;node.hidden=true;
 for(const [name,value] of Object.entries(f)){const field=document.createElement('input');field.type='hidden';field.name=name;field.value=value;node.append(field);}
 // Save before navigation. No automatic second payment submission after ambiguous return.
 persist({...record,sent:true});
 document.body.append(node);node.submit();
}
window.CatPayStage=Object.freeze({active,read,persist,clear,sameDesign,bodyOf,call,validateOrder,submit});
})();
