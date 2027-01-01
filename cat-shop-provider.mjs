import { randomBytes } from 'node:crypto';
import { checkMac,verifyMac,checkoutFields } from './cat-ecpay-checkout.mjs';
import { queryRequest,inspectQueryResponse,inspectReturnURL } from './cat-pay-ecpay-evidence.mjs';
import { sendForm } from './cat-pay-unified.mjs';
import { parseCallback } from './cat-pay-stage-contract.mjs';
import { digest,storeFields,fail,validTrade } from './cat-shop-domain.mjs';

export function paymentForm(row,cfg) {
  if (row.mode!==cfg.mode || row.status!=='awaiting_payment' || row.atm_info || row.paid_at) return null;
  const form=checkoutFields({tradeNo:row.trade_no,total:row.total,payment:row.payment,tradeDate:row.price_snapshot.tradeDate},cfg);
  form.fields.ClientBackURL=cfg.origin+'/order-result.html';
  if (row.payment==='ATM') form.fields.PaymentInfoURL=cfg.origin+'/api/checkout?op=atm';
  form.fields.CheckMacValue=checkMac(form.fields,cfg);
  return form;
}
function formData(req) {
  if (!/^application\/x-www-form-urlencoded(?:\s*;|$)/i.test(req.headers?.['content-type']||'')) fail('invalid_callback');
  let raw=req.body;
  if (Buffer.isBuffer(raw)) raw=raw.toString('utf8');
  if (raw && typeof raw==='object' && !Array.isArray(raw) && Object.values(raw).every(v=>typeof v==='string')) raw=new URLSearchParams(raw).toString();
  try { return parseCallback(raw); }
  catch (err) {
    if (err?.code === 'invalid_callback') fail('invalid_callback');
    throw err;
  }
}
const attempt=(row,cfg)=>({mode:row.mode,merchantId:cfg.merchantId,tradeNo:row.trade_no,total:row.total,payment:row.payment});
export async function reconcile(row,cfg,fetcher,shop,notice=null) {
  const a=attempt(row,cfg);
  const raw=await sendForm(queryRequest(a,cfg,Math.floor(Date.now()/1000)),fetcher);
  const q=inspectQueryResponse(raw,a,cfg);
  if (q.classification!=='payment_reported'||(parseCallback(raw).SimulatePaid??'0')!=='0') fail('not_paid',409);
  if (notice && (q.providerTradeNo!==notice.providerTradeNo || q.paymentDate!==notice.paymentDate || q.paymentType!==notice.paymentType)) fail('payment_conflict',409);
  const paid=await shop('mark_paid',{p_trade_no:row.trade_no,p_total:row.total,p_provider:q.providerTradeNo});
  if (!confirmed(paid,cfg,row.trade_no,row.total,q.providerTradeNo)) fail('payment_conflict',409);
  return paid;
}
function confirmed(row,cfg,no,total,provider) {
  return row?.mode===cfg.mode && row.trade_no===no && row.total===total && row.provider_trade_no===provider &&
    !!row.paid_at && ['pending_confirm','making','completed','shipped','picked_up'].includes(row.status);
}
export async function notice(req,op,cfg,fetcher,shop) {
  const f=formData(req);
  if (!validTrade(f.MerchantTradeNo) || f.MerchantID!==cfg.merchantId || !verifyMac(f,cfg)) fail('invalid_callback');
  const row=await shop('get',{p_trade_no:f.MerchantTradeNo});
  if (!row || row.mode!==cfg.mode || row.trade_no!==f.MerchantTradeNo || f.TradeAmt!==String(row.total)) fail('invalid_callback');
  if (op==='atm') {
    if (row.payment!=='ATM' || !/^ATM_[a-zA-Z0-9_]+$/.test(f.PaymentType) || !/^\d{1,20}$/.test(f.TradeNo)) fail('invalid_callback');
    if (f.RtnCode!=='2' || (f.SimulatePaid??'0')!=='0') return null;
    if (row.paid_at) {
      if (!confirmed(row,cfg,row.trade_no,row.total,f.TradeNo)) fail('payment_conflict',409);
      return null;
    }
    const updated=await shop('atm',{p_trade_no:row.trade_no,p_total:row.total,p_provider:f.TradeNo,
      p_info:{bank:f.BankCode,account:f.vAccount,expires:f.ExpireDate}});
    // A payment can win the row lock after our first read. The ledger then returns the
    // paid order without transfer instructions. Acknowledge only the same payment.
    if (confirmed(updated,cfg,row.trade_no,row.total,f.TradeNo)) return null;
    if (updated?.mode!==cfg.mode || updated.trade_no!==row.trade_no || updated.total!==row.total ||
        updated.status!=='awaiting_payment' || updated.paid_at || updated.provider_trade_no!==f.TradeNo ||
        !updated.atm_info || updated.atm_info.account!==f.vAccount) fail('invalid_callback');
    return null;
  }
  const info=inspectReturnURL(new URLSearchParams(f).toString(),attempt(row,cfg),cfg);
  if (info.classification!=='payment_reported') return null;
  if (confirmed(row,cfg,row.trade_no,row.total,info.providerTradeNo)) return row;
  return reconcile(row,cfg,fetcher,shop,info);
}

// Map callbacks are browser navigation. Bind a short-lived selection to this merchant,
// return no credentials, and never treat the unsigned map response as proof of shipping.
function mode(cfg) {
  if (!['UNIMART','UNIMARTC2C'].includes(cfg.logistics) || !/^\d{1,10}$/.test(cfg.logisticsId||'')) fail('map_unavailable',503);
  return cfg.logistics;
}
function mapTag(cfg,no) {return digest(cfg.service,'shop-map',[cfg.mode,cfg.logisticsId,mode(cfg),no]).slice(0,20);}
export function mapForm(cfg) {
  const no=Date.now().toString(36).toUpperCase()+randomBytes(6).toString('hex').toUpperCase();
  return {url:(cfg.mode==='stage'?'https://logistics-stage.ecpay.com.tw':'https://logistics.ecpay.com.tw')+'/Express/map',
    fields:{MerchantID:cfg.logisticsId,MerchantTradeNo:no,LogisticsType:'CVS',LogisticsSubType:mode(cfg),
      IsCollection:'N',ServerReplyURL:cfg.origin+'/api/checkout?op=map-return',ExtraData:mapTag(cfg,no)}};
}
export function returnStore(req,res,cfg) {
  const f=formData(req),no=f.MerchantTradeNo;
  const age=Date.now()-parseInt((no||'').slice(0,-12),36);
  if (!validTrade(no)||no.length!==20||!Number.isFinite(age)||age<0||age>3600000||f.MerchantID!==cfg.logisticsId||
      f.LogisticsSubType!==mode(cfg)||f.ExtraData!==mapTag(cfg,no)) fail('invalid_store');
  const store=storeFields({id:f.CVSStoreID,name:f.CVSStoreName,address:f.CVSAddress});
  const result={tradeNo:no,store:{...store,proof:digest(cfg.service,'map-return',[cfg.mode,store])}};
  const nonce=randomBytes(18).toString('base64');
  res.setHeader('Content-Type','text/html; charset=utf-8');
  res.setHeader('Content-Security-Policy',"default-src 'none'; base-uri 'none'; frame-ancestors 'none'; script-src 'nonce-"+nonce+"'");
  const value=JSON.stringify(JSON.stringify(result)).replaceAll('<','\\u003c');
  return res.status(200).send('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><title>返回訂製</title><p>若無法返回，請啟用瀏覽器的網站儲存功能，再回到<a href="/checkout.html">訂製頁</a>。</p><script nonce="'+nonce+'">sessionStorage.setItem("cat-shop-map-result-v1",'+value+');location.replace("/checkout.html?store=1")</script></html>');
}
