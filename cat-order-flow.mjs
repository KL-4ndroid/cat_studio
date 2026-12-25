// Simulated order flow (no payment, no formal DB).
// Pure logic + localStorage store shared by checkout-demo (creates a
// simulated order on 模擬付款成功/待付款) and studio (designer order
// desk: view, advance status, per-status email templates, simulated
// send log). Local/LAN dev only; wiring refuses formal hosts, so this
// can never create orders or "send" mail on the production site.
// Email here is SIMULATED: rendered and logged locally, never sent.
export const ORDER_STATUSES = [
  { id: 'awaiting_payment', label: '待付款確認' },
  { id: 'pending_confirm', label: '待確認' },
  { id: 'making', label: '製作中' },
  { id: 'completed', label: '製作完成' },
  { id: 'shipped', label: '已出貨' },
  { id: 'picked_up', label: '已取貨' },
  { id: 'cancelled', label: '已取消' },
];
export const STATUS_LABEL = Object.fromEntries(ORDER_STATUSES.map(s => [s.id, s.label]));
// Linear happy path + cancel from early states. No skipping, no going
// back: a designer mistake is fixed by a note, not by rewinding state.
export const NEXT_STATUS = {
  awaiting_payment: ['pending_confirm', 'cancelled'],
  pending_confirm: ['making', 'cancelled'],
  making: ['completed'],
  completed: ['shipped'],
  shipped: ['picked_up'],
  picked_up: [],
  cancelled: [],
};
export function canTransition(from, to) {
  return (NEXT_STATUS[from] ?? []).includes(to);
}

const T = (subject, body) => ({ enabled: true, subject, body });
export const DEFAULT_EMAIL_TEMPLATES = {
  awaiting_payment: T('【CAT LAB】已收到你的訂製，等待付款確認（{orderId}）',
    '{customerName} 你好，\n我們已收到「{catName}」的訂製（訂單 {orderId}，合計 {total}）。\n完成付款後我們會開始製作；ATM 取號不等於付款完成。'),
  pending_confirm: T('【CAT LAB】訂單已確認，準備製作「{catName}」（{orderId}）',
    '{customerName} 你好，\n你的訂單 {orderId} 已確認，合計 {total}。\n設計師確認規格後就會開始手工製作，約 3–7 天出貨。'),
  making: T('【CAT LAB】「{catName}」開始製作了（{orderId}）',
    '{customerName} 你好，\n「{catName}」已開始手工上色製作（訂單 {orderId}）。\n完成後會再通知你出貨。'),
  completed: T('【CAT LAB】「{catName}」製作完成（{orderId}）',
    '{customerName} 你好，\n「{catName}」製作完成了（訂單 {orderId}），正在包裝準備出貨。'),
  shipped: T('【CAT LAB】「{catName}」已出貨，請留意 7-ELEVEN 取貨通知（{orderId}）',
    '{customerName} 你好，\n「{catName}」已出貨（訂單 {orderId}），將送達你選擇的 7-ELEVEN 門市。\n收到取貨通知後請於期限內取貨。'),
  picked_up: T('【CAT LAB】謝謝你帶「{catName}」回家（{orderId}）',
    '{customerName} 你好，\n謝謝你完成取貨（訂單 {orderId}）。希望「{catName}」陪你度過很多日常。\n佩戴或保養有任何問題，歡迎私訊工作室。'),
  cancelled: T('【CAT LAB】訂單已取消（{orderId}）',
    '{customerName} 你好，\n訂單 {orderId}（「{catName}」）已取消，你的設計已保留。\n如需重新訂製，歡迎再回來。'),
};

export function validateTemplates(t) {
  if (!t || typeof t !== 'object') return { ok: false, error: 'templates_not_object' };
  for (const { id } of ORDER_STATUSES) {
    const x = t[id];
    if (!x || typeof x.enabled !== 'boolean'
      || typeof x.subject !== 'string' || !x.subject.trim() || x.subject.length > 120
      || typeof x.body !== 'string' || !x.body.trim() || x.body.length > 2000
      || /[<>]/.test(x.subject + x.body)) return { ok: false, error: 'template_invalid:' + id };
  }
  return { ok: true };
}
export function withTemplateDefaults(t) {
  const out = structuredClone(DEFAULT_EMAIL_TEMPLATES);
  if (t && typeof t === 'object') for (const { id } of ORDER_STATUSES) {
    const x = t[id];
    if (x && typeof x === 'object') out[id] = {
      enabled: x.enabled !== false,
      subject: typeof x.subject === 'string' && x.subject.trim() ? x.subject : out[id].subject,
      body: typeof x.body === 'string' && x.body.trim() ? x.body : out[id].body,
    };
  }
  return out;
}

export function renderTemplate(text, order) {
  const vars = {
    orderId: order.id, catName: order.catName || '你的貓咪',
    customerName: order.customer?.name || '顧客',
    status: STATUS_LABEL[order.status] || order.status,
    total: 'NT$' + Number(order.total || 0).toLocaleString('zh-TW'),
  };
  return String(text).replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m);
}

// Simulated send: render + log only. Returns null when template disabled.
export function simulateEmail(order, templates, at = new Date().toISOString()) {
  const tpl = withTemplateDefaults(templates)[order.status];
  if (!tpl?.enabled) return null;
  return {
    id: 'MAIL-' + order.id + '-' + order.status + '-' + order.history.length,
    orderId: order.id, status: order.status, to: order.customer?.email || '',
    subject: renderTemplate(tpl.subject, order),
    body: renderTemplate(tpl.body, order),
    at, simulated: true,
  };
}

let seq = 0;
export function createOrder(input, at = new Date().toISOString()) {
  const status = input.status === 'awaiting_payment' ? 'awaiting_payment' : 'pending_confirm';
  const order = {
    id: String(input.id || ('SIM-' + Date.now().toString(36).toUpperCase() + (++seq))),
    status, simulated: true, payment: input.payment || 'credit',
    catName: String(input.catName || '').slice(0, 40),
    designCode: String(input.designCode || '').slice(0, 80),
    spec: input.spec === 'single' ? 'single' : 'pair',
    wearing: input.wearing === 'pin' ? 'pin' : 'clip',
    quantity: Math.min(20, Math.max(1, Number(input.quantity) || 1)),
    total: Math.max(0, Math.round(Number(input.total) || 0)),
    customer: {
      name: String(input.customer?.name || '').slice(0, 40),
      phone: String(input.customer?.phone || '').slice(0, 20),
      email: String(input.customer?.email || '').slice(0, 120),
    },
    note: '', createdAt: at, updatedAt: at,
    history: [{ status, at, by: 'system', note: '模擬收單（未收款）' }],
  };
  return order;
}

export function transitionOrder(order, to, { by = 'designer', note = '', at = new Date().toISOString() } = {}) {
  if (!canTransition(order.status, to))
    throw Error('invalid_transition:' + order.status + '->' + to);
  const next = structuredClone(order);
  next.status = to; next.updatedAt = at;
  if (note) next.note = String(note).slice(0, 300);
  next.history.push({ status: to, at, by, note: String(note || '').slice(0, 300) });
  return next;
}

export function maskPhone(p) {
  const s = String(p || '');
  return s.length >= 7 ? s.slice(0, 4) + '***' + s.slice(-3) : (s ? '***' : '');
}

// ---- localStorage store (same origin: checkout creates, studio reads) ----
export const STORE_KEY = 'cat-sim-orders-v1';
export function emptyStore() { return { orders: [], templates: structuredClone(DEFAULT_EMAIL_TEMPLATES), mailLog: [] }; }
export function loadStore(storage) {
  try {
    const raw = storage.getItem(STORE_KEY);
    if (!raw) return emptyStore();
    const s = JSON.parse(raw);
    if (!Array.isArray(s.orders) || !Array.isArray(s.mailLog)) return emptyStore();
    s.templates = withTemplateDefaults(s.templates);
    return s;
  } catch { return emptyStore(); }
}
export function saveStore(storage, store) { storage.setItem(STORE_KEY, JSON.stringify(store)); }

// Add order + its first simulated email. Idempotent by order id so a
// double click on 模擬付款成功 cannot create two orders.
export function addOrderToStore(store, order) {
  if (store.orders.some(o => o.id === order.id)) return { store, added: false, mail: null };
  store.orders.unshift(order);
  const mail = simulateEmail(order, store.templates, order.createdAt);
  if (mail) store.mailLog.unshift(mail);
  return { store, added: true, mail };
}
export function advanceOrderInStore(store, orderId, to, opts = {}) {
  const i = store.orders.findIndex(o => o.id === orderId);
  if (i < 0) throw Error('order_not_found');
  const next = transitionOrder(store.orders[i], to, opts);
  store.orders[i] = next;
  const mail = simulateEmail(next, store.templates, next.updatedAt);
  if (mail) store.mailLog.unshift(mail);
  return { order: next, mail };
}
export function seedDemoOrder(store, at = new Date().toISOString()) {
  const order = createOrder({
    id: 'SIM-DEMO-' + at.slice(5, 10).replace('-', '') + '-' + (store.orders.length + 1),
    catName: '小福', designCode: 'MB-CAT-DEMO · 有珍珠', spec: 'pair',
    wearing: 'clip', quantity: 1, total: 880, payment: 'credit',
    customer: { name: '測試顧客', phone: '0900000000', email: 'customer@example.invalid' },
  }, at);
  addOrderToStore(store, order); return order;
}
