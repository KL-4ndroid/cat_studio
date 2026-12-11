// ACC-04/06 member BFF contract. Server only. Reuse Gallery raster sanitation
// and immutable private storage adapters, not guest credentials or owner routes.
import {createHmac} from 'node:crypto';
import {isIP} from 'node:net';
import {validateSubmission,validateDesign,LIMITS} from './cat-gallery-contract.mjs';
import {privateCursor,privateId} from './cat-account-private.mjs';
const HASH=/^[a-f0-9]{64}$/;
const fail=(code)=>{throw Object.assign(Error(code),{code});};
export const MEMBER_ACTIONS=['list-account','manage-member','snapshot-member','submit-member','image-member','revise-story-member','withdraw-member'];
const retained=['status','session-mode','login','refresh','recover','callback','reset','recovery-status','list-private','detail-private','list-account','manage-member','snapshot-member','withdraw-member'];
export const memberReadOnly=action=>retained.includes(action);
export const memberIntake=env=>env.CAT_ACCOUNT_ENABLED==='1'&&env.GALLERY_MANUAL_REVIEW_ENABLED==='1'&&env.GALLERY_SUBMISSIONS_ENABLED==='1'&&env.GALLERY_MANAGEMENT_ENABLED==='1'&&HASH.test(env.GALLERY_MANAGEMENT_SECRET||'');
function seq(v){if(!Number.isInteger(v)||v<1||v>=2147483647)fail('invalid_fields');return v;}
function validated(v){let s;try{s=validateSubmission(v)}catch(e){fail(e.code==='design_too_large'?'design_too_large':'invalid_submission')}
 if(s.designBytes>LIMITS.inlineBytes)fail('design_too_large');
 if(s.content.consent.remix!==false)fail('invalid_submission');return s;}
function rate(c,req,scope){
 if(!HASH.test(c.secret||''))fail('account_unavailable');
 const h=req.headers?.['x-vercel-forwarded-for'],ip=typeof h==='string'?h.split(',')[0].trim():'';
 return createHmac('sha256',Buffer.from(c.secret,'hex')).update(scope+'\0'+(isIP(ip)?ip:'unknown')).digest('hex');
}
function receipt(v,pid){if(v?.publicId!==pid||!Number.isInteger(v.seq)||v.seq<1)fail('account_unavailable');return {publicId:pid,seq:v.seq};}
function listProjection(v){
 if(!Array.isArray(v?.items)||v.items.length>12||typeof v.hasMore!=='boolean'||v.hasMore&&v.items.length!==12)fail('account_unavailable');
 const items=v.items.map(x=>{
  const itemId=privateId(x.itemId),publicId=x.publicId===null?null:privateId(x.publicId);
  privateCursor({createdAt:x.createdAt,itemId});privateCursor({createdAt:x.updatedAt,itemId});
  if(typeof x.name!=='string'||!x.name.trim()||x.name.length>80||!Number.isInteger(x.seq)||x.seq<1||!['private','submitted','approved','rejected','published','hidden','withdrawn'].includes(x.status)||(x.status==='private')!==(publicId===null))fail('account_unavailable');
  const latest=publicId===null?null:seq(x.latest),published=x.published===null?null:seq(x.published);
  return {itemId,publicId,name:x.name,seq:x.seq,createdAt:x.createdAt,updatedAt:x.updatedAt,status:x.status,latest,published};
 });
 const last=items.at(-1);return {items,nextCursor:v.hasMore?{createdAt:last.createdAt,itemId:last.itemId}:null};
}
export async function memberAction({action,req,c,env,actor,fields,rpc}){
 const auth={p_actor:actor.userId,p_session:actor.sessionId};
 if(action==='list-account'){const b=fields(req,['cursor']);return listProjection(await rpc('list',{...auth,...privateCursor(b.cursor)}));}
 if(action==='manage-member'){
  const b=fields(req,['publicId']),pid=privateId(b.publicId),v=await rpc('manage_read',{...auth,p_id:pid});
  const r=receipt(v,pid);
  if(!['private','published','hidden','withdrawn'].includes(v.visibility)||!['submitted','approve','reject'].includes(v.review)||typeof v.title!=='string'||typeof v.author!=='string'||typeof v.story!=='string')fail('account_unavailable');
  return {...r,latest:seq(v.latest),published:v.published===null?null:seq(v.published),visibility:v.visibility,review:v.review,title:v.title,author:v.author,story:v.story,mediaReady:v.mediaReady===true,consent:{version:v.consent?.version,public:v.consent?.public===true,remix:v.consent?.remix===true}};
 }
 if(action==='snapshot-member'){
  const b=fields(req,['publicId','expected']),pid=privateId(b.publicId),expected=seq(b.expected);
  // Existing metadata RPC does owner+session and CAS inside the transaction.
  // A fresh server request id is only a read selector, not a write.
  const {randomUUID}=await import('node:crypto');
  const base=await rpc('metadata_input',{...auth,p_id:pid,p_expected:expected,p_request:randomUUID()});
  let d;try{d=validateDesign(base.design)}catch{fail('unverified_design')}
  if(d.hash!==base.designHash||base.render?.renderer!=='catlab-2d-v1'||!['natural','flat'].includes(base.render.pigment)||typeof base.render.pearls!=='boolean')fail('unverified_design');
  return {publicId:pid,seq:expected,design:d.snapshot,render:{renderer:base.render.renderer,pigment:base.render.pigment,pearls:base.render.pearls}};
 }
 if(action==='withdraw-member'){
  const b=fields(req,['publicId','expected']),pid=privateId(b.publicId);
  return receipt(await rpc('withdraw',{...auth,p_id:pid,p_expected:seq(b.expected)}),pid);
 }
 if(!memberIntake(env))fail('account_unavailable');
 if(action==='submit-member'){
  const b=fields(req,['itemId','expected','submission'],LIMITS.inlineBytes);
  if((b.itemId===null)!==(b.expected===null))fail('invalid_fields');
  const s=validated(b.submission),v=await rpc('submit_member',{...auth,p_request:s.requestId,p_item:b.itemId===null?null:privateId(b.itemId),p_expected:b.expected===null?null:seq(b.expected),p_content:s.content,p_content_hash:s.contentHash,p_design_hash:s.content.designHash,p_bucket:rate(c,req,'gallery-rate-v1')});
  const itemId=privateId(v?.itemId),pid=privateId(v?.publicId);
  if((b.itemId!==null&&b.itemId!==itemId)||v.revision!==1||!['submitted','already_submitted'].includes(v.status))fail('account_unavailable');
  return {...receipt(v,pid),itemId,revision:1,latest:seq(v.latest),status:v.status};
 }
 if(action==='image-member'){
  const b=fields(req,['publicId','expected','revision','mime','data'],LIMITS.inlineBytes);
  const pid=privateId(b.publicId),args={...auth,p_id:pid,p_expected:seq(b.expected),p_revision:seq(b.revision)};
  const gate=await rpc('manual_upload_gate',{...args,p_bucket:rate(c,req,'gallery-manual-media-v1')});
  if(gate?.allowed!==true)fail('forbidden');
  const {sanitizeManualImage}=await import('./cat-gallery-manual-media.mjs');
  const {putManual,readManual}=await import('./cat-gallery-api.mjs');
  const {bytes,hash}=await sanitizeManualImage(b.data,b.mime),key=pid+'/'+hash+'.webp';
  const reservation=await rpc('manual_reserve',{...args,p_media_hash:hash});
  if(reservation?.key!==key||reservation.hash!==hash||typeof reservation.stored!=='boolean')fail('unverified_design');
  if(!reservation.stored)await putManual(c,key,bytes);
  const actual=await readManual(c,pid,{key,mediaHash:hash});
  if(!actual.equals(bytes))fail('unverified_design');
  const done=await rpc('manual_stored',{...args,p_media_hash:hash});
  if(done?.state!=='ready'||done.hash!==hash)fail('unverified_design');
  return {state:'ready',hash};
 }
 if(action==='revise-story-member'){
  const b=fields(req,['publicId','expected','requestId','title','author','story','consent']);
  const pid=privateId(b.publicId),requestId=privateId(b.requestId),args={...auth,p_id:pid,p_expected:seq(b.expected),p_request:requestId};
  const base=await rpc('metadata_input',args),s=validated({requestId,design:base.design,render:base.render,title:b.title,author:b.author,story:b.story,consent:b.consent});
  if(s.content.designHash!==base.designHash)fail('unverified_design');
  const m=await rpc('manual_metadata_media',args);
  const {readManual}=await import('./cat-gallery-api.mjs');await readManual(c,pid,m);
  const v=await rpc('manual_revise_story',{...args,p_content:s.content,p_content_hash:s.contentHash,p_design_hash:s.content.designHash,p_media_hash:m.mediaHash});
  return {...receipt(v,pid),revision:seq(v.revision)};
 }
 fail('not_found');
}
