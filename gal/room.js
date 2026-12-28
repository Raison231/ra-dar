/* РаДар · картина в интерьере. Общая часть страницы /galereya и кабинета Ра. Размеры и перспектива: server/ra-art-core.js
   RAROOM.make(room, art, {x, y, s, drag})  узел с интерьером и картиной в верном масштабе. art: {src, w, h, frame}, x и y сдвиг от центра в см, s: взять миниатюру, drag(x, y): картину можно двигать
   RAROOM.group(room, [art], o)             несколько картин на одной стене, у каждой свои x и y
   RAROOM.framed(art)                       картина в своей раме без интерьера, тянется по ширине родителя
   RAROOM.url(id, s)                        адрес снимка на сервере
   Прямая стена рисуется процентами и всегда чёткая. Стена под углом рисуется через matrix3d */
(function () {
  'use strict';
  const G = RAGAL, url = (id, s) => id ? `${RA.base}/api/art/f/${id}${s ? '-s' : ''}` : '', src = (r, s) => r.file ? url(r.file, s) : `gal/rooms/${r.id}${s ? '-s' : ''}.jpg`;
  const pc = v => (v * 100).toFixed(3) + '%', el = (t, c, st) => { const e = document.createElement(t); if (c) e.className = c; if (st) e.style.cssText = st; return e; };
  /* без src рисуем чистый холст: так выглядит место будущей картины */
  function piece(art, fr) { const [, c, b] = fr, p = el('div', 'rw' + (b ? ' fr' : '')); if (b) p.style.setProperty('--fc', c); const i = art.src ? new Image() : el('i', 'cv'); if (art.src) { i.alt = ''; i.draggable = false; i.decoding = 'async'; i.src = art.src; } if (b) i.style.cssText = `inset:auto;left:${pc(b / (art.w + 2 * b))};top:${pc(b / (art.h + 2 * b))};width:${pc(art.w / (art.w + 2 * b))};height:${pc(art.h / (art.h + 2 * b))}`; p.append(i); return p; }
  const make = (room, art, o = {}) => group(room, art && art.w > 0 && art.h > 0 ? [{ ...art, x: o.x || 0, y: o.y || 0 }] : [], o);
  /* несколько картин на одной стене. o.drag(x, y, i) картину отпустили, o.tap(i) по картине нажали, o.gap зазор, к которому картины притягиваются друг к другу */
  function group(room, arts, o = {}) {
    const box = el('div', 'rm'), P = G.plane(room), H = G.homo(P.s, P.q), bg = new Image(), Z = arts.map(G.outer), A = arts.map(a => ({ x: a.x || 0, y: a.y || 0 })), N = []; box.style.aspectRatio = room.r || G.IW / G.IH; bg.className = 'bg'; bg.alt = ''; bg.draggable = false; bg.decoding = 'async'; if (o.s) bg.loading = 'lazy'; bg.src = src(room, o.s); box.append(bg);
    const draw = i => {
      const at = A[i], { w: W, h: T } = Z[i], p = N[i], li = p.lastChild, cx = P.at[0] + at.x - W / 2, cy = P.at[1] + at.y - T / 2;
      if (!P.own) { const [l, t] = G.map(H, cx, cy), [r, b] = G.map(H, cx + W, cy + T), w = r - l, h = b - t; p.style.left = pc(l); p.style.top = pc(t); p.style.width = pc(w); p.style.height = pc(h); li.style.backgroundSize = `${pc(1 / w)} ${pc(1 / h)}`; li.style.backgroundPosition = `${pc(l / (1 - w))} ${pc(t / (1 - h))}`; return; }
      const bw = box.clientWidth, bh = box.clientHeight; if (!bw) return; const k = 900 / Math.max(W, T), q = [[cx, cy], [cx + W, cy], [cx + W, cy + T], [cx, cy + T]].map(c => { const v = G.map(H, ...c); return [v[0] * bw, v[1] * bh]; }), m = G.homo([W * k, T * k], q);
      p.style.cssText += `;left:0;top:0;transform-origin:0 0;width:${W * k}px;height:${T * k}px;--u:${k}px;transform:matrix3d(${[m[0], m[3], 0, m[6], m[1], m[4], 0, m[7], 0, 0, 1, 0, m[2], m[5], 0, m[8]].map(v => v.toFixed(8)).join()})`;
    };
    /* линии выравнивания: края и середины соседей, а ещё обычный зазор между рамами */
    const lines = [el('i', 'gd v'), el('i', 'gd h')], guide = (k, v) => { const L = lines[k]; if (v == null) return L.remove(); const c = k ? G.map(H, 0, P.at[1] + v)[1] : G.map(H, P.at[0] + v, 0)[0]; L.style[k ? 'top' : 'left'] = pc(c); box.append(L); };
    function snap(i, tol) {
      const z = Z[i], g = o.gap || 0, one = (k, s) => { const my = A[i][k], C = [[0, 0]]; A.forEach((b, j) => { if (j === i) return; const d = (Z[j][s] - z[s]) / 2, f = (Z[j][s] + z[s]) / 2 + g; C.push([b[k], b[k]], [b[k] - d, b[k] - Z[j][s] / 2], [b[k] + d, b[k] + Z[j][s] / 2], [b[k] - f, null], [b[k] + f, null]); }); return C.map(c => [Math.abs(c[0] - my), c]).filter(c => c[0] < tol).sort((a, b) => a[0] - b[0])[0]; };
      [['x', 'w'], ['y', 'h']].forEach(([k, s], n) => { const h = one(k, s); if (h) A[i][k] = h[1][0]; if (!P.own) guide(n, h && h[1][1] != null ? h[1][1] : null); });
    }
    arts.forEach((art, i) => {
      const fr = G.FRAMES[art.frame] || G.FRAMES.none, p = piece(art, fr); N.push(p); box.append(p); p.dataset.i = i;
      if (!P.own) { const li = el('i', 'li'); li.style.backgroundImage = `url(gal/rooms/${room.id}-l.jpg)`; p.append(li); p.style.setProperty('--u', (room.px / G.IW * 100).toFixed(4) + 'cqw'); }
      draw(i); if (o.tap && !o.drag) { p.classList.add('tp'); p.onclick = e => { e.stopPropagation(); o.tap(i); }; } if (!o.drag) return;
      p.classList.add('dr'); let s0 = null, mv = 0; const inv = G.inv(H), cm = e => { const b = box.getBoundingClientRect(); return G.map(inv, (e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); }, at = A[i], { w: W, h: T } = Z[i];
      p.onpointerdown = e => { e.preventDefault(); p.setPointerCapture(e.pointerId); const c = cm(e); s0 = [c[0] - at.x, c[1] - at.y, e.clientX, e.clientY]; mv = 0; p.classList.add('on'); };
      p.onpointermove = e => { if (!s0) return; if (!mv && Math.hypot(e.clientX - s0[2], e.clientY - s0[3]) < 4) return; mv = 1; const c = cm(e); at.x = c[0] - s0[0]; at.y = c[1] - s0[1]; if (arts.length > 1) snap(i, P.s[0] * 7 / Math.max(200, box.clientWidth * (P.q[1][0] - P.q[0][0]))); if (!P.own) { const lim = (v, a, full, size) => size >= full ? 0 : Math.max(size / 2 - a, Math.min(full - size / 2 - a, v)); at.x = lim(at.x, P.at[0], P.s[0], W); at.y = lim(at.y, P.at[1], P.s[1], T); } draw(i); };
      p.onpointerup = p.onpointercancel = () => { if (!s0) return; s0 = null; p.classList.remove('on'); lines.forEach(l => l.remove()); if (!mv) { if (o.tap) o.tap(i); return; } const r = v => arts.length > 1 ? Math.round(v * 10) / 10 : Math.round(v); o.drag(r(at.x), r(at.y), i); };
    });
    if (P.own && arts.length) new ResizeObserver(() => arts.forEach((_, i) => draw(i))).observe(box);
    return box;
  }
  function framed(art) { const fr = G.FRAMES[art.frame] || G.FRAMES.none, p = piece(art, fr), W = art.w + 2 * fr[2], T = art.h + 2 * fr[2]; p.classList.add('solo'); p.style.aspectRatio = `${W}/${T}`; p.style.setProperty('--ar', W / T); return p; }
  window.RAROOM = { make, group, framed, url };
})();
