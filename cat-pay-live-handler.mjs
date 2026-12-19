// Real HTTP boundary, intentionally unmounted. No dispatch action exposed.
// Runtime mounting and independent activation belong to CFG06 batch B.
import {createHmac,timingSafeEqual} from 'node:crypto';
import {requireAccountOrigin,verifiedAccountIdentity} from './cat-account-auth.mjs';
const fail=c=>{throw Error(c)};
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const actions={quote:'quote',create:'create',detail:'detail',form:'form',refund:'refund',atm:'atmAccount',recipient:'recipient',purge:'purgeRecipient',query:'query',list:'list',claim:'claim',order:'ownerOrder',review:'reviewWork'};
const status={forbidden:403,unauthorized:401,not_found:404,invalid_fields:400,invalid_quote:400,account_unavailable:503,release_unavailable:503,invalid_recipient:400,invalid_callback:400,evidence_mismatch:400,invalid_evidence:400,request_conflict:409,checkout_disabled:503,policy_unavailable:409,palette_mismatch:409,form_already_reserved:409,refund_unavailable:409,query_limit:429,query_already_reserved:409,query_unavailable:503,rate_limited:429,cfg_reauthentication_required:403,cfg_forbidden:403,revision_conflict:409,review_conflict:409,readiness_required:409,pause_required:409,release_limit:429};
export function makeLiveIdentity({url,anon,fetcher,checkSession,checkOwner,now=()=>Math.floor(Date.now()/1000),allowLoopback=false}={}){
 if(typeof fetcher!=='function'||typeof checkSession!=='function'||typeof checkOwner!=='function')fail('configuration_unavailable');
 return async(token,role,fresh=false)=>{
  const a=await verifiedAccountIdentity({url,anon,accessToken:token,fetcher,checkSession,allowLoopback});
  if(role==='owner'&&await checkOwner(a)!==true)fail('forbidden');
  if(fresh){let c;try{c=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8'))}catch{fail('unauthorized')}if(!Array.isArray(c.amr)||!c.amr.some(x=>x?.method==='password'&&Number.isFinite(x.timestamp)&&x.timestamp>=now()-300&&x.timestamp<=now()+5))fail('cfg_reauthentication_required');}
  return Object.freeze({...a,role});
 };
}
export function makeLivePaymentHandler({origin,core,identity,bindingSecret,release=null,allowForm=false,requestIdentity=null}={}){
 const u=new URL(origin);if(u.protocol!=='https:'||u.origin!==origin||!core||typeof identity!=='function'||!Buffer.isBuffer(bindingSecret)||bindingSecret.length<32)fail('configuration_unavailable');
 const bind=a=>createHmac('sha256',bindingSecret).update('cat-pay-live-member-v1\0'+a.userId+'\0'+a.sessionId).digest('hex');
 const checked=(a,h)=>{if(typeof h!=='string'||!/^[a-f0-9]{64}$/.test(h)||!timingSafeEqual(Buffer.from(h,'hex'),Buffer.from(bind(a),'hex')))fail('request_conflict');};
 return async(req,res)=>{
  for(const [k,v] of Object.entries({'Cache-Control':'private, no-store, max-age=0','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'}))res.setHeader(k,v);
  try{
   if(req.method!=='POST'||!exact(req.query,['action'])||typeof req.query.action!=='string')fail('not_found');
   if(req.headers?.host!==u.host)fail('forbidden');
   const op=req.query.action,type=String(req.headers['content-type']||'').split(';')[0].trim().toLowerCase();
   if(['payment-notice','atm-notice'].includes(op)){
    if(type!=='application/x-www-form-urlencoded'||req.headers.authorization!==undefined||typeof req.body!=='string'||Buffer.byteLength(req.body)>32768)fail('invalid_callback');
    const result=await core.notice(op==='payment-notice'?'return_url':'atm_notice',req.body);if(result!=='1|OK')fail('ledger_unavailable');
    res.setHeader('Content-Type','text/plain; charset=utf-8');return res.status(200).send(result);
   }
   requireAccountOrigin(req,origin);
   const [role,action,...rest]=op.split('-');
   const allowed=role==='owner'?['recipient','purge','query','list','order','review','release','gate']:role==='member'?['session','quote','create','detail','form','refund','atm','list','claim']:['quote','create','detail','form','refund','atm'];
   if(rest.length||!['owner','member','guest'].includes(role)||!allowed.includes(action)||role==='guest'&&action==='session')fail('not_found');
   if(action==='form'&&allowForm!==true)fail('checkout_disabled');
   if(type!=='application/json')fail('invalid_fields');
   const limit=action==='create'?958192:4096;let b=req.body;
   if(typeof b==='string'){if(Buffer.byteLength(b)>limit)fail('invalid_fields');try{b=JSON.parse(b)}catch{fail('invalid_fields')}}
   if(!b||typeof b!=='object'||Array.isArray(b)||Buffer.byteLength(JSON.stringify(b))>limit)fail('invalid_fields');
   let actor;
   if(role==='guest'){if(req.headers.authorization!==undefined)fail('forbidden');actor={role:'guest'};}
   else{const fresh=role==='owner'&&(['recipient','purge','review'].includes(action)||action==='release'&&b.kind!=='pause');if(requestIdentity)actor=await requestIdentity(req,role,fresh);else{const h=req.headers.authorization;if(typeof h!=='string'||!h.startsWith('Bearer ')||h.length>8192)fail('unauthorized');actor=await identity(h.slice(7),role,fresh);}if(actor?.role!==role)fail('forbidden');}
   if(action==='session'){if(!exact(b,[]))fail('invalid_fields');return res.status(200).json({binding:bind(actor)});}
   if(role==='member')checked(actor,req.headers['x-cat-live-binding']);
   if(role==='owner'&&['gate','release'].includes(action)){if(!release)fail('not_found');if(action==='gate'){if(!exact(b,[]))fail('invalid_fields');return res.status(200).json(await release.read(actor));}return res.status(200).json(await release.apply(actor,b));}
   return res.status(200).json(await core[actions[action]](actor,b));
  }catch(e){const c=Object.hasOwn(status,e?.code)?e.code:Object.hasOwn(status,e?.message)?e.message:'ledger_unavailable';return res.status(status[c]||503).json({error:c});}
 };
}
