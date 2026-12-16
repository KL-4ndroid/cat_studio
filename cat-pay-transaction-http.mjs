// Explicit loopback-only candidate boundary, no provider or real payment endpoint.
import {verifiedAccountIdentity} from './cat-account-auth.mjs';
import {BODY_LIMIT} from './cat-pay-stage-contract.mjs';
const fail=code=>{throw Error(code)};
const codes={invalid_fields:400,invalid_credential:400,invalid_cursor:400,invalid_design:400,invalid_spec:400,invalid_quote:400,synthetic_recipient_required:400,unauthorized:401,forbidden:403,not_found:404,method_not_allowed:405,policy_unavailable:409,palette_mismatch:409,palette_unavailable:409,geometry_mismatch:409,request_conflict:409,event_conflict:409,stale_revision:409,already_claimed:409,invalid_transition:409,review_conflict:409,transaction_reference_conflict:409,event_limit:409,body_too_large:413,rate_limited:429};
function exact(o,keys){if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).length!==keys.length||keys.some(k=>!Object.hasOwn(o,k)))fail('invalid_fields');}
function send(res,status,value){res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(value));}
async function read(req,limit){
 if(String(req.headers['content-type']||'').split(';')[0].trim()!=='application/json')fail('invalid_fields');
 const n=req.headers['content-length'];if(n!==undefined&&(!/^\d+$/.test(n)||Number(n)>limit))fail('body_too_large');
 const parts=[];let size=0;for await(const part of req){const b=Buffer.from(part);size+=b.length;if(size>limit)fail('body_too_large');parts.push(b);}
 try{return JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{fail('invalid_fields');}
}
export function localCandidateIdentity({url,anon,serviceKey,fetcher=globalThis.fetch}){
 if(url!=='http://127.0.0.1:54321'||!anon||!serviceKey)fail('local_candidate_only');
 return async(req,role)=>{
  const header=req.headers.authorization;
  if(role==='guest'){if(header!==undefined)fail('forbidden');return {role:'guest'};}
  if(!['member','owner'].includes(role)||typeof header!=='string'||!header.startsWith('Bearer '))fail('unauthorized');
  const identity=await verifiedAccountIdentity({url,anon,accessToken:header.slice(7),allowLoopback:true,fetcher,checkSession:async({userId,sessionId})=>{
   const r=await fetcher(url+'/rest/v1/rpc/cat_account_session_active',{method:'POST',headers:{apikey:serviceKey,Authorization:'Bearer '+serviceKey,'Content-Type':'application/json'},body:JSON.stringify({p_actor:userId,p_session:sessionId}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
   if(!r.ok)fail('transaction_unavailable');return r.json();
  }});
  // Owner role and membership are independently rechecked in the transaction RPC.
  return {role,userId:identity.userId,sessionId:identity.sessionId};
 };
}
export function makeTransactionHttp({service,identity,origin,now=Date.now}){
 const u=new URL(origin);if(u.origin!==origin||u.protocol!=='http:'||u.hostname!=='127.0.0.1'||!u.port)fail('local_candidate_only');
 let start=now(),count=0;
 return async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store, max-age=0');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex, nofollow');
  try{
   if(req.method!=='POST')fail('method_not_allowed');
   const p=new URL(req.url,origin),op=p.searchParams.get('op'),role=p.pathname.split('/').at(-1);
   if(!['guest','member','owner'].includes(role)||p.pathname!=='/api/pay-tx/'+role||p.searchParams.size!==1||!['create','detail','list','apply','summary','packet','queue'].includes(op))fail('not_found');
   if(req.headers.host!==u.host||req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site')fail('forbidden');
   if(now()-start>=60000){start=now();count=0;}if(++count>180)fail('rate_limited');
   const actor=await identity(req,role),b=await read(req,op==='create'?BODY_LIMIT:8192);
   if(op==='create'){if(role==='owner')fail('forbidden');if(role==='member'&&req.headers['x-cat-expected-member']!==actor.userId)fail('request_conflict');return send(res,200,await service.create(b,actor));}
   if(op==='list'){exact(b,['cursor']);return send(res,200,await service.list(actor,b.cursor));}
   if(op==='queue'){exact(b,['filter','cursor']);return send(res,200,await service.ownerQueue(actor,b.filter,b.cursor));}
   if(op==='summary'){exact(b,[]);return send(res,200,await service.ownerSummary(actor));}
   if(op==='packet'){exact(b,['id']);if(role!=='owner')fail('forbidden');return send(res,200,await service.workPacket(b.id,actor));}
   if(op==='detail'){exact(b,role==='guest'?['id','accessToken']:['id']);return send(res,200,await service.detail(b.id,actor,b.accessToken??null));}
   const needsToken=role==='guest'||role==='member'&&b?.event?.kind==='claim';
   exact(b,needsToken?['id','event','accessToken']:['id','event']);
   return send(res,200,await service.apply(b.id,actor,b.event,b.accessToken??null));
  }catch(e){const code=e?.code||e?.message,status=codes[code]||503;return send(res,status,{error:status===503?'transaction_unavailable':code});}
 };
}
