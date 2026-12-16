// Deferred consolidated acceptance. Disposable local PostgreSQL ONLY.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
import {syntheticCheckoutSnapshot} from './pay-stage-fixture.mjs';
import {makeTransactionCandidate,makeSyntheticEvidenceRecorder} from '../cat-pay-transaction-service.mjs';
const exec=promisify(execFile);
if(process.env.PAY_DISPOSABLE_DB!=='1'||process.env.PGHOST!=='127.0.0.1'||process.env.PGDATABASE!=='cat_pay_tx_test')throw Error('disposable_database_required');
const sqlLiteral=x=>x===null?'null':typeof x==='number'?String(x):"'"+String(typeof x==='object'?JSON.stringify(x):x).replaceAll("'","''")+"'";
async function q(sql,role=null){
 if(role!==null&&!['service_role','anon','authenticated'].includes(role))throw Error('invalid_role');
 return (await exec('psql',['-X','-qAt','-v','ON_ERROR_STOP=1','-c',(role?'set role '+role+'; ':'')+sql],{maxBuffer:3_000_000})).stdout.trim();
}
const rpc=async(name,args)=>JSON.parse(await q('select public.cat_pay_tx_'+name+'('+Object.values(args).map(sqlLiteral).join(',')+')','service_role'));
const repo={quoteContext:x=>rpc('quote_context',x),create:x=>rpc('create',x),detail:x=>rpc('detail',x),list:x=>rpc('list',x),apply:x=>rpc('apply',x),syntheticEvidence:x=>rpc('synthetic_evidence',x),ownerSummary:x=>rpc('owner_summary',x)};
const secret=randomBytes(32),service=makeTransactionCandidate({mode:'candidate',repo,secret}),record=makeSyntheticEvidenceRecorder({mode:'candidate',repo});
const guest={role:'guest'};
const member={role:'member',userId:randomUUID(),sessionId:randomUUID()};
const other={role:'member',userId:randomUUID(),sessionId:randomUUID()};
const owner={role:'owner',userId:randomUUID(),sessionId:randomUUID()};
const {design:d,render}=syntheticCheckoutSnapshot(normalizeGeometry({})),{title,code,specification,...design}=d;
const paletteVersion=randomUUID();
const trusted=design.palette.map(p=>({...p,code:'SYNTHETIC-001'}));
const data=()=>({requestId:randomUUID(),accessToken:randomBytes(32).toString('base64url'),design:structuredClone(design),render:{...render},hardware:'clip',quantity:1,delivery:'home',payment:'Credit',paletteVersion,recipient:{name:'測試顧客',phone:'0900000000',email:'customer@example.invalid',address:'測試市測試區測試路1號（非真實地址）'},confirmed:true,policyVersion:'synthetic-tx-v1'});
const evt=(expected,kind,data={})=>({eventId:randomUUID(),expected,kind,data});
const evidence=(input,kind,data={})=>({orderId:input.requestId,eventId:randomUUID(),method:input.payment,kind,data});
async function seed(){
 for(const a of [member,other,owner]){
  await q('insert into auth.users(id,email_confirmed_at) values('+sqlLiteral(a.userId)+',now()); insert into auth.sessions(id,user_id) values('+sqlLiteral(a.sessionId)+','+sqlLiteral(a.userId)+')');
 }
 await q('insert into public.studio_members values('+sqlLiteral(owner.userId)+",'owner',true)");
 await q('insert into public.studio_palette_versions values('+[paletteVersion,trusted,design.geometry].map(sqlLiteral).join(',')+')');
 await q("insert into cat_pay_tx_private.policies values('synthetic-tx-v1',800,80,0,5,array['home','manual'],array['Credit','ATM'],true)");
}
test('disposable authoritative transaction journey: atomic writes, replay, ownership, refund, role and cash invariants',async()=>{
 await seed();
 const input=data(),id=input.requestId;
 const out=await Promise.all(Array.from({length:4},()=>service.create(input,guest)));
 assert(out.every(x=>x.id===id&&x.total===880&&x.state.revision===0));
 assert.equal(await q('select count(*) from cat_pay_tx_private.orders'),'1');
 for(const table of ['recipients','attempts','outbox'])assert.equal(await q('select count(*) from cat_pay_tx_private.'+table),'1');
 assert(!JSON.stringify(out[0]).includes(input.recipient.email));
 await assert.rejects(service.create({...input,quantity:2},guest),/request_conflict/);
 for(const role of ['anon','authenticated','service_role'])await assert.rejects(q('select * from cat_pay_tx_private.recipients',role),/permission denied/);
 await assert.rejects(q('select public.cat_pay_tx_detail('+sqlLiteral(id)+",'guest',null,null,'"+'0'.repeat(64)+"')",'anon'),/permission denied/);
 await assert.rejects(service.detail(id,other),/not_found/);
 const claim=evt(0,'claim'),claims=await Promise.allSettled([service.apply(id,member,claim,input.accessToken),service.apply(id,other,evt(0,'claim'),input.accessToken)]);
 assert.equal(claims.filter(x=>x.status==='fulfilled').length,1);
 const winner=claims[0].status==='fulfilled'?member:other,loser=winner===member?other:member;
 await assert.rejects(service.detail(id,guest,input.accessToken),/not_found/);
 await assert.rejects(service.detail(id,loser),/not_found/);
 assert.equal((await service.list(winner)).items.length,1);
 assert.equal((await service.list(loser)).items.length,0);
 const p=evidence(input,'paid',{amount:880,reference:'SIM-TRADE-'+id.toUpperCase()});
 const settled=await Promise.all(Array.from({length:5},()=>record(p)));assert(settled.every(x=>x.state.received===880));
 assert.equal(await q('select count(*) from cat_pay_tx_private.provider_receipts'),'1');
 await record({...p,eventId:randomUUID()});
 assert.equal(await q("select count(*) from cat_pay_tx_private.events where kind='paid'"),'1');
 await assert.rejects(record({...p,data:{...p.data,amount:1}}),/event_conflict/);
 let order=await service.detail(id,owner);
 await assert.rejects(service.apply(id,owner,evt(order.state.revision,'review',{designHash:order.designHash,manifestHash:order.manifestHash})),/review_conflict/);
 order=await service.apply(id,owner,evt(order.state.revision,'reconcile',p.data));
 order=await service.apply(id,owner,evt(order.state.revision,'review',{designHash:order.designHash,manifestHash:order.manifestHash}));
 assert.equal(await q("select count(*) from cat_pay_tx_private.outbox where kind='work_preview' and state='held'"),'1');
 assert.equal(order.state.manufacturingReleased,false);
 order=await service.apply(id,winner,evt(order.state.revision,'refund_request',{amount:880}));
 await assert.rejects(service.apply(id,owner,evt(order.state.revision,'start')),/invalid_transition/);
 order=await service.apply(id,owner,evt(order.state.revision,'refund_approve'));
 const refund=evidence(input,'refund_confirm',{amount:880,reference:'SIM-REFUND-'+id.toUpperCase()});
 await Promise.all(Array.from({length:4},()=>record(refund)));
 order=await service.detail(id,owner);
 const summary=await service.ownerSummary(owner);assert.equal(summary.received,880);assert.equal(summary.refunded,880);assert.equal(summary.net,0);await assert.rejects(service.ownerSummary(winner),/forbidden/);
 assert.equal(order.state.paymentState,'refunded');assert.equal(order.state.received,880);assert.equal(order.state.refunded,880);
 assert.equal(await q("select count(*) from cat_pay_tx_private.events where kind='refund_confirm'"),'1');
 await q('update public.studio_members set active=false where user_id='+sqlLiteral(owner.userId));await assert.rejects(service.detail(id,owner),/forbidden/);
 await q('delete from auth.sessions where id='+sqlLiteral(winner.sessionId));await assert.rejects(service.detail(id,winner),/unauthorized/);
});
test('late settlement after cancel holds work; conflicting provider references roll back all state',async()=>{
 const x=data(),y=data();
 await service.create(x,guest);await service.create(y,guest);
 await service.apply(x.requestId,guest,evt(0,'cancel'),x.accessToken);
 const p=evidence(x,'paid',{amount:880,reference:'SIM-TRADE-LATE-0001'});
 assert.equal((await record(p)).state.paymentState,'late_paid');
 assert.equal((await service.detail(x.requestId,guest,x.accessToken)).state.workState,'held');
 await assert.rejects(record({...p,orderId:y.requestId,eventId:randomUUID()}),/duplicate key/);
 const unchanged=await service.detail(y.requestId,guest,y.accessToken);
 assert.equal(unchanged.state.received,0);assert.equal(unchanged.state.revision,0);
 assert.equal(await q("select count(*) from cat_pay_tx_private.orders where manufacturing_released"),'0');
});
