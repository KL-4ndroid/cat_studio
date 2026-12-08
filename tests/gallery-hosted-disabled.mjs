// GAL-07c: read-only disabled-production smoke. No credentials, no writes, no redirects.
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const ORIGIN='https://catstudio-ivory.vercel.app';
const EXPECTED={submissions:false,management:false,publicRead:false,largeUpload:false,publish:false,remix:false};
const PROBE_ID='00000000-0000-4000-8000-000000000001';
async function body(r){
 const reader=r.body?.getReader();if(!reader)throw Error('missing_response');
 const chunks=[];let n=0;try{while(true){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>16384)throw Error('response_limit');chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
 try{return JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{throw Error('non_json_response');}
}
export async function smoke(fetchImpl=globalThis.fetch){
 const read=async(action,params={},status=200)=>{
  const u=new URL('/api/gallery',ORIGIN);u.search=new URLSearchParams({action,...params});
  let r;try{r=await fetchImpl(u.href,{method:'GET',redirect:'error',cache:'no-store',headers:{Accept:'application/json'},signal:AbortSignal.timeout(15000)});}catch{throw Error(action+':network_or_redirect');}
  if(r.status!==status)throw Error(action+':unexpected_http_'+r.status);
  if(!/\bno-store\b/i.test(r.headers.get('cache-control')??''))throw Error(action+':cache_control');
  if(!/application\/json/i.test(r.headers.get('content-type')??''))throw Error(action+':content_type');
  if(r.headers.get('x-content-type-options')!=='nosniff')throw Error(action+':nosniff');
  if(r.headers.get('referrer-policy')!=='no-referrer')throw Error(action+':referrer_policy');
  let value;try{value=await body(r);}catch{throw Error(action+':invalid_or_oversized_json');}
  console.log('GAL-07c '+action+' HTTP '+status+' headers OK');
  return value;
 };
 const caps=await read('capabilities');
 try{assert.deepEqual(caps,EXPECTED);}catch{throw Error('capabilities:not_all_disabled');}
 for(const [action,params] of [['list',{filter:'all'}],['detail',{id:PROBE_ID}],['design-image',{id:PROBE_ID,revision:'1'}],['remix',{id:PROBE_ID,revision:'1'}]]){
  await read(action,params,404);
 }
 console.log('PASS GAL-07c disabled public capabilities and all four public read endpoints; no-store and security headers');
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{await smoke();}catch(e){
  const safe=/^(?:capabilities|list|detail|design-image|remix):(?:network_or_redirect|unexpected_http_[1-5][0-9]{2}|cache_control|content_type|nosniff|referrer_policy|invalid_or_oversized_json|not_all_disabled)$/;
  console.error('GAL-07c smoke failed: '+(safe.test(e?.message||'')?e.message:'unexpected'));
  process.exitCode=1;
 }
}
