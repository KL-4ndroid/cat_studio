// CFG05-D: unmounted owner-only lifecycle and held work preview service.
import {previewWorkPacket} from './cat-pay-work-packet.mjs';
const fail=c=>{throw Error(c)};
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(v);
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const revision=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000;
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
function identity(actor,id){
 if(actor?.role!=='owner'||!uuid(actor.userId)||!uuid(actor.sessionId)||!uuid(id))fail('forbidden');
 return {p_user:actor.userId,p_session:actor.sessionId,p_id:id};
}
function state(v,id){
 if(v?.orderId!==id||!/^CP[A-Z0-9]{16}$/.test(v.tradeNo||'')||!Number.isSafeInteger(v.total)||v.total<1||v.total>1000000||!['Credit','ATM'].includes(v.payment)||!revision(v.revision)||!['open','cancelled','expired'].includes(v.closure)||!['pending','awaiting_confirmation','matched_evidence_candidate','exception','cancelled','expired','late_evidence'].includes(v.paymentState)||!['unverified','matched_candidate','conflict'].includes(v.reconcileState)||!['held','reviewed_preview'].includes(v.workState)||!Number.isSafeInteger(v.evidenceCount)||v.evidenceCount<0||v.evidenceCount>32||v.received!==0||v.canPersistPayment!==false||v.manufacturingReleased!==false||v.acceptNewPayments!==false||!hash(v.designHash)||!hash(v.manifestHash))fail('ledger_unavailable');
 if(v.workState==='reviewed_preview'&&(v.closure!=='open'||v.paymentState!=='matched_evidence_candidate'||v.reconcileState!=='matched_candidate'))fail('ledger_unavailable');
 return {orderId:id,tradeNo:v.tradeNo,total:v.total,payment:v.payment,revision:v.revision,closure:v.closure,paymentState:v.paymentState,reconcileState:v.reconcileState,workState:v.workState,evidenceCount:v.evidenceCount,received:0,canPersistPayment:false,manufacturingReleased:false,acceptNewPayments:false,designHash:v.designHash,manifestHash:v.manifestHash};
}
export function makeProductionCandidateLifecycle({repo}={}){
 if(!repo||!['state','apply','work'].every(k=>typeof repo[k]==='function'))fail('candidate_context_required');
 return Object.freeze({
  async state(actor,id){return state(await repo.state(identity(actor,id)),id)},
  async apply(actor,id,event){
   const a=identity(actor,id);
   if(!exact(event,['eventId','expected','kind','data'])||!uuid(event.eventId)||!revision(event.expected)||!['cancel','expire','review'].includes(event.kind))fail('invalid_fields');
   if(event.kind==='review'){if(!exact(event.data,['designHash','manifestHash'])||!hash(event.data.designHash)||!hash(event.data.manifestHash))fail('invalid_fields');}
   else if(!exact(event.data,[]))fail('invalid_fields');
   return state(await repo.apply({...a,p_event:event.eventId,p_expected:event.expected,p_kind:event.kind,p_design:event.data.designHash??null,p_manifest:event.data.manifestHash??null}),id);
  },
  async work(actor,id,expected){
   const a=identity(actor,id);if(!revision(expected))fail('invalid_fields');
   const result=await repo.work({...a,p_expected:expected}),s=state(result?.state,id);
   if(s.revision!==expected||s.workState!=='reviewed_preview')fail('review_conflict');
   // Re-hash trusted design and manifest before generating a non-authoritative preview.
   const packet=previewWorkPacket({mode:'candidate',requestId:id,snapshot:result.snapshot,manufacturingReleased:false},{designHash:s.designHash,manifestHash:s.manifestHash});
   return {...packet,revision:s.revision,workState:'reviewed_preview',manufacturingReleased:false};
  }
 });
}
