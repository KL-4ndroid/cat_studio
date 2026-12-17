// CFG04 controlled stage-only HTTP adapter. Default-off; no production payment authority.
import {verifiedAccountIdentity,requireAccountOrigin} from './cat-account-auth.mjs';
import {makeOfficialStageQA} from './cat-pay-official-stage-service.mjs';
const fail=code=>{throw Error(code)};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const limits={not_found:404,forbidden:403,unauthorized:401,stage_forbidden:403,stage_not_found:404,stage_invalid:400,stage_context_required:503,stage_mismatch:400,evidence_mismatch:400,invalid_callback:400,invalid_fields:400,stage_conflict:409,stage_limit:429,rate_limited:429,stage_query_deferred:503,body_too_large:413,stage_unavailable:503,account_unavailable:503};
function setup(env){
 if(env.VERCEL_ENV!=='production'||env.CAT_PAY_OFFICIAL_STAGE_ENABLED!=='1')fail('not_found');
 const url=env.SUPABASE_URL?.replace(/\/$/,''),anon=env.SUPABASE_ANON_KEY,service=env.SUPABASE_SERVICE_ROLE_KEY,origin=env.CAT_ACCOUNT_ORIGIN,hashKey=env.CAT_PAY_STAGE_HASH_KEY,hashIV=env.CAT_PAY_STAGE_HASH_IV;
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url||'')||typeof anon!=='string'||!anon||typeof service!=='string'||service.length<32||service===anon||typeof hashKey!=='string'||hashKey.length!==16||typeof hashIV!=='string'||hashIV.length!==16)fail('stage_unavailable');
 let u;try{u=new URL(origin)}catch{fail('stage_unavailable')}
 if(u.protocol!=='https:'||u.origin!==origin||u.username||u.password||u.port)fail('stage_unavailable');
 return {url,anon,service,origin,host:u.host,config:{mode:'stage',merchantId:'3002607',hashKey,hashIV,origin,liveEnabled:false}};
}
async function readRaw(req,max){
 const length=req.headers?.['content-length'];
 if(length!==undefined&&(!/^\d+$/.test(length)||Number(length)>max))fail('body_too_large');
 // Consume raw stream before accessing Vercel's lazy body helper. Never
 // reconstruct a parsed form object (duplicate keys could be discarded).
 if(typeof req[Symbol.asyncIterator]==='function'&&!req.readableEnded){
  let n=0;const chunks=[];
  for await(const chunk of req){const b=Buffer.from(chunk);n+=b.length;if(n>max)fail('body_too_large');chunks.push(b)}
  if(n)return new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));
 }
 const b=req.body;
 if(typeof b!=='string'&&!Buffer.isBuffer(b))fail('invalid_fields');
 const bytes=Buffer.from(b);if(!bytes.length||bytes.length>max)fail(bytes.length?'body_too_large':'invalid_fields');
 return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
}
export function makeStageQueryTransport(fetcher=globalThis.fetch){
 return async req=>{
  if(!['https://payment-stage.ecpay.com.tw/Cashier/QueryTradeInfo/V5','https://payment-stage.ecpay.com.tw/Cashier/QueryPaymentInfo'].includes(req?.url)||!exact(req.fields,['MerchantID','MerchantTradeNo','TimeStamp','CheckMacValue'])||req.fields.MerchantID!=='3002607')fail('stage_invalid');
  let r;try{r=await fetcher(req.url,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','Accept':'text/plain, text/html, application/x-www-form-urlencoded'},body:new URLSearchParams(req.fields).toString(),redirect:'error',cache:'no-store',signal:AbortSignal.timeout(12000)})}catch{fail('stage_unavailable')}
  if(!r.ok||r.redirected||!r.body)fail('stage_unavailable');
  const reader=r.body.getReader(),chunks=[];let n=0;
  try{for(;;){const {done,value}=await reader.read();if(done)break;n+=value.byteLength;if(n>32768){await reader.cancel();fail('stage_unavailable')}chunks.push(Buffer.from(value));}
   return new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks));
  }catch{fail('stage_unavailable')}finally{reader.releaseLock()}
 };
}
export function makeOfficialStageHandler({env=process.env,fetcher=globalThis.fetch}={}){
 return async(req,res)=>{
  for(const [k,v] of Object.entries({'Cache-Control':'private, no-store, max-age=0','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow'}))res.setHeader(k,v);
  try{
   const c=setup(env),op=req.query?.action;
   if(req.method!=='POST'||!exact(req.query,['action'])||!['create','read','query','atm-notice','payment-notice'].includes(op))fail('not_found');
   if(req.headers.host!==c.host)fail('forbidden');
   const type=String(req.headers['content-type']||'').split(';')[0].trim().toLowerCase(),notice=op.endsWith('-notice');
   const call=async(name,payload)=>{
    let r,v;try{r=await fetcher(c.url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:c.service,Authorization:'Bearer '+c.service,'Content-Type':'application/json',Accept:'application/json'},body:JSON.stringify(payload),cache:'no-store',redirect:'error',signal:AbortSignal.timeout(12000)});v=await r.json()}catch{fail('stage_unavailable')}
    if(!r.ok){if(r.status===429)fail('rate_limited');if(['stage_forbidden','stage_not_found','stage_invalid','stage_conflict','stage_limit','stage_mismatch'].includes(v?.message))fail(v.message);fail('stage_unavailable')}
    return v;
   };
   const rpc=(name,payload)=>call('cat_pay_stage_qa_'+name,payload);
   const repo={create:v=>rpc('create',v),read:v=>rpc('read',v),byTrade:v=>rpc('by_trade',v),record:v=>rpc('record',v),reserveQuery:v=>rpc('reserve_query',v)};
   const qa=makeOfficialStageQA({repo,config:c.config,queryTransport:env.CAT_PAY_OFFICIAL_STAGE_QUERY_ENABLED==='1'?makeStageQueryTransport(fetcher):null});
   if(notice){
    if(type!=='application/x-www-form-urlencoded'||req.headers.authorization!==undefined)fail('invalid_fields');
    const ack=await qa.notice(op==='atm-notice'?'atm':'payment',await readRaw(req,32768));
    if(ack!=='1|OK')fail('stage_unavailable');
    res.setHeader('Content-Type','text/plain; charset=utf-8');return res.status(200).send(ack);
   }
   requireAccountOrigin(req,c.origin);
   if(type!=='application/json')fail('invalid_fields');
   const h=req.headers.authorization;if(typeof h!=='string'||!h.startsWith('Bearer '))fail('unauthorized');
   let b=req.body;if(typeof b==='string'){if(Buffer.byteLength(b)>4096)fail('body_too_large');try{b=JSON.parse(b)}catch{fail('invalid_fields')}}
   if(!b||typeof b!=='object'||Array.isArray(b)||Buffer.byteLength(JSON.stringify(b))>4096)fail('invalid_fields');
   if(!exact(b,op==='create'?['requestId','payment']:op==='read'?['id']:['id','kind']))fail('invalid_fields');
   const v=await verifiedAccountIdentity({url:c.url,anon:c.anon,accessToken:h.slice(7),fetcher,checkSession:({userId,sessionId})=>call('cat_account_session_active',{p_actor:userId,p_session:sessionId})});
   // Every DB mutation/read independently rechecks active allowlisted owner.
   const actor={...v,role:'owner'};
   const result=op==='create'?await qa.create(actor,b):op==='read'?await qa.read(actor,b.id):await qa.query(actor,b.id,b.kind);
   return res.status(200).json(result);
  }catch(e){
   const code=Object.hasOwn(limits,e?.code)?e.code:Object.hasOwn(limits,e?.message)?e.message:'stage_unavailable';
   // Never include raw body, upstream response, credentials or provider payload.
   return res.status(limits[code]).json({error:code});
  }
 };
}
