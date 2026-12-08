import {readFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import {LIMITS,CONSENT_VERSION,validateDesign,validateSubmission,credentialHash,verifyCredential,replayDecision,createWork,transition,publicProjection,renderIdentity,remixProjection} from '../cat-gallery-contract.mjs';
const source=readFileSync(new URL('../index.html',import.meta.url),'utf8');
const geom=JSON.parse(JSON.stringify({top:{x:70,y:25},mid:{x:70,y:48},bottom:{x:70,y:62},leftInner:{x:51,y:60},leftOuter:{x:22,y:68},rightInner:{x:98,y:60},rightOuter:{x:122,y:68},seamWave:5,gapWidth:11,bridgeWidth:9,leftEarDepth:48,rightEarDepth:48,leftCheek:{x:34,y:87,rx:16,ry:16},rightCheek:{x:106,y:87,rx:16,ry:16},muzzle:{x:70,y:81,rx:36,ry:27},stripeY:29,stripeLength:11,stripeSpread:10,stripeWidth:3.1,softness:4.1}));
const a='d8baaab1-f713-4abc-9a00-000000000001',b='d8baaab1-f713-4abc-9a00-000000000002',req='d8baaab1-f713-4abc-9a00-000000000003',now='2026-12-07T00:00:00.000Z';
const ear=()=>({name:'我的自由手繪',mode:1,cols:['cream','cream','cream'],zones:Object.fromEntries(['leftEar','rightEar','leftForehead','rightForehead','centerForehead','leftCheek','rightCheek','muzzle'].map(k=>[k,0])),join:'meet',finish:'solid',muzzle:0,stripe:0,unpaintedBase:true,drawing:[{tool:'brush',color:'old',width:6,points:[[60,55],[65,58]]}]});
const design=()=>({format:'MILUBANBAN-CAT-DESIGN-V4',version:4,revision:'5.0.1',same:true,left:ear(),right:ear(),geometry:structuredClone(geom),palette:[{id:'cream',name:'奶油白',hex:'#E9D9C8',enabled:true},{id:'old',name:'歷史色',hex:'#DE182F',enabled:false,code:'PRIVATE-PIGMENT'}]});
const input=()=>({requestId:req,design:design(),title:'橘子的午後',consent:{version:CONSENT_VERSION,public:true},render:{renderer:'catlab-2d-v1',pigment:'natural',pearls:true}});
const submit=()=>validateSubmission(input());
const ctx=role=>({role,now});
const act=(w,type,role,extra={})=>transition(w,{type,expected:w.seq,...extra},ctx(role));
function publish(w){w=act(w,'approve','owner',{revision:w.latest});const r=w.revisions.at(-1);return act(w,'publish','owner',{revision:w.latest,verifiedDesignHash:r.content.designHash,verifiedContentHash:r.contentHash});}
test('V4 source limits and geometry match the existing editor',()=>{assert.match(source,new RegExp('MAX_OPS='+LIMITS.opsPerEar+',MAX_POINTS='+LIMITS.pointsPerOp));assert.match(source,/f\.size>64000000/);assert.equal(validateDesign(design()).snapshot.geometry.top.x,70);});
test('valid historical disabled pigment remains unchanged and is not authoritative',()=>{const d=design(),old=structuredClone(d),v=validateDesign(d);assert.deepEqual(v.snapshot,old);assert.deepEqual(d,old);assert.equal(v.hash,validateDesign(Object.fromEntries(Object.entries(d).reverse())).hash);});
test('independent left/right, old optional fields and no remapping',()=>{const d=design();d.same=false;delete d.right.name;delete d.right.drawing;delete d.right.unpaintedBase;assert.deepEqual(validateDesign(d).snapshot.right,d.right);});
test('reject mismatched synchronized ears and unknown or poisoned fields',()=>{let d=design();d.right.drawing[0].width=9;assert.throws(()=>validateDesign(d),/different_linked/);d=design();d.price=800;assert.throws(()=>validateDesign(d),/invalid_fields/);d=design();d.geometry=JSON.parse(JSON.stringify(d.geometry).replace('"softness":4.1','"softness":4.1,"__proto__":{}'));assert.throws(()=>validateDesign(d),/invalid_fields/);});
test('reject invalid geometry, palette, coordinate and nonfinite values',()=>{for(const edit of [d=>d.geometry.top.x=99,d=>d.palette[1].id='cream',d=>d.palette[0].hex='red',d=>d.left.drawing[0].color='bad',d=>d.left.drawing[0].points[0][0]=Infinity,d=>d.left.drawing[0].points[0][1]=241,d=>d.left.zones.muzzle=4]){const d=design();edit(d);assert.throws(()=>validateDesign(d));}});
test('full supported stroke and point bounds, not legacy 950KB bound',()=>{let d=design();d.same=false;d.left.drawing=Array.from({length:120},()=>({tool:'brush',color:'old',width:2,points:Array.from({length:8192},()=>[60.123456789,55.123456789])}));const v=validateDesign(d);assert.ok(v.bytes>LIMITS.inlineBytes);assert.equal(v.snapshot.left.drawing.length,120);assert.equal(v.snapshot.left.drawing[0].points.length,8192);d.left.drawing.push(d.left.drawing[0]);assert.throws(()=>validateDesign(d),/invalid_ops/);});
test('point count rejects only beyond existing limit',()=>{const d=design();d.left.drawing[0].points=Array.from({length:8193},()=>[0,0]);assert.throws(()=>validateDesign(d),/invalid_points/);});
test('anonymous story optional, permissions default off, no purchase fields',()=>{const v=submit();assert.equal(v.content.story,'');assert.equal(v.content.author,'');assert.deepEqual(v.content.consent,{version:CONSENT_VERSION,public:true,remix:false});for(const edit of [i=>i.consent.public=false,i=>i.price=800,i=>i.story='🐱'.repeat(501),i=>i.render.pearls='yes',i=>i.consent.remix=1,i=>i.requestId='123']){const i=input();edit(i);assert.throws(()=>validateSubmission(i));}});
test('Unicode length, plain story, independent display settings',()=>{let i=input();i.story='🐱'.repeat(500);i.author='小夏';const x=validateSubmission(i);i.render.pigment='flat';i.render.pearls=false;const y=validateSubmission(i);assert.equal(x.content.designHash,y.content.designHash);assert.notEqual(x.contentHash,y.contentHash);assert.equal(x.content.story,i.story);});
test('credentials are bound to public ID and secret, retry does not disclose other work',()=>{const token=randomBytes(32).toString('base64url'),secret=randomBytes(32),v=submit(),hash=credentialHash(a,token,secret);assert.ok(verifyCredential(a,token,secret,hash));assert.equal(verifyCredential(b,token,secret,hash),false);assert.equal(verifyCredential(a,'bad',secret,hash),false);const stored={requestId:req,publicId:a,managementHash:hash,contentHash:v.contentHash};assert.equal(replayDecision(stored,v,token,secret),a);assert.throws(()=>replayDecision(stored,v,randomBytes(32).toString('base64url'),secret),/not_found/);assert.throws(()=>replayDecision(stored,{...v,contentHash:'0'.repeat(64)},token,secret),/request_conflict/);});
test('submission and review are private, only explicit owner publish with matching evidence',()=>{const w=createWork(a,submit(),now);assert.equal(publicProjection(w),null);assert.throws(()=>act(w,'approve','guest',{revision:1}),/forbidden/);const approved=act(w,'approve','owner',{revision:1});assert.equal(publicProjection(approved),null);assert.throws(()=>act(approved,'publish','owner',{revision:1}),/unverified_design/);const p=publish(w),pub=publicProjection(p);assert.deepEqual(Object.keys(pub).sort(),['publicId','title','displayName','story','designImage','featured','publishedAt','remixAllowed'].sort());assert.equal(pub.displayName,'匿名創作者');assert.equal(JSON.stringify(pub).includes('PRIVATE-PIGMENT'),false);assert.equal(publicProjection(w),null);});
test('revise preserves old public story until explicit publish; stale CAS and rejected revision fail closed',()=>{let w=publish(createWork(a,submit(),now));const old=structuredClone(w),i=input();i.story='新的故事';w=act(w,'revise','guest',{submission:validateSubmission(i)});assert.equal(publicProjection(w).story,'');assert.deepEqual(w.revisions[0],old.revisions[0]);assert.throws(()=>transition(w,{type:'withdraw',expected:old.seq},ctx('guest')),/stale_revision/);let rejected=act(w,'reject','owner',{revision:2});assert.equal(publicProjection(rejected).story,'');assert.throws(()=>act(rejected,'publish','owner',{revision:2}),/invalid_transition/);w=publish(w);assert.equal(publicProjection(w).story,'新的故事');assert.equal(w.publicId,a);});
test('withdraw and owner hide block stale re-publication; fresh consent and review required',()=>{let w=publish(createWork(a,submit(),now));for(const [type,role] of [['withdraw','guest'],['hide','owner']]){const x=act(w,type,role);assert.equal(publicProjection(x),null);assert.throws(()=>act(x,'publish','owner',{revision:1}),/invalid_transition/);const renewed=act(x,'revise','guest',{submission:submit()});assert.equal(publicProjection(renewed),null);assert.equal(publicProjection(publish(renewed)).publicId,a);}});
test('remix consent remains optional and revocable; physical photo and production state are rejected',()=>{let i=input();i.consent.remix=true;let w=publish(createWork(a,validateSubmission(i),now));assert.equal(publicProjection(w).remixAllowed,true);w=act(w,'revoke_remix','guest');assert.equal(publicProjection(w).remixAllowed,false);for(const field of ['photo','stage']){const x=input();x.consent[field]=true;assert.throws(()=>validateSubmission(x),/invalid_fields/);}assert.equal(publicProjection(w).title,'橘子的午後');});
test('featured requires publication and owner; public ID is not an authorization',()=>{let w=createWork(a,submit(),now);assert.throws(()=>act(w,'feature','owner',{enabled:true}),/invalid_transition/);w=publish(w);assert.throws(()=>act(w,'feature','guest',{enabled:true}),/forbidden/);assert.throws(()=>act(w,'withdraw','staff'),/forbidden/);w=act(w,'feature','owner',{enabled:true});assert.equal(publicProjection(w).featured,true);assert.equal(publicProjection(act(w,'hide','owner')),null);});

test('story and author changes reuse visual identity, render or design changes do not',()=>{const i=input(),a=validateSubmission(i);i.story='新故事';i.author='小夏';i.title='新名字';const b=validateSubmission(i);assert.notEqual(a.contentHash,b.contentHash);assert.equal(renderIdentity(a.content),renderIdentity(b.content));i.render.pearls=false;assert.notEqual(renderIdentity(a.content),renderIdentity(validateSubmission(i).content));i.render.pearls=true;i.design.left.drawing[0].width=8;i.design.right.drawing[0].width=8;assert.notEqual(renderIdentity(a.content),renderIdentity(validateSubmission(i).content));});
test('SQL RPC delimiters are paired, no single dollar body delimiter',()=>{const sql=readFileSync(new URL('../supabase/gallery_schema_v1.sql',import.meta.url),'utf8');assert.doesNotMatch(sql,/ as \$$|^end \$;$|^ \$;$/m);assert.equal((sql.match(/\$\$/g)||[]).length,54);});

test('large JSON staging boundaries, canonical chunk bytes and whole-hash mismatch',async()=>{
 const {manifest,decodeChunk,assembleStage,STAGE}=await import('../cat-gallery-stage.mjs');
 const {sha256}=await import('../cat-gallery-contract.mjs');
 assert.equal(manifest(STAGE.maxBytes,'a'.repeat(64)).parts,126);
 assert.throws(()=>manifest(STAGE.maxBytes+1,'a'.repeat(64)));
 assert.throws(()=>manifest(950000,'a'.repeat(64)));
 const b=Buffer.from('貓');assert.deepEqual(decodeChunk(b.toString('base64'),sha256(b)),b);
 assert.throws(()=>decodeChunk(b.toString('base64'),'0'.repeat(64)));
 const raw=Buffer.alloc(950001,65),parts=[raw.subarray(0,512000),raw.subarray(512000)];
 const info={requestId:req,totalBytes:raw.length,rawHash:'0'.repeat(64),received:[0,1]};
 await assert.rejects(assembleStage(info,i=>({part:i,data:parts[i].toString('base64'),hash:sha256(parts[i])})),/request_conflict/);
 await assert.rejects(assembleStage({...info,received:[0]},()=>{throw Error('must not read')}),/incomplete_upload/);
});

test('SQL functions unique and exactly one transaction; renderer proof column present',()=>{const sql=readFileSync(new URL('../supabase/gallery_schema_v1.sql',import.meta.url),'utf8'),names=sql.match(/create function public\.gallery_\w+/g);assert.equal(names.length,27);assert.ok(names.includes('create function public.gallery_remix_current'));assert.ok(names.includes('create function public.gallery_remix_input'));assert.equal(new Set(names).size,names.length);assert.equal(sql.match(/^commit;$/gm).length,1);assert.equal(sql.match(/^begin;$/gm).length,1);assert.match(sql,/renderer_sha text check\(renderer_sha ~ '\^\[0-9a-f\]\{64\}\$'\)/);});

test('remix projection is explicit, revision-bound and never exposes unpublished works',()=>{
 const i=input();i.consent.remix=true;
 const draft=createWork(a,validateSubmission(i),now),published=publish(draft);
 for(const work of [draft,act(draft,'approve','owner',{revision:1}),act(published,'withdraw','guest'),act(published,'hide','owner'),act(published,'revoke_remix','guest'),publish(createWork(a,submit(),now))])assert.throws(()=>remixProjection(work,1),/not_found/);
 for(const revision of [undefined,0,2,'1'])assert.throws(()=>remixProjection(published,revision),/not_found/);
 assert.equal(remixProjection(published,1).source.publicId,a);
});
test('remix projection strips original ids, names, codes, story and private state without mutating source',()=>{
 const i=input();i.consent.remix=true;i.author='小夏';i.story='private-test-story';i.design.same=false;i.design.right.name='private-ear-right';i.design.right.drawing=[{tool:'erase',color:'cream',width:9,points:[[51,72],[53,74]]}];i.design.left.name='private-ear-left';i.design.palette[0].name='private-color-name';
 const w=publish(createWork(a,validateSubmission(i),now)),before=structuredClone(w),copy=remixProjection(w,1);
 assert.deepEqual(w,before);assert.deepEqual(Object.keys(copy).sort(),['design','format','render','source']);assert.deepEqual(copy.source,{publicId:a,revision:1,title:i.title,displayName:'小夏'});
 const str=JSON.stringify(copy);for(const secret of ['PRIVATE-PIGMENT','private-test-story','private-ear-left','private-ear-right','private-color-name','"cream"','"old"','"managementHash"','"contentHash"','"designHash"','"consent"'])assert(!str.includes(secret),secret);
 assert.deepEqual(copy.design.palette,[{id:'remix-color-001',name:'色票 1',hex:'#E9D9C8',enabled:true},{id:'remix-color-002',name:'色票 2',hex:'#DE182F',enabled:false}]);
 assert.deepEqual(copy.design.left.drawing[0].points,i.design.left.drawing[0].points);assert.equal(copy.design.left.drawing[0].color,'remix-color-002');assert.equal(copy.design.right.drawing[0].color,'remix-color-001');assert.equal(copy.design.right.drawing[0].tool,'erase');assert.deepEqual(copy.design.geometry,i.design.geometry);assert.deepEqual(copy.render,i.render);validateDesign(copy.design);
 copy.design.left.drawing[0].points[0][0]=99;assert.deepEqual(w,before);
});
test('remix only current published revision; pending edits cannot leak or grant permission',()=>{
 const i=input();i.consent.remix=true;let w=publish(createWork(a,validateSubmission(i),now));
 const changed=input();changed.title='未公開新版';changed.consent.remix=false;
 w=act(w,'revise','guest',{submission:validateSubmission(changed)});
 assert.equal(remixProjection(w,1).source.title,i.title);assert.throws(()=>remixProjection(w,2),/not_found/);
 w=publish(w);assert.throws(()=>remixProjection(w,1),/not_found/);assert.throws(()=>remixProjection(w,2),/not_found/);
});
test('remix fails closed on tampered content or design evidence',()=>{
 const i=input();i.consent.remix=true;const w=publish(createWork(a,validateSubmission(i),now));
 for(const edit of [x=>x.revisions[0].content.design.palette[0].hex='#FFFFFF',x=>x.revisions[0].content.title='altered',x=>x.revisions[0].contentHash='0'.repeat(64)]){const x=structuredClone(w);edit(x);assert.throws(()=>remixProjection(x,1),/unverified_design/);}
});

test('browser remix transport matches server projection and preserves only drawing fields',async()=>{
 const {parseRemixEnvelope,targetFromImage,fetchRemix}=await import('../cat-gallery-remix-client.mjs');
 const i=input();i.consent.remix=true;i.design.same=false;i.design.right.drawing[0].tool='erase';i.render.pearls=false;i.render.pigment='flat';
 const w=publish(createWork(a,validateSubmission(i),now)),projection=remixProjection(w,1),target=targetFromImage(a,publicProjection(w).designImage),calls=[];
 assert.deepEqual(target,{publicId:a,revision:1});const copy=parseRemixEnvelope(projection,target);assert.deepEqual(copy,projection);copy.design.left.drawing[0].width=11;assert.notEqual(copy.design.left.drawing[0].width,projection.design.left.drawing[0].width);
 const fetched=await fetchRemix(target,{fetcher:async(url,options)=>{calls.push({url,options});return new Response(JSON.stringify(projection),{headers:{'content-type':'application/json'}});}});
 assert.deepEqual(fetched,projection);assert.equal(calls[0].url,'/api/gallery?action=remix&id='+a+'&revision=1');for(const [k,v] of Object.entries({method:'GET',cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'}))assert.equal(calls[0].options[k],v);
});
test('browser remix rejects wrong source, unknown private fields, invalid geometry and palette, linked ear mismatch',async()=>{
 const {parseRemixEnvelope,targetFromImage}=await import('../cat-gallery-remix-client.mjs');
 const i=input();i.consent.remix=true;const p=remixProjection(publish(createWork(a,validateSubmission(i),now)),1),target={publicId:a,revision:1};
 for(const edit of [v=>v.source.revision=2,v=>v.source.publicId=b,v=>v.source.story='private',v=>v.design.left.name='private',v=>v.design.palette[0].code='private',v=>v.design.palette[0].id='cream',v=>v.design.geometry.top.x=99,v=>v.design.left.drawing[0].points[0][1]=241,v=>v.design.left.drawing[0].width=9,v=>v.render.pearls='false',v=>v.source.title='\u202e'+'bad']){const q=structuredClone(p);edit(q);assert.throws(()=>parseRemixEnvelope(q,target));}
 for(const tail of ['01','1&token=bad','1.0','0','2147483647'])assert.throws(()=>targetFromImage(a,'/api/gallery?action=design-image&id='+a+'&revision='+tail),/invalid_remix_target/);
 assert.throws(()=>targetFromImage(a,'https://example.org/api/gallery?action=design-image&id='+a+'&revision=1'));
});
test('browser remix transport fails closed for withdrawal, limits, non-JSON and oversized stream',async()=>{
 const {fetchRemix,REMIX_MAX_BYTES}=await import('../cat-gallery-remix-client.mjs');const target={publicId:a,revision:1};
 for(const [status,error] of [[404,'not_found'],[429,'rate_limited'],[503,'unavailable']])await assert.rejects(fetchRemix(target,{fetcher:async()=>new Response('',{status})}),new RegExp(error));
 await assert.rejects(fetchRemix(target,{fetcher:async()=>new Response('<html>',{headers:{'content-type':'text/html'}})}),/invalid_remix/);
 await assert.rejects(fetchRemix(target,{fetcher:async()=>new Response('{}',{headers:{'content-type':'application/json','content-length':String(REMIX_MAX_BYTES+1)}})}),/design_too_large/);
 await assert.rejects(fetchRemix(target,{fetcher:async()=>new Response(new Uint8Array(REMIX_MAX_BYTES+1),{headers:{'content-type':'application/json'}})}),/design_too_large/);
});

test('remix local storage preserves prior draft, current artwork and unique collection identities',async()=>{
 const {prepareRemixDraft,planRemixStorage,commitRemixStorage,readRemixStorage,sameCollectionIdentity,PAIR_KEY,SAVED_KEY,PRIOR_KEY}=await import('../cat-gallery-remix-draft.mjs');
 const i=input();i.consent.remix=true;const env=remixProjection(publish(createWork(a,validateSubmission(i),now)),1),id='d8baaab1-f713-4abc-9a00-000000000009',backupId='d8baaab1-f713-4abc-9a00-000000000010';
 const d=prepareRemixDraft(env,{publicId:a,revision:1},id),current={...design(),code:'MB-CAT-TEST',title:'目前草稿'},existing={...current,title:'另一份收藏'};
 const mem=new Map([[PAIR_KEY,JSON.stringify({left:current.left})],[SAVED_KEY,JSON.stringify([existing])],[PRIOR_KEY,'prior untouched']]);const storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
 const validDesign=x=>x?.format==='MILUBANBAN-CAT-DESIGN-V4';
 const plan=planRemixStorage({snapshot:readRemixStorage(storage),current,design:d,validDesign,newId:()=>backupId});
 assert.equal(plan.backupAdded,true);assert.equal(plan.saved.length,2);assert.equal(plan.saved[0].localCopyId,backupId);assert.deepEqual(plan.saved[1],existing);assert.equal(sameCollectionIdentity(plan.saved[0],existing),false);
 const out=commitRemixStorage(storage,plan);assert.equal(mem.get(PRIOR_KEY),'prior untouched');assert.deepEqual(out.pair.remixMeta.source,env.source);assert.equal(out.pair.remixMeta.id,id);assert.deepEqual(out.pair.left,env.design.left);assert.deepEqual(out.pair.right,env.design.right);assert.equal(out.pair.designPalette.some(p=>p.code),false);
 const sameCode={...d,code:current.code};assert.equal(sameCollectionIdentity(sameCode,current),false);assert.equal(sameCollectionIdentity(sameCode,{...sameCode,code:'changed'}),true);
 assert.throws(()=>commitRemixStorage(storage,plan),/draft_changed/);
});
test('remix draft plan refuses capacity, storage failure, stale state and invalid local attribution',async()=>{
 const {prepareRemixDraft,planRemixStorage,commitRemixStorage,readRemixStorage,localRemixMeta,PAIR_KEY,SAVED_KEY,PRIOR_KEY}=await import('../cat-gallery-remix-draft.mjs');
 const i=input();i.consent.remix=true;const env=remixProjection(publish(createWork(a,validateSubmission(i),now)),1),d=prepareRemixDraft(env,{publicId:a,revision:1},req),current={...design(),code:'MB-CAT-TEST',title:'draft'},validDesign=x=>x?.format==='MILUBANBAN-CAT-DESIGN-V4';
 const mem=new Map([[PAIR_KEY,'original'],[SAVED_KEY,JSON.stringify([])],[PRIOR_KEY,'prior']]);let denied=null;const storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>{if(k===denied)throw Error('quota');mem.set(k,v);}};
 let serial=20;const make=()=>planRemixStorage({snapshot:readRemixStorage(storage),current,design:d,validDesign,newId:()=> 'd8baaab1-f713-4abc-9a00-'+String(serial++).padStart(12,'0')});
 mem.set(SAVED_KEY,JSON.stringify(Array.from({length:30},(_,i)=>({...current,code:'code'+i}))));assert.throws(make,/collection_full/);mem.set(SAVED_KEY,'[]');
 let plan=make();denied=SAVED_KEY;assert.throws(()=>commitRemixStorage(storage,plan),/storage_unavailable/);assert.equal(mem.get(PAIR_KEY),'original');assert.equal(mem.get(SAVED_KEY),'[]');
 denied=PAIR_KEY;assert.throws(()=>commitRemixStorage(storage,plan),/storage_unavailable/);assert.equal(mem.get(PAIR_KEY),'original');assert.equal(JSON.parse(mem.get(SAVED_KEY)).length,1);assert.equal(mem.get(PRIOR_KEY),'prior');
 denied=null;plan=make();assert.equal(plan.backupAdded,false,'retry reuses exact prior backup');assert.equal(plan.saved.length,1);mem.set(PRIOR_KEY,'changed');assert.throws(()=>commitRemixStorage(storage,plan),/draft_changed/);assert.equal(mem.get(PAIR_KEY),'original');
 assert.equal(localRemixMeta({...d.remixMeta,token:'private'}),null);assert.equal(localRemixMeta({...d.remixMeta,source:{...d.remixMeta.source,revision:0}}),null);
});
