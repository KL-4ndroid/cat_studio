// Isolated checkout client. Never mount or submit a provider form.
// Guest capability stays in this tab only; member identity is a stable server HMAC.
const PENDING='cat-pay-production-pending-v1',SNAP='cat-pay-production-snapshot-v1';
const ID=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const HEX=/^[a-f0-9]{64}$/,TOKEN=/^[A-Za-z0-9_-]{43}$/;
const fail=c=>{throw Error(c)};
const flags=v=>v?.testOnly===true&&v.externalPayments===false&&v.manufacturingReleased===false;
const roleOk=r=>r==='member'||r==='guest';
const money=n=>Number.isSafeInteger(n)&&n>=0&&n<=1000000;
function secure(){if(location.protocol!=='https:'||window.parent!==window)fail('not_found');}
async function request(role,action,body,binding=null){
 secure();if(!roleOk(role)||!['session','quote','create','detail','list','claim'].includes(action))fail('invalid_fields');
 let r;try{r=await fetch('/api/checkout?action=candidate-'+role+'-'+action,{method:'POST',credentials:role==='member'?'same-origin':'omit',headers:{'Content-Type':'application/json',...(binding?{'x-cat-candidate-binding':binding}:{})},body:JSON.stringify(body),cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(25000)});}catch{fail('network_error')}
 let v;try{v=await r.json()}catch{fail('ledger_unavailable')}
 if(!r.ok)fail(v?.error||'ledger_unavailable');return v;
}
export async function session(role){
 if(role==='guest')return {role,binding:null};
 if(role!=='member')fail('invalid_fields');
 const v=await request(role,'session',{});
 if(!flags(v)||v.role!==role||!HEX.test(v.binding||''))fail('unauthorized');
 return {role,binding:v.binding};
}
async function same(s){const n=await session(s?.role);if(n.binding!==s.binding)fail('request_conflict');return n;}
export function readPending(){
 secure();const raw=sessionStorage.getItem(PENDING);if(!raw)return null;
 if(raw.length>1100000)fail('invalid_storage');let v;try{v=JSON.parse(raw)}catch{fail('invalid_storage')}
 if(!v||!roleOk(v.role)||!ID.test(v.id||'')||!['pending','complete'].includes(v.status)||(v.role==='member'?!HEX.test(v.binding||''):v.binding!==null||!TOKEN.test(v.token||''))||v.status==='pending'&&(v.body?.input?.requestId!==v.id||!ID.test(v.body.reviewId||'')||!TOKEN.test(v.body.input.accessToken||'')||v.role==='guest'&&v.token!==v.body.input.accessToken)||v.status==='complete'&&Object.hasOwn(v,'body'))fail('invalid_storage');
 return v;
}
export function assertHandoffAvailable(){if(readPending())fail('request_conflict');}
export function loadSnapshot(){
 secure();let d;try{const raw=sessionStorage.getItem(SNAP);if(!raw||raw.length>=4000000)fail('design_required');d=JSON.parse(raw);}catch{fail('design_required')}
 if(d?.design?.format!=='MILUBANBAN-CAT-DESIGN-V4'||d.design.version!==4||!ID.test(d.txContext?.paletteVersion||'')||d.render?.renderer!=='catlab-2d-v1'||!['natural','flat'].includes(d.render.pigment)||typeof d.pearls!=='boolean'||d.render.pearls!==d.pearls||!Array.isArray(d.images)||d.images.length!==2||d.images.some(s=>typeof s!=='string'||!s.startsWith('<svg')||s.length>=1000000))fail('design_required');
 return d;
}
export async function quoteFor(s,b){
 const n=await same(s),v=await request(n.role,'quote',b,n.binding);
 if(!flags(v)||!ID.test(v.reviewId||'')||!/^cfg-production-[1-9]\d{0,3}$/.test(v.policyVersion||'')||v.paletteVersion!==b.paletteVersion||v.quantity!==b.quantity||v.payment!==b.payment||!money(v.unit)||v.unit<1||!money(v.subtotal)||!money(v.shipping)||!money(v.total)||v.subtotal!==v.quantity*v.unit||v.total!==v.subtotal+v.shipping||!Number.isInteger(v.maxQuantity)||v.maxQuantity<1||v.maxQuantity>5||v.quantity>v.maxQuantity||!Array.isArray(v.paymentMethods)||!v.paymentMethods.includes(v.payment)||v.paymentMethods.some(x=>!['Credit','ATM'].includes(x))||!Number.isInteger(v.leadDaysMin)||!Number.isInteger(v.leadDaysMax)||v.leadDaysMin<1||v.leadDaysMax<v.leadDaysMin||!Number.isInteger(v.atmExpiryDays)||v.atmExpiryDays<1)fail('invalid_quote');
 return v;
}
function validReceipt(v,id){
 const p=v?.pricing;
 if(!flags(v)||v.id!==id||v.mode!=='production-candidate'||!['pending','awaiting_confirmation','matched_evidence_candidate','exception','cancelled','expired','late_evidence'].includes(v.paymentState)||!Number.isInteger(v.quantity)||v.quantity<1||v.quantity>5||!money(v.total)||v.total<1||!Number.isInteger(v.revision)||v.revision<0||v.revision>1000||!['Credit','ATM'].includes(v.payment)||!p||p.currency!=='TWD'||!money(p.unit)||!money(p.subtotal)||!money(p.shipping)||p.subtotal!==p.unit*v.quantity||p.total!==v.total||p.total!==p.subtotal+p.shipping)fail('invalid_receipt');
 return v;
}
function save(p){const raw=JSON.stringify(p);if(raw.length>1100000)fail('storage_limit');sessionStorage.setItem(PENDING,raw);}
export function prepare(s,body){
 assertHandoffAvailable();const i=body?.input;if(!roleOk(s?.role)||s.role==='member'&&!HEX.test(s.binding||'')||s.role==='guest'&&s.binding!==null||!ID.test(i?.requestId||'')||!TOKEN.test(i.accessToken||'')||!ID.test(body.reviewId||'')||new TextEncoder().encode(JSON.stringify(body)).length>958192)fail('invalid_fields');
 const p={status:'pending',id:i.requestId,role:s.role,binding:s.binding,...(s.role==='guest'?{token:i.accessToken}:{}),body};save(p);return p;
}
export async function resume(s){
 const p=readPending();if(!p||p.role!==s.role||p.binding!==s.binding)fail('request_conflict');
 const n=await same(s),detail={id:p.id,...(p.role==='guest'?{accessToken:p.token}:{})};
 let v;try{v=validReceipt(await request(n.role,'detail',detail,n.binding),p.id)}catch(e){
  if(e.message!=='not_found'||p.status!=='pending')throw e;
  v=validReceipt(await request(n.role,'create',p.body,n.binding),p.id);
 }
 const current=readPending();if(current?.id!==p.id||current.role!==p.role||current.binding!==p.binding||current.token!==p.token)fail('request_conflict');
 save({status:'complete',id:p.id,role:p.role,binding:p.binding,...(p.role==='guest'?{token:p.token}:{})});sessionStorage.removeItem(SNAP);return v;
}
export function clearConfirmed(){const p=readPending();if(p?.status!=='complete')fail('request_conflict');sessionStorage.removeItem(PENDING);}
export async function detail(s,id,token){if(!ID.test(id)||s.role==='guest'&&!TOKEN.test(token||''))fail('invalid_fields');const n=await same(s);return validReceipt(await request(n.role,'detail',{id,...(n.role==='guest'?{accessToken:token}:{})},n.binding),id);}
export async function list(s){if(s.role!=='member')fail('forbidden');const n=await same(s),v=await request('member','list',{},n.binding);if(!flags(v)||!Array.isArray(v.items)||v.items.length>20||v.items.some(x=>!ID.test(x?.id||'')))fail('invalid_receipt');return v.items.map(x=>validReceipt(x,x.id));}
export async function claim(s,id,token){if(s.role!=='member'||!ID.test(id)||!TOKEN.test(token||''))fail('invalid_fields');const n=await same(s);return validReceipt(await request('member','claim',{id,accessToken:token},n.binding),id);}
