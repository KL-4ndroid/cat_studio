// Actual disposable CI Docker test. No hosted data, keys, credentials or service calls.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import sharp from 'sharp';
import {containerCreateArgs,containerFingerprint,createContainerRenderer,validateContainerConfig} from '../cat-gallery-render-container.mjs';
import {sha256,validateDesign} from '../cat-gallery-contract.mjs';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
const c=validateContainerConfig({imageSha:process.env.CAT_TEST_IMAGE_SHA,seccompPath:process.env.CAT_TEST_SECCOMP_PATH,seccompSha:process.env.CAT_TEST_SECCOMP_SHA});
const docker=(args,timeout=30000)=>execFileSync('/usr/bin/docker',['--host','unix:///var/run/docker.sock',...args],{encoding:'utf8',env:{PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C.UTF-8'},timeout,maxBuffer:2*1024*1024,stdio:['ignore','pipe','pipe']}).trim();
const image=JSON.parse(docker(['image','inspect','sha256:'+c.imageSha]))[0];
assert.equal(image.Id,'sha256:'+c.imageSha);
assert(!image.Config.Volumes||Object.keys(image.Config.Volumes).length===0,'image must not declare volumes');
assert(!image.Config.Env.some(x=>/^(SUPABASE|GALLERY_MANAGEMENT_SECRET|VERCEL_TOKEN|AWS_SECRET|GITHUB_TOKEN)/i.test(x)),'image credentials forbidden');
const name='cat-gallery-render-'+randomUUID();
// Same production argument constructor; only replace the final node program for this OS-level synthetic probe.
const create=containerCreateArgs(c,name,'--fingerprint').slice(2,-3);
const osProbe=`const a=require('node:assert/strict'),fs=require('node:fs'),net=require('node:net');
a.equal(process.getuid(),10001);
const st=fs.readFileSync('/proc/self/status','utf8');
a.match(st,/^NoNewPrivs:\\s+1$/m);a.match(st,/^CapEff:\\s+0+$/m);a.match(st,/^Seccomp:\\s+2$/m);
a.deepEqual(fs.readdirSync('/sys/class/net').sort(),['lo']);
a.equal(fs.existsSync('/var/run/docker.sock'),false);
a.equal(fs.existsSync('/app/.env'),false);
a(!Object.keys(process.env).some(k=>/SUPABASE|GALLERY_MANAGEMENT_SECRET|VERCEL_TOKEN|AWS_SECRET|GITHUB_TOKEN/i.test(k)));
a.throws(()=>fs.writeFileSync('/app/qa-write-denied','x'),e=>e.code==='EROFS');
a.equal(fs.readFileSync('/sys/fs/cgroup/memory.max','utf8').trim(),'2147483648');
a.equal(fs.readFileSync('/sys/fs/cgroup/pids.max','utf8').trim(),'256');
const [quota,period]=fs.readFileSync('/sys/fs/cgroup/cpu.max','utf8').trim().split(/\\s+/).map(Number);a.equal(quota/period,2);
const socket=net.createConnection({host:'192.0.2.1',port:80});
socket.setTimeout(2000);
socket.once('connect',()=>{socket.destroy();process.exitCode=1;});
socket.once('timeout',()=>{socket.destroy();process.exitCode=1;});
socket.once('error',e=>{a(['ENETUNREACH','EHOSTUNREACH','EACCES'].includes(e.code));console.log('PASS actual container OS network denial, UID, readonly, capabilities, seccomp and cgroup limits');});`;
try{
 docker([...create,'-e',osProbe]);
 const v=JSON.parse(docker(['inspect',name]))[0],h=v.HostConfig;
 assert.equal(h.NetworkMode,'none');assert.equal(h.ReadonlyRootfs,true);assert.equal(h.Privileged,false);assert.equal(v.Config.User,'10001:10001');
 assert.equal(h.Memory,2147483648);assert.equal(h.MemorySwap,2147483648);assert.equal(h.PidsLimit,256);assert.equal(h.NanoCpus,2000000000);
 assert(h.CapDrop.includes('ALL'));assert.equal(h.LogConfig.Type,'none');
 assert(!(h.Binds||[]).length&&!(h.Mounts||[]).length&&!(h.Devices||[]).length);
 assert((v.Mounts||[]).every(m=>m.Type==='tmpfs'),'unexpected bind or persistent volume');
 const out=docker(['start','--attach',name]);assert.match(out,/PASS actual container OS/);console.log(out);
}finally{docker(['rm','--force',name]);}
// Exercise browser startup separately with precisely the same OS restrictions.
const launchName='cat-gallery-render-'+randomUUID();
const launchArgs=containerCreateArgs(c,launchName,'--fingerprint').slice(2,-3);
const launchProbe=`const {chromium}=require('/opt/cat-qa/node_modules/playwright');const {mkdtempSync}=require('node:fs');const os=require('node:os'),path=require('node:path');
(async()=>{let b;try{
 const home=mkdtempSync(path.join(os.tmpdir(),'qa-browser-'));
 process.env.HOME=home;process.env.TMPDIR=home;
 b=await chromium.launch({headless:true,executablePath:chromium.executablePath(),chromiumSandbox:true,args:['--disable-background-networking','--disable-sync','--no-first-run']});
 const page=await b.newPage();await page.setContent('<p>synthetic sandbox check</p>');if(await page.locator('p').textContent()!=='synthetic sandbox check')throw Error('probe');
 console.log('PASS standalone Chromium sandbox launch and local document');
 }catch(e){const {browserLaunchDiagnostic}=await import('/app/cat-gallery-render-diagnostics.mjs');console.log('FAIL standalone Chromium '+browserLaunchDiagnostic(e));process.exitCode=1;}finally{await b?.close().catch(()=>{});}})();`;
let launchOK=false;
try{
 docker([...launchArgs,'-e',launchProbe]);
 try{const output=docker(['start','--attach',launchName],60000);console.log(output);launchOK=output.includes('PASS standalone Chromium');}
 catch(e){const m=String(e.stdout||'').match(/FAIL standalone Chromium (launch_[a-z_]+)/);console.log(m?m[0]:'FAIL standalone Chromium unknown');}
}finally{docker(['rm','--force',launchName]);}
// Continue the full render even if the standalone probe fails, to capture the precise stage.
// Probe the same container's unprivileged namespace prerequisite; never alter host sysctl.
const nsName='cat-gallery-render-'+randomUUID();
const nsArgs=containerCreateArgs(c,nsName,'--fingerprint').slice(2,-3);
const nsProbe=`const {spawnSync}=require('node:child_process');
const r=spawnSync('/usr/bin/unshare',['--user','--map-root-user','--','/usr/bin/true'],{encoding:'utf8',timeout:10000});
if(r.status===0){console.log('PASS same-restriction container user namespace');}else{console.log('FAIL same-restriction container user namespace');process.exitCode=1;}`;
let nsOK=false;
try{
 docker([...nsArgs,'-e',nsProbe]);
 try{const out=docker(['start','--attach',nsName],30000);console.log(out);nsOK=out.includes('PASS same-restriction container user namespace');}
 catch{console.log('FAIL same-restriction container user namespace');}
}finally{docker(['rm','--force',nsName]);}
const pin=await containerFingerprint(c),replicaPin=await containerFingerprint(c);assert.equal(pin,replicaPin);assert.match(pin,/^[a-f0-9]{64}$/);
console.log('PASS exact image replica fingerprints '+pin);
const ear={mode:1,cols:['cream','cream','cream'],zones:Object.fromEntries(['leftEar','rightEar','leftForehead','rightForehead','centerForehead','leftCheek','rightCheek','muzzle'].map(k=>[k,0])),join:'meet',finish:'solid',muzzle:0,stripe:0,unpaintedBase:true,drawing:[]};
const blank={format:'MILUBANBAN-CAT-DESIGN-V4',version:4,revision:'5.0.1',same:true,left:ear,right:structuredClone(ear),geometry:normalizeGeometry({}),palette:[{id:'cream',name:'QA',hex:'#E9D9C8',enabled:true},{id:'ochre',name:'QA pigment',hex:'#C8A27C',enabled:true}]};
const paintedEar={...ear,drawing:[{tool:'brush',color:'ochre',width:14,points:[[42,42],[52,52],[63,61],[78,65],[87,58]]}]};
const painted={...blank,left:paintedEar,right:structuredClone(paintedEar)};
const settings={renderer:'catlab-2d-v1',pigment:'natural',pearls:true};
const render=createContainerRenderer(c,pin);
async function checked(d,s){
 let v;try{v=await render(d,s);}catch(e){console.log('FAIL actual container rendering stage '+(e.renderStage||'unknown'));throw e;}assert.equal(v.designHash,validateDesign(d).hash);assert.equal(v.mediaHash,sha256(v.webp));
 const m=await sharp(v.webp).metadata();assert.equal(m.format,'webp');assert.equal(m.width,1024);assert.equal(m.height,512);assert.equal(m.exif,undefined);assert.equal(m.icc,undefined);
 assert(v.webp.length<=1000000);return v;
}
const a=await checked(blank,settings),b=await checked(blank,{...settings,pigment:'flat'});assert.equal(a.mediaHash,b.mediaHash);
const p=await checked(painted,settings),p2=await checked(painted,settings),flat=await checked(painted,{...settings,pigment:'flat'});assert.equal(p.mediaHash,p2.mediaHash);assert.notEqual(p.mediaHash,flat.mediaHash);assert.notEqual(p.mediaHash,a.mediaHash);
assert(launchOK,'standalone sandbox launch must pass');
assert(nsOK,'same-restriction container user namespace must pass');
assert(render.isHealthy());
assert.equal(docker(['ps','-a','--filter','name=cat-gallery-render-','--format','{{.Names}}']),'','renderer containers must be removed');
console.log('PASS actual sandboxed Chromium 1024x512 WebP, blank equality, natural/flat difference, repeat hash and cleanup');
