// CAT-CMS A-scope candidate core (offline). No DB, no formal access.
// Defaults verified against V5.28 index.html / checkout-demo.html evidence.
export const CMS_DEFAULTS = Object.freeze({
  schemaVersion: 1,
  home: { eyebrow: 'My cat, my muse.', title: '把他的花色，畫進日常。', subtitle: '親手畫一副貓咪耳環', cta: '開始畫貓咪', brand: '', priceCaption: '耳針／耳夾可選　單支 NT$450　一副 NT$880（免運）', footer: '', instagram: 'https://www.instagram.com/milubanban/' },
  completion: { title: '你的貓咪誕生了！', saveLabel: '收藏我的作品', editLabel: '繼續修改' },
  notice: { pageTitle: '訂購須知', title: '訂購前，請先確認', guide: '線上正式付款尚未開放。可先完整體驗規格、配送與模擬付款；不會收款或建立訂單。', items: '僅限 7-ELEVEN 取貨。\n付款後 3–7 天出貨（視訂單量）。\n訂製商品無七天鑑賞期。\n目前使用內建參考色創作，實際顏料由工作室確認。\n依你的左右耳設計手工上色，實體色彩與花紋可能略有差異。', footer: '仍可創作及下載設計檔；目前使用內建參考色創作，實際顏料由工作室確認。', contactLabel: '私訊工作室確認訂製', general: '', handmade: '', color: '', contact: '', download: '' },
  checkout: { labels: { wearing: '配戴方式', spec: '訂製規格', quantity: '製作數量' } },
  designer: { defaultPalette: '', texture: true, pearl: true, showSymmetry: true, showInspiration: false, showFinder: false, showReset: true, brushRange: { min: 8, max: 25, default: 9 } },
  announcement: { text: '', enabled: false, expiresAt: null },
  flags: { presentation: { galleryEntry: true, collectionEntry: true, shareEntry: true } },
  commerce: { singlePrice: 450, pairPrice: 880, shippingFee: 0, shippingMethod: 'seven_eleven', dispatchMin: 3, dispatchMax: 7, termsVersion: 'v1' },
  palette: { entries: [] },
  media: { heroPoster: '', product: '', brand: '', og: '', galleryFeatured: '' },
});
const STR = {
  'home.eyebrow': [0, 40], 'home.title': [1, 30], 'home.subtitle': [0, 80], 'home.cta': [1, 12], 'home.brand': [0, 500],
  'home.priceCaption': [0, 80], 'home.footer': [0, 200],
  'completion.title': [1, 30], 'completion.saveLabel': [1, 16], 'completion.editLabel': [1, 16],
  'notice.pageTitle': [1, 30], 'notice.title': [1, 40], 'notice.guide': [1, 500], 'notice.items': [1, 1000],
  'notice.footer': [1, 300], 'notice.contactLabel': [1, 30], 'notice.general': [0, 500], 'notice.handmade': [0, 500], 'notice.color': [0, 500],
  'notice.contact': [0, 500], 'notice.download': [0, 500], 'announcement.text': [0, 200],
  'checkout.labels.wearing': [1, 30], 'checkout.labels.spec': [1, 30], 'checkout.labels.quantity': [1, 30],
};
const SECTIONS = {
  home: ['eyebrow', 'title', 'subtitle', 'cta', 'brand', 'priceCaption', 'footer', 'instagram'],
  completion: ['title', 'saveLabel', 'editLabel'],
  notice: ['pageTitle', 'title', 'guide', 'items', 'footer', 'contactLabel', 'general', 'handmade', 'color', 'contact', 'download'],
  checkout: ['labels'],
  designer: ['defaultPalette', 'texture', 'pearl', 'showSymmetry', 'showInspiration', 'showFinder', 'showReset', 'brushRange'],
  announcement: ['text', 'enabled', 'expiresAt'],
  flags: ['presentation'],
  commerce: ['singlePrice', 'pairPrice', 'shippingFee', 'shippingMethod', 'dispatchMin', 'dispatchMax', 'termsVersion'],
  palette: ['entries'],
  media: ['heroPoster', 'product', 'brand', 'og', 'galleryFeatured'],
};
export const BCD_SECTIONS = ['commerce', 'palette', 'media'];
export const NOTICE_KEYS = ['pageTitle', 'title', 'guide', 'items', 'footer', 'contactLabel'];
const get = (p, path) => path.split('.').reduce((o, k) => o?.[k], p);
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);

export function validateCms(p) {
  if (!isObj(p)) return { ok: false, error: 'payload' };
  if (JSON.stringify(p).length > 32768) return { ok: false, error: 'payload_too_large' };
  for (const k of Object.keys(p)) if (k !== 'schemaVersion' && !SECTIONS[k]) return { ok: false, error: 'unknown:' + k };
  if (p.schemaVersion !== 1) return { ok: false, error: 'schemaVersion' };
  for (const [sec, keys] of Object.entries(SECTIONS)) {
    if (p[sec] === undefined && BCD_SECTIONS.includes(sec)) continue;
    if (!isObj(p[sec])) return { ok: false, error: sec };
    for (const k of Object.keys(p[sec])) if (!keys.includes(k)) return { ok: false, error: `unknown:${sec}.${k}` };
    for (const k of keys) if (!(k in p[sec]) && !(sec === 'home' && k === 'eyebrow') && !(sec === 'notice' && NOTICE_KEYS.includes(k))) return { ok: false, error: `missing:${sec}.${k}` };
  }
  for (const [path, [min, max]] of Object.entries(STR)) {
    const v = get(p, path);
    if ((path === 'home.eyebrow' || path.startsWith('notice.') && NOTICE_KEYS.includes(path.slice(7))) && v === undefined) continue;
    if (typeof v !== 'string' || [...v].length < min || [...v].length > max) return { ok: false, error: path };
    if (min > 0 && !v.trim()) return { ok: false, error: path };
    if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v)) return { ok: false, error: path };
    if (/<\/?[a-z][^>]*>/i.test(v)) return { ok: false, error: path + ':html' };
  }
  if (p.notice.items !== undefined) {
    const lines = p.notice.items.split('\n').map(s => s.trim()).filter(Boolean);
    if (!lines.length || lines.length > 10 || lines.some(s => [...s].length > 200)) return { ok: false, error: 'notice.items' };
  }
  try {
    const u = new URL(p.home.instagram);
    if (u.protocol !== 'https:' || u.username || u.password || !['www.instagram.com', 'instagram.com'].includes(u.hostname) || p.home.instagram.length > 2048)
      return { ok: false, error: 'home.instagram' };
  } catch { return { ok: false, error: 'home.instagram' }; }
  if (typeof p.designer.defaultPalette !== 'string' || (p.designer.defaultPalette && !/^[A-Za-z0-9_-]{1,64}$/.test(p.designer.defaultPalette)))
    return { ok: false, error: 'designer.defaultPalette' };
  for (const k of ['texture', 'pearl', 'showSymmetry', 'showInspiration', 'showFinder', 'showReset'])
    if (typeof p.designer[k] !== 'boolean') return { ok: false, error: 'designer.' + k };
  const br = p.designer.brushRange;
  if (!isObj(br) || Object.keys(br).sort().join() !== 'default,max,min' ||
      ![br.min, br.max, br.default].every(Number.isInteger) ||
      !(8 <= br.min && br.min <= br.default && br.default <= br.max && br.max <= 25))
    return { ok: false, error: 'designer.brushRange' };
  if (typeof p.announcement.enabled !== 'boolean' || (p.announcement.enabled && !p.announcement.text.trim()))
    return { ok: false, error: 'announcement' };
  if (p.announcement.expiresAt !== null &&
      (typeof p.announcement.expiresAt !== 'string' || Number.isNaN(Date.parse(p.announcement.expiresAt))))
    return { ok: false, error: 'announcement.expiresAt' };
  const pres = p.flags.presentation;
  if (!isObj(pres)) return { ok: false, error: 'flags.presentation' };
  for (const k of Object.keys(pres)) if (!['galleryEntry', 'collectionEntry', 'shareEntry'].includes(k))
    return { ok: false, error: 'unknown:flags.presentation.' + k };
  for (const k of ['galleryEntry', 'collectionEntry', 'shareEntry'])
    if (typeof pres[k] !== 'boolean') return { ok: false, error: 'flags.presentation.' + k };
  if (p.commerce !== undefined) {
    const c = p.commerce;
    const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
    if (!int(c.singlePrice, 1, 100000) || !int(c.pairPrice, 1, 100000) || !int(c.shippingFee, 0, 10000)) return { ok: false, error: 'commerce.price' };
    if (c.shippingMethod !== 'seven_eleven') return { ok: false, error: 'commerce.shippingMethod' };
    if (!int(c.dispatchMin, 0, 60) || !int(c.dispatchMax, 0, 60) || c.dispatchMin > c.dispatchMax) return { ok: false, error: 'commerce.dispatch' };
    if (typeof c.termsVersion !== 'string' || !/^[A-Za-z0-9._-]{1,32}$/.test(c.termsVersion)) return { ok: false, error: 'commerce.termsVersion' };
  }
  if (p.palette !== undefined) {
    const e = p.palette.entries;
    if (!Array.isArray(e) || e.length > 200) return { ok: false, error: 'palette.entries' };
    const ids = new Set();
    for (const x of e) {
      if (!isObj(x) || Object.keys(x).sort().join() !== 'displayColor,enabled,id,name,order') return { ok: false, error: 'palette.entry' };
      if (!/^[A-Za-z0-9_-]{1,64}$/.test(x.id) || ids.has(x.id)) return { ok: false, error: 'palette.id' };
      ids.add(x.id);
      if (typeof x.name !== 'string' || !x.name.trim() || [...x.name].length > 40 || /<\/?[a-z][^>]*>/i.test(x.name)) return { ok: false, error: 'palette.name' };
      if (!/^#[0-9a-fA-F]{6}$/.test(x.displayColor)) return { ok: false, error: 'palette.displayColor' };
      if (!Number.isInteger(x.order) || x.order < 0 || x.order > 10000 || typeof x.enabled !== 'boolean') return { ok: false, error: 'palette.order' };
    }
  }
  if (p.media !== undefined) {
    for (const k of SECTIONS.media) {
      const v = p.media[k];
      if (typeof v !== 'string' || (v && !/^[A-Za-z0-9._/-]{1,200}$/.test(v)) || v.includes('..') || v.includes('://')) return { ok: false, error: 'media.' + k };
    }
  }
  const labels = p.checkout.labels;
  if (!isObj(labels) || Object.keys(labels).sort().join() !== 'quantity,spec,wearing')
    return { ok: false, error: 'checkout.labels' };
  return { ok: true };
}
// Fill hero fields for legacy payloads saved before they were editable.
export function withHeroDefaults(config) {
  const c = structuredClone(config);
  for (const k of ['eyebrow', 'title', 'subtitle', 'priceCaption'])
    if (!c.home?.[k]?.trim()) c.home[k] = CMS_DEFAULTS.home[k];
  return c;
}
// Fill order-notice fields for legacy payloads saved before they were editable.
export function withNoticeDefaults(config) {
  const c = structuredClone(config);
  for (const k of NOTICE_KEYS)
    if (!c.notice?.[k]?.trim()) c.notice[k] = CMS_DEFAULTS.notice[k];
  return c;
}
export function canonical(v) {
  if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
  if (isObj(v)) return '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canonical(v[k])).join(',') + '}';
  return JSON.stringify(v);
}
// Non-cryptographic integrity checksum for candidate records only.
export function checksum(payload) {
  const s = canonical(payload); let h1 = 0x811c9dc5, h2 = 0x01000193;
  for (let i = 0; i < s.length; i++) { h1 = Math.imul(h1 ^ s.charCodeAt(i), 0x01000193) >>> 0; h2 = (Math.imul(h2, 31) + s.charCodeAt(i)) >>> 0; }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}
export function diffCms(a, b, path = '', out = []) {
  if (canonical(a) === canonical(b)) return out;
  if (isObj(a) && isObj(b)) { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diffCms(a[k], b[k], path ? path + '.' + k : k, out); return out; }
  out.push({ path, from: a ?? null, to: b ?? null }); return out;
}
export class CmsStore {
  constructor() {
    this.revision = 0; this.active = structuredClone(CMS_DEFAULTS);
    this.draft = null; this.history = []; this.requests = new Map(); this.events = [];
  }
  #owner(actor) { if (actor !== 'owner') throw Error('forbidden'); }
  saveDraft(payload, baseRevision, actor) {
    this.#owner(actor);
    const v = validateCms(payload); if (!v.ok) throw Error(v.error);
    if (baseRevision !== this.revision) throw Error('cas');
    this.draft = structuredClone(payload);
    this.events.push({ action: 'save_draft', actor, revision: this.revision });
    return { revision: this.revision, diff: diffCms(this.active, this.draft) };
  }
  discardDraft(actor) { this.#owner(actor); this.draft = null; this.events.push({ action: 'discard_draft', actor, revision: this.revision }); }
  publish(requestId, actor, reason = '') {
    this.#owner(actor);
    if (!requestId || typeof requestId !== 'string') throw Error('request_id');
    if (!this.draft) throw Error('no_draft');
    const key = checksum(this.draft);
    if (this.requests.has(requestId)) {
      if (this.requests.get(requestId) !== key) throw Error('request_conflict');
      return { revision: this.revision, idempotent: true };
    }
    const v = validateCms(this.draft); if (!v.ok) throw Error(v.error);
    this.history.push({ revision: this.revision, payload: structuredClone(this.active), checksum: checksum(this.active) });
    this.active = structuredClone(this.draft); this.revision++;
    this.requests.set(requestId, key);
    this.events.push({ action: 'publish', actor, requestId, reason: String(reason).slice(0, 200), revision: this.revision, checksum: key });
    return { revision: this.revision, checksum: key };
  }
  restore(revision, actor, reason = '') {
    this.#owner(actor);
    const old = this.history.find(h => h.revision === revision);
    if (!old) throw Error('not_found');
    this.history.push({ revision: this.revision, payload: structuredClone(this.active), checksum: checksum(this.active) });
    this.active = structuredClone(old.payload); this.revision++;
    this.events.push({ action: 'restore', actor, restoredFrom: revision, reason: String(reason).slice(0, 200), revision: this.revision });
    return { revision: this.revision, restoredFrom: revision };
  }
  publicProjection(now = new Date()) {
    const p = structuredClone(this.active);
    if (p.announcement.expiresAt && Date.parse(p.announcement.expiresAt) <= now.getTime()) p.announcement.enabled = false;
    return p;
  }
  // A07 candidate: authorized preview only; caller must enforce session + no-store.
  previewProjection(actor, now = new Date()) {
    this.#owner(actor);
    const base = this.draft ? structuredClone(this.draft) : this.publicProjection(now);
    if (base.announcement.expiresAt && Date.parse(base.announcement.expiresAt) <= now.getTime()) base.announcement.enabled = false;
    return { draft: !!this.draft, revision: this.revision, config: base };
  }
}
export const PREVIEW_HEADERS = Object.freeze({
  'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Content-Type': 'application/json',
});

// Fill B/C sections for legacy payloads saved before they were editable.
export function withBcdDefaults(config) {
  const c = structuredClone(config);
  for (const k of BCD_SECTIONS) if (!c[k]) c[k] = structuredClone(CMS_DEFAULTS[k]);
  return c;
}
