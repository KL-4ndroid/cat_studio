// CFG05-E2 isolated customer HTTP. Only trusted identity adapter selects role.
// Never downgrade a failed member identity to guest; not mounted on live checkout.
import {requireAccountOrigin} from './cat-account-auth.mjs';
const fail=c=>{throw Error(c)};
const status={not_found:404,forbidden:403,unauthorized:401,invalid_fields:400,invalid_quote:400,invalid_design:400,invalid_spec:400,invalid_credential:400,synthetic_recipient_required:400,production_review_required:409,policy_unavailable:409,palette_mismatch:409,request_conflict:409,order_limit:429,body_too_large:413};
export function makeProductionCandidateCustomerHandler({mode,origin,memberIdentity,customer}={}){
 if(mode!=='disposable'||typeof memberIdentity!=='function'||!customer)fail('candidate_context_required');
 const u=new URL(origin);if(u.protocol!=='https:'||u.origin!==origin)fail('candidate_context_required');
 return async(req,res)=>{
  for(const [k,v] of Object.entries({'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'}))res.setHeader(k,v);
  try{
   const op=req.query?.action;
   if(req.method!=='POST'||Object.keys(req.query||{}).length!==1||!['candidate-member-session','candidate-member-list','candidate-member-claim','candidate-member-quote','candidate-member-create','candidate-member-detail','candidate-guest-quote','candidate-guest-create','candidate-guest-detail'].includes(op))fail('not_found');
   if(req.headers?.host!==u.host)fail('forbidden');requireAccountOrigin(req,origin);
   if(req.headers.authorization!==undefined||String(req.headers['content-type']||'').split(';')[0].trim().toLowerCase()!=='application/json')fail('invalid_fields');
   const member=op.startsWith('candidate-member-'),actor=member?await memberIdentity(req):{role:'guest'};
   if(actor?.role!==(member?'member':'guest'))fail('forbidden');
   const action=op.split('-').at(-1),max=action==='create'?958192:4096;
   let b=req.body;if(typeof b==='string'){if(Buffer.byteLength(b)>max)fail('body_too_large');try{b=JSON.parse(b)}catch{fail('invalid_fields')}}
   if(!b||typeof b!=='object'||Array.isArray(b)||Buffer.byteLength(JSON.stringify(b))>max)fail('invalid_fields');
   if(action==='session'){
    if(Object.keys(b).length!==0)fail('invalid_fields');
    return res.status(200).json(customer.session(actor));
   }
   if(member)customer.verifyBinding(actor,req.headers['x-cat-candidate-binding']);
   return res.status(200).json(await customer[action](actor,b));
  }catch(e){const code=Object.hasOwn(status,e?.code)?e.code:Object.hasOwn(status,e?.message)?e.message:'ledger_unavailable';return res.status(status[code]||503).json({error:code});}
 };
}
