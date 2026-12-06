// PHOTO-05: private, immutable source archive; separate keys from calibration originals.
import sharp from 'sharp';
import {createHash} from 'node:crypto';
import {assertStillImage} from './cat-physical-image-format.mjs';
const BUCKET='studio-physical-private',MAX=12*1024*1024,PIXELS=24000000;
const ID=/^(0[1-9]|1[0-9])$/,HEX=/^[a-f0-9]{64}$/;
const fail=(status,message)=>{throw Object.assign(Error(message),{status})};
const int=(v,a,b)=>Number.isSafeInteger(v)&&v>=a&&v<=b;
const valid=(v)=>v&&typeof v.id==='string'&&ID.test(v.id)&&int(v.revision,1,20)&&typeof v.sha256==='string'&&HEX.test(v.sha256)&&int(v.bytes,20,MAX)&&['image/png','image/webp'].includes(v.mime)&&int(v.width,1,PIXELS)&&int(v.height,1,PIXELS)&&v.width*v.height<=PIXELS;
const key=(s,staging)=>'display-source'+(staging?'-staging':'')+'/'+s.id+'/'+s.revision+'/'+s.sha256+(s.mime==='image/png'?'.png':'.webp');
const digest=b=>createHash('sha256').update(b).digest('hex');
const auth=c=>({apikey:c.service,Authorization:'Bearer '+c.service});
const request=(c,path,init,fetcher)=>fetcher(c.url+'/storage/v1'+path,{...init,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(20000)});
export async function verifyDisplaySource(bytes,s){
 if(!valid(s)||!Buffer.isBuffer(bytes)||bytes.length!==s.bytes||digest(bytes)!==s.sha256)fail(422,'高畫質原圖內容與預約不符');
 try{
  assertStillImage(bytes,s.mime);
  const im=sharp(bytes,{failOn:'warning',limitInputPixels:PIXELS,limitInputChannels:4,animated:false}),meta=await im.metadata();
  if(meta.format!==(s.mime==='image/png'?'png':'webp')||!meta.hasAlpha||(meta.pages??1)!==1)fail(422,'原圖必須為已去背的靜態 PNG 或 WebP');
  const {data,info}=await im.rotate().toColourspace('srgb').ensureAlpha().raw().timeout({seconds:8}).toBuffer({resolveWithObject:true});
  if(info.width!==s.width||info.height!==s.height||info.channels!==4)fail(422,'原圖尺寸不符');
  let clear=0,solid=0;for(let i=3;i<data.length;i+=4){if(data[i]<5)clear++;if(data[i]>200)solid++}
  if(!clear||solid<100)fail(422,'原圖缺少透明背景或有效作品');
  return true;
 }catch(e){if(e.status)throw e;fail(422,'無法完整解碼高畫質原圖')}
}
async function read(c,s,staging,fetcher){
 let r;try{r=await request(c,'/object/authenticated/'+BUCKET+'/'+key(s,staging),{headers:{...auth(c),Accept:'application/octet-stream'}},fetcher)}catch{fail(502,'無法讀取原圖，請重試')}
 if([400,404].includes(r.status)){await r.body?.cancel().catch(()=>{});fail(409,'原圖尚未完整保存')}
 if(!r.ok||!r.body)fail(502,'無法讀取原圖');
 const reader=r.body.getReader(),chunks=[];let size=0,done=false;
 try{
  const mime=(r.headers.get('content-type')||'').split(';')[0],length=r.headers.get('content-length');
  if(![s.mime,'application/octet-stream'].includes(mime)||length!==null&&(!/^\d+$/.test(length)||Number(length)!==s.bytes))fail(422,'原圖 MIME 或大小不符');
  for(;;){const v=await reader.read();if(v.done){done=true;break}size+=v.value.byteLength;if(size>s.bytes)fail(422,'原圖超出申報大小');chunks.push(Buffer.from(v.value))}
  const bytes=Buffer.concat(chunks,size);if(size!==s.bytes||digest(bytes)!==s.sha256)fail(422,'原圖 SHA256 或大小不符');return bytes;
 }finally{if(!done)try{await reader.cancel()}catch{}reader.releaseLock()}
}
async function sign(c,s,upload,fetcher){
 const k=key(s,upload),path='/object/'+(upload?'upload/sign/':'sign/')+BUCKET+'/'+k;
 let r,d;try{r=await request(c,path,{method:'POST',headers:{...auth(c),'Content-Type':'application/json',...(upload?{'x-upsert':'false'}:{})},body:JSON.stringify(upload?{}:{expiresIn:60})},fetcher);d=await r.json()}catch{fail(502,'無法建立原圖連結')}
 if(!r.ok)fail(502,'無法建立原圖連結');
 let url;try{url=new URL(c.url+'/storage/v1'+(upload?d.url:d.signedURL))}catch{fail(502,'原圖連結不符')}
 if(url.origin!==c.url||url.pathname!=='/storage/v1'+path||!url.searchParams.get('token')||[...url.searchParams.keys()].length!==1||url.hash)fail(502,'原圖連結不符');
 return {key:k,url:url.href};
}
async function ensurePermanent(c,s,fetcher){
 let bytes;try{bytes=await read(c,s,false,fetcher)}catch(e){if(e.status!==409)throw e}
 if(!bytes){
  bytes=await read(c,s,true,fetcher);await verifyDisplaySource(bytes,s);
  let r;try{r=await request(c,'/object/'+BUCKET+'/'+key(s,false),{method:'POST',headers:{...auth(c),'Content-Type':s.mime,'x-upsert':'false'},body:bytes},fetcher)}catch{}
  if(r){await r.body?.cancel().catch(()=>{});if(!r.ok&&![400,409,429,500,502,503,504].includes(r.status))fail(502,'原圖永久儲存未完成')}
  bytes=await read(c,s,false,fetcher);
 }
 await verifyDisplaySource(bytes,s);
}
export async function displaySourceAction({c,a,req,action,call,payload},fetcher=fetch){
 if(a.role!=='owner')fail(403,'只有管理者可管理展示原圖');
 if(process.env.STUDIO_DISPLAY_PHOTOS_ENABLED!=='1')fail(503,'展示照片管理尚未啟用');
 const b=req.method==='POST'?payload(req):req.query;
 const id=b?.id,revision=req.method==='GET'?Number(b?.revision):b?.revision;
 if(typeof id!=='string'||!ID.test(id)||!int(revision,1,20))fail(400,'原圖版本不符');
 const rpc=(name,body)=>call(c,'/rest/v1/rpc/studio_display_source_'+name,{method:'POST',body:{p_actor:a.id,p_id:id,p_revision:revision,...body}});
 const checked=s=>{if(!valid(s)||s.id!==id||s.revision!==revision||typeof s.verified!=='boolean')fail(502,'原圖預約回應不符');return s};
 if(req.method==='POST'&&action==='display-photo-source-reserve'){
  const input={id,revision,sha256:b.sha256,bytes:b.bytes,mime:b.mime,width:b.width,height:b.height};if(!valid(input))fail(400,'原圖格式、大小或尺寸不符');
  const s=checked(await rpc('reserve',{p_sha:input.sha256,p_bytes:input.bytes,p_mime:input.mime,p_width:input.width,p_height:input.height}));
  if(Object.keys(input).some(k=>input[k]!==s[k]))fail(409,'既有原圖預約不符');
  return {source:s,upload:s.verified?null:await sign(c,s,true,fetcher)};
 }
 const raw=await rpc('status',{});if(!raw)fail(404,'此版本尚未保存高畫質原圖');const s=checked(raw);
 if(req.method==='POST'&&action==='display-photo-source-finalize'){
  if(b.sha256!==s.sha256)fail(409,'原圖版本不符');await ensurePermanent(c,s,fetcher);
  const result=checked(await rpc('confirm',{p_sha:s.sha256}));if(!result.verified||result.sha256!==s.sha256)fail(502,'原圖確認回應不符');return {source:result};
 }
 if(req.method==='GET'&&action==='display-photo-source-download'){
  if(!s.verified)fail(409,'原圖尚未完成驗證');return {source:s,download:await sign(c,s,false,fetcher)};
 }
 fail(404,'找不到原圖管理功能');
}
