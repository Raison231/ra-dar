// Земля мира: природный рельеф плюс всё, что с ней сделали люди (холмы, площадки под домами, дороги). Без three.js. Метры.
// Высоты живут на сетке 2 м, между узлами два треугольника: ровно то, что видно на экране, поэтому ноги и колёса не тонут.
import { placeOf, baseH, sm, mix, cl, hash } from './places.js';
export const G = 2, N = 32, CH = G * N; // шаг сетки, клеток в куске, кусок 64 м
const BK = 32;
export class Land {
  constructor(meta) { this.p = placeOf(meta.place); this.seed = +meta.seed || 1; this.C = new Map(); this.M = new Map(); this.grid = new Map(); this.v = this.vh = 0; this.trees = new Map(); }
  // mods: [{ id, key, o:1|2|3, b:[x0,z0,x1,z1], f(x,z,h) → h, free? }]. Возвращает изменившиеся прямоугольники
  set(mods) {
    const nw = new Map(mods.map(m => [m.id, m])), D = []; for (const [id, m] of this.M) if (nw.get(id)?.key !== m.key) D.push(Object.assign(m.b, { f: !!m.f || !!m.surf || !!m.paint })); for (const [id, m] of nw) if (this.M.get(id)?.key !== m.key) D.push(Object.assign(m.b, { f: !!m.f || !!m.surf || !!m.paint })); if (!D.length) return D;
    this.M = nw; this.grid.clear(); for (const m of mods) for (let i = Math.floor(m.b[0] / BK); i <= Math.floor(m.b[2] / BK); i++) for (let j = Math.floor(m.b[1] / BK); j <= Math.floor(m.b[3] / BK); j++) { const k = i + ',' + j; (this.grid.get(k) || this.grid.set(k, []).get(k)).push(m); } for (const l of this.grid.values()) l.sort((a, b) => a.o - b.o || a.at - b.at);
    for (const [k, c] of this.C) if (D.some(b => b[2] > c.x - G && b[0] < c.x + CH + G && b[3] > c.z - G && b[1] < c.z + CH + G)) this.C.delete(k); this.v++; if (D.some(b => b.f)) this.vh = this.v; return D;
  }
  at(x, z) { return this.grid.get(Math.floor(x / BK) + ',' + Math.floor(z / BK)) || []; }
  raw(x, z, top = 9) { let h = baseH(this.p, this.seed, x, z); for (const m of this.at(x, z)) if (m.f && m.o <= top && x >= m.b[0] && x <= m.b[2] && z >= m.b[1] && z <= m.b[3]) h = m.f(x, z, h); return h; }
  chunk(i, j) { const k = i + ',' + j; let c = this.C.get(k); if (!c) { const W = N + 1, H = new Float32Array(W * W), x = i * CH, z = j * CH; for (let b = 0; b < W; b++) for (let a = 0; a < W; a++) H[b * W + a] = this.raw(x + a * G, z + b * G); this.C.set(k, c = { H, x, z, i, j }); if (this.C.size > 1400) for (const q of this.C.keys()) { this.C.delete(q); if (this.C.size < 1000) break; } } return c; }
  h(x, z) { const i = Math.floor(x / CH), j = Math.floor(z / CH), c = this.chunk(i, j), u = (x - c.x) / G, v = (z - c.z) / G, a = Math.min(N - 1, u | 0), b = Math.min(N - 1, v | 0), W = N + 1, o = b * W + a, H = c.H, p = u - a, q = v - b; return p + q <= 1 ? H[o] + (H[o + 1] - H[o]) * p + (H[o + W] - H[o]) * q : H[o + W + 1] + (H[o + W] - H[o + W + 1]) * (1 - p) + (H[o + 1] - H[o + W + 1]) * (1 - q); }
  n(x, z) { const e = .8, a = this.h(x - e, z) - this.h(x + e, z), b = this.h(x, z - e) - this.h(x, z + e), l = Math.hypot(a, 2 * e, b); return [a / l, 2 * e / l, b / l]; }
  // Занято ли место чем-то построенным: дикая природа туда не сажается
  busy(x, z, r = 0) { if (this.hole?.(x, z, r)) return this; for (const m of this.at(x, z)) if (m.free && m.free(x, z, r)) return m; return null; }
  surf(x, z) { const m = this.at(x, z).filter(q => q.surf && q.in(x, z)).at(-1); if (m) return m.surf; const p = this.p; if (p.water != null && p.col.sand && this.h(x, z) < p.water + 1.2) return 'sand'; return p.surf; }
  // Насыпной материал: правка с paint(x, z) → [цвет, сила 0..1]. Сначала старые, поверх новые
  paints(x, z) { let L = null; for (const m of this.at(x, z)) if (m.paint && x >= m.b[0] && x <= m.b[2] && z >= m.b[1] && z <= m.b[3]) { const q = m.paint(x, z); if (q?.[1] > 0) (L ||= []).push(q); } return L; }
  // Дикая природа куска: [{k, x, z, s, r, c}]. Одинакова у всех
  wild(i, j) {
    const k = i + ',' + j; let L = this.trees.get(k); if (!L) { L = []; const ha = CH * CH / 1e4, S = this.seed * 7 + 11; let q = 0; for (const [t, n] of Object.entries(this.p.trees)) { q++; const m = n * ha, c = Math.floor(m + hash(i, j, S + q)); for (let a = 0; a < c; a++) { const x = (i + hash(i * 911 + a, j, S + q * 3)) * CH, z = (j + hash(i, j * 877 + a, S + q * 3 + 1)) * CH, R = Math.hypot(x, z); if (R < this.p.flat * .62 * (.8 + .5 * hash(a, i, S))) continue; L.push({ k: t, x, z, s: hash(a, i + j, S + q), r: hash(a, i - j, S + q) * 6.28, c: hash(a, j, S + q), id: `w:${i},${j},${L.length}` }); } } this.trees.set(k, L); if (this.trees.size > 900) this.trees.delete(this.trees.keys().next().value); }
    return L.filter(t => !this.busy(t.x, t.z, t.k === 'bush' || t.k === 'rock' ? .5 : 1.5) && !(this.p.water != null && this.h(t.x, t.z) < this.p.water + (t.k === 'rock' ? -1 : .7)));
  }
}
// ---------- из объектов мира в правки земли ----------
const box = (x, z, r) => [x - r, z - r, x + r, z + r];
export function padMod(o, w, l, { y = o.p[1], m = 1.4, fade = 5, surf } = {}) { // ровная площадка w×l
  const r = o.r || 0, c = Math.cos(r), s = Math.sin(r), [x0, , z0] = o.p, d = (x, z) => { const a = x - x0, b = z - z0, u = Math.abs(a * c - b * s) - w / 2, v = Math.abs(a * s + b * c) - l / 2; return u > 0 && v > 0 ? Math.hypot(u, v) : Math.max(u, v); }, R = Math.hypot(w, l) / 2 + m + fade + G; return { id: o.id, o: 3, at: o.at || 0, key: [x0, y, z0, r, w, l, surf].join(), b: box(x0, z0, R), f: (x, z, h) => { const q = d(x, z); return q >= m + fade ? h : mix(y, h, sm(m, m + fade, q)); }, free: (x, z, k) => d(x, z) < m + k, in: (x, z) => d(x, z) <= 0, surf };
}
export function zoneMod(o, w, l, surf) { const q = padMod(o, w, l, { m: .4 }); return { ...q, o: 4, f: null, surf }; }
export function landMod(o) { const [x0, y, z0] = o.p, R = cl(+o.R || 6, 1, 90), d = +o.d || 0, lv = o.lv, hard = cl(o.hard ?? .35, 0, .95); return { id: o.id, o: 1, at: o.at || 0, key: [x0, y, z0, R, d, lv, hard].join(), b: box(x0, z0, R + G), f: (x, z, h) => { const q = Math.hypot(x - x0, z - z0) / R; if (q >= 1) return h; const k = 1 - sm(hard, 1, q); return lv ? mix(h, y, k) : h + d * k; } }; }
export function clearMod(o) { const [x0, , z0] = o.p, R = +o.R || 8; return { id: o.id, o: 5, at: 0, key: [x0, z0, R].join(), b: box(x0, z0, R + G), free: (x, z) => Math.hypot(x - x0, z - z0) < R }; }
// Дорога: полотно повторяет сглаженный рельеф, поперёк ровное
export const smooth = (pts, step = 2) => { if (pts.length < 3) { const o = []; for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let k = i > 1 ? 1 : 0; k <= n; k++) o.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); } return o; } const o = []; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2, n = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / step)); for (let k = i ? 1 : 0; k <= n; k++) { const t = k / n, f = a => { const m1 = (p2[a] - p0[a]) * .5, m2 = (p3[a] - p1[a]) * .5, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * p1[a] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[a] + (t3 - t2) * m2; }; o.push([f(0), f(1)]); } } return o; };
export const lineOf = o => smooth(o.sharp ? [o.pts[0], ...o.pts.slice(1)] : o.pts).filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > .05);
export function roadMod(o, land, { w = o.w || 6, flat = 1, surf = 'asphalt' } = {}) {
  const L = lineOf(o), y = L.map(([x, z]) => land.raw(x, z, 1)), Y = y.map((_, i) => { let s = 0, k = 0; for (let j = -6; j <= 6; j++) { const g = 7 - Math.abs(j), q = y[cl(i + j, 0, y.length - 1)]; s += q * g; k += g; } return s / k; }); let b = [1e9, 1e9, -1e9, -1e9]; for (const [x, z] of L) b = [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)]; const m = w / 2 + 6 + G; b = [b[0] - m, b[1] - m, b[2] + m, b[3] + m];
  const near = (x, z) => { let d = 1e9, h = 0; for (let i = 1; i < L.length; i++) { const A = L[i - 1], B = L[i], ux = B[0] - A[0], uz = B[1] - A[1], t = cl(((x - A[0]) * ux + (z - A[1]) * uz) / (ux * ux + uz * uz || 1)), q = Math.hypot(x - A[0] - ux * t, z - A[1] - uz * t); if (q < d) { d = q; h = Y[i - 1] + (Y[i] - Y[i - 1]) * t; } } return [d, h]; };
  return { id: o.id, o: 2, at: o.at || 0, key: JSON.stringify([o.pts, w, surf, flat]) + y.reduce((s, v) => s + Math.round(v * 50), 0), b, f: flat ? (x, z, h) => { const [d, q] = near(x, z), a = w / 2 + 1.2; return d >= a + 4.5 ? h : mix(q, h, sm(a, a + 4.5, d)); } : null, free: (x, z, r) => near(x, z)[0] < w / 2 + .5 + r, in: (x, z) => near(x, z)[0] < w / 2, surf };
}
