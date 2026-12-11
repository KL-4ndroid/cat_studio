// Real isolated Supabase Auth + Mailpit, no real addresses or external mail.
// BFF receives synthetic same-origin requests, provider is the actual local stack.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomUUID,randomBytes} from 'node:crypto';
import {makeAccountHandler} from '../cat-account-api.mjs';
const cfg=JSON.parse(fs.readFileSync(process.env.CAT_LOCAL_STATUS,'utf8'));
assert.equal(cfg.API_URL,'http://127.0.0.1:54321');
assert.match(cfg.DB_URL,/^postgresql:\/\/postgres:[^@]+@127\.0\.0\.1:54322\/postgres$/);
const origin='https://account-ci.example.invalid', mailpit='http://127.0.0.1:54324';
const env={CAT_ACCOUNT_ENABLED:'1',CAT_ACCOUNT_SIGNUP_ENABLED:'1',CAT_ACCOUNT_ORIGIN:origin,SUPABASE_URL:cfg.API_URL,SUPABASE_ANON_KEY:cfg.ANON_KEY,SUPABASE_SERVICE_ROLE_KEY:cfg.SERVICE_ROLE_KEY,GALLERY_MANAGEMENT_SECRET:randomBytes(32).toString('hex')};
const handler=makeAccountHandler({env,allowLoopback:true,claimReady:false});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function browser(initial=[]){
 const jar=new Map(initial);
 return {jar,async call(action,body={},extra={}){
  const headers=new Map(),out={};
  const res={setHeader:(k,v)=>headers.set(k,v),getHeader:k=>headers.get(k),status:n=>(out.status=n,res),json:v=>(out.body=v,res)};
  await handler({method:'POST',query:{action},body,headers:{origin,'content-type':'application/json',cookie:[...jar].map(([k,v])=>k+'='+v).join('; '),...extra}},res);
  for(const line of headers.get('Set-Cookie')||[]){
   assert.match(line,/; HttpOnly; Secure; SameSite=Lax$/);
   const [pair]=line.split(';'),i=pair.indexOf('=');
   if(line.includes('Max-Age=0;'))jar.delete(pair.slice(0,i));else jar.set(pair.slice(0,i),pair.slice(i+1));
  }
  assert.match(headers.get('Cache-Control'),/no-store/);
  return out;
 }};
}
function expect(result,code,label){assert.equal(result.status,code,label+': '+(result.body?.error||'unexpected status'));}
async function mailLink(email,seen){
 for(let i=0;i<60;i++){
  const res=await fetch(mailpit+'/api/v1/messages',{redirect:'error',signal:AbortSignal.timeout(5000)});
  assert(res.ok,'Mailpit list unavailable');const list=await res.json();
  const msg=list.messages?.find(m=>!seen.has(m.ID)&&m.To?.some(t=>t.Address?.toLowerCase()===email.toLowerCase()));
  if(msg){
   seen.add(msg.ID);
   const detail=await fetch(mailpit+'/api/v1/message/'+encodeURIComponent(msg.ID),{redirect:'error',signal:AbortSignal.timeout(5000)});
   assert(detail.ok,'Mailpit message unavailable');const mail=await detail.json();
   const content=String(mail.Text||'')+'\n'+String(mail.HTML||'').replaceAll('&amp;','&');
   const match=content.match(/http:\/\/(?:127\.0\.0\.1|localhost):54321\/auth\/v1\/verify\?[^"'<>\s]+/);
   assert(match,'expected local Auth verification link in synthetic mail');
   const link=new URL(match[0]);assert.equal(link.protocol,'http:');assert(['127.0.0.1','localhost'].includes(link.hostname));assert.equal(link.port,'54321');assert.equal(link.pathname,'/auth/v1/verify');link.hostname='127.0.0.1';
   const verified=await fetch(link,{redirect:'manual',signal:AbortSignal.timeout(10000)});
   assert([302,303,307].includes(verified.status),'local Auth verification did not redirect');
   const target=new URL(verified.headers.get('location'));
   assert.equal(target.origin,origin);assert.equal(target.pathname,'/account.html');assert.equal(target.hash,'');
   const codes=target.searchParams.getAll('code');assert.equal(codes.length,1);assert(codes[0]&&!target.searchParams.has('error'));
   return codes[0];
  }
  await delay(250);
 }
 assert.fail('synthetic Auth email not received in Mailpit');
}
const b=browser(),email='cat-account-'+randomUUID()+'@example.test',password=randomBytes(24).toString('hex'),newPassword=randomBytes(24).toString('hex'),seen=new Set();
expect(await b.call('capabilities'),200,'capabilities');
expect(await b.call('signup',{email,password}),200,'signup request');
const flowSnapshot=[...b.jar];
assert(flowSnapshot.some(([k,v])=>k==='__Host-cat-account-flow'&&v.startsWith('signup.')));
const pending=await browser().call('login',{email,password});
assert([401,403].includes(pending.status),'unconfirmed account must not log in');
const code=await mailLink(email,seen);
expect(await browser().call('callback',{code}),400,'missing verifier rejected');
const confirmed=await b.call('callback',{code});expect(confirmed,200,'PKCE verification');assert.deepEqual(confirmed.body,{authenticated:true});
expect(await browser(flowSnapshot).call('callback',{code}),400,'provider code replay rejected');
expect(await b.call('status'),200,'verified login');
expect(await b.call('refresh'),200,'real refresh');
const oldJar=[...b.jar];
const out=await b.call('logout');expect(out,200,'logout');assert.equal(out.body.serverLogoutConfirmed,true);assert.equal(b.jar.size,0);
expect(await browser(oldJar).call('status'),401,'logged-out token denied');
console.log('PASS real signup, Mailpit verification, PKCE replay rejection, refresh and logout');
await delay(1200);
expect(await b.call('recover',{email}),200,'recovery request');
const recoveryFlow=[...b.jar],resetCode=await mailLink(email,seen);
const recovered=await b.call('callback',{code:resetCode});expect(recovered,200,'recovery callback');assert.deepEqual(recovered.body,{recovery:true});
expect(await browser(recoveryFlow).call('callback',{code:resetCode}),400,'recovery code replay rejected');
expect(await b.call('status'),401,'recovery token cannot authenticate as normal member');
expect(await b.call('recovery-status'),200,'recovery status');
expect(await b.call('reset',{password:newPassword}),200,'password reset');
assert.equal(b.jar.size,0);
expect(await b.call('login',{email,password}),401,'old password rejected');
expect(await b.call('login',{email,password:newPassword}),200,'new password login');
expect(await b.call('status'),200,'new password session');
expect(await b.call('logout'),200,'final logout');
console.log('PASS real password recovery Mailpit, isolated recovery session, reset and old-password rejection');
