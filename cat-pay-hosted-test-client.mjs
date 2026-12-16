// Hosted QA member client; account cookies are HttpOnly. No token, email, or actual recipient in storage.
const KEY='cat-pay-hosted-test-pending-v1', SNAP='cat-pay-hosted-test-snapshot-v1';
const HEX=/^[a-f0-9]{64}$/,ID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const fail=c=>{throw Error(c)};
function secure(){if(location.protocol!=='https:'||window.parent!==window)fail('not_found');}
async function request(path,action,body,context=null,binding=null){
 secure();
 let r;try{r=await fetch(path+'?action='+action,{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json',...(context?{'x-cat-account-context':context}:{}),...(binding?{'x-cat-test-binding':binding}:{})},body:JSON.stringify(body),cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(25000)});}catch{fail('network_error')}
 let v;try{v=await r.json()}catch{fail('transaction_unavailable')}
 if(!r.ok)fail(v?.error||'transaction_unavailable');return v;
}
export async function memberSession(){
 const s=await request('/api/account','status',{});
 if(s?.authenticated!==true||!HEX.test(s.context||''))fail('unauthorized');
 const v=await request('/api/pay-test','session',{},s.context);
 if(v.testOnly!==true||v.role!=='member'||v.externalPayments!==false||v.manufacturingReleased!==false||!HEX.test(v.binding||''))fail('forbidden');
 return {context:s.context,binding:v.binding};
}
export async function memberCall(op,b,session){
 if(!['quote','create','member-list','member-detail'].includes(op)||!HEX.test(session?.context||'')||!HEX.test(session?.binding||''))fail('unauthorized');
 return request('/api/pay-test',op,b,session.context,op==='create'?session.binding:null);
}
export async function quoteFor(paletteVersion,session){
 const q=await memberCall('quote',{paletteVersion},session),p=q?.policy;
 if(q.testOnly!==true||q.externalPayments!==false||q.manufacturingReleased!==false||q.binding!==session.binding||q.paletteVersion!==paletteVersion||p?.version!=='hosted-test-v1'||p.unit!==800||p.home!==80||p.manual!==0||p.maxQuantity!==5||JSON.stringify(p.delivery)!=='["home","manual"]'||JSON.stringify(p.payments)!=='["Credit","ATM"]')fail('policy_unavailable');
 return q;
}
export function readPending(){
 secure();const raw=sessionStorage.getItem(KEY);if(!raw)return null;
 if(raw.length>1100000)fail('invalid_storage');let v;try{v=JSON.parse(raw)}catch{fail('invalid_storage')}
 if(!HEX.test(v?.binding||'')||!['pending','complete'].includes(v.status)||!ID.test(v.id||'')||v.status==='pending'&&(v.body?.requestId!==v.id||v.body.policyVersion!=='hosted-test-v1')||v.status==='complete'&&Object.hasOwn(v,'body'))fail('invalid_storage');
 return v;
}
function save(v){const raw=JSON.stringify(v);if(raw.length>1100000)fail('storage_limit');sessionStorage.setItem(KEY,raw);}
export function prepareHandoff(binding){
 const p=readPending();
 if(p&&p.binding!==binding)fail('request_conflict');
 if(p?.status==='pending')fail('request_conflict');
 if(p?.status==='complete')sessionStorage.removeItem(KEY);
}
export function prepareOrder(body,session){
 const prev=readPending();
 if(prev)fail('request_conflict');
 if(!ID.test(body?.requestId||'')||!HEX.test(session?.binding||'')||new TextEncoder().encode(JSON.stringify(body)).length>958192)fail('design_too_large');
 const p={status:'pending',id:body.requestId,binding:session.binding,body};save(p);return p;
}
function validReceipt(v,id){if(v?.id!==id||v.testOnly!==true||v.mode!=='candidate'||v.state?.manufacturingReleased!==false||v.state.paymentState!=='pending'||v.state.revision!==0||!Number.isSafeInteger(v.total)||v.total<1)fail('invalid_receipt');return v;}
export async function resumeOrder(p,session){
 const current=await memberSession();
 if(!p||p.binding!==session.binding||current.binding!==p.binding||current.context!==session.context)fail('request_conflict');
 if(p.status==='complete')return validReceipt(await memberCall('member-detail',{id:p.id},current),p.id);
 // Query first. If the original create committed but the response was lost, never submit again.
 let receipt;
 try{receipt=validReceipt(await memberCall('member-detail',{id:p.id},current),p.id)}catch(e){
  if(e.message!=='not_found')throw e;
  receipt=validReceipt(await memberCall('create',p.body,current),p.id);
 }
 const saved=readPending();if(saved?.id!==p.id||saved.binding!==p.binding)fail('request_conflict');
 save({status:'complete',id:p.id,binding:p.binding});sessionStorage.removeItem(SNAP);return receipt;
}
