// Ограждения вдоль дорог: отбойник, бетонный барьер, стенка, балюстрада, изгородь, забор, канат, столбики, шины, неон. Одна сетка на дорогу.
import * as T from '../../lib/three.module.min.js';
import { LIFT, KERB } from '../../engine/roads/net.js';
const c3 = h => { const c = new T.Color(h); return [c.r, c.g, c.b]; }, K = { steel: c3('#aeb4b8'), post: c3('#7e8488'), conc: c3('#b3afa6'), stone: c3('#8f887d'), pale: c3('#d9d2c3'), wood: c3('#8a623f'), green: c3('#4c7434'), white: c3('#ececec'), red: c3('#c23026'), black: c3('#222326'), gold: c3('#c9a24a'), rope: c3('#b79a6b'), cyan: c3('#25d4ff') };
class Mesh { // копилка граней
  constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
  quad(a, b, c, d, col) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1, k = this.p.length / 3; for (const q of [a, b, c, d]) { this.p.push(...q); this.n.push(n[0] / l, n[1] / l, n[2] / l); this.c.push(...col); } this.i.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  // профиль [[вбок, вверх], …] вдоль линии точек с осями
  sweep(L, P, col, close) { const n = P.length, at = (q, [a, b]) => [q.x + q.nx * a, q.y + b, q.z + q.nz * a]; for (let i = 1; i < L.length; i++) for (let j = 0; j < (close ? n : n - 1); j++) { const a = P[j], b = P[(j + 1) % n], A = L[i - 1], B = L[i]; this.quad(at(A, a), at(A, b), at(B, b), at(B, a), typeof col === 'function' ? col(i, j) : col); } if (close) for (const [q, r] of [[L[0], 1], [L.at(-1), 0]]) for (let j = 1; j < n - 1; j++) { const t = [P[0], P[j], P[j + 1]].map(v => at(q, v)); if (r) t.reverse(); this.quad(t[0], t[1], t[2], t[2], typeof col === 'function' ? col(0, 1) : col); } }
  box(q, a, w, h, d, y, col) { const f = (i, j, k) => [q.x + q.nx * (a + i * w / 2) + q.nz * k * d / 2, q.y + y + j * h, q.z + q.nz * (a + i * w / 2) - q.nx * k * d / 2], v = (i, j, k) => f(i, j, k); this.quad(v(-1, 1, 1), v(1, 1, 1), v(1, 1, -1), v(-1, 1, -1), col); this.quad(v(-1, 0, 1), v(1, 0, 1), v(1, 1, 1), v(-1, 1, 1), col); this.quad(v(1, 0, -1), v(-1, 0, -1), v(-1, 1, -1), v(1, 1, -1), col); this.quad(v(1, 0, 1), v(1, 0, -1), v(1, 1, -1), v(1, 1, 1), col); this.quad(v(-1, 0, -1), v(-1, 0, 1), v(-1, 1, 1), v(-1, 1, -1), col); }
  geo() { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setIndex(this.p.length / 3 > 65535 ? new T.Uint32BufferAttribute(this.i, 1) : new T.Uint16BufferAttribute(this.i, 1)); g.computeBoundingSphere(); return g; }
}
const rc = (w, h, y = 0, a = 0) => [[a + w / 2, y], [a + w / 2, y + h], [a - w / 2, y + h], [a - w / 2, y]], JER = [[.3, 0], [.28, .1], [.12, .32], [.08, .82], [-.08, .82], [-.12, .32], [-.28, .1], [-.3, 0]], each = (L, g, f) => { let d = g * .5; for (let i = 1; i < L.length; i++) { const A = L[i - 1], B = L[i], l = Math.hypot(B.x - A.x, B.z - A.z); while (d <= l) { const t = d / l, q = {}; for (const k in A) q[k] = A[k] + (B[k] - A[k]) * t; f(q); d += g; } d -= l; } };
// a: ось стороны, наружу +
const beam = (M, L, s) => { M.sweep(L, [[0, .46], [s * -.05, .52], [0, .6], [s * -.05, .68], [0, .75]], K.steel); each(L, 2, q => M.box(q, s * .07, .1, .78, .12, -.1, K.post)); };
const KIT = {
  rail: beam, rail2: (M, L) => { beam(M, L, 1); beam(M, L, -1); },
  jersey: (M, L) => M.sweep(L, JER, K.conc, 1),
  stone: (M, L) => { M.sweep(L, rc(.42, .62, -.15), (i, j) => K.stone.map(v => v * (.82 + ((i * 37 + j * 11) % 10) * .03)), 1); M.sweep(L, rc(.52, .08, .47), K.stone.map(v => v * 1.15), 1); },
  bal: (M, L) => { M.sweep(L, rc(.26, .22, -.1), K.pale, 1); M.sweep(L, rc(.3, .1, .86), K.pale, 1); each(L, .38, q => { M.box(q, 0, .11, .76, .11, .1, K.pale); M.box(q, 0, .17, .22, .17, .3, K.pale); }); each(L, 4.5, q => M.box(q, 0, .36, 1.12, .36, -.05, K.pale)); },
  hedge: (M, L) => { const Q = []; each(L, .55, q => Q.push(q)); if (!Q.length) return; Q.unshift(L[0]); Q.push(L.at(-1)); const P = [[.34, -.1], [.4, .42], [.33, .8], [0, .93], [-.33, .8], [-.4, .42], [-.34, -.1]], r = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5; return v - Math.floor(v) - .5; }, V = Q.map(q => P.map(([a, y], j) => { const k = a + r(q.x + j, q.z) * .13; return [q.x + q.nx * k, q.y + y + (j % 6 ? r(q.z, q.x + j) * .12 : 0), q.z + q.nz * k]; })); for (let i = 1; i < V.length; i++) for (let j = 0; j < 6; j++) M.quad(V[i - 1][j], V[i - 1][j + 1], V[i][j + 1], V[i][j], K.green.map(v => v * (.85 + r(i, j * 3 + Q[i].x) * .6))); },
  wood: (M, L) => { for (const y of [.42, .88]) M.sweep(L, rc(.05, .13, y), K.wood, 1); each(L, 2.2, q => M.box(q, 0, .12, 1.25, .12, -.1, K.wood.map(v => v * .8))); },
  rope: (M, L) => { each(L, 2, q => M.box(q, 0, .1, 1.02, .1, 0, K.wood)); for (const y of [.5, .88]) M.sweep(L, rc(.035, .035, y), K.rope, 1); },
  posts: (M, L) => { each(L, 1.8, q => { M.box(q, 0, .24, .04, .24, 0, K.gold); M.box(q, 0, .05, .95, .05, 0, K.gold); M.box(q, 0, .09, .09, .09, .95, K.gold); }); M.sweep(L, rc(.045, .06, .78), K.red, 1); },
  mark: (M, L) => each(L, 14, q => { M.box(q, 0, .1, .95, .05, -.05, K.white); M.box(q, 0, .104, .14, .054, .66, K.black); M.box(q, 0, .108, .07, .058, .7, K.red); }),
  tape: (M, L) => { each(L, 4, q => M.box(q, 0, .05, 1.1, .05, -.1, K.wood)); M.sweep(L, [[0, .82], [0, .92]], i => i % 2 ? K.red : K.white); M.sweep(L, [[0, .92], [0, .82]], i => i % 2 ? K.red : K.white); },
  tyre: (M, L) => { let n = 0; each(L, .6, q => { const c = n++ % 8 < 4 ? K.white : K.red, r = .29, ring = (y, k) => Array.from({ length: 9 }, (_, i) => { const a = i / 8 * 6.2832; return [q.x + Math.cos(a) * r * k, q.y + y, q.z - Math.sin(a) * r * k]; }); for (let y = 0; y < 3; y++) { const a = ring(y * .23 - .03, .86), b = ring(y * .23 + .085, 1), d = ring(y * .23 + .2, .86), e = ring(y * .23 + .2, .5), k = y === 2 ? c : K.black; for (let i = 0; i < 8; i++) { M.quad(a[i], a[i + 1], b[i + 1], b[i], k); M.quad(b[i], b[i + 1], d[i + 1], d[i], k); if (y === 2) M.quad(d[i], d[i + 1], e[i + 1], e[i], k); } } }); },
  neon: (M, L) => M.sweep(L, rc(.07, .07, .1), K.cyan, 1)
};
const DBL = new Set(['rail', 'rail2']);
export class Sides {
  constructor(G) { this.G = G; this.M = new Map(); const o = { vertexColors: true, roughness: .8 }; this.m = new T.MeshStandardMaterial({ ...o }); this.d = new T.MeshStandardMaterial({ ...o, side: T.DoubleSide, roughness: .45, metalness: .35 }); this.g = new T.MeshBasicMaterial({ vertexColors: true }); }
  // true: всё готово; иначе продолжим в следующем кадре
  update(all) {
    const N = this.G.land.net; if (this.v === N.v && this.ok) return true; const R = new Map(N.R.filter(r => r.k.rail && r.o.dec !== 0).map(r => [r.id, r])); for (const [id, o] of this.M) if (!R.has(id)) { this.drop(o); this.M.delete(id); } const t0 = performance.now(); let n = 0; this.v = N.v; this.ok = false;
    for (const r of R.values()) { let h = r.key + r.o.t + r.w; for (let i = 0; i <= r.yn; i += 2) h += r.Y[i].toFixed(2); h += JSON.stringify(r.iv) + N.R.length; const o = this.M.get(r.id); if (o?.h === h) continue; if (!all && n && performance.now() - t0 > 6) return false; n++; if (o) this.drop(o); this.M.set(r.id, this.make(N, r, h)); } this.ok = true; return true;
  }
  // Куски вдоль дороги, где ничего не мешает
  runs(N, r, d, side) {
    const out = [], h = this.G.land.h0, st = 1, n = Math.max(1, Math.ceil(r.len / st)), up = Math.abs(d) < r.w && r.k.md ? KERB : 0; let L = null, last = null; for (let i = 0; i <= n; i++) { const s = r.len * i / n, [x, z] = N.at(r, s), [tx, tz] = N.dir(r, s), nx = tz * side, nz = -tx * side, X = x + nx * d, Z = z + nz * d; let ok = !r.iv.some(v => s > v[0] - (d ? .4 : 5.6) && s < v[1] + (d ? .4 : 5.6)); if (ok && d) { const f = N.field(X, Z, {}); if (f && (d > r.w ? f.Da < Math.min(.15, d - r.w - .1) || N.free(X, Z) < .5 : f.ri !== r.i + 1)) ok = false; } const q = { x: X, y: h(X, Z) + (d < r.w + .05 ? LIFT : 0) + up, z: Z, nx, nz, tx, tz }; if (!ok) { if (L?.length > 1) out.push(L); L = last = null; continue; } if (!L) L = [q]; else if (i === n || last && (Math.abs(tx * last.tz - tz * last.tx) > .03 || Math.hypot(X - L.at(-1).x, Z - L.at(-1).z) >= 3 || Math.abs(q.y - last.y) > .08)) L.push(q); last = L.at(-1); } if (L?.length > 1) out.push(L); if (side < 0) for (const l of out) l.reverse(); return out;
  }
  make(N, r, h) {
    const [t, d, mid] = r.k.rail, o = { h, o: [] }, add = (t, L, s) => { if (!L.length) return; const M = new Mesh(); for (const l of L) for (const q of s) KIT[t](M, l, q); if (!M.i.length) return; const m = new T.Mesh(M.geo(), t === 'neon' ? this.g : DBL.has(t) ? this.d : this.m); m.castShadow = t !== 'neon'; m.receiveShadow = true; m.matrixAutoUpdate = false; this.G.roads.add(m); o.o.push(m); };
    const e = r.w + r.wk + (d ?? .6); for (const s of [1, -1]) add(t, this.runs(N, r, e, s), [1]); if (mid) add(mid, this.runs(N, r, 0, 1), [1]); return o;
  }
  drop(o) { for (const m of o.o) { m.geometry.dispose(); m.removeFromParent(); } }
  dispose() { for (const o of this.M.values()) this.drop(o); this.M.clear(); this.m.dispose(); this.d.dispose(); this.g.dispose(); }
}
