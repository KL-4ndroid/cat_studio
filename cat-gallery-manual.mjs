// B: private bounded raster input; not a design correspondence verifier.
import {encodeGalleryPreview} from './cat-gallery-preview.mjs';
export async function normalizeManualCandidate(data,mime){
 if(typeof data!=='string'||data.length<4||data.length>900000||!['image/png','image/webp'].includes(mime))throw Error('invalid_preview');
 const raw=Buffer.from(data,'base64');
 if(raw.toString('base64')!==data||raw.length>675000)throw Error('invalid_preview');
 return encodeGalleryPreview(raw,mime);
}
