// Конвейер между двумя механизмами: прямая лента, повторяет землю. Считается из записей, в сеть идут только номера концов
import { DEF } from '../../engine/mech/sim.js';
import { hopperOf } from './setup.js';
const C = new WeakMap(); export const LONG = 60;
// Где у механизма край в сторону точки
export const port = (o, to) => { const p = o.t === 'pit' ? hopperOf(o) : o.p, d = [to[0] - p[0], to[2] - p[2]], l = Math.hypot(...d) || 1, s = o.t === 'pit' ? [2, 2, 2] : DEF[o.t].size.map(v => v * (o.s || 1)), r = o.t === 'pit' ? 0 : o.r || 0, u = Math.abs(d[0] * Math.cos(r) - d[1] * Math.sin(r)) / l, w = Math.abs(d[0] * Math.sin(r) + d[1] * Math.cos(r)) / l, k = Math.min(s[0] / 2 / (u || 1e-6), s[2] / 2 / (w || 1e-6)); return [p[0] + d[0] / l * k, 0, p[2] + d[1] / l * k]; };
export const spot = o => o.t === 'pit' ? hopperOf(o) : o.p;
export function belt(o, O, land) {
  const a = O.get(o.a), b = O.get(o.b); if (!a || !b || a.t === 'belt' || b.t === 'belt') return null; const A = port(a, spot(b)), B = port(b, spot(a)), dx = B[0] - A[0], dz = B[2] - A[2], L = Math.hypot(dx, dz); if (L < .3 || L > LONG + 10) return null;
  const q = { A, B, L, dist(x, z) { const t = Math.max(0, Math.min(1, ((x - A[0]) * dx + (z - A[2]) * dz) / (L * L))); return Math.hypot(x - A[0] - dx * t, z - A[2] - dz * t); } }; if (!land) return q; const key = land.vh + ':' + [A, B].join(), m = C.get(o); if (m?.key === key) return m.q;
  const n = Math.max(1, Math.ceil(L / 2)), H = []; for (let i = 0; i <= n; i++) H.push(land.h(A[0] + dx * i / n, A[2] + dz * i / n) + .55); for (let k = 0; k < 2; k++) for (let i = 1; i < n; i++) H[i] = Math.max(H[i], (H[i - 1] + H[i + 1]) / 2); // ямки лента проходит мостом
  q.r = Math.atan2(dx, dz); q.H = H; q.seg = []; for (let i = 0; i < n; i++) q.seg.push({ x: A[0] + dx * (i + .5) / n, z: A[2] + dz * (i + .5) / n, y: (H[i] + H[i + 1]) / 2, l: L / n, r: q.r, up: Math.atan2(H[i + 1] - H[i], L / n) });
  q.at = t => { const u = Math.max(0, Math.min(.9999, t)) * n, i = u | 0; return [A[0] + dx * t, H[i] + (H[i + 1] - H[i]) * (u - i), A[2] + dz * t]; }; C.set(o, { key, q }); return q;
}
