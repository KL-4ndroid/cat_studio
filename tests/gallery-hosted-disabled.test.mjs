import assert from 'node:assert/strict';
import {smoke} from './gallery-hosted-disabled.mjs';
const caps={submissions:false,management:false,publicRead:false,largeUpload:false,publish:false,remix:false};
const headers={'content-type':'application/json','cache-control':'no-store, max-age=0','x-content-type-options':'nosniff','referrer-policy':'no-referrer'};
function fixture({enabled=false,wrongCache=false,wrongStatus=false,wrongHeaders=false,invalidJson=false,network=false}={}){
 let requests=0;
 return {get count(){return requests;},fetch:async(input,options)=>{
  requests++;const u=new URL(input);assert.equal(u.origin,'https://catstudio-ivory.vercel.app');assert.equal(u.pathname,'/api/gallery');assert.equal(options.method,'GET');assert.equal(options.redirect,'error');assert.equal(options.headers.Authorization,undefined);
  const action=u.searchParams.get('action'),first=action==='capabilities';
  if(network)throw Error('synthetic transport failure');
  return new Response(invalidJson?'not json':JSON.stringify(first?{...caps,publicRead:enabled}:{error:'not_found'}),{status:first||wrongStatus?200:404,headers:{...headers,...(wrongCache?{'cache-control':'public, max-age=300'}:{}),...(wrongHeaders?{'referrer-policy':'unsafe-url'}:{})}});
 }};
}
const good=fixture();await smoke(good.fetch);assert.equal(good.count,5);
for(const [variant,expected] of [[{enabled:true},/capabilities:not_all_disabled/],[{wrongCache:true},/capabilities:cache_control/],[{wrongStatus:true},/list:unexpected_http_200/],[{wrongHeaders:true},/capabilities:referrer_policy/],[{invalidJson:true},/capabilities:invalid_or_oversized_json/],[{network:true},/capabilities:network_or_redirect/]])await assert.rejects(smoke(fixture(variant).fetch),expected);
console.log('PASS hosted smoke fixture rejects enabled capability, cacheable response and wrong status');
