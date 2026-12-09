import assert from 'node:assert/strict';
import {validatePreviewTarget,verifyPreviewEvidence,verifyCloudDevelopmentEvidence,PRODUCTION_REF} from './gallery-preview-target.mjs';
const previewRef='a'.repeat(20),config={previewRef,supabaseUrl:'https://'+previewRef+'.supabase.co',siteOrigin:'https://catstudio-gallery-preview.vercel.app',environment:'preview'};
const evidence={databaseProjectRef:previewRef,deploymentOrigin:config.siteOrigin,deploymentTarget:'preview',productionDataCopied:false,projectAccessVerified:true,commitSha:'b'.repeat(40)};
assert.equal(verifyPreviewEvidence(config,evidence),true);
for(const patch of [{environment:'production'},{previewRef:PRODUCTION_REF,supabaseUrl:'https://'+PRODUCTION_REF+'.supabase.co'},{supabaseUrl:'https://'+PRODUCTION_REF+'.supabase.co'},{siteOrigin:'https://catstudio-ivory.vercel.app'},{siteOrigin:'https://evil.example'},{supabaseUrl:config.supabaseUrl+'/rest/v1'}])assert.throws(()=>validatePreviewTarget({...config,...patch}));
for(const patch of [{databaseProjectRef:PRODUCTION_REF},{deploymentTarget:'production'},{deploymentOrigin:'https://catstudio-ivory.vercel.app'},{productionDataCopied:true},{projectAccessVerified:false},{commitSha:'main'}])assert.throws(()=>verifyPreviewEvidence(config,{...evidence,...patch}));
console.log('PASS preview target and independently supplied evidence guard rejects production, mismatch and copied data');

const actual={environment:'cloud-development',projectRef:PRODUCTION_REF,supabaseUrl:'https://'+PRODUCTION_REF+'.supabase.co',siteOrigin:'https://catstudio-ivory.vercel.app'};
const actualEvidence={ownerAuthorized:true,publicLaunchAuthorized:false,publicGalleryDisabled:true,syntheticOnly:true,projectAccessVerified:true,databaseProjectRef:PRODUCTION_REF,deploymentOrigin:actual.siteOrigin,deploymentTarget:'production',commitSha:'c'.repeat(40)};
assert.equal(verifyCloudDevelopmentEvidence(actual,actualEvidence),true);
for(const patch of [{ownerAuthorized:false},{publicLaunchAuthorized:true},{publicGalleryDisabled:false},{syntheticOnly:false},{projectAccessVerified:false},{databaseProjectRef:previewRef},{deploymentTarget:'preview'},{commitSha:'main'}])assert.throws(()=>verifyCloudDevelopmentEvidence(actual,{...actualEvidence,...patch}));
assert.throws(()=>verifyCloudDevelopmentEvidence({...actual,projectRef:previewRef},actualEvidence));
console.log('PASS explicit cloud-development target requires owner authorization, actual identity, synthetic data and disabled public gallery');
