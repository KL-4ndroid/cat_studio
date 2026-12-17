import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {makePaymentConfigHandler} from '../cat-pay-config-handler.mjs';
import {openPaymentCredentials} from '../cat-pay-config-candidate.mjs';
const origin='https://example.invalid',url='https://synthetic.supabase.co',uid='00000000-0000-4000-8000-000000000001',sid='00000000-0000-4000-8000-000000000002',now=Math.floor(Date.now()/1000),master=randomBytes(32).toString('base64url');
const credentials={merchantId:'9000000001',hashKey:'SyntheticKey0001',hashIV:'SyntheticIV00001'};
const policy={unitPrice:800,homeShipping:80,freeShippingThreshold:null,maxQuantity:5,leadDaysMin:7,leadDaysMax:14,atmExpiryDays:3,paymentMethods:['Credit','ATM']};
const env={VERCEL_ENV:'production',CAT_PAY_CONFIG_ENABLED:'1',SUPABASE_URL:url,SUPABASE_ANON_KEY:'synthetic_anon',SUPABASE_SERVICE_ROLE_KEY:'synthetic_service_role_only_not_real_key',CAT_ACCOUNT_ORIGIN:origin,CAT_PAY_CONFIG_MASTER_KEY_V1:master};
const token=(amr=[{method:'password',timestamp:now}])=>'e30.'+Buffer.from(JSON.stringify({sub:uid,session_id:sid,iss:url+'/auth/v1',aud:'authenticated',role:'authenticated',exp:now+600,amr})).toString('base64url')+'.synthetic';
function fixture(extra={}){
 const states=Object.fromEntries(['stage','production'].map(mode=>[mode,{mode,version:0,configured:false,policyVersion:0,policy:null,verification:'not_verified',productionAvailable:false,acceptNewPayments:false,manufacturingReleased:false}]));
 const requests=[],envelopes=[];let owner=true,active=true,leak=false;
 const json=(v,status=200)=>new Response(JSON.stringify(v),{status});
 const fetcher=async(u,opts)=>{
  assert(u.startsWith(url+'/'));const path=u.slice(url.length),b=opts.body?JSON.parse(opts.body):null;requests.push(path);
  if(path==='/auth/v1/user')return json({id:uid,role:'authenticated',email:'owner@example.invalid',email_confirmed_at:'2026-01-01T00:00:00Z'});
  if(path.endsWith('/cat_account_session_active'))return json(active);
  assert.equal(opts.headers.Authorization,'Bearer '+env.SUPABASE_SERVICE_ROLE_KEY);assert.equal(b.p_user,uid);assert.equal(b.p_session,sid);
  if(!owner)return json({message:'cfg_forbidden'},400);
  const s=states[b.p_mode];assert(s);
  if(path.endsWith('_status'))return json({...s,...(leak?{secret:credentials}:{} )});
  if(path.endsWith('_save_credentials')){
   assert.deepEqual(Object.keys(b).sort(),['p_envelope','p_expected','p_mode','p_session','p_user']);assert(!JSON.stringify(b).includes(credentials.hashKey));
   if(b.p_expected!==s.version)return json({message:'cfg_conflict'},400);
   envelopes.push({mode:b.p_mode,envelope:b.p_envelope,version:s.version+1});s.version++;s.configured=true;return json(s);
  }
  if(path.endsWith('_save_policy')){if(b.p_expected!==s.policyVersion)return json({message:'cfg_conflict'},400);s.policyVersion++;s.policy=b.p_policy;return json(s)}
  throw Error('unexpected');
 };
 const handler=makePaymentConfigHandler({env:{...env,...extra},fetcher,now:()=>now});
 async function call(action,body,over={}){
  let status,output;const headers={};
  const res={setHeader(k,v){headers[k]=v},status(s){status=s;return this},json(v){output=v;return this}};
  await handler({method:'POST',query:{action},body,headers:{host:'example.invalid',origin,'content-type':'application/json',authorization:'Bearer '+token(),...over}},res);
  assert.match(headers['Cache-Control'],/no-store/);return {status,body:output};
 }
 return {call,requests,envelopes,deny(){owner=false},revoke(){active=false},leak(){leak=true}};
}
test('CFG handler verifies owner, encrypts before RPC, redacts readback and never activates',async()=>{
 const f=fixture();
 f.leak();const s=await f.call('status',{mode:'stage'});assert.equal(s.status,200);assert(!JSON.stringify(s.body).includes(credentials.hashKey));assert(!Object.hasOwn(s.body,'secret'));
 const saved=await f.call('save-credentials',{mode:'stage',expected:0,credentials});assert.equal(saved.status,200);assert.equal(saved.body.version,1);
 assert.deepEqual(openPaymentCredentials({...f.envelopes[0],keyId:'v1',master}),credentials);
 assert.equal((await f.call('save-credentials',{mode:'stage',expected:0,credentials})).status,409);
 assert.equal((await f.call('status',{mode:'production'})).body.version,0);
 const p=await f.call('save-policy',{mode:'production',expected:0,policy});assert.equal(p.status,200);assert.equal(p.body.policyVersion,1);assert.equal(p.body.acceptNewPayments,false);
 assert.equal((await f.call('enable',{mode:'production'})).status,404);
 assert.equal((await f.call('save-policy',{mode:'production',expected:1,policy:{...policy,acceptNewPayments:true}})).status,400);
});
test('CFG handler rejects stale password, cross-origin, wrong host, missing key and inactive actor',async()=>{
 const f=fixture(),b={mode:'stage',expected:0,credentials};
 assert.equal((await f.call('save-credentials',b,{origin:'https://evil.invalid'})).status,403);
 assert.equal((await f.call('save-credentials',b,{host:'evil.invalid'})).status,403);
 assert.equal((await f.call('save-credentials',b,{authorization:'Bearer '+token([{method:'password',timestamp:now-301}])})).body.error,'cfg_reauthentication_required');
 assert.equal((await f.call('save-credentials',b,{authorization:'Bearer '+token([{method:'otp',timestamp:now}])})).body.error,'cfg_reauthentication_required');
 assert.equal(f.envelopes.length,0);
 f.deny();assert.equal((await f.call('save-credentials',b)).status,403);
 f.revoke();assert.equal((await f.call('status',{mode:'stage'})).status,401);
 const absent=fixture({CAT_PAY_CONFIG_MASTER_KEY_V1:''});assert.equal((await absent.call('status',{mode:'stage'})).body.encryptionReady,false);assert.equal((await absent.call('save-credentials',b)).status,503);assert.equal(absent.envelopes.length,0);
 const off=fixture({CAT_PAY_CONFIG_ENABLED:'0'});assert.equal((await off.call('status',{mode:'stage'})).status,404);assert.equal(off.requests.length,0);
 const preview=fixture({VERCEL_ENV:'preview'});assert.equal((await preview.call('status',{mode:'stage'})).status,404);assert.equal(preview.requests.length,0);
});
