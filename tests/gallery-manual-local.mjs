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
 const afterBoot=await measured('bootstrap',{method:'GET',query});assert.equal(afterBoot.result.result,null);assert.equal(afterBoot.paths.length,1);
 assert(!(await request('list',{method:'GET',query:{filter:'all'}})).items.some(x=>x.publicId===pid));
 assert.equal(sql('select count(*) from public.gallery_design_proofs where public_id='+quote(pid)),'0');
 console.log('PASS B manual actual loopback HTTP handler/Auth/Storage: immutable image, role/CAS/hash denial, independent approval and publication, story revision, withdrawal, no automatic proof');
}
