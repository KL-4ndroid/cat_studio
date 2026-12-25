// CAT-CMS B/C/D local candidates. No DB, no formal access, no payment.
// B: commerce rules + server-side quote snapshot. C: palette/media guards.
// D: owner-only order search/mask/CSV/print (read-only, no state change).
import { CMS_DEFAULTS, validateCms, withBcdDefaults, checksum } from './cat-cms-core.mjs';

const owner = (actor) => { if (actor !== 'owner') throw Error('forbidden'); };

// ---- B01-B05 commerce ----
export function quote(config, { spec, quantity, wearing } = {}) {
  const c = withBcdDefaults(structuredClone(config ?? CMS_DEFAULTS));
  const v = validateCms(c); if (!v.ok) throw Error(v.error);
  if (!['single', 'pair'].includes(spec)) throw Error('spec');
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 20) throw Error('quantity');
  if (!['pin', 'clip'].includes(wearing)) throw Error('wearing');
  const unit = spec === 'pair' ? c.commerce.pairPrice : c.commerce.singlePrice;
  const total = unit * quantity + c.commerce.shippingFee;
  if (!Number.isSafeInteger(total)) throw Error('overflow');
  return Object.freeze({
    spec, quantity, wearing, unitPrice: unit, shippingFee: c.commerce.shippingFee,
    shippingMethod: c.commerce.shippingMethod, total,
    dispatchMin: c.commerce.dispatchMin, dispatchMax: c.commerce.dispatchMax,
    termsVersion: c.commerce.termsVersion, configChecksum: checksum(c),
  });
}
// B04: immutable order snapshot; later price changes never rewrite it.
export function orderSnapshot(q, { orderId, customerConfirmedAt } = {}) {
  if (!orderId || !customerConfirmedAt) throw Error('snapshot_fields');
  return Object.freeze({ orderId, ...q, customerConfirmedAt });
}
export function quoteStale(q, config) {
  return q.configChecksum !== checksum(withBcdDefaults(structuredClone(config)));
}
// B03: publish guard - reason + second confirmation required for price change.
export function commercePublishGuard(before, after, { reason, confirmed } = {}) {
  const b = withBcdDefaults(structuredClone(before)).commerce;
  const a = withBcdDefaults(structuredClone(after)).commerce;
  const changed = JSON.stringify(b) !== JSON.stringify(a);
  if (changed && (!reason?.trim() || confirmed !== true)) throw Error('commerce_confirm_required');
  return { changed, from: b, to: a };
}

// ---- C01-C04 palette & media ----
export function paletteVisible(config) {
  const c = withBcdDefaults(structuredClone(config));
  return c.palette.entries.filter(e => e.enabled).sort((x, y) => x.order - y.order);
}
// C02: disabling never deletes; historical references stay resolvable.
export function paletteResolve(config, id) {
  const c = withBcdDefaults(structuredClone(config));
  return c.palette.entries.find(e => e.id === id) ?? null;
}
const MAGIC = [
  ['png', [0x89, 0x50, 0x4e, 0x47]], ['jpeg', [0xff, 0xd8, 0xff]],
  ['webp', [0x52, 0x49, 0x46, 0x46]], ['gif', [0x47, 0x49, 0x46, 0x38]],
];
export function validateMediaUpload(bytes, { maxBytes = 8 * 1024 * 1024 } = {}) {
  if (!bytes?.length || bytes.length > maxBytes) throw Error('media_size');
  const head = [...bytes.slice(0, 12)];
  const text = String.fromCharCode(...head).toLowerCase();
  if (text.includes('<svg') || text.includes('<!doctype') || text.includes('<html')) throw Error('media_forbidden');
  const hit = MAGIC.find(([, sig]) => sig.every((b, i) => head[i] === b));
  if (!hit) throw Error('media_format');
  if (hit[0] === 'webp' && String.fromCharCode(...head.slice(8, 12)) !== 'WEBP') throw Error('media_format');
  return { format: hit[0], size: bytes.length };
}
// C03/C04: draft media is private; gallery featured only if still public.
export function mediaPublishable(asset, { galleryPublic } = {}) {
  if (!asset?.id || asset.state !== 'draft') throw Error('media_state');
  if (asset.slot === 'galleryFeatured' && galleryPublic !== true) throw Error('gallery_not_public');
  return Object.freeze({ ...asset, state: 'published' });
}

// ---- D orders (read-only) ----
export function searchOrders(orders, { q = '', status = '' } = {}, actor) {
  owner(actor);
  const needle = q.trim().toLowerCase();
  return orders.filter(o =>
    (!status || o.status === status) &&
    (!needle || [o.id, o.name, o.phone, o.email].some(v => String(v ?? '').toLowerCase().includes(needle))));
}
export const maskPhone = (v) => String(v ?? '').replace(/^(\d{4})\d+(\d{3})$/, '$1***$2');
export const maskEmail = (v) => String(v ?? '').replace(/^(.{1})[^@]*(@.*)$/, '$1***$2');
const csvCell = (v) => {
  let s = String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // formula-injection guard
  return '"' + s.replaceAll('"', '""') + '"';
};
export function ordersCsv(orders, actor, { limit = 500 } = {}) {
  owner(actor);
  const rows = [['order_id', 'status', 'spec', 'quantity', 'total', 'terms_version']];
  for (const o of orders.slice(0, limit))
    rows.push([o.id, o.status, o.spec, o.quantity, o.total, o.termsVersion]);
  return rows.map(r => r.map(csvCell).join(',')).join('\n');
}
export function productionList(orders, actor) {
  owner(actor);
  return orders.filter(o => o.status === 'paid')
    .map(o => ({ id: o.id, spec: o.spec, quantity: o.quantity, wearing: o.wearing, name: o.catName ?? '' }));
}
