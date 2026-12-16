// Candidate HTTP boundary for the isolated stage harness; never mounted in Vercel.
import {BODY_LIMIT} from './cat-pay-stage-contract.mjs';
const codeMap={invalid_fields:400,invalid_quote:400,invalid_render:400,invalid_token:400,invalid_design:400,synthetic_recipient_required:400,invalid_callback:400,design_too_large:413,not_found:404,request_conflict:409};
function error(code,status){return Object.assign(new Error(code),{code,status});}
async function rawBody(req,limit){
 const size=req.headers['content-length'];if(size!==undefined&&(!/^\d+$/.test(size)||Number(size)>limit))throw error('body_too_large',413);
 const chunks=[];let total=0;for await(const chunk of req){const b=Buffer.isBuffer(chunk)?chunk:Buffer.from(chunk);total+=b.length;if(total>limit)throw error('body_too_large',413);chunks.push(b);}
 return Buffer.concat(chunks).toString('utf8');
}
function json(res,status,value){res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(value));}
export function makeStageHttp({service,origin,allowLoopback=false}){
 const parsed=new URL(origin);if(parsed.origin!==origin||(parsed.protocol!=='https:'&&!(allowLoopback===true&&parsed.protocol==='http:'&&parsed.hostname==='127.0.0.1')))throw Error('invalid_origin');
 return async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store, max-age=0');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-Robots-Tag','noindex, nofollow');
  try{
   if(req.method!=='POST')throw error('method_not_allowed',405);
   const url=new URL(req.url,'http://localhost');const op=url.searchParams.get('op');
   if(url.pathname!=='/api/checkout'||url.searchParams.size!==1||!['create','status','callback'].includes(op))throw error('not_found',404);
   const type=String(req.headers['content-type']||'').split(';')[0].trim().toLowerCase();
   if(op==='callback'){
    if(type!=='application/x-www-form-urlencoded')throw error('invalid_callback',400);
    const ack=await service.callback(await rawBody(req,32768));
    if(ack!=='1|OK')throw Error('stage_unavailable');
    res.statusCode=200;res.setHeader('Content-Type','text/plain; charset=utf-8');res.end(ack);return;
   }
   if(req.headers.origin!==origin)throw error('forbidden',403);
   if(type!=='application/json')throw error('invalid_fields',400);
   let body;try{body=JSON.parse(await rawBody(req,op==='create'?BODY_LIMIT:4096));}catch(e){if(e.status)throw e;throw error('invalid_fields',400);}
   if(op==='create')return json(res,200,await service.create(body));
   if(!body||Array.isArray(body)||Object.keys(body).length!==2||!Object.hasOwn(body,'requestId')||!Object.hasOwn(body,'accessToken'))throw error('invalid_fields',400);
   return json(res,200,await service.status(body.requestId,body.accessToken));
  }catch(e){const code=e.code||e.message;const status=e.status||codeMap[code]||503;json(res,status,{error:status===503?'stage_unavailable':code});}
 };
}
