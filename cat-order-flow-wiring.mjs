// Simulated order-flow wiring. LOCAL/LAN ONLY (http + local dev host):
// formal https hosts are a no-op, so production never creates simulated
// orders or shows the designer desk from this module. No payment, no
// formal DB, email is rendered + logged locally only (never sent).
import { isLocalDevHost } from './cat-cms-local.mjs?v=5.43';
import {
  ORDER_STATUSES, STATUS_LABEL, NEXT_STATUS, createOrder, loadStore,
  saveStore, addOrderToStore, advanceOrderInStore, seedDemoOrder,
  validateTemplates, renderTemplate, maskPhone,
} from './cat-order-flow.mjs?v=5.43';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g,
  c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---- checkout: 模擬付款成功/待付款 -> create simulated order ----
function initCheckout() {
  document.querySelectorAll('[data-result]').forEach(btn =>
    btn.addEventListener('click', () => {
      const result = btn.dataset.result;
      if (result === 'failed') return;
      // demo.js handler runs first and fills #test-order "DEMO-XXXX · NT$880"
      setTimeout(() => {
        const m = (document.getElementById('test-order')?.textContent || '')
          .match(/^(\S+)\s*·\s*NT\$([\d,]+)/);
        if (!m) return;
        const form = document.getElementById('checkout');
        const order = createOrder({
          id: m[1], total: Number(m[2].replace(/,/g, '')),
          status: result === 'pending' ? 'awaiting_payment' : 'pending_confirm',
          catName: document.getElementById('design-title')?.textContent?.trim() || '',
          designCode: document.getElementById('design-code')?.textContent?.trim() || '',
          spec: form?.elements.spec?.value, wearing: form?.elements.hardware?.value,
          quantity: Number(document.getElementById('qty')?.value) || 1,
          payment: form?.elements.payment?.value,
          customer: {
            name: document.getElementById('name')?.value || '',
            phone: document.getElementById('phone')?.value || '',
            email: document.getElementById('email')?.value || '',
          },
        });
        const store = loadStore(localStorage);
        const { added } = addOrderToStore(store, order);
        if (added) saveStore(localStorage, store);
        const msg = document.getElementById('result-msg');
        if (msg && added) msg.textContent += ' 設計師可在 studio.html「模擬訂單流程」查看此訂單。';
      }, 0);
    }));
}

// ---- studio: designer order desk ----
function initStudio() {
  const main = document.querySelector('main'); if (!main) return;
  const sec = document.createElement('section');
  sec.className = 'card'; sec.id = 'catOrderFlowPanel';
  sec.innerHTML = `<style>
    #catOrderFlowPanel{display:block;scroll-margin-top:12px}
    #catOrderFlowPanel input,#catOrderFlowPanel textarea,#catOrderFlowPanel select{max-width:100%}
    #catOrderFlowPanel .of-order{border-top:1px solid #ddd;padding:10px 0;cursor:pointer}
    #catOrderFlowPanel .of-badge{display:inline-block;border:1px solid #999;border-radius:999px;padding:0 8px;font-size:12px}
    #catOrderFlowPanel pre{white-space:pre-wrap;background:#f6f2ec;padding:10px;border-radius:8px}
    @media(max-width:700px){#catOrderFlowPanel{padding:13px}#catOrderFlowPanel .actions>*{flex:1 1 100px;min-width:0}}
    </style>
    <h2>模擬訂單流程（設計師訂單台・本地）</h2>
    <p>金流未開：結帳模擬付款成功後訂單會出現在這裡。狀態推進時依下方模板產生「模擬寄送」紀錄，不會真的寄 email、不收款、不碰正式資料庫。</p>
    <div class="actions">
      <button type="button" id="ofSeed">新增示範訂單</button>
      <button type="button" id="ofReload">重新整理</button>
      <select id="ofFilter"><option value="">全部狀態</option>
      ${ORDER_STATUSES.map(s => `<option value="${s.id}">${s.label}</option>`).join('')}</select>
    </div>
    <p class="status" id="ofStatus" role="status"></p>
    <div id="ofList"></div>
    <div id="ofDetail"></div>
    <h3>Email 模板（每個狀態一封，可開關）</h3>
    <p>可用變數：{orderId} {catName} {customerName} {status} {total}</p>
    <label>狀態<select id="ofTplStatus">
      ${ORDER_STATUSES.map(s => `<option value="${s.id}">${s.label}</option>`).join('')}</select></label>
    <label><input type="checkbox" id="ofTplEnabled"> 進入此狀態時模擬寄送</label>
    <label>主旨<input id="ofTplSubject" maxlength="120"></label>
    <label>內文<textarea id="ofTplBody" rows="5" maxlength="2000"></textarea></label>
    <div class="actions"><button type="button" id="ofTplSave" class="primary">儲存模板</button>
    <button type="button" id="ofTplPreview">預覽（以第一筆訂單套用）</button></div>
    <pre id="ofTplOut" hidden></pre>
    <h3>模擬寄送紀錄</h3><div id="ofMail"></div>`;
  const cms = document.getElementById('catCmsPanel');
  if (cms?.nextSibling) main.insertBefore(sec, cms.nextSibling);
  else if (cms) main.append(sec);
  else { const app = document.querySelector('#app'); app ? main.insertBefore(sec, app) : main.append(sec); }
  const $ = (id) => sec.querySelector('#' + id);
  let selectedId = null;
  const say = (t) => { $('ofStatus').textContent = t; };

  function render() {
    const store = loadStore(localStorage);
    const filter = $('ofFilter').value;
    const orders = store.orders.filter(o => !filter || o.status === filter);
    $('ofList').innerHTML = orders.length ? orders.map(o => `
      <div class="of-order" data-id="${esc(o.id)}">
        <strong>${esc(o.id)}</strong> <span class="of-badge">${esc(STATUS_LABEL[o.status])}</span>
        「${esc(o.catName || '未命名')}」${o.spec === 'single' ? '單支' : '一副'} × ${o.quantity}
        · NT$${Number(o.total).toLocaleString()} · ${esc(o.customer.name)} ${esc(maskPhone(o.customer.phone))}
        <br><small>${esc(o.designCode)} · ${esc(o.createdAt.slice(0, 16).replace('T', ' '))} · 模擬訂單未收款</small>
      </div>`).join('')
      : '<p>尚無模擬訂單。先到結帳頁走模擬付款，或按「新增示範訂單」。</p>';
    sec.querySelectorAll('.of-order').forEach(el =>
      el.onclick = () => { selectedId = el.dataset.id; render(); });
    const o = store.orders.find(x => x.id === selectedId);
    $('ofDetail').innerHTML = o ? `
      <h3>訂單 ${esc(o.id)}（${esc(STATUS_LABEL[o.status])}）</h3>
      <p>貓咪：${esc(o.catName)}｜${esc(o.designCode)}｜${o.wearing === 'pin' ? '耳針' : '耳夾'}｜
      ${o.spec === 'single' ? '單支' : '一副'} × ${o.quantity}｜合計 NT$${Number(o.total).toLocaleString()}｜
      付款方式（模擬）：${o.payment === 'atm' ? 'ATM 轉帳' : '信用卡'}</p>
      <p>顧客：${esc(o.customer.name)}｜${esc(maskPhone(o.customer.phone))}｜${esc(o.customer.email)}（7-ELEVEN 取貨）</p>
      <label>設計師備註<input id="ofNote" maxlength="300" value="${esc(o.note || '')}"></label>
      <div class="actions">${(NEXT_STATUS[o.status] || []).map(n =>
        `<button type="button" class="primary" data-next="${n}">推進到「${STATUS_LABEL[n]}」</button>`).join('')
        || '<span>此訂單已是最後狀態。</span>'}</div>
      <p>${o.history.map(h => `${esc(h.at.slice(0, 16).replace('T', ' '))} ${esc(STATUS_LABEL[h.status] || h.status)}${h.note ? '（' + esc(h.note) + '）' : ''}`).join('<br>')}</p>`
      : '<p>點一筆訂單查看詳情並推進狀態。</p>';
    sec.querySelectorAll('[data-next]').forEach(btn => btn.onclick = () => {
      try {
        const s = loadStore(localStorage);
        const { order, mail } = advanceOrderInStore(s, selectedId, btn.dataset.next,
          { note: $('ofNote')?.value?.trim() || '' });
        saveStore(localStorage, s); render();
        say(`訂單 ${order.id} 已推進到「${STATUS_LABEL[order.status]}」`
          + (mail ? `，已模擬寄送 email 給 ${mail.to}` : '，此狀態模板已關閉，未寄送'));
      } catch (e) { say(String(e.message || e)); }
    });
    $('ofMail').innerHTML = store.mailLog.length ? store.mailLog.slice(0, 20).map(m => `
      <div class="of-order"><strong>${esc(m.subject)}</strong><br>
      <small>${esc(m.at.slice(0, 16).replace('T', ' '))} → ${esc(m.to)}｜訂單 ${esc(m.orderId)}｜狀態 ${esc(STATUS_LABEL[m.status] || m.status)}｜模擬寄送（未真的寄出）</small>
      <pre>${esc(m.body)}</pre></div>`).join('')
      : '<p>尚無模擬寄送紀錄。</p>';
  }
  function fillTemplate() {
    const t = loadStore(localStorage).templates[$('ofTplStatus').value];
    $('ofTplEnabled').checked = t.enabled;
    $('ofTplSubject').value = t.subject; $('ofTplBody').value = t.body;
  }
  $('ofSeed').onclick = () => {
    const s = loadStore(localStorage); const o = seedDemoOrder(s);
    saveStore(localStorage, s); selectedId = o.id; render();
    say(`已新增示範訂單 ${o.id}，並模擬寄送「待確認」email`);
  };
  $('ofReload').onclick = render;
  $('ofFilter').onchange = render;
  $('ofTplStatus').onchange = fillTemplate;
  $('ofTplSave').onclick = () => {
    const s = loadStore(localStorage);
    s.templates[$('ofTplStatus').value] = {
      enabled: $('ofTplEnabled').checked,
      subject: $('ofTplSubject').value.trim(), body: $('ofTplBody').value.trim(),
    };
    const v = validateTemplates(s.templates);
    if (!v.ok) return say('模板不正確：主旨/內文不可空白、不可含 < >');
    saveStore(localStorage, s); say(`「${STATUS_LABEL[$('ofTplStatus').value]}」模板已儲存`);
  };
  $('ofTplPreview').onclick = () => {
    const s = loadStore(localStorage);
    const o = s.orders.find(x => x.id === selectedId) || s.orders[0];
    const out = $('ofTplOut'); out.hidden = false;
    if (!o) { out.textContent = '尚無訂單可預覽，先新增示範訂單。'; return; }
    const tpl = { subject: $('ofTplSubject').value, body: $('ofTplBody').value };
    out.textContent = '主旨：' + renderTemplate(tpl.subject, { ...o, status: $('ofTplStatus').value })
      + '\n\n' + renderTemplate(tpl.body, { ...o, status: $('ofTplStatus').value });
  };
  fillTemplate(); render();
}

function init() {
  if (location.protocol !== 'http:' || !isLocalDevHost(location.hostname)) return;
  if (/checkout-demo\.html$/.test(location.pathname)) initCheckout();
  if (/studio\.html$/.test(location.pathname)) initStudio();
}
if (typeof document !== 'undefined' && typeof location !== 'undefined') {
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
}
