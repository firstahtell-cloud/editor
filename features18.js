// features18.js — Görsel düzenleyici: katmanda yeşil ekran (yeşil / mavi / özel renk + damlalık)
// Ayarlar katmanda saklanır (L.ck = { mode, color, tol, soft, spill }), pikseller bozulmaz; çizim/kırpma gibi işlemlerde katmana işlenir.
// Panel (video editöründeki "Yeşil ekran" grubu gibi) features19.js içinde.
'use strict';
const ieCkCache = new WeakMap(); // katman tuvali -> { key, c }
const ieCkNorm = ck => Object.assign({ mode: 'off', color: '#00ff00', tol: 0.4, soft: 0.3, spill: 0.6 }, ck || {}, typeof (ck && ck.spill) === 'boolean' ? { spill: ck.spill ? 0.6 : 0 } : {});
function ieCkKeyed(L) {
  const ck = ieCkNorm(L.ck), src = L.c, key = [ck.mode, ck.color, ck.tol, ck.soft, ck.spill, src.width, src.height, L._ver || 0].join('|');
  const old = ieCkCache.get(src); if (old && old.key === key) return old.c;
  const w = src.width, h = src.height, out = old && old.c.width === w && old.c.height === h ? old.c : mkC(w, h), g = out.getContext('2d');
  const id = src.getContext('2d').getImageData(0, 0, w, h), a = id.data, tol = +ck.tol, soft = +ck.soft, spill = +ck.spill;
  if (ck.mode === 'custom') {
    const n = parseInt(String(ck.color || '#00ff00').slice(1), 16), cr = n >> 16 & 255, cg = n >> 8 & 255, cb = n & 255, lo = tol * 0.45, hi = lo + 0.02 + soft * 0.2;
    for (let i = 0; i < a.length; i += 4) { if (!a[i + 3]) continue; const d = Math.sqrt((a[i] - cr) ** 2 + (a[i + 1] - cg) ** 2 + (a[i + 2] - cb) ** 2) / 441.7, k = Math.max(0, Math.min(1, (d - lo) / (hi - lo))); a[i + 3] = a[i + 3] * k; }
  } else {
    const ch = ck.mode === 'blue' ? 2 : 1, o1 = 0, o2 = ch === 1 ? 2 : 1, lo = 8 + (1 - tol) * 70, hi = lo + 6 + soft * 90;
    for (let i = 0; i < a.length; i += 4) {
      if (!a[i + 3]) continue; const m = Math.max(a[i + o1], a[i + o2]), k = a[i + ch] - m;
      a[i + 3] = a[i + 3] * Math.max(0, Math.min(1, (hi - k) / (hi - lo)));
      if (spill > 0 && a[i + ch] > m) a[i + ch] = a[i + ch] - (a[i + ch] - m) * spill; // kenarlarda kalan yeşil/mavi ışığı azalt
    }
  }
  g.putImageData(id, 0, 0); ieCkCache.set(src, { key, c: out }); return out;
}
const ieCkOn = L => L && L.type === 'paint' && L.ck && L.ck.mode && L.ck.mode !== 'off';
{ const _dl = ieDrawLayer; ieDrawLayer = function (g, L, exp) {
  if (!ieCkOn(L) || !L.visible) return _dl.apply(this, arguments);
  return _dl.call(this, g, Object.assign({}, L, { c: ieCkKeyed(L), ck: Object.assign({}, L.ck, { mode: 'off' }) }), exp);
}; }
// katman pikselleri değişince önbellek yenilensin
{ const _ch = ieChanged; ieChanged = function () { const L = ieLayer(); if (L) L._ver = (L._ver || 0) + 1; return _ch.apply(this, arguments); }; }
{ const _cs = ieCommitStroke; ieCommitStroke = function () { const L = IE.stroke && IE.stroke.L; const r = _cs.apply(this, arguments); if (L) L._ver = (L._ver || 0) + 1; return r; }; }

// ---------- damlalık: tuvalden renk al ----------
let ieCkPick = null;
function ieCkPickAt(p) {
  const L = ieCkPick; ieCkPick = null; ieCursor(); if (!L) return;
  const lp = ieToLocal(L, p), px = clamp(Math.floor(lp.x), 0, L.c.width - 1), py = clamp(Math.floor(lp.y), 0, L.c.height - 1);
  const c = L.c.getContext('2d').getImageData(px, py, 1, 1).data, hex = '#' + [c[0], c[1], c[2]].map(v => v.toString(16).padStart(2, '0')).join('');
  ieSnap(); L.ck = Object.assign(ieCkNorm(L.ck), { mode: 'custom', color: hex }); ieStatus(T('Seçilen renk') + ': ' + hex); ieSetUI(); ieRender(); ieLayersUI();
}
{ const _pd = iePointerDown; iePointerDown = function (e) {
  if (ieCkPick && e.button === 0 && IE.doc) { e.preventDefault(); return ieCkPickAt(iePt(e)); }
  return _pd.apply(this, arguments);
}; }
{ const _c = ieCursor; ieCursor = function () { _c(); const cv = $('#ieCv'); if (cv && ieCkPick) cv.style.cursor = 'crosshair'; }; }
addEventListener('keydown', e => { if (ieCkPick && e.key === 'Escape') { ieCkPick = null; ieCursor(); ieStatus(''); } }, true);
