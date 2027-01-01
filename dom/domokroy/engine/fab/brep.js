// Точные тела для производства: контуры с дугами, карманы, стойки, боковые окна, тела вращения.
// Из одной модели получаются сетка (STL, показ) и STEP с настоящими плоскостями и цилиндрами. Единицы мм, Z вверх.
import earcut from '../../lib/earcut.js';
import { lat } from '../export.js';
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a), norm = a => mul(a, 1 / (len(a) || 1));
const PI = Math.PI;

// ---------- контуры: [[x, y, b], …], b как bulge в DXF ----------
export const circle = (x, y, r) => [[x + r, y, 1], [x - r, y, 1]];
export function rrect(w, h, r = 0, x = 0, y = 0) { r = Math.max(0, Math.min(r, w / 2 - .01, h / 2 - .01)); const a = w / 2, b = h / 2; if (r < .01) return [[x - a, y - b, 0], [x + a, y - b, 0], [x + a, y + b, 0], [x - a, y + b, 0]]; const k = Math.tan(PI / 8); return [[x - a + r, y - b, 0], [x + a - r, y - b, k], [x + a, y - b + r, 0], [x + a, y + b - r, k], [x + a - r, y + b, 0], [x - a + r, y + b, k], [x - a, y + b - r, 0], [x - a, y - b + r, k]]; }
export const slot = (w, h, x = 0, y = 0) => w >= h ? [[x - w / 2 + h / 2, y - h / 2, 0], [x + w / 2 - h / 2, y - h / 2, 1], [x + w / 2 - h / 2, y + h / 2, 0], [x - w / 2 + h / 2, y + h / 2, 1]] : [[x + w / 2, y - h / 2 + w / 2, 0], [x + w / 2, y + h / 2 - w / 2, 1], [x - w / 2, y + h / 2 - w / 2, 0], [x - w / 2, y - h / 2 + w / 2, 1]];
export const flip = l => l.map((_, i) => { const n = l.length, p = l[n - 1 - i], q = l[(2 * n - 2 - i) % n]; return [p[0], p[1], -(q[2] || 0)]; });
// Дуга между точками: центр, радиус, угол
export function arcOf(p, q) { const b = p[2] || 0; if (Math.abs(b) < 1e-9) return null; const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy), th = 4 * Math.atan(b), k = (1 - b * b) / (4 * b); return { c: [(p[0] + q[0]) / 2 - dy * k, (p[1] + q[1]) / 2 + dx * k], r: L * (1 + b * b) / (4 * Math.abs(b)), th, a0: 0 }; }
const segs = (r, th) => Math.max(2, Math.ceil(Math.abs(th) / Math.min(PI / 8, Math.max(PI / 48, 2 * Math.acos(Math.max(0, 1 - .03 / Math.max(r, .05)))))));
export function flat(l) { const o = []; l.forEach((p, i) => { const q = l[(i + 1) % l.length], a = arcOf(p, q); o.push([p[0], p[1]]); if (!a) return; const n = segs(a.r, a.th), s = Math.atan2(p[1] - a.c[1], p[0] - a.c[0]); for (let k = 1; k < n; k++) o.push([a.c[0] + a.r * Math.cos(s + a.th * k / n), a.c[1] + a.r * Math.sin(s + a.th * k / n)]); }); return o; }
export const area = p => { let s = 0; for (let i = 0; i < p.length; i++) { const q = p[(i + 1) % p.length]; s += p[i][0] * q[1] - q[0] * p[i][1]; } return s / 2; };
export const clean = l => l.map(p => [+p[0], +p[1], +p[2] || 0]).filter((p, i, a) => { const q = a[(i + 1) % a.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4; });
export const ccw = l => area(flat(l)) < 0 ? flip(l) : l; export const cw = l => area(flat(l)) > 0 ? flip(l) : l;
export const inPoly = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const sd = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dy * t); };
// Наименьшее расстояние между двумя ломаными контурами
export function gap(A, B) { let m = 1e9; for (const [P, Q] of [[A, B], [B, A]]) for (const p of P) for (let i = 0; i < Q.length; i++) m = Math.min(m, sd(p, Q[i], Q[(i + 1) % Q.length])); return m; }
export const bb = P => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of P) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return { x0: a, y0: b, x1: c, y1: d, w: c - a, h: d - b }; };

// ---------- тело ----------
const WORLD = { O: [0, 0, 0], U: [1, 0, 0], V: [0, 1, 0], N: [0, 0, 1] };
export class Solid {
  constructor(name = '') { this.name = name; this.F = []; this.E = new Map(); this.Vt = new Map(); }
  at(f, x, y, z) { return [0, 1, 2].map(i => f.O[i] + f.U[i] * x + f.V[i] * y + f.N[i] * z); }
  vert(p) { const k = p.map(v => Math.round(v * 1e4)).join(); let v = this.Vt.get(k); if (!v) this.Vt.set(k, v = { k, p }); return v; }
  // ребро a→b; arc: { c, ax, r, th } поворот th вокруг ax; возвращает [ребро, прямо ли]
  edge(a, b, arc) {
    const A = this.vert(a), B = this.vert(b); let mid = ''; if (arc) { const m = rot(sub(a, arc.c), arc.ax, arc.th / 2); mid = add(arc.c, m).map(v => Math.round(v * 1e3)).join(); } const k1 = A.k + '|' + B.k + '|' + mid, k2 = B.k + '|' + A.k + '|' + mid;
    if (this.E.has(k1)) { const e = this.E.get(k1); e.n++; return [e, true]; } if (this.E.has(k2)) { const e = this.E.get(k2); e.n++; return [e, false]; }
    const e = { A, B, arc, n: 1, pts: [A.p] }; if (arc) { const n = arc.n || segs(arc.r, arc.th), d = sub(A.p, arc.c); for (let i = 1; i < n; i++) e.pts.push(add(arc.c, rot(d, arc.ax, arc.th * i / n))); } e.pts.push(B.p); this.E.set(k1, e); return [e, true];
  }
  loop3(f, l, z, back) { const r = l.map((p, i) => { const q = l[(i + 1) % l.length], a = arcOf(p, q), P = this.at(f, p[0], p[1], z), Q = this.at(f, q[0], q[1], z); return back ? this.edge(Q, P, a && { c: this.at(f, ...a.c, z), ax: mul(f.N, a.th > 0 ? -1 : 1), r: a.r, th: Math.abs(a.th) }) : this.edge(P, Q, a && { c: this.at(f, ...a.c, z), ax: mul(f.N, a.th > 0 ? 1 : -1), r: a.r, th: Math.abs(a.th) }); }); return back ? r.reverse() : r; }
  // плоскость: контуры заданы «материал слева»; up: смотрит вдоль +N
  cap(f, loops, z, up) { const F = { k: 'plane', o: this.at(f, 0, 0, z), n: mul(f.N, up ? 1 : -1), x: f.U, loops: loops.map(l => this.loop3(f, l, z, !up)), nat: 1 }; this.F.push(F); return F; }
  // стенки вдоль контура, нормаль справа по ходу
  walls(f, l, z0, z1) { return l.map((p, i) => { const q = l[(i + 1) % l.length], a = arcOf(p, q), P = this.at(f, p[0], p[1], z0), Q = this.at(f, q[0], q[1], z0), P1 = this.at(f, p[0], p[1], z1), Q1 = this.at(f, q[0], q[1], z1), ar = z => a && { c: this.at(f, ...a.c, z), ax: mul(f.N, a.th > 0 ? 1 : -1), r: a.r, th: Math.abs(a.th) }, br = z => a && { ...ar(z), ax: mul(f.N, a.th > 0 ? -1 : 1) };
    const lp = [this.edge(P, Q, ar(z0)), this.edge(Q, Q1), this.edge(Q1, P1, br(z1)), this.edge(P1, P)]; let F; if (a) F = { k: 'cyl', o: this.at(f, ...a.c, z0), n: f.N, x: norm(sub(P, this.at(f, ...a.c, z0))), r: a.r, same: a.th > 0, loops: [lp], nat: 1 }; else { const d = norm(sub(Q, P)); F = { k: 'plane', o: P, n: cross(d, f.N), x: d, loops: [lp], nat: 1 }; } this.F.push(F); return F; }); }
  // Дерево: { outer, z0, z1, top:[F], bot:[F] }, F = { loop, z | thru, sub:[F] }; cuts: [{ a:[контур, отрезок], b:[контур, отрезок], loop:[u от середины отрезка a, v по высоте] }]
  tree(T, f = WORLD) {
    const W = new Map(), capTop = [ccw(T.outer)], capBot = [ccw(T.outer)], { z0, z1 } = T; const wall = (key, l, a, b) => { const r = this.walls(f, l, a, b); const fl = l[0][0] !== key[0][0] || l[0][1] !== key[0][1], n = l.length; W.set(key, { l, F: r, i: k => fl ? (2 * n - 2 - k) % n : k }); };
    wall(T.outer, ccw(T.outer), z0, z1); const go = (list, z, up, cap) => { for (const q of list || []) { if (q.thru) { const l = cw(q.loop); cap.push(l); (up ? capBot : capTop).push(l); wall(q.loop, l, up ? z0 : z, up ? z : z1); continue; } const boss = up ? q.z > z : q.z < z, l = boss ? ccw(q.loop) : cw(q.loop); cap.push(boss ? flip(l) : l); wall(q.loop, l, Math.min(z, q.z), Math.max(z, q.z)); const own = [ccw(q.loop)]; go(q.sub, q.z, up, own); this.cap(f, own, q.z, up); } };
    go(T.top, z1, true, capTop); go(T.bot, z0, false, capBot); this.cap(f, capTop, z1, true); this.cap(f, capBot, z0, false);
    for (const c of T.cuts || []) { const A = W.get(c.a[0]), B = W.get(c.b[0]), ia = A?.i(c.a[1]), Fa = A?.F[ia], Fb = B?.F[B.i(c.b[1])]; if (!Fa || !Fb) continue; const p = A.l[ia], q = A.l[(ia + 1) % A.l.length], n = Fa.n, V = f.N, U = cross(V, n), m = this.at(f, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0), g = { O: m, U, V, N: n }, d = dot(sub(Fb.o, m), n), l = cw(c.loop); Fa.loops.push(this.loop3(g, l, 0)); Fb.loops.push(this.loop3(g, l, d, true)); this.walls(g, l, Math.min(0, d), Math.max(0, d)); }
    return this;
  }
  // Тело вращения вокруг Z: профиль [[r, z], …] замкнутый, против часовой
  revolve(P) {
    if (area(P) < 0) P = [...P].reverse(); const ns = Math.max(24, Math.ceil(segs(Math.max(...P.map(p => p[0])), PI) / 2) * 2), A = [0, PI, 2 * PI], pt = (p, a) => [p[0] * Math.cos(a), p[0] * Math.sin(a), p[1]], Z = [0, 0, 1], arc = (p, i, s = 1) => { const a = A[i], b = A[i + 1], q = { c: [0, 0, p[1]], ax: [0, 0, s], r: p[0], th: PI, n: ns }; return s > 0 ? this.edge(pt(p, a), pt(p, b === 2 * PI ? 0 : b), q) : this.edge(pt(p, b === 2 * PI ? 0 : b), pt(p, a), q); };
    P.forEach((p, k) => { const q = P[(k + 1) % P.length]; if (p[0] < 1e-6 && q[0] < 1e-6) return; if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-5) return;
      if (Math.abs(p[1] - q[1]) < 1e-6) { const up = q[0] < p[0], L = []; const c = (r, s) => s > 0 ? [arc(r, 0), arc(r, 1)] : [arc(r, 1, -1), arc(r, 0, -1)]; const out = up ? p : q, inn = up ? q : p; L.push(c(out, up ? 1 : -1)); if (inn[0] > 1e-6) L.push(c(inn, up ? -1 : 1)); this.F.push({ k: 'plane', o: [0, 0, p[1]], n: up ? Z : [0, 0, -1], x: [1, 0, 0], loops: L, nat: 1 }); return; }
      const cyl = Math.abs(p[0] - q[0]) < 1e-6, outw = q[1] > p[1]; for (const i of [0, 1]) { const a1 = A[i + 1] === 2 * PI ? 0 : A[i + 1], lp = [arc(p, i), this.edge(pt(p, a1), pt(q, a1)), arc(q, i, -1), this.edge(pt(q, A[i]), pt(p, A[i]))]; const F = { loops: [lp], nat: 1, same: outw, o: [0, 0, p[1]], n: Z, x: [1, 0, 0] }; if (cyl) Object.assign(F, { k: 'cyl', r: p[0] }); else { const lo = p[0] < q[0] === p[1] < q[1], an = Math.atan(Math.abs(q[0] - p[0]) / Math.abs(q[1] - p[1])); Object.assign(F, { k: 'cone', r: p[0], n: lo ? Z : [0, 0, -1], ang: an, side: norm([q[1] - p[1], 0, -(q[0] - p[0])]) }); } this.F.push(F); } });
    return this;
  }
  get closed() { for (const e of this.E.values()) if (e.n !== 2) return false; return true; }
  // Сетка без щелей: общие рёбра делятся один раз
  mesh() {
    const pos = [], nor = [], tri = (a, b, c, n) => { for (const [p, q] of [[a, n?.(a)], [b, n?.(b)], [c, n?.(c)]]) { pos.push(...p); nor.push(...q); } }; const poly = l => l.flatMap(([e, s]) => (s ? e.pts : [...e.pts].reverse()).slice(0, -1));
    for (const F of this.F) { if (F.k === 'plane') { const U = F.x, V = cross(F.n, U), L = F.loops.map(poly).sort((a, b) => Math.abs(ar3(b, U, V)) - Math.abs(ar3(a, U, V))), pts = L.flat(), fl = pts.flatMap(p => [dot(p, U), dot(p, V)]), H = []; let k = 0; for (const l of L) { if (k) H.push(k); k += l.length; } const T = earcut(fl, H.length ? H : undefined, 2); for (let i = 0; i < T.length; i += 3) { const [a, b, c] = [pts[T[i]], pts[T[i + 1]], pts[T[i + 2]]]; dot(cross(sub(b, a), sub(c, a)), F.n) > 0 ? tri(a, b, c, () => F.n) : tri(a, c, b, () => F.n); } }
      else { const [e0, , e1] = F.loops[0], P = pl(e0), Q = pl(e1).reverse(), s = F.same ? 1 : -1, ax = F.n, nn = p => { const d = sub(p, F.o), r = norm(sub(d, mul(ax, dot(d, ax)))); if (F.k === 'cyl') return mul(r, s); return norm(add(mul(r, F.side[0]), [0, 0, F.side[2]])); }; for (let i = 0; i < P.length - 1; i++) { tri(P[i], P[i + 1], Q[i + 1], nn); tri(P[i], Q[i + 1], Q[i], nn); } } }
    return { pos, nor };
  }
}
const pl = ([e, s]) => s ? [...e.pts] : [...e.pts].reverse(), ar3 = (l, U, V) => area(l.map(p => [dot(p, U), dot(p, V)]));
function rot(v, k, a) { const c = Math.cos(a), s = Math.sin(a), x = cross(k, v), d = dot(k, v) * (1 - c); return [0, 1, 2].map(i => v[i] * c + x[i] * s + k[i] * d); }
export function volume(pos) { let v = 0; for (let i = 0; i < pos.length; i += 9) v += dot([pos[i], pos[i + 1], pos[i + 2]], cross([pos[i + 3], pos[i + 4], pos[i + 5]], [pos[i + 6], pos[i + 7], pos[i + 8]])); return v / 6; }
export function box3(pos) { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let i = 0; i < pos.length; i++) { const k = i % 3; if (pos[i] < a[k]) a[k] = pos[i]; if (pos[i] > b[k]) b[k] = pos[i]; } return [a, b]; }
export function stl(pos) { const n = pos.length / 9, B = new ArrayBuffer(84 + n * 50), d = new DataView(B); d.setUint32(80, n, true); let o = 84; for (let i = 0; i < pos.length; i += 9) { const p = k => [pos[i + k], pos[i + k + 1], pos[i + k + 2]], N = norm(cross(sub(p(3), p(0)), sub(p(6), p(0)))); for (const v of N) { d.setFloat32(o, v, true); o += 4; } for (let k = 0; k < 9; k++) { d.setFloat32(o, pos[i + k], true); o += 4; } o += 2; } return new Uint8Array(B); }
const f = v => { const s = (Math.round(v * 1e6) / 1e6).toString(); return s.includes('.') || s.includes('e') ? s : s + '.'; };
export function step(solids, title) {
  const o = [], N = s => { o.push(s); return '#' + o.length; }, P = p => N(`CARTESIAN_POINT('',(${p.map(f).join()}))`), Dr = d => N(`DIRECTION('',(${d.map(f).join()}))`), Ax = (p, z, x) => N(`AXIS2_PLACEMENT_3D('',${P(p)},${Dr(z)},${Dr(x)})`), nm = lat(title).replace(/'/g, '');
  const ac = N(`APPLICATION_CONTEXT('automotive design')`); N(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,${ac})`); const pc = N(`PRODUCT_CONTEXT('',${ac},'mechanical')`), dc = N(`PRODUCT_DEFINITION_CONTEXT('part definition',${ac},'design')`);
  const lu = N(`(LENGTH_UNIT()NAMED_UNIT(*)SI_UNIT(.MILLI.,.METRE.))`), au = N(`(NAMED_UNIT(*)PLANE_ANGLE_UNIT()SI_UNIT($,.RADIAN.))`), su = N(`(NAMED_UNIT(*)SI_UNIT($,.STERADIAN.)SOLID_ANGLE_UNIT())`), un = N(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(0.001),${lu},'distance_accuracy_value','')`), gc = N(`(GEOMETRIC_REPRESENTATION_CONTEXT(3)GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((${un}))GLOBAL_UNIT_ASSIGNED_CONTEXT((${lu},${au},${su}))REPRESENTATION_CONTEXT('',''))`);
  const pr = N(`PRODUCT('${nm}','${nm}','',(${pc}))`); N(`PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(${pr}))`); const pd = N(`PRODUCT_DEFINITION('design','',${N(`PRODUCT_DEFINITION_FORMATION('','',${pr})`)},${dc})`), ps = N(`PRODUCT_DEFINITION_SHAPE('','',${pd})`), B = [];
  for (const S of solids) { const vp = v => v.id || (v.pt = P(v.p), v.id = N(`VERTEX_POINT('',${v.pt})`)), perp = n => norm(cross(n, Math.abs(n[0]) < .9 ? [1, 0, 0] : [0, 1, 0]));
    for (const v of S.Vt.values()) v.id = v.pt = null; for (const e of S.E.values()) { const a = vp(e.A), b = vp(e.B); const c = e.arc ? N(`CIRCLE('',${Ax(e.arc.c, e.arc.ax, norm(sub(e.A.p, e.arc.c)))},${f(e.arc.r)})`) : N(`LINE('',${e.A.pt},${N(`VECTOR('',${Dr(norm(sub(e.B.p, e.A.p)))},1.)`)})`); e.id = N(`EDGE_CURVE('',${a},${b},${c},.T.)`); }
    const faces = S.F.map(F => { const loops = F.k === 'plane' && F.loops.length > 1 ? [...F.loops].sort((a, b) => Math.abs(ar3(b.flatMap(q => pl(q).slice(0, -1)), F.x, cross(F.n, F.x))) - Math.abs(ar3(a.flatMap(q => pl(q).slice(0, -1)), F.x, cross(F.n, F.x)))) : F.loops, bs = loops.map((l, i) => N(`${i ? 'FACE_BOUND' : 'FACE_OUTER_BOUND'}('',${N(`EDGE_LOOP('',(${l.map(([e, s]) => N(`ORIENTED_EDGE('',*,*,${e.id},${s ? '.T.' : '.F.'})`)).join()}))`)},.T.)`)); const pl3 = Ax(F.o, F.n, Math.abs(dot(F.x, F.n)) < .01 ? F.x : perp(F.n)), s = F.k === 'plane' ? N(`PLANE('',${pl3})`) : F.k === 'cyl' ? N(`CYLINDRICAL_SURFACE('',${pl3},${f(F.r)})`) : N(`CONICAL_SURFACE('',${pl3},${f(F.r)},${f(F.ang)})`); return N(`ADVANCED_FACE('',(${bs.join()}),${s},${F.k === 'plane' || F.same ? '.T.' : '.F.'})`); });
    B.push(N(`MANIFOLD_SOLID_BREP('${lat(S.name || title).replace(/'/g, '')}',${N(`CLOSED_SHELL('',(${faces.join()}))`)})`)); }
  N(`SHAPE_DEFINITION_REPRESENTATION(${ps},${N(`ADVANCED_BREP_SHAPE_REPRESENTATION('',(${Ax([0, 0, 0], [0, 0, 1], [1, 0, 0])},${B.join()}),${gc})`)})`);
  return `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('part'),'2;1');\nFILE_NAME('${nm}.step','2027-01-01T00:00:00',(''),(''),'Domokroy','Domokroy','');\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n${o.map((s, i) => `#${i + 1}=${s};`).join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`;
}
// DXF R12 с настоящими дугами. ent: { l: слой, loop } | { l, text, x, y, h } | { l, line:[x1,y1,x2,y2] }
export function dxf(ent, layers = { CUT: 7, HOLES: 5, BEND: 1, NOTE: 3 }) {
  const L = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '4', '0', 'ENDSEC', '0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LAYER', '70', String(Object.keys(layers).length)], F = v => (Math.round(v * 1e5) / 1e5).toString(); for (const [n, c] of Object.entries(layers)) L.push('0', 'LAYER', '2', n, '70', '0', '62', String(c), '6', 'CONTINUOUS'); L.push('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES');
  for (const e of ent) { if (e.loop) { const a = e.loop.length === 2 && Math.abs(Math.abs(e.loop[0][2]) - 1) < 1e-6 && Math.abs(Math.abs(e.loop[1][2]) - 1) < 1e-6; if (a) { const [p, q] = e.loop; L.push('0', 'CIRCLE', '8', e.l, '10', F((p[0] + q[0]) / 2), '20', F((p[1] + q[1]) / 2), '30', '0', '40', F(Math.hypot(p[0] - q[0], p[1] - q[1]) / 2)); continue; } L.push('0', 'POLYLINE', '8', e.l, '66', '1', '70', '1', '10', '0', '20', '0', '30', '0'); for (const q of e.loop) L.push('0', 'VERTEX', '8', e.l, '10', F(q[0]), '20', F(q[1]), '30', '0', '42', F(q[2] || 0)); L.push('0', 'SEQEND', '8', e.l); } else if (e.line) L.push('0', 'LINE', '8', e.l, '10', F(e.line[0]), '20', F(e.line[1]), '30', '0', '11', F(e.line[2]), '21', F(e.line[3]), '31', '0'); else L.push('0', 'TEXT', '8', e.l, '10', F(e.x), '20', F(e.y), '30', '0', '40', F(e.h), '1', lat(e.text)); }
  L.push('0', 'ENDSEC', '0', 'EOF'); return L.join('\r\n') + '\r\n';
}
