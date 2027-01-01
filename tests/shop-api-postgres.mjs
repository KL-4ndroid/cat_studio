// Real API and PostgreSQL order layer. Auth / catalogue / gateway / mail are local fixtures.
// Only an explicitly selected, freshly created loopback database in a disposable cluster.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {randomUUID,randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {makeCheckoutHandler} from '../cat-pay-api.mjs';
import {checkMac} from '../cat-ecpay-checkout.mjs';
import {CMS_DEFAULTS} from '../cat-cms-core.mjs';
import {syntheticCheckoutSnapshot} from './pay-stage-fixture.mjs';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
const root=fileURLToPath(new URL('../',import.meta.url));
const require=createRequire(import.meta.url);
const origin='https://shop.invalid';
const owner='00000000-0000-4000-8000-000000000001', member='00000000-0000-4000-8000-000000000002';
const paletteId='00000000-0000-4000-8000-000000000042';
const expiry=Math.floor(Date.now()/1000)+900;
const roleToken=id=>'local.'+Buffer.from(JSON.stringify({sub:id,session_id:'1'+id.slice(1),role:'authenticated',
  iss:'https://fixture.supabase.co/auth/v1',aud:'authenticated',exp:expiry})).toString('base64url')+'.test';
const asMember={cookie:'__Host-cat-account-access='+roleToken(member)}, asOwner={authorization:'Bearer '+roleToken(owner)};
const response=(o,status=200)=>Response.json(o,{status});
const opts={qty:2,hardware:'pin',spec:'single',side:'right',payment:'Credit'};
const sample=syntheticCheckoutSnapshot(normalizeGeometry({}));
const getAuth=()=>({requestId:randomUUID(),accessToken:randomBytes(32).toString('base64url')});
const base={...opts,design:sample.design,render:sample.render,confirmed:true,member:false,catName:'栗子',
  customer:{name:'測試顧客',phone:'0900000000',email:'customer@example.invalid'},
  store:{id:'012345',name:'栗子門市',address:'測試市測試路 1 號'}};

async function postgres(t){
  const {Client}=require(process.env.CAT_SHOP_PG_PATH||'pg');
  const port=Number(process.env.CAT_SHOP_PG_PORT);
  if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Set the disposable loopback PostgreSQL port explicitly');
  const password=process.env.CAT_SHOP_PG_PASSFILE?(await readFile(process.env.CAT_SHOP_PG_PASSFILE,'utf8')).trim():process.env.CAT_SHOP_PG_PASSWORD;
  const options={host:'127.0.0.1',port,user:'postgres',password,ssl:false,connectionTimeoutMillis:4000};
  const database='cat_shop_adapter_test_'+randomBytes(6).toString('hex');
  const admin=new Client({...options,database:'postgres'});
  await admin.connect();
  try {await admin.query('create database '+database);} finally {await admin.end();}
  const pg=new Client({...options,database});
  await pg.connect();t.after(()=>pg.end());
  assert.equal((await pg.query('select current_database() db')).rows[0].db,database);
  const fixture=await readFile(resolve(root,'tests/fulfilment-postgres.sql'),'utf8');
  const start=fixture.indexOf('create table public.studio_config'),end=fixture.indexOf('-- Seed only the disposable fixture');
  assert(start>0 && end>start);
  await pg.query(fixture.slice(start,end));
  await pg.query(await readFile(resolve(root,'docs/cat-pay/fulfilment.sql'),'utf8'));
  await pg.query('set role service_role');
  return async(name,args)=>{
    assert.match(name,/^pay_shop_[a-z_]+$/);
    const keys=Object.keys(args);
    assert(keys.every(k=>/^p_[a-z_]+$/.test(k)));
    const params=keys.map((k,i)=>k+' => $'+(i+1)).join(',');
    try {
      const r=await pg.query('select public.'+name+'('+params+') result',Object.values(args));
      return response(r.rows[0].result);
    } catch(e){
      if(['42501','P0001','23505'].includes(e.code))return response({message:e.message},400);
      console.error('RPC fixture failed',name,e.code);throw e;
    }
  };
}
function app(rpc) {
  const env={VERCEL_ENV:'production',CAT_PAY_ENABLED:'1',CAT_CMS_ENABLED:'1',CAT_CHECKOUT_ORIGIN:origin,
    SUPABASE_URL:'https://fixture.supabase.co',SUPABASE_SERVICE_ROLE_KEY:randomUUID(),SUPABASE_ANON_KEY:randomUUID(),
    ECPAY_MODE:'production',ECPAY_MERCHANT_ID:'1234',ECPAY_HASH_KEY:randomUUID(),ECPAY_HASH_IV:randomUUID(),
    CAT_SHOP_INTAKE:'production',CAT_LOGISTICS_TYPE:'UNIMARTC2C',CAT_SHOP_TEST_USERS:member,
    CAT_SHOP_NOTIFY:'1',CAT_EMAIL_API_KEY:randomUUID(),CAT_EMAIL_FROM:'shop@example.invalid'};
  const state={queries:0,emails:0,unavailable:false,payment:null,palette:sample.design.palette,geometry:sample.design.geometry};
  const sign=fields=>({...fields,CheckMacValue:checkMac(fields,{hashKey:env.ECPAY_HASH_KEY,hashIV:env.ECPAY_HASH_IV})});
  async function fetcher(url,init) {
    const u=new URL(url);
    if(url==='https://api.resend.com/emails'){
      state.emails++;
      return response({},state.mailFailed?503:200);
    }
    if(['payment-stage.ecpay.com.tw','payment.ecpay.com.tw'].includes(u.host) && u.pathname==='/Cashier/QueryTradeInfo/V5'){
      state.queries++;
      const q=Object.fromEntries(new URLSearchParams(init.body));
      if(q.MerchantTradeNo!==state.payment?.MerchantTradeNo)return response({},503);
      const {MerchantID,TradeNo,MerchantTradeNo,TradeAmt,PaymentDate,PaymentType}=state.payment;
      return new Response(new URLSearchParams(sign({MerchantID,TradeNo,MerchantTradeNo,TradeAmt,PaymentDate,PaymentType,TradeStatus:state.unpaid?'0':'1'})));
    }
    assert.equal(u.origin,env.SUPABASE_URL);
    if(u.pathname==='/auth/v1/user'){
      const id=[owner,member].find(x=>init.headers.Authorization==='Bearer '+roleToken(x));
      return id?response({id,role:'authenticated',email:'example@example.invalid',email_confirmed_at:new Date().toISOString()}):response({},401);
    }
    if(u.pathname.endsWith('/cat_account_session_active'))return response(!state.loggedOut);
    if(u.pathname.endsWith('/cms_public_config'))return state.unavailable?response({},503):response({revision:1,config:CMS_DEFAULTS});
    if(u.pathname.endsWith('/studio_config'))return response([{active_version:paletteId}]);
    if(u.pathname.endsWith('/studio_palette_versions'))return response([{id:paletteId,geometry:state.geometry,
      palette:state.palette.map((p,i)=>({...p,code:'SYN-'+i,enabled:true}))}]);
    return rpc(u.pathname.split('/').pop(),JSON.parse(init.body));
  }
  const handler=makeCheckoutHandler({env,fetcher});
  async function call(op,body,extra={}){
    const res={headers:{},setHeader(k,v){this.headers[k]=v;},status(s){this.code=s;return this;},
      send(v){this.value=v;},json(v){this.value=v;}};
    await handler({url:'/api/checkout?op='+op,method:body===undefined?'GET':'POST',
      headers:{host:'shop.invalid',origin,'content-type':typeof body==='string'?'application/x-www-form-urlencoded':'application/json',...extra},body},res);
    return res;
  }
  function notice(order,changes={}){
    return {MerchantID:env.ECPAY_MERCHANT_ID,MerchantTradeNo:order.tradeNo,TradeAmt:String(order.total),TradeNo:'8'+String(Math.floor(Math.random()*1e12)),
      PaymentDate:'2026/12/30 12:30:00',PaymentType:order.payment+'_TEST',RtnCode:'1',SimulatePaid:'0',...changes};
  }
  const post=(op,fields)=>call(op,new URLSearchParams(sign(fields)).toString());
  return {call,state,env,notice,post};
}

test('intake off by default and when a preview has production credentials', async()=>{
  const {call,env}=app(()=>{throw Error('cannot touch db')});
  delete env.CAT_SHOP_INTAKE;
  assert.equal((await call('capabilities')).value.open,false);
  assert.equal((await call('create',base)).code,503);
  env.CAT_SHOP_INTAKE='production';env.VERCEL_ENV='preview';
  assert.equal((await call('capabilities')).value.open,false);
  assert.equal((await call('create',base)).code,503);
});

test('invalid map responses are bad requests, while invalid payment notifications retain the gateway ACK contract',async()=>{
  const {call,env}=app(()=>{throw Error('no database calls for malformed input')});
  env.CAT_SHOP_INTAKE=env.ECPAY_MODE='stage';
  env.VERCEL_ENV='preview';
  for(const raw of ['', 'MerchantTradeNo=%zz', 'ExtraData=a&ExtraData=b']){
    const map=await call('map-return',raw);
    assert.equal(map.code,400);
    assert.deepEqual(map.value,{error:'invalid_callback'});
    for(const op of ['callback','atm']){
      const notice=await call(op,raw);
      assert.equal(notice.code,200);
      assert.equal(notice.value,'0|FAIL');
    }
  }
});

test('ATM payment overtakes issuance after the initial order read',async t=>{
  const rpc=await postgres(t);
  let payment, paidReply, writes=0;
  const {call,env,state,post,notice}=app(async(name,args)=>{
    // The payment commits after the issue handler read the pending row, before its FOR UPDATE.
    if(name==='pay_shop_atm'){
      writes++;
      paidReply=await post('callback',payment);
    }
    return rpc(name,args);
  });
  env.CAT_SHOP_INTAKE=env.ECPAY_MODE='stage';
  env.VERCEL_ENV='preview';
  const {memberBinding}=(await call('capabilities',undefined,asMember)).value;
  const q=(await call('quote',{...opts,payment:'ATM'},asMember)).value;
  const auth=getAuth();
  const created=await call('create',{...base,...auth,member:true,memberBinding,payment:'ATM',quoteId:q.quoteId,total:q.total},asMember);
  assert.equal(created.code,200);
  state.payment=payment=notice(created.value.order,{PaymentType:'ATM_TAISHIN'});
  const info={...payment,RtnCode:'2',BankCode:'012',vAccount:'0123456789012345',ExpireDate:'2099/01/01'};
  delete env.CAT_SHOP_INTAKE;
  const issued=await post('atm',info);
  assert.equal(paidReply.value,'1|OK');
  assert.equal(issued.value,'1|OK');
  assert.equal((await post('atm',info)).value,'1|OK');
  assert.equal((await post('atm',{...info,TradeNo:'999'})).value,'0|FAIL');
  assert.equal(writes,1);
  const {order}=(await call('status',auth,asMember)).value;
  assert.equal(order.status,'pending_confirm');
  assert.ok(order.paidAt && !order.atm);
  assert.equal(state.queries,1);
  assert.equal(state.emails,0);
});

test('integrated checkout · mounted handler + disposable PostgreSQL',async t=>{
  const rpc=await postgres(t);
  const {call,env,state,post,notice}=app(rpc);
  const q=await call('quote',opts);
  assert.equal(q.code,200);
  const auth=getAuth(),input={...base,...auth,quoteId:q.value.quoteId,total:900};
  const first=await call('create',input);
  assert.equal(first.code,200,first.value.error);
  const {order,form}=first.value;
  const {tradeNo}=order;
  assert.equal(order.total,900);assert.equal(order.qty,2);assert.equal(order.side,'right');
  assert.equal(form.fields.TotalAmount,'900');
  assert.equal(form.fields.ClientBackURL,origin+'/order-result.html');
  assert.ok(form.url.startsWith('https://payment.ecpay.com.tw/'));
  const detail=()=>call('owner-detail',{tradeNo},asOwner);
  const status=()=>call('status',auth);
  const a=await detail();
  assert.equal(a.code,200,a.value.error);
  assert.deepEqual(a.value.order.customer.email,input.customer.email);
  assert.equal(a.value.order.materials.right[0].code,'SYN-0');
  assert.equal(a.value.order.design.left.drawing.length,1);
  assert.equal(a.value.order.customer.store.id,'012345');
  assert.equal(a.value.order.customer.store.verified,false);
  assert.equal((await call('resume',auth)).value.form.fields.MerchantTradeNo,tradeNo);
  const again=await call('create',input);
  assert.equal(again.value.order.tradeNo,tradeNo);
  assert.equal(again.value.form,null);
  assert.equal((await call('create',{...input,catName:'不同作品'})).code,409);
  assert.equal((await call('status',{...auth,accessToken:getAuth().accessToken})).code,404);
  assert.equal((await call('member-detail',{tradeNo},asMember)).code,404);
  assert.equal((await call('owner-list',{},{})).code,401);
  assert.equal((await call('owner-list',{},{authorization:'Bearer '+roleToken(member)})).code,403);
  assert.equal((await call('quote',opts,{origin:'https://untrusted.invalid'})).code,403);
  assert.equal((await call('create',{...input,total:1})).code,409);
  assert.equal((await call('create',{...input,design:null})).code,400);
  state.unavailable=true;
  assert.equal((await call('create',input)).code,503);
  state.unavailable=false;
  const payment=notice(order);
  state.payment=payment;
  delete env.CAT_SHOP_INTAKE;
  assert.equal((await call('create',input)).code,503);
  assert.equal((await post('callback',{...payment,SimulatePaid:'1'})).value,'1|OK');
  assert.equal((await post('callback',{...payment,TradeAmt:'1'})).value,'0|FAIL');
  assert.equal((await call('callback','RtnCode=1')).value,'0|FAIL');
  assert.equal(state.queries,0);
  state.unpaid=true;
  assert.equal((await post('callback',payment)).value,'0|FAIL');
  assert.equal((await status()).value.order.status,'awaiting_payment');
  state.unpaid=false;
  assert.equal((await post('callback',payment)).value,'1|OK');
  assert.equal((await post('callback',payment)).value,'1|OK');
  assert.equal(state.emails,1);
  const paid=(await status()).value.order;
  assert.equal(paid.status,'pending_confirm');
  assert.equal(paid.member,false);assert(!paid.customer && !paid.materials && !paid.design);
  assert.equal((await detail()).value.order.canAdvance,false);
  const from='pending_confirm',to='making';
  assert.equal((await call('owner-advance',{tradeNo,from,to,storeConfirmed:true},asOwner)).code,403);
  env.CAT_SHOP_MANUAL_RELEASE='1';
  assert.equal((await call('owner-advance',{tradeNo,from,to},asOwner)).code,403);
  assert.equal((await call('owner-advance',{tradeNo,from,to,storeConfirmed:true},asOwner)).code,200);
  assert.equal((await status()).value.order.status,'making');
  assert.equal(state.emails,2);
  env.CAT_SHOP_INTAKE='stage';env.ECPAY_MODE='stage';
  assert.equal((await call('capabilities')).value.open,false);
  assert.equal((await status()).code,404);
  const c=(await call('capabilities',undefined,asMember)).value;
  const quote=(await call('quote',{...opts,payment:'ATM'},asMember)).value;
  const stageAuth=getAuth();
  const stage=await call('create',{...input,...stageAuth,member:true,memberBinding:c.memberBinding,quoteId:quote.quoteId,payment:'ATM'},asMember);
  assert.equal(stage.code,200,stage.value.error);
  assert.ok(stage.value.form.url.startsWith('https://payment-stage.ecpay.com.tw/'));
  assert.equal((await call('status',stageAuth)).code,404);
  const atm=notice(stage.value.order);
  const info={...atm,RtnCode:'2',BankCode:'012',vAccount:'123456789',ExpireDate:'2099/01/01'};
  assert.equal((await post('atm',info)).value,'1|OK');
  assert.equal((await post('atm',info)).value,'1|OK');
  const detailMember=()=>call('member-detail',{tradeNo:atm.MerchantTradeNo},asMember);
  const pending=(await detailMember()).value.order;
  assert.equal(pending.atm.account,'123456789');assert.equal(pending.status,'awaiting_payment');
  assert.equal((await call('resume',stageAuth,asMember)).code,409);
  state.payment=atm;
  const updated=await call('owner-reconcile',{tradeNo:atm.MerchantTradeNo},asOwner);
  assert.equal(updated.code,200,updated.value.error);
  assert.equal(updated.value.order.canAdvance,false);
  assert.equal((await detailMember()).value.order.status,'pending_confirm');
  assert.equal(state.emails,2);
  assert.equal((await call('member-list',{},asMember)).value.orders.length,1);
  state.loggedOut=true;
  assert.equal((await call('member-list',{},asMember)).code,401);
});
test('mobile editor → API → PostgreSQL → gateway fixture → customer and owner',async t=>{
  const mod=require(process.env.CAT_PLAYWRIGHT_PATH||'playwright');
  const browser=await (mod.pw||mod).chromium.launch({headless:true});
  t.after(()=>browser.close());
  const rpc=await postgres(t), {call,state,notice,post}=app(rpc);
  const source=process.env.CAT_SHOP_PUBLIC_PALETTE;
  if(source){
    const palette=JSON.parse(await readFile(source,'utf8'));
    state.palette=palette.palette;state.geometry=palette.geometry;
  }else{
    state.palette=Array.from({length:14},(_,i)=>({id:'p-'+i,name:'色'+i,hex:'#'+(0x996640+i*128).toString(16),enabled:true}));
  }
  const types={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css',
    '.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.jpg':'image/jpeg','.json':'application/json'};
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'zh-TW',serviceWorkers:'block'});
  const page=await ctx.newPage();
  page.setDefaultTimeout(9500);
  let transaction,forwarded=0;
  const events=[];
  await ctx.route('**/*',async route=>{
    const req=route.request(),u=new URL(req.url());
    if(u.href==='https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5' && req.method()==='POST'){
      forwarded++;
      const fields=new URLSearchParams(req.postData());
      assert.equal(fields.get('TotalAmount'),'900');
      assert.equal(fields.get('MerchantTradeNo'),transaction.tradeNo);
      return route.fulfill({contentType:'text/html',body:'<title>Intercepted payment</title>'});
    }
    if(u.origin!==origin)return route.abort();
    if(u.pathname==='/api/checkout'){
      const op=u.searchParams.get('op');
      const result=await call(op,req.postData()||undefined,req.headers());
      events.push([op,result.code,result.value?.error]);
      if(op==='create' && result.code===200)transaction=result.value.order;
      return route.fulfill({status:result.code,json:result.value});
    }
    if(u.pathname==='/api/config')return route.fulfill({json:{revision:1,config:CMS_DEFAULTS}});
    if(u.pathname==='/api/studio' && u.searchParams.get('action')==='palette'){
      return route.fulfill({json:{version:paletteId,palette:state.palette,geometry:state.geometry}});
    }
    const file=resolve(root,u.pathname.slice(1)||'index.html'),type=types[extname(file)];
    if(type && file.startsWith(root)&&req.method()==='GET') {
      const body=await readFile(file).catch(()=>null);
      if(body)return route.fulfill({body,contentType:type});
    }
    return route.fulfill({status:404,json:{}});
  });
  const press=async s=>page.locator(s).first().tap();
  try{
    await page.goto(origin+'/?draw=1',{waitUntil:'networkidle'});
    await press('#drawSvg');await press('.ccb-confirm:visible, #v42Done:visible');
    await page.locator('#catCatNameInput').fill('栗子');
    await press('#v42Order');await page.waitForURL(origin+'/checkout.html');
    await page.locator('#shop').waitFor();
    const counts=await page.evaluate(()=>{
      const d=JSON.parse(sessionStorage.getItem('cat-shop-snapshot-v1')).design;
      return [d.left.drawing.length,d.palette.length];
    });
    assert(counts[0]>0);
    assert.equal(counts[1],state.palette.length);
    await press('[value=single]');await press('[value=right]');await press('#plus');await press('[value=pin]');
    await press('#next');await press('#manual');
    for(const [id,value] of Object.entries({...base.customer,storeId:base.store.id,storeName:base.store.name,storeAddress:base.store.address})){
      await page.locator('#'+id).fill(value);
    }
    await press('#next');await page.locator('#shop[aria-busy=false]').waitFor();
    await press('#agree');await press('#next');
    await page.waitForURL('https://payment.ecpay.com.tw/Cashier/AioCheckOut/V5');
    assert.equal(forwarded,1);
    await page.goto(origin+'/order-result.html');
    await page.getByText('等待付款確認',{exact:true}).first().waitFor();
    const paid=notice(transaction);state.payment=paid;
    assert.equal((await post('callback',paid)).value,'1|OK');
    await page.reload();await page.getByText('付款已確認',{exact:true}).first().waitFor();
    const ownerList=await call('owner-list',{},asOwner);
    assert.equal(ownerList.value.orders.length,1);
    const detail=await call('owner-detail',{tradeNo:transaction.tradeNo},asOwner);
    const d=detail.value.order;
    assert.equal(d.status,'pending_confirm');assert.equal(d.qty,2);assert.equal(d.side,'right');
    assert.equal(d.hardware,'pin');assert.equal(d.total,900);assert.equal(d.catName,'栗子');
    assert.equal(d.customer.store.id,base.store.id);
    assert.equal(d.design.left.drawing.length,counts[0]);assert(d.materials.right.length>0);
    assert.equal(d.canAdvance,false);assert.equal(state.emails,1);
    assert.equal(forwarded,1);
  } catch(e){
    console.error('Operations (no customer or gateway fields)',events);
    throw e;
  }
});
