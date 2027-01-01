// Столкновения тел: коробка с коробкой, шар с коробкой. Метры. Без three.js и страницы.
// Коробка: { c: [x,y,z] середина, R: 9 чисел (оси столбцами: X 0..2, Y 3..5, Z 6..8), h: [полуразмеры] }.
// Точка касания: { p, n, d }: n толкает первое тело от второго, d глубина (минус: ещё зазор).
const ax = (B, i) => [B.R[i * 3], B.R[i * 3 + 1], B.R[i * 3 + 2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const reach = (B, n) => B.h[0] * Math.abs(B.R[0] * n[0] + B.R[1] * n[1] + B.R[2] * n[2]) + B.h[1] * Math.abs(B.R[3] * n[0] + B.R[4] * n[1] + B.R[5] * n[2]) + B.h[2] * Math.abs(B.R[6] * n[0] + B.R[7] * n[1] + B.R[8] * n[2]);
// Поворот из кватерниона
export function mat(q, R = new Array(9)) { const [x, y, z, w] = q; R[0] = 1 - 2 * (y * y + z * z); R[1] = 2 * (x * y + z * w); R[2] = 2 * (x * z - y * w); R[3] = 2 * (x * y - z * w); R[4] = 1 - 2 * (x * x + z * z); R[5] = 2 * (y * z + x * w); R[6] = 2 * (x * z + y * w); R[7] = 2 * (y * z - x * w); R[8] = 1 - 2 * (x * x + y * y); return R; }
export const rot = (R, v) => [R[0] * v[0] + R[3] * v[1] + R[6] * v[2], R[1] * v[0] + R[4] * v[1] + R[7] * v[2], R[2] * v[0] + R[5] * v[1] + R[8] * v[2]], unrot = (R, v) => [R[0] * v[0] + R[1] * v[1] + R[2] * v[2], R[3] * v[0] + R[4] * v[1] + R[5] * v[2], R[6] * v[0] + R[7] * v[1] + R[8] * v[2]];

// Отсечь многоугольник полупространством dot(s, p) <= k
function clip(P, s, k) { const o = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], da = dot(s, a) - k, db = dot(s, b) - k; if (da <= 0) o.push(a); if (da < 0 && db > 0 || da > 0 && db < 0) { const t = da / (da - db); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); } } return o; }
// Из многих точек четыре: самая глубокая, самая далёкая от неё, дальше две по разные стороны
function four(L, n) {
  if (L.length <= 4) return L; const a = L.reduce((m, q) => q.d > m.d + 1e-4 ? q : m), far = (o, f) => o.reduce((m, q) => f(q) > f(m) ? q : m), d2 = (p, q) => (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2, b = far(L, q => d2(q.p, a.p)), e = [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]], s = cross(n, e), side = q => dot(s, [q.p[0] - a.p[0], q.p[1] - a.p[1], q.p[2] - a.p[2]]), c = far(L, side), d = far(L, q => -side(q)); return [...new Set([a, b, c, d])];
}
export function boxBox(A, B, margin = .01) {
  const d = [A.c[0] - B.c[0], A.c[1] - B.c[1], A.c[2] - B.c[2]]; let best = 1e9, N = null, kind = 0, ia = 0, ib = 0;
  const X = [ax(A, 0), ax(A, 1), ax(A, 2)], Y = [ax(B, 0), ax(B, 1), ax(B, 2)];
  for (let i = 0; i < 3; i++) { const n = X[i], s = dot(d, n), o = A.h[i] + reach(B, n) - Math.abs(s); if (o < -margin) return null; if (o < best - 1e-4) { best = o; N = s < 0 ? [-n[0], -n[1], -n[2]] : n; kind = 1; ia = i; } }
  for (let i = 0; i < 3; i++) { const n = Y[i], s = dot(d, n), o = reach(A, n) + B.h[i] - Math.abs(s); if (o < -margin) return null; if (o < best - 1e-3) { best = o; N = s < 0 ? [-n[0], -n[1], -n[2]] : n; kind = 2; ib = i; } }
  let eb = best - .004 - Math.abs(best) * .08, E = null; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { let n = cross(X[i], Y[j]); const l = Math.hypot(n[0], n[1], n[2]); if (l < .08) continue; n = [n[0] / l, n[1] / l, n[2] / l]; const s = dot(d, n), o = reach(A, n) + reach(B, n) - Math.abs(s); if (o < -margin) return null; if (o < eb) { eb = o; E = { n: s < 0 ? [-n[0], -n[1], -n[2]] : n, i, j }; } }
  if (E) { // ребро о ребро: одна точка
    const n = E.n, pa = [...A.c], pb = [...B.c]; for (let k = 0; k < 3; k++) { if (k !== E.i) { const s = dot(X[k], n) > 0 ? -A.h[k] : A.h[k]; for (let t = 0; t < 3; t++) pa[t] += X[k][t] * s; } if (k !== E.j) { const s = dot(Y[k], n) > 0 ? B.h[k] : -B.h[k]; for (let t = 0; t < 3; t++) pb[t] += Y[k][t] * s; } }
    const u = X[E.i], v = Y[E.j], w = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]], b = dot(u, v), D = 1 - b * b, s = D > 1e-6 ? (dot(u, w) - b * dot(v, w)) / D : 0, t = D > 1e-6 ? (b * dot(u, w) - dot(v, w)) / D : 0; return [{ p: [0, 1, 2].map(k => (pa[k] + u[k] * s + pb[k] + v[k] * t) / 2), n, d: eb }];
  }
  // грань о грань: R опорная, I приложенная; n смотрит из R в I
  const [Rf, I, RA, IA, i, n] = kind === 1 ? [A, B, X, Y, ia, [-N[0], -N[1], -N[2]]] : [B, A, Y, X, ib, N]; let m = 0, md = 1e9, sg = 1; for (let k = 0; k < 3; k++) { const q = dot(IA[k], n); if (-Math.abs(q) < md) { md = -Math.abs(q); m = k; sg = q > 0 ? -1 : 1; } }
  const u = (m + 1) % 3, v = (m + 2) % 3, c = [0, 1, 2].map(t => I.c[t] + IA[m][t] * I.h[m] * sg); let P = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => [0, 1, 2].map(t => c[t] + IA[u][t] * I.h[u] * a + IA[v][t] * I.h[v] * b));
  for (const k of [(i + 1) % 3, (i + 2) % 3]) { const s = RA[k], o = dot(s, Rf.c); P = clip(P, s, o + Rf.h[k]); if (!P.length) return null; P = clip(P, [-s[0], -s[1], -s[2]], Rf.h[k] - o); if (!P.length) return null; }
  const face = dot(n, Rf.c) + Rf.h[i], L = []; for (const p of P) { const dp = face - dot(n, p); if (dp > -margin) L.push({ p: [p[0] + n[0] * dp / 2, p[1] + n[1] * dp / 2, p[2] + n[2] * dp / 2], n: N, d: dp }); } const U = []; for (const q of L) if (!U.some(o => Math.abs(o.p[0] - q.p[0]) + Math.abs(o.p[1] - q.p[1]) + Math.abs(o.p[2] - q.p[2]) < .02)) U.push(q); return U.length ? four(U, n) : null;
}
// Шар (c, r) о коробку: толкает шар
export function ballBox(c, r, B, margin = .01) {
  const l = unrot(B.R, [c[0] - B.c[0], c[1] - B.c[1], c[2] - B.c[2]]), q = l.map((v, i) => Math.max(-B.h[i], Math.min(B.h[i], v))), e = [l[0] - q[0], l[1] - q[1], l[2] - q[2]], D = Math.hypot(e[0], e[1], e[2]); if (D > r + margin) return null; let n, d; if (D > 1e-6) { n = [e[0] / D, e[1] / D, e[2] / D]; d = r - D; } else { let k = 0, m = 1e9; for (let i = 0; i < 3; i++) if (B.h[i] - Math.abs(l[i]) < m) { m = B.h[i] - Math.abs(l[i]); k = i; } n = [0, 0, 0]; n[k] = l[k] < 0 ? -1 : 1; q[k] = n[k] * B.h[k]; d = r + m; }
  const w = rot(B.R, q); return [{ p: [w[0] + B.c[0], w[1] + B.c[1], w[2] + B.c[2]], n: rot(B.R, n), d }];
}
export function ballBall(a, ra, b, rb, margin = .01) { const e = [a[0] - b[0], a[1] - b[1], a[2] - b[2]], D = Math.hypot(e[0], e[1], e[2]); if (D > ra + rb + margin) return null; const n = D > 1e-6 ? e.map(v => v / D) : [0, 1, 0]; return [{ p: b.map((v, i) => v + n[i] * rb), n, d: ra + rb - D }]; }
