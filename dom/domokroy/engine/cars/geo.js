// Сетки деталей: { v: [x,y,z,...], f: [a,b,c,...] }, мм. Ось Y вверх, Z вперёд, X влево (место водителя слева).
import earcut from '../../lib/earcut.js';
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]), dist = (a, b) => len(sub(a, b)), norm = a => mul(a, 1 / (len(a) || 1)), lerp = (a, b, t) => add(a, mul(sub(b, a), t)), mir = p => [-p[0], p[1], p[2]];
export const D = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
export const rot = (p, c, ax, a) => { const q = sub(p, c), k = norm(ax), s = Math.sin(a), o = Math.cos(a); return add(c, add(add(mul(q, o), mul(cross(k, q), s)), mul(k, dot(k, q) * (1 - o)))); };
export const perp = z => norm(cross(Math.abs(z[1]) < .9 ? [0, 1, 0] : [0, 0, 1], z));

export const mesh = () => ({ v: [], f: [] });
export function merge(...L) { const o = mesh(); for (const m of L.flat()) { if (!m) continue; const k = o.v.length / 3; for (const x of m.v) o.v.push(x); for (const i of m.f) o.f.push(i + k); } return o; }
export const map = (m, fn, flip) => { const o = { v: [], f: flip ? [] : m.f.slice() }; for (let i = 0; i < m.v.length; i += 3) o.v.push(...fn([m.v[i], m.v[i + 1], m.v[i + 2]])); if (flip) for (let i = 0; i < m.f.length; i += 3) o.f.push(m.f[i], m.f[i + 2], m.f[i + 1]); return o; };
export const mirror = m => map(m, mir, true), move = (m, d) => map(m, p => add(p, d));
export function volume(m) { let s = 0; const g = i => [m.v[i * 3], m.v[i * 3 + 1], m.v[i * 3 + 2]]; for (let i = 0; i < m.f.length; i += 3) s += dot(g(m.f[i]), cross(g(m.f[i + 1]), g(m.f[i + 2]))); return s / 6; }
export function box(m) { const b = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; for (let i = 0; i < m.v.length; i++) { const k = i % 3; if (m.v[i] < b[0][k]) b[0][k] = m.v[i]; if (m.v[i] > b[1][k]) b[1][k] = m.v[i]; } return b; }
export const mid = m => { const b = box(m); return mul(add(b[0], b[1]), .5); };
// Сварка совпавших точек и удаление вырожденных граней
export function weld(m, e = .002) { const M = new Map(), ix = [], o = mesh(); for (let i = 0; i < m.v.length; i += 3) { const k = Math.round(m.v[i] / e) + ',' + Math.round(m.v[i + 1] / e) + ',' + Math.round(m.v[i + 2] / e); let j = M.get(k); if (j == null) { M.set(k, j = o.v.length / 3); o.v.push(m.v[i], m.v[i + 1], m.v[i + 2]); } ix.push(j); } for (let i = 0; i < m.f.length; i += 3) { const a = ix[m.f[i]], b = ix[m.f[i + 1]], c = ix[m.f[i + 2]]; if (a !== b && b !== c && a !== c) o.f.push(a, b, c); } return o; }
// Число рёбер, у которых нет ровно одной пары: 0 = замкнутое тело
export function open(m) { const E = new Map(); for (let i = 0; i < m.f.length; i += 3) for (let k = 0; k < 3; k++) { const a = m.f[i + k], b = m.f[i + (k + 1) % 3]; E.set(a + '_' + b, (E.get(a + '_' + b) || 0) + 1); } let n = 0; for (const [k, c] of E) { const [a, b] = k.split('_'); if ((E.get(b + '_' + a) || 0) !== c) n++; } return n; }

// Призма по контуру (с отверстиями) в плоскости o,X,Y на толщину t по X×Y
const A2 = p => { let s = 0; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += a[0] * b[1] - b[0] * a[1]; } return s / 2; };
export const area2 = A2;
export function extr(o, X, Y, loops, t) {
  if (typeof loops[0][0] === 'number') loops = [loops]; X = norm(X); Y = norm(Y); const Z = cross(X, Y), L = loops.map((l, i) => (A2(l) > 0) === !i ? l : [...l].reverse()), m = mesh(), flat = [], holes = [];
  L.forEach((l, i) => { if (i) holes.push(flat.length / 2); l.forEach(p => flat.push(...p)); }); const N = flat.length / 2; for (const d of [0, t]) for (let i = 0; i < N; i++) m.v.push(...add(o, add(add(mul(X, flat[i * 2]), mul(Y, flat[i * 2 + 1])), mul(Z, d))));
  const T = earcut(flat, holes, 2); for (let i = 0; i < T.length; i += 3) { let [a, b, c] = [T[i], T[i + 1], T[i + 2]]; if (A2([a, b, c].map(k => [flat[k * 2], flat[k * 2 + 1]])) < 0) [b, c] = [c, b]; m.f.push(a + N, b + N, c + N, a, c, b); }
  let k = 0; for (const l of L) { const n = l.length; for (let i = 0; i < n; i++) { const a = k + i, b = k + (i + 1) % n; m.f.push(a, b, b + N, a, b + N, a + N); } k += n; } if (t < 0) for (let i = 0; i < m.f.length; i += 3) [m.f[i + 1], m.f[i + 2]] = [m.f[i + 2], m.f[i + 1]]; return m;
}
export const circ = (r, n = 24, x = 0, y = 0) => Array.from({ length: n }, (_, i) => [x + r * Math.cos(2 * Math.PI * i / n), y + r * Math.sin(2 * Math.PI * i / n)]);
export const rrect = (w, h, r = 0, n = 4, x = 0, y = 0) => r <= 0 ? [[x - w / 2, y - h / 2], [x + w / 2, y - h / 2], [x + w / 2, y + h / 2], [x - w / 2, y + h / 2]] : [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]].flatMap(([a, b, s]) => Array.from({ length: n + 1 }, (_, i) => { const q = (s + 90 * i / n) * D; return [x + a * (w / 2 - r) + r * Math.cos(q), y + b * (h / 2 - r) + r * Math.sin(q)]; }));
// Брусок с центром c; r скругляет рёбра вдоль оси axis
export function brick(c, [w, h, l], r = 0, axis = 'z') { const [X, Y, a, b, t] = axis === 'z' ? [[1, 0, 0], [0, 1, 0], w, h, l] : axis === 'x' ? [[0, 1, 0], [0, 0, 1], h, l, w] : [[0, 0, 1], [1, 0, 0], l, w, h]; const Z = cross(X, Y); return extr(sub(c, mul(Z, t / 2)), X, Y, rrect(a, b, Math.min(r, a / 2 - .1, b / 2 - .1)), t); }
// Тело вращения: замкнутый профиль [[радиус, вдоль оси]]
export function lathe(c, n, prof, seg = 32) {
  n = norm(n); const X = perp(n), Y = cross(n, X), m = mesh(), K = prof.length; let p = prof; if (A2(p) < 0) p = [...p].reverse();
  for (let i = 0; i < seg; i++) { const a = 2 * Math.PI * i / seg, d = add(mul(X, Math.cos(a)), mul(Y, Math.sin(a))); for (const [r, t] of p) m.v.push(...add(c, add(mul(d, r), mul(n, t)))); }
  for (let i = 0; i < seg; i++) for (let k = 0; k < K; k++) { const a = i * K + k, b = i * K + (k + 1) % K, e = (i + 1) % seg * K, u = e + k, w = e + (k + 1) % K; m.f.push(a, w, b, a, u, w); } return weld(m);
}
export const cyl = (a, b, r, seg = 20, ri = 0, r2 = r) => { const l = dist(a, b); return lathe(a, sub(b, a), ri ? [[ri, 0], [r, 0], [r2, l], [ri, l]] : [[0, 0], [r, 0], [r2, l], [0, l]], seg); };
export const ball = (c, r, seg = 14) => lathe(c, [0, 1, 0], Array.from({ length: 9 }, (_, i) => { const a = -Math.PI / 2 + Math.PI * i / 8; return [Math.max(0, r * Math.cos(a)), r * Math.sin(a)]; }), seg);
// Ломаная с гибами радиуса R → точки оси. Возвращает и таблицу гибки
export function bendPath(pts, R = 0, step = 9) {
  const out = [pts[0]], bends = [], str = []; let last = pts[0];
  for (let i = 1; i < pts.length - 1; i++) {
    const a = norm(sub(pts[i - 1], pts[i])), b = norm(sub(pts[i + 1], pts[i])), th = Math.PI - Math.acos(clamp(dot(a, b), -1, 1)); if (th < .5 * D) { continue; }
    const t = Math.min(R * Math.tan(th / 2), dist(pts[i - 1], pts[i]) * .49, dist(pts[i + 1], pts[i]) * .49), r = t / Math.tan(th / 2), p = add(pts[i], mul(a, t)), q = add(pts[i], mul(b, t)), c = add(pts[i], mul(norm(add(a, b)), r / Math.cos(th / 2))), n = Math.max(2, Math.ceil(th / D / step)), ax = norm(cross(sub(p, c), sub(q, c)));
    str.push(dist(last, p)); bends.push({ ang: th / D, r, ax, s: str.at(-1) }); for (let k = 0; k <= n; k++) out.push(rot(p, c, ax, th * k / n)); last = q;
  }
  out.push(pts.at(-1)); str.push(dist(last, pts.at(-1))); let L = 0; bends.forEach((b, i) => { b.rot = i ? Math.round(Math.atan2(dot(cross(bends[i - 1].ax, b.ax), norm(sub(pts[i + 1], pts[i]))), dot(bends[i - 1].ax, b.ax)) / D * 10) / 10 : 0; b.arc = b.ang * D * b.r; L += b.s + b.arc; }); return { path: out, bends, len: L + str.at(-1), tail: str.at(-1) };
}
// Труба по пути. cutA/cutB: сдвиг торца по образующей φ → мм (запил «рыбий рот»)
export function sweep(path, r, seg = 20, ri = 0, cutA, cutB, up) {
  const n = path.length, T = path.map((p, i) => norm(sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]))), m = mesh(); T[0] = norm(sub(path[1], path[0])); T[n - 1] = norm(sub(path[n - 1], path[n - 2])); let X = up || perp(T[0]); const rings = ri ? [r, ri] : [r];
  for (let i = 0; i < n; i++) { X = norm(sub(X, mul(T[i], dot(X, T[i])))); const Y = cross(T[i], X); for (const q of rings) for (let k = 0; k < seg; k++) { const a = 2 * Math.PI * k / seg; let p = add(path[i], add(mul(X, q * Math.cos(a)), mul(Y, q * Math.sin(a)))); if (!i && cutA) p = add(p, mul(T[0], cutA(a, q, X, Y))); if (i === n - 1 && cutB) p = sub(p, mul(T[i], cutB(a, q, X, Y))); m.v.push(...p); } }
  const S = seg * rings.length, q = (a, b, c, d) => m.f.push(a, b, c, a, c, d); for (let i = 0; i < n - 1; i++) for (let k = 0; k < seg; k++) { const j = (k + 1) % seg; q(i * S + k, i * S + j, (i + 1) * S + j, (i + 1) * S + k); if (ri) q(i * S + seg + j, i * S + seg + k, (i + 1) * S + seg + k, (i + 1) * S + seg + j); }
  const e = (n - 1) * S; if (ri) for (let k = 0; k < seg; k++) { const j = (k + 1) % seg; q(k, k + seg, j + seg, j); q(e + k, e + j, e + j + seg, e + k + seg); } else for (let k = 1; k < seg - 1; k++) m.f.push(0, k + 1, k, e, e + k, e + k + 1); return m;
}
export const pipe = (pts, r, R = 60, seg = 14, ri = 0) => sweep(bendPath(pts, R, 15).path, r, seg, ri);
export function spring(a, b, r, w, n = 7) { const Z = norm(sub(b, a)), X = perp(Z), Y = cross(Z, X), L = dist(a, b), P = [], K = n * 14; for (let i = 0; i <= K; i++) { const t = 2 * Math.PI * n * i / K; P.push(add(a, add(add(mul(X, r * Math.cos(t)), mul(Y, r * Math.sin(t))), mul(Z, w + (L - 2 * w) * i / K)))); } return sweep(P, w, 8); }
// Тело по сечениям вдоль Z: s(t) → [cx, cy, z, полуширина, полувысота, степень]
export function loft(s, n = 16, seg = 28) { const m = mesh(); for (let i = 0; i <= n; i++) { const [x, y, z, w, h, e = 2.6] = s(i / n); for (let k = 0; k < seg; k++) { const a = 2 * Math.PI * k / seg, c = Math.cos(a), q = Math.sin(a); m.v.push(x + w * Math.sign(c) * Math.abs(c) ** (2 / e), y + h * Math.sign(q) * Math.abs(q) ** (2 / e), z); } } for (let i = 0; i < n; i++) for (let k = 0; k < seg; k++) { const j = (k + 1) % seg, a = i * seg + k, b = i * seg + j; m.f.push(a, b, b + seg, a, b + seg, a + seg); } const e = n * seg; for (let k = 1; k < seg - 1; k++) m.f.push(0, k + 1, k, e, e + k, e + k + 1); if (volume(m) < 0) for (let i = 0; i < m.f.length; i += 3) [m.f[i + 1], m.f[i + 2]] = [m.f[i + 2], m.f[i + 1]]; return m; }

// ---------- Панель корпуса: поверхность P(u,v) → замкнутая оболочка с рёбрами по краям ----------
// Рёбра (lip) дают жёсткость и место под болты стыка. hole:{u0,u1,v0,v1} сверлит стыки между кусками.
export function shell(P, o = {}) {
  const { a = [0, 1], b = [0, 1], T = 3, lip = 12, band = 4, nu = 16, nv = 12, flip = 1, edge = {}, hole = {}, dr = 2.2 } = o;
  const Pu = (u, v) => { const e = 1e-3, p = Math.max(0, u - e), q = Math.min(1, u + e); return mul(sub(P(q, v), P(p, v)), 1 / (q - p)); }, Pv = (u, v) => { const e = 1e-3, p = Math.max(0, v - e), q = Math.min(1, v + e); return mul(sub(P(u, q), P(u, p)), 1 / (q - p)); };
  const um = (a[0] + a[1]) / 2, vm = (b[0] + b[1]) / 2, du = Math.min((a[1] - a[0]) * .2, band / Math.max(20, len(Pu(um, vm)))), dv = Math.min((b[1] - b[0]) * .2, band / Math.max(20, len(Pv(um, vm))));
  const lines = ([p, q], n, d, e0, e1) => { const L = [], x0 = e0 ? p + d : p, x1 = e1 ? q - d : q; if (e0) L.push([p, 1], [x0, 1]); for (let i = 0; i <= n; i++) L.push([x0 + (x1 - x0) * i / n, 0]); if (e1) L.push([x1, 1], [q, 1]); return L; };
  const E = { u0: 1, u1: 1, v0: 1, v1: 1, ...edge }, U = lines(a, nu, du, E.u0, E.u1), V = lines(b, nv, dv, E.v0, E.v1), I = U.length, J = V.length, m = mesh(), PO = [], NO = [];
  for (const [u] of U) for (const [v] of V) { const p = P(u, v), n = mul(norm(cross(Pu(u, v), Pv(u, v))), flip); PO.push(p); NO.push(n); m.v.push(...p); } U.forEach(([, lu], i) => V.forEach(([, lv], j) => { const k = i * J + j; m.v.push(...sub(PO[k], mul(NO[k], lu || lv ? Math.max(T, lip) : T))); }));
  const N = I * J, O = (i, j) => i * J + j, q = (w, x, y, z) => flip > 0 ? m.f.push(w, x, y, w, y, z) : m.f.push(w, y, x, w, z, y), skip = new Set();
  const drill = (side, s, j) => { // side 'u' | 'v', s 0 | 1
    const at = (i, k) => side === 'u' ? O(i, k) : O(k, i), M = side === 'u' ? I : J, w = s ? M - 1 : 0, bk = s ? M - 2 : 1, b2 = s ? M - 3 : 2, W = dist(PO[at(w, j)], PO[at(w, j + 1)]), W2 = dist(PO[at(bk, j)], PO[at(bk, j + 1)]), dc = (Math.max(T, lip) + T) / 2; if (Math.min(W, W2) < dr * 3.2) return false;
    const ring = (row) => { const st = m.v.length / 3; for (let k = 0; k < 12; k++) { const g = 2 * Math.PI * k / 12, x = .5 + dr * Math.cos(g) / W, y = dc + dr * Math.sin(g), p = lerp(PO[at(row, j)], PO[at(row, j + 1)], x), n = lerp(NO[at(row, j)], NO[at(row, j + 1)], x); m.v.push(...sub(p, mul(n, y))); } return st; }, r1 = ring(w), r2 = ring(bk);
    const face = (row, d0, st, ids, sg) => { const H = Math.max(T, lip), flat = [0, d0, W, d0, W, H, 0, H]; for (let k = 0; k < 12; k++) { const g = 2 * Math.PI * k / 12; flat.push(W / 2 + dr * Math.cos(g), dc + dr * Math.sin(g)); } const T3 = earcut(flat, [4], 2), id = [...ids, ...Array.from({ length: 12 }, (_, k) => st + k)]; for (let i = 0; i < T3.length; i += 3) { let [x, y, z] = [T3[i], T3[i + 1], T3[i + 2]]; if (A2([x, y, z].map(k => [flat[k * 2], flat[k * 2 + 1]])) * sg < 0) [y, z] = [z, y]; m.f.push(id[x], id[y], id[z]); } };
    const sg = (side === 'u' ? 1 : -1) * (s ? -1 : 1) * flip; face(w, 0, r1, [at(w, j), at(w, j + 1), at(w, j + 1) + N, at(w, j) + N], sg); face(bk, T, r2, [at(b2, j) + N, at(b2, j + 1) + N, at(bk, j + 1) + N, at(bk, j) + N], -sg);
    for (let k = 0; k < 12; k++) { const n = (k + 1) % 12; sg > 0 ? m.f.push(r1 + k, r1 + n, r2 + n, r1 + k, r2 + n, r2 + k) : m.f.push(r1 + k, r2 + n, r1 + n, r1 + k, r2 + k, r2 + n); } skip.add(side + 'w' + s + '_' + j); skip.add(side + 'b' + s + '_' + j); return true; };
  let nh = 0; for (const [k, side, s] of [['u0', 'u', 0], ['u1', 'u', 1], ['v0', 'v', 0], ['v1', 'v', 1]]) if (hole[k]) { const L = side === 'u' ? V : U, c = [...L.keys()].filter(j => j < L.length - 1 && !L[j][1] && !L[j + 1][1]), n = c.length, st = Math.max(1, Math.round(n / 3)); for (let i = Math.floor(st / 2); i < n; i += st) if (drill(side, s, c[i])) nh++; }
  for (let i = 0; i < I - 1; i++) for (let j = 0; j < J - 1; j++) { q(O(i, j), O(i + 1, j), O(i + 1, j + 1), O(i, j + 1)); const bu = i === 1 && E.u0 ? 0 : i === I - 3 && E.u1 ? 1 : null, bv = j === 1 && E.v0 ? 0 : j === J - 3 && E.v1 ? 1 : null; if (bu != null && skip.has('ub' + bu + '_' + j) || bv != null && skip.has('vb' + bv + '_' + i)) continue; q(N + O(i, j), N + O(i, j + 1), N + O(i + 1, j + 1), N + O(i + 1, j)); }
  for (let j = 0; j < J - 1; j++) { if (!skip.has('uw0_' + j)) q(O(0, j), O(0, j + 1), N + O(0, j + 1), N + O(0, j)); if (!skip.has('uw1_' + j)) q(O(I - 1, j + 1), O(I - 1, j), N + O(I - 1, j), N + O(I - 1, j + 1)); }
  for (let i = 0; i < I - 1; i++) { if (!skip.has('vw0_' + i)) q(O(i + 1, 0), O(i, 0), N + O(i, 0), N + O(i + 1, 0)); if (!skip.has('vw1_' + i)) q(O(i, J - 1), O(i + 1, J - 1), N + O(i + 1, J - 1), N + O(i, J - 1)); }
  const w = weld(m); w.holes = nh; return w;
}
// Длина кривых панели по u и v (максимум) и её площадь
export function measure(P, n = 14) { let lu = 0, lv = 0, S = 0; for (let j = 0; j <= n; j += 2) { let s = 0, t = 0; for (let i = 0; i < n; i++) { s += dist(P(i / n, j / n), P((i + 1) / n, j / n)); t += dist(P(j / n, i / n), P(j / n, (i + 1) / n)); } lu = Math.max(lu, s); lv = Math.max(lv, t); } for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = P(i / n, j / n), b = P((i + 1) / n, j / n), c = P((i + 1) / n, (j + 1) / n), d = P(i / n, (j + 1) / n); S += (len(cross(sub(b, a), sub(c, a))) + len(cross(sub(c, a), sub(d, a)))) / 2; } return { lu, lv, S }; }
// Плавная (s=1) или гранёная (s=0) кривая по опорным точкам [[x,y],...]
export function curve(K, s = 1) { K = [...K].sort((a, b) => a[0] - b[0]); const n = K.length, d = [], m = []; for (let i = 0; i < n - 1; i++) d.push((K[i + 1][1] - K[i][1]) / (K[i + 1][0] - K[i][0] || 1)); for (let i = 0; i < n; i++) m.push(!i ? d[0] : i === n - 1 ? d[n - 2] : d[i - 1] * d[i] <= 0 ? 0 : 2 * d[i - 1] * d[i] / (d[i - 1] + d[i])); return x => { x = clamp(x, K[0][0], K[n - 1][0]); let i = 0; while (i < n - 2 && x > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0] || 1, t = (x - K[i][0]) / h, y = mix(K[i][1], K[i + 1][1], t); if (!s) return y; const t2 = t * t, t3 = t2 * t; return mix(y, (2 * t3 - 3 * t2 + 1) * K[i][1] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * K[i + 1][1] + (t3 - t2) * h * m[i + 1], s); }; }
