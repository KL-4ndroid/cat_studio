// Shared trusted-render primitive. The caller owns the isolated, pinned browser context.
import assert from 'node:assert/strict';
import {validateDesign,renderIdentity} from './cat-gallery-contract.mjs';
import {encodeGalleryPreview} from './cat-gallery-preview.mjs';
import sharp from 'sharp';
// The approved original renderer intentionally uses flat substrate and skips
// pigment tiles for marks smaller than 3 units. Test the visible contract,
// not merely whether the natural display toggle was selected.
export function expectsPigmentTile(d){
 function eligible(o){
  if(o.tool==='erase')return false;
  if(o.tool!=='shape'||o.points.length<3)return o.width>=3;
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity,area=0;
  for(let i=0;i<o.points.length;i++){
   const [x,y]=o.points[i],q=o.points[(i+1)%o.points.length];
   minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);area+=x*q[1]-y*q[0];
  }
  return Math.min(maxX-minX,maxY-minY,Math.sqrt(Math.abs(area)/2))>=3;
 }
 return [d.left,d.same?d.left:d.right].some(st=>!(st.unpaintedBase===true&&st.mode===1&&!st.muzzle&&!st.stripe)||(st.drawing||[]).some(eligible));
}
export async function renderGalleryDesign(page,d,settings){
  const {snapshot,hash}=validateDesign(d);
  const image=await page.evaluate(async({snapshot,settings})=>{
   const svg=window.__galleryRenderFixture.svg(snapshot,settings);
   const uri=URL.createObjectURL(new Blob([svg],{type:'image/svg+xml;charset=utf-8'}));
   try{
    const img=new Image();await new Promise((resolve,reject)=>{img.onload=resolve;img.onerror=()=>reject(Error('render decode failed'));img.src=uri;});
    const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=512;const c=canvas.getContext('2d');c.drawImage(img,0,0,1024,512);
    return {data:canvas.toDataURL('image/png').split(',')[1],natural:svg.includes('data-pigment-profile="npr-02.2"'),nose:svg.includes('data-cat-nose'),svgBytes:svg.length};
   }finally{URL.revokeObjectURL(uri);}
  },{snapshot,settings});
  assert(image.nose,'original gold nose missing');assert.equal(image.natural,settings.pigment==='natural'&&expectsPigmentTile(snapshot),'original pigment tile contract');
  const png=Buffer.from(image.data,'base64'),out=await encodeGalleryPreview(png,'image/png');
  const p=await sharp(png).ensureAlpha().raw().toBuffer(),w=await sharp(out.webp).ensureAlpha().raw().toBuffer();
  assert.equal(p.length,w.length);let sum=0,nonBackground=0;
  for(let i=0;i<p.length;i+=4){for(let k=0;k<3;k++)sum+=Math.abs(p[i+k]-w[i+k]);assert.equal(p[i+3],w[i+3]);if(Math.abs(p[i]-245)+Math.abs(p[i+1]-241)+Math.abs(p[i+2]-232)>25)nonBackground++;}
  const mae=sum/(p.length*.75);assert(nonBackground>5000,'blank art');assert(mae<6,'WebP visual difference '+mae);
  return {webp:out.webp,mediaHash:out.hash,designHash:hash,renderIdentity:renderIdentity({designHash:hash,render:settings}),mae,svgBytes:image.svgBytes};
 }
