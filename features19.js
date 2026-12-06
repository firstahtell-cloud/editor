// features19.js — Görsel düzenleyiciyi video editörüne benzetir: Özellikler paneli (aynı gruplar), G ile taşıma,
// tekerlekle seçili katmanı büyütme, ortak kısayollar (X/Delete sil, Ctrl+D çoğalt, Ctrl+C/V, F1), katmanları sürükleyerek sıralama.
'use strict';

// ===================== Özellikler paneli (Seç / taşı) =====================
const ipRow = (label, inner, val = '') => `<div class="row"><label>${label}</label>${inner}<b class="rv">${val}</b></div>`;
{ const _su = ieSetUI; ieSetUI = function () {
  const r = _su.apply(this, arguments); const L = ieLayer(), S = document.querySelector('#imgEd .ieSet');
  if (!S || !IE.doc || IE.tool !== 'move' || !L) return r;
  const old = [...S.children].filter(el => !el.classList.contains('ieSh') && !el.classList.contains('hint2')); // metin katmanının kendi ayarları
  const d = IE.doc, q = ieGeo(L), paint = L.type === 'paint', ck = ieCkNorm(L.ck), [mx, my] = ieMs(L);
  let h = `<div class="ieSh">${esc(T('Özellikler'))}</div>
    <div class="row"><label>Ad</label><input id="ipName" spellcheck="false" value="${esc(L.name)}"><span></span></div>`;
  if (paint) {
    h += `<div class="grp"><h4>Boyut</h4>${ipRow('En', `<input id="ipMx" type="range" min="0.1" max="3" step="0.01" value="${mx}" data-tick="1">`, Math.round(mx * 100) + '%')}${ipRow('Boy', `<input id="ipMy" type="range" min="0.1" max="3" step="0.01" value="${my}" data-tick="1">`, Math.round(my * 100) + '%')}
      <div class="hint2">Önizlemede kenar tutamaçlarını sürükleyerek de genişletebilirsin.</div></div>
      <div class="grp"><h4>Çerçeve</h4><div class="row"><label>Ters görsel (ayna)</label><input id="ipFx" type="checkbox" ${L.fx === -1 ? 'checked' : ''} style="width:auto"><span></span></div>
      <div class="ieBtns ipBtns"><button id="ipFit">Tuvale sığdır</button><button id="ipC">Ortala</button></div></div>
      <div class="grp"><h4>Yeşil ekran</h4><div class="row"><label>Saydam renk</label><select id="ipCk">${[['off', 'Kapalı'], ['green', 'Yeşil'], ['blue', 'Mavi'], ['custom', 'Özel renk']].map(([k, n]) => `<option value="${k}" ${ck.mode === k ? 'selected' : ''}>${n}</option>`).join('')}</select><span></span></div>
      ${ck.mode === 'custom' ? `<div class="row"><label>Renk</label><input id="ipCkC" type="color" value="${ck.color}"><span></span></div><div class="row"><label></label><button id="ipCkP">💧 Önizlemeden renk seç</button><span></span></div>` : ''}
      ${ck.mode !== 'off' ? ipRow('Tolerans', `<input id="ipCkT" type="range" min="0" max="1" step="0.01" value="${ck.tol}">`, Math.round(ck.tol * 100)) + ipRow('Kenar yumuşaklığı', `<input id="ipCkS" type="range" min="0" max="1" step="0.01" value="${ck.soft}">`, Math.round(ck.soft * 100)) + ipRow('Renk taşmasını azalt', `<input id="ipCkL" type="range" min="0" max="1" step="0.01" value="${ck.spill}">`, Math.round(ck.spill * 100)) : ''}
      <div class="hint2">Arkasında görünmesini istediğin görseli bu katmanın altındaki katmana koy.</div></div>`;
  }
  h += `<div class="grp"><h4>Dönüşüm</h4>
    <div class="row"><label>X</label><input id="ipX" type="number" step="1" value="${Math.round(q.cx - d.w / 2)}"><span></span></div>
    <div class="row"><label>Y</label><input id="ipY" type="number" step="1" value="${Math.round(q.cy - d.h / 2)}"><span></span></div>
    ${paint ? `<div class="row"><label>Ölçek</label><input id="ipS" type="number" step="0.01" value="${+(L.sx || 1).toFixed(3)}"><span></span></div>` : ''}
    <div class="row"><label>Döndürme</label><input id="ipR" type="number" step="1" value="${+(L.rot || 0).toFixed(1)}"><span></span></div>
    <div class="row"><label>Opaklık</label><input id="ipO" type="number" step="0.01" min="0" max="1" value="${+L.opacity.toFixed(2)}"><span></span></div>
    <div class="row"><label></label><button id="ipZ">Sıfırla</button><span></span></div></div>`;
  S.innerHTML = h;
  if (old.length) { const g = document.createElement('div'); g.className = 'grp ipOld'; g.innerHTML = `<h4>${esc(T('Metin'))}</h4>`; old.forEach(el => g.appendChild(el)); S.querySelector('#ipName').closest('.row').after(g); }
  // --- bağlar ---
  const $q = s => S.querySelector(s);
  let snapped = false; const once = () => { if (!snapped) { ieSnap(); snapped = true; } }, done = () => { snapped = false; IE.dirty = true; ieLayersUI(); ieRender(); };
  const setC = (cx, cy) => { const q1 = ieGeo(L); L.x += cx - q1.cx; L.y += cy - q1.cy; };
  const num = (id, fn) => { const el = $q(id); if (el) el.onchange = () => { once(); fn(+el.value); done(); }; };
  const rng = (id, fn, fmt) => { const el = $q(id); if (!el) return; el.oninput = () => { once(); fn(+el.value); const v = el.parentElement.querySelector('.rv'); if (v) v.textContent = fmt(+el.value); ieRender(); }; el.onchange = done; };
  $q('#ipName').onchange = e => { L.name = e.target.value.trim() || L.name; IE.dirty = true; ieLayersUI(); };
  num('#ipX', v => setC(v + d.w / 2, ieGeo(L).cy)); num('#ipY', v => setC(ieGeo(L).cx, v + d.h / 2));
  num('#ipS', v => { const q1 = ieGeo(L); L.sx = Math.max(0.01, v || 1); setC(q1.cx, q1.cy); });
  num('#ipR', v => L.rot = ((v + 540) % 360) - 180);
  num('#ipO', v => { L.opacity = clamp(v, 0, 1); });
  rng('#ipMx', v => { const q1 = ieGeo(L); L.msx = v; setC(q1.cx, q1.cy); }, v => Math.round(v * 100) + '%');
  rng('#ipMy', v => { const q1 = ieGeo(L); L.msy = v; setC(q1.cx, q1.cy); }, v => Math.round(v * 100) + '%');
  const fx = $q('#ipFx'); if (fx) fx.onchange = () => { ieSnap(); L.fx = fx.checked ? -1 : 1; done(); };
  const btn = (id, fn) => { const el = $q(id); if (el) el.onclick = () => { ieSnap(); fn(); ieChanged(); }; };
  btn('#ipFit', () => { const b = ieBB(L); L.sx = Math.min(d.w / b.w, d.h / b.h); L.msx = L.msy = 1; L.rot = 0; setC(d.w / 2, d.h / 2); });
  btn('#ipC', () => setC(d.w / 2, d.h / 2));
  btn('#ipZ', () => { const q1 = ieGeo(L); L.sx = 1; L.msx = L.msy = 1; L.rot = 0; L.fx = 1; L.opacity = 1; setC(q1.cx, q1.cy); });
  const ckSet = (o, snap = true) => { if (snap) ieSnap(); L.ck = Object.assign(ieCkNorm(L.ck), o); IE.dirty = true; };
  const cs = $q('#ipCk'); if (cs) cs.onchange = () => { ckSet({ mode: cs.value }); ieSetUI(); ieRender(); ieLayersUI(); };
  const cc = $q('#ipCkC'); if (cc) { cc.oninput = () => { ckSet({ color: cc.value }, false); ieRender(); }; cc.onchange = () => ieLayersUI(); }
  const cp = $q('#ipCkP'); if (cp) cp.onclick = () => { ieCkPick = L; ieCursor(); ieStatus(T('Önizlemede saydam yapılacak renge tıkla (Esc: vazgeç)')); };
  let raf = 0; const ckR = (id, k) => rng(id, v => { L.ck = Object.assign(ieCkNorm(L.ck), { [k]: v }); IE.dirty = true; if (!raf) raf = requestAnimationFrame(() => { raf = 0; ieRender(); }); }, v => Math.round(v * 100));
  ckR('#ipCkT', 'tol'); ckR('#ipCkS', 'soft'); ckR('#ipCkL', 'spill');
  return r;
}; }

// ===================== G ile taşıma (video editöründeki gibi) =====================
let ieLastMouse = null;
addEventListener('mousemove', e => { ieLastMouse = { x: e.clientX, y: e.clientY }; if (IE.grab) ieGrabMove(e); }, true);
function ieGrabStart() {
  const L = ieLayer(); if (!L || !L.visible) { ieStatus(T('G: önce önizlemede bir öğe seç')); return; }
  ieCommitStroke(); const cv = $('#ieCv'), r = cv.getBoundingClientRect();
  const m = ieLastMouse && ieLastMouse.x >= r.left && ieLastMouse.x <= r.right && ieLastMouse.y >= r.top && ieLastMouse.y <= r.bottom ? ieLastMouse : { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  ieSnap(); IE.grab = { L, x0: L.x, y0: L.y, last: [m.x, m.y], acc: [0, 0], axis: null }; cv.style.cursor = 'move'; ieGrabInfo(0, 0); ieRender();
}
function ieGrabInfo(dx, dy) { const g = IE.grab; $('#ieStatus').textContent = T(`Taşı ${g.axis ? '(' + g.axis.toUpperCase() + ' ekseni) ' : ''}X ${Math.round(dx)}  Y ${Math.round(dy)} · X/Y: eksen · Shift: hassas · tık/Enter: onayla · Esc/sağ tık: iptal`); }
function ieGrabMove(e) {
  const g = IE.grab, k = (e.shiftKey ? 0.1 : 1) / IE.zoom;
  g.acc[0] += (e.clientX - g.last[0]) * k; g.acc[1] += (e.clientY - g.last[1]) * k; g.last = [e.clientX, e.clientY];
  let [dx, dy] = g.acc; if (g.axis === 'x') dy = 0; if (g.axis === 'y') dx = 0;
  g.L.x = Math.round(g.x0 + dx); g.L.y = Math.round(g.y0 + dy); ieGrabInfo(dx, dy); ieRender();
}
function ieGrabEnd(ok) {
  const g = IE.grab; if (!g) return; IE.grab = null; $('#ieStatus').textContent = ''; ieCursor();
  if (ok) { IE.dirty = true; ieSetUI(); ieLayersUI(); } else { g.L.x = g.x0; g.L.y = g.y0; IE.undo.pop(); }
  ieRender();
}
addEventListener('pointerdown', e => { if (!IE.grab) return; e.preventDefault(); e.stopImmediatePropagation(); ieGrabEnd(e.button === 0); }, true);
addEventListener('mousedown', e => { if (IE.grab) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
addEventListener('contextmenu', e => { if (IE.grab || (ieOpenNow() && e.target && e.target.id === 'ieCv')) e.preventDefault(); }, true);
addEventListener('blur', () => ieGrabEnd(false));

// ===================== Tekerlek: seçili katmanı büyüt / küçült (Ctrl+tekerlek: yakınlaş) =====================
let ieWheelT = 0, ieWheelUI = 0;
addEventListener('wheel', e => {
  if (!ieOpenNow() || !e.target || e.target.id !== 'ieCv' || e.ctrlKey || IE.tool !== 'move') return; // Ctrl ya da diğer araçlarda görünüm yakınlaşır
  const L = ieLayer(); if (!L || !L.visible) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const now = performance.now(); if (now - ieWheelT > 600) ieSnap(); ieWheelT = now;
  const f = e.deltaY < 0 ? 1.05 : 1 / 1.05, q0 = ieGeo(L);
  if (L.type !== 'paint') ieScaleObj(L, f); else L.sx = Math.max(0.01, Math.round((L.sx || 1) * f * 1000) / 1000);
  const q1 = ieGeo(L); L.x += q0.cx - q1.cx; L.y += q0.cy - q1.cy; IE.dirty = true; ieRender();
  clearTimeout(ieWheelUI); ieWheelUI = setTimeout(() => { ieSetUI(); ieLayersUI(); }, 250);
}, { capture: true, passive: false });

// ===================== Kısayollar (video editörüyle aynı mantık) =====================
let ieClip = null;
const IE_SHORTCUTS = [['V', 'Seç / taşı'], ['G', 'Taşı (Blender gibi) · X/Y eksen, Shift hassas, Esc iptal'], ['Tekerlek (önizleme)', 'Seçili katmanı büyüt / küçült'], ['Ctrl+Tekerlek', 'Yakınlaş / uzaklaş'],
  ['Boşluk + sürükle', 'Görünümü kaydır'], ['P', 'Kalem'], ['B', 'Fırça'], ['E', 'Silgi'], ['D', 'Kova'], ['T', 'Metin'], ['K', 'Kesme kalemi'], ['C', 'Kırp'], ['R', 'Boyut'], ['Shift+A', 'Ekle menüsü'],
  ['X / Delete', 'Seçili katmanı sil'], ['Ctrl+D', 'Çoğalt'], ['Ctrl+C / Ctrl+V', 'Katmanı kopyala / yapıştır'], ['Ctrl+J', 'Seçimi yeni katmana kopyala'], ['Ctrl+Shift+J', 'Seçimi yeni katmana kes'],
  ['Ctrl+Z / Ctrl+Y', 'Geri al / ileri al'], ['Ctrl+S', 'Kaydet'], ['Ctrl+0', 'Sığdır'], ['[ / ]', 'Fırça boyutu'], ['? / F1', 'Bu liste']];
function ieShowKeys() { dialog({ title: 'Kısayollar', wide: true, html: `<div class="kbgrid">${IE_SHORTCUTS.map(([k, d]) => `<kbd>${esc(k)}</kbd><span>${esc(d)}</span>`).join('')}</div>`, buttons: [{ label: 'Kapat', v: 'x', cls: 'primary' }] }); }
{ const _k = ieKeyHook; ieKeyHook = function (e) {
  const k = e.key.toLowerCase();
  if (IE.grab) { e.preventDefault(); if (k === 'escape') ieGrabEnd(false); else if (k === 'enter' || k === ' ') ieGrabEnd(true); else if (k === 'x' || k === 'y') { IE.grab.axis = IE.grab.axis === k ? null : k; if (ieLastMouse) ieGrabMove({ clientX: ieLastMouse.x, clientY: ieLastMouse.y, shiftKey: e.shiftKey }); } return true; }
  if (e.key === 'F1' || e.key === '?') { e.preventDefault(); ieShowKeys(); return true; }
  if (!e.ctrlKey && !e.altKey && !e.shiftKey && k === 'g') { e.preventDefault(); ieGrabStart(); return true; }
  const cutBusy = IE.tool === 'cut' && ((typeof SEL !== 'undefined' && SEL.path && SEL.path.length) || (typeof MG !== 'undefined' && MG.on));
  if (!e.ctrlKey && !e.altKey && (k === 'x' || e.key === 'Delete') && !cutBusy) { e.preventDefault(); $('#ieLdel').click(); return true; }
  if (e.ctrlKey && !e.shiftKey && k === 'd') { e.preventDefault(); $('#ieLdup').click(); return true; }
  if (e.ctrlKey && !e.shiftKey && k === 'c') { const L = ieLayer(); if (L) { e.preventDefault(); ieClip = ieCloneLayer(L); ieStatus(T('Katman kopyalandı')); return true; } }
  if (e.ctrlKey && !e.shiftKey && k === 'v' && ieClip) { e.preventDefault(); ieSnap(); const C = Object.assign(ieCloneLayer(ieClip), { id: uid(), name: ieClip.name + ' ' + T('kopya'), x: ieClip.x + 20, y: ieClip.y + 20 }); IE.doc.layers.splice(IE.cur + 1, 0, C); IE.cur++; ieTool('move'); ieChanged(); return true; }
  return _k.apply(this, arguments);
}; }
{ const _b = ieBuild; ieBuild = function () { // üst çubuğa ⌨ Kısayollar düğmesi
  const first = !IE.built; const r = _b.apply(this, arguments); if (!first) return r;
  const b = document.createElement('button'); b.id = 'ieKeys'; b.title = '? / F1'; b.textContent = '⌨ Kısayollar'; $('#iePng').before(b); b.onclick = ieShowKeys; return r;
}; }

// ===================== Katmanları sürükleyerek sırala (video katmanlar paneli gibi) =====================
{ const _lu = ieLayersUI; ieLayersUI = function () {
  const r = _lu.apply(this, arguments); const W = document.querySelector('#imgEd .ieLl'); if (!W || !IE.doc) return r;
  const rows = [...W.querySelectorAll('.ieL')], n = IE.doc.layers.length;
  rows.forEach((row, i) => {
    const h = document.createElement('span'); h.className = 'ieLh'; h.textContent = '⠿'; h.title = 'Sürükle: katman sırası'; row.prepend(h);
    h.onpointerdown = e => {
      e.preventDefault(); e.stopPropagation(); h.setPointerCapture(e.pointerId); const from = n - 1 - i; let to = from; row.classList.add('drag');
      const mv = ev => { let j = rows.length - 1; for (let k = 0; k < rows.length; k++) { const rc = rows[k].getBoundingClientRect(); if (ev.clientY < rc.top + rc.height / 2) { j = k; break; } } to = n - 1 - j; rows.forEach((x, k) => x.classList.toggle('dropAt', k === j && j !== i)); };
      const up = () => { h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); row.classList.remove('drag'); rows.forEach(x => x.classList.remove('dropAt'));
        if (to !== from) { ieSnap(); const [L] = IE.doc.layers.splice(from, 1); IE.doc.layers.splice(to, 0, L); IE.cur = to; ieChanged(); ieStatus(T('Katman sırası değişti')); } };
      h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up);
    };
  });
  return r;
}; }
