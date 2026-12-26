import { readFileSync } from 'node:fs';
import assert from 'node:assert';
import { CMS_DEFAULTS, validateCms, CmsStore, diffCms, checksum, PREVIEW_HEADERS } from '../cat-cms-core.mjs';
import { fetchCmsConfig, applyCmsConfig } from '../cat-cms-client.mjs';
import { createAdminState, CMS_SECTIONS } from '../cat-cms-studio.mjs';
import handler from '../api/config.js';

const clone = () => structuredClone(CMS_DEFAULTS);
// validation
assert.equal(validateCms(CMS_DEFAULTS).ok, true);
assert.equal(validateCms({ ...clone(), evil: 1 }).ok, false);
let bad = clone(); bad.home.instagram = 'javascript:alert(1)'; assert.equal(validateCms(bad).ok, false);
bad = clone(); bad.home.title = '<script>x</script>'; assert.equal(validateCms(bad).ok, false);
bad = clone(); bad.home.title = '   '; assert.equal(validateCms(bad).ok, false);
bad = clone(); bad.designer.brushRange = { min: 8, max: 25, default: 30 }; assert.equal(validateCms(bad).ok, false);
bad = clone(); bad.designer.brushRange = { min: 2, max: 25, default: 9 }; assert.equal(validateCms(bad).ok, false);
bad = clone(); bad.flags.presentation.payEnabled = true; assert.equal(validateCms(bad).ok, false);
bad = clone(); bad.checkout.labels.price = 'NT$1'; assert.equal(validateCms(bad).ok, false);
bad = clone(); delete bad.notice.general; assert.equal(validateCms(bad).ok, false);
bad = clone(); bad.announcement = { text: '', enabled: true, expiresAt: null }; assert.equal(validateCms(bad).ok, false);
assert.equal(checksum(clone()), checksum(clone()));
assert.deepEqual(diffCms(clone(), clone()), []);

// store flow
const s = new CmsStore();
assert.throws(() => s.saveDraft(clone(), 0, 'member'), /forbidden/);
let d = clone(); d.home.title = '新標題';
const saved = s.saveDraft(d, 0, 'owner');
assert.equal(saved.diff.length, 1); assert.equal(saved.diff[0].path, 'home.title');
assert.equal(s.publicProjection().home.title, CMS_DEFAULTS.home.title); // draft not public
assert.equal(s.previewProjection('owner').config.home.title, '新標題');
assert.throws(() => s.previewProjection('member'), /forbidden/);
const pub = s.publish('r1', 'owner', 'test'); assert.equal(pub.revision, 1); assert.ok(pub.checksum);
assert.equal(s.publish('r1', 'owner').idempotent, true);
assert.throws(() => s.saveDraft(d, 0, 'owner'), /cas/);
s.restore(0, 'owner'); assert.equal(s.publicProjection().home.title, CMS_DEFAULTS.home.title);
assert.equal(s.revision, 2);
assert.ok(s.events.some(e => e.action === 'publish' && e.requestId === 'r1'));
assert.equal(PREVIEW_HEADERS['Cache-Control'], 'no-store');

// announcement expiry in projection
const s2 = new CmsStore(); let d2 = clone();
d2.announcement = { text: '公告', enabled: true, expiresAt: '2020-01-01T00:00:00Z' };
s2.saveDraft(d2, 0, 'owner'); s2.publish('a1', 'owner');
assert.equal(s2.publicProjection(new Date('2026-01-01')).announcement.enabled, false);

// client fallback + apply
const fb = await fetchCmsConfig(async () => { throw Error('down'); });
assert.equal(fb.source, 'fallback'); assert.equal(fb.config.home.cta, '開始畫貓咪');
const okRes = await fetchCmsConfig(async () => ({ ok: true, json: async () => ({ revision: 3, config: clone() }) }));
assert.equal(okRes.source, 'api'); assert.equal(okRes.revision, 3);
const badRes = await fetchCmsConfig(async () => ({ ok: true, json: async () => ({ revision: 3, config: { evil: 1 } }) }));
assert.equal(badRes.source, 'fallback');

function fakeDoc() {
  const els = new Map();
  const mk = () => ({ textContent: '', hidden: false, href: '' });
  return {
    els,
    querySelectorAll(sel) { if (!els.has(sel)) els.set(sel, [mk()]); return els.get(sel); },
  };
}
let doc = fakeDoc(); let cfg = clone(); cfg.home.title = '你好'; cfg.flags.presentation.shareEntry = false;
cfg.announcement = { text: '市集公告', enabled: true, expiresAt: null };
let r = applyCmsConfig(doc, cfg);
assert.equal(doc.els.get('[data-cms="home.title"]')[0].textContent, '你好');
assert.equal(doc.els.get('[data-cms-entry="share"]')[0].hidden, true);
assert.equal(doc.els.get('[data-cms="announcement"]')[0].hidden, false);
assert.equal(r.designerDefaults.brushRange.default, 9);
r = applyCmsConfig(fakeDoc(), cfg, { designerStarted: true });
assert.equal(r.designerDefaults, null); // no hot-update while drawing

// studio admin logic
assert.ok(CMS_SECTIONS.some(x => x.locked));
const store = new CmsStore(); const admin = createAdminState(store);
admin.edit('home.cta', '畫貓咪');
assert.equal(admin.dirty, true); assert.equal(admin.diff[0].path, 'home.cta');
assert.throws(() => admin.edit('commerce.pairPrice', 1), /unknown_field/);
assert.throws(() => admin.publish('owner', { confirmed: false, requestId: 'x1' }), /confirm_required/);
admin.publish('owner', { confirmed: true, requestId: 'x1', reason: 'offline test' });
assert.equal(store.active.home.cta, '畫貓咪'); assert.equal(admin.dirty, false);
assert.equal(admin.history().length, 1);
admin.restore('owner', 0, { confirmed: true });
assert.equal(store.active.home.cta, CMS_DEFAULTS.home.cta);

// api handler
function mockRes() {
  return { headers: {}, code: 0, body: null,
    setHeader(k, v) { this.headers[k] = v; },
    status(c) { this.code = c; return this; },
    json(b) { this.body = b; return this; },
    end() { return this; } };
}
let res = mockRes(); await handler({ method: 'GET', headers: {} }, res);
assert.equal(res.code, 200); assert.equal(res.body.revision, 0); assert.ok(res.headers.ETag);
res = mockRes(); await handler({ method: 'POST', headers: {} }, res); assert.equal(res.code, 405);

console.log('cat-cms tests PASS');

// local wiring guard (offline only; real A06/A07 = NOT_RUN until Owner PC run)
import { assertLocalUrl, createLocalCmsClient } from '../cat-cms-local.mjs';
assert.equal(assertLocalUrl('http://127.0.0.1:54321'), 'http://127.0.0.1:54321');
assert.throws(() => assertLocalUrl('https://bbcnzswbsjbssdtjjitt.supabase.co'), /not_local/);
assert.throws(() => createLocalCmsClient({ url: 'https://example.com', publishableKey: 'x' }), /not_local/);
let lastReq = null;
const local = createLocalCmsClient({
  url: 'http://127.0.0.1:54321', publishableKey: 'local-publishable',
  getAccessToken: () => 'local-token',
  fetchFn: async (u, o) => { lastReq = { u, o }; return { ok: true, json: async () => ({ revision: 0, config: null }) }; },
});
const pc = await local.publicConfig();
assert.equal(pc.source, 'fallback'); // no active release yet -> safe defaults
assert.ok(lastReq.u.endsWith('/rest/v1/rpc/cms_public_config'));
await assert.rejects(() => local.saveDraft({ evil: 1 }, 0), /unknown/);
console.log('cat-cms local wiring guard PASS (offline)');

// page wiring (offline): loopback-only + public apply mapping
import { isLocalHost, applyPublicConfig } from '../cat-cms-wiring.mjs';
import { CMS_DEFAULTS as D2 } from '../cat-cms-core.mjs';
assert.equal(isLocalHost('127.0.0.1'), true);
assert.equal(isLocalHost('catstudio-ivory.vercel.app'), false);
// private LAN (phone on same Wi-Fi via PC LAN IP) allowed; public rejected
for (const h of ['192.168.1.20','192.168.0.5','10.0.0.8','172.16.0.3','172.31.255.1','localhost','desktop-ol6cr76.local'])
  assert.equal(isLocalHost(h), true, h);
for (const h of ['8.8.8.8','1.1.1.1','172.32.0.1','172.15.0.1','192.169.1.1','11.0.0.1','203.0.113.9','bbcnzswbsjbssdtjjitt.supabase.co','example.com','192.168.1.999','0192.168.1.1',''])
  assert.equal(isLocalHost(h), false, h);
import { localSupabaseUrl } from '../cat-cms-wiring.mjs';
assert.equal(localSupabaseUrl('127.0.0.1'), 'http://127.0.0.1:54321');
assert.equal(localSupabaseUrl('localhost'), 'http://127.0.0.1:54321');
assert.equal(localSupabaseUrl('192.168.1.20'), 'http://192.168.1.20:54321');
assert.throws(() => localSupabaseUrl('catstudio-ivory.vercel.app'), /not_local/);
assert.equal(assertLocalUrl('http://192.168.1.20:54321'), 'http://192.168.1.20:54321');
assert.throws(() => assertLocalUrl('http://8.8.8.8:54321'), /not_local/);
assert.throws(() => assertLocalUrl('https://192.168.1.20:54321'), /not_local_http/);
const els = { cta: { textContent: '' }, l0: { textContent: '' }, l1: { textContent: '' }, qty: { textContent: '' },
  eyebrow: { textContent: '' }, sub: { textContent: '' }, meta: { textContent: 'styled' },
  line1: { textContent: '' }, line2: { textContent: '' } };
const wiringDoc = { querySelector: (s) => s.includes('ch2-en') ? els.eyebrow : s.includes('ch2-sub') ? els.sub
    : s.includes('ch2-meta') ? els.meta : s.includes('line-1') ? els.line1 : s.includes('line-2') ? els.line2
    : s.includes('ch2') ? els.cta : s.includes('qty') ? els.qty : null,
  querySelectorAll: () => [els.l0, els.l1] };
const heroCfg = structuredClone(D2);
heroCfg.home.eyebrow = 'Hello cat.'; heroCfg.home.title = '把他的毛色，帶回家。';
heroCfg.home.subtitle = '畫一隻專屬貓咪'; heroCfg.home.priceCaption = '耳夾可選　一副 NT$880（免運）';
const applied = applyPublicConfig(wiringDoc, heroCfg);
assert.equal(els.eyebrow.textContent, 'Hello cat.');
assert.equal(els.line1.textContent, '把他的毛色，'); assert.equal(els.line2.textContent, '帶回家。');
assert.equal(els.sub.textContent, '畫一隻專屬貓咪');
assert.equal(els.meta.textContent, '耳夾可選　一副 NT$880（免運）');
assert.equal(els.cta.textContent, '開始畫貓咪');
assert.equal(els.l0.textContent, '配戴方式'); assert.equal(els.qty.textContent, '製作數量');
assert.ok(applied.length >= 8);
// legacy payload (no eyebrow, empty subtitle/priceCaption) still validates + hero defaults fill, styled price kept
const legacy = structuredClone(D2); delete legacy.home.eyebrow; legacy.home.subtitle = ''; legacy.home.priceCaption = '';
els.meta.textContent = 'styled';
applyPublicConfig(wiringDoc, legacy);
assert.equal(els.eyebrow.textContent, 'My cat, my muse.');
assert.equal(els.sub.textContent, '親手畫一副貓咪耳環');
assert.equal(els.meta.textContent, 'styled');
// order notice editable: pageTitle/title/guide/items/footer/contactLabel + legacy fill
const nEls = { page: { textContent: '' }, title: { textContent: '' }, guide: { textContent: '' },
  footer: { textContent: '' }, contact: { textContent: '' },
  list: { kids: [], replaceChildren(...k) { this.kids = k; } } };
const nDoc = { querySelector: (s) => s.includes('clayCraftTitle') ? nEls.page : s.includes('catNoticeTitle') ? nEls.title
    : s.includes('catOrderGuide') ? nEls.guide : s.includes('catNoticeList') ? nEls.list
    : s.includes('cloud50Status') ? nEls.footer : s.includes('catNoticeContact') ? nEls.contact : null,
  querySelectorAll: () => [], createElement: () => ({ textContent: '' }) };
const nCfg = structuredClone(D2);
nCfg.notice.title = '下單前看這裡'; nCfg.notice.guide = '自訂說明。';
nCfg.notice.items = '第一項。\n第二項。'; nCfg.notice.contactLabel = '私訊我們';
const nApplied = applyPublicConfig(nDoc, nCfg);
assert.equal(nEls.page.textContent, '訂購須知');
assert.equal(nEls.title.textContent, '下單前看這裡');
assert.equal(nEls.guide.textContent, '自訂說明。');
assert.deepEqual(nEls.list.kids.map(k => k.textContent), ['第一項。', '第二項。']);
assert.equal(nEls.contact.textContent, '私訊我們');
assert.ok(nApplied.includes('notice.items') && nApplied.includes('notice.footer'));
const nLegacy = structuredClone(D2);
for (const k of ['pageTitle','title','guide','items','footer','contactLabel']) delete nLegacy.notice[k];
assert.equal(validateCms(nLegacy).ok, true); // legacy revision still validates
applyPublicConfig(nDoc, nLegacy);
assert.equal(nEls.title.textContent, '訂購前，請先確認');
assert.equal(nEls.list.kids.length, 5);
let nBad = structuredClone(D2); nBad.notice.items = Array(11).fill('x').join('\n');
assert.equal(validateCms(nBad).ok, false);
nBad = structuredClone(D2); nBad.notice.guide = '<b>x</b>';
assert.equal(validateCms(nBad).ok, false);
console.log('cat-cms page wiring PASS (offline)');
// regression: checkout art MutationObserver must not self-trigger (page freeze on 下一步)

const artSrc = readFileSync(new URL('../cat-checkout-art.mjs', import.meta.url), 'utf8');
assert.ok(!artSrc.includes('observe(document.body'), 'observer must not watch document.body');
assert.ok(artSrc.includes('sub.textContent !== subtitles[h]'), 'subtitle write must be equality-guarded');
console.log('checkout observer freeze regression PASS (offline)');

// B/C/D local candidates
import { quote, orderSnapshot, quoteStale, commercePublishGuard, paletteVisible, paletteResolve, validateMediaUpload, mediaPublishable, searchOrders, maskPhone, ordersCsv, productionList } from '../cat-cms-bcd.mjs';
import { withBcdDefaults } from '../cat-cms-core.mjs';
assert.equal(quote(CMS_DEFAULTS, { spec: 'pair', quantity: 2, wearing: 'clip' }).total, 1760);
assert.equal(quote(CMS_DEFAULTS, { spec: 'single', quantity: 1, wearing: 'pin' }).total, 450);
assert.throws(() => quote(CMS_DEFAULTS, { spec: 'pair', quantity: 0, wearing: 'clip' }));
assert.throws(() => quote({ ...structuredClone(CMS_DEFAULTS), commerce: { ...CMS_DEFAULTS.commerce, pairPrice: 880.5 } }, { spec: 'pair', quantity: 1, wearing: 'clip' }));
const snap = orderSnapshot(quote(CMS_DEFAULTS, { spec: 'pair', quantity: 1, wearing: 'clip' }), { orderId: 'T1', customerConfirmedAt: '2026-12-25T00:00:00Z' });
assert.equal(snap.total, 880); assert.equal(quoteStale(snap, CMS_DEFAULTS), false);
const changed = structuredClone(CMS_DEFAULTS); changed.commerce.pairPrice = 900;
assert.equal(quoteStale(snap, changed), true); assert.equal(snap.total, 880);
assert.throws(() => commercePublishGuard(CMS_DEFAULTS, changed, {}));
assert.equal(commercePublishGuard(CMS_DEFAULTS, changed, { reason: 'test', confirmed: true }).changed, true);
const pal = structuredClone(CMS_DEFAULTS);
pal.palette.entries = [
  { id: 'a', name: '甲', displayColor: '#112233', order: 2, enabled: true },
  { id: 'b', name: '乙', displayColor: '#445566', order: 1, enabled: false }];
assert.equal(validateCms(pal).ok, true);
assert.deepEqual(paletteVisible(pal).map(e => e.id), ['a']);
assert.equal(paletteResolve(pal, 'b').name, '乙');
assert.equal(validateMediaUpload(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0])).format, 'png');
assert.throws(() => validateMediaUpload(new TextEncoder().encode('<svg onload=1>')));
assert.throws(() => mediaPublishable({ id: 'm1', state: 'draft', slot: 'galleryFeatured' }, { galleryPublic: false }));
assert.equal(mediaPublishable({ id: 'm1', state: 'draft', slot: 'heroPoster' }).state, 'published');
const orders = [{ id: '=cmd', status: 'paid', spec: 'pair', quantity: 1, total: 880, termsVersion: 'v1', name: '測試', phone: '0900123456', email: 'a@example.invalid', wearing: 'clip', catName: '小福' }];
assert.equal(searchOrders(orders, { q: '小' }, 'owner').length, 0);
assert.equal(searchOrders(orders, { status: 'paid' }, 'owner').length, 1);
assert.throws(() => searchOrders(orders, {}, 'guest'));
assert.equal(maskPhone('0900123456'), '0900***456');
assert.ok(ordersCsv(orders, 'owner').includes(`"'=cmd"`));
assert.equal(productionList(orders, 'owner')[0].catName ?? productionList(orders, 'owner')[0].name, '小福');
assert.equal(withBcdDefaults({ home: {} }).commerce.pairPrice, 880);
console.log('BCD PASS');

// Phone LAN regressions (V5.37): panel must not wait for public config,
// module imports must be versioned (stale phone cache), pay handler must
// not depend on secure-context-only crypto.randomUUID.

const wiringSrc37 = readFileSync(new URL('../cat-cms-wiring.mjs', import.meta.url), 'utf8');
assert.ok(wiringSrc37.indexOf('publicReady') < wiringSrc37.indexOf('catCmsPanel'), 'panel after background config');
assert.ok(!wiringSrc37.includes('await client.publicConfig()'), 'no await blocking panel');
assert.match(wiringSrc37, /cat-cms-core\.mjs\?v=/); assert.match(wiringSrc37, /cat-cms-local\.mjs\?v=/);
const localSrc37 = readFileSync(new URL('../cat-cms-local.mjs', import.meta.url), 'utf8');
assert.match(localSrc37, /cat-cms-core\.mjs\?v=/); assert.match(localSrc37, /AbortController/);
const artSrc37 = readFileSync(new URL('../cat-checkout-art.mjs', import.meta.url), 'utf8');
assert.match(artSrc37, /randomUUID/); assert.match(artSrc37, /getRandomValues/);
const demoSrc37 = readFileSync(new URL('../cat-checkout-demo.js', import.meta.url), 'utf8');
assert.match(demoSrc37, /crypto\.randomUUID\?crypto\.randomUUID\(\)/);
console.log('phone LAN panel/pay regression PASS (offline)');

// Formal CMS enablement preparation (V5.38): server path + formal wiring.
// Offline only: mock fetch/env, no formal DB, no payment.
import { makeConfigHandler, makeCmsHandler, cmsEnv } from '../cat-cms-api.mjs';
import { resolveCmsMode, createFormalCmsClient, editableCmsConfig } from '../cat-cms-wiring.mjs';
assert.equal(resolveCmsMode('catstudio-ivory.vercel.app', 'https:'), 'formal');
assert.equal(resolveCmsMode('192.168.1.20', 'http:'), 'local');
assert.equal(resolveCmsMode('example.com', 'http:'), null);
assert.equal(cmsEnv({}).enabled, false);
const FENV = { CAT_CMS_ENABLED: '1', SUPABASE_URL: 'https://abc.supabase.co',
  SUPABASE_ANON_KEY: 'anon-key-0123456789abcdef', SUPABASE_SERVICE_ROLE_KEY: 'service-key-0123456789' };
assert.equal(cmsEnv(FENV).enabled, true);
assert.equal(cmsEnv({ ...FENV, CAT_CMS_ENABLED: '0' }).enabled, false);
const mockResF = () => ({ headers: {}, statusCode: 0, body: null,
  setHeader(k, v) { this.headers[k] = v; },
  status(c) { this.statusCode = c; return this; },
  json(b) { this.body = b; return this; }, end() { return this; } });
// config disabled -> defaults, cmsEnabled false (formal unchanged pre-enable)
let resF = mockResF();
await makeConfigHandler({ env: {}, fetchFn: async () => { throw Error('no'); } })({ method: 'GET', headers: {} }, resF);
assert.equal(resF.body.cmsEnabled, false); assert.equal(resF.body.source, 'fallback');
// config enabled + DB active -> formal source
const activeCfg = structuredClone(CMS_DEFAULTS); activeCfg.home.cta = '正式CTA';
resF = mockResF();
await makeConfigHandler({ env: FENV, fetchFn: async (url) => {
  assert.ok(url.endsWith('/rest/v1/rpc/cms_public_config'));
  return { ok: true, status: 200, json: async () => ({ revision: 7, config: activeCfg }) };
} })({ method: 'GET', headers: {} }, resF);
assert.equal(resF.body.source, 'formal'); assert.equal(resF.body.revision, 7);
// config enabled but DB not applied -> fallback, never throws
resF = mockResF();
await makeConfigHandler({ env: FENV, fetchFn: async () => ({ ok: false, status: 404, json: async () => ({ message: 'no' }) }) })({ method: 'GET', headers: {} }, resF);
assert.equal(resF.body.source, 'fallback');
// admin: anon denied, staff denied, owner allowed, RPC uses user token
const OWNER = '11111111-1111-4111-8111-111111111111';
const adminFetch = (role) => async (url, opts) => {
  if (url.endsWith('/auth/v1/user')) return { ok: true, status: 200, json: async () => ({ id: OWNER }) };
  if (url.includes('/studio_members')) return { ok: true, status: 200, json: async () => [{ role, active: true }] };
  assert.ok(url.endsWith('/rest/v1/rpc/cms_admin_state'));
  assert.equal(opts.headers.Authorization, 'Bearer user-token');
  return { ok: true, status: 200, json: async () => ({ revision: 7, active: activeCfg, draft: null, history: [] }) };
};
const cmsReq = { method: 'POST', query: { action: 'admin-state' }, headers: { authorization: 'Bearer user-token' }, body: {} };
resF = mockResF(); await makeCmsHandler({ env: FENV, fetchFn: adminFetch('owner') } )(cmsReq, resF);
assert.equal(resF.statusCode, 200); assert.equal(resF.body.revision, 7);
resF = mockResF(); await makeCmsHandler({ env: FENV, fetchFn: adminFetch('staff') } )(cmsReq, resF);
assert.equal(resF.statusCode, 403);
resF = mockResF(); await makeCmsHandler({ env: FENV, fetchFn: adminFetch('owner') })({ ...cmsReq, headers: {} }, resF);
assert.equal(resF.statusCode, 401);
resF = mockResF(); await makeCmsHandler({ env: {}, fetchFn: adminFetch('owner') } )(cmsReq, resF);
assert.equal(resF.statusCode, 503);
// formal client routes through /api/cms with studio token, no Supabase URL
const fc = createFormalCmsClient({ getAccessToken: () => 'tok',
  fetchFn: async (url, opts) => { assert.equal(url, '/api/cms?action=preview');
    assert.equal(opts.headers.Authorization, 'Bearer tok');
    return { ok: true, status: 200, json: async () => ({ draft: false }) }; } });
assert.equal((await fc.preview()).draft, false);
await assert.rejects(createFormalCmsClient({ getAccessToken: () => null }).preview(), /登入/);
// formal bundle: BCD whitelist + studio_members owner, single transaction
const bundle = readFileSync(new URL('../docs/cat-cms/cms-formal-bundle.sql', import.meta.url), 'utf8');
assert.ok(bundle.includes("'commerce','palette','media'"));
assert.ok(bundle.includes('public.studio_members'));
assert.ok(bundle.startsWith('-- CAT-CMS FORMAL')); assert.ok(bundle.includes('\nbegin;'));
const studioSrc = readFileSync(new URL('../studio.html', import.meta.url), 'utf8');
assert.ok(studioSrc.includes('__catStudioSession'));
console.log('formal CMS preparation PASS (offline)');

// ---- simulated order flow (no payment / no formal DB / email simulated) ----
const OF = await import('../cat-order-flow.mjs');
assert.deepEqual(OF.ORDER_STATUSES.map(s=>s.id),
  ['awaiting_payment','pending_confirm','making','completed','shipped','picked_up','cancelled']);
assert.ok(OF.canTransition('pending_confirm','making'));
assert.ok(!OF.canTransition('pending_confirm','shipped')); // no skipping
assert.ok(!OF.canTransition('picked_up','making')); // terminal
assert.ok(!OF.canTransition('making','cancelled')); // too late to cancel
assert.equal(OF.validateTemplates(OF.DEFAULT_EMAIL_TEMPLATES).ok, true);
assert.equal(OF.validateTemplates({}).ok, false);
assert.equal(OF.validateTemplates(OF.withTemplateDefaults({})).ok, true);
const badTpl = OF.withTemplateDefaults({}); badTpl.making.subject = '<b>x</b>';
assert.equal(OF.validateTemplates(badTpl).ok, false); // HTML rejected
// create -> advance through full flow, simulated mail each step
let ofStore = OF.emptyStore();
const ord = OF.createOrder({ id:'DEMO-TEST1', catName:'小福', total:880, spec:'pair',
  wearing:'clip', quantity:1, payment:'credit',
  customer:{ name:'測試顧客', phone:'0900000000', email:'customer@example.invalid' } },
  '2026-12-26T00:00:00.000Z');
assert.equal(ord.status,'pending_confirm'); assert.equal(ord.simulated,true);
let ofR = OF.addOrderToStore(ofStore, ord);
assert.equal(ofR.added,true); assert.ok(ofR.mail.subject.includes('DEMO-TEST1'));
assert.ok(ofR.mail.subject.includes('小福')); assert.equal(ofR.mail.simulated,true);
ofR = OF.addOrderToStore(ofStore, ord); assert.equal(ofR.added,false); // idempotent
assert.equal(ofStore.orders.length,1); assert.equal(ofStore.mailLog.length,1);
for (const to of ['making','completed','shipped','picked_up']) {
  const a = OF.advanceOrderInStore(ofStore,'DEMO-TEST1',to,{ note:'測試' });
  assert.equal(a.order.status,to); assert.ok(a.mail); assert.equal(a.mail.status,to);
}
assert.equal(ofStore.mailLog.length,5);
assert.throws(()=>OF.advanceOrderInStore(ofStore,'DEMO-TEST1','making'),/invalid_transition/);
// disabled template -> no simulated mail
ofStore.templates.making.enabled = false;
const ord2 = OF.seedDemoOrder(ofStore,'2026-12-26T01:00:00.000Z');
const a2 = OF.advanceOrderInStore(ofStore, ord2.id, 'making');
assert.equal(a2.mail, null);
// custom template variables + masking + store roundtrip
ofStore.templates.shipped.subject = '出貨 {orderId} {catName} {total} {unknown}';
assert.equal(OF.renderTemplate(ofStore.templates.shipped.subject, ord2),
  '出貨 '+ord2.id+' 小福 NT$880 {unknown}');
assert.equal(OF.maskPhone('0900000000'),'0900***000');
const mem = { v:null, getItem(){return this.v}, setItem(k,v){this.v=v} };
OF.saveStore(mem, ofStore);
assert.equal(OF.loadStore(mem).orders.length, ofStore.orders.length);
assert.equal(OF.loadStore({getItem:()=>'broken'}).orders.length, 0);
// wiring: local-only guard + panels wired into studio/checkout
const wiring = readFileSync(new URL('../cat-order-flow-wiring.mjs', import.meta.url),'utf8');
assert.ok(wiring.includes("location.protocol !== 'http:'"));
assert.ok(wiring.includes('isLocalDevHost'));
assert.ok(studioSrc.includes('cat-order-flow-wiring.mjs?v=5.45'));
const checkoutSrc = readFileSync(new URL('../checkout-demo.html', import.meta.url),'utf8');
assert.ok(checkoutSrc.includes('cat-order-flow-wiring.mjs?v=5.45'));
console.log('simulated order flow PASS (offline)');
// R01 regression: studio session vars must be declared before __catStudioSession
assert.ok(studioSrc.includes("role='',selected=null,publishData=null"));
assert.ok(!studioSrc.includes("getRole:()=>role||null},selected="));
console.log('R01 studio declaration PASS (offline)');

// UAT-01 regression: revision 0, nothing published -> active/draft null.
const uat01 = editableCmsConfig({ revision: 0, active: null, draft: null, history: [] });
assert.equal(uat01.home.title, CMS_DEFAULTS.home.title);
assert.equal(uat01.home.cta, CMS_DEFAULTS.home.cta);
assert.equal(uat01.commerce.pairPrice, 880);
assert.equal(editableCmsConfig({ config: null }).home.eyebrow, CMS_DEFAULTS.home.eyebrow);
assert.equal(editableCmsConfig(null).notice.title, CMS_DEFAULTS.notice.title);
const uatDraft = structuredClone(CMS_DEFAULTS); uatDraft.home.cta = '草稿 CTA';
assert.equal(editableCmsConfig({ active: null, draft: uatDraft }).home.cta, '草稿 CTA');
console.log('UAT-01 revision0 null config PASS (offline)');

// V5.42: publish uses in-page two-step confirmation, no native dialog
// (browser automation cannot accept native confirm).
const cmsWiringSrc = readFileSync(new URL('../cat-cms-wiring.mjs', import.meta.url), 'utf8');
assert.ok(!cmsWiringSrc.includes('confirm('), 'native confirm must be gone');
assert.ok(cmsWiringSrc.includes('id="cmsPublishConfirm"'));
assert.ok(cmsWiringSrc.includes('id="cmsPublishYes"'));
assert.ok(cmsWiringSrc.includes('確定發布'));
assert.ok(cmsWiringSrc.includes('id="cmsPublishNo"'));
assert.ok(cmsWiringSrc.includes("$('cmsPublishConfirm').hidden = false"));
console.log('V5.42 in-page publish confirm PASS (offline)');

// V5.43: checkout reads CMS commerce, logout clears panel, restore UI wired
{
  const cfg = structuredClone(CMS_DEFAULTS);
  cfg.commerce.singlePrice = 500; cfg.commerce.pairPrice = 900; cfg.commerce.shippingFee = 60;
  const events43 = [];
  globalThis.window = { dispatchEvent: (e) => events43.push(e.type) };
  const applied43 = applyPublicConfig(nDoc, cfg);
  assert.ok(applied43.includes('commerce'));
  assert.equal(globalThis.window.__catCmsCommerce.pairPrice, 900);
  assert.equal(globalThis.window.__catCmsCommerce.shippingFee, 60);
  assert.deepEqual(events43, ['cat-cms-config']);
  delete globalThis.window;
  const demo43 = readFileSync(new URL('../cat-checkout-demo.js', import.meta.url), 'utf8');
  const art43 = readFileSync(new URL('../cat-checkout-art.mjs', import.meta.url), 'utf8');
  for (const src of [demo43, art43]) {
    assert.ok(src.includes('__catCmsCommerce'), 'checkout must read CMS commerce');
    assert.ok(src.includes('cat-cms-config'), 'checkout must resync when CMS config arrives');
    assert.ok(!src.includes("single'?450:880") && !src.includes('single ? 450 : 880'), 'hardcoded price must be gone');
  }
  assert.ok(cmsWiringSrc.includes("window.addEventListener('cat-studio-logout', clearCmsPanel)"));
  assert.ok(cmsWiringSrc.includes("say('尚未登入')"));
  assert.ok(studioSrc.includes("new CustomEvent('cat-studio-logout')"));
  assert.ok(cmsWiringSrc.includes('id="cmsHistory"'));
  assert.ok(cmsWiringSrc.includes('id="cmsRestore"'));
  assert.ok(cmsWiringSrc.includes('id="cmsRestoreYes"'));
  assert.ok(cmsWiringSrc.includes('client.restore(releaseId'));
  assert.ok(!cmsWiringSrc.includes('confirm('), 'restore must not use native confirm');
  console.log('V5.43 commerce/logout/restore PASS (offline)');
}

// V5.44: hero stall guard, CTA early fallback, segment contrast, studio version
{
  const artFixes = readFileSync(new URL('../cat-art-fixes.js', import.meta.url), 'utf8');
  assert.ok(artFixes.includes("addEventListener('stalled'"), 'hero video must guard stalled');
  assert.ok(artFixes.includes("addEventListener('waiting'"), 'hero video must guard waiting');
  assert.ok(artFixes.includes("addEventListener('playing', showVideo)"), 'hero video fades in on playing');
  assert.ok(artFixes.includes('hideVideo'), 'stalled hero must reveal poster');
  const indexSrc = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(indexSrc.includes('catB02Startup.pendingStart=false;const h=document.getElementById'), 'CTA early fallback must open editor without main init');
  assert.ok(indexSrc.includes('b02Startup.pendingStart=false;start()'), 'main init must consume pendingStart');
  const clayCss = readFileSync(new URL('../cat-clay.css', import.meta.url), 'utf8');
  assert.ok(!clayCss.includes('selected ear-mode label must stay white'), 'white-text override must be removed');
  assert.ok(clayCss.includes('button[aria-pressed=true]{background:#f3ddd3!important;border:1px solid #9b5a52!important;border-radius:18px!important;color:#5c3540!important'), 'selected segment plum on pink');
  assert.ok(studioSrc.includes('STUDIO｜麋鹿斑斑 V5.45'), 'studio title version synced');
  console.log('V5.44 hero/cta/segment/studio PASS (offline)');
}

// V5.45: cart nav renamed to 我的貓咪 (account.html is My Cats, no cart page while payment closed)
{
  const pages=['index.html','account.html','gallery.html','gallery-manage.html','gallery-resume.html','checkout-demo.html','order-result.html','orders.html','studio.html'];
  for(const name of pages){
    const src=readFileSync(new URL('../'+name, import.meta.url),'utf8');
    assert.ok(!src.includes('>購物車</a>'), name+' must not label account link as cart');
    assert.ok(src.includes('href="./account.html">我的貓咪</a>'), name+' nav must say 我的貓咪');
  }
  const indexSrc=readFileSync(new URL('../index.html', import.meta.url),'utf8');
  assert.ok(indexSrc.includes("cartLink.textContent='我的貓咪'"), 'dynamic nav link renamed');
  console.log('V5.45 nav rename 我的貓咪 PASS (offline)');
}
