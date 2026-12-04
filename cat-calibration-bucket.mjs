// Bounded paint-bucket engine. Existing brush/shape/erase data only; no raster saved.
// Labels: -1 outside CAT6, 0 bare substrate, positive = source drawing row.
export const BUCKET_SCALE=3;
const reject=reason=>({kind:'reject',reason});
export function bucketRegion(labels,w,h,x,y,scale=1){
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w*h>200000||labels.length!==w*h||!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=w||y>=h||!Number.isFinite(scale)||scale<=0)return reject('outside');
 const start=y*w+x,value=labels[start];if(value<0)return reject('outside');if(value>0)return {kind:'recolor',row:value};
 const seen=new Uint8Array(w*h),queue=new Int32Array(w*h);let n=1;queue[0]=start;seen[start]=1;
 // Eight-neighbor flood: diagonal gaps are leaks too; no implicit auto-closing.
 for(let i=0;i<n;i++){const q=queue[i],xx=q%w,yy=Math.floor(q/w);
  for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dy)continue;const a=xx+dx,b=yy+dy;if(a<0||a>=w||b<0||b>=h)return reject('open');const k=b*w+a;if(labels[k]<0)return reject('open');if(!labels[k]&&!seen[k]){seen[k]=1;queue[n++]=k}}
 }
 if(n<scale*scale*2)return reject('tiny');
 // Trace directed lattice edges. One simple contour only: reject holes and ambiguous vertices.
 const stride=w+1,edges=new Map();let ambiguous=false;
 function edge(a,b){if(edges.has(a))ambiguous=true;else edges.set(a,b)}
 for(let i=0;i<n;i++){const q=queue[i],x=q%w,y=Math.floor(q/w),a=y*stride+x,b=a+1,c=a+stride+1,d=a+stride;
  if(y===0||!seen[q-w])edge(a,b);if(x===w-1||!seen[q+1])edge(b,c);if(y===h-1||!seen[q+w])edge(c,d);if(x===0||!seen[q-1])edge(d,a)
 }
 if(ambiguous||!edges.size)return reject('complex');
 const first=edges.keys().next().value,vertices=[];let p=first;
 do{if(!edges.has(p))return reject('complex');vertices.push([p%stride,Math.floor(p/stride)]);const next=edges.get(p);edges.delete(p);p=next}while(p!==first);
 if(edges.size)return reject('complex');
 const pts=vertices.filter((v,i)=>{const a=vertices[(i+vertices.length-1)%vertices.length],b=vertices[(i+1)%vertices.length];return (v[0]-a[0])*(b[1]-v[1])!==(v[1]-a[1])*(b[0]-v[0])}).map(v=>v.map(t=>Math.round(t/scale*100)/100));
 if(pts.length<3||pts.length>8192)return reject('complex');
 return {kind:'fill',points:pts,area:n/(scale*scale)};
}
function pathFor(op){const pts=op.points,path=new Path2D();path.moveTo(...pts[0]);if(pts.length===1)path.lineTo(pts[0][0]+.01,pts[0][1]);else for(const p of pts.slice(1))path.lineTo(...p);if(op.tool==='shape'&&pts.length>=3)path.closePath();return path}
export function rasterBucket(headPath,operations,pt,scale=BUCKET_SCALE){
 if(![2,3].includes(scale)||typeof headPath!=='string'||!Array.isArray(operations)||operations.length>120||!Array.isArray(pt)||!pt.every(Number.isFinite))return reject('outside');
 const w=140*scale,h=130*scale,canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return reject('unavailable');
 const labels=new Int16Array(w*h);ctx.setTransform(scale,0,0,scale,0,0);ctx.fillStyle='#000';ctx.strokeStyle='#000';ctx.lineCap='round';ctx.lineJoin='round';
 ctx.fill(new Path2D(headPath));let data=ctx.getImageData(0,0,w,h).data;for(let i=0;i<labels.length;i++)if(data[4*i+3]<254)labels[i]=-1;
 for(const {row,op} of operations){if(!Number.isInteger(row)||row<1||row>120||!op||!['brush','shape','erase'].includes(op.tool)||!Array.isArray(op.points)||!op.points.length||op.points.length>8192||!op.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&v>=-100&&v<=240))||!Number.isFinite(op.width)||op.width<2||op.width>24)return reject('invalid');
  ctx.clearRect(0,0,140,130);const path=pathFor(op);ctx.lineWidth=op.tool==='shape'?.5:op.width;if(op.tool==='shape'&&op.points.length>=3)ctx.fill(path);ctx.stroke(path);
  data=ctx.getImageData(0,0,w,h).data;for(let i=0;i<labels.length;i++)if(labels[i]>=0&&data[4*i+3]>=128)labels[i]=op.tool==='erase'?0:row;
 }
 return bucketRegion(labels,w,h,Math.floor(pt[0]*scale),Math.floor(pt[1]*scale),scale);
}
