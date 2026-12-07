// Private pre-render normalization. This validates raster bytes, NOT design correspondence.
import sharp from 'sharp';
import {assertStillImage} from './cat-physical-image-format.mjs';
import {sha256} from './cat-gallery-contract.mjs';
export const PREVIEW_SPEC=Object.freeze({width:1024,height:512,quality:90,maxInputBytes:2000000,maxOutputBytes:1000000});
export async function encodeGalleryPreview(bytes,mime){
 if(!Buffer.isBuffer(bytes)||bytes.length>PREVIEW_SPEC.maxInputBytes||!['image/png','image/webp'].includes(mime))throw Error('invalid_preview');
 assertStillImage(bytes,mime);
 const img=sharp(bytes,{failOn:'warning',limitInputPixels:1024*512,limitInputChannels:4,animated:false});
 const m=await img.metadata();
 if(m.format!==(mime==='image/png'?'png':'webp')||m.width!==1024||m.height!==512||(m.pages??1)!==1||(m.orientation??1)!==1)throw Error('invalid_preview_dimensions');
 const {data,info}=await img.toColourspace('srgb').ensureAlpha().raw().timeout({seconds:8}).toBuffer({resolveWithObject:true});
 if(info.width!==1024||info.height!==512||info.channels!==4)throw Error('invalid_preview');
 const webp=await sharp(data,{raw:{width:1024,height:512,channels:4}}).webp({quality:90,alphaQuality:100,effort:5}).timeout({seconds:8}).toBuffer();
 if(webp.length>PREVIEW_SPEC.maxOutputBytes)throw Error('preview_too_large');
 assertStillImage(webp,'image/webp');
 return {webp,hash:sha256(webp),width:1024,height:512};
}
