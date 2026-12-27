/* Игра «Ра» · финальный ролик: путь человека через раны и находки к свету. Сцены общие, слова — самого игрока.
   RAFilm(canvas, {summary, onEnd}) → {stop, seek} */
(function () {
  'use strict';
  const TAU = Math.PI * 2, cl = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), sm = x => { x = cl(x); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
  window.RAFilm = function (cv, { s, onEnd }) {
    const x = cv.getContext('2d'), q = (a, d) => a && a[0] ? a[0] : d, D = 6.2; let t0 = performance.now(), raf = 0, stopped = false;
    /* небо, земля, подпись, что происходит */
    const SC = [
      ['#141021', '#2C2140', '#0B0912', 'Ты вошёл сюда с вопросом', s.from, 'walk'],
      ['#241018', '#5A2430', '#12080C', 'По дороге в тебя летели стрелы', q(s.barriers, 'Страхи, чужие голоса, старые истории'), 'arrows'],
      ['#101420', '#26324E', '#080A12', 'Ты падал, и это тоже был путь', q(s.barriers.slice(1), 'Каждый, кто идёт, однажды останавливается'), 'fall'],
      ['#1A1A2E', '#4A3A5E', '#0D0B16', 'Ты вытащил стрелы. Раны стали золотом', q(s.insights, 'Там, где болело, теперь крепче'), 'heal'],
      ['#12302E', '#3F7F6A', '#0A1A18', 'Ты нашёл опору', q(s.resources, 'Она была рядом всё это время'), 'find'],
      ['#4A2140', '#D9706B', '#1E0E1C', 'Были встречи и любовь', q(s.insights.slice(1), 'Кто-то смотрел на тебя и видел целиком'), 'love'],
      ['#1C2438', '#5E6E92', '#0C101A', 'Были потери', 'Ты отпустил то, что уже закончилось', 'loss'],
      ['#5A3420', '#F0A85A', '#24140E', 'И ты сделал шаг', q(s.plan, 'Маленький и настоящий'), 'step'],
      ['#F0A85A', '#FFE3A8', '#5A3420', 'Ты живой. Этого уже достаточно', q(s.center.slice(-1), s.to), 'sun']
    ].map(a => { if (s.g === 'f') a[3] = a[3].replace('вошёл', 'вошла').replace('падал', 'падала').replace('вытащил', 'вытащила').replace('нашёл', 'нашла').replace('живой', 'живая').replace('сделал ', 'сделала '), a[4] = a[4].replace('Ты отпустил ', 'Ты отпустила '); return a; });
    function man(px, py, h, o = {}) { // h — рост, walk — фаза шага
      const w = o.walk || 0, k = h / 100, a = Math.sin(w) * .55, col = o.c || '#0A0810'; x.save(); x.translate(px, py); x.rotate(o.rot || 0); x.scale(k * (o.flip ? -1 : 1), k); x.strokeStyle = x.fillStyle = col; x.lineCap = 'round'; x.lineJoin = 'round';
      const leg = (an, kn) => { x.lineWidth = 11; x.beginPath(); x.moveTo(0, -46); const a1 = an, kx = Math.sin(a1) * 23, ky = -46 + Math.cos(a1) * 23; x.lineTo(kx, ky); x.lineTo(kx + Math.sin(a1 - kn) * 23, ky + Math.cos(a1 - kn) * 23); x.stroke(); }; leg(a, Math.max(0, -Math.sin(w + .8)) * .7); leg(-a, Math.max(0, Math.sin(w + .8)) * .7);
      x.lineWidth = 19; x.beginPath(); x.moveTo(0, -50); x.lineTo(2, -74); x.stroke(); const arm = an => { x.lineWidth = 8; x.beginPath(); x.moveTo(2, -76); x.lineTo(2 + Math.sin(an) * 17, -76 + Math.cos(an) * 17); x.lineTo(4 + Math.sin(an + .35) * 32, -76 + Math.cos(an + .35) * 31); x.stroke(); }; arm(o.arms != null ? o.arms : -a * .9); arm(o.arms != null ? -o.arms : a * .9);
      x.beginPath(); x.arc(3, -96, 11.5, 0, TAU); x.fill(); if (s.g === 'f') { x.lineWidth = 8; x.beginPath(); x.moveTo(-4, -98); x.quadraticCurveTo(-13, -88, -9, -74); x.stroke(); }
      if (o.arrows) { x.strokeStyle = '#D9C8B8'; x.lineWidth = 2.5; for (let i = 0; i < o.arrows; i++) { const y = -54 - i * 9, l = 30; x.beginPath(); x.moveTo(-2, y); x.lineTo(-l, y - 8 + i * 3); x.moveTo(-l, y - 8 + i * 3); x.lineTo(-l - 7, y - 14 + i * 3); x.moveTo(-l, y - 8 + i * 3); x.lineTo(-l - 8, y - 5 + i * 3); x.stroke(); } }
      if (o.gold) { x.strokeStyle = `rgba(255,214,122,${o.gold})`; x.lineWidth = 2.6; x.shadowColor = '#FFC765'; x.shadowBlur = 14; [[-6, -58, 5, -52], [-5, -70, 6, -64], [0, -80, 7, -74], [-4, -38, 4, -30]].forEach(([a, b, c, d]) => { x.beginPath(); x.moveTo(a, b); x.lineTo((a + c) / 2 + 2, (b + d) / 2 - 3); x.lineTo(c, d); x.stroke(); }); }
      if (o.heart) { x.fillStyle = `rgba(255,120,120,${o.heart})`; x.shadowColor = '#FF7A7A'; x.shadowBlur = 26; x.beginPath(); x.arc(2, -68, 5.5, 0, TAU); x.fill(); } x.restore();
    }
    const glow = (px, py, r, c, a = 1) => { const g = x.createRadialGradient(px, py, 0, px, py, r); g.addColorStop(0, c); g.addColorStop(1, 'transparent'); x.globalAlpha = a; x.fillStyle = g; x.fillRect(px - r, py - r, r * 2, r * 2); x.globalAlpha = 1; };
    const land = (W, y, off, c, a) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, y + 400); for (let i = 0; i <= W + 20; i += 20) x.lineTo(i, y + Math.sin((i + off) * .006) * a + Math.sin((i + off) * .017) * a * .35); x.lineTo(W, y + 600); x.fill(); };
    const wrap = (str, w) => { const o = []; let l = ''; for (const a of String(str).split(/\s+/)) { if (x.measureText(l + ' ' + a).width > w && l) { o.push(l); l = a; } else l = l ? l + ' ' + a : a; } o.push(l); return o; };
    const ACT = {
      walk(W, H, gy, t, h) { man(mix(-.1, .42, sm(t * 1.1)) * W, gy, h, { walk: t * 26 }); },
      arrows(W, H, gy, t, h) { const px = W * .5; const n = Math.min(3, Math.floor(t * 5)); x.strokeStyle = '#E9D9C6'; x.lineWidth = 2.5; for (let i = 0; i < 9; i++) { const k = (t * 2.4 - i * .21); if (k < 0 || k > 1) continue; const ax = mix(-60, i < 3 ? px - 20 : W * 1.1, k), ay = gy - h * (.55 + i % 4 * .22) - Math.sin(k * 3.14) * 60; x.beginPath(); x.moveTo(ax, ay); x.lineTo(ax - 44, ay + 7); x.stroke(); } man(px, gy, h, { walk: t * 9, arrows: n, rot: -.06 * n }); },
      fall(W, H, gy, t, h) { const k = sm(t * 2.2); man(W * .5, gy - h * .02, h, { arrows: 3, rot: mix(.1, 1.45, k), arms: .4 }); x.strokeStyle = 'rgba(190,210,240,.35)'; x.lineWidth = 1.5; for (let i = 0; i < 90; i++) { const a = (i * .618034 % 1) * W * 1.05, b = ((i * .754878 % 1) + t * (1.9 + i % 5 * .22)) % 1 * H; x.beginPath(); x.moveTo(a, b); x.lineTo(a - 4, b + 18); x.stroke(); } },
      heal(W, H, gy, t, h) { const k = sm(t * 1.8); glow(W * .5, gy - h * .6, h * 1.5, 'rgba(255,199,101,.5)', k); man(W * .5, gy, h, { rot: mix(1.1, 0, k), arrows: Math.max(0, 3 - Math.floor(t * 6)), gold: sm((t - .35) * 2.4), arms: .4 }); },
      find(W, H, gy, t, h) { const tx = W * .64, k = sm(t * 1.5); x.strokeStyle = '#0B1A17'; x.lineCap = 'round'; const br = (a, b, l, an, d) => { if (d < 0 || l < 5) return; const c = a + Math.sin(an) * l, e = b - Math.cos(an) * l; x.lineWidth = d * 3.4; x.beginPath(); x.moveTo(a, b); x.lineTo(c, e); x.stroke(); br(c, e, l * .74, an - .42, d - 1); br(c, e, l * .78, an + .36, d - 1); }; br(tx, gy + 8, h * .72 * k, 0, 6); glow(tx, gy - h * 1.6, h * 1.7, 'rgba(160,240,190,.5)', k); man(mix(.1, .5, sm(t * 1.3)) * W, gy, h, { walk: t < .75 ? t * 24 : 0, gold: .8, arms: t > .75 ? 1.6 : null }); },
      love(W, H, gy, t, h) { const k = sm(t * 1.5); glow(W * .5, gy - h * .7, h * 1.9, 'rgba(255,190,150,.65)', k); man(mix(.12, .475, k) * W, gy, h, { walk: k < 1 ? t * 22 : 0, gold: .8, heart: k }); man(mix(.88, .525, k) * W, gy, h * .95, { walk: k < 1 ? t * 22 : 0, flip: true, heart: k, c: '#1A0B16' }); },
      loss(W, H, gy, t, h) { const k = sm(t * 1.3); man(W * .42, gy, h, { gold: .8, arms: .15 }); x.globalAlpha = 1 - k; man(mix(.56, .95, k) * W, gy - k * 40, h * .95, { walk: t * 14 }); x.globalAlpha = 1; for (let i = 0; i < 26; i++) { const a = W * (.55 + ((i * .618 + t * .5) % 1) * .5), b = gy - ((i * .37 + t * .8) % 1) * h * 2.2; glow(a, b, 9, 'rgba(210,225,255,.9)', .7 * k); } },
      step(W, H, gy, t, h) { glow(W * .85, gy - 30, W * .5, 'rgba(255,214,140,.7)', sm(t * 1.4)); man(mix(.15, .62, t) * W, gy, h, { walk: t * 30, gold: 1 }); },
      sun(W, H, gy, t, h) { const k = sm(t * 1.5), cy = mix(gy + 40, gy - h * 1.25, k); glow(W * .5, cy, W * .7, 'rgba(255,240,200,.9)', 1); x.save(); x.translate(W * .5, cy); x.rotate(t * .5); x.fillStyle = 'rgba(255,248,226,.75)'; for (let i = 0; i < 13; i++) { x.rotate(TAU / 13); x.beginPath(); x.moveTo(-h * .07, -h * .62); x.lineTo(0, -h * (1 + .12 * Math.sin(t * 14 + i))); x.lineTo(h * .07, -h * .62); x.fill(); } x.beginPath(); x.arc(0, 0, h * .54, 0, TAU); x.fill(); x.restore(); man(W * .5, gy, h, { gold: 1, heart: 1, arms: mix(.3, 2.45, k) }); }
    };
    function draw(t) {
      const W = cv.width = cv.clientWidth * Math.min(2, devicePixelRatio || 1), H = cv.height = cv.clientHeight * Math.min(2, devicePixelRatio || 1), n = Math.min(SC.length - 1, Math.floor(t / D)), k = cl(t / D - n), [a, b, c, cap, txt, act] = SC[n], gy = H * .7, h = Math.min(H * .26, W * .34);
      const g = x.createLinearGradient(0, 0, 0, gy); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, W, H); if (n < 7) { x.fillStyle = '#fff'; for (let i = 0; i < 60; i++) { x.globalAlpha = .15 + (i % 5) * .1; x.fillRect((i * 197.7) % W, (i * 91.3) % (gy * .7), 2, 2); } x.globalAlpha = 1; }
      land(W, gy - H * .06, t * 24, b, H * .05); x.globalAlpha = .6; land(W, gy - H * .03, t * 40 + 300, c, H * .035); x.globalAlpha = 1; land(W, gy + 6, t * 90, c, 7);
      ACT[act](W, H, gy + 6, k, h);
      const f = Math.min(1, k * 5, (1 - k) * 6 + (n === SC.length - 1 ? 1 : 0)), fs = cl(W * .044, 24, H * .062); x.textAlign = 'center'; x.globalAlpha = cl(f); x.fillStyle = '#fff'; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 18; x.font = `800 ${fs}px Manrope,system-ui,sans-serif`; let y = H * .1 + fs; wrap(cap, W * .86).forEach(l => { x.fillText(l, W / 2, y); y += fs * 1.12; });
      const fq = cl(fs * .56, 17 * Math.min(2, devicePixelRatio || 1), 40); x.font = `600 ${fq}px Manrope,system-ui,sans-serif`; let L = wrap('«' + String(txt).replace(/^[«"]|[»"]$/g, '') + '»', Math.min(W * .84, 1300)); if (L.length > 4) { L = L.slice(0, 4); L[3] = L[3].replace(/[\s,.]*\S*$/, '') + '…»'; } y = H - fq * 1.4 * L.length - H * .035; L.forEach(l => { y += fq * 1.4; x.fillText(l, W / 2, y - fq * .3); }); x.shadowBlur = 0; x.globalAlpha = 1;
      const fd = Math.max(1 - k * 7, (k - .9) * 10 * (n < SC.length - 1)); if (fd > 0) { x.fillStyle = `rgba(6,5,10,${cl(fd)})`; x.fillRect(0, 0, W, H); }
    }
    const loop = () => { if (stopped) return; const t = (performance.now() - t0) / 1000; draw(Math.min(t, SC.length * D - .01)); if (t > SC.length * D + 1.5) { stopped = true; return onEnd && onEnd(); } raf = requestAnimationFrame(loop); };
    loop(); return { stop() { stopped = true; cancelAnimationFrame(raf); }, seek(t) { stopped = true; cancelAnimationFrame(raf); draw(t); }, len: SC.length * D };
  };
})();
