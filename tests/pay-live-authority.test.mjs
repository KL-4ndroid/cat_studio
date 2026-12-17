import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {sealLivePrivate,openLivePrivate,liveInputMac} from '../cat-pay-live-private.mjs';
import {liveSignedForm,livePaymentReceipt,liveATMReceipt,liveCreditReceipt,liveCreditQuery,liveCreditAction} from '../cat-pay-live-provider.mjs';
import {sealPaymentCredentials} from '../cat-pay-config-candidate.mjs';
import {checkMac,verifyMac} from '../cat-ecpay-checkout.mjs';
import {makeLiveQueryTransport} from '../cat-pay-live-repository.mjs';
const master=randomBytes(32).toString('base64url'),keyId='test',credentials={merchantId:'9000000001',hashKey:'SyntheticKey0001',hashIV:'SyntheticIV00001'};
const row={mode:'production',version:1,envelope:sealPaymentCredentials({mode:'production',version:1,keyId,master,credentials})};
const a={orderId:randomUUID(),reviewId:randomUUID(),mode:'production',merchantId:credentials.merchantId,tradeNo:'CL0123456789ABCDEF',total:880,payment:'Credit',tradeDate:'2026/12/18 00:00:00',atmExpiryDays:3,credentialVersion:1,policyVersion:1,policyHash:'a'.repeat(64),manufacturingReleased:false};
const ctx={attempt:a,credentialRow:row},key=()=>master;
test('batch A recipient ciphertext AAD and keyed retry digest',()=>{
 const id=randomUUID(),value={name:'synthetic customer',address:'example.invalid'},p={id,purpose:'recipient',keyId,master,value};
 const e=sealLivePrivate(p);assert(!JSON.stringify(e).includes(value.name));assert.deepEqual(openLivePrivate({id,purpose:p.purpose,envelope:e,masterForKey:key}),value);
 assert.throws(()=>openLivePrivate({id:randomUUID(),purpose:p.purpose,envelope:e,masterForKey:key}),/private_data_unavailable/);
 assert.throws(()=>openLivePrivate({id,purpose:'atm_account',envelope:e,masterForKey:key}),/private_data_unavailable/);
 const secret=randomBytes(32);assert.equal(liveInputMac(secret,id,{},value,{}),liveInputMac(secret,id,{},value,{}));assert.notEqual(liveInputMac(secret,id,{},value,{}),liveInputMac(secret,id,{}, {...value,name:'other'},{}));
});
test('batch A production signed form, historical credential and signed receipt, no network',()=>{
 const f=liveSignedForm(ctx,key,'https://checkout.example.invalid');assert.equal(f.fields.NeedExtraPaidInfo,'Y');assert(verifyMac(f.fields,credentials));
 const raw={MerchantID:a.merchantId,MerchantTradeNo:a.tradeNo,TradeAmt:'880',TradeNo:'12345',PaymentType:'Credit_CreditCard',PaymentDate:'2026/12/18 00:01:00',RtnCode:'1',SimulatePaid:'0',gwsr:'987654'};
 const signed=new URLSearchParams({...raw,CheckMacValue:checkMac(raw,credentials)}).toString();
 assert.equal(livePaymentReceipt(ctx,key,'return_url',signed).creditRef,'987654');
 assert.throws(()=>livePaymentReceipt(ctx,key,'return_url',signed.replace('TradeAmt=880','TradeAmt=1')),/evidence_mismatch/);
 const atm={...ctx,attempt:{...a,payment:'ATM'}};const form=liveSignedForm(atm,key,'https://checkout.example.invalid');assert.equal(form.fields.ExpireDate,'3');assert(verifyMac(form.fields,credentials));
 const n={MerchantID:a.merchantId,MerchantTradeNo:a.tradeNo,TradeAmt:'880',TradeNo:'12346',PaymentType:'ATM_TAISHIN',RtnCode:'2',BankCode:'812',vAccount:'12345678901234',ExpireDate:'2026/12/21'};
 const receipt=liveATMReceipt(atm,key,new URLSearchParams({...n,CheckMacValue:checkMac(n,credentials)}).toString(),{keyId,master});assert.equal(receipt.expiresOn,'2026-12-21');assert(!JSON.stringify(receipt).includes(n.vAccount));
});
test('batch A credit authorization detail, capture/refund separation, fixed endpoints',async()=>{
 const v={...ctx,creditRef:'987654'};
 const q=liveCreditQuery(v,key,'123456');assert(verifyMac(q.fields,credentials));assert.equal(q.fields.CreditRefundId,'987654');
 const response={RtnMsg:'',RtnValue:{TradeID:'987654',amount:'880',clsamt:'880',status:'已關帳',close_data:[{sno:'123',amount:'880',status:'已關帳'},{sno:'124',amount:'-880',status:'已關帳'}]}};
 const e=liveCreditReceipt(v,key,JSON.stringify(response));assert.deepEqual(e.detail,{state:'closed',captured:880,refunded:880});
 assert.throws(()=>liveCreditReceipt(v,key,JSON.stringify({...response,RtnValue:{...response.RtnValue,TradeID:'111'}})),/credit_detail_unverified/);
 const action=liveCreditAction({...v,actionId:randomUUID(),action:'R',providerTradeNo:'12345'},key);assert(verifyMac(action.fields,credentials));let calls=0;
 const transport=makeLiveQueryTransport(async()=>{calls++;return new Response('ok')});await assert.rejects(transport(action),/query_unavailable/);assert.equal(calls,0);assert.equal(await transport(q),'ok');assert.equal(calls,1);
});

test('batch A HTTP boundary: callback raw only, no guest downgrade, fresh member binding, no mutation dispatch',async()=>{
 const {makeLivePaymentHandler}=await import('../cat-pay-live-handler.mjs');
 const origin='https://checkout.example.invalid',userId=randomUUID(),sessionId=randomUUID();let who=userId,calls=0;
 const h=makeLivePaymentHandler({origin,bindingSecret:randomBytes(32),identity:async(t,role)=>{if(t==='bad')throw Error('unauthorized');return {role,userId:who,sessionId}},core:{quote:async()=>{calls++;return {total:880}},notice:async()=>{calls++;return '1|OK'}}});
 async function req(action,body,headers={}){let out;const res={setHeader(){},status(n){this.n=n;return this},json(v){out={status:this.n,body:v}},send(v){out={status:this.n,body:v}}};await h({method:'POST',query:{action},headers:{host:'checkout.example.invalid',origin,'content-type':'application/json',...headers},body},res);return out;}
 assert.equal((await req('member-quote',{}, {authorization:'Bearer bad'})).status,401);
 const s=await req('member-session',{}, {authorization:'Bearer valid'});assert.equal(s.status,200);
 assert.equal((await req('member-quote',{}, {authorization:'Bearer valid','x-cat-live-binding':s.body.binding})).status,200);
 who=randomUUID();assert.equal((await req('member-quote',{}, {authorization:'Bearer valid','x-cat-live-binding':s.body.binding})).status,409);
 assert.equal((await req('guest-quote',{}, {authorization:'Bearer valid'})).status,403);
 assert.equal((await req('guest-form',{})).status,503);assert.equal((await req('owner-reserveCreditAction',{})).status,404);
 assert.equal((await req('payment-notice',{}, {'content-type':'application/x-www-form-urlencoded'})).status,400);
 assert.equal((await req('payment-notice','signed=raw', {'content-type':'application/x-www-form-urlencoded',origin:undefined})).body,'1|OK');assert.equal(calls,2);
});
