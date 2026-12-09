// Entry point inside a reviewed immutable image; no DB client or credential access.
import {createRendererPin} from './cat-gallery-render-pin.mjs';
import {createProcessRenderer} from './cat-gallery-render-process.mjs';
import {LIMITS,validateDesign} from './cat-gallery-contract.mjs';
import {safeRenderDiagnostic} from './cat-gallery-render-diagnostics.mjs';
const HEX=/^[a-f0-9]{64}$/;
async function readInput(){
 const chunks=[];let size=0;
 for await(const b of process.stdin){size+=b.length;if(size>LIMITS.designBytes+1024*1024)throw Error('input_limit');chunks.push(b);}
 return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
async function main(){
 const [mode,imageSha,...rest]=process.argv.slice(2);
 if(rest.length||!['--fingerprint','--render'].includes(mode)||!HEX.test(imageSha||'')||process.getuid?.()!==10001)throw Error('isolated_configuration');
 if(Object.keys(process.env).some(k=>/SUPABASE|GALLERY_MANAGEMENT_SECRET|VERCEL_TOKEN|AWS_SECRET|GITHUB_TOKEN/i.test(k)))throw Error('isolated_credentials');
 const pin=await createRendererPin({playwrightPath:'/opt/cat-qa/node_modules/playwright',imageSha});
 if(mode==='--fingerprint'){console.log(pin.rendererSha);return;}
 const request=await readInput();
 if(request?.rendererSha!==pin.rendererSha)throw Error('isolated_pin_mismatch');
 const design=validateDesign(request.design),render=createProcessRenderer(pin,{sandbox:true,browserPath:'/ms-playwright'});
 const v=await render(design.snapshot,request.settings);
 process.stdout.write(JSON.stringify({webp:v.webp.toString('base64'),mediaHash:v.mediaHash,designHash:v.designHash}));
}
main().catch(e=>{console.error('CAT_CONTAINER_STAGE '+safeRenderDiagnostic(e?.renderStage|| (e?.message==='isolated_pin_mismatch'?'pin':'unknown')));process.exitCode=1;});
