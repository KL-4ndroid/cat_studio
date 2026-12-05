// Hosted preview-only anonymous HTTP regression. Never uses a service key or logs response contents.
import assert from 'node:assert/strict';
const origin='https://avciiiwqvgzmxeeohvkm.supabase.co';
const key=process.env.CAT_PREVIEW_PUBLISHABLE_KEY;
assert.match(key||'',/^sb_publishable_[A-Za-z0-9_-]+$/,'only preview publishable key allowed');
async function request(path,method='GET',body){
 const r=await fetch(origin+path,{method,headers:{apikey:key,'Content-Type':'application/json',Accept:'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),redirect:'error',signal:AbortSignal.timeout(15000)});
 let data;try{data=await r.json()}catch{data=null}
 return {status:r.status,data};
}
const health=await request('/auth/v1/health');assert.equal(health.status,200,'preview Auth gateway must be available');
console.log('PASS hosted preview Auth gateway health');
for(const table of ['studio_physical_works','studio_physical_revisions','studio_physical_reviews','studio_physical_uploads']){
 const r=await request('/rest/v1/'+table+'?select=*&limit=1');
 assert([401,403].includes(r.status),table+' unexpected HTTP '+r.status);
 assert.equal(r.data?.code,'42501',table+' must be denied by database grants, not invalid key');
 console.log('PASS anonymous table denied: '+table);
}
// NULL actor can never be authorized; this does not create a record even if grants regress.
const rpc=await request('/rest/v1/rpc/studio_physical_cleanup_plan','POST',{p_actor:null,p_reservation:null});
assert([401,403].includes(rpc.status),'anonymous RPC unexpected HTTP '+rpc.status);
assert.equal(rpc.data?.code,'42501','RPC must be denied by grants');
console.log('PASS anonymous service-only RPC denied');
const storage=await request('/storage/v1/object/list/studio-physical-private','POST',{prefix:'',limit:1,offset:0});
assert([400,401,403,404].includes(storage.status)||(storage.status===200&&Array.isArray(storage.data)&&storage.data.length===0),'anonymous storage list unexpectedly visible: HTTP '+storage.status);
console.log('PASS anonymous private bucket listing contains no objects (empty bucket; not proof for populated storage)');
