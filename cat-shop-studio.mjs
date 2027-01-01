// Owner desk. Only the current authenticated Studio view can read order details.
// No customer data, identifiers or payment tokens are written to browser storage.
import {renderPayPreview} from './cat-pay-npr-preview.mjs';

const states = {
  awaiting_payment: '待付款',
  pending_confirm: '已付款，待確認',
  making: '製作中',
  completed: '已完成，待出貨',
  shipped: '已出貨',
  picked_up: '已取貨',
  cancelled: '已取消',
  refunded: '已退款',
};
const transitions = {
  pending_confirm: ['making', '確認接單並開始製作'],
  making: ['completed', '標記製作完成'],
  completed: ['shipped', '標記已出貨'],
  shipped: ['picked_up', '標記已取貨'],
};
const sideLabel = {both: '左右耳一副', left: '左耳單支', right: '右耳單支'};
const modeLabel = {stage: '綠界測試 · 不收款、不製作', production: '正式訂單'};
const errors = {
  shop_disabled: '訂單服務尚未開放。請確認工作室設定後重新整理。',
  unauthorized: '登入已失效，請重新登入工作室。',
  forbidden: '目前帳號無權讀取訂單。請使用管理者帳號登入。',
  mail_unavailable: '通知未確認送達。請重新讀取訂單並核對寄信紀錄。',
  not_paid: '尚未確認付款。請留意付款通知，暫勿製作。',
  release_disabled: '目前未開放變更製作狀態。請重新讀取訂單。',
  invalid_transition: '訂單狀態已變更。請重新讀取並核對後再操作。',
  payment_conflict: '交易資料與原訂單不符。請在綠界核對交易，先不要製作或寄出。',
  not_found: '找不到這筆訂單。請重新整理清單。',
};
const integer = n => Number.isSafeInteger(n) && n >= 0;
const date = value => new Date(value).toLocaleString('zh-TW', {
  timeZone: 'Asia/Taipei', dateStyle: 'short', timeStyle: 'short', hour12: false,
});
const money = value => 'NT$' + value.toLocaleString('zh-TW');
const text = (tag, value, cls) => {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (cls) node.className = cls;
  return node;
};
function button(label, action, cls) {
  const b = text('button', label, cls);
  b.type = 'button';
  b.onclick = action;
  return b;
}
function rows(entries) {
  const dl = text('dl');
  for (const [label, value] of entries) dl.append(text('dt', label), text('dd', value));
  return dl;
}
function checkOrder(o, mode, tradeNo) {
  if (!o || o.mode !== mode || !Object.hasOwn(modeLabel, mode) ||
      !/^[A-Za-z0-9]{1,20}$/.test(o.tradeNo || '') || o.tradeNo !== tradeNo ||
      !Object.hasOwn(states, o.status) || !integer(o.total) || !o.total ||
      !['Credit', 'ATM'].includes(o.payment) || !['clip', 'pin'].includes(o.hardware) ||
      !(o.spec === 'pair' && o.side === 'both' || o.spec === 'single' && ['left','right'].includes(o.side)) ||
      !integer(o.qty) || o.qty < 1 || o.qty > 5 || !integer(o.shipping) || !integer(o.unit) ||
      o.unit * o.qty + o.shipping !== o.total || !Number.isFinite(Date.parse(o.createdAt)) ||
      (o.status === 'awaiting_payment' && o.paidAt) ||
      ((Object.hasOwn(transitions,o.status) || o.status === 'picked_up') && !Number.isFinite(Date.parse(o.paidAt)))) {
    throw Error('unavailable');
  }
  return o;
}
function checkDetail(order) {
  const {design, render, customer} = order;
  if (design?.format !== 'MILUBANBAN-CAT-DESIGN-V4' || design.version !== 4 ||
      !design.left || !design.right || !design.geometry || !Array.isArray(design.palette) ||
      render?.renderer !== 'catlab-2d-v1' || !['natural','flat'].includes(render.pigment) ||
      typeof render.pearls !== 'boolean' || !customer?.store?.id || !customer.store.name ||
      !customer.store.address || !customer.name || !customer.phone || !customer.email) throw Error('unavailable');
}

function renderMaterials(parent, order, ear, state) {
  const palette = order.design.palette;
  const locked = order.materials?.[ear];
  const ids = new Set([...(state.cols || []), ...(state.drawing || []).filter(s => s.tool !== 'erase').map(s => s.color)]);
  const hasCodes = Array.isArray(locked) && locked.length && locked.every(p => p.code);
  const entries = hasCodes ? locked : palette.filter(p => ids.has(p.id));
  const group = text('details');
  const heading = sideLabel[ear].slice(0, 2) + (hasCodes ? ' · 顏料核對' : ' · 設計色參考');
  group.append(text('summary', heading));
  for (const p of entries) {
    const row = text('div', undefined, 'shop-color');
    const chip = text('span', undefined, 'chip');
    if (/^#[a-f0-9]{6}$/i.test(p.hex)) chip.style.backgroundColor = p.hex;
    row.append(chip, text('span', [p.name, hasCodes ? p.code : null, p.hex].filter(Boolean).join(' · ')));
    group.append(row);
  }
  group.append(text('p', hasCodes
    ? '顏料可能包含被遮蓋的筆畫，請比對原設計。'
    : '畫面顏色僅供比對，請另核實實體顏料與衍生花色。'));
  parent.append(group);
}

async function artOf(order, target, active) {
  const {design, render, side} = order;
  const ears = side === 'both' ? ['left','right'] : [side];
  const art = text('div', undefined, 'shop-art');
  const materials = text('div');
  for (const ear of ears) {
    const state = ear === 'right' && !design.same ? design.right : design.left;
    const label = ear === 'left' ? '左耳' : '右耳';
    const preview = await renderPayPreview(state, design.palette, design.geometry, render);
    if (!active()) return;
    const figure = text('figure'), image = text('img');
    image.alt = label + '設計';
    image.width = 168;
    image.height = 168;
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(preview.svg);
    await image.decode();
    if (!active()) return;
    figure.append(image, text('figcaption', label + (preview.mode === 'fallback' ? ' · 純色備用預覽' : '')));
    art.append(figure);
    renderMaterials(materials, order, ear, state);
  }
  if (active()) target.replaceChildren(art, materials);
}

export function mountShopStudio({host, getSession, ask, onUnauthorized}) {
  let lifecycle;
  function reset() {
    lifecycle?.abort();
    lifecycle = null;
    host.replaceChildren();
  }
  function open() {
    reset();
    const session = getSession();
    if (!session?.token || session.role !== 'owner' || session.view !== 'shop' ||
        location.protocol !== 'https:' || window.parent !== window) return;
    lifecycle = new AbortController();
    const {signal} = lifecycle;
    const active = () => {
      const current = getSession();
      return !signal.aborted && current.token === session.token && current.role === 'owner' &&
        current.epoch === session.epoch && current.view === 'shop' && !document.hidden;
    };
    const panel = text('div', undefined, 'shop-desk');
    const title = text('h2','訂單管理');
    const badge = text('b', undefined, 'pill');
    const toolbar = text('div', undefined, 'shop-toolbar');
    const reload = button('重新整理', () => run(() => list()), 'shop-refresh');
    const notice = text('p');
    notice.setAttribute('role','status');
    const inbox = text('div', undefined, 'shop-inbox');
    const more = button('載入更多訂單', () => run(() => list(before)));
    const detail = text('div', undefined, 'shop-detail');
    const listView = text('div');
    more.hidden = detail.hidden = true;
    toolbar.append(title, badge, reload);
    listView.append(inbox, more);
    panel.append(toolbar, notice, listView, detail);
    host.append(panel);

    let mode, before, busy = false, dialogOpen = false;
    async function call(action, body) {
      if (!active()) throw Error('unauthorized');
      const response = await fetch('/api/checkout?op=owner-' + action, {
        method: 'POST', credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
        headers: {'Content-Type':'application/json', Authorization:'Bearer ' + session.token},
        body: JSON.stringify(body), signal: AbortSignal.any([signal, AbortSignal.timeout(25000)]),
      });
      if (!active()) throw Error('unauthorized');
      if (response.status === 401) throw Error('unauthorized');
      const value = await response.json();
      if (response.status === 403 && value?.error !== 'release_disabled') throw Error('forbidden');
      if (!active()) throw Error('unauthorized');
      if (!response.ok) throw Error(value?.error || 'unavailable');
      return value;
    }
    function message(value, failure = false) {
      notice.classList.toggle('error', failure);
      notice.textContent = value;
    }
    async function run(task) {
      if (!active() || busy) return;
      busy = true;
      panel.setAttribute('aria-busy','true');
      const controls = panel.querySelectorAll('button:enabled');
      controls.forEach(b => b.disabled = true);
      detail.replaceChildren();
      message('正在核對訂單…');
      try {
        await task();
      } catch (error) {
        if (!active()) return;
        if (error.message === 'unauthorized' && onUnauthorized) { reset(); onUnauthorized(); return; }
        // A negative reconciliation is expected. Keep the existing page of
        // orders, but never retain the open recipient details or retry a query.
        if (error.message !== 'not_paid') {
          inbox.replaceChildren();
          badge.textContent = '';
          more.hidden = true;
        }
        listView.hidden = false;
        detail.hidden = true;
        const fallback = '操作結果尚未確認，請重新整理後核對訂單，避免重複送出。';
        message(Object.hasOwn(errors,error.message) ? errors[error.message] : fallback, true);
        notice.tabIndex = -1;
        notice.focus();
      } finally {
        busy = false;
        panel.removeAttribute('aria-busy');
        controls.forEach(b => b.disabled = false);
      }
    }
    function listButton(o) {
      const {tradeNo, status, createdAt, total, catName} = o;
      const row = button(undefined, () => run(() => readOrder('detail', tradeNo, row)), 'shop-order');
      row.append(text('b',catName || '未命名作品'), text('span',states[status],'pill'),
        text('strong',money(total)), text('small',tradeNo + ' · ' + date(createdAt)));
      return row;
    }
    async function list(cursor) {
      if (!cursor) {
        inbox.replaceChildren();
        badge.textContent = '';
        detail.hidden = more.hidden = true;
        listView.hidden = false;
      }
      const result = await call('list', cursor ? {before:cursor} : {});
      if (!active()) return;
      if (!Object.hasOwn(modeLabel,result?.mode) || (cursor && result.mode !== mode) ||
          !Array.isArray(result.orders) ||
          (result.nextBefore != null && !Number.isFinite(Date.parse(result.nextBefore)))) throw Error('unavailable');
      mode = result.mode;
      before = result.nextBefore;
      badge.textContent = modeLabel[mode];
      const rows = result.orders.map(o => listButton(checkOrder(o, mode, o.tradeNo)));
      inbox.append(...rows);
      more.hidden = !before;
      message(inbox.childElementCount ? '已載入 ' + inbox.childElementCount + ' 筆，點選訂單查看內容。' : '目前沒有訂單。');
      if (cursor && rows.length) rows[0].focus();
    }
    async function confirmAction(action, order, row, label, messageText, changes) {
      if (!active() || busy) return;
      dialogOpen = true;
      const confirmed = await ask(label + '？', order.tradeNo + ' · ' + money(order.total) + '。' + messageText, label);
      dialogOpen = false;
      if (confirmed && active() && row.isConnected) await run(() => readOrder(action, order.tradeNo, row, changes));
    }
    function actions(order, row, previewOk) {
      const tools = text('div', undefined, 'actions');
      const add = (action, label, explanation, changes) =>
        tools.append(button(label, () => confirmAction(action, order, row, label, explanation, changes)));
      if (order.status === 'awaiting_payment') {
        add('reconcile','向綠界查詢付款','將向綠界查詢一次交易狀態。查核相符才會更新收款紀錄。');
      }
      const next = transitions[order.status];
      if (mode === 'production' && order.paidAt) {
        if (order.canNotify === true && order.mailSent !== true)
          add('notify','重試通知','將重試寄送訂單通知。請確認尚未寄出。');
        if (next && order.canAdvance === true && previewOk) {
          const check = text('input');
          check.type = 'checkbox';
          const label = text('label');
          label.append(check, ' 已人工核對作品、規格、取貨門市與地址');
          const proceed = button(next[1], () => {
            if (check.checked) return confirmAction('advance', order, row, next[1],
              '確認後訂單將更新為「' + states[next[0]] + '」。',
              {from:order.status,to:next[0],storeConfirmed:true});
          }, 'primary');
          proceed.disabled = true;
          check.onchange = () => { proceed.disabled = !check.checked; };
          const advance = text('div', undefined, 'shop-advance');
          advance.append(label, proceed);
          tools.append(advance);
        }
      }
      return tools;
    }
    async function readOrder(action, tradeNo, row, changes = {}) {
      const result = await call(action, {tradeNo, ...changes});
      if (!active()) return;
      const order = checkOrder(result?.order, mode, tradeNo);
      checkDetail(order);
      const refreshed = listButton(order);
      row.replaceWith(refreshed);
      const back = button('‹ 返回訂單', () => {
        detail.replaceChildren();
        detail.hidden = true;
        listView.hidden = false;
        message('請選擇要查看的訂單。');
        refreshed.focus();
      });
      const heading = text('h3', order.catName || '未命名作品');
      heading.tabIndex = -1;
      const top = text('div', undefined, 'shop-toolbar');
      top.append(back, text('b', states[order.status], 'pill'));
      const art = text('div');
      const {customer, render} = order;
      const store = customer.store;
      const recipient = text('details');
      recipient.append(text('summary', '查看收件人與聯絡資料'));
      const contact = text('div');
      recipient.append(contact);
      recipient.ontoggle = () => {
        contact.replaceChildren();
        if (active() && recipient.open && recipient.isConnected)
          contact.append(rows([['收件人',customer.name],['手機',customer.phone],['信箱',customer.email]]));
      };
      const info = text('div');
      info.append(rows([
        ['單號',tradeNo],
        ['建立時間',date(order.createdAt)],
        ['規格',sideLabel[order.side] + ' × ' + order.qty + ' · ' + (order.hardware === 'clip' ? '耳夾' : '耳針')],
        ['外觀',(render.pearls ? '有珍珠' : '無珍珠') + ' · ' + (render.pigment === 'natural' ? '自然顏料' : '純色')],
        ['單價',money(order.unit)],
        ['運費',order.shipping ? money(order.shipping) : '免運'],
        ['合計',money(order.total) + ' · ' + (order.payment === 'Credit' ? '信用卡' : 'ATM 轉帳')],
        ['付款確認時間',order.paidAt ? date(order.paidAt) : '尚未確認'],
        ['綠界單號',order.providerTradeNo || '尚未取得'],
        ['7-ELEVEN',store.name + '（' + store.id + '）'],
        ['取貨地址',store.address || '待核對'],
        ['選店方式',store.source === 'map' ? '地圖選取' : store.source === 'manual' ? '手動輸入' : '未記錄'],
        ...(['shipped','picked_up'].includes(order.status) ? [] : [['門市核對','出貨前請人工複核']]),
        ['通知',order.mailSent ? '已寄出' : '尚未確認寄出'],
      ]),recipient);
      const grid = text('div',undefined,'shop-layout');
      grid.append(art, info);
      let previewOk = false;
      try {
        await artOf(order, art, active);
        previewOk = true;
      } catch {
        art.textContent = '預覽暫時無法顯示，請重新整理並核對原設計。';
      }
      if (!active()) return;
      detail.replaceChildren(top, heading, grid, actions(order,refreshed,previewOk));
      if (mode === 'production' && order.status === 'pending_confirm' && !order.canAdvance)
        detail.append(text('p','已收到訂單，尚未開放製作。'));
      listView.hidden = true;
      detail.hidden = false;
      message(action === 'reconcile' ? '已重新查詢，請核對付款狀態。' : '已讀取最新訂單。');
      heading.focus({preventScroll:true});
      panel.scrollIntoView({block:'start'});
    }
    function hide() {
      if (dialogOpen) document.getElementById('confirmNo')?.click();
      reset();
      host.append(button('重新讀取訂單', open));
    }
    window.addEventListener('cat-studio-logout', reset, {signal});
    window.addEventListener('pagehide', hide, {signal});
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) hide();
    }, {signal});
    if (active()) void run(() => list()); else hide();
  }
  return {open,reset};
}
