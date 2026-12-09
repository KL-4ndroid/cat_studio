// Credential-free renderer container boundary. The Docker daemon and reviewed image are trusted.
import {spawn,execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID} from 'node:crypto';
import fs from 'node:fs/promises';
import {validateDesign,sha256,LIMITS} from './cat-gallery-contract.mjs';
import {diagnosticCollector,diagnosticError,safeRenderDiagnostic} from './cat-gallery-render-diagnostics.mjs';
const exec=promisify(execFile),HEX=/^[a-f0-9]{64}$/,DOCKER='/usr/bin/docker';
const DOCKER_HOST=['--host','unix:///var/run/docker.sock'],SAFE_ENV={PATH:'/usr/bin:/bin',HOME:'/nonexistent',LANG:'C.UTF-8'};
const OUTPUT=1400000,INPUT=LIMITS.designBytes+1024*1024;
export function validateContainerConfig(c){
 if(!HEX.test(c?.imageSha||'')||!HEX.test(c?.seccompSha||'')||typeof c.seccompPath!=='string'||!/^\/[a-zA-Z0-9_./-]+$/.test(c.seccompPath)||c.seccompPath.split('/').includes('..'))throw Error('renderer_container_configuration');
 return {imageSha:c.imageSha,seccompPath:c.seccompPath,seccompSha:c.seccompSha};
}
export function containerCreateArgs(config,name,mode){
 const c=validateContainerConfig(config);
 if(!/^cat-gallery-render-[0-9a-f-]{36}$/.test(name)||!['--fingerprint','--render'].includes(mode))throw Error('renderer_container_mode');
 return [...DOCKER_HOST,'create','--name',name,'--interactive','--pull=never','--network=none','--ipc=private','--read-only','--user=10001:10001','--cap-drop=ALL','--security-opt=no-new-privileges=true','--security-opt=seccomp='+c.seccompPath,'--memory=2g','--memory-swap=2g','--cpus=2','--pids-limit=256','--shm-size=256m','--tmpfs=/tmp:rw,nosuid,nodev,mode=1777,size=1024m','--init','--log-driver=none','--workdir=/app','--env=HOME=/tmp','--env=TMPDIR=/tmp','--env=PLAYWRIGHT_BROWSERS_PATH=/ms-playwright','--entrypoint=node','sha256:'+c.imageSha,'--max-old-space-size=512','/app/cat-gallery-render-isolated.mjs',mode,c.imageSha];
}
async function command(args,timeout=10000){
 return exec(DOCKER,args,{env:SAFE_ENV,timeout,maxBuffer:4096,windowsHide:true});
}
async function checkedProfile(c){
 const stat=await fs.lstat(c.seccompPath);
 if(!stat.isFile()||stat.isSymbolicLink()||stat.size>512*1024||sha256(await fs.readFile(c.seccompPath))!==c.seccompSha)throw Error('renderer_seccomp_mismatch');
}
async function attach(name,input,timeoutMs){
 return new Promise((resolve,reject)=>{
  const child=spawn(DOCKER,[...DOCKER_HOST,'start','--attach','--interactive',name],{env:SAFE_ENV,stdio:['pipe','pipe','pipe'],detached:true});
  let done=false,n=0;const chunks=[],diagnostics=diagnosticCollector('CAT_CONTAINER_STAGE');
  const finish=(e,out)=>{if(done)return;done=true;clearTimeout(timer);if(e){try{process.kill(-child.pid,'SIGKILL');}catch{}reject(diagnosticError(e,({renderer_container_timeout:'process_timeout',renderer_container_start:'process_start',renderer_container_output_limit:'process_output_limit'})[e]||diagnostics.value()));}else resolve(out);};
  const timer=setTimeout(()=>finish('renderer_container_timeout'),timeoutMs);
  child.on('error',()=>finish('renderer_container_start'));
  child.stderr.on('data',b=>diagnostics.add(b));
  child.stdin.on('error',()=>{});
  child.stdout.on('data',b=>{n+=b.length;if(n>OUTPUT)return finish('renderer_container_output_limit');chunks.push(b);});
  child.on('close',code=>code===0?finish(null,Buffer.concat(chunks).toString('utf8')):finish('renderer_container_failed'));
  child.stdin.end(input);
 });
}
export async function runContainer(config,mode,input=''){
 const c=validateContainerConfig(config);
 if(process.platform!=='linux'||typeof input!=='string'||Buffer.byteLength(input)>INPUT)throw Error('renderer_container_limit');
 await checkedProfile(c);
 const name='cat-gallery-render-'+randomUUID();
 let output,failed;
 try{
  await command(containerCreateArgs(c,name,mode));
  output=await attach(name,input,85000);
 }catch(e){failed=safeRenderDiagnostic(e?.renderStage);}
 // Always attempt removal, including ambiguous create failures. Failure is latched by caller.
 try{await command([...DOCKER_HOST,'rm','--force',name]);}catch{throw Error('renderer_container_cleanup');}
 if(failed)throw diagnosticError('renderer_container_failed',failed);
 return output;
}
export async function containerFingerprint(config,{run=runContainer}={}){
 const c=validateContainerConfig(config),v=(await run(c,'--fingerprint','')).trim();
 if(!HEX.test(v))throw Error('renderer_container_pin');
 return v;
}
export function createContainerRenderer(config,rendererSha,{run=runContainer}={}){
 const c=validateContainerConfig(config);if(!HEX.test(rendererSha||''))throw Error('renderer_container_pin');
 let healthy=true;
 const render=async(design,settings)=>{
  if(!healthy)throw Error('renderer_container_unhealthy');
  const d=validateDesign(design);
  let raw;try{raw=await run(c,'--render',JSON.stringify({design:d.snapshot,settings,rendererSha}));}catch(e){if(e?.message==='renderer_container_cleanup')healthy=false;throw e;}
  if(typeof raw!=='string'||Buffer.byteLength(raw)>OUTPUT)throw Error('renderer_container_protocol');
  let v;try{v=JSON.parse(raw);}catch{throw Error('renderer_container_protocol');}
  if(v.designHash!==d.hash||typeof v.webp!=='string'||v.webp.length>1333336||!HEX.test(v.mediaHash||''))throw Error('renderer_container_protocol');
  const webp=Buffer.from(v.webp,'base64');if(webp.length>1000000||webp.toString('base64')!==v.webp||sha256(webp)!==v.mediaHash)throw Error('renderer_container_protocol');
  return {webp,designHash:d.hash,mediaHash:v.mediaHash};
 };
 render.isHealthy=()=>healthy;
 return render;
}
