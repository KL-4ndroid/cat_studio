import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {checkMac} from '../cat-ecpay-checkout.mjs';
import {makeOfficialStageQA} from '../cat-pay-official-stage-service.mjs';
const config={mode:'stage',merchantId:'3002607',hashKey:'SyntheticKey0001',hashIV:'SyntheticIV00001',origin:'https://cat.example.invalid'};
const owner={role:'owner',userId:randomUUID(),sessionId:randomUUID()};
const id=randomUUID(),trade='CTS0123456789ABCDEF',now=()=>1798675200;
const attempt={id,tradeNo:trade,tradeDate:'2026/12/31 10:00:00',merchantId:config.merchantId,total:880,payment:'ATM',atmExpiryDays:3,mode:'stage',state:'awaiting_stage_payment',manufacturingReleased:false,canPersistPayment:false,evidence:[]};
const fields={MerchantID:config.merchantId,MerchantTradeNo:trade,TradeAmt:'880',TradeNo:'1234567890',PaymentType:'ATM_TAISHIN',RtnCode:'2',BankCode:'812',vAccount:'0000000000000000',ExpireDate:'2027/01/03'};
const raw=f=>new URLSearchParams({...f,CheckMacValue:checkMac(f,config)}).toString();
function fixture(){
 const saved=structuredClone(attempt),records=[];let fail=false;
 const repo={create:async v=>{assert.equal(v.p_user,owner.userId);assert.equal(v.p_session,owner.sessionId);assert.equal(v.p_id,id);return saved;},read:async()=>saved,reserveQuery:async()=>saved,byTrade:async()=>saved,record:async v=>{if(fail)throw Error('db_unavailable');if(records.some(x=>x.p_digest===v.p_digest&&x.p_source===v.p_source))return 'already_recorded';records.push(v);saved.evidence.push({digest:v.p_digest,source:v.p_source});return 'recorded';}};
 return {repo,saved,records,fail:()=>{fail=true}};
}
test('CFG04 diagnostic service validates before saving, ACK after persistence, replay safe',async()=>{
 const f=fixture(),s=makeOfficialStageQA({repo:f.repo,config,now});
 await assert.rejects(s.create({...owner,role:'member'},{requestId:id,payment:'ATM'}),/stage_forbidden/);
 await assert.rejects(s.create(owner,{requestId:id,payment:'ATM',recipient:{}}),/stage_invalid/);
 assert((await s.create(owner,{requestId:id,payment:'ATM'})).form);
 await assert.rejects(s.notice('atm',raw({...fields,TradeAmt:'881'})),/evidence_mismatch/);
 assert.equal(f.records.length,0);
 assert.equal(await s.notice('atm',raw(fields)),'1|OK');assert.equal(await s.notice('atm',raw(fields)),'1|OK');
 assert.equal(f.records.length,1);assert.equal(f.records[0].p_classification,'atm_issued_candidate');assert(!JSON.stringify(f.records).includes(fields.vAccount));
 assert.equal((await s.create(owner,{requestId:id,payment:'ATM'})).form,null);
 f.fail();await assert.rejects(s.notice('atm',raw(fields)),/db_unavailable/);
 assert.equal((await s.read(owner,id)).canPersistPayment,false);
});
test('CFG04 query transport injected only; stage URL, signature, diagnostic classification',async()=>{
 const f=fixture(),off=makeOfficialStageQA({repo:f.repo,config,now});
 await assert.rejects(off.query(owner,id,'atm'),/stage_query_deferred/);
 const s=makeOfficialStageQA({repo:f.repo,config,now,queryTransport:async req=>{assert.equal(req.url,'https://payment-stage.ecpay.com.tw/Cashier/QueryPaymentInfo');return raw({...fields,RtnCode:'1'});}});
 const v=await s.query(owner,id,'atm');assert.equal(v.classification,'atm_query_unverified');assert.equal(v.canPersistPayment,false);assert.equal(f.records.length,1);
 assert.throws(()=>makeOfficialStageQA({repo:f.repo,config:{...config,mode:'production'}}));
});
