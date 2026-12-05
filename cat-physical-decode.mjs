// Server-only decoder contract. Dependency injected from an audited pinned runtime.
// Never expose bytes or native decoder diagnostics to clients.
import {assertStillImage} from './cat-physical-image-format.mjs';
const LIMIT=24000000,W=256,H=280,FORMATS={'image/png':'png','image/jpeg':'jpeg','image/webp':'webp'};
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
// Compare spatial block means of premultiplied RGBA, not hidden RGB under alpha=0.
// Tolerates browser/native resampling and one-pixel centering differences, not exact identity.
// Thresholds are deliberately fixed and versioned; no caller-controlled tolerance.
export function comparePhotoPixels(reference,actual){
 if(reference.length!==W*H*4||actual.length!==W*H*4)fail(422,'標準照片像素不符');
 let sum=0,active=0,peak=0,visible=0;
 for(let y=0;y<H;y+=8)for(let x=0;x<W;x+=8){
  const a=[0,0,0,0],b=[0,0,0,0];let n=0;
  for(let j=y;j<Math.min(y+8,H);j++)for(let i=x;i<Math.min(x+8,W);i++){const k=(j*W+i)*4,aa=reference[k+3],ba=actual[k+3];for(let c=0;c<3;c++){a[c]+=reference[k+c]*aa/255;b[c]+=actual[k+c]*ba/255}a[3]+=aa;b[3]+=ba;n++}
  visible+=a[3];if(Math.max(a[3],b[3])<n*2)continue;active++;
  const d=a.map((v,c)=>Math.abs(v-b[c])/n);sum+=d.reduce((s,v)=>s+v,0)/4;peak=Math.max(peak,...d);
 }
 if(visible<255*4||!active||sum/active>5||peak>55)fail(422,'標準照片與原始照片內容不符，請重新選擇原始照片');
 return true;
}
export async function decodePhotoPair(verified,reservation,sharp){
 if(typeof sharp!=='function')fail(503,'圖片解碼器尚未就緒');
 async function decode(obj,mime,width,height,normalized){
  if(!Buffer.isBuffer(obj?.bytes)||obj.mime!==mime||!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height>LIMIT)fail(422,'照片解碼資料不符');
  const opts={failOn:'warning',limitInputPixels:LIMIT,limitInputChannels:4,animated:false,sequentialRead:true};
  try{
   assertStillImage(obj.bytes,mime);
   const input=sharp(obj.bytes,opts),m=await input.metadata();
   if(m.format!==FORMATS[mime]||!Number.isSafeInteger(m.width)||!Number.isSafeInteger(m.height)||m.width*m.height>LIMIT||(m.pages??1)!==1||(m.channels??0)>4)fail(422,'照片格式、像素或影格不符');
   if(normalized&&(m.orientation??1)!==1)fail(422,'標準照片不可含旋轉方向');
   const {info,data}=await input.autoOrient().toColourspace('srgb').ensureAlpha().raw().timeout({seconds:15}).toBuffer({resolveWithObject:true});
   if(info.width!==width||info.height!==height||info.channels!==4||data.length!==width*height*4)fail(422,'實際照片尺寸與申報不符');
   return {meta:{width:info.width,height:info.height,format:m.format,orientation:m.orientation??1},data};
  }catch(e){if(e.status)throw e;fail(422,'照片無法完整解碼或含動畫影格')}
 }
 const source=await decode(verified.source,reservation.source_mime,reservation.source_width,reservation.source_height,false);
 const normalized=await decode(verified.normalized,'image/png',W,H,true);
 const {width,height}=source.meta,scale=Math.min(W/width,H/height);
 if(Math.min(width,height)*scale<1)fail(422,'照片比例過於狹長，請選擇適合校正的照片');
 let reference;
 try{reference=width===W&&height===H?source.data:await sharp(source.data,{raw:{width,height,channels:4},limitInputPixels:LIMIT}).resize(W,H,{fit:'contain',background:{r:0,g:0,b:0,alpha:0}}).raw().timeout({seconds:15}).toBuffer()}catch{fail(422,'無法重建標準照片')}
 comparePhotoPixels(reference,normalized.data);
 return {source:source.meta,normalized:normalized.meta,decoded:true,correspondenceVerified:true};
}
