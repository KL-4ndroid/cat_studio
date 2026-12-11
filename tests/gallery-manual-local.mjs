// Runs only inside the existing loopback disposable stack, after its original catalog and core gates.
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import sharp from 'sharp';
export async function testManualGallery({api,sql,owner,staff,inactive,outsider,env,design,fetchOrig,cfg}){
 assert.equal(cfg.API_URL,'http://127.0.0.1:54321');
 const flags={...env,GALLERY_MANUAL_REVIEW_ENABLED:'1',GALLERY_PUBLISH_ENABLED:'1',GALLERY_LARGE_UPLOAD_ENABLED:'1',GALLERY_REMIX_ENABLED:'1',GALLERY_RENDERER_SHA:'a'.repeat(64)};
 const request=(action,opts={})=>api(action,{flags,...opts});
 const quote=v=>"'"+String(v).replaceAll("'","''")+"'";
 assert.equal(sql("select count(*) from pg_class where oid='public.gallery_manual_media'::regclass and relrowsecurity"),'1');
 assert.equal(sql("select count(*) from pg_proc where pronamespace='public'::regnamespace and proname like 'gallery_manual_%' and not prosecdef and has_function_privilege('service_role',oid,'execute') and not has_function_privilege('anon',oid,'execute') and not has_function_privilege('authenticated',oid,'execute')"),'11');
 const caps=await request('capabilities',{method:'GET'});
 assert.equal(caps.manualReview,true);assert.equal(caps.publish,true);assert.equal(caps.largeUpload,false);assert.equal(caps.remix,false);
 const pid=randomUUID(),submission={requestId:randomUUID(),design,title:'Manual QA synthetic',story:'QA',consent:{version:'gallery-consent-v1',public:true,remix:false},render:{renderer:'catlab-2d-v1',pigment:'natural',pearls:true}};
 const b={publicId:pid,submission};
 await request('submit',{body:{...b,submission:{...submission,consent:{...submission.consent,remix:true}}},status:400});
 const created=await request('submit',{body:b});assert.deepEqual(created,{publicId:pid,revision:1,seq:1});
 const args={publicId:pid,expected:1,revision:1},query={id:pid},photo=await sharp({create:{width:1024,height:512,channels:4,background:'#e9d9c8'}}).png().toBuffer();
 const image={...args,mime:'image/png',data:photo.toString('base64')};
 await request('manual-image',{body:image,managementToken:randomBytes(32).toString('base64url'),status:404});
 await request('manual-image',{body:image,requestOrigin:'https://foreign.example.test',status:403});
 await request('manual-image',{body:{...image,data:'AAAA'},status:400});
 await request('manual-owner-input',{body:args,auth:owner.token,status:409});
 const ready=await request('manual-image',{body:image});assert.equal(ready.state,'ready');assert.match(ready.hash,/^[a-f0-9]{64}$/);
 assert.deepEqual(await request('manual-image',{body:image}),ready);
 const altered=await sharp({create:{width:1024,height:512,channels:3,background:'#f00'}}).png().toBuffer();
 await request('manual-image',{body:{...image,data:altered.toString('base64')},status:409});
 for(const u of [staff,inactive,outsider])await request('manual-owner-input',{body:args,auth:u.token,status:403});
 await request('manual-owner-input',{body:args,status:401});
 for(const roleToken of [cfg.ANON_KEY,owner.token]){
  const r=await fetchOrig(cfg.API_URL+'/rest/v1/gallery_manual_media?select=*',{headers:{apikey:cfg.ANON_KEY,Authorization:'Bearer '+roleToken}});assert(!r.ok);
  const f=await fetchOrig(cfg.API_URL+'/rest/v1/rpc/gallery_manual_owner_input',{method:'POST',headers:{apikey:cfg.ANON_KEY,Authorization:'Bearer '+roleToken,'Content-Type':'application/json'},body:JSON.stringify({p_actor:owner.id,p_id:pid,p_expected:1,p_revision:1})});assert(!f.ok);
 }
 const input=await request('manual-owner-input',{body:args,auth:owner.token});assert.equal(input.mediaHash,ready.hash);assert.equal(input.verified,false);assert.equal(input.key,undefined);
 assert.deepEqual(input.render,submission.render);
 const bytes=await request('manual-owner-image',{body:args,auth:owner.token});
 assert.equal((await sharp(bytes).metadata()).format,'webp');
 const combined=await request('manual-owner-preview',{body:args,auth:owner.token});
 const {image:combinedMedia,...combinedInput}=combined;assert.deepEqual(combinedInput,input);
 assert.equal(combinedMedia.mime,'image/webp');assert.deepEqual(Buffer.from(combinedMedia.data,'base64'),bytes);
 for(const u of [staff,inactive,outsider])await request('manual-owner-preview',{body:args,auth:u.token,status:403});
 await request('manual-owner-preview',{body:args,status:401});
 await request('manual-owner-preview',{body:args,auth:owner.token,requestOrigin:'https://foreign.example.test',status:403});
 await request('manual-owner-publish',{body:{...args,mediaHash:ready.hash},auth:owner.token,status:409});
 const approval={...args,designHash:input.designHash,contentHash:input.contentHash,mediaHash:ready.hash,compared:true};
 await request('manual-owner-approve',{body:{...approval,compared:false},auth:owner.token,status:400});
 await request('manual-owner-approve',{body:{...approval,mediaHash:'0'.repeat(64)},auth:owner.token,status:409});
 await request('owner-review',{body:{...args,decision:'approve'},auth:owner.token,status:404});
 await request('publish',{body:args,auth:owner.token,status:404});
 await request('detail',{method:'GET',query,status:404});
 const approved=await request('manual-owner-approve',{body:approval,auth:owner.token});assert.equal(approved.seq,2);
 assert.equal(sql('select count(*) from public.gallery_design_proofs where public_id='+quote(pid)),'0');
 await request('detail',{method:'GET',query,status:404});
 await request('manual-owner-publish',{body:{...args,mediaHash:ready.hash},auth:owner.token,status:409});
 await request('manual-owner-preview',{body:args,auth:owner.token,status:409});
 const published=await request('manual-owner-publish',{body:{...args,expected:2,mediaHash:ready.hash},auth:owner.token});assert.equal(published.seq,3);
 const detail=await request('detail',{method:'GET',query});assert.equal(detail.publicId,pid);assert.equal(detail.remixAllowed,false);assert.equal(detail.design,undefined);
 // Count real loopback provider round trips; timing is synthetic/local only.
 async function measured(action,opts){const original=globalThis.fetch,paths=[];const start=performance.now();globalThis.fetch=(input,init)=>{paths.push(new URL(input).pathname);return original(input,init);};
  try{return {result:await request(action,opts),paths,ms:Math.round(performance.now()-start)};}finally{globalThis.fetch=original;}}
 const off=await measured('bootstrap',{method:'GET',flags:{...flags,GALLERY_PUBLIC_ENABLED:'0'},query:{filter:'all'}});
 assert.equal(off.result.capabilities.publicRead,false);assert.equal(off.result.result,null);assert.equal(off.paths.length,0);
 const boot=await measured('bootstrap',{method:'GET',query:{filter:'all'}});
 assert.equal(boot.result.capabilities.publicRead,true);assert(boot.result.result.items.some(x=>x.publicId===pid));assert.equal(boot.paths.length,1);
 const bootDetail=await measured('bootstrap',{method:'GET',query});assert.deepEqual(bootDetail.result.result,detail);assert.equal(bootDetail.paths.length,1);
 await request('bootstrap',{method:'GET',query:{id:pid,filter:'all'},status:400});
 const cold=await measured('design-image',{method:'GET',query:{...query,revision:'1'}});const publicImage=cold.result;assert.deepEqual(publicImage,bytes);
 const warm=await measured('design-image',{method:'GET',query:{...query,revision:'1'}});assert.deepEqual(warm.result,bytes);
 assert.deepEqual(cold.paths.map(x=>x.includes('/storage/')?'storage':'rpc'),['rpc','storage','rpc']);assert.deepEqual(warm.paths.map(x=>x.includes('/storage/')?'storage':'rpc'),['rpc']);
 // Advance only the local cache clock; provider authorization uses its own real clock.
 const realNow=Date.now;let expired;
 try{Date.now=()=>realNow()+61000;expired=await measured('design-image',{method:'GET',query:{...query,revision:'1'}});}finally{Date.now=realNow;}
 assert.deepEqual(expired.result,bytes);assert.deepEqual(expired.paths.map(x=>x.includes('/storage/')?'storage':'rpc'),['rpc','storage','rpc']);
 const targets=pid+':1,'+randomUUID()+':1';
 const batch=await measured('image-batch',{method:'GET',query:{targets}});
 assert.equal(batch.result.items[0].status,'ok');assert.deepEqual(Buffer.from(batch.result.items[0].data,'base64'),bytes);assert.equal(batch.result.items[1].status,'not_found');
 await request('image-batch',{method:'GET',query:{targets:pid+':1,'+pid+':1'},status:400});
 await request('image-batch',{method:'GET',query:{targets:Array.from({length:7},()=>randomUUID()+':1').join(',')},status:400});
 await request('image-batch',{method:'GET',query:{targets:pid+':1'},flags:{...flags,GALLERY_PUBLIC_ENABLED:'0'},status:404});
 const resources=await request('owner-resources',{body:{},auth:owner.token});assert.equal(resources.scope,'instance');assert.equal(resources.accountUsage,null);assert(resources.cache.bytes<=resources.cache.maxBytes&&resources.cache.entries<=resources.cache.maxEntries);
 for(const u of [staff,inactive,outsider])await request('owner-resources',{body:{},auth:u.token,status:403});
 await request('owner-resources',{body:{},status:401});
 // Simulate parallel cold readers through actual handler / real local RPC and Storage.
 // Delay the ONE Storage response so overlapping callers join the in-flight promise.
 const clock=Date.now,originalFetch=globalThis.fetch;let storageReads=0;
 try{
  Date.now=()=>clock()+122000;
  globalThis.fetch=async(input,init)=>{if(new URL(input).pathname.includes('/storage/v1/object/authenticated/gallery-private/')){storageReads++;await new Promise(r=>setTimeout(r,250));}return originalFetch(input,init);};
  const started=performance.now();
  const parallel=await Promise.all(Array.from({length:10},()=>request('design-image',{method:'GET',query:{...query,revision:'1'}})));
  assert(parallel.every(b=>b.equals(bytes)));assert.equal(storageReads,1);
  console.log('ECO isolated 10 concurrent cold image reads '+Math.round(performance.now()-started)+'ms, one Storage read');
 }finally{Date.now=clock;globalThis.fetch=originalFetch;}
 for(const n of [50,100]){
  const started=performance.now();const results=await Promise.all(Array.from({length:n},()=>request('image-batch',{method:'GET',query:{targets:pid+':1'}})));
  assert(results.every(v=>v.items[0].status==='ok'&&Buffer.from(v.items[0].data,'base64').equals(bytes)));
  console.log('ECO isolated '+n+' concurrent single-target batches '+Math.round(performance.now()-started)+'ms (not hosted users)');
 }
 // Public budget is weighted by images, not number of HTTP requests. Verify 429
 // before any DB/Storage I/O using the existing fixture IP and an isolated time window.
 const budgetClock=Date.now;try{
  Date.now=()=>budgetClock()+600000;
  const invalidTargets=Array.from({length:6},()=>randomUUID()+':1').join(',');
  for(let i=0;i<100;i++){
   const response=await request('image-batch',{method:'GET',query:{targets:invalidTargets}});
   assert(response.items.every(x=>x.status==='not_found'));
  }
  const limited=await measured('image-batch',{method:'GET',query:{targets:pid+':1'},status:429});assert.equal(limited.paths.length,0);
  Date.now=()=>budgetClock()+661000;
  const recovered=await request('image-batch',{method:'GET',query:{targets:pid+':1'}});assert.equal(recovered.items[0].status,'ok');
 }finally{Date.now=budgetClock;}
 const closed=await measured('design-image',{method:'GET',query:{...query,revision:'1'},flags:{...flags,GALLERY_PUBLIC_ENABLED:'0'},status:404});assert.equal(closed.paths.length,0);
 console.log('GAL-PERF loopback provider requests cold=3 warm=1 bootstrap=1; durations ms '+JSON.stringify({cold:cold.ms,warm:warm.ms,bootstrap:boot.ms}));
 assert((await request('list',{method:'GET',query:{filter:'all'}})).items.some(x=>x.publicId===pid));
 await request('remix',{method:'GET',query:{...query,revision:'1'},status:404});
 const story={publicId:pid,expected:3,requestId:randomUUID(),title:'Manual QA revised',author:'',story:'Updated QA',consent:submission.consent};
 const revised=await request('revise-story',{body:story});assert.equal(revised.seq,4);assert.equal(revised.revision,2);
 assert.deepEqual(await request('revise-story',{body:story}),revised);
 const next=await request('manual-owner-input',{body:{...args,expected:4,revision:2},auth:owner.token});assert.equal(next.verified,false);assert.equal(next.mediaHash,ready.hash);
 assert.equal((await request('detail',{method:'GET',query})).title,submission.title);
 await request('manual-owner-publish',{body:{...args,expected:4,revision:2,mediaHash:ready.hash},auth:owner.token,status:409});
 await request('withdraw',{body:{publicId:pid,expected:4}});
 await request('detail',{method:'GET',query,status:404});
 const afterWithdraw=await measured('design-image',{method:'GET',query:{...query,revision:'1'},status:404});assert.equal(afterWithdraw.paths.length,1);
 const gone=await request('image-batch',{method:'GET',query:{targets:pid+':1'}});assert.deepEqual(gone.items,[{publicId:pid,revision:1,status:'not_found'}]);
 const afterBoot=await measured('bootstrap',{method:'GET',query});assert.equal(afterBoot.result.result,null);assert.equal(afterBoot.paths.length,1);
 assert(!(await request('list',{method:'GET',query:{filter:'all'}})).items.some(x=>x.publicId===pid));
 assert.equal(sql('select count(*) from public.gallery_design_proofs where public_id='+quote(pid)),'0');
 // 10k B query-scale fixture. Metadata-only objects in a rolled-back disposable DB,
 // never presented as a real upload or human approval. Existing lifecycle verifies real bytes.
 const scale=JSON.parse(sql(`begin;
 create temporary table eco_scale(id uuid primary key,i integer) on commit drop;
 insert into eco_scale select gen_random_uuid(),i from generate_series(1,10000) i;
 insert into public.gallery_works(public_id,management_hash,seq,latest) select id,${quote('b'.repeat(64))},3,1 from eco_scale;
 insert into public.gallery_revisions(public_id,revision,request_id,content,content_hash,design_hash)
 select s.id,1,gen_random_uuid(),r.content,r.content_hash,r.design_hash from eco_scale s cross join public.gallery_revisions r where r.public_id=${quote(pid)} and r.revision=1;
 insert into public.gallery_manual_media(public_id,revision,design_hash,content_hash,render_settings,media_hash,object_key,stored_at,verified_by,verified_at,verified_seq)
 select s.id,1,r.design_hash,r.content_hash,r.content->'render',${quote(ready.hash)},s.id::text||'/'||${quote(ready.hash)}||'.webp',now(),${quote(owner.id)},now(),2 from eco_scale s join public.gallery_revisions r on r.public_id=s.id;
 insert into storage.objects(bucket_id,name,metadata) select 'gallery-private',id::text||'/'||${quote(ready.hash)}||'.webp',jsonb_build_object('size',${bytes.length}) from eco_scale;
 insert into public.gallery_events(public_id,seq,revision,action,actor) select id,2,1,'approve',${quote(owner.id)}::uuid from eco_scale union all select id,3,1,'publish',${quote(owner.id)}::uuid from eco_scale;
 update public.gallery_works w set visibility='published',published=1,published_at='2026-01-04T00:00:00Z'::timestamptz-(s.i*interval '1 second'),featured=(s.i%10=0) from eco_scale s where w.public_id=s.id;
 analyze public.gallery_works; analyze public.gallery_revisions; analyze public.gallery_manual_media; analyze public.gallery_events; analyze storage.objects;
 select jsonb_build_object('count',(select count(*) from eco_scale),'first',public.gallery_manual_public_list('all',null,null),'deep',(select public.gallery_manual_public_list('all','2026-01-04T00:00:00Z'::timestamptz-(s.i*interval '1 second'),s.id) from eco_scale s where i=9988),'featured',public.gallery_manual_public_list('featured',null,null),'expectedFirst',(select jsonb_agg(id order by i) from eco_scale where i<=12),'expectedDeep',(select jsonb_agg(id order by i) from eco_scale where i>9988));
 rollback;`));
 assert.equal(scale.count,10000);assert.deepEqual(scale.first.items.map(x=>x.publicId),scale.expectedFirst);assert.deepEqual(scale.deep.items.map(x=>x.publicId),scale.expectedDeep);assert.equal(scale.deep.next,null);assert.equal(scale.featured.items.length,12);assert(scale.featured.items.every(x=>x.featured));
 assert.equal(sql("select count(*) from public.gallery_works where management_hash='"+'b'.repeat(64)+"'"),'0');
 console.log('PASS ECO 10000 B SQL metadata fixture first/deep/featured cursor and rollback; no fake hosted proof');
 console.log('PASS B manual actual loopback HTTP handler/Auth/Storage: immutable image, role/CAS/hash denial, independent approval and publication, story revision, withdrawal, no automatic proof');
}
