// Модель нарисованного дома. m.fam = 'draw', координаты внутри p от заднего левого угла габарита: x 0…W, z 0…L.
// p.lv[f] = { out: контур, rooms: [{ k, u, n, r: [x0,z0,x1,z1], o }], top: 'deck'|'roof'|'green' }, p.ops = [{ f, x, z, t, w?, h? }], p.paint = [{ f, x, z, wall?, clad?, tint? }], p.terr = [{ r, cov, rail }]
import { OPENINGS, WALLS, isSlab } from '../catalog.js';
import { spans } from '../plan.js';
import * as O from './outline.js';
const { G } = O, K = (i, j) => i + ',' + j;

export const WALLK = ['frame', 'glulam', 'timber', 'clt', 'sip', 'gas', 'brick', 'mono', 'tuff', 'shellst', 'icf', 'print3d', 'glass'];
export const FOUNDK = ['ush', 'slab', 'foam', 'mzlf', 'strip', 'piles', 'bored', 'posts'];
export const isHeavy = p => WALLS[p.wall]?.fam === 'stone';
export const deckH = p => isHeavy(p) ? 200 : 217;
export const fresh = (o = {}) => ({ W: 0, L: 0, H: 2900, D: 145, wall: 'frame', clad: 'larchV', tint: 0, found: 'ush', form: 'flat', pitch: 30, eave: 500, over: 400, rh: 195, hh: 245, roof: 'metal', roofTint: 0, step: 600, insul: true, inner: true, grail: 1, floors: 1, fin: { main: 'oak', wet: 'big' }, lv: [], ops: [], paint: [], terr: [], ...o });

// ---------- габарит: все координаты держим от угла, центр модуля двигаем вместе с ним ----------
const rot = (m, x, z) => { const a = (m.rot || 0) * Math.PI / 180, c = Math.cos(a), n = Math.sin(a); return [x * c + z * n, -x * n + z * c]; };
export const toLoc = (m, [x, z]) => { const a = (m.rot || 0) * Math.PI / 180, c = Math.cos(a), n = Math.sin(a), u = x - m.x, v = z - m.z; return [u * c - v * n + m.p.W / 2, u * n + v * c + m.p.L / 2]; };
export const toWld = (m, [x, z]) => { const q = rot(m, x - m.p.W / 2, z - m.p.L / 2); return [m.x + q[0], m.z + q[1]]; };
const mv = (r, dx, dz) => [r[0] + dx, r[1] + dz, r[2] + dx, r[3] + dz];
export function fit(m) { // после правки контура
  const p = m.p, b = O.bounds(p.lv[0].out), dx = -b[0], dz = -b[1], W = b[2] - b[0], L = b[3] - b[1];
  if (dx || dz || W !== p.W || L !== p.L) {
    const q = rot(m, (b[0] + b[2]) / 2 - p.W / 2, (b[1] + b[3]) / 2 - p.L / 2); m.x += q[0]; m.z += q[1]; p.W = W; p.L = L;
    for (const l of p.lv) { l.out = O.shift(l.out, dx, dz); for (const r of l.rooms || []) r.r = mv(r.r, dx, dz); }
    for (const l of [p.ops, p.paint]) for (const o of l) { o.x += dx; o.z += dz; } for (const t of p.terr) t.r = mv(t.r, dx, dz);
  }
  p.floors = p.lv.length; for (let f = 1; f < p.lv.length; f++) { const o = O.within(p.lv[f].out, p.lv[f - 1].out); if (o.length) p.lv[f].out = o; else { p.lv.length = f; break; } }
  p.floors = p.lv.length; p.ops = p.ops.filter(o => o.f < p.floors); p.paint = p.paint.filter(o => o.f < p.floors);
  p.lv.forEach(l => { l.rooms ||= []; const S = O.cellsOf(l.out); l.rooms = l.rooms.filter(r => [...O.rectCells(r.r)].some(k => S.has(k))); });
  // проёмы и отделка держатся за ближайшую стену; далеко от всех стен — стена исчезла
  const F = p.lv.map(l => O.facet(l.out)); p.ops = p.ops.filter(o => OPENINGS[o.t]?.inn || O.near(F[o.f], o.x, o.z).d < 1600); p.paint = p.paint.filter(o => O.near(F[o.f], o.x, o.z).d < 1600);
  return m;
}

// ---------- комнаты ----------
let rn = 0; export const roomKey = () => 'r' + Date.now().toString(36).slice(-5) + (rn++).toString(36);
// Подписи клеток: номер комнаты или −1 (остаток этажа, холл). Позже нарисованная лежит сверху
export function labels(l) { const S = O.cellsOf(l.out), M = new Map(); for (const k of S) M.set(k, -1); (l.rooms || []).forEach((r, i) => { for (const k of O.rectCells(r.r)) if (S.has(k)) M.set(k, i); }); return M; }
const lab = new WeakMap(), labOf = l => { const s = JSON.stringify([l.out, l.rooms?.map(r => r.r)]), c = lab.get(l); if (c?.s === s) return c.M; const M = labels(l); lab.set(l, { s, M }); return M; };
export const roomAt = (p, f, x, z) => { const l = p.lv?.[f]; if (!l) return null; const v = labOf(l).get(K(Math.floor(x / G), Math.floor(z / G))); return v == null ? null : v < 0 ? rest(l) : l.rooms[v]; };
export const rest = l => ({ k: 'rest', u: l.rest?.u || (l.rooms?.length ? 'hall' : 'studio'), n: l.rest?.n || (l.rooms?.length ? 'Холл' : 'Общая комната'), o: 1 });
const gc = new WeakMap(); // контур с дугами и дыра лестницы запоминаются
export function geo(p, f) { const l = p.lv?.[f]; if (!l) return null; const b = f ? p.lv[f - 1] : null, s = JSON.stringify([l.out, b && [b.out, b.rooms, p.H, p.D, p.wall, p.ops]]), c = gc.get(l); if (c?.s === s) return c; const F = O.facet(l.out); let hole = null; if (b) { const r = stairRoom(p, f - 1); if (r) { const q = flight(clear(p, O.facet(b.out), r.r, p.D, inner(p, f - 1)), p.H + deckH(p)); if (q.ok) hole = q.hole; } } const g = { s, F, hole }; gc.set(l, g); return g; }
export const isIn = (p, f, x, z) => { const g = geo(p, f), h = g?.hole; return !!g && O.inside(g.F.pts, x, z) && !(h && x > h[0] && x < h[2] && z > h[1] && z < h[3]); };
export const roomCells = (l, i) => { const S = new Set(); for (const [k, v] of labOf(l)) if (v === i) S.add(k); return S; };
const COST = { hall: 0, stair: 0, live: 1, studio: 1, dine: 2, kitchen: 2, work: 5, library: 5 }, WET = new Set(['bathroom', 'wc', 'shower', 'sauna', 'hamam', 'laundry', 'spa', 'tech', 'ward']);
const cost = u => COST[u] ?? (WET.has(u) ? 30 : 9);
export const PD = 95;
// Перегородки этажа: [{ side, ax, c, a, b, pairs, doors: [{ u, t }] }]. ax 0 — вдоль z при x = c, ax 1 — вдоль x при z = c
export function inner(p, f) {
  const l = p.lv[f], M = labOf(l), R = i => i < 0 ? rest(l) : l.rooms[i], open = (a, b) => R(a).o && R(b).o, runs = [];
  for (const ax of [0, 1]) { const E = new Map(); for (const [k, v] of M) { const [i, j] = k.split(',').map(Number), q = ax ? K(i, j - 1) : K(i - 1, j), w = M.get(q); if (w == null || w === v || open(v, w)) continue; const c = ax ? j : i, s = ax ? i : j; if (!E.has(c)) E.set(c, []); E.get(c).push([s, Math.min(v, w), Math.max(v, w)]); }
    for (const [c, L] of E) { L.sort((x, y) => x[0] - y[0]); let r = null; for (const [s, v, w] of L) { if (r && r.b === s * G) { r.b += G; const q = r.pairs[r.pairs.length - 1]; if (q.v === v && q.w === w) q.b += G; else r.pairs.push({ v, w, a: s * G, b: s * G + G }); } else runs.push(r = { ax, c: c * G, a: s * G, b: s * G + G, pairs: [{ v, w, a: s * G, b: s * G + G }] }); } } }
  runs.forEach((r, i) => { r.side = 'wP' + (i + 1); r.doors = []; });
  // стык перегородок: продольные идут насквозь, поперечные упираются в них
  for (const r of runs) { r.a0 = r.a; r.b0 = r.b; if (r.ax) { r.stops = runs.filter(q => !q.ax && q.c >= r.a - 1 && q.c <= r.b + 1 && q.a <= r.c + 1 && q.b >= r.c - 1).map(q => q.c).sort((a, b) => a - b); } else { const t = (v, s) => runs.some(q => q.ax && Math.abs(q.c - v) < 1 && q.a <= r.c + 1 && q.b >= r.c - 1) ? s * PD / 2 : 0; r.a0 += t(r.a, -1); r.b0 += t(r.b, 1); r.stops = []; } }
  // двери руками
  const done = new Set(), key = q => q.v + '|' + q.w, used = [], room = (r, u, w) => { const e = w / 2 + 190, s = [r.a, ...r.stops, r.b].filter((v, i, a) => !i || v > a[i - 1] + 1); for (let i = 0; i + 1 < s.length; i++) if (u >= s[i] && u <= s[i + 1]) return s[i + 1] - s[i] < 2 * e ? null : Math.max(s[i] + e, Math.min(s[i + 1] - e, u)); return null; };
  for (const o of p.ops) { if (o.f !== f || !OPENINGS[o.t]?.inn && o.t !== 'hole') continue; let b = null; for (const r of runs) { const u = r.ax ? o.x : o.z, c = r.ax ? o.z : o.x, d = Math.hypot(c - r.c, Math.max(0, r.a - u, u - r.b)); if (d < 900 && (!b || d < b.d)) b = { r, u: Math.max(r.a, Math.min(r.b, u)), d }; } if (!b) continue; const u = room(b.r, b.u, o.w || OPENINGS[o.t].w), q = b.r.pairs.find(q => b.u >= q.a - 1 && b.u <= q.b + 1); if (u == null || !q) continue; b.r.doors.push({ u, t: o.t, w: o.w, src: o }); done.add(key(q)); used.push([q.v, q.w]); }
  // и сами: от холла ко всем комнатам, через ванные и спальни только когда иначе никак
  const V = new Set(M.values()), W = new Map(), far = { pairs: [] }; void far; for (const r of runs) { const s = [r.a, ...r.stops, r.b]; for (const q of r.pairs) { const cut = [q.a, ...s.filter(v => v > q.a && v < q.b), q.b]; for (let i = 0; i + 1 < cut.length; i++) { const L = cut[i + 1] - cut[i], k = key(q); if (L >= 1000 && (!W.has(k) || W.get(k).L < L)) W.set(k, { v: q.v, w: q.w, L, r, u: (cut[i] + cut[i + 1]) / 2 }); } } }
  const par = new Map([...V].map(v => [v, v])), find = v => { while (par.get(v) !== v) v = par.get(v); return v; }, uni = (a, b) => par.set(find(a), find(b));
  for (const [v, w] of used) uni(v, w); for (const [k, v] of M) { const [i, j] = k.split(',').map(Number); for (const q of [K(i + 1, j), K(i, j + 1)]) { const w = M.get(q); if (w != null && w !== v && open(v, w)) uni(v, w); } }
  for (const e of [...W.values()].sort((a, b) => Math.min(cost(R(a.v).u), cost(R(a.w).u)) - Math.min(cost(R(b.v).u), cost(R(b.w).u)) || b.L - a.L)) { if (find(e.v) === find(e.w)) continue; uni(e.v, e.w); const wide = Math.min(1000, e.L); void wide; const u = room(e.r, e.L > 3200 ? e.u - e.L / 2 + 900 : e.u, 800); if (u != null) e.r.doors.push({ u, t: 'di8', auto: 1 }); }
  return runs;
}
// Переход упирается в закругление: на дуге появляется плоская грань, к ней он и примыкает
function flatten(m, t, w) {
  const p = m.p; if (!p.lv?.length) return; const F = O.facet(p.lv[0].out), c = [p.W / 2, p.L / 2], d = [t[0] - c[0], t[1] - c[1]]; let hit = null;
  for (const q of F.walls) { const e = [q.b[0] - q.a[0], q.b[1] - q.a[1]], k = d[0] * e[1] - d[1] * e[0]; if (Math.abs(k) < 1e-6) continue; const a = [q.a[0] - c[0], q.a[1] - c[1]], s = (a[0] * e[1] - a[1] * e[0]) / k, u = (a[0] * d[1] - a[1] * d[0]) / k; if (s > 0 && u > -.01 && u < 1.01 && (!hit || s > hit.s)) hit = { s, q }; }
  if (!hit || hit.q.d >= 0 || hit.q.L >= w + 500) return; const i = -1 - hit.q.e, A = F.walls.filter(q => q.e === hit.q.e), fl = (A.indexOf(hit.q) + .5) / A.length, v = p.lv[0].out[i];
  for (const l of p.lv) l.out = l.out.map(q => q[0] === v[0] && q[1] === v[1] && q[2] === v[2] ? [q[0], q[1], q[2], fl] : q);
}
// Двери и окна рисунка → проёмы стен. Вызывается до расстановки высот и переходов
export function prep(m, ms) {
  if (ms) for (const l of ms) if (l.fam === 'link' && [l.p.a, l.p.b].includes(m.id)) { const o = ms.find(q => q.id === (l.p.a === m.id ? l.p.b : l.p.a)); if (o && o !== m) flatten(m, toLoc(m, [o.x, o.z]), l.p.w); }
  const p = m.p; if (!p.lv?.length) return; const keep = m.openings.filter(o => o.wall && !o.drw); m.openings = keep; const deck = p.terr.map(t => t.r);
  p.lv.forEach((l, f) => { const F = O.facet(l.out); for (const o of p.ops) { if (o.f !== f || OPENINGS[o.t]?.inn || !OPENINGS[o.t]) continue; const q = O.near(F, o.x, o.z); if (!q || q.d > 1600) continue; if (o.t === 'hole' && roomEdge(p, o)) continue; const c = OPENINGS[o.t], n = [q.w.a[0] + q.w.U[0] * q.u - q.w.U[1] * 500, q.w.a[1] + q.w.U[1] * q.u + q.w.U[0] * 500], onD = f ? isIn(p, f - 1, ...n) : deck.some(r => n[0] > r[0] - 50 && n[0] < r[2] + 50 && n[1] > r[1] - 50 && n[1] < r[3] + 50); m.openings.push({ drw: 1, wall: 'w' + q.w.i, type: o.t, u: q.u, floor: f, ...(o.w ? { w: o.w } : {}), ...(o.h ? { h: o.h } : {}), ...((c.door || c.k === 'door') && onD ? { linked: 1 } : {}) }); } });
  m.openings.forEach((o, i) => o.oi ??= i);
}
const roomEdge = (p, o) => inner(p, o.f).some(r => r.doors.some(d => d.src === o));

// ---------- лестница ----------
export const stairRoom = (p, f) => (p.lv[f]?.rooms || []).find(r => r.u === 'stair');
// Два марша с площадкой в чистом прямоугольнике c: тот же расчёт, что uStair в rooms.js
export function flight(c, H) {
  const rot = c[3] - c[1] > c[2] - c[0], [x0, x1, z0, z1] = rot ? [c[1], c[3], c[0], c[2]] : [c[0], c[2], c[1], c[3]], n = 2 * Math.ceil(H / 2 / 178), rs = H / n, w1 = Math.min(1150, (z1 - z0 - 90) / 2), w = x0 + Math.max(950, w1) + 240 * (n / 2 - 1) >= x1 - 550 ? Math.min(w1, 950) : w1, ld = Math.max(950, w), k = n / 2 - 1, g = Math.min(290, Math.max(240, (x1 - x0 - ld - 750) / k)), xe = x0 + ld + g * k, h = [x0 - 20, z0 - 20, xe + 30, z0 + 2 * w + 90];
  return { hole: rot ? [h[1], h[0], h[3], h[2]] : h, h, rot, ok: xe < x1 - 550 && w > 850, n, rs, w, g, k, x0, z0, ld, xe };
}
// Чистое место внутри прямоугольника комнаты: без толщины наружных стен и перегородок
export function clear(p, F, r, D, runs) {
  const c = [...r], b = O.grow(F.pts, -(D + 15)), xm = (r[0] + r[2]) / 2, zm = (r[1] + r[3]) / 2, sx = spans(b, 1, zm).find(s => s[0] < xm && s[1] > xm), sz = spans(b, 0, xm).find(s => s[0] < zm && s[1] > zm);
  if (sx) { c[0] = Math.max(c[0], sx[0]); c[2] = Math.min(c[2], sx[1]); } if (sz) { c[1] = Math.max(c[1], sz[0]); c[3] = Math.min(c[3], sz[1]); }
  const e = PD / 2 + 16; for (const q of runs) { const a = q.ax ? r[0] : r[1], d = q.ax ? r[2] : r[3]; if (q.b < a + 100 || q.a > d - 100) continue; for (const i of [0, 1]) { const k = q.ax ? 1 + 2 * i : 2 * i; if (Math.abs(r[k] - q.c) < 2) c[k] = i ? Math.min(c[k], q.c - e) : Math.max(c[k], q.c + e); } } return c;
}

export { G, O, isSlab };
