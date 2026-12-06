// features15.js — Görsel düzenleyici 4.7: doldurma kovası, kesme kalemi (seçim → yeni katman), yan panelleri boyutlandırma
// Kesme kalemi: nokta nokta kalem (eğri), serbest kement, ekle/çıkar fırçası, otomatik konu seçimi (MODNet).
// Seçim bir maskedir (belge boyutunda); kenar yumuşatma ve daraltma/genişletme katmana alınırken uygulanır.
'use strict';

// ===================== Doldurma kovası =====================
const BK = { tol: 32, all: false };
try { Object.assign(BK, JSON.parse(localStorage.getItem('ieBucket') || '{}')); } catch { }
function ieBucket(p) {
  const L = ieEnsurePaintLayer(), d = IE.doc, W = L.c.width, H = L.c.height;
  const lx = Math.floor(p.x - L.x), ly = Math.floor(p.y - L.y); if (lx < 0 || ly < 0 || lx >= W || ly >= H) return;
  let src; // örnek alınacak görüntü (katman ya da tüm katmanlar)
  if (BK.all) { const c = mkC(W, H), g = c.getContext('2d'); g.translate(-L.x, -L.y); for (const X of d.layers) ieDrawLayer(g, X, true); src = g.getImageData(0, 0, W, H).data; }
  else src = L.c.getContext('2d').getImageData(0, 0, W, H).data;
  const i0 = (ly * W + lx) * 4, r0 = src[i0], g0 = src[i0 + 1], b0 = src[i0 + 2], a0 = src[i0 + 3], tol = BK.tol * 2.55;
  const same = i => { const a = src[i + 3]; if (a0 === 0 && a === 0) return true; return Math.abs(src[i] - r0) <= tol && Math.abs(src[i + 1] - g0) <= tol && Math.abs(src[i + 2] - b0) <= tol && Math.abs(a - a0) <= tol; };
  const M = new Uint8Array(W * H), st = [lx, ly];
  while (st.length) { // satır satır doldurma
    const y = st.pop(), x0 = st.pop(); let x = x0;
    while (x >= 0 && !M[y * W + x] && same((y * W + x) * 4)) x--; x++;
    let up = false, dn = false;
    for (; x < W && !M[y * W + x] && same((y * W + x) * 4); x++) {
      M[y * W + x] = 1;
      if (y > 0) { const u = !M[(y - 1) * W + x] && same(((y - 1) * W + x) * 4); if (u && !up) { st.push(x, y - 1); up = true; } else if (!u) up = false; }
      if (y < H - 1) { const v = !M[(y + 1) * W + x] && same(((y + 1) * W + x) * 4); if (v && !dn) { st.push(x, y + 1); dn = true; } else if (!v) dn = false; }
    }
  }
  const sm = SEL.mask && ieSelHas() ? ieSelFinal() : null, smd = sm ? sm.getContext('2d').getImageData(0, 0, d.w, d.h).data : null;
  const n = parseInt(IE_SET.color.slice(1), 16), cr = n >> 16 & 255, cg = n >> 8 & 255, cb = n & 255;
  const out = new ImageData(W, H), o = out.data;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = y * W + x; // 1 piksel taşır: kenarlarda beyaz hale kalmasın
    if (!(M[k] || (x > 0 && M[k - 1]) || (x < W - 1 && M[k + 1]) || (y > 0 && M[k - W]) || (y < H - 1 && M[k + W]))) continue;
    let a = 255; if (smd) { const dx = x + L.x, dy = y + L.y; a = dx >= 0 && dy >= 0 && dx < d.w && dy < d.h ? smd[(dy * d.w + dx) * 4 + 3] : 0; if (!a) continue; }
    o[k * 4] = cr; o[k * 4 + 1] = cg; o[k * 4 + 2] = cb; o[k * 4 + 3] = a;
  }
  ieSnap(); const t = mkC(W, H); t.getContext('2d').putImageData(out, 0, 0);
  const g = L.c.getContext('2d'); g.save(); g.globalAlpha = IE_SET.opacity; g.drawImage(t, 0, 0); g.restore();
  ieChanged();
}

// ===================== Kesme kalemi: seçim =====================
const SEL = { mask: null, path: [], closed: false, lasso: null, mode: 'pen', op: 'add', size: 40, feather: 1, shift: 0, segs: null, dim: null, dimKey: '', drag: null, selPt: -1 };
try { Object.assign(SEL, JSON.parse(localStorage.getItem('ieCut') || '{}'), { mask: null, path: [], closed: false, lasso: null, segs: null, dim: null }); } catch { }
const ieCutSave = () => { try { localStorage.setItem('ieCut', JSON.stringify({ mode: SEL.mode, op: SEL.op, size: SEL.size, feather: SEL.feather, shift: SEL.shift })); } catch { } };
function ieSelMask() { const d = IE.doc; if (!SEL.mask || SEL.mask.width !== d.w || SEL.mask.height !== d.h) { SEL.mask = mkC(d.w, d.h); SEL.segs = null; SEL.dim = null; } return SEL.mask; }
function ieSelHas() {
  if (SEL.closed && SEL.path.length > 2) return true; if (!SEL.mask || SEL.mask.width !== IE.doc.w || SEL.mask.height !== IE.doc.h) return false;
  if (SEL._hasV !== undefined && SEL._hasK === SEL.ver) return SEL._hasV;
  const c = mkC(64, 64), g = c.getContext('2d'); g.drawImage(SEL.mask, 0, 0, 64, 64); const a = g.getImageData(0, 0, 64, 64).data; let v = false; for (let i = 3; i < a.length; i += 4) if (a[i] > 0) { v = true; break; }
  SEL._hasK = SEL.ver; SEL._hasV = v; return v;
}
SEL.ver = 0;
function ieSelChanged(edges = true) { SEL.ver++; SEL.dim = null; if (edges) SEL.segs = null; ieRender(); }
function ieSelClear() { SEL.mask = null; SEL.path = []; SEL.closed = false; SEL.lasso = null; SEL.selPt = -1; ieSelChanged(); ieSetUI(); }
function ieSelApply(fill, op = SEL.op) { // fill(g): şekli doldurur
  const g = ieSelMask().getContext('2d'); g.save(); g.globalCompositeOperation = op === 'sub' ? 'destination-out' : 'source-over'; g.fillStyle = '#fff'; g.strokeStyle = '#fff'; fill(g); g.restore(); ieSelChanged();
}
function iePathObj(pts, closed) {
  const P = new Path2D(); if (!pts.length) return P; P.moveTo(pts[0].x, pts[0].y);
  const seg = (a, b) => P.bezierCurveTo(a.ox ?? a.x, a.oy ?? a.y, b.ix ?? b.x, b.iy ?? b.y, b.x, b.y);
  for (let i = 1; i < pts.length; i++) seg(pts[i - 1], pts[i]); if (closed && pts.length > 2) { seg(pts[pts.length - 1], pts[0]); P.closePath(); } return P;
}
function ieCommitPath() { if (SEL.closed && SEL.path.length > 2) { const P = iePathObj(SEL.path, true), op = SEL.pathOp || SEL.op; ieSelApply(g => g.fill(P), op); } SEL.path = []; SEL.closed = false; SEL.selPt = -1; }
function ieSelFinal() { ieCommitPath(); return ieMaskProcess(ieSelMask()); }
function ieMaskProcess(raw) { // kenar kaydırma + yumuşatma uygulanmış maske
  const d = IE.doc, m = mkC(d.w, d.h), g = m.getContext('2d'); g.drawImage(raw, 0, 0);
  const sh = Math.round(SEL.shift || 0);
  if (sh) { // genişlet/daralt: bulanıklaştırıp eşikle
    const t = mkC(d.w, d.h), x = t.getContext('2d'); x.filter = `blur(${Math.abs(sh) / 2}px)`; x.drawImage(m, 0, 0); x.filter = 'none';
    const id = x.getImageData(0, 0, d.w, d.h), a = id.data, th = sh > 0 ? 6 : 249; for (let i = 3; i < a.length; i += 4) { const v = a[i] > th ? 255 : 0; a[i - 3] = a[i - 2] = a[i - 1] = 255; a[i] = v; }
    g.clearRect(0, 0, d.w, d.h); g.putImageData(id, 0, 0);
  }
  const f = +SEL.feather || 0;
  if (f > 0) { const t = cloneC(m); g.clearRect(0, 0, d.w, d.h); g.filter = `blur(${f / 2}px)`; g.drawImage(t, 0, 0); g.filter = 'none'; }
  return m;
}
function ieSelInvert() { ieCommitPath(); const d = IE.doc, m = ieSelMask(), t = mkC(d.w, d.h), g = t.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, d.w, d.h); g.globalCompositeOperation = 'destination-out'; g.drawImage(m, 0, 0); const x = m.getContext('2d'); x.clearRect(0, 0, d.w, d.h); x.drawImage(t, 0, 0); ieSelChanged(); }

// --- seçim kenarı (yürüyen karıncalar): maskeden kenar parçaları ---
function ieSelSegs() {
  if (SEL.segs) return SEL.segs; const d = IE.doc, s = Math.max(1, Math.ceil(Math.max(d.w, d.h) / 900)), gw = Math.ceil(d.w / s) + 1, gh = Math.ceil(d.h / s) + 1;
  const c = mkC(gw, gh), g = c.getContext('2d'); g.drawImage(ieSelMask(), 0, 0, d.w, d.h, 0, 0, d.w / s, d.h / s); const a = g.getImageData(0, 0, gw, gh).data;
  const v = (x, y) => x < 0 || y < 0 || x >= gw || y >= gh ? 0 : (a[(y * gw + x) * 4 + 3] > 127 ? 1 : 0), segs = [];
  for (let y = -1; y < gh; y++) for (let x = -1; x < gw; x++) {
    const tl = v(x, y), tr = v(x + 1, y), br = v(x + 1, y + 1), bl = v(x, y + 1), k = tl * 8 + tr * 4 + br * 2 + bl; if (k === 0 || k === 15) continue;
    const T = [x + .5, y], R = [x + 1, y + .5], B = [x + .5, y + 1], Lf = [x, y + .5];
    const add = (p, q) => segs.push((p[0] + .5) * s, (p[1] + .5) * s, (q[0] + .5) * s, (q[1] + .5) * s);
    switch (k) { case 1: case 14: add(Lf, B); break; case 2: case 13: add(B, R); break; case 3: case 12: add(Lf, R); break; case 4: case 11: add(T, R); break; case 6: case 9: add(T, B); break; case 7: case 8: add(Lf, T); break; case 5: add(Lf, T); add(B, R); break; case 10: add(T, R); add(Lf, B); break; }
  }
  return SEL.segs = segs;
}
function ieSelDim() { // seçilmeyen yeri karartan katman (yumuşatma/kaydırma dahil)
  const key = SEL.ver + '|' + SEL.feather + '|' + SEL.shift; if (SEL.dim && SEL.dimKey === key) return SEL.dim;
  const d = IE.doc, c = mkC(d.w, d.h), g = c.getContext('2d'); g.fillStyle = 'rgba(8,8,12,.5)'; g.fillRect(0, 0, d.w, d.h);
  g.globalCompositeOperation = 'destination-out'; g.drawImage(ieMaskProcess(ieSelMask()), 0, 0); // yalnız maske (açık kalem yolu ayrıca çizilir)
  SEL.dim = c; SEL.dimKey = key; return c;
}

// ===================== Kesme kalemi: çizim (ekran) =====================
let antT = 0, antRaf = 0;
function ieAnts() { cancelAnimationFrame(antRaf); if (!ieOpenNow() || IE.tool !== 'cut') return; const tick = ts => { if (!ieOpenNow() || IE.tool !== 'cut') return; if (ts - antT > 110) { antT = ts; SEL.antPh = ((SEL.antPh || 0) + 1) % 8; ieRender(); } antRaf = requestAnimationFrame(tick); }; antRaf = requestAnimationFrame(tick); }
function ieDrawSel(g) {
  if (!IE.doc || IE.tool !== 'cut') return; const z = IE.zoom, ox = IE.ox, oy = IE.oy, X = v => ox + v * z, Y = v => oy + v * z;
  if (SEL.mask && SEL.mask.width === IE.doc.w && ieSelHas()) {
    g.save(); g.imageSmoothingEnabled = true; g.drawImage(ieSelDim(), ox, oy, IE.doc.w * z, IE.doc.h * z); g.restore();
    const S = ieSelSegs(), ph = SEL.antPh || 0; g.save(); g.lineWidth = 1;
    for (const col of [0, 1]) { g.strokeStyle = col ? '#fff' : '#000'; g.beginPath(); for (let i = 0; i < S.length; i += 4) { const x1 = X(S[i]), y1 = Y(S[i + 1]), x2 = X(S[i + 2]), y2 = Y(S[i + 3]); if ((Math.floor((x1 + y1) / 5 + ph) & 1) !== col) continue; g.moveTo(x1, y1); g.lineTo(x2, y2); } g.stroke(); }
    g.restore();
  }
  if (SEL.lasso && SEL.lasso.length > 1) { g.save(); g.strokeStyle = SEL.op === 'sub' || SEL.lassoSub ? '#ff6b7a' : '#fff'; g.lineWidth = 1.5; g.setLineDash([5, 4]); g.beginPath(); SEL.lasso.forEach((p, i) => i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y))); g.stroke(); g.restore(); }
  if (SEL.path.length) {
    const P = iePathObj(SEL.path, SEL.closed); g.save(); g.setTransform((devicePixelRatio || 1) * z, 0, 0, (devicePixelRatio || 1) * z, (devicePixelRatio || 1) * ox, (devicePixelRatio || 1) * oy);
    if (SEL.closed) { g.fillStyle = (SEL.pathOp || SEL.op) === 'sub' ? 'rgba(255,90,110,.18)' : 'rgba(108,140,255,.18)'; g.fill(P); }
    g.lineWidth = 2 / z; g.strokeStyle = '#000'; g.stroke(P); g.lineWidth = 1 / z; g.strokeStyle = '#6c8cff'; g.setLineDash([6 / z, 4 / z]); g.lineDashOffset = -(SEL.antPh || 0) / z; g.stroke(P);
    // kalemin sıradaki parçası (fareye kadar)
    if (!SEL.closed && IE.mouse && !SEL.drag) { const a = SEL.path[SEL.path.length - 1]; g.setLineDash([3 / z, 3 / z]); g.strokeStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.moveTo(a.x, a.y); g.bezierCurveTo(a.ox ?? a.x, a.oy ?? a.y, IE.mouse.x, IE.mouse.y, IE.mouse.x, IE.mouse.y); g.stroke(); }
    g.restore();
    g.save(); g.lineWidth = 1;
    SEL.path.forEach((p, i) => {
      const sel = i === SEL.selPt || (!SEL.closed && i === SEL.path.length - 1);
      if (sel) for (const [hx, hy] of [[p.ix, p.iy], [p.ox, p.oy]]) if (hx != null && (hx !== p.x || hy !== p.y)) { g.strokeStyle = '#6c8cff'; g.beginPath(); g.moveTo(X(p.x), Y(p.y)); g.lineTo(X(hx), Y(hy)); g.stroke(); g.fillStyle = '#6c8cff'; g.beginPath(); g.arc(X(hx), Y(hy), 3.5, 0, Math.PI * 2); g.fill(); }
      g.fillStyle = sel ? '#6c8cff' : '#fff'; g.strokeStyle = '#1b2a55'; const r = i === 0 && !SEL.closed && SEL.path.length > 2 ? 6 : 4.5; g.fillRect(X(p.x) - r, Y(p.y) - r, r * 2, r * 2); g.strokeRect(X(p.x) - r, Y(p.y) - r, r * 2, r * 2);
    });
    g.restore();
  }
  if (SEL.mode === 'brush' && IE.mouse && !IE.space) { const r = SEL.size * z / 2; g.save(); g.strokeStyle = (SEL.op === 'sub') !== !!SEL.altDown ? '#ff6b7a' : '#fff'; g.lineWidth = 1.5; g.beginPath(); g.arc(IE.mouse.sx, IE.mouse.sy, Math.max(2, r), 0, Math.PI * 2); g.stroke(); g.restore(); }
}

// ===================== Kesme kalemi: fare =====================
function ieCutDown(e, p, up) {
  const z = IE.zoom, near = (a, b, r = 9) => Math.abs((a.x - b.x) * z) < r && Math.abs((a.y - b.y) * z) < r;
  const alt = e.altKey;
  if (SEL.mode === 'pen') {
    // tutamaç / nokta sürükleme
    for (let i = SEL.path.length - 1; i >= 0; i--) {
      const q = SEL.path[i];
      for (const h of ['o', 'i']) if (q[h + 'x'] != null && (i === SEL.selPt || (!SEL.closed && i === SEL.path.length - 1)) && near(p, { x: q[h + 'x'], y: q[h + 'y'] }, 7) && (q[h + 'x'] !== q.x || q[h + 'y'] !== q.y)) {
        SEL.drag = true; up(m => { q[h + 'x'] = m.x; q[h + 'y'] = m.y; if (!m.ev || !m.ev.altKey) { const o = h === 'o' ? 'i' : 'o'; q[o + 'x'] = 2 * q.x - m.x; q[o + 'y'] = 2 * q.y - m.y; } ieRender(); }); IE._up = () => { SEL.drag = false; }; return;
      }
      if (near(p, q)) {
        if (i === 0 && !SEL.closed && SEL.path.length > 2) { SEL.closed = true; SEL.pathOp = alt ? (SEL.op === 'sub' ? 'add' : 'sub') : SEL.op; SEL.selPt = -1; ieSetUI(); ieRender(); return; }
        SEL.selPt = i; const x0 = q.x, y0 = q.y, hs = [q.ix, q.iy, q.ox, q.oy];
        if (alt) { SEL.drag = true; up(m => { q.ox = m.x; q.oy = m.y; q.ix = 2 * q.x - m.x; q.iy = 2 * q.y - m.y; ieRender(); }); IE._up = () => { SEL.drag = false; }; return; } // Alt: noktayı eğriye çevir
        SEL.drag = true; up(m => { const dx = m.x - p.x, dy = m.y - p.y; q.x = x0 + dx; q.y = y0 + dy; if (hs[0] != null) { q.ix = hs[0] + dx; q.iy = hs[1] + dy; } if (hs[2] != null) { q.ox = hs[2] + dx; q.oy = hs[3] + dy; } ieRender(); });
        IE._up = () => { SEL.drag = false; }; ieRender(); return;
      }
    }
    if (SEL.closed) { ieCommitPath(); } // kapalı yol varken yeni tık: onu seçime işle, yenisine başla
    const q = { x: p.x, y: p.y }; SEL.path.push(q); SEL.selPt = -1; SEL.drag = true;
    up(m => { if (Math.hypot((m.x - q.x) * z, (m.y - q.y) * z) < 3) return; q.ox = m.x; q.oy = m.y; q.ix = 2 * q.x - m.x; q.iy = 2 * q.y - m.y; ieRender(); }); // sürükle: eğri
    IE._up = () => { SEL.drag = false; ieSetUI(); }; ieRender(); return;
  }
  if (SEL.mode === 'lasso') {
    SEL.lasso = [p]; SEL.lassoSub = alt;
    up(m => { const l = SEL.lasso[SEL.lasso.length - 1]; if (Math.hypot((m.x - l.x) * z, (m.y - l.y) * z) > 2) SEL.lasso.push(m); ieRender(); });
    IE._up = () => { const L = SEL.lasso; SEL.lasso = null; if (L && L.length > 2) { const op = SEL.lassoSub ? (SEL.op === 'sub' ? 'add' : 'sub') : SEL.op; ieSelApply(g => { g.beginPath(); L.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.closePath(); g.fill(); }, op); } ieSetUI(); };
    return;
  }
  if (SEL.mode === 'brush') {
    const op = alt ? (SEL.op === 'sub' ? 'add' : 'sub') : SEL.op, g = ieSelMask().getContext('2d'); let last = p;
    const dab = (a, b) => { g.save(); g.globalCompositeOperation = op === 'sub' ? 'destination-out' : 'source-over'; g.strokeStyle = '#fff'; g.lineWidth = SEL.size; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x + 0.01, b.y); g.stroke(); g.restore(); };
    dab(p, p); ieSelChanged(false);
    up(m => { dab(last, m); last = m; SEL.ver++; SEL.dim = null; ieRender(); });
    IE._up = () => { ieSelChanged(); ieSetUI(); }; return;
  }
}

// ===================== Otomatik konu seçimi =====================
async function ieAutoSubject() {
  const d = IE.doc, modal = (t, p) => { $('#modal').classList.remove('hidden'); $('#mText').textContent = t; $('#mBar').style.width = Math.round((p || 0) * 100) + '%'; };
  const off = window.api.onBgProgress && window.api.onBgProgress(x => modal(x.msg, x.p));
  try {
    modal(T('Model hazırlanıyor…'), 0); await window.api.bgEnsure();
    modal(T('Konu aranıyor… (ilk seferde biraz sürer)'), 1);
    const k = Math.min(1, 1600 / Math.max(d.w, d.h)), src = ieComposite(k, '#ffffff'), id = src.getContext('2d').getImageData(0, 0, src.width, src.height);
    if (typeof bgWorker === 'undefined' || !bgWorker) bgWorker = new Worker('bg-worker.js', { type: 'module' });
    const out = await new Promise((res, rej) => { bgWorker.onmessage = ev => ev.data.type === 'done' ? res(ev.data) : ev.data.type === 'error' ? rej(new Error(ev.data.msg)) : null; bgWorker.postMessage({ data: id.data.buffer, width: id.width, height: id.height }, [id.data.buffer]); });
    const o = mkC(out.width, out.height), og = o.getContext('2d'), od = new ImageData(new Uint8ClampedArray(out.data), out.width, out.height), a = od.data;
    for (let i = 0; i < a.length; i += 4) { a[i] = a[i + 1] = a[i + 2] = 255; } og.putImageData(od, 0, 0); // yalnız saydamlık (maske)
    ieSelApply(g => g.drawImage(o, 0, 0, d.w, d.h));
    ieStatus(T('Konu seçildi; fırça ile düzeltebilirsin'));
  } catch (e) { dialog({ title: 'Konu seçilemedi', text: String((e && e.message) || e), buttons: [{ label: 'Tamam', v: 'ok', cls: 'primary' }] }); }
  finally { $('#modal').classList.add('hidden'); off && off(); }
}

// ===================== Seçimi yeni katmana al =====================
function ieSelToLayer(cut) {
  if (!ieSelHas()) return ieStatus(T('Önce bir alan seç'));
  const d = IE.doc, fm = ieSelFinal(); let L = ieLayer();
  const src = mkC(d.w, d.h), sg = src.getContext('2d');
  const usePaint = L && L.type === 'paint' && L.visible;
  if (usePaint) sg.drawImage(L.c, L.x, L.y); else { for (const X of d.layers) ieDrawLayer(sg, X, true); cut = false; } // metin seçiliyse görünen her şeyden kopyalar
  ieSnap();
  const n = ieNewPaint(T('Kesik') + ' ' + (d.layers.filter(x => /^(Kesik|Cutout) /.test(x.name)).length + 1), d.w, d.h), g = n.c.getContext('2d');
  g.drawImage(src, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(fm, 0, 0);
  if (cut) { const lg = L.c.getContext('2d'); lg.save(); lg.globalCompositeOperation = 'destination-out'; lg.drawImage(fm, -L.x, -L.y); lg.restore(); }
  d.layers.splice(IE.cur + 1, 0, n); IE.cur++;
  SEL.mask = null; SEL.path = []; SEL.closed = false; SEL.ver++;
  ieStatus(cut ? T('Seçim yeni katmana kesildi') : T('Seçim yeni katmana kopyalandı')); ieTool('move'); ieChanged();
}

// ===================== Ayarlar paneli, araç seçimi, tuşlar =====================
const CUT_MODES = [['pen', 'Kalem (nokta nokta)', 'edit'], ['lasso', 'Serbest kement', 'lasso'], ['brush', 'Ekle / çıkar fırçası', 'brush'], ['auto', 'Otomatik konu seç', 'wand']];
const CUT_HINT = {
  pen: 'Tıklayarak nokta koy, sürükleyerek eğri yap. İlk noktaya tıkla ya da Enter: kapat. Noktaları sürükleyerek düzelt; Alt + nokta: eğriye çevir. Backspace: son noktayı sil.',
  lasso: 'Basılı tutup alanın etrafını çiz; bırakınca kapanır. Alt: seçimden çıkar.',
  brush: 'Seçime boyayarak ekle; Alt basılıyken boyayarak çıkar. [ ve ] ile boyut.',
  auto: 'Görseldeki kişiyi/karakteri bulur. Sonra fırça ile ince yerleri düzelt.'
};
{ const _su = ieSetUI; ieSetUI = function () {
  const t = IE.tool, S = document.querySelector('#imgEd .ieSet');
  if (!S || !IE.doc || (t !== 'bucket' && t !== 'cut')) return _su.apply(this, arguments);
  let h;
  if (t === 'bucket') {
    h = `<div class="ieSh">${esc(T('Kova'))}</div>
      <div class="row"><label>Renk</label><input id="ieCol" type="color" value="${IE_SET.color}"><span></span></div>
      <div class="row"><label>Tolerans</label><input id="bkTol" type="range" min="0" max="100" step="1" value="${BK.tol}"><b class="rv">${BK.tol}</b></div>
      <div class="row"><label>Opaklık</label><input id="ieOp" type="range" min="0.05" max="1" step="0.01" value="${IE_SET.opacity}"><b class="rv">${Math.round(IE_SET.opacity * 100)}%</b></div>
      <div class="row"><label>Tüm katmanlar</label><input id="bkAll" type="checkbox" ${BK.all ? 'checked' : ''}><span></span></div>
      <div class="hint2">Tıkladığın yere benzer renkteki bitişik alanı doldurur. "Tüm katmanlar": başka katmandaki çizgileri sınır kabul eder. Seçim varsa yalnız seçimin içini doldurur.</div>`;
  } else {
    const has = ieSelHas();
    h = `<div class="ieSh">${esc(T('Kesme kalemi'))}</div>
      <div class="cutModes">${CUT_MODES.map(([k, n, ic]) => `<button data-m="${k}" class="${SEL.mode === k ? 'on' : ''}" data-tip="${n}">${icon(ic, 17)}<span>${n}</span></button>`).join('')}</div>
      <div class="row"><label>İşlem</label><div class="niBg cutOp"><button data-o="add" class="${SEL.op === 'add' ? 'on' : ''}">＋ Ekle</button><button data-o="sub" class="${SEL.op === 'sub' ? 'on' : ''}">− Çıkar</button></div><span></span></div>
      ${SEL.mode === 'brush' ? `<div class="row"><label>Fırça</label><input id="cutSz" type="range" min="2" max="300" step="1" value="${SEL.size}"><b class="rv">${SEL.size}px</b></div>` : ''}
      ${SEL.mode === 'auto' ? `<div class="ieBtns"><button id="cutAuto" class="primary">${icon('wand', 15)} Konuyu bul</button></div>` : ''}
      <div class="hint2">${esc(T(CUT_HINT[SEL.mode]))}</div>
      <div class="row"><label>Yumuşat</label><input id="cutF" type="range" min="0" max="40" step="0.5" value="${SEL.feather}"><b class="rv">${SEL.feather}px</b></div>
      <div class="row"><label>Kenar</label><input id="cutS" type="range" min="-20" max="20" step="1" value="${SEL.shift}" data-tick="0"><b class="rv">${SEL.shift > 0 ? '+' : ''}${SEL.shift}px</b></div>
      <div class="cutAct"><button id="cutCopy" class="primary" ${has ? '' : 'disabled'} data-tip="Seçimi yeni katmana kopyala" data-key="Ctrl+J">${icon('dup', 15)} Kopyala</button><button id="cutCut" ${has ? '' : 'disabled'} data-tip="Seçimi yeni katmana kes (asıl resimden çıkar)" data-key="Ctrl+Shift+J">${icon('crop', 15)} Kes</button></div>
      <div class="cutAct2"><button id="cutInv" data-tip="Seçimi tersine çevir" data-key="Ctrl+Shift+I">Tersine çevir</button><button id="cutClr" data-tip="Seçimi kaldır" data-key="Esc">Temizle</button></div>`;
  }
  S.innerHTML = h;
  const col = S.querySelector('#ieCol'); if (col) col.oninput = col.onchange = () => { IE_SET.color = col.value; ieSaveSet(); };
  const rng = (id, fn, fmt) => { const el = S.querySelector(id); if (el) el.oninput = () => { fn(+el.value); el.parentElement.querySelector('.rv').textContent = fmt(+el.value); ieRender(); }; };
  rng('#bkTol', v => { BK.tol = v; localStorage.setItem('ieBucket', JSON.stringify(BK)); }, v => v);
  rng('#ieOp', v => { IE_SET.opacity = v; ieSaveSet(); }, v => Math.round(v * 100) + '%');
  const ba = S.querySelector('#bkAll'); if (ba) ba.onchange = () => { BK.all = ba.checked; localStorage.setItem('ieBucket', JSON.stringify(BK)); };
  S.querySelectorAll('.cutModes button').forEach(b => b.onclick = () => { if (SEL.mode === 'pen' && b.dataset.m !== 'pen') ieCommitPath(); SEL.mode = b.dataset.m; ieCutSave(); ieSetUI(); ieRender(); if (SEL.mode === 'auto' && !ieSelHas()) ieAutoSubject(); });
  S.querySelectorAll('.cutOp button').forEach(b => b.onclick = () => { SEL.op = b.dataset.o; ieCutSave(); ieSetUI(); ieRender(); });
  rng('#cutSz', v => { SEL.size = v; ieCutSave(); }, v => v + 'px');
  rng('#cutF', v => { SEL.feather = v; ieCutSave(); }, v => v + 'px');
  rng('#cutS', v => { SEL.shift = v; ieCutSave(); }, v => (v > 0 ? '+' : '') + v + 'px');
  const on = (id, fn) => { const el = S.querySelector(id); if (el) el.onclick = fn; };
  on('#cutAuto', ieAutoSubject); on('#cutCopy', () => ieSelToLayer(false)); on('#cutCut', () => ieSelToLayer(true));
  on('#cutInv', () => { ieSelInvert(); ieSetUI(); }); on('#cutClr', ieSelClear);
}; }
{ const _t = ieTool; ieTool = function (t) {
  if (IE.tool === 'cut' && t !== 'cut' && SEL.path.length && SEL.closed) ieCommitPath();
  if (IE.tool === 'cut' && t !== 'cut' && SEL.path.length && !SEL.closed) { SEL.path = []; }
  const r = _t.apply(this, arguments);
  const cv = $('#ieCv'); if (cv && !IE.space) { if (t === 'bucket') cv.style.cursor = 'cell'; if (t === 'cut') cv.style.cursor = SEL.mode === 'brush' ? 'none' : 'crosshair'; }
  if (t === 'cut') ieAnts(); return r;
}; }
{ const _c = ieCursor; ieCursor = function () { _c(); const cv = $('#ieCv'); if (cv && !IE.space) { if (IE.tool === 'bucket') cv.style.cursor = 'cell'; if (IE.tool === 'cut') cv.style.cursor = SEL.mode === 'brush' ? 'none' : 'crosshair'; } }; }
{ const _r = ieRender; ieRender = function () { _r.apply(this, arguments); const cv = $('#ieCv'); if (!cv || !IE.doc) return; const g = cv.getContext('2d'), dpr = devicePixelRatio || 1; g.save(); g.setTransform(dpr, 0, 0, dpr, 0, 0); ieDrawSel(g); g.restore(); }; }
{ const _d = iePointerDown; iePointerDown = function (e) {
  if (!IE.doc || e.button !== 0 || IE.space || (IE.tool !== 'bucket' && IE.tool !== 'cut')) return _d.apply(this, arguments);
  const cv = $('#ieCv'), p = iePt(e);
  if (IE.tool === 'bucket') return ieBucket(p);
  if (SEL.mode === 'auto') { SEL.mode = 'brush'; ieCutSave(); ieSetUI(); } // otomatik seçimden sonra tuvale tıklamak fırçayla düzeltmedir
  cv.setPointerCapture(e.pointerId);
  const up = fn => { const mv = ev => { IE.mouse = iePt(ev); IE.mouse.ev = ev; fn(IE.mouse); }; const u = () => { cv.removeEventListener('pointermove', mv); cv.removeEventListener('pointerup', u); cv.removeEventListener('pointercancel', u); IE.drag = false; if (IE._up) { const f = IE._up; IE._up = null; f(); } ieRender(); }; IE.drag = true; cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', u); cv.addEventListener('pointercancel', u); };
  ieCutDown(e, p, up);
}; }
// tuval değişince (kırpma, boyut, geri al) seçim geçersiz olur
{ const _ch = ieChanged; ieChanged = function () { if (SEL.mask && IE.doc && (SEL.mask.width !== IE.doc.w || SEL.mask.height !== IE.doc.h)) { SEL.mask = null; SEL.path = []; SEL.closed = false; SEL.ver++; } return _ch.apply(this, arguments); }; }
{ const _o = ieOpen; ieOpen = function () { SEL.mask = null; SEL.path = []; SEL.closed = false; SEL.ver++; return _o.apply(this, arguments); }; }
function ieKeyHook(e) {
  const k = e.key.toLowerCase();
  if (e.ctrlKey && k === 'j') { e.preventDefault(); ieSelToLayer(e.shiftKey); return true; }
  if (e.ctrlKey && e.shiftKey && k === 'i') { e.preventDefault(); ieSelInvert(); ieSetUI(); return true; }
  if (IE.tool !== 'cut') return false;
  if (e.key === 'Alt') { e.preventDefault(); SEL.altDown = true; ieRender(); return true; }
  if (SEL.mode === 'pen' && SEL.path.length) {
    if (e.key === 'Enter') { e.preventDefault(); if (!SEL.closed && SEL.path.length > 2) { SEL.closed = true; SEL.pathOp = SEL.op; } else if (SEL.closed) { ieCommitPath(); ieRender(); } ieSetUI(); ieRender(); return true; }
    if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); if (SEL.selPt >= 0) { SEL.path.splice(SEL.selPt, 1); SEL.selPt = -1; } else if (!SEL.closed) SEL.path.pop(); if (SEL.path.length < 3) SEL.closed = false; ieSetUI(); ieRender(); return true; }
    if (e.key === 'Escape') { e.preventDefault(); SEL.path = []; SEL.closed = false; ieSetUI(); ieRender(); return true; }
  }
  if (e.key === 'Escape') { e.preventDefault(); ieSelClear(); return true; }
  if (SEL.mode === 'brush' && (e.key === '[' || e.key === ']')) { SEL.size = clamp(Math.round(SEL.size * (e.key === ']' ? 1.2 : 1 / 1.2)) + (e.key === ']' ? 1 : 0), 2, 300); ieCutSave(); ieSetUI(); ieRender(); return true; }
  return false;
}
addEventListener('keyup', e => { if (e.key === 'Alt' && SEL.altDown) { SEL.altDown = false; if (ieOpenNow()) ieRender(); } }, true);

// ===================== Yan panelleri boyutlandırma =====================
{ const _b = ieBuild; ieBuild = function () {
  const first = !IE.built; const r = _b.apply(this, arguments); if (!first) return r;
  const D = $('#imgEd'), M = D.querySelector('.ieMain'), Sd = D.querySelector('.ieSide'), St = D.querySelector('.ieSet');
  const load = () => { try { const v = JSON.parse(localStorage.getItem('iePanels') || '{}'); if (v.w) M.style.setProperty('--ieSideW', v.w + 'px'); if (v.h) Sd.style.setProperty('--ieSetH', v.h + 'px'); } catch { } };
  const save = () => { try { localStorage.setItem('iePanels', JSON.stringify({ w: Sd.getBoundingClientRect().width, h: St.getBoundingClientRect().height })); } catch { } };
  load();
  const drag = (el, fn) => el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture(e.pointerId); el.classList.add('on'); document.body.classList.add('ieResizing'); const mv = ev => fn(ev); const u = () => { el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', u); el.classList.remove('on'); document.body.classList.remove('ieResizing'); save(); ieResize(); }; el.addEventListener('pointermove', mv); el.addEventListener('pointerup', u); });
  drag(D.querySelector('.ieSplitV'), ev => { const w = clamp(innerWidth - ev.clientX, 200, Math.min(640, innerWidth - 360)); M.style.setProperty('--ieSideW', w + 'px'); ieResize(); });
  drag(D.querySelector('.ieSplitH'), ev => { const top = Sd.getBoundingClientRect().top, h = clamp(ev.clientY - top, 80, Sd.getBoundingClientRect().height - 140); Sd.style.setProperty('--ieSetH', h + 'px'); });
  D.querySelector('.ieSplitV').ondblclick = () => { M.style.removeProperty('--ieSideW'); save(); ieResize(); };
  D.querySelector('.ieSplitH').ondblclick = () => { Sd.style.removeProperty('--ieSetH'); save(); };
  return r;
}; }
