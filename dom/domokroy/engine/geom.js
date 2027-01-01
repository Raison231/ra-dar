// Геометрическое ядро. Единицы: мм. Ось Y вверх.
// Любая деталь = призма: 2D-профиль (внешний контур + отверстия), вытянутый вдоль Z
// и срезанный двумя плоскостями. Этого хватает и для доски, и для бревна, и для листа.
import earcut from '../lib/earcut.js';

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const norm = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const lerp = (a, b, t) => add(a, mul(sub(b, a), t));
export const mid = (a, b) => lerp(a, b, .5);
export const dist = (a, b) => len(sub(a, b));
export const D2R = Math.PI / 180, R2D = 180 / Math.PI;
export const round = (v, n = 0) => { const k = 10 ** n; return Math.round(v * k) / k; };

// ---------- 2D ----------
export function area2(p) {
  let s = 0;
  for (let i = 0, n = p.length; i < n; i++) { const a = p[i], b = p[(i + 1) % n]; s += a[0] * b[1] - b[0] * a[1]; }
  return s / 2;
}
export const ccw = p => area2(p) < 0 ? [...p].reverse() : p;
export function bbox2(p) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const [x, y] of p) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0 };
}
// Полуплоскость: оставить точки, где a*x + b*y <= c
export function clipHalf(poly, a, b, c) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const dp = a * p[0] + b * p[1] - c, dq = a * q[0] + b * q[1] - c;
    if (dp <= 1e-6) out.push(p);
    if ((dp < -1e-6 && dq > 1e-6) || (dp > 1e-6 && dq < -1e-6)) {
      const t = dp / (dp - dq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return clean2(out);
}
export function clean2(p) {
  const o = p.filter((a, i) => { const b = p[(i + 1) % p.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > .05; });
  return o.length < 3 ? [] : o;
}
export function clipRect(poly, x0, y0, x1, y1) {
  let p = clipHalf(poly, -1, 0, -x0);
  if (p.length) p = clipHalf(p, 1, 0, x1);
  if (p.length) p = clipHalf(p, 0, -1, -y0);
  if (p.length) p = clipHalf(p, 0, 1, y1);
  return p;
}
// Пересечение горизонтали / вертикали с выпуклым контуром
export function spanAtY(poly, y) { return span(poly, y, 1, 0); }
export function spanAtX(poly, x) { return span(poly, x, 0, 1); }
function span(poly, v, k, o) {
  let a = 1e9, b = -1e9;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    if ((p[k] - v) * (q[k] - v) <= 0) {
      if (Math.abs(p[k] - q[k]) < 1e-6) { a = Math.min(a, p[o], q[o]); b = Math.max(b, p[o], q[o]); continue; }
      const t = (v - p[k]) / (q[k] - p[k]), x = p[o] + (q[o] - p[o]) * t;
      a = Math.min(a, x); b = Math.max(b, x);
    }
  }
  return b < a ? null : [a, b];
}
// Прямоугольник минус прямоугольные проёмы → прямоугольники
export function rectMinus(r, holes) {
  let list = [r];
  for (const h of holes) {
    const next = [];
    for (const q of list) {
      const x0 = Math.max(q[0], h[0]), x1 = Math.min(q[2], h[2]), y0 = Math.max(q[1], h[1]), y1 = Math.min(q[3], h[3]);
      if (x1 - x0 < .5 || y1 - y0 < .5) { next.push(q); continue; }
      if (x0 - q[0] > .5) next.push([q[0], q[1], x0, q[3]]);
      if (q[2] - x1 > .5) next.push([x1, q[1], q[2], q[3]]);
      if (y0 - q[1] > .5) next.push([x0, q[1], x1, y0]);
      if (q[3] - y1 > .5) next.push([x0, y1, x1, q[3]]);
    }
    list = next;
  }
  return list;
}
// Раскладка плит/досок по выпуклому контуру с вычетом проёмов
export function tiles(outline, holes, cw, ch, { u0, v0, stagger = 0, gap = 0, min = 20 } = {}) {
  const b = bbox2(outline), out = [];
  u0 = u0 ?? b.x0; v0 = v0 ?? b.y0;
  let row = 0;
  for (let v = v0; v < b.y1 - .5; v += ch, row++) {
    const s = stagger && row % 2 ? stagger : 0;
    for (let u = u0 - s; u < b.x1 - .5; u += cw) {
      if (u + cw < b.x0 + .5) continue;
      const cell = [Math.max(u, b.x0), Math.max(v, b.y0), Math.min(u + cw - gap, b.x1), Math.min(v + ch - gap, b.y1)];
      for (const r of rectMinus(cell, holes)) {
        if (r[2] - r[0] < min || r[3] - r[1] < min) continue;
        const p = clipRect(outline, ...r);
        if (p.length && Math.abs(area2(p)) > 2000) out.push(p);
      }
    }
  }
  return out;
}

// ---------- Призма ----------
// za / zb: число или плоскость {p,n} в мировых координатах
export function prism(o, X, Y, loops, za, zb) {
  X = norm(X); Y = norm(Y);
  return { o, X, Y, Z: cross(X, Y), loops, za, zb };
}
export function zAt(s, e, x, y) {
  if (typeof e === 'number') return e;
  const d = dot(s.Z, e.n);
  return (dot(sub(e.p, s.o), e.n) - x * dot(s.X, e.n) - y * dot(s.Y, e.n)) / d;
}
export const toWorld = (s, x, y, z) => [
  s.o[0] + s.X[0] * x + s.Y[0] * y + s.Z[0] * z,
  s.o[1] + s.X[1] * x + s.Y[1] * y + s.Z[1] * z,
  s.o[2] + s.X[2] * x + s.Y[2] * y + s.Z[2] * z];

// Балка: ось p0→p1, up — направление высоты сечения, b — ширина, h — высота
export function beam(p0, p1, up, b, h, ca, cb, { dy = 0, dx = 0 } = {}) {
  const Z = norm(sub(p1, p0));
  let Y = sub(up, mul(Z, dot(up, Z)));
  if (len(Y) < 1e-6) Y = Math.abs(Z[1]) < .9 ? sub([0, 1, 0], mul(Z, Z[1])) : [1, 0, 0];
  Y = norm(Y);
  const X = cross(Y, Z);
  const loop = [[-b / 2 + dx, -h / 2 + dy], [b / 2 + dx, -h / 2 + dy], [b / 2 + dx, h / 2 + dy], [-b / 2 + dx, h / 2 + dy]];
  return { o: p0, X, Y, Z, loops: [loop], za: ca || 0, zb: cb || dist(p0, p1) };
}
// Пластина: контур в плоскости (o,X,Y), толщина t вдоль X×Y
export const plate = (o, X, Y, poly, t, holes = []) => prism(o, X, Y, [ccw(poly), ...holes.map(h => [...ccw(h)].reverse())], 0, t);

export function circleLoop(r, n = 16, a0 = 0) {
  return Array.from({ length: n }, (_, i) => { const a = a0 + 2 * Math.PI * (i + .5) / n; return [r * Math.cos(a), r * Math.sin(a)]; });
}
// Бревно с лунным пазом: снизу выбрана дуга радиуса нижнего бревна
export function logLoop(d, pitch, n = 16) {
  const r = d / 2, half = Math.sqrt(Math.max(0, r * r - pitch * pitch / 4)), out = [];
  const a0 = Math.atan2(-pitch / 2, half); // правая кромка паза
  const sweep = Math.PI - 2 * a0;
  for (let i = 0; i <= n - 5; i++) { const a = a0 + sweep * i / (n - 5); out.push([r * Math.cos(a), r * Math.sin(a)]); }
  for (let i = 1; i < 5; i++) { const x = -half + 2 * half * i / 5; out.push([x, -pitch + Math.sqrt(r * r - x * x)]); }
  return out;
}

export function triangulate(s) {
  if (s._t) return s._t;
  const flat = [], holes = [];
  s.loops.forEach((l, i) => { if (i) holes.push(flat.length / 2); l.forEach(p => flat.push(p[0], p[1])); });
  return s._t = { flat, tri: earcut(flat, holes, 2) };
}
export function volume(s) { // мм³ точно, с учётом косых торцов
  const { flat, tri } = triangulate(s); let v = 0;
  for (let i = 0; i < tri.length; i += 3) {
    const P = [0, 1, 2].map(k => [flat[tri[i + k] * 2], flat[tri[i + k] * 2 + 1]]);
    const A = Math.abs(area2(P));
    v += A * P.reduce((q, p) => q + zAt(s, s.zb, ...p) - zAt(s, s.za, ...p), 0) / 3;
  }
  return Math.abs(v);
}
export function extent(s) {
  let a = 1e12, b = -1e12;
  for (const p of s.loops[0]) { a = Math.min(a, zAt(s, s.za, ...p)); b = Math.max(b, zAt(s, s.zb, ...p)); }
  return [a, b];
}
// Уклоны торцов dz/dx, dz/dy
export function endSlopes(s) {
  return [s.za, s.zb].map(e => typeof e === 'number' ? [0, 0] : [zAt(s, e, 1, 0) - zAt(s, e, 0, 0), zAt(s, e, 0, 1) - zAt(s, e, 0, 0)]);
}
// Многогранник: вершины + грани (внешний контур, затем отверстия), нормали наружу
export function solid(s) {
  if (s._s) return s._s;
  const verts = [], faces = [], capA = [], capB = [];
  for (const loop of s.loops) {
    const n = loop.length, a0 = verts.length;
    for (const [x, y] of loop) verts.push(toWorld(s, x, y, zAt(s, s.za, x, y)));
    const b0 = verts.length;
    for (const [x, y] of loop) verts.push(toWorld(s, x, y, zAt(s, s.zb, x, y)));
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; faces.push([[a0 + i, a0 + j, b0 + j, b0 + i]]); }
    capA.push(Array.from({ length: n }, (_, i) => a0 + n - 1 - i));
    capB.push(Array.from({ length: n }, (_, i) => b0 + i));
  }
  faces.push(capA, capB);
  return s._s = { verts, faces, sides: faces.length - 2 };
}
export function faceNormal(sol, f) {
  const l = f[0]; let n = [0, 0, 0];
  for (let i = 0; i < l.length; i++) {
    const a = sol.verts[l[i]], b = sol.verts[l[(i + 1) % l.length]];
    n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]);
  }
  return norm(n);
}
// Треугольники для рендера: положения и нормали
export function mesh(s) {
  if (s.tri) return s.tri(s); // загруженная модель даёт треугольники сама
  const pos = [], nor = [], v = solid(s), { flat, tri } = triangulate(s);
  const smooth = s.loops[0].length >= 12;
  const push = (p, n) => { pos.push(...p); nor.push(...n); };
  for (let i = 0; i < v.sides; i++) {
    const q = v.faces[i][0].map(k => v.verts[k]), n = faceNormal(v, v.faces[i]);
    [[0, 1, 2], [0, 2, 3]].forEach(t => t.forEach(k => push(q[k], n)));
  }
  const N = flat.length / 2, W = Array.from({ length: N }, (_, i) => [toWorld(s, flat[i * 2], flat[i * 2 + 1], zAt(s, s.za, flat[i * 2], flat[i * 2 + 1])), toWorld(s, flat[i * 2], flat[i * 2 + 1], zAt(s, s.zb, flat[i * 2], flat[i * 2 + 1]))]);
  const nA = faceNormal(v, v.faces[v.sides]), nB = faceNormal(v, v.faces[v.sides + 1]);
  for (let i = 0; i < tri.length; i += 3) {
    let [a, b, c] = [tri[i], tri[i + 1], tri[i + 2]];
    if (area2([a, b, c].map(k => [flat[k * 2], flat[k * 2 + 1]])) < 0) [b, c] = [c, b];
    push(W[a][1], nB); push(W[b][1], nB); push(W[c][1], nB);
    push(W[a][0], nA); push(W[c][0], nA); push(W[b][0], nA);
  }
  return { pos, nor, smooth };
}
// Сдвиг и поворот вокруг Y
export function place(s, x, y, z, rot) {
  const c = Math.cos(rot), n = Math.sin(rot);
  const R = v => [v[0] * c + v[2] * n, v[1], -v[0] * n + v[2] * c], T = p => add(R(p), [x, y, z]);
  const E = e => typeof e === 'number' ? e : { p: T(e.p), n: R(e.n) };
  return { ...s, o: T(s.o), X: R(s.X), Y: R(s.Y), Z: R(s.Z), za: E(s.za), zb: E(s.zb), _s: null };
}
// Сечение тела плоскостью {p,n}: отрезки
export function section(s, pl) {
  const v = solid(s), d = v.verts.map(p => dot(sub(p, pl.p), pl.n)), segs = [];
  if (d.every(x => x > -1e-6) || d.every(x => x < 1e-6)) return segs;
  for (const f of v.faces) {
    const pts = [];
    for (const l of f) for (let i = 0; i < l.length; i++) {
      const a = l[i], b = l[(i + 1) % l.length];
      if ((d[a] > 0) !== (d[b] > 0)) pts.push(lerp(v.verts[a], v.verts[b], d[a] / (d[a] - d[b])));
    }
    if (pts.length > 2) { const dir = norm(sub(pts[0], pts[pts.length - 1])); pts.sort((p, q) => dot(p, dir) - dot(q, dir)); }
    for (let i = 0; i + 1 < pts.length; i += 2) segs.push([pts[i], pts[i + 1]]);
  }
  return segs;
}
// Выпуклый 3D-многоугольник, обрезка плоскостью (оставить (x-p)·n <= 0)
export function clip3(poly, p, n) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], da = dot(sub(a, p), n), db = dot(sub(b, p), n);
    if (da <= 1e-6) out.push(a);
    if ((da < -1e-6 && db > 1e-6) || (da > 1e-6 && db < -1e-6)) out.push(lerp(a, b, da / (da - db)));
  }
  const o = out.filter((a, i) => dist(a, out[(i + 1) % out.length]) > .05);
  return o.length < 3 ? [] : o;
}
// Локальная система плоскости многоугольника
export function planeFrame(poly, up = [0, 1, 0]) {
  let n = [0, 0, 0];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    n = add(n, cross(sub(a, poly[0]), sub(b, poly[0])));
  }
  n = norm(n);
  let Y = sub(up, mul(n, dot(up, n)));
  if (len(Y) < 1e-3) Y = sub([0, 0, 1], mul(n, n[2]));
  Y = norm(Y); const X = cross(Y, n);
  const o = poly[0];
  return { o, X, Y, n, to: p => { const d = sub(p, o); return [dot(d, X), dot(d, Y)]; }, from: (x, y, z = 0) => add(o, add(add(mul(X, x), mul(Y, y)), mul(n, z))) };
}
