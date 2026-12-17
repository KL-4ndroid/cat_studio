// PAY-CFG candidate: server-only envelope and policy contract.
// No live API, credential persistence, remote calls, or transaction activation.
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
const fail=code=>{throw Error(code)};
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const exact=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>own(o,k));
const modeOk=m=>m==='stage'||m==='production';
const versionOk=v=>Number.isSafeInteger(v)&&v>=1&&v<=2147483647;
const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const keyIdOk=v=>typeof v==='string'&&/^[A-Za-z0-9_-]{1,32}$/.test(v);
const decode=(s,n)=>{if(typeof s!=='string'||!/^[A-Za-z0-9_-]+$/.test(s))fail('invalid_envelope');const b=Buffer.from(s,'base64url');if(b.toString('base64url')!==s||(n!==undefined&&b.length!==n))fail('invalid_envelope');return b;};
export function validatePaymentCredentials(value){
 if(!exact(value,['merchantId','hashKey','hashIV'])||typeof value.merchantId!=='string'||!/^\d{1,10}$/.test(value.merchantId)||typeof value.hashKey!=='string'||typeof value.hashIV!=='string'||!(/^[\x21-\x7e]{16}$/).test(value.hashKey)||!(/^[\x21-\x7e]{16}$/).test(value.hashIV))fail('invalid_credentials');
 return {merchantId:value.merchantId,hashKey:value.hashKey,hashIV:value.hashIV};
}
function masterKey(value){try{return decode(value,32)}catch{fail('encryption_unavailable')}}
function aad(mode,version,keyId){
 if(!modeOk(mode)||!versionOk(version)||!keyIdOk(keyId))fail('invalid_context');
 return Buffer.from(JSON.stringify(['cat-studio','pay-cfg',1,mode,version,keyId]),'utf8');
}
export function sealPaymentCredentials({mode,version,keyId,master,credentials}){
 const clean=validatePaymentCredentials(credentials),context=aad(mode,version,keyId),key=masterKey(master),iv=randomBytes(12);
 const plaintext=Buffer.from(JSON.stringify(clean),'utf8');
 try{
  const cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(context);
  const ciphertext=Buffer.concat([cipher.update(plaintext),cipher.final()]);
  return {format:1,keyId,iv:iv.toString('base64url'),tag:cipher.getAuthTag().toString('base64url'),ciphertext:ciphertext.toString('base64url')};
 }finally{plaintext.fill(0);key.fill(0)}
}
export function openPaymentCredentials({mode,version,keyId,master,envelope}){
 if(!exact(envelope,['format','keyId','iv','tag','ciphertext'])||envelope.format!==1||envelope.keyId!==keyId||typeof envelope.ciphertext!=='string'||envelope.ciphertext.length>512)fail('invalid_envelope');
 const context=aad(mode,version,keyId),key=masterKey(master);let plaintext;
 try{
  const iv=decode(envelope.iv,12),tag=decode(envelope.tag,16),ciphertext=decode(envelope.ciphertext);
  const decipher=createDecipheriv('aes-256-gcm',key,iv);decipher.setAAD(context);decipher.setAuthTag(tag);
  plaintext=Buffer.concat([decipher.update(ciphertext),decipher.final()]);
  return validatePaymentCredentials(JSON.parse(plaintext.toString('utf8')));
 }catch{fail('credential_verification_failed')}finally{key.fill(0);plaintext?.fill(0)}
}
// Strict versioned business-policy DRAFT. These bounds are technical guardrails,
// not commercial approval. Prices and shipping are integer TWD.
export function validatePaymentPolicy(value){
 const keys=['unitPrice','homeShipping','freeShippingThreshold','maxQuantity','leadDaysMin','leadDaysMax','atmExpiryDays','paymentMethods'];
 if(!exact(value,keys)||!integer(value.unitPrice,1,100000)||!integer(value.homeShipping,0,10000)||!(value.freeShippingThreshold===null||integer(value.freeShippingThreshold,1,1000000))||!integer(value.maxQuantity,1,100)||!integer(value.leadDaysMin,1,365)||!integer(value.leadDaysMax,value.leadDaysMin,365)||!integer(value.atmExpiryDays,1,60)||!Array.isArray(value.paymentMethods)||value.paymentMethods.length<1||value.paymentMethods.length>2||new Set(value.paymentMethods).size!==value.paymentMethods.length||!value.paymentMethods.every(m=>m==='Credit'||m==='ATM'))fail('invalid_policy');
 return Object.freeze({...value,paymentMethods:Object.freeze(['Credit','ATM'].filter(m=>value.paymentMethods.includes(m)))});
}
// Public-facing admin projection must never include the envelope or credentials.
export function paymentConfigurationStatus({mode,version=0,configured=false,policyVersion=0}={}){
 if(!modeOk(mode)||!(version===0||versionOk(version))||!(policyVersion===0||versionOk(policyVersion))||typeof configured!=='boolean'||configured!==(version>0))fail('invalid_context');
 return Object.freeze({mode,version,configured,policyVersion,verification:'not_verified',productionAvailable:false,acceptNewPayments:false,manufacturingReleased:false});
}
