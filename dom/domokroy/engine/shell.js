// Оболочки: геокупола, зомы, кристаллы. Узлы: коннектор, наборные панели, фанера с пазами под ЧПУ.
// Плюс бочка, юрта, типи.
import { add, sub, mul, dot, cross, norm, len, dist, lerp, mid, beam, plate, prism, clipRect, clip3, bbox2, area2, ccw, planeFrame, tiles, circleLoop, zAt, toWorld, extent, D2R, R2D, clipHalf } from './geom.js';
import { MATS, ROOFS, PORTALS, isSlab } from './catalog.js';
import { makeWall, buildWall, insetLoop, T } from './walls.js';
import { floorDeck } from './house.js';
import { foundation, porch } from './foundation.js';

const UP = [0, 1, 0], X = [1, 0, 0], Z = [0, 0, 1];

export function geodesic(freq, cut, shapeFn, R) {
  const f = (1 + Math.sqrt(5)) / 2, raw = [[-1, f, 0], [1, f, 0], [-1, -f, 0], [1, -f, 0], [0, -1, f], [0, 1, f], [0, -1, -f], [0, 1, -f], [f, 0, -1], [f, 0, 1], [-f, 0, -1], [-f, 0, 1]].map(norm);
  const F0 = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  // повернуть вершину 0 вверх
  const y = raw[0], x = norm(sub(raw[1], mul(y, dot(raw[1], y)))), z = cross(x, y), rot = p => [dot(p, x), dot(p, y), dot(p, z)], I = raw.map(rot);
  const V = [], map = new Map(), F = [], put = p => { const k = p.map(q => Math.round(q * 1e5)).join(); if (!map.has(k)) { map.set(k, V.length); V.push(p); } return map.get(k); };
  for (const [a, b, c] of F0) { const g = (i, j) => { const k = freq - i - j; return put(norm(add(add(mul(I[a], i), mul(I[b], j)), mul(I[c], k)))); };
    for (let i = 0; i < freq; i++) for (let j = 0; j < freq - i; j++) { F.push([g(i, j), g(i + 1, j), g(i, j + 1)]); if (i + j < freq - 1) F.push([g(i + 1, j), g(i + 1, j + 1), g(i, j + 1)]); } }
  // усечение: грани, чей центр выше порога; нижний ряд выравниваем в плоскость
  const thr = 1 - 2 * cut, keep = F.filter(t => (V[t[0]][1] + V[t[1]][1] + V[t[2]][1]) / 3 > thr - .02);
  return finish(V, keep, p => mul(shapeFn(p), R));
}
function finish(V, F, map) {
  for (;;) { // грань, у которой все вершины на нижнем ряду, после выравнивания ляжет в пол: такие убираем
    const c = new Map(); F.forEach(f => f.forEach((a, i) => { const b = f[(i + 1) % f.length], k = Math.min(a, b) + '_' + Math.max(a, b); c.set(k, (c.get(k) || 0) + 1); }));
    const r = new Set(); for (const [k, n] of c) if (n === 1) k.split('_').forEach(q => r.add(+q)); const G = F.filter(f => !f.every(i => r.has(i))); if (G.length === F.length || !G.length) break; F = G;
  }
  const used = [...new Set(F.flat())], ix = new Map(used.map((u, i) => [u, i])), cnt = new Map();
  F = F.map(f => f.map(i => ix.get(i)));
  F.forEach(f => f.forEach((a, i) => { const b = f[(i + 1) % f.length], k = Math.min(a, b) + '_' + Math.max(a, b); cnt.set(k, (cnt.get(k) || 0) + 1); }));
  const rim = new Set(); for (const [k, n] of cnt) if (n === 1) k.split('_').forEach(q => rim.add(+q));
  let P = used.map(u => [...V[u]]); const ry = [...rim].reduce((s, i) => s + P[i][1], 0) / rim.size;
  rim.forEach(i => { const l = Math.hypot(P[i][0], P[i][2]), r = Math.sqrt(Math.max(0, 1 - ry * ry)); P[i] = [P[i][0] / l * r, ry, P[i][2] / l * r]; });
  P = P.map(map); const y0 = Math.min(...[...rim].map(i => P[i][1]));
  P = P.map(p => [p[0], p[1] - y0, p[2]]); return { V: P, F, rim, cy: -y0 };
}
export const SHAPES = {
  sphere: { n: 'Сфера', f: p => p }, low: { n: 'Пологий', f: p => [p[0], p[1] * .72, p[2]] }, tall: { n: 'Яйцо', f: p => [p[0], p[1] * 1.35, p[2]] },
  onion: { n: 'Луковица', f: p => { const y = Math.max(0, p[1]), k = 1 + .12 * Math.sin(Math.PI * y) - .1 * y ** 6; return [p[0] * k, p[1] + .35 * Math.max(0, y) ** 9, p[2] * k]; } },
  cube: { n: 'Скруглённый куб', f: p => { const e = 5, l = (Math.abs(p[0]) ** e + Math.abs(p[1]) ** e + Math.abs(p[2]) ** e) ** (1 / e); return mul(p, .92 / l); } },
};
export function shellMesh(m) {
  const p = m.p;
  if (m.fam === 'dome') { const s = SHAPES[p.node === 'ply' ? 'sphere' : p.shape] || SHAPES.sphere; return geodesic(p.freq, p.cut, q => { const r = s.f(q); return [r[0], r[1] * p.kY, r[2]]; }, p.R); }
  if (m.fam === 'zome') {
    const n = p.n, t = p.tilt * D2R, e = Array.from({ length: n }, (_, i) => { const a = 2 * Math.PI * i / n; return [Math.sin(a) * Math.cos(t) * p.edge, -Math.sin(t) * p.edge, Math.cos(a) * Math.cos(t) * p.edge]; });
    const L = Math.min(p.layers, n - 2), V = [[0, 0, 0]], id = [Array(n).fill(0)], S = (k, j) => { let q = [0, 0, 0]; for (let i = 0; i < k; i++) q = add(q, e[(j + i) % n]); return q; };
    for (let k = 1; k <= L; k++) { id.push([]); for (let j = 0; j < n; j++) { id[k].push(V.length); V.push(S(k, j)); } }
    const F = []; for (let k = 0; k <= L - 1; k++) for (let j = 0; j < n; j++) { const a = id[k][(j + 1) % n], b = id[k + 1][j], c = id[k + 1][(j + 1) % n]; if (k + 2 <= L) F.push([a, b, id[k + 2][j], c]); else F.push([a, b, c]); }
    const y0 = Math.min(...V.map(v => v[1])), P = V.map(v => [v[0], v[1] - y0, v[2]]); return { V: P, F: orient(P, F), rim: new Set(id[L]), cy: 0 };
  }
  const n = p.n, ring = (r, y, o) => Array.from({ length: n }, (_, i) => { const a = 2 * Math.PI * (i + o) / n; return [r * Math.sin(a), y, r * Math.cos(a)]; });
  const V = [...ring(p.R, 0, .5), ...ring(p.R * p.bulge, p.H1, 0), ...ring(p.R * .62, p.H1 + p.H2 * .62, .5), [0, p.H1 + p.H2, 0]], F = [];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push([i, n + j, n + i].map(x => x), [i, j, n + j], [n + i, n + j, 2 * n + i], [n + j, 2 * n + j, 2 * n + i], [2 * n + i, 2 * n + j, 3 * n]); }
  return { V, F: orient(V, F), rim: new Set(Array.from({ length: n }, (_, i) => i)), cy: p.H1 };
}
const orient = (V, F) => { const c = [0, Math.max(...V.map(v => v[1])) * .4, 0]; return F.map(f => { const q = f.map(i => V[i]), n = cross(sub(q[1], q[0]), sub(q[2], q[0])); return dot(n, sub(q[0], c)) < 0 ? [...f].reverse() : f; }); };

export function portalLoop(k, w, h) {
  if (k === 'arch') return Array.from({ length: 13 }, (_, i) => { const a = Math.PI * i / 12; return [w / 2 * Math.cos(a), h - w / 2 + w / 2 * Math.sin(a)]; }).concat([[-w / 2, 0], [w / 2, 0]]);
  if (k === 'gable') return [[w / 2, 0], [w / 2, h - w * .42], [0, h], [-w / 2, h - w * .42], [-w / 2, 0]];
  if (k === 'trap') return [[w * .62, 0], [w * .4, h], [-w * .4, h], [-w * .62, 0]];
  if (k === 'hex') return [[w * .36, 0], [w * .62, h * .45], [w * .36, h], [-w * .36, h], [-w * .62, h * .45], [-w * .36, 0]];
  if (k === 'tri') return [[w * .85, 0], [0, h * 1.18], [-w * .85, 0]];
  return [[w / 2, 0], [w / 2, h], [-w / 2, h], [-w / 2, 0]];
}
export const GLAZES = { none: 'Без окон', top: 'Макушка', hexfront: 'Два шестигранника', ring: 'Пояс', front: 'Передняя половина', checker: 'Через одну', all: 'Всё стекло' };

export function shell(ctx, m) {
  const p = m.p, M = shellMesh(m), { V, F, rim } = M, sec = p.sec || [45, 145], h = p.node === 'ply' ? 150 : sec[1];
  if (p.node === 'ply' && m.fam !== 'dome') p.node = 'hub';
  const N = F.map(f => { const q = f.map(i => V[i]); return norm(cross(sub(q[1], q[0]), sub(q[2], q[0]))); });
  const VN = V.map(() => [0, 0, 0]); F.forEach((f, i) => f.forEach(v => VN[v] = add(VN[v], N[i]))); VN.forEach((n, i) => VN[i] = norm(rim.has(i) ? [n[0], n[1] * .35, n[2]] : n));
  const E = new Map(); F.forEach((f, fi) => f.forEach((a, i) => { const b = f[(i + 1) % f.length], k = Math.min(a, b) + '_' + Math.max(a, b); if (!E.has(k)) E.set(k, { a: Math.min(a, b), b: Math.max(a, b), f: [] }); E.get(k).f.push(fi); }));
  const edges = [...E.values()], bare = p.bare;
  // контур основания
  const ringIdx = [...rim].sort((a, b) => Math.atan2(V[a][0], V[a][2]) - Math.atan2(V[b][0], V[b][2])), base = ringIdx.map(i => [V[i][0], V[i][2]]);
  let y = 0;
  if (!bare) { const pf = insetLoop(ccw(base), -80); foundation(ctx, pf, p.found, 0); const b = bbox2(pf);
    if (!isSlab(p.found)) y = floorDeck(ctx, pf, 0, { insul: p.insul, mid: [b.h / Math.ceil(b.h / 4300)] });
    ctx.lv = [{ f: 0, y, poly: pf }];
    ctx.env.push({ kind: 'floor', area: Math.abs(area2(pf)) / 1e6, insul: p.insul, D: 195 }); }
  const mark0 = ctx.parts.length;
  if (p.riser > 0 && !bare) base.forEach((b, i) => { const n = base.length, a = base[(i + 1) % n], c = ccw(base)[0] === base[0]; const [q, r] = area2(base) > 0 ? [a, b] : [b, a];
    const U = norm([r[0] - q[0], 0, r[1] - q[1]]), L = Math.hypot(r[0] - q[0], r[1] - q[1]), D = 145, k = D * Math.tan(Math.PI / n);
    const out = cross(U, UP), s = dot(out, [q[0], 0, q[1]]) > 0; const [q1, r1, U1] = s ? [q, r, U] : [r, q, mul(U, -1)];
    buildWall(ctx, makeWall({ id: 'r' + i, side: 'riser', floor: 0, O: [q1[0], y, q1[1]], U: U1, outline: [[k, 0], [L - k, 0], [L - k, p.riser], [k, p.riser]], sys: 'frame', D, step: 600, stage: 3, clad: 'vert', inner: p.inner, insul: p.insul, tint: p.tint, openings: [], warn: s => ctx.warn(s) })); });
  const y0 = y + (bare ? 0 : p.riser || 0) + (p.node === 'ply' ? 105 : 0), W = i => add(V[i], [0, y0, 0]), C = [0, y0 + M.cy, 0];
  // типы граней
  const cen = F.map(f => mul(f.reduce((s, i) => add(s, V[i]), [0, 0, 0]), 1 / f.length)), top = Math.max(...V.map(v => v[1])), type = F.map((_, i) => p.tris?.[i]);
  const g = p.glaze, rad = Math.max(...V.map(v => Math.hypot(v[0], v[2]))), hexV = dir => V.map((v, i) => [i, dist(norm(add(v, [0, top * .15, 0])), norm(dir))]).filter(q => !rim.has(q[0])).sort((a, b) => a[1] - b[1])[0]?.[0];
  const az = (p.paz || 0) * D2R, ad = a => [Math.sin(az + a), .62, Math.cos(az + a)], hx = g === 'hexfront' ? [hexV(ad(1.15)), hexV(ad(-1.15))] : [];
  F.forEach((f, i) => { if (type[i]) return; const c = cen[i], hy = c[1] / top;
    type[i] = g === 'all' ? 'glass' : g === 'top' && hy > .8 ? 'glass' : g === 'ring' && hy > .38 && hy < .72 ? 'glass' : g === 'front' && c[0] * Math.sin(az) + c[2] * Math.cos(az) > rad * .15 ? 'glass' : g === 'checker' && i % 3 === 0 ? 'glass' : hx.some(v => f.includes(v)) ? 'glass' : 'panel'; });
  // рёбра
  const st = { stage: 3, layer: 'frame', kind: 'bar', mat: 'board' }, eN = e => norm(e.f.map(i => N[i]).reduce(add, [0, 0, 0]));
  const lens = [...new Set(edges.map(e => Math.round(dist(V[e.a], V[e.b]) / 2)))].sort((a, b) => a - b), cls = e => String.fromCharCode(65 + lens.indexOf(Math.round(dist(V[e.a], V[e.b]) / 2)) % 26);
  const hubR = p.node === 'hub' ? 55 : 0;
  if (p.node === 'ply') plyNodes(ctx, { V, W, edges, C, p, rim, cls });
  else if (p.node === 'hub') {
    for (const e of edges) { const A = W(e.a), B = W(e.b), d = norm(sub(B, A)), t = (n, s) => { const q = sub(mul(d, s), mul(n, dot(mul(d, s), n))); return norm(q); }, ta = t(VN[e.a], 1), tb = t(VN[e.b], -1);
      ctx.add({ ...st, code: cls(e), name: 'Ребро ' + cls(e), sec, len0: dist(A, B), g: beam(A, B, eN(e), sec[0], sec[1], { p: add(A, mul(ta, hubR)), n: ta }, { p: add(B, mul(tb, hubR)), n: tb }) }); }
    V.forEach((v, i) => { const n = VN[i], a = Math.abs(n[1]) > .95 ? Z : UP, x = norm(cross(a, n)), yv = cross(n, x); ctx.add({ stage: 3, layer: 'frame', kind: 'item', qty: 1, unit: 'шт', mat: 'hub', code: 'К' + edges.filter(e => e.a === i || e.b === i).length, name: `Коннектор на ${edges.filter(e => e.a === i || e.b === i).length} рёбер`, g: prism(add(W(i), mul(n, -h / 2 + 5)), x, yv, [circleLoop(hubR - 3, 12)], 0, h - 10) }); });
  } else { // наборные панели: каждая грань со своей рамой, скос по половине двугранного угла
    const gap = 1.5;
    F.forEach((f, fi) => { const q = f.map(W), n = N[fi], c = mul(q.reduce(add, [0, 0, 0]), 1 / q.length);
      const bev = f.map((a, i) => { const b = f[(i + 1) % f.length], e = E.get(Math.min(a, b) + '_' + Math.max(a, b)), d = norm(sub(q[(i + 1) % q.length], q[i])), en = e.f.length > 1 ? eN(e) : UP; let bn = cross(d, en); if (e.f.length < 2) bn = [0, 1, 0]; if (dot(bn, sub(c, q[i])) > 0) bn = mul(bn, -1); return norm(bn); }); // нормаль наружу от панели
      f.forEach((_, i) => { const A = q[i], B = q[(i + 1) % q.length], d = norm(sub(B, A)), inn = norm(cross(n, d)), bn = bev[i], P = add(A, mul(bn, -gap));
        const sx = z => { const o = add(A, mul(n, z)); return dot(sub(P, o), bn) / dot(inn, bn); }, b = sec[0], loop = [[sx(-h / 2), -h / 2], [sx(-h / 2) + b, -h / 2], [sx(h / 2) + b, h / 2], [sx(h / 2), h / 2]];
        const pi = (i + q.length - 1) % q.length, ni = (i + 1) % q.length, cutP = (O, b1, b2) => { const ax = norm(cross(b1, b2)), bis = norm(sub(mul(b1, 1), mul(b2, 1))), w = norm(sub(bis, mul(ax, dot(bis, ax)))); return { p: O, n: Math.abs(dot(w, d)) < .12 ? d : w }; };
        // Х — внутрь панели, Y — нормаль; Z = X×Y
        const Zd = cross(inn, n), o = dot(Zd, d) > 0 ? A : B, [ca, cb] = o === A ? [cutP(A, bev[pi], bn), cutP(B, bn, bev[ni])] : [cutP(B, bn, bev[ni]), cutP(A, bev[pi], bn)];
        const tilt = Math.atan2(sx(h / 2) - sx(-h / 2), h) * R2D;
        ctx.add({ ...st, code: 'П' + cls(E.get(Math.min(f[i], f[ni]) + '_' + Math.max(f[i], f[ni]))), name: 'Рама панели', panel: fi, sec: [Math.round(b + Math.abs(sx(h / 2) - sx(-h / 2))), h], bevel: Math.abs(tilt), g: prism(o, inn, n, [ccw(loop)], ca, cb) }); }); });
    ctx.item({ name: 'Стяжные болты М10×120', mat: 'screw', qty: edges.filter(e => e.f.length > 1).length * 3, unit: 'шт', price: 38, stage: 3 });
  }
  // обшивка
  const off = (f, fi, d) => f.map(i => add(W(i), mul(VN[i], d / Math.max(.4, dot(VN[i], N[fi])))));
  if (!bare) F.forEach((f, fi) => {
    const ty = type[fi]; if (ty === 'open') return;
    const area = Math.abs(area2(f.map(i => V[i]).map(planeFrame(f.map(i => V[i])).to))) / 1e6, tag = { face: fi };
    ctx.env.push({ kind: ty === 'glass' ? 'glass' : 'roof', area, D: h, insul: p.insul });
    const put = (d, o, cw, ch) => { const q = off(f, fi, d), fr = planeFrame(q), P = q.map(fr.to); for (const t of cw ? cover(P, cw, ch) : [P]) ctx.add({ ...tag, ...o, g: plate(fr.from(0, 0, 0), fr.X, fr.Y, t, o.t) }); };
    if (ty === 'glass') { put(h / 2 + 1, { stage: 9, layer: 'open', kind: 'panel', code: 'СТП', name: 'Стеклопакет треугольный', mat: 'glass', t: 28 }); return; }
    const plyMat = p.roof === 'polyc' || p.roof === 'fabric' ? null : 'osb';
    let d = h / 2 + (p.node === 'ply' ? 20 : 1); if (plyMat) { put(d, { stage: 7, layer: 'skin', kind: 'sheet', code: 'ОСП', name: 'Обшивка грани', mat: plyMat, t: 12 }, 1250, 2500); d += 13; }
    if (ROOFS[p.roof]?.mat) put(d, { stage: 7, layer: 'cover', kind: 'panel', code: 'КР', name: 'Покрытие: ' + ROOFS[p.roof].n.toLowerCase(), mat: ROOFS[p.roof].mat, tint: p.roofTint, t: MATS[ROOFS[p.roof].mat].t || 3 });
    if (p.insul) put(-h / 2 + 8, { stage: 8, layer: 'insul', kind: 'fill', code: 'УТ', name: 'Утеплитель грани', mat: 'wool', t: h - 20 });
    if (p.inner) put(-h / 2 - 14, { stage: 11, layer: 'inner', kind: 'sheet', code: 'ФН', name: 'Внутренняя обшивка', mat: 'ply12', t: 12 }, 1250, 2500);
  });
  if (!bare) ctx.item({ name: 'Герметизация швов оболочки, лента', mat: 'memb', qty: edges.reduce((s, e) => s + dist(V[e.a], V[e.b]), 0) / 1000 * .15, unit: 'м²', price: 900, stage: 7 });
  if (p.portal !== 'none' && !bare) portal(ctx, p, M, y, y0, az, rad, mark0, ccw(insetLoop(ccw(base), -80)));
  if (m.conns && !bare) { // переходы к соседним домам: край пола в этом направлении нужен для стыка настилов
    const pf = ccw(insetLoop(ccw(base), -80)); ctx.mouth = {};
    for (const c of m.conns) { const q = mouth(ctx, M, y, y0, c.az, ccw(portalLoop(c.shape, c.w + 180, c.h + 90)), 0, mark0), d = [q.D[0], q.D[2]]; let rim = null; pf.forEach((a, i) => { const b = pf[(i + 1) % pf.length], n = [b[1] - a[1], a[0] - b[0]], l = Math.hypot(...n), k = (d[0] * n[0] + d[1] * n[1]) / l; if (k < 1e-3) return; const t = (a[0] * n[0] + a[1] * n[1]) / l / k; if (!rim || t < rim.t) rim = { t, p: [a[0], y, a[1]], n: [-n[0] / l, 0, -n[1] / l] }; }); ctx.mouth[c.link] = { zIn: q.zIn, zOut: q.zOut, rim }; }
  }
  ctx.truss = { V: V.map((_, i) => W(i)), E: edges, F, rim, sec: p.node === 'ply' ? [p.ply || 18, 150] : sec, N, quads: F.some(f => f.length > 3), node: p.node };
  ctx.shell = { V: V.map((_, i) => W(i)), F, type, edges, cls };
}
// раскрой грани на полосы по ширине листа параллельно длинной стороне
function cover(P, cw, ch) {
  let best = null; P = ccw(P);
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], R = P.map(q => [(q[0] - a[0]) * u[0] + (q[1] - a[1]) * u[1], -(q[0] - a[0]) * u[1] + (q[1] - a[1]) * u[0]]), bb = bbox2(R), n = Math.ceil(bb.h / cw - 1e-6); if (!best || n < best.n || (n === best.n && bb.h < best.bb.h)) best = { n, R, bb, u, a }; }
  const { R, bb, u, a } = best; const out = [];
  for (let y = bb.y0; y < bb.y1 - 5; y += cw) for (let x = bb.x0; x < bb.x1 - 5; x += ch) { const q = clipRect(R, x, y, x + ch, y + cw); if (q.length && Math.abs(area2(q)) > 1500) out.push(q.map(([s, t]) => [a[0] + s * u[0] - t * u[1], a[1] + s * u[1] + t * u[0]])); }
  return out;
}

// Узел из фанеры: ребро с шипами входит в пазы двух пластин. Догбоны под фрезу.
export const PLY = { s0: 30, tl: 34, edge: 18, clear: .3, tool: 6 };
function plyNodes(ctx, { V, W, edges, C, p, rim, cls }) {
  const t = p.ply || 18, h = 150, nb = p.boards || 1, bt = t * nb, s0 = Math.max(PLY.s0, bt / 2 / Math.tan(Math.PI / 6) + 12), s1 = s0 + PLY.tl, Rh = s1 + PLY.edge, base = { stage: 3, layer: 'frame', mat: 'ply', t };
  const ax = V.map((_, i) => norm(sub(W(i), C)));
  for (const e of edges) {
    const A = W(e.a), B = W(e.b), pn = norm(cross(ax[e.a], ax[e.b])), fr = i => ({ r: ax[i], P: W(i) });
    const Xp = norm(sub(B, A)), Yp = norm(cross(pn, Xp)), Y2 = dot(Yp, ax[e.a]) < 0 ? mul(Yp, -1) : Yp, to = q => { const d = sub(q, A); return [dot(d, Xp), dot(d, Y2)]; };
    const nodePts = (i, dir) => { const r = ax[i], tg = norm(sub(mul(Xp, dir), mul(r, dot(mul(Xp, dir), r)))), P = W(i), q = (s, k) => to(add(P, add(mul(tg, s), mul(r, k)))); // локальные оси узла: s по касательной, k по радиусу
      const H = h / 2; return { lo: [q(Rh + 6, -H), q(s1, -H), q(s1, -H - t), q(s0, -H - t), q(s0, H + t), q(s1, H + t), q(s1, H), q(Rh + 6, H)] }; };
    const a = nodePts(e.a, 1).lo, b = nodePts(e.b, -1).lo, poly = [...a, ...[...b].reverse()], c = cls(e);
    for (let k = 0; k < nb; k++) { const o = add(A, mul(cross(Xp, Y2), -bt / 2 + k * t)); ctx.add({ ...base, kind: 'sheet', cnc: true, code: c, name: 'Ребро ' + c, len0: dist(A, B), label: c, axis: [A, B], g: plate(o, Xp, Y2, poly, t) }); }
  }
  const sig = new Map();
  V.forEach((_, i) => {
    const r = ax[i], P = W(i), es = edges.filter(e => e.a === i || e.b === i).map(e => { const o = e.a === i ? e.b : e.a, d = sub(W(o), P); return { d: norm(sub(d, mul(r, dot(d, r)))), c: cls(e) }; });
    const sorted = x => { const yv = cross(r, x); return es.map(q => { let a = Math.atan2(dot(q.d, yv), dot(q.d, x)); if (a < -1e-6) a += 2 * Math.PI; return { a, c: q.c }; }).sort((a, b) => a.a - b.a); };
    const key0 = L => L.map((q, k) => q.c + Math.round((((L[(k + 1) % L.length].a - q.a) + 2 * Math.PI) % (2 * Math.PI)) * R2D / 3)).join();
    const x0 = es.map(q => [key0(sorted(q.d)), q.d]).sort((a, b) => a[0] < b[0] ? -1 : 1)[0][1], yv = cross(r, x0), list = sorted(x0); // отсчёт от канонического ребра: одинаковые узлы дают одинаковую пластину
    const n = es.length, key = n + ':' + list.map((q, k) => q.c + Math.round((((list[(k + 1) % n].a - q.a) + 2 * Math.PI) % (2 * Math.PI)) * R2D / 3)).join(), canon = canonRot(key); if (!sig.has(canon)) sig.set(canon, 'H' + n + 'abcdefgh'[[...sig.keys()].filter(k => k.startsWith(n + ':')).length]);
    const nm = sig.get(canon), sides = Math.max(8, n * 2), out = [];
    let loop = circleLoop(Rh / Math.cos(Math.PI / sides), sides, -Math.PI / sides);
    if (rim.has(i)) { const dn = sub([0, -1, 0], mul(r, dot([0, -1, 0], r))), l = len(dn); if (l > .2) { const u = [dot(dn, x0) / l, dot(dn, yv) / l], lim = Math.max(bt / 2 + 16, 26); const q = clipHalf(loop, u[0], u[1], lim); if (q.length && list.every(s => Math.cos(s.a) * u[0] * s1 + Math.sin(s.a) * u[1] * s1 < lim)) loop = q; } }
    const holes = list.map(q => slot(q.a, s0 - PLY.clear, s1 + PLY.clear, bt / 2 + PLY.clear / 2, PLY.tool / 2)); holes.push(circleLoop(5.5, 12));
    const labels = list.map(q => ({ s: q.c, x: Math.cos(q.a + .42) * (s1 - 4), y: Math.sin(q.a + .42) * (s1 - 4) }));
    for (const s of [1, -1]) ctx.add({ ...base, kind: 'sheet', cnc: true, code: nm + (s < 0 ? 'm' : ''), name: s > 0 ? 'Пластина узла наружная' : 'Пластина узла внутренняя', label: nm + (s < 0 ? 'm' : ''), labels, node: i, g: plate(add(P, mul(r, s > 0 ? h / 2 : -h / 2 - t)), x0, yv, loop, t, holes) });
  });
  ctx.item({ name: 'Шпилька М10×230 с гайками, центр узла', mat: 'screw', qty: V.length, unit: 'шт', price: 95, stage: 3 });
}
const canonRot = k => { const [n, l] = k.split(':'), a = l.split(','); let best = null; for (let i = 0; i < a.length; i++) { const s = [...a.slice(i), ...a.slice(0, i)].join(); if (best === null || s < best) best = s; } return n + ':' + best; };
function slot(a, s0, s1, w, r) { // паз с догбонами: в каждом углу круглый вырез по диагонали
  const c = Math.cos(a), s = Math.sin(a), q = r * Math.SQRT1_2, pts = [], corner = (x, y, sx, sy, a0) => { const cx = x - sx * q, cy = y - sy * q; for (let i = 0; i <= 6; i++) { const t = a0 + Math.PI * (i / 6); pts.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); } };
  corner(s1, -w, 1, -1, -Math.PI * 3 / 4); corner(s1, w, 1, 1, -Math.PI / 4); corner(s0, w, -1, 1, Math.PI / 4); corner(s0, -w, -1, -1, Math.PI * 3 / 4);
  return pts.map(([x, y]) => [x * c - y * s, x * s + y * c]);
}

// Отверстие под вход или переход: профиль loop вдоль азимута az. Возвращает, где тоннель входит в оболочку, и вырезает лишнее
function mouth(ctx, M, yf, y0, az, loop, pd, mark0) {
  const D = [Math.sin(az), 0, Math.cos(az)], S = cross(UP, D), hw = Math.max(...loop.map(q => q[0])), top = Math.max(...loop.map(q => q[1]));
  // где тоннель выходит из оболочки: у пола самая дальняя точка, у верха самая ближняя
  const zOut = Math.max(...M.V.filter(v => Math.abs(dot(v, S)) < hw * 1.6 || M.rim).map(v => dot(v, D))) + pd;
  const hit = (x, y) => { let best = 0; M.F.forEach(f => { const q = f.map(i => add(M.V[i], [0, y0, 0])), fr = planeFrame(q), O = add(mul(S, x), [0, yf + y, 0]), den = dot(D, fr.n); if (Math.abs(den) < 1e-6) return; const t = dot(sub(q[0], O), fr.n) / den, P = fr.to(add(O, mul(D, t))), l = ccw(q.map(fr.to)); if (t > 0 && l.every((a, i) => { const b = l[(i + 1) % l.length]; return (b[0] - a[0]) * (P[1] - a[1]) - (b[1] - a[1]) * (P[0] - a[0]) > -1; })) best = Math.max(best, t); }); return best; };
  const zIn = Math.max(400, Math.min(...loop.filter(q => q[1] > 100).map(q => hit(q[0], q[1])).filter(z => z > 0), zOut - 200) - 200), at = (x, y, z) => add(add(mul(S, x), [0, yf + y, 0]), mul(D, z));
  const planes = loop.map((a, i) => { const b = loop[(i + 1) % loop.length], n = norm([b[1] - a[1], -(b[0] - a[0]), 0]); return { p: at(a[0], a[1], 0), n: add(mul(S, n[0]), [0, n[1], 0]) }; });
  planes.push({ p: at(0, 0, 300), n: mul(D, -1) }); planes[loop.findIndex((a, i) => Math.abs(a[1]) < 1 && Math.abs(loop[(i + 1) % loop.length][1]) < 1)].p = at(0, -5, 0);
  carve(ctx, planes, mark0); return { D, S, hw, top, zOut, zIn, at };
}
function portal(ctx, p, M, yf, y0, az, rad, mark0, pf) {
  const loop = ccw(portalLoop(p.portal, p.pw + 180, p.ph + 90)), { D, S, top, zOut, zIn, at } = mouth(ctx, M, yf, y0, az, loop, p.pd, mark0);
  const st = { stage: 6, layer: 'frame' }, L = zOut - zIn, inn = insetLoop(loop, T);
  for (const z of [zIn + 73, zOut - 73]) loop.forEach((a, i) => { const b = loop[(i + 1) % loop.length], pr = loop[(i + loop.length - 1) % loop.length], nx = loop[(i + 2) % loop.length]; const bi = (q, r, s) => { const u = norm([r[0] - q[0], r[1] - q[1], 0]), v = norm([s[0] - r[0], s[1] - r[1], 0]), w = norm(add(u, v)); return add(mul(S, w[0]), [0, w[1], 0]); };
    ctx.add({ ...st, kind: 'bar', mat: 'board', code: 'ПО', name: 'Рама портала', sec: [T, 145], g: beam(at(a[0], a[1], z), at(b[0], b[1], z), D, T, 145, { p: at(...a, z), n: bi(pr, a, b) }, { p: at(...b, z), n: bi(a, b, nx) }, { dx: T / 2 * -1 * Math.sign(dot(cross(D, norm(sub(at(b[0], b[1], z), at(a[0], a[1], z)))), add(mul(S, (loop.reduce((s, q) => s + q[0], 0) / loop.length) - (a[0] + b[0]) / 2), [0, top / 2 - (a[1] + b[1]) / 2, 0])) * -1) }) }); });
  loop.forEach((a, i) => { const b = loop[(i + 1) % loop.length], w = Math.hypot(b[0] - a[0], b[1] - a[1]), dn = (a[1] < 1 && b[1] < 1), U = norm(sub(at(b[0], b[1], 0), at(a[0], a[1], 0))); if (dn || w < 20) return;
    // плоскость U × D: наружу
    const o = at(b[0], b[1], zIn), Ux = mul(U, -1), nrm = cross(Ux, D);
    for (const q of tiles([[0, 0], [w, 0], [w, L], [0, L]], [], 1250, 2500)) ctx.add({ ...st, layer: 'skin', kind: 'sheet', code: 'ОПТ', name: 'Обшивка портала', mat: 'ply', g: plate(o, Ux, D, q, 18) });
    ctx.add({ ...st, stage: 7, layer: 'cover', kind: 'panel', code: 'КР', name: 'Покрытие портала', mat: ROOFS[p.roof]?.mat || 'metal', tint: p.roofTint, g: plate(add(o, mul(nrm, 19)), Ux, D, [[0, 0], [w, 0], [w, L + 40], [0, L + 40]], 6) }); });
  if (ctx.gnd && !ctx.onTop && p.found !== 'none') { const P = at(0, 0, zOut); porch(ctx, [P[0], 0, P[2]], S, D, Math.max(1100, p.pw + 200), yf); }
  // пол входа: от края настила до порога
  { const d = [D[0], D[2]], hw = p.pw / 2 + 80, edge = x => { let t = 1e9; pf.forEach((a, i) => { const b = pf[(i + 1) % pf.length], n = [b[1] - a[1], a[0] - b[0]], l = Math.hypot(...n), k = (d[0] * n[0] + d[1] * n[1]) / l, h = ((a[0] - S[0] * x) * n[0] + (a[1] - S[2] * x) * n[1]) / l; if (k > 1e-3) t = Math.min(t, h / k); }); return t; }, e0 = edge(-hw), e1 = edge(hw), z1 = zOut - 2;
    if (z1 - Math.max(e0, e1) > 120) { const q = [[-hw, e0 + 2], [hw, e1 + 2], [hw, z1], [-hw, z1]], slab = isSlab(p.found), t = slab ? 200 : 22, fr = plate(at(0, slab ? -200 : -22, 0), D, S, q.map(([x, z]) => [z, x]), t);
      if (slab) ctx.add({ stage: 1, layer: 'found', kind: 'pour', code: 'ПЛ', name: 'Плита входа', mat: 'conc', g: fr }); else { ctx.add({ stage: 2, layer: 'floor', kind: 'sheet', code: 'НП', name: 'Настил входа', mat: 'osb22', g: fr }); for (const x of [-hw + 23, 0, hw - 23]) { const a = edge(x) + 2; if (z1 - a > 150) ctx.add({ stage: 2, layer: 'floor', kind: 'bar', mat: 'board', code: 'ЛГ', name: 'Лага входа', sec: [T, 145], g: beam(at(x, -22 - 72.5, a), at(x, -22 - 72.5, z1), UP, T, 145) }); } } } }
  const dl = insetLoop(loop, T + 6), dk = insetLoop(dl, 70), A = Math.abs(area2(dl)) / 1e6;
  ctx.add({ stage: 9, layer: 'open', kind: 'item', code: 'ДВ', name: `Дверь портала, ${PORTALS[p.portal].n.toLowerCase()}`, mat: 'door', qty: A, unit: 'м²', main: true, vis: true, g: plate(at(0, 0, zOut - 120), S, UP, dl, 60, [dk]) });
  ctx.add({ stage: 9, layer: 'open', kind: 'vis', name: 'Полотно', mat: 'glass', g: plate(at(0, 0, zOut - 100), S, UP, dk, 24) }); ctx.env.push({ kind: 'door', area: A });
}
// Вычесть из уже созданных деталей выпуклый объём (planes: нормали наружу)
function carve(ctx, planes, from) {
  const inside = q => planes.every(P => dot(sub(q, P.p), P.n) < 0), res = [];
  for (const a of ctx.parts.splice(from)) {
    const g = a.g;
    if (a.cnc && a.axis || a.kind === 'item' || a.cnc) { const pts = a.axis ? [0, .2, .4, .5, .6, .8, 1].map(t => lerp(...a.axis, t)) : [toWorld(g, 0, 0, 0)]; if (!pts.some(inside)) res.push(a); continue; }
    if (a.kind === 'bar') { const [z0, z1] = extent(g), c = (() => { const b = bbox2(g.loops[0]); return [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]; })(), P0 = toWorld(g, ...c, z0), P1 = toWorld(g, ...c, z1); let t0 = 0, t1 = 1, e0, e1;
      for (const P of planes) { const d0 = dot(sub(P0, P.p), P.n), d1 = dot(sub(P1, P.p), P.n); if (d0 > 0 && d1 > 0) { t0 = 2; break; } if (d0 > 0) { const t = d0 / (d0 - d1); if (t > t0) t0 = t, e0 = P; } else if (d1 > 0) { const t = d0 / (d0 - d1); if (t < t1) t1 = t, e1 = P; } }
      if (t0 >= t1) { res.push(a); continue; } const L = z1 - z0;
      if (e0 && t0 * L > 150) res.push({ ...a, name: a.name + ' (подрезка у портала)', g: { ...g, zb: Math.abs(dot(g.Z, e0.n)) > .15 ? e0 : z0 + t0 * L, _s: null, _t: null } });
      if (e1 && (1 - t1) * L > 150) res.push({ ...a, name: a.name + ' (подрезка у портала)', g: { ...g, za: Math.abs(dot(g.Z, e1.n)) > .15 ? e1 : z0 + t1 * L, _s: null, _t: null } }); continue; }
    let poly = g.loops[0].map(([x, y]) => toWorld(g, x, y, 0)), rest = poly; const pieces = [];
    for (const P of planes) { if (!rest.length) break; const o = clip3(rest, P.p, mul(P.n, -1)); if (o.length) pieces.push(o); rest = clip3(rest, P.p, P.n); }
    if (!rest.length) { res.push(a); continue; }
    for (const q of pieces) { const l = q.map(w => { const d = sub(w, g.o); return [dot(d, g.X), dot(d, g.Y)]; }); if (Math.abs(area2(l)) > 3000) res.push({ ...a, g: { ...g, loops: [ccw(l)], _s: null, _t: null } }); }
  }
  ctx.parts.push(...res);
}

export function barrel(ctx, m) {
  const p = m.p, t = p.t, L = p.L, R = p.R, rx = p.shape === 'oval' ? R * 1.2 : R, ry = p.shape === 'oval' ? R * .95 : R, ex = p.shape === 'square' ? 4.5 : 2, pt = a => { const c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** ex + Math.abs(s) ** ex) ** (-1 / ex); return [rx * c * k, ry * s * k]; };
  const M = 720, C = Array.from({ length: M + 1 }, (_, i) => pt(2 * Math.PI * i / M - Math.PI / 2)), cum = [0]; for (let i = 1; i <= M; i++) cum.push(cum[i - 1] + Math.hypot(C[i][0] - C[i - 1][0], C[i][1] - C[i - 1][1]));
  const n = Math.round(cum[M] / p.sw), P = Array.from({ length: n }, (_, i) => { const s = cum[M] * i / n; let k = cum.findIndex(q => q >= s); if (k < 1) k = 1; const f = (s - cum[k - 1]) / (cum[k] - cum[k - 1]); return [C[k - 1][0] + (C[k][0] - C[k - 1][0]) * f, C[k - 1][1] + (C[k][1] - C[k - 1][1]) * f]; });
  const inn = P.map((q, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], n1 = [q[1] - a[1], -(q[0] - a[0])], n2 = [b[1] - q[1], -(b[0] - q[0])], u = norm([...n1, 0]), v = norm([...n2, 0]), w = [u[0] + v[0], u[1] + v[1]], k = 2 * t / (w[0] ** 2 + w[1] ** 2); return [q[0] - w[0] * k, q[1] - w[1] * k]; });
  const yc = ry + 230, up = q => q[1] > 0;
  P.forEach((q, i) => { const j = (i + 1) % n, nn = Math.ceil(L / 6000); const mx = (q[0] + P[j][0]) / 2, my = (q[1] + P[j][1]) / 2, U = norm([P[j][0] - q[0], P[j][1] - q[1], 0]), N = [U[1], -U[0], 0], loc = w => { const d = [w[0] - mx, w[1] - my, 0]; return [dot(d, U), dot(d, N)]; };
    const tw = Math.atan2(Math.abs(loc(inn[i])[0] - loc(q)[0]), t) * R2D;
    // U × N = -Z → базис [N,U]: N×U = +Z
    for (let k = 0; k < nn; k++) ctx.add({ stage: 3, layer: 'frame', kind: 'bar', mat: 'board', code: 'КЛ', name: 'Клёпка', bevel: tw, sec: [t, Math.round(Math.abs(loc(q)[0] - loc(P[j])[0]))], g: prism([mx, my + yc, L * k / nn], N, U, [ccw([loc(q), loc(P[j]), loc(inn[j]), loc(inn[i])].map(([a, b]) => [b, a]))], 0, L / nn) });
    if (up([0, my]) && my > -.15 * ry && ROOFS[p.roof]?.mat) { const o = [q[0], q[1] + yc, 0], w = Math.hypot(P[j][0] - q[0], P[j][1] - q[1]); ctx.add({ stage: 7, layer: 'cover', kind: 'panel', code: 'КР', name: 'Кровля: ' + ROOFS[p.roof].n.toLowerCase(), mat: ROOFS[p.roof].mat, tint: p.roofTint, g: plate(add(o, mul(N, 1)), [0, 0, 1], U, [[-60, 0], [L + 60, 0], [L + 60, w], [-60, w]], 6) }); } });
  for (let k = 0, h = Math.max(3, Math.round(L / 1500)); k < h; k++) { const z = 200 + (L - 400) * k / (h - 1); for (let i = 0; i < n; i++) { const j = (i + 1) % n, q = P[i], r = P[j]; ctx.add({ stage: 3, layer: 'frame', kind: 'vis', mat: 'steel', name: 'Стяжной обруч', g: beam([q[0] * 1.008, q[1] * 1.008 + yc, z], [r[0] * 1.008, r[1] * 1.008 + yc, z], Z, 8, 40) }); } ctx.item({ name: 'Стяжной обруч 40×2 нерж. с натяжителем', mat: 'steel', qty: cum[M] / 1000 * .63, unit: 'кг', stage: 3, price: 650 }); }
  const cr = Math.max(2, Math.round(L / 1800) + 1); for (let k = 0; k < cr; k++) { const z = 250 + (L - 500 - 60) * k / (cr - 1), hw = rx * .72, arc = Array.from({ length: 13 }, (_, i) => pt(-Math.PI / 2 + (i / 12 - .5) * 1.25)).map(([x, y]) => [x * 1.012, y * 1.012 + yc]); ctx.add({ stage: 1, layer: 'found', kind: 'bar', mat: 'glulam', code: 'ЛЖ', name: 'Ложемент с вырезом', sec: [60, 295], L: hw * 2, g: plate([0, 0, z], X, UP, [[-hw, 145], [hw, 145], [hw, arc[12][1]], ...[...arc].reverse(), [-hw, arc[0][1]]], 60) }); }
  for (const x of [-rx * .55, rx * .55]) ctx.add({ stage: 1, layer: 'found', kind: 'bar', mat: 'larch', code: 'ПЗ', name: 'Полоз', sec: [145, 145], g: beam([x, 72, 0], [x, 72, L], UP, 145, 145) }); ctx.found = { kind: 'skids', A: 2 * .145 * L / 1000 };
  const inC = ccw(insetLoop(inn.filter((_, i) => i % 2 === 0), 2)), fy = -ry * .72;
  const sp = Math.min(...inn.filter(q => Math.abs(q[1] - fy) < p.sw).map(q => Math.abs(q[0]))) - 5, zF = L - p.porch;
  const nb = Math.floor(sp * 2 / 145); for (let i = 0; i < nb; i++) { const x = -nb * 145 / 2 + 145 * (i + .5); ctx.add({ stage: 11, layer: 'floor', kind: 'bar', mat: 'larch', code: 'ДП', name: 'Доска пола', sec: [27, 140], g: beam([x, yc + fy - 14, 0], [x, yc + fy - 14, L], X, 27, 140) }); }
  for (let z = 300; z < L; z += 600) ctx.add({ stage: 2, layer: 'floor', kind: 'bar', mat: 'board', code: 'ЛГ', name: 'Лага пола', sec: [45, 70], g: beam([-sp * .8, yc + fy - 62, z], [sp * .8, yc + fy - 62, z], UP, 45, 70) });
  const wall = clipHalf(inC.map(([x, y]) => [x, y]), 0, -1, -fy), end = (id, type, z, dir) => { const U = [dir, 0, 0], ol = ccw(wall.map(([x, y]) => [x * dir, y - fy])); buildWall(ctx, makeWall({ id: 'f0-' + id, side: id, floor: 0, O: [0, yc + fy, z], U, outline: ol, sys: 'plank', D: 45, step: 600, stage: 3, clad: 'none', warn: s => ctx.warn(s), openings: [...(type && type !== 'none' ? [{ type, u: 0, v: undefined, ...(type === 'wrd' ? { w: 600, h: 600, v: 900 } : {}), ...(type[0] === 'd' ? { w: Math.min(800, rx * .75), h: Math.min(1900, (ry - fy) * .86) } : {}) }] : [])] })); };
  end('front', p.front, zF, 1); end('back', p.back, 60, -1);
  const area = cum[M] / 1000 * L / 1000; ctx.env.push({ kind: 'wall', sys: 'plank', D: t, area, insul: false, id: 'barrel' }); ctx.env.push({ kind: 'floor', area: 2 * sp * L / 1e6, insul: false, D: 70 }); ctx.ops.rafter = [];
}

export function yurt(ctx, m) {
  const p = m.p, R = p.R, H = p.H, pol = Array.from({ length: 12 }, (_, i) => { const a = 2 * Math.PI * (i + .5) / 12; return [(R + 250) / Math.cos(Math.PI / 12) * Math.sin(a), (R + 250) / Math.cos(Math.PI / 12) * Math.cos(a)]; }), at = (a, r, y) => [r * Math.sin(a), y, r * Math.cos(a)];
  foundation(ctx, pol, p.found, 0); let y = isSlab(p.found) ? 0 : floorDeck(ctx, pol, 0, { insul: false, mid: [2 * R / Math.ceil(2 * R / 4300)] });
  const dw = 900, da = (dw / 2 + 60) / R, N = Math.round((2 * Math.PI - 2 * da) * R / 300), span = 2 * Math.PI - 2 * da, dl = Math.round(H * .9 / 300) * 300 / R;
  for (const s of [1, -1]) for (let i = 0; i <= N; i++) { let a0 = da + span * i / N, a1 = a0 + s * dl, k = 1; if (a1 > 2 * Math.PI - da || a1 < da) { const lim = a1 < da ? da : 2 * Math.PI - da; k = (lim - a0) / (a1 - a0); a1 = lim; } if (k < .12) continue; const r = R - s * 9; ctx.add({ stage: 3, layer: 'frame', kind: 'bar', mat: 'board', code: 'РШ', name: 'Рейка решётки (кереге)', sec: [16, 40], ops: Array.from({ length: Math.floor(k * 9) }, (_, q) => ({ t: 'отв. Ø6', at: 60 + q * 280, d: 16, w: 6 })), g: beam(at(a0, r, y + 10), at(a1, r, y + 10 + (H - 20) * k), norm(at((a0 + a1) / 2, 1, 0)), 40, 16) }); }
  const r0 = 480, yT = y + H + (R - r0) * Math.tan(p.pitch * D2R), nP = p.poles;
  for (let i = 0; i < nP; i++) { const a = 2 * Math.PI * (i + .5) / nP; ctx.add({ stage: 6, layer: 'rafter', kind: 'bar', mat: 'board', code: 'УК', name: 'Жердь крыши (уык)', sec: [45, p.raf || 95], ops: [{ t: 'отв. под трос Ø10', at: 80, d: 45, w: 10 }], g: beam(at(a, R + 60, y + H - 60 * Math.tan(p.pitch * D2R)), at(a, r0 - 30, yT + 30 * Math.tan(p.pitch * D2R)), UP, 45, p.raf || 95, 0, { p: at(a, r0 - 30, 0), n: at(a, 1, 0) }) }); }
  const ns = 16; for (let i = 0; i < ns; i++) { const a0 = 2 * Math.PI * i / ns, a1 = 2 * Math.PI * (i + 1) / ns, A = at(a0, r0 - 30, yT), B = at(a1, r0 - 30, yT), bi = a => cross(norm(at(a, 1, 0)), UP); ctx.add({ stage: 6, layer: 'rafter', kind: 'bar', mat: 'glulam', code: 'ТН', name: 'Сегмент тоно (шанырак)', sec: [60, 160], g: beam(A, B, UP, 60, 160, { p: A, n: bi(a0) }, { p: B, n: bi(a1) }) }); }
  for (const a of [0, Math.PI / 2]) ctx.add({ stage: 6, layer: 'rafter', kind: 'bar', mat: 'glulam', code: 'ТК', name: 'Крестовина тоно', sec: [45, 95], g: beam(at(a, r0 - 60, yT + 60), at(a + Math.PI, r0 - 60, yT + 60), UP, 45, 95) });
  const seg = 24, tan = Math.tan(p.pitch * D2R), M = ROOFS[p.roof]?.mat || 'fabric';
  for (let i = 0; i < seg; i++) { const a0 = 2 * Math.PI * (i - .5) / seg, a1 = 2 * Math.PI * (i + .5) / seg, am = (a0 + a1) / 2, e = 160, ro = R + 45, q = [at(a1, ro + e, y + H + 55 - (e) * tan), at(a0, ro + e, y + H + 55 - (e) * tan), at(a0, r0, yT + 90), at(a1, r0, yT + 90)], f = planeFrame([q[1], q[0], q[3], q[2]]); ctx.add({ stage: 7, layer: 'cover', kind: 'panel', code: 'ВК', name: 'Выкройка крыши', mat: M, tint: p.roofTint, g: plate(f.o, f.X, f.Y, [q[1], q[0], q[3], q[2]].map(f.to), 3) });
    if (Math.abs(((am + Math.PI) % (2 * Math.PI)) - Math.PI) * R < dw / 2 + 200) continue; const w = [at(a0, ro - 15, y), at(a1, ro - 15, y), at(a1, ro - 15, y + H + 40), at(a0, ro - 15, y + H + 40)], g = planeFrame(w); ctx.add({ stage: 9, layer: 'skin', kind: 'panel', code: 'ВС', name: 'Выкройка стены', mat: 'fabric', tint: p.tint, g: plate(g.o, g.X, g.Y, w.map(g.to), 3) }); }
  { const f = planeFrame([at(0, r0, yT + 100), at(2, r0, yT + 100), at(4, r0, yT + 100)]); ctx.add({ stage: 9, layer: 'open', kind: 'panel', code: 'СВТ', name: 'Световой купол', mat: 'polyc', g: plate([0, yT + 110, 0], X, [0, 0, -1], circleLoop(r0 + 40, 24), 8) }); }
  buildWall(ctx, makeWall({ id: 'f0-door', side: 'door', floor: 0, O: [-dw / 2 - 260, y, R + 40], U: X, outline: [[0, 0], [dw + 520, 0], [dw + 520, H + 20], [0, H + 20]], sys: 'plank', D: 45, step: 600, stage: 3, clad: 'none', openings: [{ type: 'd9', u: dw / 2 + 260, w: 800, h: Math.min(2100, H - 180) }], warn: s => ctx.warn(s) }));
  if (ctx.gnd && !ctx.onTop && p.found !== 'none') porch(ctx, [0, 0, R + 260], X, [0, 0, 1], 1200, y);
  ctx.item({ name: 'Трос стальной Ø6 с талрепом, верхний пояс', mat: 'steel', qty: 2 * Math.PI * R / 1000 * 1.1, unit: 'м', price: 160, stage: 3 }); ctx.ops.rafter.push({ span: R - r0, pitch: p.pitch, h: p.raf || 95, step: 2 * Math.PI * R / nP * .6, tie: true }); ctx.env.push({ kind: 'tent', area: 2 * Math.PI * R * H / 1e6 + Math.PI * R * R / 1e6 / Math.cos(p.pitch * D2R) }, { kind: 'floor', area: Math.PI * R * R / 1e6, insul: false, D: 195 });
}
export function tipi(ctx, m) {
  const p = m.p, R = p.R, H = p.H, n = p.poles, pol = Array.from({ length: 12 }, (_, i) => { const a = 2 * Math.PI * (i + .5) / 12; return [(R + 300) * Math.sin(a), (R + 300) * Math.cos(a)]; }); foundation(ctx, pol, p.found, 0); const y = isSlab(p.found) ? 0 : floorDeck(ctx, pol, 0, { insul: false, mid: [2 * R / Math.ceil(2 * R / 4300)] }), ap = [0, y + H, 0];
  for (let i = 0; i < n; i++) { const a = 2 * Math.PI * (i + .5) / n, b = [R * Math.sin(a), y, R * Math.cos(a)], d = norm(sub(ap, b)), tw = mul(norm(cross(d, UP)), 45), Zd = norm(sub(add(ap, tw), b)), x = norm(cross(UP, Zd)); ctx.add({ stage: 3, layer: 'frame', kind: 'bar', mat: 'log', round: true, code: 'ЖР', name: 'Жердь Ø80', sec: [80], g: prism(b, x, cross(Zd, x), [circleLoop(40, 12)], { p: b, n: UP }, dist(ap, b) + 800) });
    const a1 = 2 * Math.PI * (i + 1.5) / n, k = 1.035, top = [0, y + H * 1.0, 0], q = [[R * k * Math.sin(a), y + 60, R * k * Math.cos(a)], [R * k * Math.sin(a1), y + 60, R * k * Math.cos(a1)], lerp([R * k * Math.sin(a1), y + 60, R * k * Math.cos(a1)], top, .93), lerp([R * k * Math.sin(a), y + 60, R * k * Math.cos(a)], top, .93)]; const am = (a + a1) / 2, dr = Math.abs(am - 2 * Math.PI) < Math.PI / n + .01; if (dr) { q[0] = lerp(q[0], q[3], .42); q[1] = lerp(q[1], q[2], .42); } const f = planeFrame(q); ctx.add({ stage: 7, layer: 'cover', kind: 'panel', code: 'ВТ', name: dr ? 'Полотнище над входом' : 'Полотнище тента', mat: 'fabric', tint: p.roofTint, g: plate(f.o, f.X, f.Y, q.map(f.to), 3) }); }
  ctx.env.push({ kind: 'tent', area: Math.PI * R * Math.hypot(R, H) / 1e6 }, { kind: 'floor', area: Math.PI * R * R / 1e6, insul: false, D: 195 }); ctx.item({ name: 'Верёвка джутовая Ø12, вязка вершины', mat: 'screw', qty: 15, unit: 'м', price: 60, stage: 3 }); ctx.warn('Типи: палатка сезонная, снеговая нагрузка не учитывается');
}
