// Authoritative transaction candidate service. Server-only, unmounted, local synthetic data only.
import {createHash} from 'node:crypto';
import {previewWorkPacket} from './cat-pay-work-packet.mjs';
import {prepareOrderCandidate,authorizeGuestHash} from './cat-pay-order-candidate.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const HEX=/^[0-9a-f]{64}$/;
const fail=code=>{throw Error(code)};
const isId=x=>typeof x==='string'&&UUID.test(x);
const roles={guest:['cancel','refund_request'],member:['claim','cancel','refund_request'],owner:['reconcile','refund_approve','review','authorize_work','start','quality','ship']};
const syntheticKinds=['atm_issue','paid','failed','expire','refund_confirm'];
function exact(o,keys){if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).length!==keys.length||keys.some(k=>!Object.hasOwn(o,k)))fail('invalid_fields');}
function actorArgs(actor){
 if(!actor||!Object.hasOwn(roles,actor.role))fail('forbidden');
 if(actor.role==='guest')return {p_role:'guest',p_user:null,p_session:null};
 if(!isId(actor.userId)||!isId(actor.sessionId))fail('unauthorized');
 return {p_role:actor.role,p_user:actor.userId,p_session:actor.sessionId};
}
function eventData(kind,data){
 if(['paid','reconcile','refund_confirm'].includes(kind)){
  exact(data,['amount','reference']);
  const re=kind==='refund_confirm'?/^SIM-REFUND-[A-Z0-9-]{4,80}$/:/^SIM-TRADE-[A-Z0-9-]{4,80}$/;
  if(!Number.isInteger(data.amount)||data.amount<0||data.amount>1000000||typeof data.reference!=='string'||!re.test(data.reference))fail('invalid_fields');
 }else if(kind==='refund_request'){
  exact(data,['amount']);if(!Number.isInteger(data.amount)||data.amount<1||data.amount>1000000)fail('invalid_fields');
 }else if(['review','authorize_work'].includes(kind)){
  exact(data,['designHash','manifestHash']);if(!HEX.test(data.designHash||'')||!HEX.test(data.manifestHash||''))fail('invalid_fields');
 }else exact(data,[]);
}
const tradeNo=id=>'SIM-'+createHash('sha256').update('cat-pay-tx-v1:'+id.toLowerCase()).digest('hex').slice(0,16).toUpperCase();
function receipt(v,id){
 if(!v||v.id!==id||v.mode!=='candidate'||v.state?.manufacturingReleased!==false||!Number.isInteger(v.state.revision))fail('transaction_unavailable');
 return v;
}
function syntheticRecipient(input){
 const address=input.delivery==='home'?'測試市測試區測試路1號（非真實地址）':'';
 exact(input.recipient,['name','phone','email','address']);
 if(input.recipient.name!=='測試顧客'||input.recipient.phone!=='0900000000'||input.recipient.email!=='customer@example.invalid'||input.recipient.address!==address)fail('synthetic_recipient_required');
}
// Verified actor must be supplied by the trusted server identity bridge, never browser JSON.
// Do not mount as a public route. No production mode or external provider exists here.
export function makeTransactionCandidate({mode,repo,secret}){
 if(mode!=='candidate'||!repo||!Buffer.isBuffer(secret)||secret.length<32)fail('candidate_only');
 const guest=(id,token)=>authorizeGuestHash(id,token,secret);
 const auth=(id,actor,token)=>({...actorArgs(actor),p_guest:actor.role==='guest'?guest(id,token):null});
 return Object.freeze({
  async create(input,actor){
   const a=actorArgs(actor);if(a.p_role==='owner'||!isId(input?.requestId)||!isId(input?.paletteVersion)||typeof input.policyVersion!=='string'||input.policyVersion.length>60)fail('invalid_fields');
   syntheticRecipient(input);
   const context=await repo.quoteContext({p_policy:input.policyVersion,p_palette:input.paletteVersion});
   const order=prepareOrderCandidate(input,{...context,actor,secret});
   return receipt(await repo.create({p_id:order.requestId,...a,p_guest:order.guestHash,p_input:order.inputHash,p_snapshot:order.snapshot,p_recipient:order.privateRecipient,p_trade:tradeNo(order.requestId)}),order.requestId);
  },
  async detail(id,actor,token=null){
   if(!isId(id))fail('not_found');return receipt(await repo.detail({p_id:id,...auth(id,actor,token)}),id);
  },
  async list(actor,cursor=null){
   const a=actorArgs(actor);if(a.p_role==='guest')fail('forbidden');
   if(cursor!==null){exact(cursor,['createdAt','id']);if(!isId(cursor.id)||typeof cursor.createdAt!=='string'||!Number.isFinite(Date.parse(cursor.createdAt)))fail('invalid_cursor');}
   const rows=await repo.list({...a,p_before:cursor?.createdAt??null,p_before_id:cursor?.id??null});
   if(!Array.isArray(rows)||rows.length>20||rows.some(x=>!isId(x.id)||x.state?.manufacturingReleased!==false))fail('transaction_unavailable');
   const last=rows.at(-1);return {items:rows,nextCursor:rows.length===20?{createdAt:last.createdAt,id:last.id}:null};
  },
  async workPacket(id,actor){
   const a=actorArgs(actor);if(a.p_role!=='owner'||!isId(id))fail('forbidden');
   const order=receipt(await repo.detail({p_id:id,...a,p_guest:null}),id);
   const s=order.state;
   if(s.paymentState!=='paid'||s.reconcileState!=='matched'||s.refundState!=='none'||!['reviewed','making','checked','shipped'].includes(s.workState))fail('review_conflict');
   // Read-only preview at this revision; never a release instruction.
   return {...previewWorkPacket({mode:'candidate',requestId:id,manufacturingReleased:false,snapshot:{design:order.design,designHash:order.designHash,manifestHash:order.manifestHash,hardware:order.hardware,quantity:order.quantity,render:order.render,materials:order.materials}},{designHash:order.designHash,manifestHash:order.manifestHash}),revision:s.revision};
  },
  async ownerQueue(actor,filter,cursor=null){
   const a=actorArgs(actor);if(a.p_role!=='owner')fail('forbidden');
   if(!['all','awaitingPayment','awaitingReview','making','shipped','reconcile','refunds','exceptions'].includes(filter))fail('invalid_fields');
   if(cursor!==null){exact(cursor,['createdAt','id']);if(!isId(cursor.id)||typeof cursor.createdAt!=='string'||!Number.isFinite(Date.parse(cursor.createdAt)))fail('invalid_cursor');}
   const rows=await repo.ownerQueue({p_user:a.p_user,p_session:a.p_session,p_filter:filter,p_before:cursor?.createdAt??null,p_before_id:cursor?.id??null});
   if(!Array.isArray(rows)||rows.length>20||rows.some(x=>!isId(x.id)||x.state?.manufacturingReleased!==false))fail('transaction_unavailable');
   const last=rows.at(-1);return {items:rows,nextCursor:rows.length===20?{createdAt:last.createdAt,id:last.id}:null};
  },
  async ownerSummary(actor){
   const a=actorArgs(actor);if(a.p_role!=='owner')fail('forbidden');
   const v=await repo.ownerSummary({p_user:a.p_user,p_session:a.p_session});
   if(v?.mode!=='candidate'||v.manufacturingReleased!==false||!Number.isSafeInteger(v.orders)||v.orders<0)fail('transaction_unavailable');
   return v;
  },
  async apply(id,actor,event,token=null){
   if(!isId(id))fail('not_found');
   const a=auth(id,actor,token);
   exact(event,['eventId','expected','kind','data']);
   if(!isId(event.eventId)||!Number.isInteger(event.expected)||event.expected<0||event.expected>1000||!roles[a.p_role].includes(event.kind))fail('forbidden');
   if(event.kind==='claim')a.p_guest=guest(id,token);
   eventData(event.kind,event.data);
   return receipt(await repo.apply({p_id:id,...a,p_event:event.eventId,p_expected:event.expected,p_kind:event.kind,p_data:event.data}),id);
  }
 });
}
// Separate fixture-only entry point; no user role switch and no real ECPay evidence.
export function makeSyntheticEvidenceRecorder({mode,repo}){
 if(mode!=='candidate'||!repo)fail('candidate_only');
 return async function record({orderId,eventId,method,kind,data}){
  if(!isId(orderId)||!isId(eventId)||!['Credit','ATM'].includes(method)||!syntheticKinds.includes(kind))fail('invalid_fields');
  eventData(kind,data);
  return receipt(await repo.syntheticEvidence({p_id:orderId,p_trade:tradeNo(orderId),p_method:method,p_event:eventId,p_kind:kind,p_data:data}),orderId);
 };
}
export function localTransactionRepo({url,serviceKey,fetcher=globalThis.fetch}){
 if(url!=='http://127.0.0.1:54321'||typeof serviceKey!=='string'||!serviceKey)fail('local_candidate_only');
 const known=new Set(['not_found','forbidden','unauthorized','invalid_fields','policy_unavailable','invalid_quote','palette_mismatch','synthetic_recipient_required','request_conflict','event_conflict','stale_revision','event_limit','already_claimed','invalid_transition','payment_mismatch','payment_conflict','refund_conflict','review_conflict','invalid_reference']);
 const rpc=async(name,body)=>{
  const r=await fetcher(url+'/rest/v1/rpc/cat_pay_tx_'+name,{method:'POST',headers:{apikey:serviceKey,Authorization:'Bearer '+serviceKey,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!r.ok){let e;try{e=await r.json();}catch{}if(known.has(e?.message))fail(e.message);if(e?.code==='23505')fail('transaction_reference_conflict');fail('transaction_repository_error');}return r.json();
 };
 return Object.freeze({quoteContext:x=>rpc('quote_context',x),create:x=>rpc('create',x),detail:x=>rpc('detail',x),list:x=>rpc('list',x),apply:x=>rpc('apply',x),syntheticEvidence:x=>rpc('synthetic_evidence',x),ownerSummary:x=>rpc('owner_summary',x),ownerQueue:x=>rpc('owner_queue',x)});
}
