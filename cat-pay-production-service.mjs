// CFG05-C: unmounted, server-only diagnostic service. No live payment or work authority.
import {parseCallback} from './cat-pay-stage-contract.mjs';
import {productionEvidenceReceipt,productionQueryCandidate} from './cat-pay-production-candidate.mjs';
const fail=c=>{throw Error(c)};
const trade=/^CP[A-Z0-9]{16}$/;
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const ENDPOINT='https://payment.ecpay.com.tw/Cashier/QueryTradeInfo/V5';
// Explicit injection only; no implicit global fetch. All acceptance uses intercepted traffic.
// Future mounted adapter must provide a trusted fetch implementation and separate release gate.
export function productionCandidateQueryTransport(fetcher){
 if(typeof fetcher!=='function')fail('transport_required');
 return async request=>{
  if(request?.url!==ENDPOINT||!exact(request.fields,['MerchantID','MerchantTradeNo','TimeStamp','CheckMacValue']))fail('invalid_query');
  const f=request.fields;
  if(!/^\d{1,10}$/.test(f.MerchantID)||!trade.test(f.MerchantTradeNo)||!/^[1-9]\d{0,12}$/.test(f.TimeStamp)||!/^[A-F0-9]{64}$/.test(f.CheckMacValue))fail('invalid_query');
  try{
   const res=await fetcher(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','Accept':'text/plain, text/html, application/x-www-form-urlencoded'},body:new URLSearchParams(f).toString(),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)});
   if(!res.ok||res.redirected||!res.body)fail('query_unavailable');
   const reader=res.body.getReader(),chunks=[];let size=0;
   try{
    for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>32768){await reader.cancel();fail('query_unavailable')}chunks.push(Buffer.from(value));}
    if(!size)fail('query_unavailable');
    return new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));
   }finally{reader.releaseLock()}
  }catch{fail('query_unavailable')}
 };
}
function receipt(v){
 if(!v||!['hold','matched_evidence_candidate'].includes(v.classification)||!Number.isSafeInteger(v.evidenceCount)||v.evidenceCount<1||v.evidenceCount>32||v.received!==0||v.canPersistPayment!==false||v.manufacturingReleased!==false)fail('ledger_unavailable');
 return {classification:v.classification,evidenceCount:v.evidenceCount,received:0,canPersistPayment:false,manufacturingReleased:false};
}
function bound(v,tradeNo){
 if(!v?.attempt||v.attempt.tradeNo!==tradeNo||v.attempt.mode!=='production'||v.attempt.manufacturingReleased!==false||!v.credentialRow)fail('invalid_attempt');
 return v;
}
export function makeProductionCandidateEvidenceService({repo,masterForKey,queryTransport=null,now=()=>Math.floor(Date.now()/1000)}={}){
 if(!repo||!['context','record','reserveQuery'].every(k=>typeof repo[k]==='function')||typeof masterForKey!=='function')fail('candidate_context_required');
 if(queryTransport!==null&&typeof queryTransport!=='function')fail('transport_required');
 const record=async(v,source,raw)=>receipt(await repo.record({p_receipt:productionEvidenceReceipt({...v,masterForKey,source,raw})}));
 return Object.freeze({
  async notice(raw){
   // Locate by trade number only; never trust callback fields before historical signature verification.
   // A failed lookup or write must never be acknowledged as success.
   const f=parseCallback(raw);
   if(!trade.test(f.MerchantTradeNo||''))fail('invalid_callback');
   const v=bound(await repo.context({p_trade:f.MerchantTradeNo}),f.MerchantTradeNo);
   await record(v,'return_url',raw);
   return '1|OK';
  },
  async query(actor,tradeNo){
   if(actor?.role!=='owner'||!uuid.test(actor.userId||'')||!uuid.test(actor.sessionId||'')||!trade.test(tradeNo||''))fail('forbidden');
   if(!queryTransport)fail('query_deferred');
   // DB transaction checks owner/session/order and consumes quota before network I/O.
   const v=bound(await repo.reserveQuery({p_user:actor.userId,p_session:actor.sessionId,p_trade:tradeNo}),tradeNo);
   const req=productionQueryCandidate(v.attempt,v.credentialRow,masterForKey,now());
   const raw=await queryTransport(req);
   return record(v,'query_response',raw);
  }
 });
}
