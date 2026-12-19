import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {makeProductionCandidateLifecycle} from '../cat-pay-production-lifecycle.mjs';
const id=randomUUID(),actor={role:'owner',userId:randomUUID(),sessionId:randomUUID()};
const st={orderId:id,tradeNo:'CP0123456789ABCDEF',total:880,payment:'Credit',revision:3,closure:'open',paymentState:'matched_evidence_candidate',reconcileState:'matched_candidate',workState:'held',evidenceCount:2,received:0,canPersistPayment:false,manufacturingReleased:false,acceptNewPayments:false,designHash:'a'.repeat(64),manifestHash:'b'.repeat(64)};
test('CFG05-D only trusted owner and safe revision-bound projection, no release',async()=>{
 let calls=0;const life=makeProductionCandidateLifecycle({repo:{state:async()=>({...st,secret:'not returned'}),apply:async p=>{calls++;assert.equal(p.p_expected,3);assert.equal(p.p_design,st.designHash);return {...st,revision:4,workState:'reviewed_preview'}},work:async()=>({state:{...st,workState:'reviewed_preview',revision:4},snapshot:{}})}});
 const v=await life.state(actor,id);assert(!Object.hasOwn(v,'secret'));
 const event={eventId:randomUUID(),expected:3,kind:'review',data:{designHash:st.designHash,manifestHash:st.manifestHash}};
 await assert.rejects(life.apply({...actor,role:'member'},id,event),/forbidden/);
 await assert.rejects(life.apply(actor,id,{...event,data:{...event.data,manufacturingReleased:true}}),/invalid_fields/);
 assert.equal(calls,0);
 assert.equal((await life.apply(actor,id,event)).workState,'reviewed_preview');assert.equal(calls,1);
 await assert.rejects(life.work(actor,id,4),/review_conflict/);
 const unsafe=makeProductionCandidateLifecycle({repo:{state:async()=>({...st,received:880}),apply:async()=>st,work:async()=>({})}});
 await assert.rejects(unsafe.state(actor,id),/ledger_unavailable/);
});
