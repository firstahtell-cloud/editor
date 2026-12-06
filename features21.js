// features21.js — Görsel modu (Genel Editör 4.8): görseller video editörünün kendi motorunda, kapak tasarımcısı gibi açılır.
// Metin, Özellikler paneli, katmanlar, dolap, G/C/tekerlek/Shift+A, efektler, yeşil ekran… hepsi video editöründen gelir.
// Üstüne görsele özel araçlar: kalem, fırça, silgi, kova, kesme kalemi, tuval kırpma ve tuval boyutu.
// Çizim katmanı = piksel tuvali olan görsel klip (proj.media[mid].paint). Her çizimde yeni sürüm oluşur, böylece Ctrl+Z pikselleri de geri alır.
'use strict';
const gOn = () => !!(coverCtx && coverCtx.owner === 'img');
if (!document.getElementById('imgEd')) { const d = document.createElement('div'); d.id = 'imgEd'; d.className = 'hidden'; document.body.appendChild(d); IE.built = true; } // eski görsel düzenleyici artık açılmaz
COVER_KIND.img = { fmt: '1:1', out: [1080, 1080], label: 'Görsel' };

// ===================== çizim tuvalleri =====================
const PAINT = new Map(); // mid -> { cv, url, w, h }
const gIsPaint = mid => PAINT.has(mid) || !!(proj.media[mid] && proj.media[mid].paint);
function gCv(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); c.naturalWidth = c.width; c.naturalHeight = c.height; c.complete = true; return c; }
function gPaintCv(mid) {
  const e = PAINT.get(mid); if (!e) return null; if (e.cv) return e.cv;
  e.cv = gCv(e.w, e.h); if (e.url) { const im = new Image(); im.onload = () => { e.cv.getContext('2d').drawImage(im, 0, 0); draw(); }; im.src = e.url; }
  return e.cv;
}
function gRegister(cv, name) { // yeni çizim sürümü
  const mid = 'pt_' + uid(); PAINT.set(mid, { id: mid, cv, w: cv.width, h: cv.height });
  proj.media[mid] = { id: mid, path: '', name: name || T('Çizim'), kind: 'image', dur: 10, hasAudio: false, paint: true }; return mid;
}
const gRetQ = [];
function gRetire(mid) { // eski sürüm: PNG olarak saklanır; son 8 sürüm bellekte kalır (geri almada titreme olmasın), daha eskiler bellekten atılır
  const e = PAINT.get(mid); if (!e || !e.cv) return; try { if (!e.url) e.url = e.cv.toDataURL('image/png'); } catch { return; }
  gRetQ.push(mid); while (gRetQ.length > 8) { const o = PAINT.get(gRetQ.shift()); if (o && o.url && !gUsedPaints().has(o.id)) o.cv = null; }
}
{ const _ef = elFor; elFor = function (c) { if (c && c.type === 'image' && PAINT.has(c.mediaId)) return gPaintCv(c.mediaId); return _ef.apply(this, arguments); }; }
async function gLoadPaints(paints) {
  for (const [mid, url] of Object.entries(paints || {})) {
    const im = new Image(); im.src = url; try { await im.decode(); } catch { continue; }
    const cv = gCv(im.naturalWidth, im.naturalHeight); cv.getContext('2d').drawImage(im, 0, 0); PAINT.set(mid, { id: mid, cv, url, w: cv.width, h: cv.height });
  }
}

// ===================== arka plan (önizlemede damalı, dışa aktarmada saydam/beyaz) =====================
let gBg = 'black', gChk = null;
function renderBg(c2, preview) {
  if (!gOn()) { c2.fillStyle = '#000'; c2.fillRect(0, 0, W, H); return; }
  if (preview) { if (!gChk) { const p = gCv(32, 32), x = p.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 32, 32); x.fillStyle = '#d6d6dc'; x.fillRect(0, 0, 16, 16); x.fillRect(16, 16, 16, 16); gChk = c2.createPattern(p, 'repeat'); } c2.fillStyle = gChk; c2.fillRect(0, 0, W, H); return; }
  if (gBg === 'none') return; c2.fillStyle = gBg === 'white' ? '#fff' : '#000'; c2.fillRect(0, 0, W, H);
}
function gRender(k = 1, bg = 'none', only) { // projeyi (ya da tek klibi) tuvale çiz
  const o = gCv(W * k, H * k), x = o.getContext('2d'), keep = { proj, sel, bg: gBg }; sel = null; gBg = bg;
  try { if (only) { const cl = JSON.parse(JSON.stringify(only)); cl.hidden = false; proj = Object.assign({}, keep.proj, { tracks: [{ id: 'tt', kind: 'visual', clips: [cl] }], layers: undefined }); } renderAt(0, x, false, k); }
  finally { proj = keep.proj; sel = keep.sel; gBg = keep.bg; }
  return o;
}

// ===================== klip ↔ piksel dönüşümü =====================
function gMat(c) { // klibin kaynak pikselinden proje koordinatına
  const src = elFor(c); if (!src) return null; const [sw, sh] = srcSize(c, src); if (!sw) return null;
  const g = geomOf(c, 0), f = fitScale(c, sw, sh), dw = sw * f, dh = sh * f, cr = c.p.crop;
  const M = new DOMMatrix().translateSelf(W / 2 + g.x, H / 2 + g.y).rotateSelf(g.r).scaleSelf(g.s, g.s);
  if (c.p.mirror) M.scaleSelf(-1, 1); M.scaleSelf(c.p.msx ?? 1, c.p.msy ?? 1);
  if (cr) M.translateSelf(-(cr.l - cr.r) * dw / 2, -(cr.t - cr.b) * dh / 2);
  M.translateSelf(-dw / 2, -dh / 2).scaleSelf(f, f); return { M, src, sw, sh, k: Math.abs(g.s * f * (((c.p.msx ?? 1) + (c.p.msy ?? 1)) / 2)) || 1 };
}
const gLocal = (G, p) => { const q = G.M.inverse().transformPoint(new DOMPoint(p.x, p.y)); return { x: q.x, y: q.y }; };
function gTopIds() { return visualOrder().map(c => c.id); }
function gAddPaintClip(cv, name, aboveId) { // belge boyutunda, ortada duran yeni çizim katmanı
  const mid = gRegister(cv, name), c = { id: uid(), type: 'image', mediaId: mid, name: name || T('Çizim'), start: 0, in: 0, dur: 10, p: Object.assign(baseP(), { fit: 'contain' }), kf: {} };
  proj.tracks.unshift({ id: uid(), kind: 'visual', clips: [c] });
  const ids = gTopIds().filter(x => x !== c.id), i = aboveId ? ids.indexOf(aboveId) : -1; ids.splice(Math.max(0, i), 0, c.id); proj.layers = ids;
  return c;
}
function gNewLayer() { commit(); const c = gAddPaintClip(gCv(W, H), T('Çizim') + ' ' + (allClips().filter(x => gIsPaint(x.mediaId)).length + 1)); sel = c.id; refreshAll(); return c; }
function gTarget() { // çizilecek klip: seçili çizim/görsel klibi; yoksa yeni çizim katmanı
  const c = sel && findClip(sel)?.clip;
  if (c && c.type === 'image' && !c.hidden) {
    if (gIsPaint(c.mediaId)) return c;
    const im = elFor(c); if (im && (im.naturalWidth || im.width)) { const cv = gCv(im.naturalWidth || im.width, im.naturalHeight || im.height); cv.getContext('2d').drawImage(im, 0, 0); c.mediaId = gRegister(cv, c.name); return c; } // dosya görseli → düzenlenebilir
  }
  const n = gAddPaintClip(gCv(W, H), T('Çizim') + ' ' + (allClips().filter(x => gIsPaint(x.mediaId)).length + 1), c && c.id); sel = n.id; return n;
}
function gNewVersion(c) { const old = c.mediaId, src = gPaintCv(old), cv = gCv(src.width, src.height); cv.getContext('2d').drawImage(src, 0, 0); c.mediaId = gRegister(cv, proj.media[old]?.name || c.name); setTimeout(() => gRetire(old), 50); return { old, cv }; }

// ===================== araçlar =====================
let gTool = 'select';
const G_SET = { size: 14, opacity: 1, color: '#ff3b30' };
try { Object.assign(G_SET, JSON.parse(localStorage.getItem('gSet') || '{}')); } catch { }
const gSaveSet = () => { try { localStorage.setItem('gSet', JSON.stringify(G_SET)); } catch { } };
const G_TOOLS = [['select', 'Seç / taşı', 'V', 'move'], ['pen', 'Kalem', 'P', 'edit'], ['brush', 'Fırça', 'B', 'brush'], ['eraser', 'Silgi', 'E', 'eraser'], ['bucket', 'Kova', 'D', 'bucket'],
  ['cut', 'Kesme kalemi', 'K', 'lasso'], ['ccrop', 'Tuvali kırp', 'Shift+C', 'crop'], ['csize', 'Tuval boyutu', 'Shift+R', 'resize']];
function gSync() { // kesme kalemi kodu (görsel düzenleyiciden) için sanal belge
  const dpr = devicePixelRatio || 1; if (!IE.doc || !IE.doc.virt) IE.doc = { virt: true, id: 'g', layers: [], w: W, h: H };
  IE.doc.w = W; IE.doc.h = H; IE.zoom = VIEW.s / dpr; IE.ox = VIEW.ox / dpr; IE.oy = VIEW.oy / dpr; IE.tool = gTool === 'ccrop' ? 'crop' : gTool;
}
function gSetTool(t) {
  if (t === 'csize') return gCanvasSize();
  if (gTool === 'cut' && t !== 'cut') { if (SEL.closed) ieCommitPath(); else SEL.path = []; if (MG.on) mgCancel(); }
  gTool = t; gSync(); if (t === 'ccrop') IE.crop = { x: 0, y: 0, w: W, h: H }; else IE.crop = null;
  document.querySelectorAll('#gTools [data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  gCursor(); gOpts(); if (t === 'cut') gAnts(); draw();
}
function gCursor() { cv.style.cursor = !gOn() || gTool === 'select' ? '' : gTool === 'bucket' ? 'cell' : (gTool === 'cut' && SEL.mode !== 'brush') || gTool === 'ccrop' ? 'crosshair' : 'none'; }
let gAntRaf = 0, gAntT = 0;
function gAnts() { cancelAnimationFrame(gAntRaf); const tick = ts => { if (!gOn() || gTool !== 'cut') return; if (ts - gAntT > 110) { gAntT = ts; SEL.antPh = ((SEL.antPh || 0) + 1) % 8; if (ieSelHas() || SEL.path.length || MG.on) draw(); } gAntRaf = requestAnimationFrame(tick); }; gAntRaf = requestAnimationFrame(tick); }

// görsel düzenleyicinin kesme kalemi kodu bu moda bağlanır
ieRender = () => { if (gOn()) draw(); };
ieSetUI = () => { if (gOn()) gOpts(); };
ieStatus = s => { status(s); clearTimeout(ieStatus._t); if (s) ieStatus._t = setTimeout(() => status(''), 3000); };
ieChanged = () => { MG.stale = true; if (gOn()) draw(); };
ieTool = t => gSetTool(t === 'move' ? 'select' : t === 'crop' ? 'ccrop' : t);
ieCursor = gCursor; ieSnap = () => commit();
ieComposite = (k = 1, bg) => gRender(k, bg === '#ffffff' ? 'white' : 'none');
{ const _c = commit; commit = function () { MG.stale = true; return _c.apply(this, arguments); }; }

// ===================== çizim (kalem, fırça, silgi) ve kova =====================
let gStroke = null;
function gPt(e) { const r = cv.getBoundingClientRect(), [x, y] = canvasPt(e); return { x, y, sx: e.clientX - r.left, sy: e.clientY - r.top }; }
function gStrokeStart(p) {
  commit(); const c = gTarget(), { cv: work } = gNewVersion(c), G = gMat(c); if (!G) return;
  const base = gCv(work.width, work.height); base.getContext('2d').drawImage(work, 0, 0);
  const st = gCv(work.width, work.height), lp = gLocal(G, p);
  gStroke = { c, G, work, base, st, sg: st.getContext('2d'), last: lp, carry: 0, tool: gTool, w: G_SET.size / G.k };
  gSeg(lp); gComp(); refreshAll();
}
function gSeg(p) {
  const s = gStroke, g = s.sg, a = s.last, r = s.w / 2;
  if (s.tool === 'brush') { const dx = p.x - a.x, dy = p.y - a.y, d = Math.hypot(dx, dy), step = Math.max(1, r * 0.25), col = hexRgba(G_SET.color, 0.35); let t = s.carry; while (t <= d) { const k = d ? t / d : 0; ieDab(g, a.x + dx * k, a.y + dy * k, r, col); t += step; } s.carry = t - d; }
  else { g.strokeStyle = s.tool === 'eraser' ? '#000' : G_SET.color; g.lineWidth = s.w; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(p.x + (a.x === p.x && a.y === p.y ? 0.01 : 0), p.y); g.stroke(); }
  s.last = p;
}
function gComp() { const s = gStroke, g = s.work.getContext('2d'); g.save(); g.globalCompositeOperation = 'copy'; g.drawImage(s.base, 0, 0); g.globalCompositeOperation = s.tool === 'eraser' ? 'destination-out' : 'source-over'; g.globalAlpha = G_SET.opacity; g.drawImage(s.st, 0, 0); g.restore(); }
function gBucket(p) {
  commit(); const c = gTarget(), { cv: work } = gNewVersion(c), G = gMat(c); if (!G) return;
  const lp = gLocal(G, p), lx = Math.floor(lp.x), ly = Math.floor(lp.y), Wd = work.width, Hd = work.height; if (lx < 0 || ly < 0 || lx >= Wd || ly >= Hd) { undo(); return; }
  const src = work.getContext('2d').getImageData(0, 0, Wd, Hd).data, i0 = (ly * Wd + lx) * 4, r0 = src[i0], g0 = src[i0 + 1], b0 = src[i0 + 2], a0 = src[i0 + 3], tol = BK.tol * 2.55;
  const same = i => { const a = src[i + 3]; if (a0 === 0 && a === 0) return true; return Math.abs(src[i] - r0) <= tol && Math.abs(src[i + 1] - g0) <= tol && Math.abs(src[i + 2] - b0) <= tol && Math.abs(a - a0) <= tol; };
  const M = new Uint8Array(Wd * Hd), stack = [lx, ly];
  while (stack.length) { const y = stack.pop(); let x = stack.pop(); while (x >= 0 && !M[y * Wd + x] && same((y * Wd + x) * 4)) x--; x++; let up = false, dn = false;
    for (; x < Wd && !M[y * Wd + x] && same((y * Wd + x) * 4); x++) { M[y * Wd + x] = 1;
      if (y > 0) { const u = !M[(y - 1) * Wd + x] && same(((y - 1) * Wd + x) * 4); if (u && !up) { stack.push(x, y - 1); up = true; } else if (!u) up = false; }
      if (y < Hd - 1) { const v = !M[(y + 1) * Wd + x] && same(((y + 1) * Wd + x) * 4); if (v && !dn) { stack.push(x, y + 1); dn = true; } else if (!v) dn = false; } } }
  const n = parseInt(G_SET.color.slice(1), 16), out = new ImageData(Wd, Hd), o = out.data;
  for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) { const k = y * Wd + x; if (!(M[k] || (x > 0 && M[k - 1]) || (x < Wd - 1 && M[k + 1]) || (y > 0 && M[k - Wd]) || (y < Hd - 1 && M[k + Wd]))) continue; o[k * 4] = n >> 16 & 255; o[k * 4 + 1] = n >> 8 & 255; o[k * 4 + 2] = n & 255; o[k * 4 + 3] = 255; }
  const t = gCv(Wd, Hd); t.getContext('2d').putImageData(out, 0, 0);
  if (ieSelHas()) { const sm = gCv(Wd, Hd), sg = sm.getContext('2d'); sg.setTransform(G.M.inverse()); sg.drawImage(ieSelFinal(), 0, 0); const tg = t.getContext('2d'); tg.globalCompositeOperation = 'destination-in'; tg.drawImage(sm, 0, 0); } // seçim varsa yalnız içi
  const g = work.getContext('2d'); g.save(); g.globalAlpha = G_SET.opacity; g.drawImage(t, 0, 0); g.restore(); refreshAll();
}

// ===================== seçimi yeni katmana al (kesme kalemi) =====================
ieSelToLayer = function (cut) {
  if (!ieSelHas()) return ieStatus(T('Önce bir alan seç'));
  const fm = ieSelFinal(), c = sel && findClip(sel)?.clip; commit();
  const src = c && !c.hidden ? gRender(1, 'none', c) : gRender(1, 'none');
  const n = gCv(W, H), g = n.getContext('2d'); g.drawImage(src, 0, 0); g.globalCompositeOperation = 'destination-in'; g.drawImage(fm, 0, 0);
  if (cut && c && c.type === 'image') { if (!gIsPaint(c.mediaId)) gTarget(); const { cv: w } = gNewVersion(c), G = gMat(c); const wg = w.getContext('2d'); wg.save(); wg.setTransform(G.M.inverse()); wg.globalCompositeOperation = 'destination-out'; wg.drawImage(fm, 0, 0); wg.restore(); }
  const nc = gAddPaintClip(n, T('Kesik') + ' ' + (allClips().filter(x => /^(Kesik|Cutout) /.test(x.name)).length + 1), c && c.id);
  SEL.mask = null; SEL.path = []; SEL.closed = false; SEL.ver++; sel = nc.id; gSetTool('select'); refreshAll();
  ieStatus(cut ? T('Seçim yeni katmana kesildi') : T('Seçim yeni katmana kopyalandı'));
};

// ===================== tuval kırpma ve tuval boyutu =====================
function gShiftAll(dx, dy) { for (const c of allClips()) { c.p.x = Math.round((c.p.x || 0) + dx); c.p.y = Math.round((c.p.y || 0) + dy); for (const p of ['x', 'y']) if (c.kf && c.kf[p]) c.kf[p].forEach(k => k.v += p === 'x' ? dx : dy); } }
function gSetFmt(w, h) { proj.fmt = Object.assign({}, proj.fmt, { w, h }); applyFormat(); SEL.mask = null; SEL.ver++; gKindLabel(); refreshAll(); fitCanvas(); }
function gApplyCanvasCrop() {
  const r = IE.crop; if (!r || (r.x === 0 && r.y === 0 && r.w === W && r.h === H)) return gSetTool('select');
  commit(); gShiftAll(-(r.x + r.w / 2 - W / 2), -(r.y + r.h / 2 - H / 2)); gSetFmt(Math.round(r.w), Math.round(r.h)); gSetTool('select'); ieStatus(T('Kırpıldı (Ctrl+Z ile geri alınır)'));
}
async function gCanvasSize() {
  const html = `<div class="row"><label>Genişlik</label><input id="rzW" type="number" min="16" max="8000" value="${W}"><span>px</span></div>
    <div class="row"><label>Yükseklik</label><input id="rzH" type="number" min="16" max="8000" value="${H}"><span>px</span></div>
    <div class="row"><label>Yöntem</label><div class="niBg rzM"><button data-m="scale" class="on">Görseli ölçekle</button><button data-m="canvas">Tuvali değiştir</button></div><span></span></div>
    <div class="hint2">"Görseli ölçekle" her şeyi büyütüp küçültür (oran korunur). "Tuvali değiştir" içeriği ortada bırakıp kenarları genişletir ya da keser.</div>`;
  const pr = dialog({ title: 'Görsel boyutu', html, wide: true, buttons: [{ label: 'İptal', v: 'c', cls: 'ghost' }, { label: 'Uygula', v: 'ok', cls: 'primary' }] });
  const X = $('#dlg .dextra'), wI = X.querySelector('#rzW'), hI = X.querySelector('#rzH'); let mode = 'scale';
  const lock = () => mode === 'scale'; wI.oninput = () => { if (lock()) hI.value = Math.max(16, Math.round(+wI.value * H / W)); }; hI.oninput = () => { if (lock()) wI.value = Math.max(16, Math.round(+hI.value * W / H)); };
  X.querySelectorAll('.rzM button').forEach(b => b.onclick = () => { mode = b.dataset.m; X.querySelectorAll('.rzM button').forEach(x => x.classList.toggle('on', x === b)); if (lock()) wI.oninput(); });
  const r = await pr; if (r.v !== 'ok') return;
  const W2 = clamp(Math.round(+wI.value || W), 16, 8000), H2 = clamp(Math.round(+hI.value || H), 16, 8000); if (W2 === W && H2 === H) return;
  commit();
  if (mode === 'scale') { const k = W2 / W; for (const c of allClips()) { c.p.x = (c.p.x || 0) * k; c.p.y = (c.p.y || 0) * k; if (c.type === 'shape') { c.p.w *= k; c.p.h *= k; } else c.p.scale = (c.p.scale ?? 1) * k; } }
  gSetFmt(W2, H2);
}

// ===================== araç çubuğu ve seçenekler =====================
function gKindLabel() { const k = $('#cvKind'); if (k && gOn()) k.textContent = `${T('Görsel')} · ${W}×${H}`; }
(() => {
  const bar = document.createElement('div'); bar.id = 'gTools';
  bar.innerHTML = G_TOOLS.map(([k, n, key, ic]) => `<button data-t="${k}" data-tip="${n}" data-key="${key}" aria-label="${n}">${icon(ic, 19)}</button>`).join('') + `<span class="gsep"></span><button id="gNew" data-tip="Boş çizim katmanı" aria-label="Boş çizim katmanı">${icon('plus', 19)}</button>`;
  const opts = document.createElement('div'); opts.id = 'gOpts';
  $('#view').append(bar, opts);
  bar.querySelectorAll('[data-t]').forEach(b => b.onclick = () => gSetTool(b.dataset.t)); bar.querySelector('#gNew').onclick = gNewLayer;
  const cb = $('#coverBar'), png = document.createElement('button'); png.id = 'gPng'; png.innerHTML = `${icon('download', 17)}<span>PNG</span>`; png.dataset.tip = T('PNG olarak dışa aktar');
  const jpg = document.createElement('button'); jpg.id = 'gJpg'; jpg.className = 'primary'; jpg.innerHTML = `${icon('download', 17)}<span>JPG</span>`; jpg.dataset.tip = T('JPG olarak dışa aktar');
  $('#cvJpg').after(png, jpg); png.onclick = () => gExport('png'); jpg.onclick = () => gExport('jpg');
})();
function gOpts() {
  const O = $('#gOpts'); if (!O) return; gSync(); const t = gTool; let h = '';
  const rng = (id, label, min, max, step, v, fmt) => `<div class="row"><label>${label}</label><input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${v}"><b class="rv">${fmt(v)}</b></div>`;
  if (t === 'pen' || t === 'brush' || t === 'eraser') {
    h = rng('goSz', 'Kalınlık', 1, 300, 1, G_SET.size, v => v + 'px') + rng('goOp', 'Opaklık', 0.05, 1, 0.01, G_SET.opacity, v => Math.round(v * 100) + '%') + (t !== 'eraser' ? `<div class="row gcol"><label>Renk</label><input id="goCol" type="color" value="${G_SET.color}"><span></span></div>` : '');
  } else if (t === 'bucket') {
    h = `<div class="row gcol"><label>Renk</label><input id="goCol" type="color" value="${G_SET.color}"><span></span></div>` + rng('goTol', 'Tolerans', 0, 100, 1, BK.tol, v => v) + rng('goOp', 'Opaklık', 0.05, 1, 0.01, G_SET.opacity, v => Math.round(v * 100) + '%');
  } else if (t === 'cut') {
    const has = ieSelHas();
    h = `<div class="niBg gModes">${CUT_MODES.map(([k, n, ic]) => `<button data-m="${k}" class="${SEL.mode === k ? 'on' : ''}" data-tip="${n}">${icon(ic, 16)}<span>${n}</span></button>`).join('')}</div>
      <div class="niBg gOp"><button data-o="add" class="${SEL.op === 'add' ? 'on' : ''}">＋ Ekle</button><button data-o="sub" class="${SEL.op === 'sub' ? 'on' : ''}">− Çıkar</button></div>
      ${SEL.mode === 'brush' ? rng('goCs', 'Fırça', 2, 300, 1, SEL.size, v => v + 'px') : ''}
      ${rng('goF', 'Yumuşat', 0, 40, 0.5, SEL.feather, v => v + 'px')}${rng('goE', 'Kenar', -20, 20, 1, SEL.shift, v => (v > 0 ? '+' : '') + v + 'px')}
      <div class="niBg gView">${[['redSel', 'Seçili kırmızı'], ['redOut', 'Dışı kırmızı'], ['dim', 'Dışı karart']].map(([k, n]) => `<button data-v="${k}" class="${SEL.view === k ? 'on' : ''}">${n}</button>`).join('')}</div>
      <button id="goCopy" class="primary" ${has ? '' : 'disabled'} data-tip="Seçimi yeni katmana kopyala" data-key="Ctrl+J">${icon('dup', 15)} Kopyala</button><button id="goCut" ${has ? '' : 'disabled'} data-tip="Seçimi yeni katmana kes (asıl resimden çıkar)" data-key="Ctrl+Shift+J">${icon('crop', 15)} Kes</button>
      <button id="goInv" data-key="Ctrl+Shift+I">Tersine çevir</button><button id="goClr" data-key="Esc">Temizle</button>
      <div class="gHint">${esc(T(CUT_HINT[SEL.mode]))}</div>`;
  } else if (t === 'ccrop') {
    const c = IE.crop || { w: W, h: H }; h = `<b class="ieCropInfo">${Math.round(c.w)} × ${Math.round(c.h)} px</b><button id="goCropOk" class="primary">✓ Uygula</button><button id="goCropNo">İptal</button><div class="gHint">${esc(T('Kenar ve köşeleri sürükle ya da yeni bir alan çiz. Enter: uygula, Esc: iptal. Kırpma tüm katmanlara uygulanır.'))}</div>`;
  }
  O.innerHTML = h; O.classList.toggle('on', !!h);
  const on = (id, ev, fn) => { const el = O.querySelector(id); if (el) el[ev] = fn; };
  const rb = (id, fn, fmt) => on(id, 'oninput', e => { fn(+e.target.value); e.target.parentElement.querySelector('.rv').textContent = fmt(+e.target.value); gSaveSet(); ieCutSave(); draw(); });
  rb('#goSz', v => G_SET.size = v, v => v + 'px'); rb('#goOp', v => G_SET.opacity = v, v => Math.round(v * 100) + '%'); rb('#goTol', v => { BK.tol = v; try { localStorage.setItem('ieBucket', JSON.stringify(BK)); } catch { } }, v => v);
  rb('#goCs', v => SEL.size = v, v => v + 'px'); rb('#goF', v => SEL.feather = v, v => v + 'px'); rb('#goE', v => SEL.shift = v, v => (v > 0 ? '+' : '') + v + 'px');
  const col = O.querySelector('#goCol'); if (col) col.oninput = col.onchange = () => { G_SET.color = col.value; gSaveSet(); };
  O.querySelectorAll('.gModes button').forEach(b => b.onclick = () => { if (SEL.mode === 'pen' && b.dataset.m !== 'pen') ieCommitPath(); if (MG.on) mgCancel(); SEL.mode = b.dataset.m; ieCutSave(); gOpts(); gCursor(); draw(); if (SEL.mode === 'auto' && !ieSelHas()) ieAutoSubject(); });
  O.querySelectorAll('.gOp button').forEach(b => b.onclick = () => { SEL.op = b.dataset.o; ieCutSave(); gOpts(); });
  O.querySelectorAll('.gView button').forEach(b => b.onclick = () => { SEL.view = b.dataset.v; try { localStorage.setItem('ieSelView', SEL.view); } catch { } SEL.dim = null; gOpts(); draw(); });
  on('#goCopy', 'onclick', () => ieSelToLayer(false)); on('#goCut', 'onclick', () => ieSelToLayer(true)); on('#goInv', 'onclick', () => { ieSelInvert(); gOpts(); }); on('#goClr', 'onclick', () => { ieSelClear(); });
  on('#goCropOk', 'onclick', gApplyCanvasCrop); on('#goCropNo', 'onclick', () => gSetTool('select'));
}

// ===================== fare =====================
let gRaf = 0; const gRedraw = () => { if (!gRaf) gRaf = requestAnimationFrame(() => { gRaf = 0; draw(); }); };
addEventListener('pointermove', e => {
  if (!gOn() || e.target !== cv) return; gSync(); IE.mouse = gPt(e); IE.mouse.ev = e;
  if (gStroke) return; if (gTool === 'cut' && SEL.mode === 'magnet' && MG.on) { MG.target = IE.mouse; if (!MG.raf) MG.raf = requestAnimationFrame(mgUpdate); }
  if (gTool !== 'select') gRedraw();
}, true);
cv.addEventListener('pointerleave', () => { if (gOn()) { IE.mouse = null; gRedraw(); } });
addEventListener('mousedown', e => { if (gOn() && gTool !== 'select' && e.target === cv) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
addEventListener('pointerdown', e => {
  if (!gOn() || gTool === 'select' || e.target !== cv || e.button !== 0) return;
  e.preventDefault(); e.stopImmediatePropagation(); gSync(); const p = gPt(e); cv.setPointerCapture(e.pointerId);
  const up = fn => { const mv = ev => { gSync(); IE.mouse = gPt(ev); IE.mouse.ev = ev; fn(IE.mouse, ev); }; const u = () => { cv.removeEventListener('pointermove', mv); cv.removeEventListener('pointerup', u); cv.removeEventListener('pointercancel', u); IE.drag = false; if (IE._up) { const f = IE._up; IE._up = null; f(); } draw(); }; IE.drag = true; cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', u); cv.addEventListener('pointercancel', u); };
  if (gTool === 'pen' || gTool === 'brush' || gTool === 'eraser') {
    gStrokeStart(p); if (!gStroke) return;
    up(m => { const lp = gLocal(gStroke.G, m); gSeg(lp); gComp(); draw(); }); IE._up = () => { gStroke = null; dirty = true; refreshAll(); }; return;
  }
  if (gTool === 'bucket') return gBucket(p);
  if (gTool === 'ccrop') return ieCropDown(p, up);
  if (gTool === 'cut') { if (SEL.mode === 'auto') { SEL.mode = 'brush'; ieCutSave(); gOpts(); } ieCutDown(e, p, up); }
}, true);
addEventListener('dblclick', e => { if (gOn() && gTool === 'cut' && SEL.mode === 'magnet' && MG.on && e.target === cv) { e.preventDefault(); e.stopImmediatePropagation(); mgClose(e.altKey); } }, true);

// ===================== çizim katmanı: önizlemeye seçim, fırça imleci, kırpma çerçevesi =====================
{ const _d = draw; draw = function () {
  _d.apply(this, arguments); if (!gOn()) return; gSync();
  const g = cv.getContext('2d'), dpr = devicePixelRatio || 1; g.save(); g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (gTool === 'cut') ieDrawSel(g);
  if (gTool === 'ccrop' && IE.crop) { ieDrawCrop(g); const ci = document.querySelector('#gOpts .ieCropInfo'); if (ci) ci.textContent = `${Math.round(IE.crop.w)} × ${Math.round(IE.crop.h)} px`; }
  if ((gTool === 'pen' || gTool === 'brush' || gTool === 'eraser') && IE.mouse) { const r = Math.max(1, G_SET.size * IE.zoom / 2); g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 1; g.beginPath(); g.arc(IE.mouse.sx, IE.mouse.sy, r, 0, Math.PI * 2); g.stroke(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.arc(IE.mouse.sx, IE.mouse.sy, r + 1, 0, Math.PI * 2); g.stroke(); }
  g.restore();
}; }

// ===================== klavye (yalnız görsel modunda; video kısayolları aynen çalışır) =====================
addEventListener('keydown', e => {
  if (!gOn() || !$('#dlg').classList.contains('hidden') || document.querySelector('#bmenuRoot .bmenu') || (typeof medOpen !== 'undefined' && medOpen)) return;
  const ae = document.activeElement; if (ae && (['INPUT', 'TEXTAREA', 'SELECT'].includes(ae.tagName) || ae.isContentEditable) && ae.type !== 'range' && ae.type !== 'checkbox') return;
  const k = e.key.toLowerCase(), stop = () => { e.preventDefault(); e.stopImmediatePropagation(); };
  if (e.ctrlKey && k === 'j') { stop(); return ieSelToLayer(e.shiftKey); }
  if (e.ctrlKey && e.shiftKey && k === 'i') { stop(); ieSelInvert(); return gOpts(); }
  if (gTool === 'cut') {
    if (e.key === 'Alt') { stop(); SEL.altDown = true; return draw(); }
    if (SEL.mode === 'magnet' && MG.on) { if (e.key === 'Enter') { stop(); return mgClose(false); } if (e.key === 'Backspace' || e.key === 'Delete') { stop(); return mgUndoAnchor(); } if (e.key === 'Escape') { stop(); return mgCancel(); } }
    if (SEL.mode === 'pen' && SEL.path.length) {
      if (e.key === 'Enter') { stop(); if (!SEL.closed && SEL.path.length > 2) { SEL.closed = true; SEL.pathOp = SEL.op; } else if (SEL.closed) ieCommitPath(); gOpts(); return draw(); }
      if (e.key === 'Backspace' || e.key === 'Delete') { stop(); if (SEL.selPt >= 0) { SEL.path.splice(SEL.selPt, 1); SEL.selPt = -1; } else if (!SEL.closed) SEL.path.pop(); if (SEL.path.length < 3) SEL.closed = false; gOpts(); return draw(); }
      if (e.key === 'Escape') { stop(); SEL.path = []; SEL.closed = false; gOpts(); return draw(); }
    }
    if (e.key === 'Escape') { stop(); return ieSelClear(); }
    if (SEL.mode === 'brush' && (e.key === '[' || e.key === ']')) { stop(); SEL.size = clamp(Math.round(SEL.size * (e.key === ']' ? 1.2 : 1 / 1.2)) + (e.key === ']' ? 1 : 0), 2, 300); ieCutSave(); gOpts(); return draw(); }
  }
  if (gTool === 'ccrop') { if (e.key === 'Enter') { stop(); return gApplyCanvasCrop(); } if (e.key === 'Escape') { stop(); return gSetTool('select'); } }
  if ((gTool === 'pen' || gTool === 'brush' || gTool === 'eraser') && (e.key === '[' || e.key === ']')) { stop(); G_SET.size = clamp(Math.round(G_SET.size * (e.key === ']' ? 1.2 : 1 / 1.2)) + (e.key === ']' ? 1 : 0), 1, 300); gSaveSet(); gOpts(); return draw(); }
  if (gTool !== 'select' && e.key === 'Escape') { stop(); return gSetTool('select'); }
  if (e.ctrlKey || e.altKey || e.metaKey) return;
  if (e.shiftKey) { if (k === 'c') { stop(); return gSetTool('ccrop'); } if (k === 'r') { stop(); return gCanvasSize(); } return; }
  const t = { v: 'select', p: 'pen', b: 'brush', e: 'eraser', d: 'bucket', k: 'cut' }[k]; if (t) { stop(); gSetTool(t); }
}, true);
addEventListener('keyup', e => { if (e.key === 'Alt' && SEL.altDown) { SEL.altDown = false; if (gOn()) draw(); } }, true);

// ===================== kaydet, dışa aktar, giriş/çıkış =====================
function gUsedPaints() { const s = new Set(); for (const c of allClips()) if (c.type === 'image' && PAINT.has(c.mediaId)) s.add(c.mediaId); return s; }
async function gSave(quiet) {
  const ctx = coverCtx, doc = ctx.doc, used = gUsedPaints(), paints = {};
  for (const mid of used) { const e = PAINT.get(mid); paints[mid] = e.cv ? e.cv.toDataURL('image/png') : e.url; }
  const P = JSON.parse(JSON.stringify(proj)); for (const k of Object.keys(P.media || {})) if (P.media[k].paint && !used.has(k)) delete P.media[k];
  doc.name = $('#cvName').value.trim() || doc.name; doc.proj = P;
  const data = { v: 2, id: doc.id, name: doc.name, w: W, h: H, proj: P, paints, thumb: makeThumb() };
  try { await window.api.imgSave(data); } catch { status(T('Kaydedilemedi')); return; }
  dirty = false; if (!quiet) { status(T('Kaydedildi ✓')); setTimeout(() => status(''), 1500); }
}
{ const _sc = saveCover; saveCover = async function (quiet) { if (gOn()) return gSave(quiet); return _sc.apply(this, arguments); }; }
{ const _ec = exitCover; exitCover = async function () {
  if (!gOn()) return _ec.apply(this, arguments);
  gSetTool('select'); SEL.mask = null; SEL.path = []; SEL.closed = false; homeTab = 'img'; document.body.classList.remove('gmode');
  const r = await _ec.apply(this, arguments); PAINT.clear(); return r;
}; }
async function gExport(ext) {
  const o = gRender(1, ext === 'jpg' ? 'white' : 'none'), blob = await new Promise(r => o.toBlob(r, ext === 'jpg' ? 'image/jpeg' : 'image/png', 0.92));
  const p = await window.api.imgExport({ name: $('#cvName').value.trim() || coverCtx.doc.name, ext, data: new Uint8Array(await blob.arrayBuffer()) });
  if (p) { status(T('Kaydedildi') + ': ' + p); setTimeout(() => status(''), 4000); }
}
async function gEnter(doc, fresh) {
  if (coverCtx) return; PAINT.clear(); await gLoadPaints(doc.paints);
  const proj2 = doc.proj; proj2.fmt = Object.assign({ fps: 30 }, proj2.fmt || {}, { w: doc.w || proj2.fmt.w, h: doc.h || proj2.fmt.h });
  for (const mid of Object.keys(doc.paints || {})) if (proj2.media[mid]) proj2.media[mid].paint = true;
  document.body.classList.add('gmode');
  enterCover({ id: doc.id, kind: 'img', name: doc.name, proj: proj2 }, 'img');
  gKindLabel(); gSetTool('select'); if (fresh) dirty = true;
}
function gFromOld(doc) { // eski görsel düzenleyici belgesi → video projesi
  const keep = IE.doc; IE.doc = doc; const w = doc.w, h = doc.h, P = newProject(), paints = {}, ids = [];
  P.fmt = { w, h, fps: 30 }; P.tracks = P.tracks.filter(t => t.kind === 'audio');
  try {
    for (const L of doc.layers) {
      let c;
      if (L.type === 'paint') {
        const cv = gCv(w, h); ieDrawLayer(cv.getContext('2d'), Object.assign({}, L, { visible: true, opacity: 1 }), true);
        const mid = 'pt_' + uid(); paints[mid] = cv.toDataURL('image/png'); P.media[mid] = { id: mid, path: '', name: L.name, kind: 'image', dur: 10, hasAudio: false, paint: true };
        c = { id: uid(), type: 'image', mediaId: mid, name: L.name, start: 0, in: 0, dur: 10, p: Object.assign(baseP(), { fit: 'contain', opacity: L.opacity }), kf: {} };
      } else if (L.type === 'text' || L.type === 'shape') {
        const q = ieGeo(L), base = L.type === 'text' ? ieTxtP(L) : L.p;
        c = { id: uid(), type: L.type, name: L.name, start: 0, in: 0, dur: 10, p: Object.assign(baseP(), JSON.parse(JSON.stringify(base)), { x: Math.round(q.cx - w / 2), y: Math.round(q.cy - h / 2), rotation: L.rot || 0, opacity: L.opacity }), kf: {} };
      } else continue;
      if (!L.visible) c.hidden = true; P.tracks.unshift({ id: uid(), kind: 'visual', clips: [c] }); ids.unshift(c.id);
    }
  } finally { IE.doc = keep; }
  if (!P.tracks.some(t => t.kind === 'visual')) P.tracks.unshift({ id: uid(), kind: 'visual', clips: [] });
  P.layers = ids; return { v: 2, id: doc.id, name: doc.name, w, h, proj: P, paints };
}
// eski giriş noktaları yeni moda yönlenir
ieOpen = function (doc, fresh) { gEnter(gFromOld(doc), fresh); };
{ const _oi = openImage; openImage = async function (id) { const d = await window.api.imgLoad(id); if (d && d.v === 2) return gEnter(d, false); return _oi.apply(this, arguments); }; }

// ===================== video editörü parçalarının görsel modunda davranışı =====================
{ const _rl = renderLib; renderLib = function () { // dolapta görseller ve videolar (videodan kare seçmek için)
  if (!gOn()) return _rl.apply(this, arguments); const all = library, cc = coverCtx; library = all.filter(m => m.kind !== 'audio'); coverCtx = null;
  try { return _rl.apply(this, arguments); } finally { coverCtx = cc; library = all; }
}; }
{ const _am = addMediaClip; addMediaClip = function (m, start, prefer, ed) {
  if (gOn() && m && m.kind === 'video') { setTimeout(() => pickVideoFrame((p, n) => addImageFile(p, n), m), 0); return { dur: 0, p: {} }; }
  if (gOn() && m && m.kind === 'audio') return { dur: 0, p: {} };
  return _am.apply(this, arguments);
}; }
{ const _mi = menuItems; menuItems = function () {
  const a = _mi.apply(this, arguments); if (!gOn() || cvTextOnly) return a;
  return [{ icon: '＋', label: 'Boş çizim katmanı', act: gNewLayer }, ...a];
}; }
{ const _rb = removeBg; removeBg = async function () { // çizim katmanında arka planı yerinde sil
  const c = sel && findClip(sel)?.clip; if (!(gOn() && c && c.type === 'image' && PAINT.has(c.mediaId))) return _rb.apply(this, arguments);
  const modal = (t, p) => { $('#modal').classList.remove('hidden'); $('#mText').textContent = t; $('#mBar').style.width = Math.round((p || 0) * 100) + '%'; };
  const off = window.api.onBgProgress && window.api.onBgProgress(d => modal(d.msg, d.p));
  try {
    modal(T('Model hazırlanıyor…'), 0); await window.api.bgEnsure(); modal(T('Arka plan kaldırılıyor… (ilk seferde biraz sürer)'), 1);
    const src = gPaintCv(c.mediaId), id = src.getContext('2d').getImageData(0, 0, src.width, src.height);
    if (!bgWorker) bgWorker = new Worker('bg-worker.js', { type: 'module' });
    const out = await new Promise((res, rej) => { bgWorker.onmessage = ev => ev.data.type === 'done' ? res(ev.data) : ev.data.type === 'error' ? rej(new Error(ev.data.msg)) : null; bgWorker.postMessage({ data: id.data.buffer, width: id.width, height: id.height }, [id.data.buffer]); });
    commit(); const { cv: w } = gNewVersion(c), t = gCv(out.width, out.height); t.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(out.data), out.width, out.height), 0, 0);
    const g = w.getContext('2d'); g.clearRect(0, 0, w.width, w.height); g.drawImage(t, 0, 0, w.width, w.height); refreshAll(); ieStatus(T('Arka plan kaldırıldı (Ctrl+Z ile geri alınır)'));
  } catch (e) { dialog({ title: 'Arka plan kaldırılamadı', text: String((e && e.message) || e), buttons: [{ label: 'Tamam', v: 'ok', cls: 'primary' }] }); }
  finally { $('#modal').classList.add('hidden'); off && off(); }
}; }
{ const _cl = clipToLib; clipToLib = async function (c) { // çizim katmanını dolaba eklerken önce dosyaya yaz
  if (!(gOn() && c && PAINT.has(c.mediaId))) return _cl.apply(this, arguments);
  const blob = await new Promise(r => gPaintCv(c.mediaId).toBlob(r, 'image/png')), path = await window.api.bgSavePng(new Uint8Array(await blob.arrayBuffer()));
  const m = { id: uid(), path, name: c.name, kind: 'image' }; if (!(await probeEl(m))) return;
  const P = JSON.parse(JSON.stringify(c.p)); delete P.x; delete P.y; m.alias = c.name; m.preset = { p: P, in: 0, dur: 10 };
  library.unshift(m); await saveLib(); ieStatus(T('Dolaba eklendi') + ': ' + c.name);
}; }
// dolaptan önizlemeye sürükle-bırak
$('#view').addEventListener('dragover', e => { if (gOn() && e.dataTransfer.types.includes('text/media')) e.preventDefault(); });
$('#view').addEventListener('drop', e => {
  if (!gOn() || !e.dataTransfer.types.includes('text/media')) return; e.preventDefault(); e.stopPropagation();
  const m = library.find(x => x.id === e.dataTransfer.getData('text/media')); if (!m) return; const [x, y] = canvasPt(e);
  if (m.kind === 'video') return pickVideoFrame((p, n) => addImageFile(p, n).then(c => { if (c) { c.p.x = Math.round(x - W / 2); c.p.y = Math.round(y - H / 2); refreshAll(); } }), m);
  if (m.kind !== 'image') return; commit(); const c = _addMediaClipRaw(m); if (!c) return; c.p.x = Math.round(x - W / 2); c.p.y = Math.round(y - H / 2); proj.layers = [c.id, ...gTopIds().filter(i => i !== c.id)]; sel = c.id; refreshAll();
});
function _addMediaClipRaw(m) { const c = addMediaClip(m, 0); return c && c.id ? c : null; }
