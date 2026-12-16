// Loopback-only client for persistent rehearsal. No real credentials or money.
const KEY='cat-pay-rehearsal-local-v1';
const fail=code=>{throw Error(code)};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const tokenPattern=/^[A-Za-z0-9_-]{43}$/;
function local(){if(location.protocol!=='http:'||location.hostname!=='127.0.0.1')fail('local_rehearsal_only');}
function read(){local();const raw=sessionStorage.getItem(KEY);if(!raw)return {pending:null,orders:[]};if(raw.length>1_200_000)fail('storage_limit');const v=JSON.parse(raw);if(!v||!Array.isArray(v.orders)||v.orders.length>50||!Object.hasOwn(v,'pending'))fail('invalid_storage');return v;}
function write(v){const raw=JSON.stringify(v);if(raw.length>1_200_000)fail('storage_limit');sessionStorage.setItem(KEY,raw);}
export async function rehearsalCall(op,body,token=null){
 local();if(!['create','detail','list','apply'].includes(op)||token!==null&&!tokenPattern.test(token))fail('invalid_token');
 const r=await fetch('/api/pay-rehearsal?op='+op,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body),credentials:'omit',redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)});
 let result;try{result=await r.json();}catch{fail('rehearsal_unavailable');}if(!r.ok)fail(result?.error||'rehearsal_unavailable');return result;
}
export function prepareRehearsal(body,member=false){
 const v=read();
 if(v.pending){
  const prior=v.pending.body;
  const comparable=x=>Object.fromEntries(Object.entries(x).filter(([key])=>key!=='requestId'&&key!=='accessToken'));
  if(v.pending.member!==member||JSON.stringify(comparable(prior))!==JSON.stringify(comparable(body)))fail('pending_request_conflict');
  return v.pending;
 }
 if(!uuid.test(body.requestId)||!tokenPattern.test(body.accessToken)||v.orders.length>=50)fail('invalid_request');
 v.pending={body,member};write(v);return v.pending;
}
export function pendingRehearsal(){return read().pending;}
export async function sendRehearsal(prepared,memberToken=null){
 if(!!memberToken!==prepared.member)fail('member_token_required');
 const result=await rehearsalCall('create',prepared.body,memberToken);
 if(result?.id!==prepared.body.requestId||result.mode!=='rehearsal'||result.state?.manufacturingReleased!==false)fail('invalid_receipt');
 const v=read();if(v.pending?.body?.requestId!==result.id)fail('request_conflict');
 v.orders=v.orders.filter(x=>x.id!==result.id);
 v.orders.push({id:result.id,member:prepared.member,...(prepared.member?{}:{token:prepared.body.accessToken})});
 v.pending=null;write(v);return result;
}
export function localRehearsalOrders(){return read().orders.map(x=>({...x}));}
export function forgetLocalRehearsalOrder(id){const v=read();v.orders=v.orders.filter(x=>x.id!==id);write(v);}
