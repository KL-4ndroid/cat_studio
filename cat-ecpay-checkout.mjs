// Server-only protocol candidate. No HTTP route, storage or live transactions.
import {createHash,timingSafeEqual} from 'node:crypto';
const STAGE='https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5';
const PROD='https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5';
export function checkMac(fields,{hashKey,hashIV}){
 if(!hashKey||!hashIV)throw Error('credentials_missing');
 const keys=Object.keys(fields).filter(k=>k.toLowerCase()!=='checkmacvalue').sort((a,b)=>a.toLowerCase()<b.toLowerCase()?-1:a.toLowerCase()>b.toLowerCase()?1:0);
 if(new Set(keys.map(k=>k.toLowerCase())).size!==keys.length||keys.some(k=>!/^[A-Za-z][A-Za-z0-9]*$/.test(k)||!['string','number'].includes(typeof fields[k])))throw Error('invalid_fields');
 const raw='HashKey='+hashKey+'&'+keys.map(k=>k+'='+fields[k]).join('&')+'&HashIV='+hashIV;
 const encoded=encodeURIComponent(raw).replace(/%20/g,'+').replace(/~/g,'%7E').replace(/'/g,'%27').toLowerCase();
 return createHash('sha256').update(encoded,'utf8').digest('hex').toUpperCase();
}
export function verifyMac(fields,config){
 try{const value=fields.CheckMacValue;if(typeof value!=='string'||!/^[A-Fa-f0-9]{64}$/.test(value))return false;return timingSafeEqual(Buffer.from(value.toUpperCase(),'hex'),Buffer.from(checkMac(fields,config),'hex'));}catch{return false;}
}
export function checkoutFields(order,config){
 // Only an already persisted, server-priced order can be passed by future handler.
 if(!['stage','production'].includes(config.mode)||!/^\d{1,10}$/.test(config.merchantId||'')||!config.hashKey||!config.hashIV)throw Error('unconfigured');
 if(config.mode==='production'&&config.liveEnabled!==true)throw Error('live_disabled');
 if(!/^[A-Za-z0-9]{1,20}$/.test(order.tradeNo)||!Number.isSafeInteger(order.total)||order.total<1||!['Credit','ATM'].includes(order.payment)||!/^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}$/.test(order.tradeDate))throw Error('invalid_order');
 const origin=new URL(config.origin);if(origin.protocol!=='https:'||origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash)throw Error('invalid_origin');
 const fields={MerchantID:config.merchantId,MerchantTradeNo:order.tradeNo,MerchantTradeDate:order.tradeDate,PaymentType:'aio',TotalAmount:String(order.total),TradeDesc:'CAT LAB 客製耳環',ItemName:'CAT LAB 客製貓咪耳環',ReturnURL:new URL('/api/checkout?op=callback',origin).href,ClientBackURL:new URL(config.mode==='stage'?'/checkout-demo.html?stage=1&return=1':'/order-result.html',origin).href,ChoosePayment:order.payment,EncryptType:'1'};
 fields.CheckMacValue=checkMac(fields,config);
 return {url:config.mode==='stage'?STAGE:PROD,fields};
}
export function classifyCallback(fields,order,config){
 // Valid notification is only a candidate for an atomic persisted transition.
 if(!verifyMac(fields,config)||fields.MerchantID!==config.merchantId||fields.MerchantTradeNo!==order.tradeNo||fields.TradeAmt!==String(order.total)||!fields.TradeNo||!/^\d+$/.test(fields.TradeNo))return 'reject';
 if(fields.SimulatePaid==='1')return 'simulated';
 if(fields.SimulatePaid!==undefined&&fields.SimulatePaid!=='0')return 'reject';
 if(fields.RtnCode!=='1')return 'not_paid';
 if(config.mode==='stage')return 'stage_paid_candidate';
 if(config.mode!=='production'||config.liveEnabled!==true)return 'reject';
 return 'paid_candidate';
}
