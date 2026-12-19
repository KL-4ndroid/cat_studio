import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {sealLivePrivate,openLivePrivate,liveInputMac} from '../cat-pay-live-private.mjs';
import {liveSignedForm,livePaymentReceipt,liveATMReceipt,liveCreditReceipt,liveCreditQuery,liveCreditAction} from '../cat-pay-live-provider.mjs';
import {sealPaymentCredentials} from '../cat-pay-config-candidate.mjs';
import {checkMac,verifyMac} from '../cat-ecpay-checkout.mjs';
import {makeLiveQueryTransport} from '../cat-pay-live-repository.mjs';
const master=randomBytes(32).toString('base64url'),keyId='test',credentials={merchantId:'9000000001',hashKey:'SyntheticKey0001',hashIV:'SyntheticIV00001'};
const row={mode:'production',version:1,envelope:sealPaymentCredentials({mode:'production',version:1,keyId,master,credentials})};
const a={orderId:randomUUID(),reviewId:randomUUID(),mode:'production',merchantId:credentials.merchantId,tradeNo:'CL0123456789ABCDEF',total:880,payment:'Credit',tradeDate:'2026/12/18 00:00:00',atmExpiryDays:3,credentialVersion:1,policyVersion:1,policyHash:'a'.repeat(64),manufacturingReleased:false};
const ctx={attempt:a,credentialRow:row},key=()=>master;
test('batch A recipient ciphertext AAD and keyed retry digest',()=>{
 const id=randomUUID(),value={name:'synthetic customer',address:'example.invalid'},p={id,purpose:'recipient',keyId,master,value};
 const e=sealLivePrivate(p);assert(!JSON.stringify(e).includes(value.name));assert.deepEqual(openLivePrivate({id,purpose:p.purpose,envelope:e,masterForKey:key}),value);
 assert.throws(()=>openLivePrivate({id:randomUUID(),purpose:p.purpose,envelope:e,masterForKey:key}),/private_data_unavailable/);
 assert.throws(()=>openLivePrivate({id,purpose:'atm_account',envelope:e,masterForKey:key}),/private_data_unavailable/);
 const secret=randomBytes(32);assert.equal(liveInputMac(secret,id,{},value,{}),liveInputMac(secret,id,{},value,{}));assert.notEqual(liveInputMac(secret,id,{},value,{}),liveInputMac(secret,id,{}, {...value,name:'other'},{}));
});
test('batch A production signed form, historical credential and signed receipt, no network',()=>{
 const f=liveSignedForm(ctx,key,'https://checkout.example.invalid');assert.equal(f.fields.NeedExtraPaidInfo,'Y');assert(verifyMac(f.fields,credentials));
 const raw={MerchantID:a.merchantId,MerchantTradeNo:a.tradeNo,TradeAmt:'880',TradeNo:'12345',PaymentType:'Credit_CreditCard',PaymentDate:'2026/12/18 00:01:00',RtnCode:'1',SimulatePaid:'0',gwsr:'987654'};
 const signed=new URLSearchParams({...raw,CheckMacValue:checkMac(raw,credentials)}).toString();
 assert.equal(livePaymentReceipt(ctx,key,'return_url',signed).creditRef,'987654');
 assert.throws(()=>livePaymentReceipt(ctx,key,'return_url',signed.replace('TradeAmt=880','TradeAmt=1')),/evidence_mismatch/);
 const atm={...ctx,attempt:{...a,payment:'ATM'}};const form=liveSignedForm(atm,key,'https://checkout.example.invalid');assert.equal(form.fields.ExpireDate,'3');assert(verifyMac(form.fields,credentials));
 const n={MerchantID:a.merchantId,MerchantTradeNo:a.tradeNo,TradeAmt:'880',TradeNo:'12346',PaymentType:'ATM_TAISHIN',RtnCode:'2',BankCode:'812',vAccount:'12345678901234',ExpireDate:'2026/12/21'};
 const receipt=liveATMReceipt(atm,key,new URLSearchParams({...n,CheckMacValue:checkMac(n,credentials)}).toString(),{keyId,master});assert.equal(receipt.expiresOn,'2026-12-21');assert(!JSON.stringify(receipt).includes(n.vAccount));
});
test('batch A credit authorization detail, capture/refund separation, fixed endpoints',async()=>{
 const v={...ctx,creditRef:'987654'};
 const q=liveCreditQuery(v,key,'123456');assert(verifyMac(q.fields,credentials));assert.equal(q.fields.CreditRefundId,'987654');
 const response={RtnMsg:'',RtnValue:{TradeID:'987654',amount:'880',clsamt:'880',status:'已關帳',close_data:[{sno:'123',amount:'880',status:'已關帳'},{sno:'124',amount:'-880',status:'已關帳'}]}};
 const e=liveCreditReceipt(v,key,JSON.stringify(response));assert.deepEqual(e.detail,{state:'closed',captured:880,refunded:880});
 assert.throws(()=>liveCreditReceipt(v,key,JSON.stringify({...response,RtnValue:{...response.RtnValue,TradeID:'111'}})),/credit_detail_unverified/);
 const action=liveCreditAction({...v,actionId:randomUUID(),action:'R',providerTradeNo:'12345'},key);assert(verifyMac(action.fields,credentials));let calls=0;
 const transport=makeLiveQueryTransport(async()=>{calls++;return new Response('ok')});await assert.rejects(transport(action),/query_unavailable/);assert.equal(calls,0);assert.equal(await transport(q),'ok');assert.equal(calls,1);
});

test('batch A HTTP boundary: callback raw only, no guest downgrade, fresh member binding, no mutation dispatch',async()=>{
 const {makeLivePaymentHandler}=await import('../cat-pay-live-handler.mjs');
 const origin='https://checkout.example.invalid',userId=randomUUID(),sessionId=randomUUID();let who=userId,calls=0;
 const h=makeLivePaymentHandler({origin,bindingSecret:randomBytes(32),identity:async(t,role)=>{if(t==='bad')throw Error('unauthorized');return {role,userId:who,sessionId}},core:{quote:async()=>{calls++;return {total:880}},notice:async()=>{calls++;return '1|OK'}}});
 async function req(action,body,headers={}){let out;const res={setHeader(){},status(n){this.n=n;return this},json(v){out={status:this.n,body:v}},send(v){out={status:this.n,body:v}}};await h({method:'POST',query:{action},headers:{host:'checkout.example.invalid',origin,'content-type':'application/json',...headers},body},res);return out;}
 assert.equal((await req('member-quote',{}, {authorization:'Bearer bad'})).status,401);
 const s=await req('member-session',{}, {authorization:'Bearer valid'});assert.equal(s.status,200);
 assert.equal((await req('member-quote',{}, {authorization:'Bearer valid','x-cat-live-binding':s.body.binding})).status,200);
 who=randomUUID();assert.equal((await req('member-quote',{}, {authorization:'Bearer valid','x-cat-live-binding':s.body.binding})).status,409);
 assert.equal((await req('guest-quote',{}, {authorization:'Bearer valid'})).status,403);
 assert.equal((await req('guest-form',{})).status,503);assert.equal((await req('owner-reserveCreditAction',{})).status,404);
 assert.equal((await req('payment-notice',{}, {'content-type':'application/x-www-form-urlencoded'})).status,400);
 assert.equal((await req('payment-notice','signed=raw', {'content-type':'application/x-www-form-urlencoded',origin:undefined})).body,'1|OK');assert.equal(calls,2);
});

test('batch B1 readiness signature is bound to code, origin and approved policy; missing key cannot arm',async()=>{
 const {generateKeyPairSync,sign}=await import('node:crypto'),{makeLiveRelease}=await import('../cat-pay-live-release.mjs'),{canonical,sha256}=await import('../cat-gallery-contract.mjs');
 const {publicKey,privateKey}=generateKeyPairSync('ed25519'),origin='https://checkout.example.invalid',commit='a'.repeat(40),policy={unitPrice:800,homeShipping:80,freeShippingThreshold:null,maxQuantity:5,leadDaysMin:3,leadDaysMax:7,atmExpiryDays:3,paymentMethods:['Credit','ATM']};
 const gate={revision:0,state:'paused',approvalId:null,expiresAt:null,attestationHash:null,acceptNewPayments:false,manufacturingReleased:false};
 const repo={release_context:async()=>({credentialVersion:1,policyVersion:1,policy,gate}),release_apply:async()=>gate};
 const t=Date.now(),manifest={scope:'production',approvalId:randomUUID(),commit,origin,credentialVersion:1,policyVersion:1,policyHash:sha256(canonical(policy)),commercialHash:'b'.repeat(64),privacyHash:'c'.repeat(64),retentionDays:30,issuedAt:new Date(t).toISOString(),expiresAt:new Date(t+600000).toISOString(),evidence:Object.fromEntries(['officialStage','backup','recovery','merchantEligibility','security','runtime','independentOwnerApproval'].map(x=>[x,'d'.repeat(64)]))};
 const attestation={manifest,signature:sign(null,Buffer.from(canonical(manifest)),privateKey).toString('base64url')},actor={role:'owner',userId:randomUUID(),sessionId:randomUUID()},event={eventId:randomUUID(),expected:0,kind:'prepare',attestation,confirmation:'REVIEW'};
 const service=makeLiveRelease({repo,verificationKey:publicKey,commit,origin,now:()=>t});assert.deepEqual(await service.apply(actor,event),gate);
 for(const patch of [{commit:'e'.repeat(40)},{origin:'https://other.example.invalid'},{retentionDays:2},{credentialVersion:2}])await assert.rejects(service.apply(actor,{...event,attestation:{...attestation,manifest:{...manifest,...patch}}}),/readiness_required/);
 await assert.rejects(makeLiveRelease({repo,commit,origin,now:()=>t}).apply(actor,event),/readiness_required/);
});

test('batch B2 owner gate and review routing require owner; member claim has binding',async()=>{
 const {makeLivePaymentHandler}=await import('../cat-pay-live-handler.mjs');
 const origin='https://checkout.example.invalid',userId=randomUUID(),sessionId=randomUUID();let calls=[];
 const h=makeLivePaymentHandler({origin,bindingSecret:randomBytes(32),identity:async(t,role,fresh)=>{calls.push([role,fresh]);return {role,userId,sessionId}},core:{claim:async()=>({ok:true}),reviewWork:async()=>({manufacturingReleased:false})},release:{read:async()=>({state:'paused'}),apply:async()=>({state:'paused'})}});
 async function req(action,body,headers={}){let out;const res={setHeader(){},status(n){this.n=n;return this},json(v){out={status:this.n,body:v}}};await h({method:'POST',query:{action},headers:{host:'checkout.example.invalid',origin,'content-type':'application/json',authorization:'Bearer valid',...headers},body},res);return out;}
 assert.equal((await req('member-review',{})).status,404);
 assert.equal((await req('owner-review',{})).status,200);assert.deepEqual(calls.at(-1),['owner',true]);
 assert.equal((await req('owner-release',{kind:'pause'})).status,200);assert.deepEqual(calls.at(-1),['owner',false]);
 assert.equal((await req('owner-release',{kind:'arm'})).status,200);assert.deepEqual(calls.at(-1),['owner',true]);
 const s=await req('member-session',{});assert.equal((await req('member-claim',{})).status,409);
 assert.equal((await req('member-claim',{}, {'x-cat-live-binding':s.body.binding})).status,200);
});

test('CFG06-B3 composed runtime: verified cookie only, default closed, no provider dispatch',async()=>{
 const {makeLiveRuntime}=await import('../cat-pay-live-runtime.mjs');
 const origin='https://checkout.example.invalid',url='https://example.supabase.co',userId=randomUUID(),sessionId=randomUUID();
 const token='e30.'+Buffer.from(JSON.stringify({sub:userId,iss:url+'/auth/v1',aud:'authenticated',role:'authenticated',session_id:sessionId,exp:Math.floor(Date.now()/1000)+60})).toString('base64url')+'.signature';
 const cookie='__Host-cat-account-access='+token;
 let active=true,dbCalls=0;
 const fetcher=async(path,opts)=>{
  if(path===url+'/auth/v1/user'){assert.equal(opts.headers.Authorization,'Bearer '+token);return new Response(JSON.stringify({id:userId,role:'authenticated',is_anonymous:false,email:'synthetic@example.invalid',email_confirmed_at:'2026-12-18T00:00:00Z'}));}
  if(path===url+'/rest/v1/rpc/cat_account_session_active'){assert.deepEqual(JSON.parse(opts.body),{p_actor:userId,p_session:sessionId});return new Response(JSON.stringify(active));}
  dbCalls++;throw Error('unexpected network');
 };
 const h=makeLiveRuntime({url,origin,anon:'synthetic-anon',serviceKey:'s'.repeat(40),commit:'a'.repeat(40),fetcher,guestSecret:randomBytes(32),inputSecret:randomBytes(32),bindingSecret:randomBytes(32),masterForKey:()=>master,piiKey:keyId,piiMasterForKey:()=>master});
 async function req(action,headers={},body={}){let out;const res={setHeader(){},status(n){this.n=n;return this},json(v){out={status:this.n,body:v}},send(v){out={status:this.n,body:v}}};await h({method:'POST',query:{action},headers:{host:'checkout.example.invalid',origin,'content-type':'application/json',...headers},body},res);return out;}
 const result=await req('member-session',{cookie});assert.equal(result.status,200);assert.match(result.body.binding,/^[a-f0-9]{64}$/);
 assert.equal((await req('member-session',{cookie:cookie+'; '+cookie})).status,401);
 assert.equal((await req('member-session',{cookie,authorization:'Bearer '+token})).status,403);
 assert.equal((await req('member-session',{cookie,origin:'https://other.invalid'})).status,403);
 assert.equal((await req('guest-quote',{}, {paletteVersion:randomUUID(),quantity:1,payment:'Credit'})).status,503);
 assert.equal((await req('guest-form')).status,503);
 active=false;assert.equal((await req('member-session',{cookie})).status,401);
 assert.equal(dbCalls,0);
});
