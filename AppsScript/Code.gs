/* ============================================================
   KIỂM SOÁT PHIẾU XUẤT NHẬP – NATCOM  (backend Google Apps Script)
   ------------------------------------------------------------
   Triển khai: Deploy > New deployment > Web app
     - Execute as: Me (luuducthang2027@gmail.com)
     - Who has access: Anyone
   Dữ liệu tự lưu trong Google Sheet "Phiếu xuất nhập - Dữ liệu"
   (tự tạo trong thư mục Drive ảnh phiếu ở lần chạy đầu).
   Mật khẩu admin lần đầu được sinh ngẫu nhiên, xem ở Nhật ký thực thi khi chạy ensureSetup_ lần đầu.
   ============================================================ */

var CFG_DEFAULT = {
  FOLDER_ID: '1yoFQUhQX-mDer1r-9ydD35QRNpd4Iaou',          // Ảnh Phiếu xuất nhập và BB
  BB_SHEET_ID: '1KAuwoJ3lGWsniNdFc46h6l88u1kKS7CROceBPDRh3C0', // Handover of asset
  BB_TAB: 'BienBan',
  BB_CONTACT_TAB: 'BenNhan',
  BB_KHO_TAB: 'MaKho',          // danh sách kho NATCOM_ (mã + tên) trong sheet Handover
  HAN_TK: '2',        // số ngày thủ kho phải nộp phiếu
  HAN_NN: '6',        // số ngày tối đa người nhận trả phiếu
  HAN_BB: '2',        // số ngày thủ kho phải có biên bản bàn giao cho phiếu xuất
  BB_EXCLUDE: 'Mất an toàn|_Lost|Khuyến mại|promotion', // lý do xuất KHÔNG cần biên bản (ngăn bằng |)
  CAN_NN_X: '1',      // phiếu xuất cần bản người nhận trả
  CAN_NN_N: '0',      // phiếu nhập chỉ cần bản thủ kho
  CAN_NN_B: '1',      // biên bản cần bản người nhận
  SHARE_LINK: '1',    // file ảnh/PDF: ai có link được xem
  IDLE_MIN: '5'       // tự đăng xuất sau 5 phút không thao tác
};

var COLS = ['id', 'loai', 'ngay', 'khoXuat', 'khoNhan', 'cnTK', 'cnNN', 'nguoiNhan', 'nguoiTao', 'lyDo',
  'soDong', 'canNN', 'tk', 'tkBy', 'tkAt', 'nn', 'nnBy', 'nnAt', 'tkFile', 'nnFile', 'ocr', 'chk',
  'ghiChu', 'viTri', 'dc', 'tkTen', 'tkPhone', 'nnTen', 'nnPhone', 'capNhat',
  'bb', 'bbMode', 'bbBy', 'bbAt', 'canBB', 'hang'];   // bbMode: dc | goiY | tay | khong
var C = {}; COLS.forEach(function (c, i) { C[c] = i; });
// cột do kế toán nhập – import lại KHÔNG ghi đè
var KEEP = ['tk', 'tkBy', 'tkAt', 'nn', 'nnBy', 'nnAt', 'tkFile', 'nnFile', 'ocr', 'chk', 'ghiChu', 'viTri', 'bb', 'bbMode', 'bbBy', 'bbAt'];
var USER_COLS = ['user', 'ten', 'hash', 'salt', 'role', 'phone', 'lang', 'taoLuc', 'dangNhapCuoi'];
var CONTACT_COLS = ['chiNhanh', 'ten', 'vaiTro', 'phone', 'lang', 'chinh'];
var TZ = 'America/Port-au-Prince';
/* Chỉ theo dõi phiếu của các kho Dumez có mã NATCOM_ (dự phòng khi không đọc được tab MaKho) */
var KHO_DEFAULT = [
  ['NATCOM_ROTATIONAL2', "Natcom Company' recall, Reuse warehouse Stock/Kho thu hồi, tái sử dụng Laplain"],
  ['NATCOM_KCS', "Natcom Company's KCS, Damaged Stock"], ['NATCOM_BROKEN', "Natcom Company's Broken Stock"],
  ['NATCOM_NEW', 'Stocks DUMEZ'], ['NATCOM_HO_TOOLS AND OFFICE_ROTATIONAL', "Stock Recall at Head Office Natcom's tool and office"],
  ['NATCOM_TOOLS AND OFFICE', "Natcom Company's tool and office stock"], ['NATCOM_ROTATIONAL1', "Natcom Company' Reuse Stock"],
  ['NATCOM_NOC', 'Stocks.NOC\\Kho NOC'], ['NATCOM_ROTATIONAL_NOC', "Natcom Company' recall stock for SOS"],
  ['NATCOM_HO_TOOLS AND OFFICE', "Head Office Natcom's tool and office stock"]];

/* ---------------- HTTP ---------------- */
function doPost(e) {
  var b = {};
  try { b = JSON.parse(e.postData.contents); } catch (x) {}
  return out_(api_(b));
}
function doGet(e) {
  if (e && e.parameter && e.parameter.fn) {
    var b = { fn: e.parameter.fn, token: e.parameter.token, args: [] };
    try { b.args = JSON.parse(e.parameter.args || '[]'); } catch (x) {}
    return out_(api_(b));
  }
  return ContentService.createTextOutput('Phieu xuat nhap API OK');
}
function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

var PUBLIC = { login: 1, register: 1, ping: 1 };
// Người đã đăng nhập trang chủ AssetHome (chưa có tài khoản riêng của tool) được xem: danh sách phiếu, chi tiết, danh bạ, cấu hình, danh sách kho
var GUEST_FN = { me: 1, list: 1, get: 1, getMany: 1, contacts: 1, config: 1, khoList: 1 };
var ROLE_FN = {
  // fn: vai trò tối thiểu   (xem < ketoan < admin)
  me: 'xem', logout: 'xem', changePass: 'xem', setLang: 'xem',
  list: 'xem', get: 'xem', getMany: 'xem', contacts: 'xem', config: 'xem',
  tick: 'ketoan', tickMany: 'ketoan', linkBB: 'ketoan', matchBB: 'ketoan', saveNote: 'ketoan', upload: 'ketoan', ocr: 'ketoan',
  importPhieu: 'ketoan', syncBB: 'ketoan', logRemind: 'ketoan',
  users: 'admin', setUser: 'admin', clearAll: 'admin', pruneNonDumez: 'admin', khoList: 'xem', resetPass: 'admin', setConfig: 'admin', syncContacts: 'admin'
};
var RANK = { cho: 0, xem: 1, ketoan: 2, admin: 3 };
function FN_() {
  return { login: login_, register: register_, ping: ping_, me: me_, logout: logout_, changePass: changePass_,
    setLang: setLang_, list: list_, get: get_, getMany: getMany_, contacts: contacts_, config: config_,
    tick: tick_, tickMany: tickMany_, saveNote: saveNote_, upload: upload_, ocr: ocr_, importPhieu: importPhieu_,
    syncBB: syncBB_, logRemind: logRemind_, users: users_, setUser: setUser_, resetPass: resetPass_,
    setConfig: setConfig_, syncContacts: syncContacts_, clearAll: clearAll_, linkBB: linkBB_, matchBB: matchBB_, khoList: khoList_, pruneNonDumez: pruneNonDumez_ };
}

function api_(b) {
  try {
    var fn = String(b.fn || ''), a = b.args || [];
    ensureSetup_();
    var f = FN_()[fn];
    if (PUBLIC[fn]) return { ok: true, data: f.apply(null, a) };
    var need = ROLE_FN[fn];
    if (!need) return { ok: false, error: 'Hàm không hợp lệ' };
    var s = b.token ? session_(b.token) : null;
    if (!s && !b.token && GUEST_FN[fn] && qlts_(b.pt, 'phieu')) s = { user: 'guest', ten: 'Guest', role: 'xem', lang: 'vi', guest: true };
    if (!s) return { ok: false, error: 'SESSION', msg: 'Hết phiên đăng nhập' };
    if (RANK[s.role] < RANK[need]) return { ok: false, error: 'Không có quyền' };
    return { ok: true, data: f.apply(null, [s].concat(a)) };
  } catch (e) {
    return { ok: false, error: String(e.message || e) };
  }
}

/* ---------------- Sheet helpers ---------------- */
function props_() { return PropertiesService.getScriptProperties(); }
function ss_() {
  var p = props_(), id = p.getProperty('SSID');
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) {} }
  var s = SpreadsheetApp.create('Phiếu xuất nhập - Dữ liệu');
  try { DriveApp.getFileById(s.getId()).moveTo(DriveApp.getFolderById(CFG_DEFAULT.FOLDER_ID)); } catch (e) {}
  p.setProperty('SSID', s.getId());
  return s;
}
function sheet_(name, header) {
  var s = ss_(), sh = s.getSheetByName(name);
  if (!sh) {
    sh = s.insertSheet(name);
    sh.getRange(1, 1, 1, header.length).setValues([header]).setFontWeight('bold').setBackground('#14202E').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
    sh.getRange(1, 1, sh.getMaxRows(), header.length).setNumberFormat('@');
    var def = s.getSheetByName('Sheet1') || s.getSheetByName('Trang tính1');
    if (def && s.getSheets().length > 1) s.deleteSheet(def);
  }
  return sh;
}
function rows_(sh, ncol) {
  var n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, ncol).getDisplayValues();
}
function now_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
function today_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }

function ensureSetup_() {
  if (props_().getProperty('SETUP_V1')) { migrate_(); return; }
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (props_().getProperty('SETUP_V1')) return;
    sheet_('Phieu', COLS);
    var us = sheet_('Users', USER_COLS);
    if (us.getLastRow() < 2) {
      var salt = Utilities.getUuid();
      var first = 'Nc' + Utilities.getUuid().replace(/-/g, '').slice(0, 14);
      us.appendRow(['admin', 'Admin', hash_(first, salt), salt, 'admin', '', 'vi', now_(), '']);
      Logger.log('Mật khẩu admin lần đầu: ' + first);
    }
    var cf = sheet_('Config', ['key', 'value', 'ghiChu']);
    if (cf.getLastRow() < 2) {
      var v = Object.keys(CFG_DEFAULT).map(function (k) { return [k, CFG_DEFAULT[k], '']; });
      cf.getRange(2, 1, v.length, 3).setValues(v);
    }
    sheet_('DanhBa', CONTACT_COLS);
    sheet_('Log', ['luc', 'user', 'hanhDong', 'phieu', 'chiTiet']);
    props_().setProperty('SETUP_V1', '1');
    props_().setProperty('SETUP_V2', '1');
    try { syncContactsInner_(); } catch (e) {}
  } finally { lock.releaseLock(); }
}
var CFG_MEMO = null;
/* Nâng cấp sheet cũ: chèn các cột biên bản trước cột hàng hóa */
function migrate_() {
  if (props_().getProperty('SETUP_V2')) return;
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (props_().getProperty('SETUP_V2')) return;
    var sh = phieuSheet_(), head = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getDisplayValues()[0];
    if (head.indexOf('bb') < 0) {
      var hi = head.indexOf('hang');
      if (hi >= 0) sh.insertColumnsBefore(hi + 1, 5);
      sh.getRange(1, 1, 1, COLS.length).setValues([COLS]);
    }
    var cf = sheet_('Config', ['key', 'value', 'ghiChu']), have = {};
    rows_(cf, 1).forEach(function (r) { have[r[0]] = 1; });
    ['HAN_BB', 'BB_EXCLUDE'].forEach(function (k) { if (!have[k]) cf.appendRow([k, CFG_DEFAULT[k], '']); });
    props_().setProperty('SETUP_V2', '1');
  } finally { lock.releaseLock(); }
}
function cfg_() {
  if (CFG_MEMO) return CFG_MEMO;
  var c = {}; Object.keys(CFG_DEFAULT).forEach(function (k) { c[k] = CFG_DEFAULT[k]; });
  rows_(sheet_('Config', ['key', 'value', 'ghiChu']), 2).forEach(function (r) { if (r[0]) c[r[0]] = r[1]; });
  CFG_MEMO = c;
  return c;
}
function log_(user, act, id, detail) {
  try { sheet_('Log', ['luc', 'user', 'hanhDong', 'phieu', 'chiTiet']).appendRow([now_(), user, act, id || '', detail || '']); } catch (e) {}
}

/* ---------------- Auth ---------------- */
function hash_(pass, salt) {
  var d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + pass, Utilities.Charset.UTF_8);
  return d.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}
function findUser_(u) {
  var sh = sheet_('Users', USER_COLS), v = rows_(sh, USER_COLS.length);
  u = String(u || '').trim().toLowerCase();
  for (var i = 0; i < v.length; i++) if (String(v[i][0]).toLowerCase() === u) return { row: i + 2, v: v[i], sh: sh };
  return null;
}
function idleSec_() { return Math.max(60, Math.round((+cfg_().IDLE_MIN || 5) * 60)); }
function session_(token) {
  if (!token) return null;
  var c = CacheService.getScriptCache(), raw = c.get('s_' + token);
  if (!raw) return null;
  var s = JSON.parse(raw);
  // admin vừa khóa, đổi quyền hoặc đặt lại mật khẩu: phiên cũ hết hiệu lực ngay
  if (Number(props_().getProperty('RV_' + s.user) || 0) > (s.t0 || 0)) { c.remove('s_' + token); return null; }
  c.put('s_' + token, raw, idleSec_() + 30); // gia hạn khi còn thao tác
  s.token = token;
  return s;
}
function ping_() { return { ok: true, t: now_() }; }
function login_(user, pass) {
  // Sai 5 lần thì khóa đăng nhập tài khoản đó 15 phút
  var fc = CacheService.getScriptCache(), fk = 'f_' + String(user || '').trim().toLowerCase().slice(0, 40), fails = Number(fc.get(fk) || 0);
  if (fails >= 5) throw new Error('Sai quá 5 lần, thử lại sau 15 phút');
  var f = findUser_(user);
  if (!f || hash_(String(pass || ''), f.v[3]) !== f.v[2]) { fc.put(fk, String(fails + 1), 900); throw new Error('Sai tên đăng nhập hoặc mật khẩu'); }
  fc.remove(fk);
  if (f.v[4] === 'cho') throw new Error('Tài khoản đang chờ admin cấp quyền');
  if (f.v[4] === 'khoa') throw new Error('Tài khoản đã bị khóa');
  var token = Utilities.getUuid() + Utilities.getUuid().slice(0, 8);
  var s = { user: f.v[0], ten: f.v[1], role: f.v[4], lang: f.v[6] || 'vi', t0: Date.now() };
  CacheService.getScriptCache().put('s_' + token, JSON.stringify(s), idleSec_() + 30);
  f.sh.getRange(f.row, 9).setValue(now_());
  log_(s.user, 'dangNhap');
  s.token = token; s.idleMin = +cfg_().IDLE_MIN || 5;
  s.mustChange = hash_(String(pass || ''), 'khoitao') === '9fa8e20b6fcb5f5a33ec1efc69eccfbb2f8c00ccb585cefebc480d57101289bf'; // còn dùng mật khẩu khởi tạo cũ thì bắt đổi
  return s;
}
function register_(user, ten, pass, phone, lang) {
  user = String(user || '').trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,30}$/.test(user)) throw new Error('Tên đăng nhập 3–30 ký tự: chữ không dấu, số, . _ -');
  if (String(pass || '').length < 6) throw new Error('Mật khẩu tối thiểu 6 ký tự');
  if (!String(ten || '').trim()) throw new Error('Nhập họ tên');
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (findUser_(user)) throw new Error('Tên đăng nhập đã tồn tại');
    var salt = Utilities.getUuid();
    sheet_('Users', USER_COLS).appendRow([user, String(ten).trim(), hash_(pass, salt), salt, 'cho', String(phone || ''), lang || 'vi', now_(), '']);
  } finally { lock.releaseLock(); }
  log_(user, 'dangKy');
  return { ok: true };
}
function me_(s) { return { user: s.user, ten: s.ten, role: s.role, lang: s.lang }; }
function logout_(s) { CacheService.getScriptCache().remove('s_' + s.token); return true; }
function changePass_(s, oldP, newP) {
  if (String(newP || '').length < 6) throw new Error('Mật khẩu mới tối thiểu 6 ký tự');
  var f = findUser_(s.user);
  if (!f || hash_(String(oldP || ''), f.v[3]) !== f.v[2]) throw new Error('Mật khẩu cũ không đúng');
  var salt = Utilities.getUuid();
  f.sh.getRange(f.row, 3, 1, 2).setValues([[hash_(newP, salt), salt]]);
  log_(s.user, 'doiMatKhau');
  return true;
}
function setLang_(s, lang) {
  var f = findUser_(s.user); if (f) f.sh.getRange(f.row, 7).setValue(lang);
  return true;
}
function users_(s) {
  return rows_(sheet_('Users', USER_COLS), USER_COLS.length).map(function (r) {
    return { user: r[0], ten: r[1], role: r[4], phone: r[5], lang: r[6], taoLuc: r[7], dangNhapCuoi: r[8] };
  });
}
function setUser_(s, user, role, ten, phone) {
  if (!RANK.hasOwnProperty(role) && role !== 'khoa') throw new Error('Vai trò không hợp lệ');
  var f = findUser_(user); if (!f) throw new Error('Không tìm thấy người dùng');
  if (f.v[0] === 'admin' && role !== 'admin') throw new Error('Không thể hạ quyền tài khoản admin gốc');
  f.sh.getRange(f.row, 5).setValue(role);
  if (ten != null) f.sh.getRange(f.row, 2).setValue(ten);
  if (phone != null) f.sh.getRange(f.row, 6).setValue(phone);
  revoke_(f.v[0]);
  log_(s.user, 'phanQuyen', '', user + ' -> ' + role);
  return true;
}
function revoke_(user) { props_().setProperty('RV_' + user, String(Date.now())); }
function resetPass_(s, user, newP) {
  if (String(newP || '').length < 6) throw new Error('Mật khẩu tối thiểu 6 ký tự');
  var f = findUser_(user); if (!f) throw new Error('Không tìm thấy người dùng');
  var salt = Utilities.getUuid();
  f.sh.getRange(f.row, 3, 1, 2).setValues([[hash_(newP, salt), salt]]);
  revoke_(f.v[0]);
  log_(s.user, 'datLaiMatKhau', '', user);
  return true;
}
function config_(s) {
  var c = cfg_();
  return { HAN_TK: +c.HAN_TK, HAN_NN: +c.HAN_NN, CAN_NN: { X: c.CAN_NN_X === '1', N: c.CAN_NN_N === '1', B: c.CAN_NN_B === '1' },
    IDLE_MIN: +c.IDLE_MIN, HAN_BB: +c.HAN_BB, BB_EXCLUDE: c.BB_EXCLUDE, FOLDER_ID: c.FOLDER_ID, BB_SHEET_ID: c.BB_SHEET_ID, BB_TAB: c.BB_TAB,
    SSID: ss_().getId(), SHARE_LINK: c.SHARE_LINK };
}
function setConfig_(s, obj) {
  var sh = sheet_('Config', ['key', 'value', 'ghiChu']), v = rows_(sh, 2);
  Object.keys(obj || {}).forEach(function (k) {
    if (!CFG_DEFAULT.hasOwnProperty(k)) return;
    var i = -1; for (var j = 0; j < v.length; j++) if (v[j][0] === k) i = j;
    if (i >= 0) sh.getRange(i + 2, 2).setValue(String(obj[k])); else sh.appendRow([k, String(obj[k]), '']);
  });
  CFG_MEMO = null;
  log_(s.user, 'caiDat', '', JSON.stringify(obj));
  if (obj && obj.hasOwnProperty('BB_EXCLUDE')) matchBB_(s);
  return config_(s);
}

/* ---------------- Phiếu ---------------- */
function phieuSheet_() { return sheet_('Phieu', COLS); }
function allRows_() { return rows_(phieuSheet_(), COLS.length); }
function rowObj_(r, withHang) {
  var o = {};
  COLS.forEach(function (c, i) { if (c !== 'hang' || withHang) o[c] = r[i]; });
  return o;
}
function list_(s, from, to, ids) {
  var v = allRows_(), outRows = [];
  var want = ids ? {} : null; if (ids) ids.forEach(function (x) { want[x] = 1; });
  for (var i = 0; i < v.length; i++) {
    var r = v[i];
    if (want) { if (!want[r[0]]) continue; }
    else if ((from && r[C.ngay] < from) || (to && r[C.ngay] > to)) continue;
    outRows.push(r.slice(0, COLS.length - 1)); // bỏ cột hàng hóa cho nhẹ
  }
  if (s.guest) outRows.forEach(function (r) { r[C.tkPhone] = ''; r[C.nnPhone] = ''; }); // khách không thấy số điện thoại
  return { cols: COLS.slice(0, COLS.length - 1), rows: outRows, t: now_() };
}
/* Hàng hóa của phiếu: JSON; phiếu quá dài (giới hạn 50.000 ký tự/ô) thì nén gzip, không cắt nữa */
function hangOut_(a) {
  var j = JSON.stringify(a); if (j.length <= 45000) return j;
  for (var n = a.length; n > 0; n = Math.floor(n * 0.8)) {
    var z = 'gz:' + Utilities.base64Encode(Utilities.gzip(Utilities.newBlob(JSON.stringify(a.slice(0, n)), 'text/plain', 'h')).getBytes());
    if (z.length <= 49000) return z;
  }
  return '[]';
}
function hangIn_(v) {
  v = String(v || '');
  if (v.indexOf('gz:') === 0) v = Utilities.ungzip(Utilities.newBlob(Utilities.base64Decode(v.slice(3)), 'application/x-gzip')).getDataAsString('UTF-8');
  return JSON.parse(v || '[]');
}
function getMany_(s, ids) { return list_(s, null, null, ids || []); }
function get_(s, id) {
  var v = allRows_();
  for (var i = 0; i < v.length; i++) if (v[i][0] === id) {
    var o = rowObj_(v[i], true);
    try { o.hang = hangIn_(o.hang); } catch (e) { o.hang = []; }
    if (s.guest) { o.tkPhone = ''; o.nnPhone = ''; }
    return o;
  }
  throw new Error('Không tìm thấy phiếu ' + id);
}
function findRow_(sh, id) {
  var n = sh.getLastRow(); if (n < 2) return 0;
  var ids = sh.getRange(2, 1, n - 1, 1).getDisplayValues();
  for (var i = 0; i < ids.length; i++) if (ids[i][0] === id) return i + 2;
  return 0;
}

/* Import: nhận danh sách phiếu đã gom ở trình duyệt.
   Phiếu mới: thêm. Phiếu đã có: cập nhật thông tin hệ thống, GIỮ trạng thái đã tích. */
function importPhieu_(s, list, nguon) {
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var sh = phieuSheet_(), n = sh.getLastRow(), cfg = cfg_();
    var data = n >= 2 ? sh.getRange(2, 1, n - 1, COLS.length).getDisplayValues() : [];
    var idx = {}; data.forEach(function (r, i) { idx[r[0]] = i; });
    var add = 0, upd = 0, t = now_();
    (list || []).forEach(function (p) {
      if (!p || !p.id) return;
      var hang;
      hang = hangOut_(p.hang || []);
      var canNN = p.canNN != null ? (p.canNN ? '1' : '0') : (cfg['CAN_NN_' + p.loai] === '1' ? '1' : '0');
      var vals = { id: p.id, loai: p.loai, ngay: p.ngay, khoXuat: p.khoXuat || '', khoNhan: p.khoNhan || '',
        cnTK: p.cnTK || '', cnNN: p.cnNN || '', nguoiNhan: p.nguoiNhan || '', nguoiTao: p.nguoiTao || '',
        lyDo: p.lyDo || '', soDong: String((p.hang || []).length), canNN: canNN, dc: p.dc || '',
        tkTen: p.tkTen || '', tkPhone: p.tkPhone || '', nnTen: p.nnTen || '', nnPhone: p.nnPhone || '',
        capNhat: t, hang: hang };
      if (idx.hasOwnProperty(p.id)) {
        var r = data[idx[p.id]];
        Object.keys(vals).forEach(function (k) { r[C[k]] = vals[k]; });
        upd++;
      } else {
        var r2 = COLS.map(function (c) { return vals.hasOwnProperty(c) ? vals[c] : ''; });
        idx[p.id] = data.length; data.push(r2); add++;
      }
    });
    if (data.length) {
      if (sh.getMaxRows() < data.length + 1) sh.insertRowsAfter(sh.getMaxRows(), data.length + 1 - sh.getMaxRows());
      sh.getRange(2, 1, data.length, COLS.length).setNumberFormat('@').setValues(data);
    }
    log_(s.user, 'import', '', (nguon || '') + ': +' + add + ' mới, ' + upd + ' cập nhật');
    var mb = matchBBInner_(sh, data);
    return { add: add, upd: upd, total: data.length, bbKhop: mb.dc, bbGoiY: mb.goiY, bbNo: mb.no };
  } finally { lock.releaseLock(); }
}

function setTick_(r, which, val, user, meta) {
  var t = now_();
  if ((which === 'tk' || which === 'nn') && val !== null && val !== undefined) {
    r[C[which]] = val ? (meta && meta.ngay ? meta.ngay : today_()) : '';
    r[C[which + 'By']] = val ? user : '';
    r[C[which + 'At']] = val ? t : '';
  }
  if (meta) {
    var chk = {}; try { chk = JSON.parse(r[C.chk] || '{}'); } catch (e) {}
    ['ky', 'sl'].forEach(function (k) { if (meta[k] != null) chk[which + '_' + k] = !!meta[k]; });
    r[C.chk] = JSON.stringify(chk);
    if (meta.ghiChu != null) r[C.ghiChu] = meta.ghiChu;
    if (meta.viTri != null) r[C.viTri] = meta.viTri;
    if (meta.ocr) r[C.ocr] = meta.ocr;
  }
}
function tick_(s, id, which, val, meta) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = phieuSheet_(), row = findRow_(sh, id);
    if (!row) throw new Error('Không tìm thấy phiếu ' + id);
    var r = sh.getRange(row, 1, 1, COLS.length).getDisplayValues()[0];
    setTick_(r, which, val, s.user, meta);
    sh.getRange(row, 1, 1, COLS.length - 1).setValues([r.slice(0, COLS.length - 1)]);
    log_(s.user, val ? 'tich_' + which : 'boTich_' + which, id, meta ? JSON.stringify(meta) : '');
    return rowObj_(r, false);
  } finally { lock.releaseLock(); }
}
function tickMany_(s, ids, which, meta) {
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var sh = phieuSheet_(), n = sh.getLastRow(); if (n < 2) return [];
    var rng = sh.getRange(2, 1, n - 1, COLS.length - 1), data = rng.getDisplayValues(), want = {}, done = [];
    ids.forEach(function (x) { want[x] = 1; });
    data.forEach(function (r) {
      if (want[r[0]] && !r[C[which]]) { setTick_(r, which, true, s.user, meta); done.push(r[0]); }
    });
    rng.setValues(data);
    log_(s.user, 'tichNhieu_' + which, '', done.join(', '));
    return done;
  } finally { lock.releaseLock(); }
}
function saveNote_(s, id, meta) { return tick_(s, id, meta.which || 'tk', null, meta); }

/* ---------------- File: lưu Drive ---------------- */
function folderFor_(ngay) {
  var root = DriveApp.getFolderById(cfg_().FOLDER_ID);
  var name = String(ngay || today_()).slice(0, 7) || 'khac';
  var it = root.getFoldersByName(name);
  return it.hasNext() ? it.next() : root.createFolder(name);
}
function safeName_(id) { return String(id).replace(/[\\\/:*?"<>|]+/g, '-'); }
/* which: 'tk' | 'nn'. b64: nội dung file (không có tiền tố data:) */
function upload_(s, id, which, mime, b64, note) {
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var sh = phieuSheet_(), row = findRow_(sh, id);
    if (!row) throw new Error('Không tìm thấy phiếu ' + id);
    var r = sh.getRange(row, 1, 1, COLS.length - 1).getDisplayValues()[0];
    var ext = /pdf/.test(mime) ? '.pdf' : (/png/.test(mime) ? '.png' : '.jpg');
    var base = safeName_(id) + (which === 'nn' ? '_NguoiNhan' : '_ThuKho');
    var folder = folderFor_(r[C.ngay]), name = base + ext, k = 2;
    while (folder.getFilesByName(name).hasNext()) name = base + '_' + (k++) + ext;
    var blob = Utilities.newBlob(Utilities.base64Decode(b64), mime, name);
    var f = folder.createFile(blob);
    if (cfg_().SHARE_LINK === '1') { try { f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) {} }
    var col = C[which === 'nn' ? 'nnFile' : 'tkFile'];
    var files = []; try { files = JSON.parse(r[col] || '[]'); } catch (e) {}
    files.push({ n: name, u: f.getUrl(), id: f.getId(), at: now_(), by: s.user, note: note || '' });
    sh.getRange(row, col + 1).setValue(JSON.stringify(files));
    log_(s.user, 'upload_' + which, id, name + (note ? ' | ' + note : ''));
    return { name: name, url: f.getUrl(), files: files };
  } finally { lock.releaseLock(); }
}

/* OCR dự phòng (khi trình duyệt không đọc được mã vạch).
   Cần bật Services > Drive API trong Apps Script. */
function ocr_(s, mime, b64) {
  var blob = Utilities.newBlob(Utilities.base64Decode(b64), mime, 'ocr_tmp');
  var docId = null;
  try {
    if (typeof Drive === 'undefined') throw new Error('Chưa bật Drive API (Services) trong Apps Script');
    if (Drive.Files.create) {
      docId = Drive.Files.create({ name: 'ocr_tmp', mimeType: 'application/vnd.google-apps.document' }, blob, { ocrLanguage: 'en' }).id;
    } else {
      docId = Drive.Files.insert({ title: 'ocr_tmp', mimeType: 'application/vnd.google-apps.document' }, blob, { ocr: true, ocrLanguage: 'en' }).id;
    }
    var text = DocumentApp.openById(docId).getBody().getText();
    return { text: text.slice(0, 20000), codes: findCodes_(text) };
  } finally {
    if (docId) try { DriveApp.getFileById(docId).setTrashed(true); } catch (e) {}
  }
}
function findCodes_(text) {
  var t = String(text || '').toUpperCase().replace(/\s+/g, ' ');
  var re = /P\s?[NX]\s?K\s?[A-Z]{2,4}\s?(?:_\s?[A-Z0-9]{2,6})?\s?\/\s?\d{2}\s?\/\s?\d{6}/g, m, out = {};
  while ((m = re.exec(t))) out[m[0].replace(/\s+/g, '')] = 1;
  return Object.keys(out);
}

/* ---------------- Đối chiếu phiếu xuất ↔ biên bản bàn giao ----------------
   1) Khớp số DC (vd 2026_386887) giữa diễn giải phiếu xuất và cột DC biên bản  -> 'dc'
   2) Gợi ý: cùng mã hàng, ngày biên bản trong khoảng -2..+15 ngày, cùng chi nhánh nhận -> 'goiY'
   Phiếu kế toán đã gán tay ('tay') hoặc đánh dấu không cần ('khong') thì giữ nguyên. */
function dcNums_(t) { var m = String(t || '').match(/\d{4}_\d{5,7}/g); return m || []; }
function dayNum_(d) { var m = String(d || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5 : 0; }
function matchBBInner_(sh, data) {
  var cfg = cfg_(), ex = String(cfg.BB_EXCLUDE || '').split('|').map(function (x) { return x.trim().toLowerCase(); }).filter(String);
  var bbs = [], byDc = {};
  data.forEach(function (r) {
    if (r[C.loai] !== 'B') return;
    var codes = {}; try { hangIn_(r[C.hang]).forEach(function (h) { if (h[0]) codes[String(h[0]).trim()] = 1; }); } catch (e) {}
    var b = { id: r[0], day: dayNum_(r[C.ngay]), cn: r[C.cnNN], codes: codes };
    bbs.push(b);
    dcNums_(r[C.dc]).forEach(function (d) { (byDc[d] = byDc[d] || []).push(b.id); });
  });
  var st = { dc: 0, goiY: 0, no: 0 }, t = now_();
  data.forEach(function (r) {
    if (r[C.loai] !== 'X') { r[C.canBB] = ''; return; }
    var ly = String(r[C.lyDo] || '').toLowerCase();
    r[C.canBB] = ex.some(function (k) { return ly.indexOf(k) >= 0; }) ? '0' : '1';
    var mode = r[C.bbMode];
    if (mode === 'tay' || mode === 'khong') return;
    if (r[C.canBB] !== '1') { r[C.bb] = ''; r[C.bbMode] = ''; return; }
    var hit = {}; dcNums_(r[C.dc]).forEach(function (d) { (byDc[d] || []).forEach(function (id) { hit[id] = 1; }); });
    var ids = Object.keys(hit);
    if (ids.length) { r[C.bb] = ids.join(', '); r[C.bbMode] = 'dc'; if (mode !== 'dc') { r[C.bbBy] = 'auto'; r[C.bbAt] = t; } st.dc++; return; }
    var codes = []; try { hangIn_(r[C.hang]).forEach(function (h) { if (h[0]) codes.push(String(h[0]).trim()); }); } catch (e) {}
    var day = dayNum_(r[C.ngay]), best = null, bestS = 0;
    if (codes.length) bbs.forEach(function (b) {
      if (b.day < day - 2 || b.day > day + 15) return;
      var n = 0; codes.forEach(function (c) { if (b.codes[c]) n++; });
      if (!n) return;
      var sc = n / codes.length + (b.cn && b.cn === r[C.cnNN] ? 0.3 : 0) - Math.abs(b.day - day) * 0.01;
      if (sc > bestS) { bestS = sc; best = b; }
    });
    if (best && bestS >= 0.5) { r[C.bb] = best.id; r[C.bbMode] = 'goiY'; st.goiY++; }
    else { r[C.bb] = ''; r[C.bbMode] = ''; st.no++; }
  });
  var a = C.bb + 1, n = C.canBB - C.bb + 1;
  if (data.length) sh.getRange(2, a, data.length, n).setValues(data.map(function (r) { return r.slice(C.bb, C.canBB + 1); }));
  return st;
}
function matchBB_(s) {
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try { var sh = phieuSheet_(), n = sh.getLastRow(); if (n < 2) return { dc: 0, goiY: 0, no: 0 };
    return matchBBInner_(sh, sh.getRange(2, 1, n - 1, COLS.length).getDisplayValues());
  } finally { lock.releaseLock(); }
}
/* Kế toán gán biên bản cho phiếu xuất. mode: 'tay' (gán số BB) | 'khong' (không cần) | 'xacNhan' (chấp nhận gợi ý) | '' (trả về tự động) */
function linkBB_(s, id, mode, bbIds) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var sh = phieuSheet_(), row = findRow_(sh, id);
    if (!row) throw new Error('Không tìm thấy phiếu ' + id);
    var r = sh.getRange(row, 1, 1, COLS.length - 1).getDisplayValues()[0];
    if (mode === 'tay') {
      var ids = String(bbIds || '').split(/[,;\s]+/).filter(String).map(function (x) { x = x.toUpperCase().replace(/^BB-?/, ''); return 'BB-' + (/^\d+$/.test(x) ? ('000' + x).slice(-Math.max(4, x.length)) : x); });
      ids.forEach(function (b) { if (!findRow_(sh, b)) throw new Error('Không có biên bản ' + b + ' (bấm Đồng bộ biên bản trước)'); });
      if (!ids.length) throw new Error('Nhập số biên bản');
      r[C.bb] = ids.join(', '); r[C.bbMode] = 'tay';
    } else if (mode === 'xacNhan') { if (!r[C.bb]) throw new Error('Không có gợi ý'); r[C.bbMode] = 'tay'; }
    else if (mode === 'khong') { r[C.bb] = ''; r[C.bbMode] = 'khong'; }
    else { r[C.bb] = ''; r[C.bbMode] = ''; }
    r[C.bbBy] = s.user; r[C.bbAt] = now_();
    sh.getRange(row, C.bb + 1, 1, 4).setValues([r.slice(C.bb, C.bb + 4)]);
    log_(s.user, 'bienBan_' + (mode || 'auto'), id, r[C.bb]);
  } finally { lock.releaseLock(); }
  if (!mode) matchBB_(s);
  var sh2 = phieuSheet_(), row2 = findRow_(sh2, id);
  return rowObj_(sh2.getRange(row2, 1, 1, COLS.length - 1).getDisplayValues()[0].concat(['']), false);
}

/* ---------------- Biên bản (Google Sheet Handover of asset) ---------------- */
function bbSheet_(c) {
  var s = SpreadsheetApp.openById(c.BB_SHEET_ID);
  return s.getSheetByName(c.BB_TAB) || s.getSheets()[0];
}
function syncBB_(s) {
  var c = cfg_(), sh = bbSheet_(c), v = sh.getDataRange().getDisplayValues();
  if (v.length < 2) return { add: 0, upd: 0 };
  var h = v[0].map(function (x) { return String(x).trim().toLowerCase(); });
  var col = function (name) { return h.indexOf(name.toLowerCase()); };
  var I = { no: col('No'), date: col('Date'), dc: col('DC'), store: col('Store'),
    hoName: col('Hand over name'), hoDept: col('Hand over dept'), hoPhone: col('Hand over phone'),
    rvName: col('Receive name'), rvDept: col('Receive dept'), rvPhone: col('Receive phone'),
    item: col('Item'), unit: col('Unit'), code: col('Code'), qty: col('Qty'), serial: col('Serial') };
  if (I.no < 0) throw new Error('Không thấy cột "No" trong sheet biên bản');
  var g = {}, order = [];
  for (var i = 1; i < v.length; i++) {
    var r = v[i], no = String(r[I.no] || '').trim(); if (!no) continue;
    var id = 'BB-' + no;
    if (!g[id]) {
      order.push(id);
      var cnNN = branchOf_(r[I.rvDept]) || '';
      g[id] = { id: id, loai: 'B', ngay: normDate_(r[I.date]), khoXuat: r[I.store] || r[I.hoDept] || '', khoNhan: r[I.rvDept] || '',
        cnTK: branchOf_(r[I.store] + ' ' + r[I.hoDept]) || 'HQ', cnNN: cnNN, nguoiNhan: r[I.rvName] || '',
        nguoiTao: r[I.hoName] || '', lyDo: 'Biên bản bàn giao', dc: r[I.dc] || '',
        tkTen: r[I.hoName] || '', tkPhone: r[I.hoPhone] || '', nnTen: r[I.rvName] || '', nnPhone: r[I.rvPhone] || '', hang: [] };
    }
    g[id].hang.push([r[I.code] || '', r[I.item] || '', r[I.unit] || '', r[I.qty] || '', r[I.serial] || '']);
  }
  var res = importPhieu_(s, order.map(function (k) { return g[k]; }), 'Biên bản');
  res.bb = order.length;
  return res;
}
function normDate_(x) {
  x = String(x || '').trim();
  var m = x.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
  m = x.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  return x.slice(0, 10);
}
/* Nhận diện chi nhánh từ tên kho / phòng ban (dùng chung với trình duyệt) */
function branchOf_(t) {
  t = String(t || '').toUpperCase();
  if (/OUEST\s*1|OUE01|OUE1|OUEST1/.test(t)) return 'OUE01';
  if (/OUEST\s*2|OUE02|OUE2|OUEST2/.test(t)) return 'OUE02';
  if (/OUEST\s*3|OUE03|OUE3|OUEST3/.test(t)) return 'OUE03';
  if (/NORD\s*OUEST|\bNOT\b|NOT_|NOT'S/.test(t)) return 'NOT';
  if (/ARTIBONITE|\bART\b|ART_|ART'S/.test(t)) return 'ART';
  if (/CENTRE|\bCEN\b|CEN_|CEN'S/.test(t)) return 'CEN';
  if (/\bSUD\b|SUD_|SUD'S/.test(t)) return 'SUD';
  if (/NORD|\bNOR\b|NOR_|NOR'S|MADELINE/.test(t)) return 'NOR';
  return '';
}

/* ---------------- Danh bạ (WhatsApp) ---------------- */
function contacts_(s) {
  return rows_(sheet_('DanhBa', CONTACT_COLS), CONTACT_COLS.length).map(function (r) {
    return { chiNhanh: r[0], ten: r[1], vaiTro: r[2], phone: s.guest ? '' : r[3], lang: r[4] || 'ht', chinh: r[5] === '1' };
  });
}
function syncContacts_(s) { return syncContactsInner_(); }
function syncContactsInner_() {
  var c = cfg_(), src = SpreadsheetApp.openById(c.BB_SHEET_ID).getSheetByName(c.BB_CONTACT_TAB);
  if (!src) return { add: 0 };
  var v = src.getDataRange().getDisplayValues(), sh = sheet_('DanhBa', CONTACT_COLS), have = {};
  rows_(sh, CONTACT_COLS.length).forEach(function (r) { have[(r[0] + '|' + r[1]).toLowerCase()] = 1; });
  var add = [], firstTK = {};
  rows_(sh, CONTACT_COLS.length).forEach(function (r) { if (r[2] === 'ThuKho' && r[5] === '1') firstTK[r[0]] = 1; });
  for (var i = 1; i < v.length; i++) {
    var name = v[i][0], dept = v[i][1], pos = v[i][2], phone = v[i][4];
    if (!name || !dept) continue;
    var cn = branchOf_(dept) || String(dept).toUpperCase();
    if ((cn + '|' + name).toLowerCase() in have) continue;
    var role = /storekeeper/i.test(pos) ? 'ThuKho' : 'TaiSan';
    var chinh = role === 'ThuKho' && !firstTK[cn] && /equipment/i.test(pos) ? '1' : '';
    if (chinh) firstTK[cn] = 1;
    add.push([cn, name, role, phone, 'ht', chinh]);
  }
  if (!('hq|jeffrey alexander fanfan' in have)) add.push(['HQ', 'Jeffrey Alexander Fanfan', 'ThuKho', '41418888', 'ht', '1']);
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, CONTACT_COLS.length).setNumberFormat('@').setValues(add);
  return { add: add.length };
}
function khoList_(s) {
  var c = CacheService.getScriptCache(), raw = c.get('khoList');
  if (raw) return JSON.parse(raw);
  var out = [];
  try {
    var cf = cfg_(), sh = SpreadsheetApp.openById(cf.BB_SHEET_ID).getSheetByName(cf.BB_KHO_TAB || 'MaKho');
    if (sh) sh.getDataRange().getDisplayValues().slice(1).forEach(function (r) { if (/^NATCOM_/i.test(String(r[0]).trim())) out.push([String(r[0]).trim().toUpperCase(), String(r[1] || '').trim()]); });
  } catch (e) {}
  if (!out.length) out = KHO_DEFAULT;
  c.put('khoList', JSON.stringify(out), 3600);
  return out;
}
function normKho_(t) { return String(t || '').toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim(); }
function dumezCode_(name, list) {
  var t = String(name || '').trim(), m = t.match(/^NATCOM_[A-Z0-9_ ]+?(?=\s*[·\-–]|$)/i);
  if (m) return m[0].trim().toUpperCase();
  var n = normKho_(t);
  for (var i = 0; i < list.length; i++) if (normKho_(list[i][1]) === n || normKho_(list[i][0]) === n) return list[i][0];
  return '';
}
/* Xóa các phiếu nhập/xuất không thuộc kho Dumez NATCOM_ (import trước khi có bộ lọc) */
function pruneNonDumez_(s, confirm) {
  if (String(confirm || '').trim().toUpperCase() !== 'XOA') throw new Error('Gõ XOA để xác nhận');
  var list = khoList_(s), lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var sh = phieuSheet_(), n = sh.getLastRow(); if (n < 2) return { removed: 0, kept: 0 };
    var rng = sh.getRange(2, 1, n - 1, COLS.length), data = rng.getDisplayValues();
    var keep = data.filter(function (r) {
      if (r[C.loai] === 'X') return !!dumezCode_(r[C.khoXuat], list);
      if (r[C.loai] === 'N') return !!dumezCode_(r[C.khoNhan], list);
      return true;
    });
    if (keep.length) { sh.getRange(2, 1, keep.length, COLS.length).setNumberFormat('@').setValues(keep); SpreadsheetApp.flush(); }
    if (keep.length < data.length) sh.getRange(keep.length + 2, 1, data.length - keep.length, COLS.length).clearContent();
    log_(s.user, 'xoaPhieuNgoaiDumez', '', (data.length - keep.length) + ' phiếu');
    return { removed: data.length - keep.length, kept: keep.length };
  } finally { lock.releaseLock(); }
}
function logRemind_(s, ten, phone, ids) {
  log_(s.user, 'nhacWhatsApp', '', ten + ' (' + phone + '): ' + (ids || []).join(', '));
  return true;
}

/* Admin xóa toàn bộ dữ liệu phiếu (dùng khi chạy thử). Giữ lại người dùng, cài đặt, danh bạ. */
function clearAll_(s, confirm, withFiles) {
  if (String(confirm || '').trim().toUpperCase() !== 'XOA') throw new Error('Gõ XOA để xác nhận');
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    var sh = phieuSheet_(), n = sh.getLastRow(), rows = Math.max(0, n - 1), files = 0;
    if (rows) sh.getRange(2, 1, rows, COLS.length).clearContent();
    if (withFiles) {
      var it = DriveApp.getFolderById(cfg_().FOLDER_ID).getFolders();
      while (it.hasNext()) { var f = it.next(); if (/^\d{4}-\d{2}$/.test(f.getName())) { f.setTrashed(true); files++; } }
    }
    log_(s.user, 'xoaToanBo', '', rows + ' phiếu' + (withFiles ? ', ' + files + ' thư mục file' : ''));
    return { rows: rows, folders: files };
  } finally { lock.releaseLock(); }
}

/* Chạy tay 1 lần trong Apps Script để cấp quyền (Drive, Sheet). */
function caiDatLanDau() {
  ensureSetup_();
  Logger.log('Sheet dữ liệu: ' + ss_().getUrl());
}

/* ===== Kiểm tra phiên đăng nhập trang chủ AssetHome (24/12/2026) =====
   Tool chỉ trả dữ liệu cho người đã đăng nhập trang chủ và được cấp quyền tool này.
   Đọc thẳng Google Sheet "Home Web" (cùng tài khoản chủ), không cần khóa bí mật trong mã. */
var QLTS_HOME = '1pU9gkyYcVsawNL8U0Ck2kvjwCp6wwWr9C7cMMxWSodM';
function qlts_(token, app) {
  token = String(token || '');
  if (token.length < 40 || token.length > 120) return null;
  var c = CacheService.getScriptCache(), k = 'ql_' + token, raw = c.get(k), u = null;
  if (raw) u = JSON.parse(raw);
  else {
    var ss = SpreadsheetApp.openById(QLTS_HOME), s = ss.getSheetByName('Sessions').getDataRange().getValues(), name = '';
    for (var i = 1; i < s.length; i++) if (s[i][0] === token && new Date(s[i][3]) > new Date()) { name = String(s[i][1]).toLowerCase(); break; }
    if (!name) return null;
    ss.getSheetByName('Users').getDataRange().getValues().slice(1).forEach(function (r) {
      if (String(r[0]).toLowerCase() === name && !(r[7] === false || String(r[7]).toUpperCase() === 'FALSE')) u = { user: name, name: String(r[3] || name), role: String(r[4]), apps: String(r[5] || ''), canImport: r[6] === true || String(r[6]).toUpperCase() === 'TRUE' };
    });
    if (!u) return null;
    c.put(k, JSON.stringify(u), 300);
  }
  return u.role === 'admin' || u.apps === '*' || u.apps.split(',').indexOf(app) >= 0 ? u : null;
}
