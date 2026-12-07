// Exact UTF-8 JSON bytes; only temporary upload chunks are removed after commit.
import {sha256,LIMITS,validateSubmission} from './cat-gallery-contract.mjs';
export const STAGE=Object.freeze({chunkBytes:512000,maxBytes:LIMITS.designBytes+65536,minBytes:LIMITS.inlineBytes+1});
const HASH=/^[0-9a-f]{64}$/;
const fail=(status,code)=>{throw Object.assign(Error(code),{status,code});};
export function manifest(total,hash){if(!Number.isInteger(total)||total<STAGE.minBytes||total>STAGE.maxBytes||typeof hash!=='string'||!HASH.test(hash))fail(400,'invalid_submission');return {totalBytes:total,rawHash:hash,parts:Math.ceil(total/STAGE.chunkBytes)};}
export function decodeChunk(data,hash){if(typeof data!=='string'||data.length>682668||!(/^[A-Za-z0-9+/]+={0,2}$/).test(data)||typeof hash!=='string'||!HASH.test(hash))fail(400,'invalid_chunk');const b=Buffer.from(data,'base64');if(!b.length||b.length>STAGE.chunkBytes||b.toString('base64')!==data||sha256(b)!==hash)fail(400,'invalid_chunk');return b;}
export async function assembleStage(info,read){
 const m=manifest(info.totalBytes,info.rawHash);
 if(!Array.isArray(info.received)||info.received.length!==m.parts||info.received.some((v,i)=>v!==i))fail(409,'incomplete_upload');
 const bytes=Buffer.alloc(m.totalBytes);
 // Limit simultaneous reads; do not retain an array of all encoded chunks.
 for(let i=0;i<m.parts;i+=4){await Promise.all(Array.from({length:Math.min(4,m.parts-i)},(_,j)=>i+j).map(async part=>{
  const c=await read(part);if(!c||c.part!==part||typeof c.data!=='string'||c.data.length>700000)fail(409,'incomplete_upload');
  const b=decodeChunk(c.data.replace(/\n/g,''),c.hash),offset=part*STAGE.chunkBytes;
  if(b.length!==Math.min(STAGE.chunkBytes,m.totalBytes-offset))fail(409,'incomplete_upload');b.copy(bytes,offset);
 }));}
 if(sha256(bytes)!==m.rawHash)fail(409,'request_conflict');
 let parsed;try{parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{fail(400,'invalid_submission');}
 let submission;try{submission=validateSubmission(parsed);}catch{fail(400,'invalid_submission');}
 if(submission.requestId!==info.requestId)fail(409,'request_conflict');
 return submission;
}
