// Районы: форма участков, стройка формы инструментом, контур границы. Сетка 2 м, участок 32×32 клетки, хранится в поле zf (engine/net/zones.js)
import { ZF, bit } from '../net/zones.js';
export const G = 2, N = 32, CELL = 64;
const fl = Math.floor, hyp = Math.hypot, HEX = '0123456789abcdef';
export const unpack = zf => { const a = new Uint8Array(N * N); if (typeof zf !== 'string' || !ZF.test(zf)) return a.fill(1); for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) a[v * N + u] = bit(zf, u, v); return a; };
// → '' если участок занят весь, null если пусто, иначе 256 знаков
export const pack = a => { let n = 0, s = ''; for (let k = 0; k < a.length; k += 4) { const q = a[k] << 3 | a[k + 1] << 2 | a[k + 2] << 1 | a[k + 3]; n += a[k] + a[k + 1] + a[k + 2] + a[k + 3]; s += HEX[q]; } return n === N * N ? '' : n ? s : null; };
// ---------- фигуры: (x, z) → внутри ли; метры мира ----------
export const SHAPES = { kvadrat: 'Квадрат', krug: 'Круг', pol: 'Полукруг', tochki: 'По точкам' };
export const inPoly = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[i], [d, e] = P[j]; if (b > z !== e > z && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
// Контур фигуры до привязки к сетке: для предпросмотра и проверки
export function outline({ k, x, z, R, r = 0, pts }) {
  if (k === 'tochki') return pts; const c = Math.cos(r), s = Math.sin(r), f = (a, b) => [x + a * c + b * s, z - a * s + b * c];
  if (k === 'kvadrat') return [[-R, -R], [R, -R], [R, R], [-R, R]].map(q => f(...q)); const P = [], n = 48, [a0, a1] = k === 'pol' ? [0, Math.PI] : [0, Math.PI * 2]; for (let i = 0; i <= (k === 'pol' ? n : n - 1); i++) { const a = a0 + (a1 - a0) * i / n; P.push(f(Math.cos(a) * R, -Math.sin(a) * R)); } return P;
}
// Фигура по участкам: Map 'i,j' → Uint8Array
export function stamp(P) {
  const M = new Map(); if (!P || P.length < 3) return M; const xs = P.map(p => p[0]), zs = P.map(p => p[1]), u0 = fl(Math.min(...xs) / G), u1 = fl(Math.max(...xs) / G), v0 = fl(Math.min(...zs) / G), v1 = fl(Math.max(...zs) / G); if ((u1 - u0) * (v1 - v0) > 400 * 400) return M;
  for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) if (inPoly(P, (u + .5) * G, (v + .5) * G)) { const i = fl(u / N), j = fl(v / N), id = i + ',' + j; (M.get(id) || M.set(id, new Uint8Array(N * N)).get(id))[(v - j * N) * N + u - i * N] = 1; } return M;
}
export const count = M => { let n = 0; for (const a of M.values()) for (const b of a) n += b; return n; };
// Что станет с районом: cur Map 'i,j' → клетки; → [{ id, zf }] только изменившееся, zf null значит участок отпустить
export function join(cur, add, cut) { const L = []; for (const [id, b] of add) { const a = cur.get(id); if (cut && !a) continue; const n = a ? a.slice() : new Uint8Array(N * N); let d = 0; for (let k = 0; k < n.length; k++) if (b[k] && n[k] !== (cut ? 0 : 1)) { n[k] = cut ? 0 : 1; d = 1; } if (d) L.push({ id, zf: pack(n), a: n }); } return L; }
// Отступы от чужих: клетки фигуры, что попали в чужой участок, выпадают
export function free(M, foreign) { const who = new Set(); for (const id of [...M.keys()]) if (foreign.has(id)) { who.add(foreign.get(id)); M.delete(id); } return [...who]; }
// ---------- контур: замкнутые линии по краю, район слева по ходу ----------
export function loops(M, soft = 4) {
  const has = (u, v) => { const i = fl(u / N), j = fl(v / N), a = M.get(i + ',' + j); return a ? a[(v - j * N) * N + u - i * N] : 0; }, E = new Map(), key = (u, v) => u + ',' + v; let left = 0;
  const edge = (a, b, c, d) => { const k = key(a, b); (E.get(k) || E.set(k, []).get(k)).push([c, d]); left++; };
  for (const [id, a] of M) { const [i, j] = id.split(',').map(Number), U = i * N, V = j * N; for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) { if (!a[v * N + u]) continue; const x = U + u, z = V + v, A = v ? a[(v - 1) * N + u] : has(x, z - 1), B = v < N - 1 ? a[(v + 1) * N + u] : has(x, z + 1), C = u ? a[v * N + u - 1] : has(x - 1, z), D = u < N - 1 ? a[v * N + u + 1] : has(x + 1, z); if (!A) edge(x, z, x + 1, z); if (!D) edge(x + 1, z, x + 1, z + 1); if (!B) edge(x + 1, z + 1, x, z + 1); if (!C) edge(x, z + 1, x, z); } }
  const out = []; for (const [k0, L0] of E) while (L0.length) { const P = [], s = k0.split(',').map(Number); let p = s, d = null; for (;;) { const L = E.get(key(...p)); if (!L?.length) break; let n = 0; if (L.length > 1 && d) n = Math.max(0, L.findIndex(q => (q[0] - p[0]) * d[1] - (q[1] - p[1]) * d[0] < 0)); const q = L.splice(n, 1)[0]; P.push([p[0] * G, p[1] * G]); d = [q[0] - p[0], q[1] - p[1]]; p = q; if (p[0] === s[0] && p[1] === s[1]) break; } if (P.length > 3) out.push(P); } void left;
  // Ступеньки сетки сглаживаются, прямые стороны остаются прямыми
  return out.map(P => { for (let t = 0; t < soft; t++) P = P.map((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length]; return [(a[0] + 2 * p[0] + b[0]) / 4, (a[1] + 2 * p[1] + b[1]) / 4]; }); return P; });
}
// Середина района: клетка, что ближе всего к центру тяжести
export function heart(M) { let x = 0, z = 0, n = 0; for (const [id, a] of M) { const [i, j] = id.split(',').map(Number); for (let k = 0; k < a.length; k++) if (a[k]) { x += i * N + k % N + .5; z += j * N + fl(k / N) + .5; n++; } } if (!n) return [0, 0]; x /= n; z /= n; let b = null, bd = 1e9; for (const [id, a] of M) { const [i, j] = id.split(',').map(Number); for (let k = 0; k < a.length; k++) if (a[k]) { const u = i * N + k % N + .5, v = j * N + fl(k / N) + .5, d = hyp(u - x, v - z); if (d < bd) { bd = d; b = [u, v]; } } } return [b[0] * G, b[1] * G]; }
