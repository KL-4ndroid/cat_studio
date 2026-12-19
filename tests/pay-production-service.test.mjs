import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {sealPaymentCredentials} from '../cat-pay-config-candidate.mjs';
import {checkMac} from '../cat-ecpay-checkout.mjs';
import {makeProductionCandidateEvidenceService,productionCandidateQueryTransport} from '../cat-pay-production-service.mjs';
function fixture(){
 const master=randomBytes(32).toString('base64url'),credentials={merchantId:'9000000001',hashKey:'SyntheticKey0001',hashIV:'SyntheticIV00001'};
 const attempt={mode:'production',orderId:randomUUID(),reviewId:randomUUID(),credentialVersion:1,policyVersion:1,policyHash:'a'.repeat(64),tradeNo:'CP0123456789ABCDEF',merchantId:credentials.merchantId,total:880,payment:'Credit',manufacturingReleased:false};
 const credentialRow={mode:'production',version:1,envelope:sealPaymentCredentials({mode:'production',version:1,keyId:'v1',master,credentials})};
 const signed=x=>new URLSearchParams({...x,CheckMacValue:checkMac(x,credentials)}).toString();
 const common={MerchantID:attempt.merchantId,MerchantTradeNo:attempt.tradeNo,TradeAmt:'880',TradeNo:'123456789',PaymentType:'Credit_CreditCard',PaymentDate:'2026/12/17 21:00:00'};
 const n=signed({...common,RtnCode:'1',SimulatePaid:'0'}),q=signed({...common,TradeStatus:'1'});
 const events=[],rows=new Map(),context={attempt,credentialRow};
 const repo={context:async()=>{events.push('context');return context},reserveQuery:async()=>{events.push('reserve');return context},record:async({p_receipt:e})=>{events.push('record');rows.set(e.source+e.digest,e);return {classification:rows.size>1?'matched_evidence_candidate':'hold',evidenceCount:rows.size,received:0,canPersistPayment:false,manufacturingReleased:false}}};
 const actor={role:'owner',userId:randomUUID(),sessionId:randomUUID()};
 const masterForKey=k=>k==='v1'?master:null;
 const transport=productionCandidateQueryTransport(async(url,opts)=>{events.push('fetch');assert.equal(url,'https://payment.ecpay.com.tw/Cashier/QueryTradeInfo/V5');assert.equal(opts.redirect,'error');assert.equal(new URLSearchParams(opts.body).get('MerchantTradeNo'),attempt.tradeNo);return new Response(q)});
 return {attempt,credentialRow,repo,actor,events,rows,masterForKey,transport,n,q};
}
test('CFG05-C ACK only after verified durable record, replay and quota before query',async()=>{
 const f=fixture(),s=makeProductionCandidateEvidenceService({...f,queryTransport:f.transport});
 assert.equal(await s.notice(f.n),'1|OK');assert.deepEqual(f.events,['context','record']);
 assert.equal(await s.notice(f.n),'1|OK');assert.equal(f.rows.size,1);
 f.events.length=0;const q=await s.query(f.actor,f.attempt.tradeNo);
 assert.deepEqual(f.events,['reserve','fetch','record']);assert.equal(q.classification,'matched_evidence_candidate');assert.equal(q.received,0);assert.equal(q.canPersistPayment,false);
 assert.equal(f.rows.size,2);
});
test('CFG05-C bad signature, duplicate fields, failed write, role and unavailable transport fail closed',async()=>{
 const f=fixture(),s=makeProductionCandidateEvidenceService({...f,queryTransport:f.transport});
 await assert.rejects(s.notice(f.n.replace(/CheckMacValue=[A-F0-9]+/,'CheckMacValue='+'0'.repeat(64))),/evidence_mismatch/);assert.equal(f.rows.size,0);
 await assert.rejects(s.notice(f.n+'&RtnCode=1'),/invalid_callback/);
 const broken=makeProductionCandidateEvidenceService({...f,repo:{...f.repo,record:async()=>{throw Error('write_failed')}}});
 await assert.rejects(broken.notice(f.n),/write_failed/);
 await assert.rejects(s.query({...f.actor,role:'member'},f.attempt.tradeNo),/forbidden/);
 await assert.rejects(broken.query(f.actor,f.attempt.tradeNo),/query_deferred/);
 const blocked=makeProductionCandidateEvidenceService({...f,queryTransport:f.transport,repo:{...f.repo,reserveQuery:async()=>{throw Error('query_limit')}}});
 f.events.length=0;await assert.rejects(blocked.query(f.actor,f.attempt.tradeNo),/query_limit/);assert.deepEqual(f.events,[]);
});
test('CFG05-C fixed query destination, response size, redirect, invalid UTF8 and no retry',async()=>{
 const req={url:'https://payment.ecpay.com.tw/Cashier/QueryTradeInfo/V5',fields:{MerchantID:'9000000001',MerchantTradeNo:'CP0123456789ABCDEF',TimeStamp:'1800000000',CheckMacValue:'A'.repeat(64)}};
 let calls=0;const t=productionCandidateQueryTransport(async()=>{calls++;return new Response('x'.repeat(32769))});
 await assert.rejects(t({...req,url:'https://payment-stage.ecpay.com.tw/Cashier/QueryTradeInfo/V5'}),/invalid_query/);assert.equal(calls,0);
 await assert.rejects(t(req),/query_unavailable/);assert.equal(calls,1);
 for(const res of [{ok:true,redirected:true,body:new Response('x').body},new Response(Uint8Array.of(0xff)),new Response('bad',{status:503})]){
  await assert.rejects(productionCandidateQueryTransport(async()=>res)(req),/query_unavailable/);
 }
});
