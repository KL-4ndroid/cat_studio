// Trusted palette/order review candidate. All I/O injected, no payment or production writes.
import {canonical,sha256,validateDesign,LIMITS} from './cat-gallery-contract.mjs';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID=/^[A-Za-z0-9_-]{1,48}$/;
const HASH=/^[0-9a-f]{64}$/;
const fail=code=>{throw Error(code)};
const publicColor=p=>({id:p.id,name:p.name,hex:p.hex.toUpperCase(),enabled:true});
const ordered=rows=>[...rows].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
export function materialManifest({design,render,hardware,quantity,paletteVersion},trusted){
 const validated=validateDesign(design),d=validated.snapshot;
 if(validated.bytes>LIMITS.inlineBytes||!UUID.test(paletteVersion||'')||trusted?.id!==paletteVersion||!Array.isArray(trusted.palette)||trusted.palette.length<1||trusted.palette.length>100)fail('palette_unavailable');
 if(!render||Object.keys(render).length!==3||render.renderer!=='catlab-2d-v1'||!['natural','flat'].includes(render.pigment)||typeof render.pearls!=='boolean'||!['clip','pin'].includes(hardware)||!Number.isInteger(quantity)||quantity<1||quantity>5)fail('invalid_spec');
 if(canonical(trusted.geometry)!==canonical(d.geometry))fail('geometry_mismatch');
 const allIds=new Set(),codes=new Set(),active=[];
 for(const p of trusted.palette){
  if(!p||!ID.test(p.id||'')||allIds.has(p.id)||typeof p.name!=='string'||!p.name.trim()||p.name.length>30||!/^#[0-9a-f]{6}$/i.test(p.hex||'')||typeof p.enabled!=='boolean')fail('palette_unavailable');
  allIds.add(p.id);
  if(!p.enabled)continue;
  if(typeof p.code!=='string'||!p.code.trim()||p.code.length>40||codes.has(p.code.trim().toUpperCase()))fail('palette_unavailable');
  codes.add(p.code.trim().toUpperCase());active.push({...publicColor(p),code:p.code.trim()});
 }
 const map=new Map(active.map(p=>[p.id,p]));
 // Customer cannot choose a physical code, submit a stale/different public palette, or use disabled colors.
 if(d.palette.some(p=>p.enabled===false)||canonical(ordered(d.palette.map(publicColor)))!==canonical(ordered(active.map(publicColor))))fail('palette_mismatch');
 for(const p of d.palette)if(p.code!==undefined&&p.code!==''&&p.code!==map.get(p.id)?.code)fail('palette_mismatch');
 const perEar=ear=>{
  const ids=new Set([...ear.cols,...(ear.drawing||[]).filter(x=>x.tool!=='erase').map(x=>x.color)]);
  // Stripe renderer derives a nearest palette color, potentially outside the three selected colors.
  // Conservative candidate set until the existing renderer's derived pigment is independently verified.
  if(ear.stripe!==0)for(const p of active)ids.add(p.id);
  return [...ids].sort().map(id=>{const p=map.get(id);if(!p)fail('pigment_unavailable');return {...p};});
 };
 const payload={version:'cat-pay-material-v1',paletteVersion,designHash:validated.hash,geometryHash:sha256(canonical(d.geometry)),render:{...render},hardware,quantity,base:'#E9D9C8',left:perEar(d.left),right:perEar(d.right),accessories:{pearlsPerEar:render.pearls?3:0},mapping:'conservative_candidate_colors_including_occluded_strokes_and_derived_stripe',derivedStripe:{left:d.left.stripe!==0,right:d.right.stripe!==0},requiresManualReview:true,manufacturingReleased:false};
 return {manifest:payload,manifestHash:sha256(canonical(payload))};
}
export function compareManifest(saved,current){
 if(!saved?.manifest||!HASH.test(saved.manifestHash||'')||sha256(canonical(saved.manifest))!==saved.manifestHash||!Array.isArray(current?.palette))fail('invalid_manifest');
 const map=new Map(current.palette.map(p=>[p.id,p])),unique=new Map([...saved.manifest.left,...saved.manifest.right].map(p=>[p.id,p]));
 return [...unique.values()].map(original=>{const p=map.get(original.id);const status=!p?'removed':p.enabled===false?'disabled':p.code!==original.code?'code_changed':String(p.hex).toUpperCase()!==original.hex?'color_changed':'unchanged';return {original:{...original},current:p?{id:p.id,name:p.name,hex:p.hex,code:p.code,enabled:p.enabled}:null,status};});
}
export function bindManualReview({orderId,revision,designHash,manifestHash},record){
 if(!UUID.test(orderId||'')||!Number.isInteger(revision)||revision<0||!HASH.test(designHash||'')||!HASH.test(manifestHash||'')||record?.id!==orderId||record.revision!==revision||record.designHash!==designHash||record.manifestHash!==manifestHash)fail('review_conflict');
 // Not a release authorization. Owner identity + verified evidence + atomic DB commit still required.
 return {orderId,revision,designHash,manifestHash,reviewKind:'manual_material_review',manufacturingReleased:false};
}
