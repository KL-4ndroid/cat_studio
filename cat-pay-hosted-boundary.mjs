// Hosted integration boundary: deployable discovery only. No hosted transaction repository is installed.
// Injectable read contract is for isolated acceptance, not a live route.
import {createHmac,timingSafeEqual} from 'node:crypto';
import {requireAccountOrigin} from './cat-account-auth.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const HEX=/^[a-f0-9]{64}$/;
const fail=code=>{throw Error(code)};
const statuses={unauthorized:401,forbidden:403,not_found:404,request_conflict:409,invalid_fields:400,method_not_allowed:405};
export function hostedCapabilities(){return {version:1,enabled:false,memberOrders:false,guestOrders:false,studioOrders:false,checkout:false,externalPayments:false,manufacturingReleased:false,reason:'acceptance_and_activation_deferred'};}
export function hostedContext(serviceSecret,actor){
 if(typeof serviceSecret!=='string'||serviceSecret.length<32||!UUID.test(actor?.userId||'')||!UUID.test(actor?.sessionId||''))fail('unauthorized');
 // Match the existing ACC context contract, without copying tokens into the browser.
 return createHmac('sha256',serviceSecret).update('cat-account-context-v1\0'+actor.userId+'\0'+actor.sessionId).digest('hex');
}
function matchContext(req,secret,actor){
 const supplied=req.headers?.['x-cat-account-context'];
 if(typeof supplied!=='string'||!HEX.test(supplied)||!timingSafeEqual(Buffer.from(supplied,'hex'),Buffer.from(hostedContext(secret,actor),'hex')))fail('request_conflict');
}
function exact(b,keys){if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).length!==keys.length||keys.some(k=>!Object.hasOwn(b,k)))fail('invalid_fields');}
function body(req){if(!/^application\/json(?:\s*;|$)/i.test(req.headers?.['content-type']||''))fail('invalid_fields');let b=req.body;if(typeof b==='string'){if(Buffer.byteLength(b)>8192)fail('invalid_fields');try{b=JSON.parse(b)}catch{fail('invalid_fields')}}if(!b||Buffer.byteLength(JSON.stringify(b))>8192)fail('invalid_fields');return b;}
function headers(res){res.setHeader('Cache-Control','private, no-store, max-age=0');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex, nofollow');}
function reply(res,n,v){return res.status(n).json(v);}
const money=v=>Number.isSafeInteger(v)&&v>=0&&v<=1000000;
const payStates=['pending','failed','cancelled','expired','paid','late_paid','refunded'];
const workStates=['unreviewed','reviewed','making','checked','shipped','held'];
function project(o){
 // Only accepts the independent future hosted namespace. Synthetic/candidate rows fail closed.
 if(o?.mode!=='hosted-read-candidate'||!UUID.test(o.id||'')||!money(o.total)||!Number.isInteger(o.quantity)||o.quantity<1||o.quantity>5||!['Credit','ATM'].includes(o.payment)||!payStates.includes(o.state?.paymentState)||!workStates.includes(o.state?.workState)||typeof o.createdAt!=='string'||!Number.isFinite(Date.parse(o.createdAt)))fail('order_unavailable');
 return {id:o.id,createdAt:o.createdAt,total:o.total,quantity:o.quantity,payment:o.payment,state:{paymentState:o.state.paymentState,workState:o.state.workState},manufacturingReleased:false};
}
export function makeHostedReadCandidate({identity,readService,origin,serviceSecret}){
 if(readService?.mode!=='hosted-read-candidate'||typeof readService.listOwned!=='function'||typeof readService.detailOwned!=='function'||typeof readService.ownerQueue!=='function'||typeof readService.ownerSummary!=='function')fail('hosted_repository_missing');
 return async(req,res)=>{
  headers(res);
  try{
   if(req.method!=='POST')fail('method_not_allowed');
   requireAccountOrigin(req,origin);
   const op=req.query?.action;
   if(!['member-list','member-detail','owner-queue','owner-summary'].includes(op))fail('not_found');
   const b=body(req),owner=op.startsWith('owner-');
   const actor=owner?await identity.owner(req):await identity.customer(req);
   if(actor.role!==(owner?'owner':'member'))fail('forbidden');
   if(!owner)matchContext(req,serviceSecret,actor);
   if(op==='member-detail'){exact(b,['id']);if(!UUID.test(b.id||''))fail('not_found');const v=await readService.detailOwned(actor,b.id);if(v?.id!==b.id)fail('not_found');return reply(res,200,project(v));}
   if(op==='owner-summary'){exact(b,[]);const v=await readService.ownerSummary(actor);if(v?.mode!=='hosted-read-candidate')fail('order_unavailable');const result={};for(const key of ['awaitingPayment','awaitingReview','making','shipped','awaitingReconcile','awaitingRefund','exceptions']){if(!Number.isSafeInteger(v[key])||v[key]<0)fail('order_unavailable');result[key]=v[key];}return reply(res,200,{...result,manufacturingReleased:false});}
   exact(b,owner?['cursor','filter']:['cursor']);
   if(b.cursor!==null){exact(b.cursor,['id','createdAt']);if(!UUID.test(b.cursor.id||'')||typeof b.cursor.createdAt!=='string'||!Number.isFinite(Date.parse(b.cursor.createdAt)))fail('invalid_fields');}
   if(owner&&!['all','awaitingPayment','awaitingReview','making','shipped','reconcile','refunds','exceptions'].includes(b.filter))fail('invalid_fields');
   // The injected authority must check session, ownership/active owner in its DB query.
   const rows=owner?await readService.ownerQueue(actor,b.filter,b.cursor):await readService.listOwned(actor,b.cursor);
   if(!Array.isArray(rows)||rows.length>20)fail('order_unavailable');
   const items=rows.map(project),last=items.at(-1);
   return reply(res,200,{items,nextCursor:items.length===20?{id:last.id,createdAt:last.createdAt}:null});
  }catch(e){const code=e?.code||e?.message;return reply(res,statuses[code]||503,{error:statuses[code]?code:'order_unavailable'});}
 };
}
// This is the only deployed entrypoint. Environment variables cannot activate it.
export function disabledHostedHandler(req,res){
 headers(res);
 if(req.method==='GET'&&req.query?.action==='capabilities')return reply(res,200,hostedCapabilities());
 return reply(res,404,{error:'checkout_disabled'});
}
