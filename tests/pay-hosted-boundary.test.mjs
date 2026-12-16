// Prepared for grouped acceptance; no network, no hosted DB, no credentials.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {hostedCapabilities,disabledHostedHandler,hostedContext,makeHostedReadCandidate} from '../cat-pay-hosted-boundary.mjs';
const secret='synthetic-isolated-test-secret-not-a-real-key',origin='https://example.invalid';
const member={role:'member',userId:randomUUID(),sessionId:randomUUID()},owner={role:'owner',userId:randomUUID(),sessionId:randomUUID()};
function response(){return {headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},json(v){this.value=v;return this;}};}
const o={mode:'hosted-read-candidate',id:randomUUID(),total:880,quantity:1,payment:'Credit',createdAt:'2026-12-16T00:00:00Z',state:{paymentState:'pending',workState:'unreviewed'},guestHash:'PRIVATE',recipient:{email:'private@example.invalid'}};
const req=(action,body,context=hostedContext(secret,member))=>({method:'POST',query:{action},body,headers:{origin,'content-type':'application/json','x-cat-account-context':context}});
test('deployed discovery stays disabled and no writes are routed',()=>{
 assert.equal(hostedCapabilities().enabled,false);
 const r=response();disabledHostedHandler({method:'GET',query:{action:'capabilities'}},r);assert.equal(r.code,200);assert.equal(r.value.checkout,false);
 for(const action of ['member-list','create','callback','refund','release']){const r=response();disabledHostedHandler(req(action,{}),r);assert.equal(r.code,404);}
});
test('isolated read boundary uses verified actor, context and strict projection; candidate data cannot be promoted',async()=>{
 let called=0,source=o;
 const readService={mode:'hosted-read-candidate',listOwned:async(actor)=>{called++;assert.equal(actor.userId,member.userId);return [source];},detailOwned:async()=>source,ownerQueue:async(actor)=>{assert.equal(actor.role,'owner');return [source];},ownerSummary:async()=>({mode:'hosted-read-candidate',awaitingPayment:1,awaitingReview:0,making:0,shipped:0,awaitingReconcile:0,awaitingRefund:0,exceptions:0})};
 const handler=makeHostedReadCandidate({identity:{customer:async()=>member,owner:async()=>owner},readService,origin,serviceSecret:secret});
 let r=response();await handler(req('member-list',{cursor:null}),r);assert.equal(r.code,200);assert(!JSON.stringify(r.value).includes('PRIVATE'));assert(!JSON.stringify(r.value).includes('private@example.invalid'));
 r=response();await handler(req('member-list',{cursor:null},'0'.repeat(64)),r);assert.equal(r.code,409);assert.equal(called,1);
 r=response();const bad=req('member-list',{cursor:null});bad.headers.origin='https://other.invalid';await handler(bad,r);assert.equal(r.code,403);assert.equal(called,1);
 r=response();await handler(req('member-list',{cursor:null,userId:owner.userId}),r);assert.equal(r.code,400);
 source={...o,mode:'candidate'};r=response();await handler(req('member-list',{cursor:null}),r);assert.equal(r.code,503);
 r=response();await handler(req('owner-summary',{}),r);assert.equal(r.code,200);assert.equal(r.value.manufacturingReleased,false);
 r=response();await handler(req('create',{}),r);assert.equal(r.code,404);
});
