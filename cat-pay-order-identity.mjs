// Future hosted identity bridge: verified identities only, no payment/DB writes.
// Not mounted and deliberately not connected to the synthetic rehearsal actor table.
import {verifiedAccountIdentity,requireAccountOrigin} from './cat-account-auth.mjs';
const fail=(status,code)=>{throw Object.assign(Error(code),{status,code});};
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function cookie(req,name){
 const raw=req?.headers?.cookie;if(typeof raw!=='string'||raw.length>20000)fail(401,'unauthorized');
 const vals=raw.split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'=')).map(x=>x.slice(name.length+1));
 if(vals.length!==1||!vals[0])fail(401,'unauthorized');return vals[0];
}
export function makeOrderIdentityBridge({url,anon,origin,fetcher=globalThis.fetch,checkSession,allowLoopback=false}){
 if(typeof checkSession!=='function')fail(503,'account_unavailable');
 const verify=token=>verifiedAccountIdentity({url,anon,accessToken:token,fetcher,checkSession,allowLoopback});
 return Object.freeze({
 async customer(req){
  requireAccountOrigin(req,origin);
  const identity=await verify(cookie(req,'__Host-cat-account-access'));
  return Object.freeze({role:'member',userId:identity.userId,sessionId:identity.sessionId});
 },
 async owner(req){
  requireAccountOrigin(req,origin);
  const value=req?.headers?.authorization;
  if(typeof value!=='string'||!value.startsWith('Bearer '))fail(401,'unauthorized');
  const token=value.slice(7),identity=await verify(token);
  if(!UUID.test(identity.userId))fail(401,'unauthorized');
  const base=url.replace(/\/$/,'');
  let response;try{response=await fetcher(base+'/rest/v1/studio_members?user_id=eq.'+encodeURIComponent(identity.userId)+'&select=user_id,role,active',{method:'GET',headers:{apikey:anon,Authorization:'Bearer '+token,Accept:'application/json'},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});}catch{fail(503,'account_unavailable');}
  if(response.status===401||response.status===403)fail(403,'forbidden');
  if(!response.ok)fail(503,'account_unavailable');
  let rows;try{rows=await response.json();}catch{fail(503,'account_unavailable');}
  if(!Array.isArray(rows)||rows.length!==1||rows[0].user_id!==identity.userId||rows[0].active!==true||rows[0].role!=='owner')fail(403,'forbidden');
  // A future authoritative mutation RPC must recheck this session + active owner in its transaction.
  return Object.freeze({role:'owner',userId:identity.userId,sessionId:identity.sessionId});
 }
 });
}
