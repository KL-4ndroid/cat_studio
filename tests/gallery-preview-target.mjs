// Preview target guard. This module is offline and has no DB/HTTP operations.
import assert from 'node:assert/strict';
export const PRODUCTION_REF='bbcnzswbsjbssdtjjitt';
const REF=/^[a-z0-9]{20}$/;
export function validatePreviewTarget({previewRef,supabaseUrl,siteOrigin,environment}){
 if(environment!=='preview')throw Error('preview_environment_required');
 if(!REF.test(previewRef||'')||previewRef===PRODUCTION_REF)throw Error('preview_project_required');
 if(supabaseUrl!=='https://'+previewRef+'.supabase.co')throw Error('preview_database_mismatch');
 if(typeof siteOrigin!=='string'||!/^https:\/\/[a-z0-9-]+\.vercel\.app$/.test(siteOrigin)||siteOrigin==='https://catstudio-ivory.vercel.app')throw Error('preview_site_required');
 return Object.freeze({previewRef,supabaseUrl,siteOrigin,environment});
}
export function verifyPreviewEvidence(config,report){
 const target=validatePreviewTarget(config);
 // Report is supplied by an operator from provider metadata, never from an untrusted browser.
 // This comparison is not an attestation and does not itself retrieve provider identity.
 assert.equal(report.databaseProjectRef,target.previewRef,'database project mismatch');
 assert.equal(report.deploymentOrigin,target.siteOrigin,'deployment origin mismatch');
 assert.equal(report.deploymentTarget,'preview','deployment target mismatch');
 assert.equal(report.productionDataCopied,false,'preview must use synthetic data only');
 assert.equal(report.projectAccessVerified,true,'project access must be independently verified');
 assert.match(report.commitSha,/^[0-9a-f]{40}$/,'exact commit required');
 return true;
}
