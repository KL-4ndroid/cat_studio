// Isolated stage service, repository dependency injected. Not mounted at /api.
import {stageOrder,accessHash,tradeNo,tradeDate,parseCallback,stageNotice,stageForm} from './cat-pay-stage-contract.mjs';
import {verifyMac} from './cat-ecpay-checkout.mjs';
export function makeStageCheckout({repo,config,now=()=>new Date()}){
 if(config.mode!=='stage')throw Error('stage_only');
 // repo must implement atomic transactions; no process-memory production fallback.
 return Object.freeze({
  async create(body){
   const input=stageOrder(body);
   // Preflight credentials / canonical origin before creating any record.
   const candidate={tradeNo:tradeNo(),tradeDate:tradeDate(now()),total:input.snapshot.quote.total,payment:input.snapshot.payment,state:'awaiting_stage_payment'};
   stageForm(candidate,config);
   const order=await repo.create({...input,...candidate,merchantId:config.merchantId});
   if(!order||order.merchantId!==config.merchantId||order.total!==candidate.total||order.payment!==candidate.payment)throw Error('stage_unavailable');
   return {order:project(order),form:order.state==='awaiting_stage_payment'?stageForm(order,config):null};
  },
  async status(requestId,accessToken){
   if(typeof requestId!=='string'||!/^[0-9a-f-]{36}$/.test(requestId))throw Error('not_found');
   const order=await repo.status(requestId,accessHash(accessToken));if(!order)throw Error('not_found');return project(order);
  },
  async callback(raw){
   const fields=parseCallback(raw);
   if(!verifyMac(fields,config)||fields.MerchantID!==config.merchantId)throw Error('invalid_callback');
   const order=await repo.byTrade(fields.MerchantTradeNo);
   if(!order||order.merchantId!==config.merchantId)throw Error('invalid_callback');
   const kind=stageNotice(fields,order,config);
   if(kind==='reject')throw Error('invalid_callback');
   if(kind==='simulated'||kind==='not_paid')return '1|OK'; // valid nonpayment, no order transition
   // ACK only after atomic persistence; throws on conflict or storage failure.
   const saved=await repo.recordStagePaid(order.tradeNo,fields.TradeNo,order.total,config.merchantId);
   if(!['recorded','already_recorded'].includes(saved))throw Error('stage_unavailable');
   return '1|OK';
  }
 });
}
function project(o){return {requestId:o.requestId,tradeNo:o.tradeNo,total:o.total,payment:o.payment,state:o.state,mode:'stage',manufacturingReleased:false};}
