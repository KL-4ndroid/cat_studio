// CFG05-F2: release rehearsal, not a production activation switch.
// Never expose a signed payment form or dispatch a provider mutation.
import {canonical,sha256} from './cat-gallery-contract.mjs';
const fail=c=>{throw Error(c)};
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const HASH=/^[a-f0-9]{64}$/;
const revision=v=>Number.isInteger(v)&&v>=0&&v<=1000;
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const proofKeys=['code','stage','backup','recovery','commercial','privacy','refund','runtime'];
function proof(v){if(!exact(v,['scope',...proofKeys])||v.scope!=='disposable'||proofKeys.some(k=>typeof v[k]!=='string'||!HASH.test(v[k])))fail('readiness_required');return sha256(canonical(v));}
function owner(a){if(a?.role!=='owner'||!UUID.test(a.userId||'')||!UUID.test(a.sessionId||''))fail('forbidden');return {p_user:a.userId,p_session:a.sessionId};}
function state(v){
 if(!v||!revision(v.revision)||!['paused','stale','prepared_fixture','armed_fixture'].includes(v.state)||v.testOnly!==true||v.externalPayments!==false||v.acceptNewPayments!==false||v.manufacturingReleased!==false||v.fixtureDispatchAllowed!==(v.state==='armed_fixture'))fail('release_unavailable');
 if(v.state==='paused'?(v.reviewId!==null||v.proofHash!==null||v.expiresAt!==null):(!UUID.test(v.reviewId||'')||!HASH.test(v.proofHash||'')||!Number.isFinite(Date.parse(v.expiresAt))))fail('release_unavailable');
 return {revision:v.revision,state:v.state,reviewId:v.reviewId,proofHash:v.proofHash,expiresAt:v.expiresAt,fixtureDispatchAllowed:v.fixtureDispatchAllowed,testOnly:true,externalPayments:false,acceptNewPayments:false,manufacturingReleased:false};
}
export function makeProductionCandidateRelease({mode,repo}={}){
 if(mode!=='disposable'||!repo||!['read','apply','reserve'].every(k=>typeof repo[k]==='function'))fail('candidate_context_required');
 return Object.freeze({
  async read(actor){return state(await repo.read(owner(actor)));},
  async apply(actor,event){
   const a=owner(actor);
   if(!exact(event,['eventId','expected','kind','reviewId','proof'])||!UUID.test(event.eventId||'')||!revision(event.expected)||!['prepare','arm','pause'].includes(event.kind))fail('invalid_fields');
   let digest=null;
   if(event.kind==='pause'){if(event.reviewId!==null||event.proof!==null)fail('invalid_fields');}
   else {if(!UUID.test(event.reviewId||''))fail('readiness_required');digest=proof(event.proof);}
   return state(await repo.apply({...a,p_event:event.eventId,p_expected:event.expected,p_kind:event.kind,p_review:event.reviewId,p_proof:event.proof,p_hash:digest}));
  },
  async reserve(actor,id,eventId,expected){
   const a=owner(actor);if(!UUID.test(id||'')||!UUID.test(eventId||'')||!revision(expected))fail('invalid_fields');
   const v=await repo.reserve({...a,p_id:id,p_event:eventId,p_expected:expected}),o=v?.attempt;
   if(v?.testOnly!==true||v.externalPayments!==false||v.acceptNewPayments!==false||v.gateRevision!==expected||v.eventId!==eventId||o?.orderId!==id||o.mode!=='production'||o.manufacturingReleased!==false||!/^CP[A-Z0-9]{16}$/.test(o.tradeNo||'')||!Number.isSafeInteger(o.total)||o.total<1||o.total>1000000||!['Credit','ATM'].includes(o.payment)||!Number.isInteger(v.atmExpiryDays)||v.atmExpiryDays<1||v.atmExpiryDays>60||!/^\d{4}\/\d{2}\/\d{2} \d{2}:\d{2}:\d{2}$/.test(v.tradeDate||''))fail('release_unavailable');
   // Return a descriptive contract only. No MAC, form fields, credential,
   // bearer, external URL or transferable payment authorization.
   return {orderId:id,gateRevision:expected,eventId,tradeNo:o.tradeNo,total:o.total,payment:o.payment,tradeDate:v.tradeDate,atmExpiryDays:v.atmExpiryDays,protocol:o.payment==='ATM'?'AIO_V5_ATM':'AIO_V5_CREDIT',testOnly:true,externalPayments:false,acceptNewPayments:false,manufacturingReleased:false};
  }
 });
}
