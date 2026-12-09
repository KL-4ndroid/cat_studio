// Credential-free browser transport and recovery checks for B, no server writes.
import assert from 'node:assert/strict';
import {makePending,attachManualImage,submitPending,recoveryFile,restoreRecovery} from '../cat-gallery-client.mjs';
const submission=makePending({design:{format:'MILUBANBAN-CAT-DESIGN-V4'},render:{renderer:'catlab-2d-v1',pigment:'natural',pearls:true},title:'QA',consent:true,remix:false});
const data=btoa('synthetic transport fixture only'),pending=attachManualImage(submission,{mime:'image/png',data}),code=pending.publicId+'.'+pending.token;
const calls=[],request=async(action,body,token)=>{assert.equal(token,pending.token);calls.push({action,body});if(action==='submit')return {publicId:pending.publicId,revision:1,seq:1};if(action==='manual-image')return {publicId:pending.publicId,revision:1,mediaHash:'a'.repeat(64)};throw Error('unexpected request');};
await assert.rejects(submitPending(submission,{manualReview:true,request}),e=>e.code==='invalid_preview');assert.equal(calls.length,0);
const failImage=async(...args)=>{const v=await request(...args);if(args[0]==='manual-image')throw Error('synthetic network failure');return v;};
await assert.rejects(submitPending(pending,{manualReview:true,request:failImage}));
await submitPending(pending,{manualReview:true,request});
assert.deepEqual(calls[0],calls[2]);assert.deepEqual(calls[1],calls[3]);assert.equal(calls[1].body.data,data);
const blob=await recoveryFile(pending);assert(!(await blob.text()).includes(pending.token));const restored=await restoreRecovery(blob,code);assert.deepEqual(restored,pending);
await submitPending(restored,{manualReview:true,request});assert.deepEqual(calls[1],calls[5]);
const legacy=await recoveryFile(submission);assert.deepEqual(await restoreRecovery(legacy,code),submission);
await assert.rejects(restoreRecovery(new Blob([(await blob.text()).replace(data,data.slice(0,-1)+'A')]),code));
assert.throws(()=>attachManualImage(submission,{mime:'image/svg+xml',data}));
console.log('PASS B immutable image retry, no-token backup V2, legacy recovery and missing-image fail closed');
