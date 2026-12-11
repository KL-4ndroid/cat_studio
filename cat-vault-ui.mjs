// COLLECTION private code UI. Explicit opt-in to local bearer credential storage.
// No code in URL, ordinary design JSON, analytics, logs or account storage.
import {digest} from './cat-gallery-client.mjs';
const STORAGE='cat-private-vault-codes-v1';
const codePattern=/^CAT1\.[a-f0-9-]{36}\.[A-Za-z0-9_-]{43}$/;
const errText={not_found:'找不到這份私人收藏，或保管碼已失效。',rate_limited:'操作次數已達上限，請稍後再試。',collection_full:'收藏容量已達上限，請保留本機設計。',request_conflict:'登入或作品狀態已變更，請重新確認。',unauthorized:'請重新登入。',network_error:'尚未確認結果，請保留同一組保管碼並重試。'};
export function newVaultCode(){
 const token=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
 return 'CAT1.'+crypto.randomUUID()+'.'+token;
}
export async function vaultKey(snap){return digest(new TextEncoder().encode(JSON.stringify(['cat-vault-local-v1',snap])));}
function read(){
 try{const value=JSON.parse(localStorage.getItem(STORAGE)||'{}');return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,typeof v==='string'?{code:v,confirmed:true}:v]).filter(([k,v])=>/^[a-f0-9]{64}$/.test(k)&&v&&typeof v.code==='string'&&codePattern.test(v.code)&&typeof v.confirmed==='boolean').slice(0,30));}catch{return {};}
}
function store(key,code,confirmed=false){
 try{const records=read();if(code){if(!records[key]&&Object.keys(records).length>=30)return false;records[key]={code,confirmed};}else delete records[key];localStorage.setItem(STORAGE,JSON.stringify(records));return true;}catch{return false;}
}
export function mountVaultUI({request,identity,writeEnabled,claim,openCopy,onChange}){
 const memory=new Map(),dialog=document.createElement('dialog');dialog.className='cat-vault-dialog';dialog.setAttribute('aria-labelledby','catVaultTitle');
 dialog.innerHTML='<h3 id="catVaultTitle">私人保管碼</h3><p id="catVaultIntro"></p><label for="catVaultCode">保管碼</label><input id="catVaultCode" type="password" autocomplete="off" autocapitalize="none" spellcheck="false" maxlength="100"><div class="cat-vault-actions"><button type="button" id="catVaultReveal">顯示保管碼</button><button type="button" id="catVaultCopy">複製</button><button type="button" id="catVaultDownload">下載憑證</button></div><label id="catVaultRememberRow"><input type="checkbox" id="catVaultRemember">記住在此裝置（共用裝置不建議）</label><label id="catVaultBackupRow"><input type="checkbox" id="catVaultBackup">我已妥善保存保管碼，或同意記住在此裝置。</label><p id="catVaultStatus" role="status" aria-live="polite"></p><div class="cat-vault-actions"><button type="button" id="catVaultResume">使用已備份的保管碼重試</button><button type="button" id="catVaultCreate">私人雲端保存</button><button type="button" id="catVaultRead">找回貓咪</button><button type="button" id="catVaultOpen" hidden>開啟本機副本</button><button type="button" id="catVaultClaim">加入我的帳號</button><button type="button" id="catVaultForget">清除此裝置保管碼</button><button type="button" id="catVaultRevoke">撤銷私人保存</button><button type="button" id="catVaultClose">關閉</button></div>';
 document.body.append(dialog);
 const q=id=>dialog.querySelector('#catVault'+id),status=s=>{q('Status').textContent=s;},field=q('Code');
 let generation=0,current=null,key=null,snapshot=null,found=null,mode='find',busy=false,confirmed=false,trigger=null,resuming=false;
 function close(){
  generation++;field.value='';field.type='password';q('Reveal').textContent='顯示保管碼';found=null;current=null;key=null;snapshot=null;confirmed=false;resuming=false;
  if(dialog.open)dialog.close();
 }
 function clear(){close();memory.clear();}
 function sync(){
  const editing=mode==='create'&&!confirmed,stored=!!key&&read()[key]?.code===current;
  q('Create').hidden=!editing||!writeEnabled;q('Resume').hidden=!editing||!writeEnabled||!snapshot||!!read()[key];q('Resume').disabled=busy;q('BackupRow').hidden=!editing;q('RememberRow').hidden=mode==='find'||(!confirmed&&!writeEnabled);
  q('Read').hidden=editing;q('Claim').hidden=editing||!identity()||!writeEnabled;q('Forget').hidden=!stored;
  q('Revoke').hidden=editing||mode==='find'&&!found;q('Open').hidden=!found;
  q('Copy').hidden=q('Download').hidden=mode==='find'&&!found;
  field.readOnly=busy||(mode!=='find'&&!resuming);q('Remember').disabled=q('Backup').disabled=busy;q('Create').disabled=busy||!writeEnabled||!snapshot||!current||!(q('Backup').checked||q('Remember').checked);
  for(const id of ['Read','Claim','Forget','Revoke','Open','Close'])q(id).disabled=busy;
 }
 async function run(fn){if(busy)return;const g=generation;busy=true;sync();try{await fn(g);}catch(e){if(g===generation)status(errText[e?.code]||'服務暫時無法使用，請保留原稿及保管碼。');}finally{busy=false;if(g===generation)sync();}}
 function active(g){if(g!==generation||!dialog.open||document.visibilityState==='hidden')throw Object.assign(Error('request_conflict'),{code:'request_conflict'});}
 function currentCode(){const code=field.value.trim();if(!codePattern.test(code))throw Object.assign(Error('not_found'),{code:'not_found'});return code;}
 function start(which,source){
  if(busy)return false;close();trigger=source;mode=which;q('Backup').checked=false;q('Remember').checked=false;status('');dialog.showModal();return true;
 }
 function setRecord(code){current=code;field.value=code;}
 function remember(g){active(g);if(key&&confirmed){if(q('Remember').checked){if(!store(key,current,true)){status('無法記住在此裝置，請另外下載或複製保管碼。');return false;}}else if(read()[key]?.code===current&&!store(key,null)){status('無法清除本機紀錄，請檢查瀏覽器設定。');return false;}}return true;}
 async function openFor(snap,source){
  if(!start('create',source))return;const g=generation;q('Intro').textContent='只保存這隻貓咪的私人設計，不投稿、不公開。私人保存有效期 365 天，請保留本機設計檔；保管碼等同作品存取權限。';
  field.value='';sync();
  try{const k=await vaultKey(snap);active(g);key=k;snapshot=snap;const old=memory.get(k),saved=read()[k];confirmed=saved?.confirmed===true||old?.confirmed===true;if(!confirmed&&!writeEnabled){status('目前暫停新增私人保存。既有保管碼仍可找回或撤銷。');sync();return;}setRecord(saved?.code||old?.code||newVaultCode());memory.set(k,{code:current,confirmed,attempted:!!saved||!!old?.attempted||confirmed});q('Remember').checked=!!saved;status(confirmed?'已建立私人保存，請妥善保管。':saved||old?.attempted?'上次保存結果尚未確認，請用同一組保管碼重試。':'先保存保管碼，再明確按下私人雲端保存。');sync();q('Reveal').focus();}catch{if(g===generation)status('無法準備保管碼。');}
 }
 function openFind(source){if(!start('find',source))return;q('Intro').textContent='輸入 CAT1 開頭的私人保管碼。舊藝廊管理碼請使用原藝廊管理入口。';sync();field.focus();}
 q('Reveal').onclick=()=>{field.type=field.type==='password'?'text':'password';q('Reveal').textContent=field.type==='password'?'顯示保管碼':'隱藏保管碼';};
 q('Copy').onclick=()=>run(async g=>{const code=currentCode();await navigator.clipboard.writeText(code);active(g);status('已複製保管碼。');});
 q('Download').onclick=()=>run(async g=>{const code=currentCode();active(g);const url=URL.createObjectURL(new Blob([code+'\n請妥善保管，勿公開分享。\n'],{type:'text/plain'}));const a=document.createElement('a');a.href=url;a.download='CAT-LAB-private-code.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('已發起私人憑證下載。');});
 q('Resume').onclick=()=>{if(busy||confirmed||!snapshot)return;resuming=true;field.value='';current=null;q('Backup').checked=false;status('貼上當初備份的保管碼，再勾選備份確認並重試原作品。');sync();field.focus();};
 q('Backup').onchange=sync;q('Remember').onchange=()=>{if(confirmed)remember(generation);sync();};
 q('Create').onclick=()=>run(async g=>{if(!writeEnabled||!snapshot||confirmed||!(q('Backup').checked||q('Remember').checked))return;const code=currentCode();current=code;resuming=false;if(q('Remember').checked&&!store(key,code,false)){status('本機儲存失敗。請先下載或複製保管碼，取消記住後再重試。');return;}memory.set(key,{code,confirmed:false,attempted:true});const v=await request('vault-create',{...snapshot,code});active(g);if(v.status!=='saved'||v.id!==code.split('.')[1])throw Error('invalid receipt');confirmed=true;memory.set(key,{code,confirmed:true});const ok=remember(g);if(ok)status('私人保存成功，可使用此碼找回。有效期限至 '+new Date(v.expiresAt).toLocaleDateString('zh-TW')+'。');onChange();});
 field.addEventListener('input',()=>{if(mode==='find'){found=null;sync();}else if(resuming){current=codePattern.test(field.value.trim())?field.value.trim():null;sync();}});
 q('Read').onclick=()=>run(async g=>{const code=currentCode();const v=await request('vault-read',{code});active(g);if(v.id!==code.split('.')[1])throw Error('invalid receipt');found=v;status('找到「'+v.name+'」，可開啟本機副本或加入帳號。');});
 q('Open').onclick=()=>run(async g=>{if(!found)return;const data=found;dialog.close();field.value='';await openCopy(data,async()=>{if(g!==generation||document.visibilityState==='hidden')throw Error('changed');});close();});
 q('Claim').onclick=()=>run(async g=>{const code=currentCode();if(!writeEnabled||!identity())throw Object.assign(Error('unauthorized'),{code:'unauthorized'});if(!window.confirm('將這隻貓咪加入目前登入的帳號？認領後原訪客保管碼將失效。'))return;const v=await claim(code);active(g);if(!['claimed','already_joined'].includes(v.status))throw Error('invalid receipt');if(key){memory.delete(key);store(key,null);}for(const [k,record] of Object.entries(read()))if(record.code===code)store(k,null);for(const [k,record] of memory)if(record.code===code)memory.delete(k);const linked=snapshot;close();onChange(linked,v);});
 q('Forget').onclick=()=>{if(key){if(!window.confirm('清除本機保管碼？雲端作品仍保留，請先備份這組碼，否則可能無法找回。'))return;if(store(key,null)){memory.delete(key);close();onChange();if(trigger?.isConnected)trigger.focus();}else status('無法清除本機紀錄。');sync();}};
 q('Revoke').onclick=()=>run(async g=>{if(!window.confirm('撤銷私人雲端保存？保管碼將失效，本機原稿不會刪除。'))return;const code=currentCode();const v=await request('vault-revoke',{code});active(g);if(v.status!=='revoked')throw Error('invalid receipt');if(key){memory.delete(key);store(key,null);}for(const [k,record] of Object.entries(read()))if(record.code===code)store(k,null);for(const [k,record] of memory)if(record.code===code)memory.delete(k);close();onChange();});
 q('Close').onclick=()=>{close();if(trigger?.isConnected)trigger.focus();};dialog.addEventListener('cancel',e=>{e.preventDefault();if(!busy){close();if(trigger?.isConnected)trigger.focus();}});
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')close();});window.addEventListener('pagehide',clear);
 return {openFor,openFind,clear,async codeFor(snap){const k=await vaultKey(snap);const stored=read()[k],record=memory.get(k);return stored?.code||(record?.attempted||record?.confirmed?record.code:null)||null;},async forgetFor(snap){const k=await vaultKey(snap);memory.delete(k);store(k,null);}};
}
