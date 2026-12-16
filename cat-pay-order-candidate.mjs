// Future authoritative order contract. Pure functions, not a hosted handler.
// No activation, real provider requests, database mutation or mock import.
import {createHmac} from 'node:crypto';
import {canonical,sha256} from './cat-gallery-contract.mjs';
import {materialManifest} from './cat-pay-material.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH=/^[0-9a-f]{64}$/;
const fail=code=>{throw Error(code)};
const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000;
const text=(x,max)=>typeof x==='string'&&x.length<=max&&!/[\u0000-\u001f\u007f]/u.test(x)&&x.trim()===x;
function exact(x,keys){if(!x||typeof x!=='object'||Array.isArray(x)||Object.keys(x).length!==keys.length||keys.some(k=>!Object.hasOwn(x,k)))fail('invalid_fields');}
function capability(id,token,secret){
 if(!UUID.test(id||'')||typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token)||Buffer.from(token,'base64url').toString('base64url')!==token||!Buffer.isBuffer(secret)||secret.length<32)fail('invalid_credential');
 return createHmac('sha256',secret).update('cat-pay-order-v1\0'+id+'\0'+token).digest('hex');
}
export function prepareOrderCandidate(input,{policy,trustedPalette,actor,secret}){
 exact(input,['requestId','accessToken','design','render','hardware','quantity','delivery','payment','paletteVersion','recipient','confirmed','policyVersion']);
 if(!UUID.test(input.requestId||'')||input.confirmed!==true)fail('invalid_fields');
 // This is a contract for an isolated candidate only. Never honor a client-provided policy.
 if(policy?.mode!=='candidate'||policy.approved!==true||typeof policy.version!=='string'||!policy.version||input.policyVersion!==policy.version||!money(policy.unit)||policy.unit===0||!Number.isInteger(policy.maxQuantity)||policy.maxQuantity<1||policy.maxQuantity>5||!money(policy.home)||!money(policy.manual)||!Array.isArray(policy.delivery)||!Array.isArray(policy.payments))fail('policy_unavailable');
 if(!['home','manual'].includes(input.delivery)||!policy.delivery.includes(input.delivery)||!['Credit','ATM'].includes(input.payment)||!policy.payments.includes(input.payment)||!Number.isInteger(input.quantity)||input.quantity<1||input.quantity>policy.maxQuantity)fail('invalid_quote');
 if(!actor||!['guest','member'].includes(actor.role)||actor.role==='member'&&(!UUID.test(actor.userId||'')||!UUID.test(actor.sessionId||'')))fail('unauthorized');
 // Customer info is accepted only in this pure contract. No caller stores real data yet.
 exact(input.recipient,['name','phone','email','address']);
 const r=input.recipient;
 if(!text(r.name,40)||!r.name||typeof r.phone!=='string'||!/^09[0-9]{8}$/.test(r.phone)||!text(r.email,120)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)||!text(r.address,150)||input.delivery==='home'&&!r.address||input.delivery==='manual'&&r.address!=='')fail('invalid_recipient');
 const trusted=materialManifest(input,trustedPalette);
 const design=JSON.parse(canonical(input.design)),render={...input.render},shipping=policy[input.delivery],subtotal=policy.unit*input.quantity,total=subtotal+shipping;
 if(!money(total)||total===0)fail('invalid_quote');
 const snapshot={design,designHash:trusted.manifest.designHash,render,hardware:input.hardware,quantity:input.quantity,delivery:input.delivery,payment:input.payment,pricing:{version:policy.version,unit:policy.unit,subtotal,shipping,total,currency:'TWD'},materials:trusted.manifest,manifestHash:trusted.manifestHash};
 const privateRecipient={...r};
 return {mode:'candidate',requestId:input.requestId,memberId:actor.role==='member'?actor.userId:null,guestHash:capability(input.requestId,input.accessToken,secret),inputHash:sha256(canonical({snapshot,privateRecipient})),snapshot,privateRecipient,manufacturingReleased:false};
}
export function candidateCustomerProjection(order){
 if(order?.mode!=='candidate'||order.manufacturingReleased!==false||!UUID.test(order.requestId||'')||!HASH.test(order.inputHash||''))fail('invalid_order');
 // Caller must verify owner/guest capability in transaction before projecting.
 const s=order.snapshot;
 return {mode:'candidate',id:order.requestId,designHash:s.designHash,hardware:s.hardware,quantity:s.quantity,delivery:s.delivery,payment:s.payment,render:{...s.render},pricing:{...s.pricing},manufacturingReleased:false};
}
export function authorizeGuestHash(id,token,secret){return capability(id,token,secret);}
