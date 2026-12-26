// Unified ECPay path: ONE code path for stage and production.
// Switching to live = set env keys + CAT_PAY_ENABLED=1 + ECPAY_MODE=production.
// Default: disabled. No keys in code, no implicit network (fetch injected).
import { checkMac, verifyMac, checkoutFields, classifyCallback } from './cat-ecpay-checkout.mjs';
import { DEFAULT_EMAIL_TEMPLATES, renderTemplate, canTransition } from './cat-order-flow.mjs';

const HOSTS = {
  stage: 'https://payment-stage.ecpay.com.tw',
  production: 'https://payment.ecpay.com.tw',
};
export function payConfigFromEnv(env = {}) {
  const mode = env.ECPAY_MODE === 'production' ? 'production' : env.ECPAY_MODE === 'stage' ? 'stage' : null;
  const enabled = env.CAT_PAY_ENABLED === '1';
  const cfg = {
    mode, enabled,
    liveEnabled: enabled && mode === 'production',
    merchantId: env.ECPAY_MERCHANT_ID || '',
    hashKey: env.ECPAY_HASH_KEY || '',
    hashIV: env.ECPAY_HASH_IV || '',
    origin: env.CAT_CHECKOUT_ORIGIN || '',
  };
  cfg.ready = Boolean(enabled && mode && /^\d{1,10}$/.test(cfg.merchantId) && cfg.hashKey && cfg.hashIV && /^https:\/\/[^/]+$/.test(cfg.origin));
  return cfg;
}
export function payStatus(env = {}) {
  const c = payConfigFromEnv(env);
  return { enabled: c.enabled, mode: c.mode, ready: c.ready,
    keysPresent: Boolean(c.merchantId && c.hashKey && c.hashIV),
    note: c.ready ? 'ready: keys set, flag on' : 'disabled or incomplete: set ECPAY_* keys, CAT_CHECKOUT_ORIGIN, CAT_PAY_ENABLED=1' };
}
function requireReady(cfg) { if (!cfg.ready) throw Error('pay_not_ready'); }

// Step1: checkout form fields (stage/prod same code, host by mode)
export function createCheckout(order, cfg) { requireReady(cfg); return checkoutFields(order, cfg); }

// Callback: verify + classify; caller persists transition atomically.
export function handleCallback(fields, order, cfg) {
  requireReady(cfg);
  const kind = classifyCallback(fields, order, cfg);
  return { kind, ack: kind === 'reject' ? '0|FAIL' : '1|OK',
    paid: kind === 'paid_candidate' || kind === 'stage_paid_candidate' };
}

// Query trade info (reconciliation)
export function queryFields(tradeNo, cfg, nowSec = Math.floor(Date.now() / 1000)) {
  requireReady(cfg);
  const f = { MerchantID: cfg.merchantId, MerchantTradeNo: tradeNo, TimeStamp: String(nowSec) };
  f.CheckMacValue = checkMac(f, cfg);
  return { url: HOSTS[cfg.mode] + '/Cashier/QueryTradeInfo/V5', fields: f };
}

// Step3: refund / cancel via DoAction. Credit: R=refund, E=cancel auth, N=void.
// Stage logic identical; transport injected so tests never hit network.
export function refundFields({ tradeNo, providerTradeNo, amount, action = 'R' }, cfg) {
  requireReady(cfg);
  if (!['R', 'E', 'N'].includes(action)) throw Error('invalid_action');
  if (!Number.isSafeInteger(amount) || amount < 1) throw Error('invalid_amount');
  const f = { MerchantID: cfg.merchantId, MerchantTradeNo: tradeNo, TradeNo: providerTradeNo,
    Action: action, TotalAmount: String(amount) };
  f.CheckMacValue = checkMac(f, cfg);
  return { url: HOSTS[cfg.mode] + '/CreditDetail/DoAction', fields: f };
}
export async function sendForm({ url, fields }, fetcher) {
  if (typeof fetcher !== 'function') throw Error('transport_required');
  const res = await fetcher(url, { method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields).toString(), redirect: 'error', cache: 'no-store',
    signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw Error('provider_unavailable');
  return await res.text();
}
export function parseProviderReply(text) {
  const p = new URLSearchParams(text);
  return { rtnCode: p.get('RtnCode'), rtnMsg: p.get('RtnMsg'), ok: p.get('RtnCode') === '1' };
}

// Step2: order persistence interface. Production adapter = Supabase RPC
// (docs/cat-pay/orders-formal-candidate.sql); local adapter below for tests/dev.
export function makeMemoryOrderRepo() {
  const orders = new Map(), byTrade = new Map(), events = [];
  return {
    async create(order) {
      if (byTrade.has(order.tradeNo)) return byTrade.get(order.tradeNo); // idempotent
      const o = { ...order, status: 'awaiting_payment', history: [{ status: 'awaiting_payment', at: Date.now() }] };
      orders.set(o.id, o); byTrade.set(o.tradeNo, o); return o;
    },
    async getByTrade(tradeNo) { return byTrade.get(tradeNo) || null; },
    async markPaid(tradeNo, providerTradeNo) {
      const o = byTrade.get(tradeNo); if (!o) throw Error('order_not_found');
      if (o.status !== 'awaiting_payment') return { order: o, duplicate: true };
      o.status = 'pending_confirm'; o.providerTradeNo = providerTradeNo;
      o.history.push({ status: 'pending_confirm', at: Date.now() });
      events.push({ type: 'paid', tradeNo }); return { order: o, duplicate: false };
    },
    async advance(id, to) {
      const o = orders.get(id); if (!o) throw Error('order_not_found');
      if (!canTransition(o.status, to)) throw Error('invalid_transition');
      o.status = to; o.history.push({ status: to, at: Date.now() }); return o;
    },
    async list() { return [...orders.values()]; },
    events,
  };
}

// Step4: email interface. Transport injected; default simulated (log only).
// Live: pass a fetcher-based transport (e.g. Resend/SMTP API) + API key via env.
export function makeEmailer({ transport = null, templates = DEFAULT_EMAIL_TEMPLATES, from = 'CAT LAB <orders@milubanban.com>' } = {}) {
  const log = [];
  return {
    log,
    async notify(order) {
      const t = templates[order.status];
      if (!t?.enabled) return { sent: false, reason: 'template_disabled' };
      const mail = { from, to: order.customer?.email || '', subject: renderTemplate(t.subject, order),
        text: renderTemplate(t.body, order), status: order.status, orderId: order.id };
      if (!mail.to) return { sent: false, reason: 'no_recipient' };
      if (!transport) { log.push({ ...mail, simulated: true, at: Date.now() }); return { sent: false, simulated: true }; }
      await transport(mail); log.push({ ...mail, simulated: false, at: Date.now() });
      return { sent: true };
    },
  };
}
export function emailTransportFromEnv(env = {}, fetcher = globalThis.fetch) {
  // Resend-style HTTP API; key only from env, never in code.
  if (!env.CAT_EMAIL_API_KEY) return null;
  return async mail => {
    const res = await fetcher('https://api.resend.com/emails', { method: 'POST',
      headers: { Authorization: 'Bearer ' + env.CAT_EMAIL_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: mail.from, to: [mail.to], subject: mail.subject, text: mail.text }) });
    if (!res.ok) throw Error('email_unavailable');
  };
}
export { verifyMac };
