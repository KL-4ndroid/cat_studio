// CFG04 diagnostic service candidate; no hosted route or network transport.
// Public stage credentials never create payment authority, even with valid signatures.
import {createHash} from 'node:crypto';
import {verifyMac} from './cat-ecpay-checkout.mjs';
import {parseCallback,tradeNo,tradeDate} from './cat-pay-stage-contract.mjs';
import {hostedStageForm,inspectStageATMNotice,inspectStageATMQuery,stagePaymentNotice,stagePaymentQuery,stageEvidenceQueryRequest} from './cat-pay-official-stage-candidate.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const TRADE=/^CTS[0-9A-F]{16}$/;
const fail=code=>{throw Error(code)};
function actor(a){if(a?.role!=='owner'||!UUID.test(a.userId||'')||!UUID.test(a.sessionId||''))fail('stage_forbidden');return {p_user:a.userId,p_session:a.sessionId};}
function attempt(v){
 if(!v||!UUID.test(v.id||'')||!TRADE.test(v.tradeNo||'')||v.mode!=='stage'||v.merchantId!=='3002607'||v.total!==880||!['Credit','ATM'].includes(v.payment)||v.atmExpiryDays!==3||v.manufacturingReleased!==false||v.canPersistPayment!==false||v.state!=='awaiting_stage_payment'||!Array.isArray(v.evidence)||v.evidence.length>32)fail('stage_unavailable');
 return v;
}
function evidenceDigest(raw){const f=parseCallback(raw);return createHash('sha256').update(JSON.stringify(Object.keys(f).sort().map(k=>[k,f[k]]))).digest('hex');}
export function makeOfficialStageQA({repo,config,queryTransport=null,now=()=>Math.floor(Date.now()/1000)}){
 if(config?.mode!=='stage'||config.merchantId!=='3002607'||config.liveEnabled===true||!repo||!['create','read','byTrade','record'].every(k=>typeof repo[k]==='function'))fail('stage_context_required');
 const save=async(a,v,raw)=>{
  if(v.mode!=='stage'||v.manufacturingReleased!==false||v.merchantTradeNo!==a.tradeNo||v.amount!==a.total)fail('stage_mismatch');
  const result=await repo.record({p_trade:a.tradeNo,p_source:v.source,p_digest:evidenceDigest(raw),p_classification:v.classification,p_provider:v.providerTradeNo??null,p_amount:a.total,p_method:a.payment});
  if(!['recorded','already_recorded'].includes(result))fail('stage_unavailable');
  return result;
 };
 return Object.freeze({
  async create(a,input){
   const identity=actor(a);
   if(!input||Object.keys(input).length!==2||!UUID.test(input.requestId||'')||!['Credit','ATM'].includes(input.payment))fail('stage_invalid');
   // Validate configuration before writing. No real recipient or design is accepted.
   const t=tradeNo(),date=new Date(now()*1000);
   if(!Number.isFinite(date.getTime()))fail('stage_invalid');
   const preflight={id:input.requestId,tradeNo:t,tradeDate:tradeDate(date),merchantId:'3002607',total:880,payment:input.payment,atmExpiryDays:3,mode:'stage',state:'awaiting_stage_payment',manufacturingReleased:false};
   hostedStageForm(preflight,config);
   const saved=attempt(await repo.create({...identity,p_id:input.requestId,p_trade:t,p_payment:input.payment}));
   if(saved.id!==input.requestId||saved.payment!==input.payment)fail('stage_mismatch');
   // Do not issue another payment form after any evidence has been observed.
   return {attempt:saved,form:saved.evidence.length===0?hostedStageForm(saved,config):null};
  },
  async read(a,id){if(!UUID.test(id||''))fail('stage_invalid');const saved=attempt(await repo.read({...actor(a),p_id:id}));if(saved.id!==id)fail('stage_mismatch');return saved;},
  async notice(kind,raw){
   if(!['atm','payment'].includes(kind))fail('stage_invalid');
   const f=parseCallback(raw);if(!TRADE.test(f.MerchantTradeNo||'')||f.MerchantID!==config.merchantId||!verifyMac(f,config))fail('stage_invalid');
   const a=attempt(await repo.byTrade({p_trade:f.MerchantTradeNo}));
   if(a.tradeNo!==f.MerchantTradeNo)fail('stage_mismatch');
   const v=kind==='atm'?inspectStageATMNotice(raw,a,config):stagePaymentNotice(raw,a,config);
   await save(a,v,raw); // ACK strictly after durable atomic persistence.
   return '1|OK';
  },
  async query(a,id,kind){
   if(!UUID.test(id||'')||typeof queryTransport!=='function'||typeof repo.reserveQuery!=='function')fail('stage_query_deferred');
   if(!['atm','payment'].includes(kind))fail('stage_invalid');
   const saved=attempt(await repo.reserveQuery({...actor(a),p_id:id,p_kind:kind}));if(saved.id!==id)fail('stage_mismatch');
   const request=stageEvidenceQueryRequest(saved,config,kind,now());
   const raw=await queryTransport(request); // future trusted transport; never browser evidence
   const v=kind==='atm'?inspectStageATMQuery(raw,saved,config):stagePaymentQuery(raw,saved,config);
   await save(saved,v,raw);return {classification:v.classification,canPersistPayment:false,manufacturingReleased:false};
  }
 });
}
