import {delta,lab} from './cat-calibration-core.mjs';
// Measured 27x27 center-patch medians from 1800x1200 camera JPEG previews extracted from Sony DSC04295/6/7.ARW; no RAW profile or calibrated target.
export const SOURCES=['DSC04295.ARW','DSC04296.ARW','DSC04297.ARW'];
export const PAPER=['#B7B7B9','#B6B6B8','#B3B4B8'];
export const SAMPLES=Object.freeze({"506":["#A7675B","#A4695D","#AA6D5F"],"508":["#B28D2C","#9F7E26","#AD892A"],"510":["#B46700","#B06700","#B66F00"],"519":["#A28162","#967B5F","#A58669"],"520":["#7D644A","#866D4E","#886D4C"],"522":["#9A633F","#A36F47","#A46E44"],"531":["#8E8E8C","#91908D","#969591"],"534":["#595B5C","#606363","#616464"],"535":["#443324","#544432","#483625"],"536":["#44402E","#444230","#3F3927"],"546":["#AD1223","#A81023","#AF0B1D"],"550":["#8A3304","#8D3100","#922F00"],"552":["#471F0F","#3D1709","#411408"],"563":["#1C6024","#236628","#346E34"],"571":["#0042C2","#0043BD","#0038C1"],"585":["#14100F","#161413","#211A15"],"P01":["#B1A5BB","#ADA2B6","#AFA4B7"],"TS35":["#457A92","#43768D","#4A788E"],"080":["#8E9FC6","#8A9BBF","#8B9CC1"],"M43":["#B97D91","#AE7289","#B37789"],"M091":["#084B89","#044989","#0F528D"],"W01":["#B4B7BB","#BCBEBD","#BEC0BF"],"L010":["#B3A6B0","#B3A6AF","#B5A6B0"],"P12":["#1B6874","#246A74","#2C6D74"],"053":["#B18999","#B58E9B","#BD949F"]});
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)),hex=a=>'#'+a.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('').toUpperCase(),median=a=>a.slice().sort((x,y)=>x-y)[Math.floor(a.length/2)];
const linear=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4},srgb=v=>255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055);
export function reference(code){const vals=SAMPLES[String(code).toUpperCase()];if(!vals)return null;const a=vals.map(rgb),corrected=a.map((p,i)=>p.map((v,j)=>srgb(linear(v)*linear(235)/linear(rgb(PAPER[i])[j]))));return {photos:vals.slice(),raw:hex([0,1,2].map(j=>median(a.map(p=>p[j])))),neutral:hex([0,1,2].map(j=>median(corrected.map(p=>p[j]))))};}
export function medianPatch(data,w,h,x,y,r=5){if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=w||y>=h||data.length!==w*h*4)return null;const channels=[[],[],[]];for(let yy=Math.max(0,y-r);yy<=Math.min(h-1,y+r);yy++)for(let xx=Math.max(0,x-r);xx<=Math.min(w-1,x+r);xx++){const i=(yy*w+xx)*4;if(data[i+3]>=245)for(let j=0;j<3;j++)channels[j].push(data[i+j]);}return channels[0].length>=5?hex(channels.map(median)):null;}

// Digital comparisons only: neither camera previews nor paper compensation are instrument readings.
export function colorDifference(before,after){
 if(!/^#[0-9a-f]{6}$/i.test(before)||!/^#[0-9a-f]{6}$/i.test(after))throw Error('invalid hex');
 const a=lab(before),b=lab(after);
 return {deltaE:delta(before,after),rgb:rgb(after).map((v,i)=>v-rgb(before)[i]),lab:b.map((v,i)=>v-a[i])};
}
export function photoSpread(photos){
 if(!Array.isArray(photos)||photos.length<2||photos.length>3||!photos.every(h=>/^#[0-9a-f]{6}$/i.test(h)))return null;
 const pairs=[];for(let i=0;i<photos.length;i++)for(let j=i+1;j<photos.length;j++)pairs.push(delta(photos[i],photos[j]));
 return {count:photos.length,mean:pairs.reduce((a,b)=>a+b,0)/pairs.length,max:Math.max(...pairs)};
}
export function paletteChangeReport(baseline,palette,draft){
 const old=new Map(baseline.map(p=>[p.id,p])),current=new Set(palette.map(p=>p.id)),rows=[];
 for(const p of palette){const prev=old.get(p.id),next=(draft.get(p.id)||p.hex).toUpperCase();
  if(!prev){rows.push({id:p.id,code:p.code,name:p.name,kind:'added',before:null,after:next,deltaE:null});continue;}
  const before=prev.hex.toUpperCase(),changed=before!==next,enabled=(prev.enabled!==false)!==(p.enabled!==false);
  if(changed||enabled)rows.push({id:p.id,code:p.code,name:p.name,kind:enabled?(p.enabled===false?'disabled':'enabled'):'color',before,after:next,deltaE:changed?delta(before,next):null});
 }
 for(const p of baseline)if(!current.has(p.id))rows.push({id:p.id,code:p.code,name:p.name,kind:'removed',before:p.hex.toUpperCase(),after:null,deltaE:null});
 const distances=rows.flatMap(r=>r.deltaE===null?[]:[r.deltaE]);
 return {rows,changedColors:distances.length,mean:distances.length?distances.reduce((a,b)=>a+b,0)/distances.length:null,max:distances.length?Math.max(...distances):null};
}

// One center-patch sample per distinct photo. A representative is an actual
// sampled color (medoid), not an invented average or a camera calibration.
export function comparePhotoSamples(samples){
 if(!Array.isArray(samples)||samples.length>3||samples.some(s=>!s||!Number.isInteger(s.index)||s.index<0||s.index>2||!/^#[0-9a-f]{6}$/i.test(s.hex))||new Set(samples.map(s=>s.index)).size!==samples.length)throw Error('invalid photo samples');
 const rows=samples.map(s=>({index:s.index,hex:s.hex.toUpperCase()})).sort((a,b)=>a.index-b.index);
 const spread=photoSpread(rows.map(s=>s.hex));
 const representative=rows.length===3?rows.reduce((best,s)=>{
  const score=rows.reduce((sum,t)=>sum+delta(s.hex,t.hex),0);
  return best===null||score<best.score-1e-10?{...s,score}:best;
 },null):null;
 return {rows,spread,representative:representative?{index:representative.index,hex:representative.hex}:null};
}
