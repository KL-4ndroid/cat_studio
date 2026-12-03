(function(root){'use strict';
const DEFAULT_RULES=Object.freeze({widthMm:10.339,thinMm:.35,smallMm:.55,colors:5,strokes:20,detailColors:7,detailStrokes:50,minCoverage:90,gradientReview:true,tabbyReview:true});
const RULE_FIELDS=Object.freeze([
 ['widthMm','貓頭正面寬度（mm）',5,30,.001],['thinMm','最低筆畫寬度（mm）',.1,2,.01],['smallMm','最小色區等效直徑（mm）',.1,3,.01],
 ['colors','單耳候選色提醒上限',1,100,1],['strokes','單耳筆畫提醒上限',1,120,1],['detailColors','單耳候選色加強覆核上限',1,100,1],['detailStrokes','單耳筆畫加強覆核上限',1,120,1],['minCoverage','最低可辨識覆蓋率（%）',50,100,1],
 ['gradientReview','提醒柔邊／漸層'],['tabbyReview','提醒虎斑']
].map(Object.freeze));
function validateRules(value){
 if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).length!==RULE_FIELDS.length)throw Error('製作規則欄位不符');
 const out={};
 for(const [key,label,min,max,step] of RULE_FIELDS){const v=value[key];if(min===undefined){if(typeof v!=='boolean')throw Error(label+' 格式不符')}else if(!Number.isFinite(v)||v<min||v>max||Math.abs(v/step-Math.round(v/step))>1e-7)throw Error(label+' 超出範圍或精度不符');out[key]=v}
 if(out.detailColors<out.colors||out.detailStrokes<out.strokes)throw Error('加強覆核上限不得低於一般提醒上限');
 return out;
}
async function fetchRules(){
 const response=await fetch('/api/studio?action=rules',{cache:'no-store',signal:AbortSignal.timeout(8000)});
 if(!response.ok)throw Error('製作規則暫時無法讀取');
 const data=await response.json();if(!Number.isInteger(data.revision)||data.revision<0||typeof data.configured!=='boolean'||data.configured!==(data.revision>0))throw Error('製作規則版本不符');
 return {revision:data.revision,configured:data.configured,rules:validateRules(data.rules),createdAt:data.createdAt||null};
}
function analyze(design, rules=DEFAULT_RULES) {
  // V1 heuristic only; dimensions are approximate CAT6 projection, not factory tolerances.
  const limits=validateRules(rules),scale=limits.widthMm/(115.96-27.04);
  const palette=new Map((design.palette||[]).map(p=>[p.id,p]));
  const ears=['left','right'].map(ear=>{
    const st=ear==='right'&&!design.same?design.right:design.left;
    if(!st||!Array.isArray(st.cols))throw Error('設計資料不完整');
    const unpaintedBase=st.unpaintedBase===true&&st.mode===1&&!st.muzzle&&!st.stripe;
    const ids=new Set(unpaintedBase?[]:[st.cols[0]]);
    for(const [key,value] of Object.entries(unpaintedBase?{}:st.zones||{})){
      if(key==='centerForehead'&&st.join!=='bridge'||key==='muzzle'&&!st.muzzle||key.endsWith('Cheek')&&st.finish==='soft')continue;
      ids.add(st.cols[Math.max(0,Math.min(Number(value)||0,st.mode-1))]);
    }
    if(st.stripe){
      const id=st.cols[Math.min(st.zones?.[st.join==='bridge'?'centerForehead':'leftForehead']??0,st.mode-1)];
      const main=palette.get(id),rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
      if(main&&/^#[0-9a-f]{6}$/i.test(main.hex)){
        const target=rgb(main.hex).map((v,i)=>Math.round(v*.35+rgb('#2b211c')[i]*.65));
        const candidates=[...palette.values()].filter(p=>p.enabled!==false&&/^#[0-9a-f]{6}$/i.test(p.hex));
        const dist=p=>rgb(p.hex).reduce((t,v,i)=>t+(v-target[i])**2,0);
        const nearest=candidates.sort((a,b)=>dist(a)-dist(b))[0];if(nearest)ids.add(nearest.id);
      }
    }
    let strokes=0,thin=0,small=0,erased=0;
    for(const op of st.drawing||[]){
      if(op.tool==='erase'){erased++;continue;}
      ids.add(op.color);strokes++;
      if(op.tool==='brush'&&Number.isFinite(op.width)&&op.width*scale<limits.thinMm)thin++;
      if(op.tool==='shape'&&Array.isArray(op.points)&&op.points.length>=3){
        let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
        for(const [x,y] of op.points){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);}
        if(Math.min(maxX-minX,maxY-minY)*scale<limits.smallMm)small++;
      }
    }
    const colors=[...ids].filter(id=>palette.has(id)).map(id=>palette.get(id));
    const gradient=st.mode>1&&(st.finish==='soft'||!!st.muzzle);
    const flags=[];
    if(thin)flags.push('細筆畫 '+thin+' 筆');
    if(small)flags.push('細小色塊 '+small+' 筆');
    if(colors.length>limits.colors)flags.push('候選色較多');
    if(strokes>limits.strokes)flags.push('手繪步驟較多');
    if(gradient&&limits.gradientReview)flags.push('柔邊／漸層需確認');
    if(st.stripe&&limits.tabbyReview)flags.push('虎斑細節需確認');
    return {ear,strokes,thin,small,erased,gradient,colors,flags,unpaintedBase};
  });
  const detail=ears.some(e=>e.thin||e.small||e.strokes>limits.detailStrokes||e.colors.length>limits.detailColors);
  const review=ears.some(e=>e.flags.length);
  return {version:'V1',level:detail?'細節需覆核':review?'需確認':'未發現明顯提醒',review,ears,limits,notice:'依設計筆畫與候選色初步分析，可能包含被覆蓋或擦除的筆畫，非實際製作保證。最終由工作室確認。'};
}
function measureVisible(rgba,mask,width,height,palette,mmPerPixel,rules=DEFAULT_RULES){
  const limits=validateRules(rules);
  const n=width*height;if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||n>300000||rgba.length!==n*4||mask.length!==n||!(mmPerPixel>0))throw Error('無效的圖案取樣');
  const unique=new Map();for(const p of palette){if(/^#[0-9a-f]{6}$/i.test(p.hex||'')){const hex=p.hex.toUpperCase();if(!unique.has(hex))unique.set(hex,{hex,names:[],rgb:[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))});unique.get(hex).names.push(p.name||p.id||hex);}}
  const colors=[...unique.values()];if(!colors.length||colors.length>100)throw Error('無有效色票');
  const labels=new Int16Array(n);labels.fill(-2);const counts=new Uint32Array(colors.length),cache=new Map();let total=0,unknown=0;
  for(let i=0;i<n;i++){if(mask[i]<250)continue;total++;const j=i*4,key=(rgba[j]<<16)|(rgba[j+1]<<8)|rgba[j+2];let label=cache.get(key);if(label===undefined){let best=Infinity,chosen=-1,tie=false;for(let k=0;k<colors.length;k++){const c=colors[k].rgb,d=(rgba[j]-c[0])**2+(rgba[j+1]-c[1])**2+(rgba[j+2]-c[2])**2;if(d<best){best=d;chosen=k;tie=false}else if(d===best)tie=true}label=best<=144&&!tie?chosen:-1;if(cache.size<8192)cache.set(key,label)}labels[i]=label;if(label<0)unknown++;else counts[label]++;}
  if(!total)throw Error('找不到貓咪頭範圍');
  const seen=new Uint8Array(n),queue=new Int32Array(n);let tiny=0,regions=0,boundary=0;const tinyArea=Math.PI*(limits.smallMm/2)**2,minPixels=4;
  for(let i=0;i<n;i++){const label=labels[i];if(label<0)continue;const x=i%width;if(x+1<width&&labels[i+1]>=0&&labels[i+1]!==label)boundary++;if(i+width<n&&labels[i+width]>=0&&labels[i+width]!==label)boundary++;
    if(seen[i])continue;let head=0,tail=1;queue[0]=i;seen[i]=1;
    while(head<tail){const j=queue[head++],xj=j%width;for(const k of [xj>0?j-1:-1,xj+1<width?j+1:-1,j-width,j+width]){if(k<0||k>=n||seen[k]||labels[k]!==label)continue;seen[k]=1;queue[tail++]=k}}
    if(tail>=minPixels){regions++;if(tail*mmPerPixel**2<tinyArea)tiny++}
  }
  return {coverage:(total-unknown)/total,colors:colors.map((p,i)=>({hex:p.hex,names:p.names,fraction:counts[i]/total,pixels:counts[i]})).filter(p=>p.pixels>=minPixels).sort((a,b)=>b.pixels-a.pixels),regions,tinyRegions:tiny,boundaryMm:boundary*mmPerPixel,unknownFraction:unknown/total};
}
async function analyzeArtwork(svg,palette,rules=DEFAULT_RULES,unpaintedBaseHex=null){
  const limits=validateRules(rules);
  // Sample the final composited artwork (including masks), not the brush history.
  const doc=new DOMParser().parseFromString(svg,'image/svg+xml'),head=doc.querySelector('clipPath#textureHead path')?.getAttribute('d');
  if(!head||doc.querySelector('parsererror'))throw Error('無法讀取設計輪廓');
  const w=420,h=390,canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)throw Error('無法取樣');
  const url=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
  try{const img=new Image();await new Promise((ok,no)=>{img.onload=ok;img.onerror=no;img.src=url});ctx.drawImage(img,0,0,w,h);const rgba=ctx.getImageData(0,0,w,h).data;
    ctx.clearRect(0,0,w,h);ctx.setTransform(3,0,0,3,0,0);ctx.fillStyle='#fff';ctx.fill(new Path2D(head));const raw=ctx.getImageData(0,0,w,h).data,mask=new Uint8Array(w*h);for(let i=0;i<mask.length;i++)mask[i]=raw[i*4+3];
    const visiblePalette=unpaintedBaseHex?[{name:'未上色底材',hex:unpaintedBaseHex},...palette]:palette;
    return measureVisible(rgba,mask,w,h,visiblePalette,limits.widthMm/(115.96-27.04)/3,limits);
  }finally{URL.revokeObjectURL(url)}
}
const api={DEFAULT_RULES,RULE_FIELDS,validateRules,fetchRules,analyze,measureVisible,analyzeArtwork};root.CatProductionCheck=api;if(typeof module!=='undefined')module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
