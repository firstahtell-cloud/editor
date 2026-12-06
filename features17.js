// features17.js — Görsel düzenleyici: katman dönüşümü (video editöründeki gibi) ve Özellikler paneli
// Dönüşüm: sx (ölçek), msx/msy (en/boy ayrı esnetme), rot (derece), fx (-1 = ayna). Tutamaçlar video editörüyle aynı görünür:
// kesikli mavi çerçeve, köşe kareleri (ölçek), yan tutamaçlar (en/boy), üstte döndürme tutamacı (Shift: 15° adım).
// Çizim, kova, kesme, kırpma öncesi dönüşüm katmanın piksellerine işlenir.
'use strict';
const ieMs = L => [L.msx ?? 1, L.msy ?? 1];
const ieHasTf = L => L && ((L.sx && L.sx !== 1) || L.rot || L.fx === -1 || (L.msx ?? 1) !== 1 || (L.msy ?? 1) !== 1 || (L.type === 'paint' && L.ck && L.ck.mode && L.ck.mode !== 'off') || (typeof ieAdjOn === 'function' && ieAdjOn(L)));
function ieBB(L) { // katmandaki dolu alanın sınırları (katman tuvali koordinatında)
  if (L.bb) return L.bb; const c = L.c, w = c.width, h = c.height, a = c.getContext('2d').getImageData(0, 0, w, h).data;
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) { const r = y * w * 4; for (let x = 0; x < w; x++) if (a[r + x * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  return L.bb = x1 < 0 ? { x: 0, y: 0, w, h } : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}
function ieGeo(L) { // merkez, yarı boyutlar (dönüşüm dahil, belge koordinatı)
  if (L.type !== 'paint') { const b = ieTextBox(L); return { cx: b.x + b.w / 2, cy: b.y + b.h / 2, hw: b.w / 2, hh: b.h / 2, rot: L.rot || 0 }; } // metin ve şekil
  const b = ieBB(L), s = L.sx || 1, [mx, my] = ieMs(L); return { cx: L.x + b.x + b.w / 2, cy: L.y + b.y + b.h / 2, hw: b.w * s * mx / 2, hh: b.h * s * my / 2, rot: L.rot || 0 };
}
function ieApplyTf(g, L) { const q = ieGeo(L), s = L.type !== 'paint' ? 1 : (L.sx || 1), [mx, my] = L.type !== 'paint' ? [1, 1] : ieMs(L); g.translate(q.cx, q.cy); g.rotate(q.rot * Math.PI / 180); g.scale(s * mx * (L.fx === -1 ? -1 : 1), s * my); g.translate(-q.cx, -q.cy); }
function ieToLocal(L, p) { // belge noktası → katman tuvali (dönüşümsüz) koordinatı
  const q = ieGeo(L), s = L.sx || 1, [mx, my] = ieMs(L), a = -q.rot * Math.PI / 180, dx = p.x - q.cx, dy = p.y - q.cy, b = ieBB(L);
  let lx = (dx * Math.cos(a) - dy * Math.sin(a)) / (s * mx), ly = (dx * Math.sin(a) + dy * Math.cos(a)) / (s * my); if (L.fx === -1) lx = -lx;
  return { x: b.x + b.w / 2 + lx, y: b.y + b.h / 2 + ly };
}
{ const _dl = ieDrawLayer; ieDrawLayer = function (g, L, exp) {
  if (!L.visible || !(ieHasTf(L))) return _dl.apply(this, arguments);
  g.save(); ieApplyTf(g, L); const r = _dl.call(this, g, Object.assign({}, L, { sx: 1, rot: 0, fx: 1, msx: 1, msy: 1 }), exp); g.restore(); return r;
}; }
function ieBake(L) { // dönüşümü katmanın piksellerine işle
  if (!L || L.type !== 'paint' || !ieHasTf(L)) return L; const d = IE.doc, n = mkC(d.w, d.h), g = n.getContext('2d');
  g.imageSmoothingQuality = 'high'; ieDrawLayer(g, Object.assign({}, L, { visible: true, opacity: 1 }), true);
  L.c = n; L.x = 0; L.y = 0; L.sx = 1; L.rot = 0; L.fx = 1; L.msx = 1; L.msy = 1; L.bb = null; if (L.adj) L.adj = {}; if (L.ck) L.ck = Object.assign({}, L.ck, { mode: 'off' }); return L;
}
const ieBakeAll = () => IE.doc && IE.doc.layers.forEach(ieBake);
{ const _e = ieEnsurePaintLayer; ieEnsurePaintLayer = function () { const L = _e.apply(this, arguments); ieBake(L); L.bb = null; return L; }; }
{ const _s = ieSelToLayer; ieSelToLayer = function () { ieBake(ieLayer()); return _s.apply(this, arguments); }; }
{ const _c = ieApplyCrop; ieApplyCrop = function () { ieBakeAll(); return _c.apply(this, arguments); }; }
{ const _r = ieResizeDlg; ieResizeDlg = function () { ieBakeAll(); return _r.apply(this, arguments); }; }
{ const _cs = ieCommitStroke; ieCommitStroke = function () { const L = IE.stroke && IE.stroke.L; const r = _cs.apply(this, arguments); if (L) L.bb = null; return r; }; }
{ const _ch = ieChanged; ieChanged = function () { const L = ieLayer(); if (L) L.bb = null; return _ch.apply(this, arguments); }; }

// ---------- tıklanan noktadaki katman (saydam olmayan piksel) ----------
function ieHitLayer(p) {
  const d = IE.doc;
  for (let i = d.layers.length - 1; i >= 0; i--) {
    const L = d.layers[i]; if (!L.visible) continue;
    if (L.type !== 'paint') { const b = ieTextBox(L); if (p.x >= b.x - 6 && p.x <= b.x + b.w + 6 && p.y >= b.y - 6 && p.y <= b.y + b.h + 6) return L; continue; }
    const lp = ieToLocal(L, p), px = Math.floor(lp.x), py = Math.floor(lp.y);
    if (px < 0 || py < 0 || px >= L.c.width || py >= L.c.height) continue;
    if (L.c.getContext('2d').getImageData(px, py, 1, 1).data[3] > 10) return L;
  }
  return null;
}

// ---------- tutamaçlar (video editöründeki ile aynı) ----------
const IE_ROT_L = 46, IE_SIDE = { l: [-1, 0], r: [1, 0], t: [0, -1], b: [0, 1] };
const ieSides = L => L.type === 'paint' ? ['l', 'r', 't', 'b'] : [];
function ieLocalScr(L, p) { const q = ieGeo(L), a = -q.rot * Math.PI / 180, dx = (p.x - q.cx) * IE.zoom, dy = (p.y - q.cy) * IE.zoom; return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)]; } // ekran pikseli, döndürülmüş eksen
function ieHandleAt(L, p) {
  const q = ieGeo(L), [lx, ly] = ieLocalScr(L, p), hw = q.hw * IE.zoom, hh = q.hh * IE.zoom, tol = 14;
  if (Math.hypot(lx, ly + hh + IE_ROT_L) < tol) return 'rot';
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) if (Math.hypot(lx - sx * hw, ly - sy * hh) < tol) return 'corner';
  for (const s of ieSides(L)) { const [sx, sy] = IE_SIDE[s]; if (Math.hypot(lx - sx * hw, ly - sy * hh) < tol) return s; }
  return null;
}
function ieDrawSelBox(g, L) {
  const q = ieGeo(L), w = q.hw * 2 * IE.zoom, h = q.hh * 2 * IE.zoom;
  g.save(); g.translate(IE.ox + q.cx * IE.zoom, IE.oy + q.cy * IE.zoom); g.rotate(q.rot * Math.PI / 180);
  g.strokeStyle = '#6c8cff'; g.lineWidth = 2; g.setLineDash([8, 5]); g.strokeRect(-w / 2, -h / 2, w, h); g.setLineDash([]);
  const hs = 14; g.fillStyle = '#fff'; g.lineWidth = 2;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { g.fillRect(sx * w / 2 - hs / 2, sy * h / 2 - hs / 2, hs, hs); g.strokeRect(sx * w / 2 - hs / 2, sy * h / 2 - hs / 2, hs, hs); }
  g.beginPath(); g.moveTo(0, -h / 2); g.lineTo(0, -h / 2 - IE_ROT_L); g.stroke();
  g.beginPath(); g.arc(0, -h / 2 - IE_ROT_L, 9, 0, Math.PI * 2); g.fillStyle = '#6c8cff'; g.fill(); g.strokeStyle = '#fff'; g.stroke();
  g.lineWidth = 1.5; g.beginPath(); g.arc(0, -h / 2 - IE_ROT_L, 4.5, -2.3, 1.6); g.stroke();
  for (const s of ieSides(L)) { const [sx, sy] = IE_SIDE[s], hw = sx ? 7 : 18, hh = sx ? 18 : 7; g.fillStyle = '#fff'; g.strokeStyle = '#6c8cff'; g.lineWidth = 2; rrect(g, sx * w / 2 - hw / 2, sy * h / 2 - hh / 2, hw, hh, 3); g.fill(); g.stroke(); }
  g.restore();
}
{ const _r = ieRender; ieRender = function () {
  _r.apply(this, arguments);
  const L = ieLayer(), cv = $('#ieCv'); if (!cv || !IE.doc || !L || !L.visible || !(IE.tool === 'move' || IE.grab)) return;
  const g = cv.getContext('2d'), dpr = devicePixelRatio || 1; g.save(); g.setTransform(dpr, 0, 0, dpr, 0, 0); ieDrawSelBox(g, L); g.restore();
}; }
{ const _pd = iePointerDown; iePointerDown = function (e) {
  if (!IE.doc || IE.tool !== 'move' || e.button !== 0 || IE.space) return _pd.apply(this, arguments);
  const p = iePt(e); let L = ieLayer(), mode = L && L.visible ? ieHandleAt(L, p) : null;
  if (!mode) { const hit = ieHitLayer(p); if (hit && hit !== L) { IE.cur = IE.doc.layers.indexOf(hit); ieLayersUI(); ieSetUI(); ieRender(); } return _pd.apply(this, arguments); }
  const cv = $('#ieCv'); cv.setPointerCapture(e.pointerId); ieSnap();
  const q0 = ieGeo(L), s0 = L.sx || 1, size0 = L.type === 'text' ? ieTxtP(L).size : L.type === 'shape' ? { w: L.p.w, h: L.p.h } : 0, r0 = L.rot || 0, [mx0, my0] = ieMs(L), d0 = Math.hypot(p.x - q0.cx, p.y - q0.cy) || 1, a0 = Math.atan2(p.y - q0.cy, p.x - q0.cx), b0 = L.type === 'text' ? null : ieBB(L);
  const mv = ev => {
    const m = iePt(ev);
    if (mode === 'corner') { const k = Math.max(0.02, Math.hypot(m.x - q0.cx, m.y - q0.cy) / d0); if (L.type !== 'paint') { ieScaleObj(L, k, size0); const q = ieGeo(L); L.x += q0.cx - q.cx; L.y += q0.cy - q.cy; ieStatus(L.type === 'text' ? ieTxtP(L).size + 'px' : Math.round(L.p.w) + ' × ' + Math.round(L.p.h)); } else { L.sx = Math.round(s0 * k * 1000) / 1000; ieStatus(T('Ölçek') + ': ' + Math.round(L.sx * 100) + '%'); } }
    else if (mode === 'rot') { let r = r0 + (Math.atan2(m.y - q0.cy, m.x - q0.cx) - a0) * 180 / Math.PI; r = ((r + 540) % 360) - 180; if (ev.shiftKey) r = Math.round(r / 15) * 15; else { const s = Math.round(r / 90) * 90; if (Math.abs(r - s) < 3) r = s; } L.rot = Math.round(r * 10) / 10; ieStatus(`Döndürme: ${L.rot}° (Shift: 15° adım)`); }
    else { // yan tutamaç: en ya da boy (oran bozulabilir)
      const a = -r0 * Math.PI / 180, dx = m.x - q0.cx, dy = m.y - q0.cy, lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a), [sx] = IE_SIDE[mode];
      if (sx) L.msx = Math.round(clamp(2 * Math.abs(lx) / (b0.w * s0), 0.05, 10) * 1000) / 1000; else L.msy = Math.round(clamp(2 * Math.abs(ly) / (b0.h * s0), 0.05, 10) * 1000) / 1000;
      ieStatus(`En ${Math.round((L.msx ?? 1) * 100)}% · Boy ${Math.round((L.msy ?? 1) * 100)}%`);
    }
    ieRender();
  };
  const up = () => { cv.removeEventListener('pointermove', mv); cv.removeEventListener('pointerup', up); IE.dirty = true; ieSetUI(); ieLayersUI(); };
  cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', up);
}; }
