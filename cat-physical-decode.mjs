// Server-only decoder contract. Dependency injected from an audited pinned runtime.
// Never expose bytes or native decoder diagnostics to clients.
const LIMIT=24000000,FORMATS={'image/png':'png','image/jpeg':'jpeg','image/webp':'webp'};
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
export async function decodePhotoPair(verified,reservation,sharp){
 if(typeof sharp!=='function')fail(503,'圖片解碼器尚未就緒');
 async function decode(obj,mime,width,height,normalized){
  if(!Buffer.isBuffer(obj?.bytes)||obj.mime!==mime||!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height>LIMIT)fail(422,'照片解碼資料不符');
  const opts={failOn:'warning',limitInputPixels:LIMIT,limitInputChannels:4,animated:false,sequentialRead:true};
  try{
   const input=sharp(obj.bytes,opts),m=await input.metadata();
   if(m.format!==FORMATS[mime]||!Number.isSafeInteger(m.width)||!Number.isSafeInteger(m.height)||m.width*m.height>LIMIT||(m.pages??1)!==1||(m.channels??0)>4)fail(422,'照片格式、像素或影格不符');
   if(normalized&&(m.orientation??1)!==1)fail(422,'標準照片不可含旋轉方向');
   // Oriented raw output forces full pixel decoding and verifies actual dimensions.
   const {info,data}=await input.autoOrient().toColourspace('srgb').ensureAlpha().raw().timeout({seconds:15}).toBuffer({resolveWithObject:true});
   if(info.width!==width||info.height!==height||info.channels!==4||data.length!==width*height*4)fail(422,'實際照片尺寸與申報不符');
   return {width:info.width,height:info.height,format:m.format,orientation:m.orientation??1};
  }catch(e){if(e.status)throw e;fail(422,'照片無法完整解碼')}
 }
 const source=await decode(verified.source,reservation.source_mime,reservation.source_width,reservation.source_height,false);
 const normalized=await decode(verified.normalized,'image/png',256,280,true);
 return {source,normalized,decoded:true};
}
