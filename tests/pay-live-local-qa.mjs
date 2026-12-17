// Execute exact non-fixture migration only inside existing disposable Supabase QA.
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {randomUUID,randomBytes,generateKeyPairSync,sign} from 'node:crypto';
import {makeLiveRelease} from '../cat-pay-live-release.mjs';
import {canonical} from '../cat-gallery-contract.mjs';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
import {syntheticCheckoutSnapshot} from './pay-stage-fixture.mjs';
import {productionReviewPin} from '../cat-pay-production-candidate.mjs';
import {makeLivePaymentRepository} from '../cat-pay-live-repository.mjs';
import {makeLivePaymentCore} from '../cat-pay-live-core.mjs';
const lit=x=>"'"+String(typeof x==='object'?JSON.stringify(x):x).replaceAll("'","''")+"'";
export async function runLiveAuthorityQA({psql,url,serviceKey,anon,owner,member,ownerSession,memberSession,master,keyId}){
 if(process.env.PAY_DISPOSABLE_DB!=='1'||process.env.PAY_TX_LOCAL!=='1'||url!=='http://127.0.0.1:54321')throw Error('disposable_required');
 psql(['-f',fileURLToPath(new URL('../docs/pay-config/production-authority-migration.sql',import.meta.url))]);
 // QA-only lock barrier; never installed by the production migration.
 // It claims while other requests are queued on the SAME authority lock.
 psql(['-c',`create function public.cat_pay_qa_claim_barrier(p_id uuid,p_user uuid,p_session uuid) returns jsonb language plpgsql security definer set search_path='' as $body$
 declare deadline timestamptz:=clock_timestamp()+interval '10 seconds';cap text;
 begin
  perform pg_catalog.pg_advisory_xact_lock(485020,1);
  loop
   exit when (select count(*) from pg_catalog.pg_locks where locktype='advisory' and classid=485020 and objid=1 and objsubid=2 and not granted)>=5;
   if clock_timestamp()>deadline then raise exception 'qa_barrier_timeout';end if;
   perform pg_catalog.pg_sleep(0.05);
  end loop;
  select guest_hash into strict cap from cat_pay_live_private.orders where id=p_id;
  return cat_pay_live_private.claim_order(p_user,p_session,p_id,cap);
 end $body$;
 revoke all on function public.cat_pay_qa_claim_barrier(uuid,uuid,uuid) from public,anon,authenticated,service_role;
 grant execute on function public.cat_pay_qa_claim_barrier(uuid,uuid,uuid) to service_role;
 notify pgrst,'reload schema';`]);
 const safeFetch=async(...args)=>{const r=await fetch(...args);if(!r.ok){try{const e=await r.clone().json();if(/^[0-9A-Z]{5}$/.test(e?.code||''))console.log('CFG06-A isolated REST SQLSTATE '+e.code);}catch{}}return r;};
 const repo=makeLivePaymentRepository({url,serviceKey,fetcher:safeFetch,allowLoopback:true});
 const piiMaster=randomBytes(32).toString('base64url'),coreConfig={repo,guestSecret:randomBytes(32),inputSecret:randomBytes(32),masterForKey:k=>k===keyId?master:null,piiKey:'pii-test',piiMasterForKey:k=>k==='pii-test'?piiMaster:null,origin:'https://checkout.example.invalid'},core=makeLivePaymentCore(coreConfig);
 const paletteVersion='0ca70000-0000-4000-8000-000000000001',actor={role:'member',userId:member,sessionId:memberSession},ownerActor={role:'owner',userId:owner,sessionId:ownerSession},quote={paletteVersion,quantity:1,payment:'Credit'};
 let ready=false;for(let i=0;i<20;i++){try{await core.quote(actor,quote)}catch(e){if(e.message==='checkout_disabled'){ready=true;break}}await new Promise(r=>setTimeout(r,500));}assert(ready,'live migration closed by default');
 // Ephemeral independent attestation signer exists ONLY inside this disposable QA.
 const p=JSON.parse(psql(['-c',"select jsonb_build_object('credential',p.credential_version,'version',p.policy_version,'policy',d.policy) from cat_pay_cfg_private.profiles p join cat_pay_cfg_private.policies d on d.mode=p.mode and d.version=p.policy_version where p.mode='production'"]));
 const approvalId=randomUUID(),pin=productionReviewPin({reviewId:approvalId,mode:'production',credentialVersion:p.credential,policyVersion:p.version,policy:p.policy,reviewed:true});
 const {publicKey,privateKey}=generateKeyPairSync('ed25519'),commit='a'.repeat(40),origin='https://checkout.example.invalid';
 const release=makeLiveRelease({repo,verificationKey:publicKey,commit,origin}),noKey=makeLiveRelease({repo,commit,origin});
 const issued=Date.now(),manifest={scope:'production',approvalId,commit,origin,credentialVersion:p.credential,policyVersion:p.version,policyHash:pin.policyHash,commercialHash:'a'.repeat(64),privacyHash:'b'.repeat(64),retentionDays:30,issuedAt:new Date(issued).toISOString(),expiresAt:new Date(issued+1200000).toISOString(),evidence:Object.fromEntries(['officialStage','backup','recovery','merchantEligibility','security','runtime','independentOwnerApproval'].map(k=>[k,'c'.repeat(64)]))};
 const attestation={manifest,signature:sign(null,Buffer.from(canonical(manifest)),privateKey).toString('base64url')};
 const event=(expected,kind,att=attestation)=>({eventId:randomUUID(),expected,kind,attestation:kind==='pause'?null:att,confirmation:kind==='prepare'?'REVIEW':kind==='arm'?'ENABLE_PRODUCTION_PAYMENTS':'PAUSE'});
 assert.equal((await release.read(ownerActor)).state,'paused');
 await assert.rejects(noKey.apply(ownerActor,event(0,'prepare')),/readiness_required/);
 await assert.rejects(release.apply(ownerActor,event(0,'prepare',{...attestation,manifest:{...manifest,retentionDays:1}})),/readiness_required/);
 await assert.rejects(release.apply(ownerActor,event(0,'arm')),/readiness_required/);
 const prepared=await release.apply(ownerActor,event(0,'prepare'));assert.equal(prepared.state,'prepared');assert.equal(prepared.acceptNewPayments,false);
 await assert.rejects(core.quote(actor,quote),/checkout_disabled/);
 const armed=await release.apply(ownerActor,event(1,'arm'));assert.equal(armed.state,'armed');assert.equal(armed.acceptNewPayments,true);
 await assert.rejects(release.apply(ownerActor,event(1,'arm')),/revision_conflict/);
 console.log('CFG06-B1 independently signed readiness, exact configuration pin, separate arm, default closed, tamper denial PASS');
 const {makeGuardedLiveRepository}=await import('../cat-pay-live-runtime.mjs');
 const runtimeContext=await repo.runtime_context({});
 const runtimePin=release.verifyRuntime(runtimeContext);
 assert.equal(runtimeContext.attestation.signature,attestation.signature);
 assert.throws(()=>makeLiveRelease({repo,verificationKey:publicKey,commit:'b'.repeat(40),origin}).verifyRuntime(runtimeContext),/checkout_disabled/);
 assert.throws(()=>release.verifyRuntime({...runtimeContext,attestation:{...runtimeContext.attestation,signature:'A'.repeat(86)}}),/checkout_disabled/);
 const guardedCore=makeLivePaymentCore({...coreConfig,repo:makeGuardedLiveRepository(repo,release,true)});
 const closedCore=makeLivePaymentCore({...coreConfig,repo:makeGuardedLiveRepository(repo,release,false)});
 await assert.rejects(closedCore.quote(actor,quote),/checkout_disabled/);
 const price=await guardedCore.quote(actor,quote);assert.equal(price.approvalId,approvalId);
 const snap=syntheticCheckoutSnapshot(normalizeGeometry({})),{title,code,specification,...design}=snap.design;
 const input={requestId:randomUUID(),accessToken:randomBytes(32).toString('base64url'),design,render:snap.render,hardware:'clip',quantity:1,paletteVersion,delivery:'home',payment:'Credit',recipient:{name:'Synthetic test recipient',phone:'0900000000',email:'customer@example.invalid',address:'Synthetic test address'},confirmed:true,policyVersion:price.policyVersion};
 const body={approvalId,input};
 const [a,b]=await Promise.all([guardedCore.create(actor,body),guardedCore.create(actor,body)]);assert.deepEqual(a,b);assert.equal(a.total,price.total);assert.equal(a.authorized,0);
 assert(!JSON.stringify(a).includes(input.recipient.email));
 assert.equal(psql(['-c',"select count(*) from cat_pay_live_private.recipients where envelope::text like '%customer@example.invalid%'"]),'0');
 await assert.rejects(core.create(actor,{...body,input:{...input,recipient:{...input.recipient,name:'Different'}}}),/request_conflict/);
 await assert.rejects(core.detail({role:'guest'},{id:a.id,accessToken:input.accessToken}),/not_found/);
 assert.deepEqual(await core.recipient(ownerActor,{id:a.id,eventId:randomUUID(),purpose:'customer_support'}),input.recipient);
 const race=await Promise.allSettled([guardedCore.form(actor,{id:a.id,eventId:randomUUID()}),guardedCore.form(actor,{id:a.id,eventId:randomUUID()})]);assert.equal(race.filter(x=>x.status==='fulfilled').length,1);assert.equal(race.filter(x=>x.status==='rejected'&&x.reason.message==='form_already_reserved').length,1);
 const f=race.find(x=>x.status==='fulfilled').value;assert.equal(f.fields.TotalAmount,String(a.total));assert.equal(f.fields.NeedExtraPaidInfo,'Y');
 const guest={role:'guest'},atmPrice=await core.quote(guest,{...quote,payment:'ATM'});
 const ai={...input,requestId:randomUUID(),accessToken:randomBytes(32).toString('base64url'),payment:'ATM',policyVersion:atmPrice.policyVersion};
 const atm=await core.create(guest,{approvalId,input:ai}),access={id:atm.id,accessToken:ai.accessToken};
 const af=await core.form(guest,{...access,eventId:randomUUID()}),ac=await repo.bound_attempt({p_trade:af.fields.MerchantTradeNo});
 const ak=(await import('../cat-pay-config-candidate.mjs')).openPaymentCredentials({mode:'production',version:ac.credentialRow.version,keyId:ac.credentialRow.envelope.keyId,master,envelope:ac.credentialRow.envelope});
 const mac=(await import('../cat-ecpay-checkout.mjs')).checkMac;
 const [y,m,d]=ac.attempt.tradeDate.slice(0,10).split('/').map(Number),expiry=new Date(Date.UTC(y,m-1,d)+86400000*ac.attempt.atmExpiryDays).toISOString().slice(0,10);
 const fields={MerchantID:ac.attempt.merchantId,MerchantTradeNo:ac.attempt.tradeNo,TradeAmt:String(atm.total),TradeNo:'87654322',PaymentType:'ATM_TAISHIN',RtnCode:'2',BankCode:'812',vAccount:'12345678901234',ExpireDate:expiry.replaceAll('-','/')};
 const noticeATM=new URLSearchParams({...fields,CheckMacValue:mac(fields,ak)}).toString();
 assert.equal(await core.notice('atm_notice',noticeATM),'1|OK');
 assert.deepEqual(await core.atmAccount(guest,access),{bankCode:'812',expiresOn:expiry,account:fields.vAccount});
 assert.equal(await core.notice('atm_notice',noticeATM),'1|OK');
 await assert.rejects(core.atmAccount(actor,{id:atm.id}),/not_found/);
 assert.equal(psql(['-c',"select count(*) from cat_pay_live_private.atm_accounts where envelope::text like '%12345678901234%'"]),'0');
 const emergency=event(1,'pause');const paused=await noKey.apply(ownerActor,emergency);assert.equal(paused.state,'paused');assert.equal(paused.revision,3);assert.deepEqual(await noKey.apply(ownerActor,emergency),paused);
 await assert.rejects(repo.guarded_context({p_user:member,p_session:memberSession,p_guest:null,p_id:null,p_palette:paletteVersion,...runtimePin}),/checkout_disabled/);
 await assert.rejects(guardedCore.quote(actor,quote),/checkout_disabled/);
 assert.equal((await guardedCore.detail(actor,{id:a.id})).id,a.id);
 console.log('CFG06-B3 signed runtime proof, commit mismatch, atomic stale revision, historical read while paused PASS');
 console.log('CFG06-B1 emergency stale revision pause without verifier key PASS');
 const paid={MerchantID:ac.attempt.merchantId,MerchantTradeNo:ac.attempt.tradeNo,TradeAmt:String(atm.total),TradeNo:'87654322',PaymentType:'ATM_TAISHIN',PaymentDate:'2026/12/18 00:01:00'};
 const signATM=x=>new URLSearchParams({...x,CheckMacValue:mac(x,ak)}).toString();
 assert.equal(await core.notice('return_url',signATM({...paid,RtnCode:'1',SimulatePaid:'0'})),'1|OK');
 assert.equal((await core.detail(guest,access)).atmReceived,0);
 const aq=await repo.reserve_query({p_user:owner,p_session:ownerSession,p_id:atm.id,p_event:randomUUID(),p_kind:'payment'});
 const ar=(await import('../cat-pay-live-provider.mjs')).livePaymentReceipt(aq,()=>master,'query_response',signATM({...paid,TradeStatus:'1'}));
 assert.equal((await repo.record({p_id:atm.id,p_receipt:ar,p_query:aq.queryId})).atmReceived,atm.total);
 await assert.rejects(core.atmAccount(guest,access),/not_found/);
 assert.deepEqual(await core.purgeRecipient(ownerActor,{limit:10}),{purged:0,atmPurged:1});
 assert.equal(await core.notice('atm_notice',noticeATM),'1|OK');
 assert.equal(psql(['-c',"select count(*) from cat_pay_live_private.atm_accounts"]),'0');
 assert.equal(psql(['-c',"select count(*) from cat_pay_live_private.evidence where order_id="+lit(atm.id)+" and classification='atm_issued'"]),'1');
 console.log('CFG06-A ATM guest signed issuance, read ACL, dual-source payment, purge and replay PASS');
 // Claim after stop: does not enable new payments or restore erased ATM data.
 // Deterministic claim-wins race: queue four guest operations and a competing
 // member claim behind the first claimant; old access must fail AFTER lock grant.
 const barrier=fetch(url+'/rest/v1/rpc/cat_pay_qa_claim_barrier',{method:'POST',headers:{apikey:serviceKey,Authorization:'Bearer '+serviceKey,'Content-Type':'application/json'},body:JSON.stringify({p_id:atm.id,p_user:member,p_session:memberSession}),redirect:'error',signal:AbortSignal.timeout(15000)});
 let locked=false;for(let i=0;i<30;i++){if(psql(['-c',"select count(*) from pg_locks where locktype='advisory' and classid=485020 and objid=1 and objsubid=2 and granted"])==='1'){locked=true;break;}await new Promise(r=>setTimeout(r,100));}
 assert(locked,'claim race lock acquired');
 const waiting=Promise.allSettled([core.detail(guest,access),core.form(guest,{...access,eventId:randomUUID()}),core.refund(guest,{...access,eventId:randomUUID()}),core.atmAccount(guest,access),core.claim({role:'member',userId:owner,sessionId:ownerSession},access)]);
 const winner=await barrier;assert(winner.ok,'claim barrier transaction must commit');const claimed=await winner.json();
 assert.equal(claimed.id,atm.id);assert.equal(claimed.atmReceived,atm.total);
 const denied=await waiting;assert(denied.every(x=>x.status==='rejected'&&x.reason.message==='not_found'),'all old guest operations and competing claim denied');
 assert.equal(psql(['-c',"select count(*) from cat_pay_live_private.refund_requests where order_id="+lit(atm.id)]),'0');
 psql(['-c',"drop function public.cat_pay_qa_claim_barrier(uuid,uuid,uuid);notify pgrst,'reload schema'"]);
 console.log('CFG06-B2 race: serialized claim beats queued guest detail/form/refund/ATM and competing member PASS');
 assert.deepEqual(await core.claim(actor,access),claimed);
 await assert.rejects(core.detail(guest,access),/not_found/);
 await assert.rejects(core.claim({role:'member',userId:owner,sessionId:ownerSession},access),/not_found/);
 const page=await core.list(actor,{cursor:null,limit:1});assert.equal(page.items.length,1);assert(page.nextCursor);
 const next=await core.list(actor,{cursor:page.nextCursor,limit:1});assert.equal(next.items.length,1);assert.notEqual(next.items[0].id,page.items[0].id);
 assert.equal(next.nextCursor,null);
 assert.equal((await core.list(ownerActor,{cursor:null,limit:30})).items.length,2);
 await assert.rejects(core.ownerOrder(actor,{id:atm.id}),/forbidden/);
 const inspection=await core.ownerOrder(ownerActor,{id:atm.id});assert.equal(inspection.order.balance,atm.total);assert.equal(inspection.work.packet.sourceOrderId,atm.id);assert(!JSON.stringify(inspection).includes(ai.recipient.email));
 const reviewReq={id:atm.id,eventId:randomUUID(),expected:inspection.order.revision,packetHash:inspection.work.packetHash,confirmation:'REVIEW_DESIGN_ONLY'};
 await assert.rejects(core.reviewWork(ownerActor,{...reviewReq,packetHash:'0'.repeat(64)}),/review_conflict/);
 const reviewed=await core.reviewWork(ownerActor,reviewReq);assert.equal(reviewed.review.current,true);assert.equal(reviewed.manufacturingReleased,false);
 assert.deepEqual(await core.reviewWork(ownerActor,reviewReq),reviewed);
 // A pending newer query is not the earlier positive evidence. Reservation
 // itself must stale the review, then new positive evidence requires new review.
 psql(['-c',"update cat_pay_live_private.query_requests set created_at=created_at-interval '2 minutes' where order_id="+lit(atm.id)]);
 const recheck=await repo.reserve_query({p_user:owner,p_session:ownerSession,p_id:atm.id,p_event:randomUUID(),p_kind:'payment'});
 const pending=await core.ownerOrder(ownerActor,{id:atm.id});assert.equal(pending.review.current,false);assert(pending.order.revision>reviewed.order.revision);
 await assert.rejects(core.reviewWork(ownerActor,{...reviewReq,eventId:randomUUID(),expected:pending.order.revision}),/review_conflict/);
 await repo.record({p_id:atm.id,p_receipt:ar,p_query:recheck.queryId});
 const refreshed=await core.ownerOrder(ownerActor,{id:atm.id});
 const rereview=await core.reviewWork(ownerActor,{...reviewReq,eventId:randomUUID(),expected:refreshed.order.revision});assert.equal(rereview.review.current,true);
 await core.refund(actor,{id:atm.id,eventId:randomUUID()});
 assert.equal((await core.ownerOrder(ownerActor,{id:atm.id})).review.current,false);
 console.log('CFG06-B2 pending latest query invalidates review; fresh positive evidence needs explicit new review PASS');
 console.log('CFG06-B2 claim once, old capability denied, pagination, owner inspection, revision-bound design review and refund invalidation PASS');
 await assert.rejects(core.quote(actor,quote),/checkout_disabled/);
 assert.deepEqual(await core.create(actor,body),a);
 const v=await repo.bound_attempt({p_trade:f.fields.MerchantTradeNo});assert.equal(v.attempt.orderId,a.id);
 // No actual provider request, just synthetic signature verified by production code.
 const {openPaymentCredentials}=await import('../cat-pay-config-candidate.mjs'),{checkMac}=await import('../cat-ecpay-checkout.mjs');
 const creds=openPaymentCredentials({mode:'production',version:v.credentialRow.version,keyId:v.credentialRow.envelope.keyId,master,envelope:v.credentialRow.envelope});
 const common={MerchantID:v.attempt.merchantId,MerchantTradeNo:v.attempt.tradeNo,TradeAmt:String(a.total),TradeNo:'87654321',PaymentType:'Credit_CreditCard',PaymentDate:'2026/12/18 00:01:00'};
 const signed=x=>new URLSearchParams({...x,CheckMacValue:checkMac(x,creds)}).toString();
 const notice=signed({...common,RtnCode:'1',SimulatePaid:'0',gwsr:'123456'});
 assert.equal(await core.notice('return_url',notice),'1|OK');
 assert.equal((await core.detail(actor,{id:a.id})).authorized,0);
 const q=await repo.reserve_query({p_user:owner,p_session:ownerSession,p_id:a.id,p_event:randomUUID(),p_kind:'payment'});
 const {livePaymentReceipt,liveCreditReceipt}=await import('../cat-pay-live-provider.mjs');
 const rec=livePaymentReceipt(q,()=>master,'query_response',signed({...common,TradeStatus:'1'}));
 const auth=await repo.record({p_id:a.id,p_receipt:rec,p_query:q.queryId});assert.equal(auth.authorized,a.total);assert.equal(auth.captured,0);assert.equal(auth.balance,0);
 assert.equal(await core.notice('return_url',notice),'1|OK');
 // Bypass waiting only by changing disposable fixture request time, not application rules.
 psql(['-c',"update cat_pay_live_private.query_requests set created_at=created_at-interval '2 minutes' where order_id="+lit(a.id)]);
 const cq=await repo.reserve_query({p_user:owner,p_session:ownerSession,p_id:a.id,p_event:randomUUID(),p_kind:'credit_detail'});
 const response={RtnMsg:'',RtnValue:{TradeID:'123456',amount:String(a.total),clsamt:String(a.total),status:'已關帳',close_data:[{sno:'1234',amount:String(a.total),status:'已關帳'}]}};
 const authorizedResponse={RtnMsg:'',RtnValue:{TradeID:'123456',amount:String(a.total),clsamt:'0',status:'已授權',close_data:[]}};
 const before=await repo.record({p_id:a.id,p_receipt:liveCreditReceipt(cq,()=>master,JSON.stringify(authorizedResponse)),p_query:cq.queryId});
 const beforeId=Number(psql(['-c',"select id from cat_pay_live_private.evidence where query_id="+lit(cq.queryId)]));
 const actionEvent=randomUUID(),actionArgs={id:a.id,eventId:actionEvent,kind:'C',expected:before.revision,detailEvidence:beforeId};
 // CI must not fail solely because it runs during the provider daily hold.
 // Use an explicit fixture-only clock branch: if the real window applies,
 // validate denial, then prove subsequent flow with externally observed capture.
 const inWindow=psql(['-c',"select ((clock_timestamp() at time zone 'Asia/Taipei')::time between time '20:15' and time '20:30')::text"])==='true';
 if(inWindow){await assert.rejects(core.reserveCreditAction(ownerActor,actionArgs),/action_unavailable/);}
 else {
  const command=await core.reserveCreditAction(ownerActor,actionArgs);assert.equal(command.fields.Action,'C');
  await core.recordActionOutcome(actionEvent,'unknown_or_failed','synthetic connection timeout');
  const current=await core.detail(actor,{id:a.id});
  await assert.rejects(core.reserveCreditAction(ownerActor,{...actionArgs,eventId:randomUUID(),expected:current.revision}),/action_review_required/);
  assert.equal(current.captured,0);
 }
 // Query reservation timestamps are normally immutable. For CI only, age
 // the previous queries enough to pass cooldown while retaining their order.
 psql(['-c',"update cat_pay_live_private.query_requests set created_at=created_at-interval '2 minutes' where order_id="+lit(a.id)]);
 const captureQuery=await repo.reserve_query({p_user:owner,p_session:ownerSession,p_id:a.id,p_event:randomUUID(),p_kind:'credit_detail'});
 const captured=await repo.record({p_id:a.id,p_receipt:liveCreditReceipt(captureQuery,()=>master,JSON.stringify(response)),p_query:captureQuery.queryId});assert.equal(captured.captured,a.total);assert.equal(captured.bankPayoutVerified,false);
 const requested=await core.refund(actor,{id:a.id,eventId:randomUUID()});assert.equal(requested.refundRequested,true);assert.equal(requested.refunded,0);
 const captureId=Number(psql(['-c',"select id from cat_pay_live_private.evidence where query_id="+lit(captureQuery.queryId)]));
 if(!inWindow){
  const refundAction=randomUUID(),req={id:a.id,eventId:refundAction,kind:'R',expected:requested.revision,detailEvidence:captureId};
  const command=await core.reserveCreditAction(ownerActor,req);assert.equal(command.fields.Action,'R');
  await core.recordActionOutcome(refundAction,'accepted_unconfirmed','synthetic accepted response');
  const held=await core.detail(actor,{id:a.id});assert.equal(held.refunded,0);assert.equal(held.balance,a.total);
  await assert.rejects(core.reserveCreditAction(ownerActor,{...req,eventId:randomUUID(),expected:held.revision}),/action_review_required/);
 }
 // Independent later provider evidence records the refund, not the request or DoAction ACK.
 psql(['-c',"update cat_pay_live_private.query_requests set created_at=created_at-interval '2 minutes' where order_id="+lit(a.id)]);
 const rq=await repo.reserve_query({p_user:owner,p_session:ownerSession,p_id:a.id,p_event:randomUUID(),p_kind:'credit_detail'});
 const rr={...response,RtnValue:{...response.RtnValue,close_data:[...response.RtnValue.close_data,{sno:'1235',amount:String(-a.total),status:'已關帳'}]}};
 const refundEvidence=liveCreditReceipt(rq,()=>master,JSON.stringify(rr));
 const done=await repo.record({p_id:a.id,p_receipt:refundEvidence,p_query:rq.queryId});assert.equal(done.refunded,a.total);assert.equal(done.balance,0);
 assert.deepEqual(await repo.record({p_id:a.id,p_receipt:refundEvidence,p_query:rq.queryId}),done);
 assert.deepEqual(await core.purgeRecipient(ownerActor,{limit:10}),{purged:0,atmPurged:0});
 psql(['-c',"update cat_pay_live_private.recipients set erase_after=clock_timestamp()-interval '1 minute' where order_id="+lit(a.id)]);
 assert.deepEqual(await core.purgeRecipient(ownerActor,{limit:10}),{purged:1,atmPurged:0});
 await assert.rejects(core.recipient(ownerActor,{id:a.id,eventId:randomUUID(),purpose:'customer_support'}),/not_found/);
 assert.deepEqual(await core.detail(actor,{id:a.id}),done);
 // G08: transport uncertainty is an audited query outcome, not proof of a
 // declined payment/refund. The same reserved event cannot dispatch twice.
 psql(['-c',"update cat_pay_live_private.query_requests set created_at=created_at-interval '2 minutes' where order_id="+lit(a.id)]);
 let transfers=0;
 const failureCore=makeLivePaymentCore({...coreConfig,transport:async()=>{transfers++;throw Error('synthetic sensitivity must not persist')}});
 const failedEvent=randomUUID(),failedArgs={id:a.id,eventId:failedEvent,kind:'payment'};
 await assert.rejects(failureCore.query(ownerActor,failedArgs),/query_unavailable/);
 assert.equal(transfers,1);
 await assert.rejects(failureCore.query(ownerActor,failedArgs),/query_already_reserved/);assert.equal(transfers,1);
 let historical=await core.ownerOrder(ownerActor,{id:a.id});
 assert.equal(historical.queries[0].id,failedEvent);assert.equal(historical.queries[0].state,'unknown_or_failed');assert.equal(historical.queries[0].failureStage,'transport_or_response');
 assert.equal(historical.order.refunded,a.total);assert.equal(historical.order.balance,0);assert(!JSON.stringify(historical).includes('synthetic sensitivity'));
 // A lost acknowledgement after committed evidence cannot turn it into failure.
 await repo.record_query_failure({p_id:a.id,p_query:rq.queryId,p_stage:'record_unconfirmed'});
 historical=await core.ownerOrder(ownerActor,{id:a.id});
 const observed=historical.queries.find(x=>x.id===rq.queryId);assert.equal(observed.state,'observed');assert.equal(observed.failureStage,null);
 assert.equal(psql(['-c',"select count(*) from cat_pay_live_private.query_failures where query_id="+lit(failedEvent)]),'1');
 console.log('G08 durable unknown query, no retry, observed evidence survives lost ack, unchanged money facts PASS');
 for(const role of ['anon','authenticated','service_role'])assert.equal(psql(['-c',"select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='cat_pay_live_private' and c.relkind='r' and (not c.relrowsecurity or has_table_privilege("+lit(role)+",c.oid,'SELECT,INSERT,UPDATE,DELETE'))"]),'0');
 for(const role of ['anon','authenticated'])assert.equal(psql(['-c',"select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where (n.nspname='cat_pay_live_private' or (n.nspname='public' and p.proname like 'cat_pay_live_%')) and has_function_privilege("+lit(role)+",p.oid,'EXECUTE')"]),'0');
 console.log('CFG06-A real namespace isolated migration: closed by default, encrypted PII, immutable retry, one signed reservation, paused historical callback, dual-source authorization not capture, credit detail capture, refund evidence/retention and RLS PASS');
 console.log('CFG06-A credit actions: '+(inWindow?'daily hold verified; actual reserve path deferred in this runner window':'C reserved, unknown result, same-action denial, fresh capture evidence, R reserved, acceptance not refund, same-action denial, later confirmed refund PASS'));
}
