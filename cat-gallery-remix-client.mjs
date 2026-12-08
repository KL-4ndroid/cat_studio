// GAL-05b-3a: browser-safe, strict drawing-only transport. No DOM or storage writes.
// The API remains the authority for current publication and consent; this is defense in depth.
// Bounds mirror GAL-01; server-projection parity tests reject drift.
export const REMIX_MAX_BYTES=950000;
const LIMITS=Object.freeze({opsPerEar:120,pointsPerOp:8192});
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const HEX=/^#[0-9a-fA-F]{6}$/;
const ZONES=['leftEar','rightEar','leftForehead','rightForehead','centerForehead','leftCheek','rightCheek','muzzle'];
// Same numeric limits as api/studio.js GEOMETRY_RANGES and index.html geomControls.
const GEOM=Object.freeze({"top.x":[51,89],"top.y":[19,36],"mid.x":[52,89],"mid.y":[36,56],"bottom.x":[52,90],"bottom.y":[52,77],"seamWave":[0,13],"gapWidth":[0,23],"bridgeWidth":[3,24],"leftInner.x":[38,65],"leftInner.y":[49,83],"leftOuter.x":[18,39],"leftOuter.y":[50,86],"rightInner.x":[80,108],"rightInner.y":[49,83],"rightOuter.x":[106,124],"rightOuter.y":[50,86],"leftEarDepth":[30,67],"rightEarDepth":[30,67],"leftCheek.x":[25,54],"leftCheek.y":[73,105],"leftCheek.rx":[0,26],"leftCheek.ry":[0,26],"rightCheek.x":[87,116],"rightCheek.y":[73,105],"rightCheek.rx":[0,26],"rightCheek.ry":[0,26],"muzzle.x":[52,88],"muzzle.y":[64,95],"muzzle.rx":[8,47],"muzzle.ry":[8,38],"softness":[1,9],"stripeY":[26,42],"stripeLength":[4,18],"stripeSpread":[5,16],"stripeWidth":[1,5]});
const fail=(code)=>{throw Object.assign(new Error(code),{code});};
const own=(o,k)=>Object.hasOwn(o,k);
const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&[Object.prototype,null].includes(Object.getPrototypeOf(o));
function keys(o,required,optional=[]){if(!plain(o)||required.some(k=>!own(o,k))||Object.keys(o).some(k=>!required.includes(k)&&!optional.includes(k)))fail('invalid_fields');}
const num=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
const one=(v,vs)=>vs.includes(v);
function text(v,max,required=false){if(typeof v!=='string'||[...v].length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u202a-\u202e\u2066-\u2069]/u.test(v)||required&&!v.trim())fail('invalid_text');return v.trim();}
function geometry(g){const schema={};for(const path of Object.keys(GEOM)){const [a,b]=path.split('.');if(b)(schema[a]??=[]).push(b);else schema[a]=null;}keys(g,Object.keys(schema));for(const [k,fields] of Object.entries(schema))if(fields)keys(g[k],fields);for(const [path,[min,max]] of Object.entries(GEOM)){const v=path.split('.').reduce((o,k)=>o[k],g);if(!num(v,min,max))fail('invalid_geometry');}}
function state(s,ids){keys(s,['mode','cols','zones','join','finish','muzzle','stripe'],['unpaintedBase','drawing']);if(!one(s.mode,[1,2,3])||!Array.isArray(s.cols)||s.cols.length!==3||!s.cols.every(v=>ids.has(v))||!one(s.join,['meet','bridge','gap'])||!one(s.finish,['solid','soft'])||!one(s.muzzle,[0,1,2])||!one(s.stripe,[0,1,2])||own(s,'unpaintedBase')&&typeof s.unpaintedBase!=='boolean')fail('invalid_ear');keys(s.zones,ZONES);if(!ZONES.every(k=>one(s.zones[k],[0,1,2])))fail('invalid_zones');const ops=own(s,'drawing')?s.drawing:[];if(!Array.isArray(ops)||ops.length>LIMITS.opsPerEar)fail('invalid_ops');for(const o of ops){keys(o,['tool','color','width','points']);if(!one(o.tool,['brush','shape','erase'])||!ids.has(o.color)||!num(o.width,2,24)||!Array.isArray(o.points)||o.points.length<1||o.points.length>LIMITS.pointsPerOp||!o.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>num(n,-100,240))))fail('invalid_points');}}

const revision=v=>Number.isSafeInteger(v)&&v>=1&&v<=2147483646;
export function remixTarget(publicId,rev){if(typeof publicId!=='string'||!UUID.test(publicId)||!revision(rev))fail('invalid_remix_target');return Object.freeze({publicId,revision:rev});}
export function targetFromImage(publicId,image){
 if(typeof image!=='string'||typeof publicId!=='string'||!UUID.test(publicId))fail('invalid_remix_target');
 const prefix='/api/gallery?action=design-image&id='+publicId+'&revision=';
 if(!image.startsWith(prefix))fail('invalid_remix_target');
 const raw=image.slice(prefix.length),rev=Number(raw);
 if(String(rev)!==raw)fail('invalid_remix_target');return remixTarget(publicId,rev);
}
function stable(v){if(Array.isArray(v))return '['+v.map(stable).join(',')+']';if(plain(v))return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+stable(v[k])).join(',')+'}';return JSON.stringify(v);}
export function parseRemixEnvelope(v,target){
 const expected=remixTarget(target?.publicId,target?.revision);
 keys(v,['format','source','design','render']);if(v.format!=='CAT-GALLERY-REMIX-V1')fail('invalid_remix');
 keys(v.source,['publicId','revision','title','displayName']);
 if(v.source.publicId!==expected.publicId||v.source.revision!==expected.revision)fail('stale_revision');
 for(const [field,max] of [['title',40],['displayName',24]])if(text(v.source[field],max,true)!==v.source[field])fail('invalid_text');
 keys(v.render,['renderer','pigment','pearls']);
 if(v.render.renderer!=='catlab-2d-v1'||!one(v.render.pigment,['natural','flat'])||typeof v.render.pearls!=='boolean')fail('invalid_render');
 const d=v.design;keys(d,['format','version','revision','same','left','right','geometry','palette']);
 if(d.format!=='MILUBANBAN-CAT-DESIGN-V4'||d.version!==4||d.revision!=='5.0.1'||typeof d.same!=='boolean'||!Array.isArray(d.palette)||d.palette.length<1||d.palette.length>100)fail('invalid_design');
 const ids=new Set();for(const [i,p] of d.palette.entries()){keys(p,['id','name','hex','enabled']);if(p.id!=='remix-color-'+String(i+1).padStart(3,'0')||p.name!=='色票 '+(i+1)||typeof p.hex!=='string'||!HEX.test(p.hex)||typeof p.enabled!=='boolean')fail('invalid_palette');ids.add(p.id);}
 if(!d.palette.some(p=>p.enabled))fail('invalid_palette');
 geometry(d.geometry);state(d.left,ids);state(d.right,ids);
 if(d.same&&stable(d.left)!==stable(d.right))fail('different_linked_ears');
 if(new TextEncoder().encode(JSON.stringify(v)).length>REMIX_MAX_BYTES)fail('design_too_large');
 return structuredClone(v);
}
export async function fetchRemix(target,{fetcher=fetch,signal}={}){
 const t=remixTarget(target?.publicId,target?.revision),deadline=AbortSignal.timeout(15000),combined=signal?AbortSignal.any([signal,deadline]):deadline;
 const query=new URLSearchParams({action:'remix',id:t.publicId,revision:String(t.revision)});
 let r;try{r=await fetcher('/api/gallery?'+query,{method:'GET',cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:combined});}catch{fail('network_error');}
 if(!r.ok)fail(r.status===404?'not_found':r.status===429?'rate_limited':'unavailable');
 if(!/^application\/json(?:\s*;|$)/i.test(r.headers.get('content-type')||'')||!r.body)fail('invalid_remix');
 const declared=r.headers.get('content-length');if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>REMIX_MAX_BYTES))fail('design_too_large');
 const reader=r.body.getReader(),parts=[];let size=0;
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>REMIX_MAX_BYTES)fail('design_too_large');parts.push(value);}}catch(e){void reader.cancel().catch(()=>{});if(e?.code==='design_too_large')throw e;fail('network_error');}finally{reader.releaseLock();}
 if(combined.aborted)fail('network_error');
 const bytes=new Uint8Array(size);let pos=0;for(const part of parts){bytes.set(part,pos);pos+=part.byteLength;}
 let parsed;try{parsed=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));}catch{fail('invalid_remix');}
 return parseRemixEnvelope(parsed,t);
}
