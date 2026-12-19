// Executed only inside the existing disposable real Supabase QA02 stack.
// All credentials below are synthetic, and no live URL or key is accepted.
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {sealPaymentCredentials,openPaymentCredentials,validatePaymentPolicy} from '../cat-pay-config-candidate.mjs';
const UUID=/^[0-9a-f-]{36}$/i;
const lit=x=>"'"+String(x).replaceAll("'","''")+"'";
export async function runPaymentConfigLocalQA({psql,url,serviceKey,anon,owner,member}){
 if(process.env.PAY_DISPOSABLE_DB!=='1'||process.env.PAY_TX_LOCAL!=='1'||url!=='http://127.0.0.1:54321'||!UUID.test(owner)||!UUID.test(member))throw Error('disposable_config_required');
 assert.equal(psql(['-c',"select (to_regnamespace('cat_pay_local_fixture') is not null and to_regnamespace('cat_pay_cfg_private') is null)::text"]),'true');
 assert.equal(psql(['-c',"select count(*) from auth.users"]),'3');
 psql(['-c','create extension if not exists supabase_vault with schema vault']);
 psql(['-f',fileURLToPath(new URL('../docs/pay-config/pay-config-candidate.sql',import.meta.url))]);
 const session=u=>{const id=psql(['-c','select id from auth.sessions where user_id='+lit(u)+' order by created_at desc limit 1']);assert(UUID.test(id));return id;};
 const ownerSession=session(owner),memberSession=session(member);
 const rpc=async(name,body,key=serviceKey)=>{
  const response=await fetch(url+'/rest/v1/rpc/cat_pay_cfg_'+name,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(10000)});
  return {ok:response.ok,status:response.status,body:await response.json()};
 };
 const args=(mode='stage')=>({p_user:owner,p_session:ownerSession,p_mode:mode});
 let ready=false;for(let i=0;i<20;i++){const s=await rpc('status',args());if(s.ok){ready=true;break}await new Promise(r=>setTimeout(r,500));}assert(ready,'configuration REST schema not ready');
 const access=await rpc('status',args());assert.equal(access.body.version,0);assert.equal(access.body.policy,null);assert.equal(access.body.productionAvailable,false);
 const credentials={merchantId:'9000000001',hashKey:'SyntheticKey0001',hashIV:'SyntheticIV00001'},master=randomBytes(32).toString('base64url'),keyId='v1';
 const envelope=(mode,version)=>sealPaymentCredentials({mode,version,keyId,master,credentials});
 const write=(mode,expected)=>({...args(mode),p_expected:expected,p_envelope:envelope(mode,expected+1)});
 const creds=write('stage',0),prod=write('production',0);
 assert.equal((await rpc('save_credentials',creds,anon)).ok,false);
 assert.equal((await rpc('save_credentials',{...creds,p_user:member,p_session:memberSession})).ok,false);
 assert.equal((await rpc('save_credentials',{...creds,p_session:memberSession})).ok,false);
 assert.equal((await rpc('save_credentials',{...creds,p_envelope:{merchantId:credentials.merchantId}})).ok,false);
 for(const ciphertext of ['', 'A'.repeat(513), 'A!']) {
  const rejected=await rpc('save_credentials',{...creds,p_envelope:{...creds.p_envelope,ciphertext}});
  assert.equal(rejected.ok,false);assert.equal(rejected.body?.message,'cfg_invalid');
 }
 assert.equal((await rpc('status',args())).body.version,0);

 const concurrent=await Promise.all([rpc('save_credentials',creds),rpc('save_credentials',creds)]);
 // Log only HTTP status and constrained SQLSTATE / known error labels, never raw body.
 const summary=concurrent.map(r=>({status:r.status,code:typeof r.body?.code==='string'&&/^[A-Z0-9]{5}$/.test(r.body.code)?r.body.code:'unknown',reason:['cfg_invalid','cfg_forbidden','cfg_reauthentication_required','cfg_conflict','cfg_limit'].includes(r.body?.message)?r.body.message:'other'}));
 assert.equal(concurrent.filter(r=>r.ok).length,1,'concurrent save must have one winner '+JSON.stringify(summary));
 assert.equal(concurrent.filter(r=>!r.ok&&r.body?.message==='cfg_conflict').length,1,'loser must be a version conflict');
 const saved=concurrent.find(r=>r.ok).body;assert.equal(saved.version,1);assert.equal(saved.configured,true);
 for(const value of Object.values(credentials))assert(!JSON.stringify(saved).includes(value));
 assert.equal((await rpc('status',args('production'))).body.version,0);
 assert.equal((await rpc('save_credentials',prod)).body.version,1);
 assert.equal((await rpc('save_credentials',write('stage',1))).body.version,2);
 assert.equal((await rpc('save_credentials',creds)).ok,false);
 const rows=JSON.parse(psql(['-c',"select jsonb_agg(jsonb_build_object('mode',c.mode,'version',c.version,'envelope',v.decrypted_secret::jsonb) order by c.mode,c.version) from cat_pay_cfg_private.credentials c join vault.decrypted_secrets v on v.id=c.vault_id"]));
 assert.equal(rows.length,3);
 for(const row of rows){assert.equal(JSON.stringify(openPaymentCredentials({...row,keyId,master})),JSON.stringify(credentials));for(const value of Object.values(credentials))assert(!JSON.stringify(row.envelope).includes(value));}
 const policy=validatePaymentPolicy({unitPrice:800,homeShipping:80,freeShippingThreshold:null,maxQuantity:5,leadDaysMin:7,leadDaysMax:14,atmExpiryDays:3,paymentMethods:['Credit','ATM']});
 const draft={...args('production'),p_expected:0,p_policy:policy};
 assert.equal((await rpc('save_policy',{...draft,p_policy:{...policy,unitPrice:0}})).ok,false);
 assert.equal((await rpc('save_policy',{...draft,p_policy:{...policy,acceptNewPayments:true}})).ok,false);
 const savedPolicy=await rpc('save_policy',draft);assert(savedPolicy.ok);assert.equal(savedPolicy.body.policyVersion,1);assert.deepEqual(savedPolicy.body.policy,policy);assert.equal(savedPolicy.body.acceptNewPayments,false);
 assert.equal((await rpc('save_policy',draft)).ok,false);
 for(const role of ['anon','authenticated','service_role']){
  const priv=psql(['-c',"select (has_table_privilege("+lit(role)+",'cat_pay_cfg_private.credentials','SELECT') or has_table_privilege("+lit(role)+",'cat_pay_cfg_private.policies','UPDATE'))::text"]);assert.equal(priv,'false');
 }
 for(const role of ['anon','authenticated'])assert.equal(psql(['-c',"select has_function_privilege("+lit(role)+",'public.cat_pay_cfg_save_credentials(uuid,uuid,text,integer,jsonb)','EXECUTE')::text"]),'false');
 // Fresh login expires for mutation, not read. Only disposable session is changed.
 psql(['-c',"update auth.sessions set created_at=now()-interval '6 minutes' where id="+lit(ownerSession)]);
 assert.equal((await rpc('status',args())).ok,true);
 assert.equal((await rpc('save_credentials',write('stage',2))).ok,false);
 assert.equal((await rpc('save_policy',{...draft,p_expected:1})).ok,false);
 psql(['-c',"update auth.sessions set created_at=now() where id="+lit(ownerSession)]);
 // Owner revocation atomically blocks status and mutation; restore for old QA.
 psql(['-c','update public.studio_members set active=false where user_id='+lit(owner)]);
 assert.equal((await rpc('status',args())).ok,false);
 assert.equal((await rpc('save_credentials',write('stage',2))).ok,false);
 psql(['-c','update public.studio_members set active=true where user_id='+lit(owner)]);
 assert.equal((await rpc('status',args())).body.version,2);
 const {runProductionCandidateLocalQA}=await import('./pay-production-local-qa.mjs');
 await runProductionCandidateLocalQA({psql,url,serviceKey,anon,owner,member,ownerSession,memberSession,credentials,master,keyId});
 const {runLiveAuthorityQA}=await import('./pay-live-local-qa.mjs');
 await runLiveAuthorityQA({psql,url,serviceKey,anon,owner,member,ownerSession,memberSession,master,keyId});
 console.log('PAY-CFG real isolated Vault/Auth/REST: no plaintext, immutable versions, independent modes, CAS, policy validation, fresh owner and role revocation PASS');
}
