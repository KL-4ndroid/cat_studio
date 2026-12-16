// Local-only rehearsal HTTP boundary. No ECPay endpoint, no hosted route.
import {BODY_LIMIT} from './cat-pay-stage-contract.mjs';
const errors={invalid_fields:400,invalid_token:400,invalid_cursor:400,invalid_design:400,invalid_quote:400,invalid_render:400,synthetic_recipient_required:400,invalid_amount:400,invalid_reference:400,design_too_large:413,body_too_large:413,forbidden:403,not_found:404,request_conflict:409,event_conflict:409,stale_revision:409,invalid_transition:409,provider_reference_conflict:409,event_limit:409,rate_limited:429,method_not_allowed:405};
const fail=code=>{throw Error(code)};
function exact(o,keys){if(!o||Array.isArray(o)||typeof o!=='object'||Object.keys(o).length!==keys.length||keys.some(k=>!Object.hasOwn(o,k)))fail('invalid_fields');}
function send(res,status,value){res.statusCode=status;res.setHeader('Content-Type','application/json; charset=utf-8');res.end(JSON.stringify(value));}
async function body(req,limit){
 const type=String(req.headers['content-type']||'').split(';')[0].trim().toLowerCase();
 if(type!=='application/json')fail('invalid_fields');
 const size=req.headers['content-length'];if(size!==undefined&&(!/^\d+$/.test(size)||Number(size)>limit))fail('body_too_large');
 const parts=[];let count=0;
 for await(const part of req){const bytes=Buffer.isBuffer(part)?part:Buffer.from(part);count+=bytes.length;if(count>limit)fail('body_too_large');parts.push(bytes);}
 let v;try{v=JSON.parse(Buffer.concat(parts).toString('utf8'));}catch{fail('invalid_fields');}return v;
}
function bearer(req,optional=false){
 const value=req.headers.authorization;
 if(value===undefined&&optional)return null;
 if(typeof value!=='string'||!/^Bearer [A-Za-z0-9_-]{43}$/.test(value))fail('not_found');
 return value.slice(7);
}
export function makeRehearsalHttp({service,origin,now=Date.now}){
 const u=new URL(origin);
 if(u.protocol!=='http:'||u.hostname!=='127.0.0.1'||u.origin!==origin||!u.port)fail('local_rehearsal_only');
 let start=now(),count=0; // loopback harness only; distributed limiter is a later hosted gate.
 return async(req,res)=>{
  res.setHeader('Cache-Control','private, no-store, max-age=0');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','no-referrer');res.setHeader('X-Robots-Tag','noindex, nofollow');
  try{
   if(req.method!=='POST')fail('method_not_allowed');
   const path=new URL(req.url,origin),op=path.searchParams.get('op');
   if(path.pathname!=='/api/pay-rehearsal'||path.searchParams.size!==1||!['create','detail','list','apply'].includes(op))fail('not_found');
   if(req.headers.origin!==origin||req.headers['sec-fetch-site']==='cross-site'||req.headers.host!==u.host)fail('forbidden');
   if(now()-start>=60000){start=now();count=0;}if(++count>180)fail('rate_limited');
   const token=bearer(req,op==='create'),b=await body(req,op==='create'?BODY_LIMIT:8192);
   if(op==='create')return send(res,200,await service.create(b,token));
   if(op==='detail'){exact(b,['id']);return send(res,200,await service.detail(b.id,token));}
   if(op==='list'){exact(b,['cursor']);return send(res,200,await service.list(token,b.cursor));}
   exact(b,['id','event']);return send(res,200,await service.apply(b.id,token,b.event));
  }catch(e){const code=String(e?.code||e?.message||''),status=errors[code]||503;return send(res,status,{error:status===503?'rehearsal_unavailable':code});}
 };
}
