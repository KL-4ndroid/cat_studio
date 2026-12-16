// Provider transport shape for offline fixture acceptance. No real fetch default,
// no callback ACK, no live requests, no settlement or production release.
import {queryRequest,comparePaymentEvidence} from './cat-pay-ecpay-evidence.mjs';
const fail=code=>{throw Error(code)};
export function makeOfflineQueryTransport({mode,sendFixture,now=Date.now}){
 if(mode!=='offline-fixture'||typeof sendFixture!=='function')fail('external_transport_deferred');
 return async function verify({attempt,config,notification}){
  if(attempt?.mode!=='stage'||config?.mode!=='stage'||typeof notification!=='string'||Buffer.byteLength(notification)>32768)fail('offline_fixture_required');
  const request=queryRequest(attempt,config,Math.floor(now()/1000));
  // Only the injected test transport sees this request. The production caller does not exist.
  const result=await sendFixture(Object.freeze({url:request.url,method:'POST',contentType:'application/x-www-form-urlencoded',body:new URLSearchParams(request.fields).toString()}));
  if(result?.source!=='offline-fixture'||result.status!==200||typeof result.body!=='string'||Buffer.byteLength(result.body)>32768)fail('query_unavailable');
  const evidence=comparePaymentEvidence(notification,result.body,attempt,config);
  return {mode:'offline-fixture',evidence,canPersistPayment:false,manufacturingReleased:false};
 };
}
