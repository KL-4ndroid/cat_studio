// Keyless provider adapter contract. A real network adapter is deliberately not enabled.
import {createHash} from 'node:crypto';
const fail=code=>{throw Error(code)};
const ID=/^[A-Za-z0-9-]{4,80}$/;
const amt=x=>Number.isSafeInteger(x)&&x>0;
const ref=(kind,id)=>'SIM-'+kind+'-'+createHash('sha256').update(id).digest('hex').slice(0,24).toUpperCase();
export function syntheticProvider({mode,ledger}){
 if(mode!=='rehearsal'||!ledger||typeof ledger.read!=='function'||typeof ledger.record!=='function')fail('rehearsal_only');
 function order(o){if(o?.mode!=='rehearsal'||o.manufacturingReleased!==false||!ID.test(o.id||'')||!amt(o.total)||!['Credit','ATM'].includes(o.payment))fail('invalid_order');}
 return Object.freeze({
  mode:'rehearsal',
  async create(o,requestId){order(o);if(!ID.test(requestId||''))fail('invalid_request');return ledger.record({kind:'intent',requestId,orderId:o.id,total:o.total,payment:o.payment,reference:ref('TRADE',o.id),mode:'rehearsal'});},
  async query(o){order(o);const v=await ledger.read(o.id);if(!v||v.mode!=='rehearsal'||v.orderId!==o.id||v.total!==o.total)fail('provider_mismatch');return v;},
  async refund(o,{requestId,amount,reference}){order(o);if(!ID.test(requestId||'')||!amt(amount)||amount!==o.total||reference!==ref('TRADE',o.id))fail('invalid_refund');const v=await ledger.read(o.id);if(v?.mode!=='rehearsal'||v.orderId!==o.id||v.total!==o.total||v.reference!==reference||!['paid','refund_requested','refunded'].includes(v.state))fail('not_paid');return ledger.record({kind:'refund_intent',requestId,orderId:o.id,total:o.total,amount,reference,refundReference:ref('REFUND',requestId),mode:'rehearsal'});}
 });
}
export function selectPaymentAdapter({mode,ledger}){
 if(mode==='rehearsal')return syntheticProvider({mode,ledger});
 // Stage hosted and production adapters require a later explicit activation batch.
 fail('external_provider_deferred');
}
