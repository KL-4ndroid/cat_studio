// Vercel Node serverless endpoint. Private keys are used here only.
const {createHash,createHmac}=require('node:crypto');
const {DEFAULT_RULES,validateRules}=require('../cat-production-check.js');
const {validatePresets}=require('../cat-creative.js');
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ID=/^[A-Za-z0-9_-]{1,48}$/;
const ZONES=['leftEar','rightEar','leftForehead','rightForehead','centerForehead','leftCheek','rightCheek','muzzle'];
const STATUSES=['待確認','等待製作','製作中','品質檢查','已完成'];
const WORK_PHASES=['準備','調色','上色','封層','組裝','品檢','包裝','重做'];
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
// Literal dynamic import and static manifest import are traced by the production bundler.
const loadPhysical=()=>import('../cat-physical-api.mjs');
const str=(v,max)=>typeof v==='string'&&v.length<=max;
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':object(v)?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v);
function config(){
 const url=process.env.SUPABASE_URL,anon=process.env.SUPABASE_ANON_KEY,service=process.env.SUPABASE_SERVICE_ROLE_KEY,salt=process.env.STUDIO_RATE_SECRET;
 if(!url||!anon||!service||!salt||salt.length<32)fail(503,'雲端工作室尚未設定');
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url.replace(/\/$/,'')))fail(503,'資料庫網址設定不符');
 return {url:url.replace(/\/$/,''),anon,service,salt};
}
async function call(c,path,{method='GET',token=c.service,apikey=c.service,body,missingRules=false,missingWork=false,missingPresets=false}={}){
 const r=await fetch(c.url+path,{method,headers:{apikey,Authorization:'Bearer '+token,'Content-Type':'application/json',Accept:'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)}),signal:AbortSignal.timeout(12000)});
 let data;try{data=await r.json()}catch(_){data=null}
 if(!r.ok){
  const m=String(data?.message||data?.error_description||'');
  if(missingRules&&['PGRST205','42P01'].includes(data?.code))return null;
  if(missingWork&&data?.code==='PGRST202')return null;
  if(missingPresets&&['PGRST205','42P01'].includes(data?.code))return null;
  if(m.includes('display_source_unverified'))fail(409,'高畫質原圖尚未完成驗證，請先保存原圖再發布');
  if(m.includes('display_photo_limit'))fail(409,'此款展示照片已達20個版本上限');
  if(m.includes('physical_upload_incomplete')||m.includes('physical_work_limit'))fail(409,'照片尚未完整保存或作品數量已達上限');
  if(m.includes('physical_cleanup_not_ready'))fail(409,'預約仍在保留期限內，禁止清理');
  if(m.includes('physical_upload_expired'))fail(409,'上傳預約已過期，請重新建立');
  if(m.includes('physical_upload_rate_limited'))fail(429,'今日照片上傳預約已達上限');
  if(m.includes('physical_version_conflict')||m.includes('physical_photo_conflict')||m.includes('physical_request_conflict'))fail(409,'實體作品版本或照片已有變更，請重新載入');
  if(m.includes('physical_invalid'))fail(400,'實體作品校正版本不符');
  if(m.includes('preset_version_conflict'))fail(409,'花色範本已有新版，請重新載入');
  if(m.includes('preset_invalid'))fail(400,'範本格式不符');
  if(m.includes('work_conflict'))fail(409,'工時計時已由其他裝置更新，請重新整理');
  if(m.includes('work_already_open'))fail(409,'已有未完成的工序，請先結束該工序');
  if(m.includes('work_order_not_ready'))fail(409,'請先將製作單儲存為等待製作、製作中或品質檢查');
  if(m.includes('work_invalid'))fail(400,'工序或製作單資料不符');
  if(m.includes('rules_version_conflict'))fail(409,'製作規則已有新版，請重新載入後再發布');
  if(m.includes('version_conflict'))fail(409,'製作單已由其他裝置更新，請重新載入');
  if(m.includes('request_conflict'))fail(409,'送出識別碼已使用，請重新整理後再送');
  if(m.includes('visibility_palette_incompatible'))fail(409,'原發布版本使用已停用或刪除的顏料；請先重新啟用顏料或校正並更新發布版本');
  if(m.includes('palette_in_use'))fail(409,'色票仍被已發布花色使用；請先調整花色或取消該花色發布');
  if(m.includes('palette_adjust_invalid'))fail(400,'顏料色值不符');
  if(m.includes('palette_changed'))fail(409,'色票已有新版，請重新開始或下載作品與工作室聯絡');
  if(m.includes('rate_limited'))fail(429,'送出次數過多，請稍後再試');
  if(path.includes('/auth/v1/token')&&r.status===400)fail(401,'電子郵件或密碼不正確');
  if(r.status===401||r.status===403||m.includes('forbidden'))fail(403,'沒有此操作權限，請重新登入');
  fail(502,'資料庫操作未完成');
 }
 return data;
}
const pub=p=>p.filter(x=>x.enabled!==false).map(x=>({id:x.id,name:x.name,hex:x.hex,enabled:true}));
function validatePalette(p){
 if(!Array.isArray(p)||p.length<1||p.length>100||!p.some(x=>x?.enabled!==false))fail(400,'顏料數量或啟用狀態不符');
 const ids=new Set(),codes=new Set();
 return p.map(x=>{if(!object(x)||!ID.test(x.id||'')||ids.has(x.id)||!str(x.name,30)||!x.name.trim()||!/^#[0-9a-f]{6}$/i.test(x.hex||'')||!str(x.code??'',40)||typeof (x.enabled??true)!=='boolean')fail(400,'顏料格式不符');const code=(x.code||'').trim();if(x.enabled!==false&&!code)fail(400,'每種啟用顏料都必須填入實體編號');if(code&&codes.has(code))fail(400,'顏料編號重複');ids.add(x.id);if(code)codes.add(code);return {id:x.id,name:x.name.trim(),hex:x.hex.toUpperCase(),code,enabled:x.enabled!==false}});
}
const GEOMETRY_RANGES={"top.x":[51,89],"top.y":[19,36],"mid.x":[52,89],"mid.y":[36,56],"bottom.x":[52,90],"bottom.y":[52,77],"seamWave":[0,13],"gapWidth":[0,23],"bridgeWidth":[3,24],"leftInner.x":[38,65],"leftInner.y":[49,83],"leftOuter.x":[18,39],"leftOuter.y":[50,86],"rightInner.x":[80,108],"rightInner.y":[49,83],"rightOuter.x":[106,124],"rightOuter.y":[50,86],"leftEarDepth":[30,67],"rightEarDepth":[30,67],"leftCheek.x":[25,54],"leftCheek.y":[73,105],"leftCheek.rx":[0,26],"leftCheek.ry":[0,26],"rightCheek.x":[87,116],"rightCheek.y":[73,105],"rightCheek.rx":[0,26],"rightCheek.ry":[0,26],"muzzle.x":[52,88],"muzzle.y":[64,95],"muzzle.rx":[8,47],"muzzle.ry":[8,38],"softness":[1,9],"stripeY":[26,42],"stripeLength":[4,18],"stripeSpread":[5,16],"stripeWidth":[1,5]};
function geometry(v){
 if(!object(v))fail(400,'缺少版型');const out={};
 for(const [path,[min,max]] of Object.entries(GEOMETRY_RANGES)){const parts=path.split('.');let x=v;for(const k of parts)x=x?.[k];if(!Number.isFinite(x)||x<min||x>max)fail(400,'版型參數不符');if(parts.length===1)out[parts[0]]=x;else (out[parts[0]]??={})[parts[1]]=x;}
 if(canonical(v)!==canonical(out))fail(400,'版型欄位不符');return out;
}
function cleanState(st,ids){
 if(!object(st)||![1,2,3].includes(st.mode)||!Array.isArray(st.cols)||st.cols.length!==3||!st.cols.every(x=>ids.has(x))||!object(st.zones)||!ZONES.every(k=>[0,1,2].includes(st.zones[k]))||!['meet','bridge','gap'].includes(st.join)||!['solid','soft'].includes(st.finish)||![0,1,2].includes(st.muzzle)||![0,1,2].includes(st.stripe))fail(400,'耳環配色資料不符');
 const ops=st.drawing??[];if(!Array.isArray(ops)||ops.length>120)fail(400,'筆畫數超出限制');
 const drawing=ops.map(o=>{if(!object(o)||!['brush','shape','erase'].includes(o.tool)||!ids.has(o.color)||!Number.isFinite(o.width)||o.width<2||o.width>24||!Array.isArray(o.points)||o.points.length<1||o.points.length>8192||!o.points.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&n>=-100&&n<=240)))fail(400,'筆畫格式不符');return {tool:o.tool,color:o.color,width:o.width,points:o.points}});
 if(st.unpaintedBase!==undefined&&typeof st.unpaintedBase!=='boolean')fail(400,'底材資料不符');
 const unpaintedBase=st.unpaintedBase===true&&st.mode===1&&!st.muzzle&&!st.stripe;
 return {...(unpaintedBase?{unpaintedBase:true}:{}),name:str(st.name,80)?st.name:'我的自由手繪',mode:st.mode,cols:st.cols,zones:Object.fromEntries(ZONES.map(k=>[k,st.zones[k]])),join:st.join,finish:st.finish,muzzle:st.muzzle,stripe:st.stripe,drawing};
}
function cleanDesign(d,version){
 if(!object(d)||d.format!=='MILUBANBAN-CAT-DESIGN-V4'||d.version!==4||typeof d.same!=='boolean'||!Array.isArray(d.palette))fail(400,'作品格式不符');
 const p=pub(version.palette),ids=new Set(p.map(x=>x.id));
 const submitted=d.palette.filter(x=>x?.enabled!==false).map(x=>({id:x.id,name:x.name,hex:x.hex,enabled:true}));
 if(canonical(submitted)!==canonical(p)||canonical(d.geometry)!==canonical(version.geometry))fail(409,'作品使用不同色票或版型，請下載設計檔另行確認');
 const left=cleanState(d.left,ids),right=d.same?left:cleanState(d.right,ids);
 // Ignore client-provided codes, productionColors, specification, receipt and status.
 return {format:'MILUBANBAN-CAT-DESIGN-V4',version:4,revision:'5.0.1',same:d.same,left,right,geometry:version.geometry,palette:version.palette.filter(x=>x.enabled!==false),title:str(d.title,40)?d.title:'未命名貓咪',code:str(d.code,64)?d.code:''};
}
async function productionRules(c,history=false){
 const rows=await call(c,'/rest/v1/studio_production_rules?select=revision,rules,created_at&order=revision.desc&limit='+(history?10:1),{missingRules:true});
 if(rows===null)return {configured:false,revision:0,rules:DEFAULT_RULES,createdAt:null,...(history?{history:[]}:{})};
 if(!Array.isArray(rows)||!rows.length)fail(503,'製作規則尚未初始化');
 const clean=rows.map(row=>({revision:row.revision,rules:validateRules(row.rules),createdAt:row.created_at}));
 return {configured:true,...clean[0],...(history?{history:clean}:{})};
}
async function curatedPresets(c,owner=false){
 const rows=await call(c,'/rest/v1/studio_preset_versions?select=revision,presets,created_at&order=revision.desc&limit=1',{missingPresets:true});
 const v=rows===null?{configured:false,revision:0,presets:[],createdAt:null}:null;
 if(!v&&(!Array.isArray(rows)||!rows.length))fail(503,'花色範本尚未初始化');
 const data=v||{configured:true,revision:rows[0].revision,presets:validatePresets(rows[0].presets),createdAt:rows[0].created_at};
 if(owner){const active=await versionById(c,await activeVersion(c));return {...data,palette:pub(active.palette),paletteVersion:active.id}}
 return {...data,presets:data.presets.filter(p=>p.enabled)};
}
async function activeVersion(c){
 const rows=await call(c,'/rest/v1/studio_config?singleton=eq.true&select=active_version');
 if(!rows?.length)fail(503,'工作室尚未發布實體色票');
 return rows[0].active_version;
}
async function versionById(c,id){if(!UUID.test(id||''))fail(400,'色票版本不符');const rows=await call(c,'/rest/v1/studio_palette_versions?id=eq.'+id+'&select=id,palette,geometry');if(Array.isArray(rows)&&rows.length===0)fail(409,'色票版本不存在');if(!Array.isArray(rows)||rows.length!==1||rows[0]?.id!==id)fail(502,'色票版本查詢回應不符');return rows[0]}
async function staff(c,req){
 const token=(req.headers.authorization||'').match(/^Bearer ([A-Za-z0-9._-]+)$/)?.[1];if(!token)fail(401,'請先登入');
 const user=await call(c,'/auth/v1/user',{apikey:c.anon,token});
 if(!UUID.test(user?.id||''))fail(401,'登入狀態已失效');
 const members=await call(c,'/rest/v1/studio_members?user_id=eq.'+user.id+'&select=role,active',{apikey:c.anon,token});
 if(!members?.[0]?.active||!['owner','staff'].includes(members[0].role))fail(403,'此帳號沒有工作室權限');
 return {id:user.id,role:members[0].role,token};
}
function payload(req){
 let b=req.body;if(typeof b==='string'){if(Buffer.byteLength(b)>950000)fail(413,'作品檔過大，請下載檔案聯絡工作室');try{b=JSON.parse(b)}catch(_){fail(400,'資料格式不符')}}
 if(!object(b))fail(400,'資料格式不符');if(Buffer.byteLength(JSON.stringify(b))>950000)fail(413,'作品檔過大，請下載檔案聯絡工作室');return b;
}
async function handler(req,res){
 res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');
 try{
  const c=config(),action=String(req.query?.action||'');
  // Anonymous deployment smoke exercises only module loading, no DB reads or feature flag disclosure.
  if(req.method==='GET'&&action==='calibration-runtime'){
   try{const m=await loadPhysical();if(typeof m.physicalAction!=='function'||m.runtimeReady()!==true)throw Error('invalid runtime');return res.status(200).json({ready:true});}
   catch(e){console.error('CAL_RUNTIME_LOAD_FAILED',String(e?.code||e?.name||'Error').replace(/[^A-Za-z0-9_]/g,'').slice(0,64));return res.status(503).json({ready:false});}
  }
  if(req.method==='GET'&&action==='calibrated-inspiration'){
   if(process.env.STUDIO_PHYSICAL_PUBLICATION_ENABLED!=='1')return res.status(200).json({paletteVersion:null,items:[],hiddenIds:[]});
   const data=await call(c,'/rest/v1/rpc/studio_physical_public_feed',{method:'POST',body:{}});const v=await versionById(c,data?.paletteVersion);const ids=new Set(pub(v.palette).map(p=>p.id));
   if(!Array.isArray(data.items)||data.items.length>19||new Set(data.items.map(x=>x.id)).size!==data.items.length)fail(502,'發布清單不符');
   const items=data.items.map(x=>{if(!/^(0[1-9]|1[0-9])$/.test(x.id)||!Number.isInteger(x.revision)||x.revision<1||x.revision>50)fail(502,'發布版本不符');const state=cleanState(x.state,ids);if(x.state.unpaintedBase===false)state.unpaintedBase=false;if(!Array.isArray(x.displayHex)||x.displayHex.length!==state.drawing.length+1||!x.displayHex.every(h=>/^#[a-f0-9]{6}$/i.test(h)))fail(502,'發布展示色不符');return {id:x.id,revision:x.revision,state,displayHex:x.displayHex};});
   const hiddenIds=data.hiddenIds??[];if(!Array.isArray(hiddenIds)||hiddenIds.length>19||new Set(hiddenIds).size!==hiddenIds.length||hiddenIds.some(id=>!(/^(0[1-9]|1[0-9])$/.test(id)))||items.some(x=>hiddenIds.includes(x.id)))fail(502,'花色上下架資料不符');
   return res.status(200).json({paletteVersion:v.id,items,hiddenIds});
  }
  if(req.method==='GET'&&action==='display-photo-catalog'){
   if(process.env.STUDIO_DISPLAY_PHOTOS_ENABLED!=='1')return res.status(200).json({items:[],hiddenIds:[]});
   const feed=await call(c,'/rest/v1/rpc/studio_display_photo_feed',{method:'POST',body:{}});
   const idOk=id=>typeof id==='string'&&/^(0[1-9]|1[0-9])$/.test(id);
   if(!Array.isArray(feed?.items)||feed.items.length>19||!Array.isArray(feed.hiddenIds)||feed.hiddenIds.length>19||new Set(feed.hiddenIds).size!==feed.hiddenIds.length||!feed.hiddenIds.every(idOk)||new Set(feed.items.map(x=>x?.id)).size!==feed.items.length||feed.items.some(x=>!x||!idOk(x.id)||feed.hiddenIds.includes(x.id)||!Number.isInteger(x.revision)||x.revision<1||x.revision>20||!(/^[a-f0-9]{64}$/.test(x.sha256))))fail(502,'展示照片清單不符');
   return res.status(200).json({items:feed.items,hiddenIds:feed.hiddenIds});
  }
  if(req.method==='GET'&&action==='display-photo'){
   if(process.env.STUDIO_DISPLAY_PHOTOS_ENABLED!=='1')fail(404,'展示照片尚未啟用');
   const id=req.query.id,revision=Number(req.query.revision);if(typeof id!=='string'||!(/^(0[1-9]|1[0-9])$/).test(id)||!Number.isInteger(revision)||revision<1||revision>20)fail(400,'照片版本不符');
   const data=await call(c,'/rest/v1/rpc/studio_display_photo_read',{method:'POST',body:{p_id:id,p_revision:revision,p_actor:null}});
   if(!data)fail(404,'展示照片未發布');const png=Buffer.from(data.png||'','base64');
   if(png.length<67||png.length>400000||createHash('sha256').update(png).digest('hex')!==data.sha256)fail(502,'展示照片驗證失敗');
   res.setHeader('Content-Type','image/png');return res.status(200).send(png);
  }
  if(req.method==='GET'&&action==='presets')return res.status(200).json(await curatedPresets(c));
  if(req.method==='GET'&&action==='rules')return res.status(200).json(await productionRules(c));
  if(req.method==='GET'&&action==='palette'){const v=await versionById(c,await activeVersion(c));return res.status(200).json({version:v.id,palette:pub(v.palette),geometry:v.geometry})}
  if(req.method==='POST'&&action==='submit'){
   const b=payload(req);if(!UUID.test(b.requestId||''))fail(400,'送出識別碼不符');const v=await versionById(c,b.version),design=cleanDesign(b.design,v);
   const hash=createHash('sha256').update(canonical({version:v.id,design})).digest('hex');
   const ip=String(req.headers['x-vercel-forwarded-for']||req.headers['x-real-ip']||'unknown').split(',')[0].trim();
   const bucket=createHmac('sha256',c.salt).update(ip).digest('hex');
   const receipt=await call(c,'/rest/v1/rpc/studio_submit',{method:'POST',body:{p_request:b.requestId,p_hash:hash,p_version:v.id,p_design:design,p_bucket:bucket}});
   return res.status(200).json(receipt);
  }
  if(req.method==='POST'&&action==='login'){
   const b=payload(req);if(!str(b.email,254)||!str(b.password,256))fail(400,'登入資料不符');
   const session=await call(c,'/auth/v1/token?grant_type=password',{method:'POST',apikey:c.anon,token:c.anon,body:{email:b.email,password:b.password}});
   if(!session?.access_token)fail(401,'登入失敗');
   const a=await staff(c,{headers:{authorization:'Bearer '+session.access_token}});
   return res.status(200).json({accessToken:session.access_token,role:a.role,expiresIn:session.expires_in});
  }
  const a=await staff(c,req),user={apikey:c.anon,token:a.token};
  // PAY candidate: read-only owner tools. Not a checkout or production-release API.
  if(['pay-preview-status','pay-preview-material'].includes(action)){
   if(req.method!=='POST'||process.env.CAT_PAY_ADMIN_PREVIEW_ENABLED!=='1')fail(404,'訂製管理候選尚未啟用');
   if(a.role!=='owner')fail(403,'僅管理者可查看交易設定與顏料核對');
   const {makeOrderIdentityBridge}=await import('../cat-pay-order-identity.mjs');
   const identity=makeOrderIdentityBridge({url:c.url,anon:c.anon,origin:process.env.CAT_CHECKOUT_ORIGIN,checkSession:async({userId,sessionId})=>call(c,'/rest/v1/rpc/cat_account_session_active',{method:'POST',body:{p_actor:userId,p_session:sessionId}})});
   const actor=await identity.owner(req);if(actor.userId!==a.id)fail(403,'管理者身份不符');
   const b=payload(req);
   if(action==='pay-preview-status'){
    if(Object.keys(b).length!==0)fail(400,'設定查詢格式不符');
    const {paymentSetupStatus}=await import('../cat-pay-settings.mjs');return res.status(200).json(paymentSetupStatus(process.env));
   }
   if(Object.keys(b).length!==5||!['design','render','hardware','quantity','paletteVersion'].every(k=>Object.hasOwn(b,k)))fail(400,'設計核對格式不符');
   const {materialManifest,compareManifest}=await import('../cat-pay-material.mjs');
   const current=await versionById(c,await activeVersion(c)),version=b.paletteVersion===null?current:await versionById(c,b.paletteVersion);
   let result;try{result=materialManifest({...b,paletteVersion:version.id},version)}catch(e){fail(409,'作品或顏料版本不符，請保留設計檔並人工確認；不會自動替換顏料。')}
   return res.status(200).json({...result,comparison:compareManifest(result,current),currentPaletteVersion:current.id,sourcePaletteVersionProvided:b.paletteVersion!==null,reviewOnly:true});
  }

  if(['display-photo-source-reserve','display-photo-source-finalize','display-photo-source-download'].includes(action)){
   if(a.role!=='owner')fail(403,'只有管理者可管理展示原圖');
   const {displaySourceAction}=await import('../cat-physical-display-source.mjs');return res.status(200).json(await displaySourceAction({c,a,req,action,call,payload}));
  }
  if(['display-photo-status','display-photo-stage','display-photo-publish','display-photo-preview','display-photo-visibility'].includes(action)){
   if(a.role!=='owner')fail(403,'只有管理者可管理展示照片');
   if(process.env.STUDIO_DISPLAY_PHOTOS_ENABLED!=='1')return req.method==='GET'&&action==='display-photo-status'?res.status(200).json({configured:false,works:[]}):res.status(503).json({error:'展示照片管理尚未啟用'});
   const rpc=(name,body)=>call(c,'/rest/v1/rpc/studio_display_photo_'+name,{method:'POST',body:{p_actor:a.id,...body}});
   if(req.method==='GET'&&action==='display-photo-status')return res.status(200).json({configured:true,works:await rpc('status',{})});
   if(req.method==='GET'&&action==='display-photo-preview'){const id=req.query.id,revision=Number(req.query.revision);if(typeof id!=='string'||!(/^(0[1-9]|1[0-9])$/).test(id)||!Number.isInteger(revision)||revision<1||revision>20)fail(400,'照片版本不符');const data=await rpc('read',{p_id:id,p_revision:revision});if(!data)fail(404,'照片版本不存在');const png=Buffer.from(data.png||'','base64');if(png.length<67||png.length>400000||createHash('sha256').update(png).digest('hex')!==data.sha256)fail(502,'照片驗證失敗');return res.status(200).json(data);}
   if(req.method==='POST'&&action==='display-photo-stage'){const b=payload(req);if(typeof b.id!=='string'||!(/^(0[1-9]|1[0-9])$/).test(b.id))fail(400,'作品編號不符');const {validateDisplayPNG}=await import('../cat-physical-display-photo.mjs');const data=await validateDisplayPNG(b.png);return res.status(200).json(await rpc('stage',{p_id:b.id,p_sha:data.sha256,p_png:data.png}));}
   if(req.method==='POST'&&action==='display-photo-publish'){const b=payload(req);if(!Array.isArray(b.items)||b.items.length<1||b.items.length>19||b.items.some(x=>!object(x)||typeof x.id!=='string'||!(/^(0[1-9]|1[0-9])$/).test(x.id)||!Number.isInteger(x.revision)||x.revision<0||x.revision>20||!Number.isInteger(x.expected)||x.expected<0||x.expected>999999999)||new Set(b.items.map(x=>x.id)).size!==b.items.length)fail(400,'照片發布資料不符');return res.status(200).json({configured:true,works:await rpc('publish',{p_items:b.items.map(({id,revision,expected})=>({id,revision,expected}))})});}
   if(req.method==='POST'&&action==='display-photo-visibility'){const b=payload(req);if(typeof b.id!=='string'||!(/^(0[1-9]|1[0-9])$/.test(b.id))||!Number.isInteger(b.expected)||b.expected<0||b.expected>999999999||typeof b.enabled!=='boolean')fail(400,'展示照片顯示設定不符');return res.status(200).json({configured:true,works:await rpc('visibility',{p_id:b.id,p_expected:b.expected,p_enabled:b.enabled})});}
   fail(404,'找不到展示照片功能');
  }
  if(['physical-publication-status','physical-publish','physical-visibility'].includes(action)){
   if(a.role!=='owner')fail(403,'只有管理者可發布校正');
   if(process.env.STUDIO_PHYSICAL_PUBLICATION_ENABLED!=='1')return req.method==='GET'&&action==='physical-publication-status'?res.status(200).json({configured:false,works:[]}):res.status(404).json({error:'校正發布尚未啟用'});
   if(req.method==='GET'&&action==='physical-publication-status')return res.status(200).json({configured:true,works:await call(c,'/rest/v1/rpc/studio_physical_publication_status',{method:'POST',body:{}})});
   if(req.method==='POST'&&action==='physical-visibility'){const b=payload(req);if(!Array.isArray(b.items)||b.items.length<1||b.items.length>19||b.items.some(x=>!object(x)||!UUID.test(x.workId||'')||!Number.isInteger(x.expected)||x.expected<0||x.expected>999999999||typeof x.enabled!=='boolean')||new Set(b.items.map(x=>x.workId.toLowerCase())).size!==b.items.length)fail(400,'上下架資料不符');const items=b.items.map(x=>({workId:x.workId.toLowerCase(),expected:x.expected,enabled:x.enabled}));return res.status(200).json({configured:true,works:await call(c,'/rest/v1/rpc/studio_inspiration_set_visibility',{method:'POST',body:{p_actor:a.id,p_items:items}})});}
   if(req.method==='POST'&&action==='physical-publish'){const b=payload(req);if(!['publish','rollback'].includes(b.mode)||!Array.isArray(b.items)||b.items.length<1||b.items.length>19||b.mode==='rollback'&&b.items.length!==1||b.items.some(x=>!object(x)||!UUID.test(x.workId||'')||!Number.isInteger(x.expected)||x.expected<0||x.expected>999999999||!Number.isInteger(x.revision)||x.revision<0||x.revision>50)||new Set(b.items.map(x=>x.workId.toLowerCase())).size!==b.items.length)fail(400,'發布資料不符');
    const items=b.items.map(x=>({workId:x.workId.toLowerCase(),expected:x.expected,revision:x.revision}));return res.status(200).json({configured:true,works:await call(c,'/rest/v1/rpc/studio_physical_publish',{method:'POST',body:{p_actor:a.id,p_mode:b.mode,p_items:items}})});
   }fail(404,'找不到發布功能');
  }
  if(action.startsWith('physical-')){
   const legacyMvp=process.env.STUDIO_PHYSICAL_MVP_ENABLED==='1';
   if(legacyMvp){if(a.role!=='owner')fail(403,'校正 MVP 僅限管理者');if(!['physical-list','physical-work','physical-revision','physical-photo','physical-append','physical-review'].includes(action))fail(503,'MVP 僅開放既有19款校正');}
   else if(process.env.STUDIO_PHYSICAL_ENABLED!=='1')fail(503,'實體作品雲端管理尚未啟用');
   const {physicalAction}=await loadPhysical();
   const result=await physicalAction({c,a,user,req,action,call,fail,payload,versionById,pub,geometry,canonical,legacyMvp});
   return res.status(200).json(result);
  }
  if(req.method==='GET'&&action==='work'){
   const id=String(req.query?.id||''),day=String(req.query?.day||'');
   if(id&&!UUID.test(id)||day&&(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day+'T00:00:00Z'))||new Date(day+'T00:00:00Z').toISOString().slice(0,10)!==day||day<'2000-01-01'||day>'2100-12-31'))fail(400,'工時查詢格式不符');
   const data=await call(c,'/rest/v1/rpc/studio_work_snapshot',{method:'POST',body:{p_actor:a.id,p_order:id||null,p_day:day||null},missingWork:true});
   return res.status(200).json(data??{configured:false});
  }
  if(req.method==='POST'&&action==='work-command'){
   const b=payload(req);
   if(!UUID.test(b.orderId||'')||!UUID.test(b.sessionId||'')||!['start','pause','resume','finish'].includes(b.command)||!Number.isInteger(b.revision)||b.revision<0||b.revision>2147483646||b.command==='start'&&(b.revision!==0||!WORK_PHASES.includes(b.phase))||b.command!=='start'&&(b.revision<1||b.phase!==undefined&&b.phase!==null))fail(400,'工序計時資料不符');
   const data=await call(c,'/rest/v1/rpc/studio_work_command',{method:'POST',body:{p_actor:a.id,p_order:b.orderId,p_session:b.sessionId,p_expected:b.revision,p_action:b.command,p_phase:b.command==='start'?b.phase:null},missingWork:true});
   if(data===null)fail(503,'需先安裝工時資料表');
   return res.status(200).json(data);
  }
  if(req.method==='GET'&&action==='orders'){
   const offset=Math.max(0,Math.min(100000,Number.parseInt(req.query?.offset,10)||0));
   const rows=await call(c,'/rest/v1/studio_orders?select=id,receipt,status,ref,assignee,due,qc,revision,created_at,updated_at&order=created_at.desc,id.desc&limit=50&offset='+offset,user);
   return res.status(200).json({orders:rows,next:rows.length===50?offset+50:null});
  }
  if(req.method==='GET'&&action==='order'){
   const id=String(req.query?.id||'');if(!UUID.test(id))fail(400,'訂單識別碼不符');const rows=await call(c,'/rest/v1/studio_orders?id=eq.'+id+'&select=id,receipt,status,ref,note,assignee,due,checks,qc,revision,design,created_at,updated_at',user);if(!rows?.length)fail(404,'找不到製作單');return res.status(200).json(rows[0]);
  }
  if(req.method==='GET'&&action==='photo'){
   const id=String(req.query?.id||'');if(!UUID.test(id))fail(400,'訂單識別碼不符');
   const rows=await call(c,'/rest/v1/studio_order_photos?order_id=eq.'+id+'&select=jpeg,updated_at',user);
   return res.status(200).json({photo:rows?.[0]?.jpeg||null,updatedAt:rows?.[0]?.updated_at||null});
  }
  if(req.method==='POST'&&action==='photo'){
   const b=payload(req);if(!UUID.test(b.id||'')||!Number.isInteger(b.revision)||b.revision<1||!(b.photo===null||typeof b.photo==='string'&&b.photo.length<=700000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.photo)))fail(400,'成品照片格式不符');
   if(b.photo!==null){const bytes=Buffer.from(b.photo.slice(23),'base64');if(bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)fail(400,'成品照片必須為 JPEG')}
   const result=await call(c,'/rest/v1/rpc/studio_set_photo',{...user,method:'POST',body:{p_id:b.id,p_expected:b.revision,p_jpeg:b.photo}});return res.status(200).json(result);
  }
  if(req.method==='POST'&&action==='update'){
   const b=payload(req);if(!UUID.test(b.id||'')||!Number.isInteger(b.revision)||b.revision<1||!STATUSES.includes(b.status)||!str(b.ref,80)||!str(b.note,3000)||!str(b.assignee,60)||typeof b.qc!=='boolean'||b.status==='已完成'&&!b.qc||!(b.due===null||/^\d{4}-\d{2}-\d{2}$/.test(b.due||'')))fail(400,'製作單資料不符');
   if(!object(b.checks)||!['left','right'].every(k=>Array.isArray(b.checks[k])&&b.checks[k].length<=100&&b.checks[k].every(x=>ID.test(x))))fail(400,'上色勾選資料不符');
   const row=await call(c,'/rest/v1/rpc/studio_update_order',{...user,method:'POST',body:{p_id:b.id,p_expected:b.revision,p_status:b.status,p_ref:b.ref,p_note:b.note,p_assignee:b.assignee,p_due:b.due,p_checks:b.checks,p_qc:b.qc}});
   return res.status(200).json({id:row.id,revision:row.revision,status:row.status});
  }
  if(req.method==='GET'&&action==='presets-admin'){
   if(a.role!=='owner')fail(403,'只有管理者可管理範本');
   return res.status(200).json(await curatedPresets(c,true));
  }
  if(req.method==='POST'&&action==='publish-presets'){
   if(a.role!=='owner')fail(403,'只有管理者可發布範本');
   const b=payload(req);if(!Number.isInteger(b.revision)||b.revision<1||!UUID.test(b.paletteVersion||''))fail(400,'範本或色票版本不符');
   let presets;try{presets=validatePresets(b.presets)}catch(e){fail(400,e.message)}
   const current=await curatedPresets(c,true);
   if(!current.configured)fail(503,'需先安裝範本資料表');
   if(current.revision!==b.revision||current.paletteVersion!==b.paletteVersion)fail(409,'範本或色票已有新版，請重新載入');
   const colors=new Set(current.palette.map(p=>p.hex.toUpperCase()));
   if(presets.some(p=>p.enabled&&p.colors.some(h=>!colors.has(h))))fail(400,'啟用範本必須使用目前已發布色票');
   const result=await call(c,'/rest/v1/rpc/studio_publish_presets',{method:'POST',body:{p_actor:a.id,p_expected:b.revision,p_presets:presets}});
   return res.status(200).json(result);
  }
  if(req.method==='GET'&&action==='rules-history'){
   if(a.role!=='owner')fail(403,'只有管理者可以查看規則版本');
   return res.status(200).json(await productionRules(c,true));
  }
  if(req.method==='POST'&&action==='publish-rules'){
   if(a.role!=='owner')fail(403,'只有管理者可以發布製作規則');
   const b=payload(req);if(!Number.isInteger(b.revision)||b.revision<1)fail(400,'規則版本不符');
   let rules;try{rules=validateRules(b.rules)}catch(e){fail(400,e.message)}
   const current=await productionRules(c);if(!current.configured)fail(503,'需先安裝製作規則資料表');
   if(current.revision!==b.revision)fail(409,'製作規則已有新版，請重新載入');
   const result=await call(c,'/rest/v1/rpc/studio_publish_rules',{method:'POST',body:{p_actor:a.id,p_expected:b.revision,p_rules:rules}});
   return res.status(200).json(result);
  }
  if(['palette-adjust-config','palette-adjust-publish','palette-manage-publish'].includes(action)){
   if(a.role!=='owner')fail(403,'只有管理者可調整正式色票');
   if(process.env.STUDIO_PALETTE_ADJUST_ENABLED!=='1')return res.status(503).json({error:'照片色票校正尚未啟用'});
   if(req.method==='GET'&&action==='palette-adjust-config'){const v=await versionById(c,await activeVersion(c));const f=await call(c,'/rest/v1/rpc/studio_physical_public_feed',{method:'POST',body:{}});const used={};for(const item of f.items||[]){for(const id of new Set([...(item.state?.cols||[]),...(item.state?.drawing||[]).map(x=>x.color)])){(used[id]??=[]).push(item.id);}}const works=await call(c,'/rest/v1/rpc/studio_physical_publication_status',{method:'POST',body:{}});return res.status(200).json({version:v.id,palette:v.palette,geometry:v.geometry,used,works});}
   if(req.method==='POST'&&action==='palette-adjust-publish'){const b=payload(req);if(!UUID.test(b.expected||'')||!object(b.changes)||Object.keys(b.changes).length<1||Object.keys(b.changes).length>100||Object.entries(b.changes).some(([id,h])=>!ID.test(id)||typeof h!=='string'||!/^#[0-9a-f]{6}$/i.test(h)))fail(400,'色票調整格式不符');
    const current=await versionById(c,await activeVersion(c));if(current.id!==b.expected)fail(409,'色票已有新版，請重新載入');
    const next=validatePalette(current.palette.map(p=>({...p,...(Object.hasOwn(b.changes,p.id)?{hex:b.changes[p.id]}:{})})));if(Object.keys(b.changes).some(id=>!next.some(p=>p.id===id&&p.enabled)))fail(400,'顏料編號或啟用狀態不符');
    const version=await call(c,'/rest/v1/rpc/studio_publish_color_adjustment',{method:'POST',body:{p_actor:a.id,p_expected:b.expected,p_changes:b.changes}});return res.status(200).json({version});}
   if(req.method==='POST'&&action==='palette-manage-publish'){const b=payload(req);if(!UUID.test(b.expected||''))fail(400,'色票版本不符');const p=validatePalette(b.palette);if(new Set(p.filter(x=>x.code).map(x=>x.code.toUpperCase())).size!==p.filter(x=>x.code).length)fail(400,'顏料編號重複');const version=await call(c,'/rest/v1/rpc/studio_manage_palette',{method:'POST',body:{p_actor:a.id,p_expected:b.expected,p_palette:p}});return res.status(200).json({version});}
   fail(404,'找不到色票校正功能');
  }
  if(req.method==='POST'&&action==='publish'){
   if(a.role!=='owner')fail(403,'只有工作室管理者可以發布色票');const b=payload(req),p=validatePalette(b.palette),g=geometry(b.geometry);
   const version=await call(c,'/rest/v1/rpc/studio_publish',{method:'POST',body:{p_actor:a.id,p_palette:p,p_geometry:g}});
   return res.status(200).json({version});
  }
  if(req.method==='POST'&&action==='logout'){await call(c,'/auth/v1/logout',{...user,method:'POST'});return res.status(200).json({ok:true})}
  fail(404,'找不到功能');
 }catch(e){if(!e.status){const action=String(req.query?.action||'');if(/^physical-[a-z-]{1,40}$/.test(action))console.error('CAL_RUNTIME_ERROR',action,String(e?.code||e?.name||'Error').replace(/[^A-Za-z0-9_]/g,'').slice(0,64));}return res.status(e.status||500).json({error:e.status?e.message:'雲端操作未完成，請稍後再試'})}
}
module.exports=handler;
