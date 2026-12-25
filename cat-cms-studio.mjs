// CAT-CMS A06 Studio admin logic candidate (offline, no Auth/DB wiring).
// UI layer binds to this state; real session/DB persistence remains BLOCKED_ENV.
import { validateCms, diffCms, canonical } from './cat-cms-core.mjs';

export const CMS_SECTIONS = Object.freeze([
  { id: 'home', label: '首頁', fields: ['home.eyebrow', 'home.title', 'home.subtitle', 'home.cta', 'home.brand', 'home.priceCaption', 'home.footer', 'home.instagram'] },
  { id: 'notice', label: '須知', fields: ['notice.general', 'notice.handmade', 'notice.color', 'notice.contact', 'notice.download', 'completion.title', 'completion.saveLabel', 'completion.editLabel', 'checkout.labels.wearing', 'checkout.labels.spec', 'checkout.labels.quantity'] },
  { id: 'designer', label: '繪圖', fields: ['designer.defaultPalette', 'designer.texture', 'designer.pearl', 'designer.showSymmetry', 'designer.showInspiration', 'designer.showFinder', 'designer.showReset', 'designer.brushRange'] },
  { id: 'flags', label: '開關', fields: ['announcement.text', 'announcement.enabled', 'announcement.expiresAt', 'flags.presentation.galleryEntry', 'flags.presentation.collectionEntry', 'flags.presentation.shareEntry'] },
  { id: 'locked', label: '價格／圖片（未開放）', fields: [], locked: true },
]);

const setPath = (obj, path, value) => {
  const parts = path.split('.'); let cur = obj;
  for (const p of parts.slice(0, -1)) cur = cur[p];
  cur[parts.at(-1)] = value;
};
const getPath = (obj, path) => path.split('.').reduce((o, k) => o?.[k], obj);
const KNOWN_FIELDS = new Set(CMS_SECTIONS.flatMap(s => s.fields));

export function createAdminState(store) {
  return {
    store,
    editing: structuredClone(store.draft ?? store.active),
    baseRevision: store.revision,
    get dirty() { return canonical(this.editing) !== canonical(this.store.draft ?? this.store.active); },
    get diff() { return diffCms(this.store.active, this.editing); },
    get validation() { return validateCms(this.editing); },
    get conflict() { return this.baseRevision !== this.store.revision; },
    edit(path, value) {
      if (!KNOWN_FIELDS.has(path)) throw Error('unknown_field:' + path);
      setPath(this.editing, path, value);
      return this.validation;
    },
    read(path) { return getPath(this.editing, path); },
    saveDraft(actor) {
      if (this.conflict) throw Error('cas');
      const r = this.store.saveDraft(this.editing, this.baseRevision, actor);
      return r;
    },
    // Publish requires explicit confirmation flag from UI (second confirm).
    publish(actor, { confirmed, requestId, reason } = {}) {
      if (!confirmed) throw Error('confirm_required');
      if (this.dirty) this.saveDraft(actor);
      const r = this.store.publish(requestId, actor, reason);
      this.baseRevision = this.store.revision;
      this.editing = structuredClone(this.store.active);
      return r;
    },
    discard(actor) {
      this.store.discardDraft(actor);
      this.editing = structuredClone(this.store.active);
      this.baseRevision = this.store.revision;
    },
    history() {
      return this.store.history.map(h => ({ revision: h.revision, checksum: h.checksum }));
    },
    restore(actor, revision, { confirmed, reason } = {}) {
      if (!confirmed) throw Error('confirm_required');
      const r = this.store.restore(revision, actor, reason);
      this.baseRevision = this.store.revision;
      this.editing = structuredClone(this.store.active);
      return r;
    },
    preview(actor) { return this.store.previewProjection(actor); },
  };
}
