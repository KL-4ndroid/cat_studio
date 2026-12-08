// Immutable checkout fingerprint, computed before claiming any job.
// The deployment must additionally enforce a read-only image and OS/cgroup limits.
import fs from 'node:fs/promises';
import {createReadStream} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import sharp from 'sharp';
import {sha256,canonical} from './cat-gallery-contract.mjs';
const require=createRequire(import.meta.url);
const HEX=/^[a-f0-9]{64}$/;
export const ROOT=path.dirname(fileURLToPath(import.meta.url));
async function fileHash(file){
 const st=await fs.lstat(file);if(!st.isFile()||st.isSymbolicLink())throw Error('renderer_file_invalid');
 const hash=createHash('sha256');for await(const chunk of createReadStream(file))hash.update(chunk);return hash.digest('hex');
}
async function treeHash(dir){
 const items=[];
 async function walk(rel=''){
  const entries=await fs.readdir(path.join(dir,rel),{withFileTypes:true});
  for(const e of entries.sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
   const k=path.join(rel,e.name);
   if(e.isDirectory())await walk(k);else if(e.isFile())items.push([k,await fileHash(path.join(dir,k))]);else if(e.isSymbolicLink())items.push([k,'link:'+await fs.readlink(path.join(dir,k))]);else throw Error('renderer_dependency_invalid');
  }
 }
 await walk();return sha256(canonical(items));
}
export function trackedRuntime(name){
 return !name.startsWith('.')&&!name.split('/').some(x=>x==='..'||x==='.')&&(
  /^[^/]+\.(?:mjs|js|css|html|json)$/.test(name)||
  /^(?:assets|inspiration-assets|vendor|lib)\//.test(name));
}
export async function createRendererPin({root=ROOT,playwrightPath,imageSha}){
 if(!HEX.test(imageSha||'')||!path.isAbsolute(playwrightPath||''))throw Error('renderer_configuration_invalid');
 const pkg=require(path.join(playwrightPath,'package.json'));
 if(pkg.version!=='1.51.1')throw Error('renderer_browser_version_invalid');
 const {chromium}=require(playwrightPath),exe=chromium.executablePath();
 if(!path.isAbsolute(exe))throw Error('renderer_browser_invalid');
 const files=execFileSync('git',['ls-files','-z'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024}).split('\0').filter(trackedRuntime).sort();
 if(!files.includes('index.html')||!files.includes('cat-gallery-render-bridge.js')||!files.includes('package-lock.json'))throw Error('renderer_checkout_invalid');
 const manifest={};for(let i=0;i<files.length;i+=8)Object.assign(manifest,Object.fromEntries(await Promise.all(files.slice(i,i+8).map(async f=>[f,await fileHash(path.join(root,f))]))));
 const dependencies={playwright:pkg.version,playwrightBytes:await treeHash(playwrightPath),playwrightCoreBytes:await treeHash(path.join(path.dirname(playwrightPath),'playwright-core')),browserBytes:await treeHash(path.dirname(exe)),node:process.version,sharp:sharp.versions,platform:process.platform,arch:process.arch,imageSha};
 return {rendererSha:sha256(canonical({manifest,dependencies})),manifest,exe,playwrightPath};
}
