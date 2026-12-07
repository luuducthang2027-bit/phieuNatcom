/* ============ IMPORT FILE HỆ THỐNG, BÁO CÁO, CÀI ĐẶT ============ */
function branchOf(t) {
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
const KHO_FALLBACK = [['NATCOM_ROTATIONAL2', "Natcom Company' recall, Reuse warehouse Stock/Kho thu hồi, tái sử dụng Laplain"], ['NATCOM_KCS', "Natcom Company's KCS, Damaged Stock"],
  ['NATCOM_BROKEN', "Natcom Company's Broken Stock"], ['NATCOM_NEW', 'Stocks DUMEZ'], ['NATCOM_HO_TOOLS AND OFFICE_ROTATIONAL', "Stock Recall at Head Office Natcom's tool and office"],
  ['NATCOM_TOOLS AND OFFICE', "Natcom Company's tool and office stock"], ['NATCOM_ROTATIONAL1', "Natcom Company' Reuse Stock"], ['NATCOM_NOC', 'Stocks.NOC\\Kho NOC'],
  ['NATCOM_ROTATIONAL_NOC', "Natcom Company' recall stock for SOS"], ['NATCOM_HO_TOOLS AND OFFICE', "Head Office Natcom's tool and office stock"]];
const normKho = (t) => String(t || '').toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();
/* Mã kho Dumez NATCOM_ từ tên kho; '' nếu không thuộc kho Dumez */
function dumezCode(name) {
  const t = String(name || '').trim(), m = t.match(/^NATCOM_[A-Z0-9_ ]+?(?=\s*[·\-–]|$)/i);
  if (m) return m[0].trim().toUpperCase();
  const n = normKho(t), list = (S.kho && S.kho.length) ? S.kho : KHO_FALLBACK;
  const hit = list.find(k => normKho(k[1]) === n || normKho(k[0]) === n);
  return hit ? hit[0] : '';
}
const khoLabel = (code, name) => code === String(name || '').trim().toUpperCase() ? code : code + ' · ' + name;
const IMP = {
  dateOf(v) {
    if (v == null || v === '') return '';
    if (typeof v === 'number') { const d = XLSX.SSF.parse_date_code(v); return d ? d.y + '-' + pad(d.m) + '-' + pad(d.d) : ''; }
    if (v instanceof Date) return ymd(v);
    const s = String(v).trim();
    let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return m[1] + '-' + pad(m[2]) + '-' + pad(m[3]);
    m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return m[3] + '-' + pad(m[2]) + '-' + pad(m[1]);
    return s.slice(0, 10);
  },
  async parse(file) {
    await loadScript(LIB.xlsx);
    const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
    const A = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1, raw: true, defval: '' });
    const low = (r) => r.map(x => String(x).trim().toLowerCase().replace(/\s+/g, ' '));
    const h = A.findIndex(r => { const L = low(r); return L.includes('no') && L.some(x => x === 'equipment name'); });
    if (h < 0) throw new Error(file.name + ': không thấy dòng tiêu đề (No, Equipment name…)');
    const H = low(A[h]);
    const col = (...n) => { for (const x of n) { const i = H.indexOf(x); if (i >= 0) return i; } return -1; };
    const kind = col('inport note code', 'import note code') >= 0 ? 'N' : (col('export code') >= 0 && col('stock out') >= 0 ? 'X' : '');
    if (!kind) throw new Error(file.name + ': không nhận ra file Import_Summary hay Export_Summary');
    const I = kind === 'N'
      ? { id: col('inport note code', 'import note code'), ngay: col('date import'), kho: col('import warehouse'), from: col('withdraw from unit'), tao: col('creator'), lyDo: col('reason'), dc: col('export request'),
          ma: col('equipment code'), ten: col('equipment name'), dvt: col('unit'), sl: col('quantity real import') }
      : { id: col('export code'), ngay: col('date out'), kho: col('stock out'), to: col('stock receiver'), grp: col('group receiver'), nn: col('recipient'), tao: col('creator'), lyDo: col('reason'), dc: col('interpretation'),
          ma: col('equipment code'), ten: col('equipment name'), dvt: col('unit'), sl: col('quantity real export') };
    const map = {}, order = [], skip = new Set();
    for (let r = h + 1; r < A.length; r++) {
      const row = A[r], id = String(row[I.id] || '').trim();
      if (!isSlipCode(id)) continue;
      let p = map[id];
      if (!p) {
        if (skip.has(id)) continue;
        const code = dumezCode(row[I.kho]);
        if (!code) { skip.add(id); continue; }   // chỉ kho Dumez NATCOM_
        if (kind === 'N') {
          p = { id, loai: 'N', ngay: this.dateOf(row[I.ngay]), khoNhan: khoLabel(code, row[I.kho]), khoXuat: row[I.from] || '', cnTK: code, cnNN: '',
            nguoiTao: row[I.tao], lyDo: row[I.lyDo], dc: row[I.dc], hang: [] };
        } else {
          const to = row[I.to] || row[I.grp] || '';
          p = { id, loai: 'X', ngay: this.dateOf(row[I.ngay]), khoXuat: khoLabel(code, row[I.kho]), khoNhan: to, cnTK: code, cnNN: (dumezCode(to) ? 'HQ' : branchOf(to)) || (to ? 'HQ' : ''),
            nguoiNhan: row[I.nn], nguoiTao: row[I.tao], lyDo: row[I.lyDo], dc: row[I.dc], hang: [] };
        }
        map[id] = p; order.push(id);
      }
      p.hang.push([String(row[I.ma] || ''), String(row[I.ten] || '').slice(0, 300), String(row[I.dvt] || ''), row[I.sl], '']);
    }
    return { kind, list: order.map(k => map[k]), lines: A.length - h - 1, skipped: skip.size };
  },
  async run(files, out) {
    const log = (m) => { out.insertAdjacentHTML('beforeend', '<div style="font-size:13px;margin:4px 0">' + m + '</div>'); };
    for (const f of files) {
      try {
        log('⏳ ' + esc(f.name) + ' – ' + t('importing'));
        const r = await this.parse(f);
        let add = 0, upd = 0, last = null;
        for (let i = 0; i < r.list.length; i += 250) {
          const res = await api('importPhieu', r.list.slice(i, i + 250), f.name);
          add += res.add; upd += res.upd; last = res;
        }
        log('✅ <b>' + esc(f.name) + '</b> (' + t(r.kind) + '): ' + r.list.length + ' ' + t('nPhieu') + ' · +' + add + ' ' + t('added') + ', ' + upd + ' ' + t('updated') +
          (r.skipped ? '<br><span style="color:var(--mut)">↷ ' + t('skipNotDumez').replace('{n}', r.skipped) + '</span>' : ''));
        if (r.kind === 'X' && last) log('📋 ' + t('bbTitle') + ': ' + last.bbKhop + ' ' + t('bbByDc') + ' · ' + last.bbGoiY + ' ' + t('bbSugN').toLowerCase() + ' · ' + last.bbNo + ' ' + t('bbMissing').toLowerCase());
      } catch (e) { log('❌ ' + esc(f.name) + ': ' + esc(e.message)); }
    }
    await loadRows();
  }
};

/* ---------- Báo cáo ---------- */
const REP = {
  tab: 'ov',
  render(view) {
    const tabs = [['ov', t('repOverview')], ['pp', t('repPeople')], ['nbb', t('repNoBB')], ['late', t('repLate')], ['bb', t('repBB')]];
    view.innerHTML = '<div class="tabs" role="tablist">' + tabs.map(x => '<button data-tab="' + x[0] + '" class="' + (this.tab === x[0] ? 'on' : '') + '">' + x[1] + '</button>').join('') + '</div>' +
      '<div style="font-size:12px;color:var(--mut);margin-bottom:10px">' + dmy(S.from) + ' – ' + dmy(S.to) + ' · ' + S.rows.length + ' ' + t('nPhieu') + '</div><div id="rep"></div>' +
      '<button class="btn sec full" id="xls" style="margin-top:12px">' + t('exportXls') + '</button>';
    $$('[data-tab]', view).forEach(b => b.onclick = () => { this.tab = b.dataset.tab; this.render(view); });
    $('#xls').onclick = () => this.excel();
    const el = $('#rep');
    if (this.tab === 'ov') el.innerHTML = this.overview();
    if (this.tab === 'pp') { el.innerHTML = this.people(); this.bindPeople(el); }
    if (this.tab === 'nbb') { el.innerHTML = this.noBB(); this.bindNoBB(el); }
    if (this.tab === 'late') { el.innerHTML = this.rowsList(S.rows.filter(r => r.late).sort((a, b) => b.days - a.days)); this.bindRows(el); }
    if (this.tab === 'bb') { el.innerHTML = this.rowsList(S.rows.filter(r => r.loai === 'B' && !r.done)); this.bindRows(el); }
  },
  overview() {
    const R = S.rows, n = R.length || 1, du = R.filter(r => r.done).length, cho = R.filter(r => r.tk && !r.done).length, thieu = R.filter(r => !r.tk).length, late = R.filter(r => r.late).length;
    const pct = (a) => Math.round(a / n * 100);
    const type = ['X', 'N', 'B'].map(k => { const a = R.filter(r => r.loai === k), d = a.filter(r => r.done).length; return [k, a.length, a.length ? Math.round(d / a.length * 100) : 0]; });
    const miss = R.filter(r => !r.done), b = [[0, 2], [3, 6], [7, 15], [16, 1e9]].map(([a, z]) => miss.filter(r => r.days >= a && r.days <= z).length);
    return '<div class="kpi" style="margin-bottom:12px">' +
      [[R.length, t('total'), 'var(--ink)'], [du, t('stDu'), 'var(--green)'], [cho, t('stCho'), 'var(--amber)'], [thieu, t('stThieuTK'), 'var(--red)']].map(x => '<div><b style="color:' + x[2] + '">' + x[0] + '</b><span>' + x[1] + '</span></div>').join('') + '</div>' +
      '<div class="box"><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:13px">' + t('rate') + '</b><b style="font-size:24px;color:var(--green)">' + pct(du) + '%</b></div>' +
      '<div class="bar" style="margin:10px 0"><div style="width:' + pct(du) + '%;background:var(--green)"></div><div style="width:' + pct(cho) + '%;background:#E0A93B"></div><div style="width:' + pct(thieu) + '%;background:var(--red)"></div></div>' +
      '<div style="font-size:12px;color:var(--mut)">' + t('late') + ': <b style="color:var(--red)">' + late + '</b> · ' + t('hanTK') + ': ' + S.cfg.HAN_TK + ' · ' + t('hanNN') + ': ' + S.cfg.HAN_NN + '</div></div>' +
      '<div class="box"><h3>' + t('byType') + '</h3>' + type.map(x => '<div style="display:grid;grid-template-columns:90px 1fr 70px;gap:8px;align-items:center;font-size:13px;margin:6px 0"><span>' + t(x[0]) + ' (' + x[1] + ')</span><div class="bar" style="height:10px"><div style="width:' + x[2] + '%;background:var(--blue)"></div></div><b style="text-align:right">' + x[2] + '%</b></div>').join('') + '</div>' +
      '<div class="box"><h3>' + t('aging') + '</h3><div class="kpi">' + [['0–2', b[0], '#FDF3DC', '#8A5A00'], ['3–6', b[1], '#FDE8DF', '#C2410C'], ['7–15', b[2], '#FDE8DF', '#9A2E06'], ['>15', b[3], '#F6D5CB', '#7A2405']]
        .map(x => '<div style="background:' + x[2] + ';border:none;text-align:center"><b style="color:' + x[3] + '">' + x[1] + '</b><span>' + x[0] + ' ' + t('days') + '</span></div>').join('') + '</div></div>';
  },
  groups() {
    const g = {};
    S.rows.filter(r => !r.done).forEach(r => {
      const which = !r.tk ? 'tk' : 'nn';
      const p = responsible(r, which) || { ten: '?', phone: '' };
      const key = which + '|' + (waPhone(p.phone) || p.ten);
      if (!g[key]) g[key] = { which, p, rows: [] };
      g[key].rows.push(r);
    });
    return Object.values(g).map(x => (x.late = x.rows.filter(r => r.late).length, x)).sort((a, b) => b.late - a.late || b.rows.length - a.rows.length);
  },
  people() {
    this._g = this.groups();
    if (!this._g.length) return '<div class="box" style="text-align:center;color:var(--mut)">' + t('stDu') + ' ✓</div>';
    return this._g.map((x, i) => '<div class="prow"><div class="f"><b>' + esc(x.p.ten) + '</b><small>' + [x.which === 'tk' ? t('tkSlip') : t('nnSlip'), x.p.chiNhanh, x.p.phone].filter(Boolean).map(esc).join(' · ') + '</small>' +
      '<small>' + t('owe') + ' <b style="color:var(--ink)">' + x.rows.length + '</b>' + (x.late ? ' · <b style="color:var(--red)">' + x.late + ' ' + t('lateN') + '</b>' : '') + '</small></div>' +
      (x.p.phone ? '<div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end"><select class="inp" data-wl="' + i + '" style="height:34px;width:auto;font-size:12px;padding:0 6px" aria-label="' + t('msgLang') + '">' +
        ['ht', 'en', 'vi'].map(l => '<option value="' + l + '"' + ((x.p.lang || 'ht') === l ? ' selected' : '') + '>' + l.toUpperCase() + '</option>').join('') + '</select>' +
        '<button class="btn wa" style="height:38px;font-size:13px" data-wa="' + i + '">' + ICON.wa + 'WhatsApp</button></div>' : '<small style="max-width:120px;text-align:right">' + t('noPhone') + '</small>') + '</div>').join('');
  },
  bindPeople(el) {
    $$('[data-wa]', el).forEach(b => b.onclick = () => {
      const x = this._g[+b.dataset.wa], lang = $('[data-wl="' + b.dataset.wa + '"]', el).value;
      const rows = x.rows.slice().sort((a, b2) => b2.days - a.days);
      window.open(waLink(x.p.phone, waText(rows, x.which, lang, x.p.ten)), '_blank');
      api('logRemind', x.p.ten, x.p.phone, rows.map(r => r.id)).catch(() => {});
    });
  },
  noBB() {
    const X = S.rows.filter(r => r.needBB), has = X.filter(r => r.hasBB).length, sug = X.filter(r => r.sugBB).length, owe = X.filter(r => r.oweBB), late = owe.filter(r => r.lateBB).length;
    const g = {};
    owe.forEach(r => {
      const key = r.khoXuat || r.cnTK || '?';
      if (!g[key]) g[key] = { kho: key, p: responsible(r, 'tk') || { ten: '?', phone: '' }, rows: [] };
      g[key].rows.push(r);
    });
    this._nb = Object.values(g).map(x => { x.late = x.rows.filter(r => r.lateBB).length; x.max = Math.max(...x.rows.map(r => r.days)); x.rows.sort((a, b) => b.days - a.days); return x; })
      .sort((a, b) => b.late - a.late || b.rows.length - a.rows.length);
    let h = '<div class="kpi" style="margin-bottom:12px">' + [[X.length, t('bbNeed'), 'var(--ink)'], [has, t('bbHas'), 'var(--green)'], [sug, t('bbSugN'), 'var(--amber)'], [late, t('bbLate'), 'var(--red)']]
      .map(x => '<div><b style="color:' + x[2] + '">' + x[0] + '</b><span>' + x[1] + '</span></div>').join('') + '</div>' +
      '<p style="font-size:12px;color:var(--mut);margin:0 0 10px">' + t('bbHint2') + ' ' + t('hanBB') + ': ' + (S.cfg.HAN_BB || 2) + '</p>';
    if (!this._nb.length) return h + '<div class="box" style="text-align:center;color:var(--green)">✓ ' + t('bbHas') + '</div>';
    h += this._nb.map((x, i) => '<div class="box" style="padding:0;overflow:hidden"><div style="padding:12px 14px;display:flex;gap:10px;align-items:center">' +
      '<div style="flex:1;min-width:0"><b style="font-size:14px">' + esc(x.kho) + '</b><div style="font-size:12px;color:var(--mut)">' + t('bbStore') + ': ' + esc(x.p.ten) + (x.p.phone ? ' · ' + esc(x.p.phone) : '') + '</div>' +
      '<div style="font-size:12px;margin-top:2px">' + t('bbOwe') + ' <b>' + x.rows.length + '</b>' + (x.late ? ' · <b style="color:var(--red)">' + x.late + ' ' + t('lateN') + '</b>' : '') + ' · ' + t('oldest') + ' ' + x.max + ' ' + t('days') + '</div></div>' +
      (x.p.phone ? '<div style="display:flex;flex-direction:column;gap:6px;align-items:flex-end"><select class="inp" data-nwl="' + i + '" style="height:34px;width:auto;font-size:12px;padding:0 6px" aria-label="' + t('msgLang') + '">' +
        ['ht', 'en', 'vi'].map(l => '<option value="' + l + '"' + ((x.p.lang || 'ht') === l ? ' selected' : '') + '>' + l.toUpperCase() + '</option>').join('') + '</select>' +
        '<button class="btn wa" style="height:38px;font-size:13px" data-nwa="' + i + '">' + ICON.wa + 'WhatsApp</button></div>' : '') + '</div>' +
      '<details' + (i < 2 ? ' open' : '') + '><summary style="cursor:pointer;padding:8px 14px;font-size:13px;font-weight:600;color:var(--priD);border-top:1px solid var(--line)">' + x.rows.length + ' ' + t('nPhieu') + '</summary><div>' + x.rows.slice(0, 200).map(r => '<div style="display:flex;gap:8px;align-items:center;padding:8px 14px;border-bottom:1px solid #EEF1F4">' +
        '<a href="#" data-open="' + esc(r.id) + '" style="flex:1;min-width:0;text-decoration:none;color:var(--ink)"><b style="font-size:13px">' + esc(r.id) + '</b>' +
        '<div style="font-size:12px;color:var(--mut);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + dmy(r.ngay) + ' · ' + esc(r.nguoiNhan || r.khoNhan || '') + '</div>' +
        (r.sugBB ? '<div style="font-size:12px;color:#8A5A00;font-weight:600">' + t('bbSuggest') + ': ' + esc(r.bb) + '</div>' : '') + '</a>' +
        (r.sugBB && canEdit() ? '<button class="btn green" style="height:36px;font-size:12px;padding:0 10px" data-cf="' + esc(r.id) + '">✓ ' + t('bbConfirm') + '</button>' : '') +
        '<b style="font-size:12px;white-space:nowrap;color:' + (r.lateBB ? 'var(--red)' : '#8A5A00') + '">' + r.days + ' ' + t('days') + '</b></div>').join('') + '</div></details></div>').join('');
    return h;
  },
  bindNoBB(el) {
    $$('[data-open]', el).forEach(a => a.onclick = (e) => { e.preventDefault(); openDetail(a.dataset.open); });
    $$('[data-nwa]', el).forEach(b => b.onclick = (e) => {
      e.preventDefault();
      const x = this._nb[+b.dataset.nwa], lang = $('[data-nwl="' + b.dataset.nwa + '"]', el).value, L = I18N[lang] || I18N.vi;
      const head = L.waGreet + ' ' + (x.p.ten || '') + ',\n' + L.waBodyBB.replace('{n}', x.rows.length);
      const lines = x.rows.slice(0, 40).map(r => '- ' + r.id + ' (' + dmy(r.ngay) + ', ' + L.waLate + ' ' + r.days + ' ' + L.days + ')');
      window.open(waLink(x.p.phone, head + '\n' + lines.join('\n') + (x.rows.length > 40 ? '\n…+' + (x.rows.length - 40) : '') + '\n' + L.waEnd), '_blank');
      api('logRemind', x.p.ten + ' [BB]', x.p.phone, x.rows.map(r => r.id)).catch(() => {});
    });
    $$('[data-cf]', el).forEach(b => b.onclick = async () => {
      b.disabled = true;
      try { const o = await api('linkBB', b.dataset.cf, 'xacNhan', ''); updateRow(o); toast(t('saved') + ' · ' + o.id); this.render($('#view')); } catch (e) { toast(e.message, 1); b.disabled = false; }
    });
  },
  rowsList(rows) {
    if (!rows.length) return '<div class="box" style="text-align:center;color:var(--mut)">✓</div>';
    return rows.slice(0, 300).map(r => '<div class="prow" data-open="' + esc(r.id) + '" style="cursor:pointer"><div class="f"><b>' + esc(r.id) + '</b> <span class="badge b' + r.loai + '">' + t(r.loai) + '</span>' +
      '<small>' + esc((r.khoXuat || '') + ' → ' + (r.nguoiNhan || r.nnTen || r.khoNhan || '')) + ' · ' + dmy(r.ngay) + '</small>' + statusHtml(r) + '</div><b style="color:var(--red);white-space:nowrap">' + r.days + ' ' + t('days') + '</b></div>').join('');
  },
  bindRows(el) { $$('[data-open]', el).forEach(a => a.onclick = () => openDetail(a.dataset.open)); },
  async excel() {
    await loadScript(LIB.xlsx);
    const st = { du: t('stDu'), thieuTK: t('stThieuTK'), quaTK: t('stQuaTK'), cho: t('stCho'), quaNN: t('stQuaNN') };
    const data = S.rows.map(r => {
      const w = !r.tk ? 'tk' : 'nn', p = r.done ? null : responsible(r, w);
      return { [t('nPhieu')]: r.id, Loai: t(r.loai), [t('ngay')]: r.ngay, [t('khoXuat')]: r.khoXuat, [t('khoNhan')]: r.khoNhan, [t('nguoiNhan')]: r.nguoiNhan || r.nnTen,
        [t('tkSlip')]: r.tk, [t('tkSlip') + ' by']: r.tkBy, [t('nnSlip')]: r.need ? r.nn : t('notNeed'), [t('nnSlip') + ' by']: r.nnBy,
        TrangThai: st[r.st], [t('days')]: r.days, [t('bbTitle')]: r.loai !== 'X' ? '' : (r.bbMode === 'khong' || r.canBB !== '1' ? t('bbNotNeed') : (r.hasBB ? r.bb : (r.sugBB ? '? ' + r.bb : t('bbMissing')))), [t('contact')]: p ? p.ten : '', WhatsApp: p ? p.phone : '', [t('note')]: r.ghiChu, [t('place')]: r.viTri };
    });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data), 'Phieu');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.filter((d, i) => !S.rows[i].done)), 'ConThieu');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.filter((d, i) => S.rows[i].oweBB)), 'NoBienBan');
    XLSX.writeFile(wb, 'BaoCao_Phieu_' + S.from + '_' + S.to + '.xlsx');
  }
};

/* ---------- Thêm: tài khoản, import, biên bản, quản trị ---------- */
const MORE = {
  async render(view) {
    const admin = S.me.role === 'admin', ed = canEdit(), c = S.cfg;
    const roleName = { admin: t('rAdmin'), ketoan: t('rKT'), xem: t('rXem'), cho: t('rCho'), khoa: t('rKhoa') };
    let h = '<div class="box"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px"><div><b>' + esc(S.me.ten || S.me.user) + '</b><div style="font-size:12px;color:var(--mut)">' + esc(S.me.user) + ' · ' + roleName[S.me.role] + '</div></div>' +
      '<button class="btn red" id="lo">' + t('logout') + '</button></div><div style="margin-top:12px">' + langBar() + '</div><button class="btn ghost full" id="cp">' + t('changePass') + '</button></div>';
    if (ed) h += '<div class="box"><h3>' + t('moreImport') + '</h3><p style="font-size:13px;color:var(--mut);margin:0 0 10px">' + t('importHint') + '</p><p style="font-size:13px;margin:0 0 10px;background:var(--priL);color:var(--priD);padding:8px 10px;border-radius:10px">' + t('dumezNote') + '</p><button class="btn full" id="imp">' + t('pickFiles') + '</button><div id="impOut"></div></div>' +
      '<div class="box"><h3>' + t('bbSync') + '</h3><p style="font-size:13px;color:var(--mut);margin:0 0 10px">' + t('bbHint') + '</p><button class="btn sec full" id="bb">↻ ' + t('bbSync') + '</button><button class="btn ghost full" id="rm" style="margin-top:8px">' + t('rematch') + '</button><div id="bbOut" style="font-size:13px;margin-top:6px"></div></div>';
    h += '<div class="box" style="display:flex;flex-direction:column;gap:8px">' +
      '<a class="btn ghost" target="_blank" rel="noopener" href="https://docs.google.com/spreadsheets/d/' + esc(c.SSID) + '/edit">' + t('dataSheet') + '</a>' +
      '<a class="btn ghost" target="_blank" rel="noopener" href="https://drive.google.com/drive/folders/' + esc(c.FOLDER_ID) + '">' + t('openDrive') + '</a>' +
      '<a class="btn ghost" target="_blank" rel="noopener" href="https://docs.google.com/spreadsheets/d/' + esc(c.BB_SHEET_ID) + '/edit">' + t('openSheet') + ' – Handover</a></div>';
    if (admin) h += '<div class="box"><h3>' + t('settings') + '</h3><div class="grid2">' +
      '<div><label class="lbl" for="cHT">' + t('hanTK') + '</label><input class="inp" id="cHT" type="number" min="0" value="' + c.HAN_TK + '"></div>' +
      '<div><label class="lbl" for="cHN">' + t('hanNN') + '</label><input class="inp" id="cHN" type="number" min="0" value="' + c.HAN_NN + '"></div>' +
      '<div><label class="lbl" for="cIM">' + t('idleMin') + '</label><input class="inp" id="cIM" type="number" min="1" value="' + c.IDLE_MIN + '"></div>' +
      '<div><label class="lbl" for="cHB">' + t('hanBB') + '</label><input class="inp" id="cHB" type="number" min="0" value="' + (c.HAN_BB || 2) + '"></div></div>' +
      '<label class="lbl" for="cBE" style="margin-top:10px">' + t('bbExclude') + '</label><input class="inp" id="cBE" value="' + esc(c.BB_EXCLUDE || '') + '">' +
      '<div class="lbl" style="margin-top:10px">' + t('canNN') + '</div>' + ['X', 'N', 'B'].map(k => '<label class="ck"><input type="checkbox" id="cN' + k + '"' + (c.CAN_NN[k] ? ' checked' : '') + '> ' + t(k) + '</label>').join('') +
      '<button class="btn full" id="cSave" style="margin-top:8px">' + t('save') + '</button></div>' +
      '<div class="box"><h3>' + t('users') + '</h3><div id="ul">' + t('loading') + '</div></div>' +
      '<div class="box"><h3>' + t('contacts') + '</h3><button class="btn sec full" id="syc">' + t('syncContacts') + '</button><div id="cl" style="margin-top:10px"></div>' +
      '<a style="font-size:13px" target="_blank" rel="noopener" href="https://docs.google.com/spreadsheets/d/' + esc(c.SSID) + '/edit">→ ' + t('dataSheet') + ' (tab DanhBa)</a></div>' +
      '<div class="box"><h3>' + t('pruneTitle') + '</h3><p style="font-size:13px;color:var(--mut);margin:0 0 8px">' + t('pruneHint') + '</p>' +
      '<button class="btn red full" id="prB">' + t('pruneBtn') + '</button></div>' +
      '<div class="box" style="border-color:var(--red)"><h3 style="color:var(--redD)">' + t('clearTitle') + '</h3><p style="font-size:13px;color:var(--mut);margin:0 0 8px">' + t('clearHint') + '</p>' +
      '<label class="ck"><input type="checkbox" id="clF"> ' + t('clearFiles') + '</label>' +
      '<label class="lbl" for="clT" style="margin-top:8px">' + t('clearType') + '</label><input class="inp" id="clT" autocomplete="off" autocapitalize="characters" placeholder="XOA">' +
      '<button class="btn red full" id="clB" style="margin-top:10px">' + t('clearBtn') + '</button></div>';
    view.innerHTML = h;
    bindLang(view, () => shell());
    $('#lo').onclick = () => doLogout();
    $('#cp').onclick = () => changePassDlg();
    if (ed) {
      $('#imp').onclick = () => {
        const inp = $('#fileIn'); inp.value = ''; inp.accept = '.xls,.xlsx,.csv'; inp.multiple = true;
        inp.onchange = () => { $('#impOut').innerHTML = ''; IMP.run(Array.from(inp.files), $('#impOut')); }; inp.click();
      };
      $('#rm').onclick = async () => {
        const o = $('#bbOut'); o.textContent = t('loading');
        try { const r = await api('matchBB'); o.innerHTML = '📋 ' + r.dc + ' ' + t('bbByDc') + ' · ' + r.goiY + ' ' + t('bbSugN').toLowerCase() + ' · ' + r.no + ' ' + t('bbMissing').toLowerCase(); loadRows(); }
        catch (e) { o.textContent = '❌ ' + e.message; }
      };
      $('#bb').onclick = async () => {
        const o = $('#bbOut'); o.textContent = t('loading');
        try { const r = await api('syncBB'); o.innerHTML = '✅ ' + r.bb + ' ' + t('B').toLowerCase() + ' · +' + r.add + ' ' + t('added') + ', ' + r.upd + ' ' + t('updated'); loadRows(); }
        catch (e) { o.textContent = '❌ ' + e.message; }
      };
    }
    if (admin) {
      $('#cSave').onclick = async () => {
        try {
          S.cfg = await api('setConfig', { HAN_TK: $('#cHT').value, HAN_NN: $('#cHN').value, IDLE_MIN: $('#cIM').value, HAN_BB: $('#cHB').value, BB_EXCLUDE: $('#cBE').value,
            CAN_NN_X: $('#cNX').checked ? '1' : '0', CAN_NN_N: $('#cNN').checked ? '1' : '0', CAN_NN_B: $('#cNB').checked ? '1' : '0' });
          toast(t('saved')); loadRows();
        } catch (e) { toast(e.message, 1); }
      };
      $('#syc').onclick = async () => { try { const r = await api('syncContacts'); S.contacts = await api('contacts'); toast('+' + r.add); this.contacts(); } catch (e) { toast(e.message, 1); } };
      $('#prB').onclick = async () => {
        if (!(await ask('<b>' + t('pruneBtn') + '?</b><br>' + t('pruneHint'), t('pruneBtn')))) return;
        try { const r = await api('pruneNonDumez', 'XOA'); toast(t('pruneDone') + ': ' + r.removed + ' · ' + t('kept') + ' ' + r.kept); await loadRows(); }
        catch (e) { toast(e.message, 1); }
      };
      $('#clB').onclick = async () => {
        if ($('#clT').value.trim().toUpperCase() !== 'XOA') return toast(t('clearType'), 1);
        if (!(await ask('<b style="color:var(--redD)">' + t('clearBtn') + '?</b><br>' + t('clearHint'), t('clearBtn')))) return;
        try {
          const r = await api('clearAll', 'XOA', $('#clF').checked);
          toast(t('clearDone') + ': ' + r.rows + ' ' + t('nPhieu') + (r.folders ? ' · ' + r.folders + ' folder' : ''));
          $('#clT').value = ''; await loadRows();
        } catch (e) { toast(e.message, 1); }
      };
      this.users(); this.contacts();
    }
  },
  async users() {
    const el = $('#ul'); if (!el) return;
    try {
      const us = await api('users');
      const opts = [['admin', t('rAdmin')], ['ketoan', t('rKT')], ['xem', t('rXem')], ['cho', t('rCho')], ['khoa', t('rKhoa')]];
      el.innerHTML = '<div class="scroll"><table class="t"><thead><tr><th>' + t('user') + '</th><th>' + t('role') + '</th><th></th></tr></thead><tbody>' +
        us.map(u => '<tr><td><b>' + esc(u.ten) + '</b><div style="font-size:12px;color:var(--mut)">' + esc(u.user) + (u.phone ? ' · ' + esc(u.phone) : '') + '</div></td>' +
          '<td><select class="inp" data-role="' + esc(u.user) + '" style="height:38px;font-size:13px;min-width:120px;' + (u.role === 'cho' ? 'border-color:#E0A93B' : '') + '"' + (u.user === 'admin' ? ' disabled' : '') + ' aria-label="' + t('role') + '">' +
          opts.map(o => '<option value="' + o[0] + '"' + (u.role === o[0] ? ' selected' : '') + '>' + o[1] + '</option>').join('') + '</select></td>' +
          '<td><button class="btn ghost" style="height:38px;font-size:12px" data-rp="' + esc(u.user) + '">' + t('resetPass') + '</button></td></tr>').join('') + '</tbody></table></div>';
      $$('[data-role]', el).forEach(s => s.onchange = async () => { try { await api('setUser', s.dataset.role, s.value); toast(t('saved')); } catch (e) { toast(e.message, 1); } });
      $$('[data-rp]', el).forEach(b => b.onclick = () => {
        const m = modal('<b>' + t('resetPass') + ' – ' + esc(b.dataset.rp) + '</b>', '<label class="lbl" for="rpv">' + t('newPass') + '</label><input class="inp" id="rpv" type="text" autocomplete="off">', '<button class="btn full" id="rpo">' + t('save') + '</button>');
        $('#rpo', m).onclick = async () => { try { await api('resetPass', b.dataset.rp, $('#rpv').value); closeModal(); toast(t('saved')); } catch (e) { toast(e.message, 1); } };
      });
    } catch (e) { el.textContent = e.message; }
  },
  contacts() {
    const el = $('#cl'); if (!el) return;
    const cs = S.contacts.slice().sort((a, b) => a.chiNhanh.localeCompare(b.chiNhanh));
    el.innerHTML = cs.length ? '<div class="scroll"><table class="t"><thead><tr><th>CN</th><th>' + t('fullName') + '</th><th>' + t('role') + '</th><th>WhatsApp</th></tr></thead><tbody>' +
      cs.map(c => '<tr><td>' + esc(c.chiNhanh) + '</td><td>' + esc(c.ten) + (c.chinh ? ' ★' : '') + '</td><td>' + esc(c.vaiTro) + '</td><td>' + esc(c.phone) + '</td></tr>').join('') + '</tbody></table></div>' : '';
  }
};
