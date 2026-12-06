// features16.js — Görsel düzenleyici: dolap paneli (görsel / videodan kare / projeden kare), Shift+A ekle menüsü,
// manyetik kement (kenara yapışan seçim) ve kırmızı seçim görünümü.
'use strict';

// ===================== Görsel ekleme =====================
async function ieAddImagePath(path, name, at) {
  const d = IE.doc; if (!d) return;
  try {
    const im = new Image(); im.crossOrigin = 'anonymous'; im.src = mediaURL(path); await im.decode();
    const k = Math.min(1, d.w / im.naturalWidth, d.h / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k;
    ieSnap(); ieCommitStroke && ieCommitStroke();
    const L = ieNewPaint(String(name || '').slice(0, 40) || T('Görsel'), d.w, d.h), cx = at ? at.x : d.w / 2, cy = at ? at.y : d.h / 2;
    const g = L.c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(im, Math.round(cx - w / 2), Math.round(cy - h / 2), w, h);
    d.layers.splice(IE.cur + 1, 0, L); IE.cur++; ieTool('move'); ieChanged(); ieStatus(T('Katman eklendi') + ': ' + L.name);
  } catch { ieStatus(T('Görsel açılamadı')); }
}
function ieUseMedia(m, at) {
  if (!m) return;
  if (m.kind === 'video') return pickVideoFrame((p, n) => ieAddImagePath(p, n, at), m);
  if (m.kind === 'image') return ieAddImagePath(m.path, m.alias || m.name, at);
}
async function ieAddFromFile() { const ps = await window.api.pickMedia('image'); for (const p of ps || []) await ieAddImagePath(p, p.split(/[\\/]/).pop().replace(/\.[^.]+$/, '')); }

// ===================== Dolap paneli =====================
let ieLibQ = '';
const ieLibOn = () => { try { return localStorage.getItem('ieLibOff') !== '1'; } catch { return true; } };
function ieLibRender() {
  const P = document.querySelector('#imgEd .ieLibL'); if (!P) return;
  const q = ieLibQ.toLocaleLowerCase('tr'), items = library.filter(m => (m.kind === 'image' || m.kind === 'video') && (!q || (m.alias || m.name).toLocaleLowerCase('tr').includes(q) || String(m.group || '').toLocaleLowerCase('tr').includes(q)));
  P.innerHTML = items.length ? '' : `<div class="ieLibE">${esc(T(library.length ? 'Sonuç yok' : 'Dolap boş. + ile dosya ekle.'))}</div>`;
  const groups = [...new Set(items.map(m => m.group).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'tr'));
  const sec = (title, list) => {
    if (!list.length) return; if (title !== null) { const h = document.createElement('div'); h.className = 'ieLibG'; h.textContent = title; h.dataset.noi18n = ''; P.appendChild(h); }
    const G = document.createElement('div'); G.className = 'ieLibGrid';
    for (const m of list) {
      const d = document.createElement('div'); d.className = 'ieLi'; d.draggable = true; d.title = (m.alias || m.name) + '\n' + m.path;
      d.innerHTML = `${m.thumb ? `<img src="${m.thumb}">` : '<div class="ieLiNo"></div>'}${m.kind === 'video' ? `<i class="ieLiV">${icon('play', 11)}</i>` : ''}<span data-noi18n></span>`;
      d.querySelector('span').textContent = m.alias || m.name;
      d.onclick = () => ieUseMedia(m);
      d.ondragstart = e => { e.dataTransfer.setData('text/ie-media', m.id); e.dataTransfer.effectAllowed = 'copy'; };
      d.oncontextmenu = e => { e.preventDefault(); ctxMenu(e.clientX, e.clientY, m.alias || m.name, m.kind === 'video'
        ? [{ icon: '🎞', label: 'Videodan kare seç…', act: () => ieUseMedia(m) }]
        : [{ icon: '＋', label: 'Katman olarak ekle', act: () => ieUseMedia(m) }]); };
      G.appendChild(d);
    }
    P.appendChild(G);
  };
  for (const g of groups) sec(g, items.filter(m => m.group === g));
  sec(groups.length ? T('Grupsuz') : null, items.filter(m => !m.group));
}
{ const _rl = renderLib; renderLib = function () { const r = _rl.apply(this, arguments); if (ieOpenNow()) ieLibRender(); return r; }; }
function ieLibToggle(on = !document.querySelector('#imgEd .ieMain').classList.contains('libOff')) {
  const M = document.querySelector('#imgEd .ieMain'); M.classList.toggle('libOff', !on); document.querySelector('#ieLibT')?.classList.toggle('on', on);
  try { localStorage.setItem('ieLibOff', on ? '0' : '1'); } catch { } ieResize();
}
{ const _b = ieBuild; ieBuild = function () {
  const first = !IE.built; const r = _b.apply(this, arguments); if (!first) return r;
  const D = $('#imgEd'), M = D.querySelector('.ieMain');
  const A = document.createElement('aside'); A.className = 'ieLib';
  A.innerHTML = `<div class="ieLibH"><b>Dolap</b><button id="ieLibAdd" data-tip="Dolaba dosya ekle">${icon('plus', 15)}</button></div>
    <div class="ieLibS"><input id="ieLibQ" placeholder="Dolapta ara…" spellcheck="false"></div><div class="ieLibL"></div>
    <div class="ieLibF">Tıkla ya da tuvale sürükle: katman olarak ekle. Video: kare seç. Shift+A: ekle menüsü.</div><div class="ieSplitL" title="Sürükle: paneli genişlet"></div>`;
  M.insertBefore(A, D.querySelector('.ieWork'));
  const t = document.createElement('button'); t.id = 'ieLibT'; t.dataset.tip = T('Dolap'); t.innerHTML = icon('image', 18); t.className = 'icb' + (ieLibOn() ? ' on' : '');
  D.querySelector('#ieHome').after(t); t.onclick = () => ieLibToggle();
  if (!ieLibOn()) M.classList.add('libOff');
  A.querySelector('#ieLibAdd').onclick = async () => { const ps = await window.api.pickMedia(); if (ps && ps.length) await importPaths(ps); ieLibRender(); };
  const q = A.querySelector('#ieLibQ'); q.oninput = () => { ieLibQ = q.value.trim(); ieLibRender(); }; q.onkeydown = e => { if (e.key === 'Escape') { q.value = ''; ieLibQ = ''; ieLibRender(); q.blur(); } };
  try { const v = JSON.parse(localStorage.getItem('iePanels') || '{}'); if (v.lw) M.style.setProperty('--ieLibW', v.lw + 'px'); } catch { }
  const sp = A.querySelector('.ieSplitL');
  sp.addEventListener('pointerdown', e => { e.preventDefault(); sp.setPointerCapture(e.pointerId); sp.classList.add('on'); const x0 = A.getBoundingClientRect().left;
    const mv = ev => { M.style.setProperty('--ieLibW', clamp(ev.clientX - x0, 150, 480) + 'px'); ieResize(); };
    const up = () => { sp.removeEventListener('pointermove', mv); sp.removeEventListener('pointerup', up); sp.classList.remove('on'); try { const v = JSON.parse(localStorage.getItem('iePanels') || '{}'); v.lw = A.getBoundingClientRect().width; localStorage.setItem('iePanels', JSON.stringify(v)); } catch { } };
    sp.addEventListener('pointermove', mv); sp.addEventListener('pointerup', up); });
  sp.ondblclick = () => { M.style.removeProperty('--ieLibW'); ieResize(); };
  // sürükle-bırak: dolaptan tuvale
  const cv = D.querySelector('#ieCv');
  cv.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('text/ie-media')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
  // manyetik kement: düğmeye basmadan fareyi izle
  cv.addEventListener('pointermove', e => { if (IE.tool === 'cut' && SEL.mode === 'magnet' && MG.on) { MG.target = iePt(e); if (!MG.raf) MG.raf = requestAnimationFrame(mgUpdate); } });
  cv.addEventListener('dblclick', e => { if (IE.tool === 'cut' && SEL.mode === 'magnet' && MG.on) { e.preventDefault(); mgClose(e.altKey); } });
  return r;
}; }
addEventListener('drop', e => {
  if (!ieOpenNow() || !e.dataTransfer.types.includes('text/ie-media')) return;
  e.preventDefault(); e.stopImmediatePropagation();
  const m = library.find(x => x.id === e.dataTransfer.getData('text/ie-media')); if (!m) return;
  const onCv = e.target && e.target.id === 'ieCv'; ieUseMedia(m, onCv ? iePt(e) : null);
}, true);
{ const _o = ieOpen; ieOpen = function () { const r = _o.apply(this, arguments); ieLibRender(); return r; }; }

// ===================== Shift+A: ekle menüsü =====================
function ieMenuItems() {
  const imgs = library.filter(m => m.kind === 'image'), vids = library.filter(m => m.kind === 'video');
  return [
    { icon: '🖼', label: 'Görsel (dosyadan)…', act: ieAddFromFile },
    { icon: '▤', label: 'Dolaptan görsel', sub: imgs.length ? imgs.map(m => ({ icon: '▨', label: m.alias || m.name, act: () => ieUseMedia(m) })) : [{ label: '(dolap boş)', disabled: 1 }] },
    { icon: '🎞', label: 'Videodan kare…', act: () => pickVideoFrame((p, n) => ieAddImagePath(p, n)) },
    { icon: '🎬', label: 'Projeden kare (düzenlenmiş video)…', act: () => pickProjectFrame((p, n) => ieAddImagePath(p, n)) },
    { sep: 1 },
    { icon: 'T', label: 'Metin', act: () => { ieTool('text'); ieStatus(T('Tuvale tıkla: yeni metin. Metne tıkla: seç ve düzenle.')); } },
    { icon: '＋', label: 'Yeni katman', act: () => $('#ieLadd').click() }
  ];
}
{ const _mi = menuItems; menuItems = function () { return ieOpenNow() ? ieMenuItems() : _mi.apply(this, arguments); }; }

// ===================== Manyetik kement =====================
const MG = { on: false, pts: [], anchors: [], live: [], target: null, raf: 0, G: null };
function mgGrad() { // kenar haritası (Sobel), büyük görsellerde küçültülmüş
  const d = IE.doc, k = Math.min(1, 1400 / Math.max(d.w, d.h)), c = ieComposite(k, '#ffffff'), w = c.width, h = c.height, a = c.getContext('2d').getImageData(0, 0, w, h).data;
  const Lm = new Float32Array(w * h); for (let i = 0, j = 0; i < Lm.length; i++, j += 4) Lm[i] = 0.299 * a[j] + 0.587 * a[j + 1] + 0.114 * a[j + 2];
  const G = new Float32Array(w * h); let mx = 1;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, gx = Lm[i - w + 1] + 2 * Lm[i + 1] + Lm[i + w + 1] - Lm[i - w - 1] - 2 * Lm[i - 1] - Lm[i + w - 1], gy = Lm[i + w - 1] + 2 * Lm[i + w] + Lm[i + w + 1] - Lm[i - w - 1] - 2 * Lm[i - w] - Lm[i - w + 1];
    const v = Math.sqrt(gx * gx + gy * gy); G[i] = v; if (v > mx) mx = v;
  }
  const cost = new Float32Array(w * h), ref = mx * 0.6; for (let i = 0; i < G.length; i++) cost[i] = 0.04 + 0.96 * (1 - Math.min(1, G[i] / ref));
  MG.G = { k, w, h, G, cost, ver: d.layers.length + ':' + d.w + 'x' + d.h };
}
function mgSnap(p) { // yakındaki en güçlü kenara yapış
  const M = MG.G, x0 = Math.round(p.x * M.k), y0 = Math.round(p.y * M.k), r = clamp(Math.round(9 * M.k / IE.zoom), 2, 24); // ekranda ~9 px
  let bx = x0, by = y0, bv = -1;
  for (let y = Math.max(1, y0 - r); y <= Math.min(M.h - 2, y0 + r); y++) for (let x = Math.max(1, x0 - r); x <= Math.min(M.w - 2, x0 + r); x++) { if ((x - x0) ** 2 + (y - y0) ** 2 > r * r) continue; const v = M.G[y * M.w + x] - 0.6 * Math.hypot(x - x0, y - y0); if (v > bv) { bv = v; bx = x; by = y; } }
  return [clamp(bx, 0, M.w - 1), clamp(by, 0, M.h - 1)];
}
function mgRoute(a, b) { // iki nokta arası kenarı izleyen en ucuz yol (Dijkstra, sınırlı alanda)
  const M = MG.G, pad = 14, x0 = Math.max(0, Math.min(a[0], b[0]) - pad), y0 = Math.max(0, Math.min(a[1], b[1]) - pad), x1 = Math.min(M.w - 1, Math.max(a[0], b[0]) + pad), y1 = Math.min(M.h - 1, Math.max(a[1], b[1]) + pad);
  const W = x1 - x0 + 1, H = y1 - y0 + 1, N = W * H, dist = new Float32Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N);
  const idx = (x, y) => (y - y0) * W + (x - x0), s = idx(a[0], a[1]), t = idx(b[0], b[1]);
  const hp = [], push = (n, dv) => { hp.push([dv, n]); let i = hp.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (hp[p][0] <= hp[i][0]) break; [hp[p], hp[i]] = [hp[i], hp[p]]; i = p; } };
  const pop = () => { const top = hp[0], last = hp.pop(); if (hp.length) { hp[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < hp.length && hp[l][0] < hp[m][0]) m = l; if (r < hp.length && hp[r][0] < hp[m][0]) m = r; if (m === i) break; [hp[m], hp[i]] = [hp[i], hp[m]]; i = m; } } return top; };
  dist[s] = 0; push(s, 0);
  while (hp.length) {
    const [dv, n] = pop(); if (done[n]) continue; done[n] = 1; if (n === t) break;
    const x = n % W + x0, y = (n / W | 0) + y0;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue; const nx = x + dx, ny = y + dy; if (nx < x0 || ny < y0 || nx > x1 || ny > y1) continue;
      const m = idx(nx, ny); if (done[m]) continue; const nd = dv + M.cost[ny * M.w + nx] * (dx && dy ? 1.414 : 1);
      if (nd < dist[m]) { dist[m] = nd; prev[m] = n; push(m, nd); }
    }
  }
  const out = []; for (let n = t; n >= 0; n = prev[n]) { out.push([n % W + x0, (n / W | 0) + y0]); if (n === s) break; }
  return out.reverse();
}
const mgDoc = q => ({ x: (q[0] + 0.5) / MG.G.k, y: (q[1] + 0.5) / MG.G.k });
function mgStart(p) {
  if (!MG.G || MG.G.ver !== IE.doc.layers.length + ':' + IE.doc.w + 'x' + IE.doc.h || MG.stale) { mgGrad(); MG.stale = false; }
  const a = mgSnap(p); MG.on = true; MG.pts = [a]; MG.anchors = [0]; MG.live = []; MG.target = p; ieRender();
}
function mgUpdate() {
  MG.raf = 0; if (!MG.on || !MG.target) return;
  const a = MG.pts[MG.pts.length - 1], b = mgSnap(MG.target);
  let path = mgRoute(a, b);
  // uzaklaşınca otomatik çapa: yolun önünü sabitle
  const lim = 44; if (path.length > lim * 1.6) { const fix = path.slice(1, lim); MG.pts.push(...fix); MG.anchors.push(MG.pts.length - 1); path = mgRoute(MG.pts[MG.pts.length - 1], b); }
  MG.live = path.slice(1); ieRender();
}
function mgClick(p, alt) {
  const z = IE.zoom, s = mgDoc(MG.pts[0]);
  if (MG.pts.length > 4 && Math.hypot((p.x - s.x) * z, (p.y - s.y) * z) < 10) return mgClose(alt);
  MG.target = p; mgUpdate(); MG.pts.push(...MG.live); MG.anchors.push(MG.pts.length - 1); MG.live = []; ieRender();
}
function mgClose(alt) {
  if (!MG.on) return; MG.pts.push(...MG.live);
  const back = mgRoute(MG.pts[MG.pts.length - 1], MG.pts[0]); const all = MG.pts.concat(back.slice(1)).map(mgDoc);
  MG.on = false; MG.pts = []; MG.live = []; MG.anchors = [];
  if (all.length > 3) { const op = alt ? (SEL.op === 'sub' ? 'add' : 'sub') : SEL.op; ieSelApply(g => { g.beginPath(); all.forEach((q, i) => i ? g.lineTo(q.x, q.y) : g.moveTo(q.x, q.y)); g.closePath(); g.fill(); }, op); }
  ieSetUI(); ieRender();
}
function mgUndoAnchor() { if (!MG.on) return; if (MG.anchors.length <= 1) { MG.on = false; MG.pts = []; MG.live = []; ieRender(); return; } MG.anchors.pop(); MG.pts.length = MG.anchors[MG.anchors.length - 1] + 1; mgUpdate(); }
function mgCancel() { MG.on = false; MG.pts = []; MG.live = []; MG.anchors = []; ieRender(); }
{ const _cd = ieCutDown; ieCutDown = function (e, p, up) {
  if (SEL.mode !== 'magnet') { if (MG.on) mgCancel(); return _cd.apply(this, arguments); }
  if (!MG.on) mgStart(p); else mgClick(p, e.altKey);
}; }
CUT_MODES.splice(2, 0, ['magnet', 'Manyetik kement', 'magnet']);
CUT_HINT.magnet = 'Kenarda bir kez tıkla, sonra fareyi kenar boyunca gezdir: çizgi kendiliğinden kenara yapışır. Tıklayarak çapa koy. Başlangıca tıkla, çift tıkla ya da Enter: kapat. Backspace: son çapayı geri al.';
{ const _k = ieKeyHook; ieKeyHook = function (e) {
  if (e.shiftKey && !e.ctrlKey && e.key.toLowerCase() === 'a') { e.preventDefault(); const r = $('#ieCv').getBoundingClientRect(), m = IE.mouse; openAddMenu(m ? r.left + m.sx : r.left + r.width / 2, m ? r.top + m.sy : r.top + r.height / 2); return true; }
  if (IE.tool === 'cut' && SEL.mode === 'magnet' && MG.on) {
    if (e.key === 'Enter') { e.preventDefault(); mgClose(false); return true; }
    if (e.key === 'Backspace' || e.key === 'Delete') { e.preventDefault(); mgUndoAnchor(); return true; }
    if (e.key === 'Escape') { e.preventDefault(); mgCancel(); return true; }
  }
  return _k.apply(this, arguments);
}; }
{ const _t = ieTool; ieTool = function () { if (MG.on) mgCancel(); return _t.apply(this, arguments); }; }
{ const _ch = ieChanged; ieChanged = function () { MG.stale = true; return _ch.apply(this, arguments); }; }

// ===================== Seçim görünümü: kırmızı / karartma =====================
SEL.view = (() => { try { return localStorage.getItem('ieSelView') || 'redSel'; } catch { return 'redSel'; } })();
ieSelDim = function () {
  const key = SEL.ver + '|' + SEL.feather + '|' + SEL.shift + '|' + SEL.view; if (SEL.dim && SEL.dimKey === key) return SEL.dim;
  const d = IE.doc, c = mkC(d.w, d.h), g = c.getContext('2d'), m = ieMaskProcess(ieSelMask());
  if (SEL.view === 'redSel') { g.drawImage(m, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgba(255,40,60,.5)'; g.fillRect(0, 0, d.w, d.h); }
  else { g.fillStyle = SEL.view === 'redOut' ? 'rgba(255,40,60,.45)' : 'rgba(8,8,12,.5)'; g.fillRect(0, 0, d.w, d.h); g.globalCompositeOperation = 'destination-out'; g.drawImage(m, 0, 0); }
  SEL.dim = c; SEL.dimKey = key; return c;
};
{ const _ds = ieDrawSel; ieDrawSel = function (g) {
  _ds.apply(this, arguments);
  if (!IE.doc || IE.tool !== 'cut' || !MG.on || !MG.G) return;
  const z = IE.zoom, X = q => IE.ox + mgDoc(q).x * z, Y = q => IE.oy + mgDoc(q).y * z;
  g.save(); g.lineWidth = 2; g.lineJoin = 'round';
  const line = (arr, col) => { if (arr.length < 2) return; g.strokeStyle = col; g.beginPath(); arr.forEach((q, i) => i ? g.lineTo(X(q), Y(q)) : g.moveTo(X(q), Y(q))); g.stroke(); };
  line(MG.pts, '#00e0ff'); line([MG.pts[MG.pts.length - 1], ...MG.live], 'rgba(255,255,255,.9)');
  g.fillStyle = '#fff'; g.strokeStyle = '#003a55'; g.lineWidth = 1;
  for (const i of MG.anchors) { const q = MG.pts[i]; if (!q) continue; g.fillRect(X(q) - 3.5, Y(q) - 3.5, 7, 7); g.strokeRect(X(q) - 3.5, Y(q) - 3.5, 7, 7); }
  const s = MG.pts[0]; if (s && MG.pts.length > 4) { g.strokeStyle = '#00e0ff'; g.beginPath(); g.arc(X(s), Y(s), 7, 0, Math.PI * 2); g.stroke(); }
  g.restore();
}; }
{ const _su = ieSetUI; ieSetUI = function () {
  const r = _su.apply(this, arguments); if (IE.tool !== 'cut') return r;
  const S = document.querySelector('#imgEd .ieSet'), op = S && S.querySelector('.cutOp'); if (!op) return r;
  const row = document.createElement('div'); row.className = 'row';
  row.innerHTML = `<label>Görünüm</label><div class="niBg cutView">${[['redSel', 'Seçili kırmızı'], ['redOut', 'Dışı kırmızı'], ['dim', 'Dışı karart']].map(([k, n]) => `<button data-v="${k}" class="${SEL.view === k ? 'on' : ''}">${n}</button>`).join('')}</div><span></span>`;
  op.closest('.row').after(row);
  row.querySelectorAll('button').forEach(b => b.onclick = () => { SEL.view = b.dataset.v; try { localStorage.setItem('ieSelView', SEL.view); } catch { } SEL.dim = null; ieSetUI(); ieRender(); });
  return r;
}; }
