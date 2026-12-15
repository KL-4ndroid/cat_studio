import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkMac,verifyMac,checkoutFields,classifyCallback} from '../cat-ecpay-checkout.mjs';
const config={mode:'stage',merchantId:'1234567',hashKey:'synthetic-key',hashIV:'synthetic-iv',origin:'https://example.invalid'};
const order={tradeNo:'CAT123',tradeDate:'2026/12/16 12:00:00',total:880,payment:'Credit'};
test('official documented CheckMacValue vector; public example credentials only',()=>{
 const fields={TradeDesc:'促銷方案',PaymentType:'aio',MerchantTradeDate:'2023/03/12 15:30:23',MerchantTradeNo:'ecpay20230312153023',MerchantID:'3002607',ReturnURL:'https://www.ecpay.com.tw/receive.php',ItemName:'Apple iphone 15',TotalAmount:'30000',ChoosePayment:'ALL',EncryptType:'1'};
 assert.equal(checkMac(fields,{hashKey:'pwFHCqoQZGmho4w6',hashIV:'EkRm7iFT261dpevs'}),'6C51C9E6888DE861FD62FB1DD17029FC742634498FD813DC43D4243B5685B840');
});
test('stage fields are signed and production fails closed',()=>{const v=checkoutFields(order,config);assert.match(v.url,/payment-stage/);assert.equal(v.fields.TotalAmount,'880');assert.equal(verifyMac(v.fields,config),true);assert.throws(()=>checkoutFields(order,{...config,mode:'production'}));assert.throws(()=>checkoutFields({...order,total:1.1},config));});
test('callback checks signature, amount, merchant, trade and simulation',()=>{const sign=f=>({...f,CheckMacValue:checkMac(f,config)});const f={MerchantID:config.merchantId,MerchantTradeNo:order.tradeNo,TradeAmt:'880',TradeNo:'1234567890',RtnCode:'1',SimulatePaid:'0'};assert.equal(classifyCallback(sign(f),order,config),'stage_paid_candidate');assert.equal(classifyCallback(sign({...f,SimulatePaid:'1'}),order,config),'simulated');assert.equal(classifyCallback(sign({...f,TradeAmt:'1'}),order,config),'reject');assert.equal(classifyCallback(sign({...f,MerchantID:'222'}),order,config),'reject');assert.equal(classifyCallback({...sign(f),TradeAmt:'1'},order,config),'reject');assert.equal(classifyCallback(sign({...f,RtnCode:'0'}),order,config),'not_paid');});
