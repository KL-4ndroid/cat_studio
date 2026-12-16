// PAY-only browser preview adapter. Source of truth: index.html NPR core and display.
// Frozen source blocks are verified verbatim by tests/pay-tx-visual-qa.mjs.
// Do not independently tune the pigment algorithm or use this image as authority.
import {renderCalibration} from './cat-calibration-renderer.mjs';
// BEGIN INDEX NPR CORE
const nprMaterialFields=new Map(),nprMaterialTiles=new Map(),nprMicroTiles=new Map();
let nprMicroTileChars=0;
function nprMicroGet(key){const value=nprMicroTiles.get(key);if(value){nprMicroTiles.delete(key);nprMicroTiles.set(key,value);}return value;}
function nprMicroSet(key,value){const limit=12*1024*1024;if(value.length>limit)return value;while(nprMicroTiles.size>=64||nprMicroTileChars+value.length>limit){const k=nprMicroTiles.keys().next().value;nprMicroTileChars-=nprMicroTiles.get(k).length;nprMicroTiles.delete(k);}nprMicroTiles.set(key,value);nprMicroTileChars+=value.length;return value;}
function nprRemember(map,key,value,limit){
 if(map.size>=limit)map.delete(map.keys().next().value);
 map.set(key,value);return value;
}
function nprField(hex,refined=false){
 const micro=refined===2,key=hex+(micro?'-022':refined?'-021':'-02');
 if(nprMaterialFields.has(key))return nprMaterialFields.get(key);
 let seed=2166136261;for(const c of hex)seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
 const W=micro?560:refined?280:112,H=micro?520:refined?260:104,values=new Float32Array(W*H),frequency=micro?10:refined?5:1;
 function lattice(x,y,s){
  let n=(seed^Math.imul(x,374761393)^Math.imul(y,668265263)^Math.imul(s,1274126177))>>>0;
  n=Math.imul(n^(n>>>13),1274126177)>>>0;return ((n^(n>>>16))>>>0)/4294967295;
 }
 const smooth=t=>t*t*(3-2*t);
 function noise(x,y,s){
  const a=Math.floor(x),b=Math.floor(y),u=smooth(x-a),v=smooth(y-b);
  const c=lattice(a,b,s),d=lattice(a+1,b,s),e=lattice(a,b+1,s),f=lattice(a+1,b+1,s);
  return (c+(d-c)*u)*(1-v)+(e+(f-e)*u)*v;
 }
 let sum=0;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){
  const u=x/W*frequency,v=y/H*frequency,wx=u+.13*(noise(u*3.1,v*3.4,1)-.5),wy=v+.12*(noise(u*3.7,v*3,2)-.5);
  // Fine octave contribution is reduced in the smaller-scale profile to avoid grain.
  const n=(micro?.62:refined?.58:.52)*noise(wx*4.9,wy*5.9,3)+(micro?.38:refined?.37:.34)*noise(wx*10.7,wy*12.3,4)+(micro?0:(refined?.05:.14)*noise(wx*23,wy*26,5));
  values[y*W+x]=n;sum+=n;
 }
 const mean=sum/values.length;let variance=0;
 for(const n of values)variance+=(n-mean)**2;
 const sd=Math.sqrt(variance/values.length)||1;
 let centered=0;
 for(let j=0;j<values.length;j++){values[j]=Math.tanh((values[j]-mean)/(sd*1.65));centered+=values[j];}
 centered/=values.length;
 let peak=1;for(let j=0;j<values.length;j++){values[j]-=centered;peak=Math.max(peak,Math.abs(values[j]));}
 for(let j=0;j<values.length;j++)values[j]/=peak;
 return nprRemember(nprMaterialFields,key,values,micro?4:refined?12:32);
}
function nprMaterialTile(hex,tier,edge,refined=false){
 const micro=refined===2,key=hex+'-'+tier+(edge?'-edge':'')+(micro?'-022':refined?'-021':'-02');
 if(micro){const cached=nprMicroGet(key);if(cached)return cached;}else if(nprMaterialTiles.has(key))return nprMaterialTiles.get(key);
 const canvas=document.createElement('canvas');canvas.width=micro?560:refined?280:112;canvas.height=micro?520:refined?260:104;
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 const pixels=ctx.createImageData(canvas.width,canvas.height),field=nprField(hex,refined);
 const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)),lum=(rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722)/255;
 // Color families: near-white clean, mid-tone richer, dark color readable without gray wash.
 const amp=(lum>.82?15:lum<.20?26:30)*[0,.40,.78,1][tier]*(micro?.15:refined?.30:1);
 for(let j=0;j<field.length;j++){
  const n=field[j],offset=n*amp-(edge?(refined?.375:1.5):0);
  for(let k=0;k<3;k++)pixels.data[j*4+k]=Math.max(0,Math.min(255,Math.round(rgb[k]+offset)));
  pixels.data[j*4+3]=255;
 }
 ctx.putImageData(pixels,0,0);
 const png=canvas.toDataURL('image/png');
 if(!png.startsWith('data:image/png;base64,'))return null;
 return micro?nprMicroSet(key,png):nprRemember(nprMaterialTiles,key,png,refined?36:96);
}
function naturalPigment2D(id,enabled,refined=false){
 const cache=new Map(),definitions=[];
 function fill(hex,size=40,edge=false){
  if(!enabled||!/^#[0-9a-f]{6}$/i.test(hex)||!Number.isFinite(size)||size<3)return hex;
  hex=hex.toUpperCase();const tier=size<6?1:size<10?2:3,key=hex.slice(1)+'-'+tier+(edge?'-edge':'');
  if(cache.has(key))return cache.get(key);
  let png;try{png=nprMaterialTile(hex,tier,edge,refined)}catch(_){return hex;}
  if(!png)return hex;
  const name=id+'pigment-'+key;
  definitions.push('<pattern id="'+name+'" data-pigment-tone="'+key+'" data-pigment-profile="'+(refined===2?'npr-02.2':refined?'npr-02.1':'npr-02')+'" patternUnits="userSpaceOnUse" patternContentUnits="userSpaceOnUse" width="140" height="130"><rect width="140" height="130" fill="'+hex+'"/><image href="'+png+'" x="0" y="0" width="140" height="130" preserveAspectRatio="none"/></pattern>');
  const result='url(#'+name+')';cache.set(key,result);return result;
 }
 return {fill,defs:()=>definitions.join('')};
}
function pigmentShapeSize(pts){
 let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity,area=0;
 for(let i=0;i<pts.length;i++){const [x,y]=pts[i],q=pts[(i+1)%pts.length];minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);area+=x*q[1]-y*q[0];}
 return Math.min(maxX-minX,maxY-minY,Math.sqrt(Math.abs(area)/2));
}
// END INDEX NPR CORE
const sourcePigment=naturalPigment2D;
function naturalPreview(flat,state,palette){
 const boundary=flat.indexOf('</defs>')+7;
 const raw=flat.slice(boundary,-6),headPath=raw.match(/<clipPath id="calibrationCatclip"><path d="([^"]+)"/)?.[1];
 if(boundary<7||!headPath||!flat.endsWith('</svg>'))throw Error('preview_shape');
 const paintCat=()=>raw,colorData=k=>palette.find(p=>p.id===k);
 const unpaintedBaseHex='#E9D9C8';
 const hasUnpaintedBase=st=>st.unpaintedBase===true&&st.mode===1&&!st.muzzle&&!st.stripe;
 const colAt=i=>hasUnpaintedBase(state)?unpaintedBaseHex:colorData(state.cols[Math.max(0,Math.min(i,state.mode-1))]).hex;
 // PAY contract admits canonical natural/flat only, never historical URL experiment modes.
 const customer2DOnly=true,adminMode=false,mvpRelease=true,location={search:''},nprMaterialMode=()=> 'natural';
 let fallback=false,requested=0;
 const naturalPigment2D=(...args)=>{const p=sourcePigment(...args);return {...p,fill(hex,size=40,edge=false){const result=p.fill(hex,size,edge);if(/^#[0-9a-f]{6}$/i.test(hex)&&Number.isFinite(size)&&size>=3){requested++;if(!result.startsWith('url('))fallback=true;}return result;}};};
 // Legacy modes are unreachable because the canonical mode above is fixed.
 const naturalPigment2DSoft=()=>{throw Error('unsupported_pigment');},naturalPigment2DCloud=naturalPigment2DSoft;
// BEGIN INDEX NPR DISPLAY
function paintCatDisplay(id,x,options={}){
 const svg=paintCat(id,x,options);
 if(options.texture||!customer2DOnly||adminMode)return svg;
 const query=new URLSearchParams(location.search);
 const mode=nprMaterialMode(query);
 if(!mvpRelease||!['natural','natural-soft','natural-cloud','natural-02','natural-021'].includes(mode))return svg;
 const material=['natural','natural-02','natural-021'].includes(mode),pigment=mode==='natural-soft'?naturalPigment2DSoft(id,true):mode==='natural-cloud'?naturalPigment2DCloud(id,true):naturalPigment2D(id,true,mode==='natural'?2:mode==='natural-021');
 const marker='<g clip-path="url(#'+id+'clip)">',begin=svg.indexOf(marker)+marker.length;
 const end=svg.indexOf('<path d="M35 48 Q43 31 54 33"',begin);
 if(svg.indexOf(marker)<0||end<begin)return svg;
 const section=svg.slice(begin,end),drawAt=section.lastIndexOf('<defs>');
 if(drawAt<0)return svg;
 const originalDraw=section.slice(drawAt).trimEnd();
 const paint=hasUnpaintedBase(state)?h=>h:pigment.fill;
 let preset=section.slice(0,drawAt).replace(/<(?:path|ellipse)\b[^>]*>/g,tag=>{
  const rx=Number(tag.match(/\brx="([^"]+)"/)?.[1]),ry=Number(tag.match(/\bry="([^"]+)"/)?.[1]);
  const size=tag.startsWith('<ellipse')?2*Math.min(rx,ry):40;
  return tag.replace(/\bfill="(#[0-9a-f]{6})"/i,(_,hex)=>'fill="'+paint(hex,size)+'"');
 });
 // Drawing paths remain in original order inside the erase masks. The masks
 // themselves have black strokes and white backgrounds, never a pigment HEX.
 const ops=(state.drawing||[]).filter(o=>o.tool!=='erase');let i=0,valid=true;
 const drawings=originalDraw.replace(/<path\b[^>]*\bstroke="#[0-9a-f]{6}"[^>]*>/gi,tag=>{
  const op=ops[i++];if(!op){valid=false;return tag;}
  const hex=colorData(op.color).hex;
  if(!tag.includes('stroke="'+hex+'"')){valid=false;return tag;}
  const shape=op.tool==='shape'&&op.points.length>=3,size=shape?pigmentShapeSize(op.points):op.width,tone=pigment.fill(hex,size);
  const edge=material&&shape&&size>=10?pigment.fill(hex,size,true):tone;
  return tag.replace(/\b(fill|stroke)="(#[0-9a-f]{6})"/gi,(m,attr,h)=>h.toLowerCase()===hex.toLowerCase()?attr+'="'+(attr==='stroke'?edge:tone)+'"':m);
 });
 if(!valid||i!==ops.length)return svg;
 const base=colAt(0),basePath='<path d="'+headPath+'" fill="'+base+'"/>',baseTone=paint(base);
 let prefix=svg.slice(0,begin);
 if(!prefix.includes(basePath)||!prefix.includes('</defs>'))return svg;
 // Clear coat is a separate smooth, very low-opacity optical highlight. Keep original
 // hardware and original highlight paths unchanged; no additional coat on unpainted substrate.
 const coat=material&&!hasUnpaintedBase(state)&&baseTone.startsWith('url(');
 const coatId=id+'pigmentCoat',coatDefs=coat?'<linearGradient id="'+coatId+'" x1="14%" y1="0%" x2="80%" y2="100%"><stop offset="0" stop-color="white" stop-opacity=".065"/><stop offset=".36" stop-color="white" stop-opacity=".022"/><stop offset=".70" stop-color="white" stop-opacity="0"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>':'';
 prefix=prefix.replace(basePath,'<path d="'+headPath+'" fill="'+baseTone+'"/>').replace('</defs>',pigment.defs()+coatDefs+'</defs>');
 return prefix+preset+drawings+section.slice(drawAt+originalDraw.length)+(coat?'<path data-pigment-coat="" d="'+headPath+'" fill="url(#'+coatId+')" pointer-events="none"/>':'')+svg.slice(end);
}
// END INDEX NPR DISPLAY
 const decorated=paintCatDisplay('calibrationCat',0,{headOnly:true});
 if(fallback||(requested>0&&!decorated.includes('data-pigment-profile="npr-02.2"')))throw Error('natural_preview_unavailable');
 return flat.slice(0,boundary)+decorated+'</svg>';
}
// Bounded display output, using the same 320px policy as the checkout handoff.
async function bounded(svg){
 if(svg.length<1000000)return svg;
 const doc=new DOMParser().parseFromString(svg,'image/svg+xml'),node=doc.documentElement;
 if(doc.querySelector('parsererror')||node.localName!=='svg')throw Error('preview_shape');
 const width=320,view=node.getAttribute('viewBox').split(/\s+/).map(Number),height=Math.round(width*view[3]/view[2]);
 if(!Number.isFinite(height)||height<1||height>640)throw Error('preview_shape');
 node.setAttribute('width',String(width));node.setAttribute('height',String(height));
 const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(node)],{type:'image/svg+xml;charset=utf-8'}));
 try{
  const img=new Image();img.src=url;await img.decode();
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('preview_unavailable');ctx.drawImage(img,0,0,width,height);
  const png=canvas.toDataURL('image/png');if(!png.startsWith('data:image/png;base64,'))throw Error('preview_unavailable');
  const result='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+width+' '+height+'"><image width="'+width+'" height="'+height+'" href="'+png+'"/></svg>';
  if(result.length>=1000000)throw Error('preview_too_large');return result;
 }finally{URL.revokeObjectURL(url);}
}
// Called only after the existing Studio design validator. No storage or external requests.
export async function renderPayPreview(state,palette,geometry,render){
 const flat=renderCalibration(state,palette,geometry,render.pearls).replace('viewBox="29 67 136 143"','viewBox="33 73 131 136"');
 if(render.pigment==='flat')return {svg:await bounded(flat),mode:'flat'};
 if(render.pigment!=='natural')throw Error('invalid_render');
 try{return {svg:await bounded(naturalPreview(flat,state,palette)),mode:'natural'};}
 catch{return {svg:await bounded(flat),mode:'fallback'};}
}
