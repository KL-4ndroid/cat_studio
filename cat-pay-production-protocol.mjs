// AIO production-intended protocol planner. Pure and unmounted.
// Official docs: https://developers.ecpay.com.tw/2885/ and /2894/.
// No signed request or network transport is exposed by this module.
const fail=c=>{throw Error(c)};
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const money=n=>Number.isSafeInteger(n)&&n>=1&&n<=1000000;
const nonnegative=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000;
const common={dispatchAllowed:false,externalPayments:false,manufacturingReleased:false,requiresIndependentApproval:true};
export function productionCheckoutProtocol(a){
 if(a?.testOnly!==true||a.externalPayments!==false||a.acceptNewPayments!==false||!/^CP[A-Z0-9]{16}$/.test(a.tradeNo||'')||!money(a.total)||!['Credit','ATM'].includes(a.payment)||!/^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}$/.test(a.tradeDate||'')||!Number.isInteger(a.atmExpiryDays)||a.atmExpiryDays<1||a.atmExpiryDays>60)fail('invalid_attempt');
 return Object.freeze({protocol:'AIO_V5',endpoint:'https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5',method:'POST',encoding:'application/x-www-form-urlencoded',tradeNo:a.tradeNo,total:a.total,payment:a.payment,tradeDate:a.tradeDate,atmExpiryDays:a.payment==='ATM'?a.atmExpiryDays:null,requiresHistoricalCredential:true,requiresSignedReturnURL:true,requiresATMNotice:a.payment==='ATM',needExtraPaidInfo:a.payment==='Credit'?'Y':null,requiresCreditCheckCode:a.payment==='Credit',...common});
}
// State must come from verified, current credit-detail evidence, not a browser,
// callback alone, or a claimed successful DoAction response. Do not chain E->N.
export function productionCreditActionPlan(input){
 if(!exact(input,['payment','providerState','intent','total','remaining','detailVerified','detailFresh','priorDispatchUncertain','autoCloseWindow','eligible'])||!['Credit','ATM'].includes(input.payment)||!['capture','full_refund'].includes(input.intent)||!money(input.total)||!nonnegative(input.remaining)||input.remaining>input.total||!['authorized','closing','closed','cancelled','close_cancelled','unknown'].includes(input.providerState)||['detailVerified','detailFresh','priorDispatchUncertain','autoCloseWindow','eligible'].some(k=>typeof input[k]!=='boolean'))fail('invalid_fields');
 const held=(reason)=>Object.freeze({action:null,reason,next:'query_or_manual_review',...common});
 if(input.payment==='ATM')return held('atm_manual_refund_required');
 if(!input.eligible||!input.detailVerified||!input.detailFresh||input.priorDispatchUncertain||input.autoCloseWindow||input.providerState==='unknown')return held('provider_state_unverified_or_unsafe');
 if(input.remaining!==input.total)return held('partial_or_prior_refund_manual_review');
 // 已取消 is not 操作取消: the former is terminal, the latter cancels closing.
 if(input.providerState==='cancelled')return held('already_cancelled_review');
 let action=null;
 if(input.intent==='capture'&&input.providerState==='authorized')action='C';
 if(input.intent==='full_refund')action={authorized:'N',closing:'E',closed:'R',close_cancelled:'N'}[input.providerState]??null;
 if(!action)return held('invalid_provider_transition');
 return Object.freeze({action,amount:input.total,endpoint:'https://payment.ecpay.com.tw/CreditDetail/DoAction',method:'POST',reason:'review_required',next:'query_credit_detail_before_any_further_action',confirmationEndpoint:'https://payment.ecpay.com.tw/CreditDetail/QueryTrade/V2',...common});
}
// RtnCode=1 is request acceptance, not proof of bank settlement/refund.
export function productionActionOutcome({response,identityMatches}={}){
 if(identityMatches!==true||!response||String(response.RtnCode)!=='1')return Object.freeze({state:'unknown_or_failed',requiresQuery:true,financialMutationAllowed:false});
 return Object.freeze({state:'accepted_unconfirmed',requiresQuery:true,financialMutationAllowed:false});
}

// QueryTrade/V2 requires gwsr from signed extra paid info and a separate
// merchant check code from the merchant console. Neither is a TradeNo.
// Only a descriptive contract is emitted: no credentials/check code or MAC.
export function productionCreditDetailContract({payment,verifiedExtraPaidInfo,creditRefundId,creditAmount,total,checkCodeConfigured}={}){
 if(payment!=='Credit'||verifiedExtraPaidInfo!==true||typeof creditRefundId!=='string'||!/^[0-9]{1,20}$/.test(creditRefundId)||!money(creditAmount)||creditAmount!==total||checkCodeConfigured!==true)fail('credit_detail_unverified');
 return Object.freeze({endpoint:'https://payment.ecpay.com.tw/CreditDetail/QueryTrade/V2',requiredFields:Object.freeze(['MerchantID','CreditRefundId','CreditAmount','CreditCheckCode','CheckMacValue']),requiresHistoricalCredential:true,requiresTrustedTransport:true,responseAuthority:'diagnostic_until_independently_bound',dispatchAllowed:false,externalPayments:false,manufacturingReleased:false});
}
