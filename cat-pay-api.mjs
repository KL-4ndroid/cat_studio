// Formal checkout API. Flag CAT_PAY_ENABLED must be '1' or all trade ops 503.
// Keys only from env. Orders persisted via Supabase RPC (service role, server only).
import { randomUUID } from 'node:crypto';
import { payConfigFromEnv, payStatus, createCheckout, handleCallback } from './cat-pay-unified.mjs';

async function rpc(env, fn, args, fetcher = globalThis.fetch) {
  const url = String(env.SUPABASE_URL || '').replace(/\/$/, '');
  const key = env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!url || !key) throw Error('db_unconfigured');
  const res = await fetcher(`${url}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify(args), signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw Error('db_unavailable');
  return res.json();
}
function tradeDate(d = new Date()) {
  const p = n => String(n).padStart(2, '0');
  const t = new Date(d.getTime() + 8 * 3600e3); // Asia/Taipei
  return `${t.getUTCFullYear()}/${p(t.getUTCMonth() + 1)}/${p(t.getUTCDate())} ${p(t.getUTCHours())}:${p(t.getUTCMinutes())}:${p(t.getUTCSeconds())}`;
}
export function makeCheckoutHandler({ env = process.env, fetcher = globalThis.fetch } = {}) {
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const cfg = payConfigFromEnv(env);
    const op = new URL(req.url, 'https://x').searchParams.get('op') || '';
    try {
      if (req.method === 'GET') return res.status(200).json(payStatus(env));
      if (!cfg.ready) return res.status(503).json({ error: 'pay_disabled' });
      if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
      const body = typeof req.body === 'string' ? Object.fromEntries(new URLSearchParams(req.body)) : (req.body || {});
      if (op === 'callback') {
        const order = await rpc(env, 'pay_get_order', { p_trade_no: String(body.MerchantTradeNo || '') }, fetcher);
        if (!order) return res.status(200).send('0|FAIL');
        const r = handleCallback(body, { tradeNo: order.trade_no, total: order.total }, cfg);
        if (r.paid) await rpc(env, 'pay_mark_paid', { p_trade_no: order.trade_no, p_provider_trade_no: String(body.TradeNo) }, fetcher);
        return res.status(200).send(r.ack);
      }
      if (op === 'create') {
        // Server-priced from CMS commerce; client total never trusted.
        const qty = Number(body.qty || 1), spec = body.spec === 'single' ? 'single' : 'pair';
        if (!Number.isSafeInteger(qty) || qty < 1 || qty > 5) return res.status(400).json({ error: 'invalid_qty' });
        let commerce = { singlePrice: 450, pairPrice: 880, shippingFee: 0 };
        try { const c = await rpc(env, 'cms_public_config', {}, fetcher); if (c?.config?.commerce) commerce = c.config.commerce; } catch {}
        const total = (spec === 'single' ? commerce.singlePrice : commerce.pairPrice) * qty + commerce.shippingFee;
        const payment = body.payment === 'ATM' ? 'ATM' : 'Credit';
        const tradeNo = 'CT' + Date.now().toString(36).toUpperCase() + randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
        const order = { tradeNo, total, payment, tradeDate: tradeDate() };
        await rpc(env, 'pay_create_order', {
          p_trade_no: tradeNo, p_total: total, p_payment: payment,
          p_cat_name: String(body.catName || '').slice(0, 60),
          p_design: body.design || {}, p_customer: body.customer || {},
          p_price_snapshot: { total, payment, spec, qty, commerce },
        }, fetcher);
        return res.status(200).json(createCheckout(order, cfg));
      }
      return res.status(400).json({ error: 'unknown_op' });
    } catch { return res.status(503).json({ error: 'checkout_unavailable' }); }
  };
}
