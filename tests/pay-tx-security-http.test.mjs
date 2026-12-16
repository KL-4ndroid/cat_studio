// QA02 real HTTP boundary with synthetic injected Auth responses. Not a real Supabase test.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {makeTransactionHttp,localCandidateIdentity} from '../cat-pay-transaction-http.mjs';
import {makeLocalTxSession} from '../cat-pay-tx-local-auth.mjs';
const url='http://127.0.0.1:54321',anon='fixture-anon',serviceKey='fixture-service';
const emailA='cat-member-a@example.invalid',emailB='cat-member-b@example.invalid',emailO='cat-owner@example.invalid';
const users=new Map([emailA,emailB,emailO].map(email=>[email,{id:randomUUID(),email,email_confirmed_at:new Date().toISOString(),role:'authenticated',is_anonymous:false}]));
const tokens=new Map(),active=new Set(),calls=[];
let now=Date.now();
const encode=v=>Buffer.from(JSON.stringify(v)).toString('base64url');
const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json'}});
const provider=async(uri,opt)=>{
 const p=new URL(uri);assert.equal(p.origin,url);
 const token=opt.headers.Authorization?.slice(7);
 if(p.pathname==='/auth/v1/token'){
  const b=JSON.parse(opt.body),u=users.get(b.email);if(!u||b.password!=='synthetic-pass-123')return json({},401);
  const s=randomUUID(),t=encode({alg:'fixture'})+'.'+encode({sub:u.id,iss:url+'/auth/v1',aud:'authenticated',role:'authenticated',session_id:s,exp:Math.floor(Date.now()/1000)+3600})+'.fixture';
  tokens.set(t,{u,s});active.add(s);return json({access_token:t,expires_in:3600});
 }
 if(p.pathname==='/auth/v1/user'){const v=tokens.get(token);return v?json(v.u):json({},401);}
 if(p.pathname==='/rest/v1/rpc/cat_account_session_active'){assert.equal(token,serviceKey);const b=JSON.parse(opt.body);return json(active.has(b.p_session)&&[...tokens.values()].some(x=>x.s===b.p_session&&x.u.id===b.p_actor));}
 if(p.pathname==='/auth/v1/logout'){const v=tokens.get(token);if(v)active.delete(v.s);return json({});}
 throw Error('unexpected provider call');
};
test('QA02 HTTP local session, cross-account identity, forged role, origin, expiry and logout',async t=>{
 const identity=localCandidateIdentity({url,anon,serviceKey,fetcher:provider});
 const service={list:async a=>{calls.push(a);return {items:[]};},ownerSummary:async a=>{if(a.userId!==users.get(emailO).id)throw Error('forbidden');return {orders:0};},detail:async(id,a)=>{calls.push(a);return {id};}};
 let auth,api,origin;
 const server=createServer((req,res)=>req.url.startsWith('/api/pay-tx/auth?')?auth.handler(req,res):api(req,res));
 server.listen(0,'127.0.0.1');await once(server,'listening');origin='http://127.0.0.1:'+server.address().port;
 t.after(()=>new Promise(resolve=>server.close(resolve)));
 auth=makeLocalTxSession({url,anon,identity,service,origin,fetcher:provider,now:()=>now});
 api=makeTransactionHttp({service,identity:auth.authenticate,origin,now:()=>now});
 async function post(path,b,cookie='',headers={}){
  const r=await fetch(origin+'/api/pay-tx/'+path,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json',...(cookie?{Cookie:cookie}:{}),...headers},body:JSON.stringify(b)});
  return {status:r.status,body:await r.json(),cookie:r.headers.get('set-cookie'),cache:r.headers.get('cache-control')};
 }
 const login=(email,role,cookie='',headers={})=>post('auth?op=login',{email,role,password:'synthetic-pass-123'},cookie,headers);
 const a=await login(emailA,'member');assert.equal(a.status,200);assert.equal(a.body.userId,users.get(emailA).id);assert.match(a.cookie,/HttpOnly/);assert.match(a.cookie,/SameSite=Strict/);assert(!JSON.stringify(a.body).includes('access_token'));assert.match(a.cache,/no-store/);
 const ca=a.cookie.split(';')[0],idA=a.body.userId;
 assert.equal((await post('member?op=list',{cursor:null},ca,{'X-Cat-Expected-Member':idA})).status,200);
 assert.equal((await post('member?op=list',{cursor:null},ca)).status,401);
 assert.equal((await post('owner?op=summary',{},ca,{'X-Cat-Expected-Member':idA})).status,401);
 assert.equal((await login(emailA,'owner')).status,403);
 assert.equal((await login(emailB,'member','',{Origin:'https://other.invalid'})).status,403);
 assert.equal((await post('member?op=list',{cursor:null},ca,{Origin:'https://other.invalid','X-Cat-Expected-Member':idA})).status,403);
 assert.equal((await post('member?op=list',{cursor:null},ca,{Authorization:'Bearer forged','X-Cat-Expected-Member':idA})).status,403);
 const b=await login(emailB,'member',ca);assert.equal(b.status,200);const cb=b.cookie.split(';')[0];
 assert.equal((await post('member?op=list',{cursor:null},cb,{'X-Cat-Expected-Member':idA})).status,401);
 assert.equal((await post('member?op=list',{cursor:null},ca,{'X-Cat-Expected-Member':idA})).status,401);
 assert.equal((await post('member?op=list',{cursor:null},cb,{'X-Cat-Expected-Member':b.body.userId})).status,200);
 const session=[...tokens.values()].find(v=>v.u.id===b.body.userId);active.delete(session.s);
 assert.equal((await post('auth?op=session',{},cb)).body.authenticated,false);
 const o=await login(emailO,'owner');assert.equal(o.status,200);const co=o.cookie.split(';')[0];
 assert.equal((await post('owner?op=summary',{},co,{'X-Cat-Expected-Member':o.body.userId})).status,200);
 assert.equal((await post('auth?op=logout',{},co)).body.authenticated,false);
 assert.equal((await post('owner?op=summary',{},co,{'X-Cat-Expected-Member':o.body.userId})).status,401);
 const fresh=await login(emailA,'member');assert.equal(fresh.status,200);now+=1800001;
 assert.equal((await post('auth?op=session',{},fresh.cookie.split(';')[0])).body.authenticated,false);
});
