/* РаДар · картина в интерьере. Общая часть страницы /galereya и кабинета Ра. Размеры и перспектива: server/ra-art-core.js
   RAROOM.make(room, art, {x, y, s, drag})  узел с интерьером и картиной в верном масштабе. art: {src, w, h, frame}, x и y сдвиг от центра в см, s: взять миниатюру, drag(x, y): картину можно двигать
   RAROOM.framed(art)                       картина в своей раме без интерьера, тянется по ширине родителя
   RAROOM.url(id, s)                        адрес снимка на сервере
   Прямая стена рисуется процентами и всегда чёткая. Стена под углом рисуется через matrix3d */
(function () {
  'use strict';
  const G = RAGAL, url = (id, s) => id ? `${RA.base}/api/art/f/${id}${s ? '-s' : ''}` : '', src = (r, s) => r.file ? url(r.file, s) : `gal/rooms/${r.id}${s ? '-s' : ''}.jpg`;
  const pc = v => (v * 100).toFixed(3) + '%', el = (t, c, st) => { const e = document.createElement(t); if (c) e.className = c; if (st) e.style.cssText = st; return e; };
  function piece(art, fr) { const [, c, b] = fr, p = el('div', 'rw' + (b ? ' fr' : '')); if (b) p.style.setProperty('--fc', c); const i = new Image(); i.alt = ''; i.draggable = false; i.decoding = 'async'; i.src = art.src; if (b) i.style.cssText = `inset:auto;left:${pc(b / (art.w + 2 * b))};top:${pc(b / (art.h + 2 * b))};width:${pc(art.w / (art.w + 2 * b))};height:${pc(art.h / (art.h + 2 * b))}`; p.append(i); return p; }
  function make(room, art, o = {}) {
    const box = el('div', 'rm'), P = G.plane(room), H = G.homo(P.s, P.q), bg = new Image(), at = { x: o.x || 0, y: o.y || 0 }; box.style.aspectRatio = room.r || G.IW / G.IH; bg.className = 'bg'; bg.alt = ''; bg.draggable = false; bg.decoding = 'async'; if (o.s) bg.loading = 'lazy'; bg.src = src(room, o.s); box.append(bg); if (!art || !(art.w > 0 && art.h > 0)) return box;
    const fr = G.FRAMES[art.frame] || G.FRAMES.none, p = piece(art, fr), W = art.w + 2 * fr[2], T = art.h + 2 * fr[2]; box.append(p); let li = null;
    if (!P.own) { li = el('i', 'li'); li.style.backgroundImage = `url(gal/rooms/${room.id}-l.jpg)`; p.append(li); p.style.setProperty('--u', (room.px / G.IW * 100).toFixed(4) + 'cqw'); }
    const corner = () => [P.at[0] + at.x - W / 2, P.at[1] + at.y - T / 2];
    function draw() {
      const [cx, cy] = corner();
      if (!P.own) { const [l, t] = G.map(H, cx, cy), [r, b] = G.map(H, cx + W, cy + T), w = r - l, h = b - t; p.style.left = pc(l); p.style.top = pc(t); p.style.width = pc(w); p.style.height = pc(h); li.style.backgroundSize = `${pc(1 / w)} ${pc(1 / h)}`; li.style.backgroundPosition = `${pc(l / (1 - w))} ${pc(t / (1 - h))}`; return; }
      const bw = box.clientWidth, bh = box.clientHeight; if (!bw) return; const k = 900 / Math.max(W, T), q = [[cx, cy], [cx + W, cy], [cx + W, cy + T], [cx, cy + T]].map(c => { const v = G.map(H, ...c); return [v[0] * bw, v[1] * bh]; }), m = G.homo([W * k, T * k], q);
      p.style.cssText += `;left:0;top:0;transform-origin:0 0;width:${W * k}px;height:${T * k}px;--u:${k}px;transform:matrix3d(${[m[0], m[3], 0, m[6], m[1], m[4], 0, m[7], 0, 0, 1, 0, m[2], m[5], 0, m[8]].map(v => v.toFixed(8)).join()})`;
    }
    draw(); if (P.own) new ResizeObserver(draw).observe(box);
    if (o.drag) {
      p.classList.add('dr'); let s0 = null; const inv = G.inv(H), cm = e => { const b = box.getBoundingClientRect(); return G.map(inv, (e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); };
      p.onpointerdown = e => { e.preventDefault(); p.setPointerCapture(e.pointerId); const c = cm(e); s0 = [c[0] - at.x, c[1] - at.y]; p.classList.add('on'); };
      p.onpointermove = e => { if (!s0) return; const c = cm(e); at.x = c[0] - s0[0]; at.y = c[1] - s0[1]; if (!P.own) { const lim = (v, a, full, size) => size >= full ? 0 : Math.max(size / 2 - a, Math.min(full - size / 2 - a, v)); at.x = lim(at.x, P.at[0], P.s[0], W); at.y = lim(at.y, P.at[1], P.s[1], T); } draw(); };
      p.onpointerup = p.onpointercancel = () => { if (!s0) return; s0 = null; p.classList.remove('on'); o.drag(Math.round(at.x), Math.round(at.y)); };
    }
    return box;
  }
  function framed(art) { const fr = G.FRAMES[art.frame] || G.FRAMES.none, p = piece(art, fr), W = art.w + 2 * fr[2], T = art.h + 2 * fr[2]; p.classList.add('solo'); p.style.aspectRatio = `${W}/${T}`; p.style.setProperty('--ar', W / T); return p; }
  window.RAROOM = { make, framed, url };
})();
