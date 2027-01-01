// Карьер и буровая: что лежит под участком и какой формы яма. Одинаково у всех: считается из зерна мира. Без three.js.
import { baseOf } from '../deep/util.js';
import { ORES, ore } from '../deep/ore.js';
export const CELL = 4, MIN = 12, MAX = 40, LAYER = 1, DRILL = 40; // ячейка копки, м; стороны участка; слой; глубина буровой
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), fl = Math.floor, M = new WeakMap();
const memo = (land, k, f) => { let m = M.get(land); if (!m || m.seed !== land.seed || m.p !== land.p) M.set(land, m = { seed: land.seed, p: land.p, C: new Map() }); if (!m.C.has(k)) { if (m.C.size > 4000) m.C.delete(m.C.keys().next().value); m.C.set(k, f()); } return m.C.get(k); };
// Участок: o.p угол не нужен, середина; w и l кратны 4. e 0..3: с какой стороны въезд (0: к +Z)
export const fit = (x0, z0, x1, z1) => { const s = (a, b) => cl(Math.round(Math.abs(b - a) / CELL), MIN / CELL, MAX / CELL) * CELL, w = s(x0, x1), l = s(z0, z1), g = (a, b, n) => { const q = b < a ? a - n : a; return Math.round(q / 2) * 2; }; const X = g(x0, x1, w), Z = g(z0, z1, l); return { p: [X + w / 2, 0, Z + l / 2], w, l }; };
// План работ: порядок ячеек. Глубже к середине, со стороны въезда пологий спуск для машин
export const planOf = (o, land) => memo(land, ['p', ...o.p, o.w, o.l, o.e].join(), () => {
  const nx = o.w / CELL, nz = o.l / CELL, x0 = o.p[0] - o.w / 2, z0 = o.p[2] - o.l / 2, B = baseOf(land), wl = land.p.water, cells = [], r = o.e || 0;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const ring = Math.min(i, j, nx - 1 - i, nz - 1 - j), x = x0 + i * CELL, z = z0 + j * CELL, h = B.at(fl(x + 2), fl(z + 2)), front = [nz - 1 - j, i, j, nx - 1 - i][r], side = r % 2 ? j : i, mid = (r % 2 ? nz : nx) >> 1; let max = 3 * (ring + 1); if (side === mid) max = Math.min(max, 1.5 * (front + 1)); if (wl != null) max = Math.min(max, Math.floor(h - wl - .6)); cells.push({ i, j, x, z, h, max: Math.max(0, Math.floor(max)) }); }
  // Сначала середина, потом шире: яма растёт воронкой, и до руды доходят быстро
  const D = Math.max(0, ...cells.map(c => c.max)), J = []; cells.forEach((c, k) => { const ring = Math.min(c.i, c.j, nx - 1 - c.i, nz - 1 - c.j); for (let n = 0; n < c.max; n++) J.push([n - 3 * ring, c.j * nx + (c.j % 2 ? nx - 1 - c.i : c.i), k * 64 + n]); }); J.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]); const jobs = J.map(q => q[2]);
  return { nx, nz, x0, z0, cells, jobs, deep: D };
});
// Сколько снято в каждой ячейке после d работ
export const depths = (P, d) => { const a = new Uint8Array(P.cells.length), n = Math.min(d, P.jobs.length); for (let i = 0; i < n; i++) a[P.jobs[i] >> 6]++; return a; };
export const RICH = 3; // машина выбирает руду из всей ячейки чисто, руками столько не взять
const soil = (land, n) => n < 2 ? land.p.surf === 'sand' || land.p.dune ? { sa: 4 } : { ze: 4 } : { cb: 3 };
// Добыча одной работы карьера: ячейка 4×4×1 м
export const pitYield = (o, land, d) => { const P = planOf(o, land), q = P.jobs[d]; if (q == null) return null; return memo(land, ['y', o.p[0], o.p[2], o.w, o.l, o.e, d].join(), () => { const c = P.cells[q >> 6], n = q & 63, y = fl(c.h - n - .5), R = { ...soil(land, n) }; for (let i = 0; i < CELL; i++) for (let j = 0; j < CELL; j++) { const k = ore(c.x + i, y, c.z + j, land); if (k) R[k] = (R[k] || 0) + RICH; } return R; }); };
// Добыча метра скважины: столб 5×5 м
export const drillYield = (o, land, d) => { if (d >= DRILL) return null; const x = fl(o.p[0]) - 2, z = fl(o.p[2]) - 2; return memo(land, ['d', x, z, d].join(), () => { const h = baseOf(land).at(x + 2, z + 2), y = fl(h) - 1 - d, R = d < 2 ? { ze: 1 } : { cb: 1 }; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const k = ore(x + i, y, z + j, land); if (k) R[k] = (R[k] || 0) + 2; } return R; }); };
// Разведка: что даст участок целиком
export const survey = (o, land) => memo(land, ['s', o.t, ...o.p, o.w, o.l, o.e].join(), () => { const R = {}; for (let d = 0; ; d++) { const y = o.t === 'pit' ? pitYield(o, land, d) : drillYield(o, land, d); if (!y) return { R, n: d, deep: o.t === 'pit' ? planOf(o, land).deep : DRILL }; for (const k in y) R[k] = (R[k] || 0) + y[k]; } });
export const isOre = k => !!ORES[k];
// Правка земли: яма. d работ уже сделано. Высота между ячейками мягкая, поэтому в карьер можно войти и съехать
export function pitMod(o, land, d) {
  const P = planOf(o, land), A = depths(P, d), at = (i, j) => i < 0 || j < 0 || i >= P.nx || j >= P.nz ? 0 : A[j * P.nx + i], H = new Map(), node = (a, b) => { const k = a * 64 + b; let v = H.get(k); if (v == null) { const i = a >> 1, j = b >> 1; v = a & 1 ? b & 1 ? at(i, j) : (at(i, j) + at(i, j - 1)) / 2 : b & 1 ? (at(i, j) + at(i - 1, j)) / 2 : (at(i, j) + at(i - 1, j) + at(i, j - 1) + at(i - 1, j - 1)) / 4; if (!a || !b || a === P.nx * 2 || b === P.nz * 2) v = 0; H.set(k, v); } return v; };
  const dep = (x, z) => { const u = (x - P.x0) / 2, v = (z - P.z0) / 2; if (u < 0 || v < 0 || u > P.nx * 2 || v > P.nz * 2) return 0; const a = Math.min(P.nx * 2 - 1, fl(u)), b = Math.min(P.nz * 2 - 1, fl(v)), p = u - a, q = v - b; return (node(a, b) * (1 - p) + node(a + 1, b) * p) * (1 - q) + (node(a, b + 1) * (1 - p) + node(a + 1, b + 1) * p) * q; };
  const inn = (x, z, r = 0) => x > P.x0 - 1.5 - r && z > P.z0 - 1.5 - r && x < P.x0 + o.w + 1.5 + r && z < P.z0 + o.l + 1.5 + r, sand = land.p.surf === 'sand' || land.p.dune;
  return { id: o.id, o: 1, at: o.at || 0, key: 'pit' + [P.x0, P.z0, o.w, o.l, o.e, Math.min(d, P.jobs.length)].join(), b: [P.x0 - 2, P.z0 - 2, P.x0 + o.w + 2, P.z0 + o.l + 2], f: (x, z, h) => h - dep(x, z), free: inn, in: (x, z) => inn(x, z), surf: 'dirt', paint: (x, z) => { if (!inn(x, z)) return null; const q = dep(x, z); return q < .05 ? [0x8a7350, .55] : q < 2 ? [sand ? 0xcaa970 : 0x7d5c3c, 1] : [Math.round(q) % 2 ? 0x8d8479 : 0x7b736a, 1]; } };
}
export const cellOfJob = (P, d) => { const q = P.jobs[Math.min(d, P.jobs.length - 1)]; return q == null ? null : P.cells[q >> 6]; };
