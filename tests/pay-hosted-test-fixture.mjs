// Isolated HTTPS handler fixture: Auth/REST responses are mocked, never hosted credentials.
import assert from 'node:assert/strict';
import {randomUUID,randomBytes} from 'node:crypto';
import {makeHostedTestHandler} from '../cat-pay-hosted-test-handler.mjs';
import {hostedContext} from '../cat-pay-hosted-boundary.mjs';
import {normalizeGeometry} from '../cat-calibration-renderer.mjs';
import {syntheticCheckoutSnapshot} from './pay-stage-fixture.mjs';
export function hostedFixture(){
 const origin='https://qa.cat.invalid',url='https://qa-fixture.supabase.co',service='synthetic-service-only-'+randomBytes(24).toString('hex'),anon='synthetic-anon';
 const env={CAT_PAY_HOSTED_TEST_ENABLED:'1',VERCEL_ENV:'production',CAT_ACCOUNT_ENABLED:'1',CAT_ACCOUNT_ORIGIN:origin,SUPABASE_URL:url,SUPABASE_SERVICE_ROLE_KEY:service,SUPABASE_ANON_KEY:anon};
 const actors=Object.fromEntries(['member','other','owner','outsider'].map(role=>{
  const userId=randomUUID(),sessionId=randomUUID(),claims={sub:userId,session_id:sessionId,iss:url+'/auth/v1',aud:'authenticated',role:'authenticated',exp:Math.floor(Date.now()/1000)+3600};
  const jwt=Buffer.from('{}').toString('base64url')+'.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.synthetic';
  return [role,{role:role==='owner'?'owner':'member',userId,sessionId,jwt,active:true,allowed:role!=='outsider'}];
 }));
 const byToken=new Map(Object.values(actors).map(a=>[a.jwt,a])),byId=new Map(Object.values(actors).map(a=>[a.userId,a]));
 const snap=syntheticCheckoutSnapshot(normalizeGeometry({})),{title,code,specification,...design}=snap.design;
 const paletteVersion=randomUUID(),trusted={id:paletteVersion,geometry:design.geometry,palette:design.palette.map(p=>({...p,code:'SYNTHETIC-001'}))};
 const policy={mode:'candidate',approved:true,version:'hosted-test-v1',unit:800,home:80,manual:0,maxQuantity:5,delivery:['home','manual'],payments:['Credit','ATM']};
 let activePalette=paletteVersion,policyAvailable=true,createCount=0;
 const orders=new Map(),calls=[];
 const json=(v,status=200)=>new Response(JSON.stringify(v),{status,headers:{'Content-Type':'application/json'}});
 const err=(message,status=400)=>json({message},status);
 const state=()=>({revision:0,paymentState:'pending',workState:'unreviewed',reconcileState:'unverified',refundState:'none',received:0,refunded:0,workAuthorization:'none',manufacturingReleased:false});
 const project=(row,role)=>{const s=row.p_snapshot;return {id:row.p_id,mode:'candidate',testOnly:true,createdAt:row.createdAt,total:s.pricing.total,quantity:s.quantity,delivery:s.delivery,payment:s.payment,state:state(),design:s.design,designHash:s.designHash,render:s.render,hardware:s.hardware,pricing:s.pricing,materials:role==='owner'?s.materials:null,manifestHash:role==='owner'?s.manifestHash:null,atm:null,history:[]};};
 const fetcher=async(path,opt)=>{
  assert(path.startsWith(url+'/'));const route=path.slice(url.length);calls.push(route);
  assert.equal(opt.cache,'no-store');assert.equal(opt.redirect,'error');
  if(route==='/auth/v1/user'){
   const actor=byToken.get(opt.headers.Authorization.slice(7));if(!actor||opt.headers.apikey!==anon)return err('unauthorized',401);
   return json({id:actor.userId,role:'authenticated',is_anonymous:false,email:'synthetic@example.invalid',email_confirmed_at:new Date(0).toISOString()});
  }
  assert.equal(opt.headers.apikey,service);assert.equal(opt.headers.Authorization,'Bearer '+service);
  if(route==='/rest/v1/studio_config?singleton=eq.true&select=active_version')return json([{active_version:activePalette}]);
  const b=JSON.parse(opt.body);
  if(route==='/rest/v1/rpc/cat_account_session_active'){const a=byId.get(b.p_actor);return json(!!a?.active&&a.sessionId===b.p_session);}
  const a=byId.get(b.p_user);
  if(!a?.active||a.sessionId!==b.p_session)return err('unauthorized');
  if(!a.allowed||a.role!==b.p_role)return err('forbidden');
  if(route.endsWith('/cat_pay_test_quote_context'))return !policyAvailable||b.p_policy!==policy.version?err('policy_unavailable'):b.p_palette!==paletteVersion?err('palette_mismatch'):json({policy,trustedPalette:trusted});
  if(route.endsWith('/cat_pay_test_list'))return json([...orders.values()].filter(o=>a.role==='owner'||o.p_user===a.userId).map(o=>{const p=project(o,a.role);return {id:p.id,testOnly:true,createdAt:p.createdAt,total:p.total,payment:p.payment,state:p.state};}));
  if(route.endsWith('/cat_pay_test_detail')){const o=orders.get(b.p_id);if(!o||a.role!=='owner'&&o.p_user!==a.userId)return err('not_found');return json(project(o,a.role));}
  if(route.endsWith('/cat_pay_test_create')){
   if(a.role!=='member')return err('forbidden');createCount++;
   const old=orders.get(b.p_id);if(old){if(old.p_user!==a.userId)return err('not_found');if(old.p_input!==b.p_input||old.p_guest!==b.p_guest)return err('request_conflict');return json(project(old,a.role));}
   if(b.p_snapshot.materials.paletteVersion!==activePalette)return err('palette_mismatch');
   const row={...b,createdAt:new Date().toISOString()};orders.set(b.p_id,row);return json(project(row,a.role));
  }
  throw Error('unexpected_rpc:'+route);
 };
 const handler=makeHostedTestHandler({env,fetcher});
 const invoke=async(action,b,{actor=actors.member,headers={},method='POST',query=null,handlerOverride=handler}={})=>{
  const owner=action.startsWith('owner-'),base={host:new URL(origin).host,origin,'sec-fetch-site':'same-origin','content-type':'application/json',...(actor?owner?{authorization:'Bearer '+actor.jwt}:{cookie:'__Host-cat-account-access='+actor.jwt,'x-cat-account-context':hostedContext(service,actor)}:{})};
  const req={method,query:query??{action},headers:{...base,...headers},body:b};const result={headers:{},status:0,body:null};
  const res={setHeader(k,v){result.headers[k]=v},status(n){result.status=n;return this},json(v){result.body=v;return this}};
  await handlerOverride(req,res);return result;
 };
 const input=()=>({requestId:randomUUID(),accessToken:randomBytes(32).toString('base64url'),design:structuredClone(design),render:{...snap.render},hardware:'clip',quantity:1,delivery:'home',payment:'Credit',recipient:{name:'測試顧客',phone:'0900000000',email:'customer@example.invalid',address:'測試市測試區測試路1號（非真實地址）'},confirmed:true,paletteVersion,policyVersion:policy.version});
 return {env,origin,url,service,actors,byToken,handler,fetcher,invoke,snap,design,paletteVersion,policy,orders,calls,input,activePalette(v){activePalette=v},policyAvailable(v){policyAvailable=v},createCount:()=>createCount};
}
