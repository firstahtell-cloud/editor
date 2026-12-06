// features20.js — Görsel düzenleyicide video (eski kapak) editörünün özellikleri:
// metinler video metin motoruyla çizilir (font, kalınlık, harf aralığı, kontur, arka plan kutusu, ışık, gölge, gradyan, hazır stiller),
// görsel katmanlarına Renk ayarı (filtre, parlaklık, kontrast, doygunluk, sıcaklık, ton, soluklaştır, vinyet) ve Efektler,
// şekil ve çıkartma katmanları. Paneller video editöründeki gruplarla aynı.
'use strict';
const IE_NOANIM = { tAnim: 'none', tOut: 'none', tLoop: 'none', tw: 0, kStyle: 'none', fadeIn: 0, fadeOut: 0 };
const ieFake = (L, p) => ({ id: L.id, type: L.type, name: L.name, p, kf: {}, start: 0, in: 0, dur: 1 });
function ieTxtP(L) { // eski metin katmanlarını yeni biçime çevir
  if (!L.p) L.p = Object.assign(JSON.parse(JSON.stringify(TEXT_DEF)), { text: L.text ?? '', size: L.size || 96, color: L.color || '#ffffff', bold: L.bold !== false, font: L.font || 'Segoe UI', strokeW: 0 });
  return L.p;
}
function ieScaleObj(L, k, base) { // köşe/tekerlek: metinde yazı boyutu, şekilde en-boy
  if (L.type === 'text') { const p = ieTxtP(L), s0 = typeof base === 'number' && base ? base : p.size; p.size = Math.max(4, Math.round(s0 * k)); }
  else if (L.type === 'shape') { const b = base && base.w ? base : { w: L.p.w, h: L.p.h }; L.p.w = Math.max(4, Math.round(b.w * k)); L.p.h = Math.max(4, Math.round(b.h * k)); }
}
ieTextBox = function (L) {
  if (L.type === 'shape') { const p = Object.assign({}, SHAPE_DEF, L.p); return { x: L.x, y: L.y, w: p.w, h: p.h }; }
  const p = ieTxtP(L), x = $('#ieCv') ? $('#ieCv').getContext('2d') : mkC(1, 1).getContext('2d'); x.save();
  const lay = textLayout(ieFake(L, Object.assign({}, p, IE_NOANIM)), x); x.restore();
  const pd = lay.p.bg ? lay.p.bgPad : 0; return { x: L.x, y: L.y, w: (lay.w + 2 * pd) * (p.sx ?? 1), h: lay.h + 2 * pd };
};
ieDrawText = function (g, L) {
  const p = Object.assign({}, ieTxtP(L), IE_NOANIM), b = ieTextBox(L); g.save(); g.translate(b.x + b.w / 2, b.y + b.h / 2);
  const sx = p.sx ?? 1; if (sx !== 1) g.scale(sx, 1); drawText(g, ieFake(L, p), 999); g.restore();
};
function ieDrawShapeL(g, L) {
  const b = ieTextBox(L), cx = b.x + b.w / 2, cy = b.y + b.h / 2; g.save(); g.globalAlpha *= L.opacity; g.translate(cx, cy);
  if (L.rot) g.rotate(L.rot * Math.PI / 180); if (L.fx === -1) g.scale(-1, 1); drawShape(g, ieFake(L, L.p)); g.restore();
}

// ---------- Renk ayarı + Efektler (görsel katmanları) ----------
const IE_ADJ_KEYS = [...COLOR_KEYS, ...FX.map(f => f[0])];
const ieAdjOn = L => !!(L && L.type === 'paint' && L.adj && IE_ADJ_KEYS.some(k => +L.adj[k]));
const ieAdjCache = new WeakMap();
function ieAdjCanvas(L) {
  const src0 = (typeof ieCkOn === 'function' && ieCkOn(L)) ? ieCkKeyed(L) : L.c, key = JSON.stringify(L.adj) + '|' + (L._ver || 0) + '|' + JSON.stringify(L.ck || {}) + '|' + L.c.width + 'x' + L.c.height;
  const old = ieAdjCache.get(L.c); if (old && old.key === key) return old.c;
  const w = L.c.width, h = L.c.height, out = mkC(w, h), g = out.getContext('2d'), fake = ieFake(L, Object.assign({}, L.adj));
  g.filter = ((colorFilter(fake) || '') + ' ' + (fxBlurF(fake, 1) || '')).trim() || 'none';
  g.save(); g.translate(w / 2, h / 2); drawMediaFx(g, fake, src0, w, h, 0, 1); g.restore(); g.filter = 'none';
  if (+L.adj.vig > 0) { const b = ieBB(L); g.save(); g.globalCompositeOperation = 'source-atop'; g.translate(b.x + b.w / 2, b.y + b.h / 2); drawVignette(g, b.w, b.h, +L.adj.vig); g.restore(); }
  ieAdjCache.set(L.c, { key, c: out }); return out;
}
{ const _dl = ieDrawLayer; ieDrawLayer = function (g, L, exp) {
  if (L.type === 'shape') { if (L.visible) ieDrawShapeL(g, L); return; }
  if (!ieAdjOn(L) || !L.visible) return _dl.apply(this, arguments);
  return _dl.call(this, g, Object.assign({}, L, { c: ieAdjCanvas(L), adj: {}, ck: Object.assign({}, L.ck || {}, { mode: 'off' }) }), exp);
}; }

// ---------- yeni metin / düzenleme ----------
let ieTxtStyle = (() => { try { return localStorage.getItem('ieTxtStyle') || ''; } catch { return ''; } })();
function ieTxtStyleP(name) { const s = COVER_TEXT.find(x => x[0] === name); return s ? JSON.parse(JSON.stringify(s[1])) : {}; }
function ieAddTextLayer(text, at, style) {
  const d = IE.doc; ieSnap();
  const p = Object.assign(JSON.parse(JSON.stringify(TEXT_DEF)), ieTxtStyleP(style ?? ieTxtStyle), { text });
  const L = { id: uid(), name: text.split('\n')[0].slice(0, 24) || T('Metin'), type: 'text', visible: true, opacity: 1, x: 0, y: 0, p };
  const b = ieTextBox(L), c = at || { x: d.w / 2, y: d.h / 2 }; L.x = Math.round(c.x - b.w / 2); L.y = Math.round(c.y - b.h / 2);
  d.layers.splice(IE.cur + 1, 0, L); IE.cur++; ieTool('move'); ieChanged(); return L;
}
ieNewText = async function (p, style) {
  const r = await dialog({ title: 'Metin ekle', input: '', buttons: [{ label: 'İptal', v: 'c', cls: 'ghost' }, { label: 'Ekle', v: 'ok', cls: 'primary' }] });
  const text = (r.text || '').trim(); if (r.v !== 'ok' || !text) return; ieAddTextLayer(text, p, style);
};
ieEditText = async function (L) {
  if (L.type !== 'text') return; const P = ieTxtP(L);
  const r = await dialog({ title: 'Metni düzenle', input: P.text, buttons: [{ label: 'İptal', v: 'c', cls: 'ghost' }, { label: 'Kaydet', v: 'ok', cls: 'primary' }] });
  if (r.v !== 'ok' || !r.text.trim()) return; ieSnap(); const q = ieGeo(L); P.text = r.text; L.name = r.text.split('\n')[0].slice(0, 24); const q1 = ieGeo(L); L.x += q.cx - q1.cx; L.y += q.cy - q1.cy; IE.cur = IE.doc.layers.indexOf(L); ieChanged();
};
function ieAddShape(kind, at) {
  const d = IE.doc; ieSnap(); const extra = kind === 'line' ? { w: 700, h: 18 } : kind === 'arrow' ? { w: 600, h: 260 } : {};
  const p = Object.assign({}, SHAPE_DEF, { shape: kind }, extra), c = at || { x: d.w / 2, y: d.h / 2 };
  const L = { id: uid(), name: (SHAPES.find(s => s[0] === kind) || [, T('Şekil')])[1], type: 'shape', visible: true, opacity: 1, x: Math.round(c.x - p.w / 2), y: Math.round(c.y - p.h / 2), p };
  d.layers.splice(IE.cur + 1, 0, L); IE.cur++; ieTool('move'); ieChanged();
}
function ieAddSticker(em) { const L = ieAddTextLayer(em, null, ''); Object.assign(L.p, { font: 'Segoe UI Emoji', size: 300, bold: false, strokeW: 0, bg: false, glow: false, shadow: false, upper: false }); L.name = T('Çıkartma'); const d = IE.doc, b = ieTextBox(L); L.x = Math.round(d.w / 2 - b.w / 2); L.y = Math.round(d.h / 2 - b.h / 2); ieChanged(); }
{ const _mi = ieMenuItems; ieMenuItems = function () {
  const a = _mi.apply(this, arguments), i = a.findIndex(x => x.label === 'Metin');
  const txt = { icon: 'T', label: 'Metin', sub: [{ icon: 'T', label: 'Düz metin', act: () => ieNewText(null, '') }, ...COVER_TEXT.map(([n]) => ({ icon: '𝐓', label: n, act: () => ieNewText(null, n) }))] };
  const extra = [{ icon: '◆', label: 'Şekil', sub: SHAPES.map(([k, n, ic]) => ({ icon: ic, label: n, act: () => ieAddShape(k) })) }, { icon: '☺', label: 'Çıkartma', sub: STICKERS.map(s => ({ icon: s, label: s, act: () => ieAddSticker(s) })) }];
  if (i >= 0) a.splice(i, 1, txt, ...extra); else a.push(txt, ...extra); return a;
}; }

// ---------- paneller ----------
function ieBindFields(box, L, P, after) { // video editöründeki fieldHTML alanlarını katmana bağla
  box.querySelectorAll('[data-k]').forEach(el => {
    const k = el.dataset.k, t = el.dataset.t; let snapped = false;
    const get = () => t === 'chk' ? el.checked : t === 'num' ? (+el.value || 0) : el.value;
    const apply = () => { if (!snapped) { ieSnap(); snapped = true; } const keep = L.type === 'text' ? ieGeo(L) : null; P()[k] = get(); if (keep) { const q = ieGeo(L); L.x += keep.cx - q.cx; L.y += keep.cy - q.cy; } IE.dirty = true; ieRender(); };
    if (t === 'chk' || el.tagName === 'SELECT') el.onchange = () => { apply(); snapped = false; ieLayersUI(); after && after(k); };
    else { el.oninput = apply; el.onchange = () => { snapped = false; ieLayersUI(); }; }
  });
  const fi = box.querySelector('#f_font'); if (fi) fi.addEventListener('pointerdown', loadSystemFonts, { once: true });
}
{ const _su = ieSetUI; ieSetUI = function () {
  const L0 = ieLayer(), objTool = (IE.tool === 'text' || IE.tool === 'move') && L0 && (L0.type === 'text' || L0.type === 'shape');
  let r; if (objTool && IE.tool === 'text') { IE.tool = 'move'; try { r = _su.apply(this, arguments); } finally { IE.tool = 'text'; } } else r = _su.apply(this, arguments);
  const S = document.querySelector('#imgEd .ieSet'), L = ieLayer(); if (!S || !IE.doc || !L) return r;
  // metin aracı, metin seçili değil: yeni metnin stili
  if (IE.tool === 'text' && !objTool) {
    S.innerHTML = `<div class="ieSh">${esc(T('Metin'))}</div><div class="grp"><h4>Kapak stilleri</h4><div class="ieStyles">${[['', 'Düz metin'], ...COVER_TEXT.map(([n]) => [n, n])].map(([k, n]) => `<button data-s="${esc(k)}" class="${ieTxtStyle === k ? 'on' : ''}">${esc(n)}</button>`).join('')}</div></div>
      <div class="hint2">Tuvale tıkla: yeni metin. Metne tıkla: seç ve düzenle.</div>`;
    S.querySelectorAll('.ieStyles button').forEach(b => b.onclick = () => { ieTxtStyle = b.dataset.s; try { localStorage.setItem('ieTxtStyle', ieTxtStyle); } catch { } ieSetUI(); });
    return r;
  }
  if (!(IE.tool === 'move' || objTool)) return r;
  const anchor = S.querySelector('#ipName') && S.querySelector('#ipName').closest('.row'); if (!anchor) return r;
  S.querySelectorAll('.ipOld').forEach(x => x.remove());
  const box = document.createElement('div'); box.className = 'ipObj';
  if (L.type === 'text') {
    const P = ieTxtP(L), fake = ieFake(L, P);
    box.innerHTML = `<div class="grp"><h4>Metin</h4><textarea id="i_text" rows="3" spellcheck="false"></textarea>
      <div class="row" style="margin-top:6px"><label>Hazır stil</label><select id="i_preset"><option value="">Seç…</option><option value="altyazi">Altyazı</option><option value="baslik">Başlık</option><option value="neon">Neon</option><option value="altin">Altın</option><option value="etiket">Etiket</option></select><span></span></div>
      <div class="ieStyles">${COVER_TEXT.map(([n]) => `<button data-s="${esc(n)}">${esc(n)}</button>`).join('')}</div></div>
      ${TEXT_GROUPS.filter(([t]) => t !== 'Animasyon').map(([t, fs]) => `<div class="grp"><h4>${t}</h4>${fs.filter(f => f[0] !== 'tw').map(f => fieldHTML(fake, f)).join('')}</div>`).join('')}`;
    anchor.after(box);
    const ta = box.querySelector('#i_text'); ta.value = P.text; let sn = false; const keep = () => ieGeo(L);
    ta.onkeydown = e => e.stopPropagation();
    ta.oninput = () => { if (!sn) { ieSnap(); sn = true; } const q = keep(); P.text = ta.value; L.name = ta.value.split('\n')[0].slice(0, 24) || L.name; const q1 = ieGeo(L); L.x += q.cx - q1.cx; L.y += q.cy - q1.cy; IE.dirty = true; ieRender(); };
    ta.onchange = () => { sn = false; ieLayersUI(); };
    const stl = o => { ieSnap(); const q = ieGeo(L); Object.assign(P, JSON.parse(JSON.stringify(o))); const q1 = ieGeo(L); L.x += q.cx - q1.cx; L.y += q.cy - q1.cy; ieChanged(); };
    box.querySelector('#i_preset').onchange = e => { const pr = TEXT_PRESETS[e.target.value]; if (pr) stl(pr); };
    box.querySelectorAll('.ieStyles button').forEach(b => b.onclick = () => stl(ieTxtStyleP(b.dataset.s)));
    ieBindFields(box, L, () => P);
  } else if (L.type === 'shape') {
    box.innerHTML = shapeInspHTML(ieFake(L, L.p)); anchor.after(box);
    const keep = ieGeo(L); ieBindFields(box, L, () => L.p, k => { if (k === 'w' || k === 'h') { const q = ieGeo(L); L.x += keep.cx - q.cx; L.y += keep.cy - q.cy; ieRender(); } });
  } else if (L.type === 'paint') { // Renk ayarı + Efektler (Yeşil ekran grubundan önce)
    const A = Object.assign(Object.fromEntries(IE_ADJ_KEYS.map(k => [k, 0])), { filt: 'none' }, L.adj || {}), fake = ieFake(L, A), cur = A.filt || 'none';
    box.innerHTML = `<div class="grp"><h4>Renk ayarı</h4><div class="row"><label>Filtre</label><select id="ipFilt">${Object.entries(COLOR_PRESETS).map(([k, [n]]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${n}</option>`).join('')}</select><span></span></div>
      ${fieldHTML(fake, ['bri', 'Parlaklık', 'range', [-1, 1]])}${fieldHTML(fake, ['con', 'Kontrast', 'range', [-1, 1]])}${fieldHTML(fake, ['sat', 'Doygunluk', 'range', [-1, 1]])}
      ${fieldHTML(fake, ['temp', 'Sıcaklık', 'range', [-1, 1]])}${fieldHTML(fake, ['tint', 'Ton', 'range', [-1, 1]])}${fieldHTML(fake, ['fade', 'Soluklaştır', 'range'])}${fieldHTML(fake, ['vig', 'Vinyet', 'range'])}
      <div class="row"><label></label><button id="ipAdjR">Sıfırla</button><span></span></div></div>
      <div class="grp"><h4>Efektler</h4>${FX.map(([k, n]) => fieldHTML(fake, [k, n, 'range'])).join('')}<div class="row"><label></label><button id="ipFxR">Efektleri sıfırla</button><span></span></div></div>`;
    const ckg = S.querySelector('#ipCk') && S.querySelector('#ipCk').closest('.grp'); if (ckg) ckg.before(box); else anchor.after(box);
    const adj = () => (L.adj = L.adj || {}); let raf = 0;
    box.querySelectorAll('[data-k]').forEach(el => { const k = el.dataset.k; let sn = false; el.oninput = () => { if (!sn) { ieSnap(); sn = true; } adj()[k] = +el.value || 0; IE.dirty = true; if (!raf) raf = requestAnimationFrame(() => { raf = 0; ieRender(); }); }; el.onchange = () => { sn = false; ieLayersUI(); }; });
    box.querySelector('#ipFilt').onchange = e => { ieSnap(); const a = adj(); COLOR_KEYS.forEach(k => a[k] = 0); Object.assign(a, COLOR_PRESETS[e.target.value][1]); a.filt = e.target.value; ieChanged(); };
    box.querySelector('#ipAdjR').onclick = () => { ieSnap(); const a = adj(); COLOR_KEYS.forEach(k => a[k] = 0); a.filt = 'none'; ieChanged(); };
    box.querySelector('#ipFxR').onclick = () => { ieSnap(); const a = adj(); FX.forEach(([k]) => a[k] = 0); ieChanged(); };
  }
  return r;
}; }
