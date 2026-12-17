// Owner-only configuration API candidate. No provider calls, payment activation or secret read endpoint.
import {verifiedAccountIdentity,requireAccountOrigin} from './cat-account-auth.mjs';
import {sealPaymentCredentials,validatePaymentCredentials,validatePaymentPolicy,paymentConfigurationStatus} from './cat-pay-config-candidate.mjs';
const errors={not_found:404,forbidden:403,unauthorized:401,invalid_fields:400,body_too_large:413,cfg_invalid:400,cfg_conflict:409,cfg_limit:429,cfg_reauthentication_required:403,encryption_unavailable:503,account_unavailable:503,configuration_unavailable:503,rate_limited:429};
const fail=code=>{throw Error(code)};
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&[Object.prototype,null].includes(Object.getPrototypeOf(o))&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const version=v=>Number.isSafeInteger(v)&&v>=0&&v<1000;
function setup(env){
 if(env.VERCEL_ENV!=='production'||env.CAT_PAY_CONFIG_ENABLED!=='1')fail('not_found');
 const url=env.SUPABASE_URL?.replace(/\/$/,''),anon=env.SUPABASE_ANON_KEY,service=env.SUPABASE_SERVICE_ROLE_KEY,origin=env.CAT_ACCOUNT_ORIGIN,master=env.CAT_PAY_CONFIG_MASTER_KEY_V1;
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url||'')||typeof anon!=='string'||!anon||typeof service!=='string'||service.length<32||service===anon)fail('configuration_unavailable');
 let u;try{u=new URL(origin)}catch{fail('configuration_unavailable')}
 if(u.protocol!=='https:'||u.origin!==origin||u.username||u.password)fail('configuration_unavailable');
 let encryptionReady=false;
 if(typeof master==='string'&&/^[A-Za-z0-9_-]{43}$/.test(master)){const k=Buffer.from(master,'base64url');encryptionReady=k.length===32&&k.toString('base64url')===master;k.fill(0);}
 return {url,anon,service,origin,host:u.host,master,encryptionReady};
}
function freshPassword(token,now){
 // Only after the provider and live-session checks authenticate this exact JWT.
 let c;try{c=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8'))}catch{fail('unauthorized')}
 if(!Array.isArray(c.amr)||!c.amr.some(x=>x?.method==='password'&&Number.isFinite(x.timestamp)&&x.timestamp<=now+5&&x.timestamp>=now-300))fail('cfg_reauthentication_required');
}
function project(v,mode,encryptionReady){
 try{
  if(v?.mode!==mode||!Number.isSafeInteger(v.version)||!Number.isSafeInteger(v.policyVersion)||v.verification!=='not_verified'||v.productionAvailable!==false||v.acceptNewPayments!==false||v.manufacturingReleased!==false)fail('configuration_unavailable');
  const status=paymentConfigurationStatus(v);
  if((v.policyVersion===0)!==(v.policy===null))fail('configuration_unavailable');
  const policy=v.policy===null?null:validatePaymentPolicy(v.policy);
  return {...status,policy,encryptionReady};
 }catch{fail('configuration_unavailable')}
}
export function makePaymentConfigHandler({env=process.env,fetcher=globalThis.fetch,now=()=>Date.now()/1000}={}){
 return async(req,res)=>{
  for(const [k,v] of Object.entries({'Cache-Control':'private, no-store, max-age=0','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'}))res.setHeader(k,v);
  try{
   const c=setup(env),op=req.query?.action;
   if(req.method!=='POST'||!exact(req.query,['action'])||!['status','save-credentials','save-policy'].includes(op))fail('not_found');
   requireAccountOrigin(req,c.origin);if(req.headers.host!==c.host)fail('forbidden');
   if(typeof req.headers['content-type']!=='string'||!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']))fail('invalid_fields');
   let b=req.body;if(typeof b==='string'){if(Buffer.byteLength(b)>4096)fail('body_too_large');try{b=JSON.parse(b)}catch{fail('invalid_fields')}}
   if(!b||typeof b!=='object'||Array.isArray(b))fail('invalid_fields');if(Buffer.byteLength(JSON.stringify(b))>4096)fail('body_too_large');
   const fields=op==='status'?['mode']:op==='save-credentials'?['mode','expected','credentials']:['mode','expected','policy'];
   if(!exact(b,fields)||!['stage','production'].includes(b.mode)||(op!=='status'&&!version(b.expected)))fail('invalid_fields');
   const h=req.headers.authorization;if(typeof h!=='string'||!h.startsWith('Bearer '))fail('unauthorized');const token=h.slice(7);
   const call=async(name,payload)=>{
    let r,v;try{r=await fetcher(c.url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:c.service,Authorization:'Bearer '+c.service,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(payload),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});v=await r.json()}catch{fail('configuration_unavailable')}
    if(!r.ok){if(r.status===429)fail('rate_limited');if(['cfg_invalid','cfg_conflict','cfg_limit','cfg_reauthentication_required','cfg_forbidden'].includes(v?.message))fail(v.message==='cfg_forbidden'?'forbidden':v.message);fail('configuration_unavailable')}
    return v;
   };
   const actor=await verifiedAccountIdentity({url:c.url,anon:c.anon,accessToken:token,fetcher,checkSession:({userId,sessionId})=>call('cat_account_session_active',{p_actor:userId,p_session:sessionId})});
   const a={p_user:actor.userId,p_session:actor.sessionId,p_mode:b.mode};
   if(op==='status')return res.status(200).json(project(await call('cat_pay_cfg_status',a),b.mode,c.encryptionReady));
   // Confirm DB owner before processing sensitive mutation, and RPC rechecks in its transaction.
   project(await call('cat_pay_cfg_status',a),b.mode,c.encryptionReady);
   freshPassword(token,now());
   if(op==='save-credentials'){
    if(!c.encryptionReady)fail('encryption_unavailable');
    let credentials;try{credentials=validatePaymentCredentials(b.credentials)}catch{fail('cfg_invalid')}
    const envelope=sealPaymentCredentials({mode:b.mode,version:b.expected+1,keyId:'v1',master:c.master,credentials});
    return res.status(200).json(project(await call('cat_pay_cfg_save_credentials',{...a,p_expected:b.expected,p_envelope:envelope}),b.mode,c.encryptionReady));
   }
   let policy;try{policy=validatePaymentPolicy(b.policy)}catch{fail('cfg_invalid')}
   return res.status(200).json(project(await call('cat_pay_cfg_save_policy',{...a,p_expected:b.expected,p_policy:policy}),b.mode,c.encryptionReady));
  }catch(e){
   const code=Object.hasOwn(errors,e?.code)?e.code:Object.hasOwn(errors,e?.message)?e.message:'configuration_unavailable';
   return res.status(errors[code]).json({error:code});
  }
 };
}
