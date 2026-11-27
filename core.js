/* ============ LÕI: trạng thái, API, đăng nhập, danh sách, chi tiết ============ */
const S = {
  api: localStorage.getItem('pxn_api') || API_URL_DEFAULT,
  lang: localStorage.getItem('pxn_lang') || 'vi',
  token: sessionStorage.getItem('pxn_token') || '',
  me: null, cfg: null, rows: [], byId: {}, contacts: [],
  from: '', to: '', q: '', f: 'all', show: 80, layout: localStorage.getItem('pxn_layout') || 'row', view: 'tick', lastAct: Date.now()
};
const $ = (s, el) => (el || document).querySelector(s);
const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
const t = (k) => (I18N[S.lang] && I18N[S.lang][k]) || I18N.vi[k] || k;
const esc = (x) => String(x == null ? '' : x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ICON = {
  search: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#5B6573" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>',
  check: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12l5 5L20 6"/></svg>',
  cam: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
  pdf: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 3h9l4 4v14H6z"/><path d="M9 12h7M9 16h7"/></svg>',
  chart: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 20V10M12 20V4M19 20v-7"/></svg>',
  more: '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
  x: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  clip: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11l-8.5 8.5a5 5 0 01-7-7L14 4a3.5 3.5 0 015 5l-8.5 8.5a2 2 0 01-3-3L15 7"/></svg>',
  wa: '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 00-8.6 15.1L2 22l5-1.3A10 10 0 1012 2zm0 18a8 8 0 01-4.1-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8 8 0 1112 20zm4.4-6c-.2-.1-1.4-.7-1.6-.8s-.4-.1-.5.1-.6.8-.7.9-.3.2-.5.1a6.6 6.6 0 01-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.7-1.7c-.2-.4-.4-.4-.5-.4h-.5a1 1 0 00-.7.3 3 3 0 00-.9 2.2 5.2 5.2 0 001.1 2.7 11.8 11.8 0 004.5 4c1.7.7 2.3.8 3.2.6a2.7 2.7 0 001.8-1.3 2.2 2.2 0 00.2-1.3c-.1-.1-.3-.2-.5-.3z"/></svg>'
};

/* ---------- tiện ích ---------- */
const pad = (n) => String(n).padStart(2, '0');
const ymd = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const todayStr = () => ymd(new Date());
const dmy = (s) => s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '';
const daysSince = (s) => { if (!s) return 0; const a = new Date(s + 'T00:00:00'), b = new Date(todayStr() + 'T00:00:00'); return Math.max(0, Math.round((b - a) / 864e5)); };
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');
const loaded = {};
function loadScript(url) {
  if (!loaded[url]) loaded[url] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = url; s.onload = ok; s.onerror = () => { delete loaded[url]; no(new Error('Không tải được thư viện: ' + url)); }; document.head.appendChild(s); });
  return loaded[url];
}
function toast(msg, err) {
  const old = $('.toast'); if (old) old.remove();
  const d = document.createElement('div'); d.className = 'toast' + (err ? ' err' : ''); d.setAttribute('role', 'status');
  d.innerHTML = (err ? '' : '<span style="color:#6FD3A0">' + ICON.check + '</span>') + '<span>' + esc(msg) + '</span>';
  document.body.appendChild(d); setTimeout(() => d.remove(), err ? 5000 : 2600);
}
function modal(title, body, foot, opts) {
  closeModal();
  const bg = document.createElement('div'); bg.className = 'sheetBg'; bg.id = 'modal';
  bg.innerHTML = '<div class="sheet" role="dialog" aria-modal="true"><div class="sh"><div style="flex:1;min-width:0">' + title + '</div><button class="x" aria-label="' + t('close') + '" data-close>' + ICON.x + '</button></div><div class="sb">' + body + '</div>' + (foot ? '<div class="sf">' + foot + '</div>' : '') + '</div>';
  bg.addEventListener('click', e => { if (e.target === bg || e.target.closest('[data-close]')) { closeModal(); opts && opts.onClose && opts.onClose(); } });
  document.body.appendChild(bg);
  return bg;
}
function closeModal() { const m = $('#modal'); if (m) m.remove(); }
function ask(msg, okText) {
  return new Promise(res => {
    const m = modal('<b>' + t('confirm') + '</b>', '<div style="font-size:14px;line-height:1.5">' + msg + '</div>',
      '<button class="btn ghost" style="flex:1" data-no>' + t('cancel') + '</button><button class="btn" style="flex:1" data-yes>' + (okText || t('confirm')) + '</button>', { onClose: () => res(false) });
    $('[data-no]', m).onclick = () => { closeModal(); res(false); };
    $('[data-yes]', m).onclick = () => { closeModal(); res(true); };
  });
}
const canEdit = () => S.me && (S.me.role === 'ketoan' || S.me.role === 'admin');

/* ---------- API ---------- */
async function api(fn, ...args) {
  if (!S.api) throw new Error(t('apiMissing'));
  let r;
  try {
    r = await fetch(S.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn, token: S.token, args }) });
  } catch (e) { throw new Error('Mất kết nối mạng / Network error'); }
  const j = await r.json();
  if (!j.ok) {
    if (j.error === 'SESSION') { doLogout(true, t('idleOut')); throw new Error(t('idleOut')); }
    throw new Error(j.error || 'API');
  }
  return j.data;
}

/* ---------- tự đăng xuất khi không thao tác ---------- */
['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(ev => addEventListener(ev, () => { S.lastAct = Date.now(); }, { passive: true }));
setInterval(() => {
  if (!S.token || !S.me) return;
  const lim = ((S.cfg && S.cfg.IDLE_MIN) || 5) * 60000;
  if (Date.now() - S.lastAct > lim) doLogout(false, t('idleOut'));
}, 15000);

async function doLogout(silent, msg) {
  const tok = S.token;
  S.token = ''; S.me = null; sessionStorage.removeItem('pxn_token');
  if (window.CAM && CAM.active) CAM.close();
  closeModal();
  if (tok && !silent) { try { await fetch(S.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn: 'logout', token: tok, args: [] }) }); } catch (e) {} }
  renderLogin(msg);
}

/* ---------- đăng nhập / đăng ký ---------- */
function langBar() {
  return '<div class="lang">' + ['vi', 'en', 'ht'].map(l => '<button data-lang="' + l + '" class="' + (S.lang === l ? 'on' : '') + '">' + { vi: 'Tiếng Việt', en: 'English', ht: 'Kreyòl' }[l] + '</button>').join('') + '</div>';
}
function bindLang(el, rerender) {
  $$('[data-lang]', el).forEach(b => b.onclick = () => {
    S.lang = b.dataset.lang; localStorage.setItem('pxn_lang', S.lang); document.documentElement.lang = S.lang;
    if (S.token) api('setLang', S.lang).catch(() => {});
    rerender();
  });
}
function renderLogin(msg, mode) {
  mode = mode || 'login';
  const root = $('#root');
  const reg = mode === 'register';
  root.innerHTML = '<div class="login">' + langBar() +
    '<h1>' + t('appName') + '</h1><p>' + t('appSub') + '</p>' +
    (msg ? '<div class="box" style="background:#FFF8E8;border-color:#E0A93B;font-size:13px">' + esc(msg) + '</div>' : '') +
    (!S.api ? '<div class="box" style="font-size:13px">' + t('apiMissing') + '</div>' : '') +
    '<form id="lf">' +
    '<label class="lbl" for="lu">' + t('user') + '</label><input class="inp" id="lu" autocomplete="username" autocapitalize="none" required>' +
    (reg ? '<label class="lbl" for="ln">' + t('fullName') + '</label><input class="inp" id="ln" required>' +
      '<label class="lbl" for="lph">' + t('phone') + '</label><input class="inp" id="lph" inputmode="tel">' : '') +
    '<label class="lbl" for="lp">' + t('pass') + '</label><input class="inp" id="lp" type="password" autocomplete="' + (reg ? 'new-password' : 'current-password') + '" required>' +
    (reg ? '<label class="lbl" for="lp2">' + t('pass2') + '</label><input class="inp" id="lp2" type="password" autocomplete="new-password" required>' : '') +
    '<button class="btn full" type="submit">' + (reg ? t('register') : t('login')) + '</button></form>' +
    '<p style="margin-top:16px;text-align:center"><a href="#" id="sw">' + (reg ? t('haveAcc') : t('noAcc')) + '</a></p>' +
    '<details style="margin-top:20px;font-size:13px"><summary style="color:var(--mut)">' + t('apiUrl') + '</summary>' +
    '<input class="inp" id="lapi" style="margin-top:8px" value="' + esc(S.api) + '" placeholder="https://script.google.com/macros/s/…/exec"></details></div>';
  bindLang(root, () => renderLogin(msg, mode));
  $('#sw').onclick = (e) => { e.preventDefault(); renderLogin('', reg ? 'login' : 'register'); };
  $('#lapi').onchange = (e) => { S.api = e.target.value.trim(); localStorage.setItem('pxn_api', S.api); };
  $('#lf').onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('#lf button'); btn.disabled = true;
    S.api = $('#lapi').value.trim(); localStorage.setItem('pxn_api', S.api);
    try {
      if (reg) {
        if ($('#lp').value !== $('#lp2').value) throw new Error(t('pass2') + ' ≠');
        await api('register', $('#lu').value, $('#ln').value, $('#lp').value, $('#lph').value, S.lang);
        renderLogin(t('regDone'), 'login');
      } else {
        const s = await api('login', $('#lu').value, $('#lp').value);
        S.token = s.token; sessionStorage.setItem('pxn_token', s.token);
        S.me = s; S.lastAct = Date.now();
        if (s.lang && !localStorage.getItem('pxn_lang')) S.lang = s.lang;
        await boot();
        if (s.mustChange) changePassDlg(t('mustChange'));
      }
    } catch (err) { toast(err.message, 1); btn.disabled = false; }
  };
}
function changePassDlg(msg) {
  const m = modal('<b>' + t('changePass') + '</b>', (msg ? '<div class="box" style="background:#FFF8E8;font-size:13px">' + esc(msg) + '</div>' : '') +
    '<label class="lbl" for="op">' + t('oldPass') + '</label><input class="inp" id="op" type="password" autocomplete="current-password" style="margin-bottom:10px">' +
    '<label class="lbl" for="np">' + t('newPass') + '</label><input class="inp" id="np" type="password" autocomplete="new-password">',
    '<button class="btn full" id="cpOk">' + t('save') + '</button>');
  $('#cpOk', m).onclick = async () => {
    try { await api('changePass', $('#op').value, $('#np').value); closeModal(); toast(t('saved')); } catch (e) { toast(e.message, 1); }
  };
}

/* ---------- khởi động sau đăng nhập ---------- */
async function boot() {
  const root = $('#root');
  root.innerHTML = '<div class="login"><p>' + t('loading') + '</p></div>';
  try {
    if (!S.me) S.me = await api('me');
    S.cfg = await api('config');
    if (!S.from) { const d = new Date(); S.from = ymd(new Date(d.getFullYear(), d.getMonth() - 1, 1)); S.to = todayStr(); }
    shell();
    await Promise.all([loadRows(), api('contacts').then(c => S.contacts = c).catch(() => {})]);
  } catch (e) { if (S.token) renderLogin(e.message); }
}
function navItems() {
  return [['tick', ICON.check, t('navTick')], ['cam', ICON.cam, t('navCam')], ['pdf', ICON.pdf, t('navPdf')], ['rep', ICON.chart, t('navRep')], ['more', ICON.more, t('navMore')]];
}
function shell() {
  document.documentElement.lang = S.lang;
  $('#root').innerHTML = '<div class="app"><nav class="side" aria-label="menu"><div class="brand">' + t('appName') + '</div>' +
    navItems().map(n => '<button data-nav="' + n[0] + '">' + n[1] + n[2] + '</button>').join('') + '</nav>' +
    '<div class="main"><header class="top"><div class="row"><div><h1>' + t('appName') + '</h1><div class="sub"><span class="dot"></span>' + t('autosave') + '</div></div>' +
    '<button class="pill" id="who">' + esc(S.me.ten || S.me.user) + '</button></div><div class="stats" id="stats"></div></header>' +
    '<main class="view" id="view"></main></div></div>' +
    '<nav class="nav" aria-label="menu">' + navItems().map(n => '<button data-nav="' + n[0] + '">' + n[1] + n[2] + '</button>').join('') + '</nav>';
  $$('[data-nav]').forEach(b => b.onclick = () => go(b.dataset.nav));
  $('#who').onclick = () => go('more');
  go(S.view === 'cam' ? 'tick' : S.view);
}
function go(v) {
  if (v === 'cam') { CAM.open({}); return; }
  S.view = v;
  $$('[data-nav]').forEach(b => b.classList.toggle('on', b.dataset.nav === v));
  const view = $('#view'); view.scrollTop = 0; window.scrollTo(0, 0);
  if (v === 'tick') renderTick();
  else if (v === 'pdf') PDFV.render(view);
  else if (v === 'rep') REP.render(view);
  else if (v === 'more') MORE.render(view);
}

/* ---------- dữ liệu phiếu ---------- */
async function loadRows() {
  const st = $('#stats'); if (st) st.style.opacity = .5;
  try {
    const d = await api('list', S.from, S.to);
    S.rows = d.rows.map(r => { const o = {}; d.cols.forEach((c, i) => o[c] = r[i]); return calc(o); });
    S.byId = {}; S.rows.forEach(r => S.byId[r.id] = r);
    S.rows.sort((a, b) => (b.ngay || '').localeCompare(a.ngay || '') || b.id.localeCompare(a.id));
  } catch (e) { toast(e.message, 1); }
  if (st) st.style.opacity = 1;
  refresh();
}
function calc(o) {
  const c = S.cfg || { HAN_TK: 2, HAN_NN: 6 };
  o.need = o.canNN === '1';
  o.days = daysSince(o.ngay);
  o.lateTK = !o.tk && o.days > c.HAN_TK;
  o.lateNN = o.need && !!o.tk && !o.nn && o.days > c.HAN_NN;
  o.nnMissingLate = o.need && !o.nn && o.days > c.HAN_NN;
  o.done = !!o.tk && (!o.need || !!o.nn);
  o.st = o.done ? 'du' : (!o.tk ? (o.lateTK ? 'quaTK' : 'thieuTK') : (o.lateNN ? 'quaNN' : 'cho'));
  o.late = o.lateTK || o.nnMissingLate;
  o._s = norm([o.id, o.khoXuat, o.khoNhan, o.nguoiNhan, o.nguoiTao, o.tkTen, o.nnTen, o.dc].join(' '));
  return o;
}
function refresh() {
  renderStats();
  if (S.view === 'tick') renderList();
  else if (S.view === 'rep') REP.render($('#view'));
}
function renderStats() {
  const el = $('#stats'); if (!el) return;
  const r = S.rows, du = r.filter(x => x.done).length, cho = r.filter(x => x.st === 'cho' || x.st === 'quaNN').length,
    thieu = r.filter(x => !x.tk).length, late = r.filter(x => x.late).length;
  el.innerHTML = [[r.length, t('total'), '#fff'], [du, t('stDu'), '#6FD3A0'], [cho, t('stCho'), '#F2C46B'], [thieu, t('stThieuTK'), '#FF9C7A']]
    .map(x => '<div class="stat"><b style="color:' + x[2] + '">' + x[0] + '</b><span>' + x[1] + '</span></div>').join('') +
    (late ? '' : '');
}

/* ---------- màn Tìm & tích ---------- */
function renderTick() {
  const v = $('#view');
  v.innerHTML = '<div class="search"><label for="q" class="hide">' + t('search') + '</label>' + ICON.search +
    '<input class="inp" id="q" type="search" placeholder="' + esc(t('search')) + '" value="' + esc(S.q) + '" autocomplete="off"></div>' +
    '<div class="dates"><div><label class="lbl" for="df">' + t('from') + '</label><input class="inp" type="date" id="df" value="' + S.from + '"></div>' +
    '<div><label class="lbl" for="dt">' + t('to') + '</label><input class="inp" type="date" id="dt" value="' + S.to + '"></div></div>' +
    '<div class="chips" id="dchips">' + [['today', t('today')], ['d7', t('d7')], ['thisM', t('thisM')], ['lastM', t('lastM')]].map(c => '<button class="chip" data-d="' + c[0] + '">' + c[1] + '</button>').join('') + '</div>' +
    '<div class="chips" id="fchips">' + [['all', t('all')], ['X', t('X')], ['N', t('N')], ['B', t('B')], ['missing', t('missing')], ['late', t('late')], ['done', t('done')]].map(c => '<button class="chip' + (S.f === c[0] ? ' on' : '') + '" data-f="' + c[0] + '">' + c[1] + '</button>').join('') + '</div>' +
    '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin:8px 0"><div><div class="count" id="cnt" style="margin:0"></div><div class="legend">' + t('legend') + '</div></div>' +
    '<div class="tabs" style="margin:0;flex:none;width:auto"><button data-lay="row" class="' + (S.layout === 'row' ? 'on' : '') + '">' + t('layoutRow') + '</button><button data-lay="card" class="' + (S.layout === 'card' ? 'on' : '') + '">' + t('layoutCard') + '</button></div></div>' +
    '<div id="list"></div>';
  let tm;
  $('#q').oninput = (e) => { clearTimeout(tm); tm = setTimeout(() => { S.q = e.target.value; S.show = 80; renderList(); }, 120); };
  $('#q').onkeydown = (e) => { if (e.key === 'Enter') e.target.blur(); };
  const setRange = () => { S.from = $('#df').value; S.to = $('#dt').value; S.show = 80; loadRows(); };
  $('#df').onchange = setRange; $('#dt').onchange = setRange;
  $$('[data-d]').forEach(b => b.onclick = () => {
    const d = new Date(), k = b.dataset.d;
    if (k === 'today') { $('#df').value = $('#dt').value = todayStr(); }
    if (k === 'd7') { $('#df').value = ymd(new Date(d - 6 * 864e5)); $('#dt').value = todayStr(); }
    if (k === 'thisM') { $('#df').value = ymd(new Date(d.getFullYear(), d.getMonth(), 1)); $('#dt').value = todayStr(); }
    if (k === 'lastM') { $('#df').value = ymd(new Date(d.getFullYear(), d.getMonth() - 1, 1)); $('#dt').value = ymd(new Date(d.getFullYear(), d.getMonth(), 0)); }
    setRange();
  });
  $$('[data-lay]').forEach(b => b.onclick = () => { S.layout = b.dataset.lay; localStorage.setItem('pxn_layout', S.layout); $$('[data-lay]').forEach(x => x.classList.toggle('on', x === b)); renderList(); });
  $$('[data-f]').forEach(b => b.onclick = () => { S.f = b.dataset.f; S.show = 80; $$('[data-f]').forEach(x => x.classList.toggle('on', x === b)); renderList(); });
  renderList();
}
function filtered() {
  const q = norm(S.q).trim();
  return S.rows.filter(r => {
    if (S.f === 'X' || S.f === 'N' || S.f === 'B') { if (r.loai !== S.f) return false; }
    else if (S.f === 'missing') { if (r.done) return false; }
    else if (S.f === 'late') { if (!r.late) return false; }
    else if (S.f === 'done') { if (!r.done) return false; }
    if (!q) return true;
    if (/^\d+$/.test(q)) return r.id.replace(/\D/g, '').endsWith(q) || r._s.includes(q);
    return q.split(/\s+/).every(w => r._s.includes(w));
  });
}
function statusHtml(r) {
  const m = { du: ['sDu', t('stDu')], thieuTK: ['sLate', t('stThieuTK')], quaTK: ['sLate', t('stQuaTK') + ' · ' + r.days + ' ' + t('days')],
    cho: ['sCho', t('stCho') + ' · ' + r.days + ' ' + t('days')], quaNN: ['sLate', t('stQuaNN') + ' · ' + r.days + ' ' + t('days')] }[r.st];
  return '<div class="st ' + m[0] + '"><span class="dot"></span>' + esc(m[1]) + '</div>';
}
function tbHtml(r, which) {
  if (which === 'nn' && !r.need) return '<button class="tb na" disabled><b>' + t('nnSlip') + '</b><small>' + t('notNeed') + '</small></button>';
  const on = !!r[which];
  return '<button class="tb' + (on ? ' on' : '') + '" data-tick="' + which + '" data-id="' + esc(r.id) + '"' + (canEdit() ? '' : ' disabled') + '><b>' + (on ? '✓ ' : '○ ') + (which === 'tk' ? t('tkSlip') : t('nnSlip')) + '</b><small>' +
    (on ? t('has') + ' ' + dmy(r[which]).slice(0, 5) + ' · ' + esc(r[which + 'By']) : t('notYet')) + '</small></button>';
}
function cardHtml(r) {
  const to = r.loai === 'X' ? (r.nguoiNhan || r.khoNhan) : (r.loai === 'B' ? r.nnTen || r.khoNhan : r.khoNhan);
  const from = r.loai === 'N' ? (r.khoXuat || r.nguoiTao) : (r.khoXuat || r.tkTen);
  return '<div class="card" data-card="' + esc(r.id) + '"><div class="h"><div style="display:flex;gap:8px;align-items:center;min-width:0"><span class="id">' + esc(r.id) + '</span><span class="badge b' + r.loai + '">' + t(r.loai) + '</span></div>' +
    '<a href="#" data-open="' + esc(r.id) + '" style="font-size:13px;font-weight:600;text-decoration:none;white-space:nowrap">' + t('detail') + '</a></div>' +
    '<div class="meta">' + esc(from) + ' → ' + esc(to) + ' · ' + dmy(r.ngay) + '</div>' + statusHtml(r) +
    '<div class="tg">' + tbHtml(r, 'tk') + tbHtml(r, 'nn') + '</div></div>';
}
const ST_COLOR = { du: 'var(--green)', cho: '#E0A93B', thieuTK: 'var(--red)', quaTK: 'var(--red)', quaNN: 'var(--red)' };
function miniHtml(r, which) {
  if (which === 'nn' && !r.need) return '<button class="mini na" disabled aria-label="' + esc(t('nnSlip') + ': ' + t('notNeed')) + '"><b>–</b><small>' + t('nnShort') + '</small></button>';
  const on = !!r[which], lb = which === 'tk' ? t('tkSlip') : t('nnSlip');
  return '<button class="mini' + (on ? ' on' : '') + '" data-tick="' + which + '" data-id="' + esc(r.id) + '"' + (canEdit() ? '' : ' disabled') +
    ' aria-label="' + esc(lb + ': ' + (on ? t('has') : t('notYet'))) + '" title="' + esc(lb + (on ? ' · ' + dmy(r[which]) + ' · ' + r[which + 'By'] : '')) + '"><b>' + (on ? '✓' : '○') + '</b><small>' + (which === 'tk' ? t('tkShort') : t('nnShort')) + '</small></button>';
}
function rowHtml(r) {
  const to = r.loai === 'X' ? (r.nguoiNhan || r.khoNhan) : (r.loai === 'B' ? r.nnTen || r.khoNhan : r.khoNhan);
  const late = r.late ? ' · ' + r.days + 'd' : '';
  return '<div class="rowl" data-card="' + esc(r.id) + '"><button class="info" data-open="' + esc(r.id) + '" aria-label="' + esc(t('detail') + ' ' + r.id) + '">' +
    '<span class="sd" style="background:' + ST_COLOR[r.st] + '"></span><span class="id">' + esc(r.id) + '</span><span class="badge b' + r.loai + '">' + t(r.loai) + '</span>' +
    '<span class="m">' + dmy(r.ngay).slice(0, 5) + late + ' · ' + esc(to) + '</span></button>' + miniHtml(r, 'tk') + miniHtml(r, 'nn') + '</div>';
}
function itemHtml(r) { return S.layout === 'row' ? rowHtml(r) : cardHtml(r); }
function renderList() {
  const el = $('#list'); if (!el) return;
  el.className = S.layout === 'row' ? 'rows' : 'list';
  const list = filtered();
  $('#cnt').textContent = list.length + ' ' + t('nPhieu') + (S.q ? ' · "' + S.q + '"' : '');
  el.innerHTML = list.length ? list.slice(0, S.show).map(itemHtml).join('') : '<div class="box" style="text-align:center;color:var(--mut);font-size:14px;grid-column:1/-1">' + t('noData') + '</div>';
  if (list.length > S.show) el.insertAdjacentHTML('beforeend', '<button class="btn ghost more" id="more" style="grid-column:1/-1;margin:10px auto">' + t('showMore') + ' (' + (list.length - S.show) + ')</button>');
  const mb = $('#more'); if (mb) mb.onclick = () => { S.show += 100; renderList(); };
  bindCards(el);
}
function bindCards(el) {
  $$('[data-tick]', el).forEach(b => b.onclick = () => toggleTick(b.dataset.id, b.dataset.tick));
  $$('[data-open]', el).forEach(a => a.onclick = (e) => { e.preventDefault(); openDetail(a.dataset.open); });
}

function updateRow(o) {
  const r = S.byId[o.id];
  if (r) { Object.assign(r, o); calc(r); }
  renderStats();
  const card = document.querySelector('[data-card="' + CSS.escape(o.id) + '"]');
  if (card && r) { card.outerHTML = itemHtml(r); bindCards($('[data-card="' + CSS.escape(o.id) + '"]').parentElement); }
}
async function toggleTick(id, which, meta) {
  if (!canEdit()) return toast(t('noPerm'), 1);
  const r = S.byId[id]; if (!r) return;
  const val = !r[which];
  if (!val && !(await ask(t('unTickQ') + ' <b>' + esc(which === 'tk' ? t('tkSlip') : t('nnSlip')) + '</b> – ' + esc(id) + '?', t('unTickQ')))) return;
  const prev = { [which]: r[which], [which + 'By']: r[which + 'By'] };
  updateRow({ id, [which]: val ? todayStr() : '', [which + 'By']: val ? S.me.user : '' });
  try {
    const o = await api('tick', id, which, val, meta || null);
    updateRow(o);
    toast(t('saved') + ' · ' + id);
    return o;
  } catch (e) { updateRow(Object.assign({ id }, prev)); toast(e.message, 1); }
}

/* ---------- chi tiết phiếu ---------- */
function contactFor(cn, role) {
  const c = S.contacts.filter(x => x.chiNhanh === cn && (!role || x.vaiTro === role));
  return c.find(x => x.chinh) || c[0] || null;
}
function responsible(r, which) {
  if (which === 'tk') {
    if (r.tkPhone) return { ten: r.tkTen, phone: r.tkPhone, lang: 'ht' };
    return contactFor(r.cnTK || 'HQ', 'ThuKho') || contactFor('HQ', 'ThuKho');
  }
  if (r.nnPhone) return { ten: r.nnTen, phone: r.nnPhone, lang: 'ht' };
  return (r.cnNN && contactFor(r.cnNN, 'ThuKho')) || contactFor(r.cnTK || 'HQ', 'ThuKho') || contactFor('HQ', 'ThuKho');
}
async function openDetail(id) {
  const m = modal('<b style="font-size:16px">' + esc(id) + '</b>', '<p>' + t('loading') + '</p>');
  let d;
  try { d = await api('get', id); } catch (e) { $('.sb', m).innerHTML = '<p>' + esc(e.message) + '</p>'; return; }
  const r = Object.assign(S.byId[id] || {}, d); calc(r); S.byId[id] = r;
  const hang = d.hang || [];
  let chk = {}; try { chk = JSON.parse(r.chk || '{}'); } catch (e) {}
  const files = (w) => { let f = []; try { f = JSON.parse(r[w + 'File'] || '[]'); } catch (e) {} return f; };
  const sec = (w) => {
    if (w === 'nn' && !r.need) return '';
    const on = !!r[w], f = files(w), p = responsible(r, w);
    return '<div class="sec2' + (on ? ' on' : '') + '"><div class="t"><span style="color:' + (on ? 'var(--greenD)' : 'inherit') + '">' + (on ? '✓ ' : '○ ') + (w === 'tk' ? t('tkSlip') : t('nnSlip')) + '</span>' +
      '<span style="font-size:12px;font-weight:600;color:var(--mut)">' + (on ? dmy(r[w]) + ' · ' + esc(r[w + 'By']) : r.days + ' ' + t('days')) + '</span></div>' +
      (f.length ? '<div class="files">' + f.map(x => '<a href="' + esc(x.u) + '" target="_blank" rel="noopener">📄 ' + esc(x.n) + '</a>').join('') + '</div>' : '') +
      '<label class="ck"><input type="checkbox" data-chk="' + w + '_ky"' + (chk[w + '_ky'] ? ' checked' : '') + '> ' + t('signOk') + '</label>' +
      '<label class="ck"><input type="checkbox" data-chk="' + w + '_sl"' + (chk[w + '_sl'] ? ' checked' : '') + '> ' + t('qtyOk') + '</label>' +
      (canEdit() ? '<div class="grid2" style="margin-top:8px"><button class="btn ghost" data-cam="' + w + '">' + ICON.cam + t('camera') + '</button><button class="btn ghost" data-att="' + w + '">' + ICON.clip + t('attach') + '</button></div>' +
        '<button class="btn ' + (on ? 'ghost' : 'green') + ' full" style="margin-top:8px" data-tk2="' + w + '">' + (on ? t('unTickQ') : '✓ ' + (w === 'tk' ? t('tkSlip') : t('nnSlip'))) + '</button>' : '') +
      (!on && p ? '<div style="font-size:12px;color:var(--mut);margin-top:8px">' + t('contact') + ': <b>' + esc(p.ten) + '</b>' + (p.phone ? ' · <a href="' + waLink(p.phone, waText([r], w, S.lang, p.ten)) + '" target="_blank" rel="noopener">' + t('remind') + '</a>' : '') + '</div>' : '') +
      '</div>';
  };
  $('.sh div', m).innerHTML = '<div style="display:flex;gap:8px;align-items:center"><b style="font-size:16px;word-break:break-all">' + esc(id) + '</b><span class="badge b' + r.loai + '">' + t(r.loai) + '</span></div><div style="font-size:12px;color:var(--mut)">' + dmy(r.ngay) + '</div>';
  $('.sb', m).innerHTML = statusHtml(r) + '<div style="height:10px"></div>' +
    '<div class="box"><div class="kv">' +
    [['khoXuat', r.khoXuat], ['khoNhan', r.khoNhan], ['nguoiNhan', r.nguoiNhan || r.nnTen], ['nguoiTao', r.nguoiTao], ['lyDo', r.lyDo], ['dc', r.dc]]
      .filter(x => x[1]).map(x => '<span>' + t(x[0]) + '</span><span>' + esc(x[1]) + '</span>').join('') + '</div></div>' +
    '<div class="box"><h3>' + t('goods') + ' (' + hang.length + ')</h3><div class="items">' +
    hang.slice(0, 80).map(h => '<div><span>' + esc(h[1]) + '<small>' + esc(h[0]) + (h[4] ? ' · SN ' + esc(String(h[4]).slice(0, 60)) : '') + '</small></span><b style="white-space:nowrap">' + esc(h[3]) + ' ' + esc(String(h[2]).split('|').pop()) + '</b></div>').join('') + '</div></div>' +
    sec('tk') + sec('nn') +
    '<div class="box"><label class="lbl" for="dnote">' + t('note') + '</label><textarea class="inp" id="dnote" style="height:64px;padding:8px">' + esc(r.ghiChu) + '</textarea>' +
    '<label class="lbl" for="dpos" style="margin-top:8px">' + t('place') + '</label><input class="inp" id="dpos" value="' + esc(r.viTri) + '"></div>';
  $('.sheet', m).insertAdjacentHTML('beforeend', canEdit() ? '<div class="sf"><button class="btn full" id="dsave">' + t('save') + '</button></div>' : '');
  $$('[data-tk2]', m).forEach(b => b.onclick = async () => { await toggleTick(id, b.dataset.tk2, chkMeta(m, b.dataset.tk2)); openDetail(id); });
  $$('[data-cam]', m).forEach(b => b.onclick = () => { closeModal(); CAM.open({ id, which: b.dataset.cam }); });
  $$('[data-att]', m).forEach(b => b.onclick = () => ATT.pick(id, b.dataset.att));
  const sv = $('#dsave', m);
  if (sv) sv.onclick = async () => {
    sv.disabled = true;
    try {
      const meta = Object.assign(chkMeta(m, 'tk'), { ghiChu: $('#dnote').value, viTri: $('#dpos').value, which: 'tk' });
      let o = await api('saveNote', id, meta);
      if (r.need) o = await api('saveNote', id, Object.assign(chkMeta(m, 'nn'), { which: 'nn' }));
      updateRow(o); toast(t('saved')); closeModal();
    } catch (e) { toast(e.message, 1); sv.disabled = false; }
  };
}
function chkMeta(m, w) {
  const g = (k) => { const el = $('[data-chk="' + w + '_' + k + '"]', m); return el ? el.checked : null; };
  return { ky: g('ky'), sl: g('sl') };
}

/* ---------- WhatsApp ---------- */
function waPhone(p) {
  let d = String(p || '').replace(/\D/g, '');
  if (d.length === 8) d = '509' + d;
  return d;
}
function waLink(phone, text) { return 'https://wa.me/' + waPhone(phone) + '?text=' + encodeURIComponent(text); }
function waText(rows, which, lang, ten) {
  const L = I18N[lang] || I18N.vi;
  const head = L.waGreet + ' ' + (ten || '') + ',\n' + (which === 'tk' ? L.waBodyTK : L.waBodyNN).replace('{n}', rows.length);
  const lines = rows.slice(0, 40).map(r => '- ' + r.id + ' (' + dmy(r.ngay) + (r.days ? ', ' + L.waLate + ' ' + r.days + ' ' + L.days : '') + ')');
  return head + '\n' + lines.join('\n') + (rows.length > 40 ? '\n…+' + (rows.length - 40) : '') + '\n' + L.waEnd;
}

/* ---------- khởi chạy ---------- */
addEventListener('DOMContentLoaded', () => {
  document.documentElement.lang = S.lang;
  if (S.token) boot(); else renderLogin();
});
