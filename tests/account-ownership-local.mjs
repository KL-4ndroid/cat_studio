// Real local-only Auth, PostgreSQL and REST tests. Run after base Studio/Gallery
// and manual-review schemas on a NEW disposable stack, not a hosted project.
// Never use real accounts or export tokens. Batch A CI generates the CLI migration locally.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {randomUUID,randomBytes,createHash,createHmac} from 'node:crypto';
import {credentialHash,validateSubmission,CONSENT_VERSION} from '../cat-gallery-contract.mjs';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';

const cfg=JSON.parse(fs.readFileSync(process.env.CAT_LOCAL_STATUS,'utf8'));
assert.equal(cfg.API_URL,'http://127.0.0.1:54321');
assert.match(cfg.DB_URL,/^postgresql:\/\/postgres:[^@]+@127\.0\.0\.1:54322\/postgres$/);
// Pass SQL through stdin, never echo command arguments or the database URL in failures.
const sql=q=>{
 try{return execFileSync('psql',[cfg.DB_URL,'-X','-qAt','-v','ON_ERROR_STOP=1','-f','-'],{input:q,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim()}
 catch(e){const reason=String(e.stderr||'').split('\n').filter(l=>/\bERROR:/.test(l)).map(l=>l.replace(/^.*?ERROR:\s*/,'')).join('; ');throw Error('SQL failed: '+(reason||'local command failed'))}
};
const hash=v=>createHash('sha256').update(v).digest('hex');
const secret=randomBytes(32), ipBucket=hash(randomBytes(32));
const hmac=(v)=>createHmac('sha256',secret).update(v).digest('hex');
const quote=v=>"'"+String(v).replaceAll("'","''")+"'";
assert.equal(sql("select count(*) from public.gallery_works"),'0','require disposable empty Gallery');
assert.equal(sql("select to_regclass('public.cat_account_items') is null"),'t','require uninstalled candidate');
const authGrantQuery="select has_table_privilege('service_role','auth.users','SELECT') or has_table_privilege('service_role','auth.sessions','SELECT')";
const authGrants=sql(authGrantQuery);
const source=fs.readFileSync(new URL('../docs/ACCOUNT_DB_CANDIDATE.sql',import.meta.url),'utf8');
assert(process.env.CAT_ACCOUNT_SQL,'require CLI-generated candidate file');
assert.match(process.env.CAT_ACCOUNT_SQL,/[0-9]{14}_cat_account\.sql$/);
const migration=fs.readFileSync(process.env.CAT_ACCOUNT_SQL,'utf8');assert.equal(migration,source);
assert.match(migration,/\ncommit;\n$/);
sql(migration.replace(/\ncommit;\n$/,'\nrollback;\n'));
assert.equal(sql("select to_regclass('public.cat_account_items') is null"),'t','transactional pre-commit rollback must leave no ownership tables');
assert.equal(sql("select to_regnamespace('cat_account_internal') is null"),'t','transactional pre-commit rollback must leave no new schema');
sql(migration);
sql("notify pgrst, 'reload schema'");
assert.equal(sql(authGrantQuery),authGrants,'must not widen Auth grants');
assert.equal(sql("select count(*) from pg_class where relnamespace='public'::regnamespace and relname in ('cat_account_items','cat_account_claim_events') and relrowsecurity"),'2');
for(const role of ['anon','authenticated','service_role']){
 const grants=sql("select has_table_privilege("+quote(role)+",'public.cat_account_items','UPDATE') or has_table_privilege("+quote(role)+",'public.cat_account_items','DELETE') or has_table_privilege("+quote(role)+",'public.cat_account_claim_events','UPDATE') or has_table_privilege("+quote(role)+",'public.cat_account_claim_events','DELETE')");
 assert.equal(grants,'f','ownership/audit must be append-only in batch A');
}

async function call(path,{method='POST',key=cfg.SERVICE_ROLE_KEY,token=key,body}={}){
 const response=await fetch(cfg.API_URL+path,{method,headers:{apikey:key,Authorization:'Bearer '+token,...(body===undefined?{}:{'Content-Type':'application/json'})},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',signal:AbortSignal.timeout(30000)});
 let data;try{data=await response.json()}catch{data=null}
 return {ok:response.ok,status:response.status,data};
}
async function rpc(name,body,options={}){
 const res=await call('/rest/v1/rpc/'+name,{body,...options});
 if(options.deny){assert.equal(res.ok,false,name+' unexpectedly succeeded');return res;}
 assert.equal(res.ok,true,name+' HTTP '+res.status+' '+(res.data?.message||''));return res.data;
}
async function user(){
 const email='acc-fixture-'+randomUUID()+'@example.test',password=randomBytes(24).toString('hex');
 const created=await call('/auth/v1/admin/users',{body:{email,password,email_confirm:true}});
 assert(created.ok,'create isolated Auth fixture failed');
 const login=await call('/auth/v1/token?grant_type=password',{key:cfg.ANON_KEY,body:{email,password}});
 assert(login.ok,'fixture login failed');
 const token=login.data.access_token,claims=JSON.parse(Buffer.from(token.split('.')[1],'base64url').toString());
 assert.equal(created.data.id,claims.sub);assert(claims.session_id);
 return {id:claims.sub,session:claims.session_id,token,bucket:hmac('cat-account-claim-actor-v1:'+claims.sub)};
}
const a=await user(), b=await user(), c=await user();
const identity=u=>({p_actor:u.id,p_session:u.session});
const ear={mode:1,cols:['cream','cream','cream'],zones:Object.fromEntries(['leftEar','rightEar','leftForehead','rightForehead','centerForehead','leftCheek','rightCheek','muzzle'].map(k=>[k,0])),join:'meet',finish:'solid',muzzle:0,stripe:0,unpaintedBase:true,drawing:[]};
const design={format:'MILUBANBAN-CAT-DESIGN-V4',version:4,revision:'5.0.1',same:true,left:ear,right:ear,geometry:normalizeGeometry({}),palette:[{id:'cream',name:'奶油白',hex:'#E9D9C8',enabled:true}]};
const sub=(story='')=>validateSubmission({requestId:randomUUID(),design,title:'ACC isolated fixture',story,consent:{version:CONSENT_VERSION,public:true,remix:false},render:{renderer:'catlab-2d-v1',pigment:'natural',pearls:true}});
const fields=s=>({p_request:s.requestId,p_content:s.content,p_content_hash:s.contentHash,p_design_hash:s.content.designHash});
async function work(){
 const id=randomUUID(),mg=credentialHash(id,randomBytes(32).toString('base64url'),secret),s=sub();
 const args={p_id:id,p_management_hash:mg,p_bucket:hash(randomBytes(32)),...fields(s)};
 const receipt=await rpc('gallery_submit',args);assert.equal(receipt.seq,1);
 return {id,mg,args};
}
const claimArgs=(u,w,request=randomUUID())=>({...identity(u),p_id:w.id,p_request:request,p_management_hash:w.mg,p_actor_bucket:u.bucket,p_ip_bucket:ipBucket});
const claim=(u,w,request)=>rpc('cat_account_claim',claimArgs(u,w,request));
const deny=(name,args)=>rpc(name,args,{deny:true});
const read=w=>rpc('gallery_manage_read',{p_id:w.id,p_management_hash:w.mg});
let apiReady=false;
for(let i=0;i<40;i++){
 const probe=await call('/rest/v1/rpc/cat_account_session_active',{body:identity(a)});
 if(probe.ok&&probe.data===true){apiReady=true;break;}
 await new Promise(r=>setTimeout(r,250));
}
assert(apiReady,'account schema not available via local REST or session invalid');
const valid=await rpc('cat_account_session_active',identity(a));assert.equal(valid,true);
assert.equal(await rpc('cat_account_session_active',{p_actor:b.id,p_session:a.session}),false);
assert.equal(await rpc('cat_account_session_active',{p_actor:a.id,p_session:randomUUID()}),false);

const w=await work(),pre=await read(w);
assert.equal(pre.seq,1);
assert.throws(()=>sql('begin isolation level repeatable read; select public.gallery_manage_read('+quote(w.id)+','+quote(w.mg)+'); rollback;'),/account_isolation_required/,'old snapshots must not authorize guest reads');
const requestA=randomUUID(),requestB=randomUUID();
const wrong=await rpc('cat_account_claim',{...claimArgs(a,w),p_management_hash:'0'.repeat(64)});
assert.deepEqual(wrong,{error:'not_found'});
assert.equal(sql("select hits from public.gallery_rate where bucket="+quote(a.bucket)),'1','failed guess must persist budget');
const [x,y]=await Promise.all([claim(a,w,requestA),claim(b,w,requestB)]);
const won=x.status==='claimed'?a:b,lost=won===a?b:a,first=won===a?x:y,loser=won===a?y:x,req=won===a?requestA:requestB;
assert.equal(first.status,'claimed');assert.deepEqual(loser,{error:'not_found'});
assert.equal(sql('select count(*) from public.cat_account_items where gallery_public_id='+quote(w.id)),'1');
assert.deepEqual(await claim(won,w,req),{itemId:first.itemId,publicId:w.id,status:'already_joined'});
assert.deepEqual(await claim(lost,w),{error:'not_found'});
assert.equal(sql('select count(*) from public.cat_account_claim_events where item_id='+quote(first.itemId)),'1','same request must not add audit');
assert.equal(sql('select seq from public.gallery_works where public_id='+quote(w.id)),String(pre.seq));
assert.equal(sql('select count(*) from public.gallery_revisions where public_id='+quote(w.id)),'1');
assert.equal(sql('select count(*) from public.gallery_events where public_id='+quote(w.id)),'1');
console.log('PASS real Auth session, wrong-code budget, two-account atomic claim, retry, unchanged Gallery history');

const m={p_id:w.id,p_management_hash:w.mg},q=randomUUID(),rev={...m,p_expected:1,...fields(sub('candidate revision'))},mediaHash='a'.repeat(64);
const stage={...m,p_request:q};
const legacy=[
 ['gallery_submit',w.args],['gallery_revise',rev],
 ['gallery_transition',{p_id:w.id,p_expected:1,p_action:'withdraw',p_revision:null,p_actor:null,p_management_hash:w.mg,p_enabled:null}],
 ['gallery_manage_read',m],['gallery_rotate_management',{p_id:w.id,p_expected:1,p_old_hash:w.mg,p_new_hash:'b'.repeat(64)}],
 ['gallery_stage_info',stage],['gallery_stage_part',{...stage,p_part:0}],['gallery_stage_put',{...stage,p_part:0,p_data:'YQ==',p_hash:mediaHash}],
 ['gallery_stage_reserve',{...stage,p_bucket:mediaHash,p_total:950001,p_raw_hash:mediaHash,p_expected:1}],
 ['gallery_stage_finish',{...stage,p_raw_hash:mediaHash,p_content:rev.p_content,p_content_hash:rev.p_content_hash,p_design_hash:rev.p_design_hash}],
 ['gallery_metadata_input',{...stage,p_expected:1}],
 ['gallery_manual_reserve',{...m,p_expected:1,p_revision:1,p_media_hash:mediaHash}],
 ['gallery_manual_stored',{...m,p_expected:1,p_revision:1,p_media_hash:mediaHash}],
 ['gallery_manual_upload_gate',{...m,p_expected:1,p_revision:1,p_bucket:mediaHash}],
 ['gallery_manual_metadata_media',{...stage,p_expected:1}],
 ['gallery_manual_revise_story',{...rev,p_media_hash:mediaHash}]
];
for(const [name,args] of legacy){const res=await deny(name,args);assert.equal(res.data?.message,'not_found',name);}
for(const u of [a,b]){
 const creds={key:cfg.ANON_KEY,token:u.token};
 await rpc('cat_account_claim',claimArgs(u,w),{...creds,deny:true});
 await rpc('cat_account_session_active',identity(u),{...creds,deny:true});
 for(const table of ['cat_account_items','cat_account_claim_events','studio_orders']){
  const res=await call('/rest/v1/'+table+'?select=*',{...creds,method:'GET'});
  assert(!res.ok||(Array.isArray(res.data)&&res.data.length===0),'private table leaked');
 }
}
await rpc('cat_account_claim',claimArgs(a,w),{key:cfg.ANON_KEY,deny:true});
assert.equal(sql('select seq from public.gallery_works where public_id='+quote(w.id)),'1');
console.log('PASS all 16 legacy guest RPCs denied after claim; browser roles cannot access account RPCs or private rows');

const u=await work(),next=credentialHash(u.id,randomBytes(32).toString('base64url'),secret);
const rotated=rpc('gallery_rotate_management',{p_id:u.id,p_expected:1,p_old_hash:u.mg,p_new_hash:next}).then(data=>({ok:true,data}),()=>({ok:false}));
const [rotate,claimed]=await Promise.all([rotated,claim(c,u)]);
assert.notEqual(rotate.ok,claimed.status==='claimed','claim and old-token rotation must be mutually exclusive');
if(rotate.ok){assert.deepEqual(claimed,{error:'not_found'});assert.equal((await claim(c,{...u,mg:next})).status,'claimed');}
else assert.equal(claimed.status,'claimed');
await deny('gallery_manage_read',{p_id:u.id,p_management_hash:u.mg});
await deny('gallery_manage_read',{p_id:u.id,p_management_hash:next});
const v=await work(),withdrawArgs={p_id:v.id,p_expected:1,p_action:'withdraw',p_revision:null,p_actor:null,p_management_hash:v.mg,p_enabled:null};
const [withdrawing,joining]=await Promise.all([rpc('gallery_transition',withdrawArgs).then(data=>({ok:true,data}),()=>({ok:false})),claim(c,v)]);
assert.equal(joining.status,'claimed');
assert.equal(sql('select seq from public.gallery_works where public_id='+quote(v.id)),withdrawing.ok?'2':'1');
await deny('gallery_transition',{...withdrawArgs,p_expected:withdrawing.ok?2:1});
const z=await work(),revArgs={p_id:z.id,p_management_hash:z.mg,p_expected:1,...fields(sub('race revision'))};
const [revising,joiningRev]=await Promise.all([rpc('gallery_revise',revArgs).then(data=>({ok:true,data}),()=>({ok:false})),claim(c,z)]);
assert.equal(joiningRev.status,'claimed');
assert.equal(sql('select seq from public.gallery_works where public_id='+quote(z.id)),revising.ok?'2':'1');
await deny('gallery_revise',{...revArgs,p_expected:revising.ok?2:1});
console.log('PASS claim vs rotate/withdraw/revise races; no old guest operation after binding');

const logout=await call('/auth/v1/logout?scope=local',{key:cfg.ANON_KEY,token:c.token});assert(logout.ok);
assert.equal(await rpc('cat_account_session_active',identity(c)),false);
await deny('cat_account_claim',claimArgs(c,await work()));
console.log('PASS real local logout invalidates session; revoked account cannot claim');
// Fresh, dedicated synthetic rate buckets; do not modify the production limit
// or reuse the earlier concurrency fixture's partially consumed allowance.
const rateUser=await user(),rateWork=await work(),rateIp=hash(randomBytes(32));
const invalidGuess={...claimArgs(rateUser,rateWork),p_ip_bucket:rateIp,p_management_hash:'0'.repeat(64)};
for(let i=0;i<10;i++)assert.deepEqual(await rpc('cat_account_claim',{...invalidGuess,p_request:randomUUID()}),{error:'not_found'});
assert.deepEqual(await rpc('cat_account_claim',{...invalidGuess,p_request:randomUUID()}),{error:'rate_limited'});
assert.equal(sql("select hits from public.gallery_rate where bucket="+quote(rateUser.bucket)),'11');
assert.deepEqual(await rpc('cat_account_claim',{...claimArgs(rateUser,rateWork),p_ip_bucket:rateIp}),{error:'rate_limited'});
assert.equal(sql("select count(*) from public.cat_account_items where gallery_public_id="+quote(rateWork.id)),'0');
console.log('PASS 10/account/hour claim budget; failed guesses commit and a valid code cannot bypass the cap');
console.log('PASS ACC ownership review candidate local checks (not full ACC-01/03 or hosted acceptance)');
