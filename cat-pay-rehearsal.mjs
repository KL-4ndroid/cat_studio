// Rehearsal-only server boundary. Never consumes browser mock state or live credentials.
import {createHash} from 'node:crypto';
import {stageOrder} from './cat-pay-stage-contract.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const fail=code=>{throw Error(code)};
const validId=x=>typeof x==='string'&&UUID.test(x);
export function rehearsalHash(token){
 if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token)||Buffer.from(token,'base64url').toString('base64url')!==token)fail('invalid_token');
 return createHash('sha256').update('cat-pay-rehearsal-v1:'+token).digest('hex');
}
function exact(value,keys){if(!value||Array.isArray(value)||typeof value!=='object'||Object.keys(value).length!==keys.length||keys.some(k=>!Object.hasOwn(value,k)))fail('invalid_fields');}
function receipt(v,id){
 if(!v||v.id!==id||v.mode!=='rehearsal'||v.state?.manufacturingReleased!==false||!Number.isInteger(v.state.revision))fail('rehearsal_unavailable');
 return v;
}
export function makeRehearsalService({repo,mode}){
 if(mode!=='rehearsal'||!repo)fail('rehearsal_only');
 return Object.freeze({
 async create(body,memberToken=null){
  const x=stageOrder(body);
  return receipt(await repo.create({p_id:x.requestId,p_guest:rehearsalHash(body.accessToken),p_member_token:memberToken===null?null:rehearsalHash(memberToken),p_input:x.inputHash,p_snapshot:x.snapshot,p_quantity:x.snapshot.quote.quantity,p_delivery:x.snapshot.delivery,p_total:x.snapshot.quote.total,p_payment:x.snapshot.payment}),x.requestId);
 },
 async detail(id,token){if(!validId(id))fail('not_found');return receipt(await repo.detail({p_id:id,p_hash:rehearsalHash(token)}),id);},
 async list(token,cursor=null){
  if(cursor!==null){exact(cursor,['createdAt','id']);if(!validId(cursor.id)||typeof cursor.createdAt!=='string'||!Number.isFinite(Date.parse(cursor.createdAt)))fail('invalid_cursor');}
  const rows=await repo.list({p_hash:rehearsalHash(token),p_before:cursor?.createdAt??null,p_before_id:cursor?.id??null});
  if(!Array.isArray(rows)||rows.length>20||rows.some(o=>!validId(o.id)||o.state?.manufacturingReleased!==false))fail('rehearsal_unavailable');
  const last=rows.at(-1);return {items:rows,nextCursor:rows.length===20?{createdAt:last.createdAt,id:last.id}:null};
 },
 async apply(id,token,event){
  if(!validId(id))fail('not_found');exact(event,['eventId','expected','kind','amount','reference']);
  if(!validId(event.eventId)||!Number.isInteger(event.expected)||event.expected<0||event.expected>100||typeof event.kind!=='string'||!['atm_issue','paid','failed','expire','cancel','reconcile','refund_request','refund_approve','refund_confirm','review','start','quality','ship'].includes(event.kind)||event.amount!==null&&(!Number.isSafeInteger(event.amount)||event.amount<0||event.amount>1000000)||event.reference!==null&&(typeof event.reference!=='string'||event.reference.length>100))fail('invalid_fields');
  return receipt(await repo.apply({p_id:id,p_hash:rehearsalHash(token),p_event:event.eventId,p_expected:event.expected,p_kind:event.kind,p_amount:event.amount,p_reference:event.reference}),id);
 }
 });
}
export function localRehearsalRepo({url,serviceKey,fetcher=globalThis.fetch}){
 if(url!=='http://127.0.0.1:54321'||typeof serviceKey!=='string'||!serviceKey)fail('local_rehearsal_only');
 const rpc=async(name,body)=>{
  const r=await fetcher(url+'/rest/v1/rpc/cat_pay_rehearsal_'+name,{method:'POST',headers:{apikey:serviceKey,Authorization:'Bearer '+serviceKey,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!r.ok){let error;try{error=await r.json();}catch{}const codes=['not_found','forbidden','request_conflict','event_conflict','stale_revision','invalid_transition','invalid_amount','invalid_reference','invalid_cursor','event_limit'];if(codes.includes(error?.message))fail(error.message);if(error?.code==='23505')fail('provider_reference_conflict');fail('rehearsal_repository_error');}return r.json();
 };
 return Object.freeze({create:x=>rpc('create',x),detail:x=>rpc('detail',x),list:x=>rpc('list',x),apply:x=>rpc('apply',x)});
}
