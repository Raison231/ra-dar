// Мир глазами физики: земля, раскопки, стены и полы домов, блоки, стволы, заборы. Всё неподвижное.
import { boxes as vbox } from '../../engine/world/vox.js';
const S = .001, cl = (v, a, b) => v < a ? a : v > b ? b : v, MU = { ice: .05, snow: .3, mud: .45, sand: .8, grass: .7, asphalt: .8, concrete: .75 };
const yawR = (c, s) => [c, 0, -s, 0, 1, 0, s, 0, c];
export function makeEnv(W, { movable, body }) {
  const sc = W.sc, E = sc.E, near = (x, z) => E.any && E.near(x, z), hot = v => v?.b?.nav && v.D !== undefined;
  // Дом, который ещё собирается: судить об опоре рано
  const unready = (x, z, m = .3) => { const o = sc.houseAt(x, z, m); return !!o && !hot(sc.V.get(o.id)); };
  const env = {
    v: 0, get water() { return W.water ?? null; }, dry: (x, y, z) => y < sc.land.h(x, z) - .5,
    ground: (x, z, y) => { const g = sc.land.h(x, z); if (!near(x, z)) return g; const f = E.floor(x, z, y, .5); return f ?? (E.inVoid(x, y, z) || E.dug(x, y, z) ? -1e6 : y > g - .6 ? g : -1e6); },
    normal: (x, z, y) => near(x, z) && y < sc.land.h(x, z) - .2 ? [0, 1, 0] : sc.land.n(x, z),
    mu: (x, z, y) => MU[W.surf(x, z, y)] ?? .7,
    inner: (x, y, z, r) => near(x, z) || !!sc.houseAt(x, z, r + .3),
    // Точка внутри стены, пола или породы: куда выйти и на сколько
    point(x, y, z, b0) { const vy = b0?.v[1] || 0, gap = 14 + Math.max(0, -vy) * 9;
      if (near(x, z) && E.solid(x, y, z)) { const g = env.ground(x, z, y + .05); if (g > -1e5 && g > y) return { d: Math.min(.3, g - y), n: [0, 1, 0] }; let b = null; for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) for (let d = .06; d < .9; d += .12) if (!E.solid(x + a * d, y, z + c * d)) { if (!b || d < b.d) b = { d, n: [a, 0, c] }; break; } return b && { ...b, d: Math.min(.25, b.d) }; }
      const own = E.V.size && y < sc.land.h(x, z) - .3 ? E.owners(x, y + .1, z) : null, L = own?.length ? own.map(id => sc.O.get(id)) : [sc.houseAt(x, z, .3)]; let best = null;
      for (const o of L) { const v = o && sc.V.get(o.id); if (!hot(v)) continue; const n = v.b.nav, p = v.toL(x, z, y), k = S * v.sc, c = n.cell(p[0], p[2]); if (c < 0) continue; for (let t = n.at[c]; t < n.at[c + 1]; t++) {
        if (n.wet[t] || n.lo[t] > p[1] || n.hi[t] < p[1] - gap / v.sc) continue; const up = (n.hi[t] - p[1]) * k; let q = { d: up, n: [0, 1, 0] }; if (up > .03 && !(vy < .5 && up < .14)) { const dn = (p[1] - n.lo[t]) * k; if (dn < up) q = { d: dn, n: [0, -1, 0] }; const fx = (p[0] - n.b[0]) / 60 % 1, fz = (p[2] - n.b[1]) / 60 % 1; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const f = a > 0 ? 1 - fx : a < 0 ? fx : b > 0 ? 1 - fz : fz; for (let i = 1; i < 7; i++) { const e = c + i * a + i * b * n.nx; if (e < 0 || e >= n.at.length - 1) break; const d = (i - 1 + f) * .06 * v.sc; if (d >= q.d) break; let in_ = false; for (let u = n.at[e]; u < n.at[e + 1]; u++) if (!n.wet[u] && n.lo[u] < p[1] && n.hi[u] > p[1] + 20) { in_ = true; break; } if (!in_) { q = { d, n: [a * v.c + b * v.sn, 0, -a * v.sn + b * v.c] }; break; } } } }
        if (!best || q.d > best.d) best = q; } }
      return best && { d: Math.min(.3, best.d), n: best.n };
    },
    // Неподвижные коробки рядом. Подвижные соседи попадают в расчёт телами
    boxes(x, y, z, r, b) {
      const L = [], h0 = sc.houseAt(x, z, r); if (h0 && !hot(sc.V.get(h0.id)) && h0.size) { const k = h0.s || 1, h = h0.size.map(v => v * k / 2); L.push({ c: [h0.p[0], h0.p[1] + h[1], h0.p[2]], h, R: yawR(Math.cos(h0.r), Math.sin(h0.r)), id: h0.id }); }
      for (const q of sc.boxesAt(x, z, r)) { if (q.id === b.id || q.y1 < y - r || q.y0 > y + r) continue; if (q.mv && movable(q.id)) { body(q.id); continue; } const e = Math.hypot(q.hw, q.hd); if (Math.abs(q.x - x) > r + e || Math.abs(q.z - z) > r + e) continue; L.push({ c: [q.x, (q.y0 + q.y1) / 2, q.z], h: [q.hw, Math.max(.01, (q.y1 - q.y0) / 2), q.hd], R: yawR(q.c, q.s), id: q.id }); }
      if (sc.vox.C.size) for (let i = Math.floor(x - r); i <= Math.floor(x + r); i++) for (let k = Math.floor(z - r); k <= Math.floor(z + r); k++) for (let j = Math.floor(y - r); j <= Math.floor(y + r); j++) for (const q of sc.vox.get(i, j, k) ? vbox(sc.vox.get(i, j, k)) : []) L.push({ c: [i + (q[0] + q[3]) / 2, j + (q[1] + q[4]) / 2, k + (q[2] + q[5]) / 2], h: [(q[3] - q[0]) / 2, (q[4] - q[1]) / 2, (q[5] - q[2]) / 2], R: [1, 0, 0, 0, 1, 0, 0, 0, 1], id: 'vox' });
      if (!h0) for (const t of sc.trees(x, z)) { if (t.k === 'bush' || t.k === 'drybush' || Math.hypot(t.x - x, t.z - z) > r + 1.5) continue; const g = sc.land.h(t.x, t.z), rk = t.k === 'rock', w = rk ? .25 + t.s * .75 : .2; if (rk && t.s < .45) continue; L.push({ c: [t.x, g + (rk ? t.s * .45 : 2.5), t.z], h: [w, rk ? .2 + t.s * .5 : 2.6, w], R: [1, 0, 0, 0, 1, 0, 0, 0, 1], id: t.id }); } return L;
    },
    ray: (o, d, L, b) => W.ray(o, d, L, { skip: b.id }), unready, near
  };
  return env;
}
