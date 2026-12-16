import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {hostedFixture} from './pay-hosted-test-fixture.mjs';
import {makeHostedTestHandler} from '../cat-pay-hosted-test-handler.mjs';
test('hosted QA hard-off, same origin, allowlist and stale-tab protection',async()=>{
 const f=hostedFixture(),{member,other,owner,outsider}=f.actors;
 for(const env of [{...f.env,CAT_PAY_HOSTED_TEST_ENABLED:'0'},{...f.env,VERCEL_ENV:'preview'},{...f.env,CAT_ACCOUNT_ENABLED:'0'}]){
  const h=makeHostedTestHandler({env,fetcher:()=>{throw Error('must not call provider')}});
  assert.equal((await f.invoke('session',{}, {handlerOverride:h})).status,404);
 }
 for(const headers of [{origin:'https://other.invalid'},{host:'other.invalid'},{'sec-fetch-site':'cross-site'}])assert.equal((await f.invoke('session',{}, {headers})).status,403);
 assert.equal((await f.invoke('session',{}, {method:'GET'})).status,404);
 assert.equal((await f.invoke('session',{}, {query:{action:'session',extra:'x'}})).status,404);
 assert.equal((await f.invoke('session',{}, {actor:null})).status,401);
 assert.equal((await f.invoke('session',{}, {actor:outsider})).status,403);
 assert.equal((await f.invoke('session',{}, {actor:other,headers:{'x-cat-account-context':'0'.repeat(64)}})).status,409);
 assert.equal((await f.invoke('session',{}, {headers:{cookie:'__Host-cat-account-access='+member.jwt+'; __Host-cat-account-access='+member.jwt}})).status,401);
 assert.equal((await f.invoke('owner-session',{}, {actor:member})).status,403);
 assert.equal((await f.invoke('owner-session',{}, {actor:owner})).body.role,'owner');
 assert.equal((await f.invoke('session',{}, {actor:owner})).status,403);
 member.active=false;assert.equal((await f.invoke('session',{}, {actor:member})).status,401);
 for(const action of ['callback','apply','refund','payment','owner-create','guest-create','owner-release','synthetic-evidence'])assert.equal((await f.invoke(action,{})).status,404);
 assert.equal(f.orders.size,0);
});
test('hosted QA authority: fixed quote, private palette, synthetic create, ownership and immutable work preview',async()=>{
 const f=hostedFixture(),{member,other,owner}=f.actors;
 const session=(await f.invoke('session',{})).body,headers={'x-cat-test-binding':session.binding};
 assert.equal(session.testOnly,true);assert.equal(session.externalPayments,false);
 const q=await f.invoke('quote',{paletteVersion:f.paletteVersion});assert.equal(q.status,200);assert.equal(q.body.policy.unit,800);assert.equal(q.body.policy.home,80);assert(!JSON.stringify(q.body).includes('SYNTHETIC-001'));
 f.policyAvailable(false);assert.equal((await f.invoke('quote',{paletteVersion:f.paletteVersion})).status,409);f.policyAvailable(true);
 f.activePalette(randomUUID());assert.equal((await f.invoke('quote',{paletteVersion:f.paletteVersion})).status,409);f.activePalette(f.paletteVersion);
 const input=f.input();
 assert.equal((await f.invoke('create',input,{headers:{'x-cat-test-binding':'0'.repeat(64)}})).status,409);
 assert.equal((await f.invoke('create',{...input,total:1},{headers})).status,400);
 assert.equal((await f.invoke('create',{...input,recipient:{...input.recipient,name:'not synthetic'}},{headers})).status,400);
 assert.equal((await f.invoke('create',{...input,policyVersion:'production'},{headers})).status,409);
 assert.equal(f.orders.size,0);
 const first=await f.invoke('create',input,{headers});assert.equal(first.status,200);assert.equal(first.body.id,input.requestId);assert.equal(first.body.total,880);assert.equal(first.body.testOnly,true);assert.equal(first.body.state.manufacturingReleased,false);
 assert(!JSON.stringify(first.body).includes('customer@example.invalid'));assert(!JSON.stringify(first.body).includes('SYNTHETIC-001'));
 const retry=await f.invoke('create',input,{headers});assert.equal(retry.status,200);assert.deepEqual(retry.body,first.body);assert.equal(f.orders.size,1);
 assert.equal((await f.invoke('create',{...input,quantity:2},{headers})).status,409);
 assert.equal((await f.invoke('member-detail',{id:input.requestId},{actor:other})).status,404);
 assert.deepEqual((await f.invoke('member-list',{cursor:null},{actor:other})).body.items,[]);
 const own=await f.invoke('owner-detail',{id:input.requestId},{actor:owner});assert.equal(own.status,200);assert.equal(own.body.workPreview.packet.manufacturingReleased,false);assert.equal(own.body.materials.left[0].code,'SYNTHETIC-001');
 assert.deepEqual(own.body.design,input.design);assert.equal(own.body.workPreview.packet.designHash,own.body.designHash);
 owner.allowed=false;assert.equal((await f.invoke('owner-detail',{id:input.requestId},{actor:owner})).status,403);
 member.active=false;assert.equal((await f.invoke('member-detail',{id:input.requestId})).status,401);
});
