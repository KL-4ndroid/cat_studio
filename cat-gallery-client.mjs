// CAT GALLERY 03a: browser transport. No credentials in URLs, persistence or logs.
export const INLINE=950000,CHUNK=512000,MAX=64065536;
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const TOKEN=/^[A-Za-z0-9_-]{43}$/;
const HASH=/^[a-f0-9]{64}$/;
const utf8=s=>new TextEncoder().encode(s);
function fail(code){throw Object.assign(new Error(code),{code});}
export function base64(bytes){let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);}
export async function digest(bytes){return [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');}
export function makeCredential(){if(!globalThis.crypto?.randomUUID||!crypto.subtle)fail('secure_context_required');return {publicId:crypto.randomUUID(),token:base64(crypto.getRandomValues(new Uint8Array(32))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};}
export function makePending({design,render,title,author='',story='',consent,remix=false}){
 const clean=(v,max,required=false)=>{if(typeof v!=='string'||[...v].length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v)||required&&!v.trim())fail('invalid_text');return v.trim();};
 if(consent!==true||typeof remix!=='boolean')fail('consent_required');
 if(render?.renderer!=='catlab-2d-v1'||!['natural','flat'].includes(render.pigment)||typeof render.pearls!=='boolean')fail('invalid_render');
 const credentials=makeCredential();
 const submission={requestId:crypto.randomUUID(),design:structuredClone(design),title:clean(title,40,true),author:clean(author,24),story:clean(story,500),consent:{version:'gallery-consent-v1',public:true,remix},render:structuredClone(render)};
 // Immutable serialized submission; retries cannot accidentally send an edited design.
 return Object.freeze({...credentials,submissionJson:JSON.stringify(submission)});
}
export async function galleryRequest(action,body,token,{fetcher=fetch,signal}={}){
 const get=body===undefined;
 const headers=get?{}:{'Content-Type':'application/json',...(token?{'X-Gallery-Management':token}:{})};
 let r;try{r=await fetcher('/api/gallery?action='+encodeURIComponent(action),{method:get?'GET':'POST',headers,cache:'no-store',credentials:'same-origin',redirect:'error',referrerPolicy:'no-referrer',signal:signal||AbortSignal.timeout(action==='stage-finish'?90000:20000),...(get?{}:{body:JSON.stringify(body)})});}catch{fail('network_error');}
 let v;try{v=await r.json();}catch{fail('unavailable');}
 if(!r.ok)fail(typeof v?.error==='string'?v.error:'unavailable');
 return v;
}
export async function submitPending(pending,{largeUpload=false,request=galleryRequest,onProgress=()=>{}}={}){
 if(!UUID.test(pending?.publicId||'')||!TOKEN.test(pending?.token||'')||typeof pending?.submissionJson!=='string')fail('invalid_pending');
 const submission=JSON.parse(pending.submissionJson),publicId=pending.publicId,requestId=submission.requestId;
 if(!UUID.test(requestId||''))fail('invalid_pending');
 const ask=(action,body)=>request(action,body,pending.token);
 const receipt=v=>{if(v?.publicId!==publicId||v.revision!==1||!Number.isInteger(v.seq)||v.seq<1)fail('invalid_receipt');onProgress({done:1,total:1,phase:'complete'});return v;};
 const envelope={publicId,submission};
 if(utf8(JSON.stringify(envelope)).length<=INLINE){onProgress({done:0,total:1,phase:'submit'});return receipt(await ask('submit',envelope));}
 if(!largeUpload)fail('staged_upload_required');
 let bytes=utf8(pending.submissionJson);
 // The inline limit includes the envelope, whereas staging counts raw JSON only.
 // Whitespace padding resolves the narrow boundary without modifying parsed design.
 if(bytes.length<=INLINE){const padded=new Uint8Array(INLINE+1);padded.fill(32);padded.set(bytes);bytes=padded;}
 if(bytes.length>MAX)fail('design_too_large');
 const ids={publicId,requestId},rawHash=await digest(bytes),total=Math.ceil(bytes.length/CHUNK);
 const info=await ask('stage-reserve',{...ids,totalBytes:bytes.length,rawHash});
 if(info?.publicId!==publicId||info.requestId!==requestId||info.totalBytes!==bytes.length||info.rawHash!==rawHash)fail('invalid_receipt');
 if(info.receipt)return receipt(info.receipt);
 if(!Array.isArray(info.received)||info.received.some(n=>!Number.isInteger(n)||n<0||n>=total)||new Set(info.received).size!==info.received.length)fail('invalid_receipt');
 const received=new Set(info.received);onProgress({done:received.size,total,phase:'upload'});
 for(let part=0;part<total;part++){
  if(received.has(part))continue;
  const chunk=bytes.subarray(part*CHUNK,Math.min(bytes.length,(part+1)*CHUNK));
  const status=await ask('stage-put',{...ids,part,data:base64(chunk),hash:await digest(chunk)});
  if(status?.publicId!==publicId||status.requestId!==requestId||!Array.isArray(status.received)||!status.received.includes(part))fail('invalid_receipt');
  received.add(part);onProgress({done:received.size,total,phase:'upload'});
 }
 onProgress({done:total,total,phase:'verify'});
 return receipt(await ask('stage-finish',ids));
}

export function parseManagementCode(code){
 if(typeof code!=='string')fail('invalid_code');
 const parts=code.trim().split('.');
 if(parts.length!==2||!UUID.test(parts[0])||!TOKEN.test(parts[1]))fail('invalid_code');
 let raw;try{raw=Uint8Array.from(atob(parts[1].replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0));}catch{fail('invalid_code');}
 if(raw.length!==32||base64(raw).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')!==parts[1])fail('invalid_code');
 return Object.freeze({publicId:parts[0],token:parts[1]});
}
export function makeStoryRevision({publicId,expected,title,author='',story='',consent,remix=false}){
 if(!UUID.test(publicId)||!Number.isInteger(expected)||expected<1||expected>2147483646)fail('invalid_pending');
 const clean=(v,max,required=false)=>{if(typeof v!=='string'||[...v].length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v)||required&&!v.trim())fail('invalid_text');return v.trim();};
 if(consent!==true||typeof remix!=='boolean')fail('consent_required');
 return Object.freeze({publicId,expected,requestId:crypto.randomUUID(),title:clean(title,40,true),author:clean(author,24),story:clean(story,500),consent:Object.freeze({version:'gallery-consent-v1',public:true,remix})});
}

// User-controlled recovery backup: no management token, no browser persistence.
export const RECOVERY_MAGIC='CAT-GALLERY-RECOVERY-V1';
export async function recoveryFile(pending){
 if(!UUID.test(pending?.publicId||'')||typeof pending.submissionJson!=='string')fail('invalid_pending');
 const bytes=utf8(pending.submissionJson);if(bytes.length>MAX)fail('design_too_large');
 return new Blob([RECOVERY_MAGIC+'\n'+pending.publicId+'\n'+await digest(bytes)+'\n',bytes],{type:'application/octet-stream'});
}
export async function restoreRecovery(file,code){
 const cred=parseManagementCode(code);
 if(!file||typeof file.arrayBuffer!=='function'||file.size>MAX+256||file.size<128)fail('invalid_recovery');
 const bytes=new Uint8Array(await file.arrayBuffer()),offsets=[];
 for(let i=0;i<Math.min(256,bytes.length)&&offsets.length<3;i++)if(bytes[i]===10)offsets.push(i);
 if(offsets.length!==3)fail('invalid_recovery');
 const decode=b=>new TextDecoder('utf-8',{fatal:true}).decode(b);
 let submissionJson,submission;
 try{const head=decode(bytes.subarray(0,offsets[0])),id=decode(bytes.subarray(offsets[0]+1,offsets[1])),hash=decode(bytes.subarray(offsets[1]+1,offsets[2])),raw=bytes.subarray(offsets[2]+1);if(head!==RECOVERY_MAGIC||id!==cred.publicId||!HASH.test(hash)||raw.length>MAX||await digest(raw)!==hash)fail('invalid_recovery');submissionJson=decode(raw);submission=JSON.parse(submissionJson);}catch{fail('invalid_recovery');}
 if(!UUID.test(submission?.requestId||'')||submission?.design?.format!=='MILUBANBAN-CAT-DESIGN-V4'||submission?.consent?.version!=='gallery-consent-v1'||submission.consent.public!==true||typeof submission.consent.remix!=='boolean'||typeof submission.title!=='string'||[...submission.title].length>40||typeof submission.author!=='string'||[...submission.author].length>24||typeof submission.story!=='string'||[...submission.story].length>500)fail('invalid_recovery');
 return Object.freeze({...cred,submissionJson});
}
