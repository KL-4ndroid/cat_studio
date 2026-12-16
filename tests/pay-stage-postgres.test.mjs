import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
import {makeStageCheckout} from '../cat-pay-stage-service.mjs';
import {checkMac} from '../cat-ecpay-checkout.mjs';
const exec=promisify(execFile);
// Explicit disposable CI database; no alternate URL or production secrets.
if(process.env.PAY_DISPOSABLE_DB!=='1'||process.env.PGHOST!=='127.0.0.1'||process.env.PGDATABASE!=='cat_pay_stage_test')throw Error('disposable_database_required');
const q=async(sql,role='service_role')=>(await exec('psql',['-X','-qAt','-v','ON_ERROR_STOP=1','-c','set role '+role+'; '+sql],{maxBuffer:2_000_000})).stdout.trim();
const l=v=>"'"+String(v).replaceAll("'","''")+"'";
const repo={
 async create(x){return JSON.parse(await q('select public.cat_pay_stage_create('+[x.requestId,x.accessHash,x.inputHash,JSON.stringify(x.snapshot),x.tradeNo,x.tradeDate,x.merchantId].map(l).join(',')+','+x.snapshot.quote.quantity+','+l(x.snapshot.delivery)+','+x.total+','+l(x.payment)+')'));},
 async status(id,h){const v=await q('select public.cat_pay_stage_status('+l(id)+','+l(h)+')');return v?JSON.parse(v):null;},
 async byTrade(t){const v=await q('select public.cat_pay_stage_by_trade('+l(t)+')');return v?JSON.parse(v):null;},
 async recordStagePaid(t,p,total,m){return q('select public.cat_pay_stage_record('+[t,p].map(l).join(',')+','+total+','+l(m)+')');}
};
const config={mode:'stage',merchantId:'3002607',hashKey:'synthetic-key',hashIV:'synthetic-iv',origin:'https://example.invalid'};
const ear={mode:1,cols:['cream','cream','cream'],zones:Object.fromEntries(['leftEar','rightEar','leftForehead','rightForehead','centerForehead','leftCheek','rightCheek','muzzle'].map(k=>[k,0])),join:'meet',finish:'solid',muzzle:0,stripe:0,unpaintedBase:true,drawing:[{tool:'brush',color:'cream',width:8,points:[[42,52],[44,54]]}]};
const input=()=>({requestId:randomUUID(),accessToken:randomBytes(32).toString('base64url'),design:{format:'MILUBANBAN-CAT-DESIGN-V4',version:4,revision:'5.0.1',same:true,left:structuredClone(ear),right:structuredClone(ear),geometry:normalizeGeometry({}),palette:[{id:'cream',name:'奶油白',hex:'#E9D9C8',enabled:true}]},render:{renderer:'catlab-2d-v1',pigment:'natural',pearls:true},hardware:'clip',quantity:1,delivery:'home',payment:'Credit',recipient:{name:'測試顧客',phone:'0900000000',email:'customer@example.invalid',address:'測試市測試區測試路1號（非真實地址）'},confirmed:true});
function notice(o,overrides={}){const f={MerchantID:config.merchantId,MerchantTradeNo:o.tradeNo,TradeAmt:String(o.total),TradeNo:'1234567890',RtnCode:'1',SimulatePaid:'0',PaymentType:'Credit_CreditCard',...overrides};return new URLSearchParams({...f,CheckMacValue:checkMac(f,config)}).toString();}
test('real isolated PostgreSQL: RLS/grants, concurrent create and callback, immutable stage-only records',async()=>{
 const service=makeStageCheckout({repo,config}),x=input();
 const results=await Promise.all(Array.from({length:4},()=>service.create(x))),o=results[0].order;
 assert.equal(new Set(results.map(r=>r.order.tradeNo)).size,1);
 assert.equal(await q('select count(*) from public.cat_pay_stage_orders'),'1');
 await assert.rejects(service.create({...x,quantity:2}),/request_conflict/);
 await assert.rejects(service.create({...x,accessToken:randomBytes(32).toString('base64url')}),/not_found/);
 assert.equal((await service.status(x.requestId,x.accessToken)).state,'awaiting_stage_payment');
 await assert.rejects(service.status(x.requestId,randomBytes(32).toString('base64url')),/not_found/);
 for(const role of ['anon','authenticated']){
  await assert.rejects(q('select * from public.cat_pay_stage_orders',role),/permission denied/);
  await assert.rejects(q('select public.cat_pay_stage_by_trade('+l(o.tradeNo)+')',role),/permission denied/);
  await assert.rejects(q('select * from public.cat_pay_stage_events',role),/permission denied/);
 }
 await assert.rejects(q("update public.cat_pay_stage_orders set total=1"),/permission denied/);
 await assert.rejects(q("delete from public.cat_pay_stage_orders"),/permission denied/);
 assert.equal(await q('select count(*) from public.cat_pay_stage_events'),'0');
 assert.equal(await service.callback(notice(o,{SimulatePaid:'1'})),'1|OK');
 assert.equal(await q('select count(*) from public.cat_pay_stage_events'),'0');
 await assert.rejects(service.callback(notice(o,{TradeAmt:'1'})),/invalid_callback/);
 const callbacks=await Promise.all(Array.from({length:5},()=>service.callback(notice(o))));
 assert.deepEqual(callbacks,Array(5).fill('1|OK'));
 assert.equal(await q('select count(*) from public.cat_pay_stage_events'),'1');
 assert.equal((await service.status(x.requestId,x.accessToken)).state,'stage_paid');
 assert.equal((await service.create(x)).form,null);
 const y=await service.create(input());
 await assert.rejects(service.callback(notice(y.order)),/payment_conflict/);
 assert.equal((await repo.byTrade(y.order.tradeNo)).state,'awaiting_stage_payment');
 await assert.rejects(service.callback(notice(o,{TradeNo:'9876543210'})),/payment_conflict/);
 assert.equal(await q('select count(*) from public.cat_pay_stage_events'),'1');
 assert.equal((await service.status(x.requestId,x.accessToken)).manufacturingReleased,false);
 assert.equal(await q("select count(*) from public.cat_pay_stage_orders where snapshot->>'manufacturingVerified'='false'"),'2');
});
