// Keyless simulation ONLY. No provider calls, real orders, authentication or production authority.
const fail=code=>{throw Error(code)};
const money=n=>Number.isSafeInteger(n)&&n>=0;
const roles={atm_issue:'provider',paid:'provider',failed:'provider',expire:'provider',refund_confirm:'provider',reconcile:'owner',cancel:'customer',refund_request:'customer',refund_approve:'owner',review:'owner',start:'owner',quality:'owner',ship:'owner'};
export function newMockOrder({id,quantity=1,delivery='home',payment='Credit',hardware='clip',pearls=true,at}){
 if(!/^SIM-[A-Z0-9-]{4,60}$/.test(id)||!Number.isInteger(quantity)||quantity<1||quantity>5||!['home','manual'].includes(delivery)||!['Credit','ATM'].includes(payment)||!['clip','pin'].includes(hardware)||typeof pearls!=='boolean'||!Number.isFinite(Date.parse(at)))fail('invalid_order');
 return {mode:'mock',id,revision:0,createdAt:at,quantity,delivery,payment,hardware,pearls,total:quantity*800+(delivery==='home'?80:0),paymentState:'pending',fulfillment:'unreviewed',refundState:'none',refundAmount:0,received:0,refunded:0,reconcileState:'unverified',atm:null,history:[],manufacturingReleased:false};
}
export function transitionMock(order,event,role){
 if(order?.mode!=='mock'||order.manufacturingReleased!==false)fail('mock_only');
 if(!event||roles[event.type]!==role||typeof event.id!=='string'||!event.id||event.id.length>80||!Number.isFinite(Date.parse(event.at)))fail('forbidden');
 const prior=order.history.find(e=>e.id===event.id);
 const signature=JSON.stringify([event.type,event.amount??null,event.reference??null,event.at,role]);
 if(prior){if(prior.signature!==signature)fail('event_conflict');return order;}
 if(event.expected!==order.revision)fail('stale_revision');
 const o=structuredClone(order);
 const unpaid=o.paymentState==='pending'||o.paymentState==='failed';
 const noRefund=o.refundState==='none';
 const ready=o.paymentState==='paid'&&o.reconcileState==='matched'&&noRefund;
 switch(event.type){
 case 'atm_issue':
  if(o.payment!=='ATM'||o.paymentState!=='pending'||o.atm)fail('invalid_transition');
  o.atm={reference:'SIM-ATM-'+o.id.slice(4),expiresAt:new Date(Date.parse(event.at)+3*86400000).toISOString(),transferable:false};break;
 case 'paid':
  if(!money(event.amount)||event.amount!==o.total||!['pending','failed','cancelled','expired'].includes(o.paymentState)||o.received!==0||typeof event.reference!=='string'||!/^SIM-[A-Z0-9-]{4,80}$/.test(event.reference))fail('invalid_transition');
  if(o.payment==='ATM'&&!o.atm)fail('invalid_transition');
  o.received=event.amount;o.providerReference=event.reference;o.reconcileState='unverified';
  if(['cancelled','expired'].includes(o.paymentState)){o.paymentState='late_paid';o.fulfillment='held';}else{o.paymentState='paid';}break;
 case 'failed':if(o.payment!=='Credit'||o.paymentState!=='pending')fail('invalid_transition');o.paymentState='failed';break;
 case 'expire':if(o.paymentState!=='pending'||!o.atm||Date.parse(event.at)<Date.parse(o.atm.expiresAt))fail('invalid_transition');o.paymentState='expired';break;
 case 'cancel':if(!unpaid||o.received!==0)fail('invalid_transition');o.paymentState='cancelled';break;
 case 'reconcile':
  if(!['paid','late_paid','refunded'].includes(o.paymentState)||!money(event.amount))fail('invalid_transition');
  o.reconcileState=event.amount===o.received&&event.reference===o.providerReference?'matched':'mismatch';break;
 case 'refund_request':
  if(!['paid','late_paid'].includes(o.paymentState)||!noRefund||o.fulfillment==='shipped'||event.amount!==o.received-o.refunded||event.amount<=0)fail('invalid_transition');
  o.refundState='requested';o.refundAmount=event.amount;break;
 case 'refund_approve':if(o.refundState!=='requested'||o.reconcileState!=='matched')fail('invalid_transition');o.refundState='approved';break;
 case 'refund_confirm':
  if(o.refundState!=='approved'||event.amount!==o.refundAmount||o.refunded+event.amount>o.received)fail('invalid_transition');
  o.refunded+=event.amount;o.paymentState='refunded';o.refundState='completed';o.fulfillment='held';break;
 case 'review':if(!ready||o.fulfillment!=='unreviewed')fail('invalid_transition');o.fulfillment='reviewed';break;
 case 'start':if(!ready||o.fulfillment!=='reviewed')fail('invalid_transition');o.fulfillment='making';break;
 case 'quality':if(!ready||o.fulfillment!=='making')fail('invalid_transition');o.fulfillment='checked';break;
 case 'ship':if(!ready||o.fulfillment!=='checked')fail('invalid_transition');o.fulfillment='shipped';break;
 default:fail('invalid_transition');
 }
 o.revision++;o.history.push({id:event.id,type:event.type,at:event.at,role,signature});
 if(o.refunded>o.received||o.received>o.total||o.manufacturingReleased!==false)fail('invariant');
 return o;
}
export function mockTotals(orders){return orders.reduce((a,o)=>{if(o.mode!=='mock')fail('mock_only');a.orders++;a.received+=o.received;a.refunded+=o.refunded;a.net+=o.received-o.refunded;if(o.reconcileState==='mismatch'||o.paymentState==='late_paid')a.exceptions++;return a;},{orders:0,received:0,refunded:0,net:0,exceptions:0});}
