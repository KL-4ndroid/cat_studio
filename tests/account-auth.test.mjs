import test from 'node:test';
import assert from 'node:assert/strict';
import {verifiedAccountIdentity,requireAccountOrigin} from '../cat-account-auth.mjs';
const url='https://example.supabase.co';
const id='12345678-1234-1234-1234-123456789abc', sid='22345678-1234-1234-1234-123456789abc';
const claims={sub:id,session_id:sid,iss:url+'/auth/v1',aud:'authenticated',role:'authenticated',exp:Math.floor(Date.now()/1000)+600};
const jwt=(c=claims)=>'e30.'+Buffer.from(JSON.stringify(c)).toString('base64url')+'.synthetic';
const user={id,role:'authenticated',email:'fixture@example.invalid',email_confirmed_at:'2026-01-01T00:00:00Z',is_anonymous:false,user_metadata:{role:'owner'}};
const provider=(u=user,status=200)=>async()=>new Response(JSON.stringify(u),{status});
const options={url,anon:'fixture-anon',accessToken:jwt(),fetcher:provider(),checkSession:async()=>true};
const status=n=>e=>e.status===n;
test('verified provider identity only, no user metadata or email returned',async()=>{
 const identity=await verifiedAccountIdentity({...options,fetcher:async(path,init)=>{
  assert.equal(path,url+'/auth/v1/user');assert.equal(init.headers.Authorization,'Bearer '+jwt());assert.equal(init.headers.apikey,'fixture-anon');assert.equal(init.redirect,'error');return provider()();
 },checkSession:async v=>{assert.deepEqual(v,{userId:id,sessionId:sid});return true}});
 assert.deepEqual(identity,{userId:id,sessionId:sid});
});
test('unverified and anonymous provider accounts refused',async()=>{
 for(const u of [{...user,email_confirmed_at:null},{...user,is_anonymous:true},{...user,role:'service_role'}])await assert.rejects(verifiedAccountIdentity({...options,fetcher:provider(u)}),status(403));
});
test('provider rejection does not trust decoded JWT or check session',async()=>{
 let called=false;await assert.rejects(verifiedAccountIdentity({...options,fetcher:provider({},401),checkSession:async()=>{called=true;return true}}),status(401));assert.equal(called,false);
});
test('mismatched subject, issuer, audience, role, expired and missing session claims refused',async()=>{
 for(const delta of [{sub:sid},{iss:'https://other.supabase.co/auth/v1'},{aud:'other'},{role:'service_role'},{exp:0},{session_id:null}])await assert.rejects(verifiedAccountIdentity({...options,accessToken:jwt({...claims,...delta})}),status(401));
});
test('revoked or indeterminate session fails closed',async()=>{
 for(const v of [false,null,undefined,1])await assert.rejects(verifiedAccountIdentity({...options,checkSession:async()=>v}),status(401));
 await assert.rejects(verifiedAccountIdentity({...options,checkSession:undefined}),status(503));
 await assert.rejects(verifiedAccountIdentity({...options,checkSession:async()=>{throw Error('internal')}}),status(503));
});
test('bad input and unsafe provider URL rejected before network',async()=>{
 const fetcher=async()=>{assert.fail('unexpected network')};
 await assert.rejects(verifiedAccountIdentity({...options,accessToken:'not-jwt',fetcher}),status(401));
 await assert.rejects(verifiedAccountIdentity({...options,url:'https://example.supabase.co.evil.invalid',fetcher}),status(503));
});
test('provider limit and outage return generic status',async()=>{
 await assert.rejects(verifiedAccountIdentity({...options,fetcher:provider({},429)}),status(429));
 await assert.rejects(verifiedAccountIdentity({...options,fetcher:provider({},500)}),status(503));
 await assert.rejects(verifiedAccountIdentity({...options,fetcher:async()=>{throw Error('internal')}}),status(503));
});
test('exact configured HTTPS origin only, reject absent origin and cross-site',()=>{
 const origin='https://cat.example.invalid';assert.doesNotThrow(()=>requireAccountOrigin({headers:{origin}},origin));
 for(const headers of [{},{origin:origin+'.evil.invalid'},{origin,'sec-fetch-site':'cross-site'}])assert.throws(()=>requireAccountOrigin({headers},origin),status(403));
 assert.throws(()=>requireAccountOrigin({headers:{origin}},origin+'/path'),status(503));
});
