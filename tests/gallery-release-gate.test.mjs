import assert from 'node:assert/strict';
import {assessRelease,REQUIRED,assessReleaseB,REQUIRED_B} from './gallery-release-gate.mjs';
const commitSha='a'.repeat(40);
const fixture={commitSha,gates:Object.fromEntries(REQUIRED.map(k=>[k,{status:'pass',commitSha,evidence:'synthetic test only',verifiedBy:'fixture'}]))};
assert.equal(assessRelease(fixture).releaseEligible,true);
for(const k of REQUIRED){const gates={...fixture.gates};delete gates[k];assert.deepEqual(assessRelease({commitSha,gates}),{releaseEligible:false,missing:[k]});}
for(const patch of [{status:'pending'},{status:'skipped'},{commitSha:'b'.repeat(40)},{evidence:''},{verifiedBy:''}])assert.equal(assessRelease({...fixture,gates:{...fixture.gates,'worker-host':{...fixture.gates['worker-host'],...patch}}}).releaseEligible,false);
assert.throws(()=>assessRelease({...fixture,commitSha:'main'}));assert.throws(()=>assessRelease({...fixture,gates:{...fixture.gates,extra:{}}}));
console.log('PASS release evidence completeness, all gates mandatory, exact commit binding and fail closed');

const b={scope:'SCOPE-B-01',commitSha,gates:Object.fromEntries(REQUIRED_B.map(k=>[k,{status:'pass',commitSha,evidence:'synthetic test only',verifiedBy:'fixture'}]))};
assert.equal(REQUIRED_B.length,10);assert.equal(assessReleaseB(b).releaseEligible,true);
for(const k of REQUIRED_B){const gates={...b.gates};delete gates[k];assert.deepEqual(assessReleaseB({...b,gates}),{releaseEligible:false,missing:[k]});}
for(const patch of [{status:'pending'},{status:'skipped'},{commitSha:'b'.repeat(40)},{evidence:''},{verifiedBy:''}])assert.equal(assessReleaseB({...b,gates:{...b.gates,'manual-review':{...b.gates['manual-review'],...patch}}}).releaseEligible,false);
assert.throws(()=>assessReleaseB({...b,scope:'legacy'}));assert.throws(()=>assessReleaseB({...b,gates:{...b.gates,'worker-host':fixture.gates['worker-host']}}));assert.throws(()=>assessRelease(b));
console.log('PASS B exact scope, manual comparison evidence mandatory, all other release gates retained');
