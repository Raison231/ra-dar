// Сети дома, общая часть: где можно вести трассу, как найти путь, где стена для розетки. Мм, мировые координаты.
// Опирается на комнаты из engine/interior/space.js, поэтому работает с любым домом: каркас, купол, юрта, вилла.
import { space, reach, axes, roomAt, C } from '../interior/space.js';
import { furnishAll, furnishRoom, clear } from '../interior/layout.js';
import { ITEMS } from '../interior/catalog.js';
import { GROUND } from '../catalog.js';
import { buildings } from '../buildings.js';

export const WETU = new Set(['bathroom', 'wc', 'shower', 'laundry', 'sauna', 'hamam', 'pool', 'steam', 'wash', 'plunge', 'bkit', 'bwash']);
const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const FURN = new Set(['kitchen', 'studio', 'bathroom', 'wc', 'shower', 'laundry', 'sleep', 'live', 'work', 'sauna', 'hamam', 'kids', 'dine', 'cinema', 'gym', 'library']);

// Место для сетей: этажи, проходимые клетки, здания, мебель и сантехника
export async function field(P, B, { tick } = {}) {
  const S = space(B, P), own = P.interior?.items?.length, uses = P.interior?.uses || {}; let items = [];
  if (own) items = P.interior.items.filter(i => i && ITEMS[i.t] && Array.isArray(i.s)); else { const beds = S.levels.some(l => l.f > 0 && l.list.some(r => r.u === 'sleep')); for (const LV of S.levels) for (const r of LV.list) { const u = uses[r.key] || r.u; if (r.out || !FURN.has(u)) continue; if (tick) await tick(r.n); try { items.push(...furnishRoom(S, LV, r, items, { use: u, seed: 1, noBed: beds && LV.f === 0 })); } catch (e) { console.warn(e); } } for (const LV of S.levels) try { clear(S, LV, items); } catch { /* обстановка для примера */ } }
  const ids = new Map(); for (const b of buildings(P)) for (const i of b.mods) ids.set(i, b);
  for (const LV of S.levels) { const { nx, nz, room, lab, wall, rooms } = LV, N = nx * nz, pass = new Uint8Array(N), edge = new Uint8Array(N); let q = [];
    for (let c = 0; c < N; c++) { const r = rooms[room[c] - 1]; if (r && !r.bad && !r.out) { pass[c] = 2; q.push(c); } }
    for (let k = 0; k < 5; k++) { const w = []; for (const c of q) for (const d of [1, -1, nx, -nx]) { const e = c + d; if (e >= 0 && e < N && !pass[e] && lab[e] !== -1) { pass[e] = 1; w.push(e); } } q = w; }
    for (let c = 0; c < N; c++) if (pass[c] === 2) for (const d of [1, -1, nx, -nx, 2, -2, 2 * nx, -2 * nx]) if (pass[c + d] !== 2) { edge[c] = 1; break; }
    bridge(LV, pass); LV.pass = pass; LV.edge = edge; for (const r of LV.list) { r.use = uses[r.key] || r.u; r.b0 = ids.get(r.mod)?.id || 'x'; const m = P.mods[r.mod]; r.low = !r.out && (m.fam !== 'house' && m.fam !== 'plan' && m.fam !== 'ngon' || GROUND.includes(m.p.form)); r.H = r.low ? -40 : Math.min(r.ceil || 2600, 3600) - 120; } }
  return { S, P, B, items, T: S.T, blds: buildings(P).filter(b => S.levels.some(l => l.list.some(r => !r.out && r.b0 === b.id))) };
}
// Части этажа, отделённые друг от друга (корпуса виллы, пристройки), соединяем коротким проходом
function bridge(LV, pass) { const { nx, nz } = LV, N = nx * nz, dl = [1, -1, nx, -nx]; for (let g = 0; g < 40; g++) { const id = new Int32Array(N); let n = 0, big = 0, bs = 0; for (let c = 0; c < N; c++) { if (!pass[c] || id[c]) continue; n++; const q = [c]; id[c] = n; for (let i = 0; i < q.length; i++) for (const d of dl) { const e = q[i] + d; if (e >= 0 && e < N && pass[e] && !id[e]) { id[e] = n; q.push(e); } } if (q.length > bs) { bs = q.length; big = n; } } if (n < 2) return;
  const par = new Int32Array(N).fill(-2), q = []; for (let c = 0; c < N; c++) if (id[c] === big) { par[c] = -1; q.push(c); } let hit = -1; for (let i = 0; i < q.length && hit < 0; i++) { const c = q[i], x = c % nx; for (const d of dl) { const e = c + d; if (e < 0 || e >= N || par[e] !== -2 || d === 1 && x === nx - 1 || d === -1 && !x) continue; par[e] = c; if (id[e]) { hit = e; break; } q.push(e); } } if (hit < 0) return; for (let c = par[hit]; c >= 0 && id[c] !== big; c = par[c]) pass[c] = 1; } }
// Двоичная куча по числовому ключу
class Heap { constructor() { this.k = []; this.v = []; } get n() { return this.k.length; } push(k, v) { const K = this.k, V = this.v; let i = K.length; K.push(k); V.push(v); while (i) { const p = i - 1 >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; } pop() { const K = this.k, V = this.v, r = V[0], k = K.pop(), v = V.pop(), n = K.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; } return r; } }
const TURN = 5;
// Дерево кратчайших путей от точки по всему этажу. Путь вдоль стен дешевле, поворот стоит дороже, стена проходима
export function tree(LV, from, to = null) {
  const { nx, nz, pass, edge } = LV, N = nx * nz, best = new Float32Array(N * 4).fill(1e9), par = new Int32Array(N * 4).fill(-1), h = new Heap(), dl = [1, -1, nx, -nx], tx = to == null ? 0 : to % nx, tz = to == null ? 0 : Math.floor(to / nx), H = to == null ? () => 0 : c => Math.abs(c % nx - tx) + Math.abs(Math.floor(c / nx) - tz); let end = -1;
  for (let d = 0; d < 4; d++) { best[from * 4 + d] = 0; h.push(H(from), from * 4 + d); } const done = new Uint8Array(N * 4);
  while (h.n) { const s = h.pop(); if (done[s]) continue; done[s] = 1; const c = s >> 2, d = s & 3; if (c === to) { end = s; break; } for (let k = 0; k < 4; k++) { if ((k ^ 1) === d && c !== from) continue; const e = c + dl[k]; if (e < 0 || e >= N || !pass[e]) continue; const w = best[s] + (pass[e] === 1 ? 2 : edge[e] ? 1 : 1.5) + (k === d ? 0 : TURN), q = e * 4 + k; if (w < best[q]) { best[q] = w; par[q] = s; h.push(w + H(e), q); } } }
  const tip = c => { if (c === to && end >= 0) return end; let b = -1; for (let d = 0; d < 4; d++) if (best[c * 4 + d] < 1e9 && (b < 0 || best[c * 4 + d] < best[b])) b = c * 4 + d; return b; };
  return { from, dist: c => { const t = tip(c); return t < 0 ? 1e9 : best[t] * C; }, cells: c => { let s = tip(c); if (s < 0) return null; const o = []; for (let g = 0; s >= 0 && g < 1e5; g++) { const q = s >> 2; if (o[o.length - 1] !== q) o.push(q); s = par[s]; } return o.reverse(); } };
}
// Убрать ступеньки: путь вдоль повёрнутой стены становится прямым
export function slim(p, eps = 115) { if (p.length < 3) return p; const a = p[0], b = p[p.length - 1], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; let m = 0, k = 0; for (let i = 1; i < p.length - 1; i++) { const t = Math.max(0, Math.min(1, ((p[i][0] - a[0]) * dx + (p[i][1] - a[1]) * dz) / L / L)), d = Math.hypot(p[i][0] - a[0] - dx * t, p[i][1] - a[1] - dz * t); if (d > m) { m = d; k = i; } } return m <= eps ? [a, b] : [...slim(p.slice(0, k + 1), eps).slice(0, -1), ...slim(p.slice(k), eps)]; }
export const xz = (LV, cells) => cells.map(c => [LV.cx(c), LV.cz(c)]);
// Ближайшая проходимая клетка к точке
export function snap(LV, x, z, r = 12) { const c = LV.cell(x, z); if (c < 0) return -1; if (LV.pass[c]) return c; let b = -1, bd = 1e9; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const e = c + i + j * LV.nx, d = i * i + j * j; if (d < bd && LV.pass[e]) { bd = d; b = e; } } return b; }
// Стояк между этажами: ближайшее к узлу место, которое есть на обоих этажах. way: путь к нему по этажу узла
export function riser(F, f0, x, z, f, t0) { const A = F.S.levels[f0], L = F.S.levels[f]; if (f === f0) return { x, z, way: [] }; let b = null; for (let c = 0; c < L.nx * L.nz; c++) { if (!L.pass[c]) continue; const X = L.cx(c), Z = L.cz(c), a = A.cell(X, Z); if (a < 0 || !A.pass[a]) continue; const d = Math.hypot(X - x, Z - z) + (L.edge[c] || L.pass[c] === 1 ? 0 : 500); if (!b || d < b.d) b = { d, x: X, z: Z, a }; } if (!b) return null; if (b.d < 250) return { x, z, way: [] }; const cs = t0.cells(b.a); return cs ? { x: b.x, z: b.z, way: [...slim(xz(A, cs)).slice(1, -1), [b.x, b.z]] } : null; }
export const lenOf = p => p.reduce((s, q, i) => i ? s + Math.hypot(...q.map((v, k) => v - p[i - 1][k])) : 0, 0);

// Точки у стен комнаты: [{ x, z, n: [внутрь] }]. Двери, окна в пол и шкафы пропускаются
export function wallSpots(F, LV, r, h = 300) {
  if (r.ws?.[h]) return r.ws[h]; const o = [], { nx, room } = LV, id = LV.rooms.indexOf(r) + 1, tall = F.items.filter(i => i.lv === LV.f && ['store', 'kitchen', 'bath', 'spa', 'fire'].includes(ITEMS[i.t]?.c) && i.s[1] > h && ITEMS[i.t].at === 'floor');
  for (let c = 0; c < nx * LV.nz; c++) { if (room[c] !== id) continue; for (const [dx, dz] of D4) { if (room[c + dx + dz * nx] === id) continue; const x = LV.cx(c), z = LV.cz(c), d = reach(LV, x, z, dx, dz, 120, Math.max(100, h - 100), h + 120, 320); if (d > 300) continue; const px = x + dx * d, pz = z + dz * d;
    if (LV.doors.some(q => Math.hypot(q.x - px, q.z - pz) < q.w / 2 + 130) || LV.wins.some(q => q.sill < h + 120 && q.top > h && Math.hypot(q.x - px, q.z - pz) < q.w / 2 + 90)) continue; const hid = tall.some(i => { const { X, Z } = axes(i.r * Math.PI / 180), u = (px - i.x) * X[0] + (pz - i.z) * X[1], v = (px - i.x) * Z[0] + (pz - i.z) * Z[1]; return Math.abs(u) < i.s[0] / 2 + 40 && Math.abs(v) < i.s[2] / 2 + 120; }); o.push({ x: px, z: pz, n: [-dx, -dz], c, hid }); } }
  (r.ws ||= {})[h] = o; return o;
}
// Стена за предметом: u сдвиг вдоль предмета
export function behind(LV, it, u = 0, h = 300) { const { X, Z } = axes(it.r * Math.PI / 180), x = it.x + X[0] * u, z = it.z + X[1] * u, d = reach(LV, x, z, -Z[0], -Z[1], 80, Math.max(100, h - 100), h + 150, 1600); return d < 1500 ? { x: x - Z[0] * d, z: z - Z[1] * d, n: [Z[0], Z[1]] } : { x, z, n: [Z[0], Z[1]], free: 1 }; }
export const itemsIn = (F, LV, r, t) => F.items.filter(i => i.lv === LV.f && (!t || [].concat(t).includes(i.t)) && roomAt(LV, i.x, i.z) === r);
// Комнаты по обе стороны двери
export function sides(LV, d) { const n = [-d.uz, d.ux]; return [1, -1].map(s => { for (const k of [350, 550, 800]) { const r = roomAt(LV, d.x + n[0] * k * s, d.z + n[1] * k * s); if (r && !r.bad) return { r, n: [n[0] * s, n[1] * s] }; } return { r: null, n: [n[0] * s, n[1] * s] }; }); }
// Наружные двери здания: [{ d, LV, r внутри, n наружу }]
export function entries(F, b) { const o = []; for (const LV of F.S.levels) for (const d of LV.doors) { const [a, c] = sides(LV, d), i = a.r && !a.r.out ? a : c.r && !c.r.out ? c : null, e = i === a ? c : a; if (!i || i.r.b0 !== b.id || e.r && !e.r.out) continue; o.push({ d, LV, r: i.r, n: e.n, deck: e.r }); } return o.sort((p, q) => p.LV.f - q.LV.f || q.d.w - p.d.w); }
export const r0 = v => Math.round(v), r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100;
export { axes, roomAt, reach, C, ITEMS };
void furnishAll;
