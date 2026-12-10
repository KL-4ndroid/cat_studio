// ACC-04 private collection API contract; reuses strict Gallery V4 validation,
// never accepts public identifiers or management credentials as ownership proof.
import {validateDesign,canonical,sha256,LIMITS} from './cat-gallery-contract.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const fail=(status,code)=>{throw Object.assign(new Error(code),{status,code})};
const validId=v=>typeof v==='string'&&UUID.test(v);
const seq=v=>Number.isInteger(v)&&v>0&&v<=2147483647;
function name(v){
 if(typeof v!=='string'||v.length>40||!v.trim()||/[\u0000-\u001f\u007f]/.test(v))fail(400,'invalid_submission');
 return v.trim();
}
function render(v){
 if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==3||v.renderer!=='catlab-2d-v1'||!['natural','flat'].includes(v.pigment)||typeof v.pearls!=='boolean')fail(400,'invalid_submission');
 return {renderer:v.renderer,pigment:v.pigment,pearls:v.pearls};
}
function design(v){
 let d;try{d=validateDesign(v)}catch(e){fail(e.code==='design_too_large'?413:400,e.code==='design_too_large'?'design_too_large':'invalid_submission')}
 if(d.bytes>LIMITS.inlineBytes)fail(413,'design_too_large');
 return d;
}
export const PRIVATE_BODY_LIMIT=LIMITS.inlineBytes+8192;
export function privateWrite(action,b){
 const operation={'save-private':'save','import-one':'import','update-private':'update'}[action];
 if(!operation||!validId(b.requestId))fail(400,'invalid_fields');
 if(operation==='update'&&(!validId(b.itemId)||!seq(b.expected)||b.expected===2147483647))fail(400,'invalid_fields');
 const d=design(b.design),p={p_request:b.requestId,p_operation:operation,p_item:operation==='update'?b.itemId:null,
 p_expected:operation==='update'?b.expected:null,p_name:name(b.name),p_design:d.snapshot,p_design_hash:d.hash,p_render:render(b.render)};
 const input={operation,item:p.p_item,expected:p.p_expected,name:p.p_name,designHash:d.hash,render:p.p_render};
 return {...p,p_input_hash:sha256(canonical(input))};
}
const time=v=>typeof v==='string'&&v.length<=40&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(v)&&Number.isFinite(Date.parse(v));
function projectSummary(v){
 if(!validId(v?.itemId)||!seq(v.seq)||v.status!=='private'||!time(v.createdAt)||!time(v.updatedAt))fail(503,'account_unavailable');
 return {itemId:v.itemId,name:name(v.name),seq:v.seq,status:'private',createdAt:v.createdAt,updatedAt:v.updatedAt};
}
export function privateCursor(v){
 if(v===null)return {p_before:null,p_before_id:null};
 if(!v||Object.keys(v).length!==2||!time(v.createdAt)||!validId(v.itemId))fail(400,'invalid_fields');
 return {p_before:v.createdAt,p_before_id:v.itemId};
}
export function privateListReceipt(v){
 if(!Array.isArray(v?.items)||v.items.length>12||typeof v.hasMore!=='boolean'||(v.hasMore&&v.items.length!==12))fail(503,'account_unavailable');
 const items=v.items.map(projectSummary),last=items.at(-1);
 return {items,nextCursor:v.hasMore?{createdAt:last.createdAt,itemId:last.itemId}:null};
}
export function privateDetailReceipt(v,itemId){
 const summary=projectSummary(v);
 if(summary.itemId!==itemId)fail(503,'account_unavailable');
 let d,r;try{d=design(v.design);r=render(v.render)}catch{fail(503,'account_unavailable')}
 if(d.hash!==v.designHash)fail(503,'account_unavailable');
 return {...summary,design:d.snapshot,designHash:d.hash,render:r};
}
export function privateWriteReceipt(v,itemId=null){
 if(!validId(v?.itemId)||!seq(v.seq)||!['saved','already_saved'].includes(v.status)||(itemId!==null&&v.itemId!==itemId))fail(503,'account_unavailable');
 return {itemId:v.itemId,seq:v.seq,status:v.status};
}
export function privateId(v){if(!validId(v))fail(400,'invalid_fields');return v;}
