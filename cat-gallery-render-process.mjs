// Parent-owned Linux process group and bounded private IPC.
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {LIMITS,sha256,validateDesign} from './cat-gallery-contract.mjs';
import {diagnosticCollector,diagnosticError} from './cat-gallery-render-diagnostics.mjs';
const CHILD=fileURLToPath(new URL('./cat-gallery-render-child.mjs',import.meta.url));
const OUTPUT=1400000,INPUT=LIMITS.designBytes+4*1024*1024;
export async function boundedRendererProcess({args=[CHILD],input,timeoutMs=75000,env={}}){
 if(process.platform!=='linux'||!Number.isInteger(timeoutMs)||timeoutMs<1||timeoutMs>75000||Buffer.byteLength(input)>INPUT)throw Error('worker_limit');
 const tmp=await mkdtemp(path.join(os.tmpdir(),'cat-gallery-render-'));
 try{return await new Promise((resolve,reject)=>{
  let settled=false,n=0;const chunks=[],diagnostics=diagnosticCollector('CAT_RENDER_STAGE');
  // Only explicit nonsecret runtime settings. No DB keys or process.env spread.
  const child=spawn(process.execPath,['--max-old-space-size=512',...args],{detached:true,stdio:['pipe','pipe','pipe'],env:{PATH:'/usr/local/bin:/usr/bin:/bin',HOME:tmp,TMPDIR:tmp,LANG:'C.UTF-8',PLAYWRIGHT_BROWSERS_PATH:env.PLAYWRIGHT_BROWSERS_PATH||'/ms-playwright'}});
  const kill=()=>{try{process.kill(-child.pid,'SIGKILL');}catch{}};
  const end=(error,value)=>{if(settled)return;settled=true;clearTimeout(timer);kill();error?reject(diagnosticError(error,({renderer_timeout:'process_timeout',renderer_output_limit:'process_output_limit',renderer_start:'process_start'})[error]||diagnostics.value())):resolve(value);};
  const timer=setTimeout(()=>end('renderer_timeout'),timeoutMs);
  child.on('error',()=>end('renderer_start'));
  child.stderr.on('data',b=>diagnostics.add(b));
  child.stdin.on('error',()=>{});child.stdout.on('data',b=>{n+=b.length;if(n>OUTPUT)return end('renderer_output_limit');chunks.push(b);});
  child.on('close',code=>code===0?end(null,Buffer.concat(chunks).toString('utf8')):end('renderer_failed'));
  child.stdin.end(input);
 });}finally{await rm(tmp,{recursive:true,force:true});}
}
export function createProcessRenderer(pin,{sandbox=true,browserPath}={}){
 return async(design,settings)=>{
  const d=validateDesign(design);
  const raw=await boundedRendererProcess({input:JSON.stringify({design:d.snapshot,settings,manifest:pin.manifest,exe:pin.exe,playwrightPath:pin.playwrightPath,sandbox}),env:{PLAYWRIGHT_BROWSERS_PATH:browserPath}});
  let result;try{result=JSON.parse(raw);}catch{throw Error('renderer_protocol');}
  if(typeof result.webp!=='string'||result.webp.length>1333336||result.designHash!==d.hash)throw Error('renderer_protocol');
  const webp=Buffer.from(result.webp,'base64');
  if(webp.length>1000000||webp.toString('base64')!==result.webp||sha256(webp)!==result.mediaHash)throw Error('renderer_protocol');
  return {webp,designHash:d.hash,mediaHash:result.mediaHash};
 };
}
