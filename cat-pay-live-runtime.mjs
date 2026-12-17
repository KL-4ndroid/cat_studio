// CFG06-B3 server-only composition. Deliberately NOT imported by api/checkout.js.
// Explicit server configuration; no environment switch, no auto dispatch.
import {makeLivePaymentHandler,makeLiveIdentity} from './cat-pay-live-handler.mjs';
import {makeLivePaymentCore} from './cat-pay-live-core.mjs';
import {makeLivePaymentRepository,makeLiveQueryTransport} from './cat-pay-live-repository.mjs';
import {makeLiveRelease} from './cat-pay-live-release.mjs';
const fail=c=>{throw Error(c)};
const tokenPattern=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
function memberCookie(req){
 if(req.headers?.authorization!==undefined)fail('forbidden');
 const raw=req.headers?.cookie;if(typeof raw!=='string'||raw.length>20000)fail('unauthorized');
 const values=raw.split(';').map(x=>x.trim()).filter(x=>x.startsWith('__Host-cat-account-access=')).map(x=>x.slice('__Host-cat-account-access='.length));
 if(values.length!==1||values[0].length>8192||!tokenPattern.test(values[0]))fail('unauthorized');
 return values[0];
}
function bearer(req){const h=req.headers?.authorization;if(typeof h!=='string'||!h.startsWith('Bearer ')||h.length>8192||!tokenPattern.test(h.slice(7)))fail('unauthorized');return h.slice(7);}
export function makeGuardedLiveRepository(raw,release,allowNewPayments=false){
 const repo={...raw};
 for(const name of ['context','create_order','reserve_form'])repo[name]=async body=>{
  if(allowNewPayments!==true)fail('checkout_disabled');
  const guard=release.verifyRuntime(await raw.runtime_context({}));
  return raw['guarded_'+name]({...body,...guard});
 };
 return Object.freeze(repo);
}
export function makeLiveRuntime({url,anon,serviceKey,origin,commit,verificationKey=null,fetcher,queryFetcher=null,allowNewPayments=false,guestSecret,inputSecret,bindingSecret,masterForKey,piiKey,piiMasterForKey,creditCheckCodeForVersion,allowLoopback=false}={}){
 if(typeof anon!=='string'||!anon||anon===serviceKey||typeof fetcher!=='function'||![guestSecret,inputSecret,bindingSecret].every(x=>Buffer.isBuffer(x)&&x.length>=32)||guestSecret.equals(bindingSecret)||inputSecret.equals(bindingSecret))fail('configuration_unavailable');
 const raw=makeLivePaymentRepository({url,serviceKey,fetcher,allowLoopback});
 const release=makeLiveRelease({repo:raw,verificationKey,commit,origin});
 const repo=makeGuardedLiveRepository(raw,release,allowNewPayments);
 const headers={apikey:serviceKey,Authorization:'Bearer '+serviceKey,'Content-Type':'application/json',Accept:'application/json'};
 async function read(path,body){
  let response;try{response=await fetcher(url+'/rest/v1/'+path,{method:body?'POST':'GET',headers,...(body?{body:JSON.stringify(body)}:{}),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)});if(!response.ok)throw Error();return await response.json();}catch{fail('account_unavailable');}
 }
 const identity=makeLiveIdentity({url,anon,fetcher,allowLoopback,checkSession:async({userId,sessionId})=>(await read('rpc/cat_account_session_active',{p_actor:userId,p_session:sessionId}))===true,checkOwner:async({userId})=>{
  const rows=await read('studio_members?user_id=eq.'+encodeURIComponent(userId)+'&select=user_id,role,active');
  return Array.isArray(rows)&&rows.length===1&&rows[0].user_id===userId&&rows[0].role==='owner'&&rows[0].active===true;
 }});
 const core=makeLivePaymentCore({repo,origin,guestSecret,inputSecret,masterForKey,piiKey,piiMasterForKey,creditCheckCodeForVersion,transport:queryFetcher?makeLiveQueryTransport(queryFetcher):null});
 return makeLivePaymentHandler({origin,core,identity,bindingSecret,release,allowForm:allowNewPayments===true,requestIdentity:(req,role,fresh)=>identity(role==='member'?memberCookie(req):bearer(req),role,fresh)});
}
