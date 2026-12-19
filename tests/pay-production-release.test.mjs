import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {makeProductionCandidateRelease} from '../cat-pay-production-release.mjs';
import {productionCheckoutProtocol,productionCreditActionPlan,productionActionOutcome,productionCreditDetailContract} from '../cat-pay-production-protocol.mjs';
const actor={role:'owner',userId:randomUUID(),sessionId:randomUUID()},reviewId=randomUUID(),eventId=randomUUID();
const proof=Object.fromEntries([['scope','disposable'],...['code','stage','backup','recovery','commercial','privacy','refund','runtime'].map(k=>[k,'a'.repeat(64)])]);
test('CFG05-F2 release cannot accept real flags or forged proof scope',async()=>{
 let calls=0;const gate=makeProductionCandidateRelease({mode:'disposable',repo:{read:async()=>({revision:0,state:'paused',reviewId:null,proofHash:null,expiresAt:null,fixtureDispatchAllowed:false,testOnly:true,externalPayments:false,acceptNewPayments:false,manufacturingReleased:false}),apply:async p=>{calls++;return {revision:1,state:'prepared_fixture',reviewId,proofHash:p.p_hash,expiresAt:'2026-12-18T00:00:00Z',fixtureDispatchAllowed:false,testOnly:true,externalPayments:false,acceptNewPayments:false,manufacturingReleased:false}},reserve:async()=>({})}});
 assert.equal((await gate.read(actor)).state,'paused');
 const e={eventId,expected:0,kind:'prepare',reviewId,proof};
 await assert.rejects(gate.apply({...actor,role:'member'},e),/forbidden/);
 await assert.rejects(gate.apply(actor,{...e,proof:{...proof,scope:'production'}}),/readiness_required/);
 await assert.rejects(gate.apply(actor,{...e,proof:{...proof,stage:true}}),/readiness_required/);
 assert.equal(calls,0);assert.equal((await gate.apply(actor,e)).state,'prepared_fixture');
 assert.throws(()=>makeProductionCandidateRelease({mode:'production'}),/candidate_context_required/);
});
test('CFG05-F2 official AIO credit action planning: authorize vs capture vs refund; no dispatch',()=>{
 const p={payment:'Credit',providerState:'authorized',intent:'full_refund',total:880,remaining:880,detailVerified:true,detailFresh:true,priorDispatchUncertain:false,autoCloseWindow:false,eligible:true};
 for(const [providerState,action] of [['authorized','N'],['closing','E'],['closed','R'],['close_cancelled','N']]){
  const v=productionCreditActionPlan({...p,providerState});assert.equal(v.action,action);assert.equal(v.dispatchAllowed,false);assert.match(v.next,/query_credit_detail/);
 }
 assert.equal(productionCreditActionPlan({...p,intent:'capture'}).action,'C');
 for(const patch of [{payment:'ATM'},{priorDispatchUncertain:true},{autoCloseWindow:true},{detailFresh:false},{remaining:1},{remaining:0},{providerState:'cancelled'},{eligible:false}])assert.equal(productionCreditActionPlan({...p,...patch}).action,null);
 assert.equal(productionActionOutcome({response:{RtnCode:1},identityMatches:true}).financialMutationAllowed,false);
 assert.equal(productionActionOutcome({response:{RtnCode:1},identityMatches:false}).state,'unknown_or_failed');
 const c=productionCheckoutProtocol({testOnly:true,externalPayments:false,acceptNewPayments:false,tradeNo:'CP0123456789ABCDEF',total:880,payment:'ATM',tradeDate:'2026/12/17 22:00:00',atmExpiryDays:3});
 assert.equal(c.requiresATMNotice,true);assert.equal(c.dispatchAllowed,false);assert(!Object.hasOwn(c,'fields'));
});

test('CFG06 credit detail prerequisites: distinct authorization ID, amount and merchant check code',()=>{
 const v={payment:'Credit',verifiedExtraPaidInfo:true,creditRefundId:'0015625112',creditAmount:880,total:880,checkCodeConfigured:true};
 const q=productionCreditDetailContract(v);assert.equal(q.dispatchAllowed,false);assert.equal(q.responseAuthority,'diagnostic_until_independently_bound');assert(!Object.hasOwn(q,'creditRefundId'));
 for(const patch of [{verifiedExtraPaidInfo:false},{creditRefundId:''},{creditAmount:1},{checkCodeConfigured:false},{payment:'ATM'}])assert.throws(()=>productionCreditDetailContract({...v,...patch}),/credit_detail_unverified/);
 const c=productionCheckoutProtocol({testOnly:true,externalPayments:false,acceptNewPayments:false,tradeNo:'CP0123456789ABCDEF',total:880,payment:'Credit',tradeDate:'2026/12/17 22:00:00',atmExpiryDays:3});
 assert.equal(c.needExtraPaidInfo,'Y');assert.equal(c.requiresCreditCheckCode,true);
});
