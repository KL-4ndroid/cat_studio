// Local-only Supabase REST adapter for disposable integration. No hosted URL accepted.
export function localStageRepository({url,serviceKey,fetcher=globalThis.fetch}){
 if(url!=='http://127.0.0.1:54321'||typeof serviceKey!=='string'||!serviceKey)throw Error('local_stage_only');
 async function rpc(name,body){
  const r=await fetcher(url+'/rest/v1/rpc/cat_pay_stage_'+name,{method:'POST',headers:{apikey:serviceKey,Authorization:'Bearer '+serviceKey,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw Error('stage_repository_error');
  return r.json();
 }
 return Object.freeze({
  create:x=>rpc('create',{p_request:x.requestId,p_access:x.accessHash,p_input:x.inputHash,p_snapshot:x.snapshot,p_trade:x.tradeNo,p_date:x.tradeDate,p_merchant:x.merchantId,p_quantity:x.snapshot.quote.quantity,p_delivery:x.snapshot.delivery,p_total:x.total,p_payment:x.payment}),
  status:(requestId,hash)=>rpc('status',{p_request:requestId,p_access:hash}),
  byTrade:trade=>rpc('by_trade',{p_trade:trade}),
  recordStagePaid:(trade,provider,total,merchant)=>rpc('record',{p_trade:trade,p_provider_trade:provider,p_total:total,p_merchant:merchant})
 });
}
