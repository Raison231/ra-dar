/* Игра «Ра» · физика кубика. Твёрдое тело из 13 граней падает на настоящую форму поля: ступени колец, их края и центр.
   Кубик не проходит сквозь клетки, ложится на грань, а если остановился у края, может скатиться на круг ниже, и сверху окажется другое число.
   Какое число выпадет, решает сервер. Здесь сначала считаем весь бросок, смотрим, какая грань окажется сверху, и пишем число на ней:
   так движение честное, а результат у всех игроков один. Модуль без Three.js, проверяется в server/test/ra-dice.test.js. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, PHI = (Math.sqrt(5) - 1) / 2, G = 21, DT = 1 / 240;
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  /* нормали граней по спирали золотого угла и вершины как пересечения трёх граней */
  const N = Array.from({ length: 13 }, (_, k) => { const y = 1 - 2 * (k + .5) / 13, r = Math.sqrt(1 - y * y), a = k * TAU * (1 - PHI); return [Math.cos(a) * r, y, Math.sin(a) * r]; }), VERT = [];
  for (let i = 0; i < 13; i++) for (let j = i + 1; j < 13; j++) for (let k = j + 1; k < 13; k++) { const c = cross(N[j], N[k]), d = dot(N[i], c); if (Math.abs(d) < 1e-6) continue; const e = cross(N[k], N[i]), f = cross(N[i], N[j]), p = [0, 1, 2].map(q => (c[q] + e[q] + f[q]) / d); if (N.every(n => dot(n, p) < 1 + 1e-6)) VERT.push(p); }
  const rot = (q, v) => { const [x, y, z, w] = q, a = 2 * (y * v[2] - z * v[1]), b = 2 * (z * v[0] - x * v[2]), c = 2 * (x * v[1] - y * v[0]); return [v[0] + w * a + y * c - z * b, v[1] + w * b + z * a - x * c, v[2] + w * c + x * b - y * a]; }, inv = q => [-q[0], -q[1], -q[2], q[3]];
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* форма поля: ro — внешние радиусы колец от большого к малому, h — высоты, core — радиус центра (стена) */
  const tier = (F, r) => { let k = -1; while (k + 1 < F.ro.length && F.ro[k + 1] >= r) k++; return k; }, ground = (F, r) => { const k = tier(F, r); return k < 0 ? -1e9 : F.h[k]; };

  function throwOnce(F, R, seed) {
    const rnd = rng(seed), a = rnd() * TAU, side = (rnd() - .5) * 1.1, sp = 3 + rnd() * 3, p = [Math.cos(a) * 9, F.h[F.h.length - 1] + 4, Math.sin(a) * 9], v = [-Math.cos(a + side) * sp, -1, -Math.sin(a + side) * sp], w = [0, 0, 0].map(() => (rnd() - .5) * 26);
    let q = [rnd() - .5, rnd() - .5, rnd() - .5, rnd() - .5]; const ql = Math.hypot(...q); q = q.map(x => x / ql); const I = 1 / (.42 * R * R), fr = [], hits = []; let still = 0, slow = 0, calmAt = null, slip = false, lastHit = -1;
    const vel = r => { const c = cross(w, r); return [v[0] + c[0], v[1] + c[1], v[2] + c[2]]; }, push = (r, n, j) => { for (let i = 0; i < 3; i++) v[i] += n[i] * j; const t = cross(r, n); for (let i = 0; i < 3; i++) w[i] += t[i] * j * I; }, mass = (r, n) => { const t = cross(r, n); return 1 / (1 + dot(t, t) * I); };
    const top = () => { let b = -2, f = 0; N.forEach((n, i) => { const y = rot(q, n)[1]; if (y > b) { b = y; f = i; } }); return f; };
    for (let s = 0; s < 240 * 7; s++) {
      v[1] -= G * DT; const C = [];
      for (const x of VERT) { const r = rot(q, [x[0] * R, x[1] * R, x[2] * R]), px = p[0] + r[0], py = p[1] + r[1], pz = p[2] + r[2], d = Math.hypot(px, pz) || 1e-6;
        if (d < F.core) { C.push({ r, n: [px / d, 0, pz / d], d: F.core - d }); continue; } const k = tier(F, d); if (k < 0) continue; const dep = F.h[k] - py; if (dep <= 0) continue; const out = F.ro[k] - d; C.push(dep < out + .03 || dep < .06 ? { r, n: [0, 1, 0], d: dep } : { r, n: [px / d, 0, pz / d], d: out }); }
      /* край ступени упирается в грань кубика */
      const pc = Math.hypot(p[0], p[2]) || 1e-6, th = Math.atan2(p[2], p[0]), qi = inv(q);
      for (let k = 0; k < F.ro.length; k++) { if (F.flat && k) break; if (Math.abs(pc - F.ro[k]) > R * 1.4 || Math.abs(p[1] - F.h[k]) > R * 1.4) continue; const E = [];
        for (let j = -8; j <= 8; j++) { const t = th + j * .1 * R / .55 / F.ro[k], r = [Math.cos(t) * F.ro[k] - p[0], F.h[k] - p[1], Math.sin(t) * F.ro[k] - p[2]], l = rot(qi, r); let m = -9, f = 0; for (let i = 0; i < 13; i++) { const z = dot(N[i], l) - R; if (z > m) { m = z; f = i; } } if (m < -.004) E.push({ r, n: rot(q, N[f]).map(x => -x), d: -m }); }
        E.sort((x, y) => y.d - x.d); C.push(...E.slice(0, 3)); }
      let imp = 0; for (const c of C) { const u = dot(vel(c.r), c.n); c.m = mass(c.r, c.n); c.j = 0; c.f = 0; c.b = Math.min(2.2, Math.max(0, c.d - .004) * .16 / DT) + (u < -1.2 ? -u * .26 : 0); imp = Math.max(imp, -u); }
      for (let it = 0; it < 10; it++) for (const c of C) {
        const u = vel(c.r), un = dot(u, c.n), j0 = c.j; c.j = Math.max(0, j0 + (c.b - un) * c.m); push(c.r, c.n, c.j - j0);
        const z = vel(c.r), zn = dot(z, c.n), t = [z[0] - c.n[0] * zn, z[1] - c.n[1] * zn, z[2] - c.n[2] * zn], tl = Math.hypot(...t); if (tl > 1e-5) { const tn = t.map(x => x / tl), lim = .6 * c.j, j = Math.min(tl * mass(c.r, tn), Math.max(0, lim)); push(c.r, tn, -j); }
      }
      if (C.length && imp > 1.6 && s - lastHit > 14) { hits.push([s * DT, Math.min(1, imp / 9)]); lastHit = s; }
      const wd = C.length ? .983 : .9995; for (let i = 0; i < 3; i++) { w[i] *= wd; if (C.length) v[i] *= .997; p[i] += v[i] * DT; }
      const h = .5 * DT, [x, y, z, o] = q; q = [x + h * (w[0] * o + w[1] * z - w[2] * y), y + h * (w[1] * o + w[2] * x - w[0] * z), z + h * (w[2] * o + w[0] * y - w[1] * x), o - h * (w[0] * x + w[1] * y + w[2] * z)]; const l = Math.hypot(...q); q = q.map(e => e / l);
      if (!(s & 3)) fr.push([p[0], p[1], p[2], q[0], q[1], q[2], q[3]]);
      const r = Math.hypot(p[0], p[2]); if (r > F.ro[0] + .1 || p[1] < F.h[0] - 1) return null; // улетел в космос: такой бросок не берём
      const V = Math.hypot(...v), W = Math.hypot(...w); if (C.length && V < 1.1 && W < 2.6) { if (++slow > 30) calmAt = { y: p[1], f: top(), t: s * DT }; } else slow = 0;
      if (calmAt && !slip && p[1] < calmAt.y - .45) { slip = calmAt; } if (C.length && V < .09 && W < .22) { if (++still > 50) break; } else still = 0;
    }
    if (still <= 50) return null; let b = 2; for (const n of N) b = Math.min(b, rot(q, n)[1]); if (b > -.9985) return null; // стоит на ребре или прислонился к ступени
    const face = top(); if (rot(q, N[face])[1] < .85) return null; /* сверху две равные грани: число не прочесть */ return { frames: fr, hits, face, slip: slip && slip.f !== face ? slip : null, time: fr.length / 60 };
  }
  /* avoid — фигуры игроков [[x, z], …]: сквозь них кубик не летит. edge — в этом броске хотим, чтобы кубик скатился с края */
  /* поле круглое, поэтому готовый бросок можно повернуть: кубик останавливается с той стороны, откуда смотрит игрок */
  const turn = (t, a) => { const c = Math.cos(a), s = Math.sin(a), S = Math.sin(-a / 2), K = Math.cos(a / 2); t.frames = t.frames.map(([x, y, z, i, j, k, w]) => [x * c - z * s, y, x * s + z * c, K * i + S * k, K * j + S * w, K * k - S * i, K * w - S * j]); return t; };
  function plan(F, R, seeds, avoid = [], front) {
    const base = Math.floor(seeds[0] * 2 ** 31) ^ Math.floor(seeds[1] * 2 ** 30), edge = !F.flat && seeds[1] < .38; let best = null;
    for (let i = 0; i < 48; i++) { const t = throwOnce(F, R, base + i * 7919); if (!t) continue; if (front !== undefined) { const e = t.frames[t.frames.length - 1]; turn(t, front + (rng(base + i)() - .5) * .9 - Math.atan2(e[2], e[0])); } if (avoid.some(([x, z]) => t.frames.some(f => Math.hypot(f[0] - x, f[2] - z) < R + .55 && f[1] < ground(F, Math.hypot(x, z)) + 2.6))) continue;
      if (!best || (edge && t.slip && !best.slip)) best = t; if (!edge || best.slip) break; }
    return best || (avoid.length ? plan(F, R, seeds, [], front) : null);
  }
  const api = { N, VERT, rot, ground, throwOnce, plan }; if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.RADice = api;
})(typeof window !== 'undefined' ? window : globalThis);
