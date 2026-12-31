import { CMS_DEFAULTS } from './cat-cms-core.mjs';

const $ = selector => document.querySelector(selector);
const value = name => $('input[name="' + name + '"]:checked')?.value || '';
const currency = amount => 'NT$' + amount.toLocaleString('zh-TW');
const SNAPSHOT = 'cat-shop-snapshot-v1';
const RECEIPT = 'cat-shop-receipt-v1';
const MAP_PENDING = 'cat-shop-map-v1';
const MAP_RESULT = 'cat-shop-map-result-v1';
const testCustomer = { name: '測試顧客', phone: '0900000000', email: 'customer@example.invalid' };
const samples = {
  '000001': { id: '000001', name: '栗子門市', address: '示意門市 A · 栗子路 1 號' },
  '000002': { id: '000002', name: '小花門市', address: '示意門市 B · 小花路 2 號' },
};
const titles = ['選擇訂製規格', '收件與取貨門市', '確認訂單與付款', '訂單預覽'];
let snapshot, mode = null, member = false, memberBinding, revision, commerce, quote;
let page = 1, qty = 1, manual = false, pickup = null, busy = false, retry = null;
const real = () => mode === 'production';
const preview = () => mode === null;
const shipping = () => commerce.shippingFee ? currency(commerce.shippingFee) : '免運';
const designName = () => String(snapshot.design.title || '').trim().slice(0, 40);
const positive = n => Number.isSafeInteger(n) && n > 0;
const validCommerce = c => positive(c?.singlePrice) && positive(c.pairPrice)
  && Number.isSafeInteger(c.shippingFee) && c.shippingFee >= 0
  && Number.isSafeInteger(c.dispatchMin) && c.dispatchMin >= 0
  && Number.isSafeInteger(c.dispatchMax) && c.dispatchMax >= c.dispatchMin;

async function request(op, body) {
  if (body && preview()) throw Error('pay_disabled');
  const r = await fetch('/api/checkout?op=' + op, {
    ...(body && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    credentials: 'same-origin', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
    signal: AbortSignal.timeout(op === 'capabilities' ? 6000 : 26000),
  });
  const result = await r.json();
  if (!r.ok) throw Object.assign(Error(result?.error || 'unavailable'), { status: r.status });
  return result;
}

function read(key) {
  const raw = sessionStorage.getItem(key);
  return raw === null ? null : JSON.parse(raw);
}

async function loadDesign() {
  const data = read(SNAPSHOT);
  if (data?.design?.format !== 'MILUBANBAN-CAT-DESIGN-V4' || data.design.version !== 4
      || !data.design.left || !data.design.right || !Array.isArray(data.design.palette)
      || data.render?.renderer !== 'catlab-2d-v1' || typeof data.pearls !== 'boolean'
      || data.pearls !== data.render.pearls || !['flat', 'natural'].includes(data.render.pigment)
      || !Array.isArray(data.images) || data.images.length !== 2) throw Error('design_required');
  await Promise.all(data.images.map(async (src, index) => {
    if (typeof src !== 'string' || !src.startsWith('<svg') || src.length >= 1000000) throw Error('design_required');
    const image = $(index ? '#right' : '#left');
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(src);
    await image.decode();
  }));
  snapshot = data;
  $('#title').textContent = designName() ? '「' + designName() + '」耳環' : '我的貓咪耳環';
}

async function capabilities() {
  const c = await request('capabilities').catch(() => null);
  if (c?.open === true && ['stage', 'production'].includes(c.mode) && location.protocol === 'https:'
      && validCommerce(c.commerce) && positive(c.revision) && typeof c.member === 'boolean'
      && (c.mode !== 'stage' || c.member)
      && (!c.member || (typeof c.memberBinding === 'string' && c.memberBinding))) return c;
  return null;
}

async function previewCommerce() {
  try {
    const r = await fetch('/api/config', { cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(4000) });
    const data = r.ok && await r.json();
    if (validCommerce(data?.config?.commerce)) return data.config.commerce;
  } catch { /* Fallback prices are for the disconnected preview only. */ }
  return CMS_DEFAULTS.commerce;
}

function choices() {
  const spec = value('spec');
  return { spec, side: spec === 'pair' ? 'both' : value('side'), qty,
    hardware: value('hardware'), payment: value('payment') };
}

function customer() {
  if (!real()) return { ...testCustomer };
  return Object.fromEntries(['name', 'phone', 'email'].map(k => [k, $('#' + k).value.trim()]));
}

function store() {
  if (preview()) return samples[value('store')];
  if (!manual) return pickup;
  return { id: $('#storeId').value.trim(), name: $('#storeName').value.trim(), address: $('#storeAddress').value.trim() };
}

function clearError() {
  $('#alert').hidden = true;
  // The alert may be inside the previous (now hidden) step.
  if ($('#alert').nextElementSibling !== $('footer')) $('footer').before($('#alert'));
  for (const field of document.querySelectorAll('[aria-invalid]')) {
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-describedby');
  }
}

function error(message, field) {
  clearError();
  // Keep the correction and the field together on short screens and above the action bar.
  const anchor = field?.closest('.fields label, .check') || field?.closest('fieldset');
  if (anchor) anchor.after($('#alert'));
  $('#alert').textContent = message;
  $('#alert').hidden = false;
  if (field) {
    field.setAttribute('aria-invalid', 'true');
    field.setAttribute('aria-describedby', 'alert');
    field.focus();
  }
  $('#alert').scrollIntoView({ block: 'nearest' });
}

function setBusy(flag, message) {
  busy = flag;
  $('#shop').inert = flag;
  $('#shop').setAttribute('aria-busy', String(flag));
  $('#back').disabled = flag;
  $('#next').textContent = flag ? message : nextLabel();
}

function nextLabel() {
  return ['下一步，選門市', '下一步，核對訂單',
    preview() ? '預覽付款結果' : mode === 'stage' ? '前往綠界測試' : '送單並前往綠界', ''][page - 1];
}

function refresh() {
  const { spec, side, hardware, payment } = choices();
  const ear = side === 'left' ? '左耳' : side === 'right' ? '右耳' : '待選';
  const parts = (spec === 'single' ? ear + '單支' : '一副') + ' × ' + qty
    + ' · ' + (hardware === 'pin' ? '耳針' : '耳夾');
  const subtotal = (spec === 'single' ? commerce.singlePrice : commerce.pairPrice) * qty;
  const delivery = '7-ELEVEN ' + shipping() + ' · 預計付款後 ' + commerce.dispatchMin + '–' + commerce.dispatchMax + ' 天出貨';
  $('#sides').hidden = spec !== 'single';
  $('#left').hidden = side === 'right';
  $('#right').hidden = side === 'left';
  $('#minus').disabled = qty <= 1;
  $('#plus').disabled = qty >= 5;
  $('#count').textContent = String(qty);
  $('#desc').textContent = (page === 1 ? (spec === 'single' ? (side ? ear : '請選左右耳') : '左右耳一副') : parts)
    + (snapshot.pearls ? ' · 搭配珍珠' : ' · 無珍珠');
  $('#singlePrice').textContent = currency(commerce.singlePrice);
  $('#pairPrice').textContent = currency(commerce.pairPrice);
  $('#dispatch').textContent = delivery;
  $('#detailsText').textContent = delivery + '（視訂單量而定）。僅限超商取貨，請攜帶收件人證件。手工製作以工作室核對設計後為準。';
  $('#items').textContent = parts;
  $('#storeLabel').textContent = '7-ELEVEN 取貨 · ' + shipping();
  $('#shipping').textContent = shipping();
  $('#amount').textContent = $('#total').textContent = currency(subtotal + commerce.shippingFee);
  $('#paynote').textContent = payment === 'Credit'
    ? (preview() ? '預覽不會連到綠界或收取款項。' : '信用卡資料只在綠界付款頁填寫。')
    : '取得轉帳帳號後仍須於期限內付款。';
  if (page === 3) {
    const s = store(), c = customer();
    $('#ship').textContent = s.name + ' · ' + s.id + '\n' + s.address;
    $('#contact').textContent = c.name + ' · ' + c.phone + '\n' + c.email;
  }
}

function show(n) {
  page = n;
  quote = null;
  clearError();
  document.querySelectorAll('#shop section').forEach((el, i) => { el.hidden = i !== n - 1; });
  document.querySelectorAll('li').forEach((el, i) => {
    if (i === n - 1) el.setAttribute('aria-current', 'step');
    else el.removeAttribute('aria-current');
  });
  $('figure').classList.toggle('compact', n > 1);
  $('#back').textContent = n === 1 || n === 4 ? '‹ 回畫室' : '‹ 上一步';
  $('#edit').hidden = n === 1 || n === 4;
  $('footer').hidden = n === 4;
  $('ol').hidden = n === 4;
  $('h1').textContent = titles[n - 1];
  $('#agree').checked = false;
  $('#next').textContent = nextLabel();
  if (n === 4) {
    $('h1').textContent = value('payment') === 'ATM' ? '預覽 · 等待轉帳' : '預覽 · 正在確認付款';
    $('#resultText').textContent = '這次沒有收款或建立訂單。正式訂單的付款結果會在工作室收到綠界通知後更新。';
    $('#status').hidden = false;
  }
  refresh();
  window.scrollTo(0, 0);
  $('h1').focus({ preventScroll: true });
}

function deliveryValid() {
  const s = store();
  if (!s) return error(preview() ? '請選擇一間示意門市。' : '請從地圖選擇門市，或手動輸入門市資訊。',
    preview() ? $('[name=store]') : $('#map'));
  if (manual) {
    if (!/^[0-9]{6}$/.test(s.id)) return error('請填寫 6 位數字的門市店號。', $('#storeId'));
    if (!s.name) return error('請填寫取貨門市名稱。', $('#storeName'));
    if (!s.address) return error('請填寫門市的完整地址。', $('#storeAddress'));
  }
  const c = customer();
  if (!c.name) return error('請填寫取貨證件上的姓名。', $('#name'));
  if (!/^09[0-9]{8}$/.test(c.phone)) return error('請填寫 09 開頭的 10 碼手機號碼。', $('#phone'));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email) || !$('#email').checkValidity())
    return error('請輸入有效的 Email，例如 cat@example.com。', $('#email'));
  return true;
}

// Restrict both the destination and callback to this checkout's current environment.
function sendForm(info, map = false) {
  const host = map ? 'logistics' : 'payment';
  const path = map ? '/Express/map' : '/Cashier/AioCheckOut/V5';
  const expected = 'https://' + host + (real() ? '' : '-stage') + '.ecpay.com.tw' + path;
  if (preview() || info?.url !== expected || !info.fields) throw Error('invalid_gateway');
  const form = document.createElement('form');
  form.action = expected;
  form.method = 'post';
  form.hidden = true;
  for (const [key, val] of Object.entries(info.fields)) {
    if (!/^[A-Za-z][A-Za-z0-9]*$/.test(key) || typeof val !== 'string') throw Error('invalid_gateway');
    const input = document.createElement('input');
    input.type = 'hidden';
    input.name = key;
    input.value = val;
    form.append(input);
  }
  document.body.append(form);
  HTMLFormElement.prototype.submit.call(form);
}

function pickupMode(byHand) {
  manual = byHand;
  $('#manual').textContent = manual ? '改用地圖選擇' : '改用手動輸入';
  $('#manual').setAttribute('aria-expanded', String(manual));
  $('#manualFields').hidden = !manual;
  $('#map').hidden = $('#mapHint').hidden = manual;
  $('#selected').textContent = !manual && pickup ? pickup.name + ' · ' + pickup.id + '　' + pickup.address : '';
  $('#map').textContent = pickup ? '更換門市' : '從地圖選擇門市';
  $('#contacts').hidden = !preview() && !manual && !pickup;
}

async function openMap() {
  if (busy || preview() || page !== 2) return;
  if (real() && Object.values(customer()).some(Boolean)
      && !window.confirm('更換門市後，請重新輸入聯絡資料。確定前往門市地圖？')) return;
  clearError();
  setBusy(true, '開啟地圖中…');
  try {
    const result = await request('map', {});
    const tradeNo = result.fields?.MerchantTradeNo;
    if (!/^[A-Za-z0-9]{1,20}$/.test(tradeNo || '') || result.fields.LogisticsType !== 'CVS' ||
        !['UNIMART','UNIMARTC2C'].includes(result.fields.LogisticsSubType) || result.fields.IsCollection !== 'N' ||
        result.fields.ServerReplyURL !== location.origin + '/api/checkout?op=map-return') throw Error('invalid_map');
    // Same-tab navigation works on mobile. No contact details or store address in saved options.
    sessionStorage.removeItem(MAP_RESULT);
    sessionStorage.setItem(MAP_PENDING, JSON.stringify({ tradeNo, mode, designCode: snapshot.design.code, ...choices() }));
    sendForm(result, true);
  } catch {
    setBusy(false);
    error('無法開啟門市地圖。請再試一次，或改用手動輸入。');
  }
}

function restoreMap() {
  const pending = read(MAP_PENDING);
  const data = read(MAP_RESULT);
  sessionStorage.removeItem(MAP_PENDING);
  sessionStorage.removeItem(MAP_RESULT);
  history.replaceState(null, '', location.pathname);
  if (preview() || !pending || pending.mode !== mode || pending.designCode !== snapshot.design.code
      || !Number.isInteger(pending.qty) || pending.qty < 1 || pending.qty > 5
      || !['clip','pin'].includes(pending.hardware) || !['Credit','ATM'].includes(pending.payment)
      || (pending.spec === 'single' ? !['left', 'right'].includes(pending.side)
        : pending.spec !== 'pair' || pending.side !== 'both')) {
    show(1);
    error('訂製選項已變更。請重新確認規格後再選門市。');
    return;
  }
  qty = pending.qty;
  for (const k of ['spec', 'hardware', 'payment', 'side']) {
    if (pending[k] !== 'both') $('input[name="' + k + '"][value="' + pending[k] + '"]').checked = true;
  }
  const s = data?.store;
  if (data?.tradeNo === pending.tradeNo && /^[0-9]{6}$/.test(s?.id || '')
      && ['name', 'address', 'proof'].every(key => typeof s[key] === 'string' && s[key])) {
    pickup = { id: s.id, name: s.name, address: s.address, proof: s.proof };
  }
  pickupMode(false);
  show(2);
  if (!pickup) error('尚未收到門市資料。請重新選擇門市，或改用手動輸入。');
}

function pendingReceipt() {
  const v = read(RECEIPT);
  if (v === null) return null;
  if (!/^[a-f0-9-]{36}$/.test(v.requestId) || !/^[A-Za-z0-9_-]{43}$/.test(v.accessToken)
      || typeof v.tradeNo !== 'string' || !/^[A-Za-z0-9]{0,20}$/.test(v.tradeNo)) throw Error('invalid_receipt');
  return v;
}

function blockPending(message, again) {
  $('#shop').hidden = true;
  $('#receipt').hidden = false;
  $('#receiptMessage').textContent = message;
  $('#checkAgain').hidden = !again;
  $('#resume').hidden = true;
  $('#back').textContent = '‹ 回畫室';
  window.scrollTo(0, 0);
}

async function recover() {
  const v = pendingReceipt();
  if (!v) return false;
  if (v.tradeNo || preview()) {
    blockPending('此分頁有一筆待核對的訂單。請先查詢原訂單，避免重複付款。', false);
    return true;
  }
  $('#checkAgain').disabled = true;
  try {
    const { order } = await request('status', { requestId: v.requestId, accessToken: v.accessToken });
    if (!order || !/^[A-Za-z0-9]{1,20}$/.test(order.tradeNo || '')) throw Error('invalid_receipt');
    if (order.status === 'awaiting_payment' && !order.atm && order.mode === mode && positive(order.total)) {
      blockPending('已找回原訂單 ' + order.tradeNo + '，金額 ' + currency(order.total) +
        '。如果尚未前往綠界，請確認後繼續原訂單。', false);
      $('#resume').hidden = false;
      $('#resume').onclick = async () => {
        $('#resume').disabled = true;
        try {
          const current = pendingReceipt();
          if (current?.requestId !== v.requestId || current.tradeNo) throw Error('request_conflict');
          const response = await request('resume', { requestId: v.requestId, accessToken: v.accessToken });
          const fresh = response.order;
          if (fresh?.tradeNo !== order.tradeNo || fresh.mode !== mode || fresh.total !== order.total ||
              fresh.payment !== order.payment || fresh.status !== 'awaiting_payment' || !response.form) throw Error('not_available');
          pay(fresh, response.form, v);
        } catch {
          $('#resume').hidden = true;
          blockPending('這筆訂單無法再次開啟付款頁。請先查詢原訂單，若尚未付款請聯絡工作室。', false);
        } finally {
          $('#resume').disabled = false;
        }
      };
      return true;
    }
    sessionStorage.setItem(RECEIPT, JSON.stringify({ ...v, tradeNo: order.tradeNo }));
    location.replace('./order-result.html');
    return true;
  } catch (e) {
    if (e.status !== 404) {
      blockPending('暫時無法查詢原訂單。請保留這個分頁，稍後重新查詢，勿重複付款。', true);
      return true;
    }
    // A lost response is ambiguous. Only retry with the same idempotency coordinates.
    retry = v;
    $('#receipt').hidden = true;
    $('#shop').hidden = false;
    if (location.search === '?store=1') {
      restoreMap();
      if (pickup) error('目前查無原訂單。已更新取貨門市，請再次核對資料後送出。');
      return true;
    }
    show(1);
    error('目前查無這筆訂單。請重新核對資料，將沿用原訂單識別重試。');
    return true;
  } finally {
    $('#checkAgain').disabled = false;
  }
}

async function requestQuote() {
  if (busy || preview()) return;
  clearError();
  setBusy(true, '核對金額中…');
  quote = null;
  $('#agree').checked = false;
  try {
    const options = choices();
    const q = await request('quote', options);
    if (!positive(q?.unit) || !Number.isSafeInteger(q.shipping) || q.shipping < 0
        || !Number.isSafeInteger(q.revision) || !positive(q.total)
        || q.total !== q.unit * qty + q.shipping || !q.quoteId) throw Error('quote');
    const unitKey = options.spec === 'single' ? 'singlePrice' : 'pairPrice';
    const changed = q.unit !== commerce[unitKey] || q.shipping !== commerce.shippingFee || q.revision !== revision;
    if (changed) {
      const c = await capabilities();
      if (!c || c.mode !== mode || c.member !== member || c.memberBinding !== memberBinding ||
          c.revision !== q.revision || c.commerce[unitKey] !== q.unit || c.commerce.shippingFee !== q.shipping)
        throw Error('quote');
      commerce = c.commerce;
      revision = c.revision;
    }
    quote = q;
    refresh();
    if (changed) error('報價已更新。請再次確認規格、運費和總額。');
  } catch {
    error('暫時無法確認報價。請按「重新報價」或稍後再試，尚未送出訂單。');
  } finally {
    setBusy(false);
    if (!quote) $('#next').textContent = '重新報價';
  }
}

function coordinates() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  const accessToken = btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '');
  return { requestId: crypto.randomUUID(), accessToken, tradeNo: '' };
}

async function checkout() {
  if (preview()) return show(4);
  if (!quote) return requestQuote();
  const existing = pendingReceipt();
  if (existing && (existing.tradeNo || existing.requestId !== retry?.requestId)) return recover();
  const v = retry || coordinates();
  const { requestId, accessToken } = v;
  const data = {
    ...choices(), requestId, accessToken, quoteId: quote.quoteId, total: quote.total, member,
    ...(member && { memberBinding }), confirmed: true, customer: customer(), store: store(),
    catName: designName(), design: snapshot.design, render: snapshot.render,
  };
  // Preserve recovery coordinates before the first write, never the recipient or payment form.
  sessionStorage.setItem(RECEIPT, JSON.stringify(v));
  setBusy(true, '建立訂單中…');
  try {
    const { order, form } = await request('create', data);
    if (order?.mode !== mode || order.total !== data.total || order.payment !== data.payment
        || !/^[A-Za-z0-9]{1,20}$/.test(order.tradeNo || '')) throw Error('invalid_receipt');
    pay(order, form, v);
  } catch (e) {
    setBusy(false);
    if (e.message === 'palette_changed' || e.message === 'palette_mismatch' || e.message === 'invalid_design') {
      retry = v;
      $('#agree').checked = false;
      error('這份作品與目前的製作色票或規格無法核對。請保留設計並私訊工作室，尚未送往綠界。');
      return;
    }
    if (e.message === 'rate_limited') {
      retry = v;
      $('#agree').checked = false;
      error('短時間內送出了多筆請求。請先查詢原訂單，稍後再試。');
      return;
    }
    if (e.message === 'quote_changed') {
      retry = v;
      await requestQuote();
      if (quote) error('報價已變更。請再次核對金額並勾選確認。');
      return;
    }
    if (e.status === 400 || e.status === 422) {
      retry = v;
      show(2);
      error('訂製資料不完整。請核對收件人、電話與取貨門市後再試。');
      return;
    }
    blockPending('訂單結果仍待確認。請先重新查詢，勿重複付款。', true);
  }
}

function pay(order, form, { requestId, accessToken }) {
  const saveTrade = () => sessionStorage.setItem(RECEIPT, JSON.stringify({ requestId, accessToken, tradeNo: order.tradeNo }));
  if (!form || order.status !== 'awaiting_payment') {
    saveTrade();
    return location.replace('./order-result.html');
  }
  const f = form.fields;
  if (f?.MerchantTradeNo !== order.tradeNo || f.TotalAmount !== String(order.total)
      || f.ChoosePayment !== order.payment || f.ClientBackURL !== location.origin + '/order-result.html'
      || f.ReturnURL !== location.origin + '/api/checkout?op=callback'
      || (order.payment === 'ATM' ? f.PaymentInfoURL !== location.origin + '/api/checkout?op=atm' : f.PaymentInfoURL !== undefined)
      || !/^[0-9A-F]{64}$/i.test(f.CheckMacValue)) throw Error('invalid_gateway');
  saveTrade();
  setBusy(true, '前往綠界…');
  sendForm(form);
}

async function next() {
  if (busy) return;
  clearError();
  if (page === 1) {
    if (value('spec') === 'single' && !value('side'))
      return error('請選擇要製作的左耳或右耳。', $('[name=side]'));
    return show(2);
  }
  if (page === 2) {
    if (!deliveryValid()) return;
    show(3);
    return requestQuote();
  }
  if (page !== 3) return;
  if (real() && !deliveryValid()) {
    show(2);
    deliveryValid();
    return;
  }
  if (!preview() && !quote) return requestQuote();
  if (!$('#agree').checked) return error('請核對訂單與總額，再勾選確認。', $('#agree'));
  try {
    await checkout();
  } catch {
    setBusy(false);
    error('無法保留查單憑證。請確認瀏覽器允許儲存資料，或聯絡工作室。');
  }
}

function restoreReceipt() {
  return recover().catch(() => blockPending('無法讀取原訂單。請保留此分頁並聯絡工作室。', false));
}

async function init() {
  if (window.parent !== window) throw Error('embedded');
  await loadDesign();
  const c = await capabilities();
  mode = c?.mode || null;
  member = c?.member || false;
  memberBinding = c?.memberBinding;
  revision = c?.revision;
  commerce = c?.commerce || await previewCommerce();
  $('#mode').textContent = preview() ? '訂製預覽' : real() ? (member ? '會員訂製' : '訪客訂製') : '綠界測試';
  $('#notice').textContent = preview() ? '目前僅供預覽，不收款、不建單。'
    : real() ? (member ? '訂單將存入目前登入的會員帳號。' : '訪客訂製，請保留此分頁的查單憑證。')
    : '綠界測試環境，請勿填寫真實資料。不會收款或製作。';
  $('#customerTip').textContent = preview() ? '預覽使用範例資料及虛構門市。'
    : real() ? '請先選門市，再填寫取貨聯絡資料。' : '僅限合成測試資料，請勿填入個人資訊。';
  $('#testStores').hidden = !preview();
  $('#pickup').hidden = preview();
  for (const [key, val] of Object.entries(testCustomer)) {
    const el = $('#' + key);
    el.readOnly = !real();
    el.value = real() ? '' : val;
    if (!real()) el.autocomplete = 'off';
  }
  pickupMode(false);
  $('#loading').hidden = true;
  $('#shop').hidden = false;
  if (await recover()) return;
  if (location.search === '?store=1') restoreMap();
  else show(1);
}

$('#back').onclick = () => {
  if (busy) return;
  if (page === 1 || page === 4 || $('#shop').hidden) location.assign('./?draw=1#shop-design');
  else show(page - 1);
};
$('#checkAgain').onclick = restoreReceipt;
$('#plus').onclick = () => { qty = Math.min(5, qty + 1); refresh(); };
$('#minus').onclick = () => { qty = Math.max(1, qty - 1); refresh(); };
$('#manual').onclick = () => {
  clearError();
  pickupMode(!manual);
  $(manual ? '#storeId' : '#map').focus();
};
$('#map').onclick = openMap;
$('#edit').onclick = $('#reset').onclick = () => show(1);
$('#next').onclick = next;
$('#status').onclick = () => {
  if (!preview() || page !== 4) return;
  $('h1').textContent = '預覽 · 付款已確認';
  $('#resultText').textContent = '正式訂單在付款確認後，由工作室核對規格，再通知製作進度。這次僅供預覽。';
  $('#status').hidden = true;
  $('h1').focus();
};
$('#shop').addEventListener('input', e => {
  clearError();
  if (e.target.id !== 'agree') $('#agree').checked = false;
});
$('#shop').addEventListener('change', e => {
  if (busy) return;
  refresh();
  if (e.target.name === 'payment' && page === 3) void requestQuote();
});
// A page restored after provider navigation must never re-enable the previous payment submission.
window.addEventListener('pageshow', e => { if (e.persisted) location.reload(); });
init().catch(() => {
  $('#shop').hidden = true;
  $('#loading').hidden = false;
  $('#loading').textContent = '無法載入原作品或訂單資料。請回畫室確認設計，再重新開啟訂製。';
  $('#mode').textContent = '暫停訂製';
});
