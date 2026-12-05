// V1.4b.2: explicit intake, immutable in-memory request for retry. No localStorage/IndexedDB writes.
(()=>{'use strict';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BUCKET='studio-physical-private';
window.CatStudioPhysicalUploadV1={mount({getToken,onUnauthorized,onCreated}){
 const $=id=>document.getElementById('physicalIntake'+id),name=$('Name'),file=$('File'),submit=$('Submit'),resetButton=$('Reset');
 let epoch=0,prepared=null,request=null,reservation=null,finalAttempt=false,working=false,preparing=false,urls=[],controller=null;
 const status=t=>$('Status').textContent=t;
 function controls(){name.disabled=working||!!request;file.disabled=working||!!request;submit.disabled=working||preparing||!prepared||!name.value.trim()||name.value.trim().length>60;resetButton.disabled=working;submit.textContent=working?'處理中…':request?'以同一預約重試':'建立雲端作品';}
 function clearImages(){for(const u of urls)URL.revokeObjectURL(u);urls=[];for(const k of ['Original','Normalized'])$(k).removeAttribute('src');$('Previews').hidden=true}
 function reset(hide=true){epoch++;controller?.abort();controller=null;prepared=null;request=null;reservation=null;finalAttempt=false;working=false;preparing=false;clearImages();file.value='';name.value='';$('Progress').hidden=true;$('Progress').value=0;status('');if(hide)document.getElementById('physicalIntake').hidden=true;controls()}
 function show(){document.getElementById('physicalIntake').hidden=false;controls()}
 function alive(e,t){return epoch===e&&getToken()===t&&!!t}
 function stage(n,t){$('Progress').hidden=false;$('Progress').value=n;status(t)}
 async function choose(){if(working||request)return;const e=++epoch,t=getToken(),f=file.files?.[0];prepared=null;clearImages();preparing=!!f;controls();if(!f){status('');return}status('正在轉換標準校正圖…');try{const {preparePhoto}=await import('/cat-physical-local.mjs');const p=await preparePhoto(f);if(!alive(e,t))return;prepared=p;urls=[URL.createObjectURL(p.source),URL.createObjectURL(p.normalized)];$('Original').src=urls[0];$('Normalized').src=urls[1];$('Previews').hidden=false;status('原圖 '+p.sourceWidth+' × '+p.sourceHeight+' · 校正圖 256 × 280。確認名稱與照片後再上傳。')}catch(err){if(alive(e,t))status(err.message||'照片無法讀取')}finally{if(alive(e,t)){preparing=false;controls()}}}
 async function api(action,body,e,t){const r=await fetch('/api/studio?action='+encodeURIComponent(action),{method:'POST',headers:{Authorization:'Bearer '+t,'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store',redirect:'error',signal:controller.signal});if(!alive(e,t))throw Error('操作已取消');if(r.status===401){onUnauthorized();throw Error('登入已失效')}const d=await r.json().catch(()=>null);if(!r.ok){const err=Error(r.status===503?'雲端上傳尚未啟用。':r.status===403?'沒有上傳權限。':typeof d?.error==='string'?d.error.slice(0,180):'雲端操作失敗（'+r.status+'）');err.status=r.status;throw err}return d}
 function capability(cap,id,fileName){const key='staging/'+id+'/'+fileName;const u=new URL(cap?.url);if(cap.key!==key||u.protocol!=='https:'||!/^[a-z0-9-]+\.supabase\.co$/.test(u.hostname)||u.port||u.username||u.password||u.pathname!=='/storage/v1/object/upload/sign/'+BUCKET+'/'+key||!u.searchParams.get('token')||Array.from(u.searchParams.keys()).length!==1||u.hash)throw Error('上傳連結不符');return u}
 async function put(url,blob){const r=await fetch(url.href,{method:'PUT',headers:{'Content-Type':blob.type,'x-upsert':'false'},body:blob,credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal});await r.body?.cancel().catch(()=>{});if(!r.ok&&![400,409].includes(r.status))throw Error('照片上傳失敗（'+r.status+'）');/* Duplicate is not success until server verifies exact bytes. */}
 function completed(d,id){if(d?.finalized!==true||d.reservationId!==id||d.work?.id!==id||!Number.isInteger(d.work.display_no)||d.work.display_no<20||d.work.normalized_sha!==request.normalizedSha)throw Error('作品建立回應不符，請以同一預約重試');return d.work.display_no}
 async function upload(){if(working||!prepared||!getToken())return;const t=getToken(),e=epoch,p=prepared;const n=name.value.trim();if(!n||n.length>60)return;working=true;controller=new AbortController();controls();
 try{if(!request)request={requestId:crypto.randomUUID(),name:n,sourceSha:p.sourceSha,normalizedSha:p.sha,mime:p.source.type,sourceBytes:p.source.size,width:p.sourceWidth,height:p.sourceHeight,normalizedBytes:p.normalized.size};
 controls();let d;
 if(finalAttempt&&reservation){stage(4,'核對上次建立結果…');try{d=await api('physical-finalize-upload',{reservationId:reservation},e,t)}catch(err){if(err.status!==409)throw err;/* Retry the same reservation, never create a second one. */}}
 if(!d){stage(0,'建立或恢復上傳預約…');const r=await api('physical-reserve-upload',request,e,t);if(!UUID.test(r?.reservationId||'')||r.finalized!==false||reservation&&r.reservationId!==reservation||!Number.isFinite(Date.parse(r.expiresAt))||Date.parse(r.expiresAt)<=Date.now())throw Error('上傳預約回應不符');reservation=r.reservationId;const src=capability(r.source,reservation,'original'),norm=capability(r.normalized,reservation,'normalized.png');if(src.origin!==norm.origin)throw Error('上傳連結來源不一致');
 stage(1,'傳送原始照片…');await put(src,p.source);if(!alive(e,t))return;
 stage(2,'傳送標準校正圖…');await put(norm,p.normalized);if(!alive(e,t))return;
 stage(3,'伺服器驗證照片內容…');const v=await api('physical-verify-upload',{reservationId:reservation},e,t);if(v?.reservationId!==reservation||v.bytesVerified!==true||v.decoded!==true||v.finalized!==false||v.source?.sha256!==request.sourceSha||v.normalized?.sha256!==request.normalizedSha)throw Error('照片驗證結果不符');
 stage(4,'建立永久雲端作品…');finalAttempt=true;d=await api('physical-finalize-upload',{reservationId:reservation},e,t)}
 const no=completed(d,reservation);if(!alive(e,t))return;reset(false);stage(5,'已建立作品 #'+String(no).padStart(2,'0')+'。');onCreated();
 }catch(err){if(alive(e,t))status((err.message||'操作失敗')+'；可保留照片以同一預約重試。')}finally{if(alive(e,t)){working=false;controller=null;controls()}}}
 file.onchange=()=>void choose();name.oninput=controls;submit.onclick=()=>void upload();resetButton.onclick=()=>{if(!working){if(request&&!window.confirm('清除本機選擇？已上傳的暫存照片不會立即刪除，且可能需要管理者清理。'))return;reset(false);show()}};
 return {show,reset,busy:()=>working||preparing,canClose:()=>!working&&!preparing&&(!request||window.confirm('收合後將清除本機上傳預約。已上傳的照片不會立即刪除，確定收合？'))};
}};
})();