// Disposable PostgreSQL only; no actual ECPay calls or hosted data.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes,createHash} from 'node:crypto';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
if(process.env.PAY_DISPOSABLE_DB!=='1'||process.env.PGHOST!=='127.0.0.1'||process.env.PGDATABASE!=='cat_pay_tx_test')throw Error('disposable_database_required');
const exec=promisify(execFile),lit=x=>x===null?'null':typeof x==='number'?String(x):"'"+String(x).replaceAll("'","''")+"'";
async function q(s,role){if(role&&!['anon','authenticated','service_role'].includes(role))throw Error('invalid_role');return (await exec('psql',['-X','-qAt','-v','ON_ERROR_STOP=1','-c',(role?'set role '+role+'; ':'')+s])).stdout.trim();}
const rpc=(name,...args)=>q('select public.cat_pay_stage_qa_'+name+'('+args.map(lit).join(',')+')','service_role');
const actor=()=>({user:randomUUID(),session:randomUUID()});
const trade=()=> 'CTS'+randomBytes(8).toString('hex').toUpperCase();
const digest=x=>createHash('sha256').update(x).digest('hex');
test('CFG04 isolated stage ledger: allowlist, immutable diagnostic attempts, replay and evidence isolation',async()=>{
 const a=actor(),b=actor(),id=randomUUID(),t=trade();
 assert.equal(await q('select count(*) from cat_pay_stage_qa_private.allowed_owners'),'0');
 for(const x of [a,b])await q('insert into auth.users(id,email_confirmed_at) values('+lit(x.user)+',now());insert into auth.sessions(id,user_id) values('+lit(x.session)+','+lit(x.user)+');insert into public.studio_members values('+lit(x.user)+",'owner',true)");
 const create=(x,i,tr,payment='ATM')=>rpc('create',x.user,x.session,i,tr,payment);
 await assert.rejects(create(a,id,t),/stage_forbidden/);
 for(const x of [a,b])await q('insert into cat_pay_stage_qa_private.allowed_owners values('+lit(x.user)+',true)');
 const saved=await Promise.all([create(a,id,t),create(a,id,trade())]);const v=JSON.parse(saved[0]),w=JSON.parse(saved[1]);
 assert.equal(v.tradeNo,w.tradeNo);assert.equal(v.total,880);assert.equal(v.manufacturingReleased,false);assert.equal(v.canPersistPayment,false);
 await assert.rejects(create(b,id,trade()),/stage_conflict/);
 await assert.rejects(rpc('read',b.user,b.session,id),/stage_not_found/);
 await assert.rejects(create(a,id,t,'Credit'),/stage_conflict/);
 const record=(source,classification,d,provider='1234567890',amount=880,method='ATM')=>rpc('record',v.tradeNo,source,d,classification,provider,amount,method);
 const d=digest('synthetic atm');
 const r=await Promise.all([record('atm_notice','atm_issued_candidate',d),record('atm_notice','atm_issued_candidate',d)]);
 assert.deepEqual(r.sort(),['already_recorded','recorded']);
 await assert.rejects(record('atm_notice','atm_issued_candidate',d,'1234567891'),/stage_conflict/);
 await assert.rejects(record('atm_notice','payment_reported',digest('wrong classification')),/check constraint/);
 await assert.rejects(record('return_url','payment_reported',digest('wrong amount'),'1234567890',881),/stage_mismatch/);
 await assert.rejects(record('return_url','payment_reported',digest('wrong method'),'1234567890',880,'Credit'),/stage_mismatch/);
 assert.equal(await record('return_url','simulation_ignored',digest('simulated')),'recorded');
 assert.equal(await record('query_response','payment_reported',digest('query')),'recorded');
 assert.equal(await record('return_url','payment_reported',digest('notice')),'recorded');
 const after=JSON.parse(await rpc('read',a.user,a.session,id));assert.equal(after.evidence.length,4);assert.equal(after.state,'awaiting_stage_payment');assert.equal(after.manufacturingReleased,false);assert.equal(after.canPersistPayment,false);
 for(const role of ['anon','authenticated','service_role'])await assert.rejects(q('select * from cat_pay_stage_qa_private.attempts',role),/permission denied/);
 for(const role of ['anon','authenticated'])await assert.rejects(q('select public.cat_pay_stage_qa_by_trade('+lit(v.tradeNo)+')',role),/permission denied/);
 await assert.rejects(q('update cat_pay_stage_qa_private.attempts set manufacturing_released=true'),/check constraint/);
 await q('update public.studio_members set active=false where user_id='+lit(a.user));
 await assert.rejects(rpc('read',a.user,a.session,id),/stage_forbidden/);
 // Global cap (includes existing attempt). No automatic cleanup/retry.
 const burst=await Promise.allSettled(Array.from({length:20},()=>create(b,randomUUID(),trade(),'Credit')));
 assert.equal(burst.filter(x=>x.status==='fulfilled').length,19);
 assert.equal(burst.filter(x=>x.status==='rejected'&&String(x.reason).includes('stage_limit')).length,1);
 assert.equal(await q('select count(*) from cat_pay_stage_qa_private.attempts'),'20');
 console.log('CFG04 private diagnostic ledger: ACL, CAS, replay, quotas and no payment authority PASS');
});
