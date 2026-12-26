// V5.33 checkout art layer. Mirrors cat-checkout-demo.js copy so localhost
// (where PC policy blocks .js writes) shows the same result. Idempotent.
const $ = (id) => document.getElementById(id);
const form = $('checkout');
// crypto.randomUUID exists only in secure contexts: localhost yes, phone
// via LAN http://192.168.x.x NO. cat-checkout-demo.js calls it in the pay
// handler, so on a phone the click threw and looked like no reaction.
// getRandomValues is available in insecure contexts; polyfill from it.
try {
  if (typeof crypto !== 'undefined' && !crypto.randomUUID && crypto.getRandomValues) {
    Object.defineProperty(crypto, 'randomUUID', { value: () => {
      const b = crypto.getRandomValues(new Uint8Array(16));
      b[6] = (b[6] & 0x0f) | 0x40; b[8] = (b[8] & 0x3f) | 0x80;
      const h = [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
      return h.slice(0,8)+'-'+h.slice(8,12)+'-'+h.slice(12,16)+'-'+h.slice(16,20)+'-'+h.slice(20);
    } });
  }
} catch { /* demo.js also has its own fallback */ }
if (form) {
  const notice = $('notice');
  if (notice && location.search === '') notice.textContent = '測試版 · 不收款、不建立正式訂單';
  const fill = $('fill'); if (fill) fill.textContent = '填入測試資料';
  const money = (n) => 'NT$' + n.toLocaleString('zh-TW');
  const syncSummary = () => {
    const qty = Number($('qty')?.value || 1);
    const single = form.elements.spec?.value === 'single';
    const c = window.__catCmsCommerce || {};
    const ok = (v, d) => Number.isInteger(v) && v >= 0 ? v : d;
    const subtotal = (single ? ok(c.singlePrice, 450) : ok(c.pairPrice, 880)) * qty;
    const shipping = ok(c.shippingFee, 0);
    if ($('subtotal')) $('subtotal').textContent = money(subtotal);
    if ($('shipping')) $('shipping').textContent = shipping === 0 ? '免運' : money(shipping);
    if ($('total')) $('total').textContent = money(subtotal + shipping);
    if ($('line-product')) $('line-product').textContent = (single ? '單支' : '一副') + ' × ' + qty;
    if ($('qty-out')) $('qty-out').textContent = String(qty);
  };
  document.querySelectorAll('[data-qty]').forEach((btn) => btn.addEventListener('click', () => {
    const q = $('qty');
    q.value = String(Math.min(5, Math.max(1, Number(q.value) + Number(btn.dataset.qty))));
    q.dispatchEvent(new Event('change', { bubbles: true }));
    syncSummary();
  }));
  form.addEventListener('change', () => setTimeout(syncSummary, 0));
  window.addEventListener('cat-cms-config', syncSummary);
  const subtitles = { '配送與聯絡資料': '填寫收件資訊，方便我們把他送到你身邊。', '訂製結果': '確認你的訂製狀態。' };
  const fixSubtitle = () => {
    const h = $('heading')?.textContent, sub = $('subtitle');
    // Guard equality: writing textContent (even same value) mutates the DOM.
    // Unguarded, the observer below re-triggered itself forever after
    // stepping to 配送資料/訂製結果, starving the main thread (page freeze).
    if (sub && subtitles[h] && sub.textContent !== subtitles[h]) sub.textContent = subtitles[h];
    document.querySelectorAll('#review > div').forEach((row) => {
      if (row.querySelector('dt')?.textContent === '合計') row.remove();
    });
  };
  // Observe only the heading, never the subtitle we write to.
  const headingEl = $('heading');
  if (headingEl) new MutationObserver(fixSubtitle).observe(headingEl, { childList: true, characterData: true, subtree: true });
  form.querySelectorAll('[data-result]').forEach((btn) => btn.addEventListener('click', () => {
    const name = $('design-title')?.textContent?.trim() || '你的貓咪';
    const messages = {
      success: ['謝謝你，' + name + '開始製作了', '我們會依你的設計手工上色，付款後 3–7 天出貨（視訂單量）。（本機模擬，不代表收款）'],
      pending: ['已為你保留訂製名額', '請於期限內完成 ATM 付款；取號不等於付款完成，確認後才會開始製作。（本機模擬）'],
      failed: ['付款未完成，你的設計已保留', '沒有扣款。可返回確認頁重新付款。'],
    };
    const m = messages[btn.dataset.result];
    if (m && $('result-title')) { $('result-title').textContent = m[0]; $('result-msg').textContent = m[1]; }
    const order = $('test-order');
    if (order) order.textContent = order.textContent.replace('NT$ ', 'NT$');
  }));
  // Pay click feedback: if confirm is unchecked the demo handler only
  // writes #error below the form, easy to miss on a phone. Scroll the
  // checkbox into view so the click never looks like no reaction.
  $('pay')?.addEventListener('click', () => {
    const c = $('confirm');
    if (c && !c.checked) setTimeout(() => c.scrollIntoView({ block: 'center', behavior: 'smooth' }), 50);
  });
  syncSummary(); fixSubtitle();
}
