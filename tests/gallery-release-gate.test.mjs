import assert from 'node:assert/strict';
import {assessRelease,REQUIRED,REQUIRED_B} from './gallery-release-gate.mjs';
const commitSha='a'.repeat(40);
const fixture={commitSha,gates:Object.fromEntries(REQUIRED.map(k=>[k,{status:'pass',commitSha,evidence:'synthetic test only',verifiedBy:'fixture'}]))};
assert.equal(assessRelease(fixture).releaseEligible,true);
for(const k of REQUIRED){const gates={...fixture.gates};delete gates[k];assert.deepEqual(assessRelease({commitSha,gates}),{releaseEligible:false,missing:[k]});}
for(const patch of [{status:'pending'},{status:'skipped'},{commitSha:'b'.repeat(40)},{evidence:''},{verifiedBy:''}])assert.equal(assessRelease({...fixture,gates:{...fixture.gates,'worker-host':{...fixture.gates['worker-host'],...patch}}}).releaseEligible,false);
assert.throws(()=>assessRelease({...fixture,commitSha:'main'}));assert.throws(()=>assessRelease({...fixture,gates:{...fixture.gates,extra:{}}}));
console.log('PASS release evidence completeness, all gates mandatory, exact commit binding and fail closed');

const b={route:'B',commitSha,gates:Object.fromEntries(REQUIRED_B.map(k=>[k,{status:'pass',commitSha,evidence:'synthetic test only',verifiedBy:'fixture'}]))};
assert.equal(assessRelease(b).releaseEligible,true);
assert(!REQUIRED_B.includes('worker-host'));assert(REQUIRED_B.includes('manual-review'));assert(REQUIRED_B.includes('cloud-backup'));
for(const k of REQUIRED_B){const gates={...b.gates};delete gates[k];assert.deepEqual(assessRelease({...b,gates}),{releaseEligible:false,missing:[k]});}
assert.throws(()=>assessRelease({...fixture,route:'B'}));assert.throws(()=>assessRelease({...b,route:'unknown'}));
assert.equal(assessRelease({...b,gates:{...b.gates,'manual-review':{...b.gates['manual-review'],status:'skipped'}}}).releaseEligible,false);
console.log('PASS B release evidence requires manual review and basic cloud backup; historical automatic route remains unchanged');
