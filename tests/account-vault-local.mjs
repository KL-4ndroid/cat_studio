// Disposable Supabase only; never print credentials or design body.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomUUID,randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
import {makeDeployedAccountHandler} from '../cat-account-api.mjs';
import {vaultProof} from '../cat-account-vault.mjs';
const cfg=JSON.parse(fs.readFileSync(process.env.CAT_LOCAL_STATUS,'utf8'));
assert.equal(cfg.API_URL,'http://127.0.0.1:54321');assert.match(cfg.DB_URL,/^postgresql:\/\/postgres:[^@]+@127\.0\.0\.1:54322\/postgres$/);
const file=process.env.CAT_VAULT_SQL;assert.match(file,/[0-9]{14}_cat_account_vault\.sql$/);
const migration=fs.readFileSync(file,'utf8');assert.equal(migration,fs.readFileSync(new URL('../docs/COLLECTION_VAULT_CANDIDATE.sql',import.meta.url),'utf8'));
function sql(q){try{return execFileSync('psql',[cfg.DB_URL,'-X','-qAt','-v','ON_ERROR_STOP=1','-f','-'],{input:q,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim();}catch(e){throw Error('isolated SQL failed: '+String(e.stderr||'').split('\n').filter(l=>/ERROR:/.test(l)).join('; '));}}
assert.equal(sql("select to_regclass('public.cat_account_submission_requests') is not null"),'t');
sql(migration.replace(/\ncommit;\n$/,'\nrollback;\n'));assert.equal(sql("select to_regclass('public.cat_account_vault') is null"),'t');sql(migration);sql("notify pgrst, 'reload schema'");
assert.equal(sql("select count(*) from pg_class where oid in ('public.cat_account_vault'::regclass,'public.cat_account_vault_budget'::regclass) and relrowsecurity"),'2');
for(const role of ['anon','authenticated']){
 assert.equal(sql("select has_table_privilege('"+role+"','public.cat_account_vault','SELECT') or has_table_privilege('"+role+"','public.cat_account_vault_budget','SELECT')"),'f');
 assert.equal(sql("select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','cat_account_internal') and (p.proname like '%vault%' or p.proname='cat_account_collection_import_status') and has_function_privilege('"+role+"',p.oid,'EXECUTE')"),'0');
}
const origin='https://account-ci.example.invalid',env={CAT_ACCOUNT_ENABLED:'1',CAT_ACCOUNT_ORIGIN:origin,SUPABASE_URL:cfg.API_URL,SUPABASE_ANON_KEY:cfg.ANON_KEY,SUPABASE_SERVICE_ROLE_KEY:cfg.SERVICE_ROLE_KEY,GALLERY_MANAGEMENT_SECRET:randomBytes(32).toString('hex'),CAT_VAULT_SECRET:randomBytes(32).toString('hex'),CAT_VAULT_READY:'1',CAT_VAULT_ENABLED:'1'};
const handler=makeDeployedAccountHandler({env,allowLoopback:true});
function browser(ip){
 const jar=new Map();let context=null;
 return {async call(action,body={},extra={}){
  if(['vault-claim','collection-import-status'].includes(action)&&jar.has('__Host-cat-account-access')&&!context){const s=await this.call('status');assert.equal(s.status,200);}
  const headers=new Map(),out={};const res={setHeader:(k,v)=>headers.set(k,v),getHeader:k=>headers.get(k),status:n=>(out.status=n,res),json:v=>(out.body=v,res)};
  await handler({method:'POST',query:{action},body,headers:{origin,'content-type':'application/json','x-vercel-forwarded-for':ip,cookie:[...jar].map(([k,v])=>k+'='+v).join('; '),...(context?{'x-cat-account-context':context}:{}),...extra}},res);
  for(const line of headers.get('Set-Cookie')||[]){const [pair]=line.split(';'),i=pair.indexOf('=');if(line.includes('Max-Age=0;'))jar.delete(pair.slice(0,i));else jar.set(pair.slice(0,i),pair.slice(i+1));}
  assert.match(headers.get('Cache-Control'),/no-store/);if(action==='status'&&out.status===200)context=out.body.context;return out;
 }};
}
const expect=(r,n,label)=>assert.equal(r.status,n,label+': '+(r.body?.error||'status'));
async function user(ip){
 const email='vault-'+randomUUID()+'@example.test',password=randomBytes(24).toString('hex');
 const r=await fetch(cfg.API_URL+'/auth/v1/admin/users',{method:'POST',headers:{apikey:cfg.SERVICE_ROLE_KEY,Authorization:'Bearer '+cfg.SERVICE_ROLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({email,password,email_confirm:true})});assert(r.ok);
 const b=browser(ip);expect(await b.call('login',{email,password}),200,'login');return b;
}
const guest=browser('192.0.2.80'),u=await user('192.0.2.81'),v=await user('192.0.2.82');
const ear={mode:1,cols:['cream','cream','cream'],zones:Object.fromEntries(['leftEar','rightEar','leftForehead','rightForehead','centerForehead','leftCheek','rightCheek','muzzle'].map(k=>[k,0])),join:'meet',finish:'solid',muzzle:0,stripe:0,unpaintedBase:true,drawing:[{tool:'brush',color:'cream',width:8,points:[[42,52],[44,54]]}]};
const design={format:'MILUBANBAN-CAT-DESIGN-V4',version:4,revision:'5.0.1',same:true,left:ear,right:ear,geometry:normalizeGeometry({}),palette:[{id:'cream',name:'奶油白',hex:'#E9D9C8',enabled:true}]};
const code=()=> 'CAT1.'+randomUUID()+'.'+randomBytes(32).toString('base64url');
const c=code(),input={code:c,name:'private fixture',design,render:{renderer:'catlab-2d-v1',pigment:'natural',pearls:true}};
assert.equal((await guest.call('capabilities')).body.vault,true);
expect(await guest.call('vault-read',{code:c},{origin:'https://other.example.invalid'}),403,'origin deny');
expect(await guest.call('vault-claim',{code:c}),401,'guest claim deny');
let ready;for(let i=0;i<40;i++){ready=await guest.call('vault-read',{code:c});if(ready.status===404)break;await new Promise(r=>setTimeout(r,250));}expect(ready,404,'schema ready');
const first=await guest.call('vault-create',input);expect(first,200,'create');const replay=await guest.call('vault-create',input);expect(replay,200,'replay');assert.deepEqual(replay.body,first.body);
expect(await guest.call('vault-create',{...input,name:'different'}),409,'mismatch');
const read=await guest.call('vault-read',{code:c});expect(read,200,'read');assert.deepEqual(read.body.design,design);
const proof=vaultProof(c,env.CAT_VAULT_SECRET);assert.equal(sql("select proof from public.cat_account_vault where id='"+proof.id+"'"),proof.proof);
expect(await guest.call('vault-read',{code:'CAT1.'+proof.id+'.'+randomBytes(32).toString('base64url')}),404,'wrong code');
const claims=await Promise.all([u.call('vault-claim',{code:c}),v.call('vault-claim',{code:c})]);assert.deepEqual(claims.map(r=>r.status).sort(),[200,404]);const winner=claims[0].status===200?u:v;const item=claims.find(r=>r.status===200).body.itemId;
const again=await winner.call('vault-claim',{code:c});expect(again,200,'same owner replay');assert.equal(again.body.itemId,item);assert.equal(again.body.status,'already_joined');
expect(await guest.call('vault-read',{code:c}),404,'claimed guest denied');assert.equal(sql("select state||':'||(design is null)::text from public.cat_account_vault where id='"+proof.id+"'"),'claimed:true');
const hash=sql("select input_hash from public.cat_account_vault where id='"+proof.id+"'");
const loser=winner===u?v:u;const receipt=await winner.call('collection-import-status',{hashes:[hash]});expect(receipt,200,'owner receipt');assert.deepEqual(receipt.body.items,[{hash,itemId:item}]);
const denied=await loser.call('collection-import-status',{hashes:[hash]});expect(denied,200,'other owner receipt');assert.deepEqual(denied.body.items,[]);
expect(await guest.call('collection-import-status',{hashes:[hash]}),401,'guest receipt denied');
expect(await winner.call('collection-import-status',{hashes:Array(31).fill(hash)}),400,'bounded receipt request');
expect(await winner.call('collection-import-status',{hashes:[hash]},{'x-cat-account-context':'0'.repeat(64)}),409,'stale context denied');
const c2=code();expect(await guest.call('vault-create',{...input,code:c2}),200,'second create');env.CAT_VAULT_ENABLED='0';expect(await guest.call('vault-create',{...input,code:code()}),503,'intake pause');expect(await guest.call('vault-read',{code:c2}),200,'read retained');expect(await guest.call('vault-revoke',{code:c2}),200,'revoke retained');expect(await guest.call('vault-read',{code:c2}),404,'revoked denied');expect(await guest.call('vault-revoke',{code:c2}),200,'revoke replay');
console.log('PASS vault isolated RLS, create/replay/hash, origin, cross-account atomic claim, same-owner replay, guest invalidation, intake pause read/revoke, owner-only receipt lookup');
