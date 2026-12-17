import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {Readable} from 'node:stream';
import {checkMac} from '../cat-ecpay-checkout.mjs';
import {makeOfficialStageHandler,makeStageQueryTransport} from '../cat-pay-official-stage-handler.mjs';
const url='https://synthetic.supabase.co',origin='https://cat.example.invalid',uid=randomUUID(),sid=randomUUID(),id=randomUUID(),trade='CTS0123456789ABCDEF';
const cfg={mode:'stage',merchantId:'3002607',hashKey:'SyntheticKey0001',hashIV:'SyntheticIV00001',origin};
const env={VERCEL_ENV:'production',CAT_PAY_OFFICIAL_STAGE_ENABLED:'1',CAT_PAY_OFFICIAL_STAGE_QUERY_ENABLED:'1',SUPABASE_URL:url,SUPABASE_ANON_KEY:'synthetic_anon',SUPABASE_SERVICE_ROLE_KEY:'synthetic_service_role_only_not_real_key',CAT_ACCOUNT_ORIGIN:origin,CAT_PAY_STAGE_HASH_KEY:cfg.hashKey,CAT_PAY_STAGE_HASH_IV:cfg.hashIV};
const token='e30.'+Buffer.from(JSON.stringify({sub:uid,session_id:sid,iss:url+'/auth/v1',aud:'authenticated',role:'authenticated',exp:Math.floor(Date.now()/1000)+600})).toString('base64url')+'.synthetic';
const fields={MerchantID:'3002607',MerchantTradeNo:trade,TradeAmt:'880',TradeNo:'1234567890',PaymentType:'ATM_TAISHIN',RtnCode:'2',BankCode:'812',vAccount:'0000000000000000',ExpireDate:'2027/01/03'};
const raw=f=>new URLSearchParams({...f,CheckMacValue:checkMac(f,cfg)}).toString();
function fixture(extra={}){
 const attempt={id,tradeNo:trade,tradeDate:'2026/12/31 10:00:00',merchantId:'3002607',total:880,payment:'ATM',atmExpiryDays:3,mode:'stage',state:'awaiting_stage_payment',manufacturingReleased:false,canPersistPayment:false,evidence:[]};
 const calls=[];let denied=false,dbFail=false,limit=false;
 const json=(v,status=200)=>new Response(JSON.stringify(v),{status});
 const fetcher=async(u,o)=>{
  calls.push(u);
  if(u.startsWith('https://payment-stage.ecpay.com.tw/')){assert.equal(u,'https://payment-stage.ecpay.com.tw/Cashier/QueryPaymentInfo');assert.equal(o.redirect,'error');return new Response(raw({...fields,RtnCode:'1'}));}
  assert(u.startsWith(url+'/'));
  if(u.endsWith('/auth/v1/user'))return json({id:uid,role:'authenticated',email:'owner@example.invalid',email_confirmed_at:'2026-01-01T00:00:00Z'});
  if(u.endsWith('/cat_account_session_active'))return json(true);
  const b=JSON.parse(o.body);
  if(u.endsWith('_record')){assert(!JSON.stringify(b).includes(fields.vAccount));return dbFail?json({message:'secret upstream error'},500):json('recorded');}
  if(u.endsWith('_by_trade'))return json(attempt);
  assert.equal(b.p_user,uid);assert.equal(b.p_session,sid);
  if(denied)return json({message:'stage_forbidden'},400);
  if(u.endsWith('_reserve_query')&&limit)return json({message:'stage_limit'},400);
  return json(attempt);
 };
 const handler=makeOfficialStageHandler({env:{...env,...extra},fetcher});
 async function call(action,body,{headers={},stream=false}={}){
  const notice=action.endsWith('-notice'),req=stream?Readable.from([Buffer.from(body)]):{body};
  Object.assign(req,{method:'POST',query:{action},headers:{host:'cat.example.invalid','content-type':notice?'application/x-www-form-urlencoded':'application/json',...(notice?{}:{origin,authorization:'Bearer '+token}),...headers}});
  let status,output;const res={setHeader(){},status(s){status=s;return this},json(v){output=v;return this},send(v){output=v;return this}};
  await handler(req,res);return {status,body:output};
 }
 return {call,calls,deny(){denied=true},fail(){dbFail=true},limit(){limit=true}};
}
test('stage HTTP raw callback accepts signed bytes only, durable ACK and redacted errors',async()=>{
 const f=fixture();
 assert.equal((await f.call('atm-notice',raw(fields),{stream:true})).body,'1|OK');
 const before=f.calls.length;
 assert.equal((await f.call('atm-notice',{...fields})).status,400);
 assert.equal((await f.call('atm-notice',raw(fields)+'&RtnCode=2')).status,400);
 assert.equal((await f.call('atm-notice',raw(fields).replace('TradeAmt=880','TradeAmt=881'))).status,400);
 assert.equal(f.calls.length,before);
 f.fail();assert.deepEqual(await f.call('atm-notice',raw(fields)),{status:503,body:{error:'stage_unavailable'}});
});
test('stage HTTP only same-origin owner, fixed query after reservation, default-off',async()=>{
 const f=fixture();
 assert.equal((await f.call('create',{requestId:id,payment:'ATM'},{headers:{origin:'https://evil.invalid'}})).status,403);
 assert.equal(f.calls.length,0);
 assert.equal((await f.call('create',{requestId:id,payment:'ATM'})).status,200);
 const q=await f.call('query',{id,kind:'atm'});assert.equal(q.status,200);assert.equal(q.body.classification,'atm_query_unverified');assert.equal(q.body.canPersistPayment,false);
 assert(f.calls.findIndex(x=>x.endsWith('_reserve_query'))<f.calls.findIndex(x=>x.startsWith('https://payment-stage.ecpay.com.tw/')));
 f.limit();const count=f.calls.filter(x=>x.startsWith('https://payment-stage.ecpay.com.tw/')).length;assert.equal((await f.call('query',{id,kind:'atm'})).status,429);assert.equal(f.calls.filter(x=>x.startsWith('https://payment-stage.ecpay.com.tw/')).length,count);
 f.deny();assert.equal((await f.call('read',{id})).status,403);
 const off=fixture({CAT_PAY_OFFICIAL_STAGE_ENABLED:'0'});assert.equal((await off.call('atm-notice',raw(fields))).status,404);assert.equal(off.calls.length,0);
 const noQuery=fixture({CAT_PAY_OFFICIAL_STAGE_QUERY_ENABLED:'0'});assert.equal((await noQuery.call('query',{id,kind:'atm'})).status,503);assert(!noQuery.calls.some(x=>x.endsWith('_reserve_query')));
});
test('stage transport refuses production, redirects and oversized responses',async()=>{
 const request={url:'https://payment-stage.ecpay.com.tw/Cashier/QueryPaymentInfo',fields:{MerchantID:'3002607',MerchantTradeNo:trade,TimeStamp:'1',CheckMacValue:'synthetic'}};
 let called=0;const transport=makeStageQueryTransport(async()=>{called++;return new Response('a'.repeat(32769))});
 await assert.rejects(transport({...request,url:'https://payment.ecpay.com.tw/Cashier/QueryPaymentInfo'}),/stage_invalid/);assert.equal(called,0);
 await assert.rejects(transport(request),/stage_unavailable/);assert.equal(called,1);
 const redirect=makeStageQueryTransport(async()=>new Response(null,{status:302,headers:{Location:'https://payment.ecpay.com.tw'}}));await assert.rejects(redirect(request),/stage_unavailable/);
});
