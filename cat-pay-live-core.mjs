// Real production order authority, with explicit repository and keys.
// Not mounted in api/checkout.js. No external provider calls.
import {createHash} from 'node:crypto';
import {productionReviewPin,productionOrderCandidate,pinnedProductionCredentials} from './cat-pay-production-candidate.mjs';
import {authorizeGuestHash} from './cat-pay-order-candidate.mjs';
import {openPaymentCredentials} from './cat-pay-config-candidate.mjs';
import {sealLivePrivate,openLivePrivate,liveInputMac} from './cat-pay-live-private.mjs';
import {liveSignedForm,livePaymentReceipt,liveATMReceipt,livePaymentQuery,liveCreditQuery,liveCreditReceipt,liveCreditAction} from './cat-pay-live-provider.mjs';
import {parseCallback} from './cat-pay-stage-contract.mjs';
import {previewWorkPacket} from './cat-pay-work-packet.mjs';
const fail=c=>{throw Error(c)};
const id=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const hash=s=>createHash('sha256').update(s).digest('hex');
const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000;
function project(v,orderId){
 const p=v?.pricing;
 if(!id(orderId)||v?.id!==orderId||v.mode!=='production'||v.manufacturingReleased!==false||v.bankPayoutVerified!==false||!money(v.total)||v.total<1||!Number.isInteger(v.revision)||v.revision<0||!Number.isInteger(v.quantity)||v.quantity<1||v.quantity>5||!['Credit','ATM'].includes(v.payment)||!p||p.currency!=='TWD'||!money(p.unit)||!money(p.subtotal)||!money(p.shipping)||p.subtotal!==p.unit*v.quantity||p.total!==v.total||p.total!==p.subtotal+p.shipping||![0,v.total].includes(v.authorized)||![0,v.authorized].includes(v.captured)||![0,v.total].includes(v.atmReceived)||![0,v.captured+v.atmReceived].includes(v.refunded)||![0,v.authorized].includes(v.authorizationVoided)||v.balance!==v.captured+v.atmReceived-v.refunded||v.authorizationVoided>0&&v.captured>0||v.payment==='Credit'&&v.atmReceived!==0||v.payment==='ATM'&&v.authorized!==0||typeof v.conflict!=='boolean'||typeof v.refundRequested!=='boolean')fail('ledger_unavailable');
 return {id:v.id,mode:v.mode,revision:v.revision,quantity:v.quantity,total:v.total,pricing:{version:p.version,currency:p.currency,unit:p.unit,subtotal:p.subtotal,shipping:p.shipping,total:p.total},payment:v.payment,authorized:v.authorized,captured:v.captured,atmReceived:v.atmReceived,refunded:v.refunded,authorizationVoided:v.authorizationVoided,balance:v.balance,bankPayoutVerified:false,conflict:v.conflict,refundRequested:v.refundRequested,manufacturingReleased:false};
}
export function makeLivePaymentCore({repo,guestSecret,inputSecret,masterForKey,piiKey,piiMasterForKey,origin,transport=null,creditCheckCodeForVersion,now=()=>Math.floor(Date.now()/1000)}={}){
 if(!repo||!['context','create_order','detail','recipient','bound_attempt','reserve_form','reserve_query','record_query_failure','record','request_refund','reserve_action','record_outcome','purge_recipient','atm_account','claim_order','order_list','owner_order','review_work'].every(k=>typeof repo[k]==='function')||!Buffer.isBuffer(guestSecret)||guestSecret.length<32||!Buffer.isBuffer(inputSecret)||inputSecret.length<32||guestSecret.equals(inputSecret)||typeof masterForKey!=='function'||typeof piiMasterForKey!=='function'||typeof piiKey!=='string'||typeof origin!=='string')fail('configuration_unavailable');
 const u=new URL(origin);if(u.protocol!=='https:'||u.origin!==origin)fail('configuration_unavailable');
 const pii=()=>({keyId:piiKey,master:piiMasterForKey(piiKey)});
 function auth(actor,orderId,token){
  if(actor?.role==='member'&&id(actor.userId)&&id(actor.sessionId))return {p_user:actor.userId,p_session:actor.sessionId,p_guest:null};
  if(actor?.role==='guest'&&actor.userId==null&&actor.sessionId==null)return {p_user:null,p_session:null,p_guest:orderId?authorizeGuestHash(orderId,token,guestSecret):null};
  fail('forbidden');
 }
 function owner(actor){if(actor?.role!=='owner'||!id(actor.userId)||!id(actor.sessionId))fail('forbidden');return {p_user:actor.userId,p_session:actor.sessionId};}
 function pin(ctx){const p=productionReviewPin(ctx?.review);if(ctx.policyHash!==p.policyHash)fail('policy_unavailable');return p;}
 function ownerProjection(v,orderId){
  const order=project(v?.order,orderId),s=v.snapshot;
  if(!s||!/^CL[A-F0-9]{16}$/.test(v.tradeNo||'')||typeof v.attemptReserved!=='boolean'||typeof v.recipientAvailable!=='boolean'||!Array.isArray(v.evidence)||v.evidence.length>20)fail('ledger_unavailable');
  const work=previewWorkPacket({mode:'candidate',requestId:orderId,snapshot:s,manufacturingReleased:false},{designHash:s.designHash,manifestHash:s.manifestHash});
  const evidence=v.evidence.map(e=>{if(!Number.isSafeInteger(e?.id)||e.id<1||!['return_url','query_response','atm_notice','credit_detail'].includes(e.source)||!['payment_reported','not_confirmed','unknown_or_failed','simulation_ignored','atm_issued','credit_detail'].includes(e.classification)||!Number.isFinite(Date.parse(e.createdAt)))fail('ledger_unavailable');return {id:e.id,source:e.source,classification:e.classification,createdAt:e.createdAt};});
  if(!Array.isArray(v.queries)||v.queries.length>20)fail('ledger_unavailable');
  const queries=v.queries.map(q=>{if(!id(q?.id)||!['payment','credit_detail'].includes(q.kind)||!['reserved','observed','unknown_or_failed'].includes(q.state)||!Number.isFinite(Date.parse(q.createdAt))||!(q.failureStage===null||['request_preparation','transport_or_response','record_unconfirmed'].includes(q.failureStage))||q.state==='reserved'&&q.failureStage!==null||q.state==='unknown_or_failed'&&q.failureStage===null)fail('ledger_unavailable');return {id:q.id,kind:q.kind,state:q.state,createdAt:q.createdAt,failureStage:q.failureStage};});
  let review=null;if(v.review!==null){const x=v.review;if(!Number.isInteger(x?.revision)||x.revision<1||x.revision>order.revision||x.packetHash!==work.packetHash||typeof x.current!=='boolean')fail('ledger_unavailable');review={revision:x.revision,packetHash:x.packetHash,current:x.current};}
  return {order,work,review,evidence,queries,tradeNo:v.tradeNo,attemptReserved:v.attemptReserved,recipientAvailable:v.recipientAvailable,manufacturingReleased:false};
 }
 return Object.freeze({
  async list(actor,b){
   if(!exact(b,['cursor','limit'])||b.cursor!==null&&!id(b.cursor)||!Number.isInteger(b.limit)||b.limit<1||b.limit>30||!['member','owner'].includes(actor?.role))fail('invalid_fields');
   const who=actor.role==='owner'?owner(actor):auth(actor);const v=await repo.order_list({p_user:who.p_user,p_session:who.p_session,p_owner:actor.role==='owner',p_cursor:b.cursor,p_limit:b.limit});
   if(!Array.isArray(v?.items)||v.items.length>b.limit||v.nextCursor!==null&&(!id(v.nextCursor)||v.nextCursor!==v.items.at(-1)?.id))fail('ledger_unavailable');
   return {items:v.items.map(x=>project(x,x.id)),nextCursor:v.nextCursor};
  },
  async claim(actor,b){
   if(actor?.role!=='member'||!exact(b,['id','accessToken'])||!id(b.id))fail('invalid_fields');
   const who=auth(actor);return project(await repo.claim_order({p_user:who.p_user,p_session:who.p_session,p_id:b.id,p_capability:authorizeGuestHash(b.id,b.accessToken,guestSecret)}),b.id);
  },
  async ownerOrder(actor,b){if(!exact(b,['id'])||!id(b.id))fail('invalid_fields');return ownerProjection(await repo.owner_order({...owner(actor),p_id:b.id}),b.id);},
  async reviewWork(actor,b){
   if(!exact(b,['id','eventId','expected','packetHash','confirmation'])||!id(b.id)||!id(b.eventId)||!Number.isInteger(b.expected)||b.expected<0||!(/^[a-f0-9]{64}$/).test(b.packetHash||'')||b.confirmation!=='REVIEW_DESIGN_ONLY')fail('invalid_fields');
   const who=owner(actor),v=ownerProjection(await repo.owner_order({...who,p_id:b.id}),b.id);
   if(v.work.packetHash!==b.packetHash)fail('review_conflict');
   return ownerProjection(await repo.review_work({...who,p_id:b.id,p_event:b.eventId,p_expected:b.expected,p_design:v.work.packet.designHash,p_manifest:v.work.packet.manifestHash,p_packet:b.packetHash}),b.id);
  },
  async quote(actor,b){
   if(!exact(b,['paletteVersion','quantity','payment'])||!id(b.paletteVersion))fail('invalid_fields');
   const c=await repo.context({...auth(actor),p_id:null,p_palette:b.paletteVersion}),p=pin(c),v=p.policy;
   if(c.trustedPalette?.id!==b.paletteVersion||v.maxQuantity>5||!Number.isInteger(b.quantity)||b.quantity<1||b.quantity>v.maxQuantity||!v.paymentMethods.includes(b.payment))fail('invalid_quote');
   const subtotal=b.quantity*v.unitPrice,shipping=v.freeShippingThreshold!==null&&subtotal>=v.freeShippingThreshold?0:v.homeShipping;
   if(!money(subtotal+shipping))fail('invalid_quote');
   return {approvalId:p.reviewId,policyVersion:'cfg-production-'+p.policyVersion,paletteVersion:b.paletteVersion,quantity:b.quantity,payment:b.payment,unit:v.unitPrice,subtotal,shipping,total:subtotal+shipping,leadDaysMin:v.leadDaysMin,leadDaysMax:v.leadDaysMax,atmExpiryDays:v.atmExpiryDays};
  },
  async create(actor,b){
   if(!exact(b,['approvalId','input'])||!id(b.approvalId)||!id(b.input?.requestId)||!id(b.input?.paletteVersion))fail('invalid_fields');
   const i=b.input,a=auth(actor,i.requestId,i.accessToken),c=await repo.context({...a,p_id:i.requestId,p_palette:i.paletteVersion}),p=pin(c);
   if(p.reviewId!==b.approvalId)fail('policy_unavailable');
   const o=productionOrderCandidate(i,{review:c.review,trustedPalette:c.trustedPalette,actor,secret:guestSecret});
   const row=c.credentialRow;if(row?.version!==p.credentialVersion||row.mode!=='production')fail('credential_pin_mismatch');
   const keyId=row.envelope?.keyId,creds=openPaymentCredentials({mode:'production',version:row.version,keyId,master:masterForKey(keyId),envelope:row.envelope});
   const trade='CL'+hash('cat-pay-live-v1:'+i.requestId).slice(0,16).toUpperCase();
   const mac=liveInputMac(inputSecret,i.requestId,o.snapshot,o.privateRecipient,o.binding);
   const envelope=sealLivePrivate({id:i.requestId,purpose:'recipient',...pii(),value:o.privateRecipient});
   return project(await repo.create_order({...a,p_id:i.requestId,p_approval:p.reviewId,p_policy_hash:p.policyHash,p_input_mac:mac,p_snapshot:o.snapshot,p_envelope:envelope,p_palette:i.paletteVersion,p_merchant:creds.merchantId,p_trade:trade}),i.requestId);
  },
  async detail(actor,b){if(!exact(b,actor?.role==='guest'?['id','accessToken']:['id'])||!id(b.id))fail('invalid_fields');return project(await repo.detail({...auth(actor,b.id,b.accessToken),p_id:b.id}),b.id);},
  async recipient(actor,b){if(!exact(b,['id','eventId','purpose'])||!id(b.id)||!id(b.eventId)||!['fulfillment','customer_support'].includes(b.purpose))fail('invalid_fields');const envelope=await repo.recipient({...owner(actor),p_id:b.id,p_event:b.eventId,p_purpose:b.purpose});return openLivePrivate({id:b.id,purpose:'recipient',masterForKey:piiMasterForKey,envelope});},
  async purgeRecipient(actor,b){if(!exact(b,['limit'])||!Number.isInteger(b.limit)||b.limit<1||b.limit>100)fail('invalid_fields');const v=await repo.purge_recipient({...owner(actor),p_limit:b.limit});if(!Number.isInteger(v?.purged)||v.purged<0||v.purged>b.limit||!Number.isInteger(v.atmPurged)||v.atmPurged<0||v.atmPurged>b.limit)fail('ledger_unavailable');return {purged:v.purged,atmPurged:v.atmPurged};},
  async atmAccount(actor,b){if(!exact(b,actor?.role==='guest'?['id','accessToken']:['id'])||!id(b.id))fail('invalid_fields');const v=await repo.atm_account({...auth(actor,b.id,b.accessToken),p_id:b.id});if(!/^[0-9]{3}$/.test(v?.bankCode||'')||!/^\d{4}-\d{2}-\d{2}$/.test(v.expiresOn||''))fail('ledger_unavailable');const x=openLivePrivate({id:b.id,purpose:'atm_account',masterForKey:piiMasterForKey,envelope:v.envelope});if(!exact(x,['account'])||!/^[0-9]{1,16}$/.test(x.account||''))fail('ledger_unavailable');return {bankCode:v.bankCode,expiresOn:v.expiresOn,account:x.account};},
  async form(actor,b){if(!exact(b,actor?.role==='guest'?['id','eventId','accessToken']:['id','eventId'])||!id(b.id)||!id(b.eventId))fail('invalid_fields');const v=await repo.reserve_form({...auth(actor,b.id,b.accessToken),p_id:b.id,p_event:b.eventId});if(v?.attempt?.orderId!==b.id)fail('ledger_unavailable');return liveSignedForm(v,masterForKey,origin);},
  async notice(source,raw){
   if(!['return_url','atm_notice'].includes(source)||typeof raw!=='string'||Buffer.byteLength(raw)>32768)fail('invalid_callback');
   const f=parseCallback(raw);if(!/^CL[A-F0-9]{16}$/.test(f.MerchantTradeNo||''))fail('invalid_callback');
   const v=await repo.bound_attempt({p_trade:f.MerchantTradeNo});if(v?.attempt?.tradeNo!==f.MerchantTradeNo)fail('invalid_attempt');
   const e=source==='return_url'?livePaymentReceipt(v,masterForKey,source,raw):liveATMReceipt(v,masterForKey,raw,pii());
   project(await repo.record({p_id:e.orderId,p_receipt:e,p_query:null}),e.orderId);return '1|OK';
  },
  async query(actor,b){
   if(!transport||!exact(b,['id','eventId','kind'])||!id(b.id)||!id(b.eventId)||!['payment','credit_detail'].includes(b.kind))fail('query_unavailable');
   const v=await repo.reserve_query({...owner(actor),p_id:b.id,p_event:b.eventId,p_kind:b.kind});
   let stage='request_preparation';
   try {
    if(v?.attempt?.orderId!==b.id||v.queryId!==b.eventId)fail('ledger_unavailable');
    const req=b.kind==='payment'?livePaymentQuery(v,masterForKey,now()):liveCreditQuery(v,masterForKey,creditCheckCodeForVersion?.(v.attempt.credentialVersion));
    stage='transport_or_response';
    const raw=await transport(req);
    const e=b.kind==='payment'?livePaymentReceipt(v,masterForKey,'query_response',raw):liveCreditReceipt(v,masterForKey,raw);
    stage='record_unconfirmed';
    return project(await repo.record({p_id:b.id,p_receipt:e,p_query:b.eventId}),b.id);
   } catch {
    // Do not retry the external request, infer failure of payment, or persist
    // provider payload/error. A failed journal leaves the reservation pending.
    await repo.record_query_failure({p_id:b.id,p_query:b.eventId,p_stage:stage});
    fail('query_unavailable');
   }
  },
  async refund(actor,b){if(!exact(b,actor?.role==='guest'?['id','eventId','accessToken']:['id','eventId'])||!id(b.id)||!id(b.eventId))fail('invalid_fields');return project(await repo.request_refund({...auth(actor,b.id,b.accessToken),p_id:b.id,p_event:b.eventId}),b.id);},
  // Batch A deliberately exposes no mutation transport. Reserve + sign only
  // inside trusted runtime after independent dispatch approval in batch B.
  async reserveCreditAction(actor,b){
   if(!exact(b,['id','eventId','kind','expected','detailEvidence'])||!id(b.id)||!id(b.eventId)||!['C','N','E','R'].includes(b.kind)||!Number.isInteger(b.expected)||b.expected<0||!Number.isSafeInteger(b.detailEvidence)||b.detailEvidence<1)fail('invalid_fields');
   const v=await repo.reserve_action({...owner(actor),p_id:b.id,p_event:b.eventId,p_kind:b.kind,p_expected:b.expected,p_detail:b.detailEvidence});
   if(v?.attempt?.orderId!==b.id||v.actionId!==b.eventId||v.action!==b.kind)fail('ledger_unavailable');
   return liveCreditAction(v,masterForKey);
  },
  async recordActionOutcome(actionId,outcome,raw){if(!id(actionId)||!['accepted_unconfirmed','unknown_or_failed'].includes(outcome)||typeof raw!=='string'||Buffer.byteLength(raw)>32768)fail('invalid_fields');await repo.record_outcome({p_action:actionId,p_outcome:outcome,p_hash:hash(raw)});}
 });
}
