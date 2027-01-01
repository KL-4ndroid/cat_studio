// Normalization for the actual storefront. Never use a browser total or paint code as authority.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { canonical, validateDesign } from './cat-gallery-contract.mjs';
import { materialManifest } from './cat-pay-material.mjs';
import { validateCms } from './cat-cms-core.mjs';

export function fail(code, status = 400) { throw Object.assign(Error(code), { code, status }); }
export const validId = v => typeof v === 'string' && /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(v);
export const validTrade = v => typeof v === 'string' && /^[a-zA-Z0-9]{1,20}$/.test(v);
export const digest = (key, purpose, data) => createHmac('sha256', key).update(purpose + '\0' + canonical(data)).digest('hex');
export function sameTag(a,b) {
  return typeof a === 'string' && /^[a-f0-9]{64}$/.test(a) && timingSafeEqual(Buffer.from(a),Buffer.from(b));
}
export function checkReceipt(v) {
  if (!validId(v.requestId) || typeof v.accessToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(v.accessToken)) fail('invalid_receipt');
}
export function published(data) {
  if (!Number.isSafeInteger(data?.revision) || data.revision < 1 || !data.config?.commerce ||
      !validateCms(data.config).ok) fail('quote_unavailable',503);
  return {commerce:data.config.commerce, revision:data.revision};
}
export function quote(input, release, cfg) {
  const {spec, side, hardware, payment, qty} = input;
  if (!(spec === 'pair' && side === 'both' || spec === 'single' && ['left','right'].includes(side)) ||
      !['clip','pin'].includes(hardware) || !['Credit','ATM'].includes(payment) ||
      !Number.isInteger(qty) || qty < 1 || qty > 5) fail('invalid_spec');
  const {commerce:c, revision} = release;
  const unit = spec === 'single' ? c.singlePrice : c.pairPrice;
  const price = {spec,side,hardware,payment,qty,revision,unit,shipping:c.shippingFee,
    total:unit * qty + c.shippingFee,termsVersion:c.termsVersion};
  return {...price,quoteId:digest(cfg.service,'shop-quote-v1',[cfg.mode,price])};
}
function line(s, max) {
  if (typeof s !== 'string' || !s.trim() || s.length>max || /[\x00-\x1f\x7f]/.test(s)) fail('invalid_fields');
  return s.trim();
}
export function storeFields(s) {
  if (typeof s?.id!=='string' || !/^\d{6}$/.test(s.id)) fail('invalid_store');
  return {id:s.id,name:line(s.name,40),address:line(s.address,150)};
}
export function customer(input, cfg) {
  const c=input.customer;
  const name=line(c?.name,40), phone=line(c?.phone,10),email=line(c?.email,120);
  if (!/^09\d{8}$/.test(phone) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('invalid_fields');
  if (cfg.mode==='stage' && (name!=='測試顧客'||phone!=='0900000000'||email!=='customer@example.invalid')) fail('synthetic_recipient_required');
  const store=storeFields(input.store);
  // ECPay map returns a browser form, not a signed list of valid stores.
  // Even map selections require a final dispatch check by the workshop.
  if (input.store.proof && !sameTag(input.store.proof,digest(cfg.service,'map-return',[cfg.mode,store]))) fail('invalid_store');
  return {name,phone,email,store:{...store,verified:false,source:input.store.proof?'map':'manual'}};
}
export function artwork(input, palette) {
  const {render}=input;
  const catName=line(input.catName || input.design?.title || '我的貓咪',40);
  const raw=Object.fromEntries(['format','version','revision','same','left','right','geometry','palette'].map(k=>[k,input.design?.[k]]));
  let design;
  try {
    raw.palette=raw.palette.map(({id,name,hex,enabled=true})=>({id,name,hex,enabled}));
    design=validateDesign(raw).snapshot;
  } catch { fail('invalid_design'); }
  if (!palette?.id) fail('palette_unavailable',503);
  try {
    const {manifest}=materialManifest({design,render,hardware:input.hardware,quantity:input.qty,paletteVersion:palette.id},palette);
    return {catName,design,render:manifest.render,materials:{left:manifest.left,right:manifest.right},paletteVersion:palette.id};
  } catch(e) {
    if (e.message==='invalid_spec') fail('invalid_design');
    fail('palette_mismatch',409);
  }
}
export function view(row,{owner=false,detail=false,notify=false,release=false}={}) {
  const p=row.price_snapshot;
  const item={tradeNo:row.trade_no,mode:row.mode,catName:row.cat_name,payment:row.payment,
    status:row.status,createdAt:row.created_at,paidAt:row.paid_at,total:row.total,
    spec:p.spec,side:p.side,qty:p.qty,hardware:p.hardware,unit:p.unit,shipping:p.shipping};
  if (!owner && detail) item.member=!!row.account_id;
  if (owner) {
    item.mailSent=row.mail_sent===true;
    item.canAdvance=!!(release && row.mode==='production' && row.paid_at && ['pending_confirm','making','completed','shipped'].includes(row.status));
    item.canNotify=!!(notify && row.mode==='production' && row.paid_at && !item.mailSent);
    if (detail) Object.assign(item,{design:row.design,render:p.render,customer:row.customer,
      providerTradeNo:row.provider_trade_no,materials:p.materials});
  } else if (detail && row.payment==='ATM' && row.status==='awaiting_payment') {
    item.atm=row.atm_info || null;
  }
  return item;
}
