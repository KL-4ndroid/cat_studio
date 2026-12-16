// Offline synthetic evidence assertions; intentionally not executed in this batch.
import test from 'node:test';
import assert from 'node:assert/strict';
import {checkMac} from '../cat-ecpay-checkout.mjs';
import {inspectReturnURL,inspectQueryResponse,queryRequest,comparePaymentEvidence,externalSettlementDeferred} from '../cat-pay-ecpay-evidence.mjs';
const config={mode:'stage',merchantId:'3002607',hashKey:'synthetic-only-key',hashIV:'synthetic-only-iv'};
const a={mode:'stage',merchantId:config.merchantId,tradeNo:'TESTCAT123',total:880,payment:'Credit'};
const common={MerchantID:a.merchantId,MerchantTradeNo:a.tradeNo,TradeAmt:'880',TradeNo:'1234567890123456',PaymentDate:'2026/12/16 01:00:00',PaymentType:'Credit_CreditCard'};
const sign=f=>new URLSearchParams({...f,CheckMacValue:checkMac(f,config)}).toString();
const notice={...common,RtnCode:'1',SimulatePaid:'0'};
const query={...common,TradeStatus:'1'};
test('verified notification and signed query remain non-authoritative offline evidence',()=>{
 assert.equal(inspectReturnURL(sign(notice),a,config).classification,'payment_reported');
 assert.equal(inspectQueryResponse(sign(query),a,config).classification,'payment_reported');
 const v=comparePaymentEvidence(sign(notice),sign(query),a,config);
 assert.equal(v.classification,'matched_evidence_candidate');assert.equal(v.canPersistPayment,false);assert.equal(v.manufacturingReleased,false);
 assert.equal(queryRequest(a,config,1797354000).url,'https://payment-stage.ecpay.com.tw/Cashier/QueryTradeInfo/V5');
 assert.throws(externalSettlementDeferred,/external_settlement_deferred/);
});
test('simulation, amount mismatch, duplicate fields, invalid MAC, wrong environment and query disagreement hold',()=>{
 assert.equal(comparePaymentEvidence(sign({...notice,SimulatePaid:'1'}),sign(query),a,config).classification,'hold');
 assert.equal(comparePaymentEvidence(sign(notice),sign({...query,TradeStatus:'0'}),a,config).classification,'hold');
 assert.equal(comparePaymentEvidence(sign(notice),sign({...query,TradeNo:'9999999999999999'}),a,config).classification,'hold');
 assert.throws(()=>inspectReturnURL(sign({...notice,TradeAmt:'1'}),a,config),/evidence_mismatch/);
 assert.throws(()=>inspectReturnURL(sign(notice)+'&merchantid=3002607',a,config),/invalid_fields/);
 assert.throws(()=>inspectReturnURL(sign(notice).replace('TradeAmt=880','TradeAmt=881'),a,config),/evidence_mismatch/);
 assert.throws(()=>inspectReturnURL(sign(notice),{...a,mode:'production'},config),/invalid_context/);
 assert.throws(()=>inspectReturnURL(sign({...notice,PaymentType:'ATM_TAISHIN'}),a,config),/evidence_mismatch/);
});
