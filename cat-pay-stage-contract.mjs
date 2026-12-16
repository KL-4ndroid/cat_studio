// Stage-only order contract. No network, no live transactions.
import {randomBytes,createHash} from 'node:crypto';
import {canonical,sha256,validateDesign,LIMITS} from './cat-gallery-contract.mjs';
import {checkoutFields,verifyMac} from './cat-ecpay-checkout.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const token=/^[A-Za-z0-9_-]{43}$/;
const fail=code=>{throw Object.assign(new Error(code),{code});};
function exact(v,keys){if(!v||Array.isArray(v)||typeof v!=='object'||![Object.prototype,null].includes(Object.getPrototypeOf(v))||Object.keys(v).length!==keys.length||keys.some(k=>!Object.hasOwn(v,k)))fail('invalid_fields');}
export const STAGE_PRICE=Object.freeze({unit:800,home:80,manual:0,maxQuantity:5});
export const BODY_LIMIT=LIMITS.inlineBytes+8192;
export function stageQuote(quantity,delivery){
 if(!Number.isInteger(quantity)||quantity<1||quantity>STAGE_PRICE.maxQuantity||!['home','manual'].includes(delivery))fail('invalid_quote');
 const unit=STAGE_PRICE.unit,shipping=STAGE_PRICE[delivery];return {quantity,unit,shipping,total:unit*quantity+shipping};
}
export function accessHash(value){
 if(typeof value!=='string'||!token.test(value)||Buffer.from(value,'base64url').toString('base64url')!==value)fail('invalid_token');
 return createHash('sha256').update('cat-pay-stage-v1:'+value).digest('hex');
}
export function stageOrder(input){
 exact(input,['requestId','accessToken','design','render','hardware','quantity','delivery','payment','recipient','confirmed']);
 if(!UUID.test(input.requestId||'')||input.confirmed!==true||!['clip','pin'].includes(input.hardware)||!['Credit','ATM'].includes(input.payment))fail('invalid_fields');
 exact(input.render,['renderer','pigment','pearls']);
 if(input.render.renderer!=='catlab-2d-v1'||!['natural','flat'].includes(input.render.pigment)||typeof input.render.pearls!=='boolean')fail('invalid_render');
 // Stage cannot store real recipient data. Only exact synthetic fixture is accepted.
 exact(input.recipient,['name','phone','email','address']);
 if(input.recipient.name!=='測試顧客'||input.recipient.phone!=='0900000000'||input.recipient.email!=='customer@example.invalid'||input.recipient.address!==(input.delivery==='home'?'測試市測試區測試路1號（非真實地址）':''))fail('synthetic_recipient_required');
 const quote=stageQuote(input.quantity,input.delivery),d=validateDesign(input.design);
 if(d.bytes>LIMITS.inlineBytes)fail('design_too_large');
 const snapshot={design:d.snapshot,designHash:d.hash,render:{...input.render},hardware:input.hardware,delivery:input.delivery,payment:input.payment,quote,recipient:{...input.recipient},priceVersion:'stage-v1',manufacturingVerified:false};
 return {requestId:input.requestId,accessHash:accessHash(input.accessToken),inputHash:sha256(canonical(snapshot)),snapshot};
}
export function tradeNo(){return 'CTS'+randomBytes(8).toString('hex').toUpperCase();}
export function tradeDate(now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(now).map(p=>[p.type,p.value]));
 return parts.year+'/'+parts.month+'/'+parts.day+' '+parts.hour+':'+parts.minute+':'+parts.second;
}
export function parseCallback(raw){
 if(typeof raw!=='string'||Buffer.byteLength(raw)>32768||!raw||/%(?![0-9a-fA-F]{2})/.test(raw))fail('invalid_callback');
 const entries=[...new URLSearchParams(raw)],seen=new Set();
 if(entries.length>100||entries.some(([k,v])=>{const lower=k.toLowerCase();if(seen.has(lower)||!/^[A-Za-z][A-Za-z0-9]*$/.test(k)||v.length>4096)return true;seen.add(lower);return false;}))fail('invalid_callback');
 return Object.fromEntries(entries);
}
export function stageNotice(fields,order,config){
 if(config.mode!=='stage'||!verifyMac(fields,config)||fields.MerchantID!==config.merchantId||fields.MerchantTradeNo!==order.tradeNo||fields.TradeAmt!==String(order.total)||!/^\d{1,32}$/.test(fields.TradeNo||'')||!['0','1'].includes(fields.SimulatePaid)||!/^\d{1,10}$/.test(fields.RtnCode||''))return 'reject';
 if(typeof fields.PaymentType!=='string'||!fields.PaymentType.startsWith(order.payment+'_'))return 'reject';
 if(fields.SimulatePaid==='1')return 'simulated';
 return fields.RtnCode==='1'?'stage_paid':'not_paid';
}
export function stageForm(order,config){
 if(config.mode!=='stage')fail('stage_only');
 if(order.state!=='awaiting_stage_payment')fail('not_payable');
 return checkoutFields(order,config);
}
