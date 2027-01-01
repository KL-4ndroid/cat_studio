// ACC-01/03 candidate UI. No persistent token or management-code storage.
const $=id=>document.getElementById(id);
const sections=['accGuest','accSignup','accRecover','accReset','accMember'];
let busy=false,caps=null,pendingClaim=null,pendingClaimContext=null,memberContext=null,epoch=0;
const authLock='cat-account-session-v1';
let authEvents;try{authEvents=new BroadcastChannel('cat-account-auth-v1')}catch{}
const changed=()=>authEvents?.postMessage('changed');
const msg={unauthorized:'登入狀態已失效，請重新登入。',forbidden:'請先完成 Email 驗證。',not_found:'無法加入作品，請確認私人管理碼。',request_conflict:'已有登入狀態或操作衝突，請先登出或重試。',invalid_fields:'請確認資料格式與密碼長度。',invalid_link:'驗證連結已失效，請在原本申請的瀏覽器重新寄信。',rate_limited:'操作太頻繁，請稍後再試。',account_unavailable:'會員服務尚未開放或暫時無法使用。',network_error:'連線中斷，尚未確認結果，請重試。'};
const status=s=>{$('accStatus').textContent=s};
const show=id=>{for(const name of sections)$(name).hidden=name!==id;if(id)$('accRetry').hidden=true;};
const passwordToggles=new Map();for(const id of ['accPassword','accSignupPassword','accNewPassword']){const input=$(id),toggle=document.createElement('button');toggle.type='button';toggle.className='account-quiet password-toggle';toggle.setAttribute('aria-controls',id);const reveal=v=>{input.type=v?'text':'password';toggle.textContent=v?'隱藏密碼':'顯示密碼';toggle.setAttribute('aria-pressed',String(v));};toggle.onclick=()=>reveal(input.type==='password');const row=document.createElement('div');row.className='account-password-row';input.before(row);row.append(input,toggle);passwordToggles.set(id,reveal);reveal(false);}
function clearPrivate(){$('accTestStatus').hidden=true;$('accTestStatus').textContent='';$('accOrdersEntry').hidden=true;for(const reveal of passwordToggles.values())reveal(false);epoch++;pendingClaim=null;pendingClaimContext=null;memberContext=null;for(const id of ['accPassword','accSignupPassword','accNewPassword','accCode'])$(id).value='';}
function error(e){status(msg[e?.code]||msg.network_error);if(sections.every(id=>$(id).hidden))$('accRetry').hidden=false;}
async function request(action,body={},context=null){
 let r;try{r=await fetch('./api/account?action='+encodeURIComponent(action),{...(action==='capabilities'?{method:'GET',credentials:'omit'}:{method:'POST',headers:{'Content-Type':'application/json',...(context?{'x-cat-account-context':context}:{})},body:JSON.stringify(body),credentials:'same-origin'}),cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)})}catch{throw Object.assign(Error('network_error'),{code:'network_error'})}
 let v;try{v=await r.json()}catch{throw Object.assign(Error('account_unavailable'),{code:'account_unavailable'})}
 if(!r.ok)throw Object.assign(Error('account request failed'),{code:v?.error||'account_unavailable'});
 return v;
}
// Web Locks serializes session cookie writes across same-origin tabs where supported.
// Without Web Locks, no automatic refresh: ask for explicit retry/re-login to avoid
// racing rotating provider refresh tokens on browsers without that primitive.
const locked=fn=>navigator.locks?.request?navigator.locks.request(authLock,fn):fn();
async function run(fn){
 if(busy)return;busy=true;
 for(const el of document.querySelectorAll('button,input'))el.disabled=true;
 const before=sections.find(id=>!$(id).hidden);try{await fn()}catch(e){error(e)}finally{busy=false;for(const el of document.querySelectorAll('button,input'))el.disabled=false;const after=sections.find(id=>!$(id).hidden);if(before!==after)$('accStatus').focus({preventScroll:true});}
}
function member(v){
 memberContext=v?.context??null;show('accMember');$('accClaim').hidden=caps?.claim!==true;status('已登入。');$('accOrdersEntry').hidden=true;
 const hint=$('accTestStatus'),current=epoch,ctx=memberContext;hint.hidden=false;hint.textContent='正在確認舊版測試訂單權限…';
 const fresh=()=>current===epoch&&ctx===memberContext&&!$('accMember').hidden;
 if(!ctx){hint.textContent='';hint.hidden=true;return;}
 void import('./cat-pay-hosted-test-client.mjs').then(m=>m.memberSession()).then(s=>{
  if(fresh()&&s.context===ctx){$('accOrdersEntry').hidden=false;hint.textContent='已取得受控測試資格（不收款、不放行製作）。';}
 }).catch(e=>{
  if(!fresh())return;
  // The optional hosted-test ledger is separate from /api/checkout.
  if(e.message==='forbidden'||e.message==='not_found'){
   hint.textContent='';hint.hidden=true;
  }else hint.textContent='暫時無法查詢舊版測試訂單。';
 });
}
function guest(){
 clearPrivate();show('accGuest');
 $('accShowSignup').hidden=caps?.signup!==true;
 status('請登入，或繼續使用免登入創作。若仍有舊登入狀態，可先清除。');
}
async function sync({allowRefresh=true}={}){
 const current=epoch;
 try{
  const v=await request('status');if(current!==epoch)return;
  if(v?.authenticated===true){member(v);return;}
 }catch(e){
  if(e.code!=='unauthorized'){if(current===epoch)error(e);return;}
  if(allowRefresh&&navigator.locks?.request){
   try{const v=await locked(async()=>{
    try{return await request('status')}catch(e){if(e.code!=='unauthorized')throw e;await request('refresh');return request('status')}
   });if(current===epoch&&v?.authenticated===true){member(v);return;}}
   catch(e){if(e.code!=='unauthorized'){if(current===epoch)error(e);return;}}
  }
 }
 try{const recovery=await request('recovery-status');if(current===epoch&&recovery?.recovery===true){show('accReset');status('請設定新的密碼。');return;}}catch(e){if(e.code!=='unauthorized'){if(current===epoch)error(e);return;}}
 if(current===epoch)guest();
}
function bindForm(id,fn){$(id).addEventListener('submit',e=>{e.preventDefault();run(fn);});}
$('accShowSignup').onclick=()=>{clearPrivate();show('accSignup');status('輸入電子郵件並設定密碼，接著到信箱完成驗證。');$('accSignupEmail').focus();};
$('accShowRecover').onclick=()=>{clearPrivate();show('accRecover');status('輸入註冊時使用的電子郵件，並到信箱開啟重設連結。');$('accRecoverEmail').focus();};
for(const e of document.querySelectorAll('[data-back]'))e.onclick=()=>{guest();$('accEmail').focus();};
async function logout(){
 clearPrivate();show(null);let v;
 try{v=await locked(()=>request('logout'));}catch(e){guest();throw e;}
 changed();guest();status(v.serverLogoutConfirmed?'已登出。':'已清除這個瀏覽器的登入資料，但尚未確認伺服器登出。');
}
for(const e of document.querySelectorAll('[data-logout]'))e.onclick=()=>run(logout);
bindForm('accLogin',async()=>{
 const password=$('accPassword').value;$('accPassword').value='';passwordToggles.get('accPassword')(false);
 await locked(()=>request('login',{email:$('accEmail').value,password}));changed();clearPrivate();await sync({allowRefresh:false});
});
bindForm('accSignupForm',async()=>{
 const password=$('accSignupPassword').value;$('accSignupPassword').value='';passwordToggles.get('accSignupPassword')(false);
 await locked(()=>request('signup',{email:$('accSignupEmail').value,password}));
 guest();status('請查看信箱：若資料符合註冊條件，系統會寄出驗證信。請用原本的瀏覽器開啟連結；未收到請檢查垃圾郵件，稍後再建立帳號。');
});
bindForm('accRecoverForm',async()=>{
 await locked(()=>request('recover',{email:$('accRecoverEmail').value}));
 guest();status('若帳號符合重設條件，請查看信箱，並在這個瀏覽器開啟連結。');
});
bindForm('accResetForm',async()=>{
 const password=$('accNewPassword').value;$('accNewPassword').value='';passwordToggles.get('accNewPassword')(false);
 const v=await locked(()=>request('reset',{password}));changed();guest();
 status(v.serverLogoutConfirmed?'密碼已重設，請以新密碼登入。':'密碼已重設，請重新登入；伺服器登出狀態尚未確認。');
});
bindForm('accClaimForm',async()=>{
 if(caps?.claim!==true)return;
 const code=$('accCode').value.trim();
 if(!pendingClaim||pendingClaim.code!==code){pendingClaim={code,requestId:crypto.randomUUID()};pendingClaimContext=null;}
 try{
  const session=await request('status');if(caps.member===true&&(!session.authenticated||!session.context||session.context!==memberContext))throw Object.assign(Error('unauthorized'),{code:'unauthorized'});
  if(pendingClaimContext!==null&&pendingClaimContext!==session.context){clearPrivate();throw Object.assign(Error('request_conflict'),{code:'request_conflict'});}
  pendingClaimContext=session.context??null;
  const v=await request('claim',pendingClaim,pendingClaimContext);
  if(!['claimed','already_joined'].includes(v.status))throw Error('invalid receipt');
  $('accCode').value='';pendingClaim=null;pendingClaimContext=null;
  status('這隻貓咪已加入你的帳號，之後登入即可管理。原管理憑證不再提供訪客管理權限。');
 }catch(e){
  if(e.code==='unauthorized'||e.code==='forbidden'){guest();error(e);return;}
  if(e.code!=='network_error'&&e.code!=='account_unavailable'&&e.code!=='rate_limited'){pendingClaim=null;$('accCode').value='';}
  throw e;
 }
});
if(authEvents)authEvents.onmessage=()=>{clearPrivate();show(null);if(!busy&&caps?.enabled===true)run(()=>sync());};
window.addEventListener('pagehide',()=>{clearPrivate();show(null);});
window.addEventListener('pageshow',e=>{if(e.persisted&&caps?.enabled===true)run(()=>sync());});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&caps?.enabled===true&&!busy&&$('accReset').hidden===true&&!$('accMember').hidden)run(()=>sync({allowRefresh:false}));});
// Remove callback query/fragment before requesting anything. Never use next/redirect
// parameters or accept access_token/refresh_token in the fragment.
const query=new URLSearchParams(location.search),hadFragment=!!location.hash;
const hasCallback=location.search.length>0||hadFragment;
const code=query.getAll('code').length===1&&[...query.keys()].every(k=>k==='code')&&!hadFragment?query.get('code'):null;
if(hasCallback)history.replaceState(null,'',location.pathname);
let callbackPending=hasCallback;
async function initialize(){
 $('accRetry').hidden=true;status('正在確認會員服務…');
 try{
 caps=await request('capabilities');
 if(!caps?.enabled){status('目前尚未開放會員功能，仍可自由創作。');}
 else if(callbackPending){
  callbackPending=false;
  if(!code){guest();status(msg.invalid_link);}
  else{
   try{const v=await locked(()=>request('callback',{code}));if(v.recovery){show('accReset');status('請設定新的密碼。');}else if(v.authenticated){changed();await sync({allowRefresh:false});}else{guest();status(msg.invalid_link);}}
   catch(e){guest();error(e);}
  }
 }else await sync();
}catch(e){show(null);error(e);}
}
$('accRetry').onclick=()=>run(initialize);
await initialize();
