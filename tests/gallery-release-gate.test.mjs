import assert from 'node:assert/strict';
import {assessRelease,REQUIRED} from './gallery-release-gate.mjs';
const commitSha='a'.repeat(40);
const fixture={commitSha,gates:Object.fromEntries(REQUIRED.map(k=>[k,{status:'pass',commitSha,evidence:'synthetic test only',verifiedBy:'fixture'}]))};
assert.equal(assessRelease(fixture).releaseEligible,true);
for(const k of REQUIRED){const gates={...fixture.gates};delete gates[k];assert.deepEqual(assessRelease({commitSha,gates}),{releaseEligible:false,missing:[k]});}
for(const patch of [{status:'pending'},{status:'skipped'},{commitSha:'b'.repeat(40)},{evidence:''},{verifiedBy:''}])assert.equal(assessRelease({...fixture,gates:{...fixture.gates,'worker-host':{...fixture.gates['worker-host'],...patch}}}).releaseEligible,false);
assert.throws(()=>assessRelease({...fixture,commitSha:'main'}));assert.throws(()=>assessRelease({...fixture,gates:{...fixture.gates,extra:{}}}));
console.log('PASS release evidence completeness, all gates mandatory, exact commit binding and fail closed');
