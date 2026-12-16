// Hosted QA only. Real checkout remains hard-off at /api/checkout.
import {createHmac,timingSafeEqual} from 'node:crypto';
import {verifiedAccountIdentity,requireAccountOrigin} from './cat-account-auth.mjs';
import {makeOrderIdentityBridge} from './cat-pay-order-identity.mjs';
import {hostedContext} from './cat-pay-hosted-boundary.mjs';
import {makeTransactionCandidate} from './cat-pay-transaction-service.mjs';
import {previewWorkPacket} from './cat-pay-work-packet.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const HEX=/^[a-f0-9]{64}$/;
const POLICY='hosted-test-v1', BODY_LIMIT=958192;
const fail=code=>{throw Error(code)};
const status={forbidden:403,unauthorized:401,not_found:404,invalid_fields:400,invalid_design:400,invalid_palette:400,invalid_spec:400,invalid_credential:400,invalid_cursor:400,invalid_quote:400,synthetic_recipient_required:400,design_too_large:413,body_too_large:413,policy_unavailable:409,palette_mismatch:409,geometry_mismatch:409,palette_unavailable:409,pigment_unavailable:409,request_conflict:409,test_order_limit:429,transaction_reference_conflict:409,rate_limited:429};
const exact=(v,keys)=>{if(!v||typeof v!=='object'||Array.isArray(v)||![Object.prototype,null].includes(Object.getPrototypeOf(v))||Object.keys(v).length!==keys.length||keys.some(k=>!Object.hasOwn(v,k)))fail('invalid_fields');};
function body(req,max){
 if(typeof req.headers?.['content-type']!=='string'||!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']))fail('invalid_fields');
 let b=req.body;
 if(typeof b==='string'){if(Buffer.byteLength(b)>max)fail('body_too_large');try{b=JSON.parse(b)}catch{fail('invalid_fields')}}
 if(!b||typeof b!=='object'||Array.isArray(b)||Buffer.byteLength(JSON.stringify(b))>max)fail('body_too_large');
 return b;
}
function config(env){
 if(env.CAT_PAY_HOSTED_TEST_ENABLED!=='1'||env.VERCEL_ENV!=='production'||env.CAT_ACCOUNT_ENABLED!=='1')fail('not_found');
 const url=env.SUPABASE_URL?.replace(/\/$/,''),anon=env.SUPABASE_ANON_KEY,service=env.SUPABASE_SERVICE_ROLE_KEY,origin=env.CAT_ACCOUNT_ORIGIN;
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url||'')||typeof anon!=='string'||!anon||typeof service!=='string'||service.length<32||service===anon||typeof origin!=='string')fail('transaction_unavailable');
 const u=new URL(origin);
 if(u.protocol!=='https:'||u.origin!==origin||u.username||u.password)fail('transaction_unavailable');
 return {url,anon,service,origin,host:u.host};
}
const publicPolicy=p=>{
 if(p?.version!==POLICY||p.mode!=='candidate'||p.approved!==true||!Number.isInteger(p.unit)||p.unit!==800||p.home!==80||p.manual!==0||p.maxQuantity!==5||JSON.stringify(p.delivery)!=='["home","manual"]'||JSON.stringify(p.payments)!=='["Credit","ATM"]')fail('policy_unavailable');
 return {version:POLICY,unit:p.unit,home:p.home,manual:p.manual,maxQuantity:p.maxQuantity,delivery:[...p.delivery],payments:[...p.payments]};
};
const safeState=s=>s?.revision===0&&s.paymentState==='pending'&&s.workState==='unreviewed'&&s.reconcileState==='unverified'&&s.refundState==='none'&&s.received===0&&s.refunded===0&&s.workAuthorization==='none'&&s.manufacturingReleased===false;
const checkReceipt=v=>{if(v?.testOnly!==true||v.mode!=='candidate'||!UUID.test(v.id||'')||!safeState(v.state)||v.atm!==null||!Array.isArray(v.history)||v.history.length!==0)fail('transaction_unavailable');return v;};
export function makeHostedTestHandler({env=process.env,fetcher=globalThis.fetch}={}){
 return async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store, max-age=0');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex, nofollow');
  try{
   const c=config(env);
   if(req.method!=='POST'||Object.keys(req.query||{}).length!==1||!['session','quote','create','member-list','member-detail','owner-list','owner-detail','owner-session'].includes(req.query?.action))fail('not_found');
   requireAccountOrigin(req,c.origin);
   if(req.headers.host!==c.host)fail('forbidden');
   const op=req.query.action,b=body(req,op==='create'?BODY_LIMIT:8192);
   const call=async(path,payload,method='POST')=>{
    let r;try{r=await fetcher(c.url+path,{method,headers:{apikey:c.service,Authorization:'Bearer '+c.service,Accept:'application/json',...(method==='POST'?{'Content-Type':'application/json'}:{})},...(method==='POST'?{body:JSON.stringify(payload)}:{}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)})}catch{fail('transaction_unavailable')}
    let v;try{v=await r.json()}catch{fail('transaction_unavailable')}
    if(!r.ok){if(r.status===429)fail('rate_limited');if(Object.hasOwn(status,v?.message))fail(v.message);if(v?.code==='23505')fail('transaction_reference_conflict');fail('transaction_unavailable')}
    return v;
   };
   const checkSession=({userId,sessionId})=>call('/rest/v1/rpc/cat_account_session_active',{p_actor:userId,p_session:sessionId});
   const owner=op.startsWith('owner-');
   let actor;
   if(owner){
    // Studio has no direct SELECT on studio_members; the service-only RPC
    // atomically checks active owner, session, and the test allowlist instead.
    const h=req.headers.authorization;
    if(typeof h!=='string'||!h.startsWith('Bearer '))fail('unauthorized');
    const v=await verifiedAccountIdentity({url:c.url,anon:c.anon,accessToken:h.slice(7),fetcher,checkSession});
    actor={role:'owner',...v};
   }else{
    if(req.headers.authorization!==undefined)fail('forbidden');
    const bridge=makeOrderIdentityBridge({url:c.url,anon:c.anon,origin:c.origin,fetcher,checkSession});
    actor=await bridge.customer(req);
    const context=req.headers['x-cat-account-context'];
    if(typeof context!=='string'||!HEX.test(context)||!timingSafeEqual(Buffer.from(context,'hex'),Buffer.from(hostedContext(c.service,actor),'hex')))fail('request_conflict');
   }
   const a={p_role:actor.role,p_user:actor.userId,p_session:actor.sessionId};
   const rpc=(name,v)=>call('/rest/v1/rpc/cat_pay_test_'+name,v);
   const repo=Object.freeze({
    quoteContext:async v=>{const q=await rpc('quote_context',{...a,...v});publicPolicy(q?.policy);return q;},
    create:v=>rpc('create',v),detail:v=>rpc('detail',v),list:v=>rpc('list',v)
   });
   // Separate HMAC domain, no browser or provider secret. Stable across requests.
   const secret=createHmac('sha256',c.service).update('cat-pay-hosted-test-secret-v1').digest();
   const binding=createHmac('sha256',secret).update('cat-pay-test-member-v1\0'+actor.userId).digest('hex');
   const service=makeTransactionCandidate({mode:'candidate',repo,secret});
   const list=async cursor=>{
    const v=await service.list(actor,cursor);
    if(v.items.some(o=>o.testOnly!==true||!safeState(o.state)))fail('transaction_unavailable');
    return v;
   };
   if(op==='session'||op==='owner-session'){
    exact(b,[]);await list(null);
    return res.status(200).json({testOnly:true,role:actor.role,...(!owner?{binding}:{}),externalPayments:false,manufacturingReleased:false});
   }
   if(op==='quote'){
    exact(b,['paletteVersion']);if(!UUID.test(b.paletteVersion||''))fail('invalid_fields');
    const q=await repo.quoteContext({p_policy:POLICY,p_palette:b.paletteVersion});
    const v=await call('/rest/v1/studio_config?singleton=eq.true&select=active_version',null,'GET');
    if(!Array.isArray(v)||v.length!==1||v[0].active_version!==b.paletteVersion)fail('palette_mismatch');
    return res.status(200).json({testOnly:true,paletteVersion:b.paletteVersion,policy:publicPolicy(q.policy),binding,externalPayments:false,manufacturingReleased:false});
   }
   if(op==='create'){
    if(b.policyVersion!==POLICY)fail('policy_unavailable');
    if(req.headers['x-cat-test-binding']!==binding)fail('request_conflict');
    // No body role, price, or personal recipient substitutions are accepted.
    return res.status(200).json(checkReceipt(await service.create(b,actor)));
   }
   if(op.endsWith('-list')){exact(b,['cursor']);return res.status(200).json(await list(b.cursor));}
   exact(b,['id']);const v=checkReceipt(await service.detail(b.id,actor));
   if(owner){
    const packet=previewWorkPacket({mode:'candidate',requestId:v.id,manufacturingReleased:false,snapshot:{design:v.design,designHash:v.designHash,manifestHash:v.manifestHash,hardware:v.hardware,quantity:v.quantity,render:v.render,materials:v.materials}},{designHash:v.designHash,manifestHash:v.manifestHash});
    return res.status(200).json({...v,workPreview:packet});
   }
   return res.status(200).json(v);
  }catch(e){const code=e?.code||e?.message;return res.status(Object.hasOwn(status,code)?status[code]:503).json({error:Object.hasOwn(status,code)?code:'transaction_unavailable'});}
 };
}
