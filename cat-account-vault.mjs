// Private vault credential contract: independent of gallery code, no plaintext in RPC.
import {createHmac} from 'node:crypto';
import {privateWrite,privateId} from './cat-account-private.mjs';
const fail=(status,code)=>{throw Object.assign(Error(code),{status,code});};
export function vaultProof(code,secret){
 if(typeof secret!=='string'||! /^[a-f0-9]{64}$/.test(secret))fail(503,'account_unavailable');
 if(typeof code!=='string')fail(404,'not_found');
 const m=code.trim().match(/^CAT1\.([a-f0-9-]{36})\.([A-Za-z0-9_-]{43})$/);
 if(!m)fail(404,'not_found');
 let id;try{id=privateId(m[1]);}catch{fail(404,'not_found');}
 const token=Buffer.from(m[2],'base64url');if(token.length!==32||token.toString('base64url')!==m[2])fail(404,'not_found');
 return {id,proof:createHmac('sha256',Buffer.from(secret,'hex')).update('cat-private-vault-v1\0'+id+'\0'+m[2]).digest('hex')};
}
export function vaultSnapshot(id,b){
 const p=privateWrite('import-one',{...b,requestId:id});
 return {p_name:p.p_name,p_design:p.p_design,p_design_hash:p.p_design_hash,p_render:p.p_render,p_input_hash:p.p_input_hash};
}
export function vaultReceipt(action,v,id){
 if(action==='vault-claim'){
  if(!['claimed','already_joined'].includes(v?.status))fail(503,'account_unavailable');
  try{privateId(v.itemId);}catch{fail(503,'account_unavailable');}
  return {itemId:v.itemId,status:v.status};
 }
 if(v?.id!==id)fail(503,'account_unavailable');
 if(action==='vault-revoke'){if(v.status!=='revoked')fail(503,'account_unavailable');return {id,status:v.status};}
 if(typeof v.expiresAt!=='string'||!Number.isFinite(Date.parse(v.expiresAt)))fail(503,'account_unavailable');
 if(action==='vault-create'){if(v.status!=='saved')fail(503,'account_unavailable');return {id,status:'saved',expiresAt:v.expiresAt};}
 try{const p=vaultSnapshot(id,{name:v.name,design:v.design,render:v.render});if(p.p_design_hash!==v.designHash)throw Error('hash');return {id,name:p.p_name,design:p.p_design,render:p.p_render,expiresAt:v.expiresAt};}catch{fail(503,'account_unavailable');}
}
