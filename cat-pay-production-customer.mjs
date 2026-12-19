// CFG05-E2 isolated customer checkout; not mounted; no real recipient or payment.
import {createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {productionReviewPin,productionOrderCandidate} from './cat-pay-production-candidate.mjs';
import {openPaymentCredentials} from './cat-pay-config-candidate.mjs';
import {authorizeGuestHash} from './cat-pay-order-candidate.mjs';
const fail=c=>{throw Error(c)};
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const money=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000000;
const synthetic=Object.freeze({name:'測試顧客',phone:'0900000000',email:'customer@example.invalid',address:'測試市測試區測試路1號（非真實地址）'});
const flags={testOnly:true,externalPayments:false,manufacturingReleased:false};
export function makeProductionCandidateCustomer({mode,repo,secret,masterForKey}={}){
 if(mode!=='disposable'||!repo||!['context','create','detail'].every(k=>typeof repo[k]==='function')||!Buffer.isBuffer(secret)||secret.length<32||typeof masterForKey!=='function')fail('candidate_context_required');
 const auth=(actor,id,token)=>{
  if(actor?.role==='member'&&uuid(actor.userId)&&uuid(actor.sessionId))return {p_role:'member',p_user:actor.userId,p_session:actor.sessionId,p_guest:null};
  if(actor?.role==='guest'&&actor.userId==null&&actor.sessionId==null)return {p_role:'guest',p_user:null,p_session:null,p_guest:id?authorizeGuestHash(id,token,secret):null};
  fail('forbidden');
 };
 function project(v,id){
  const p=v?.pricing;
  if(v?.id!==id||v.mode!=='production-candidate'||v.testOnly!==true||v.externalPayments!==false||v.manufacturingReleased!==false||!Number.isInteger(v.quantity)||v.quantity<1||v.quantity>5||!money(v.total)||v.total<1||!['Credit','ATM'].includes(v.payment)||!Number.isInteger(v.revision)||v.revision<0||v.revision>1000||!['pending','awaiting_confirmation','matched_evidence_candidate','exception','cancelled','expired','late_evidence'].includes(v.paymentState)||!p||!/^cfg-production-[1-9]\d{0,3}$/.test(p.version)||p.currency!=='TWD'||!money(p.unit)||!money(p.subtotal)||!money(p.shipping)||p.subtotal!==p.unit*v.quantity||p.total!==v.total||p.total!==p.subtotal+p.shipping)fail('ledger_unavailable');
  return {id,mode:v.mode,quantity:v.quantity,total:v.total,payment:v.payment,revision:v.revision,paymentState:v.paymentState,pricing:{version:p.version,unit:p.unit,subtotal:p.subtotal,shipping:p.shipping,total:p.total,currency:'TWD'},...flags};
 }
 function binding(actor){
  const x=auth(actor,null,null);if(x.p_role!=='member')fail('forbidden');
  return createHmac('sha256',secret).update('cat-pay-prod-member-v1\0'+x.p_user).digest('hex');
 }
 return Object.freeze({
  session(actor){return {role:'member',binding:binding(actor),...flags};},
  verifyBinding(actor,value){const expected=binding(actor);if(typeof value!=='string'||!/^[a-f0-9]{64}$/.test(value)||!timingSafeEqual(Buffer.from(value,'hex'),Buffer.from(expected,'hex')))fail('request_conflict');},
  async list(actor,body){
   if(!exact(body,[])||actor?.role!=='member'||typeof repo.list!=='function')fail('forbidden');
   const {p_user,p_session}=auth(actor,null,null),v=await repo.list({p_user,p_session});
   if(!Array.isArray(v)||v.length>20||v.some(x=>!uuid(x?.id)))fail('ledger_unavailable');
   return {items:v.map(x=>project(x,x.id)),...flags};
  },
  async claim(actor,body){
   if(actor?.role!=='member'||!exact(body,['id','accessToken'])||!uuid(body.id)||typeof repo.claim!=='function')fail('invalid_fields');
   const {p_user,p_session}=auth(actor,null,null);
   return project(await repo.claim({p_user,p_session,p_id:body.id,p_guest:authorizeGuestHash(body.id,body.accessToken,secret)}),body.id);
  },
  async quote(actor,body){
   if(!exact(body,['paletteVersion','quantity','payment'])||!uuid(body.paletteVersion))fail('invalid_fields');
   const c=await repo.context({...auth(actor,null,null),p_id:null,p_palette:body.paletteVersion}),pin=productionReviewPin(c?.review),p=pin.policy;
   if(c.trustedPalette?.id!==body.paletteVersion||p.maxQuantity>5||!Number.isInteger(body.quantity)||body.quantity<1||body.quantity>p.maxQuantity||!p.paymentMethods.includes(body.payment))fail('invalid_quote');
   const subtotal=p.unitPrice*body.quantity,shipping=p.freeShippingThreshold!==null&&subtotal>=p.freeShippingThreshold?0:p.homeShipping;
   if(!money(subtotal+shipping))fail('invalid_quote');
   return {reviewId:pin.reviewId,policyVersion:'cfg-production-'+pin.policyVersion,paletteVersion:body.paletteVersion,quantity:body.quantity,payment:body.payment,unit:p.unitPrice,subtotal,shipping,total:subtotal+shipping,leadDaysMin:p.leadDaysMin,leadDaysMax:p.leadDaysMax,atmExpiryDays:p.atmExpiryDays,paymentMethods:[...p.paymentMethods],maxQuantity:p.maxQuantity,...flags};
  },
  async create(actor,body){
   if(!exact(body,['reviewId','input'])||!uuid(body.reviewId)||!uuid(body.input?.requestId)||!uuid(body.input?.paletteVersion))fail('invalid_fields');
   const input=body.input,id=input.requestId;
   if(!exact(input.recipient,Object.keys(synthetic))||Object.keys(synthetic).some(k=>input.recipient[k]!==synthetic[k]))fail('synthetic_recipient_required');
   const a=auth(actor,id,input.accessToken),c=await repo.context({...a,p_id:id,p_palette:input.paletteVersion}),pin=productionReviewPin(c?.review);
   if(pin.reviewId!==body.reviewId)fail('production_review_required');
   const o=productionOrderCandidate(input,{review:c.review,trustedPalette:c.trustedPalette,actor,secret});
   const row=c.credentialRow;if(row?.mode!=='production'||row.version!==pin.credentialVersion)fail('credential_pin_mismatch');
   const keyId=row.envelope?.keyId,credential=openPaymentCredentials({mode:'production',version:row.version,keyId,master:masterForKey(keyId),envelope:row.envelope});
   const trade='CP'+createHash('sha256').update('cat-pay-prod-candidate-v1:'+id).digest('hex').slice(0,16).toUpperCase();
   return project(await repo.create({...a,p_id:id,p_review:pin.reviewId,p_policy_hash:o.binding.policyHash,p_input:o.inputHash,p_snapshot:o.snapshot,p_recipient:o.privateRecipient,p_merchant:credential.merchantId,p_trade:trade}),id);
  },
  async detail(actor,body){
   if(!exact(body,actor?.role==='guest'?['id','accessToken']:['id'])||!uuid(body.id))fail('invalid_fields');
   return project(await repo.detail({...auth(actor,body.id,body.accessToken),p_id:body.id}),body.id);
  }
 });
}
