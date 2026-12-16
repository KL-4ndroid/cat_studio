// Offline ECPay evidence contract. No network, persistence, ACK, live release or secrets embedded.
import {checkMac,verifyMac} from './cat-ecpay-checkout.mjs';
import {createHash} from 'node:crypto';
const fail=code=>{throw Error(code)};
const hash=x=>createHash('sha256').update(x).digest('hex');
const trade=/^[A-Za-z0-9]{1,20}$/;
const provider=/^[0-9]{1,20}$/;
const date=/^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}$/;
function context(attempt,config){
 if(!['stage','production'].includes(config?.mode)||attempt?.mode!==config.mode||!/^\d{1,10}$/.test(config.merchantId||'')||attempt.merchantId!==config.merchantId||!trade.test(attempt.tradeNo||'')||!Number.isSafeInteger(attempt.total)||attempt.total<1||!['Credit','ATM'].includes(attempt.payment)||typeof config.hashKey!=='string'||!config.hashKey||typeof config.hashIV!=='string'||!config.hashIV)fail('invalid_context');
}
function parse(raw){
 if(typeof raw!=='string'||Buffer.byteLength(raw)>32768||/%(?![0-9a-f]{2})/i.test(raw))fail('invalid_fields');
 const rows=[...new URLSearchParams(raw)],out=Object.create(null),seen=new Set();
 if(rows.length<1||rows.length>100)fail('invalid_fields');
 for(const [k,v] of rows){if(!/^[A-Za-z][A-Za-z0-9]*$/.test(k)||seen.has(k.toLowerCase())||v.includes('\uFFFD')||v.length>8192)fail('invalid_fields');seen.add(k.toLowerCase());out[k]=v;}
 return out;
}
function verified(raw,attempt,config){
 context(attempt,config);const f=parse(raw);
 if(!verifyMac(f,config)||f.MerchantID!==attempt.merchantId||f.MerchantTradeNo!==attempt.tradeNo||f.TradeAmt!==String(attempt.total))fail('evidence_mismatch');
 return f;
}
function method(f,a){
 // Conservative family match; unknown variants fail closed until official stage acceptance.
 if(!new RegExp('^'+a.payment+'_[A-Za-z0-9_]{1,40}$').test(f.PaymentType||'')||!provider.test(f.TradeNo||'')||!date.test(f.PaymentDate||''))fail('evidence_mismatch');
}
function normalized(f,a,source,classification){
 return Object.freeze({version:'ecpay-evidence-v1',source,mode:a.mode,merchantId:a.merchantId,merchantTradeNo:a.tradeNo,amount:a.total,method:a.payment,paymentType:typeof f.PaymentType==='string'?f.PaymentType:null,providerTradeNo:provider.test(f.TradeNo||'')?f.TradeNo:null,paymentDate:date.test(f.PaymentDate||'')?f.PaymentDate:null,classification,digest:hash(JSON.stringify(Object.keys(f).sort().map(k=>[k,f[k]]))),manufacturingReleased:false});
}
export function inspectReturnURL(raw,attempt,config){
 const f=verified(raw,attempt,config);
 if(!['0','1'].includes(f.SimulatePaid)||!/^\d{1,12}$/.test(f.RtnCode||''))fail('invalid_fields');
 if(f.SimulatePaid==='1')return normalized(f,attempt,'return_url','simulation_ignored');
 if(f.RtnCode!=='1')return normalized(f,attempt,'return_url','not_confirmed');
 method(f,attempt);return normalized(f,attempt,'return_url','payment_reported');
}
export function queryRequest(attempt,config,unixSeconds){
 context(attempt,config);if(!Number.isSafeInteger(unixSeconds)||unixSeconds<1)fail('invalid_timestamp');
 const fields={MerchantID:attempt.merchantId,MerchantTradeNo:attempt.tradeNo,TimeStamp:String(unixSeconds)};fields.CheckMacValue=checkMac(fields,config);
 return {url:(config.mode==='stage'?'https://payment-stage.ecpay.com.tw':'https://payment.ecpay.com.tw')+'/Cashier/QueryTradeInfo/V5',fields};
}
export function inspectQueryResponse(raw,attempt,config){
 const f=verified(raw,attempt,config);
 if(f.TradeStatus==='1'){method(f,attempt);return normalized(f,attempt,'query_response','payment_reported');}
 return normalized(f,attempt,'query_response',f.TradeStatus==='0'?'not_confirmed':'unknown_or_failed');
}
// Pure comparison ONLY. Caller must obtain query response from trusted server transport,
// persist immutable evidence and recheck the locked attempt in a future transaction.
export function comparePaymentEvidence(noticeRaw,queryRaw,attempt,config){
 const n=inspectReturnURL(noticeRaw,attempt,config),q=inspectQueryResponse(queryRaw,attempt,config);
 const matches=n.classification==='payment_reported'&&q.classification==='payment_reported'&&n.providerTradeNo===q.providerTradeNo&&n.paymentDate===q.paymentDate&&n.paymentType===q.paymentType;
 return Object.freeze({mode:attempt.mode,classification:matches?'matched_evidence_candidate':'hold',notification:n,query:q,canPersistPayment:false,manufacturingReleased:false});
}
export function externalSettlementDeferred(){fail('external_settlement_deferred');}
