// ACC-04/06 real isolated member Auth + DB + private Storage through BFF. No real accounts or hosted data.
// BFF receives synthetic same-origin requests, provider is the actual local stack.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {randomUUID,randomBytes} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import sharp from 'sharp';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
import {makeDeployedAccountHandler} from '../cat-account-api.mjs';
import {galleryHandler} from '../cat-gallery-api.mjs';
const cfg=JSON.parse(fs.readFileSync(process.env.CAT_LOCAL_STATUS,'utf8'));
assert.equal(cfg.API_URL,'http://127.0.0.1:54321');
assert.match(cfg.DB_URL,/^postgresql:\/\/postgres:[^@]+@127\.0\.0\.1:54322\/postgres$/);
const origin='https://account-ci.example.invalid', mailpit='http://127.0.0.1:54324';
const env={CAT_ACCOUNT_ENABLED:'1',CAT_ACCOUNT_SIGNUP_ENABLED:'1',CAT_ACCOUNT_ORIGIN:origin,SUPABASE_URL:cfg.API_URL,SUPABASE_ANON_KEY:cfg.ANON_KEY,SUPABASE_SERVICE_ROLE_KEY:cfg.SERVICE_ROLE_KEY,GALLERY_MANAGEMENT_SECRET:randomBytes(32).toString('hex')};
Object.assign(env,{GALLERY_MANUAL_REVIEW_ENABLED:'1',GALLERY_SUBMISSIONS_ENABLED:'1',GALLERY_MANAGEMENT_ENABLED:'1'});
// Same factory used by the Vercel wrapper, on the explicitly loopback-only stack.
const handler=makeDeployedAccountHandler({env,allowLoopback:true});
const delay=ms=>new Promise(r=>setTimeout(r,ms));
function browser(initial=[]){
 const jar=new Map(initial);let context=null;
 return {jar,async call(action,body={},extra={}){
  if(action.endsWith('-private')||action==='import-one'||action==='list-account'||action.endsWith('-member')||action==='claim'){
   if(!context&&jar.has('__Host-cat-account-access')){const probe=await this.call('status');if(probe.status===200)context=probe.body.context;}
   if(context)extra={'x-cat-account-context':context,...extra};
  }
  const headers=new Map(),out={};
  const res={setHeader:(k,v)=>headers.set(k,v),getHeader:k=>headers.get(k),status:n=>(out.status=n,res),json:v=>(out.body=v,res)};
  await handler({method:'POST',query:{action},body,headers:{origin,'content-type':'application/json','x-vercel-forwarded-for':'192.0.2.41',cookie:[...jar].map(([k,v])=>k+'='+v).join('; '),...extra}},res);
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


const file=process.env.CAT_ACCOUNT_MEMBER_SQL;
assert.match(file||'',/[0-9]{14}_cat_account_member\.sql$/);
const migration=fs.readFileSync(file,'utf8');
assert.equal(migration,fs.readFileSync(new URL('../docs/ACCOUNT_MEMBER_CANDIDATE.sql',import.meta.url),'utf8'));
assert.equal(sql("select to_regclass('public.cat_account_private_requests') is not null"),'t','apply A and private candidate first');
assert.equal(sql("select to_regclass('public.cat_account_submission_requests') is null"),'t');
sql(migration.replace(/\ncommit;\n$/,'\nrollback;\n'));
assert.equal(sql("select to_regclass('public.cat_account_submission_requests') is null"),'t');
sql(migration);sql("notify pgrst, 'reload schema'");
assert.equal(sql("select relrowsecurity from pg_class where oid='public.cat_account_submission_requests'::regclass"),'t');
assert.equal(sql("select has_column_privilege('service_role','public.cat_account_items','gallery_public_id','UPDATE')"),'f','binding only through narrow private definer');
for(const role of ['anon','authenticated']){
 assert.equal(sql("select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'cat_account_%' and has_function_privilege('"+role+"',p.oid,'EXECUTE')"),'0');
}
async function makeUser(){
 const email='acc-private-'+randomUUID()+'@example.test',password=randomBytes(24).toString('hex');
 const res=await fetch(cfg.API_URL+'/auth/v1/admin/users',{method:'POST',headers:{apikey:cfg.SERVICE_ROLE_KEY,Authorization:'Bearer '+cfg.SERVICE_ROLE_KEY,'Content-Type':'application/json'},body:JSON.stringify({email,password,email_confirm:true})});
 assert(res.ok,'create synthetic Auth fixture failed');const b=browser();
 expect(await b.call('login',{email,password}),200,'private fixture login');
 return {b,email,password};
}

const u=await makeUser(),v=await makeUser(),second=browser();
expect(await second.call('login',{email:u.email,password:u.password}),200,'second member session');
let probe;for(let i=0;i<40;i++){probe=await u.b.call('list-account',{cursor:null});if(probe.status===200)break;await delay(250)}
expect(probe,200,'member schema ready');
const ear={mode:1,cols:['cream','cream','cream'],zones:Object.fromEntries(['leftEar','rightEar','leftForehead','rightForehead','centerForehead','leftCheek','rightCheek','muzzle'].map(k=>[k,0])),join:'meet',finish:'solid',muzzle:0,stripe:0,unpaintedBase:true,drawing:[{tool:'brush',color:'cream',width:8,points:[[42,52],[44,54]]}]};
const design={format:'MILUBANBAN-CAT-DESIGN-V4',version:4,revision:'5.0.1',same:true,left:ear,right:ear,geometry:normalizeGeometry({}),palette:[{id:'cream',name:'奶油白',hex:'#E9D9C8',enabled:true}]};
const input={requestId:randomUUID(),name:'private fixture',design,render:{renderer:'catlab-2d-v1',pigment:'natural',pearls:true}};

const q=x=>"'"+String(x).replaceAll("'","''")+"'";
const fixtureOwner=await makeUser(),fixtureStaff=await makeUser();
async function studioIdentity(fixture,role){
 const res=await fetch(cfg.API_URL+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:cfg.ANON_KEY,'Content-Type':'application/json'},body:JSON.stringify({email:fixture.email,password:fixture.password})});
 assert(res.ok,'isolated studio login');const v=await res.json();
 assert.match(v.user.id,/^[a-f0-9-]{36}$/);
 sql('insert into public.studio_members(user_id,role,active) values('+q(v.user.id)+','+q(role)+',true)');
 return v.access_token;
}
const ownerToken=await studioIdentity(fixtureOwner,'owner'),staffToken=await studioIdentity(fixtureStaff,'staff');
const memberToken=u.b.jar.get('__Host-cat-account-access'),legacyToken=randomBytes(32).toString('base64url');
const fake='https://account-gallery-fixture.supabase.co',fetchOrig=globalThis.fetch;
const galleryEnv={...env,SUPABASE_URL:fake,GALLERY_ORIGIN:origin,GALLERY_MODERATION_ENABLED:'1',GALLERY_PUBLIC_ENABLED:'1',GALLERY_PUBLISH_ENABLED:'1'};
async function gallery(action,{method='POST',body,query={},token,management=legacyToken,status=200}={}){
 const out={code:0,headers:{},value:null,setHeader(k,v){this.headers[k]=v},status(c){this.code=c;return this},json(v){this.value=v;return this},send(v){this.value=v;return this}};
 // Only loopback; no external HTTP or real customer records. Account BFF uses
 // its own actual provider fetch captured at construction, not this adapter.
 globalThis.fetch=(input,opts)=>{const url=new URL(input);assert.equal(url.origin,fake);return fetchOrig(cfg.API_URL+url.pathname+url.search,{...opts,redirect:'error'});};
 try{await galleryHandler({method,query:{action,...query},headers:{origin,'content-type':'application/json','x-gallery-management':management,'x-vercel-forwarded-for':'192.0.2.42',...(token?{authorization:'Bearer '+token}:{})},body},out,galleryEnv);}
 finally{globalThis.fetch=fetchOrig;}
 assert.equal(out.code,status,action+' '+(out.value?.error||'unexpected status'));assert.match(out.headers['Cache-Control'],/no-store/);
 return out.value;
}
async function publishMember(publicId,expected,revision,mediaHash){
 const args={publicId,expected,revision};
 for(const token of [memberToken,staffToken])await gallery('manual-owner-preview',{body:args,token,status:403});
 const proof=await gallery('manual-owner-input',{body:args,token:ownerToken});assert.equal(proof.mediaHash,mediaHash);
 await gallery('manual-owner-publish',{body:{...args,mediaHash},token:ownerToken,status:409});
 const approval={...args,designHash:proof.designHash,contentHash:proof.contentHash,mediaHash,compared:true};
 await gallery('manual-owner-approve',{body:approval,token:memberToken,status:403});
 const approved=await gallery('manual-owner-approve',{body:approval,token:ownerToken});assert.equal(approved.seq,expected+1);
 const published=await gallery('manual-owner-publish',{body:{...args,expected:approved.seq,mediaHash},token:ownerToken});
 assert.equal(published.seq,expected+2);return published.seq;
}
const first=await u.b.call('save-private',input);expect(first,200,'private source');
const itemId=first.body.itemId;
const submission={requestId:randomUUID(),design,render:input.render,title:'Member fixture',author:'',story:'before',consent:{version:'gallery-consent-v1',public:true,remix:false}};
const args={itemId,expected:1,submission};
expect(await v.b.call('submit-member',args),404,'foreign private item submission denied');
expect(await u.b.call('submit-member',{...args,expected:2}),409,'stale source denied');
assert.deepEqual((await browser().call('session-mode')).body,{mode:'guest'});
assert.equal((await u.b.call('session-mode')).body.mode,'member');
assert.deepEqual((await browser([['__Host-cat-account-access','invalid']]).call('session-mode')).body,{mode:'expired'});
const [a,b]=await Promise.all([u.b.call('submit-member',args),second.call('submit-member',args)]);
expect(a,200,'atomic submit');expect(b,200,'atomic replay');assert.equal(a.body.itemId,itemId);assert.equal(a.body.publicId,b.body.publicId);
assert.deepEqual([a.body.status,b.body.status].sort(),['already_submitted','submitted']);
const pid=a.body.publicId;assert.equal(sql("select count(*) from public.cat_account_items where gallery_public_id="+q(pid)+" and id="+q(itemId)),'1');
assert.equal(sql("select count(*) from public.gallery_revisions where public_id="+q(pid)),'1');
expect(await u.b.call('detail-private',{itemId}),404,'linked design authority now Gallery');
expect(await second.call('submit-member',{...args,submission:{...submission,story:'mismatch'}}),409,'changed replay refused');
const list=await second.call('list-account',{cursor:null});expect(list,200,'unified list');
assert(list.body.items.some(x=>x.itemId===itemId&&x.publicId===pid&&x.status==='submitted'));
assert(!list.body.items.some(x=>Object.hasOwn(x,'design')||Object.hasOwn(x,'managementHash')));
expect(await v.b.call('manage-member',{publicId:pid}),404,'foreign read denied');
expect(await browser().call('manage-member',{publicId:pid}),401,'anonymous read denied');
const managed=await u.b.call('manage-member',{publicId:pid});expect(managed,200,'owner read');assert.equal(managed.body.mediaReady,false);
expect(await v.b.call('snapshot-member',{publicId:pid,expected:1}),404,'foreign snapshot denied');
const snap=await second.call('snapshot-member',{publicId:pid,expected:1});expect(snap,200,'second device member snapshot');assert.deepEqual(snap.body.design,design);assert.equal(managed.body.story,'before');assert(!Object.hasOwn(managed.body,'managementHash'));
const data=(await sharp({create:{width:1024,height:512,channels:3,background:'#E9D9C8'}}).png().toBuffer()).toString('base64');
const img={publicId:pid,expected:1,revision:1,mime:'image/png',data};
expect(await v.b.call('image-member',img),404,'foreign image denied');
const im=await u.b.call('image-member',img);expect(im,200,'manual image private storage readback');assert.equal(im.body.state,'ready');assert.equal((await u.b.call('manage-member',{publicId:pid})).body.mediaReady,true);
await gallery('detail',{method:'GET',query:{id:pid},status:404});
const publishedSeq=await publishMember(pid,1,1,im.body.hash);
assert.equal((await gallery('detail',{method:'GET',query:{id:pid}})).story,'before');
const originalImage=await gallery('design-image',{method:'GET',query:{id:pid,revision:'1'}});
assert(Buffer.isBuffer(originalImage));
const change={publicId:pid,expected:publishedSeq,requestId:randomUUID(),title:'Member fixture',author:'',story:'after',consent:submission.consent};
expect(await v.b.call('revise-story-member',change),404,'foreign story denied');
const changed=await u.b.call('revise-story-member',change);expect(changed,200,'immutable story revision');assert.equal(changed.body.revision,2);
const replay=await second.call('revise-story-member',change);expect(replay,200,'story replay');assert.equal(replay.body.revision,2);
assert.equal(sql("select count(distinct design_hash) from public.gallery_revisions where public_id="+q(pid)),'1');
assert.equal(sql("select count(distinct object_key) from public.gallery_manual_media where public_id="+q(pid)),'1');
const revisedStatus=await second.call('manage-member',{publicId:pid});expect(revisedStatus,200,'second device read');assert.equal(revisedStatus.body.story,'after');
assert.equal(revisedStatus.body.published,1);assert.equal((await gallery('detail',{method:'GET',query:{id:pid}})).story,'before');
const publishedAgain=await publishMember(pid,revisedStatus.body.seq,2,im.body.hash);
assert.equal((await gallery('detail',{method:'GET',query:{id:pid}})).story,'after');
assert.deepEqual(await gallery('design-image',{method:'GET',query:{id:pid,revision:'2'}}),originalImage);
const featured=await gallery('feature',{body:{publicId:pid,expected:publishedAgain,enabled:true},token:ownerToken});
assert((await gallery('list',{method:'GET',query:{filter:'featured'}})).items.some(x=>x.publicId===pid));
const status=await second.call('manage-member',{publicId:pid});assert.equal(status.body.seq,featured.seq);
// Same stack, post-B ownership guards: guest submission with real legacy
// management credential then account claim; foreign claim/old HTTP proof fail.
const guestId=randomUUID(),guestSubmission={...submission,requestId:randomUUID(),title:'Guest claim fixture'};
const guest=await gallery('submit',{body:{publicId:guestId,submission:guestSubmission}});
assert.equal(guest.publicId,guestId);
const guestMedia=await gallery('manual-image',{body:{publicId:guestId,expected:1,revision:1,mime:'image/png',data}});
const legacyCode=guestId+'.'+legacyToken,claimInput={code:legacyCode,requestId:randomUUID()};
const joined=await u.b.call('claim',claimInput);expect(joined,200,'claim after final member migration');assert.equal(joined.body.publicId,guestId);
const joinedAgain=await second.call('claim',claimInput);expect(joinedAgain,200,'claim retry');assert.equal(joinedAgain.body.itemId,joined.body.itemId);
expect(await v.b.call('claim',{...claimInput,requestId:randomUUID()}),404,'foreign re-claim denied');
await gallery('manage-read',{body:{publicId:guestId},status:404});
await gallery('withdraw',{body:{publicId:guestId,expected:1},status:404});
await gallery('manual-image',{body:{publicId:guestId,expected:1,revision:1,mime:'image/png',data},status:404});
const claimedManaged=await u.b.call('manage-member',{publicId:guestId});expect(claimedManaged,200,'claimed owner manage');
assert.equal(claimedManaged.body.mediaReady,true);
expect(await u.b.call('withdraw-member',{publicId:guestId,expected:claimedManaged.body.seq}),200,'claimed member withdrawal');
console.log('PASS post-B guest claim HTTP retry, foreign denial, legacy read/withdraw/image denied, member retained control');
expect(await v.b.call('withdraw-member',{publicId:pid,expected:status.body.seq}),404,'foreign withdraw denied');
// An ordinary unclaimed work must retain guest management while intake is paused.
const unclaimedId=randomUUID(),unclaimedSubmission={...submission,requestId:randomUUID(),title:'Unclaimed stop fixture'};
await gallery('submit',{body:{publicId:unclaimedId,submission:unclaimedSubmission}});
env.CAT_ACCOUNT_ENABLED='0';env.CAT_ACCOUNT_SIGNUP_ENABLED='0';env.GALLERY_SUBMISSIONS_ENABLED='0';env.GALLERY_MANAGEMENT_ENABLED='0';
galleryEnv.GALLERY_SUBMISSIONS_ENABLED='0'; // keep existing guest management/withdraw available
assert.deepEqual((await u.b.call('capabilities')).body,{enabled:true,signup:false,claim:false,private:true,member:true,intake:false,write:false});
expect(await u.b.call('claim',claimInput),503,'stop new claims');
expect(await browser().call('signup',{email:'stop-fixture@example.test',password:randomBytes(16).toString('hex')}),503,'stop signup');
await gallery('manage-read',{body:{publicId:guestId},status:404});
await gallery('withdraw',{body:{publicId:guestId,expected:claimedManaged.body.seq+1},status:404});
assert.equal((await gallery('manage-read',{body:{publicId:unclaimedId}})).publicId,unclaimedId);
await gallery('withdraw',{body:{publicId:unclaimedId,expected:1}});
console.log('PASS deployed factory intake pause retains unclaimed guest withdrawal; claimed legacy proof remains invalid');
expect(await u.b.call('save-private',{...input,requestId:randomUUID()}),503,'stop new private saves');
expect(await u.b.call('submit-member',{itemId:null,expected:null,submission:{...submission,requestId:randomUUID()}}),503,'stop new member intake');
expect(await u.b.call('manage-member',{publicId:pid}),200,'member read retained on emergency stop');
expect(await second.call('withdraw-member',{publicId:pid,expected:status.body.seq}),200,'member withdraw retained on emergency stop');
assert.equal(sql("select visibility||':'||coalesce(published::text,'none') from public.gallery_works where public_id="+q(pid)),'withdrawn:none');
assert.equal(sql("select count(*) from public.cat_account_items where gallery_public_id="+q(pid)+" and id="+q(itemId)),'1','withdraw does not unbind');
await gallery('detail',{method:'GET',query:{id:pid},status:404});
await gallery('design-image',{method:'GET',query:{id:pid,revision:'2'},status:404});
assert(!(await gallery('list',{method:'GET',query:{filter:'all'}})).items.some(x=>x.publicId===pid));
assert(!(await gallery('list',{method:'GET',query:{filter:'featured'}})).items.some(x=>x.publicId===pid));
assert.deepEqual((await gallery('image-batch',{method:'GET',query:{targets:pid+':2'}})).items,[{publicId:pid,revision:2,status:'not_found'}]);
console.log('PASS member atomic submission/replay, source item retained, private media, independent Studio approval/publish, old public version until reapproval, immutable story/image reuse, role denial, emergency withdrawal including warm public image/list/featured (isolated fixtures only)');
