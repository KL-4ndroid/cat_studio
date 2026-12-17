import test from 'node:test';
import assert from 'node:assert/strict';
import {checkMac,verifyMac} from '../cat-ecpay-checkout.mjs';
import {hostedStageForm,inspectStageATMNotice,inspectStageATMQuery,stageEvidenceQueryRequest,stagePaymentNotice,stagePaymentQuery,stagePaymentComparison} from '../cat-pay-official-stage-candidate.mjs';
const cfg={mode:'stage',merchantId:'3002607',hashKey:'SyntheticKey0001',hashIV:'SyntheticIV00001',origin:'https://cat.example.invalid'};
const atm={mode:'stage',merchantId:cfg.merchantId,tradeNo:'CTS0123456789ABCDEF',tradeDate:'2026/12/31 23:59:00',total:880,payment:'ATM',atmExpiryDays:3,state:'awaiting_stage_payment',manufacturingReleased:false};
const credit={...atm,payment:'Credit'};
const core={MerchantID:atm.merchantId,MerchantTradeNo:atm.tradeNo,TradeAmt:'880',TradeNo:'1234567890',PaymentType:'ATM_TAISHIN'};
const raw=(f,c=cfg)=>new URLSearchParams({...f,CheckMacValue:checkMac(f,c)}).toString();
test('CFG04 stage form uses AIO test merchant, separate callbacks and bounded ATM expiry',()=>{
 const a=hostedStageForm(atm,cfg),b=hostedStageForm(credit,cfg);
 assert.equal(a.url,'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5');assert.equal(a.fields.ExpireDate,'3');assert.equal(a.fields.PaymentInfoURL,cfg.origin+'/api/pay-stage?action=atm-notice');assert.equal(a.fields.ReturnURL,cfg.origin+'/api/pay-stage?action=payment-notice');assert.notEqual(a.fields.ReturnURL,a.fields.PaymentInfoURL);assert(verifyMac(a.fields,cfg));assert(verifyMac(b.fields,cfg));assert(!Object.hasOwn(b.fields,'ExpireDate'));assert(!Object.hasOwn(b.fields,'PaymentInfoURL'));
 for(const invalid of [{mode:'production'},{merchantId:'2000132'},{liveEnabled:true},{origin:'https://cat.example.invalid/other'}])assert.throws(()=>hostedStageForm(atm,{...cfg,...invalid}));
 for(const invalid of [{atmExpiryDays:61},{tradeDate:'2026/02/30 12:00:00'},{total:4081},{state:'stage_paid'},{manufacturingReleased:true}])assert.throws(()=>hostedStageForm({...atm,...invalid},cfg));
});
test('CFG04 ATM acquisition is not payment, validates dates, amount and signature, query remains unverified',()=>{
 const f={...core,RtnCode:'2',BankCode:'812',vAccount:'0000000000000000',ExpireDate:'2027/01/03'};
 const v=inspectStageATMNotice(raw(f),atm,cfg);assert.equal(v.classification,'atm_issued_candidate');assert.equal(v.canPersistPayment,false);assert.equal(v.manufacturingReleased,false);assert(!JSON.stringify(v).includes(f.vAccount));
 const q=inspectStageATMQuery(raw({...f,RtnCode:'1'}),atm,cfg);assert.equal(q.classification,'atm_query_unverified');assert.equal(q.accountDigest,v.accountDigest);
 assert.equal(inspectStageATMNotice(raw({...core,RtnCode:'0'}),atm,cfg).classification,'atm_not_confirmed');
 for(const invalid of [{TradeAmt:'881'},{MerchantTradeNo:'wrong'},{PaymentType:'Credit_CreditCard'},{ExpireDate:'2027/01/04'},{BankCode:'bad'},{vAccount:'x'}])assert.throws(()=>inspectStageATMNotice(raw({...f,...invalid}),atm,cfg));
 assert.throws(()=>inspectStageATMNotice(raw(f)+'&RtnCode=2',atm,cfg));assert.throws(()=>inspectStageATMNotice(raw(f).replace('TradeAmt=880','TradeAmt=881'),atm,cfg));
});
test('CFG04 queries fixed to stage; simulation and mismatched evidence never release payment or production',()=>{
 const a=stageEvidenceQueryRequest(atm,cfg,'atm',1767225600),b=stageEvidenceQueryRequest(credit,cfg,'payment',1767225600);
 assert.equal(a.url,'https://payment-stage.ecpay.com.tw/Cashier/QueryPaymentInfo');assert.equal(b.url,'https://payment-stage.ecpay.com.tw/Cashier/QueryTradeInfo/V5');assert(verifyMac(a.fields,cfg));assert(verifyMac(b.fields,cfg));assert.throws(()=>stageEvidenceQueryRequest(credit,cfg,'atm',1767225600));
 const f={...core,PaymentType:'Credit_CreditCard',PaymentDate:'2027/01/01 00:00:00'},n=raw({...f,RtnCode:'1',SimulatePaid:'0'}),q=raw({...f,TradeStatus:'1'});
 assert.equal(stagePaymentNotice(n,credit,cfg).classification,'payment_reported');assert.equal(stagePaymentQuery(q,credit,cfg).classification,'payment_reported');const result=stagePaymentComparison(n,q,credit,cfg);assert.equal(result.classification,'matched_evidence_candidate');assert.equal(result.canPersistPayment,false);assert.equal(result.manufacturingReleased,false);
 assert.equal(stagePaymentComparison(raw({...f,RtnCode:'1',SimulatePaid:'1'}),q,credit,cfg).classification,'hold');assert.equal(stagePaymentComparison(n,raw({...f,TradeStatus:'1',TradeNo:'1234567891'}),credit,cfg).classification,'hold');
 assert.throws(()=>stagePaymentQuery(q,credit,{...cfg,mode:'production'}));
});
