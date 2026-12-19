import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {makeProductionCandidateFinance} from '../cat-pay-production-finance.mjs';
const id=randomUUID(),actor={role:'owner',userId:randomUUID(),sessionId:randomUUID()},base={orderId:id,evidenceRevision:3,financeRevision:1,total:880,syntheticReceived:880,syntheticRefunded:0,syntheticBalance:880,refundState:'none',workAuthorization:'held',reconcileState:'matched_candidate',paymentState:'matched_evidence_candidate',testOnly:true,received:0,refunded:0,externalPayments:false,manufacturingReleased:false,acceptNewPayments:false};
test('CFG05-F1 strict finance projection and actor boundary, no live amount or release',async()=>{
 let calls=0;const f=makeProductionCandidateFinance({mode:'disposable',secret:randomBytes(32),repo:{read:async()=>({...base,secret:'hidden'}),apply:async p=>{calls++;assert.equal(p.p_kind,'authorize_work');return {...base,financeRevision:2,workAuthorization:'authorized_fixture'}}}});
 assert(!Object.hasOwn(await f.read(actor,id),'secret'));
 const e={eventId:randomUUID(),expected:1,evidenceRevision:3,kind:'authorize_work'};
 await assert.rejects(f.apply({...actor,role:'member'},id,e),/forbidden/);
 await assert.rejects(f.apply(actor,id,{...e,amount:1}),/invalid_fields/);
 await assert.rejects(f.apply(actor,id,{...e,kind:'refund_confirm'}),/forbidden/);assert.equal(calls,0);
 assert.equal((await f.apply(actor,id,e)).workAuthorization,'authorized_fixture');
 for(const patch of [{received:880},{manufacturingReleased:true},{syntheticBalance:1},{syntheticRefunded:880,syntheticBalance:0},{workAuthorization:'authorized_fixture',reconcileState:'conflict'}]){
  const unsafe=makeProductionCandidateFinance({mode:'disposable',secret:randomBytes(32),repo:{read:async()=>({...base,...patch}),apply:async()=>base}});
  await assert.rejects(unsafe.read(actor,id),/finance_unavailable/);
 }
 assert.throws(()=>makeProductionCandidateFinance({mode:'production'}),/candidate_context_required/);
});
