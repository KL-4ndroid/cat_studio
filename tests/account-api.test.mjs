import test from 'node:test';
import assert from 'node:assert/strict';
import {makeAccountHandler,makeDeployedAccountHandler} from '../cat-account-api.mjs';
import {randomUUID,randomBytes} from 'node:crypto';
import {credentialHash} from '../cat-gallery-contract.mjs';
const origin='https://cat.example.invalid',url='https://fixture.supabase.co';
const userId=randomUUID(),sessionId=randomUUID(),workId=randomUUID(),itemId=randomUUID(),requestId=randomUUID();
const claims={sub:userId,session_id:sessionId,iss:url+'/auth/v1',aud:'authenticated',role:'authenticated',exp:Math.floor(Date.now()/1000)+600};
const access='e30.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.fixture';
const refresh='fixture_refresh',management=randomBytes(32).toString('base64url'),secret='a'.repeat(64);
const session={access_token:access,refresh_token:refresh,expires_in:600};
const user={id:userId,role:'authenticated',email:'fixture@example.invalid',email_confirmed_at:'2026-01-01T00:00:00Z',is_anonymous:false};
const env={CAT_ACCOUNT_ENABLED:'1',CAT_ACCOUNT_SIGNUP_ENABLED:'1',CAT_ACCOUNT_ORIGIN:origin,SUPABASE_URL:url,SUPABASE_ANON_KEY:'fixture_anon',SUPABASE_SERVICE_ROLE_KEY:'fixture_service',GALLERY_MANAGEMENT_SECRET:secret};
const response=(value,status=200)=>new Response(JSON.stringify(value),{status});
const sessionCookie='__Host-cat-account-access='+access+'; __Host-cat-account-refresh='+refresh;
function harness({override={},claimReady=false,providerOverride,deployed=false}={}){
 const calls=[];
 const fetcher=async(path,init)=>{
  const body=init.body?JSON.parse(init.body):null;
  calls.push({path,body,headers:init.headers});
  const custom=providerOverride?.(path,body,init);
  if(custom)return custom;
  if(path===url+'/auth/v1/user'&&init.method==='GET')return response(user);
  if(path.endsWith('cat_account_session_active'))return response(true);
  if(path.includes('/auth/v1/token?'))return response(session);
  if(path.includes('/auth/v1/signup?')||path.includes('/auth/v1/recover?'))return response({});
  if(path.endsWith('cat_account_claim'))return response({itemId,publicId:workId,status:'claimed',email:'SHOULD_NOT_LEAK'});
  if(path.includes('/auth/v1/logout?')||path.endsWith('/auth/v1/user'))return response({});
  throw Error('unexpected provider request');
 };
 const handler=deployed?makeDeployedAccountHandler({env:{...env,...override},fetcher}):makeAccountHandler({env:{...env,...override},fetcher,claimReady});
 async function run(action,body={},extra={},method='POST'){
  const headers=new Map(),out={};
  const res={setHeader:(k,v)=>headers.set(k,v),getHeader:k=>headers.get(k),status:n=>(out.status=n,res),json:v=>(out.body=v,res)};
  await handler({method,query:{action},body,headers:{...(method==='POST'?{origin,'content-type':'application/json'}:{}),...extra}},res);
  return {...out,headers};
 }
 return {run,calls};
}
test('flags default closed and no provider request',async()=>{
 const h=harness({override:{CAT_ACCOUNT_ENABLED:undefined}});
 assert.deepEqual((await h.run('capabilities')).body,{enabled:false,signup:false,claim:false});
 assert.equal((await h.run('login',{email:'a@b.test',password:'x'})).status,503);
 assert.equal(h.calls.length,0);
});
test('read-only capability GET, default off, no cookies, no Auth calls, all other GET actions denied',async()=>{
 const off=harness({override:{CAT_ACCOUNT_ENABLED:undefined}}),on=harness();
 const disabled=await off.run('capabilities',null,{},'GET');
 assert.equal(disabled.status,200);assert.deepEqual(disabled.body,{enabled:false,signup:false,claim:false});
 const enabled=await on.run('capabilities',null,{cookie:'__Host-cat-account-access=invalid'},'GET');
 assert.equal(enabled.status,200);assert.deepEqual(enabled.body,{enabled:true,signup:true,claim:false});
 assert.match(enabled.headers.get('Cache-Control'),/no-store/);assert.equal(enabled.headers.get('Set-Cookie'),undefined);
 assert.equal((await on.run('capabilities',null,{'sec-fetch-site':'cross-site'},'GET')).status,403);
 assert.equal((await on.run('capabilities',null,{origin:'https://evil.invalid'},'GET')).status,403);
 assert.equal((await on.run('capabilities',{unexpected:true},{},'GET')).status,400);
 for(const action of ['status','session-mode','login','save-private','submit-member','withdraw-member','claim','logout']){
  assert.equal((await on.run(action,null,{},'GET')).status,404);
 }
 assert.equal(on.calls.length,0);assert.equal(off.calls.length,0);
});
test('same-origin and strict fields, no redirect parameter',async()=>{
 const h=harness();
 assert.equal((await h.run('login',{email:'a@b.test',password:'x'},{origin:'https://evil.invalid'})).status,403);
 assert.equal((await h.run('signup',{email:'a@b.test',password:'password1234',next:'https://evil.invalid'})).status,400);
 assert.equal(h.calls.length,0);
});
test('signup flag independent, generic receipt and exact PKCE redirect',async()=>{
 const h=harness(),v=await h.run('signup',{email:'a@b.test',password:'password1234'});
 assert.equal(v.status,200);assert.deepEqual(v.body,{accepted:true});
 assert.equal(h.calls[0].path,url+'/auth/v1/signup?redirect_to='+encodeURIComponent(origin+'/account.html'));
 assert.equal(h.calls[0].body.code_challenge_method,'s256');
 assert.match(h.calls[0].body.code_challenge,/^[A-Za-z0-9_-]{43}$/);
 assert.match(v.headers.get('Set-Cookie')[0],/^__Host-cat-account-flow=signup\./);
 assert.equal((await harness({override:{CAT_ACCOUNT_SIGNUP_ENABLED:'0'}}).run('signup',{email:'a@b.test',password:'password1234'})).status,503);
});
test('login returns no tokens; isolated secure cookies, verified session and no-store',async()=>{
 const h=harness(),v=await h.run('login',{email:'a@b.test',password:'x'});
 assert.equal(v.status,200);assert.deepEqual(v.body,{authenticated:true});
 assert.equal(h.calls[2].path,url+'/rest/v1/rpc/cat_account_session_active');
 const cookies=v.headers.get('Set-Cookie');
 assert(cookies.every(s=>s.includes('HttpOnly; Secure; SameSite=Lax')));
 assert(cookies.some(s=>s.startsWith('__Host-cat-account-access=')));
 assert(cookies.some(s=>s.startsWith('__Host-cat-account-refresh=')));
 assert.match(v.headers.get('Cache-Control'),/no-store/);
 assert.equal((await h.run('login',{email:'a@b.test',password:'x'},{cookie:sessionCookie})).status,409);
});
test('unverified and revoked provider identity cannot obtain app session',async()=>{
 for(const providerOverride of [(p,b,i)=>p===url+'/auth/v1/user'&&i.method==='GET'?response({...user,email_confirmed_at:null}):null,p=>p.endsWith('cat_account_session_active')?response(false):null]){
  const h=harness({providerOverride}),v=await h.run('login',{email:'a@b.test',password:'x'});
  assert([401,403].includes(v.status));assert.equal(v.headers.has('Set-Cookie'),false);
 }
});
test('PKCE callback requires flow cookie; recovery cookie isolated; reset invokes provider',async()=>{
 const h=harness();
 assert.equal((await h.run('callback',{code:'fixture_code'})).status,400);
 const v=await h.run('callback',{code:'fixture_code'},{cookie:'__Host-cat-account-flow=recover.'+'A'.repeat(43)});
 assert.deepEqual(v.body,{recovery:true});
 const cookies=v.headers.get('Set-Cookie');
 assert(cookies.some(s=>s.startsWith('__Host-cat-account-recovery='+access)));
 assert(!cookies.some(s=>s.startsWith('__Host-cat-account-refresh='+refresh)));
 const recovery='__Host-cat-account-recovery='+access;
 assert.equal((await h.run('status',{}, {cookie:recovery})).status,401);
 assert.equal((await h.run('reset',{password:'newpassword123'},{cookie:sessionCookie})).status,401);
 assert.equal((await h.run('reset',{password:'newpassword123'},{cookie:recovery})).body.reset,true);
});
test('refresh and logout scoped; no provider detail or tokens in receipt',async()=>{
 const h=harness(),v=await h.run('refresh',{}, {cookie:sessionCookie});
 assert.deepEqual(v.body,{authenticated:true});
 const out=await h.run('logout',{}, {cookie:sessionCookie});
 assert.deepEqual(out.body,{authenticated:false,serverLogoutConfirmed:true});
 assert(h.calls.some(c=>c.path.endsWith('/auth/v1/logout?scope=local')));
 assert(out.headers.get('Set-Cookie').every(c=>c.includes('Max-Age=0')));
});
test('claim is hard closed until management and rollback readiness',async()=>{
 const h=harness();
 assert.equal((await h.run('claim',{code:workId+'.'+management,requestId},{cookie:sessionCookie})).status,503);
 assert.equal(h.calls.length,0);
});
test('claim actor server-derived, HMAC existing contract; response allowlisted',async()=>{
 const h=harness({claimReady:true}),v=await h.run('claim',{code:workId+'.'+management,requestId},{cookie:sessionCookie,'x-vercel-forwarded-for':'192.0.2.12'});
 assert.deepEqual(v.body,{itemId,publicId:workId,status:'claimed'});
 const p=h.calls.find(c=>c.path.endsWith('cat_account_claim'));
 assert.equal(p.body.p_actor,userId);assert.equal(p.body.p_session,sessionId);assert.equal(p.body.p_management_hash,credentialHash(workId,management,Buffer.from(secret,'hex')));
 assert.match(p.body.p_actor_bucket,/^[a-f0-9]{64}$/);assert.notEqual(p.body.p_actor_bucket,p.body.p_ip_bucket);
 assert(!JSON.stringify(p.body).includes(management));
 assert.equal((await h.run('claim',{code:workId+'.'+management,requestId,actor:randomUUID()},{cookie:sessionCookie})).status,400);
});
test('claim generic errors and malformed duplicate cookies fail closed',async()=>{
 const h=harness({claimReady:true,providerOverride:p=>p.endsWith('cat_account_claim')?response({error:'not_found'}):null});
 assert.deepEqual((await h.run('claim',{code:workId+'.'+management,requestId},{cookie:sessionCookie})).body,{error:'not_found'});
 assert.equal((await h.run('status',{}, {cookie:sessionCookie+'; __Host-cat-account-access='+access})).status,400);
});

test('recovery session persists across reload and logout is accurate',async()=>{
 const h=harness(),cookie='__Host-cat-account-recovery='+access;
 assert.deepEqual((await h.run('recovery-status',{}, {cookie})).body,{recovery:true});
 assert.equal((await h.run('login',{email:'a@b.test',password:'x'},{cookie})).status,409);
 assert.deepEqual((await h.run('logout',{}, {cookie})).body,{authenticated:false,serverLogoutConfirmed:true});
});
test('disabled feature still allows scoped logout with configured origin',async()=>{
 const h=harness({override:{CAT_ACCOUNT_ENABLED:'0'}});
 assert.equal((await h.run('status',{}, {cookie:sessionCookie})).status,503);
 assert.equal((await h.run('logout',{}, {cookie:sessionCookie})).body.serverLogoutConfirmed,true);
});
test('loopback Auth requires explicit test-only option, production defaults reject',async()=>{
 const h=harness({override:{SUPABASE_URL:'http://127.0.0.1:54321'}});
 assert.equal((await h.run('capabilities')).status,503);
 assert.equal(h.calls.length,0);
});

test('deployed factory default-off before configuration; invalid configuration fails closed',async()=>{
 const h=harness({deployed:true,override:{CAT_ACCOUNT_ORIGIN:undefined,CAT_ACCOUNT_ENABLED:undefined,CAT_ACCOUNT_SIGNUP_ENABLED:undefined}});
 assert.deepEqual((await h.run('capabilities',null,{},'GET')).body,{enabled:false,signup:false,claim:false});
 for(const action of ['signup','claim','save-private','submit-member','manage-member','withdraw-member'])assert.equal((await h.run(action)).status,503);
 assert.equal(h.calls.length,0);
 const invalid=harness({deployed:true,override:{CAT_ACCOUNT_ORIGIN:'https://bad.example.invalid/path'}});
 assert.equal((await invalid.run('capabilities',null,{},'GET')).status,503);assert.equal(invalid.calls.length,0);
});
test('deployed configured factory intake off retains member capability; no new writes or signup',async()=>{
 const h=harness({deployed:true,override:{CAT_ACCOUNT_ENABLED:'0',CAT_ACCOUNT_SIGNUP_ENABLED:'1'}});
 assert.deepEqual((await h.run('capabilities',null,{},'GET')).body,{enabled:true,signup:false,claim:false,private:true,member:true,intake:false,write:false});
 for(const action of ['signup','claim','save-private','import-one','update-private','submit-member','image-member','revise-story-member'])assert.equal((await h.run(action)).status,503);
 assert.equal(h.calls.length,0);
 const mode=await h.run('session-mode');assert.deepEqual(mode.body,{mode:'guest'});
 const status=await h.run('status',{}, {cookie:sessionCookie});assert.equal(status.status,200);assert.match(status.body.context,/^[a-f0-9]{64}$/);
});
