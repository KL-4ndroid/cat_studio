// CAT-CMS A02-A05 front-end consumption candidate (offline).
// Pure text only (textContent), safe-default fallback, no hot-update while drawing.
import { CMS_DEFAULTS, validateCms, withHeroDefaults } from './cat-cms-core.mjs';

export async function fetchCmsConfig(fetchFn, url = '/api/config') {
  try {
    const res = await fetchFn(url, { headers: { Accept: 'application/json' } });
    if (!res || !res.ok) return { revision: 0, config: structuredClone(CMS_DEFAULTS), source: 'fallback' };
    const body = await res.json();
    if (!body || !validateCms(body.config).ok) return { revision: 0, config: structuredClone(CMS_DEFAULTS), source: 'fallback' };
    return { revision: Number.isInteger(body.revision) ? body.revision : 0, config: body.config, source: 'api' };
  } catch {
    return { revision: 0, config: structuredClone(CMS_DEFAULTS), source: 'fallback' };
  }
}

const TEXT_BINDINGS = [
  ['[data-cms="home.eyebrow"]', c => c.home.eyebrow],
  ['[data-cms="home.title"]', c => c.home.title],
  ['[data-cms="home.subtitle"]', c => c.home.subtitle],
  ['[data-cms="home.cta"]', c => c.home.cta],
  ['[data-cms="home.brand"]', c => c.home.brand],
  ['[data-cms="home.priceCaption"]', c => c.home.priceCaption],
  ['[data-cms="home.footer"]', c => c.home.footer],
  ['[data-cms="completion.title"]', c => c.completion.title],
  ['[data-cms="completion.saveLabel"]', c => c.completion.saveLabel],
  ['[data-cms="completion.editLabel"]', c => c.completion.editLabel],
  ['[data-cms="notice.general"]', c => c.notice.general],
  ['[data-cms="notice.handmade"]', c => c.notice.handmade],
  ['[data-cms="notice.color"]', c => c.notice.color],
  ['[data-cms="notice.contact"]', c => c.notice.contact],
  ['[data-cms="notice.download"]', c => c.notice.download],
  ['[data-cms="checkout.labels.wearing"]', c => c.checkout.labels.wearing],
  ['[data-cms="checkout.labels.spec"]', c => c.checkout.labels.spec],
  ['[data-cms="checkout.labels.quantity"]', c => c.checkout.labels.quantity],
];

// doc: minimal DOM-like { querySelectorAll(sel)->iterable of {textContent,hidden,href,setAttribute?} }
// opts.designerStarted: when true, designer defaults are NOT applied (no stroke/undo disturbance).
export function applyCmsConfig(doc, config, opts = {}) {
  const cfg = withHeroDefaults(validateCms(config).ok ? config : CMS_DEFAULTS);
  const applied = [];
  for (const [sel, pick] of TEXT_BINDINGS) {
    for (const el of doc.querySelectorAll(sel)) { el.textContent = pick(cfg); applied.push(sel); }
  }
  for (const el of doc.querySelectorAll('[data-cms="home.instagram"]')) {
    el.href = cfg.home.instagram; applied.push('home.instagram');
  }
  const now = opts.now ?? new Date();
  const annOn = cfg.announcement.enabled && cfg.announcement.text.trim() &&
    (!cfg.announcement.expiresAt || Date.parse(cfg.announcement.expiresAt) > now.getTime());
  for (const el of doc.querySelectorAll('[data-cms="announcement"]')) {
    el.textContent = annOn ? cfg.announcement.text : '';
    el.hidden = !annOn; applied.push('announcement');
  }
  const entry = { galleryEntry: '[data-cms-entry="gallery"]', collectionEntry: '[data-cms-entry="collection"]', shareEntry: '[data-cms-entry="share"]' };
  for (const [key, sel] of Object.entries(entry)) {
    for (const el of doc.querySelectorAll(sel)) { el.hidden = !cfg.flags.presentation[key]; applied.push(key); }
  }
  let designerDefaults = null;
  if (!opts.designerStarted) {
    designerDefaults = {
      defaultPalette: cfg.designer.defaultPalette, texture: cfg.designer.texture, pearl: cfg.designer.pearl,
      showSymmetry: cfg.designer.showSymmetry, showInspiration: cfg.designer.showInspiration,
      showFinder: cfg.designer.showFinder, showReset: cfg.designer.showReset,
      brushRange: { ...cfg.designer.brushRange },
    };
  }
  return { applied, designerDefaults };
}
