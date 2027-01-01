// Контур дома, нарисованный клетками: сложение и вырезание прямоугольников, закругления углов, стороны и выпуклые куски.
// Контур прямоугольный: [[x, z, r?], …], обход как у engine/plan.js: сторона +z слева, +x спереди, −z справа, −x сзади. r — радиус закругления угла.
import { area2, clipHalf } from '../geom.js';
import { rects, inside } from '../plan.js';
export { rects, inside };
export const G = 500, RMIN = 900; // клетка и самый малый радиус

// ---------- клетки ----------
const K = (i, j) => i + ',' + j;
export function cellsOf(out) { // клетки внутри контура
  const S = new Set(); if (!out?.length) return S; const xs = out.map(q => q[0]), zs = out.map(q => q[1]);
  for (let i = Math.floor(Math.min(...xs) / G); i * G < Math.max(...xs); i++) for (let j = Math.floor(Math.min(...zs) / G); j * G < Math.max(...zs); j++) if (inside(out, (i + .5) * G, (j + .5) * G)) S.add(K(i, j));
  return S;
}
export const rectCells = ([x0, z0, x1, z1]) => { const S = new Set(); for (let i = Math.round(x0 / G); i < Math.round(x1 / G); i++) for (let j = Math.round(z0 / G); j < Math.round(z1 / G); j++) S.add(K(i, j)); return S; };
const at = k => k.split(',').map(Number), N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export function parts(S) { // связные куски, от большего к меньшему
  const left = new Set(S), out = []; while (left.size) { const a = left.values().next().value, c = new Set([a]), q = [a]; left.delete(a); while (q.length) { const [i, j] = at(q.pop()); for (const [x, z] of N4) { const k = K(i + x, j + z); if (left.delete(k)) { c.add(k); q.push(k); } } } out.push(c); } return out.sort((a, b) => b.size - a.size);
}
// Контур вокруг клеток: дыры закрываются, углы, сходящиеся в одной точке, заполняются
export function trace(S0, old) {
  const S = new Set(parts(S0)[0] || []); if (!S.size) return [];
  const I = [...S].map(at), a0 = Math.min(...I.map(q => q[0])) - 1, b0 = Math.min(...I.map(q => q[1])) - 1, a1 = Math.max(...I.map(q => q[0])) + 1, b1 = Math.max(...I.map(q => q[1])) + 1;
  for (let again = 1; again;) { again = 0; // улица заливается снаружи, остальное становится домом
    const o = new Set([K(a0, b0)]), q = [[a0, b0]]; while (q.length) { const [i, j] = q.pop(); for (const [x, z] of N4) { const u = i + x, v = j + z, k = K(u, v); if (u < a0 || v < b0 || u > a1 || v > b1 || S.has(k) || o.has(k)) continue; o.add(k); q.push([u, v]); } }
    for (let i = a0; i <= a1; i++) for (let j = b0; j <= b1; j++) { const k = K(i, j); if (!o.has(k)) S.add(k); }
    for (let i = a0; i < a1; i++) for (let j = b0; j < b1; j++) { const A = S.has(K(i, j)), B = S.has(K(i + 1, j)), C = S.has(K(i, j + 1)), D = S.has(K(i + 1, j + 1)); if (A && D && !B && !C) { S.add(K(i + 1, j)); again = 1; } else if (B && C && !A && !D) { S.add(K(i, j)); again = 1; } } }
  const E = new Map(); for (const k of S) { const [i, j] = at(k); if (!S.has(K(i - 1, j))) E.set(K(i, j), [i, j + 1]); if (!S.has(K(i, j + 1))) E.set(K(i, j + 1), [i + 1, j + 1]); if (!S.has(K(i + 1, j))) E.set(K(i + 1, j + 1), [i + 1, j]); if (!S.has(K(i, j - 1))) E.set(K(i + 1, j), [i, j]); }
  const s = at(E.keys().next().value), l = []; let c = s; do { l.push(c); c = E.get(K(...c)); } while (c && (c[0] !== s[0] || c[1] !== s[1]) && l.length < 1e5);
  const R = new Map((old || []).filter(q => q[2]).map(q => [q[0] + ',' + q[1], q[2]]));
  const p = l.filter((b, i) => { const a = l[(i + l.length - 1) % l.length], d = l[(i + 1) % l.length]; return (b[0] - a[0]) * (d[1] - b[1]) !== (b[1] - a[1]) * (d[0] - b[0]); }).map(([i, j]) => { const q = [i * G, j * G], r = R.get(q.join()); return r ? [...q, r] : q; });
  return start(p);
}
// Первая вершина: начало стороны, идущей в +z, у самого заднего левого угла
function start(p) { let b = 0, v = 1e12; p.forEach((a, i) => { const c = p[(i + 1) % p.length]; if (c[1] > a[1] + 1 && a[0] * 1e4 + a[1] < v) { v = a[0] * 1e4 + a[1]; b = i; } }); return [...p.slice(b), ...p.slice(0, b)]; }
export const box = (x0, z0, x1, z1) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]];
export function join(out, r) { const S = cellsOf(out); for (const k of rectCells(r)) S.add(k); return trace(S, out); }
export function cut(out, r) { const S = cellsOf(out); for (const k of rectCells(r)) S.delete(k); return trace(S, out); }
export function within(out, lim) { const S = cellsOf(out), L = cellsOf(lim); for (const k of S) if (!L.has(k)) S.delete(k); return trace(S, out); }
export const touches = (out, r) => { const S = cellsOf(out); for (const k of rectCells([r[0] - G, r[1], r[2] + G, r[3]])) if (S.has(k)) return true; for (const k of rectCells([r[0], r[1] - G, r[2], r[3] + G])) if (S.has(k)) return true; return false; };
export const shift = (l, dx, dz) => l.map(([x, z, ...r]) => [x + dx, z + dz, ...r]);
export const bounds = l => { const x = l.map(q => q[0]), z = l.map(q => q[1]); return [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)]; };
export const areaOf = l => Math.abs(area2(l)) / 1e6;
// Сдвиг стороны i на d клеток наружу (плюс) или внутрь
export function push(out, i, d) { const a = out[i], b = out[(i + 1) % out.length], x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), z0 = Math.min(a[1], b[1]), z1 = Math.max(a[1], b[1]), D = dirOf(a, b), t = d * G, r = D === 0 ? [x0 - t, z0, x0, z1] : D === 1 ? [x0, z0, x1, z0 + t] : D === 2 ? [x0, z0, x0 + t, z1] : [x0, z0 - t, x1, z0], n = [Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])], o = d > 0 ? join(out, n) : cut(out, n);
  const R = [a, b].map(q => q[2]); [[a, R[0]], [b, R[1]]].forEach(([q, r]) => { if (!r) return; const w = D === 0 ? [q[0] - t, q[1]] : D === 1 ? [q[0], q[1] + t] : D === 2 ? [q[0] + t, q[1]] : [q[0], q[1] - t], v = o.find(s => s[0] === w[0] && s[1] === w[1]); if (v && !v[2]) v[2] = r; }); return o; }
export const dirOf = (a, b) => b[1] > a[1] + 1 ? 0 : b[0] > a[0] + 1 ? 1 : b[1] < a[1] - 1 ? 2 : 3;

// ---------- закругления ----------
export const convex = (out, i) => { const n = out.length, p = out[(i + n - 1) % n], a = out[i], b = out[(i + 1) % n]; return dirOf(a, b) === (dirOf(p, a) + 1) % 4; };
const sideLen = (a, b) => Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
// Радиусы, которые помещаются: соседние дуги делят сторону пополам или по остатку
export function radii(out) {
  const n = out.length, r = out.map((q, i) => q[2] >= RMIN && convex(out, i) ? q[2] : 0);
  for (let k = 0; k < 3; k++) out.forEach((a, i) => { const j = (i + 1) % n, L = sideLen(a, out[j]); if (r[i] > L) r[i] = L; if (r[j] > L) r[j] = L; if (r[i] + r[j] > L) { const m = L / (r[i] + r[j]); r[i] = Math.floor(r[i] * m); r[j] = Math.floor(r[j] * m); } });
  return r.map(v => v < RMIN ? 0 : v);
}
export const maxR = (out, i) => { const n = out.length, L = [sideLen(out[(i + n - 1) % n], out[i]), sideLen(out[i], out[(i + 1) % n])], q = [out[(i + n - 1) % n], out[(i + 1) % n]].map(v => v[2] || 0); return convex(out, i) ? Math.max(0, Math.min(L[0] - q[0], L[1] - q[1])) : 0; };
// Ломаная с дугами. walls: { i, a, b, L, d: 0–3 или −1 у грани дуги, e: номер стороны контура }, arcs: { sq, hp } для разрезания на выпуклые куски
// Деления дуги. fl (0…1) — место плоской грани шириной около 2,4 м: к ней примыкает переход
function arcT(r, m, fl) {
  const q = Math.PI / 2, all = Array.from({ length: m + 1 }, (_, k) => q * k / m); if (fl == null || r < 1500) return all;
  const h = Math.min(q / 2, Math.asin(Math.min(1, 1200 / r))), c = Math.max(h, Math.min(q - h, q * fl)), a = c - h, b = c + h, seg = (x, y) => { const n = Math.max(1, Math.round((y - x) / (q / m))); return Array.from({ length: n + 1 }, (_, k) => x + (y - x) * k / n); };
  return [...(a > .06 ? seg(0, a) : [0]), ...(b < q - .06 ? seg(b, q) : [q])];
}
export function facet(out) {
  const n = out.length, R = radii(out), P = [], arcs = [];
  out.forEach((v, i) => {
    const r = R[i]; if (!r) { P.push({ p: [v[0], v[1]], e: i, d: 1 }); return; }
    const a = out[(i + n - 1) % n], b = out[(i + 1) % n], u = [Math.sign(a[0] - v[0]), Math.sign(a[1] - v[1])], w = [Math.sign(b[0] - v[0]), Math.sign(b[1] - v[1])], c = [v[0] + (u[0] + w[0]) * r, v[1] + (u[1] + w[1]) * r], m = Math.max(2, Math.min(14, Math.round(r * Math.PI / 2 / 950))), ts = arcT(r, m, v[3]), pts = ts.map(t => { const s = Math.sin(t), q = Math.cos(t); return [Math.round((c[0] - w[0] * r * q - u[0] * r * s) * 10) / 10, Math.round((c[1] - w[1] * r * q - u[1] * r * s) * 10) / 10]; });
    pts.forEach((p, k) => P.push({ p, e: k === ts.length - 1 ? i : -1 - i, d: k === ts.length - 1 ? 1 : 0 }));
    arcs.push({ i, r, c, sq: [Math.min(v[0], c[0]), Math.min(v[1], c[1]), Math.max(v[0], c[0]), Math.max(v[1], c[1])], hp: pts.slice(1).map((q, k) => { const s = pts[k], nx = -(q[1] - s[1]), nz = q[0] - s[0], l = Math.hypot(nx, nz); return [nx / l, nz / l, (nx * s[0] + nz * s[1]) / l]; }) });
  });
  const Q = P.filter((q, i) => { const b = P[(i + 1) % P.length]; return Math.hypot(b.p[0] - q.p[0], b.p[1] - q.p[1]) > 5; }), pts = Q.map(q => q.p), walls = Q.map((q, i) => { const a = q.p, b = pts[(i + 1) % pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return { i, a, b, L, U: [(b[0] - a[0]) / L, (b[1] - a[1]) / L], d: q.d ? dirOf(a, b) : -1, e: q.e }; });
  // углы: turn > 0 — наружный
  walls.forEach((w, i) => { const q = walls[(i + 1) % walls.length], s = w.U[1] * q.U[0] - w.U[0] * q.U[1], c = w.U[0] * q.U[0] + w.U[1] * q.U[1], t = Math.atan2(s, c); w.t1 = t; q.t0 = t; });
  return { out, pts, walls, arcs, R };
}
// Контур, сдвинутый наружу на d (внутрь — минус)
export function grow(pts, d) { const n = pts.length, L = pts.map((a, i) => { const b = pts[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), N = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; return [N[0], N[1], N[0] * a[0] + N[1] * a[1] + d]; }); return pts.map((p, i) => { const a = L[(i + n - 1) % n], b = L[i], k = a[0] * b[1] - a[1] * b[0]; if (Math.abs(k) < 1e-6) return [p[0] + b[0] * d, p[1] + b[1] * d]; return [(a[2] * b[1] - a[1] * b[2]) / k, (a[0] * b[2] - a[2] * b[0]) / k]; }); }
const rb = r => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
// Прямоугольник без срезанных дугами углов. d — насколько отступить от дуги внутрь
export function trim(r, F, d = 0) { let p = rb(r); for (const a of F.arcs) if (r[0] < a.sq[2] - 1 && r[2] > a.sq[0] + 1 && r[1] < a.sq[3] - 1 && r[3] > a.sq[1] + 1) for (const h of a.hp) if (p.length) p = clipHalf(p, h[0], h[1], h[2] - d); return p; }
// Выпуклые куски плана
export const blocks = (F, out = F.out) => rects(out).map(r => ({ r, poly: trim(r, F) })).filter(q => q.poly.length > 2);
// Точка внутри дома с учётом дуг
export const has = (F, x, z) => inside(F.pts, x, z);
// Ближайшая стена к точке: { w, u, d }
export function near(F, x, z) { let best = null; for (const w of F.walls) { const u = (x - w.a[0]) * w.U[0] + (z - w.a[1]) * w.U[1], c = Math.max(0, Math.min(w.L, u)), d = Math.hypot(x - w.a[0] - w.U[0] * c, z - w.a[1] - w.U[1] * c); if (!best || d < best.d - .01) best = { w, u: c, d }; } return best; }
// Клетки → прямоугольники без перекрытий
export function strips(S) { const l = [...S].map(at).sort((a, b) => a[1] - b[1] || a[0] - b[0]), rows = []; for (const [i, j] of l) { const r = rows[rows.length - 1]; r && r.j === j && r.b === i ? r.b++ : rows.push({ j, a: i, b: i + 1 }); } const out = []; for (const r of rows) { const q = out.find(o => o.a === r.a && o.b === r.b && o.j1 === r.j); q ? q.j1++ : out.push({ a: r.a, b: r.b, j0: r.j, j1: r.j + 1 }); } return out.map(r => [r.a * G, r.j0 * G, r.b * G, r.j1 * G]); }
