import test from 'node:test';
import assert from 'node:assert/strict';
import {makePending,submitPending,digest,INLINE,CHUNK} from '../cat-gallery-client.mjs';
const draft={design:{example:'貓'},render:{renderer:'catlab-2d-v1',pigment:'natural',pearls:true},title:'我的貓',consent:true};
test('explicit consent, anonymous default, frozen design and secure unique credentials',()=>{assert.throws(()=>makePending({...draft,consent:false}),/consent_required/);const p=makePending(draft),q=makePending(draft);assert.notEqual(p.publicId,q.publicId);assert.equal(p.token.length,43);assert(Object.isFrozen(p));assert.equal(JSON.parse(p.submissionJson).author,'');assert.equal(JSON.parse(p.submissionJson).consent.remix,false);assert.throws(()=>makePending({...draft,story:'🐱'.repeat(501)}),/invalid_text/);});
test('inline retry keeps request, token, and snapshot stable',async()=>{const p=makePending(draft),calls=[];let fail=true;const request=async(a,b,t)=>{calls.push({a,b,t});if(fail){fail=false;throw Error('network_error')}return {publicId:p.publicId,revision:1,seq:1};};await assert.rejects(submitPending(p,{request}));await submitPending(p,{request});assert.deepEqual(calls[0],calls[1]);assert.equal(calls[0].a,'submit');});
test('large upload resumes missing chunks only, SHA exact and same receipt',async()=>{const p=makePending({...draft,design:{blob:'貓'.repeat(400000)}});const submission=JSON.parse(p.submissionJson),ids={publicId:p.publicId,requestId:submission.requestId},bytes=new TextEncoder().encode(p.submissionJson),rawHash=await digest(bytes),got=new Set([0]),calls=[];const request=async(a,b,t)=>{assert.equal(t,p.token);calls.push(a);if(a==='stage-reserve')return {...ids,totalBytes:bytes.length,rawHash,received:[...got]};if(a==='stage-put'){const part=Uint8Array.from(atob(b.data),x=>x.charCodeAt(0));assert.deepEqual(part,bytes.slice(b.part*CHUNK,(b.part+1)*CHUNK));assert.equal(await digest(part),b.hash);assert(!got.has(b.part));got.add(b.part);return {...ids,received:[...got]};}assert.equal(a,'stage-finish');return {publicId:p.publicId,revision:1,seq:1};};await assert.rejects(submitPending(p,{request}),/staged_upload_required/);await submitPending(p,{request,largeUpload:true});assert.deepEqual(calls,['stage-reserve','stage-put','stage-put','stage-finish']);});
test('inline envelope boundary pads raw JSON without changing submission',async()=>{let p=makePending({...draft,design:{blob:''}});const n=new TextEncoder().encode(p.submissionJson).length;p=Object.freeze({...p,submissionJson:p.submissionJson.replace('"blob":""','"blob":"'+'x'.repeat(INLINE-n)+'"')});const chunks=[];const request=async(a,b)=>{if(a==='stage-reserve'){assert.equal(b.totalBytes,INLINE+1);return {...b,received:[]};}if(a==='stage-put'){chunks.push(Buffer.from(b.data,'base64'));return {...b,received:[b.part]};}assert.deepEqual(JSON.parse(Buffer.concat(chunks)),JSON.parse(p.submissionJson));return {publicId:p.publicId,revision:1,seq:1};};await submitPending(p,{largeUpload:true,request});});

test('management code parses canonical token and story revision contains no raw design',async()=>{
 const {parseManagementCode,makeStoryRevision}=await import('../cat-gallery-client.mjs');
 const p=makePending(draft),code=p.publicId+'.'+p.token;
 assert.deepEqual(parseManagementCode(' '+code+' '),{publicId:p.publicId,token:p.token});
 assert.throws(()=>parseManagementCode(code+'.x'),/invalid_code/);
 assert.throws(()=>parseManagementCode(p.publicId+'.'+'A'.repeat(42)+'B'),/invalid_code/);
 const rev=makeStoryRevision({publicId:p.publicId,expected:1,title:'新故事',consent:true});
 assert.equal(rev.consent.remix,false);assert(!Object.hasOwn(rev,'design'));assert(!Object.hasOwn(rev,'token'));assert(Object.isFrozen(rev));assert(Object.isFrozen(rev.consent));
 assert.throws(()=>makeStoryRevision({publicId:p.publicId,expected:1,title:'新故事',consent:false}),/consent_required/);
});

test('recovery preserves exact bytes and request, separate management code, rejects damage or wrong work',async()=>{
 const {recoveryFile,restoreRecovery}=await import('../cat-gallery-client.mjs');
 const p=makePending({...draft,design:{format:'MILUBANBAN-CAT-DESIGN-V4',example:'貓咪🐱'}});
 const file=await recoveryFile(p),code=p.publicId+'.'+p.token;
 assert(!(await file.text()).includes(p.token));assert.deepEqual(await restoreRecovery(file,code),p);
 const q=makePending(draft);await assert.rejects(restoreRecovery(file,q.publicId+'.'+q.token),/invalid_recovery/);
 const bad=new Blob([(await file.text()).replace('貓咪','狗狗')]);await assert.rejects(restoreRecovery(bad,code),/invalid_recovery/);
});
