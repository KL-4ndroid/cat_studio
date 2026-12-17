// CFG04 official-stage protocol candidate. No route, persistence, or outbound calls.
import {checkoutFields,checkMac,verifyMac} from './cat-ecpay-checkout.mjs';
import {queryRequest,inspectReturnURL,inspectQueryResponse,comparePaymentEvidence} from './cat-pay-ecpay-evidence.mjs';
import {parseCallback} from './cat-pay-stage-contract.mjs';
import {createHash} from 'node:crypto';
const fail=code=>{throw Error(code)};
const ROOT='https://payment-stage.ecpay.com.tw';
const trade=/^CTS[0-9A-F]{16}$/;
function context(a,c){
 if(c?.mode!=='stage'||c.liveEnabled===true||c.merchantId!=='3002607'||a?.mode!=='stage'||a.merchantId!==c.merchantId||!trade.test(a.tradeNo||'')||!Number.isSafeInteger(a.total)||a.total<1||a.total>4080||!['Credit','ATM'].includes(a.payment)||a.manufacturingReleased!==false||typeof c.hashKey!=='string'||c.hashKey.length!==16||typeof c.hashIV!=='string'||c.hashIV.length!==16)fail('stage_context_required');
}
function dateDay(s){
 if(typeof s!=='string'||!/^\d{4}\/\d{2}\/\d{2}$/.test(s))fail('invalid_stage_date');
 const [y,m,d]=s.split('/').map(Number),t=Date.UTC(y,m-1,d);
 const v=new Date(t);if(v.getUTCFullYear()!==y||v.getUTCMonth()+1!==m||v.getUTCDate()!==d)fail('invalid_stage_date');return t;
}
function expiry(a){
 if(!Number.isInteger(a.atmExpiryDays)||a.atmExpiryDays<1||a.atmExpiryDays>60||typeof a.tradeDate!=='string'||!/^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}$/.test(a.tradeDate))fail('invalid_stage_date');
 return dateDay(a.tradeDate.slice(0,10))+86400000*a.atmExpiryDays;
}
// Form generation is only for a future persisted isolated stage attempt.
export function hostedStageForm(a,c){
 context(a,c);if(a.state!=='awaiting_stage_payment')fail('not_payable');
 const origin=new URL(c.origin);if(origin.origin!==c.origin||origin.protocol!=='https:')fail('invalid_origin');
 const {url,fields}=checkoutFields(a,c);
 fields.ReturnURL=origin.origin+'/api/pay-stage?action=payment-notice';
 fields.ClientBackURL=origin.origin+'/checkout-stage.html?return=1';
 if(a.payment==='ATM'){expiry(a);fields.ExpireDate=String(a.atmExpiryDays);fields.PaymentInfoURL=origin.origin+'/api/pay-stage?action=atm-notice';}
 if([fields.ReturnURL,fields.ClientBackURL,fields.PaymentInfoURL].some(x=>x&&x.length>200))fail('invalid_origin');
 fields.CheckMacValue=checkMac(fields,c);
 if(url!==ROOT+'/Cashier/AioCheckOut/V5')fail('stage_context_required');
 return {url,fields};
}
function signedATM(raw,a,c,source){
 context(a,c);if(a.payment!=='ATM')fail('invalid_atm_method');
 const f=parseCallback(raw);
 if(!verifyMac(f,c)||f.MerchantID!==a.merchantId||f.MerchantTradeNo!==a.tradeNo||f.TradeAmt!==String(a.total)||!/^ATM_[A-Za-z0-9_]{1,16}$/.test(f.PaymentType||'')||!/^\d{1,20}$/.test(f.TradeNo||'')||!/^\d{1,12}$/.test(f.RtnCode||''))fail('evidence_mismatch');
 // Official AIO documentation specifies notice success=2, but does not
 // enumerate QueryPaymentInfo success codes. Keep query evidence unclassified
 // until an actual stage response is captured and independently verified.
 const success=source==='atm_notice'&&f.RtnCode==='2';
 const query=source==='atm_query';
 const result={mode:'stage',source,classification:query?'atm_query_unverified':success?'atm_issued_candidate':'atm_not_confirmed',responseCode:f.RtnCode,merchantTradeNo:a.tradeNo,providerTradeNo:f.TradeNo,amount:a.total,canPersistPayment:false,manufacturingReleased:false};
 if(success||(query&&f.BankCode&&f.vAccount&&f.ExpireDate)){
  if(!/^\d{3}$/.test(f.BankCode||'')||!/^\d{1,16}$/.test(f.vAccount||'')||dateDay(f.ExpireDate)!==expiry(a))fail('evidence_mismatch');
  // Do not return the account number in an operational diagnostic projection.
  result.bankCode=f.BankCode;result.expireDate=f.ExpireDate;
  result.accountDigest=createHash('sha256').update(JSON.stringify([a.tradeNo,f.TradeNo,f.BankCode,f.vAccount,f.ExpireDate])).digest('hex');
 }
 return Object.freeze(result);
}
export const inspectStageATMNotice=(raw,a,c)=>signedATM(raw,a,c,'atm_notice');
export const inspectStageATMQuery=(raw,a,c)=>signedATM(raw,a,c,'atm_query');
export function stageEvidenceQueryRequest(a,c,kind,unixSeconds){
 context(a,c);const req=queryRequest(a,c,unixSeconds);
 if(kind==='payment'&&req.url===ROOT+'/Cashier/QueryTradeInfo/V5')return req;
 if(kind==='atm'&&a.payment==='ATM')return {url:ROOT+'/Cashier/QueryPaymentInfo',fields:req.fields};
 fail('invalid_query_kind');
}
export function stagePaymentNotice(raw,a,c){context(a,c);return inspectReturnURL(raw,a,c);}
export function stagePaymentQuery(raw,a,c){context(a,c);return inspectQueryResponse(raw,a,c);}
export function stagePaymentComparison(notice,query,a,c){context(a,c);return comparePaymentEvidence(notice,query,a,c);}
