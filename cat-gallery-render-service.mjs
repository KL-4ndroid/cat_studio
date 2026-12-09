// CLI only. Not an API route, not a Vercel function or an enabled scheduler.
import {randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {containerFingerprint,createContainerRenderer,validateContainerConfig} from './cat-gallery-render-container.mjs';
import {createGalleryWorkerTransport} from './cat-gallery-render-transport.mjs';
import {processGalleryPreview} from './cat-gallery-render-worker.mjs';
async function main(){
 const args=process.argv.slice(2);
 if(args.length!==1||!['--fingerprint','--once','--poll'].includes(args[0]))throw Error('worker_mode');
 const env=process.env;
 if(args[0]!=='--fingerprint'&&env.GALLERY_WORKER_ENABLED!=='1')throw Error('worker_disabled');
 const container=validateContainerConfig({imageSha:env.GALLERY_WORKER_IMAGE_SHA,seccompPath:env.GALLERY_RENDERER_SECCOMP_PATH,seccompSha:env.GALLERY_RENDERER_SECCOMP_SHA});
 const rendererSha=await containerFingerprint(container);
 if(args[0]==='--fingerprint'){console.log(rendererSha);return;}
 if(rendererSha!==env.GALLERY_RENDERER_SHA)throw Error('worker_pin_mismatch');
 const transport=createGalleryWorkerTransport({url:env.SUPABASE_URL,serviceKey:env.SUPABASE_SERVICE_ROLE_KEY});
 const render=createContainerRenderer(container,rendererSha);
 let stopped=false;process.once('SIGTERM',()=>{stopped=true;});process.once('SIGINT',()=>{stopped=true;});
 do{
  if(!render.isHealthy())throw Error('worker_container_unhealthy');
  let state;try{state=(await processGalleryPreview({...transport,rendererSha,render,lease:randomUUID()})).state;}catch{state='unconfirmed';}
  console.log(JSON.stringify({state})); // No job IDs, design, credentials or raw upstream errors.
  if(!render.isHealthy())throw Error('worker_container_unhealthy');
  if(args[0]==='--once'){if(!['done','idle'].includes(state))process.exitCode=1;break;}
  if(!stopped)await delay(state==='done'?1000:5000);
 }while(!stopped);
}
main().catch(()=>{console.error('gallery_worker_unavailable');process.exitCode=1;});
