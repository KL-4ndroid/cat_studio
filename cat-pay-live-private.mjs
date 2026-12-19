// Server-only recipient/ATM encryption. Separate key from payment credentials.
// AAD binds purpose, order and key version. Never store raw recipient or plain hash.
import {createCipheriv,createDecipheriv,randomBytes,createHmac} from 'node:crypto';
import {canonical} from './cat-gallery-contract.mjs';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const fail=c=>{throw Error(c)};
const dec=(s,n)=>{if(typeof s!=='string'||!/^[A-Za-z0-9_-]+$/.test(s))fail('invalid_envelope');const b=Buffer.from(s,'base64url');if(b.toString('base64url')!==s||n!==undefined&&b.length!==n)fail('invalid_envelope');return b;};
function aad(id,purpose,keyId){if(!UUID.test(id||'')||!['recipient','atm_account'].includes(purpose)||typeof keyId!=='string'||!/^[A-Za-z0-9_-]{1,32}$/.test(keyId))fail('invalid_context');return Buffer.from(canonical(['cat-studio','live-pii',1,id,purpose,keyId]));}
export function sealLivePrivate({id,purpose,keyId,master,value}){
 const context=aad(id,purpose,keyId),key=dec(master,32),iv=randomBytes(12),plain=Buffer.from(canonical(value));
 try{if(plain.length>2400)fail('invalid_private_data');const c=createCipheriv('aes-256-gcm',key,iv);c.setAAD(context);const ciphertext=Buffer.concat([c.update(plain),c.final()]);return {format:1,keyId,iv:iv.toString('base64url'),tag:c.getAuthTag().toString('base64url'),ciphertext:ciphertext.toString('base64url')};}finally{key.fill(0);plain.fill(0);}
}
export function openLivePrivate({id,purpose,masterForKey,envelope}){
 if(!envelope||Object.keys(envelope).length!==5||envelope.format!==1||typeof envelope.ciphertext!=='string'||envelope.ciphertext.length>3500)fail('invalid_envelope');
 const context=aad(id,purpose,envelope.keyId),key=dec(masterForKey(envelope.keyId),32);let plain;
 try{const d=createDecipheriv('aes-256-gcm',key,dec(envelope.iv,12));d.setAAD(context);d.setAuthTag(dec(envelope.tag,16));plain=Buffer.concat([d.update(dec(envelope.ciphertext)),d.final()]);return JSON.parse(plain.toString('utf8'));}catch{fail('private_data_unavailable');}finally{key.fill(0);plain?.fill(0);}
}
export function liveInputMac(secret,id,snapshot,recipient,binding){
 if(!Buffer.isBuffer(secret)||secret.length<32||!UUID.test(id||''))fail('invalid_context');
 return createHmac('sha256',secret).update(canonical(['cat-pay-live-input-v1',id,snapshot,recipient,binding])).digest('hex');
}
