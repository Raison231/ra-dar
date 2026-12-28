/* РаДар · рамка по фото для кабинета Ра: четыре угла, лупа, выравнивание перспективы. Всё считается в браузере
   RACROP.load(file|blob, max)      фото → canvas с верным поворотом, длинная сторона не больше max
   RACROP.ask(canvas, {q, title, text, ok, extra})  экран с углами → {q, canvas} или null
   RACROP.warp(canvas, q, w, h)     вырезать четырёхугольник и распрямить в прямоугольник w×h
   RACROP.ratio(canvas, q)          пропорция сторон четырёхугольника на снимке
   RACROP.blob(canvas)              jpeg, который пройдёт на сервер (меньше 1,8 МБ) */
(function () {
  'use strict';
  const G = RAGAL, mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
  async function load(f, max = 2400) {
    const u = URL.createObjectURL(f), i = new Image(); try { i.src = u; await i.decode(); } catch (e) { throw new Error('Это фото не открывается. Попробуй JPEG или PNG'); } finally { setTimeout(() => URL.revokeObjectURL(u), 1000); }
    const k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = mk(i.naturalWidth * k, i.naturalHeight * k), x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(i, 0, 0, c.width, c.height); return c;
  }
  const fit = (c, max) => { const k = Math.min(1, max / Math.max(c.width, c.height)); if (k === 1) return c; const o = mk(c.width * k, c.height * k), x = o.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, o.width, o.height); return o; };
  const turn = c => { const o = mk(c.height, c.width), x = o.getContext('2d'); x.translate(o.width, 0); x.rotate(Math.PI / 2); x.drawImage(c, 0, 0); return o; };
  const dist = (a, b, c) => Math.hypot((a[0] - b[0]) * c.width, (a[1] - b[1]) * c.height), ratio = (c, q) => (dist(q[0], q[1], c) + dist(q[3], q[2], c)) / (dist(q[0], q[3], c) + dist(q[1], q[2], c));
  function warp(c, q, w, h) {
    w = Math.round(w); h = Math.round(h); const o = mk(w, h), S = c.getContext('2d').getImageData(0, 0, c.width, c.height), D = o.getContext('2d').createImageData(w, h), s = S.data, d = D.data, sw = c.width, sh = c.height, m = G.homo([w, h], q.map(p => [p[0] * sw, p[1] * sh]));
    for (let y = 0, k = 0; y < h; y++) for (let x = 0; x < w; x++, k += 4) {
      const X = x + .5, Y = y + .5, z = m[6] * X + m[7] * Y + 1, u = Math.max(0, Math.min(sw - 1.001, (m[0] * X + m[1] * Y + m[2]) / z - .5)), v = Math.max(0, Math.min(sh - 1.001, (m[3] * X + m[4] * Y + m[5]) / z - .5)), i = u | 0, j = v | 0, a = u - i, b = v - j, p = (j * sw + i) * 4, r = p + sw * 4;
      for (let n = 0; n < 3; n++) d[k + n] = (s[p + n] * (1 - a) + s[p + 4 + n] * a) * (1 - b) + (s[r + n] * (1 - a) + s[r + 4 + n] * a) * b; d[k + 3] = 255;
    }
    o.getContext('2d').putImageData(D, 0, 0); return o;
  }
  const blob = async (c, max = 1.8e6) => { for (let q = .9, k = c; ; q -= .08) { if (q < .55) { k = fit(k, Math.max(k.width, k.height) * .8); q = .82; } const b = await new Promise(r => k.toBlob(r, 'image/jpeg', q)); if (!b) throw new Error('Телефону не хватило памяти на это фото. Попробуй снимок поменьше'); if (b.size < max) return b; } };
  /* средний цвет картины: им подкрашивается стена в галерее */
  const tone = c => { const o = mk(12, 12), x = o.getContext('2d'); x.drawImage(c, 0, 0, 12, 12); const d = x.getImageData(0, 0, 12, 12).data, a = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let n = 0; n < 3; n++) a[n] += d[i + n]; return '#' + a.map(v => Math.round(v / 144).toString(16).padStart(2, '0')).join(''); };

  function ask(c, o = {}) {
    return new Promise(res => {
      const d = document.createElement('div'); let q = (o.q || [[.1, .1], [.9, .1], [.9, .9], [.1, .9]]).map(p => [...p]), cur = -1, box, prev = 0; d.className = 'cr'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-label', o.title || 'Рамка');
      d.innerHTML = `<div class="crh"><div><b>${o.title || 'Обведи картину'}</b><span>${o.text || 'Поставь четыре точки на углы картины. Если снято под углом, она выпрямится сама.'}</span></div><button class="ib" data-no aria-label="Закрыть">✕</button></div><div class="crs"><div class="crb"></div><canvas class="lp" width="260" height="260"></canvas></div><div class="crf"><div class="crp">${o.plain ? '' : '<canvas></canvas><small>Так будет в галерее</small>'}</div><div class="cra"><button class="btn sm" data-tn>Повернуть</button><button class="btn sm" data-al>Всё фото</button><button class="btn pri" data-ok>${o.ok || 'Готово'}</button></div></div>`; document.body.append(d);
      const S = d.querySelector('.crs'), B = d.querySelector('.crb'), LP = d.querySelector('.lp'), PV = d.querySelector('.crp canvas'), done = v => { removeEventListener('resize', lay); d.remove(); res(v); };
      const mini = () => { if (!PV) return; cancelAnimationFrame(prev); prev = requestAnimationFrame(() => { if (!G.okQuad(q)) return; const r = ratio(c, q), s = d._s || (d._s = fit(c, 420)), w = r > 1 ? 130 : 130 * r, m = warp(s, q, w, w / r); PV.width = m.width; PV.height = m.height; PV.getContext('2d').drawImage(m, 0, 0); }); };
      const draw = () => { const ok = G.okQuad(q), P = q.map(p => `${p[0] * 100},${p[1] * 100}`).join(' '); B.querySelector('.hole').setAttribute('d', `M0 0H100V100H0Z M${P.split(' ').join('L')}Z`); const l = B.querySelector('polygon'); l.setAttribute('points', P); l.style.stroke = ok ? '#FFB21A' : '#FF6A55'; B.querySelectorAll('.pt').forEach((e, i) => { e.style.left = q[i][0] * 100 + '%'; e.style.top = q[i][1] * 100 + '%'; }); d.querySelector('[data-ok]').disabled = !ok; mini(); };
      const loupe = () => { if (cur < 0) return LP.classList.remove('on'); const x = LP.getContext('2d'), k = Math.max(1, box.width / 900) * 2.4, sx = q[cur][0] * c.width, sy = q[cur][1] * c.height, r = 130 / k * (c.width / box.width); LP.classList.add('on'); LP.classList.toggle('rt', q[cur][0] < .5); x.fillStyle = '#111'; x.fillRect(0, 0, 260, 260); x.drawImage(c, sx - r, sy - r, r * 2, r * 2, 0, 0, 260, 260); x.strokeStyle = '#FFB21A'; x.lineWidth = 2.5; x.beginPath(); for (const n of [(cur + 1) % 4, (cur + 3) % 4]) { const dx = (q[n][0] - q[cur][0]) * c.width, dy = (q[n][1] - q[cur][1]) * c.height; x.moveTo(130, 130); x.lineTo(130 + dx * 130 / r, 130 + dy * 130 / r); } x.stroke(); };
      function lay() { const b = S.getBoundingClientRect(), k = Math.min((b.width - 44) / c.width, (b.height - 44) / c.height); box = { width: c.width * k, height: c.height * k }; B.style.width = box.width + 'px'; B.style.height = box.height + 'px'; }
      function paint() { B.innerHTML = '<svg viewBox="0 0 100 100" preserveAspectRatio="none"><path class="hole" fill-rule="evenodd"/><polygon vector-effect="non-scaling-stroke"/></svg>' + q.map((_, i) => `<button class="pt" data-i="${i}" aria-label="Угол ${i + 1}, двигай стрелками"></button>`).join(''); const v = fit(c, 1600); v === c ? (() => { const y = mk(c.width, c.height); y.getContext('2d').drawImage(c, 0, 0); B.prepend(y); })() : B.prepend(v); d._s = null; lay(); draw();
        B.querySelectorAll('.pt').forEach(e => { const i = +e.dataset.i; let g = null; const lim = v => Math.max(0, Math.min(1, v));
          e.onpointerdown = ev => { ev.preventDefault(); e.focus({ preventScroll: true }); e.setPointerCapture(ev.pointerId); cur = i; const b = B.getBoundingClientRect(); g = [ev.clientX - b.left - q[i][0] * b.width, ev.clientY - b.top - q[i][1] * b.height]; loupe(); };
          e.onpointermove = ev => { if (!g) return; const b = B.getBoundingClientRect(); q[i] = [lim((ev.clientX - b.left - g[0]) / b.width), lim((ev.clientY - b.top - g[1]) / b.height)]; draw(); loupe(); };
          e.onpointerup = e.onpointercancel = () => { g = null; cur = -1; loupe(); };
          e.onkeydown = ev => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key]; if (!m) return; ev.preventDefault(); const st = ev.shiftKey ? 10 : 1; q[i] = [lim(q[i][0] + m[0] * st / box.width), lim(q[i][1] + m[1] * st / box.height)]; draw(); }; }); }
      addEventListener('resize', lay); paint(); d.querySelector('[data-no]').onclick = () => done(null); d.querySelector('[data-al]').onclick = () => { q = [[0, 0], [1, 0], [1, 1], [0, 1]]; draw(); }; d.querySelector('[data-tn]').onclick = () => { c = turn(c); q = [q[3], q[0], q[1], q[2]].map(p => [1 - p[1], p[0]]); paint(); }; d.querySelector('[data-ok]').onclick = () => done({ q, canvas: c });
    });
  }
  window.RACROP = { load, ask, warp, ratio, blob, tone, fit };
})();
