import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {makeStageHttp} from '../cat-pay-stage-http.mjs';
test('isolated HTTP boundary: origin, raw callback, no-store, no success on storage failure',async()=>{
 let callbacks=0, creates=0;const origin='https://example.invalid';
 const handler=makeStageHttp({origin,service:{create:async b=>{creates++;return {demo:b.demo}},status:async()=>({state:'stage_paid',manufacturingReleased:false}),callback:async raw=>{callbacks++;if(raw==='valid=1')return '1|OK';throw Error('database_failure');}}});
 const server=createServer(handler);server.listen(0,'127.0.0.1');await once(server,'listening');const base='http://127.0.0.1:'+server.address().port+'/api/checkout?op=';
 try{
  const post=(op,body,type,headers={})=>fetch(base+op,{method:'POST',body,headers:{'Content-Type':type,...headers}});
  assert.equal((await fetch(base+'status')).status,405);
  assert.equal((await post('create','{"demo":true}','application/json',{Origin:'https://evil.invalid'})).status,403);
  assert.equal(creates,0);
  const c=await post('create','{"demo":true}','application/json',{Origin:origin});assert.equal(c.status,200);assert.match(c.headers.get('cache-control'),/no-store/);assert.deepEqual(await c.json(),{demo:true});
  assert.equal((await post('status','{"requestId":"id","accessToken":"secret","extra":1}','application/json',{Origin:origin})).status,400);
  assert.equal((await post('callback','valid=1','application/json')).status,400);
  const ack=await post('callback','valid=1','application/x-www-form-urlencoded');assert.equal(await ack.text(),'1|OK');
  const failed=await post('callback','bad=1','application/x-www-form-urlencoded');assert.equal(failed.status,503);assert.notEqual(await failed.text(),'1|OK');
  assert.equal(callbacks,2);
 }finally{await new Promise(resolve=>server.close(resolve));}
});
