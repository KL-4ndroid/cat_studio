// Prepared for the later consolidated acceptance batch. No provider/DB network.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {syntheticCheckoutSnapshot} from './pay-stage-fixture.mjs';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
import {materialManifest,compareManifest,bindManualReview} from '../cat-pay-material.mjs';
import {paymentSetupStatus} from '../cat-pay-settings.mjs';
import {selectPaymentAdapter} from '../cat-pay-provider.mjs';
import {prepareOrderCandidate,candidateCustomerProjection} from '../cat-pay-order-candidate.mjs';
import {previewWorkPacket,assertReleaseDeferred} from '../cat-pay-work-packet.mjs';
function fixture(){
 const snap=syntheticCheckoutSnapshot(normalizeGeometry({})),{title,code,specification,...design}=snap.design;
 const trusted={id:randomUUID(),geometry:design.geometry,palette:design.palette.map(p=>({...p,code:'SYNTHETIC-001'}))};
 return {trusted,input:{design,render:snap.render,hardware:'clip',quantity:2,paletteVersion:trusted.id}};
}
test('authoritative palette, geometry, physical codes, manual review and drift',()=>{
 const {input,trusted}=fixture(),out=materialManifest(input,trusted);
 assert.equal(out.manifest.left[0].code,'SYNTHETIC-001');assert.equal(out.manifest.accessories.pearlsPerEar,3);assert.equal(out.manifest.manufacturingReleased,false);
 const tampered=structuredClone(input);tampered.design.palette[0].code='WRONG';assert.throws(()=>materialManifest(tampered,trusted),/palette_mismatch/);
 const changed=structuredClone(trusted);changed.palette[0].enabled=false;assert.equal(compareManifest(out,changed)[0].status,'disabled');
 const record={id:randomUUID(),revision:1,designHash:out.manifest.designHash,manifestHash:out.manifestHash};
 assert.equal(bindManualReview({...record,orderId:record.id},record).manufacturingReleased,false);
 assert.throws(()=>bindManualReview({...record,orderId:record.id,revision:2},record),/review_conflict/);
});
test('settings redact secrets and never enable live payments',()=>{
 const result=paymentSetupStatus({ECPAY_MODE:'production',ECPAY_MERCHANT_ID:'1234567',ECPAY_HASH_KEY:'synthetic-secret-key',ECPAY_HASH_IV:'synthetic-secret-iv',CAT_CHECKOUT_ENABLED:'1',CAT_CHECKOUT_LIVE_ENABLED:'1',CAT_CHECKOUT_ORIGIN:'https://example.invalid'});
 assert.equal(result.credentialsPresent.ECPAY_HASH_KEY,true);assert.equal(result.productionAvailable,false);assert(!JSON.stringify(result).includes('synthetic-secret'));assert(!JSON.stringify(result).includes('1234567'));
 assert.throws(()=>selectPaymentAdapter({mode:'production'}),/external_provider_deferred/);
});
test('candidate quote and work preview require immutable design/manifest and exclude private fields',()=>{
 const {input,trusted}=fixture(),secret=randomBytes(32),policy={mode:'candidate',approved:true,version:'synthetic-v1',unit:800,home:80,manual:0,maxQuantity:5,delivery:['home','manual'],payments:['Credit','ATM']};
 const data={...input,requestId:randomUUID(),accessToken:randomBytes(32).toString('base64url'),delivery:'home',payment:'Credit',recipient:{name:'測試顧客',phone:'0900000000',email:'customer@example.invalid',address:'合成測試地址'},confirmed:true,policyVersion:policy.version};
 const ctx={policy,trustedPalette:trusted,actor:{role:'guest'},secret};
 const order=prepareOrderCandidate(data,ctx),view=candidateCustomerProjection(order);
 assert.equal(view.pricing.total,1680);assert(!JSON.stringify(view).includes(data.recipient.email));assert.equal(view.manufacturingReleased,false);assert(!JSON.stringify(view).includes(order.guestHash));
 assert.throws(()=>prepareOrderCandidate({...data,total:1},ctx),/invalid_fields/);
 const packet=previewWorkPacket(order,{designHash:order.snapshot.designHash,manifestHash:order.snapshot.manifestHash});assert.equal(packet.packet.manufacturingReleased,false);assert(!JSON.stringify(packet).includes(data.recipient.email));
 assert.throws(()=>previewWorkPacket(order,{designHash:'0'.repeat(64),manifestHash:order.snapshot.manifestHash}),/review_conflict/);assert.throws(assertReleaseDeferred,/production_release_deferred/);
});
