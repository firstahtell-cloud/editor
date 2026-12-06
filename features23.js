// features23.js — Katmanlar paneli: yumuşak sürükle-bırak (satır kalkar, diğerleri kayarak yer açar) ve sıra değişince animasyon (FLIP).
'use strict';
let lyNoFlip = false, lyPend = false, lyAnimUntil = 0, lyAnimT = 0;
{ const _rl = renderLayers; renderLayers = function () {
  const L = $('#lyList'); if (lyDragging) { lyPend = true; return; } lyPend = false;
  if (performance.now() < lyAnimUntil) { clearTimeout(lyAnimT); lyAnimT = setTimeout(() => { lyNoFlip = true; renderLayers(); }, lyAnimUntil - performance.now() + 10); return; } // animasyon bitene kadar yeniden çizme
  if (!layersOn || !L || lyNoFlip) { lyNoFlip = false; return _rl.apply(this, arguments); }
  const old = new Map(); L.querySelectorAll('.ly').forEach(r => old.set(r.dataset.id, r.getBoundingClientRect().top));
  const res = _rl.apply(this, arguments); if (!old.size) return res;
  const moved = [];
  L.querySelectorAll('.ly').forEach(r => { const o = old.get(r.dataset.id); if (o == null) { r.classList.add('lyIn'); return; } const d = o - r.getBoundingClientRect().top; if (Math.abs(d) > 1) { r.style.transition = 'none'; r.style.transform = `translateY(${d}px)`; moved.push(r); } });
  if (moved.length) { lyAnimUntil = performance.now() + 280; L.offsetHeight; requestAnimationFrame(() => moved.forEach(r => { r.style.transition = ''; r.classList.add('lyAnim'); r.style.transform = ''; setTimeout(() => r.classList.remove('lyAnim'), 300); })); }
  return res;
}; }

(() => {
  const L = $('#lyList'); if (!L) return;
  L.onmousedown = e => {
    const row0 = e.target.closest('.ly'); if (!row0 || e.target.closest('.lye') || e.button !== 0) return;
    e.preventDefault(); const id = row0.dataset.id, c = findClip(id)?.clip; if (!c) return;
    sel = id; L.querySelectorAll('.ly.sel').forEach(x => x.classList.remove('sel')); row0.classList.add('sel'); refreshInsp();
    if (!active(c, time)) setTime(c.start); else draw();
    const y0 = e.clientY, st0 = L.scrollTop; let rows, row, i0, step, drag = false, to = 0, scr = 0;
    const move = ev => {
      const dy = ev.clientY - y0 + (L.scrollTop - st0);
      if (!drag) { if (Math.abs(dy) < 4) return; rows = [...L.querySelectorAll('.ly')]; row = rows.find(r => r.dataset.id === id); if (!row) return; i0 = to = rows.indexOf(row); step = rows.length > 1 ? rows[1].getBoundingClientRect().top - rows[0].getBoundingClientRect().top : row.offsetHeight + 4; drag = true; lyDragging = true; row.classList.add('lyLift'); document.body.classList.add('lyGrab'); rows.forEach(r => r !== row && r.classList.add('lyShift')); }
      const lo = -i0 * step - step * 0.4, hi = (rows.length - 1 - i0) * step + step * 0.4, d = clamp(dy, lo, hi);
      row.style.transform = `translateY(${d}px) scale(1.02)`;
      to = clamp(Math.round(i0 + d / step), 0, rows.length - 1);
      rows.forEach((r, k) => { if (r === row) return; const s = k > i0 && k <= to ? -step : k < i0 && k >= to ? step : 0; r.style.transform = s ? `translateY(${s}px)` : ''; });
      const lr = L.getBoundingClientRect(); clearInterval(scr);
      if (ev.clientY < lr.top + 24 || ev.clientY > lr.bottom - 24) { const v = ev.clientY < lr.top + 24 ? -8 : 8; scr = setInterval(() => { const b = L.scrollTop; L.scrollTop += v; if (L.scrollTop !== b) move(ev); else clearInterval(scr); }, 16); }
    };
    dragWin(move, () => {
      clearInterval(scr); document.body.classList.remove('lyGrab');
      if (!drag) { lyDragging = false; renderTL(); if (lyPend) renderLayers(); return; }
      row.classList.remove('lyLift'); row.classList.add('lyDrop'); row.style.transform = `translateY(${(to - i0) * step}px)`;
      setTimeout(() => {
        lyDragging = false;
        if (to !== i0) {
          const tgt = rows[to].dataset.id, ids = visualOrder().map(x => x.id).filter(x => x !== id); let i = ids.indexOf(tgt); if (to > i0) i++;
          ids.splice(i, 0, id); commit(); proj.layers = ids; lyNoFlip = true; refreshAll(); status('Katman sırası değişti'); setTimeout(() => status(''), 1500);
        } else { rows.forEach(r => { r.classList.remove('lyShift', 'lyDrop'); r.style.transform = ''; }); if (lyPend) { lyNoFlip = true; renderLayers(); } }
      }, 170);
    });
  };
})();
