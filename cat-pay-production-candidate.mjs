// CFG05 production-intended contracts; isolated, not a live payment adapter.
// No outbound requests, HTTP mount, persistence or release in this module.
import {validatePaymentPolicy,openPaymentCredentials} from './cat-pay-config-candidate.mjs';
import {prepareOrderCandidate} from './cat-pay-order-candidate.mjs';
import {comparePaymentEvidence,inspectReturnURL,inspectQueryResponse,queryRequest} from './cat-pay-ecpay-evidence.mjs';
import {canonical,sha256} from './cat-gallery-contract.mjs';
import {parseCallback} from './cat-pay-stage-contract.mjs';
const fail=c=>{throw Error(c)};
const ver=v=>Number.isSafeInteger(v)&&v>=1&&v<=1000;
const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v);
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const exact=(x,ks)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===ks.length&&ks.every(k=>Object.hasOwn(x,k));
// Input must come from a trusted repository, never a client body. A review is
// not an activation decision. Draft edits never silently change a reviewed pin.
export function productionReviewPin(row){
 if(!exact(row,['reviewId','mode','credentialVersion','policyVersion','policy','reviewed'])||!uuid(row.reviewId)||row.mode!=='production'||row.reviewed!==true||!ver(row.credentialVersion)||!ver(row.policyVersion))fail('production_review_required');
 const policy=validatePaymentPolicy(row.policy);
 return Object.freeze({reviewId:row.reviewId,mode:'production',credentialVersion:row.credentialVersion,policyVersion:row.policyVersion,policy,policyHash:sha256(canonical(policy)),acceptNewPayments:false});
}
export function productionOrderCandidate(input,{review,trustedPalette,actor,secret}){
 const pin=productionReviewPin(review),p=pin.policy;
 // Existing material and order contracts are limited to five pairs. Do not
 // silently clamp a policy or accept a quantity the renderer cannot validate.
 if(p.maxQuantity>5)fail('policy_quantity_unsupported');
 if(input?.delivery!=='home'||!Number.isSafeInteger(input.quantity)||input.quantity<1||input.quantity>p.maxQuantity)fail('invalid_quote');
 const version='cfg-production-'+pin.policyVersion;
 const subtotal=p.unitPrice*input.quantity;
 const shipping=p.freeShippingThreshold!==null&&subtotal>=p.freeShippingThreshold?0:p.homeShipping;
 const order=prepareOrderCandidate(input,{policy:{mode:'candidate',approved:true,version,unit:p.unitPrice,home:shipping,manual:0,maxQuantity:p.maxQuantity,delivery:['home'],payments:p.paymentMethods},trustedPalette,actor,secret});
 const binding={mode:'production',reviewId:pin.reviewId,credentialVersion:pin.credentialVersion,policyVersion:pin.policyVersion,policyHash:pin.policyHash,atmExpiryDays:p.atmExpiryDays,leadDaysMin:p.leadDaysMin,leadDaysMax:p.leadDaysMax};
 return {...order,mode:'production-candidate',binding,inputHash:sha256(canonical({snapshot:order.snapshot,privateRecipient:order.privateRecipient,binding})),manufacturingReleased:false,acceptNewPayments:false};
}
// Called only on an already persisted attempt from a trusted repository.
// Historical version is required; never fall back to the current profile.
export function pinnedProductionCredentials(attempt,row,masterForKey){
 if(attempt?.mode!=='production'||!ver(attempt.credentialVersion)||!ver(attempt.policyVersion)||!uuid(attempt.reviewId)||!hash(attempt.policyHash)||!exact(row,['mode','version','envelope'])||row.mode!==attempt.mode||row.version!==attempt.credentialVersion||typeof masterForKey!=='function')fail('credential_pin_mismatch');
 const keyId=row.envelope?.keyId;
 if(typeof keyId!=='string'||!/^[A-Za-z0-9_-]{1,32}$/.test(keyId))fail('credential_pin_mismatch');
 const credentials=openPaymentCredentials({mode:'production',version:row.version,keyId,master:masterForKey(keyId),envelope:row.envelope});
 if(credentials.merchantId!==attempt.merchantId)fail('credential_pin_mismatch');
 return {...credentials,mode:'production',liveEnabled:false};
}
function context(attempt,row,masterForKey){
 if(!uuid(attempt?.orderId)||!uuid(attempt?.reviewId)||!ver(attempt.credentialVersion)||!ver(attempt.policyVersion)||!hash(attempt.policyHash)||attempt.manufacturingReleased!==false||attempt.mode!=='production')fail('invalid_attempt');
 return pinnedProductionCredentials(attempt,row,masterForKey);
}
// Signed evidence is verified even when new checkout is stopped. Query transport
// must be injected by a trusted server later; never trust a browser query body.
export function productionQueryCandidate(attempt,row,masterForKey,unixSeconds){
 const c=context(attempt,row,masterForKey);
 return queryRequest(attempt,c,unixSeconds);
}
// QueryTradeInfo may omit SimulatePaid. If present, never classify simulated
// or unknown values as proof of payment, even with a valid signature.
function productionQueryEvidence(raw,attempt,c){
 const e=inspectQueryResponse(raw,attempt,c),f=parseCallback(raw);
 if(f.SimulatePaid===undefined||f.SimulatePaid==='0')return e;
 if(f.SimulatePaid==='1')return Object.freeze({...e,classification:'simulation_ignored'});
 fail('invalid_fields');
}
export function productionEvidenceCandidate({attempt,credentialRow,masterForKey,noticeRaw,queryRaw}){
 const c=context(attempt,credentialRow,masterForKey);
 const result=comparePaymentEvidence(noticeRaw,queryRaw,attempt,c);
 const n=result.notification,q=productionQueryEvidence(queryRaw,attempt,c);
 return Object.freeze({orderId:attempt.orderId,reviewId:attempt.reviewId,credentialVersion:attempt.credentialVersion,policyVersion:attempt.policyVersion,policyHash:attempt.policyHash,merchantTradeNo:attempt.tradeNo,classification:q.classification==='simulation_ignored'?'hold':result.classification,notification:n,query:q,canPersistPayment:false,manufacturingReleased:false});
}
// Evidence receipts may be persisted diagnostically by a future locked DB
// transaction, but never constitute an authorization, settlement or work release.
export function productionEvidenceReceipt({attempt,credentialRow,masterForKey,source,raw}){
 const c=context(attempt,credentialRow,masterForKey);
 if(!['return_url','query_response'].includes(source))fail('invalid_source');
 const e=source==='return_url'?inspectReturnURL(raw,attempt,c):productionQueryEvidence(raw,attempt,c);
 return Object.freeze({orderId:attempt.orderId,credentialVersion:attempt.credentialVersion,policyVersion:attempt.policyVersion,reviewId:attempt.reviewId,policyHash:attempt.policyHash,source:e.source,digest:e.digest,classification:e.classification,merchantTradeNo:e.merchantTradeNo,amount:e.amount,method:e.method,providerTradeNo:e.providerTradeNo,paymentType:e.paymentType,paymentDate:e.paymentDate,canPersistPayment:false,manufacturingReleased:false});
}
export function assertProductionActivationDeferred(){fail('production_activation_deferred');}
