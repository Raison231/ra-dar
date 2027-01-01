// Каркасный дом по плану с вырезами углов: Г, Т, Z, крест. Стены A–M, крыша любой формы плана
// (рёбра, ендовы, коньки ставятся сами). План в секциях; X вправо, Z вперёд, A левая, B передняя, C правая, D задняя.
import { add, sub, mul, dot, cross, norm, dist, beam, plate, clipRect, bbox2, area2, tiles, D2R } from './geom.js';
import { MATS, ROOFS, CLADS, OPENINGS, isSlab, isStrip } from './catalog.js';
import { makeWall, buildWall, T } from './walls.js';
import { lineLoad } from './loads.js';
import { foundation, floorDeck } from './house.js';

const UP = [0, 1, 0], FX = [1, 0, 0], FY = [0, 0, -1], PD = 95, HJ = 195;
const flat = (poly, y, t, holes = []) => plate([0, y, 0], FX, FY, poly.map(([x, z]) => [x, -z]), t, holes.map(h => h.map(([x, z]) => [x, -z])));
export const CORNERS = { ab: ['A', 'B', 'E', 'F'], bc: ['B', 'C', 'G', 'H'], cd: ['C', 'D', 'J', 'K'], da: ['D', 'A', 'L', 'M'] };
export const SHAPES = {
  rect: { n: 'Прямой', f: () => ({}) },
  g: { n: 'Буква Г', f: (x, z) => ({ bc: [Math.round(x / 2), Math.round(z / 2)] }) },
  t: { n: 'Буква Т', f: (x, z) => ({ ab: [Math.round(z / 2), Math.round(x * .3)], bc: [Math.round(x * .3), Math.round(z / 2)] }) },
  z: { n: 'Зигзаг', f: (x, z) => ({ bc: [Math.round(x * .4), Math.round(z * .35)], da: [Math.round(x * .4), Math.round(z * .35)] }) },
  x: { n: 'Крест', f: (x, z) => { const a = Math.round(x * .3), b = Math.round(z * .3); return { ab: [b, a], bc: [a, b], cd: [b, a], da: [a, b] }; } },
};
const MIN = 4;
// Вырезы, приведённые к допустимым: у каждой стены остаётся не меньше MIN секций, дом не распадается
export function cutsOf(p) {
  const c = {}, { nx, nz } = p;
  for (const k of ['ab', 'bc', 'cd', 'da']) if (p.cuts?.[k]) c[k] = p.cuts[k].map(v => Math.max(1, Math.round(v)));
  const lim = (k, i, max) => { if (c[k]) { c[k][i] = Math.min(c[k][i], max); if (c[k][i] < 1) delete c[k]; } };
  const v = (k, i) => c[k]?.[i] || 0;
  lim('ab', 0, nz - MIN); lim('ab', 1, nx - MIN); lim('bc', 0, nx - MIN - v('ab', 1)); lim('bc', 1, nz - MIN);
  lim('cd', 0, nz - MIN - v('bc', 1)); lim('cd', 1, nx - MIN); lim('da', 0, nx - MIN - v('cd', 1)); lim('da', 1, nz - MIN - v('ab', 0));
  if (c.ab && c.cd && v('ab', 1) + v('cd', 1) > nx - MIN && v('ab', 0) + v('cd', 0) > nz - MIN) lim('cd', 1, nx - MIN - v('ab', 1));
  if (c.bc && c.da && v('bc', 0) + v('da', 0) > nx - MIN && v('bc', 1) + v('da', 1) > nz - MIN) lim('da', 0, nx - MIN - v('bc', 0));
  return c;
}
const DIR = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // A, B, C, D в осях x,z
// Контур и стены: { id, d, a, b, O, u0, u1, cv0, cv1 }; u отсчитывается от угла исходного прямоугольника
export function shape(p) {
  const s = p.step, W = p.nx * s, L = p.nz * s, c = cutsOf(p), g = (k, i) => (c[k]?.[i] || 0) * s, w = [];
  const put = (id, d, a, b, o = a) => w.push({ id, d, a, b, o, u0: Math.abs(a[0] - o[0]) + Math.abs(a[1] - o[1]), u1: Math.abs(b[0] - o[0]) + Math.abs(b[1] - o[1]) });
  put('A', 0, [0, g('da', 1)], [0, L - g('ab', 0)], [0, 0]);
  if (c.ab) { const z = L - g('ab', 0), x = g('ab', 1); put('E', 1, [0, z], [x, z]); put('F', 0, [x, z], [x, L]); }
  put('B', 1, [g('ab', 1), L], [W - g('bc', 0), L], [0, L]);
  if (c.bc) { const x = W - g('bc', 0), z = L - g('bc', 1); put('G', 2, [x, L], [x, z]); put('H', 1, [x, z], [W, z]); }
  put('C', 2, [W, L - g('bc', 1)], [W, g('cd', 0)], [W, L]);
  if (c.cd) { const z = g('cd', 0), x = W - g('cd', 1); put('J', 3, [W, z], [x, z]); put('K', 2, [x, z], [x, 0]); }
  put('D', 3, [W - g('cd', 1), 0], [g('da', 0), 0], [W, 0]);
  if (c.da) { const x = g('da', 0), z = g('da', 1); put('L', 0, [x, 0], [x, z]); put('M', 3, [x, z], [0, z]); }
  w.forEach((q, i) => { const n = w[(i + 1) % w.length], r = w[(i + w.length - 1) % w.length]; q.cv1 = n.d === (q.d + 1) % 4; q.cv0 = q.d === (r.d + 1) % 4; });
  return { W, L, walls: w, poly: w.map(q => q.a), cuts: c };
}
// Линия стены: ось (0: x=c, 1: z=c), внутрь s
const lineOf = q => q.d === 0 ? { ax: 0, c: q.a[0], s: 1 } : q.d === 1 ? { ax: 1, c: q.a[1], s: -1 } : q.d === 2 ? { ax: 0, c: q.a[0], s: -1 } : { ax: 1, c: q.a[1], s: 1 };
export function offset(walls, e) { // наружу на e(q); отрицательное внутрь
  const l = walls.map(q => { const r = lineOf(q); return { ...r, c: r.c - r.s * e(q), q }; }), n = l.length;
  const v = l.map((r, i) => { const p = l[(i + n - 1) % n]; return r.ax ? [p.c, r.c] : [r.c, p.c]; });
  return l.map((r, i) => ({ ...r, a: v[i], b: v[(i + 1) % n] }));
}
export function inside(poly, x, z) { let r = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) r = !r; } return r; }
export function spans(poly, ax, c) { // отрезки прямой (ax 0: x=c, 1: z=c) внутри прямоугольного контура
  const o = 1 - ax, t = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]; if ((a[ax] > c) !== (b[ax] > c)) t.push(a[o] + (b[o] - a[o]) * (c - a[ax]) / (b[ax] - a[ax])); }); t.sort((x, y) => x - y);
  const r = []; for (let i = 0; i + 1 < t.length; i += 2) r.push([t[i], t[i + 1]]); return r;
}
export function rects(poly) { // разбиение плана на прямоугольники с наименьшими пролётами
  const by = ax => { const v = [...new Set(poly.map(q => Math.round(q[ax])))].sort((a, b) => a - b), out = []; for (let i = 0; i + 1 < v.length; i++) for (const [a, b] of spans(poly, ax, (v[i] + v[i + 1]) / 2)) { const l = out.find(r => Math.abs(r.b0 - a) < 1 && Math.abs(r.b1 - b) < 1 && Math.abs(r.a1 - v[i]) < 1); l ? l.a1 = v[i + 1] : out.push({ a0: v[i], a1: v[i + 1], b0: a, b1: b }); } return out.map(r => ax ? [r.b0, r.a0, r.b1, r.a1] : [r.a0, r.b0, r.a1, r.b1]); };
  const cost = l => Math.max(...l.map(r => Math.min(r[2] - r[0], r[3] - r[1]))) + l.length * 50, A = by(0), B = by(1); return cost(A) <= cost(B) ? A : B;
}

// ---------- Крыша ----------
// Волновой фронт стен внутрь: на прямоугольном контуре совпадает со скелетом. Скат = трапеции (u вдоль стены, t от карниза)
export function roofFaces(lines, still = () => false) {
  const P = lines.map(l => l.a), n = lines.length, k = l => still(l.q) ? 0 : l.s, ev = new Set([0]);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = lines[i], b = lines[j]; if (a.ax !== b.ax) continue; const t = (b.c - a.c) / (k(a) - k(b)); if (t > .5 && isFinite(t)) ev.add(Math.round(t * 1000) / 1000); }
  const Ts = [...ev].sort((a, b) => a - b), D = (x, z) => { let m = 1e9; for (const l of lines) { if (!k(l)) continue; const v = [x, z], pr = (v[l.ax] - l.c) * l.s; if (pr < -1e-6) continue; const o = 1 - l.ax, lo = Math.min(l.a[o], l.b[o]), hi = Math.max(l.a[o], l.b[o]); m = Math.min(m, Math.max(pr, lo - v[o], v[o] - hi)); } return m; };
  const G = new Map(); lines.forEach(l => { if (!k(l)) return; const q = l.ax + '|' + l.s + '|' + Math.round(l.c); if (!G.has(q)) G.set(q, { ax: l.ax, s: l.s, c: l.c, L: [] }); G.get(q).L.push(l); });
  const faces = [];
  for (const g of G.values()) {
    const cr = lines.filter(l => l.ax !== g.ax), pcs = [], o = 1 - g.ax;
    for (let i = 0; i + 1 < Ts.length; i++) {
      const tm = (Ts[i] + Ts[i + 1]) / 2, bp = cr.map(l => ({ c: l.c, k: k(l), v: l.c + k(l) * tm })).sort((a, b) => a.v - b.v); let open = null;
      const ok = u => { const v = []; v[g.ax] = g.c + g.s * tm; v[o] = u; return inside(P, v[0], v[1]) && Math.abs(D(v[0], v[1]) - tm) < 1e-4 && g.L.some(l => { const lo = Math.min(l.a[o], l.b[o]), hi = Math.max(l.a[o], l.b[o]); return u > lo - tm - 1e-4 && u < hi + tm + 1e-4; }); };
      const close = r => { if (open) pcs.push({ t0: Ts[i], t1: Ts[i + 1], l: open, r }); open = null; };
      for (let j = 0; j + 1 < bp.length; j++) { if (bp[j + 1].v - bp[j].v < .01) continue; const y = ok((bp[j].v + bp[j + 1].v) / 2); if (y && !open) open = bp[j]; if (!y) close(bp[j]); if (y && j + 2 === bp.length) close(bp[j + 1]); }
      close(bp[bp.length - 1]);
    }
    const at = (b, t) => b.c + b.k * t, left = new Set(pcs);
    while (left.size) { const f = [left.values().next().value]; left.delete(f[0]); for (let i = 0; i < f.length; i++) for (const q of [...left]) { const a = f[i], [lo, hi] = a.t0 < q.t0 ? [a, q] : [q, a]; if (Math.abs(lo.t1 - hi.t0) > .01) continue; const t = lo.t1; if (Math.min(at(lo.r, t), at(hi.r, t)) - Math.max(at(lo.l, t), at(hi.l, t)) > 1) { f.push(q); left.delete(q); } } faces.push({ ...g, pcs: f.sort((a, b) => a.t0 - b.t0), id: g.L.map(l => l.q.id).join('') }); }
  }
  for (const f of faces) f.loop = union(f.pcs.map(q => trap(q)))[0] || [];
  return faces;
}
const at = (b, t) => b.c + b.k * t;
const trap = (q, su = 1, st = 1) => { const p = [[at(q.l, q.t0) * su, q.t0 * st], [at(q.r, q.t0) * su, q.t0 * st], [at(q.r, q.t1) * su, q.t1 * st], [at(q.l, q.t1) * su, q.t1 * st]].filter((a, i, l) => { const b = l[(i + 1) % l.length]; return Math.hypot(a[0] - b[0], a[1] - b[1]) > .1; }); return su < 0 ? p.reverse() : p; };
// Объединение многоугольников с общими сторонами: встречные стороны гасятся, остаток собирается в контуры
export function union(ps) {
  ps = ps.filter(p => p.length > 2 && Math.abs(area2(p)) > 1).map(p => area2(p) < 0 ? [...p].reverse() : p); if (ps.length < 2) return ps;
  const V = ps.flat(), E = new Map(), K = q => Math.round(q[0] * 5) + '_' + Math.round(q[1] * 5);
  for (const p of ps) p.forEach((a, i) => { const b = p[(i + 1) % p.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), on = V.map(v => [((v[0] - a[0]) * dx + (v[1] - a[1]) * dy) / L, Math.abs((v[0] - a[0]) * dy - (v[1] - a[1]) * dx) / L, v]).filter(q => q[1] < .3 && q[0] > .3 && q[0] < L - .3).sort((x, y) => x[0] - y[0]); let c = a; for (const v of [...on.map(q => q[2]), b]) { const k1 = K(c), k2 = K(v); if (k1 === k2) continue; if (E.has(k2 + '>' + k1)) E.delete(k2 + '>' + k1); else E.set(k1 + '>' + k2, [c, v, k1, k2]); c = v; } });
  const out = [], S = new Set(E.values()); while (S.size) { const e = S.values().next().value; S.delete(e); const l = [e[0]]; let c = e, g = 0; while (c[3] !== e[2] && g++ < 999) { const n = [...S].find(x => x[2] === c[3]); if (!n) break; S.delete(n); l.push(n[0]); c = n; } if (l.length > 2) out.push(l.filter((b, i) => { const a = l[(i + l.length - 1) % l.length], d = l[(i + 1) % l.length]; return Math.abs((b[0] - a[0]) * (d[1] - b[1]) - (b[1] - a[1]) * (d[0] - b[0])) > .5 * Math.hypot(d[0] - a[0], d[1] - a[1]); })); }
  return out.filter(l => l.length > 2).sort((a, b) => Math.abs(area2(b)) - Math.abs(area2(a)));
}
function gridTiles(polys, cw, ch, { stagger = 0, gapX = 0, vh = ch } = {}) {
  const b = bbox2(polys.flat()), out = []; let r = 0;
  for (let v = b.y0; v < b.y1 - 5; v += ch, r++) for (let u = b.x0 - (stagger && r % 2 ? stagger : 0); u < b.x1 - 5; u += cw) { const c = polys.map(p => clipRect(p, u, v, u + cw - gapX, v + vh)).filter(p => p.length); for (const p of union(c)) { const q = bbox2(p); if (Math.abs(area2(p)) > 2500 && q.w > 15 && q.h > 15) out.push(p); } }
  return out;
}

export function gables(sh, lines) { // стены, которые закрывают свободный торец: над ними фронтон
  const f = roofFaces(lines), g = []; for (const q of sh.walls) { if (!q.cv0 || !q.cv1) continue; const r = f.find(x => x.id === q.id); if (!r || r.loop.length !== 3) continue; g.push(q); }
  const i = q => sh.walls.indexOf(q), n = sh.walls.length, nb = (a, b) => [1, n - 1].includes((i(a) - i(b) + n) % n); const keep = []; for (const q of [...g].sort((a, b) => (b.d % 2) - (a.d % 2))) if (!keep.some(k => nb(k, q))) keep.push(q);
  return new Set(keep.map(q => q.id));
}
// Геометрия крыши целиком: нужна и сборке, и чертежам
export function roofPlan(p, sh0) {
  const sh = sh0 || shape(p), pitch = p.form === 'shed' ? Math.min(p.pitch, 15) : p.pitch, tan = Math.tan(pitch * D2R), cos = Math.cos(pitch * D2R), rh = p.rh, seat = Math.min(p.D, rh / (3 * Math.sin(pitch * D2R)));
  const gb = p.form === 'gable' ? gables(sh, offset(sh.walls, () => p.eave)) : new Set(), lines = offset(sh.walls, q => gb.has(q.id) ? p.over : p.eave); let faces;
  if (p.form === 'shed') { const P = lines.map(l => l.a), zs = [...new Set(P.map(q => q[1]))].sort((a, b) => b - a), z0 = zs[0], pcs = []; for (let i = 0; i + 1 < zs.length; i++) for (const [a, b] of spans(P, 1, (zs[i] + zs[i + 1]) / 2)) pcs.push({ t0: z0 - zs[i], t1: z0 - zs[i + 1], l: { c: a, k: 0 }, r: { c: b, k: 0 } }); const f = { ax: 1, s: -1, c: z0, pcs, id: 'B' }; f.loop = union(pcs.map(q => trap(q)))[0]; faces = [f]; }
  else faces = roofFaces(lines, q => gb.has(q.id));
  return { sh, pitch, tan, cos, rh, seat, gb, lines, faces, vh: rh / cos };
}
const P2 = (f, u, t) => { const v = []; v[f.ax] = f.c + f.s * t; v[1 - f.ax] = u; return v; };
export function edgesOf(faces) { // рёбра, ендовы, коньки в плане: [x,z,t]
  const D = new Map(), R = new Map();
  for (const f of faces) {
    for (const q of f.pcs) for (const [b, hip] of [[q.l, q.l.k > 0], [q.r, q.r.k < 0]]) { if (!b.k) continue; const a = [...P2(f, at(b, q.t0), q.t0), q.t0], c = [...P2(f, at(b, q.t1), q.t1), q.t1], sg = Math.sign((c[0] - a[0]) * (c[1] - a[1])), up = c[0] > a[0] ? 1 : -1, k = [hip ? 'hip' : 'val', sg, up, Math.round(a[1] - sg * a[0]), Math.round(a[0] - up * a[2])].join('|'); if (!D.has(k)) D.set(k, []); D.get(k).push([a, c]); }
    f.loop.forEach((a, i) => { const b = f.loop[(i + 1) % f.loop.length]; if (Math.abs(a[1] - b[1]) > .5 || a[1] < 1 || b[0] > a[0] || Math.abs(a[0] - b[0]) < 30) return; const A = P2(f, Math.min(a[0], b[0]), a[1]), B = P2(f, Math.max(a[0], b[0]), a[1]), k = [...A, ...B].map(v => Math.round(v / 2)).join('|'); R.set(k, { kind: 'ridge', a: [...A, a[1]], b: [...B, a[1]], ax: f.ax }); });
  }
  const out = [...R.values()]; for (const [k, l] of D) { l.sort((x, y) => x[0][2] - y[0][2]); let c = null; for (const [a, b] of l) { if (c && a[2] <= c.b[2] + 1) { if (b[2] > c.b[2]) c.b = b; } else { c = { kind: k.split('|')[0], a, b }; out.push(c); } } }
  return out;
}
function column(f, x) { // промежутки t на линии u=x
  const r = []; for (const q of f.pcs) { let a = q.t0, b = q.t1, lo = null, hi = null; for (const [e, sg] of [[q.l, 1], [q.r, -1]]) { const g0 = (x - at(e, q.t0)) * sg, g1 = (x - at(e, q.t1)) * sg; if (g0 < 0 && g1 < 0) { a = 1; b = 0; break; } if (g0 >= 0 && g1 >= 0) continue; const t = q.t0 + (q.t1 - q.t0) * g0 / (g0 - g1); if (g0 < 0) { if (t > a) { a = t; lo = e; } } else if (t < b) { b = t; hi = e; } } if (b - a < .5) continue; const p = r[r.length - 1]; if (p && Math.abs(p.b - a) < .6) { p.b = b; p.hi = hi; } else r.push({ a, b, lo, hi }); }
  return r;
}
export function roof(ctx, p, y, R) {
  const { faces, tan, cos, rh, vh, seat, sh } = R, e = p.eave, yE = y + p.H - (seat + e) * tan, Y = t => yE + t * tan, base = { stage: 6, layer: 'rafter', kind: 'bar', mat: 'board' }, V3 = (f, u, t, h = 0) => { const v = P2(f, u, t); return [v[0], Y(t) + h, v[1]]; };
  const step = p.step, com = []; let run = 0;
  faces.forEach((f, fi) => {
    const i3 = f.ax ? [0, 0, f.s] : [f.s, 0, 0], X = cross(i3, UP), ue = f.ax ? [1, 0, 0] : [0, 0, 1], sg = dot(X, ue), Yd = norm(add(i3, [0, tan, 0])), n = cross(X, Yd), b = bbox2(f.loop), us = [];
    for (let u = Math.ceil((b.x0 + 60) / step) * step; u < b.x1 - 60; u += step) us.push(u);
    for (const q of f.pcs) for (const [s, d] of [[q.l, 1], [q.r, -1]]) if (!s.k) { const u = s.c + d * T / 2; if (!us.some(v => Math.abs(v - u) < T + 5)) us.push(u); const w = s.c + d * ((p.form === 'gable' ? p.over : p.eave) + T / 2); if (!us.some(v => Math.abs(v - w) < T + 5)) us.push(w); }
    for (const u of us) for (const c of column(f, u)) {
      if (c.b - c.a < 260) continue; const eave = !c.lo, top = c.hi ? 'hip' : p.form === 'shed' ? 'end' : 'ridge', nn = (q, d) => { const v = []; v[f.ax] = f.s * d / Math.SQRT2; v[1 - f.ax] = -Math.sign(q.k) * d / Math.SQRT2; return [v[0], 0, v[1]]; };
      const wallAt = eave ? c.a + e : null, ang = R.pitch; if (eave) run = Math.max(run, c.b - wallAt);
      const op = eave ? [{ t: 'запил на обвязку', at: Math.round(e / cos), d: Math.round(seat * Math.sin(ang * D2R)), w: Math.round(seat) }] : [];
      if (eave && top !== 'hip') {
        const d1 = c.b - c.a - (top === 'ridge' ? T / 2 : 0), h = e * tan, pts = [[0, 0], ...(e > 1 ? [[e, h]] : []), [e, h + seat * tan], [e + seat, h + seat * tan], [d1, d1 * tan], [d1, d1 * tan + vh], [0, vh]], L = d1 / cos + rh * tan, k = top === 'end' && L > 6000 ? Math.ceil(L / 6000) : 1;
        if (k > 1) { for (let j = 0; j < k; j++) ctx.add({ ...base, code: 'СР', name: 'Стропило, часть ' + (j + 1), sec: [T, rh], ops: j ? [] : op, g: beam(V3(f, u, c.a + d1 * j / k, vh / 2), V3(f, u, c.a + d1 * (j + 1) / k, vh / 2), n, T, rh, { p: V3(f, u, c.a + d1 * j / k), n: i3 }, { p: V3(f, u, c.a + d1 * (j + 1) / k), n: i3 }) }); }
        else ctx.add({ ...base, mat: L > 6000 ? 'lvl' : 'board', code: 'СР', name: 'Стропило', sec: [T, rh], L, ang, seat: true, ops: op, rk: 'common', run: d1, g: plate(add(V3(f, u, c.a), mul(X, -T / 2)), i3, UP, pts, T) });
        if (top === 'ridge') com.push({ f, u, t: c.b, ax: f.ax, r: f.c + f.s * c.b, run: d1 - e });
      } else {
        const A = V3(f, u, c.a, vh / 2), B = V3(f, u, c.b, vh / 2); let ca = { p: V3(f, u, c.a), n: i3 }, cb = { p: add(V3(f, u, c.b), mul(i3, -T / 2)), n: i3 };
        if (c.lo) { const q = nn(c.lo, -1); ca = { p: add(V3(f, u, c.a), mul(q, -T / 2)), n: q }; } if (c.hi) { const q = nn(c.hi, 1); cb = { p: add(V3(f, u, c.b), mul(q, -T / 2)), n: q }; }
        ctx.add({ ...base, mat: (c.b - c.a) / cos > 5900 ? 'lvl' : 'board', code: eave ? 'НР' : c.hi ? 'НЕ' : 'НС', name: eave ? 'Нарожник к ребру' : c.hi ? 'Нарожник между ендовой и ребром' : 'Нарожник от ендовы', sec: [T, rh], ops: op, rk: 'jack', run: c.b - c.a, g: beam(A, B, n, T, rh, ca, cb) });
      }
    }
    // кровля
    const Rf = ROOFS[p.roof], loc = f.pcs.map(q => trap(q, sg, 1 / cos)), O = (h, u = 0, v = 0) => { const v0 = P2(f, 0, 0); return add([v0[0], yE + (rh + h) / cos, v0[1]], add(mul(X, u), mul(Yd, v))); }, A = f.pcs.reduce((s, q) => s + Math.abs(area2(trap(q))), 0) / 1e6 / cos;
    let z = 0; if (Rf.mat) {
      ctx.item({ name: 'Подкровельная мембрана', mat: 'memb', qty: A * 1.1, unit: 'м²', stage: 7 });
      if (p.roof === 'shingle' || p.roof === 'sod' || p.deck) { for (const q of gridTiles(loc, 2500, 1250, { stagger: 1250 })) ctx.add({ stage: 7, layer: 'roof', kind: 'sheet', code: 'ОСП', name: 'Настил кровли', mat: 'osb', g: plate(O(0), X, Yd, q, 12) }); z = 12; }
      if (!['shingle', 'sod', 'fabric'].includes(p.roof)) { for (const q of gridTiles(loc, 6000, p.roof === 'shake' ? 200 : 350, { vh: 95 })) ctx.add({ stage: 7, layer: 'roof', kind: 'strip', dir: 'h', code: 'ОБР', name: 'Обрешётка кровли', mat: 'board', g: plate(O(z), X, Yd, q, 25) }); z += 25; }
      const M = MATS[Rf.mat]; for (const q of gridTiles(loc, p.roof === 'metal' ? 520 : p.roof === 'fabric' ? 1500 : 1200, 1e6, { gapX: p.roof === 'metal' ? 4 : -4 })) ctx.add({ stage: 7, layer: 'cover', kind: 'panel', code: 'КР', name: 'Кровля: ' + Rf.n.toLowerCase(), mat: Rf.mat, tint: p.roofTint, slope: fi, g: plate(O(z), X, Yd, q, M.t || 3) });
    }
    ctx.roofs.push({ poly: f.loop.map(([u, t]) => V3(f, u, t)), side: 'f' + fi, h: rh });
  });
  const ed = R.edges = edgesOf(faces), hh = p.hh, tH = tan / Math.SQRT2, cH = Math.cos(Math.atan(tH));
  for (const q of ed) {
    const A = [q.a[0], Y(q.a[2]), q.a[1]], B = [q.b[0], Y(q.b[2]), q.b[1]];
    if (q.kind === 'ridge') { const hb = 245, yt = vh - T / 2 * tan - hb / 2, L = dist(A, B), k = Math.ceil(L / 6000 - 1e-6); for (let j = 0; j < k; j++) { const s = t => add(add(A, mul(sub(B, A), t)), [0, yt, 0]); ctx.add({ ...base, code: 'КН', name: 'Коньковая доска', sec: [T, hb], g: beam(s(j / k), s((j + 1) / k), UP, T, hb) }); } ctx.item({ name: 'Коньковая планка', mat: 'metal', qty: L / 1000, unit: 'м', price: 650, stage: 7 }); continue; }
    const hip = q.kind === 'hip', H = norm([B[0] - A[0], 0, B[2] - A[2]]), yo = vh - (hip ? T / 2 * tH : 0) - hh / 2 / cH, L = dist(A, B), low = q.a[2] < 1, back = T * .75, up = [0, yo, 0];
    ctx.add({ ...base, mat: L > 5900 ? 'lvl' : 'board', code: hip ? 'НН' : 'ЕН', name: hip ? 'Накосная нога (ребро)' : 'Ендовная нога', sec: [T, hh], rk: q.kind, low, run: Math.hypot(B[0] - A[0], B[2] - A[2]), ops: low ? [{ t: 'запил на угол стен', at: Math.round(e * Math.SQRT2 / cH), d: Math.round(hipSeat(p, R, !hip).d), w: Math.round(hipSeat(p, R, !hip).level) }] : [], g: beam(add(A, up), add(B, up), UP, T, hh, { p: low ? A : add(A, mul(H, back)), n: H }, { p: add(B, mul(H, -back)), n: H }) });
    ctx.item({ name: hip ? 'Планка ребра кровли' : 'Ендова, планка', mat: 'metal', qty: L / 1000, unit: 'м', price: hip ? 650 : 900, stage: 7 });
  }
  // ригели между парными стропилами
  let col = 0; if (p.collar !== false && p.form !== 'shed') for (const a of com) { if (a.f.s < 0 || a.run < 2600) continue; const b = com.find(q => q.f !== a.f && q.ax === a.ax && q.f.s < 0 && Math.abs(q.u - a.u) < 2 && Math.abs(q.r - a.r) < 2); if (!b || b.run < 2600) continue; const d = Math.min(a.run, b.run) / 3, h = 145, yb = Y(a.t - d), q = (s, dd) => { const v = []; v[a.ax] = a.r + s * dd; v[1 - a.ax] = a.u; return v; }, l = q(-1, d), r = q(1, d), nr = s => { const v = [0, 1, 0]; v[a.ax ? 2 : 0] = s * tan; return norm(v); }, sh3 = a.ax ? [T, 0, 0] : [0, 0, T], P = v => add([v[0], yb, v[1]], sh3), hi = vh; col = 1;
    ctx.add({ ...base, code: 'РГ', name: 'Ригель стропил', sec: [T, h], g: beam(add(P(l), [0, h / 2, 0]), add(P(r), [0, h / 2, 0]), UP, T, h, { p: add(P(l), [0, hi - 10, 0]), n: nr(-1) }, { p: add(P(r), [0, hi - 10, 0]), n: nr(1) }) }); }
  if (run) ctx.ops.rafter.push({ span: Math.min(6500, col ? run * 2 / 3 : run), pitch: R.pitch, h: rh, step, tie: true });
}
export function hipSeat(p, R, val) { const tH = R.tan / Math.SQRT2, a = Math.atan(tH), hh = p.hh, top = R.vh - (val ? 0 : T / 2 * tH), bot = top - hh / Math.cos(a), dv = R.seat * R.tan - bot; return { a: a / D2R, plumb: dv, d: dv * Math.cos(a), level: dv / tH, slope: dv / Math.sin(a) }; } // вертикаль запила от низа ноги до верха обвязки

// ---------- Дом ----------
export function plan(ctx, m) {
  const p = m.p, sh = shape(p), { W, L, walls, poly } = sh, D = p.D, tan = Math.tan(p.pitch * D2R); p.W = W; p.L = L; p.floors = 1; p.over ??= 400;
  const R = roofPlan(p), hip = p.form !== 'shed', rc = rects(poly), A = Math.abs(area2(poly)) / 1e6; let y = 0;
  // фундамент
  if (isSlab(p.found) || isStrip(p.found)) {
    const off = d => offset(walls, () => d).map(l => l.a); foundation(ctx, poly, p.found, 0, false, { big: off(300), bigInn: off(50), rib: off(-100), inn: off(-(p.found === 'basement' ? 300 : ctx.fw || 400)), rects: rc });
    if (isSlab(p.found)) { ctx.item({ name: 'Затирка и гидроизоляция плиты под чистовой пол', mat: 'memb', qty: A, unit: 'м²', price: 620, stage: 2 }); }
  } else {
    const n0 = ctx.parts.length; for (const r of rc) foundation(ctx, box(r), p.found, 0); const pts = [], kill = new Set(); // общие сваи на стыке прямоугольников плана
    ctx.parts.slice(n0).forEach((q, i, l) => { if (!['СВ', 'БС', 'ФТ', 'ГШ'].includes(q.code)) return; const c = [q.g.o[0], q.g.o[2]]; if (pts.some(v => Math.hypot(v[0] - c[0], v[1] - c[1]) < 600)) { kill.add(q); if (l[i + 1]?.kind === 'vis') kill.add(l[i + 1]); if (l[i - 1]?.code === 'ПЯТ') kill.add(l[i - 1]); } else pts.push(c); }); ctx.parts = ctx.parts.filter(q => !kill.has(q)); ctx.found = { ...ctx.found, n: pts.length, pts };
  }
  if (!isSlab(p.found)) { let t = 0; for (const r of rc) t = floorDeck(ctx, box(r), 0, { insul: p.insul, mid: [(r[3] - r[1]) / Math.ceil((r[3] - r[1]) / 4300)] }); y = t; }
  ctx.lv = [{ f: 0, y }]; ctx.cellPolys = rects(offset(walls, () => -(D + 13)).map(l => l.a)).map(box);
  ctx.env.push({ kind: 'floor', area: A, insul: p.insul, D: isSlab(p.found) ? 100 : 195 });
  // стены
  const lost = {}, side = w => 'w' + w, yb = (x, z) => { let t = 1e9; if (!hip) return p.H - R.seat * R.tan + (L - z) * R.tan; for (const l of R.lines) { if (R.gb.has(l.q.id)) continue; const v = [x, z], pr = (v[l.ax] - l.c) * l.s, o = 1 - l.ax, lo = Math.min(l.a[o], l.b[o]), hi = Math.max(l.a[o], l.b[o]); if (pr >= -1e-6) t = Math.min(t, Math.max(pr, lo - v[o], v[o] - hi)); } return p.H - (R.seat + p.eave) * R.tan + t * R.tan; };
  const pw = p.plates || 2;
  for (const q of walls) {
    const [dx, dz] = DIR[q.d], U = [dx, 0, dz], thr = q.d % 2 === 0, id = 'f0-w' + q.id, G = R.gb.has(q.id), P = u => [q.o[0] + dx * u, q.o[1] + dz * u], H = u => G ? yb(...P(Math.max(q.u0, Math.min(q.u1, u)))) + (u < q.u0 ? (u - q.u0) : u > q.u1 ? (q.u1 - u) : 0) * R.tan : hip ? p.H : thr ? yb(...P(u)) : yb(...P(q.u0 + 1)) + R.seat * R.tan * (q.d === 1 ? 1 : 0);
    const outl = (a, b) => { const t = G ? [a, (q.u0 + q.u1) / 2, b] : [a, b]; return [[a, 0], [b, 0], ...t.reverse().map(u => [u, H(u)])]; };
    const e0 = thr ? (q.cv0 ? 0 : -D) : q.cv0 ? D : 0, e1 = thr ? (q.cv1 ? 0 : -D) : q.cv1 ? D : 0, a = q.u0 + e0, b = q.u1 - e1;
    const all = m.openings.filter(o => o.wall === side(q.id)), ops = all.filter(o => { const w = (o.w || OPENINGS[o.type]?.w || 0) / 2, lo = Math.max(q.u0, a) + (thr && q.cv0 && (p.posts || 3) > 2 ? D + 170 : 260) + w, hi = Math.min(q.u1, b) - (thr && q.cv1 && (p.posts || 3) > 2 ? D + 170 : 260) - w, ok = lo <= hi; if (ok) o.u = Math.max(lo, Math.min(hi, o.u)); else lost[q.id] = (lost[q.id] || 0) + 1; return ok; }); // проём у края сдвигается внутрь стены
    const n0 = ctx.parts.length, w = makeWall({ id, side: side(q.id), floor: 0, O: [q.o[0], y, q.o[1]], U, outline: outl(a, b), sys: 'frame', D, step: p.step, stage: 3, clad: p.clad, inner: p.inner, insul: p.insul, tint: p.tint, warn: s => ctx.warn(s), trib: Math.min(6000, W / 2, L / 2), q: lineLoad(p, ctx.Sg ?? 1, G ? 300 : Math.min(6000, W / 2, L / 2) + p.eave), openings: ops }); buildWall(ctx, w);
    const mine = ctx.parts.splice(n0).filter(x => !['skin', 'inner'].includes(x.layer) && x.layer !== 'clad'); ctx.parts.push(...mine);
    const holes = (w.ops || []).map(o => [o.u0, o.v0, o.u1, o.v1]), bs = { wall: id }, lay = (o0, o1, inn) => { const f = (cv, v) => inn ? (cv ? D + (thr ? 0 : o1) : -D - (thr ? 0 : o1)) : cv ? -(thr ? o1 : o0) : (thr ? o0 : o1); return outl(q.u0 + f(q.cv0), q.u1 - f(q.cv1)); };
    if (p.sheath !== false) for (const s of tiles(lay(0, 12), holes, 1250, 2500)) ctx.add({ ...bs, stage: 4, code: 'ОСП', name: 'Обшивка стены', mat: 'osb', kind: 'sheet', layer: 'skin', g: plate(w.at(0, 0, 0), U, UP, s, 12) });
    if (p.inner) for (const s of tiles(lay(0, 12.5, 1), holes, 1200, 2500)) ctx.add({ ...bs, stage: 11, code: 'ГКЛ', name: 'Внутренняя обшивка', mat: 'gyps', kind: 'sheet', layer: 'inner', g: plate(w.at(0, 0, -D - 12.5), U, UP, s, 12.5) });
    const c = CLADS[p.clad]; if (c?.mat) { const no = 12 + (c.mat === 'plaster' ? 0 : 40), v = c.dir === 'v'; for (const s0 of tiles(lay(no, no + c.t), holes, v ? c.w + c.gap : 6000, v ? 6000 : c.w + c.gap)) { const k = bbox2(s0), s = clipRect(s0, k.x0, k.y0, v ? Math.min(k.x1, k.x0 + c.w) : k.x1, v ? k.y1 : Math.min(k.y1, k.y0 + c.w)); if (s.length) ctx.add({ ...bs, stage: 10, code: 'ОБ', name: c.n, mat: c.mat, kind: MATS[c.mat].timber ? 'strip' : 'panel', dir: c.dir, layer: 'clad', tint: p.tint, g: plate(w.at(0, 0, no), U, UP, s, c.t) }); } }
    // стойки углов
    const post = u => { if (holes.some(h => u > h[0] - 2.6 * T && u < h[2] + 2.6 * T) || mine.some(x => x.kind === 'bar' && Math.abs(x.g.Z[1]) > .9 && Math.abs(dot(sub(x.g.o, w.O), U) - u) < T - 1)) return; const h = Math.min(H(u - T / 2), H(u + T / 2)) - pw * T * (G || !hip && thr ? 1.2 : 1); ctx.add({ ...bs, stage: 3, code: 'СТ', name: 'Стойка угла', kind: 'bar', mat: 'board', layer: 'frame', sec: [T, D], g: beam(w.at(u, T, -D / 2), w.at(u, h, -D / 2), w.N, T, D) }); };
    if (thr) { if (q.cv0) (p.posts || 3) > 2 && post(a + D + T / 2 - 10); else post(q.u0 - T / 2); if (q.cv1) (p.posts || 3) > 2 && post(b - D - T / 2 + 10); else post(q.u1 + T / 2); }
  }
  const ls = Object.entries(lost); if (ls.length) ctx.warn(`В вырез угла или на край стены попали проёмы: ${ls.map(([k, n]) => `стена ${k}: ${n}`).join('; ')}. Они не строятся, подвиньте или удалите их.`);
  // перегородки
  const inn = offset(walls, () => -D).map(l => l.a), done = [];
  (p.parts || []).forEach((q, i) => {
    const ax = q.d === 'z' ? 0 : 1, c = q.at * p.step, s = [c - PD / 2 - 13, c + PD / 2 + 13].map(v => spans(inn, ax, v)), ivs = s[0].flatMap(a => s[1].map(b => [Math.max(a[0], b[0]), Math.min(a[1], b[1])])).filter(v => v[1] - v[0] > 300), a0 = q.a * p.step, b0 = q.b * p.step; const iv = ivs.sort((x, z) => (Math.min(z[1], b0) - Math.max(z[0], a0)) - (Math.min(x[1], b0) - Math.max(x[0], a0)))[0];
    if (!iv) return ctx.warn(`Перегородка ${i + 1} не попадает внутрь дома: подвиньте её`); let a = Math.max(iv[0], a0 < iv[0] + 500 ? iv[0] : a0), b = Math.min(iv[1], b0 > iv[1] - 500 ? iv[1] : b0);
    for (const o of done) if (o.ax !== ax && o.a < c && o.b > c) { if (Math.abs(a - o.c) < 500) a = o.c + PD / 2 + 13; else if (Math.abs(b - o.c) < 500) b = o.c - PD / 2 - 13; else if (a < o.c && b > o.c) { ctx.warn(`Перегородки ${done.indexOf(o) + 1} и ${i + 1} пересекаются: вторая остановлена у первой`); b = o.c - PD / 2 - 13; } }
    if (b - a < 400) return ctx.warn(`Перегородка ${i + 1} слишком короткая`); done.push({ ax, c, a, b, bear: q.bear });
    const U = ax ? [1, 0, 0] : [0, 0, 1], N = cross(U, UP), O = ax ? [0, y, c] : [c, y, 0], id = 'f0-wP' + (i + 1), ne = ctx.env.length, np = ctx.parts.length, nh = ctx.ops.header.length, h = p.H - (hip || true ? 0 : 0), w = makeWall({ id, side: 'wP' + (i + 1), floor: 0, O: add(O, mul(N, PD / 2)), U, outline: [[a, 0], [b, 0], [b, h], [a, h]], sys: 'frame', D: PD, step: p.step, stage: 3, clad: 'none', inner: false, insul: false, tint: 0, warn: s => ctx.warn(s), trib: q.bear ? 3000 : 0, openings: m.openings.filter(o => o.wall === 'wP' + (i + 1)) });
    buildWall(ctx, w); ctx.env.length = ne; if (!q.bear) ctx.ops.header.length = nh; ctx.parts.push(...ctx.parts.splice(np).filter(x => x.layer !== 'skin')); const holes = (w.ops || []).map(o => [o.u0, o.v0, o.u1, o.v1]);
    if (p.inner) for (const n of [0, -PD - 12.5]) for (const s of tiles(w.outline, holes, 1200, 2500)) ctx.add({ wall: id, stage: 11, code: 'ГКЛ', name: 'Обшивка перегородки', mat: 'gyps', kind: 'sheet', layer: 'inner', g: plate(w.at(0, 0, n), U, UP, s, 12.5) });
  });
  // потолочные балки
  const yT = y + p.H; if (p.ceil !== false && hip) {
    const cut = Math.max(20, Math.min(D - 60, (HJ + R.seat * R.tan - R.vh) / R.tan + 15)), clr = (HJ + R.seat * R.tan) / R.tan + T, onWall = (ax, c, s, e) => walls.some(q => { const l = lineOf(q), o = 1 - ax; return l.ax === ax && Math.abs(l.c - c) < 1 && Math.min(q.a[o], q.b[o]) < (s + e) / 2 && Math.max(q.a[o], q.b[o]) > (s + e) / 2; }), gab = (ax, c) => walls.some(q => R.gb.has(q.id) && lineOf(q).ax === ax && Math.abs(lineOf(q).c - c) < 1), beams = new Set(); let span = 0;
    for (const r of rc) {
      const ax = r[2] - r[0] <= r[3] - r[1] ? 0 : 1, [a, b, c, d] = ax ? [r[1], r[3], r[0], r[2]] : [r[0], r[2], r[1], r[3]], P = (u, v, yy) => ax ? [v, yy, u] : [u, yy, v]; // балки вдоль a..b, шаг по c..d
      const seg = side => { const v = side ? b : a, pt = new Set([c, d]); poly.forEach(q => { const o = q[1 - ax]; if (o > c && o < d) pt.add(o); }); const l = [...pt].sort((x, z) => x - z); return l.slice(1).map((e, i) => ({ s: l[i], e, w: onWall(ax, v, l[i], e) })); }, S = [seg(0), seg(1)];
      S.forEach((l, k) => l.filter(q => !q.w).forEach(q => { const v = k ? b : a, key = [ax, Math.round(v), Math.round(q.s), Math.round(q.e)].join(); if (beams.has(key)) return; beams.add(key); support(P, v, q.s, q.e, yT + HJ / 2, HJ, 'Балка в проёме крыла', yT); }));
      const Lj = b - a, mb = done.find(q => q.bear && q.ax === ax && q.c > a + Lj * .25 && q.c < b - Lj * .25 && q.a < c + D + 700 && q.b > d - D - 700), mid = Lj > 4700 && p.mid !== false ? mb ? mb.c : (a + b) / 2 : null; if (mid && !mb) support(P, mid, c, d, yT - 122, 245, 'Прогон под балками', yT - 245, cut);
      span = Math.max(span, mid ? Math.max(mid - a, b - mid) : Lj); const g0 = onWall(1 - ax, c, a, b) ? gab(1 - ax, c) ? D + T : clr : T, g1 = onWall(1 - ax, d, a, b) ? gab(1 - ax, d) ? D + T : clr : T;
      const vs = []; for (let v = Math.ceil(c / p.step) * p.step + T; v < d; v += p.step) if (v > c + g0 && v < d - g1) vs.push(v);
      for (const v of vs) { const f = k => { const q = S[k].find(q => v >= q.s && v <= q.e); return q?.w ? cut : 46; }, A0 = a + f(0), B0 = b - f(1), cs = mid ? [A0, mid, B0] : [A0, B0]; for (let k = 0; k + 1 < cs.length; k++) { const l = cs[k + 1] - cs[k], n = Math.ceil(l / 6000 - 1e-6); for (let j = 0; j < n; j++) ctx.add({ stage: 4, layer: 'rafter', kind: 'bar', code: 'ПБ', name: 'Потолочная балка', mat: 'board', sec: [T, HJ], g: beam(P(cs[k] + l * j / n, v, yT + HJ / 2), P(cs[k] + l * (j + 1) / n, v, yT + HJ / 2), UP, T, HJ) }); } }
      if (p.insul) ctx.add({ stage: 8, layer: 'insul', kind: 'fill', code: 'УТ', name: 'Утеплитель потолка', mat: 'wool', g: flat(box(r).map(([x, z]) => [x + (x === r[0] ? 60 : -60), z + (z === r[1] ? 60 : -60)]), yT + 5, HJ - 10) });
      if (p.inner) { const E = (ax2, v, s, e) => onWall(ax2, v, s, e) ? D + 13 : 0, q = [r[0] + E(0, r[0], r[1], r[3]), r[1] + E(1, r[1], r[0], r[2]), r[2] - E(0, r[2], r[1], r[3]), r[3] - E(1, r[3], r[0], r[2])]; for (const s of tiles([[q[0], -q[3]], [q[2], -q[3]], [q[2], -q[1]], [q[0], -q[1]]], [], 2500, 1200)) ctx.add({ stage: 11, layer: 'ceil', kind: 'sheet', code: 'ГКЛ', name: 'Подшивка потолка', mat: 'gyps', g: plate([0, yT - 12.5, 0], FX, FY, s, 12.5) }); }
    }
    ctx.ops.joist.push({ span: Math.min(span, 9000), h: HJ, step: p.step, tag: 'attic' }); if (p.insul) ctx.item({ name: 'Пароизоляция потолка', mat: 'memb', qty: A * 1.1, unit: 'м²', stage: 8 });
  }
  function support(P, v, s, e, yy, h, name, yc, ins = 20) { const a = s + ins, b = e - ins, n = Math.ceil((b - a) / 6000 - 1e-6); for (let j = 0; j < n; j++) for (const k of [-T / 2, T / 2]) ctx.add({ stage: 3, layer: 'rafter', kind: 'bar', code: 'ПГ', name, mat: 'lvl', sec: [T, h], g: beam(P(v + k, a + (b - a) * j / n, yy), P(v + k, a + (b - a) * (j + 1) / n, yy), UP, T, h) }); const nc = Math.ceil((b - a) / 3000 - 1e-6); for (let j = 1; j < nc; j++) ctx.add({ stage: 3, layer: 'frame', kind: 'bar', code: 'КЛ', name: 'Колонна', mat: 'beamT', sec: [145, 145], g: beam(P(v, a + (b - a) * j / nc, y), P(v, a + (b - a) * j / nc, yc), FX, 145, 145) }); }
  ctx.env.push({ kind: 'roof', area: A, D: HJ, insul: p.insul });
  if (p.roofOn !== false) roof(ctx, p, y, R); ctx.plan = { R, y, parts: done };
}
const box = ([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d]];
