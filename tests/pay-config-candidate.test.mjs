import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {sealPaymentCredentials,openPaymentCredentials,validatePaymentCredentials,validatePaymentPolicy,paymentConfigurationStatus} from '../cat-pay-config-candidate.mjs';
const master=randomBytes(32).toString('base64url');
const credentials={merchantId:'9000000001',hashKey:'SyntheticKey0001',hashIV:'SyntheticIV00001'};
const context={mode:'stage',version:1,keyId:'v1',master};
const policy={unitPrice:800,homeShipping:80,freeShippingThreshold:null,maxQuantity:5,leadDaysMin:7,leadDaysMax:14,atmExpiryDays:3,paymentMethods:['ATM','Credit']};
test('PAY-CFG envelope is randomized, authenticates mode/version/key and contains no credentials',()=>{
 const envelope=sealPaymentCredentials({...context,credentials}),other=sealPaymentCredentials({...context,credentials});
 assert.notEqual(envelope.iv,other.iv);assert.notEqual(envelope.ciphertext,other.ciphertext);
 for(const value of Object.values(credentials))assert(!JSON.stringify(envelope).includes(value));
 assert.deepEqual(openPaymentCredentials({...context,envelope}),credentials);
 for(const changed of [{mode:'production'},{version:2},{keyId:'v2'},{master:randomBytes(32).toString('base64url')}])assert.throws(()=>openPaymentCredentials({...context,...changed,envelope}));
 for(const field of ['iv','tag','ciphertext']){const v=envelope[field];assert.throws(()=>openPaymentCredentials({...context,envelope:{...envelope,[field]:(v[0]==='A'?'B':'A')+v.slice(1)}}));}
 assert.throws(()=>sealPaymentCredentials({...context,master:'',credentials}),/encryption_unavailable/);
 assert.throws(()=>sealPaymentCredentials({...context,version:0,credentials}),/invalid_context/);
 assert.throws(()=>openPaymentCredentials({...context,envelope:{...envelope,credentials}}),/invalid_envelope/);
});
test('PAY-CFG rejects malformed credentials and business draft fields',()=>{
 assert.deepEqual(validatePaymentCredentials(credentials),credentials);
 for(const changed of [{merchantId:9000000001},{merchantId:'invalid'},{hashKey:' short '},{hashIV:'\n'},{active:true}])assert.throws(()=>validatePaymentCredentials({...credentials,...changed}),/invalid_credentials/);
 assert.deepEqual(validatePaymentPolicy(policy),{...policy,paymentMethods:['Credit','ATM']});
 for(const changed of [{unitPrice:0},{unitPrice:1.5},{homeShipping:-1},{freeShippingThreshold:0},{maxQuantity:101},{leadDaysMin:15},{atmExpiryDays:61},{paymentMethods:['Credit','Credit']},{paymentMethods:['unknown']},{acceptNewPayments:true}])assert.throws(()=>validatePaymentPolicy({...policy,...changed}),/invalid_policy/);
});
test('PAY-CFG status never exposes secrets or activates checkout',()=>{
 const status=paymentConfigurationStatus({mode:'production',version:3,configured:true,policyVersion:2});
 assert.equal(status.productionAvailable,false);assert.equal(status.acceptNewPayments,false);assert.equal(status.manufacturingReleased,false);assert.equal(status.verification,'not_verified');
 assert(!Object.keys(status).some(k=>/hash|secret|envelope|merchant/i.test(k)));
 assert.throws(()=>paymentConfigurationStatus({mode:'production',configured:true}));
});
