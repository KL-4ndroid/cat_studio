// Runs after the CFG01–03 real disposable Supabase fixture. No hosted or external provider access.
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
import {syntheticCheckoutSnapshot} from './pay-stage-fixture.mjs';
import {sealPaymentCredentials} from '../cat-pay-config-candidate.mjs';
import {productionOrderCandidate,productionEvidenceReceipt,pinnedProductionCredentials} from '../cat-pay-production-candidate.mjs';
import {checkMac} from '../cat-ecpay-checkout.mjs';
const lit=x=>"'"+String(x).replaceAll("'","''")+"'";
export async function runProductionCandidateLocalQA({psql,url,serviceKey,anon,owner,member,ownerSession,memberSession,credentials,master,keyId}){
 if(process.env.PAY_DISPOSABLE_DB!=='1'||process.env.PAY_TX_LOCAL!=='1'||url!=='http://127.0.0.1:54321')throw Error('disposable_required');
 psql(['-f',fileURLToPath(new URL('../docs/pay-config/production-ledger-candidate.sql',import.meta.url))]);
 const rpc=async(name,body,key=serviceKey,prefix='cat_pay_prod_candidate_')=>{
  const res=await fetch(url+'/rest/v1/rpc/'+prefix+name,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(10000)});
  return {ok:res.ok,status:res.status,body:await res.json()};
 };
 const args={p_user:owner,p_session:ownerSession,p_id:randomUUID(),p_credential:1,p_policy:1};
 let ready=false;for(let i=0;i<20;i++){const s=await rpc('review',{...args,p_id:null});if(s.body?.message==='production_review_required'){ready=true;break}await new Promise(r=>setTimeout(r,500));}assert(ready,'production candidate REST schema not ready');
 assert.equal((await rpc('review',args,anon)).ok,false);
 assert.equal((await rpc('review',{...args,p_user:member,p_session:memberSession})).ok,false);
 const reviewed=await rpc('review',args);assert(reviewed.ok,'review failed');const review=reviewed.body;
 assert.deepEqual((await rpc('review',args)).body,review);
 const snap=syntheticCheckoutSnapshot(normalizeGeometry({})),{title,code,specification,...design}=snap.design;
 const paletteId='0ca70000-0000-4000-8000-000000000001',trustedPalette={id:paletteId,geometry:design.geometry,palette:design.palette.map(p=>({...p,code:'SYNTHETIC-001'}))};
 const input={requestId:randomUUID(),accessToken:randomBytes(32).toString('base64url'),design,render:snap.render,hardware:'clip',quantity:1,paletteVersion:paletteId,delivery:'home',payment:'Credit',recipient:{name:'測試顧客',phone:'0900000000',email:'customer@example.invalid',address:'測試市測試區測試路1號（非真實地址）'},confirmed:true,policyVersion:'cfg-production-1'};
 const candidate=productionOrderCandidate(input,{review,trustedPalette,actor:{role:'guest'},secret:randomBytes(32)});
 const create={p_user:owner,p_session:ownerSession,p_id:input.requestId,p_review:review.reviewId,p_policy_hash:candidate.binding.policyHash,p_input:candidate.inputHash,p_snapshot:candidate.snapshot,p_recipient:candidate.privateRecipient,p_merchant:credentials.merchantId,p_trade:'CP'+randomBytes(8).toString('hex').toUpperCase()};
 assert.equal((await rpc('create',{...create,p_snapshot:{...create.p_snapshot,pricing:{...create.p_snapshot.pricing,total:1}}})).ok,false);
 assert.equal((await rpc('create',{...create,p_recipient:{...create.p_recipient,name:'非合成資料'}})).ok,false);
 const both=await Promise.all([rpc('create',create),rpc('create',create)]);assert(both.every(x=>x.ok),'concurrent candidate retry failed');assert.deepEqual(both[0].body,both[1].body);
 const attempt=both[0].body;assert.equal(attempt.total,880);assert.equal(attempt.credentialVersion,1);
 assert.equal((await rpc('create',{...create,p_input:'0'.repeat(64)})).ok,false);
 assert.equal((await rpc('context',{p_trade:create.p_trade},anon)).ok,false);
 const current=await rpc('context',{p_trade:create.p_trade});assert(current.ok);assert.equal(current.body.credentialRow.version,1);
 assert.equal(pinnedProductionCredentials(attempt,current.body.credentialRow,k=>k===keyId?master:null).merchantId,credentials.merchantId);
 // Rotate the production credential to a distinct version; old attempts retain the exact original envelope.
 const replacement={...credentials,merchantId:'9000000002'};
 const rotation=await rpc('save_credentials',{p_user:owner,p_session:ownerSession,p_mode:'production',p_expected:1,p_envelope:sealPaymentCredentials({mode:'production',version:2,keyId,master,credentials:replacement})},serviceKey,'cat_pay_cfg_');assert(rotation.ok,'rotation failed');
 assert.deepEqual((await rpc('create',create)).body,attempt);
 assert.equal((await rpc('create',{...create,p_id:randomUUID(),p_trade:'CP'+randomBytes(8).toString('hex').toUpperCase()})).ok,false);
 const old=await rpc('context',{p_trade:create.p_trade});assert.deepEqual(old.body,current.body);
 const common={MerchantID:attempt.merchantId,MerchantTradeNo:attempt.tradeNo,TradeAmt:'880',TradeNo:'123456789',PaymentType:'Credit_CreditCard',PaymentDate:'2026/12/17 21:00:00'};
 const signed=f=>new URLSearchParams({...f,CheckMacValue:checkMac(f,credentials)}).toString();
 const receipt=(source,f)=>productionEvidenceReceipt({attempt,credentialRow:old.body.credentialRow,masterForKey:k=>k===keyId?master:null,source,raw:signed(f)});
 const n=receipt('return_url',{...common,RtnCode:'1',SimulatePaid:'0'}),q=receipt('query_response',{...common,TradeStatus:'1'}),sim=receipt('return_url',{...common,RtnCode:'1',SimulatePaid:'1'});
 const record=x=>rpc('record',{p_receipt:x});
 assert.equal((await record({...n,amount:1})).ok,false);
 assert.equal((await record(sim)).body.classification,'hold');
 assert.equal((await record(n)).body.classification,'hold');
 assert.equal((await record(n)).body.evidenceCount,2);
 const match=await record(q);assert.equal(match.body.classification,'matched_evidence_candidate');assert.equal(match.body.received,0);assert.equal(match.body.canPersistPayment,false);
 const wrong=receipt('query_response',{...common,TradeNo:'456',TradeStatus:'1'});assert.equal((await record(wrong)).body.classification,'hold');
 assert.equal(psql(['-c',"select count(*) from cat_pay_prod_candidate_private.orders where received<>0 or manufacturing_released"]),'0');
 for(const role of ['anon','authenticated','service_role']) assert.equal(psql(['-c',"select has_table_privilege("+lit(role)+",'cat_pay_prod_candidate_private.orders','SELECT')::text"]),'false');
 console.log('CFG05 isolated production candidate: review ACL, immutable pricing, parallel retry, historical Vault pin, simulation exclusion, replay and conflicting evidence HOLD PASS');
}
