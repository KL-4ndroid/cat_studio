// CFG05-E1: isolated HTTP contract. NOT mounted in api/checkout.js.
// Explicit trusted dependencies; no live provider, environment switch or default fetch.
import {requireAccountOrigin} from './cat-account-auth.mjs';
const fail=c=>{throw Error(c)};
const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
const status={not_found:404,forbidden:403,unauthorized:401,cfg_forbidden:403,invalid_fields:400,invalid_callback:400,evidence_mismatch:400,revision_conflict:409,review_conflict:409,request_conflict:409,closure_conflict:409,expiry_unverified:409,query_limit:429,query_deferred:503,query_unavailable:503,ledger_unavailable:503};
export function makeProductionCandidateHandler({mode,origin,identity,lifecycle,evidence}={}){
 if(mode!=='disposable'||typeof identity!=='function'||!lifecycle||!evidence)fail('candidate_context_required');
 const u=new URL(origin);if(u.protocol!=='https:'||u.origin!==origin)fail('candidate_context_required');
 return async(req,res)=>{
  for(const [k,v] of Object.entries({'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'}))res.setHeader(k,v);
  try{
   if(req.method!=='POST'||!exact(req.query,['action'])||!['candidate-state','candidate-query','candidate-apply','candidate-work','candidate-notice'].includes(req.query.action))fail('not_found');
   if(req.headers?.host!==u.host)fail('forbidden');
   const op=req.query.action,type=String(req.headers?.['content-type']||'').split(';')[0].trim().toLowerCase();
   if(op==='candidate-notice'){
    if(type!=='application/x-www-form-urlencoded'||req.headers.authorization!==undefined||typeof req.body!=='string'||Buffer.byteLength(req.body)>32768)fail('invalid_callback');
    const ack=await evidence.notice(req.body);if(ack!=='1|OK')fail('ledger_unavailable');
    res.setHeader('Content-Type','text/plain; charset=utf-8');return res.status(200).send(ack);
   }
   requireAccountOrigin(req,origin);
   if(type!=='application/json')fail('invalid_fields');
   const auth=req.headers.authorization;if(typeof auth!=='string'||!auth.startsWith('Bearer ')||auth.length>8192)fail('unauthorized');
   const actor=await identity(auth.slice(7));if(actor?.role!=='owner'||!uuid(actor.userId)||!uuid(actor.sessionId))fail('forbidden');
   let b=req.body;if(typeof b==='string'){if(Buffer.byteLength(b)>4096)fail('invalid_fields');try{b=JSON.parse(b)}catch{fail('invalid_fields')}}
   if(!exact(b,op==='candidate-apply'?['id','event']:op==='candidate-work'?['id','expected']:['id'])||Buffer.byteLength(JSON.stringify(b))>4096||!uuid(b.id))fail('invalid_fields');
   if(op==='candidate-state')return res.status(200).json(await lifecycle.state(actor,b.id));
   if(op==='candidate-apply')return res.status(200).json(await lifecycle.apply(actor,b.id,b.event));
   if(op==='candidate-work')return res.status(200).json(await lifecycle.work(actor,b.id,b.expected));
   const current=await lifecycle.state(actor,b.id);
   // Resolve trade number from authorized order, not arbitrary client input.
   await evidence.query(actor,current.tradeNo);
   return res.status(200).json(await lifecycle.state(actor,b.id));
  }catch(e){const code=Object.hasOwn(status,e?.code)?e.code:Object.hasOwn(status,e?.message)?e.message:'ledger_unavailable';return res.status(status[code]).json({error:code});}
 };
}
