// The browser returning from a payment page is never proof of settlement.
// Lookup codes travel only in a same-origin POST body, never links or logs.
const KEY = 'cat-shop-receipt-v1';
const $ = id => document.getElementById(id);
const modeNames = {production:'正式訂單',stage:'測試訂單 · 不收款、不製作'};
const stateNames = {
  awaiting_payment: ['等待付款確認','若你已付款，請勿重複付款。請稍後重新查詢原訂單。'],
  pending_confirm: ['付款已確認','已收到款項，正等待工作室確認接單。核對作品與規格後才會開始製作。'],
  making: ['製作中','工作室正在製作你的耳環。'],
  completed: ['製作完成','你的耳環已完成，正在準備出貨。'],
  shipped: ['已出貨','請留意取貨通知，依通知前往指定門市。'],
  picked_up: ['已取貨','謝謝你把這份手作帶回家。'],
};
const errors = {
  invalid_receipt:'查詢碼格式不正確，請完整貼上保存的查詢碼。',
  not_found:'尚未查到訂單。請核對查詢碼或登入原帳號後再試，請勿重複下單。',
  unauthorized:'請先登入下單時使用的帳號，再查詢會員訂單。',
  forbidden:'請確認你使用的是下單時的帳號或查詢碼。',
  shop_disabled:'查詢服務暫未開放。請保留查詢碼，稍後再試。',
  rate_limited:'查詢次數較多，請稍後再試，請勿重複付款。',
  unavailable:'暫時無法核對訂單。請保留查詢碼，稍後再查詢，請勿重複付款。',
};
const money = value => 'NT$' + value.toLocaleString('zh-TW');
const date = value => new Date(value).toLocaleString('zh-TW', {
  timeZone:'Asia/Taipei',dateStyle:'short',timeStyle:'short',hour12:false,
});
const node = (tag, value, cls) => {
  const el = document.createElement(tag);
  if (value !== undefined) el.textContent = value;
  if (cls) el.className = cls;
  return el;
};
const button = (label, action, cls) => {
  const el = node('button', label, cls);
  el.type = 'button';
  el.onclick = action;
  return el;
};
function rows(entries) {
  const list = node('dl');
  for (const [name,value] of entries) list.append(node('dt',name),node('dd',value));
  return list;
}
const validTrade = n => typeof n === 'string' && /^[A-Za-z0-9]{1,20}$/.test(n);
const validCode = code => /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.[a-z0-9_-]{43}$/i.test(code);
const codeOf = v => v.requestId + '.' + v.accessToken;
function receipt() {
  let v;
  try { v = JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; }
  if (v && validCode(codeOf(v)) && (v.tradeNo === '' || validTrade(v.tradeNo))) return v;
  return null;
}
function checkOrder(order, tradeNo, mode) {
  if (!validTrade(order?.tradeNo) || (tradeNo && order.tradeNo !== tradeNo) ||
      !Object.hasOwn(modeNames, order.mode) || (mode && mode !== order.mode) ||
      !Object.hasOwn(stateNames, order.status) || !Number.isFinite(Date.parse(order.createdAt)) ||
      !Number.isInteger(order.qty) || order.qty < 1 || order.qty > 5 ||
      ![order.total,order.unit,order.shipping].every(v => Number.isSafeInteger(v) && v >= 0) ||
      !order.total || order.unit * order.qty + order.shipping !== order.total ||
      !['Credit','ATM'].includes(order.payment) || !['clip','pin'].includes(order.hardware) ||
      !(order.spec === 'pair' && order.side === 'both' ||
        order.spec === 'single' && ['left','right'].includes(order.side)) ||
      (order.status === 'awaiting_payment' ? !!order.paidAt : !Number.isFinite(Date.parse(order.paidAt)))) {
    throw Error('unavailable');
  }
  return order;
}
function message(value, failure = false) {
  $('status').textContent = value;
  $('status').classList.toggle('error', failure);
}
let controller, forgetReceipt;
function setHelp(open) {
  $('help').setAttribute('aria-expanded', String(open));
  $('options').hidden = !open;
  if (!open) {
    $('restore').open = false;
    $('code').value = '';
  }
}
function reset() {
  controller?.abort();
  controller = null;
  forgetReceipt = null;
  $('forget').close();
  $('code').value = '';
  $('result').replaceChildren();
  $('restore').open = false;
  $('restore').hidden = false;
  $('recover').querySelector('button').classList.add('primary');
  $('options').hidden = false;
  $('help').setAttribute('aria-expanded','false');
  $('next').hidden = $('continue').hidden = $('refresh').hidden = true;
  $('continue').onclick = $('refresh').onclick = null;
  $('forgetHint').textContent = '';
  $('issue').hidden = $('login').hidden = $('home').hidden = false;
  $('current').hidden = !receipt();
  $('member').hidden = false;
  $('member').classList.remove('primary');
  $('member').textContent = '查看會員訂單';
  message('');
}
function hide() {
  reset();
  message('訂單資料已隱藏。請重新查詢。');
}
async function run(op, body, onSuccess) {
  if (controller || document.hidden || location.protocol !== 'https:' || window.parent !== window) return;
  reset();
  const pending = new AbortController();
  controller = pending;
  const controls = [...$('lookup').querySelectorAll('button')];
  controls.forEach(b => b.disabled = true);
  message('正在向工作室核對訂單…');
  try {
    const response = await fetch('/api/checkout?op=' + op, {
      method:'POST', credentials:'same-origin', cache:'no-store', redirect:'error',
      headers:{'Content-Type':'application/json'}, referrerPolicy:'no-referrer',
      signal:AbortSignal.any([pending.signal,AbortSignal.timeout(20000)]),body:JSON.stringify(body),
    });
    const value = await response.json();
    if (controller !== pending || document.hidden) return;
    if (!response.ok) throw Error(response.status === 401 ? 'unauthorized' : value?.error || 'unavailable');
    message('');
    onSuccess(value);
  } catch (error) {
    if (controller !== pending || document.hidden) return;
    $('result').replaceChildren();
    message(Object.hasOwn(errors,error.message) ? errors[error.message] : errors.unavailable, true);
    $('status').focus();
  } finally {
    if (controller === pending) controller = null;
    if (!controller) controls.forEach(b => b.disabled = false);
  }
}
function saveCode(v) {
  const group = node('details');
  group.append(node('summary','保存訪客查詢碼'),node('p',
    '關閉分頁前請妥善保存。任何取得查詢碼的人都可能看到訂單與付款資訊。請勿公開分享。','note'));
  const input = node('input');
  input.type = 'password';
  input.setAttribute('aria-label','訪客查詢碼');
  input.autocomplete = 'off';
  input.readOnly = true;
  const hint = node('p','','note');
  hint.setAttribute('role','status');
  const reveal = button('顯示查詢碼', () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    reveal.textContent = show ? '隱藏查詢碼' : '顯示查詢碼';
    if (show) input.select();
  });
  group.ontoggle = () => {
    input.type = 'password';
    input.value = group.open ? codeOf(v) : '';
    hint.textContent = '';
    reveal.textContent = '顯示查詢碼';
  };
  group.append(input, button('複製查詢碼',async () => {
    try {
      await navigator.clipboard.writeText(codeOf(v));
      hint.textContent = '已複製，請保存至私人位置。';
    } catch {
      hint.textContent = '此瀏覽器不支援複製，請顯示查詢碼後自行複製。';
    }
  }), reveal, hint);
  return group;
}
function validDeadline(value) {
  if (typeof value !== 'string' || !/^\d{4}([/-])\d{2}\1\d{2}$/.test(value)) return false;
  const ymd = value.replaceAll('/','-');
  const date = new Date(ymd + 'T00:00:00Z');
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0,10) === ymd;
}
function expired(ymd) {
  const today = new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Taipei',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
  return String(ymd).replaceAll('/','-') < today;
}
function showOrder(value, {v, tradeNo, mode, current}) {
  const o = checkOrder(value.order, tradeNo, mode);
  const pending = o.status === 'awaiting_payment';
  const stage = o.mode === 'stage';
  const atm = pending && o.payment === 'ATM' ? o.atm : null;
  const article = node('article',undefined,'receipt');
  const [heading,body] = stateNames[o.status];
  const dated = atm && validDeadline(atm.expires);
  const validAtm = dated && typeof atm.bank === 'string' && /^\d{3}$/.test(atm.bank)
    && typeof atm.account === 'string' && /^\d{1,16}$/.test(atm.account);
  const overdue = dated && expired(atm.expires);
  const title = node('h2', (stage ? '測試 · ' : '') + (overdue ? '轉帳期限已過' : validAtm ? '等待 ATM 轉帳' : heading));
  title.tabIndex = -1;
  article.append(node('b',modeNames[o.mode],'mode'), title);
  if (stage) article.append(node('p','僅供測試。請勿實際轉帳，工作室不會製作。'));
  else if (overdue) article.append(node('p','請勿再轉帳。若已在期限內付款，請保留交易紀錄並聯絡工作室核對。'));
  else article.append(node('p',validAtm ?
    '取號後仍需付款。若已轉帳，請勿重複付款，請稍後查詢。' : body));
  const spec = {left:'左耳單支',right:'右耳單支',both:'一副'}[o.side];
  article.append(rows([
    ['作品', o.catName || '我的貓咪'],
    ['訂單編號', o.tradeNo],
    ['下單時間', date(o.createdAt)],
    ['規格',spec + ' × ' + o.qty + ' · ' + (o.hardware === 'clip' ? '耳夾' : '耳針')],
    ['付款方式',o.payment === 'ATM' ? 'ATM 轉帳' : '信用卡'],
    ...(!pending ? [['付款確認時間',date(o.paidAt)]] : []),
    ['運費',o.shipping ? money(o.shipping) : '免運'],
    ['合計',money(o.total)],
  ]));
  if (validAtm && !stage && !overdue) {
    const bank = node('details');
    const data = node('div');
    article.append(node('p','繳款期限至 ' + atm.expires + '（台灣時間）','note'));
    bank.append(node('summary','查看 ATM 轉帳資料'), data,
      node('p','請先核對付款期限與金額。逾期請聯絡工作室，勿再次轉帳。','note'));
    bank.ontoggle = () => {
      data.replaceChildren();
      if (!bank.open || !bank.isConnected || document.hidden) return;
      if (expired(atm.expires)) {
        bank.replaceWith(node('p','轉帳期限已過，請勿轉帳。請重新查詢原訂單。'));
        return;
      }
      data.append(rows([['銀行代碼',atm.bank],['轉帳帳號',atm.account]]));
    };
    article.append(bank);
  }
  if (v && o.member === false) {
    article.append(node('p','關閉分頁前，請先保存訪客查詢碼，日後查單會用到。請勿傳送給他人。','note'), saveCode(v));
  }
  else if (pending && v && o.member === true) article.append(node('p','日後可登入下單時使用的帳號，在會員訂單查看進度。','note'));
  const saved = receipt();
  const same = current && saved && codeOf(saved) === codeOf(v) && saved.tradeNo === v.tradeNo;
  if (same && pending && !v.tradeNo && !atm) {
    const resume = node('a','尚未前往綠界？回到原訂單','resume');
    resume.href = './checkout.html';
    article.append(resume);
  }
  const refresh = () => v ? lookup(v,current) : memberOrder(o);
  $('recover').querySelector('button').classList.remove('primary');
  if (o.member === true || !v) {
    $('restore').hidden = true;
    $('login').hidden = true;
  }
  if (pending) {
    article.append(button('重新查詢付款與進度', refresh, 'primary'));
  } else {
    $('member').hidden = o.member === false;
    $('member').classList.add('primary');
    $('next').hidden = $('refresh').hidden = false;
    $('refresh').onclick = refresh;
    $('issue').hidden = true;
    $('home').hidden = !!same;
    setHelp(false);
    if (same) {
      $('continue').hidden = false;
      $('continue').onclick = () => {
        forgetReceipt = v;
        $('forgetHint').textContent = o.member === true
          ? '之後可登入原帳號，在會員訂單查看進度。'
          : '請先保存訪客查詢碼，日後需要用它查看訂單。';
        $('forget').showModal();
        $('cancel').focus();
      };
    }
  }
  $('current').hidden = !saved || same;
  $('result').append(article);
  title.focus({preventScroll:true});
  article.scrollIntoView({block:'start'});
}
function memberOrder(item) {
  return run('member-detail', {tradeNo:item.tradeNo}, value =>
    showOrder(value, {tradeNo:item.tradeNo,mode:item.mode}));
}
function memberList(before, mode) {
  return run('member-list', before ? {before} : {}, result => {
    if (!Object.hasOwn(modeNames,result?.mode) || (mode && mode !== result.mode) ||
        !Array.isArray(result.orders) || (result.nextBefore != null && !Number.isFinite(Date.parse(result.nextBefore))))
      throw Error('unavailable');
    const title = node('h2','會員訂單');
    title.tabIndex = -1;
    $('result').append(title,node('p',modeNames[result.mode]));
    for (const row of result.orders) {
      const o = checkOrder(row, row.tradeNo, result.mode);
      const item = button(undefined, () => memberOrder(o), 'member-order');
      item.append(node('strong',o.catName || '我的貓咪'),node('b',money(o.total)),
        node('span',stateNames[o.status][0] + ' · ' + date(o.createdAt)),node('span',o.tradeNo));
      $('result').append(item);
    }
    if (!result.orders.length) $('result').append(node('p','目前沒有其他訂單。'));
    if (result.nextBefore) $('result').append(button('較早的訂單',()=>memberList(result.nextBefore,result.mode)));
    $('restore').hidden = $('login').hidden = true;
    $('member').textContent = before ? '返回最新訂單' : '重新查詢會員訂單';
    title.focus();
  });
}
function lookup(v, current) {
  return run('status',{requestId:v.requestId, accessToken:v.accessToken}, value =>
    showOrder(value, {v, tradeNo:v.tradeNo, current}));
}
$('recover').onsubmit = e => {
  e.preventDefault();
  const code = $('code').value.trim();
  $('code').value = '';
  if (!validCode(code)) {
    message(errors.invalid_receipt,true);
    $('code').focus();
    return;
  }
  const [requestId,accessToken] = code.split('.');
  lookup({requestId,accessToken},false);
};
$('current').onclick = () => {
  const saved = receipt();
  if (saved) lookup(saved,true);
  else hide();
};
$('member').onclick = () => memberList();
$('help').onclick = () => setHelp($('options').hidden);
$('forget').oncancel = () => { forgetReceipt = null; };
$('forget').onclose = () => {
  // A tap in WebKit need not focus the opener before the dialog appears.
  if (!document.hidden && !$('continue').hidden) $('continue').focus();
};
$('cancel').onclick = () => {
  forgetReceipt = null;
  $('forget').close();
};
$('clear').onclick = () => {
  const saved = receipt();
  try {
    if (!saved || !forgetReceipt || codeOf(saved) !== codeOf(forgetReceipt) ||
        saved.tradeNo !== forgetReceipt.tradeNo) throw Error('changed');
    sessionStorage.removeItem(KEY);
    reset();
    location.replace('./');
  } catch {
    hide();
    message('無法清除或紀錄已變更，請重新查詢本次訂單。',true);
  }
};
window.addEventListener('pagehide',hide);
document.addEventListener('visibilitychange',() => { if (document.hidden) hide(); });
try { new BroadcastChannel('cat-account-auth-v1').onmessage = hide; } catch { /* unsupported */ }
reset();
if (location.protocol !== 'https:' || window.parent !== window) {
  message('請使用安全連線，在 CAT LAB 網站開啟訂單查詢。',true);
  $('lookup').hidden = true;
} else if (location.hash === '#member') memberList();
else if (receipt()) lookup(receipt(),true);
else message('登入會員查看訂單，或使用保存的訪客查詢碼。返回這裡不代表付款已完成。');
