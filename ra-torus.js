/* РаДар · 3D-тор сфер: тесты как узлы на торе, пройденные светятся и наполняют кольцо. Canvas, без библиотек. */
(function () {
  const TAU = Math.PI * 2;
  function RATorus(cv, opt) {
    const g = cv.getContext('2d'), S = { yaw: .5, pitch: .95, vy: 0, drag: null, t: 0, items: [], hover: -1, dead: false, zoom: 1 };
    const rm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let Wd = 0, Ht = 0; const fit = () => { const b = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2); Wd = b.width; Ht = b.height; cv.width = Wd * d; cv.height = Ht * d; g.setTransform(d, 0, 0, d, 0, 0); };
    fit(); const ro = new ResizeObserver(fit); ro.observe(cv);
    const Rm = 1, rm2 = .38;
    const proj = (x, y, z) => { const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch); let X = x * cy - z * sy, Z = x * sy + z * cy; let Y = y * cp - Z * sp; Z = y * sp + Z * cp; const sc = Math.min(Wd, Ht * 1.5) * (Wd < 520 ? .27 : .3) * S.zoom, f = 3.4 / (3.4 + Z); return [Wd / 2 + X * sc * f, Ht / 2 + Y * sc * f, Z, f]; };
    const pt = (u, v) => [(Rm + rm2 * Math.cos(v)) * Math.cos(u), rm2 * Math.sin(v), (Rm + rm2 * Math.cos(v)) * Math.sin(u)];
    const pos = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    cv.addEventListener('pointerdown', e => { cv.setPointerCapture(e.pointerId); const p = pos(e); S.drag = { x: p[0], y: p[1], m: 0 }; });
    cv.addEventListener('pointermove', e => { const p = pos(e); if (S.drag) { const dx = p[0] - S.drag.x, dy = p[1] - S.drag.y; S.drag.m += Math.abs(dx) + Math.abs(dy); S.vy = dx * .006; S.yaw += S.vy; S.pitch = Math.max(.15, Math.min(1.45, S.pitch + dy * .005)); S.drag.x = p[0]; S.drag.y = p[1]; } else S.hover = pick(p); });
    const up = e => { if (S.drag && S.drag.m < 6) { const i = pick(pos(e)); if (i >= 0 && opt.onPick) opt.onPick(S.items[i]); } S.drag = null; };
    cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', () => S.drag = null); cv.addEventListener('pointerleave', () => S.hover = -1);
    cv.addEventListener('wheel', e => { e.preventDefault(); S.zoom = Math.max(.7, Math.min(1.8, S.zoom * (e.deltaY < 0 ? 1.07 : .93))); }, { passive: false });
    const pick = p => { let b = -1, bd = 26; S.items.forEach((it, i) => { if (!it.s) return; const d = Math.hypot(it.s[0] - p[0], it.s[1] - p[1]); if (d < bd) { bd = d; b = i; } }); return b; };
    let last = 0; const LB = {};
    function frame(ts) {
      if (S.dead) return; const dt = Math.min(.05, (ts - (last || ts)) / 1000); last = ts; S.t += dt;
      if (!S.drag) { S.yaw += S.vy; S.vy *= .93; if (!rm) S.yaw += dt * .16; }
      draw(); requestAnimationFrame(frame);
    }
    function draw() {
      if (!Wd) return; g.clearRect(0, 0, Wd, Ht);
      const fg = getComputedStyle(document.documentElement).getPropertyValue('--fg').trim() || '#F4F1EB', ac = opt.accent || '#E8C27A';
      const n = S.items.length, done = S.items.filter(i => i.done).length, fill = n ? done / n : 0;
      // сетка тора
      g.lineWidth = 1;
      for (let k = 0; k < 36; k++) { const u = k / 36 * TAU; g.beginPath(); for (let j = 0; j <= 24; j++) { const p = proj(...pt(u, j / 24 * TAU)); j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.strokeStyle = fg; g.globalAlpha = .07; g.stroke(); }
      for (let j = 0; j < 12; j++) { const v = j / 12 * TAU; g.beginPath(); for (let k = 0; k <= 72; k++) { const p = proj(...pt(k / 72 * TAU, v)); k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.strokeStyle = fg; g.globalAlpha = j === 3 ? .16 : .06; g.stroke(); }
      g.globalAlpha = 1;
      // наполнение: светящаяся дуга вдоль тора, длина = доля пройденного
      if (fill > 0) { const steps = Math.max(2, Math.round(120 * fill)), off = -Math.PI / 2; for (const [w, a] of [[16, .12], [8, .3], [3, 1]]) { g.beginPath(); for (let k = 0; k <= steps; k++) { const u = off + k / 120 * TAU, p = proj(...pt(u, Math.PI / 2 + Math.sin(S.t * 2 + k * .2) * .05)); k ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); } g.strokeStyle = ac; g.globalAlpha = a; g.lineWidth = w; g.lineCap = 'round'; g.stroke(); } g.globalAlpha = 1; g.lineWidth = 1; }
      // поток частиц по тору
      for (let k = 0; k < 40; k++) { const u = (k / 40 * TAU + S.t * .4) % TAU, v = (k * 2.4 + S.t) % TAU, p = proj(...pt(u, v)); g.beginPath(); g.arc(p[0], p[1], 1.4 * p[3], 0, TAU); g.fillStyle = ac; g.globalAlpha = .25 + .35 * (1 - (p[2] + 1) / 2); g.fill(); }
      g.globalAlpha = 1;
      // узлы-сферы
      const arr = S.items.map((it, i) => { const u = -Math.PI / 2 + i / n * TAU; it.s = proj(...pt(u, Math.PI / 2)); it.i = i; return it; }).slice().sort((a, b) => b.s[2] - a.s[2]);
      const want = [], busy = [[Wd / 2 - 62, Ht / 2 - 28, Wd / 2 + 62, Ht / 2 + 30]];
      arr.forEach(it => {
        const [x, y, z, f] = it.s, depth = .4 + .6 * (1 - (z + 1) / 2), r = (it.big ? 17 : 12) * f * S.zoom, c = it.color || ac, hov = S.hover === it.i; if (!it.locked || depth > .55) busy.push([x - r, y - r, x + r, y + r]);
        if (!it.locked) { const gl = g.createRadialGradient(x, y, 0, x, y, r * 3.4); gl.addColorStop(0, c); gl.addColorStop(1, 'rgba(0,0,0,0)'); g.globalAlpha = (it.done ? .7 : .35) * depth; g.fillStyle = gl; g.beginPath(); g.arc(x, y, r * 3.4, 0, TAU); g.fill(); }
        if (it.next && !it.done) { const q = (S.t % 1.8) / 1.8; g.beginPath(); g.arc(x, y, r + q * 26, 0, TAU); g.strokeStyle = c; g.globalAlpha = (1 - q) * .9; g.lineWidth = 2; g.stroke(); g.lineWidth = 1; }
        g.globalAlpha = depth; g.beginPath(); g.arc(x, y, r, 0, TAU);
        if (it.done) { g.fillStyle = c; g.fill(); } else if (it.locked) { g.strokeStyle = fg; g.globalAlpha = depth * .4; g.setLineDash([3, 3]); g.lineWidth = 1.5; g.stroke(); g.setLineDash([]); } else { g.fillStyle = 'rgba(0,0,0,.35)'; g.fill(); g.strokeStyle = c; g.lineWidth = 2.5; g.stroke(); }
        g.lineWidth = 1; g.globalAlpha = 1;
        if (it.done) { g.fillStyle = '#0b0a0e'; g.font = `800 ${Math.round(r)}px Manrope,system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('✓', x, y + 1); }
        if (it.locked && depth > .55) { g.font = `${Math.round(r * .9)}px system-ui`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.globalAlpha = .6; g.fillText('🔒', x, y + 1); g.globalAlpha = 1; }
        if (hov || depth > .78 || it.big) want.push({ it, x, y, r, hov, depth });
        if (hov) { g.beginPath(); g.arc(x, y, r + 6, 0, TAU); g.strokeStyle = fg; g.lineWidth = 2; g.stroke(); g.lineWidth = 1; }
      });
      // подписи: сначала важные, каждая ищет свободное место над сферой или под ней; если места нет, плавно гаснет
      const hit = b => b[0] < 6 || b[2] > Wd - 6 || b[1] < 6 || b[3] > Ht - 6 || busy.some(q => b[0] < q[2] + 3 && b[2] > q[0] - 3 && b[1] < q[3] + 2 && b[3] > q[1] - 2);
      const rank = w => (w.hov ? 8 : 0) + (w.it.next ? 4 : 0) + (w.it.big ? 2 : 0) + (w.it.locked ? 0 : 1) + (LB[w.it.i] > .2 ? .5 : 0) + w.depth * .3, put = {};
      want.sort((a, b) => rank(b) - rank(a)).forEach(w => {
        g.font = `700 ${w.hov ? 14 : 12}px Manrope,system-ui`; const tw = g.measureText(w.it.name).width / 2, X = Math.max(tw + 8, Math.min(Wd - tw - 8, w.x));
        const side = w.x > Wd / 2 ? 1 : -1, sx = w.x + side * (w.r + 9 + tw), top = w.y - w.r - 9, low = w.y + w.r + 18;
        const spots = [[X, top], [X, low], ...(w.it.big || w.it.next ? [[sx, w.y + 4], [sx, w.y + 24], [sx, w.y + 44], [X, low + 18], [X, low + 34]] : [])];
        for (const [PX, Y] of spots) { const b = [PX - tw, Y - 11, PX + tw, Y + 3]; if (!hit(b)) { busy.push(b); put[w.it.i] = 1; w.X = PX; w.Y = Y; break; } }
        if (!put[w.it.i] && (w.hov || w.it.next)) { w.X = X; w.Y = w.y - w.r - 9; put[w.it.i] = 1; }
        const a = LB[w.it.i] = put[w.it.i] ? Math.min(1, (LB[w.it.i] || 0) + (rm ? 1 : .08)) : 0;
        if (a) { g.fillStyle = fg; g.globalAlpha = a * (w.it.locked ? .6 : Math.min(1, w.depth + .15)); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(w.it.name, w.X, w.Y); g.globalAlpha = 1; }
      });
      S.items.forEach((it, i) => { if (!put[i]) LB[i] = 0; });
      // центр: доля пройденного
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg; g.font = '800 34px "JetBrains Mono",ui-monospace,monospace'; g.fillText(`${done}/${n}`, Wd / 2, Ht / 2 - 6); g.globalAlpha = .55; g.font = '700 12px Manrope,system-ui'; g.fillText('сфер раскрыто', Wd / 2, Ht / 2 + 20); g.globalAlpha = 1;
      cv.style.cursor = S.hover >= 0 ? 'pointer' : S.drag ? 'grabbing' : 'grab';
    }
    requestAnimationFrame(frame);
    return { set(items) { S.items = items.map(x => ({ ...x })); }, destroy() { S.dead = true; ro.disconnect(); } };
  }
  window.RATorus = RATorus;
})();
