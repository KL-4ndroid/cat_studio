// Service-role server adapter; only fixed endpoints and a fixed HTTPS Supabase origin.
const KEY=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\/[a-f0-9]{64}\.webp$/;
const RPC=new Set(['preview_claim','render_input','preview_complete','preview_fail']);
const MAX_JSON=65000000;
async function bytes(r,cap){
 const reader=r.body?.getReader();if(!reader)throw Error('worker_response');
 const chunks=[];let n=0;try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>cap)throw Error('worker_response_limit');chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
 return Buffer.concat(chunks,n);
}
export function createGalleryWorkerTransport({url,serviceKey,fetchImpl=globalThis.fetch}){
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url||'')||typeof serviceKey!=='string'||serviceKey.length<20)throw Error('worker_configuration');
 const base=url.replace(/\/$/,'');
 async function call(endpoint,{method='GET',body,contentType,extra={}}={}){
  return fetchImpl(base+endpoint,{method,headers:{apikey:serviceKey,Authorization:'Bearer '+serviceKey,...(contentType?{'Content-Type':contentType}:{}),...extra},...(body===undefined?{}:{body}),redirect:'error',signal:AbortSignal.timeout(12000)});
 }
 function key(k){if(!KEY.test(k))throw Error('worker_key');return k;}
 return {
  async rpc(name,body){
   if(!RPC.has(name))throw Error('worker_rpc_denied');
   const r=await call('/rest/v1/rpc/gallery_'+name,{method:'POST',body:JSON.stringify(body),contentType:'application/json'});
   const raw=await bytes(r,r.ok&&name==='render_input'?MAX_JSON:65536);if(!r.ok)throw Error('worker_rpc_failed');
   return JSON.parse(raw.toString('utf8'));
  },
  async put(k,b){
   if(!Buffer.isBuffer(b)||b.length>1000000)throw Error('worker_media');
   const r=await call('/storage/v1/object/gallery-private/'+key(k),{method:'POST',body:b,contentType:'image/webp',extra:{'x-upsert':'false'}});
   if(r.ok){await r.body?.cancel();return;}
   let v;try{v=JSON.parse((await bytes(r,65536)).toString('utf8'));}catch{throw Error('worker_put_failed');}
   if(r.status!==409&&v?.statusCode!=='409'&&v?.statusCode!=='Duplicate'&&v?.error!=='Duplicate')throw Error('worker_put_failed');
   // Only a subsequent exact byte readback can validate an existing object.
  },
  async read(k){
   const r=await call('/storage/v1/object/authenticated/gallery-private/'+key(k));
   if(!r.ok){await r.body?.cancel();throw Error('worker_read_failed');}return bytes(r,1000000);
  }
 };
}
