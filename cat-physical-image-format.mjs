// Bounded container walk shared by browser and server. Reject animation even when
// a decoder silently returns only the first frame. Full decoding remains mandatory.
export function assertStillImage(bytes,mime){
 const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes),v=new DataView(b.buffer,b.byteOffset,b.byteLength),tag=(i,n=4)=>String.fromCharCode(...b.subarray(i,i+n)),bad=()=>{throw Error('照片容器格式不符')},animated=()=>{throw Error('不支援動畫照片（APNG／Animated WebP）')};
 if(mime==='image/png'){
  if(b.length<45||![137,80,78,71,13,10,26,10].every((x,i)=>b[i]===x))bad();
  let i=8,ended=false;while(i+12<=b.length){const n=v.getUint32(i),t=tag(i+4);if(n>b.length-i-12)bad();if(['acTL','fcTL','fdAT'].includes(t))animated();i+=12+n;if(t==='IEND'){if(n!==0||i!==b.length)bad();ended=true;break}}
  if(!ended)bad();
 }else if(mime==='image/webp'){
  if(b.length<20||tag(0)!=='RIFF'||tag(8)!=='WEBP'||v.getUint32(4,true)+8!==b.length)bad();
  let i=12;while(i+8<=b.length){const t=tag(i),n=v.getUint32(i+4,true);if(n>b.length-i-8)bad();if(t==='ANIM'||t==='ANMF'||t==='VP8X'&&n>0&&(b[i+8]&2))animated();i+=8+n+(n&1)}if(i!==b.length)bad();
 }
}
