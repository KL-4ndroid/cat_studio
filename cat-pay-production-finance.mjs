// CFG05-F1: server-only disposable financial authority. No provider dispatch.
// All amounts in this service are synthetic. The real received/refunded fields stay zero.
import {authorizeGuestHash} from './cat-pay-order-candidate.mjs';
const fail=c=>{throw Error(c)};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const money=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000000;
const rev=v=>Number.isInteger(v)&&v>=0&&v<=1000;
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
function project(v,id){
 if(v?.orderId!==id||!rev(v.evidenceRevision)||!rev(v.financeRevision)||v.financeRevision>100||!money(v.total)||v.total<1||![0,v.total].includes(v.syntheticReceived)||![0,v.syntheticReceived].includes(v.syntheticRefunded)||v.syntheticBalance!==v.syntheticReceived-v.syntheticRefunded||!['none','requested','approved_held','confirmed_fixture'].includes(v.refundState)||!['held','authorized_fixture'].includes(v.workAuthorization)||!['pending','awaiting_confirmation','matched_evidence_candidate','exception','cancelled','expired','late_evidence'].includes(v.paymentState)||!['unverified','matched_candidate','conflict'].includes(v.reconcileState)||v.testOnly!==true||v.received!==0||v.refunded!==0||v.externalPayments!==false||v.manufacturingReleased!==false||v.acceptNewPayments!==false)fail('finance_unavailable');
 if(v.refundState==='confirmed_fixture'&&(v.syntheticRefunded!==v.total||v.syntheticReceived!==v.total)||v.refundState!=='confirmed_fixture'&&v.syntheticRefunded!==0||v.refundState!=='none'&&v.syntheticReceived!==v.total||v.workAuthorization==='authorized_fixture'&&(v.syntheticReceived!==v.total||v.syntheticRefunded!==0||v.refundState!=='none'||v.reconcileState!=='matched_candidate'||v.paymentState!=='matched_evidence_candidate'))fail('finance_unavailable');
 return {orderId:id,evidenceRevision:v.evidenceRevision,financeRevision:v.financeRevision,total:v.total,syntheticReceived:v.syntheticReceived,syntheticRefunded:v.syntheticRefunded,syntheticBalance:v.syntheticBalance,refundState:v.refundState,workAuthorization:v.workAuthorization,reconcileState:v.reconcileState,paymentState:v.paymentState,testOnly:true,received:0,refunded:0,externalPayments:false,manufacturingReleased:false,acceptNewPayments:false};
}
export function makeProductionCandidateFinance({mode,repo,secret}={}){
 if(mode!=='disposable'||!repo||!['read','apply'].every(k=>typeof repo[k]==='function')||!Buffer.isBuffer(secret)||secret.length<32)fail('candidate_context_required');
 const identity=(actor,id,token)=>{
  if(!UUID.test(id||''))fail('invalid_fields');
  if(['owner','member'].includes(actor?.role)&&UUID.test(actor.userId||'')&&UUID.test(actor.sessionId||''))return {p_role:actor.role,p_user:actor.userId,p_session:actor.sessionId,p_guest:null};
  if(actor?.role==='guest'&&actor.userId==null&&actor.sessionId==null)return {p_role:'guest',p_user:null,p_session:null,p_guest:authorizeGuestHash(id,token,secret)};
  fail('forbidden');
 };
 function args(id,event){
  if(!UUID.test(id||'')||!exact(event,['eventId','expected','evidenceRevision','kind'])||!UUID.test(event.eventId||'')||!rev(event.expected)||event.expected>100||!rev(event.evidenceRevision))fail('invalid_fields');
  return {p_id:id,p_event:event.eventId,p_expected:event.expected,p_evidence:event.evidenceRevision,p_kind:event.kind};
 }
 return Object.freeze({
  async read(actor,id){
   const x=identity(actor,id);if(x.p_role!=='owner')fail('forbidden');
   return project(await repo.read({p_id:id,p_user:x.p_user,p_session:x.p_session}),id);
  },
  async apply(actor,id,event,token){
   const x=identity(actor,id,token),a=args(id,event);
   if(!(x.p_role==='owner'?['record_payment','authorize_work','refund_approve']:['refund_request']).includes(a.p_kind))fail('forbidden');
   return project(await repo.apply({...x,...a,p_ref:null}),id);
  },
  // Isolated fixture only. This is deliberately not reachable from any HTTP adapter.
  async confirmFixtureRefund(id,event,reference){
   const a=args(id,event);
   if(a.p_kind!=='refund_confirm'||typeof reference!=='string'||!/^SIM-REFUND-[A-Z0-9-]{4,80}$/.test(reference))fail('forbidden');
   return project(await repo.apply({p_role:'fixture',p_user:null,p_session:null,p_guest:null,...a,p_ref:reference}),id);
  }
 });
}
