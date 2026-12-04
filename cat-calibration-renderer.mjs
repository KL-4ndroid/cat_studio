// Read-only CAT6 snapshot from index.html at ceb9e498490b0ace7dfd35fb41e50604cc63ae62. Drift checked by calibration test.
const DEFAULT_G={
 top:{x:70,y:25},mid:{x:70,y:48},bottom:{x:70,y:62},
 leftInner:{x:51,y:60},leftOuter:{x:22,y:68},rightInner:{x:98,y:60},rightOuter:{x:122,y:68},
 seamWave:5,gapWidth:11,bridgeWidth:9,
 leftEarDepth:48,rightEarDepth:48,
 leftCheek:{x:34,y:87,rx:16,ry:16},rightCheek:{x:106,y:87,rx:16,ry:16},
 muzzle:{x:70,y:81,rx:36,ry:27},stripeY:29,stripeLength:11,stripeSpread:10,stripeWidth:3.1,softness:4.1
};
const geomStorage='mb-catstudio-v3';
const clone=x=>JSON.parse(JSON.stringify(x));
const clamp=(v,min,max)=>Math.max(min,Math.min(max,Number(v)||0));
const geomControls=[
 {name:'中央分界',hint:'七個控制點可拖曳',open:true,items:[['top.x','額頭接縫 X',51,89,1],['top.y','接縫起點 Y',19,36,1],['mid.x','接縫中段 X',52,89,1],['mid.y','接縫中段 Y',36,56,1],['bottom.x','接縫終點 X',52,90,1],['bottom.y','接縫終點 Y',52,77,1],['seamWave','接縫彎曲度',0,13,.5],['gapWidth','中央留白寬度',0,23,1],['bridgeWidth','中央色橋寬度',3,24,1]]},
 {name:'額頭色塊下緣',hint:'左右高度／斜度',open:true,items:[['leftInner.x','左內側 X',38,65,1],['leftInner.y','左內側 Y',49,83,1],['leftOuter.x','左外側 X',18,39,1],['leftOuter.y','左外側 Y',50,86,1],['rightInner.x','右內側 X',80,108,1],['rightInner.y','右內側 Y',49,83,1],['rightOuter.x','右外側 X',106,124,1],['rightOuter.y','右外側 Y',50,86,1]]},
 {name:'左右耳尖色塊',hint:'耳朵深淺',items:[['leftEarDepth','左耳延伸深度',30,67,1],['rightEarDepth','右耳延伸深度',30,67,1]]},
 {name:'左右臉頰色塊',hint:'可縮小或取消',items:[['leftCheek.x','左頰位置 X',25,54,1],['leftCheek.y','左頰位置 Y',73,105,1],['leftCheek.rx','左頰寬度',0,26,1],['leftCheek.ry','左頰高度',0,26,1],['rightCheek.x','右頰位置 X',87,116,1],['rightCheek.y','右頰位置 Y',73,105,1],['rightCheek.rx','右頰寬度',0,26,1],['rightCheek.ry','右頰高度',0,26,1]]},
 {name:'布偶貓鼻口漸層',hint:'位置／寬度／濃淡',items:[['muzzle.x','漸層中心 X',52,88,1],['muzzle.y','漸層中心 Y',64,95,1],['muzzle.rx','漸層寬度',8,47,1],['muzzle.ry','漸層高度',8,38,1],['softness','色塊暈染程度',1,9,.1]]},
 {name:'額頭三條虎斑',hint:'僅顯示在額頭',items:[['stripeY','三條位置 Y',26,42,1],['stripeLength','條紋長度',4,18,1],['stripeSpread','條紋間距',5,16,1],['stripeWidth','條紋粗細',1,5,.1]]}
];
const fieldDefs=Object.fromEntries(geomControls.flatMap(g=>g.items.map(i=>[i[0],{label:i[1],min:i[2],max:i[3],step:i[4]}])));
function getField(g,path){return path.split('.').reduce((o,k)=>o[k],g)}
function setField(g,path,value){const p=path.split('.');let target=g;for(let i=0;i<p.length-1;i++)target=target[p[i]];const fd=fieldDefs[path];target[p.at(-1)]=clamp(value,fd.min,fd.max);}
function normalizedGeom(source){let g=clone(DEFAULT_G);if(!source||typeof source!=='object')return g;for(const k of Object.keys(fieldDefs)){let v;try{v=getField(source,k)}catch(_){}if(Number.isFinite(Number(v))&&v!==null&&v!==undefined)setField(g,k,v);}return g;}
let state, designPalette, designGeom;
const gNow=()=>designGeom;
const colorData=k=>designPalette.find(p=>p.id===k);
const availablePalette=()=>designPalette.filter(p=>p.enabled!==false);
function nearestColor(src){const a=availablePalette();const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));const c=rgb(src);return a.slice().sort((x,y)=>{const d=p=>rgb(p.hex).reduce((t,v,i)=>t+(v-c[i])**2,0);return d(x)-d(y);})[0];}
const unpaintedBaseHex='#E9D9C8';
const hasUnpaintedBase=st=>st.unpaintedBase===true&&st.mode===1&&!st.muzzle&&!st.stripe;
const colAt=i=>hasUnpaintedBase(state)?unpaintedBaseHex:colorData(state.cols[Math.max(0,Math.min(i,state.mode-1))]).hex;
const colorFor=k=>colAt(state.zones[k]);
function seamPath(g,reverse=false,offset=0){
 const a={x:g.top.x+offset,y:g.top.y},b={x:g.mid.x+offset,y:g.mid.y},c={x:g.bottom.x+offset,y:g.bottom.y},w=g.seamWave;
 if(!reverse)return `C ${a.x-w} ${a.y+10} ${b.x+w} ${b.y-10} ${b.x} ${b.y} C ${b.x-w} ${b.y+8} ${c.x+w} ${c.y-8} ${c.x} ${c.y}`;
 return `C ${c.x+w} ${c.y-8} ${b.x-w} ${b.y+8} ${b.x} ${b.y} C ${b.x+w} ${b.y-10} ${a.x-w} ${a.y+10} ${a.x} ${a.y}`;
}
function foreheadShapes(g,join){
 const delta=join==='gap'?g.gapWidth:0;
 const left=`M20 17 L${g.top.x-delta} ${g.top.y} ${seamPath(g,false,-delta)} C ${g.bottom.x-delta-8} ${g.bottom.y-6} ${g.leftInner.x+8} ${g.leftInner.y-6} ${g.leftInner.x} ${g.leftInner.y} Q ${g.leftOuter.x+13} ${g.leftOuter.y-6} ${g.leftOuter.x} ${g.leftOuter.y} L20 17Z`;
 const right=`M${g.top.x+delta} ${g.top.y} L122 17 L${g.rightOuter.x} ${g.rightOuter.y} Q ${g.rightOuter.x-13} ${g.rightOuter.y-6} ${g.rightInner.x} ${g.rightInner.y} C ${g.rightInner.x-9} ${g.rightInner.y-6} ${g.bottom.x+delta+8} ${g.bottom.y-6} ${g.bottom.x+delta} ${g.bottom.y} ${seamPath(g,true,delta)} Z`;
 // No seam gap in meet mode: both paths use exactly reverse-shared geometry.
 return [left,right];
}
function bridgeShape(g){const {top:a,mid:b,bottom:c}=g;const w=g.bridgeWidth;return `M${a.x-w} ${a.y} Q${b.x-w-2} ${b.y-8} ${c.x-w} ${c.y-5} Q${c.x} ${c.y+5} ${c.x+w} ${c.y-5} Q${b.x+w+2} ${b.y-8} ${a.x+w} ${a.y} Z`;}
function earShape(g,side){return side==='left'?`M20 9 Q37 6 53 12 L62 33 Q52 43 32 ${g.leftEarDepth} L20 ${g.leftEarDepth+3} Z`:`M88 11 Q101 4 122 8 L122 ${g.rightEarDepth+4} Q111 ${g.rightEarDepth-4} 94 42 L80 32 Z`}
function cheekShape(g,side){const a=side==='left'?g.leftCheek:g.rightCheek;return `<ellipse cx="${a.x}" cy="${a.y}" rx="${a.rx}" ry="${a.ry}" fill="${colorFor(side+'Cheek')}" />`;}
function tabbyShapes(g){const xs=[70-g.stripeSpread,70,70+g.stripeSpread];return xs.map((x,i)=>`M${x} ${g.stripeY} Q${x+(i===0?3:i===2?-3:0)} ${g.stripeY+g.stripeLength*.55} ${x+(i===0?4:i===2?-4:0)} ${g.stripeY+g.stripeLength}`);}
const headPath='M38.08 15.71 Q38.67 15.62 39.33 15.67 Q40.00 15.71 41.58 16.71 Q43.17 17.71 47.23 21.81 Q51.29 25.92 54.44 29.56 Q57.58 33.21 59.12 33.62 Q60.67 34.04 67.21 33.79 Q73.75 33.54 77.00 34.12 Q80.25 34.71 81.92 34.75 Q83.58 34.79 84.33 34.50 Q85.08 34.21 88.38 31.29 Q91.67 28.38 95.75 25.75 Q99.83 23.12 102.17 22.29 Q104.50 21.46 105.42 21.42 Q106.33 21.38 107.35 21.81 Q108.38 22.25 109.08 23.46 Q109.79 24.67 110.12 27.96 Q110.46 31.25 110.54 36.00 Q110.62 40.75 110.21 46.21 Q109.79 51.67 109.92 52.75 Q110.04 53.83 112.67 61.04 Q115.29 68.25 115.62 71.50 Q115.96 74.75 115.83 77.00 Q115.71 79.25 115.29 81.29 Q114.88 83.33 113.42 86.33 Q111.96 89.33 110.02 91.77 Q108.08 94.21 105.67 95.96 Q103.25 97.71 101.54 98.54 Q99.83 99.38 97.88 99.96 Q95.92 100.54 89.54 101.54 Q83.17 102.54 73.88 102.67 Q64.58 102.79 62.50 102.71 Q60.42 102.62 55.33 101.92 Q50.25 101.21 47.12 100.42 Q44.00 99.62 41.12 98.21 Q38.25 96.79 36.02 94.90 Q33.79 93.00 32.08 90.79 Q30.38 88.58 29.38 86.33 Q28.38 84.08 27.75 81.04 Q27.12 78.00 27.08 75.83 Q27.04 73.67 27.33 71.17 Q27.62 68.67 28.29 66.33 Q28.96 64.00 30.79 59.88 Q32.62 55.75 33.29 53.54 Q33.96 51.33 34.08 49.71 Q34.21 48.08 33.71 40.29 Q33.21 32.50 33.79 27.25 Q34.38 22.00 35.33 19.50 Q36.29 17.00 36.90 16.40 Q37.50 15.79 38.08 15.71 Z';
function hexMix(a,b,t){const parse=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));const A=parse(a),B=parse(b);return '#'+A.map((x,i)=>Math.round(x*(1-t)+B[i]*t).toString(16).padStart(2,'0')).join('');}
function stripeColor(){const main=state.join==='bridge'?colorFor('centerForehead'):colorFor('leftForehead');return nearestColor(hexMix(main,'#2b211c',.65));}
function drawingMarkup(id,ops){let art='',defs='';for(let i=0;i<(ops||[]).length;i++){const o=ops[i];const pts=o.points;const d=pts.map((p,j)=>`${j?'L':'M'}${p[0]} ${p[1]}`).join(' ')+(o.tool==='shape'&&pts.length>=3?' Z':pts.length===1?' l.01 0':'');const color=colorData(o.color).hex;const stroke=`<path d="${d}" fill="${o.tool==='shape'&&pts.length>=3?color:'none'}" stroke="${color}" stroke-width="${o.tool==='shape'?0.5:o.width}" stroke-linecap="round" stroke-linejoin="round"/>`;if(o.tool==='erase'){const mid=id+'erase'+i;defs+=`<mask id="${mid}" maskUnits="userSpaceOnUse" x="0" y="0" width="140" height="130"><rect width="140" height="130" fill="white"/><path d="${d}" fill="none" stroke="black" stroke-width="${o.width}" stroke-linecap="round" stroke-linejoin="round"/></mask>`;art=`<g mask="url(#${mid})">${art}</g>`;}else art+=stroke;}return `<defs>${defs}</defs>${art}`;}
// SVG coordinates are illustrative: CAT6 width 88.8 units / 10.34mm; V24 radius .628mm, spacing 1.284mm.
// Three pearls are centered under the chin and independent of the pigment/drawing clip.
function pearlMarkup2D(id){
 const cx=71.5,cy=105.3,r=5.4,spacing=11.03,grad=id+'pearl2d';
 return `<g data-pearl2d="" pointer-events="none" aria-hidden="true"><defs><radialGradient id="${grad}" cx="32%" cy="25%" r="75%"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".38" stop-color="#F8F5EC"/><stop offset=".75" stop-color="#DFD9CC"/><stop offset="1" stop-color="#BEB6A8"/></radialGradient></defs>${[-1,0,1].map(i=>`<circle cx="${(cx+i*spacing).toFixed(2)}" cy="${cy}" r="${r}" fill="url(#${grad})" stroke="#B8AFA1" stroke-width=".28"/>`).join('')}</g>`;
}
function paintCat(id,x,{texture=false,headOnly=false,pearls=false}={}){
 let forehead='';
 const g=gNow();
 const [left,right]=foreheadShapes(g,state.join);
 if(state.finish==='soft'){
  // Ragdoll/point-cat: ear tips fade naturally into the base enamel color.
  forehead=`<g filter="url(#softMark)">
   <path d="M19 4 Q38 0 60 12 Q68 23 61 39 Q53 52 22 ${g.leftEarDepth+7} L19 4Z" fill="${colorFor('leftEar')}" opacity=".91"/>
   <path d="M82 12 Q104 0 124 4 L124 ${g.rightEarDepth+7} Q89 51 81 39 Q74 22 82 12Z" fill="${colorFor('rightEar')}" opacity=".91"/>
   <path d="${left}" fill="${colorFor('leftForehead')}" opacity=".29"/>
   <path d="${right}" fill="${colorFor('rightForehead')}" opacity=".29"/>
  </g>`;
 }else{
  forehead=`<path d="${earShape(g,"left")}" fill="${colorFor('leftEar')}"/>
  <path d="${earShape(g,"right")}" fill="${colorFor('rightEar')}"/>
  <path d="${left}" fill="${colorFor('leftForehead')}"/>
  <path d="${right}" fill="${colorFor('rightForehead')}"/>`;
 }
 if(state.join==='bridge'){
  forehead+=`<path d="${bridgeShape(g)}" fill="${colorFor('centerForehead')}" opacity="${state.finish==='soft'?.44:1}" ${state.finish==='soft'?'filter="url(#softMark)"':''}/>`;
 }
 const noseGradient=state.muzzle?`<ellipse cx="${g.muzzle.x}" cy="${g.muzzle.y}" rx="${g.muzzle.rx}" ry="${g.muzzle.ry}" fill="url(#${id}noseGrad)" filter="url(#noseSoft)" opacity="${state.muzzle===1?.72:1}"/>`:'';
 let stripes='';
 if(state.stripe){
  const stroke=stripeColor().hex;
  stripes=`<g stroke="${stroke}" stroke-width="${state.stripe===1?g.stripeWidth*.75:g.stripeWidth}" fill="none" stroke-linecap="round" opacity="${state.stripe===1?.46:.73}">${tabbyShapes(g).map(d=>`<path d="${d}"/>`).join('')}</g>`;
 }
 const markings=`${forehead}
    ${state.finish==='solid'?`${cheekShape(g,"left")}${cheekShape(g,"right")}`:''}
    ${noseGradient}
    ${stripes}
    ${drawingMarkup(id,state.drawing)}`;
 const noseDefinition=`<radialGradient id="${id}noseGrad" cx="50%" cy="46%" r="75%">
    <stop offset="0%" stop-color="${colorFor('muzzle')}" stop-opacity=".86"/>
    <stop offset="40%" stop-color="${colorFor('muzzle')}" stop-opacity=".58"/>
    <stop offset="72%" stop-color="${colorFor('muzzle')}" stop-opacity=".14"/>
    <stop offset="100%" stop-color="${colorFor('muzzle')}" stop-opacity="0"/>
   </radialGradient>`;
 if(texture){
  return `<svg xmlns="http://www.w3.org/2000/svg" width="840" height="780" viewBox="0 0 140 130">
   <defs>
    <clipPath id="textureHead"><path d="${headPath}"/></clipPath>
    ${noseDefinition}
    <filter id="softMark" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${g.softness}"/></filter>
    <filter id="noseSoft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.5"/></filter>
   </defs>
   <rect width="140" height="130" fill="${colAt(0)}"/>
   <g clip-path="url(#textureHead)">${markings}</g>
  </svg>`;
 }
 return `<g transform="translate(${x} 55) scale(1.38)">
  ${headOnly?'':`<ellipse cx="72" cy="120" rx="48" ry="5" fill="#6d695f" opacity=".075"/>
  <path d="M67 92 L67 110 Q67 119 73 119 Q79 119 79 109 L79 92" fill="url(#gold)" stroke="#b18843" stroke-width=".8"/>
  <path d="M69 104 L69 110 Q70 113 73 113" fill="none" stroke="#fff5bf" stroke-width="1.4" opacity=".65"/>
  <ellipse cx="71" cy="27" rx="14" ry="6.5" fill="none" stroke="#b68e50" stroke-width="5.3"/>
  <ellipse cx="71" cy="27" rx="14" ry="6.5" fill="none" stroke="url(#gold)" stroke-width="3.4"/>`}
  <defs><clipPath id="${id}clip"><path d="${headPath}"/></clipPath>
   ${noseDefinition}
  </defs>
  <g filter="url(#shadow)">
   <path d="${headPath}" fill="${colAt(0)}"/>
   <g clip-path="url(#${id}clip)">
    ${markings}
    <path d="M35 48 Q43 31 54 33" stroke="white" stroke-width="3.2" opacity=".30" fill="none" stroke-linecap="round"/>
    <path d="M88 32 Q98 35 105 48" stroke="white" stroke-width="2.5" opacity=".20" fill="none" stroke-linecap="round"/>
    <path d="M35 87 Q60 106 91 91" stroke="white" stroke-width="4.1" opacity=".17" fill="none" stroke-linecap="round"/>
    <path d="M28 60 Q24 83 42 94" stroke="#fff" stroke-width="2.5" opacity=".16" fill="none"/>
   </g>
   <path d="${headPath}" fill="none" stroke="#c6bfae" stroke-width=".75" opacity=".6"/>
   <path data-cat-nose="" transform="translate(70.7 80) scale(2.16 1.9) translate(-70 -67)" d="M65.6 65.7 Q65.6 63.8 70 63.8 Q74.4 63.8 74.4 65.7 C74.4 67.9 71.1 70.7 70 70.7 C68.9 70.7 65.6 67.9 65.6 65.7Z" fill="url(#gold)" stroke="#ae803e" stroke-width=".48"/>
   <ellipse transform="translate(70.7 80) scale(2.16 1.9) translate(-70 -67)" cx="68.5" cy="65.3" rx="2.1" ry="1.2" fill="#fff0ba" opacity=".95"/>
  </g>
  ${pearls?pearlMarkup2D(id):''}
 </g>`;
}

export const normalizeGeometry=normalizedGeom;
export function renderCalibration(st,palette,geometry,pearls=true){state=st;designPalette=palette;designGeom=normalizedGeom(geometry);try{return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="29 67 136 143" role="img" aria-label="CAT6 花色預覽"><defs>
  <linearGradient id="gold" x1="0" y1="0" x2="1" y2=".5"><stop offset="0" stop-color="#a96e2a"/><stop offset=".24" stop-color="#f5d987"/><stop offset=".52" stop-color="#bc8739"/><stop offset=".78" stop-color="#f9e5a4"/><stop offset="1" stop-color="#a97436"/></linearGradient>
  <radialGradient id="back" cx=".5" cy=".44" r=".8"><stop offset="0" stop-color="#fffdfa"/><stop offset="1" stop-color="#f5f3ec"/></radialGradient>
  <filter id="shadow" x="-30%" y="-25%" width="165%" height="175%"><feDropShadow dx="1.8" dy="5" stdDeviation="3" flood-color="#796753" flood-opacity=".17"/></filter>
  <filter id="softMark" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${gNow().softness}"/></filter>
  <filter id="noseSoft" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="1.5"/></filter></defs>${paintCat('calibrationCat',0,{headOnly:true,pearls})}</svg>`;}finally{state=designPalette=designGeom=null;}}
