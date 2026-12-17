// Real production protocol primitives. Server-only. No implicit fetch or live mount.
import {checkoutFields,checkMac,verifyMac} from './cat-ecpay-checkout.mjs';
import {productionEvidenceReceipt,pinnedProductionCredentials,productionQueryCandidate} from './cat-pay-production-candidate.mjs';
import {parseCallback} from './cat-pay-stage-contract.mjs';
import {canonical,sha256} from './cat-gallery-contract.mjs';
import {sealLivePrivate} from './cat-pay-live-private.mjs';
const fail=c=>{throw Error(c)};
const num=v=>typeof v==='string'&&/^[0-9]{1,20}$/.test(v);
const int=v=>typeof v==='number'&&Number.isSafeInteger(v)?v:typeof v==='string'&&/^-?[0-9]{1,7}$/.test(v)?Number(v):NaN;
function context(v,masterForKey){
 const a=v?.attempt;if(!a||a.mode!=='production'||!/^CL[A-F0-9]{16}$/.test(a.tradeNo||'')||!Number.isSafeInteger(a.total)||a.total<1||!['Credit','ATM'].includes(a.payment))fail('invalid_attempt');
 return {a,c:pinnedProductionCredentials(a,v.credentialRow,masterForKey)};
}
export function liveSignedForm(v,masterForKey,origin){
 const {a,c}=context(v,masterForKey),u=new URL(origin);
 if(u.protocol!=='https:'||u.origin!==origin)fail('invalid_origin');
 // Call only on the DB reservation response, not on arbitrary order data.
 const result=checkoutFields(a,{...c,origin,liveEnabled:true});
 result.fields.ReturnURL=origin+'/api/checkout?action=payment-notice';
 result.fields.ClientBackURL=origin+'/order-result.html';
 if(a.payment==='Credit')result.fields.NeedExtraPaidInfo='Y';
 else {if(!Number.isInteger(a.atmExpiryDays)||a.atmExpiryDays<1||a.atmExpiryDays>60)fail('invalid_attempt');result.fields.ExpireDate=String(a.atmExpiryDays);result.fields.PaymentInfoURL=origin+'/api/checkout?action=atm-notice';}
 if([result.fields.ReturnURL,result.fields.ClientBackURL,result.fields.PaymentInfoURL].some(x=>x&&x.length>200))fail('invalid_origin');
 result.fields.CheckMacValue=checkMac(result.fields,c);
 return result;
}
export function livePaymentReceipt(v,masterForKey,source,raw){
 const {a}=context(v,masterForKey),e=productionEvidenceReceipt({...v,masterForKey,source,raw}),f=parseCallback(raw);
 const creditRef=source==='return_url'&&a.payment==='Credit'&&e.classification==='payment_reported'&&num(f.gwsr)?f.gwsr:null;
 return {...e,creditRef};
}
export function liveATMReceipt(v,masterForKey,raw,pii){
 const {a,c}=context(v,masterForKey),f=parseCallback(raw);
 if(a.payment!=='ATM'||!verifyMac(f,c)||f.MerchantID!==a.merchantId||f.MerchantTradeNo!==a.tradeNo||f.TradeAmt!==String(a.total)||f.RtnCode!=='2'||!num(f.TradeNo)||!/^ATM_[A-Za-z0-9_]{1,40}$/.test(f.PaymentType||'')||!/^[0-9]{3}$/.test(f.BankCode||'')||!/^[0-9]{1,16}$/.test(f.vAccount||'')||!/^\d{4}\/\d{2}\/\d{2}$/.test(f.ExpireDate||'')||f.SimulatePaid!==undefined&&f.SimulatePaid!=='0')fail('evidence_mismatch');
 const [y,m,d]=a.tradeDate.slice(0,10).split('/').map(Number),expiry=new Date(Date.UTC(y,m-1,d)+86400000*a.atmExpiryDays).toISOString().slice(0,10);
 if(f.ExpireDate.replaceAll('/','-')!==expiry)fail('evidence_mismatch');
 return {orderId:a.orderId,reviewId:a.reviewId,credentialVersion:a.credentialVersion,merchantTradeNo:a.tradeNo,amount:a.total,method:a.payment,source:'atm_notice',classification:'atm_issued',digest:sha256(canonical(f)),providerTradeNo:f.TradeNo,paymentType:f.PaymentType,paymentDate:null,expiresOn:expiry,bankCode:f.BankCode,accountEnvelope:sealLivePrivate({id:a.orderId,purpose:'atm_account',...pii,value:{account:f.vAccount}})};
}
export function livePaymentQuery(v,masterForKey,unixSeconds){context(v,masterForKey);return productionQueryCandidate(v.attempt,v.credentialRow,masterForKey,unixSeconds);}
export function liveCreditQuery(v,masterForKey,checkCode){
 const {a,c}=context(v,masterForKey);
 if(a.payment!=='Credit'||!num(v.creditRef)||!num(checkCode))fail('credit_detail_unverified');
 const fields={MerchantID:a.merchantId,CreditRefundId:v.creditRef,CreditAmount:String(a.total),CreditCheckCode:checkCode};fields.CheckMacValue=checkMac(fields,c);
 return {url:'https://payment.ecpay.com.tw/CreditDetail/QueryTrade/V2',fields};
}
// Unsigned credit detail must come from the exact reserved server TLS request.
// Conservative full-only interpretation; partial/multiple/unknown details HOLD.
export function liveCreditReceipt(v,masterForKey,raw){
 const {a}=context(v,masterForKey);
 if(typeof raw!=='string'||Buffer.byteLength(raw)>32768||!num(v.creditRef))fail('credit_detail_unverified');
 let r;try{r=JSON.parse(raw)}catch{fail('credit_detail_unverified')}
 const x=r?.RtnValue,rows=x?.close_data;
 if(r?.RtnMsg!==''||String(x?.TradeID)!==v.creditRef||int(x.amount)!==a.total||!Array.isArray(rows)||rows.length>50)fail('credit_detail_unverified');
 const states={'已授權':'authorized','已關帳':'closed','已取消':'cancelled','操作取消':'close_cancelled','要關帳':'closing','未授權':'unknown'};
 let state=states[x.status];if(!state)fail('credit_detail_unverified');
 const seen=new Set();let positive=0,negative=0;
 for(const row of rows){const n=int(row.amount);if(!states[row.status]||!Number.isSafeInteger(n)||n===0||Math.abs(n)>a.total||typeof row.sno!=='string'||!num(row.sno)||seen.has(row.sno))fail('credit_detail_unverified');seen.add(row.sno);if(row.status==='已關帳'){if(n>0)positive+=n;else negative-=n;}}
 if(positive> a.total||negative>positive||![0,a.total].includes(positive)||![0,a.total].includes(negative))fail('credit_detail_unverified');
 const last=rows.filter(z=>int(z.amount)>0).at(-1);if(last?.status==='要關帳')state='closing';
 if(positive!==0&&int(x.clsamt)!==positive&&int(x.clsamt)!==positive-negative)fail('credit_detail_unverified');
 return {orderId:a.orderId,reviewId:a.reviewId,credentialVersion:a.credentialVersion,merchantTradeNo:a.tradeNo,amount:a.total,method:a.payment,source:'credit_detail',classification:'credit_detail',digest:sha256(raw),creditRef:v.creditRef,detail:{state,captured:positive,refunded:negative}};
}
export function liveCreditAction(v,masterForKey){
 const {a,c}=context(v,masterForKey);if(a.payment!=='Credit'||!['C','N','E','R'].includes(v.action)||!num(v.providerTradeNo)||typeof v.actionId!=='string')fail('action_unavailable');
 const fields={MerchantID:a.merchantId,MerchantTradeNo:a.tradeNo,TradeNo:v.providerTradeNo,Action:v.action,TotalAmount:String(a.total)};fields.CheckMacValue=checkMac(fields,c);
 return {url:'https://payment.ecpay.com.tw/CreditDetail/DoAction',fields};
}
