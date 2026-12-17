import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {makeProductionCandidateHandler} from '../cat-pay-production-handler.mjs';
const id=randomUUID(),actor={role:'owner',userId:randomUUID(),sessionId:randomUUID()},origin='https://example.invalid';
function fixture(){
 const events=[],st={orderId:id,tradeNo:'CP0123456789ABCDEF'};
 const handler=makeProductionCandidateHandler({mode:'disposable',origin,identity:async t=>{if(t!=='owner')throw Error('unauthorized');return actor;},lifecycle:{state:async(a,i)=>{assert.equal(i,id);events.push('state');return st},apply:async()=>st,work:async()=>st},evidence:{query:async(a,t)=>{assert.equal(t,st.tradeNo);events.push('query')},notice:async raw=>{events.push('notice');if(raw!=='valid')throw Error('invalid_callback');return '1|OK'}}});
 const invoke=async(action,body,extra={})=>{
  const req={method:'POST',query:{action:'candidate-'+action},headers:{host:'example.invalid',origin,authorization:'Bearer owner','content-type':'application/json'},body,...extra};
  let result;const res={setHeader(){},status(n){this.code=n;return this},json(v){result={status:this.code,body:v}},send(v){result={status:this.code,body:v}}};await handler(req,res);return result;
 };
 return {invoke,events};
}
test('CFG05-E1 authorized query resolves order-bound trade, rejects origin and arbitrary trade',async()=>{
 const f=fixture();
 assert.equal((await f.invoke('query',{id,tradeNo:'CP0000000000000000'})).status,400);
 assert.equal((await f.invoke('state',{id},{headers:{host:'example.invalid',origin:'https://wrong.invalid',authorization:'Bearer owner','content-type':'application/json'}})).status,403);
 assert.equal((await f.invoke('state',{id},{headers:{host:'example.invalid',origin,authorization:'Bearer member','content-type':'application/json'}})).status,401);
 assert.equal((await f.invoke('query',{id})).status,200);assert.deepEqual(f.events,['state','query','state']);
});
test('CFG05-E1 raw callback ACK only after service success; cannot mount with live mode',async()=>{
 assert.throws(()=>makeProductionCandidateHandler({mode:'production'}),/candidate_context_required/);
 const f=fixture(),extra={headers:{host:'example.invalid','content-type':'application/x-www-form-urlencoded'}};
 assert.equal((await f.invoke('notice',{parsed:true},extra)).status,400);
 assert.equal((await f.invoke('notice','invalid',extra)).status,400);
 assert.deepEqual(await f.invoke('notice','valid',extra),{status:200,body:'1|OK'});
});
