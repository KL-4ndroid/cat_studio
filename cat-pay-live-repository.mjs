// Production repository adapter. No default fetch or browser import.
// Trusted server must authenticate the identity before invoking core.
// Explicit configured transport, fixed host and RPC allowlist; no raw logging.
const names=['runtime_context','guarded_context','guarded_create_order','guarded_reserve_form','context','create_order','detail','recipient','bound_attempt','reserve_form','reserve_query','record_query_failure','record','request_refund','reserve_action','record_outcome','purge_recipient','atm_account','release_context','release_apply','claim_order','order_list','owner_order','review_work'];
const errors=new Set(['checkout_disabled','forbidden','not_found','request_conflict','invalid_fields','invalid_quote','palette_mismatch','policy_unavailable','form_already_reserved','query_limit','query_already_reserved','credit_detail_unverified','action_unavailable','action_review_required','refund_unavailable','evidence_mismatch','invalid_evidence','evidence_conflict','invalid_recipient_envelope','readiness_required','revision_conflict','pause_required','release_limit','cfg_forbidden','cfg_reauthentication_required','review_conflict']);
export function makeLivePaymentRepository({url,serviceKey,fetcher,allowLoopback=false}={}){
 if(!((typeof url==='string'&&/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url))||(allowLoopback===true&&url==='http://127.0.0.1:54321'))||typeof serviceKey!=='string'||serviceKey.length<32||typeof fetcher!=='function')throw Error('configuration_unavailable');
 return Object.freeze(Object.fromEntries(names.map(name=>[name,async body=>{
  let r;try{r=await fetcher(url+'/rest/v1/rpc/cat_pay_live_'+name,{method:'POST',headers:{apikey:serviceKey,Authorization:'Bearer '+serviceKey,'Content-Type':'application/json'},body:JSON.stringify(body),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});}catch{throw Error('ledger_unavailable')}
  if(r.status===204&&['record_outcome','record_query_failure'].includes(name))return;
  let v;try{v=await r.json()}catch{throw Error('ledger_unavailable')}
  if(!r.ok)throw Error(errors.has(v?.message)?v.message:'ledger_unavailable');return v;
 }]))); 
}
// Bounded TLS query transport only. No mutation URL permitted here.
export function makeLiveQueryTransport(fetcher){
 if(typeof fetcher!=='function')throw Error('configuration_unavailable');
 return async req=>{
  if(!['https://payment.ecpay.com.tw/Cashier/QueryTradeInfo/V5','https://payment.ecpay.com.tw/CreditDetail/QueryTrade/V2'].includes(req?.url)||!req.fields||Object.keys(req.fields).length>6)throw Error('query_unavailable');
  try{
   const r=await fetcher(req.url,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(req.fields).toString(),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)});
   if(!r.ok||r.redirected||!r.body)throw Error();
   const reader=r.body.getReader(),chunks=[];let size=0;try{for(;;){const x=await reader.read();if(x.done)break;size+=x.value.byteLength;if(size>32768){await reader.cancel();throw Error()}chunks.push(Buffer.from(x.value));}}finally{reader.releaseLock()}
   return new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));
  }catch{throw Error('query_unavailable')}
 };
}
