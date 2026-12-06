// features14.js — Genel Editör: ana ekranda Video / Görsel sekmeleri ve basit görsel düzenleyici
// Araçlar: seç/taşı, kalem, fırça, silgi, metin, kırp, boyut. Katmanlar: ekle, çoğalt, sil, sırala, gizle, opaklık.
// Görsel projeleri %APPDATA%\Editor\images içinde saklanır; PNG/JPG olarak dışa aktarılır.
'use strict';

// ===================== Ana ekran: Video / Görsel sekmeleri =====================
let homeTab = (() => { try { return localStorage.getItem('homeTab') === 'img' ? 'img' : 'video'; } catch { return 'video'; } })();
function placeTabInd() {
  const on = document.querySelector('#home .htabs button.on'), ind = document.querySelector('#home .htabInd');
  if (on && ind) { ind.style.left = on.offsetLeft + 'px'; ind.style.width = on.offsetWidth + 'px'; }
}
function setHomeTab(t) {
  homeTab = t; try { localStorage.setItem('homeTab', t); } catch { }
  const H = $('#home');
  H.querySelectorAll('.htabs button').forEach(b => b.classList.toggle('on', b.dataset.t === t));
  H.querySelectorAll('.hpane').forEach(p => { const on = p.dataset.t === t; p.classList.toggle('on', on); p.classList.toggle('left', !on && p.dataset.t === 'video'); });
  $('#bCreate').textContent = t === 'img' ? 'Yeni görsel oluştur' : 'Oluşturmaya başla';
  placeTabInd();
  if (t === 'img') renderImgGrid();
}
document.querySelectorAll('#home .htabs button').forEach(b => b.onclick = () => setHomeTab(b.dataset.t));
addEventListener('resize', placeTabInd);
{ const _sh = showHome; showHome = async function () { const r = await _sh.apply(this, arguments); setHomeTab(homeTab); return r; }; }
$('#bCreate').onclick = () => homeTab === 'img' ? newImageDialog() : newProjectStart();
setHomeTab(homeTab);

const fmtDate = t => new Date(t).toLocaleString(LANG === 'tr' ? 'tr-TR' : 'en-GB', { dateStyle: 'short', timeStyle: 'short' });
async function renderImgGrid() {
  const G = $('#imgGrid'); if (!G) return;
  let list = []; try { list = (await window.api.imgList()) || []; } catch { }
  G.innerHTML = list.length ? '' : '<div class="hempty">Henüz görsel yok. Aşağıdan yeni bir görsel oluştur.</div>';
  for (const p of list) {
    const d = document.createElement('div'); d.className = 'pc ipc';
    d.innerHTML = `<div class="pt">${p.thumb ? `<img src="${p.thumb}">` : ''}</div><div class="pn"></div><div class="pd"></div><button class="px" title="Sil">×</button>`;
    d.querySelector('.pn').textContent = p.name; d.querySelector('.pd').textContent = `${p.w}×${p.h} · ${fmtDate(p.updated)}`;
    d.onclick = () => openImage(p.id);
    d.querySelector('.px').onclick = async e => {
      e.stopPropagation();
      const r = await dialog({ title: 'Görsel silinsin mi?', text: `“${p.name}” kalıcı olarak silinecek.`, buttons: [{ label: 'İptal', v: 'cancel', cls: 'ghost' }, { label: 'Sil', v: 'del', cls: 'primary' }] });
      if (r.v === 'del') { await window.api.imgDelete(p.id); renderImgGrid(); }
    };
    G.appendChild(d);
  }
}

// ===================== Yeni görsel penceresi =====================
const IMG_PRESETS = [['Kare', 1080, 1080], ['Dikey (Shorts)', 1080, 1920], ['Yatay (YouTube)', 1920, 1080], ['Kapak (YouTube)', 1280, 720], ['Gönderi', 1080, 1350]];
async function newImageDialog() {
  let n = 1; try { const l = await window.api.imgList(); while (l.some(p => p.name === T('Görsel') + ' ' + n)) n++; } catch { }
  const html = `<div class="row"><label>Ad</label><input id="niName" spellcheck="false" value="${esc(T('Görsel') + ' ' + n)}"><span></span></div>
    <div class="niGrid">${IMG_PRESETS.map(([nm, w, h], i) => `<button class="niP${i ? '' : ' on'}" data-i="${i}"><i style="aspect-ratio:${w}/${h}"></i><b>${nm}</b><span>${w}×${h}</span></button>`).join('')}</div>
    <div class="row"><label>Genişlik</label><input id="niW" type="number" min="16" max="8000" value="1080"><span>px</span></div>
    <div class="row"><label>Yükseklik</label><input id="niH" type="number" min="16" max="8000" value="1080"><span>px</span></div>
    <div class="row"><label>Arka plan</label><div class="niBg"><button data-bg="#ffffff" class="on">Beyaz</button><button data-bg="#000000">Siyah</button><button data-bg="">Saydam</button></div><span></span></div>`;
  const pr = dialog({ title: 'Yeni görsel', html, wide: true, buttons: [{ label: 'İptal', v: 'cancel', cls: 'ghost' }, { label: 'Oluştur', v: 'ok', cls: 'primary' }] });
  const X = $('#dlg .dextra'), wI = X.querySelector('#niW'), hI = X.querySelector('#niH'); let bg = '#ffffff';
  X.querySelectorAll('.niP').forEach(b => b.onclick = () => { X.querySelectorAll('.niP').forEach(x => x.classList.toggle('on', x === b)); const p = IMG_PRESETS[+b.dataset.i]; wI.value = p[1]; hI.value = p[2]; });
  const mark = () => X.querySelectorAll('.niP').forEach(x => { const p = IMG_PRESETS[+x.dataset.i]; x.classList.toggle('on', p[1] === +wI.value && p[2] === +hI.value); });
  wI.oninput = hI.oninput = mark;
  X.querySelectorAll('.niBg button').forEach(b => b.onclick = () => { bg = b.dataset.bg; X.querySelectorAll('.niBg button').forEach(x => x.classList.toggle('on', x === b)); });
  setTimeout(() => { const f = X.querySelector('#niName'); f.focus(); f.select(); }, 30);
  const r = await pr; if (r.v !== 'ok') return;
  const w = clamp(Math.round(+wI.value || 1080), 16, 8000), h = clamp(Math.round(+hI.value || 1080), 16, 8000);
  const name = X.querySelector('#niName').value.trim() || T('Görsel') + ' ' + n;
  const doc = { id: uid(), name, w, h, layers: [ieNewPaint(T('Arka plan'), w, h, bg)] };
  ieOpen(doc, true);
}

// ===================== Görsel düzenleyici =====================
const IE = { doc: null, cur: 0, tool: 'pen', zoom: 1, ox: 0, oy: 0, undo: [], redo: [], dirty: false, fresh: false, stroke: null, crop: null, mouse: null, space: false, built: false };
const IE_SET = { size: 12, opacity: 1, color: '#ff3b30', tsize: 96, bold: true, font: 'Segoe UI' };
try { Object.assign(IE_SET, JSON.parse(localStorage.getItem('ieSet') || '{}')); } catch { }
const ieSaveSet = () => { try { localStorage.setItem('ieSet', JSON.stringify(IE_SET)); } catch { } };
const mkC = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const cloneC = c => { const d = mkC(c.width, c.height); d.getContext('2d').drawImage(c, 0, 0); return d; };
function ieNewPaint(name, w, h, fill) { const c = mkC(w, h); if (fill) { const g = c.getContext('2d'); g.fillStyle = fill; g.fillRect(0, 0, w, h); } return { id: uid(), name, type: 'paint', visible: true, opacity: 1, x: 0, y: 0, c }; }
const ieLayer = () => IE.doc && IE.doc.layers[IE.cur];
const TOOLS = [['move', 'Seç / taşı', 'V'], ['pen', 'Kalem', 'P'], ['brush', 'Fırça', 'B'], ['eraser', 'Silgi', 'E'], ['bucket', 'Kova', 'D'], ['text', 'Metin', 'T'], ['cut', 'Kesme kalemi', 'K'], ['crop', 'Kırp', 'C'], ['resize', 'Boyut', 'R']];

function ieBuild() {
  if (IE.built) return; IE.built = true;
  const D = document.createElement('div'); D.id = 'imgEd'; D.className = 'hidden';
  D.innerHTML = `<header class="ieTop">
      <button id="ieSave" title="Kaydet">💾 Kaydet</button><input id="ieName" spellcheck="false" placeholder="Görsel adı"><button id="ieHome" title="Projeler">⌂ Projeler</button>
      <span class="sep"></span><button id="ieUndo" title="Geri al">↶</button><button id="ieRedo" title="Yinele">↷</button>
      <span class="grow"></span><span id="ieStatus"></span><span id="ieSize"></span>
      <button id="iePng">PNG</button><button id="ieJpg" class="primary">JPG</button></header>
    <div class="ieMain">
      <aside class="ieTools">${TOOLS.map(([k, n, key]) => `<button data-tool="${k}" data-tip="${n}" data-key="${key}" aria-label="${n}">${icon({ move: 'move', pen: 'edit', brush: 'brush', eraser: 'eraser', bucket: 'bucket', text: 'text', cut: 'lasso', crop: 'crop', resize: 'resize' }[k], 20)}</button>`).join('')}</aside>
      <section class="ieWork"><canvas id="ieCv"></canvas>
        <div class="ieZoom"><button id="ieZo" title="Uzaklaş">−</button><span id="ieZv">100%</span><button id="ieZi" title="Yakınlaş">+</button><button id="ieFit">Sığdır</button></div></section>
      <aside class="ieSide"><div class="ieSplitV" title="Sürükle: paneli genişlet"></div><div class="ieSet"></div><div class="ieSplitH" title="Sürükle: bölümleri boyutlandır"></div>
        <div class="ieLayers"><div class="ieLh">Katmanlar</div><div class="ieLl"></div>
          <div class="row ieLop"><label>Opaklık</label><input id="ieLop" type="range" min="0" max="1" step="0.01" value="1"><b class="rv" id="ieLopV"></b></div>
          <div class="ieLb"><button id="ieLadd" data-tip="Yeni katman">${icon('plus', 16)}</button><button id="ieLdup" data-tip="Katmanı çoğalt">${icon('dup', 16)}</button><button id="ieLdel" data-tip="Katmanı sil">${icon('trash', 16)}</button><button id="ieLup" data-tip="Bir yukarı">${icon('up', 16)}</button><button id="ieLdn" data-tip="Bir aşağı">${icon('down', 16)}</button></div></div></aside>
    </div>`;
  document.body.appendChild(D);
  const q = s => D.querySelector(s);
  D.querySelectorAll('.ieTools [data-tool]').forEach(b => b.onclick = () => ieTool(b.dataset.tool));
  q('#ieSave').onclick = () => ieSaveDoc(); q('#ieHome').onclick = () => ieClose();
  q('#ieUndo').onclick = ieUndo; q('#ieRedo').onclick = ieRedo;
  q('#iePng').onclick = () => ieExport('png'); q('#ieJpg').onclick = () => ieExport('jpg');
  q('#ieName').onchange = e => { IE.doc.name = e.target.value.trim() || IE.doc.name; IE.dirty = true; };
  q('#ieName').onkeydown = e => { if (e.key === 'Enter') e.target.blur(); };
  q('#ieZi').onclick = () => ieZoomBy(1.25); q('#ieZo').onclick = () => ieZoomBy(0.8); q('#ieFit').onclick = ieFit;
  q('#ieLadd').onclick = () => { ieSnap(); const d = IE.doc, L = ieNewPaint(T('Katman') + ' ' + (d.layers.length + 1), d.w, d.h); d.layers.splice(IE.cur + 1, 0, L); IE.cur++; ieChanged(); };
  q('#ieLdup').onclick = () => { const L = ieLayer(); if (!L) return; ieSnap(); const C = Object.assign(ieCloneLayer(L), { id: uid(), name: L.name + ' ' + T('kopya') }); IE.doc.layers.splice(IE.cur + 1, 0, C); IE.cur++; ieChanged(); };
  q('#ieLdel').onclick = () => { if (IE.doc.layers.length < 2) return ieStatus('En az bir katman kalmalı'); ieSnap(); IE.doc.layers.splice(IE.cur, 1); IE.cur = Math.max(0, IE.cur - 1); ieChanged(); };
  q('#ieLup').onclick = () => ieMoveLayer(1); q('#ieLdn').onclick = () => ieMoveLayer(-1);
  const lop = q('#ieLop'); let lopSnap = false;
  lop.oninput = () => { const L = ieLayer(); if (!L) return; if (!lopSnap) { ieSnap(); lopSnap = true; } L.opacity = +lop.value; q('#ieLopV').textContent = Math.round(L.opacity * 100) + '%'; IE.dirty = true; ieRender(); };
  lop.onchange = () => { lopSnap = false; ieLayersUI(); };
  const cv = q('#ieCv');
  new ResizeObserver(() => ieResize()).observe(q('.ieWork'));
  cv.addEventListener('pointerdown', iePointerDown); cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('pointermove', e => { IE.mouse = iePt(e); if (!IE.drag) ieRender(); });
  cv.addEventListener('pointerleave', () => { IE.mouse = null; if (!IE.drag) ieRender(); });
  cv.addEventListener('wheel', e => { e.preventDefault(); const r = cv.getBoundingClientRect(); ieZoomAt(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
  cv.addEventListener('dblclick', e => { const L = ieHitText(iePt(e)); if (L) ieEditText(L); });
}

// ---------- açma / kapama ----------
function ieOpen(doc, fresh) {
  ieBuild(); IE.doc = doc; IE.cur = doc.layers.length - 1; IE.undo = []; IE.redo = []; IE.dirty = !!fresh; IE.fresh = !!fresh; IE.crop = null; IE.stroke = null;
  if (playing) pause(); closeAddMenu && closeAddMenu();
  $('#home').classList.add('hidden'); document.body.classList.add('imgmode');
  const D = $('#imgEd'); D.classList.remove('hidden'); D.classList.remove('ieIn'); void D.offsetWidth; D.classList.add('ieIn');
  $('#ieName').value = doc.name; ieTool(IE.tool === 'resize' ? 'pen' : IE.tool); ieResize(); ieFit(); ieLayersUI();
}
async function openImage(id) {
  const d = await window.api.imgLoad(id); if (!d) return;
  const layers = [];
  for (const s of d.layers || []) {
    const L = Object.assign({}, s); delete L.png;
    if (s.type === 'paint') { L.c = mkC(d.w, d.h); if (s.png) { try { const im = new Image(); im.src = s.png; await im.decode(); L.c = mkC(im.naturalWidth, im.naturalHeight); L.c.getContext('2d').drawImage(im, 0, 0); } catch { } } }
    layers.push(L);
  }
  ieOpen({ id: d.id, name: d.name, w: d.w, h: d.h, layers: layers.length ? layers : [ieNewPaint(T('Arka plan'), d.w, d.h, '#ffffff')] }, false);
}
async function ieClose() {
  if (IE.dirty && !(IE.fresh && !IE.undo.length)) {
    const r = await dialog({ title: 'Değişiklikler kaydedilsin mi?', text: `“${IE.doc.name}”`, buttons: [{ label: 'İptal', v: 'cancel', cls: 'ghost' }, { label: 'Kaydetme', v: 'no' }, { label: 'Kaydet', v: 'yes', cls: 'primary' }] });
    if (r.v === 'cancel') return false; if (r.v === 'yes' && !(await ieSaveDoc())) return false;
  }
  $('#imgEd').classList.add('hidden'); document.body.classList.remove('imgmode'); IE.doc = null;
  homeTab = 'img'; await showHome(); return true;
}
const ieOpenNow = () => !!(IE.doc && !$('#imgEd').classList.contains('hidden'));

// ---------- kayıt / dışa aktarma ----------
function ieComposite(scale = 1, bg = null) {
  const d = IE.doc, c = mkC(d.w * scale, d.h * scale), g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height); }
  g.setTransform(scale, 0, 0, scale, 0, 0); for (const L of d.layers) ieDrawLayer(g, L, true); return c;
}
function ieThumb() {
  const d = IE.doc, k = Math.min(1, 320 / Math.max(d.w, d.h)), c = ieComposite(k), o = mkC(c.width, c.height), g = o.getContext('2d');
  g.fillStyle = '#2a2a30'; g.fillRect(0, 0, o.width, o.height); g.drawImage(c, 0, 0); return o.toDataURL('image/jpeg', 0.82);
}
async function ieSaveDoc() {
  const d = IE.doc; if (!d) return false; ieCommitStroke();
  const name = ($('#ieName').value || '').trim() || d.name; d.name = name;
  const data = { id: d.id, name, w: d.w, h: d.h, thumb: ieThumb(),
    layers: d.layers.map(L => { const o = Object.assign({}, L); delete o.c; if (L.type === 'paint') o.png = L.c.toDataURL('image/png'); return o; }) };
  try { await window.api.imgSave(data); } catch (e) { ieStatus('Kaydedilemedi'); return false; }
  IE.dirty = false; IE.fresh = false; ieStatus('Kaydedildi ✓'); return true;
}
async function ieExport(ext) {
  ieCommitStroke(); const c = ieComposite(1, ext === 'jpg' ? '#ffffff' : null);
  const blob = await new Promise(r => c.toBlob(r, ext === 'jpg' ? 'image/jpeg' : 'image/png', 0.92));
  const p = await window.api.imgExport({ name: IE.doc.name, ext, data: new Uint8Array(await blob.arrayBuffer()) });
  if (p) ieStatus('Kaydedildi: ' + p.split(/[\\/]/).pop());
}
let ieStT = 0;
function ieStatus(s) { const el = $('#ieStatus'); if (!el) return; el.textContent = s; clearTimeout(ieStT); if (s) ieStT = setTimeout(() => el.textContent = '', 3000); }

// ---------- geri al ----------
function ieSnap() {
  const d = IE.doc; IE.undo.push({ w: d.w, h: d.h, cur: IE.cur, layers: d.layers.map(ieCloneLayer) });
  if (IE.undo.length > 30) IE.undo.shift(); IE.redo.length = 0; IE.dirty = true;
}
function ieRestore(s) { const d = IE.doc; d.w = s.w; d.h = s.h; d.layers = s.layers; IE.cur = clamp(s.cur, 0, d.layers.length - 1); IE.crop = null; ieChanged(); }
function ieState() { const d = IE.doc; return { w: d.w, h: d.h, cur: IE.cur, layers: d.layers.map(ieCloneLayer) }; }
function ieUndo() { ieCommitStroke(); if (!IE.undo.length) return; IE.redo.push(ieState()); ieRestore(IE.undo.pop()); IE.dirty = true; }
function ieRedo() { if (!IE.redo.length) return; IE.undo.push(ieState()); ieRestore(IE.redo.pop()); IE.dirty = true; }
function ieChanged() { IE.dirty = true; ieLayersUI(); ieSetUI(); ieRender(); }

// ---------- görünüm ----------
function ieResize() {
  const cv = $('#ieCv'); if (!cv) return; const r = cv.parentElement.getBoundingClientRect(), dpr = devicePixelRatio || 1;
  cv.width = Math.max(2, Math.round(r.width * dpr)); cv.height = Math.max(2, Math.round(r.height * dpr)); cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
  ieRender();
}
function ieFit() {
  const cv = $('#ieCv'); if (!cv || !IE.doc) return; const r = cv.getBoundingClientRect(), d = IE.doc;
  IE.zoom = Math.max(0.02, Math.min((r.width - 80) / d.w, (r.height - 90) / d.h, 4)); IE.ox = (r.width - d.w * IE.zoom) / 2; IE.oy = (r.height - 30 - d.h * IE.zoom) / 2; ieRender();
}
function ieZoomAt(f, sx, sy) { const z = clamp(IE.zoom * f, 0.02, 32); const k = z / IE.zoom; IE.ox = sx - (sx - IE.ox) * k; IE.oy = sy - (sy - IE.oy) * k; IE.zoom = z; ieRender(); }
function ieZoomBy(f) { const r = $('#ieCv').getBoundingClientRect(); ieZoomAt(f, r.width / 2, r.height / 2); }
const iePt = e => { const r = $('#ieCv').getBoundingClientRect(); return { x: (e.clientX - r.left - IE.ox) / IE.zoom, y: (e.clientY - r.top - IE.oy) / IE.zoom, sx: e.clientX - r.left, sy: e.clientY - r.top }; };
let ieChecker = null;
function ieRender() {
  const cv = $('#ieCv'); if (!cv || !IE.doc) return; const g = cv.getContext('2d'), dpr = devicePixelRatio || 1, d = IE.doc;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#16161a'; g.fillRect(0, 0, cv.width, cv.height);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (!ieChecker) { const p = mkC(16, 16), x = p.getContext('2d'); x.fillStyle = '#ffffff'; x.fillRect(0, 0, 16, 16); x.fillStyle = '#d9d9de'; x.fillRect(0, 0, 8, 8); x.fillRect(8, 8, 8, 8); ieChecker = g.createPattern(p, 'repeat'); }
  g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 24; g.fillStyle = '#fff'; g.fillRect(IE.ox, IE.oy, d.w * IE.zoom, d.h * IE.zoom); g.restore();
  g.fillStyle = ieChecker; g.fillRect(IE.ox, IE.oy, d.w * IE.zoom, d.h * IE.zoom);
  g.save(); g.beginPath(); g.rect(IE.ox, IE.oy, d.w * IE.zoom, d.h * IE.zoom); g.clip();
  g.setTransform(dpr * IE.zoom, 0, 0, dpr * IE.zoom, dpr * IE.ox, dpr * IE.oy); g.imageSmoothingQuality = 'high';
  for (const L of d.layers) ieDrawLayer(g, L, false);
  g.restore();
  // seçili metin kutusu, kırpma, fırça imleci
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const L = ieLayer();
  if (L && L.type === 'text' && L.visible && IE.tool === 'text') { const b = ieTextBox(L); g.save(); g.strokeStyle = '#6c8cff'; g.setLineDash([6, 4]); g.lineWidth = 1.5; g.strokeRect(IE.ox + b.x * IE.zoom - 4, IE.oy + b.y * IE.zoom - 4, b.w * IE.zoom + 8, b.h * IE.zoom + 8); g.restore(); }
  if (IE.tool === 'crop' && IE.crop) ieDrawCrop(g);
  if (IE.mouse && ['pen', 'brush', 'eraser'].includes(IE.tool) && !IE.space) { g.save(); g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 1; g.beginPath(); g.arc(IE.mouse.sx, IE.mouse.sy, Math.max(1, IE_SET.size * IE.zoom / 2), 0, Math.PI * 2); g.stroke(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.beginPath(); g.arc(IE.mouse.sx, IE.mouse.sy, Math.max(1, IE_SET.size * IE.zoom / 2) + 1, 0, Math.PI * 2); g.stroke(); g.restore(); }
  $('#ieZv').textContent = Math.round(IE.zoom * 100) + '%'; $('#ieSize').textContent = `${d.w}×${d.h}`;
  $('#ieUndo').disabled = !IE.undo.length; $('#ieRedo').disabled = !IE.redo.length;
}
let ieScratch = null;
function ieDrawLayer(g, L, exp) {
  if (!L.visible) return; g.save(); g.globalAlpha *= L.opacity;
  if (L.type === 'paint') {
    const st = !exp && IE.stroke && IE.stroke.L === L ? IE.stroke : null;
    if (st && st.tool === 'eraser') { // silinmiş hâli önizle
      if (!ieScratch || ieScratch.width !== L.c.width || ieScratch.height !== L.c.height) ieScratch = mkC(L.c.width, L.c.height);
      const x = ieScratch.getContext('2d'); x.globalCompositeOperation = 'copy'; x.drawImage(L.c, 0, 0); x.globalCompositeOperation = 'destination-out'; x.drawImage(st.c, -L.x, -L.y); x.globalCompositeOperation = 'source-over';
      g.drawImage(ieScratch, L.x, L.y);
    } else {
      g.drawImage(L.c, L.x, L.y);
      if (st) { g.globalAlpha *= st.alpha; g.drawImage(st.c, 0, 0); }
    }
  } else if (L.type === 'text') ieDrawText(g, L);
  g.restore();
}
const ieFont = L => `${L.bold ? 'bold ' : ''}${L.size}px "${L.font || 'Segoe UI'}"`;
function ieTextBox(L) { const x = $('#ieCv').getContext('2d'); x.save(); x.font = ieFont(L); const ls = String(L.text || '').split('\n'), w = Math.max(10, ...ls.map(l => x.measureText(l).width)); x.restore(); return { x: L.x, y: L.y, w, h: ls.length * L.size * 1.2 }; }
function ieDrawText(g, L) { g.font = ieFont(L); g.fillStyle = L.color; g.textBaseline = 'top'; String(L.text || '').split('\n').forEach((l, i) => g.fillText(l, L.x, L.y + i * L.size * 1.2)); }
function ieHitText(p) { for (let i = IE.doc.layers.length - 1; i >= 0; i--) { const L = IE.doc.layers[i]; if (L.type !== 'text' || !L.visible) continue; const b = ieTextBox(L); if (p.x >= b.x - 6 && p.x <= b.x + b.w + 6 && p.y >= b.y - 6 && p.y <= b.y + b.h + 6) return L; } return null; }

// ---------- araçlar ----------
function ieTool(t) {
  if (t === 'resize') return ieResizeDlg();
  ieCommitStroke(); IE.tool = t;
  if (t === 'crop') { const d = IE.doc; IE.crop = { x: 0, y: 0, w: d.w, h: d.h }; } else IE.crop = null;
  document.querySelectorAll('#imgEd .ieTools [data-tool]').forEach(b => b.classList.toggle('on', b.dataset.tool === t));
  ieCursor(); ieSetUI(); ieRender();
}
function ieCursor() { const cv = $('#ieCv'), t = IE.tool; if (cv) cv.style.cursor = IE.space ? 'grab' : t === 'move' ? 'move' : t === 'text' ? 'text' : t === 'crop' ? 'crosshair' : 'none'; }
function ieSetUI() {
  const S = document.querySelector('#imgEd .ieSet'); if (!S || !IE.doc) return; const L = ieLayer(), t = IE.tool;
  const names = { move: 'Seç / taşı', pen: 'Kalem', brush: 'Fırça', eraser: 'Silgi', text: 'Metin', crop: 'Kırp' };
  let h = `<div class="ieSh">${esc(T(names[t] || ''))}</div>`;
  if (t === 'pen' || t === 'brush' || t === 'eraser') {
    h += `<div class="row"><label>Kalınlık</label><input id="ieSz" type="range" min="1" max="200" step="1" value="${IE_SET.size}"><b class="rv">${IE_SET.size}px</b></div>
      <div class="row"><label>Opaklık</label><input id="ieOp" type="range" min="0.05" max="1" step="0.01" value="${IE_SET.opacity}"><b class="rv">${Math.round(IE_SET.opacity * 100)}%</b></div>`;
    if (t !== 'eraser') h += `<div class="row"><label>Renk</label><input id="ieCol" type="color" value="${IE_SET.color}"><span></span></div>`;
    h += `<div class="hint2">[ ve ] ile kalınlığı değiştir. Boşluk + sürükle: kaydır, tekerlek: yakınlaş.</div>`;
  } else if (t === 'text' || (t === 'move' && L && L.type === 'text')) {
    const tl = L && L.type === 'text' ? L : null, P = tl || { size: IE_SET.tsize, color: IE_SET.color, bold: IE_SET.bold, text: '' };
    if (tl) h += `<div class="row ieTxtRow"><label>Yazı</label><textarea id="ieTxt" rows="3" spellcheck="false">${esc(tl.text)}</textarea><span></span></div>`;
    h += `<div class="row"><label>Boyut</label><input id="ieTs" type="range" min="8" max="400" step="1" value="${P.size}"><b class="rv">${P.size}px</b></div>
      <div class="row"><label>Renk</label><input id="ieTc" type="color" value="${P.color}"><span></span></div>
      <div class="row"><label>Kalın</label><input id="ieTb" type="checkbox" ${P.bold ? 'checked' : ''}><span></span></div>
      <div class="hint2">${tl ? 'Sürükleyerek taşı; çift tıkla düzenle.' : 'Tuvale tıkla: yeni metin. Metne tıkla: seç ve düzenle.'}</div>`;
  } else if (t === 'crop') {
    const c = IE.crop || { w: IE.doc.w, h: IE.doc.h };
    h += `<div class="ieCropInfo">${Math.round(c.w)} × ${Math.round(c.h)} px</div><div class="ieBtns"><button id="ieCropOk" class="primary">✓ Uygula</button><button id="ieCropNo">İptal</button></div>
      <div class="hint2">Kenar ve köşeleri sürükle ya da yeni bir alan çiz. Enter: uygula, Esc: iptal. Kırpma tüm katmanlara uygulanır.</div>`;
  } else h += `<div class="hint2">Seçili katmanı sürükleyerek taşı. Bir metne tıklarsan o katman seçilir.</div>`;
  S.innerHTML = h;
  const bindR = (id, fn) => { const el = S.querySelector(id); if (el) el.oninput = () => { fn(+el.value, el); const v = el.parentElement.querySelector('.rv'); if (v) v.textContent = el.id === 'ieOp' ? Math.round(el.value * 100) + '%' : el.value + 'px'; ieSaveSet(); ieRender(); }; };
  bindR('#ieSz', v => IE_SET.size = v); bindR('#ieOp', v => IE_SET.opacity = v);
  const col = S.querySelector('#ieCol'); if (col) col.oninput = col.onchange = () => { IE_SET.color = col.value; ieSaveSet(); };
  const tl = L && L.type === 'text' ? L : null; let tSnap = false; const tEdit = fn => { if (tl && !tSnap) { ieSnap(); tSnap = true; } fn(); ieSaveSet(); ieRender(); ieLayersUI(); };
  bindR('#ieTs', v => tEdit(() => { IE_SET.tsize = v; if (tl) tl.size = v; }));
  const tc = S.querySelector('#ieTc'); if (tc) tc.oninput = tc.onchange = () => tEdit(() => { IE_SET.color = tc.value; if (tl) tl.color = tc.value; });
  const tb = S.querySelector('#ieTb'); if (tb) tb.onchange = () => tEdit(() => { IE_SET.bold = tb.checked; if (tl) tl.bold = tb.checked; });
  const tx = S.querySelector('#ieTxt'); if (tx) { tx.onkeydown = e => e.stopPropagation(); tx.oninput = () => { if (!tSnap) { ieSnap(); tSnap = true; } tl.text = tx.value; tl.name = (tx.value.split('\n')[0] || T('Metin')).slice(0, 24); ieRender(); }; tx.onchange = () => ieLayersUI(); }
  const ok = S.querySelector('#ieCropOk'); if (ok) ok.onclick = ieApplyCrop; const no = S.querySelector('#ieCropNo'); if (no) no.onclick = () => ieTool('move');
}

// ---------- katmanlar paneli ----------
function ieLayersUI() {
  const W = document.querySelector('#imgEd .ieLl'); if (!W || !IE.doc) return; const d = IE.doc; W.innerHTML = '';
  for (let i = d.layers.length - 1; i >= 0; i--) {
    const L = d.layers[i], r = document.createElement('div'); r.className = 'ieL' + (i === IE.cur ? ' on' : '') + (L.visible ? '' : ' hid');
    r.innerHTML = `<button class="ieEye" title="${L.visible ? 'Gizle' : 'Göster'}">${icon(L.visible ? 'eye' : 'eyeOff', 15)}</button><canvas class="ieLt" width="44" height="32"></canvas><span class="ieLn" data-noi18n></span><i>${L.type === 'text' ? 'T' : ''}</i>`;
    r.querySelector('.ieLn').textContent = L.name;
    const t = r.querySelector('.ieLt').getContext('2d'), k = Math.min(44 / d.w, 32 / d.h); t.fillStyle = '#3a3a44'; t.fillRect(0, 0, 44, 32);
    t.save(); t.translate((44 - d.w * k) / 2, (32 - d.h * k) / 2); t.scale(k, k); t.fillStyle = '#fff'; t.globalAlpha = 0.08; t.fillRect(0, 0, d.w, d.h); t.globalAlpha = 1; ieDrawLayer(t, Object.assign({}, L, { visible: true, opacity: 1 }), true); t.restore();
    r.onclick = e => { if (e.target.closest('.ieEye')) return; ieCommitStroke(); IE.cur = i; ieLayersUI(); ieSetUI(); ieRender(); };
    r.querySelector('.ieEye').onclick = () => { ieSnap(); L.visible = !L.visible; ieChanged(); };
    r.querySelector('.ieLn').ondblclick = async () => { const q = await dialog({ title: 'Katmanı yeniden adlandır', input: L.name, buttons: [{ label: 'İptal', v: 'c', cls: 'ghost' }, { label: 'Kaydet', v: 'ok', cls: 'primary' }] }); if (q.v === 'ok' && q.text.trim()) { L.name = q.text.trim(); IE.dirty = true; ieLayersUI(); } };
    W.appendChild(r);
  }
  const L = ieLayer(), lop = $('#ieLop'); if (L && lop) { lop.value = L.opacity; if (typeof rsPaint === 'function') rsPaint(lop); $('#ieLopV').textContent = Math.round(L.opacity * 100) + '%'; }
}
function ieMoveLayer(dir) { const d = IE.doc, i = IE.cur, j = i + dir; if (j < 0 || j >= d.layers.length) return; ieSnap(); [d.layers[i], d.layers[j]] = [d.layers[j], d.layers[i]]; IE.cur = j; ieChanged(); }

// ---------- çizim ----------
function ieEnsurePaintLayer() {
  const L = ieLayer(); if (L && L.type === 'paint') return L;
  const d = IE.doc, P = ieNewPaint(T('Katman') + ' ' + (d.layers.length + 1), d.w, d.h); d.layers.splice(IE.cur + 1, 0, P); IE.cur++; ieLayersUI(); ieStatus('Metin katmanına çizilemez, yeni katman açıldı'); return P;
}
function ieDab(g, x, y, r, col) { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, col); gr.addColorStop(0.45, col); gr.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
const hexRgba = (hex, a) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
function ieStrokeTo(p) {
  const s = IE.stroke, g = s.g, a = s.last, r = IE_SET.size / 2;
  if (s.tool === 'brush') { // yumuşak kenarlı fırça: yol boyunca damlalar
    const dx = p.x - a.x, dy = p.y - a.y, dist = Math.hypot(dx, dy), step = Math.max(1, r * 0.25), col = hexRgba(IE_SET.color, 0.35);
    let t = s.carry; while (t <= dist) { const k = dist ? t / dist : 0; ieDab(g, a.x + dx * k, a.y + dy * k, r, col); t += step; } s.carry = t - dist;
  }
  else { g.strokeStyle = s.tool === 'eraser' ? '#000' : IE_SET.color; g.lineWidth = IE_SET.size; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(p.x + (a.x === p.x && a.y === p.y ? 0.01 : 0), p.y); g.stroke(); }
  s.last = p;
}
function ieCommitStroke() {
  const s = IE.stroke; if (!s) return; IE.stroke = null; const L = s.L, g = L.c.getContext('2d');
  g.save(); g.globalAlpha = s.alpha; if (s.tool === 'eraser') g.globalCompositeOperation = 'destination-out'; g.drawImage(s.c, -L.x, -L.y); g.restore();
  ieLayersUI(); ieRender();
}

// ---------- fare ----------
function iePointerDown(e) {
  if (!IE.doc) return; const cv = $('#ieCv'); cv.setPointerCapture(e.pointerId); const p = iePt(e);
  const up = fn => { const mv = ev => { IE.mouse = iePt(ev); fn(IE.mouse, ev); }; const u = () => { cv.removeEventListener('pointermove', mv); cv.removeEventListener('pointerup', u); cv.removeEventListener('pointercancel', u); IE.drag = false; if (IE._up) { const f = IE._up; IE._up = null; f(); } ieRender(); }; IE.drag = true; cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', u); cv.addEventListener('pointercancel', u); };
  if (e.button === 1 || IE.space || e.button === 2) { // kaydır
    const x0 = e.clientX - IE.ox, y0 = e.clientY - IE.oy; up((q, ev) => { IE.ox = ev.clientX - x0; IE.oy = ev.clientY - y0; ieRender(); }); return;
  }
  if (e.button !== 0) return;
  const t = IE.tool;
  if (t === 'pen' || t === 'brush' || t === 'eraser') {
    const L = ieEnsurePaintLayer(); ieSnap();
    const c = mkC(IE.doc.w, IE.doc.h);
    IE.stroke = { L, tool: t, c, g: c.getContext('2d'), last: p, carry: 0, alpha: t === 'eraser' ? IE_SET.opacity : IE_SET.opacity };
    ieStrokeTo(p); ieRender();
    up(q => { ieStrokeTo(q); ieRender(); }); IE._up = ieCommitStroke; return;
  }
  if (t === 'text') {
    const hit = ieHitText(p);
    if (hit) { IE.cur = IE.doc.layers.indexOf(hit); ieLayersUI(); ieSetUI(); return ieStartMove(p, up); }
    return ieNewText(p);
  }
  if (t === 'move') { const hit = ieHitText(p); if (hit && hit !== ieLayer()) { IE.cur = IE.doc.layers.indexOf(hit); ieLayersUI(); ieSetUI(); } return ieStartMove(p, up); }
  if (t === 'crop') return ieCropDown(p, up);
}
function ieStartMove(p, up) {
  const L = ieLayer(); if (!L) return; ieSnap(); const x0 = L.x, y0 = L.y; let moved = false;
  up(q => { L.x = Math.round(x0 + q.x - p.x); L.y = Math.round(y0 + q.y - p.y); moved = true; ieRender(); });
  IE._up = () => { if (!moved) IE.undo.pop(); else ieLayersUI(); };
}
async function ieNewText(p) {
  const r = await dialog({ title: 'Metin ekle', input: '', buttons: [{ label: 'İptal', v: 'c', cls: 'ghost' }, { label: 'Ekle', v: 'ok', cls: 'primary' }] });
  const text = (r.text || '').trim(); if (r.v !== 'ok' || !text) return;
  ieSnap(); const L = { id: uid(), name: text.slice(0, 24), type: 'text', visible: true, opacity: 1, x: Math.round(p.x), y: Math.round(p.y - IE_SET.tsize * 0.6), text, size: IE_SET.tsize, color: IE_SET.color, bold: IE_SET.bold, font: IE_SET.font };
  IE.doc.layers.splice(IE.cur + 1, 0, L); IE.cur++; ieChanged();
}
async function ieEditText(L) {
  const r = await dialog({ title: 'Metni düzenle', input: L.text, buttons: [{ label: 'İptal', v: 'c', cls: 'ghost' }, { label: 'Kaydet', v: 'ok', cls: 'primary' }] });
  if (r.v !== 'ok' || !r.text.trim()) return; ieSnap(); L.text = r.text; L.name = r.text.slice(0, 24); IE.cur = IE.doc.layers.indexOf(L); ieChanged();
}

// ---------- kırpma ----------
const CROP_H = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
function ieCropPts(c) { const { x, y, w, h } = c; return { nw: [x, y], n: [x + w / 2, y], ne: [x + w, y], e: [x + w, y + h / 2], se: [x + w, y + h], s: [x + w / 2, y + h], sw: [x, y + h], w: [x, y + h / 2] }; }
function ieDrawCrop(g) {
  const c = IE.crop, z = IE.zoom, X = v => IE.ox + v * z, Y = v => IE.oy + v * z, d = IE.doc;
  g.save(); g.fillStyle = 'rgba(0,0,0,.55)'; g.beginPath(); g.rect(X(0), Y(0), d.w * z, d.h * z); g.rect(X(c.x), Y(c.y), c.w * z, c.h * z); g.fill('evenodd');
  g.strokeStyle = '#fff'; g.lineWidth = 1.5; g.strokeRect(X(c.x), Y(c.y), c.w * z, c.h * z);
  g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1; for (const f of [1 / 3, 2 / 3]) { g.beginPath(); g.moveTo(X(c.x + c.w * f), Y(c.y)); g.lineTo(X(c.x + c.w * f), Y(c.y + c.h)); g.moveTo(X(c.x), Y(c.y + c.h * f)); g.lineTo(X(c.x + c.w), Y(c.y + c.h * f)); g.stroke(); }
  g.fillStyle = '#fff'; g.strokeStyle = '#6c8cff'; for (const [hx, hy] of Object.values(ieCropPts(c))) { g.fillRect(X(hx) - 5, Y(hy) - 5, 10, 10); g.strokeRect(X(hx) - 5, Y(hy) - 5, 10, 10); }
  g.restore();
}
function ieCropDown(p, up) {
  const c = IE.crop, d = IE.doc, tol = 10 / IE.zoom, pts = ieCropPts(c);
  let mode = CROP_H.find(k => Math.abs(pts[k][0] - p.x) < tol && Math.abs(pts[k][1] - p.y) < tol);
  if (!mode) mode = (p.x > c.x && p.x < c.x + c.w && p.y > c.y && p.y < c.y + c.h) ? 'move' : 'new';
  const c0 = Object.assign({}, c);
  up(q => {
    let { x, y, w, h } = c0; const dx = q.x - p.x, dy = q.y - p.y;
    if (mode === 'move') { x = clamp(x + dx, 0, d.w - w); y = clamp(y + dy, 0, d.h - h); }
    else if (mode === 'new') { const ax = clamp(p.x, 0, d.w), ay = clamp(p.y, 0, d.h), bx = clamp(q.x, 0, d.w), by = clamp(q.y, 0, d.h); x = Math.min(ax, bx); y = Math.min(ay, by); w = Math.abs(bx - ax); h = Math.abs(by - ay); }
    else {
      if (mode.includes('w')) { const nx = clamp(x + dx, 0, x + w - 4); w += x - nx; x = nx; }
      if (mode.includes('e')) w = clamp(w + dx, 4, d.w - x);
      if (mode.includes('n')) { const ny = clamp(y + dy, 0, y + h - 4); h += y - ny; y = ny; }
      if (mode.includes('s')) h = clamp(h + dy, 4, d.h - y);
    }
    IE.crop = { x: Math.round(x), y: Math.round(y), w: Math.max(4, Math.round(w)), h: Math.max(4, Math.round(h)) };
    const inf = document.querySelector('#imgEd .ieCropInfo'); if (inf) inf.textContent = `${IE.crop.w} × ${IE.crop.h} px`; ieRender();
  });
}
function ieApplyCrop() {
  const c = IE.crop, d = IE.doc; if (!c || (c.x === 0 && c.y === 0 && c.w === d.w && c.h === d.h)) return ieTool('move');
  ieSnap();
  for (const L of d.layers) {
    if (L.type === 'paint') { const n = mkC(c.w, c.h); n.getContext('2d').drawImage(L.c, L.x - c.x, L.y - c.y); L.c = n; L.x = 0; L.y = 0; }
    else { L.x -= c.x; L.y -= c.y; }
  }
  d.w = c.w; d.h = c.h; ieStatus('Kırpıldı (Ctrl+Z ile geri alınır)'); ieTool('move'); ieFit(); ieChanged();
}

// ---------- boyut ----------
async function ieResizeDlg() {
  ieCommitStroke(); const d = IE.doc;
  const html = `<div class="row"><label>Genişlik</label><input id="rzW" type="number" min="16" max="8000" value="${d.w}"><span>px</span></div>
    <div class="row"><label>Yükseklik</label><input id="rzH" type="number" min="16" max="8000" value="${d.h}"><span>px</span></div>
    <div class="row"><label>Oranı koru</label><input id="rzK" type="checkbox" checked><span></span></div>
    <div class="row"><label>Yöntem</label><div class="niBg rzM"><button data-m="scale" class="on">Görseli ölçekle</button><button data-m="canvas">Tuvali değiştir</button></div><span></span></div>
    <div class="hint2">"Görseli ölçekle" her şeyi büyütüp küçültür. "Tuvali değiştir" içeriği ortada bırakıp kenarları genişletir ya da keser.</div>`;
  const pr = dialog({ title: 'Görsel boyutu', html, wide: true, buttons: [{ label: 'İptal', v: 'c', cls: 'ghost' }, { label: 'Uygula', v: 'ok', cls: 'primary' }] });
  const X = $('#dlg .dextra'), wI = X.querySelector('#rzW'), hI = X.querySelector('#rzH'), kI = X.querySelector('#rzK'); let mode = 'scale';
  wI.oninput = () => { if (kI.checked) hI.value = Math.max(16, Math.round(+wI.value * d.h / d.w)); };
  hI.oninput = () => { if (kI.checked) wI.value = Math.max(16, Math.round(+hI.value * d.w / d.h)); };
  X.querySelectorAll('.rzM button').forEach(b => b.onclick = () => { mode = b.dataset.m; X.querySelectorAll('.rzM button').forEach(x => x.classList.toggle('on', x === b)); });
  const r = await pr; if (r.v !== 'ok') return;
  const W2 = clamp(Math.round(+wI.value || d.w), 16, 8000), H2 = clamp(Math.round(+hI.value || d.h), 16, 8000); if (W2 === d.w && H2 === d.h) return;
  ieSnap(); const sx = W2 / d.w, sy = H2 / d.h, dx = Math.round((W2 - d.w) / 2), dy = Math.round((H2 - d.h) / 2);
  for (const L of d.layers) {
    if (mode === 'scale') {
      if (L.type === 'paint') { const n = mkC(L.c.width * sx, L.c.height * sy), g = n.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(L.c, 0, 0, n.width, n.height); L.c = n; L.x = Math.round(L.x * sx); L.y = Math.round(L.y * sy); }
      else { L.x = Math.round(L.x * sx); L.y = Math.round(L.y * sy); L.size = Math.max(4, Math.round(L.size * Math.min(sx, sy))); }
    } else {
      if (L.type === 'paint') { const n = mkC(W2, H2); n.getContext('2d').drawImage(L.c, L.x + dx, L.y + dy); L.c = n; L.x = 0; L.y = 0; }
      else { L.x += dx; L.y += dy; }
    }
  }
  d.w = W2; d.h = H2; ieFit(); ieChanged(); ieStatus(`${W2}×${H2}`);
}

// ---------- klavye, sürükle-bırak ----------
addEventListener('keydown', e => {
  if (!ieOpenNow()) return;
  if (!$('#dlg').classList.contains('hidden') || (typeof medOpen !== 'undefined' && medOpen)) return; // açık pencere kendi tuşlarını işler
  const ae = document.activeElement, typing = ae && ['INPUT', 'TEXTAREA'].includes(ae.tagName) && !['range', 'checkbox', 'color'].includes(ae.type);
  if (typing || document.querySelector('#bmenuRoot .bmenu')) return; // yazı alanı ya da açık menü kendi tuşlarını işler
  e.stopImmediatePropagation();
  if (typeof ieKeyHook === 'function' && ieKeyHook(e)) return; // kesme kalemi kısayolları
  const k = e.key.toLowerCase();
  if (e.ctrlKey && k === 's') { e.preventDefault(); return ieSaveDoc(); }
  if (e.ctrlKey && k === 'z' && !e.shiftKey) { e.preventDefault(); return ieUndo(); }
  if (e.ctrlKey && (k === 'y' || (k === 'z' && e.shiftKey))) { e.preventDefault(); return ieRedo(); }
  if (e.ctrlKey && k === '0') { e.preventDefault(); return ieFit(); }
  if (e.ctrlKey) return;
  if (e.key === ' ') { e.preventDefault(); if (!IE.space) { IE.space = true; ieCursor(); ieRender(); } return; }
  if (IE.tool === 'crop' && e.key === 'Enter') { e.preventDefault(); return ieApplyCrop(); }
  if (IE.tool === 'crop' && e.key === 'Escape') { e.preventDefault(); return ieTool('move'); }
  if (e.key === '[' || e.key === ']') { IE_SET.size = clamp(Math.round(IE_SET.size * (e.key === ']' ? 1.2 : 1 / 1.2)) + (e.key === ']' ? 1 : 0), 1, 200); ieSaveSet(); ieSetUI(); ieRender(); return; }
  if ((e.key === 'Delete' || e.key === 'Backspace') && ieLayer() && ieLayer().type === 'text') { e.preventDefault(); $('#ieLdel').click(); return; }
  const tk = { v: 'move', p: 'pen', b: 'brush', e: 'eraser', d: 'bucket', t: 'text', k: 'cut', c: 'crop', r: 'resize' }[k]; if (tk) { e.preventDefault(); ieTool(tk); }
}, true);
addEventListener('keyup', e => { if (e.key === ' ' && IE.space) { IE.space = false; if (ieOpenNow()) { ieCursor(); ieRender(); } } }, true);
document.addEventListener('drop', async e => { // dosya bırakılırsa yeni katman olarak ekle
  if (!ieOpenNow()) return; e.preventDefault(); e.stopImmediatePropagation();
  const f = [...e.dataTransfer.files].find(x => /\.(png|jpe?g|webp|gif|bmp)$/i.test(x.name)); if (!f) return;
  try {
    const im = new Image(); im.crossOrigin = 'anonymous'; im.src = mediaURL(window.api.pathOf(f)); await im.decode(); const d = IE.doc, k = Math.min(1, d.w / im.naturalWidth, d.h / im.naturalHeight);
    ieSnap(); const L = ieNewPaint(f.name.replace(/\.[^.]+$/, '').slice(0, 24), d.w, d.h); const w = im.naturalWidth * k, h = im.naturalHeight * k;
    L.c.getContext('2d').drawImage(im, (d.w - w) / 2, (d.h - h) / 2, w, h); d.layers.splice(IE.cur + 1, 0, L); IE.cur++; ieChanged();
  } catch { ieStatus('Görsel açılamadı'); }
}, true);
// geri al yedeği: tuval kopyalanır, ayar nesneleri (metin/şekil p, renk ayarı, yeşil ekran) derin kopyalanır
function ieCloneLayer(L) { const C = Object.assign({}, L); if (L.c) C.c = cloneC(L.c); for (const k of ['p', 'adj', 'ck']) if (L[k] && typeof L[k] === 'object') C[k] = JSON.parse(JSON.stringify(L[k])); return C; }
