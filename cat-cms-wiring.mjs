// CAT-CMS page wiring (A06/A07).
// Local/LAN: direct local Supabase (dev acceptance).
// Formal (https): public copy via /api/config, admin via /api/cms reusing
// the existing formal studio login token (window.__catStudioSession).
// Formal path stays inert until server CAT_CMS_ENABLED=1 + formal DB bundle
// applied: /api/config then reports cmsEnabled=false / fallback defaults,
// no panel is kept, built-in copy is unchanged. No keys in browser.
// Private LAN lets a phone on the same Wi-Fi open studio.html via the
// PC's 192.168.x.x address for device acceptance; the Supabase URL then
// follows the page hostname (see localSupabaseUrl).
// Local publishable key below is the shared Supabase local-dev default,
// not a formal credential; it only works against the local stack :54321.
import { CMS_DEFAULTS, validateCms, withHeroDefaults, withNoticeDefaults, withBcdDefaults } from './cat-cms-core.mjs?v=5.43';
import { createLocalCmsClient, isLocalDevHost, localSupabaseUrl } from './cat-cms-local.mjs?v=5.43';

export const isLocalHost = isLocalDevHost;
export { localSupabaseUrl };
const LOCAL_PUBLISHABLE = 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH';

// 'local' = loopback/LAN dev stack; 'formal' = https production/preview via
// server APIs; null = do nothing (plain http public host etc).
export function resolveCmsMode(hostname, protocol) {
  if (protocol === 'http:' && isLocalDevHost(hostname)) return 'local';
  if (protocol === 'https:' && !isLocalDevHost(hostname)) return 'formal';
  return null;
}

// Formal client: same interface as local client, routed through /api/cms
// with the formal studio login token; public config through /api/config.
export function createFormalCmsClient({ fetchFn = fetch, getAccessToken = () => null } = {}) {
  async function call(action, body = {}) {
    const token = await getAccessToken();
    if (!token) throw Error('請先登入上方工作室（管理者帳號）');
    const res = await fetchFn('/api/cms?action=' + action, {
      method: 'POST', cache: 'no-store',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => null);
    if (!res.ok) throw Error(data?.error || ('cms_' + res.status));
    return data;
  }
  return {
    async publicConfig() {
      const res = await fetchFn('/api/config');
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.config || !validateCms(body.config).ok)
        return { revision: 0, config: null, source: 'fallback', cmsEnabled: false };
      return { revision: body.revision, config: body.config,
               source: body.source, cmsEnabled: body.cmsEnabled === true };
    },
    adminState: () => call('admin-state'),
    preview: () => call('preview'),
    saveDraft: (payload, baseRevision) => call('save-draft', { payload, baseRevision }),
    discardDraft: () => call('discard-draft'),
    publishDraft: (payload, requestId, reason = null) =>
      call('publish', { payload, requestId, reason }),
    restore: (releaseId, reason = null) => call('restore', { releaseId, reason }),
  };
}

// Revision 0 (nothing published yet): admin-state returns
// {revision:0, active:null, draft:null, history:[]}. The panel must edit
// the built-in defaults instead of dereferencing null.home (UAT-01).
export function editableCmsConfig(state) {
  const candidate = state?.draft ?? state?.active ?? state?.config ?? null;
  const cfg = structuredClone(CMS_DEFAULTS);
  if (candidate && typeof candidate === 'object' && !Array.isArray(candidate)) {
    for (const [section, defaults] of Object.entries(cfg)) {
      const value = candidate[section];
      if (value && typeof value === 'object' && !Array.isArray(value))
        cfg[section] = { ...defaults, ...structuredClone(value) };
      else if (section === 'schemaVersion' && value === 1) cfg.schemaVersion = 1;
    }
    if (candidate.checkout?.labels) cfg.checkout.labels = { ...CMS_DEFAULTS.checkout.labels, ...candidate.checkout.labels };
    if (candidate.designer?.brushRange) cfg.designer.brushRange = { ...CMS_DEFAULTS.designer.brushRange, ...candidate.designer.brushRange };
    if (candidate.flags?.presentation) cfg.flags.presentation = { ...CMS_DEFAULTS.flags.presentation, ...candidate.flags.presentation };
  }
  return withBcdDefaults(withNoticeDefaults(withHeroDefaults(cfg)));
}

export function applyPublicConfig(doc, config) {
  if (!validateCms(config).ok) return [];
  config = withBcdDefaults(withNoticeDefaults(withHeroDefaults(config)));
  const applied = [];
  const eyebrow = doc.querySelector('.ch2-en');
  if (eyebrow) { eyebrow.textContent = config.home.eyebrow; applied.push('home.eyebrow'); }
  const sub = doc.querySelector('.ch2-sub');
  if (sub) { sub.textContent = config.home.subtitle; applied.push('home.subtitle'); }
  const meta = doc.querySelector('.ch2-meta');
  // Default price line keeps its styled spans; edited text replaces it plain.
  if (meta && config.home.priceCaption !== CMS_DEFAULTS.home.priceCaption) {
    meta.textContent = config.home.priceCaption; applied.push('home.priceCaption');
  }
  const line1 = doc.querySelector('#catB02Title .ch2-line-1');
  const line2 = doc.querySelector('#catB02Title .ch2-line-2');
  if (line1 && line2 && config.home.title !== CMS_DEFAULTS.home.title) {
    const m = config.home.title.match(/^(.+?[，、])\s*(.+)$/);
    line1.textContent = m ? m[1] : config.home.title;
    line2.textContent = m ? m[2] : '';
    applied.push('home.title');
  }
  const ctaLabel = doc.querySelector('#catB02Start .ch2-cta-label');
  const ctaBtn = doc.querySelector('#catB02Start');
  if (ctaLabel) { ctaLabel.textContent = config.home.cta; applied.push('home.cta'); }
  else if (ctaBtn && /開始畫/.test(ctaBtn.textContent)) { ctaBtn.textContent = config.home.cta + '　→'; applied.push('home.cta'); }
  const legends = doc.querySelectorAll('fieldset legend');
  if (legends[0]) { legends[0].textContent = config.checkout.labels.wearing; applied.push('checkout.labels.wearing'); }
  if (legends[1]) { legends[1].textContent = config.checkout.labels.spec; applied.push('checkout.labels.spec'); }
  const nPage = doc.querySelector('#clayCraftTitle');
  if (nPage) { nPage.textContent = config.notice.pageTitle; applied.push('notice.pageTitle'); }
  const nTitle = doc.querySelector('#catNoticeTitle');
  if (nTitle) { nTitle.textContent = config.notice.title; applied.push('notice.title'); }
  const nGuide = doc.querySelector('#catOrderGuide');
  if (nGuide) { nGuide.textContent = config.notice.guide; applied.push('notice.guide'); }
  const nList = doc.querySelector('#catNoticeList');
  if (nList && doc.createElement) {
    nList.replaceChildren(...config.notice.items.split('\n').map(s => s.trim()).filter(Boolean)
      .map(s => { const li = doc.createElement('li'); li.textContent = s; return li; }));
    applied.push('notice.items');
  }
  const nFooter = doc.querySelector('#cloud50Status');
  if (nFooter) { nFooter.textContent = config.notice.footer; applied.push('notice.footer'); }
  if (typeof window !== 'undefined') window.__catCmsNoticeFooter = config.notice.footer;
  const nContact = doc.querySelector('#catNoticeContact');
  if (nContact) { nContact.textContent = config.notice.contactLabel; applied.push('notice.contactLabel'); }
  const qty = doc.querySelector('label[for="qty"]');
  if (qty) { qty.textContent = config.checkout.labels.quantity; applied.push('checkout.labels.quantity'); }
  // Commerce is the checkout price authority (R02): publish it for
  // cat-checkout-demo.js / cat-checkout-art.mjs and refresh price labels.
  const c = config.commerce;
  const shipText = c.shippingFee === 0 ? '免運' : '運費 NT$' + c.shippingFee.toLocaleString('zh-TW');
  for (const input of doc.querySelectorAll('input[name="spec"]')) {
    if (!input?.parentElement || (input.value !== 'pair' && input.value !== 'single')) continue;
    const label = input.parentElement;
    const text = input.value === 'pair'
      ? ' 一副 NT$' + c.pairPrice.toLocaleString('zh-TW')
      : ' 單支 NT$' + c.singlePrice.toLocaleString('zh-TW');
    for (const node of label.childNodes || []) if (node.nodeType === 3) node.textContent = text;
  }
  const deliveryInfo = doc.querySelector('.delivery-info span');
  if (deliveryInfo) deliveryInfo.textContent = shipText;
  const summaryNote = doc.querySelector('.summary-note');
  if (summaryNote) summaryNote.textContent = '付款後 ' + c.dispatchMin + '–' + c.dispatchMax + ' 天出貨（視訂單量）· 訂製商品無七天鑑賞期';
  applied.push('commerce');
  if (typeof window !== 'undefined') {
    window.__catCmsCommerce = { ...c };
    window.dispatchEvent?.(new CustomEvent('cat-cms-config', { detail: { commerce: { ...c } } }));
  }
  return applied;
}

async function init() {
  const mode = resolveCmsMode(location.hostname, location.protocol);
  if (!mode) return;
  const formal = mode === 'formal';
  const LOCAL_URL = formal ? null : localSupabaseUrl(location.hostname);
  let token = null;
  const client = formal
    ? createFormalCmsClient({
        getAccessToken: () => window.__catStudioSession?.getToken?.() || null })
    : createLocalCmsClient({
        url: LOCAL_URL, publishableKey: LOCAL_PUBLISHABLE, getAccessToken: () => token,
      });
  // Public config loads in the background; panel creation below must NOT
  // wait for it. On a phone via LAN IP, :54321 may be firewalled and the
  // fetch hangs, which previously left studio.html with no CMS panel.
  const publicReady = client.publicConfig().then(({ config, source, revision, cmsEnabled }) => {
    if (formal && !cmsEnabled) { document.getElementById('catCmsPanel')?.remove(); return; }
    if (source === 'local' || source === 'formal') {
      const run = () => applyPublicConfig(document, config);
      run(); setTimeout(run, 800); // hero CTA is built by inline script
      console.info('[cat-cms] config applied revision', revision);
    }
  }).catch(() => { if (formal) document.getElementById('catCmsPanel')?.remove(); console.info('[cat-cms] config unavailable, built-in copy kept'); });

  // Studio admin panel (A06) + owner preview status (A07), local dev only.
  if (!/studio\.html$/.test(location.pathname)) { await publicReady; return; }
  const main = document.querySelector('main'); if (!main) return;
  const sec = document.createElement('section'); sec.className = 'card'; sec.id = 'catCmsPanel';
  sec.innerHTML = '<style>#catCmsPanel{display:block;scroll-margin-top:12px}#catCmsPanel input,#catCmsPanel textarea{max-width:100%}@media(max-width:700px){#catCmsPanel{padding:13px}#catCmsPanel .actions>*{flex:1 1 100px;min-width:0}}</style>'
    + (formal
      ? '<h2>CAT-CMS 內容管理</h2><p>使用上方工作室登入（限管理者），不需再次輸入帳密。存草稿不會影響顧客；發布後約 60 秒內前台更新。</p>'
        + '<div class="actions"><button type="button" id="cmsLogin" class="primary">載入 CMS</button></div>'
      : '<h2>CAT-CMS 內容管理（本地）</h2><p>僅本地／區網 Supabase（' + LOCAL_URL + '）。登入本地 owner 帳號後可編輯、存草稿、發布；正式站不受影響。</p>'
        + '<label>Email<input id="cmsEmail" type="email" autocomplete="off"></label>'
        + '<label>密碼<input id="cmsPassword" type="password" autocomplete="off"></label>'
        + '<div class="actions"><button type="button" id="cmsLogin" class="primary">登入並載入</button></div>')
    + '<p class="status" id="cmsStatus" role="status">尚未登入</p>'
    + '<label>首頁眉標（eyebrow）<input id="cmsEyebrow" maxlength="40"></label>'
    + '<label>首頁主標<input id="cmsTitle" maxlength="30"></label>'
    + '<label>首頁副標<input id="cmsSubtitle" maxlength="80"></label>'
    + '<label>首頁價格行（顯示文字；結帳金額以下方商業規則為準）<input id="cmsPrice" maxlength="80"></label>'
    + '<label>首頁 CTA<input id="cmsCta" maxlength="12"></label>'
    + '<label>結帳：配戴方式標籤<input id="cmsWearing" maxlength="30"></label>'
    + '<label>結帳：訂製規格標籤<input id="cmsSpec" maxlength="30"></label>'
    + '<label>結帳：製作數量標籤<input id="cmsQty" maxlength="30"></label>'
    + '<label>公告文字<input id="cmsAnn" maxlength="200"></label>'
    + '<label><input id="cmsAnnOn" type="checkbox"> 公告啟用</label>'
    + '<h3>訂購須知</h3>'
    + '<label>須知頁標題<input id="cmsNoticePageTitle" maxlength="30"></label>'
    + '<label>須知標題<input id="cmsNoticeTitle" maxlength="40"></label>'
    + '<label>須知說明<textarea id="cmsNoticeGuide" maxlength="500" rows="3"></textarea></label>'
    + '<label>須知條列（一行一項，最多 10 項）<textarea id="cmsNoticeItems" maxlength="1000" rows="6"></textarea></label>'
    + '<label>須知頁尾說明<textarea id="cmsNoticeFooter" maxlength="300" rows="2"></textarea></label>'
    + '<label>私訊按鈕文字<input id="cmsNoticeContact" maxlength="30"></label>'
    + '<h3>商業規則</h3>'
    + '<label>單支價格 NT$<input id="cmsSingle" type="number" min="1" step="1"></label>'
    + '<label>一副價格 NT$<input id="cmsPair" type="number" min="1" step="1"></label>'
    + '<label>運費 NT$<input id="cmsShipFee" type="number" min="0" step="1"></label>'
    + '<label>出貨天數（最少）<input id="cmsDispatchMin" type="number" min="0" step="1"></label>'
    + '<label>出貨天數（最多）<input id="cmsDispatchMax" type="number" min="0" step="1"></label>'
    + '<label>條款版本<input id="cmsTerms" maxlength="32"></label>'
    + '<h3>顏料與媒體</h3>'
    + '<label>色票（一行一項：id|名稱|#RRGGBB|排序|1啟用0停用）<textarea id="cmsPalette" rows="4"></textarea></label>'
    + '<label>Hero poster 媒體引用<input id="cmsMediaHero" maxlength="200"></label>'
    + '<label>OG 媒體引用<input id="cmsMediaOg" maxlength="200"></label>'
    + '<p>訂單工具（唯讀）：搜尋、遮罩、CSV 防公式注入、製作清單邏輯已備妥。</p>'
    + '<div class="actions"><button type="button" id="cmsSave">存草稿</button>'
    + '<button type="button" id="cmsPublish" class="primary">發布</button>'
    + '<button type="button" id="cmsPreview">預覽狀態</button></div>'
    + '<h3>版本還原</h3>'
    + '<label>歷史版本<select id="cmsHistory"><option value="">尚未載入</option></select></label>'
    + '<div class="actions"><button type="button" id="cmsRestore">還原所選版本</button></div>'
    + '<div id="cmsRestoreConfirm" hidden role="alertdialog" aria-label="還原確認" style="margin-top:12px;padding:12px;border:1px solid currentColor;border-radius:8px">'
    + '<p id="cmsRestoreConfirmText" style="margin:0 0 10px"></p>'
    + '<div class="actions"><button type="button" id="cmsRestoreYes" class="primary">確定還原</button>'
    + '<button type="button" id="cmsRestoreNo">取消</button></div></div>'
    + '<div id="cmsPublishConfirm" hidden role="alertdialog" aria-label="發布確認" style="margin-top:12px;padding:12px;border:1px solid currentColor;border-radius:8px">'
    + '<p id="cmsPublishConfirmText" style="margin:0 0 10px"></p>'
    + '<div class="actions"><button type="button" id="cmsPublishYes" class="primary">確定發布</button>'
    + '<button type="button" id="cmsPublishNo">取消</button></div></div>';
  // Insert right after the general studio login card (before #app) so the
  // panel is discoverable on a phone without scrolling past the whole
  // studio; no studio view CSS hides it (those rules only target #app>*).
  const app = document.querySelector('#app');
  if (app) main.insertBefore(sec, app); else main.append(sec);
  const $ = (id) => sec.querySelector('#' + id);
  const say = (t) => { $('cmsStatus').textContent = t; };
  let state = null;
  const editing = () => {
    const cfg = editableCmsConfig(state);
    cfg.home.eyebrow = $('cmsEyebrow').value.trim();
    cfg.home.title = $('cmsTitle').value.trim();
    cfg.home.subtitle = $('cmsSubtitle').value.trim();
    cfg.home.priceCaption = $('cmsPrice').value.trim();
    cfg.home.cta = $('cmsCta').value.trim();
    cfg.checkout.labels.wearing = $('cmsWearing').value.trim();
    cfg.checkout.labels.spec = $('cmsSpec').value.trim();
    cfg.checkout.labels.quantity = $('cmsQty').value.trim();
    cfg.announcement.text = $('cmsAnn').value.trim();
    cfg.announcement.enabled = $('cmsAnnOn').checked;
    cfg.notice.pageTitle = $('cmsNoticePageTitle').value.trim();
    cfg.notice.title = $('cmsNoticeTitle').value.trim();
    cfg.notice.guide = $('cmsNoticeGuide').value.trim();
    cfg.notice.items = $('cmsNoticeItems').value.split('\n').map(s => s.trim()).filter(Boolean).join('\n');
    cfg.notice.footer = $('cmsNoticeFooter').value.trim();
    cfg.notice.contactLabel = $('cmsNoticeContact').value.trim();
    cfg.commerce.singlePrice = Number($('cmsSingle').value);
    cfg.commerce.pairPrice = Number($('cmsPair').value);
    cfg.commerce.shippingFee = Number($('cmsShipFee').value);
    cfg.commerce.dispatchMin = Number($('cmsDispatchMin').value);
    cfg.commerce.dispatchMax = Number($('cmsDispatchMax').value);
    cfg.commerce.termsVersion = $('cmsTerms').value.trim();
    cfg.palette.entries = $('cmsPalette').value.split('\n').map(x => x.trim()).filter(Boolean).map(line => {
      const [id, name, displayColor, order, enabled] = line.split('|').map(x => x.trim());
      return { id, name, displayColor, order: Number(order), enabled: enabled === '1' };
    });
    cfg.media.heroPoster = $('cmsMediaHero').value.trim();
    cfg.media.og = $('cmsMediaOg').value.trim();
    return cfg;
  };
  const heroOk = () => ['cmsEyebrow', 'cmsTitle', 'cmsSubtitle', 'cmsPrice', 'cmsNoticePageTitle', 'cmsNoticeTitle', 'cmsNoticeGuide', 'cmsNoticeItems', 'cmsNoticeFooter', 'cmsNoticeContact'].every(id => $(id).value.trim());
  const fill = () => {
    const cfg = editableCmsConfig(state);
    $('cmsEyebrow').value = cfg.home.eyebrow;
    $('cmsTitle').value = cfg.home.title;
    $('cmsSubtitle').value = cfg.home.subtitle;
    $('cmsPrice').value = cfg.home.priceCaption;
    $('cmsCta').value = cfg.home.cta;
    $('cmsWearing').value = cfg.checkout.labels.wearing;
    $('cmsSpec').value = cfg.checkout.labels.spec;
    $('cmsQty').value = cfg.checkout.labels.quantity;
    $('cmsAnn').value = cfg.announcement.text;
    $('cmsAnnOn').checked = cfg.announcement.enabled;
    $('cmsNoticePageTitle').value = cfg.notice.pageTitle;
    $('cmsNoticeTitle').value = cfg.notice.title;
    $('cmsNoticeGuide').value = cfg.notice.guide;
    $('cmsNoticeItems').value = cfg.notice.items;
    $('cmsNoticeFooter').value = cfg.notice.footer;
    $('cmsNoticeContact').value = cfg.notice.contactLabel;
    $('cmsSingle').value = cfg.commerce.singlePrice;
    $('cmsPair').value = cfg.commerce.pairPrice;
    $('cmsShipFee').value = cfg.commerce.shippingFee;
    $('cmsDispatchMin').value = cfg.commerce.dispatchMin;
    $('cmsDispatchMax').value = cfg.commerce.dispatchMax;
    $('cmsTerms').value = cfg.commerce.termsVersion;
    $('cmsPalette').value = cfg.palette.entries.map(e => [e.id, e.name, e.displayColor, e.order, e.enabled ? 1 : 0].join('|')).join('\n');
    $('cmsMediaHero').value = cfg.media.heroPoster;
    $('cmsMediaOg').value = cfg.media.og;
    const hist = $('cmsHistory');
    hist.replaceChildren();
    const rows = Array.isArray(state.history) ? state.history : [];
    if (!rows.length) {
      const o = document.createElement('option'); o.value = ''; o.textContent = '尚無已發布版本'; hist.append(o);
    }
    for (const h of rows) {
      const o = document.createElement('option');
      o.value = String(h.id);
      const current = Number(h.releaseVersion) === Number(state.revision);
      o.disabled = current;
      o.textContent = 'revision ' + h.releaseVersion + (h.createdAt ? ' · ' + String(h.createdAt).slice(0, 16).replace('T', ' ') : '')
        + (h.restoredFrom ? ' · 還原自 #' + h.restoredFrom : '') + (current ? '（目前版本）' : '');
      hist.append(o);
    }
    $('cmsRestore').disabled = !rows.some(h => Number(h.releaseVersion) !== Number(state.revision));
    say('revision=' + state.revision + ' history=' + rows.length + (state.draft ? '（有草稿）' : ''));
  };
  // R03: studio logout / session expiry must not leave loaded CMS values
  // or status on screen for the next person at this browser.
  const clearCmsPanel = () => {
    state = null; token = null;
    for (const el of sec.querySelectorAll('input, textarea, select')) {
      if (el.type === 'checkbox') el.checked = false; else el.value = '';
    }
    $('cmsHistory').replaceChildren();
    const o = document.createElement('option'); o.value = ''; o.textContent = '尚未載入';
    $('cmsHistory').append(o);
    $('cmsRestore').disabled = true;
    $('cmsPublishConfirm').hidden = true;
    $('cmsRestoreConfirm').hidden = true;
    say('尚未登入');
  };
  window.addEventListener('cat-studio-logout', clearCmsPanel);
  $('cmsLogin').onclick = async () => {
    try {
      if (formal) { state = await client.adminState(); fill(); return; }
      const res = await fetch(LOCAL_URL + '/auth/v1/token?grant_type=password', {
        method: 'POST', headers: { apikey: LOCAL_PUBLISHABLE, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: $('cmsEmail').value.trim(), password: $('cmsPassword').value }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.access_token) throw Error('登入失敗 ' + res.status);
      token = body.access_token; $('cmsPassword').value = '';
      state = await client.adminState(); fill();
    } catch (e) { say(String(e.message || e)); }
  };
  $('cmsSave').onclick = async () => {
    if (!state) return say('請先登入');
    if (!heroOk()) return say('首頁與訂購須知欄位不可空白');
    try { await client.saveDraft(editing(), state.revision); state = await client.adminState(); fill(); say('草稿已存，尚未發布'); }
    catch (e) { say(String(e.message || e)); }
  };
  // In-page two-step publish confirmation (no native dialog): browser
  // automation cannot accept native dialogs, and an inline bar is clearer
  // on mobile too. First click only reveals the bar; nothing is saved or
  // published until 確定發布 is clicked. 取消 hides it with no side effect.
  const hidePublishConfirm = () => { $('cmsPublishConfirm').hidden = true; };
  $('cmsPublish').onclick = () => {
    if (!state) return say('請先登入');
    if (!heroOk()) return say('首頁與訂購須知欄位不可空白');
    $('cmsPublishConfirmText').textContent = formal
      ? '確定發布到正式站？顧客約 60 秒內看到新版。'
      : '確定發布到本地站？';
    $('cmsPublishConfirm').hidden = false;
    $('cmsPublishYes').focus();
  };
  $('cmsPublishNo').onclick = () => { hidePublishConfirm(); say('已取消發布，未做任何變更'); };
  $('cmsPublishYes').onclick = async () => {
    if (!state) return say('請先登入');
    if (!heroOk()) return say('首頁與訂購須知欄位不可空白');
    $('cmsPublishYes').disabled = true; $('cmsPublishNo').disabled = true;
    try {
      const cfg = editing();
      await client.saveDraft(cfg, state.revision);
      const r = await client.publishDraft(cfg, 'studio-' + Date.now());
      state = await client.adminState(); fill(); hidePublishConfirm();
      say('已發布 revision=' + (r.revision ?? state.revision));
    } catch (e) { say(String(e.message || e)); }
    finally { $('cmsPublishYes').disabled = false; $('cmsPublishNo').disabled = false; }
  };
  $('cmsPreview').onclick = async () => {
    if (!state) return say('請先登入');
    try { const p = await client.preview(); const pc = editableCmsConfig(p); say('preview draft=' + p.draft + ' 主標=' + pc.home.title + ' cta=' + pc.home.cta); }
    catch (e) { say(String(e.message || e)); }
  };
  const hideRestoreConfirm = () => { $('cmsRestoreConfirm').hidden = true; };
  $('cmsRestore').onclick = () => {
    if (!state) return say('請先登入');
    const sel = $('cmsHistory');
    if (!sel.value) return say('請先選擇要還原的歷史版本');
    $('cmsRestoreConfirmText').textContent = '確定還原到 ' + sel.selectedOptions[0].textContent
      + '？會建立新 revision，前台約 60 秒內更新；目前草稿不受影響。';
    $('cmsRestoreConfirm').hidden = false;
    $('cmsRestoreYes').focus();
  };
  $('cmsRestoreNo').onclick = () => { hideRestoreConfirm(); say('已取消還原，未做任何變更'); };
  $('cmsRestoreYes').onclick = async () => {
    if (!state) return say('請先登入');
    const releaseId = Number($('cmsHistory').value);
    if (!Number.isInteger(releaseId) || releaseId <= 0) return say('請先選擇要還原的歷史版本');
    $('cmsRestoreYes').disabled = true; $('cmsRestoreNo').disabled = true;
    try {
      const r = await client.restore(releaseId, 'studio restore');
      state = await client.adminState(); fill(); hideRestoreConfirm();
      say('已還原，現在 revision=' + (r.revision ?? state.revision));
    } catch (e) { say(String(e.message || e)); }
    finally { $('cmsRestoreYes').disabled = false; $('cmsRestoreNo').disabled = false; }
  };
}

if (typeof document !== 'undefined' && typeof location !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
