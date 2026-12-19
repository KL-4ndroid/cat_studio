import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {makeProductionCandidateCustomer} from '../cat-pay-production-customer.mjs';
import {makeProductionCandidateCustomerHandler} from '../cat-pay-production-customer-handler.mjs';
test('CFG05-E2 quote derives server policy, excludes encrypted context and rejects role/price override',async()=>{
 const review={reviewId:randomUUID(),mode:'production',credentialVersion:1,policyVersion:1,reviewed:true,policy:{unitPrice:800,homeShipping:80,freeShippingThreshold:1600,maxQuantity:5,leadDaysMin:7,leadDaysMax:14,atmExpiryDays:3,paymentMethods:['Credit','ATM']}},paletteVersion=randomUUID();
 const customer=makeProductionCandidateCustomer({mode:'disposable',secret:randomBytes(32),masterForKey:()=>null,repo:{context:async()=>({review,trustedPalette:{id:paletteVersion},credentialRow:{envelope:'secret'}}),create:async()=>{},detail:async()=>{}}});
 const q=await customer.quote({role:'guest'},{paletteVersion,quantity:2,payment:'Credit'});
 assert.equal(q.total,1600);assert.equal(q.shipping,0);assert.equal(q.externalPayments,false);assert(!JSON.stringify(q).includes('secret'));
 await assert.rejects(customer.quote({role:'guest'},{paletteVersion,quantity:2,payment:'Credit',total:1}),/invalid_fields/);
 await assert.rejects(customer.quote({role:'owner'},{paletteVersion,quantity:2,payment:'Credit'}),/forbidden/);
});
test('CFG05-E2 member failure cannot fall through to guest; client role is not authority',async()=>{
 const origin='https://candidate.invalid';let calls=0;
 const h=makeProductionCandidateCustomerHandler({mode:'disposable',origin,memberIdentity:async()=>{throw Error('unauthorized')},customer:{quote:async actor=>{calls++;return {role:actor.role}}}});
 async function request(action,body){let result;const res={setHeader(){},status(n){this.code=n;return this},json(v){result={status:this.code,body:v}}};await h({method:'POST',query:{action},headers:{host:'candidate.invalid',origin,'content-type':'application/json'},body},res);return result;}
 assert.equal((await request('candidate-member-quote',{})).status,401);assert.equal(calls,0);
 assert.equal((await request('candidate-guest-quote',{})).body.role,'guest');assert.equal(calls,1);
});

test('CFG05-E2B stable member binding is enforced at every member mutation, not supplied by body',async()=>{
 const id=randomUUID(),other=randomUUID(),sessionId=randomUUID(),origin='https://candidate.invalid';
 let userId=id,calls=0;
 const customer=makeProductionCandidateCustomer({mode:'disposable',secret:randomBytes(32),masterForKey:()=>null,repo:{context:async()=>{calls++;throw Error('policy_unavailable')},create:async()=>{},detail:async()=>{}}});
 const h=makeProductionCandidateCustomerHandler({mode:'disposable',origin,memberIdentity:async()=>({role:'member',userId,sessionId}),customer});
 async function req(action,body,binding){let out;const res={setHeader(){},status(n){this.code=n;return this},json(v){out={status:this.code,body:v}}};await h({method:'POST',query:{action:'candidate-member-'+action},headers:{host:'candidate.invalid',origin,'content-type':'application/json',...(binding?{'x-cat-candidate-binding':binding}:{})},body},res);return out;}
 const s=await req('session',{});assert.equal(s.status,200);assert.equal(s.body.binding.length,64);
 const b={paletteVersion:randomUUID(),quantity:1,payment:'Credit'};
 assert.equal((await req('quote',b)).status,409);userId=other;assert.equal((await req('quote',b,s.body.binding)).status,409);assert.equal(calls,0);
 userId=id;assert.equal((await req('quote',b,s.body.binding)).status,409);assert.equal(calls,1);
});
