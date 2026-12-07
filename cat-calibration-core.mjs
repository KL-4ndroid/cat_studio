import {makeInspirationState} from './cat-inspiration-v1.mjs';
export const HEX=/^#[0-9a-f]{6}$/i;
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
export function lab(h){if(!HEX.test(h))throw Error('invalid hex');const [r,g,b]=rgb(h).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4});const f=v=>v>216/24389?Math.cbrt(v):(24389/27*v+16)/116;const x=f((.4124564*r+.3575761*g+.1804375*b)/.95047),y=f(.2126729*r+.7151522*g+.072175*b),z=f((.0193339*r+.119192*g+.9503041*b)/1.08883);return [116*y-16,500*(x-y),200*(y-z)]}
// CIEDE2000, unit parametric weights (kL=kC=kH=1), D65 sRGB inputs.
export function deltaLab([l1,a1,b1],[l2,a2,b2]){
 const rad=x=>x*Math.PI/180,deg=x=>x*180/Math.PI,cos=x=>Math.cos(rad(x)),sin=x=>Math.sin(rad(x));
 const c1=Math.hypot(a1,b1),c2=Math.hypot(a2,b2),cm=(c1+c2)/2;
 const g=.5*(1-Math.sqrt(cm**7/(cm**7+25**7)));
 const ap1=(1+g)*a1,ap2=(1+g)*a2,cp1=Math.hypot(ap1,b1),cp2=Math.hypot(ap2,b2);
 const hue=(a,b)=>a===0&&b===0?0:(deg(Math.atan2(b,a))+360)%360;
 const h1=hue(ap1,b1),h2=hue(ap2,b2),dl=l2-l1,dc=cp2-cp1;
 let dh=h2-h1;if(cp1*cp2===0)dh=0;else if(dh>180)dh-=360;else if(dh< -180)dh+=360;
 const dH=2*Math.sqrt(cp1*cp2)*sin(dh/2),lm=(l1+l2)/2,cc=(cp1+cp2)/2;
 const hm=cp1*cp2===0?h1+h2:Math.abs(h1-h2)<=180?(h1+h2)/2:h1+h2<360?(h1+h2+360)/2:(h1+h2-360)/2;
 const t=1-.17*cos(hm-30)+.24*cos(2*hm)+.32*cos(3*hm+6)-.20*cos(4*hm-63);
 const sl=1+.015*(lm-50)**2/Math.sqrt(20+(lm-50)**2),sc=1+.045*cc,sh=1+.015*cc*t;
 const rt=-2*Math.sqrt(cc**7/(cc**7+25**7))*sin(60*Math.exp(-(((hm-275)/25)**2)));
 return Math.sqrt(Math.max(0,(dl/sl)**2+(dc/sc)**2+(dH/sh)**2+rt*(dc/sc)*(dH/sh)));
}
export function delta(a,b){return deltaLab(lab(a),lab(b))}
export function hexToHsl(h){if(!HEX.test(h))throw Error('invalid hex');const [r,g,b]=rgb(h).map(v=>v/255),max=Math.max(r,g,b),min=Math.min(r,g,b),d=max-min,l=(max+min)/2;let hue=0;if(d)hue=60*(max===r?((g-b)/d+6)%6:max===g?(b-r)/d+2:(r-g)/d+4);return [hue,d?d/(1-Math.abs(2*l-1))*100:0,l*100]}
export function hslToHex(h,s,l){if(![h,s,l].every(Number.isFinite))throw Error('invalid HSL');h=((h%360)+360)%360;s=Math.max(0,Math.min(100,s))/100;l=Math.max(0,Math.min(100,l))/100;const c=(1-Math.abs(2*l-1))*s,x=c*(1-Math.abs(h/60%2-1)),m=l-c/2;const a=h<60?[c,x,0]:h<120?[x,c,0]:h<180?[0,c,x]:h<240?[0,x,c]:h<300?[x,0,c]:[c,0,x];return '#'+a.map(v=>Math.round((v+m)*255).toString(16).padStart(2,'0')).join('').toUpperCase()}

export function nearest(h,palette){return palette.filter(p=>p.enabled!==false&&HEX.test(p.hex)).map(p=>({...p,distance:delta(h,p.hex)})).sort((a,b)=>a.distance-b.distance).slice(0,3)}
export function sample(data,w,h,x,y,r=4){if(data.length!==w*h*4||!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=w||y>=h)return null;const a=[];for(let yy=Math.max(0,y-r);yy<=Math.min(h-1,y+r);yy++)for(let xx=Math.max(0,x-r);xx<=Math.min(w-1,x+r);xx++){const i=(yy*w+xx)*4;if(data[i+3]>=245)a.push([data[i],data[i+1],data[i+2]])}if(a.length<5)return null;const l=c=>.2126*c[0]+.7152*c[1]+.0722*c[2];a.sort((a,b)=>l(a)-l(b));const k=Math.floor(a.length*.15),m=a.slice(k,a.length-k);return '#'+[0,1,2].map(j=>Math.round(m.reduce((s,c)=>s+c[j],0)/m.length).toString(16).padStart(2,'0')).join('').toUpperCase()}
const base={zones:Object.fromEntries(['leftEar','rightEar','leftForehead','rightForehead','centerForehead','leftCheek','rightCheek','muzzle'].map(k=>[k,0]))};
export function original(item,palette){return makeInspirationState(item,palette,base)}
export function regions(item,st,palette){const names=['左耳','右耳','左臉斑','右臉斑'];const labels=item.recipe.slice(0,4).flatMap((v,i)=>v?[names[i]]:[]);if(item.recipe[4])labels.push('虎斑 1','虎斑 2','虎斑 3');return [st.cols[0],...st.drawing.map(o=>o.color)].map((id,i)=>({label:i?labels[i-1]:'底色',originalId:id,pigmentId:id,displayHex:palette.find(p=>p.id===id).hex,sampleHex:null}))}
// Preserve original row indices; deleted rows are tombstones, new rows append.
export const MAX_PATTERNS=120;
export function rowOp(st,rows,i){if(i===0)return null;const r=rows[i],base=st.drawing[i-1];if(!r)return null;return base?{...base,points:r.points??base.points,width:r.width??base.width}:{tool:r.tool,points:r.points,width:r.width,color:r.pigmentId}}
export function newPattern(tool,points,width,pigment,label){if(!['brush','shape','erase'].includes(tool)||!validPoints(points)||(tool==='shape'&&points.length<3)||!Number.isFinite(width)||width<2||width>24||!pigment||pigment.enabled===false||!HEX.test(pigment.hex))throw Error('無效的花紋');return {label,originalId:pigment.id,pigmentId:pigment.id,displayHex:pigment.hex,sampleHex:null,tool,points:structuredClone(points),width}}
export function preview(st,palette,rows,display=true){const out=structuredClone(st),p=structuredClone(palette);if(rows.length<1+out.drawing.length||rows.length>MAX_PATTERNS+1)throw Error('region count mismatch');const ids=rows.map((r,i)=>{const pigment=palette.find(p=>p.id===r.pigmentId&&p.enabled!==false);if(!pigment||!HEX.test(r.displayHex))throw Error('invalid pigment or display');if(!display)return pigment.id;let id='calibration-preview-'+i;while(p.some(c=>c.id===id))id='_'+id;p.push({...pigment,id,hex:r.displayHex});return id});out.cols=[ids[0],ids[0],ids[0]];out.drawing=rows.flatMap((r,i)=>i===0||r.deleted?[]:[{...structuredClone(rowOp(st,rows,i)),color:ids[i]}]);return {state:out,palette:p}}
export function validRows(rows,base,palette){return Array.isArray(rows)&&rows.length>=base.length&&rows.length<=MAX_PATTERNS+1&&rows.every((r,i)=>{
 if(!r||!palette.some(p=>p.id===r.pigmentId&&p.enabled!==false)||!HEX.test(r.displayHex)||(r.sampleHex!==null&&!HEX.test(r.sampleHex))||(r.deleted!==undefined&&(i===0||typeof r.deleted!=='boolean'))||(r.points!==undefined&&(i===0||!validPoints(r.points)))||(r.width!==undefined&&(i===0||!Number.isFinite(r.width)||r.width<2||r.width>24)))return false;
 if(i<base.length)return r.originalId===base[i].originalId&&r.label===base[i].label&&r.tool===undefined;
 return typeof r.label==='string'&&r.label.length>0&&r.label.length<=40&&palette.some(p=>p.id===r.originalId)&&['brush','shape','erase'].includes(r.tool)&&validPoints(r.points)&&(r.tool!=='shape'||r.points.length>=3)&&Number.isFinite(r.width)&&r.width>=2&&r.width<=24;
})}
export function validPoints(points){return Array.isArray(points)&&points.length>=1&&points.length<=8192&&points.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&v>=-100&&v<=240))}
export function transformPoints(points,{dx=0,dy=0,sx=1,sy=1,angle=0}={}){
 if(!validPoints(points)||![dx,dy,sx,sy,angle].every(Number.isFinite)||sx<=0||sy<=0)throw Error('invalid transform');
 const x=points.map(p=>p[0]),y=points.map(p=>p[1]),cx=(Math.min(...x)+Math.max(...x))/2,cy=(Math.min(...y)+Math.max(...y))/2,r=angle*Math.PI/180,c=Math.cos(r),s=Math.sin(r),round=n=>Math.round(n*10)/10||0;
 const out=points.map(([a,b])=>{const u=(a-cx)*sx,v=(b-cy)*sy;return [round(cx+u*c-v*s+dx),round(cy+u*s+v*c+dy)]});
 if(!validPoints(out))throw Error('花紋超出可保存範圍');return out;
}
export function setPoint(points,index,x,y){if(!validPoints(points)||!Number.isInteger(index)||index<0||index>=points.length||![x,y].every(Number.isFinite))throw Error('invalid control point');const out=structuredClone(points);out[index]=[Math.round(x*10)/10||0,Math.round(y*10)/10||0];if(!validPoints(out))throw Error('控制點超出可保存範圍');return out}

// Audit saved calibration only; one sample per active painted row, never infer
// an unsampled area from its display hex. Erasures and tombstones are not colors.
export function calibrationColorAudit(model){
 if(!model||!Array.isArray(model.rows)||!model.rows.length||model.rows.length>121||!Array.isArray(model.palette)||!Array.isArray(model.originalDesign?.drawing))throw Error('invalid calibration model');
 const rows=[];for(let i=0;i<model.rows.length;i++){const row=model.rows[i];if(row.deleted||i>0&&rowOp(model.originalDesign,model.rows,i)?.tool==='erase')continue;
  const pigment=model.palette.find(p=>p.id===row.pigmentId);if(!pigment||!HEX.test(pigment.hex)||!HEX.test(row.displayHex)||row.sampleHex!==null&&!HEX.test(row.sampleHex))throw Error('invalid calibration color');
  rows.push({index:i,label:row.label,pigmentId:row.pigmentId,pigmentHex:pigment.hex,displayHex:row.displayHex,sampleHex:row.sampleHex,displayError:row.sampleHex===null?null:delta(row.sampleHex,row.displayHex),pigmentDifference:delta(pigment.hex,row.displayHex)});
 }
 const sampled=rows.filter(r=>r.displayError!==null),errors=sampled.map(r=>r.displayError);
 return {rows,total:rows.length,sampled:sampled.length,mean:errors.length?errors.reduce((a,b)=>a+b,0)/errors.length:null,max:errors.length?Math.max(...errors):null};
}
