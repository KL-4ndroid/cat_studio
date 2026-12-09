// Evidence completeness gate only, not a deployment or authentication mechanism.
export const REQUIRED=Object.freeze(["ci","production-disabled","cloud-identity","cloud-catalog","cloud-recovery","worker-host","hosted-e2e","physical-devices","operations-policy","production-approval"]);
export const REQUIRED_B=Object.freeze(REQUIRED.map(k=>k==='worker-host'?'manual-review':k==='cloud-recovery'?'cloud-backup':k));
export function assessRelease(record){
 const route=record?.route??'historical-auto';
 if(!['historical-auto','B'].includes(route))throw Error('unknown_release_route');
 const required=route==='B'?REQUIRED_B:REQUIRED;
 const sha=record?.commitSha;
 if(typeof sha!=='string'||!/^[a-f0-9]{40}$/.test(sha))throw Error('exact_commit_required');
 const items=record?.gates;if(!items||Object.keys(items).some(k=>!required.includes(k)))throw Error('unknown_gate');
 const missing=required.filter(k=>{
  const g=items[k];
  return !g||g.status!=='pass'||g.commitSha!==sha||typeof g.evidence!=='string'||!g.evidence.trim()||typeof g.verifiedBy!=='string'||!g.verifiedBy.trim();
 });
 return {releaseEligible:missing.length===0,missing};
}
