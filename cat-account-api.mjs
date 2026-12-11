// CAT-ACCOUNT server-only BFF. Do not enable in hosted environments until ACC-07.
import {createHash,createHmac,randomBytes,timingSafeEqual} from 'node:crypto';
import {isIP} from 'node:net';
import {vaultProof,vaultSnapshot,vaultReceipt} from './cat-account-vault.mjs';
import {verifiedAccountIdentity,requireAccountOrigin} from './cat-account-auth.mjs';
import {credentialHash} from './cat-gallery-contract.mjs';
import {memberAction,MEMBER_ACTIONS,memberIntake,memberReadOnly} from './cat-account-member.mjs';
import {PRIVATE_BODY_LIMIT,privateWrite,privateCursor,privateListReceipt,privateDetailReceipt,privateWriteReceipt,privateId} from './cat-account-private.mjs';

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const JWT=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const OPAQUE=/^[A-Za-z0-9_-]+$/;
const names={access:'__Host-cat-account-access',refresh:'__Host-cat-account-refresh',flow:'__Host-cat-account-flow',recovery:'__Host-cat-account-recovery'};
const errors={unauthorized:401,forbidden:403,not_found:404,request_conflict:409,invalid_submission:400,invalid_link:400,invalid_fields:400,rate_limited:429,account_unavailable:503,stale_revision:409,collection_full:409,design_too_large:413,invalid_transition:409,unverified_design:409,revision_limit:429,gallery_capacity:503};
const fail=(status,code)=>{throw Object.assign(new Error(code),{status,code})};
const enabled=e=>e.CAT_ACCOUNT_ENABLED==='1';
const registration=e=>enabled(e)&&e.CAT_ACCOUNT_SIGNUP_ENABLED==='1';
function config(env,allowLoopback){
 const {SUPABASE_URL:url,SUPABASE_ANON_KEY:anon,SUPABASE_SERVICE_ROLE_KEY:service,CAT_ACCOUNT_ORIGIN:origin}=env;
 if((!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url||'')&&!(allowLoopback===true&&url==='http://127.0.0.1:54321'))||!anon||!service||anon===service||!origin)fail(503,'account_unavailable');
 // Validate canonical HTTPS origin without trusting Host, forwarded Host or request parameters.
 let o;try{o=new URL(origin)}catch{fail(503,'account_unavailable')}
 if(o.protocol!=='https:'||o.origin!==origin||o.username||o.password)fail(503,'account_unavailable');
 return {url:url.replace(/\/$/,''),anon,service,origin,redirect:origin+'/account.html',secret:env.GALLERY_MANAGEMENT_SECRET,allowLoopback:allowLoopback===true};
}
function headers(res){
 res.setHeader('Cache-Control','private, no-store, max-age=0');
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('X-Robots-Tag','noindex, nofollow');
}
function fields(req,required,maxBytes=16384){
 if(typeof req.headers?.['content-type']!=='string'||!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']))fail(400,'invalid_fields');
 let b=req.body;
 if(typeof b==='string'){if(Buffer.byteLength(b)>maxBytes)fail(413,'invalid_fields');try{b=JSON.parse(b)}catch{fail(400,'invalid_fields')}}
 if(!b||typeof b!=='object'||Array.isArray(b)||![Object.prototype,null].includes(Object.getPrototypeOf(b))||Buffer.byteLength(JSON.stringify(b))>maxBytes||Object.keys(b).length!==required.length||required.some(k=>!Object.hasOwn(b,k)))fail(400,'invalid_fields');
 return b;
}
function email(v){if(typeof v!=='string'||v.length>254||!v.trim()||!v.includes('@')||/[\s\x00-\x1f]/.test(v.trim()))fail(400,'invalid_fields');return v.trim();}
function password(v,{newPassword=false}={}){if(typeof v!=='string'||Buffer.byteLength(v)>256||v.length<(newPassword?12:1))fail(400,'invalid_fields');return v;}
function cookies(req){
 const raw=req.headers?.cookie;
 if(typeof raw!=='string')return {};
 if(raw.length>20000)fail(400,'invalid_fields');
 const result={};
 for(const part of raw.split(';')){
  const p=part.trim(),i=p.indexOf('=');if(i<1)continue;
  const key=p.slice(0,i);if(!Object.values(names).includes(key))continue;
  if(Object.hasOwn(result,key))fail(400,'invalid_fields');
  result[key]=p.slice(i+1);
 }
 return result;
}
function cookie(res,key,value,maxAge){
 if(typeof value!=='string'||value.length>3800||(value&&!/^[A-Za-z0-9_.-]+$/.test(value)))fail(503,'account_unavailable');
 const prev=res.getHeader('Set-Cookie');
 const values=Array.isArray(prev)?prev:prev?[String(prev)]:[];
 res.setHeader('Set-Cookie',[...values,names[key]+'='+value+'; Path=/; Max-Age='+maxAge+'; HttpOnly; Secure; SameSite=Lax']);
}
const clear=(res,...keys)=>keys.forEach(k=>cookie(res,k,'',0));
function tokenValue(v,pattern,max=3800){return typeof v==='string'&&v.length>0&&v.length<=max&&pattern.test(v);}
function sessionShape(v){
 if(!tokenValue(v?.access_token,JWT)||!tokenValue(v?.refresh_token,OPAQUE)||!Number.isFinite(v.expires_in)||v.expires_in<=0)fail(503,'account_unavailable');
 return v;
}
function normalSession(res,v){
 // Check both sizes before any Set-Cookie. Access kept for refresh window; expiry is
 // checked by Auth and identity module, never inferred from the cookie lifetime.
 sessionShape(v);
 cookie(res,'access',v.access_token,2592000);cookie(res,'refresh',v.refresh_token,2592000);
 clear(res,'flow','recovery');
}
async function provider(c,path,{method='POST',body,token=c.anon,key=c.anon,fetcher}){
 let response;try{response=await fetcher(c.url+path,{method,headers:{apikey:key,Authorization:'Bearer '+token,Accept:'application/json',...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)})}catch{fail(503,'account_unavailable')}
 let data;try{data=await response.json()}catch{data=null}
 return {ok:response.ok,status:response.status,data};
}
function authError(response,fallback='unauthorized'){
 if(response.status===429)fail(429,'rate_limited');
 if(response.status>=500)fail(503,'account_unavailable');
 fail(errors[fallback],fallback);
}
async function rpc(c,name,body,fetcher){
 const v=await provider(c,'/rest/v1/rpc/cat_account_'+name,{body,token:c.service,key:c.service,fetcher});
 if(!v.ok){
  const err=v.data?.message;
  if(Object.hasOwn(errors,err))fail(errors[err],err);
  if(v.status===429)fail(429,'rate_limited');
  fail(503,'account_unavailable');
 }
 return v.data;
}
async function identity(c,access,fetcher){
 return verifiedAccountIdentity({url:c.url,anon:c.anon,accessToken:access,fetcher,allowLoopback:c.allowLoopback,
  checkSession:async({userId,sessionId})=>rpc(c,'session_active',{p_actor:userId,p_session:sessionId},fetcher)});
}
const normalIdentity=(c,jar,fetcher)=>identity(c,jar[names.access],fetcher);
// Non-authorizing context marker prevents a stale tab from sending its private
// snapshot to another account after cookies change. Auth is always checked first.
function accountContext(c,actor){
 return createHmac('sha256',c.service).update('cat-account-context-v1\0'+actor.userId+'\0'+actor.sessionId).digest('hex');
}
function requireContext(c,actor,req){
 const provided=req.headers?.['x-cat-account-context'];
 if(typeof provided!=='string'||!/^[a-f0-9]{64}$/.test(provided)||!timingSafeEqual(Buffer.from(provided,'hex'),Buffer.from(accountContext(c,actor),'hex')))fail(409,'request_conflict');
}
function pkce(res,purpose){
 const verifier=randomBytes(32).toString('base64url');
 cookie(res,'flow',purpose+'.'+verifier,900);
 return {code_challenge:createHash('sha256').update(verifier).digest('base64url'),code_challenge_method:'s256'};
}
async function revoke(c,access,fetcher){
 if(!tokenValue(access,JWT))return false;
 try{
  const result=await provider(c,'/auth/v1/logout?scope=local',{token:access,fetcher});
  return result.ok;
 }catch{return false}
}
async function refresh(c,jar,fetcher){
 if(!tokenValue(jar[names.refresh],OPAQUE))fail(401,'unauthorized');
 const v=await provider(c,'/auth/v1/token?grant_type=refresh_token',{body:{refresh_token:jar[names.refresh]},fetcher});
 if(!v.ok)authError(v);
 sessionShape(v.data);await identity(c,v.data.access_token,fetcher);return v.data;
}
function management(code,secret){
 if(typeof code!=='string'||code.length>100||!/^[a-f0-9]{64}$/.test(secret||''))fail(400,'invalid_fields');
 const [publicId,token,...extra]=code.trim().split('.');
 if(extra.length||!UUID.test(publicId||''))fail(404,'not_found');
 try{return {publicId,hash:credentialHash(publicId,token,Buffer.from(secret,'hex'))}}catch{fail(404,'not_found')}
}
function claimBuckets(c,req,actor){
 const raw=req.headers?.['x-vercel-forwarded-for'],ip=typeof raw==='string'?raw.split(',')[0].trim():'';
 const secret=Buffer.from(c.secret,'hex');
 const digest=(scope,value)=>createHmac('sha256',secret).update(scope+'\0'+value).digest('hex');
 // Trusted Vercel header pattern reused from Gallery; missing/invalid IP shares a
 // conservative unknown bucket. Never trust a client-supplied actor or rate bucket.
 return {p_actor_bucket:digest('cat-account-claim-actor-v1',actor),p_ip_bucket:digest('cat-account-claim-ip-v1',isIP(ip)?ip:'unknown')};
}
export function makeAccountHandler({env=process.env,fetcher=globalThis.fetch,claimReady=false,privateReady=false,memberReady=false,allowLoopback=false}={}){
 return async function accountHandler(req,res){
  headers(res);
  try{
   const action=req.query?.action;
   if(typeof action!=='string'||(req.method!=='POST'&&!(req.method==='GET'&&action==='capabilities')))fail(404,'not_found');
   if(action==='capabilities'){
    // Public, no-store, read-only discovery. GET never inspects cookies or calls Auth.
    // Keep the legacy same-origin POST contract for already-loaded account pages.
    if(req.method==='POST')fields(req,[]);
    else if(Object.keys(req.query||{}).length!==1||req.body!==undefined&&req.body!==null&&req.body!=='')fail(400,'invalid_fields');
    if(!enabled(env)&&memberReady!==true)return res.status(200).json({enabled:false,signup:false,claim:false});
    const c=config(env,allowLoopback);
    if(req.method==='POST')requireAccountOrigin(req,c.origin);
    else if((req.headers?.origin!==undefined&&req.headers.origin!==c.origin)||req.headers?.['sec-fetch-site']==='cross-site')fail(403,'forbidden');
    return res.status(200).json({enabled:true,signup:registration(env),claim:enabled(env)&&claimReady===true,...(privateReady===true?{private:true}:{}),...(privateReady&&env.CAT_VAULT_READY==='1'&&/^[a-f0-9]{64}$/.test(env.CAT_VAULT_SECRET||'')?{vault:true,vaultWrite:enabled(env)&&env.CAT_VAULT_ENABLED==='1',importStatus:true}:{}),...(memberReady===true?{member:true,intake:memberIntake(env),write:enabled(env)}:{})});
   }
   if(!enabled(env)&&action!=='logout'&&!['vault-read','vault-revoke'].includes(action)&&!(memberReady===true&&memberReadOnly(action)))fail(503,'account_unavailable');
   const c=config(env,allowLoopback);requireAccountOrigin(req,c.origin);
   const jar=cookies(req);
   if(action==='collection-import-status'){
    if(!privateReady||env.CAT_VAULT_READY!=='1')fail(503,'account_unavailable');
    const b=fields(req,['hashes'],4096);if(!Array.isArray(b.hashes)||b.hashes.length>30||b.hashes.some(h=>typeof h!=='string'||!/^[a-f0-9]{64}$/.test(h)))fail(400,'invalid_fields');
    const actor=await normalIdentity(c,jar,fetcher);requireContext(c,actor,req);
    const v=await rpc(c,'collection_import_status',{p_actor:actor.userId,p_session:actor.sessionId,p_hashes:b.hashes},fetcher);
    if(!Array.isArray(v?.items)||v.items.length>30||v.items.some(x=>!b.hashes.includes(x?.hash)||!UUID.test(x?.itemId||'')))fail(503,'account_unavailable');
    return res.status(200).json({items:v.items.map(({hash,itemId})=>({hash,itemId}))});
   }
   if(['vault-create','vault-read','vault-claim','vault-revoke'].includes(action)){
    if(!privateReady||env.CAT_VAULT_READY!=='1'||! /^[a-f0-9]{64}$/.test(env.CAT_VAULT_SECRET||'')||(['vault-create','vault-claim'].includes(action)&&(!enabled(env)||env.CAT_VAULT_ENABLED!=='1')))fail(503,'account_unavailable');
    const b=fields(req,action==='vault-create'?['code','name','design','render']:['code'],action==='vault-create'?PRIVATE_BODY_LIMIT:512);
    const proof=vaultProof(b.code,env.CAT_VAULT_SECRET);
    const raw=req.headers?.['x-vercel-forwarded-for'],ip=typeof raw==='string'?raw.split(',')[0].trim():'';
    const bucket=createHmac('sha256',Buffer.from(env.CAT_VAULT_SECRET,'hex')).update('cat-vault-ip-v1\0'+(isIP(ip)?ip:'unknown')).digest('hex');
    const args={p_id:proof.id,p_proof:proof.proof,p_bucket:bucket};
    let v;
    if(action==='vault-create')v=await rpc(c,'vault_create',{...args,...vaultSnapshot(proof.id,{name:b.name,design:b.design,render:b.render})},fetcher);
    else {
     let actor=null;if(action==='vault-claim'){actor=await normalIdentity(c,jar,fetcher);requireContext(c,actor,req);}
     v=await rpc(c,'vault_access',{...args,p_operation:action.slice(6),p_actor:actor?.userId??null,p_session:actor?.sessionId??null},fetcher);
    }
    if(Object.hasOwn(errors,v?.error))fail(errors[v.error],v.error);
    return res.status(200).json(vaultReceipt(action,v,proof.id));
   }
   if(action==='session-mode'){
    fields(req,[]);
    if(!privateReady&&!memberReady)fail(503,'account_unavailable');
    if(!jar[names.access]&&!jar[names.refresh]&&!jar[names.recovery])return res.status(200).json({mode:'guest'});
    try{const actor=await normalIdentity(c,jar,fetcher);return res.status(200).json({mode:'member',context:accountContext(c,actor)});}
    catch(e){if(e?.code==='unauthorized'||e?.code==='forbidden')return res.status(200).json({mode:'expired'});throw e;}
   }
   if(action==='status'){
    fields(req,[]);const actor=await normalIdentity(c,jar,fetcher);
    return res.status(200).json({authenticated:true,...((privateReady===true||memberReady===true)?{context:accountContext(c,actor)}:{})});
   }
   if(action==='recovery-status'){
    fields(req,[]);
    if(!jar[names.recovery]||jar[names.access]||jar[names.refresh])fail(401,'unauthorized');
    await identity(c,jar[names.recovery],fetcher);
    return res.status(200).json({recovery:true});
   }
   if(action==='login'){
    const b=fields(req,['email','password']);
    if(jar[names.refresh]||jar[names.access]||jar[names.recovery])fail(409,'request_conflict');
    const v=await provider(c,'/auth/v1/token?grant_type=password',{body:{email:email(b.email),password:password(b.password)},fetcher});
    if(!v.ok)authError(v);
    sessionShape(v.data);
    try{await identity(c,v.data.access_token,fetcher)}catch(e){await revoke(c,v.data.access_token,fetcher);throw e}
    normalSession(res,v.data);
    return res.status(200).json({authenticated:true});
   }
   if(action==='refresh'){
    fields(req,[]);
    const v=await refresh(c,jar,fetcher);normalSession(res,v);
    return res.status(200).json({authenticated:true});
   }
   if(action==='logout'){
    fields(req,[]);
    let confirmed=!jar[names.access]&&!jar[names.refresh];
    if(jar[names.access])confirmed=await revoke(c,jar[names.access],fetcher);
    if(!confirmed&&jar[names.refresh]){
     try{const v=await refresh(c,jar,fetcher);confirmed=await revoke(c,v.access_token,fetcher)}catch{}
    }
    if(jar[names.recovery])confirmed=await revoke(c,jar[names.recovery],fetcher)&&confirmed;
    clear(res,'access','refresh','flow','recovery');
    return res.status(200).json({authenticated:false,serverLogoutConfirmed:confirmed});
   }
   if(action==='signup'||action==='recover'){
    if(action==='signup'&&!registration(env))fail(503,'account_unavailable');
    if(jar[names.refresh]||jar[names.access]||jar[names.recovery])fail(409,'request_conflict');
    const b=fields(req,action==='signup'?['email','password']:['email']);
    const address=email(b.email),p=action==='signup'?password(b.password,{newPassword:true}):null;
    const challenge=pkce(res,action);
    const path=action==='signup'?'/auth/v1/signup':'/auth/v1/recover';
    const v=await provider(c,path+'?redirect_to='+encodeURIComponent(c.redirect),{body:{email:address,...(p===null?{}:{password:p}),...challenge},fetcher});
    if(v.status===429||v.status>=500)authError(v,'invalid_submission');
    // Never accept an immediately authenticated signup (email confirmation may
    // have been disabled). No token, user object, or existence signal returned.
    if(v.data?.access_token){await revoke(c,v.data.access_token,fetcher);clear(res,'flow');fail(503,'account_unavailable')}
    return res.status(200).json({accepted:true});
   }
   if(action==='callback'){
    const b=fields(req,['code']);
    const flow=jar[names.flow],m=typeof flow==='string'?flow.match(/^(signup|recover)\.([A-Za-z0-9_-]{43})$/):null;
    // Exact redirect, one-use code, verifier bound to requesting browser/purpose.
    // Clear flow before returning any result; a network failure requires new mail.
    if(!m||!tokenValue(b.code,OPAQUE,1024))fail(400,'invalid_link');
    clear(res,'flow');
    if(jar[names.access]||jar[names.refresh]||jar[names.recovery])fail(409,'request_conflict');
    const v=await provider(c,'/auth/v1/token?grant_type=pkce',{body:{auth_code:b.code,code_verifier:m[2]},fetcher});
    if(!v.ok)authError(v,'invalid_link');
    sessionShape(v.data);
    try{await identity(c,v.data.access_token,fetcher)}catch(e){await revoke(c,v.data.access_token,fetcher);throw e}
    if(m[1]==='recover'){
     // Recovery token cannot authorize normal status/claim: separate cookie,
     // short lifetime, no refresh token persisted; reset then sign out.
     clear(res,'access','refresh');cookie(res,'recovery',v.data.access_token,Math.min(600,Math.floor(v.data.expires_in)));
     return res.status(200).json({recovery:true});
    }
    normalSession(res,v.data);return res.status(200).json({authenticated:true});
   }
   if(action==='reset'){
    const b=fields(req,['password']),p=password(b.password,{newPassword:true}),access=jar[names.recovery];
    if(!access||jar[names.access]||jar[names.refresh])fail(401,'unauthorized');
    await identity(c,access,fetcher);
    const v=await provider(c,'/auth/v1/user',{method:'PUT',token:access,body:{password:p},fetcher});
    if(!v.ok)authError(v,'invalid_submission');
    const confirmed=await revoke(c,access,fetcher);
    clear(res,'access','refresh','flow','recovery');
    return res.status(200).json({reset:true,serverLogoutConfirmed:confirmed});
   }
   // ACC-06: only explicit member actions; all ownership and CAS checked
   // again inside the SQL transaction. Never re-use a guest management hash.
   if(MEMBER_ACTIONS.includes(action)){
    if(memberReady!==true)fail(503,'account_unavailable');
    const actor=await normalIdentity(c,jar,fetcher);requireContext(c,actor,req);
    return res.status(200).json(await memberAction({action,req,c,env,actor,fields,rpc:(name,args)=>rpc(c,name,args,fetcher)}));
   }
   // ACC-04 BFF routes remain hard-disabled in the production wrapper until
   // the whole private collection and safe release are verified.
   if(['save-private','import-one','update-private','list-private','detail-private'].includes(action)){
    if(privateReady!==true)fail(503,'account_unavailable');
    const actor=await normalIdentity(c,jar,fetcher),auth={p_actor:actor.userId,p_session:actor.sessionId};requireContext(c,actor,req);
    if(action==='list-private'){
     const b=fields(req,['cursor']);
     return res.status(200).json(privateListReceipt(await rpc(c,'private_list',{...auth,...privateCursor(b.cursor)},fetcher)));
    }
    if(action==='detail-private'){
     const b=fields(req,['itemId']),itemId=privateId(b.itemId);
     return res.status(200).json(privateDetailReceipt(await rpc(c,'private_detail',{...auth,p_item:itemId},fetcher),itemId));
    }
    const b=fields(req,action==='update-private'?['requestId','name','design','render','itemId','expected']:['requestId','name','design','render'],PRIVATE_BODY_LIMIT);
    const args=privateWrite(action,b);
    return res.status(200).json(privateWriteReceipt(await rpc(c,'private_write',{...auth,...args},fetcher),args.p_item));
   }
   if(action==='claim'){
    // Claim is only available on configured ownership-aware deployments with
    // new intake enabled; the handler and SQL both verify the active owner.
    if(claimReady!==true)fail(503,'account_unavailable');
    const b=fields(req,['code','requestId']);
    if(!UUID.test(b.requestId||''))fail(400,'invalid_fields');
    const actor=await normalIdentity(c,jar,fetcher);
    if(memberReady===true)requireContext(c,actor,req);
    if(!/^[a-f0-9]{64}$/.test(c.secret||''))fail(503,'account_unavailable');
    const proof=management(b.code,c.secret);
    const v=await rpc(c,'claim',{p_actor:actor.userId,p_session:actor.sessionId,p_id:proof.publicId,p_request:b.requestId,p_management_hash:proof.hash,...claimBuckets(c,req,actor.userId)},fetcher);
    if(Object.hasOwn(errors,v?.error))fail(errors[v.error],v.error);
    if(!UUID.test(v?.itemId||'')||v.publicId!==proof.publicId||!['claimed','already_joined'].includes(v.status))fail(503,'account_unavailable');
    return res.status(200).json({itemId:v.itemId,publicId:v.publicId,status:v.status});
   }
   fail(404,'not_found');
  }catch(e){
   const code=Object.hasOwn(errors,e?.code)||e?.code==='invalid_fields'?e.code:'account_unavailable';
   const status=code==='invalid_fields'&&e?.status===413?413:errors[code]||503;
   if(status===429)res.setHeader('Retry-After','60');
   return res.status(status).json({error:code});
  }
 };
}

// Actual deployment factory. CAT_ACCOUNT_ORIGIN is required configuration,
// provisioned only after approved A/private/member migrations and verified
// ownership-aware release. It is NOT an emergency kill switch. Once a real
// account exists retain it and the provider configuration during intake pause.
// Missing configuration before installation exposes no account capability.
// A nonempty but invalid origin fails closed in config(); no provider fallback.
export function makeDeployedAccountHandler({env=process.env,fetcher=globalThis.fetch,allowLoopback=false}={}){
 const configured=typeof env.CAT_ACCOUNT_ORIGIN==='string'&&env.CAT_ACCOUNT_ORIGIN.length>0;
 return makeAccountHandler({env,fetcher,allowLoopback,claimReady:configured,privateReady:configured,memberReady:configured});
}
