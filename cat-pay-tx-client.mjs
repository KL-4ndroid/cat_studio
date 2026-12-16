// Local candidate client. JWT remains in caller memory, never in URL or persistent storage.
const KEY='cat-pay-tx-local-v1';
const fail=code=>{throw Error(code)};
function local(){if(location.protocol!=='http:'||location.hostname!=='127.0.0.1')fail('local_candidate_only');}
export async function txCall(role,op,body,jwt=null,expectedMember=null){
 local();if(!['guest','member','owner'].includes(role)||!['create','detail','list','apply','summary','packet','queue'].includes(op))fail('invalid_fields');
 if(jwt!==null)fail('browser_token_not_supported');
 const r=await fetch('/api/pay-tx/'+role+'?op='+op,{method:'POST',headers:{'Content-Type':'application/json',...(expectedMember?{'X-Cat-Expected-Member':expectedMember}:{})},body:JSON.stringify(body),credentials:role==='guest'?'omit':'same-origin',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)});
 let v;try{v=await r.json();}catch{fail('transaction_unavailable');}if(!r.ok)fail(v?.error||'transaction_unavailable');return v;
}
function read(){local();const raw=sessionStorage.getItem(KEY);if(!raw)return {pending:null,orders:[]};if(raw.length>1200000)fail('storage_limit');const v=JSON.parse(raw);if(!Array.isArray(v?.orders)||v.orders.length>50||!Object.hasOwn(v,'pending'))fail('invalid_storage');return v;}
function write(v){const raw=JSON.stringify(v);if(raw.length>1200000)fail('storage_limit');sessionStorage.setItem(KEY,raw);}
export function txLocalOrders(){return read().orders.map(o=>({...o}));}
export function txPending(){return read().pending;}
export function txPrepare(body,role,memberId=null){
 if(!['guest','member'].includes(role)||role==='member'&&!/^[0-9a-f-]{36}$/.test(memberId||'')||role==='guest'&&memberId!==null)fail('forbidden');
 const v=read();
 if(v.pending){const payload=x=>Object.fromEntries(Object.entries(x).filter(([k])=>!['requestId','accessToken'].includes(k)));if(v.pending.role!==role||v.pending.memberId!==memberId||JSON.stringify(payload(body))!==JSON.stringify(payload(v.pending.body)))fail('request_conflict');return v.pending;}
 if(v.orders.length>=50)fail('storage_limit');v.pending={body,role,memberId};write(v);return v.pending;
}
export async function txCreate(pending,jwt=null){
 if(pending.role==='member'){const session=await txAuth('session');if(session.authenticated!==true||session.role!=='member'||session.userId!==pending.memberId)fail('request_conflict');}
 const v=await txCall(pending.role,'create',pending.body,jwt,pending.memberId);
 if(v?.id!==pending.body.requestId||v.mode!=='candidate'||v.state?.manufacturingReleased!==false)fail('invalid_receipt');
 const s=read();if(s.pending?.body?.requestId!==v.id)fail('request_conflict');
 s.orders=s.orders.filter(o=>o.id!==v.id);s.orders.push({id:v.id,role:pending.role,...(pending.role==='guest'?{accessToken:pending.body.accessToken}:{})});s.pending=null;write(s);return v;
}
export function txMarkClaimed(id){const s=read();s.orders=s.orders.map(o=>o.id===id?{id,role:'member'}:o);write(s);}

export async function txAuth(op,body={}){local();if(!['login','session','logout'].includes(op))fail('invalid_fields');const r=await fetch('/api/pay-tx/auth?op='+op,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),credentials:'same-origin',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});let v;try{v=await r.json();}catch{fail('transaction_unavailable');}if(!r.ok)fail(v?.error||'transaction_unavailable');return v;}
