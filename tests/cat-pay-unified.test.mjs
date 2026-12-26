import assert from 'node:assert';
import { payConfigFromEnv, payStatus, createCheckout, handleCallback, queryFields, refundFields, makeMemoryOrderRepo, makeEmailer, emailTransportFromEnv } from '../cat-pay-unified.mjs';
import { checkMac } from '../cat-ecpay-checkout.mjs';

// default disabled
assert.equal(payStatus({}).ready, false);
assert.throws(() => createCheckout({}, payConfigFromEnv({})), /pay_not_ready/);
// stage ready with test keys (public stage merchant)
const stage = payConfigFromEnv({ CAT_PAY_ENABLED: '1', ECPAY_MODE: 'stage', ECPAY_MERCHANT_ID: '3002607', ECPAY_HASH_KEY: 'pwFHCqoQZGmho4w6', ECPAY_HASH_IV: 'EkRm7iFT261dpevs', CAT_CHECKOUT_ORIGIN: 'https://catstudio-ivory.vercel.app' });
assert.equal(stage.ready, true);
const order = { id: 'o1', tradeNo: 'CTTEST0000000001', total: 880, payment: 'Credit', tradeDate: '2026/12/26 13:00:00', catName: '小福', customer: { name: '測試', email: 'a@b.tw' } };
const co = createCheckout(order, stage);
assert.match(co.url, /payment-stage/); assert.ok(co.fields.CheckMacValue);
// production same code, host switches, requires flag
const prod = payConfigFromEnv({ CAT_PAY_ENABLED: '1', ECPAY_MODE: 'production', ECPAY_MERCHANT_ID: '1234567', ECPAY_HASH_KEY: 'k'.repeat(16), ECPAY_HASH_IV: 'i'.repeat(16), CAT_CHECKOUT_ORIGIN: 'https://catstudio-ivory.vercel.app' });
assert.match(createCheckout(order, prod).url, /^https:\/\/payment\.ecpay/);
// callback paid + duplicate idempotent via repo
const repo = makeMemoryOrderRepo();
await repo.create(order); await repo.create(order);
assert.equal((await repo.list()).length, 1);
const cb = { MerchantID: '3002607', MerchantTradeNo: order.tradeNo, TradeAmt: '880', TradeNo: '2612261300000001', RtnCode: '1', SimulatePaid: '0' };
cb.CheckMacValue = checkMac(cb, stage);
const r = handleCallback(cb, order, stage);
assert.equal(r.paid, true); assert.equal(r.ack, '1|OK');
const m1 = await repo.markPaid(order.tradeNo, cb.TradeNo);
const m2 = await repo.markPaid(order.tradeNo, cb.TradeNo);
assert.equal(m1.duplicate, false); assert.equal(m2.duplicate, true);
assert.equal(m1.order.status, 'pending_confirm');
// bad mac rejected
assert.equal(handleCallback({ ...cb, CheckMacValue: 'A'.repeat(64) }, order, stage).ack, '0|FAIL');
// query + refund fields signed, stage host
assert.match(queryFields(order.tradeNo, stage, 1766800000).url, /payment-stage.*QueryTradeInfo/);
const rf = refundFields({ tradeNo: order.tradeNo, providerTradeNo: cb.TradeNo, amount: 880 }, stage);
assert.match(rf.url, /payment-stage.*DoAction/); assert.equal(rf.fields.Action, 'R');
// email simulated by default, real transport only with env key
const em = makeEmailer();
const sent = await em.notify(m1.order);
assert.equal(sent.simulated, true); assert.equal(em.log.length, 1);
assert.match(em.log[0].subject, /訂單已確認/);
assert.equal(emailTransportFromEnv({}), null);
assert.equal(typeof emailTransportFromEnv({ CAT_EMAIL_API_KEY: 'x' }, async () => ({ ok: true })), 'function');
// advance flow
await repo.advance('o1', 'making');
await assert.rejects(() => repo.advance('o1', 'shipped'), /invalid_transition/);
console.log('cat-pay-unified PASS');
