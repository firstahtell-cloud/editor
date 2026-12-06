// features22.js — Netlik bloğu türleri ve fırça maskesi
// Tür: dışı bulanık (eski netlik), içi bulanık, içi mozaik, içi renkli kutu (siyah bant). Şekil: dikdörtgen, elips ya da fırça.
// Fırça: blok seçiliyken "Fırçayla boya" ile önizlemede boyanır; maske blokla birlikte taşınır/büyür/döner (keyframe ile animasyon).
'use strict';
Object.assign(FOCUS_DEF, { kind: 'focus', fillC: '#000000' });
const FOCUS_KINDS = [['focus', 'Dışı bulanık (netlik)'], ['blur', 'İçi bulanık (sansür)'], ['mosaic', 'İçi mozaik (sansür)'], ['fill', 'İçi renkli kutu (bant)']];
const FOCUS_SHAPES = [['rect', 'Dikdörtgen'], ['ellipse', 'Elips (yuvarlak)'], ['brush', 'Fırça (boyayarak seç)']];

// ---------- fırça maskesi ----------
const MASKS = new Map(); // klip id -> { url, cv }
function focusMask(c, create) {
  const p = c.p, m = p.mask; let e = MASKS.get(c.id);
  if (!m) { if (!create) return null; const k = Math.min(1, 1600 / Math.max(p.w, p.h)), cv = document.createElement('canvas'); cv.width = Math.max(8, Math.round(p.w * k)); cv.height = Math.max(8, Math.round(p.h * k)); p.mask = { w: cv.width, h: cv.height, url: '' }; e = { url: '', cv }; MASKS.set(c.id, e); return cv; }
  if (e && e.url === m.url && e.cv.width === m.w) return e.cv;
  const cv = document.createElement('canvas'); cv.width = m.w; cv.height = m.h; e = { url: m.url, cv }; MASKS.set(c.id, e);
  if (m.url) { const im = new Image(); im.onload = () => { if (MASKS.get(c.id) === e) { cv.getContext('2d').drawImage(im, 0, 0); draw(); } }; im.src = m.url; }
  return cv;
}
function focusShape(g, c, p) { // bloğun şeklini (yerel koordinatta, merkez 0,0) beyaz doldur
  if (p.shape === 'brush') { const mc = focusMask(c, false); if (mc) g.drawImage(mc, -p.w / 2, -p.h / 2, p.w, p.h); return; }
  focusPath(g, p); g.fill();
}
// ---------- içi bulanık / mozaik / renkli kutu ----------
const [ckM, ckMc] = mkCv(), [ckE, ckEc] = mkCv(), [ckS, ckSc] = mkCv();
function applyCensor(c2, c, t, preview, ks) {
  const p = Object.assign({}, FOCUS_DEF, c.p), lt = t - c.start, g = geomOf(c, t), T = trState(c, lt);
  const a = clamp(g.o * fadeMul(c, lt) * T.alpha, 0, 1); if (a <= 0) return;
  const cw = c2.canvas.width, ch = c2.canvas.height; sizeCv(ckM, cw, ch); sizeCv(ckE, cw, ch);
  ckMc.setTransform(1, 0, 0, 1, 0, 0); ckMc.clearRect(0, 0, cw, ch);
  if (preview) ckMc.setTransform(VIEW.s, 0, 0, VIEW.s, VIEW.ox, VIEW.oy); else ckMc.setTransform(ks, 0, 0, ks, 0, 0);
  ckMc.translate(W / 2 + g.x + T.dx, H / 2 + g.y + T.dy); ckMc.rotate((g.r + T.dr) * Math.PI / 180); ckMc.scale(g.s * T.ds, g.s * T.ds);
  const fe = (+p.feather || 0) * Math.min(p.w, p.h) * 0.35 * g.s * ks;
  ckMc.filter = fe > 0.5 ? `blur(${fe.toFixed(1)}px)` : 'none'; ckMc.fillStyle = '#fff'; focusShape(ckMc, c, p); ckMc.filter = 'none';
  const e = ckEc; e.setTransform(1, 0, 0, 1, 0, 0); e.globalCompositeOperation = 'source-over'; e.clearRect(0, 0, cw, ch); e.filter = 'none'; e.imageSmoothingEnabled = true;
  const amt = clamp(+p.fBlur || 0, 0, 1);
  if (p.kind === 'blur') { const bp = (4 + amt * 60) * ks; e.filter = `blur(${bp.toFixed(1)}px)`; e.drawImage(c2.canvas, 0, 0); e.filter = 'none'; }
  else if (p.kind === 'mosaic') { const bs = Math.max(2, (6 + amt * 70) * ks); sizeCv(ckS, Math.ceil(cw / bs), Math.ceil(ch / bs)); ckSc.imageSmoothingEnabled = true; ckSc.clearRect(0, 0, ckS.width, ckS.height); ckSc.drawImage(c2.canvas, 0, 0, ckS.width, ckS.height); e.imageSmoothingEnabled = false; e.drawImage(ckS, 0, 0, ckS.width * bs, ckS.height * bs); e.imageSmoothingEnabled = true; }
  else { e.fillStyle = p.fillC || '#000'; e.fillRect(0, 0, cw, ch); }
  e.globalCompositeOperation = 'destination-in'; e.drawImage(ckM, 0, 0); e.globalCompositeOperation = 'source-over';
  c2.save(); c2.setTransform(1, 0, 0, 1, 0, 0); c2.globalAlpha = a; c2.filter = 'none'; c2.globalCompositeOperation = 'source-over';
  if (preview) { c2.beginPath(); c2.rect(VIEW.ox, VIEW.oy, W * VIEW.s, H * VIEW.s); c2.clip(); }
  c2.drawImage(ckE, 0, 0); c2.restore();
}

// ---------- Özellikler ----------
focusInspHTML = function (c) {
  const p = Object.assign({}, FOCUS_DEF, c.p), kind = p.kind || 'focus', brush = p.shape === 'brush';
  const strength = { focus: 'Dış bulanıklık', blur: 'Bulanıklık', mosaic: 'Mozaik boyutu' }[kind];
  return `<div class="grp"><h4>Netlik bloğu</h4>${fieldHTML(c, ['kind', 'Tür', 'sel', FOCUS_KINDS])}${fieldHTML(c, ['shape', 'Şekil', 'sel', FOCUS_SHAPES])}
    ${brush ? `<div class="row"><label></label><button id="i_fpaint" class="${focusPaint && focusPaint.id === c.id ? 'primary' : ''}">🖌 ${focusPaint && focusPaint.id === c.id ? T('Boyamayı bitir') : T('Fırçayla boya')}</button><span></span></div>
      <div class="row"><label>Fırça boyutu</label><input id="i_fbs" type="range" min="4" max="400" step="1" value="${FP.size}"><span>${FP.size}px</span></div>
      <div class="row"><label></label><button id="i_fclr">Maskeyi temizle</button><span></span></div>` : ''}
    ${fieldHTML(c, ['w', 'Genişlik', 'num', 1])}${fieldHTML(c, ['h', 'Yükseklik', 'num', 1])}${p.shape === 'rect' ? fieldHTML(c, ['rad', 'Köşe yuvarlak', 'num', 1]) : ''}
    ${strength ? fieldHTML(c, ['fBlur', strength, 'range']) : ''}${kind === 'fill' ? fieldHTML(c, ['fillC', 'Renk', 'color']) : ''}${fieldHTML(c, ['feather', 'Kenar yumuşaklığı', 'range'])}${kind === 'focus' ? fieldHTML(c, ['dim', 'Dışı karart', 'range']) : ''}
    <div class="hint2">${esc(T(kind === 'focus' ? 'Birden fazla blok aynı anda olursa hepsinin içi net kalır. Katmanlarda bloğun üstündekiler bulanıklaşmaz.' : 'Bloğun altındaki her şey sansürlenir; üstündeki katmanlar etkilenmez. Konum, boyut ve gücü ◆ ile keyframe’leyerek hareket eden bir şeyi takip edebilirsin.'))}${brush ? '<br>' + esc(T('Fırça: önizlemede boya; Alt basılıyken boyarsan siler. [ ve ] ile boyut, Esc: bitir.')) : ''}</div></div>`;
};
let focusPaint = null; const FP = { size: 60 };
try { Object.assign(FP, JSON.parse(localStorage.getItem('focusBrush') || '{}')); } catch { }
{ const _b = bindExtra; bindExtra = function (c) {
  _b.apply(this, arguments); if (!c || c.type !== 'focus') return;
  const sh = document.querySelector('#inspBody [data-k="shape"]');
  if (sh) sh.addEventListener('change', () => { if (c.p.shape === 'brush' && !c.p.mask) { Object.assign(c.p, { w: W, h: H, x: 0, y: 0, scale: 1, rotation: 0 }); for (const k of ['x', 'y', 'scale', 'rotation']) if (c.kf) delete c.kf[k]; focusPaint = { id: c.id }; refreshAll(); } if (c.p.shape !== 'brush' && focusPaint) { focusPaint = null; refreshAll(); } });
  const pb = $('#i_fpaint'); if (pb) pb.onclick = () => { focusPaint = focusPaint && focusPaint.id === c.id ? null : { id: c.id }; refreshAll(); cv.style.cursor = focusPaint ? 'none' : ''; };
  const bs = $('#i_fbs'); if (bs) bs.oninput = () => { FP.size = +bs.value; bs.parentElement.querySelector('span').textContent = FP.size + 'px'; try { localStorage.setItem('focusBrush', JSON.stringify(FP)); } catch { } draw(); };
  const cl = $('#i_fclr'); if (cl) cl.onclick = () => { commit(); const mc = focusMask(c, true); mc.getContext('2d').clearRect(0, 0, mc.width, mc.height); c.p.mask.url = ''; MASKS.get(c.id).url = ''; refreshAll(); };
}; }
// seçim değişince boyama modu kapanır
{ const _ri = refreshInsp; refreshInsp = function () { if (focusPaint && (!sel || sel !== focusPaint.id)) { focusPaint = null; cv.style.cursor = ''; } return _ri.apply(this, arguments); }; }

// ---------- önizlemede boyama ----------
let fpMouse = null;
function fpLocal(c, px, py) { // proje noktası → maske pikseli (o anki konum/boyut/dönüşle)
  const p = c.p, g = geomOf(evalClip ? evalClip(c, time - c.start) : c, time), a = -g.r * Math.PI / 180, dx = px - W / 2 - g.x, dy = py - H / 2 - g.y;
  const lx = (dx * Math.cos(a) - dy * Math.sin(a)) / g.s, ly = (dx * Math.sin(a) + dy * Math.cos(a)) / g.s, m = p.mask;
  return { x: (lx + p.w / 2) * m.w / p.w, y: (ly + p.h / 2) * m.h / p.h, k: m.w / p.w / g.s };
}
addEventListener('pointermove', e => { if (!focusPaint || e.target !== cv) { if (fpMouse) { fpMouse = null; draw(); } return; } const r = cv.getBoundingClientRect(); fpMouse = { sx: e.clientX - r.left, sy: e.clientY - r.top }; draw(); }, true);
addEventListener('mousedown', e => { if (focusPaint && e.target === cv && e.button === 0) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
addEventListener('pointerdown', e => {
  if (!focusPaint || e.target !== cv || e.button !== 0) return;
  const f = findClip(focusPaint.id); if (!f || f.clip.p.shape !== 'brush') { focusPaint = null; return; }
  e.preventDefault(); e.stopImmediatePropagation(); if (playing) pause();
  const c = f.clip; commit(); const mc = focusMask(c, true), g = mc.getContext('2d'), erase = e.altKey;
  const pt = ev => { const [x, y] = canvasPt(ev); return fpLocal(c, x, y); };
  let last = pt(e);
  const seg = q => { g.save(); g.globalCompositeOperation = erase ? 'destination-out' : 'source-over'; g.strokeStyle = '#fff'; g.lineWidth = FP.size * q.k; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(last.x, last.y); g.lineTo(q.x + (q.x === last.x && q.y === last.y ? 0.01 : 0), q.y); g.stroke(); g.restore(); last = q; draw(); };
  seg(last); try { cv.setPointerCapture(e.pointerId); } catch { }
  const mv = ev => { const r = cv.getBoundingClientRect(); fpMouse = { sx: ev.clientX - r.left, sy: ev.clientY - r.top }; seg(pt(ev)); };
  const up = () => { cv.removeEventListener('pointermove', mv); cv.removeEventListener('pointerup', up); const url = mc.toDataURL('image/png'); c.p.mask.url = url; const en = MASKS.get(c.id); if (en) en.url = url; dirty = true; draw(); };
  cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', up);
}, true);
addEventListener('keydown', e => {
  if (!focusPaint) return; const ae = document.activeElement; if (ae && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ae.tagName) && ae.type !== 'range') return;
  if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); focusPaint = null; cv.style.cursor = ''; refreshAll(); }
  else if (e.key === '[' || e.key === ']') { e.preventDefault(); e.stopImmediatePropagation(); FP.size = clamp(Math.round(FP.size * (e.key === ']' ? 1.2 : 1 / 1.2)) + (e.key === ']' ? 1 : 0), 4, 400); try { localStorage.setItem('focusBrush', JSON.stringify(FP)); } catch { } refreshInsp(); draw(); }
}, true);
{ const _d = draw; draw = function () {
  _d.apply(this, arguments); if (!focusPaint || !fpMouse) return; const f = findClip(focusPaint.id); if (!f) return;
  const g = ctx, dpr = devicePixelRatio || 1, gm = geomOf(f.clip, time), r = FP.size * VIEW.s / 2 / dpr * (gm.s > 0 ? 1 : 1);
  g.save(); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.lineWidth = 1; g.strokeStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.arc(fpMouse.sx, fpMouse.sy, Math.max(2, r), 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.arc(fpMouse.sx, fpMouse.sy, Math.max(2, r) + 1, 0, Math.PI * 2); g.stroke(); g.restore();
}; }

// ---------- Ekle menüsü: sansür blokları ----------
function addCensor(kind, shape) {
  addFocus(); const c = findClip(sel)?.clip; if (!c) return;
  Object.assign(c.p, { kind, fBlur: kind === 'mosaic' ? 0.25 : 0.5, feather: kind === 'fill' ? 0 : 0.1, dim: 0 });
  c.name = (FOCUS_KINDS.find(k => k[0] === kind) || [, T('Sansür')])[1];
  if (shape === 'brush') { Object.assign(c.p, { shape: 'brush', w: W, h: H, x: 0, y: 0 }); focusPaint = { id: c.id }; }
  refreshAll(); status('');
}
{ const _e = extraMenuItems; extraMenuItems = function () {
  const a = _e.apply(this, arguments), i = a.findIndex(x => x.label === 'Netlik bloğu (dışı bulanık)');
  const it = { icon: '▦', label: 'Sansür bloğu', sub: [
    { icon: '◌', label: 'İçi bulanık', act: () => addCensor('blur') }, { icon: '▦', label: 'İçi mozaik', act: () => addCensor('mosaic') }, { icon: '■', label: 'Siyah bant', act: () => addCensor('fill') },
    { sep: 1 }, { icon: '🖌', label: 'Fırçayla mozaik', act: () => addCensor('mosaic', 'brush') }, { icon: '🖌', label: 'Fırçayla bulanık', act: () => addCensor('blur', 'brush') }] };
  if (i >= 0) a.splice(i + 1, 0, it); else a.push(it); return a;
}; }
// katman adı / zaman çizelgesi etiketi
{ const _cl = clipLabel; clipLabel = function (c) { if (c.type === 'focus' && c.p.kind && c.p.kind !== 'focus') return '▦ ' + (c.name || T('Sansür')); return _cl.apply(this, arguments); }; }
