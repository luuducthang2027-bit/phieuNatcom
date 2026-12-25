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
const LOGO = '<svg class="logo" xmlns="http://www.w3.org/2000/svg" viewBox="0 -8 1510 320" role="img" aria-label="Natcom"><path fill="currentColor" fill-rule="evenodd" d="M1153 88 1151 91 1150 106 1149 132 1149 168 1148 215 1148 251 1149 276 1149 290 1150 294 1151 296 1152 298 1152 300 1154 300 1157 301 1162 302 1169 302 1178 302 1186 302 1191 301 1195 300 1196 298 1198 286 1199 263 1199 229 1200 184 1200 150 1201 127 1203 115 1204 113 1207 112 1210 111 1214 111 1219 110 1225 110 1232 111 1240 112 1249 112 1257 114 1263 115 1268 117 1271 120 1274 122 1277 125 1280 129 1284 132 1286 136 1288 140 1290 144 1290 148 1291 153 1292 158 1293 164 1293 171 1294 183 1294 200 1294 223 1293 251 1294 273 1294 288 1295 296 1297 299 1300 300 1305 302 1312 302 1320 303 1327 303 1332 303 1335 303 1337 302 1338 302 1340 301 1341 300 1342 300 1343 290 1344 272 1345 246 1345 211 1345 183 1345 161 1344 146 1342 137 1342 130 1342 125 1342 121 1344 120 1346 118 1350 116 1356 115 1362 114 1369 113 1375 112 1381 112 1388 112 1393 112 1398 113 1402 113 1406 114 1409 115 1412 116 1414 116 1416 118 1419 120 1422 122 1426 126 1430 132 1434 136 1437 141 1439 145 1440 149 1441 160 1442 180 1442 206 1443 240 1443 266 1443 284 1444 294 1444 296 1445 298 1446 299 1448 301 1450 302 1454 303 1458 304 1465 304 1473 304 1479 304 1484 303 1488 302 1489 302 1491 298 1492 292 1493 284 1494 272 1494 257 1495 238 1495 215 1494 188 1494 165 1492 147 1490 134 1487 126 1484 118 1481 112 1478 106 1474 102 1470 97 1465 92 1459 88 1452 82 1445 78 1439 75 1432 72 1426 71 1418 69 1410 68 1401 68 1390 67 1381 68 1372 68 1363 69 1356 70 1349 72 1342 73 1336 75 1332 77 1327 79 1324 81 1321 82 1320 84 1318 85 1316 86 1314 86 1311 86 1309 86 1307 85 1306 84 1304 83 1302 82 1300 81 1298 80 1295 79 1292 78 1290 77 1288 76 1285 74 1282 73 1279 71 1275 70 1270 69 1264 68 1256 67 1246 67 1234 66 1223 66 1212 67 1202 67 1191 68 1183 69 1176 70 1170 72 1167 73 1163 75 1161 77 1159 78 1157 80 1156 82 1154 84Z M678 69 672 71 667 74 662 77 657 80 653 82 648 86 643 91 638 96 633 103 628 108 625 114 622 118 619 123 617 128 615 134 613 142 612 151 610 160 609 169 609 179 608 188 609 198 610 208 611 218 613 227 615 236 618 244 620 251 623 257 626 263 631 269 636 274 641 280 647 285 654 289 660 293 667 296 674 299 682 301 691 302 700 304 710 304 720 304 731 303 742 302 752 300 761 298 769 296 776 294 781 292 785 290 788 288 789 287 790 285 791 284 791 282 792 279 791 276 790 272 788 267 786 260 784 255 782 252 780 250 779 248 778 248 776 247 775 247 773 247 771 248 767 249 762 250 756 253 750 255 743 256 736 258 729 258 722 259 715 259 709 258 703 258 697 256 692 253 687 250 682 247 678 243 675 240 672 237 671 234 669 230 667 226 665 221 664 214 662 208 661 200 661 192 661 184 661 177 661 171 662 166 662 164 663 160 665 155 667 150 669 144 672 138 676 133 680 128 686 122 690 118 695 115 699 113 704 112 708 111 712 110 716 110 720 110 725 110 730 111 736 112 744 112 749 114 754 115 758 116 761 117 764 118 766 119 768 119 771 119 773 119 774 118 776 118 776 116 778 114 780 111 782 106 785 99 787 94 788 90 789 87 789 86 788 84 786 82 783 79 780 77 775 74 770 72 764 70 756 68 750 66 743 65 737 64 731 64 724 64 717 64 708 64 700 64 691 65 684 67Z M379 65 375 64 367 63 356 62 340 62 322 63 305 63 292 64 282 66 275 67 269 69 264 71 260 73 258 74 256 76 254 78 254 80 253 81 253 84 254 87 254 91 255 95 256 99 257 103 259 105 260 108 263 109 266 110 269 111 273 111 278 111 284 110 291 108 298 107 307 105 315 105 324 104 334 105 342 105 349 107 355 109 360 111 364 114 367 116 369 117 370 119 371 121 372 123 374 125 374 128 375 131 376 134 376 137 375 140 375 143 374 145 374 146 372 148 368 148 359 149 347 149 332 150 318 150 308 151 300 152 294 152 289 154 283 155 278 157 272 159 267 162 261 166 255 170 250 176 245 181 241 186 238 192 235 196 233 201 232 206 230 211 230 215 229 219 228 223 228 226 228 230 229 234 230 240 232 248 235 256 238 264 242 271 246 276 250 280 255 284 261 287 268 290 275 294 284 296 294 298 306 300 320 300 333 301 346 301 358 300 371 299 381 298 390 296 397 295 402 293 407 292 411 290 415 287 419 285 422 282 424 280 425 279 426 277 427 269 427 254 428 233 428 204 428 180 428 161 428 145 427 134 426 125 425 117 424 112 424 109 422 105 420 101 418 97 415 93 411 88 407 84 401 79 395 74 389 70 384 67Z M288 203 291 201 294 198 298 196 301 194 306 193 310 191 313 190 317 189 320 189 325 188 332 188 342 188 352 189 361 189 368 190 372 191 373 193 375 197 375 205 375 216 375 231 374 242 373 249 372 254 371 254 369 256 365 256 361 258 356 258 350 259 343 260 336 260 327 260 320 260 314 259 309 258 304 258 301 256 297 255 294 253 292 250 290 248 288 246 286 243 284 240 283 237 282 233 282 229 281 225 281 221 282 217 282 214 283 211 284 208 286 206Z M15 73 14 74 13 76 11 78 10 81 9 84 8 99 7 126 7 165 7 215 8 253 8 279 10 292 12 294 16 294 21 295 28 295 38 295 45 295 50 294 53 294 54 292 55 291 56 289 57 286 57 283 58 278 58 271 57 262 57 251 56 235 56 215 57 189 57 158 58 135 59 119 60 110 60 108 62 107 63 106 64 105 65 105 69 104 75 104 83 104 93 104 103 105 111 106 119 107 125 110 131 112 135 114 139 117 142 120 144 122 146 125 148 127 148 129 150 132 150 135 152 139 152 144 153 156 154 176 155 203 155 238 156 264 157 282 158 292 158 293 160 294 161 295 162 296 164 296 167 297 172 297 178 297 187 296 193 296 198 296 200 295 202 295 202 294 204 293 204 291 206 289 206 279 207 260 207 232 206 197 206 168 205 147 204 134 203 128 201 122 199 116 196 109 192 103 189 97 185 92 181 87 178 84 173 80 168 77 163 74 157 71 151 69 145 67 139 65 133 63 126 62 117 61 107 61 95 60 84 60 74 60 63 61 54 61 45 62 37 64 31 65 25 68 21 70 17 71Z M521 1 521 2 521 3 520 4 519 4 518 6 516 6 514 7 512 8 508 9 506 10 502 11 500 13 496 15 494 17 492 20 490 23 489 26 488 30 487 35 486 41 484 47 483 53 482 57 481 60 479 62 477 64 474 65 470 67 464 68 460 69 456 71 452 72 449 74 446 75 444 77 443 79 442 80 442 83 441 85 441 88 441 92 441 95 441 97 442 99 442 100 443 101 444 103 446 104 448 106 451 107 455 108 460 108 465 108 470 108 474 109 476 111 478 112 479 122 479 139 480 163 479 195 479 221 480 240 480 252 482 259 483 264 484 270 486 275 489 279 491 283 493 286 495 289 497 290 500 292 503 294 506 296 511 298 515 300 520 301 525 302 530 302 537 302 545 302 554 302 566 302 574 301 582 301 586 300 590 299 592 298 595 297 597 295 599 294 600 290 601 286 600 279 600 272 598 266 597 261 596 258 595 258 591 257 585 257 576 258 565 258 556 259 548 258 543 257 540 254 537 252 535 249 533 246 532 244 531 233 530 216 530 192 531 161 531 137 531 121 532 112 532 112 533 111 534 110 535 109 536 108 540 108 546 107 555 107 566 106 575 106 581 105 584 104 586 104 586 101 587 97 587 92 587 85 587 80 586 76 586 73 585 72 584 71 583 70 582 69 580 68 577 68 571 67 563 67 553 68 545 68 539 67 536 66 534 65 533 63 532 61 531 58 531 54 530 49 530 43 530 35 531 26 530 18 530 12 529 8 528 4 527 2 525 1 524 0 523 0 522 0 521 1Z"/><circle cx="962" cy="183" r="122" fill="currentColor"/><path d="M870 153 A100 100 0 0 1 1058 219" fill="none" stroke="var(--logo-acc,#F26F21)" stroke-width="38" stroke-linecap="round"/><path d="M892 217 A78 78 0 0 0 1014 253" fill="none" stroke="var(--logo-acc2,#fff)" stroke-width="22" stroke-linecap="round"/></svg>';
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
  d.innerHTML = (err ? '' : '<span style="color:#FDBA8C">' + ICON.check + '</span>') + '<span>' + esc(msg) + '</span>';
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
const isGuest = () => !S.token;
/* Khách = người đã đăng nhập trang chủ AssetHome: xem danh sách phiếu; đăng nhập để tick, báo cáo, quản trị */
function portalToken() { try { const s = JSON.parse(localStorage.getItem('qlts_session') || sessionStorage.getItem('qlts_session') || 'null'); return (s && s.token) || ''; } catch (e) { return ''; } }
function enterGuest(msg) {
  if (!portalToken()) { S.token = ''; S.me = null; renderLogin(msg); return; } // chưa đăng nhập trang chủ: phải đăng nhập mới xem được
  S.token = ''; S.me = { user: 'guest', ten: 'Guest', role: 'xem', guest: true };
  boot().then(() => { if (msg) toast(msg); });
}

/* ---------- API ---------- */
async function api(fn, ...args) {
  if (!S.api) throw new Error(t('apiMissing'));
  let r;
  try {
    r = await fetch(S.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ fn, token: S.token, pt: S.token ? '' : portalToken(), args }) });
  } catch (e) { throw new Error('Mất kết nối mạng / Network error'); }
  const j = await r.json();
  if (!j.ok) {
    if (j.error === 'SESSION') { if (!S.token) throw new Error(t('login')); doLogout(true, t('idleOut')); throw new Error(t('idleOut')); }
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
  enterGuest(msg);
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
  root.innerHTML = '<div class="login"><div class="loginTop">' + LOGO + '<h1>' + t('appName') + '</h1><p>' + t('appSub') + '</p></div>' + langBar() +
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
    '<p style="margin-top:8px;text-align:center"><a href="/assethome/" id="gv">← ' + ({ vi: 'Đăng nhập trang chủ AssetHome để xem', en: 'Sign in on AssetHome to view', ht: 'Konekte sou AssetHome pou gade' }[S.lang] || 'Sign in on AssetHome to view') + '</a></p>' +
    '<details style="margin-top:20px;font-size:13px"><summary style="color:var(--mut)">' + t('apiUrl') + '</summary>' +
    '<input class="inp" id="lapi" style="margin-top:8px" value="' + esc(S.api) + '" placeholder="https://script.google.com/macros/s/…/exec"></details></div>';
  bindLang(root, () => renderLogin(msg, mode));
  $('#sw').onclick = (e) => { e.preventDefault(); renderLogin('', reg ? 'login' : 'register'); };
  $('#gv').onclick = (e) => { if (portalToken()) { e.preventDefault(); enterGuest(); } else { try { sessionStorage.setItem('qlts_back', location.pathname); } catch (x) {} } };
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
    await Promise.all([loadRows(), api('contacts').then(c => S.contacts = c).catch(() => {}), api('khoList').then(k => S.kho = k).catch(() => {})]);
  } catch (e) { if (S.token) renderLogin(e.message); else renderLogin(e.message); }
}
function navItems() {
  if (isGuest()) return [['tick', ICON.check, t('navTick')]];
  return [['tick', ICON.check, t('navTick')], ['cam', ICON.cam, t('navCam')], ['pdf', ICON.pdf, t('navPdf')]].concat(canEdit() ? [['rep', ICON.chart, t('navRep')]] : []).concat([['more', ICON.more, t('navMore')]]);
}
function shell() {
  document.documentElement.lang = S.lang;
  $('#root').innerHTML = '<div class="app"><nav class="side" aria-label="menu"><div class="brand">' + LOGO + '<div style="font-size:14px;color:var(--mut);padding:0 10px">' + t('appName') + '</div></div>' +
    navItems().map(n => '<button data-nav="' + n[0] + '">' + n[1] + n[2] + '</button>').join('') + '</nav>' +
    '<div class="main"><header class="top"><div class="row"><div class="brandrow">' + LOGO + '<span class="sep"></span><div style="min-width:0"><h1>' + t('appName') + '</h1><div class="sub"><span class="dot"></span>' + t('autosave') + '</div></div></div>' +
    '<button class="pill" id="who">' + (isGuest() ? t('login') : esc(S.me.ten || S.me.user)) + '</button></div><div class="stats" id="stats"></div></header>' +
    '<main class="view" id="view"></main></div></div>' +
    '<nav class="nav" aria-label="menu">' + navItems().map(n => '<button data-nav="' + n[0] + '">' + n[1] + n[2] + '</button>').join('') + '</nav>';
  $$('[data-nav]').forEach(b => b.onclick = () => go(b.dataset.nav));
  $('#who').onclick = () => isGuest() ? renderLogin() : go('more');
  if (!navItems().some(n => n[0] === S.view)) S.view = 'tick';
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
  o.needBB = o.loai === 'X' && o.canBB === '1' && o.bbMode !== 'khong';
  o.hasBB = o.needBB && (o.bbMode === 'dc' || o.bbMode === 'tay');
  o.sugBB = o.needBB && o.bbMode === 'goiY';
  o.oweBB = o.needBB && !o.hasBB;
  o.lateBB = o.oweBB && o.days > ((S.cfg && S.cfg.HAN_BB) || 2);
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
  el.innerHTML = [[r.length, t('total'), '#fff'], [du, t('stDu'), '#fff'], [cho, t('stCho'), '#fff'], [thieu, t('stThieuTK'), '#fff']]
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
    '<div class="chips" id="fchips">' + [['all', t('all')], ['X', t('X')], ['N', t('N')], ['B', t('B')], ['missing', t('missing')], ['late', t('late')], ['nobb', t('noBB')], ['done', t('done')]].map(c => '<button class="chip' + (S.f === c[0] ? ' on' : '') + '" data-f="' + c[0] + '">' + c[1] + '</button>').join('') + '</div>' +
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
    else if (S.f === 'nobb') { if (!r.oweBB) return false; }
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
    '<div class="meta">' + esc(from) + ' → ' + esc(to) + ' · ' + dmy(r.ngay) + ' ' + bbTag(r) + '</div>' + statusHtml(r) +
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
    '<span class="sd" style="background:' + ST_COLOR[r.st] + '"></span><span class="id">' + esc(r.id) + '</span><span class="badge b' + r.loai + '">' + t(r.loai) + '</span>' + bbTag(r) +
    '<span class="m">' + dmy(r.ngay).slice(0, 5) + late + ' · ' + esc(to) + '</span></button>' + miniHtml(r, 'tk') + miniHtml(r, 'nn') + '</div>';
}
function bbTag(r) {
  if (!r.oweBB) return '';
  return '<span class="badge" title="' + esc(r.sugBB ? t('bbSuggest') : t('bbMissing')) + '" style="background:' + (r.sugBB ? 'var(--amberBg);color:#8A5A00' : 'var(--redBg);color:var(--redD)') + '">' + t('noBB') + '</span>';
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
    bbSec(r) + '<div class="box"><h3>' + t('goods') + ' (' + hang.length + ')</h3><div class="items">' +
    hang.slice(0, 80).map(h => '<div><span>' + esc(h[1]) + '<small>' + esc(h[0]) + (h[4] ? ' · SN ' + esc(String(h[4]).slice(0, 60)) : '') + '</small></span><b style="white-space:nowrap">' + esc(h[3]) + ' ' + esc(String(h[2]).split('|').pop()) + '</b></div>').join('') + '</div></div>' +
    sec('tk') + sec('nn') +
    '<div class="box"><label class="lbl" for="dnote">' + t('note') + '</label><textarea class="inp" id="dnote" style="height:64px;padding:8px">' + esc(r.ghiChu) + '</textarea>' +
    '<label class="lbl" for="dpos" style="margin-top:8px">' + t('place') + '</label><input class="inp" id="dpos" value="' + esc(r.viTri) + '"></div>';
  $('.sheet', m).insertAdjacentHTML('beforeend', canEdit() ? '<div class="sf"><button class="btn full" id="dsave">' + t('save') + '</button></div>' : '');
  bindBB(m, id);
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
function bbSec(r) {
  if (r.loai !== 'X' || (r.canBB !== '1' && r.bbMode !== 'khong')) return '';
  const ids = String(r.bb || '').split(/,\s*/).filter(Boolean);
  let st, col;
  if (r.bbMode === 'khong') { st = t('bbNotNeed'); col = 'var(--mut)'; }
  else if (r.hasBB) { st = '✓ ' + t('bbHas') + ' · ' + (r.bbMode === 'dc' ? t('bbByDc') : t('bbByHand')); col = 'var(--greenD)'; }
  else if (r.sugBB) { st = t('bbSuggest'); col = '#8A5A00'; }
  else { st = t('bbMissing') + ' · ' + r.days + ' ' + t('days'); col = r.lateBB ? 'var(--red)' : '#8A5A00'; }
  const ed = canEdit();
  return '<div class="sec2' + (r.hasBB || r.bbMode === 'khong' ? ' on' : '') + '"><div class="t"><span>' + t('bbTitle') + '</span></div>' +
    '<div style="font-size:13px;font-weight:600;color:' + col + ';margin-top:6px">' + esc(st) + '</div>' +
    (ids.length ? '<div class="files">' + ids.map(b => '<a href="#" data-bbopen="' + esc(b) + '">📋 ' + esc(b) + '</a>').join('') + '</div>' : '') +
    (r.bbBy && r.bbBy !== 'auto' ? '<div style="font-size:11px;color:var(--mut)">' + esc(r.bbBy) + ' · ' + esc(String(r.bbAt).slice(0, 16)) + '</div>' : '') +
    (ed ? '<div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:8px">' +
      (r.sugBB ? '<button class="btn green" style="height:40px;font-size:13px" data-bb="xacNhan">✓ ' + t('bbConfirm') + '</button>' : '') +
      '<button class="btn ghost" style="height:40px;font-size:13px" data-bb="tay">' + t('bbAssign') + '</button>' +
      (r.bbMode !== 'khong' ? '<button class="btn ghost" style="height:40px;font-size:13px" data-bb="khong">' + t('bbNoNeedBtn') + '</button>' : '') +
      (r.bbMode === 'tay' || r.bbMode === 'khong' ? '<button class="btn ghost" style="height:40px;font-size:13px" data-bb="">' + t('bbAuto') + '</button>' : '') + '</div>' : '') + '</div>';
}
function bindBB(m, id) {
  $$('[data-bbopen]', m).forEach(a => a.onclick = (e) => { e.preventDefault(); openDetail(a.dataset.bbopen); });
  $$('[data-bb]', m).forEach(b => b.onclick = async () => {
    const mode = b.dataset.bb; let val = '';
    if (mode === 'tay') { val = prompt(t('bbAssignHint'), (S.byId[id] && S.byId[id].bb) || ''); if (!val) return; }
    try { const o = await api('linkBB', id, mode, val); updateRow(o); toast(t('saved') + ' · ' + id); openDetail(id); } catch (e) { toast(e.message, 1); }
  });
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
  if (S.token) boot(); else enterGuest();
});
