// Local-only password login. Provider tokens stay in the harness process, never browser storage.
import {randomBytes,createHash} from 'node:crypto';
const fail=code=>{throw Error(code)};
const COOKIE='cat_pay_tx_local';
const fixtureEmails=new Set(['cat-member-a@example.invalid','cat-member-b@example.invalid','cat-owner@example.invalid']);
const digest=x=>createHash('sha256').update(x).digest('hex');
export function makeLocalTxSession({url,anon,identity,service,origin,fetcher=globalThis.fetch,now=Date.now}){
 if(url!=='http://127.0.0.1:54321'||typeof anon!=='string'||!anon||new URL(origin).hostname!=='127.0.0.1'||new URL(origin).origin!==origin||new URL(origin).protocol!=='http:')fail('local_candidate_only');
 const sessions=new Map();let windowStart=now(),attempts=0;
 function readCookie(req){const pairs=String(req.headers.cookie||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE+'='));if(pairs.length!==1)return null;const v=pairs[0].slice(COOKIE.length+1);return /^[A-Za-z0-9_-]{43}$/.test(v)?digest(v):null;}
 function cookie(res,value,seconds){res.setHeader('Set-Cookie',COOKIE+'='+value+'; Path=/api/pay-tx; HttpOnly; SameSite=Strict; Max-Age='+seconds);}
 function current(req){const k=readCookie(req),s=k&&sessions.get(k);if(!s||s.expires<=now()){if(k)sessions.delete(k);return null;}return s;}
 async function authenticate(req,role){
  if(role==='guest')return identity(req,role);
  if(req.headers.authorization!==undefined)fail('forbidden');
  const s=current(req);if(!s||s.role!==role)fail('unauthorized');
  return identity({headers:{authorization:'Bearer '+s.accessToken}},role);
 }
 async function revoke(s){if(!s)return;try{await fetcher(url+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:anon,Authorization:'Bearer '+s.accessToken},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});}catch{}}
 async function body(req){if(String(req.headers['content-type']||'').split(';')[0]!=='application/json')fail('invalid_fields');let bytes=0,parts=[];for await(const part of req){const b=Buffer.from(part);bytes+=b.length;if(bytes>4096)fail('invalid_fields');parts.push(b);}try{return JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{fail('invalid_fields');}}
 function reply(res,status,data){res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','private, no-store');res.end(JSON.stringify(data));}
 async function handler(req,res){
  try{
   if(req.method!=='POST'||req.headers.host!==new URL(origin).host||req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site')fail('forbidden');
   const u=new URL(req.url,origin),op=u.searchParams.get('op');
   if(u.pathname!=='/api/pay-tx/auth'||u.searchParams.size!==1||!['login','session','logout'].includes(op))fail('not_found');
   const b=await body(req);if(!b||typeof b!=='object'||Array.isArray(b))fail('invalid_fields');
   if(op==='logout'){if(Object.keys(b).length)fail('invalid_fields');const s=current(req),k=readCookie(req);if(k)sessions.delete(k);cookie(res,'',0);await revoke(s);return reply(res,200,{authenticated:false});}
   if(op==='session'){if(Object.keys(b).length)fail('invalid_fields');const s=current(req);if(!s)return reply(res,200,{authenticated:false});try{const actor=await authenticate(req,s.role);if(s.role==='owner')await service.ownerSummary(actor);else await service.list(actor);return reply(res,200,{authenticated:true,role:s.role,userId:actor.userId});}catch{const k=readCookie(req);if(k)sessions.delete(k);cookie(res,'',0);return reply(res,200,{authenticated:false});}}
   if(now()-windowStart>=60000){windowStart=now();attempts=0;}if(++attempts>12)fail('rate_limited');
   if(Object.keys(b).length!==3||!['member','owner'].includes(b.role)||!fixtureEmails.has(b.email)||typeof b.password!=='string'||b.password.length<12||b.password.length>128)fail('invalid_fields');
   if((b.email==='cat-owner@example.invalid')!==(b.role==='owner'))fail('forbidden');
   for(const [k,s] of sessions)if(s.expires<=now())sessions.delete(k);
   const oldKey=readCookie(req),old=current(req);if(oldKey)sessions.delete(oldKey);cookie(res,'',0);await revoke(old);
   if(sessions.size>=100)fail('rate_limited');
   const r=await fetcher(url+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:anon,'Content-Type':'application/json'},body:JSON.stringify({email:b.email,password:b.password}),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
   if(!r.ok)fail('unauthorized');const result=await r.json(),token=result.access_token;
   if(typeof token!=='string'||!Number.isFinite(result.expires_in)||result.expires_in<=0)fail('unauthorized');
   const fresh={accessToken:token,role:b.role,expires:now()+Math.min(1800,result.expires_in)*1000};
   let actor;try{actor=await identity({headers:{authorization:'Bearer '+token}},b.role);if(b.role==='owner')await service.ownerSummary(actor);else await service.list(actor);}catch(e){await revoke(fresh);throw e;}
   const capability=randomBytes(32).toString('base64url');sessions.set(digest(capability),fresh);cookie(res,capability,Math.floor((fresh.expires-now())/1000));
   return reply(res,200,{authenticated:true,role:b.role,userId:actor.userId});
  }catch(e){const status=({invalid_fields:400,unauthorized:401,forbidden:403,not_found:404,rate_limited:429})[e?.code||e?.message]||503;return reply(res,status,{error:status===503?'transaction_unavailable':e?.code||e?.message});}
 }
 return {authenticate,handler};
}
