// ACC-01 server-only identity primitives. No routes or feature activation here.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const JWT=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
const fail=(status,code)=>{throw Object.assign(new Error(code),{status,code})};
const validUuid=v=>typeof v==='string'&&UUID.test(v);
export function requireAccountOrigin(req,origin){
 let u;try{u=new URL(origin)}catch{fail(503,'account_unavailable')}
 if(u.protocol!=='https:'||u.origin!==origin)fail(503,'account_unavailable');
 if(req?.headers?.origin!==origin||req?.headers?.['sec-fetch-site']==='cross-site')fail(403,'forbidden');
}
function verifiedClaims(token){
 // Only call AFTER provider /user has authenticated this exact token.
 try{return JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString('utf8'))}
 catch{fail(401,'unauthorized')}
}
export async function verifiedAccountIdentity({url,anon,accessToken,fetcher=globalThis.fetch,checkSession,allowLoopback=false}){
 if(typeof url!=='string'||(!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/i.test(url)&&!(allowLoopback===true&&url==='http://127.0.0.1:54321'))||typeof anon!=='string'||!anon)fail(503,'account_unavailable');
 if(typeof accessToken!=='string'||accessToken.length>8192||!JWT.test(accessToken))fail(401,'unauthorized');
 const base=url.replace(/\/$/,'');
 let response;try{response=await fetcher(base+'/auth/v1/user',{
  method:'GET',headers:{apikey:anon,Authorization:'Bearer '+accessToken,Accept:'application/json'},
  redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)
 })}catch{fail(503,'account_unavailable')}
 if(response.status===401||response.status===403)fail(401,'unauthorized');
 if(response.status===429)fail(429,'rate_limited');
 if(!response.ok)fail(503,'account_unavailable');
 let user;try{user=await response.json()}catch{fail(503,'account_unavailable')}
 if(!validUuid(user?.id))fail(401,'unauthorized');
 if(user.role!=='authenticated'||user.is_anonymous===true||typeof user.email!=='string'||!user.email||typeof user.email_confirmed_at!=='string'||!Number.isFinite(Date.parse(user.email_confirmed_at)))fail(403,'forbidden');
 const c=verifiedClaims(accessToken);
 if(c?.sub!==user.id||c.iss!==base+'/auth/v1'||c.aud!=='authenticated'||c.role!=='authenticated'||!validUuid(c.session_id)||!Number.isFinite(c.exp)||c.exp<=Date.now()/1000)fail(401,'unauthorized');
 // A provider-valid JWT can outlive logout. Require a trusted live-session lookup.
 // Mutating RPCs must additionally check the session and ownership in their own transaction.
 if(typeof checkSession!=='function')fail(503,'account_unavailable');
 let active;try{active=await checkSession({userId:user.id,sessionId:c.session_id})}catch{fail(503,'account_unavailable')}
 if(active!==true)fail(401,'unauthorized');
 return Object.freeze({userId:user.id,sessionId:c.session_id});
}
