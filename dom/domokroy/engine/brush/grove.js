// Посадка областью: один объект k:'grove' это целый лес, сад или россыпь камней. Расстановка считается из зерна, у всех одинаковая. Без three.js.
// { k:'grove', p, pts: [[x, z]…], w: диаметр кисти | sh:'poly' контур, mix: { вещь: доля }, den: 0..100, pat: '' | 'clump' | 'rows', lo, hi: размер, x: зерно, c: когда посажено, c_<номер>: 1 спилено }
import { sm, mix, cl, hash, fbm, noise } from '../world/places.js';
import { ITEMS } from '../yard/catalog.js';
import { blocked } from './soil.js';
const hyp = Math.hypot, r2 = v => Math.round(v * 100) / 100, r1 = v => Math.round(v * 10) / 10, PI = Math.PI;
export const MAXN = 900; // вещей в одной посадке
export const isStone = t => ITEMS[t]?.c === 'stone';
const inPoly = (P, x, z) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if (P[i][1] > z !== P[j][1] > z && x < (P[j][0] - P[i][0]) * (z - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const edge = (P, x, z) => { let d = 1e9; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [a, b] = P[j], ux = P[i][0] - a, uz = P[i][1] - b, t = cl(((x - a) * ux + (z - b) * uz) / (ux * ux + uz * uz || 1)); d = Math.min(d, hyp(x - a - ux * t, z - b - uz * t)); } return d; };
// Глубина внутри области: 0 снаружи, 1 в глубине
export function depth(o, x, z) { if (o.sh === 'poly') return inPoly(o.pts, x, z) ? Math.min(1, .35 + edge(o.pts, x, z) / 8) : 0; const R = o.w / 2; let s = 0; for (const p of o.pts) { const q = hyp(x - p[0], z - p[1]) / R; if (q < 1) { s = Math.max(s, 1 - q); if (s > .5) break; } } return s > 0 ? Math.min(1, .35 + s * 2) : 0; }
export const box = o => { const m = o.sh === 'poly' ? 0 : o.w / 2, b = [1e9, 1e9, -1e9, -1e9]; for (const [x, z] of o.pts) { b[0] = Math.min(b[0], x - m); b[1] = Math.min(b[1], z - m); b[2] = Math.max(b[2], x + m); b[3] = Math.max(b[3], z + m); } return b; };
const areas = new WeakMap();
export function area(o) { let a = areas.get(o); if (a != null) return a; const b = box(o), n = 36, sx = (b[2] - b[0]) / n, sz = (b[3] - b[1]) / n; let k = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (depth(o, b[0] + (i + .5) * sx, b[1] + (j + .5) * sz) > 0) k++; a = k * sx * sz; areas.set(o, a); return a; }
// Места по решётке: [{ i, x, z, n: 0..1 случайное, e: глубина }]. step м между соседями
export function spots(o, step, sd, f, cap = MAXN) {
  const b = box(o), rows = o.pat === 'rows', out = [], c0 = o.pts[0], i0 = Math.floor(b[0] / step), i1 = Math.ceil(b[2] / step), j0 = Math.floor(b[1] / step), j1 = Math.ceil(b[3] / step); void c0;
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const J = rows ? .03 : .42, x = (i + .5 + (hash(i, j, sd) - .5) * 2 * J + (rows ? 0 : (j & 1) * .25)) * step, z = (j + .5 + (hash(i, j, sd + 31) - .5) * 2 * J) * step, e = depth(o, x, z); if (!e || !rows && e < .35 + .5 * hash(i, j, sd + 77) && e < .6) continue; if (o.pat === 'clump') { const k = sm(-.12, .22, fbm(x / (step * 5.5) + sd % 97, z / (step * 5.5), 2)); if (hash(i, j, sd + 5) > k) continue; } const q = { i: i + '.' + j, x: r2(x), z: r2(z), n: hash(i, j, sd + 11), a: hash(i, j, sd + 17), e }; if (f && !f(q)) continue; out.push(q); }
  if (out.length > cap) { out.sort((a, b) => hash(...a.i.split('.'), 3) - hash(...b.i.split('.'), 3)); out.length = cap; } return out;
}
// Слои: большие деревья, кусты, мелочь. Каждый слой сажается со своим шагом
const foot = t => Math.max(...(ITEMS[t]?.w || [1000])) / 1000, layer = t => { const w = foot(t); return w >= 2.6 ? 0 : w >= 1.25 ? 1 : 2; };
export const stepOf = (w, den, l) => Math.max(.55, w * [1, 1.15, 1.25][l] * mix(2.5, .5, cl(den / 100) ** .7));
export function layers(mixr, den) { const L = [[], [], []]; for (const [t, k] of Object.entries(mixr || {})) if (ITEMS[t] && k > 0) L[layer(t)].push([t, k]); const top = L.findIndex(l => l.length); return L.map((l, n) => { if (!l.length) return null; const s = l.reduce((a, q) => a + q[1], 0), w = l.reduce((a, [t, k]) => a + foot(t) * k, 0) / s; return { n, l, s, step: stepOf(w, den, n) * (n > top ? 1.6 : 1) }; }).filter(Boolean); }
const choose = (L, n) => { let q = n * L.s; for (const [t, k] of L.l) if ((q -= k) <= 0) return t; return L.l.at(-1)[0]; };
export function groveParts(o, land, objects) {
  const out = [], L = layers(o.mix, o.den ?? 50), sd = (o.x | 0) * 17 + 3, wl = land.p.water, A = area(o), want = L.reduce((s, l) => s + A / l.step ** 2, 0), kd = want > MAXN ? Math.sqrt(want / MAXN) : 1, lo = o.lo ?? .7, hi = o.hi ?? 1.2;
  for (const l of L) for (const q of spots(o, l.step * kd, sd + l.n * 1000)) { const i = l.n + '.' + q.i; if (o['c_' + i.replace(/\./g, '_')]) continue; const t = choose(l, q.n), st = isStone(t), D = ITEMS[t], w = foot(t); if (blocked(land, objects, q.x, q.z, st ? .4 : Math.min(1.5, .3 + w * .15), o.c || 0, st)) continue; const h = land.h(q.x, q.z); if (wl != null && h < wl + (st ? -6 : D.id === 'reed' ? -.5 : .4)) continue; if (!st && land.n(q.x, q.z)[1] < (D.h > 3000 ? .74 : .66)) continue; out.push({ i, t, p: [q.x, 0, q.z], r: r2(o.pat === 'rows' && !st ? 0 : hash(q.n * 1e6 | 0, q.a * 1e6 | 0) * 6.28), s: r2((lo + (hi - lo) * q.a) * (o.s || 1) * (q.e < .6 && o.pat !== 'rows' ? .82 : 1)) }); if (out.length >= MAXN) return out; }
  return out;
}
export const guess = o => { const L = layers(o.mix, o.den ?? 50), A = area(o); return Math.min(MAXN, Math.round(L.reduce((s, l) => s + A / l.step ** 2, 0) * (o.pat === 'clump' ? .55 : .85))); };
// Настоящие вещи каталога областью: [{ src-номер, x, z, r, s }]. size(n) → [ш, г] м, n номер вида
export function scatter(o, land, objects, kinds, { cap = 60, can } = {}) {
  const big = kinds.map(k => hyp(k.w, k.l)), w = big.reduce((a, b) => a + b, 0) / big.length, mx = Math.max(...big), step = Math.max(mx * .8 + .4, w * mix(3, .95, cl((o.den ?? 50) / 100) ** .7)), sd = (o.x | 0) * 17 + 9, got = [], wl = land.p.water;
  for (const q of spots(o, step, sd, null, 4000)) { const n = Math.min(kinds.length - 1, Math.floor(q.n * kinds.length)), K = kinds[n], R = big[n] / 2; if (got.some(g => hyp(g.x - q.x, g.z - q.z) < g.R + R + .15) || blocked(land, objects, q.x, q.z, R * .75, o.c || 0, 0)) continue; const h = land.h(q.x, q.z); if (wl != null && h < wl + .3 || can && !can(q.x, q.z, R)) continue; let lo = h, up = h; for (const [a, b] of [[R, 0], [-R, 0], [0, R], [0, -R]]) { const y = land.h(q.x + a, q.z + b); lo = Math.min(lo, y); up = Math.max(up, y); } if (up - lo > (K.house ? 5 : Math.max(.5, R * .9))) continue; got.push({ n, x: q.x, z: q.z, y: r2(h), R, r: r2(o.pat === 'rows' ? 0 : q.a * 2 * PI), s: K.fix ? 1 : r2(mix(o.lo ?? .9, o.hi ?? 1.1, q.a)) }); if (got.length >= cap) break; }
  return got;
}
const N = (v, d, a, b) => Number.isFinite(+v) && v !== null ? cl(+v, a, b) : d;
export function groveTidy(o) { if (!Array.isArray(o.pts) || !o.mix || typeof o.mix !== 'object') return null; const pts = o.pts.slice(0, 300).filter(p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])).map(p => [cl(p[0], -1e5, 1e5), cl(p[1], -1e5, 1e5)]); if (!pts.length || o.sh === 'poly' && pts.length < 3) return null; const mixr = {}; let n = 0; for (const [t, k] of Object.entries(o.mix)) if (n < 24 && Number.isFinite(+k)) { mixr[t] = cl(+k, 0, 9); n++; } const p = Array.isArray(o.p) && o.p.length === 3 && o.p.every(Number.isFinite) ? o.p : [pts[0][0], 0, pts[0][1]]; return { ...o, p, r: 0, pts, mix: mixr, w: N(o.w, 20, 1, 260), den: N(o.den, 50, 1, 100), s: N(o.s, 1, .2, 4), lo: N(o.lo, .7, .1, 3), hi: N(o.hi, 1.2, .1, 4), x: N(o.x, 1, 0, 1e9) | 0, c: N(o.c, 0, 0, 1e14) }; }
export const groveObj = (L, o) => ({ k: 'grove', n: o.n || 'Посадка', p: [r1(L[0][0]), 0, r1(L[0][1])], r: 0, pts: L.map(p => [r1(p[0]), r1(p[1])]), ...(o.poly ? { sh: 'poly', w: 1 } : { w: r1(o.R * 2) }), mix: { ...o.mix }, den: Math.round(o.den), ...(o.pat ? { pat: o.pat } : {}), lo: r2(o.lo), hi: r2(o.hi), x: o.seed | 0, c: Math.round(o.c || Date.now()) });
// Упростить обводку пальцем
export function simplify(L, max = 90) { let e = .4, P = L; while (P.length > max || e === .4) { const keep = new Uint8Array(L.length); keep[0] = keep[L.length - 1] = 1; const go = (a, b) => { let m = 0, k = -1; const [x0, z0] = L[a], ux = L[b][0] - x0, uz = L[b][1] - z0, l = hyp(ux, uz) || 1; for (let i = a + 1; i < b; i++) { const d = Math.abs((L[i][0] - x0) * uz - (L[i][1] - z0) * ux) / l; if (d > m) { m = d; k = i; } } if (m > e) { keep[k] = 1; go(a, k); go(k, b); } }; if (L.length > 2) go(0, L.length - 1); P = L.filter((_, i) => keep[i]); e *= 1.6; } return P; }
void noise;
