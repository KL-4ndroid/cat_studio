// ACC-04 real isolated Auth + DB through BFF. No real accounts or hosted data.
// BFF receives synthetic same-origin requests, provider is the actual local stack.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomUUID,randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
import {makeAccountHandler} from '../cat-account-api.mjs';
const cfg=JSON.parse(fs.readFileSync(process.env.CAT_LOCAL_STATUS,'utf8'));
assert.equal(cfg.API_URL,'http://127.0.0.1:54321');
assert.match(cfg.DB_URL,/^postgresql:\/\/postgres:[^@]+@127\.0\.0\.1:54322\/postgres$/);
const origin='https://account-ci.example.invalid', mailpit='http://127.0.0.1:54324';
const env={CAT_ACCOUNT_ENABLED:'1',CAT_ACCOUNT_SIGNUP_ENABLED:'1',CAT_ACCOUNT_ORIGIN:origin,SUPABASE_URL:cfg.API_URL,SUPABASE_ANON_KEY:cfg.ANON_KEY,SUPABASE_SERVICE_ROLE_KEY:cfg.SERVICE_ROLE_KEY,GALLERY_MANAGEMENT_SECRET:randomBytes(32).toString('hex')};
const handler=makeAccountHandler({env,allowLoopback:true,claimReady:false,privateReady:true});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function browser(initial=[]){
 const jar=new Map(initial);let context=null;
 return {jar,async call(action,body={},extra={}){
  if(action.endsWith('-private')||action==='import-one'){
   if(!context&&jar.has('__Host-cat-account-access')){const probe=await this.call('status');if(probe.status===200)context=probe.body.context;}
   if(context)extra={'x-cat-account-context':context,...extra};
  }
  const headers=new Map(),out={};
  const res={setHeader:(k,v)=>headers.set(k,v),getHeader:k=>headers.get(k),status:n=>(out.status=n,res),json:v=>(out.body=v,res)};
  await handler({method:'POST',query:{action},body,headers:{origin,'content-type':'application/json',cookie:[...jar].map(([k,v])=>k+'='+v).join('; '),...extra}},res);
  for(const line of headers.get('Set-Cookie')||[]){
   assert.match(line,/; HttpOnly; Secure; SameSite=Lax$/);
   const [pair]=line.split(';'),i=pair.indexOf('=');
   if(line.includes('Max-Age=0;'))jar.delete(pair.slice(0,i));else jar.set(pair.slice(0,i),pair.slice(i+1));
  }
  assert.match(headers.get('Cache-Control'),/no-store/);
  if(action==='status'&&out.status===200)context=out.body.context;
  if(action==='login'||action==='logout')context=null;
  return out;
 }};
}
function expect(result,code,label){assert.equal(result.status,code,label+': '+(result.body?.error||'unexpected status'));}
// Pass SQL through stdin, never echo command arguments or the database URL in failures.
const sql=q=>{
 try{return execFileSync('psql',[cfg.DB_URL,'-X','-qAt','-v','ON_ERROR_STOP=1','-f','-'],{input:q,encoding:'utf8',stdio:['pipe','pipe','pipe']}).trim()}
 catch(e){const reason=String(e.stderr||'').split('\n').filter(l=>/\bERROR:/.test(l)).map(l=>l.replace(/^.*?ERROR:\s*/,'')).join('; ');throw Error('SQL failed: '+(reason||'local command failed'))}
};

const file=process.env.CAT_ACCOUNT_PRIVATE_SQL;
assert.match(file||'',/[0-9]{14}_cat_account_private\.sql$/);
const migration=fs.readFileSync(file,'utf8');
assert.equal(migration,fs.readFileSync(new URL('../docs/ACCOUNT_PRIVATE_CANDIDATE.sql',import.meta.url),'utf8'));
assert.equal(sql("select to_regclass('public.cat_account_items') is not null"),'t','apply A first');
assert.equal(sql("select to_regclass('public.cat_account_private_requests') is null"),'t');
const beforeGallery=sql("select count(*) from public.gallery_works"),beforeRevision=sql("select count(*) from public.gallery_revisions"),beforeEvents=sql("select count(*) from public.gallery_events");
sql(migration.replace(/\ncommit;\n$/,'\nrollback;\n'));
assert.equal(sql("select to_regclass('public.cat_account_private_requests') is null"),'t','rollback leaves no new table');
sql(migration);sql("notify pgrst, 'reload schema'");
assert.equal(sql("select relrowsecurity from pg_class where oid='public.cat_account_private_requests'::regclass"),'t');
for(const role of ['anon','authenticated']){
 assert.equal(sql("select has_table_privilege('"+role+"','public.cat_account_private_requests','SELECT') or has_table_privilege('"+role+"','public.cat_account_items','SELECT')"),'f');
}
assert.equal(sql("select has_column_privilege('service_role','public.cat_account_items','owner_user_id','UPDATE') or has_column_privilege('service_role','public.cat_account_items','gallery_public_id','UPDATE') or has_table_privilege('service_role','public.cat_account_private_requests','UPDATE')"),'f');
async function makeUser(){
 const email='acc-private-'+randomUUID()+'@example.test',password=randomBytes(24).toString('hex');
 const res=await fetch(cfg.API_URL+'/auth/v1/admin/users',{method:'POST',headers:{apikey:cfg.SERVICE_ROLE_KEY,Authorization:'Bearer '+cfg.SERVICE_ROLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({email,password,email_confirm:true})});
 assert(res.ok,'create synthetic Auth fixture failed');const b=browser();
 expect(await b.call('login',{email,password}),200,'private fixture login');
 return {b,email,password};
}
const u=await makeUser(),v=await makeUser(),otherDevice=browser();
expect(await otherDevice.call('login',{email:u.email,password:u.password}),200,'second device session');
let probe;for(let i=0;i<40;i++){probe=await u.b.call('list-private',{cursor:null});if(probe.status===200)break;await delay(250)}
expect(probe,200,'private schema ready');
const ear={mode:1,cols:['cream','cream','cream'],zones:Object.fromEntries(['leftEar','rightEar','leftForehead','rightForehead','centerForehead','leftCheek','rightCheek','muzzle'].map(k=>[k,0])),join:'meet',finish:'solid',muzzle:0,stripe:0,unpaintedBase:true,drawing:[{tool:'brush',color:'cream',width:8,points:[[42,52],[44,54]]}]};
const design={format:'MILUBANBAN-CAT-DESIGN-V4',version:4,revision:'5.0.1',same:true,left:ear,right:ear,geometry:normalizeGeometry({}),palette:[{id:'cream',name:'奶油白',hex:'#E9D9C8',enabled:true}]};
const input={requestId:randomUUID(),name:'private fixture',design,render:{renderer:'catlab-2d-v1',pigment:'natural',pearls:true}};
expect(await browser().call('save-private',input),401,'anonymous save denied');
expect(await u.b.call('save-private',{...input,ownerUserId:randomUUID()}),400,'client actor spoof denied');
const first=await u.b.call('save-private',input);expect(first,200,'save');
const id=first.body.itemId;
const retry=await otherDevice.call('save-private',input);expect(retry,200,'save replay');assert.deepEqual(retry.body,{itemId:id,seq:1,status:'already_saved'});
expect(await u.b.call('save-private',{...input,name:'changed'}),409,'same request different input denied');
const detail=await otherDevice.call('detail-private',{itemId:id});expect(detail,200,'cross-device detail');
assert.deepEqual(detail.body.design,design);assert.deepEqual(detail.body.render,input.render);
expect(await v.b.call('detail-private',{itemId:id}),404,'foreign detail denied');
const staleContext=(await u.b.call('status')).body.context;
expect(await v.b.call('save-private',{...input,requestId:randomUUID()},{'x-cat-account-context':staleContext}),409,'old tab cannot upload to switched account');
const foreign=await v.b.call('list-private',{cursor:null});expect(foreign,200,'other list');assert.deepEqual(foreign.body.items,[]);
const update={...input,requestId:randomUUID(),itemId:id,expected:1,name:'changed name'};
expect(await v.b.call('update-private',update),404,'foreign update denied');
const [one,two]=await Promise.all([u.b.call('update-private',update),otherDevice.call('update-private',{...update,requestId:randomUUID(),name:'parallel update'})]);
assert.deepEqual([one.status,two.status].sort(),[200,409],'CAS one winner');
const next=await u.b.call('detail-private',{itemId:id});expect(next,200,'updated detail');assert.equal(next.body.seq,2);
const duplicate=await u.b.call('import-one',{...input,requestId:randomUUID()});expect(duplicate,200,'independent import');assert.notEqual(duplicate.body.itemId,id);
for(let i=0;i<27;i++){const result=await u.b.call('save-private',{...input,requestId:randomUUID(),name:'quota fixture '+i});expect(result,200,'quota fill')}
const [x,y]=await Promise.all([u.b.call('save-private',{...input,requestId:randomUUID()}),otherDevice.call('import-one',{...input,requestId:randomUUID()})]);
assert.deepEqual([x.status,y.status].sort(),[200,409]);assert.equal((x.status===409?x:y).body.error,'collection_full');
const seen=new Set();let cursor=null;
for(let i=0;i<3;i++){
 const p=await u.b.call('list-private',{cursor});expect(p,200,'bounded list');
 assert.equal(p.body.items.length,i===2?6:12);
 for(const item of p.body.items){assert(!seen.has(item.itemId));seen.add(item.itemId);assert(!Object.hasOwn(item,'design'));assert(!Object.hasOwn(item,'ownerUserId'))}
 cursor=p.body.nextCursor;
}
assert.equal(seen.size,30);assert.equal(cursor,null);
const token=v.b.jar.get('__Host-cat-account-access');
for(const key of [cfg.ANON_KEY,token]){
 for(const table of ['cat_account_items','cat_account_private_requests']){
  const denied=await fetch(cfg.API_URL+'/rest/v1/'+table+'?select=*',{headers:{apikey:cfg.ANON_KEY,Authorization:'Bearer '+key}});
  assert(!denied.ok,'direct browser table read must fail');
 }
}
assert.equal(sql("select count(*) from public.gallery_works"),beforeGallery);
assert.equal(sql("select count(*) from public.gallery_revisions"),beforeRevision);
assert.equal(sql("select count(*) from public.gallery_events"),beforeEvents);
expect(await u.b.call('logout'),200,'logout');expect(await u.b.call('detail-private',{itemId:id}),401,'logout clears private access');
expect(await otherDevice.call('detail-private',{itemId:id}),200,'second device remains signed in');
console.log('PASS ACC-04 real BFF/Auth/DB private save/import, CAS, replay, cross-account denial, quota race, 12-row paging, unchanged Gallery, scoped logout');
