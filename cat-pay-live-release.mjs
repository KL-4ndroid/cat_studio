// CFG06-B1 independent release evidence. No signing key, default env switch,
// proof generation or live activation route. Only public-key verification.
import {createPublicKey,verify} from 'node:crypto';
import {canonical,sha256} from './cat-gallery-contract.mjs';
import {validatePaymentPolicy} from './cat-pay-config-candidate.mjs';
const fail=c=>{throw Error(c)};
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(v);
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const version=v=>Number.isInteger(v)&&v>=1&&v<=1000;
const rev=v=>Number.isInteger(v)&&v>=0&&v<=1000000;
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const fields=['scope','approvalId','commit','origin','credentialVersion','policyVersion','policyHash','commercialHash','privacyHash','retentionDays','issuedAt','expiresAt','evidence'];
const evidence=['officialStage','backup','recovery','merchantEligibility','security','runtime','independentOwnerApproval'];
function project(v){
 if(!v||!rev(v.revision)||!['paused','prepared','armed','stale'].includes(v.state)||v.acceptNewPayments!==(v.state==='armed')||v.manufacturingReleased!==false||(v.revision===0?(v.state!=='paused'||v.approvalId!==null||v.expiresAt!==null||v.attestationHash!==null):(!uuid(v.approvalId)||!Number.isFinite(Date.parse(v.expiresAt))||v.state!=='paused'&&!hash(v.attestationHash))))fail('release_unavailable');
 return {revision:v.revision,state:v.state,approvalId:v.approvalId,expiresAt:v.expiresAt,attestationHash:v.attestationHash,acceptNewPayments:v.acceptNewPayments,manufacturingReleased:false};
}
export function makeLiveRelease({repo,verificationKey=null,commit,origin,now=()=>Date.now()}={}){
 if(!repo||typeof repo.release_context!=='function'||typeof repo.release_apply!=='function'||typeof origin!=='string'||new URL(origin).protocol!=='https:'||new URL(origin).origin!==origin||!/^[0-9a-f]{40}$/.test(commit||''))fail('configuration_unavailable');
 let key=null;if(verificationKey){key=verificationKey.type==='public'?verificationKey:createPublicKey(verificationKey);if(key.asymmetricKeyType!=='ed25519')fail('configuration_unavailable');}
 function owner(a){if(a?.role!=='owner'||!uuid(a.userId)||!uuid(a.sessionId))fail('forbidden');return {p_user:a.userId,p_session:a.sessionId};}
 function proof(b,c){
  if(!key||!exact(b,['manifest','signature']))fail('readiness_required');
  const m=b.manifest;
  if(!exact(m,fields)||m.scope!=='production'||!uuid(m.approvalId)||m.commit!==commit||m.origin!==origin||!version(m.credentialVersion)||!version(m.policyVersion)||!hash(m.policyHash)||!hash(m.commercialHash)||!hash(m.privacyHash)||!Number.isInteger(m.retentionDays)||m.retentionDays<1||m.retentionDays>3650||!exact(m.evidence,evidence)||evidence.some(k=>!hash(m.evidence[k])))fail('readiness_required');
  const issued=Date.parse(m.issuedAt),expires=Date.parse(m.expiresAt),t=now();
  if(!Number.isFinite(issued)||!Number.isFinite(expires)||new Date(issued).toISOString()!==m.issuedAt||new Date(expires).toISOString()!==m.expiresAt||issued>t+5000||issued<t-1800000||expires<=t||expires-issued>1800000||expires>t+1800000)fail('readiness_required');
  if(m.credentialVersion!==c.credentialVersion||m.policyVersion!==c.policyVersion||m.policyHash!==sha256(canonical(validatePaymentPolicy(c.policy))))fail('readiness_required');
  if(typeof b.signature!=='string'||!/^[A-Za-z0-9_-]{86}$/.test(b.signature))fail('readiness_required');
  const sig=Buffer.from(b.signature,'base64url'),body=canonical(m);
  if(sig.length!==64||sig.toString('base64url')!==b.signature||!verify(null,Buffer.from(body),key,sig))fail('readiness_required');
  return {manifest:m,digest:sha256(body)};
 }
 return Object.freeze({
  verifyRuntime(c){
   const g=project(c?.gate);
   if(g.state!=='armed'||!c.attestation)fail('checkout_disabled');
   const {signature,...manifest}=c.attestation;
   let p;try{p=proof({manifest,signature},c);}catch{fail('checkout_disabled');}
   if(p.digest!==g.attestationHash||manifest.approvalId!==g.approvalId||Date.parse(manifest.expiresAt)!==Date.parse(g.expiresAt))fail('checkout_disabled');
   return {p_runtime_hash:p.digest,p_runtime_revision:g.revision};
  },
  async read(actor){return project((await repo.release_context(owner(actor))).gate);},
  async apply(actor,b){
   const a=owner(actor);
   if(!exact(b,['eventId','expected','kind','attestation','confirmation'])||!uuid(b.eventId)||!rev(b.expected)||!['prepare','arm','pause'].includes(b.kind))fail('invalid_fields');
   if(b.kind==='pause'){if(b.attestation!==null||b.confirmation!=='PAUSE')fail('invalid_fields');return project(await repo.release_apply({...a,p_event:b.eventId,p_expected:b.expected,p_kind:'pause',p_proof:null,p_hash:null}));}
   if(b.confirmation!==(b.kind==='prepare'?'REVIEW':'ENABLE_PRODUCTION_PAYMENTS'))fail('readiness_required');
   const c=await repo.release_context(a),p=proof(b.attestation,c);
   return project(await repo.release_apply({...a,p_event:b.eventId,p_expected:b.expected,p_kind:b.kind,p_proof:{...p.manifest,signature:b.attestation.signature},p_hash:p.digest}));
  }
 });
}
