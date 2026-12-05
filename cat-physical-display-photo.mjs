// Server validates and re-encodes bounded, transparent display-only PNGs. No color correction.
import sharp from 'sharp';
import {createHash} from 'node:crypto';
import {assertStillImage} from './cat-physical-image-format.mjs';
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
export async function validateDisplayPNG(value){
 if(typeof value!=='string'||value.length>533336||!(/^[A-Za-z0-9+/]+={0,2}$/).test(value))fail(400,'照片格式或大小不符');
 const buf=Buffer.from(value,'base64');if(buf.length>400000||buf.toString('base64')!==value)fail(400,'照片格式或大小不符');
 try{
  assertStillImage(buf,'image/png');const input=sharp(buf,{failOn:'warning',limitInputPixels:256*280,limitInputChannels:4,animated:false});const m=await input.metadata();
  if(m.format!=='png'||m.width!==256||m.height!==280||!m.hasAlpha||(m.pages??1)!==1||(m.orientation??1)!==1)fail(422,'請使用標準透明背景 PNG');
  const {data,info}=await input.toColourspace('srgb').ensureAlpha().raw().timeout({seconds:8}).toBuffer({resolveWithObject:true});
  if(info.width!==256||info.height!==280||info.channels!==4)fail(422,'照片尺寸不符');
  let transparent=0,visible=0;for(let k=3;k<data.length;k+=4){if(data[k]<5)transparent++;if(data[k]>200)visible++}
  if(transparent<256*280*.04||visible<256*280*.06)fail(422,'照片必須包含去背貓咪及透明留白');
  const png=await sharp(data,{raw:{width:256,height:280,channels:4}}).png().timeout({seconds:8}).toBuffer();if(png.length>400000)fail(413,'展示照片過大');
  return {png:png.toString('base64'),sha256:createHash('sha256').update(png).digest('hex')};
 }catch(e){if(e.status)throw e;fail(422,'照片無法完整解碼')}
}
