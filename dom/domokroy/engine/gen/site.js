// Место, куда встанет район: рельеф, вода, берег, что уже построено и какие дороги рядом. Без three.js. Метры.
import { Land } from '../world/land.js';
import { modsOf, ROADS } from '../world/objects.js';
import { ITEMS, LINES } from '../yard/catalog.js';
export const PI = Math.PI, r2 = v => Math.round(v * 100) / 100, cl = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;
export const rnd = seed => { let s = (seed | 0) ^ 0x9e3779b9; const f = () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; f(); f(); return Object.assign(f, { in: (a, b) => a + f() * (b - a), of: l => l[Math.floor(f() * l.length)], ok: p => f() < p, mix: l => { l = [...l]; for (let i = l.length; --i > 0;) { const j = Math.floor(f() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; } }); };
// Занятое место: повёрнутые прямоугольники на сетке
export class Occ {
  constructor() { this.g = new Map(); this.n = 0; }
  box(x, z, w, l, r = 0, tag = 0) { const c = Math.cos(r), s = Math.sin(r); return { x, z, a: w / 2, b: l / 2, c, s, tag, ex: Math.abs(c) * w / 2 + Math.abs(s) * l / 2, ez: Math.abs(s) * w / 2 + Math.abs(c) * l / 2 }; }
  each(b, f) { for (let i = Math.floor((b.x - b.ex) / 16); i <= Math.floor((b.x + b.ex) / 16); i++) for (let j = Math.floor((b.z - b.ez) / 16); j <= Math.floor((b.z + b.ez) / 16); j++) { const k = i * 65536 + j, q = f(k); if (q) return q; } }
  add(x, z, w, l, r, tag) { const b = this.box(x, z, w, l, r, tag); this.each(b, k => { const l = this.g.get(k); l ? l.push(b) : this.g.set(k, [b]); }); this.n++; return b; }
  hit(x, z, w, l, r, skip) { const b = this.box(x, z, w, l, r); return this.each(b, k => { for (const q of this.g.get(k) || []) if (q.tag !== skip && over(b, q)) return q; }) || null; }
  seg(a, b, w, tag) { const d = hyp(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(d / 24)), r = Math.atan2(b[0] - a[0], b[1] - a[1]); for (let i = 0; i < n; i++) { const t = (i + .5) / n; this.add(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, w, d / n, r, tag); } }
}
const over = (p, q) => { const dx = q.x - p.x, dz = q.z - p.z; if (Math.abs(dx) > p.ex + q.ex || Math.abs(dz) > p.ez + q.ez) return false; for (const [m, n] of [[p, q], [q, p]]) { const cc = m.c * n.c + m.s * n.s, cs = m.c * n.s - m.s * n.c, u = dx * m.c - dz * m.s, v = dx * m.s + dz * m.c; if (Math.abs(u) > m.a + Math.abs(cc) * n.a + Math.abs(cs) * n.b || Math.abs(v) > m.b + Math.abs(cs) * n.a + Math.abs(cc) * n.b) return false; } return true; };
const roadW = o => (o.w || ROADS[o.t]?.w || (LINES[o.t]?.w || 1200) / 1000) + 2 * (o.walk ?? ROADS[o.t]?.walk ?? 0);
export function fill(occ, o, skip) {
  if (o.k === 'land' || o.k === 'clear' || o.k === 'cell') return; if (o.k === 'line') { for (let i = 1; i < o.pts.length; i++) occ.seg(o.pts[i - 1], o.pts[i], roadW(o), ROADS[o.t] ? 'road' : 'line'); return; }
  if (o.k === 'vox') { const [i, , k] = o.id.slice(2).split(',').map(Number); occ.add(i * 8 + 4, k * 8 + 4, 8, 8, 0); return; } if (!o.p || skip) return;
  const s = +o.s || 1, w = o.size ? [o.size[0] * s, o.size[2] * s] : o.k === 'area' || o.k === 'lake' ? [o.w, o.l] : (ITEMS[o.t]?.w || [800, 800]).map(v => Math.min(v, 1800) / 1000); occ.add(o.p[0], o.p[2], w[0], w[1], o.r || 0, o.k === 'area' ? 'area' : 0);
}
// Линия воды: где поверхность пересекает уровень lv. Возвращает ломаные, самая длинная первой
export function contour(f, x, z, R, st) {
  const n = Math.ceil(R / st), W = 2 * n + 1, H = new Float32Array(W * W); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) H[j * W + i] = f(x + (i - n) * st, z + (j - n) * st); const E = new Map(), P = new Map(), pt = (k, a, b, ax, az, bx, bz) => { if (!P.has(k)) { const t = a / (a - b); P.set(k, [x + (ax + (bx - ax) * t - n) * st, z + (az + (bz - az) * t - n) * st]); } return k; }, link = (a, b) => { (E.get(a) || E.set(a, []).get(a)).push(b); (E.get(b) || E.set(b, []).get(b)).push(a); };
  for (let j = 0; j + 1 < W; j++) for (let i = 0; i + 1 < W; i++) { const a = H[j * W + i], b = H[j * W + i + 1], c = H[(j + 1) * W + i + 1], d = H[(j + 1) * W + i], q = []; if (a > 0 !== b > 0) q.push(pt(`h${i},${j}`, a, b, i, j, i + 1, j)); if (b > 0 !== c > 0) q.push(pt(`v${i + 1},${j}`, b, c, i + 1, j, i + 1, j + 1)); if (c > 0 !== d > 0) q.push(pt(`h${i},${j + 1}`, d, c, i, j + 1, i + 1, j + 1)); if (d > 0 !== a > 0) q.push(pt(`v${i},${j}`, a, d, i, j, i, j + 1)); if (q.length === 2) link(q[0], q[1]); else if (q.length === 4) { link(q[0], q[1]); link(q[2], q[3]); } }
  const seen = new Set(), out = [], walk = s => { const l = [s]; seen.add(s); for (let c = s; ;) { const nx = (E.get(c) || []).find(k => !seen.has(k)); if (!nx) break; seen.add(nx); l.push(nx); c = nx; } return l; }; for (const [k, v] of E) if (!seen.has(k) && v.length === 1) out.push(walk(k)); for (const k of E.keys()) if (!seen.has(k)) { const l = walk(k); l.push(l[0]); out.push(l); }
  return out.map(l => l.map(k => P.get(k)).filter(p => hyp(p[0] - x, p[1] - z) <= R)).filter(l => l.length > 2).sort((a, b) => b.length - a.length);
}
// Ломаная → точки через ровный шаг с касательной; n смотрит вправо от хода
export function along(L, step, from = 0, to = 1e9) { const o = []; let d = 0, nx = from; for (let i = 1; i < L.length; i++) { const [a, b] = [L[i - 1], L[i]], q = hyp(b[0] - a[0], b[1] - a[1]); if (!q) continue; while (nx <= d + q && nx <= to) { const t = (nx - d) / q; o.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, tx: (b[0] - a[0]) / q, tz: (b[1] - a[1]) / q, d: nx }); nx += step; } d += q; } o.len = d; return o; }
export const lenOf = L => L.reduce((s, p, i) => i ? s + hyp(p[0] - L[i - 1][0], p[1] - L[i - 1][1]) : 0, 0);
const soft = (L, n = 2) => { for (; n--;) L = L.map((p, i) => i && i < L.length - 1 ? [(L[i - 1][0] + p[0] * 2 + L[i + 1][0]) / 4, (L[i - 1][1] + p[1] * 2 + L[i + 1][1]) / 4] : p); return L; };
export const simple = (L, e = .6) => { if (L.length < 3) return L; let m = 0, k = 0; const a = L[0], b = L.at(-1), d = hyp(b[0] - a[0], b[1] - a[1]) || 1; for (let i = 1; i < L.length - 1; i++) { const q = d < .01 ? hyp(L[i][0] - a[0], L[i][1] - a[1]) : Math.abs((L[i][0] - a[0]) * (b[1] - a[1]) - (L[i][1] - a[1]) * (b[0] - a[0])) / d; if (q > m) { m = q; k = i; } } return m < e ? [a, b] : [...simple(L.slice(0, k + 1), e).slice(0, -1), ...simple(L.slice(k), e)]; };
// land: рельеф мира, objects: объекты (массив, Map.values() или объект мира), at: { x, z, R, can?(x,z,r) }
export function look(land, objects, { x = 0, z = 0, R = 60, can = null } = {}) {
  const list = Array.isArray(objects) ? objects : [...(objects?.values?.() || [])]; R = cl(+R || 60, 12, 600);
  const pl = land.p, place = pl.id, water = pl.water ?? null, map = new Map(list.map(o => [o.id, o])), L = new Land({ place, seed: land.seed }); L.hole = land.hole; L.set(modsOf(map, L).filter(m => m.f));
  const h = (a, b) => L.h(a, b), wet = (a, b, m = .5) => water != null && h(a, b) < water + m, slope = (a, b, e = 5) => hyp(h(a + e, b) - h(a - e, b), h(a, b + e) - h(a, b - e)) / (2 * e);
  const occ = new Occ(), roads = []; for (const o of list) { if (o.p && o.k !== 'line' && hyp(o.p[0] - x, o.p[2] - z) > R + 90) continue; if (o.k === 'line' && !o.pts?.some((p, i) => hyp(p[0] - x, p[1] - z) < R + 120 || i && dSeg([x, z], o.pts[i - 1], p) < R + 40)) continue; fill(occ, o); if (o.k === 'line' && ROADS[o.t]) roads.push(o); }
  let sea = 0, steep = 0, sum = 0, n = 0, edge = 0, m = 0, busy = 0; for (let i = 0; i < 260; i++) { const q = Math.sqrt((i + .5) / 260) * R, a = i * 2.39996, px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; if (wet(px, pz, .3)) sea++; else { if (slope(px, pz) > .3) steep++; if (occ.hit(px, pz, 3, 3, 0)) busy++; } } for (let i = 0; i < 24; i++) { const a = i / 24 * 2 * PI; edge += h(x + Math.cos(a) * R * .95, z + Math.sin(a) * R * .95); m++; sum += h(x + Math.cos(a) * R * .2, z + Math.sin(a) * R * .2); n++; }
  const over = sum / n - edge / m; let shore = []; if (water != null && sea && sea < 260) { const st = cl(R / 45, 2, 7); shore = contour((a, b) => h(a, b) - water - .35, x, z, R, st).map(l => soft(l, 3)).filter(l => lenOf(l) > 14); }
  const S = { x, z, R, place, land, water, h, wet, slope, occ, roads, shore, list, map, can: (a, b, q = 0) => hyp(a - x, b - z) + q <= R + .01 && (!can || can(a, b, q)), sea: sea / 260, steep: steep / 260, busy: busy / 260, over, winter: !!pl.winter, sand: !!pl.col?.sand };
  S.shoreLen = Math.round(shore.reduce((s, l) => s + lenOf(l), 0)); S.kind = S.sea > .75 ? 'sea' : S.shoreLen > Math.min(40, R * .5) ? 'shore' : over > R * .07 && over > 2.5 ? 'hill' : S.steep > .45 ? 'slope' : 'flat'; return S;
}
export const dSeg = (p, a, b) => { const ux = b[0] - a[0], uz = b[1] - a[1], t = cl(((p[0] - a[0]) * ux + (p[1] - a[1]) * uz) / (ux * ux + uz * uz || 1), 0, 1); return hyp(p[0] - a[0] - ux * t, p[1] - a[1] - uz * t); };
