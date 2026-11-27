/* ============ ĐỌC MÃ VẠCH, LÀM NÉT ẢNH, CAMERA, ĐÍNH KÈM, TÁCH PDF ============ */
const SLIP_RE = /^P[NX]K[A-Z]*(_[A-Z0-9]+)?\/\d{2}\/\d{6}$/i;
const isSlipCode = (c) => SLIP_RE.test(String(c || '').trim());

function newCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
function ctx2d(c) { return c.getContext('2d', { willReadFrequently: true }); }
function scaleCanvas(src, maxLong) {
  const k = Math.min(1, maxLong / Math.max(src.width, src.height));
  if (k >= 1) return src;
  const c = newCanvas(src.width * k, src.height * k), x = c.getContext('2d');
  x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c.width, c.height); return c;
}
function blobToB64(blob) {
  return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(',')[1]); r.onerror = no; r.readAsDataURL(blob); });
}
function canvasBlob(c, type, q) { return new Promise(ok => c.toBlob(ok, type || 'image/jpeg', q || 0.9)); }
async function blobToCanvas(blob, maxLong) {
  const bm = await createImageBitmap(blob, { imageOrientation: 'from-image' });
  const k = Math.min(1, (maxLong || 1e9) / Math.max(bm.width, bm.height));
  const c = newCanvas(bm.width * k, bm.height * k), x = c.getContext('2d');
  x.imageSmoothingQuality = 'high'; x.drawImage(bm, 0, 0, c.width, c.height); bm.close && bm.close();
  return c;
}
function thumbOf(c) { return scaleCanvas(c, 160).toDataURL('image/jpeg', 0.7); }

/* ---------- đọc mã vạch (Code128 trên phiếu) ---------- */
const BC = {
  async read(cv) {
    const out = new Set();
    // 1) BarcodeDetector có sẵn trên Android/Chrome
    if ('BarcodeDetector' in window) {
      try {
        const det = new BarcodeDetector({ formats: ['code_128', 'code_39', 'qr_code'] });
        (await det.detect(cv)).forEach(r => out.add(r.rawValue.trim()));
        if ([...out].some(isSlipCode)) return [...out];
      } catch (e) {}
    }
    // 2) ZXing (WebAssembly) – thử vùng đầu trang, phóng to nếu cần
    await loadScript(LIB.zxing);
    if (LIB.zxingWasm && !BC.prepared) { ZXingWASM.prepareZXingModule({ overrides: { locateFile: (p, pre) => p.endsWith('.wasm') ? LIB.zxingWasm : pre + p } }); BC.prepared = true; }
    const W = cv.width, H = cv.height;
    const regions = [[0, 0, 1, 0.34], [0, 0, 1, 0.55], [0, 0, 1, 1]];
    for (const [rx, ry, rw, rh] of regions) {
      for (const tw of [1654, 3308]) {
        const sw = W * rw, sh = H * rh, k = tw / sw;
        if (k > 3.3 && tw === 3308) continue;
        const c = newCanvas(sw * k, sh * k), x = ctx2d(c);
        x.imageSmoothingQuality = 'high'; x.drawImage(cv, rx * W, ry * H, sw, sh, 0, 0, c.width, c.height);
        try {
          const res = await ZXingWASM.readBarcodes(x.getImageData(0, 0, c.width, c.height), { formats: ['Code128', 'Code39', 'QRCode'], tryHarder: true, maxNumberOfSymbols: 4 });
          res.filter(r => r.isValid && r.text).forEach(r => out.add(r.text.trim()));
        } catch (e) {}
        if ([...out].some(isSlipCode)) return [...out];
      }
    }
    return [...out];
  }
};

/* ---------- làm nét tài liệu ---------- */
const ENH = {
  lapVar(c) { // độ nét: phương sai Laplacian trên ảnh nhỏ
    const s = scaleCanvas(c, 480), x = ctx2d(s), W = s.width, H = s.height, d = x.getImageData(0, 0, W, H).data;
    const g = new Float32Array(W * H);
    for (let i = 0, j = 0; i < d.length; i += 4, j++) g[j] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
    let sum = 0, sq = 0, n = 0;
    for (let y = 1; y < H - 1; y++) for (let xx = 1; xx < W - 1; xx++) {
      const i = y * W + xx, v = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - W] - g[i + W];
      sum += v; sq += v * v; n++;
    }
    const m = sum / n; return sq / n - m * m;
  },
  run(src, mode) {
    if (mode === 'goc') return src;
    const W = src.width, H = src.height, x = ctx2d(src), img = x.getImageData(0, 0, W, H), d = img.data;
    // nền giấy: thu nhỏ, lọc max để xóa chữ, nội suy lại
    const sw = Math.max(8, Math.round(W / 32)), sh = Math.max(8, Math.round(H / 32));
    const sm = newCanvas(sw, sh), sx = ctx2d(sm); sx.imageSmoothingQuality = 'high'; sx.drawImage(src, 0, 0, sw, sh);
    const sd = sx.getImageData(0, 0, sw, sh).data; let L = new Float32Array(sw * sh);
    for (let i = 0, j = 0; i < sd.length; i += 4, j++) L[j] = 0.299 * sd[i] + 0.587 * sd[i + 1] + 0.114 * sd[i + 2];
    for (let pass = 0; pass < 2; pass++) {
      const o = new Float32Array(L.length);
      for (let y = 0; y < sh; y++) for (let xx = 0; xx < sw; xx++) {
        let m = 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const yy = Math.min(sh - 1, Math.max(0, y + dy)), x2 = Math.min(sw - 1, Math.max(0, xx + dx));
          const v = L[yy * sw + x2]; if (v > m) m = v;
        }
        o[y * sw + xx] = m;
      }
      L = o;
    }
    const lut = new Uint8ClampedArray(256), bw = mode === 'bw';
    for (let v = 0; v < 256; v++) lut[v] = bw ? (v >= 200 ? 255 : 255 * Math.pow(v / 200, 2.2)) : (v >= 228 ? 255 : 255 * Math.pow(v / 228, 1.45));
    const fx = (sw - 1) / Math.max(1, W - 1), fy = (sh - 1) / Math.max(1, H - 1);
    for (let y = 0; y < H; y++) {
      const gy = y * fy, y0 = Math.floor(gy), y1 = Math.min(sh - 1, y0 + 1), ty = gy - y0;
      for (let xx = 0; xx < W; xx++) {
        const gx = xx * fx, x0 = Math.floor(gx), x1 = Math.min(sw - 1, x0 + 1), tx = gx - x0;
        const bg = (L[y0 * sw + x0] * (1 - tx) + L[y0 * sw + x1] * tx) * (1 - ty) + (L[y1 * sw + x0] * (1 - tx) + L[y1 * sw + x1] * tx) * ty;
        const gain = 242 / Math.max(bg, 60), i = (y * W + xx) * 4;
        if (bw) { const v = lut[Math.min(255, (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) * gain) | 0]; d[i] = d[i + 1] = d[i + 2] = v; }
        else { d[i] = lut[Math.min(255, d[i] * gain) | 0]; d[i + 1] = lut[Math.min(255, d[i + 1] * gain) | 0]; d[i + 2] = lut[Math.min(255, d[i + 2] * gain) | 0]; }
      }
    }
    // làm sắc nét (unsharp 3x3)
    const o = new Uint8ClampedArray(d.length), k = 0.55, row = W * 4;
    for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) {
      const i = (y * W + xx) * 4;
      if (y === 0 || xx === 0 || y === H - 1 || xx === W - 1) { o[i] = d[i]; o[i + 1] = d[i + 1]; o[i + 2] = d[i + 2]; o[i + 3] = 255; continue; }
      for (let ch = 0; ch < 3; ch++) {
        const c = d[i + ch], avg = (d[i + ch - 4] + d[i + ch + 4] + d[i + ch - row] + d[i + ch + row]) / 4;
        o[i + ch] = c + k * (c - avg);
      }
      o[i + 3] = 255;
    }
    const out = newCanvas(W, H); out.getContext('2d').putImageData(new ImageData(o, W, H), 0, 0);
    return out;
  }
};

/* ---------- tạo PDF từ ảnh ---------- */
async function imagesToPdf(blobs) {
  await loadScript(LIB.pdflib);
  const doc = await PDFLib.PDFDocument.create();
  for (const b of blobs) {
    const bytes = new Uint8Array(await b.arrayBuffer());
    const img = b.type === 'image/png' ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
    const w = 595, h = 595 * img.height / img.width;
    doc.addPage([w, h]).drawImage(img, { x: 0, y: 0, width: w, height: h });
  }
  return new Blob([await doc.save()], { type: 'application/pdf' });
}
async function pdfjs() {
  await loadScript(LIB.pdfjs);
  pdfjsLib.GlobalWorkerOptions.workerSrc = LIB.pdfjsWorker;
  return pdfjsLib;
}
async function renderPdfPages(bytes, onPage) {
  const lib = await pdfjs();
  const doc = await lib.getDocument({ data: bytes.slice(0) }).promise;
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p), vp1 = page.getViewport({ scale: 1 });
    const vp = page.getViewport({ scale: 1654 / vp1.width });
    const c = newCanvas(vp.width, vp.height);
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
    await onPage(c, p - 1, doc.numPages);
    page.cleanup();
  }
  doc.destroy();
}

/* ---------- kiểm tra mã & lưu (dùng chung cho chụp ảnh và đính kèm) ---------- */
async function verifyAndSave(id, which, codes, makeFile, ocrCanvas) {
  const isBB = /^BB-/.test(id);
  let slip = [...new Set(codes.filter(isSlipCode))];
  if (!isBB && !slip.length && ocrCanvas) { // thử OCR trên máy chủ
    try {
      const b = await canvasBlob(scaleCanvas(ocrCanvas, 2000), 'image/jpeg', 0.85);
      const r = await api('ocr', 'image/jpeg', await blobToB64(b));
      slip = (r.codes || []).filter(isSlipCode);
    } catch (e) {}
  }
  const doSave = async (target, ocr) => {
    const busy = toastBusy(t('uploading'));
    try {
      const f = await makeFile();
      await api('upload', target, which, f.type, await blobToB64(f), ocr);
      const r = S.byId[target];
      if (r && !r[which]) await toggleTick(target, which, { ocr });
      else if (!r) { await api('tick', target, which, true, { ocr }); toast(t('saved') + ' · ' + target); }
      else toast(t('saved') + ' · ' + target);
      busy.remove();
      return true;
    } catch (e) { busy.remove(); toast(e.message, 1); return false; }
  };
  if (isBB || slip.includes(id)) return doSave(id, isBB ? 'bb' : 'khop');
  if (slip.length) {
    const other = slip[0];
    const m = modal('<b style="color:var(--redD)">' + t('codeWrong') + '</b>',
      '<div class="kv"><span>' + t('codeFound') + '</span><b>' + esc(slip.join(', ')) + '</b><span>' + t('codeTarget') + '</span><b>' + esc(id) + '</b></div><p style="font-size:13px">' + t('wrongMsg') + '</p>',
      '<button class="btn ghost" style="flex:1" data-close>' + t('cancel') + '</button><button class="btn" style="flex:1" id="swb">' + t('switchTo') + ' ' + esc(other) + '</button>');
    return new Promise(res => { $('#swb', m).onclick = async () => { closeModal(); res(await doSave(other, 'khop')); }; });
  }
  const m = modal('<b style="color:var(--amber)">' + t('codeNone') + '</b>',
    '<p style="font-size:13px">' + t('noneMsg') + '</p><label class="lbl" for="tc">' + t('typeCode') + '</label><input class="inp" id="tc" placeholder="' + esc(id) + '" autocapitalize="characters">',
    '<button class="btn ghost" style="flex:1" data-close>' + t('cancel') + '</button><button class="btn" style="flex:1" id="tcb">' + t('saveAnyway') + '</button>');
  return new Promise(res => {
    $('#tcb', m).onclick = async () => {
      const v = $('#tc').value.trim().toUpperCase().replace(/\s+/g, '');
      const tail = id.replace(/\D/g, '').slice(-6);
      if (v !== id.toUpperCase() && !(v.length >= 4 && tail.endsWith(v.replace(/\D/g, '')))) return toast(t('codeMismatch'), 1);
      closeModal(); res(await doSave(id, 'tay'));
    };
  });
}
function toastBusy(msg) {
  const d = document.createElement('div'); d.className = 'toast'; d.innerHTML = '<span>⏳</span><span>' + esc(msg) + '</span>';
  document.body.appendChild(d); return d;
}

/* ---------- đính kèm file cho 1 phiếu ---------- */
const ATT = {
  pick(id, which) {
    const inp = $('#fileIn'); inp.value = ''; inp.accept = 'application/pdf,image/*'; inp.multiple = true;
    inp.onchange = () => this.handle(id, which, Array.from(inp.files));
    inp.click();
  },
  async handle(id, which, files) {
    if (!files.length) return;
    const busy = toastBusy(t('reading'));
    try {
      const codes = []; let first = null;
      const pdfs = files.filter(f => f.type === 'application/pdf'), imgs = files.filter(f => f.type !== 'application/pdf');
      for (const f of pdfs) await renderPdfPages(new Uint8Array(await f.arrayBuffer()), async (c) => { if (!first) first = c; (await BC.read(c)).forEach(x => codes.push(x)); });
      for (const f of imgs) { const c = await blobToCanvas(f, 3300); if (!first) first = c; (await BC.read(c)).forEach(x => codes.push(x)); }
      busy.remove();
      const make = async () => {
        if (files.length === 1) return files[0];
        await loadScript(LIB.pdflib);
        const out = await PDFLib.PDFDocument.create();
        for (const f of pdfs) { const src = await PDFLib.PDFDocument.load(await f.arrayBuffer()); (await out.copyPages(src, src.getPageIndices())).forEach(p => out.addPage(p)); }
        if (imgs.length) {
          const jp = []; for (const f of imgs) jp.push(f.type === 'image/jpeg' || f.type === 'image/png' ? f : await canvasBlob(await blobToCanvas(f, 3300)));
          const ip = await PDFLib.PDFDocument.load(await (await imagesToPdf(jp)).arrayBuffer());
          (await out.copyPages(ip, ip.getPageIndices())).forEach(p => out.addPage(p));
        }
        return new Blob([await out.save()], { type: 'application/pdf' });
      };
      const ok = await verifyAndSave(id, which, codes, make, first);
      if (ok) openDetail(id);
    } catch (e) { busy.remove(); toast(e.message, 1); }
  }
};

/* ---------- camera chụp phiếu ---------- */
const CAM = {
  active: false, shots: [], mode: localStorage.getItem('pxn_mode') || 'net', cont: true, target: null, stream: null, timer: 0,
  async open(opts) {
    this.target = opts && opts.id ? opts : null; this.shots = []; this.active = true; this.maxVar = 0; this.prev = null; this.still = 0; this.armed = true;
    const el = document.createElement('div'); el.className = 'cam'; el.id = 'cam';
    el.innerHTML = '<div class="ct"><button class="x" style="background:#1C2632;color:#fff" id="camX" aria-label="' + t('close') + '">' + ICON.x + '</button>' +
      '<div style="flex:1;min-width:0"><div style="font-weight:700">' + (this.target ? esc(this.target.id) : t('camTitle')) + '</div><div style="font-size:12px;color:#9FAAB8">' +
      (this.target ? (this.target.which === 'nn' ? t('nnSlip') : t('tkSlip')) : t('pdfHint').split('.')[0]) + '</div></div></div>' +
      '<div class="modes">' + [['net', t('modeSharp')], ['bw', t('modeBW')], ['goc', t('modeOrig')]].map(m => '<button data-mode="' + m[0] + '" class="' + (this.mode === m[0] ? 'on' : '') + '">' + m[1] + '</button>').join('') + '</div>' +
      '<div class="vw"><video playsinline muted autoplay></video><div class="ind"><span id="camSharp">…</span><span id="camRes"></span></div></div>' +
      '<div class="shots" id="camShots"></div>' +
      '<div class="cb"><button class="side2 on" id="camCont"><span>' + t('contShot') + '</span><b>' + t('on') + '</b></button>' +
      '<button class="shutter" id="camShoot" aria-label="' + t('camera') + '"><span></span></button>' +
      '<button class="side2 save" id="camSave" disabled><span>' + t('saveDrive') + '</span><b id="camN">0</b></button></div>';
    document.body.appendChild(el);
    $('#camX').onclick = () => this.close();
    $$('[data-mode]', el).forEach(b => b.onclick = () => { this.mode = b.dataset.mode; localStorage.setItem('pxn_mode', this.mode); $$('[data-mode]', el).forEach(x => x.classList.toggle('on', x === b)); });
    $('#camCont').onclick = () => { this.cont = !this.cont; const b = $('#camCont'); b.classList.toggle('on', this.cont); $('b', b).textContent = this.cont ? t('on') : t('off'); };
    $('#camShoot').onclick = () => this.shoot();
    $('#camSave').onclick = () => this.save();
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 4096 }, height: { ideal: 3072 } } });
      const v = $('video', el); v.srcObject = this.stream; await v.play();
      const tr = this.stream.getVideoTracks()[0];
      try { const cap = tr.getCapabilities ? tr.getCapabilities() : {}; if (cap.focusMode && cap.focusMode.includes('continuous')) await tr.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }); } catch (e) {}
      this.ic = ('ImageCapture' in window) ? new ImageCapture(tr) : null;
      $('#camRes').textContent = v.videoWidth + '×' + v.videoHeight;
      this.loop();
    } catch (e) { toast(t('camErr'), 1); }
  },
  close() {
    this.active = false; clearTimeout(this.timer);
    if (this.stream) this.stream.getTracks().forEach(x => x.stop());
    this.stream = null; const el = $('#cam'); if (el) el.remove();
  },
  loop() {
    if (!this.active) return;
    const v = $('#cam video');
    if (v && v.videoWidth && !this.busy) {
      const c = newCanvas(320, 320 * v.videoHeight / v.videoWidth); c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
      const lv = ENH.lapVar(c); this.maxVar = Math.max(this.maxVar * 0.995, lv);
      const sharp = lv > Math.max(25, this.maxVar * 0.55), mid = lv > Math.max(12, this.maxVar * 0.3);
      // chuyển động: so sánh với khung trước
      const g = ctx2d(c).getImageData(0, 0, c.width, c.height).data; let diff = 0;
      if (this.prev && this.prev.length === g.length) { for (let i = 0; i < g.length; i += 16) diff += Math.abs(g[i] - this.prev[i]); diff /= (g.length / 16); }
      this.prev = g;
      this.still = diff < 3.5 ? this.still + 1 : 0;
      if (diff > 14) this.armed = true;
      const ind = $('#camSharp');
      if (ind) {
        ind.textContent = sharp ? (this.cont ? (this.armed ? t('holdStill') : t('moveNext')) : t('sharpGood')) : (mid ? t('sharpMid') : t('sharpBad'));
        ind.style.color = sharp ? '#4ADE9A' : (mid ? '#F2C46B' : '#FF9C7A');
      }
      if (this.cont && this.armed && sharp && this.still >= 3) { this.armed = false; this.shoot(); }
    }
    this.timer = setTimeout(() => this.loop(), 200);
  },
  async shoot() {
    if (this.busy) return; this.busy = true; S.lastAct = Date.now();
    const vw = $('#cam .vw'); vw.insertAdjacentHTML('beforeend', '<div class="busy" id="camBusy">' + t('processing') + '</div>');
    try {
      let src;
      if (this.ic) { try { src = await blobToCanvas(await this.ic.takePhoto(), 3300); } catch (e) { src = null; } }
      if (!src) { const v = $('#cam video'); src = newCanvas(v.videoWidth, v.videoHeight); src.getContext('2d').drawImage(v, 0, 0); src = scaleCanvas(src, 3300); }
      const out = ENH.run(src, this.mode);
      const lv = ENH.lapVar(src);
      const blob = await canvasBlob(out, 'image/jpeg', 0.88);
      this.shots.push({ blob, thumb: thumbOf(out), blur: lv < Math.max(20, this.maxVar * 0.35), w: out.width });
      this.renderShots();
      if (navigator.vibrate) navigator.vibrate(40);
    } catch (e) { toast(e.message, 1); }
    const b = $('#camBusy'); if (b) b.remove();
    this.busy = false;
  },
  renderShots() {
    const el = $('#camShots'); if (!el) return;
    el.innerHTML = this.shots.map((s, i) => '<div><img src="' + s.thumb + '" class="' + (s.blur ? 'blur' : '') + '" alt="' + (i + 1) + '"' + (s.blur ? ' title="' + esc(t('blurShot')) + '"' : '') + '><button data-del="' + i + '" aria-label="x">×</button></div>').join('') +
      (this.shots.some(s => s.blur) ? '<span style="font-size:12px;color:#FF9C7A">' + t('blurShot') + '</span>' : '');
    $$('[data-del]', el).forEach(b => b.onclick = () => { this.shots.splice(+b.dataset.del, 1); this.renderShots(); });
    $('#camN').textContent = this.shots.length; $('#camSave').disabled = !this.shots.length;
  },
  async save() {
    if (!this.shots.length) return;
    const shots = this.shots.slice(), target = this.target;
    if (!target) { this.close(); go('pdf'); PDFV.addImages(shots.map(s => s.blob)); return; }
    this.busy = true;
    const vw = $('#cam .vw'); vw.insertAdjacentHTML('beforeend', '<div class="busy" id="camBusy">' + t('reading') + '</div>');
    const codes = []; let first = null;
    for (const s of shots) { const c = await blobToCanvas(s.blob); if (!first) first = c; (await BC.read(c)).forEach(x => codes.push(x)); if (codes.some(isSlipCode)) break; }
    this.close(); this.busy = false;
    const ok = await verifyAndSave(target.id, target.which, codes, () => imagesToPdf(shots.map(s => s.blob)), first);
    if (ok) openDetail(target.id);
  }
};

/* ---------- Tách PDF nhiều phiếu ---------- */
const PDFV = {
  pages: [], sources: [], kind: 'tk', status: {}, checked: {}, codeFix: {},
  render(view) {
    view = view || $('#view');
    if (!view) return;
    const P = this;
    let h = '<div class="box"><h3>' + t('pdfTitle') + '</h3><p style="font-size:13px;color:var(--mut);margin:0 0 10px">' + t('pdfHint') + '</p>' +
      '<button class="btn full" id="pp">' + ICON.pdf + t('pdfPick') + '</button></div>';
    if (P.busyMsg) h += '<div class="box"><div style="font-size:13px">' + esc(P.busyMsg) + '</div><div class="prog"><div style="width:' + (P.pct || 0) + '%"></div></div></div>';
    if (P.pages.length && !P.busyMsg) h += P.groupsHtml();
    view.innerHTML = h;
    $('#pp').onclick = () => {
      const inp = $('#fileIn'); inp.value = ''; inp.accept = 'application/pdf,image/*'; inp.multiple = true;
      inp.onchange = () => P.load(Array.from(inp.files)); inp.click();
    };
    if (P.pages.length && !P.busyMsg) P.bind(view);
  },
  reset() { this.pages = []; this.sources = []; this.status = {}; this.checked = {}; this.codeFix = {}; },
  progress(msg, pct) { this.busyMsg = msg; this.pct = pct; if (S.view === 'pdf') this.render(); },
  async load(files) {
    if (!files.length) return;
    this.reset();
    const pdfs = files.filter(f => f.type === 'application/pdf'), imgs = files.filter(f => f.type !== 'application/pdf');
    try {
      for (const f of pdfs) {
        const bytes = new Uint8Array(await f.arrayBuffer()), si = this.sources.push({ name: f.name, bytes }) - 1;
        await renderPdfPages(bytes, async (c, i, n) => {
          this.progress(t('pReadPages') + ': ' + f.name + ' · ' + (i + 1) + '/' + n, Math.round((i + 1) / n * 100));
          this.pages.push({ src: si, pi: i, thumb: thumbOf(c), codes: (await BC.read(c)).filter(isSlipCode), name: f.name });
        });
      }
      if (imgs.length) await this.addImages(imgs, true);
    } catch (e) { toast(e.message, 1); }
    await this.finish();
  },
  async addImages(blobs, inner) {
    if (!inner) this.reset();
    for (let i = 0; i < blobs.length; i++) {
      this.progress(t('pReadPages') + ' · ' + (i + 1) + '/' + blobs.length, Math.round((i + 1) / blobs.length * 100));
      let b = blobs[i];
      const c = await blobToCanvas(b, 3300);
      if (b.type !== 'image/jpeg') b = await canvasBlob(c, 'image/jpeg', 0.9);
      this.pages.push({ img: b, thumb: thumbOf(c), codes: (await BC.read(c)).filter(isSlipCode), name: blobs[i].name || 'camera' });
    }
    if (!inner) await this.finish();
  },
  assignDefault() {
    let last = null, key = null; let pending = [];
    this.pages.forEach(p => {
      const k = p.src !== undefined ? 's' + p.src : 'img';
      if (k !== key) { key = k; last = null; pending = []; } // mỗi file gom riêng
      if (p.manual !== undefined) { p.g = p.manual; if (p.g) last = p.g; return; }
      if (p.codes.length) { p.g = p.codes[0]; pending.forEach(q => q.g = p.g); pending.length = 0; last = p.g; }
      else if (last) p.g = last;
      else { p.g = ''; pending.push(p); }
    });
  },
  groups() {
    const order = [], map = {};
    this.pages.forEach((p, i) => { if (!p.g) return; if (!map[p.g]) { map[p.g] = []; order.push(p.g); } map[p.g].push(i); });
    return order.map(id => ({ id, idx: map[id] }));
  },
  async finish() {
    this.assignDefault();
    this.progress(t('loading'), 100);
    const ids = this.groups().map(g => g.id);
    try {
      const d = ids.length ? await api('getMany', ids) : { rows: [], cols: [] };
      this.status = {};
      d.rows.forEach(r => { const o = {}; d.cols.forEach((c, i) => o[c] = r[i]); this.status[o.id] = calc(o); });
    } catch (e) { toast(e.message, 1); }
    this.checked = {};
    ids.forEach(id => { const s = this.status[id]; this.checked[id] = !!(s && !s[this.kind] && (this.kind === 'tk' || s.need)); });
    this.busyMsg = '';
    if (S.view === 'pdf') this.render();
  },
  groupsHtml() {
    const gs = this.groups(), noCode = this.pages.filter(p => !p.codes.length).length;
    const ids = gs.map(g => g.id);
    let h = '<div class="box"><div style="font-size:13px;display:flex;flex-direction:column;gap:6px">' +
      '<div><b style="color:var(--green)">✓</b> ' + t('pReadPages') + ' ' + this.pages.length + ' ' + t('pages') + '</div>' +
      '<div><b style="color:var(--green)">✓</b> ' + t('pGroups') + ' ' + gs.length + ' ' + t('pFound') + (noCode ? ' · ' + noCode + ' ' + t('noCodePage').toLowerCase() : '') + '</div></div></div>' +
      '<div class="lbl">' + t('whichSlip').toUpperCase() + '</div><div class="tabs" id="kind"><button data-k="tk" class="' + (this.kind === 'tk' ? 'on' : '') + '">' + t('tkSlip') + '</button><button data-k="nn" class="' + (this.kind === 'nn' ? 'on' : '') + '">' + t('nnSlip') + '</button></div>';
    gs.forEach(g => {
      const s = this.status[g.id], done = s && (s[this.kind] || (this.kind === 'nn' && !s.need)), ok = s && !done;
      const msg = !s ? ['var(--redD)', t('gUnknown')] : done ? ['var(--mut)', t('gDone')] : ['var(--greenD)', '✓ ' + t('gOk')];
      const pgs = g.idx.map(i => i + 1);
      h += '<div class="prow" style="border-color:' + (this.checked[g.id] ? 'var(--blue)' : 'var(--line)') + ';align-items:flex-start">' +
        '<input type="checkbox" data-g="' + esc(g.id) + '" style="width:26px;height:26px;margin-top:2px" ' + (this.checked[g.id] ? 'checked' : '') + (ok ? '' : ' disabled') + ' aria-label="' + esc(g.id) + '">' +
        '<div class="f"><div style="display:flex;justify-content:space-between;gap:6px"><b style="word-break:break-all">' + esc(g.id) + '</b><small style="white-space:nowrap">' + t('pages') + ' ' + pgs.join(', ') + '</small></div>' +
        '<small style="color:' + msg[0] + ';font-weight:600">' + msg[1] + '</small>' +
        (s ? '<small>' + esc((s.khoXuat || '') + ' → ' + (s.nguoiNhan || s.khoNhan || '')) + ' · ' + dmy(s.ngay) + '</small>' : '') +
        '<div class="thumbs" style="margin-top:6px">' + g.idx.map(i => '<img src="' + this.pages[i].thumb + '" alt="' + (i + 1) + '" style="' + (this.pages[i].codes.length ? '' : 'box-shadow:0 0 0 2px #E0A93B') + '">').join('') + '</div></div></div>';
    });
    const loose = this.pages.map((p, i) => ({ p, i })).filter(x => !x.p.codes.length);
    if (loose.length) {
      h += '<div class="box"><h3>' + t('noCodePage') + '</h3>' + loose.map(({ p, i }) =>
        '<div style="display:flex;gap:10px;align-items:center;margin-bottom:8px"><img src="' + p.thumb + '" style="width:44px;height:58px;object-fit:cover;border-radius:6px" alt="">' +
        '<div style="flex:1"><div style="font-size:12px;color:var(--mut)">' + t('pages') + ' ' + (i + 1) + ' · ' + esc(p.name) + '</div>' +
        '<select class="inp" data-pg="' + i + '" style="height:40px;font-size:13px" aria-label="' + t('assignTo') + '"><option value="">— ' + t('drop') + ' —</option>' +
        ids.map(id => '<option value="' + esc(id) + '"' + (p.g === id ? ' selected' : '') + '>' + t('assignTo') + ' ' + esc(id) + '</option>').join('') +
        '<option value="__type">' + t('typeCode') + '…</option></select></div></div>').join('') + '</div>';
    }
    const n = Object.keys(this.checked).filter(k => this.checked[k]).length;
    h += '<button class="btn full" id="pSave" style="height:52px;font-size:15px;margin-bottom:20px" ' + (n && canEdit() ? '' : 'disabled') + '>✓ ' + t('saveTickN') + ' ' + n + ' ' + t('nPhieu') + ' · ' + (this.kind === 'tk' ? t('tkSlip') : t('nnSlip')) + '</button>';
    return h;
  },
  bind(view) {
    $$('[data-k]', view).forEach(b => b.onclick = () => { this.kind = b.dataset.k; this.finish(); });
    $$('[data-g]', view).forEach(c => c.onchange = () => { this.checked[c.dataset.g] = c.checked; this.render(); });
    $$('[data-pg]', view).forEach(sel => sel.onchange = async () => {
      const p = this.pages[+sel.dataset.pg];
      if (sel.value === '__type') {
        const v = prompt(t('typeCode')); if (!v) { this.render(); return; }
        p.manual = v.trim().toUpperCase().replace(/\s+/g, '');
      } else p.manual = sel.value;
      await this.finish();
    });
    const sv = $('#pSave', view); if (sv) sv.onclick = () => this.saveAll();
  },
  async saveAll() {
    const gs = this.groups().filter(g => this.checked[g.id]);
    if (!gs.length) return;
    await loadScript(LIB.pdflib);
    const srcDocs = {}; const done = [];
    try {
      for (let k = 0; k < gs.length; k++) {
        const g = gs[k];
        this.progress(t('uploading') + ' ' + g.id + ' (' + (k + 1) + '/' + gs.length + ')', Math.round(k / gs.length * 100));
        const out = await PDFLib.PDFDocument.create();
        for (const i of g.idx) {
          const p = this.pages[i];
          if (p.src !== undefined) {
            if (!srcDocs[p.src]) srcDocs[p.src] = await PDFLib.PDFDocument.load(this.sources[p.src].bytes, { ignoreEncryption: true });
            const [cp] = await out.copyPages(srcDocs[p.src], [p.pi]); out.addPage(cp);
          } else {
            const img = await out.embedJpg(new Uint8Array(await p.img.arrayBuffer()));
            out.addPage([595, 595 * img.height / img.width]).drawImage(img, { x: 0, y: 0, width: 595, height: 595 * img.height / img.width });
          }
        }
        const blob = new Blob([await out.save()], { type: 'application/pdf' });
        const manual = !g.idx.some(j => this.pages[j].codes.includes(g.id));
        await api('upload', g.id, this.kind, 'application/pdf', await blobToB64(blob), (manual ? 'tay' : 'khop') + ' · ' + (this.pages[g.idx[0]].name || ''));
        done.push(g.id);
      }
      this.progress(t('saved'), 100);
      const ticked = await api('tickMany', done, this.kind, { ocr: 'khop' });
      const d = await api('getMany', done);
      d.rows.forEach(r => { const o = {}; d.cols.forEach((c, i) => o[c] = r[i]); if (S.byId[o.id]) { Object.assign(S.byId[o.id], o); calc(S.byId[o.id]); } });
      renderStats();
      toast(t('resultSaved') + ': ' + ticked.length + ' / ' + done.length + ' ' + t('nPhieu'));
    } catch (e) { toast(e.message + (done.length ? ' (' + done.length + ' ok)' : ''), 1); }
    await this.finish();
  }
};
