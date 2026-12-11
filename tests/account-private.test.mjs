import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {localImportRequestId,localImportSnapshot,localImportHash} from '../cat-account-collection.mjs';
import {privateWrite,privateCursor,privateListReceipt,privateDetailReceipt,privateWriteReceipt} from '../cat-account-private.mjs';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
const ear={mode:1,cols:['cream','cream','cream'],zones:Object.fromEntries(['leftEar','rightEar','leftForehead','rightForehead','centerForehead','leftCheek','rightCheek','muzzle'].map(k=>[k,0])),join:'meet',finish:'solid',muzzle:0,stripe:0,unpaintedBase:true,drawing:[{tool:'brush',color:'cream',width:8,points:[[42,52],[44,54]]}]};
const d={format:'MILUBANBAN-CAT-DESIGN-V4',version:4,revision:'5.0.1',same:true,left:ear,right:ear,geometry:normalizeGeometry({}),palette:[{id:'cream',name:'奶油白',hex:'#E9D9C8',enabled:true}]};
const input={requestId:randomUUID(),name:'私人貓咪',design:d,render:{renderer:'catlab-2d-v1',pigment:'natural',pearls:true}};
const id=randomUUID(),createdAt='2026-12-10T10:49:59.123456+00:00',summary={itemId:id,name:input.name,seq:1,createdAt,updatedAt:createdAt,status:'private'};
test('strict V4 and exact hash, no auto dedup of independent requests',()=>{
 const a=privateWrite('save-private',input),b=privateWrite('save-private',{...input,requestId:randomUUID()});
 assert.deepEqual(a.p_design,d);assert.equal(a.p_design_hash,b.p_design_hash);assert.notEqual(a.p_request,b.p_request);
 assert.equal(a.p_input_hash,b.p_input_hash);
 assert.notEqual(privateWrite('import-one',input).p_input_hash,a.p_input_hash);
 assert.notEqual(privateWrite('save-private',{...input,name:'第二隻'}).p_input_hash,a.p_input_hash);
});
test('reject malformed V4, invalid render, bad expected',()=>{
 assert.throws(()=>privateWrite('save-private',{...input,design:{...d,left:{...ear,drawing:[{tool:'bad'}]}}}),/invalid_submission/);
 assert.throws(()=>privateWrite('save-private',{...input,render:{...input.render,pearls:'yes'}}),/invalid_submission/);
 assert.throws(()=>privateWrite('update-private',{...input,itemId:id,expected:0}),/invalid_fields/);
});
test('summary and cursor preserve PostgreSQL microseconds; no raw design or owner fields in list',()=>{
 const list=privateListReceipt({items:[{...summary,design:d,ownerUserId:randomUUID()}],hasMore:false});
 assert.deepEqual(list,{items:[summary],nextCursor:null});
 assert.deepEqual(privateCursor({createdAt,itemId:id}),{p_before:createdAt,p_before_id:id});
 assert.throws(()=>privateListReceipt({items:[summary],hasMore:true}),/account_unavailable/);
});
test('detail checks hash, id and render and discards unrecognized fields',()=>{
 const a=privateWrite('save-private',input);
 const v=privateDetailReceipt({...summary,design:d,designHash:a.p_design_hash,render:input.render,ownerUserId:randomUUID()},id);
 assert.deepEqual(v.design,d);assert.equal(v.ownerUserId,undefined);
 assert.throws(()=>privateDetailReceipt({...v,designHash:'0'.repeat(64)},id),/account_unavailable/);
 assert.throws(()=>privateDetailReceipt(v,randomUUID()),/account_unavailable/);
});
test('receipt supports stable idempotency and refuses cross-item response',()=>{
 assert.deepEqual(privateWriteReceipt({itemId:id,seq:2,status:'already_saved',ownerUserId:'hidden'},id),{itemId:id,seq:2,status:'already_saved'});
 assert.throws(()=>privateWriteReceipt({itemId:id,seq:1,status:'saved'},randomUUID()),/account_unavailable/);
});

test('card import reuses exact snapshot request across independent sessions but distinguishes changed content',async()=>{
 const snapshot=localImportSnapshot({...d,title:'私人貓咪'}),id=await localImportRequestId(snapshot);
 assert.match(id,/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
 assert.equal(id,await localImportRequestId(structuredClone(snapshot)));
 assert.notEqual(id,await localImportRequestId({...snapshot,name:'第二隻'}));
 assert.equal(privateWrite('import-one',{...snapshot,requestId:id}).p_request,id);
 assert.equal(await localImportHash(snapshot),privateWrite('import-one',{...snapshot,requestId:id}).p_input_hash);
 assert.notEqual(await localImportHash(snapshot),await localImportHash({...snapshot,name:'第二隻'}));
});
