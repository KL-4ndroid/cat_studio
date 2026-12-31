import {randomUUID,randomBytes} from 'node:crypto';
import {verifiedAccountIdentity,requireAccountOrigin} from './cat-account-auth.mjs';
import {payConfigFromEnv} from './cat-pay-unified.mjs';
import {tradeDate} from './cat-pay-stage-contract.mjs';
import {STATUS_LABEL} from './cat-order-flow.mjs';
import {fail,validId,validTrade,digest,sameTag,checkReceipt,published,quote,customer,artwork,view} from './cat-shop-domain.mjs';
import {paymentForm,mapForm,returnStore,notice,reconcile} from './cat-shop-provider.mjs';

const known = {
  forbidden:403,unauthorized:401,invalid_fields:400,request_conflict:409,quote_changed:409,
  quote_unavailable:503,rate_limited:429,payment_conflict:409,invalid_transition:409,
  release_disabled:403,palette_mismatch:409,palette_changed:409,not_found:404,atm_expired:409,mail_busy:409,invalid_atm:400,
};
function setup(env){
  const c=payConfigFromEnv(env);
  c.url=(env.SUPABASE_URL||'').replace(/\/$/,'');
  c.anon=env.SUPABASE_ANON_KEY;
  c.service=env.SUPABASE_SERVICE_ROLE_KEY;
  c.logistics=env.CAT_LOGISTICS_TYPE;
  c.logisticsId=env.ECPAY_LOGISTICS_MERCHANT_ID||c.merchantId;
  const production=c.mode==='production';
  const valid=!!(c.ready && /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(c.url) &&
    c.service?.length>=32 && c.anon && c.anon!==c.service && new URL(c.origin).origin===c.origin &&
    (!production || env.VERCEL_ENV==='production'));
  // The legacy flag alone never opens sales. Pausing intake must not block notifications or lookups.
  c.open=valid && env.CAT_CMS_ENABLED==='1' && env.CAT_SHOP_INTAKE===c.mode;
  c.ready=valid;
  c.notify=!!(production && env.CAT_SHOP_NOTIFY==='1' && env.CAT_EMAIL_API_KEY && env.CAT_EMAIL_FROM);
  c.release=production && env.CAT_SHOP_MANUAL_RELEASE==='1';
  return c;
}
function db(cfg,fetcher){
  async function call(path,args,anon=false){
    const key=anon?cfg.anon:cfg.service;
    const r=await fetcher(cfg.url+'/rest/v1/'+path,{
      method:args?'POST':'GET',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
      body:args?JSON.stringify(args):undefined,redirect:'error',cache:'no-store',signal:AbortSignal.timeout(9000)});
    const value=await r.json();
    if(!r.ok){
      if(Object.hasOwn(known,value?.message)) fail(value.message,known[value.message]);
      if(r.status===429)fail('rate_limited',429);
      fail('unavailable',503);
    }
    return value;
  }
  return {
    shop:(fn,args)=>call('rpc/pay_shop_'+fn,{p_mode:cfg.mode,...args}),
    active:({userId,sessionId})=>call('rpc/cat_account_session_active',{p_actor:userId,p_session:sessionId}),
    pricing:async()=>published(await call('rpc/cms_public_config',{},true)),
    async palette(){
      const [v]=await call('studio_config?singleton=eq.true&select=active_version');
      if(!validId(v?.active_version))fail('palette_unavailable',503);
      const [p]=await call('studio_palette_versions?id=eq.'+v.active_version+'&select=id,palette,geometry');
      if(p?.id!==v.active_version)fail('palette_unavailable',503);
      return p;
    }
  };
}
async function identity(req,cfg,db,fetcher,owner=false){
  let token;
  if(owner) {
    if(!req.headers.authorization?.startsWith('Bearer '))fail('unauthorized',401);
    token=req.headers.authorization.slice(7);
  } else {
    if(req.headers.authorization)fail('forbidden',403);
    const cookies=(req.headers.cookie||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith('__Host-cat-account-access='));
    if(!cookies.length)return null;
    if(cookies.length!==1)fail('unauthorized',401);
    token=cookies[0].slice('__Host-cat-account-access='.length);
  }
  return verifiedAccountIdentity({url:cfg.url,anon:cfg.anon,accessToken:token,fetcher,checkSession:db.active});
}
function json(req,large){
  if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))fail('invalid_fields');
  const raw=typeof req.body==='string'?req.body:JSON.stringify(req.body??null);
  if(Buffer.byteLength(raw)>(large?958192:8192))fail('body_too_large',413);
  let b;
  try{ b=JSON.parse(raw); }catch{fail('invalid_fields');}
  if(!b || typeof b!=='object'||Array.isArray(b))fail('invalid_fields');
  return b;
}
function binding(c,a){return digest(c.service,'shop-account',[a.userId,a.sessionId]);}
function canOrder(cfg,actor,env){
  if(!cfg.open)return false;
  // A staging deployment is restricted to an explicitly listed active test account.
  return cfg.mode==='production' || (!!actor && (env.CAT_SHOP_TEST_USERS||'').split(',').map(s=>s.trim()).includes(actor.userId));
}
function receiptParams(b,cfg) {
  checkReceipt(b);
  return {p_request_id:b.requestId,p_access_hash:digest(cfg.service,'shop-receipt',b.accessToken)};
}
async function receipt(b,cfg,actor,shop) {
  const row=await shop('receipt',receiptParams(b,cfg));
  if(!row || row.mode!==cfg.mode || row.request_id!==b.requestId ||
     (row.account_id && row.account_id!==actor?.userId))fail('not_found',404);
  return row;
}
async function create(b,ctx,req){
  const {cfg,db,actor}=ctx;
  const member=!!actor;
  if(b.member!==member || (member && !sameTag(b.memberBinding,binding(cfg,actor))))fail('request_conflict',409);
  if(b.confirmed!==true)fail('invalid_fields');
  const auth=receiptParams(b,cfg);
  const q=quote(b,await db.pricing(),cfg);
  if(q.total!==b.total || !sameTag(b.quoteId,q.quoteId))fail('quote_changed',409);
  const recipient=customer(b,cfg);
  const art=artwork(b,await db.palette());
  const {catName,design,...locked}=art;
  const payloadHash=digest(cfg.service,'shop-body-v1',[q,design,catName,recipient,locked]);
  const tradeNo=(cfg.mode==='stage'?'CS':'CP')+randomBytes(9).toString('hex').toUpperCase();
  const throttleKey=digest(cfg.service,'shop-limit',actor?.userId||req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'local');
  const row=await db.shop('create',{...auth,p_account:actor?.userId??null,p_session:actor?.sessionId??null,
    p_payload_hash:payloadHash,p_total:q.total,p_trade_no:tradeNo,p_payment:q.payment,p_cat_name:catName,
    p_customer:recipient,p_design:design,p_price_snapshot:{...q,...locked,tradeDate:tradeDate(),throttleKey}});
  if(!row || row.mode!==cfg.mode || row.request_id!==b.requestId || row.total!==q.total ||
     row.payment!==q.payment || row.account_id!==(actor?.userId??null))fail('request_conflict',409);
  // A retry can recover its receipt, never submit a second checkout form automatically.
  return {order:view(row),form:row.trade_no===tradeNo?paymentForm(row,cfg):null};
}
async function notify(row,ctx) {
  const {cfg,db,env,fetcher}=ctx;
  if(!cfg.notify || !row?.paid_at || row.mode!=='production' || row.mail_sent || !row.customer?.email)return false;
  const p={p_trade_no:row.trade_no,p_status:row.status,p_claim:randomUUID()};
  const mail=action=>db.shop('mail',{...p,p_action:action});
  if(!await mail('claim'))return false;
  try {
    const state=row.status==='pending_confirm'?'已付款，待工作室確認':STATUS_LABEL[row.status];
    if(!state)fail('mail_unavailable',503);
    const r=await fetcher('https://api.resend.com/emails',{method:'POST',redirect:'error',cache:'no-store',
      signal:AbortSignal.timeout(4000),headers:{Authorization:'Bearer '+env.CAT_EMAIL_API_KEY,'Content-Type':'application/json',
        'Idempotency-Key':'cat-shop-'+row.trade_no+'-'+row.status},
      body:JSON.stringify({from:env.CAT_EMAIL_FROM,to:[row.customer.email],subject:'CAT LAB 訂單更新｜'+state,
        text:'訂單 '+row.trade_no+'（NT$'+row.total+'）'+state+'。\n請保留原訂單查詢憑證，或登入訂購時使用的會員帳號。\n'+cfg.origin+'/order-result.html'})});
    if(!r.ok)throw Error('mail_unavailable');
    return await mail('sent');
  } catch {
    await mail('fail').catch(()=>{});
    return false;
  }
}
async function list(b,ctx,owner){
  const {cfg,actor,db}=ctx;
  if(!actor)fail('unauthorized',401);
  if(b.before!==undefined && (typeof b.before!=='string'||!Number.isFinite(Date.parse(b.before))))fail('invalid_fields');
  const rows=await db.shop('list',{p_before:b.before??null,p_session:actor.sessionId,
    p_account:owner?null:actor.userId,p_owner:owner?actor.userId:null});
  if(!Array.isArray(rows)||rows.some(x=>x.mode!==cfg.mode||(!owner&&x.account_id!==actor.userId)))fail('unavailable',503);
  return {mode:cfg.mode,orders:rows.map(r=>view(r,{...cfg,owner})),nextBefore:rows.length===60?rows.at(-1).created_at:null};
}
async function ownerAction(op,b,ctx) {
  const {actor,cfg,db,fetcher}=ctx;
  if(op==='owner-list')return list(b,ctx,true);
  if(!validTrade(b.tradeNo))fail('invalid_fields');
  const params={p_owner:actor.userId,p_session:actor.sessionId,p_trade_no:b.tradeNo};
  let row=await db.shop('owner_get',params);
  if(!row||row.mode!==cfg.mode||row.trade_no!==b.tradeNo)fail('not_found',404);
  switch(op){
    case 'owner-detail': break;
    case 'owner-advance':
      if(!cfg.release || !row.paid_at || b.storeConfirmed!==true)fail('release_disabled',403);
      row=await db.shop('advance',{...params,p_from:b.from,p_to:b.to});
      break;
    case 'owner-reconcile':
      if(!row.paid_at)row=await reconcile(row,cfg,fetcher,db.shop);
      break;
    case 'owner-notify':
      if(!cfg.notify || !row.paid_at)fail('mail_unavailable',503);
      break;
    default:fail('unknown_op');
  }
  if(op!=='owner-detail' && !row.mail_sent){
    row.mail_sent=await notify(row,ctx).catch(()=>false);
    if(op==='owner-notify'&&!row.mail_sent)fail('mail_unavailable',503);
  }
  return {order:view(row,{...cfg,owner:true,detail:true})};
}
export function makeCheckoutHandler({env=process.env,fetcher=globalThis.fetch}={}) {
  return async (req,res)=>{
    res.setHeader('Cache-Control','private, no-store, max-age=0');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('X-Robots-Tag','noindex, nofollow');
    let callback=false;
    try{
      const params=new URL(req.url,'https://local.invalid').searchParams;
      const op=params.get('op')||'capabilities';
      if(params.size>1 || params.size===1&&!params.has('op'))fail('unknown_op');
      const cfg=setup(env);
      const closed={open:false,mode:null,member:false};
      if(!cfg.ready && req.method==='GET')return res.status(200).json(closed);
      if(!cfg.ready)fail('shop_disabled',503);
      if(req.headers?.host!==new URL(cfg.origin).host)fail('forbidden',403);
      const ctx={env,fetcher,cfg,db:db(cfg,fetcher)};
      const {shop}=ctx.db;
      if(req.method==='GET'){
        if(op!=='capabilities')fail('unknown_op');
        if(!cfg.open)return res.status(200).json(closed);
        const actor=await identity(req,cfg,ctx.db,fetcher);
        if(!canOrder(cfg,actor,env))return res.status(200).json(closed);
        const price=await ctx.db.pricing();
        // Fail closed until the new service-only RPCs are installed.
        await shop('get',{p_trade_no:'CATSHOPREADINESS'});
        return res.status(200).json({open:true,mode:cfg.mode,member:!!actor,...price,
          ...(actor?{memberBinding:binding(cfg,actor)}:{})});
      }
      if(req.method!=='POST')fail('method',405);
      if(op==='callback'||op==='atm'){
        callback=true;
        const paid=await notice(req,op,cfg,fetcher,shop);
        if(paid)await notify(paid,ctx).catch(()=>false);
        return res.status(200).send('1|OK');
      }
      if(op==='map-return')return returnStore(req,res,cfg);
      requireAccountOrigin(req,cfg.origin);
      const owner=op.startsWith('owner-');
      const b=json(req,op==='create');
      ctx.actor=await identity(req,cfg,ctx.db,fetcher,owner);
      if(owner)return res.status(200).json(await ownerAction(op,b,ctx));
      if(op==='member-list')return res.status(200).json(await list(b,ctx,false));
      if(op==='member-detail'){
        if(!ctx.actor)fail('unauthorized',401);
        if(!validTrade(b.tradeNo))fail('invalid_fields');
        const row=await shop('get',{p_trade_no:b.tradeNo});
        if(!row || row.mode!==cfg.mode || row.account_id!==ctx.actor.userId)fail('not_found',404);
        return res.status(200).json({order:view(row,{detail:true})});
      }
      if(op==='status'){
        const row=await receipt(b,cfg,ctx.actor,shop);
        return res.status(200).json({order:view(row,{detail:true})});
      }
      if(!canOrder(cfg,ctx.actor,env))fail('shop_disabled',503);
      if(op==='resume'){
        const row=await receipt(b,cfg,ctx.actor,shop);
        const age=Date.now()-Date.parse(row.created_at);
        if(!Number.isFinite(age) || age<0 || age>600000 || row.paid_at || row.atm_info) fail('not_payable',409);
        return res.status(200).json({order:view(row),form:paymentForm(row,cfg)});
      }
      if(op==='map')return res.status(200).json(mapForm(cfg));
      if(op==='quote')return res.status(200).json(quote(b,await ctx.db.pricing(),cfg));
      if(op==='create')return res.status(200).json(await create(b,ctx,req));
      fail('unknown_op');
    } catch(error) {
      if(callback)return res.status(200).send('0|FAIL');
      if([400,401,403,404,405,409,413,429,503].includes(error.status) && /^[a-z_]{3,50}$/.test(error.code||'')) {
        return res.status(error.status).json({error:error.code});
      }
      return res.status(503).json({error:'unavailable'});
    }
  };
}
