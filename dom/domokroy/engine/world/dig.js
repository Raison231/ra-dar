// Под землёй: где есть земля, а где выкопано. Клетки по метру лежат в блоках мира (см. AIR в vox.js), пустоты подвалов и бункеров отдают дома. Без three.js. Метры.
import { idOf } from './vox.js';
const fl = Math.floor, K = (i, j, k) => ((i + 4096) * 8192 + j + 4096) * 8192 + k + 4096, DIR = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
export const DEEP = 40; // глубже не копаем
const inPoly = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if (b > z !== e > z && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
export class Earth {
  constructor(land, vox) { this.land = land; this.vox = vox; this.V = new Map(); this.L = new Map(); this.lamps = []; this.OL = new Map(); this.was = { D: new Map(), C: new Map(), P: new Set() }; }
  // Пустоты дома: [{ pts, y0, y1, open }] в метрах осей дома; o даёт место и поворот
  setVoids(o, list) { if (!list?.length) { const had = this.V.delete(o.id); if (had) this.vv = (this.vv || 0) + 1; return had; } const s = o.s || 1, c = Math.cos(o.r || 0), n = Math.sin(o.r || 0), L = list.map(v => { const P = v.pts.map(([x, z]) => [o.p[0] + (x * c + z * n) * s, o.p[2] + (z * c - x * n) * s]), X = P.map(p => p[0]), Z = P.map(p => p[1]); return { id: o.id, P, y0: o.p[1] + v.y0 * s, y1: o.p[1] + v.y1 * s, open: !!v.open, b: [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)] }; }); this.V.set(o.id, L); this.vv = (this.vv || 0) + 1; return true; }
  *voids(x, z, m = 0) { for (const L of this.V.values()) for (const v of L) if (x >= v.b[0] - m && x <= v.b[2] + m && z >= v.b[1] - m && z <= v.b[3] + m) yield v; }
  inVoid(x, y, z) { if (this.V.size) for (const v of this.voids(x, z)) if (y > v.y0 - .02 && (y < v.y1 || v.open) && inPoly(v.P, x, z)) return v; return null; }
  // Готовые пустоты (пещеры): у всех одинаковые, в сеть не пишутся. Мир сам перерисует
  over(id, q) { const L = this.vox.over(id, q); if (q?.lamp?.length) this.OL.set(id, q.lamp); else this.OL.delete(id); this.onOver?.(L); return L.length; }
  get any() { return this.vox.D.size > 0 || this.V.size > 0; }
  near(x, z) { if (this.vox.D.size) for (const a of [-1, 1]) for (const b of [-1, 1]) if (this.vox.cols.has((fl(x + a) >> 3) + ',' + (fl(z + b) >> 3))) return true; if (this.V.size) for (const v of this.voids(x, z, 1)) { void v; return true; } return false; }
  dug(x, y, z) { return this.vox.dug(fl(x), fl(y), fl(z)); }
  solid(x, y, z) { return y < this.land.h(x, z) && !this.dug(x, y, z) && !this.inVoid(x, y, z); }
  // Поверхности в этой точке нет: яма, вход или пандус
  hole(x, z, h = this.land.h(x, z)) { if (this.vox.D.size && this.dug(x, h - .002, z)) return true; if (this.V.size) for (const v of this.voids(x, z)) if (v.open && v.y1 > h - .8 && inPoly(v.P, x, z)) return true; return false; }
  // Опора под ногами: земля или дно выкопанного. null: внутри земли или над пустотой дома, там решает план дома
  floor(x, z, y, step = .5) { const g = this.land.h(x, z); if (!this.any || !this.near(x, z)) return g <= y + step ? g : null; const hole = this.hole(x, z, g); if (!hole && g <= y + step) return g; let j = fl(Math.min(y + step, g - .002)); if (!this.vox.dug(fl(x), j, fl(z))) { if (this.inVoid(x, y + .1, z)) return null; if (!this.vox.dug(fl(x), j - 1, fl(z)) || j > y + step) return null; return j <= y + step ? Math.min(j, g) : null; } const i = fl(x), k = fl(z); let n = 0; while (this.vox.dug(i, j, k) && n++ < 64) j--; return Math.min(j + 1, g); }
  hit(x, z, y0, y1, r) { if (!this.any || !this.near(x, z)) return false; const n = Math.max(1, Math.ceil((y1 - y0) / .7)); for (let a = 0; a < 9; a++) { const q = a * Math.PI / 4, X = a === 8 ? x : x + Math.cos(q) * r, Z = a === 8 ? z : z + Math.sin(q) * r, h = this.land.h(X, Z); for (let i = 0; i <= n; i++) { const y = y0 + (y1 - y0) * i / n; if (y < h && !this.dug(X, y, Z) && !this.inVoid(X, y, Z)) return true; } } return false; }
  // Луч под поверхностью от точки t. surf(o, d, max): луч по рельефу. thru: сквозь землю до первой пустоты
  ray(o, d, max, surf, thru) {
    const at = t => [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t]; let t = 0, L = null, t0 = 0; if (o[1] >= this.land.h(o[0], o[2])) { L = surf(o, d, max); if (!L || !this.any) return L; if (!thru && !this.hole(L.p[0], L.p[2])) return L; t = L.d + .01; } else if (!this.any) return null; const ST = thru && L ? .12 : .07; let pt = Math.max(0, t - .02), skip = !!(thru && L), lim = L ? Math.min(max, t + 90) : Math.min(max, 90);
    for (; t <= lim; t += ST) { const p = at(t), up = p[1] >= this.land.h(p[0], p[2]); if (up) { if (skip) return L; const q = this.ray(at(t + .05), d, max - t - .05, surf, 0); return q && { ...q, d: q.d + t + .05 }; } const s = !this.dug(...p) && !this.inVoid(...p); if (skip) { if (s || this.full(...p)) { pt = t; continue; } skip = false; t0 = t; } if (!s) { pt = t; continue; } let a = pt, b = t; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (this.solid(...at(m))) b = m; else a = m; } const P = at(a), Q = at(b + 1e-4), A = P.map(fl), B = Q.map(fl), n = [0, 0, 0]; let ax = -1, be = 9; for (let i = 0; i < 3; i++) if (A[i] !== B[i]) { const e = Math.abs(P[i] - Math.round(P[i])); if (e < be) { be = e; ax = i; } } if (ax < 0 || this.inVoid(...P)) ax = d[1] < -.5 ? 1 : Math.abs(d[0]) > Math.abs(d[2]) ? 0 : 2; n[ax] = d[ax] > 0 ? -1 : 1; if (!L && a <= 0) return null; return { d: a, p: P, n, id: null, k: 'land', under: 1, c: B, t0 }; }
    return skip ? L : null;
  }
  full(x, y, z) { const c = this.vox.get(fl(x), fl(y), fl(z)); return !!c && c[2] === 'C'; }
  owners(x, y, z) { const o = []; if (this.V.size) for (const v of this.voids(x, z)) if (y > v.y0 - .1 && (y < v.y1 || v.open) && !o.includes(v.id) && inPoly(v.P, x, z)) o.push(v.id); return o; }
  low(id) { const L = this.V.get(id); return L ? Math.min(...L.map(v => v.y0)) : null; }
  // ---------- свет: небо сверху и светильники, расходится по клеткам ----------
  cell(i, j, k) { const a = this.L.get(K(i >> 3, j >> 3, k >> 3)); return a ? a[(j & 7) * 64 + (k & 7) * 8 + (i & 7)] : 0; }
  lit(i, j, k) { if (!this.vox.dug(i, j, k)) return null; const v = this.cell(i, j, k); return [(v >> 4) / 15, (v & 15) / 15]; }
  sky(x, y, z) { if (y >= this.land.h(x, z)) return 1; if (this.dug(x, y, z)) return (this.cell(fl(x), fl(y), fl(z)) >> 4) / 15; return this.inVoid(x, y, z)?.open ? .7 : 0; }
  // Возвращает номера кусков, где свет изменился. Считаем только рядом с изменённым: свет уходит не дальше 15 м вбок и падает вниз
  relight(all) {
    const V = this.vox, W = this.was, LP = new Map(), ch = new Set(), tch = id => { const [i, , k] = id.slice(2).split(',').map(Number); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) ch.add((i + a) * 8192 + k + b); };
    for (const l of [this.lamps, ...this.OL.values()]) for (const [x, y, z, p] of l) LP.set(fl(x) + ',' + fl(y) + ',' + fl(z), [fl(x), fl(y), fl(z), p || 13]);
    const dC = new Map(); for (const [id, a] of V.D) { const c = V.C.get(id); dC.set(id, c); if (all || W.D.get(id) !== a || W.C.get(id) !== c) tch(id); } const gone = []; for (const id of W.D.keys()) if (!V.D.has(id)) { tch(id); gone.push(id); }
    const lk = new Set([...LP].map(([k, l]) => k + ':' + l[3])), lt = k => { const [x, y, z] = k.split(':')[0].split(',').map(Number); tch(idOf(x, y, z)); }; for (const k of lk) if (!W.P.has(k)) lt(k); for (const k of W.P) if (!lk.has(k)) lt(k); this.was = { D: new Map(V.D), C: dC, P: lk }; for (const id of gone) { const [i, j, k] = id.slice(2).split(',').map(Number); this.L.delete(K(i, j, k)); } if (!ch.size) return gone;
    const D = new Map(), C = new Map(), N = new Map(), R = []; for (const [id, a] of V.D) { const [i, j, k] = id.slice(2).split(',').map(Number); if (!ch.has(i * 8192 + k)) continue; const q = K(i, j, k); R.push([id, a, i * 8, j * 8, k * 8]); D.set(q, a); C.set(q, V.C.get(id)); N.set(q, { id, a: new Uint8Array(512) }); }
    const Q = [[], []], full = c => c && c[2] === 'C' && !c.startsWith('gl') && !c.startsWith('lm'), put = (s, x, y, z, v) => { const q = K(x >> 3, y >> 3, z >> 3), e = (y & 7) * 64 + (z & 7) * 8 + (x & 7), d = D.get(q); if (!d || !d[e]) return; if (full(C.get(q)?.[e])) return; const a = N.get(q).a, w = a[e], o = s ? w & 15 : w >> 4; if (o >= v) return; a[e] = s ? w & 240 | v : v << 4 | w & 15; Q[s].push(x, y, z, v); };
    for (const [id, a, i, j, k] of R) { const cb = V.C.get(id); for (let e = 0; e < 512; e++) { if (a[e]) { const x = i + (e & 7), y = j + (e >> 6), z = k + (e >> 3 & 7); if (!V.dug(x, y + 1, z) && y + 1 >= this.land.h(x + .5, z + .5) - .1 && !full(V.get(x, y + 1, z))) { for (let n = y; n > y - 48 && V.dug(x, n, z) && !full(V.get(x, n, z)); n--) put(0, x, n, z, 15); } } if (cb?.[e]?.startsWith('lm')) { const x = i + (e & 7), y = j + (e >> 6), z = k + (e >> 3 & 7); put(1, x, y, z, 15); for (const d of DIR) put(1, x + d[0], y + d[1], z + d[2], 15); } }
      for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const a0 = (i >> 3) + di, k0 = (k >> 3) + dk; if (ch.has(a0 * 8192 + k0)) continue; const o = this.L.get(K(a0, j >> 3, k0)), co = V.C.get(`v:${a0},${j >> 3},${k0}`); if (!o) continue; for (let y = 0; y < 8; y++) for (let t = 0; t < 8; t++) { const nx = di ? di > 0 ? 0 : 7 : t, nz = dk ? dk > 0 ? 0 : 7 : t, v = o[y * 64 + nz * 8 + nx], x = i + (di ? 7 - nx : t), z = k + (dk ? 7 - nz : t); if (v >> 4 > 1) put(0, x, j + y, z, (v >> 4) - 1); if ((v & 15) > 1) put(1, x, j + y, z, co?.[y * 64 + nz * 8 + nx]?.startsWith('lm') ? 15 : (v & 15) - 1); } } }
    for (const [x, y, z, p] of LP.values()) put(1, x, y, z, Math.max(1, Math.min(15, p)));
    for (const s of [0, 1]) { const q = Q[s]; for (let i = 0; i < q.length; i += 4) { const v = q[i + 3] - 1; if (v < 1) continue; for (const d of DIR) put(s, q[i] + d[0], q[i + 1] + d[1], q[i + 2] + d[2], v); } }
    const out = gone; for (const [q, { id, a }] of N) { const w = this.L.get(q); if (!w || w.some((v, i) => v !== a[i])) { out.push(id); this.L.set(q, a); } } return out;
  }
  // ---------- планы раскопок: { air: [[x,y,z]], put: [[x,y,z,код]], box: [[x0,y0,z0,x1,y1,z1]] } ----------
  under(x, y, z) { return y < this.land.h(x + .5, z + .5) - .02; }
}
const key = (x, y, z) => x + ',' + y + ',' + z;
// Собрать план: вынуть коробки, обложить стены материалом m, повесить светильники каждые lamp м
export function plan(E, boxes, { m = '', lamp = 0, steps = [] } = {}) {
  const A = new Map(), P = new Map(); for (const [x0, y0, z0, x1, y1, z1] of boxes) for (let x = x0; x < x1; x++) for (let y = y0; y < y1; y++) for (let z = z0; z < z1; z++) if (E.under(x, y, z)) A.set(key(x, y, z), [x, y, z]);
  const st = new Map(steps.map(s => [key(s[0], s[1], s[2]), s])), old = (x, y, z) => E.vox.dug(x, y, z); if (m) for (const [x, y, z] of A.values()) for (const d of DIR) { const q = [x + d[0], y + d[1], z + d[2]], k = key(...q); if (A.has(k) || P.has(k) || old(...q) || st.has(k) || !E.under(...q) || q[1] + 1 > E.land.h(q[0] + .5, q[2] + .5) + .3 || E.inVoid(q[0] + .5, q[1] + .5, q[2] + .5)) continue; P.set(k, [...q, m + 'C0']); }
  if (lamp) for (const [x0, , z0, x1, y1, z1] of boxes) { const ax = x1 - x0 >= z1 - z0, n = ax ? x1 - x0 : z1 - z0, w = ax ? z1 - z0 : x1 - x0, R = w > 5 ? [1, w - 2] : [w >> 1]; for (let a = Math.min(lamp >> 1, n >> 1); a < n; a += lamp) for (const b of R) { const q = [x0 + (ax ? a : b), y1, z0 + (ax ? b : a)], k = key(...q); if (!A.has(k) && !old(...q) && E.under(...q)) P.set(k, [...q, 'lmC0']); } }
  for (const [k, s] of st) { A.delete(k); P.set(k, s); } return { air: [...A.values()], put: [...P.values()], box: boxes };
}
const box = (x0, y0, z0, x1, y1, z1) => [Math.min(x0, x1), y0, Math.min(z0, z1), Math.max(x0, x1) + 1, y1, Math.max(z0, z1) + 1];
export const DIRS = [[0, -1], [-1, 0], [0, 1], [1, 0]]; // r четверть оборота → куда
const back = f => f[1] > 0 ? 0 : f[1] < 0 ? 2 : f[0] > 0 ? 1 : 3; // высокая сторона ступени позади спуска
// Спуск: w ширина, dep глубина, f направление. ramp: въезд для машин 1:4
export function stairs(E, [x, , z], f, { dep = 4, w = 2, m = 'co', ramp = 0, T = null } = {}) {
  const top = T ?? Math.round(E.land.h(x + .5, z + .5)), s = [-f[1], f[0]], B = [], S = [], R = back(f), n = ramp ? dep * 4 : dep, hh = ramp ? 4 : 3, at = (a, b) => [x + f[0] * a + s[0] * b, z + f[1] * a + s[1] * b], row = (a, y) => { const p = at(a, 0), q = at(a, w - 1); B.push(box(p[0], y, p[1], q[0], y + hh + (ramp ? 1 : 1), q[1])); };
  for (let a = 0; a < n; a++) { const y = top - 1 - (ramp ? a >> 2 : a); row(a, y); for (let b = 0; b < w; b++) { const p = at(a, b); S.push([p[0], y, p[1], (m || 'co') + (ramp ? 'EDBA'[a & 3] : 'T') + R]); } } const e0 = at(n, 0), e1 = at(n + (ramp ? 3 : 1), w - 1); B.push(box(e0[0], top - dep, e0[1], e1[0], top - dep + hh, e1[1])); const mid = at(n + (ramp ? 4 : 2), 0); return { boxes: B, steps: S, end: [mid[0], top - dep, mid[1]], y: top - dep };
}
// Ход от a до b на уровне y, с одним поворотом
export function tunnel(a, b, y, w = 2, h = 3) { const q = w >> 1, e = w - q - 1, L = [], X = Math.abs(b[0] - a[0]) >= Math.abs(b[2] - a[2]), c = X ? [b[0], a[2]] : [a[0], b[2]], seg = (p, r) => L.push(box(Math.min(p[0], r[0]) - q, y, Math.min(p[1], r[1]) - q, Math.max(p[0], r[0]) + e, y + h, Math.max(p[1], r[1]) + e)); seg([a[0], a[2]], c); if (c[0] !== b[0] || c[1] !== b[2]) seg(c, [b[0], b[2]]); return L; }
// Готовый бункер: спуск, тамбур, зал, две комнаты
export function bunker(E, at, f, { dep = 6, m = 'co' } = {}) { const s = [-f[1], f[0]], d = stairs(E, at, f, { dep, m }), [x, y, z] = d.end, P = (a, b) => [x + f[0] * a + s[0] * b, z + f[1] * a + s[1] * b], bx = (a0, b0, a1, b1, h = 3) => { const p = P(a0, b0), q = P(a1, b1); return box(p[0], y, p[1], q[0], y + h, q[1]); }; return { boxes: [...d.boxes, bx(0, 0, 1, 1), bx(3, -3, 10, 4), bx(2, 0, 2, 0, 2), bx(4, 6, 9, 10), bx(6, 5, 6, 5, 2), bx(4, -9, 9, -5), bx(6, -4, 6, -4, 2)], steps: d.steps, end: P(6, 0), y }; }
export { idOf };
