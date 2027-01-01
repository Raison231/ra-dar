// Дом по рисунку: любой контур из клеток с закруглениями, этажи со своим контуром, террасы, перегородки, плоская или скатная крыша.
import { add, sub, mul, dot, cross, norm, beam, plate, clipRect, bbox2, area2, tiles, clipHalf } from '../geom.js';
import { MATS, CLADS, OPENINGS, WALLS, isSlab, isStrip } from '../catalog.js';
import { makeWall, buildWall, T } from '../walls.js';
import { lineLoad } from '../loads.js';
import { floorDeck } from '../house.js';
import { foundation, railing, porch, pileAt } from '../foundation.js';
import { roof, roofPlan, offset, spans } from '../plan.js';
import { buildStair } from '../rooms.js';
import * as O from './outline.js';
import { inner, labels, rest, stairRoom, isHeavy, deckH, PD, flight, clear } from './model.js';

const UP = [0, 1, 0], X = [1, 0, 0], FX = [1, 0, 0], FY = [0, 0, -1];
const flat = (poly, y, t, holes = []) => plate([0, y, 0], FX, FY, poly.map(([x, z]) => [x, -z]), t, holes.map(h => h.map(([x, z]) => [x, -z])));
const bx = r => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]], sec = (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])], okR = (r, k = 50) => r[2] - r[0] > k && r[3] - r[1] > k, A2 = p => Math.abs(area2(p)) / 1e6;

// Стороны прямоугольного контура в виде, который понимает крыша из plan.js
export function sideShape(out) {
  const n = out.length, walls = out.map((a, i) => { const b = out[(i + 1) % n], d = O.dirOf(a, b); return { id: 's' + i + '.', i, d, a: [a[0], a[1]], b: [b[0], b[1]], o: [a[0], a[1]], u0: 0, u1: Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]) }; });
  walls.forEach((q, i) => { const r = walls[(i + n - 1) % n], s = walls[(i + 1) % n]; q.cv0 = q.d === (r.d + 1) % 4; q.cv1 = s.d === (q.d + 1) % 4; }); const b = O.bounds(out);
  return { W: b[2], L: b[3], walls, poly: walls.map(q => q.a), cuts: {} };
}
const pitched = p => p.form === 'hip' || p.form === 'gable';
// Насколько стена короче своей стороны на угле t; z — идёт вдоль z и проходит угол насквозь
const ends = (t, z, D) => Math.abs(t - Math.PI / 2) < .01 ? z ? 0 : D : Math.abs(t + Math.PI / 2) < .01 ? z ? -D : 0 : t > 0 ? D * Math.tan(t / 2) : 0;
// Насколько слой на отступе n0…n1 от наружной грани длиннее стены
const over = (t, z, D, n0, n1, k) => { const inn = n0 < 0; if (Math.abs(t - Math.PI / 2) < .01) return inn ? k - (D + (z ? 0 : n1 - n0)) : k + (z ? n1 : n0); if (Math.abs(t + Math.PI / 2) < .01) return inn ? k + D + (z ? 0 : n1 - n0) : k - (z ? n0 : n1); return inn ? 0 : k + n1 * Math.tan(Math.max(0, t) / 2); };

export function draw(ctx, m) {
  const p = m.p, D = p.D, H = p.H, N = p.lv.length, heavy = isHeavy(p), dh = deckH(p), slab = isSlab(p.found), FS = p.lv.map(l => O.facet(l.out)), F0 = FS[0], A0 = A2(F0.pts); let y = 0;
  const BL = FS.map(F => O.blocks(F)); ctx.lv = []; ctx.dcells = [];
  // ---------- фундамент ----------
  const rc = BL[0].map(q => { const b = bbox2(q.poly), cut = [1, 2, 3].map(k => b.y0 + b.h * k / 4).map(z => { const s = []; q.poly.forEach((a, i) => { const c = q.poly[(i + 1) % q.poly.length]; if ((a[1] > z) !== (c[1] > z)) s.push(a[0] + (c[0] - a[0]) * (z - a[1]) / (c[1] - a[1])); }); return [Math.min(...s), Math.max(...s)]; }); return [Math.max(...cut.map(c => c[0])), b.y0, Math.min(...cut.map(c => c[1])), b.y1]; });
  if (slab || isStrip(p.found)) {
    const g = d => O.grow(F0.pts, d); foundation(ctx, F0.pts, p.found, 0, false, { big: g(300), bigInn: g(50), rib: g(-100), inn: g(-(p.found === 'basement' ? 300 : ctx.fw || 400)), rects: rc });
    if (slab) ctx.item({ name: 'Затирка и гидроизоляция плиты под чистовой пол', mat: 'memb', qty: A0, unit: 'м²', price: 620, stage: 2 });
  } else {
    const n0 = ctx.parts.length; for (const q of BL[0]) foundation(ctx, q.poly, p.found, 0); const pts = [], kill = new Set(); // общие сваи на стыке кусков плана
    ctx.parts.slice(n0).forEach((q, i, l) => { if (!['СВ', 'БС', 'ФТ', 'ГШ'].includes(q.code)) return; const c = [q.g.o[0], q.g.o[2]]; if (pts.some(v => Math.hypot(v[0] - c[0], v[1] - c[1]) < 600)) { kill.add(q); if (l[i + 1]?.kind === 'vis') kill.add(l[i + 1]); if (l[i - 1]?.code === 'ПЯТ') kill.add(l[i - 1]); } else pts.push(c); }); ctx.parts = ctx.parts.filter(q => !kill.has(q)); ctx.found = { ...ctx.found, n: pts.length, pts };
    if (heavy) ctx.warn('Каменные стены на сваях: нужен сплошной ростверк или плита. Выберите плиту или ленту');
  }
  if (!slab) { let t = 0; for (const q of BL[0]) { const b = bbox2(q.poly); t = floorDeck(ctx, q.poly, 0, { insul: p.insul, mid: [b.h / Math.ceil(b.h / 4300)] }); } y = t; }
  const y0 = y; ctx.env.push({ kind: 'floor', area: A0, insul: p.insul, D: slab ? 100 : 195, up: 0 });

  // ---------- этажи ----------
  for (let f = 0; f < N; f++) {
    const F = FS[f], up = FS[f + 1], top = f === N - 1, sh = sideShape(F.out), yT = y + H, pt = top && pitched(p), l = p.lv[f], runs = inner(p, f), last = { };
    ctx.lv.push({ f, y }); if (f) ctx.env.push({ kind: 'floor', area: A2(F.pts), insul: p.insul, D: 195, up: f });
    const In = O.grow(F.out.map(q => [q[0], q[1]]), -(D + 13)), inB = O.rects(In).map(r => ({ r, poly: O.trim(r, F, D + 13) })).filter(q => q.poly.length > 2); // чистый контур комнат
    // лестница наверх
    let st = null; if (!top || (stairRoom(p, f) && p.roofUp)) { const r = stairRoom(p, f); if (r) { const c = clear(p, F, r.r, D, runs); st = flight(c, H + dh); if (st && !st.ok) { const e = [c[2] - c[0], c[3] - c[1]]; ctx.warn(`Лестнице тесно: комната внутри ${(e[0] / 1000).toFixed(1)}×${(e[1] / 1000).toFixed(1)} м, нужно примерно 2,2×4,5 м`); st = null; } } else if (!top) ctx.warn(`На ${f + 1} этаже нет лестницы: поставьте комнату «Лестница», примерно 2,5×5 м`); }
    (ctx.stairs ||= []).push(st);
    const expo = w => { if (top || !up) return [[0, w.L]]; const n = Math.max(1, Math.round(w.L / 125)), out = []; for (let i = 0; i < n; i++) { const u = w.L * (i + .5) / n, q = [w.a[0] + w.U[0] * u + w.U[1] * 60, w.a[1] + w.U[1] * u - w.U[0] * 60]; if (O.inside(up.pts, ...q)) continue; const a = w.L * i / n, b = w.L * (i + 1) / n, r = out[out.length - 1]; r && Math.abs(r[1] - a) < 1 ? r[1] = b : out.push([a, b]); } return out.filter(r => r[1] - r[0] > 200); }; // где над стеной открытый край
    // наружные стены
    const trib = Math.min(6000, Math.min(p.W, p.L) / 2), lost = [];
    for (const w of F.walls) {
      const z = w.d === 0 || w.d === 2, side = 'w' + w.i, id = `f${f}-${side}`, k0 = ends(w.t0, z, D), k1 = ends(w.t1, z, D), a = k0, b = w.L - k1, U = [w.U[0], 0, w.U[1]], pc = paintOf(p, F, f, w), sys = pc.wall || p.wall, clad = pc.clad || p.clad, tint = pc.tint ?? p.tint; if (b - a < 90) continue;
      const pad = o => (o.w || OPENINGS[o.type]?.w || 0) / 2 + (w.d < 0 ? 130 : 200), ops = m.openings.filter(o => o.wall === side && (o.floor || 0) === f).filter(o => { const c = OPENINGS[o.type]; if (c?.fit) { o.u = (a + b) / 2; return b - a > 1900 || (lost.push(c.n), false); } const q = pad(o), lo = Math.max(a, w.t0 < -1 ? 0 : a) + q, hi = Math.min(b, w.t1 < -1 ? w.L : b) - q; if (lo > hi) { lost.push(c?.n || 'Проём'); return false; } o.u = Math.max(lo, Math.min(hi, o.u)); return true; });
      const n0 = ctx.parts.length, W = makeWall({ id, side, floor: f, O: [w.a[0], y, w.a[1]], U, outline: [[a, 0], [b, 0], [b, H], [a, H]], sys, D, step: p.step, stage: f ? 5 : 3, clad: sys === 'glass' ? 'none' : clad, inner: p.inner, insul: p.insul, tint, warn: s => ctx.warn(s), trib, q: lineLoad(p, ctx.Sg ?? 1, trib, N - 1 - f), openings: ops }); buildWall(ctx, W);
      // слои на углах встречаются, фасад закрывает торец перекрытия
      let cl = 0; for (const x of ctx.parts.slice(n0)) { if (!['skin', 'inner', 'clad', 'insul'].includes(x.layer) || !x.g?.loops || Math.abs(dot(x.g.Z, W.N)) < .99) continue; const t = x.g.zb - x.g.za, n = dot(sub(x.g.o, W.O), W.N) + x.g.za * dot(x.g.Z, W.N), lo = Math.min(n, n + t * Math.sign(dot(x.g.Z, W.N))), hi = lo + t; if (lo < 0 && lo > -D + 1 || lo < 0 && x.layer === 'insul') continue; const e0 = over(w.t0, z, D, lo, hi, k0), e1 = over(w.t1, z, D, lo, hi, k1), out = lo >= 0; if (out) cl = Math.max(cl, hi); x.g = { ...x.g, _s: undefined, loops: x.g.loops.map((q, i) => i ? q : q.map(([u, v]) => [Math.abs(u - a) < 1.5 ? u - e0 : Math.abs(u - b) < 1.5 ? u + e1 : u, out && Math.abs(v - H) < 1.5 ? v + dh : out && !f && !slab && v < 1.5 ? v - 200 : v])) }; }
      w.cl = cl || (sys === 'glass' ? 0 : 12); w.sys = sys; w.clad = clad; w.tint = tint; w.W = W;
      if (sys === 'glass') ctx.add({ wall: id, stage: 10, layer: 'clad', kind: 'panel', code: 'ОБ', name: 'Фартук перекрытия над витражом', mat: 'metal', g: plate(W.at(0, 0, 0), U, UP, [[over(w.t0, z, D, 0, 3, k0) * -1 + k0, H], [w.L - k1 + over(w.t1, z, D, 0, 3, k1), H], [w.L - k1 + over(w.t1, z, D, 0, 3, k1), H + dh], [over(w.t0, z, D, 0, 3, k0) * -1 + k0, H + dh]], 3) });
    }
    if (lost.length) ctx.warn(`${f + 1} этаж: ${[...new Set(lost)].slice(0, 3).join(', ')} не помещается в стену. Выберите проём уже или удлините стену`);
    // фигурные стойки между гранями дуги
    F.walls.forEach((w, i) => { const q = F.walls[(i + 1) % F.walls.length], t = w.t1; if (Math.abs(Math.abs(t) - Math.PI / 2) < .01 || t < .02) return; const V = w.b, k = D * Math.tan(t / 2), I = [V[0] + w.U[1] * D - w.U[0] * k, V[1] - w.U[0] * D - w.U[1] * k], poly = [V, [V[0] - w.U[0] * k, V[1] - w.U[1] * k], I, [V[0] + q.U[0] * k, V[1] + q.U[1] * k]]; ctx.add({ stage: f ? 5 : 3, layer: 'frame', wall: `f${f}-w${w.i}`, ...(heavy ? { kind: 'pour', code: 'УГ', name: 'Бетонная стойка на изломе стены', mat: 'conc' } : { kind: 'bar', code: 'УГ', name: 'Фигурная стойка закругления', mat: 'glulam', sec: [Math.round(2 * k), D], shp: 1 }), g: flat(poly, y, H) }); });

    // ---------- перекрытие ----------
    const col = [], beams = [], maxS = heavy ? 6500 : 5200, stg = f ? 6 : 4, hole = st?.hole;
    for (const q of BL[f]) {
      const b = bbox2(q.poly), ax = b.w <= b.h ? 0 : 1, s = ax ? b.h : b.w, n = Math.ceil(s / maxS) - 1, a0 = ax ? b.y0 : b.x0, cuts = []; // балки вдоль короткой стороны
      for (let i = 1; i <= n; i++) { let c = a0 + s * i / (n + 1); const near = runs.find(r => r.ax === ax && Math.abs(r.c - c) < 900 && r.b - r.a > 1500); if (near) c = near.c; cuts.push(c); beams.push({ ax, c, a: ax ? b.x0 : b.y0, b: ax ? b.x1 : b.y1 }); }
      const ho = hole && sec(hole, [b.x0, b.y0, b.x1, b.y1]);
      if (!heavy) floorDeck(ctx, q.poly, yT, { stage: stg, dir: ax ? 'z' : 'x', hole: ho && okR(ho, 100) ? ho : undefined, insul: p.insul !== false, name: 'Балка перекрытия', tag: 'mid', mid: cuts.length ? [s / (n + 1)] : [], cuts });
    }
    if (heavy) { const hp = hole && [bx(hole)], a = A2(F.pts) - (hole ? A2(bx(hole)) : 0); ctx.add({ stage: stg, layer: 'floor', kind: 'pour', code: 'ПП', name: 'Плита перекрытия, железобетон 200 мм', mat: 'conc', g: flat(F.pts, yT, 200, hp || []) }); ctx.item({ name: 'Арматура перекрытия, 2 сетки Ø12 через 200', mat: 'rebar', qty: a * 19, unit: 'кг', stage: stg }); ctx.item({ name: 'Опалубка перекрытия, аренда со стойками', mat: 'ply12', qty: a, unit: 'м²', price: 950, stage: stg }); }
    for (const q of beams) { // прогон под балками на своих стойках; стойки в перегородках, где они есть
      const P = (u, yy) => q.ax ? [u, yy, q.c] : [q.c, yy, u], bh = 300, bw = 145, cut = O.grow(F.pts, -(D + 15)), iv = spans(cut, q.ax, q.c).map(s => [Math.max(s[0], q.a - 10), Math.min(s[1], q.b + 10)]).filter(s => s[1] - s[0] > 600); let segs = iv; if (hole) { const h = q.ax ? hole : [hole[1], hole[0], hole[3], hole[2]]; if (q.c > h[1] - 80 && q.c < h[3] + 80) segs = segs.flatMap(([a, b]) => [[a, Math.min(b, h[0] - 20)], [Math.max(a, h[2] + 20), b]]).filter(s => s[1] - s[0] > 600); }
      q.segs = segs; for (const [a, b] of segs) { const x = runs.filter(r => r.ax !== q.ax && q.c > r.a0 - 10 && q.c < r.b0 + 10 && r.c > a + 300 && r.c < b - 300 && !r.doors.some(d => Math.abs(d.u - q.c) < 620)).map(r => r.c), c = [a + 73, ...x, b - 73].sort((s, t) => s - t), all = []; c.forEach((v, i) => { if (i) { const n = Math.ceil((v - c[i - 1]) / 5000); for (let k = 1; k < n; k++) all.push(c[i - 1] + (v - c[i - 1]) * k / n); } all.push(v); });
        for (const v of all) { col.push(q.ax ? [v, q.c] : [q.c, v]); ctx.add({ stage: f ? 5 : 3, layer: 'frame', kind: 'bar', code: 'КЛ', name: heavy ? 'Колонна стальная 140×140' : 'Колонна', mat: heavy ? 'steel' : 'glulam', sec: [bw, bw], g: beam(P(v, y), P(v, yT - bh), X, bw - 5, bw - 5) }); }
        for (let i = 0; i + 1 < all.length; i++) ctx.add({ stage: f ? 5 : 3, layer: 'frame', kind: 'bar', code: 'ПГ', name: 'Прогон перекрытия', mat: heavy ? 'steel' : 'glulam', sec: [bw, bh], g: beam(P(i ? all[i] : a, yT - bh / 2), P(i + 2 < all.length ? all[i + 1] : b, yT - bh / 2), UP, bw, bh) }); }
    }
    // ---------- перегородки ----------
    const half = PD / 2 + 13, rcut = [O.grow(F.pts, -(D + (p.inner ? 13 : 0)))];
    for (const r of runs) {
      const iv = [r.c - PD / 2 + 1, r.c + PD / 2 - 1].map(c => spans(rcut[0], r.ax, c)), ok = iv[0].flatMap(a => iv[1].map(b => [Math.max(a[0], b[0]), Math.min(a[1], b[1])])).map(s => [Math.max(s[0], r.a0), Math.min(s[1], r.b0)]).filter(s => s[1] - s[0] > 60);
      let segs = ok; const gaps = [...r.stops.map(c => [c - half, c + half]), ...col.filter(c => Math.abs(c[r.ax] - r.c) < 120).map(c => c[1 - r.ax]).map(c => [c - 73, c + 73])];
      for (const g of gaps) segs = segs.flatMap(([a, b]) => g[1] <= a || g[0] >= b ? [[a, b]] : [[a, g[0]], [g[1], b]]).filter(s => s[1] - s[0] > 60);
      const U = r.ax ? [1, 0, 0] : [0, 0, 1], Nn = cross(U, UP), OO = add(r.ax ? [0, y, r.c] : [r.c, y, 0], mul(Nn, PD / 2)), id = `f${f}-${r.side}`, bm = beams.find(b => b.ax === r.ax && Math.abs(b.c - r.c) < 130), h = H - 5 - (bm ? 300 : 0);
      segs.forEach(([a, b], k) => {
        const ops = r.doors.filter(d => d.u > a && d.u < b && b - a > (d.w || OPENINGS[d.t].w) + 260).map(d => ({ type: d.t, u: d.u, wall: r.side, floor: f, ...(d.w ? { w: d.w } : {}) })), ne = ctx.env.length, np = ctx.parts.length, nh = ctx.ops.header.length;
        const w = makeWall({ id: k ? `${id}.${k}` : id, side: r.side, floor: f, O: OO, U, outline: [[a, 0], [b, 0], [b, h], [a, h]], sys: 'frame', D: PD, step: p.step, stage: f ? 5 : 3, clad: 'none', inner: false, insul: false, tint: 0, warn: s => ctx.warn(s), trib: 0, q: .5, openings: ops }); buildWall(ctx, w); ctx.env.length = ne; ctx.ops.header.length = nh;
        ctx.parts.push(...ctx.parts.splice(np).filter(x => x.layer !== 'skin').map(x => x.kind === 'item' && x.code === 'ДВ' ? { ...x, inner: 1 } : x)); const holes = (w.ops || []).map(o => [o.u0, o.v0, o.u1, o.v1]), bs = { wall: w.id };
        for (const n of [0, -PD - 12.5]) for (const s of tiles(w.outline, holes, 1200, 2500)) ctx.add({ ...bs, stage: 11, code: 'ГКЛ', name: 'Обшивка перегородки', mat: 'gyps', kind: 'sheet', layer: 'inner', g: plate(w.at(0, 0, n), U, UP, s, 12.5) });
        for (const s of tiles(w.outline, holes, 1200, 1e5)) ctx.add({ ...bs, stage: 8, code: 'УТ', name: 'Звукоизоляция перегородки', mat: 'wool', kind: 'fill', layer: 'insul', g: plate(w.at(0, 0, -PD + 8), U, UP, s, PD - 16) });
      });
    }
    // ---------- потолок и чистые контуры комнат ----------
    const hl = hole ? [[hole[0], -hole[3], hole[2], -hole[1]]] : []; if (p.inner) for (const q of inB) for (const s of tiles(q.poly.map(([x, z]) => [x, -z]), hl, 2500, 1200)) ctx.add({ stage: 11, layer: 'ceil', kind: 'sheet', code: 'ГКЛ', name: 'Подшивка потолка', mat: 'gyps', g: plate([0, yT - 12.5, 0], FX, FY, s, 12.5) });
    const from = f ? ctx.stairs[f - 1]?.hole : null, M = labels(l), by = new Map(); for (const [k, v] of M) { if (!by.has(v)) by.set(v, new Set()); by.get(v).add(k); }
    for (const [v, S] of by) { const r = v < 0 ? rest(l) : l.rooms[v]; O.strips(S).forEach((s, i) => inB.forEach((b, j) => { const q = clipRect(b.poly, ...s); if (q.length < 3 || A2(q) < .15) return; ctx.dcells.push({ i: `${r.k}.${f}.${i}.${j}`, n: r.n, u: r.u, f, fin: r.fin, y, ...(from ? { hole: from } : {}), poly: q }); })); }
    // ---------- верх этажа: терраса, крыша, зелёная крыша ----------
    const yD = yT + dh, kind = pt ? 'pitch' : l.top || (top ? 'roof' : 'deck');
    if (pt) { // скатная крыша на готовом перекрытии
      const round = F.arcs.length > 0, form = round ? 'hip' : p.form, pp = { ...p, H: 0, form, over: p.over ?? 400, eave: Math.max(300, p.eave ?? 500), rh: p.rh || 195, hh: p.hh || 245, roof: p.roof === 'none' || p.roof === 'membrane' ? 'metal' : p.roof }, R = roofPlan(pp, sh);
      roof(ctx, pp, yD, R); ctx.env.push({ kind: 'roof', area: A2(F.pts), D: 195, insul: p.insul });
      for (const q of sh.walls) if (R.gb.has(q.id)) { const w = F.walls.find(w => w.e === q.i), U = [w.U[0], 0, w.U[1]], L = q.u1, h = L / 2 * R.tan - 60, a = 60 / R.tan + 40; if (h < 300) continue; const n0 = ctx.parts.length, ne = ctx.env.length, W = makeWall({ id: `f${N}-g${q.i}`, side: 'g' + q.i, floor: N, O: [q.a[0], yD, q.a[1]], U, outline: [[a, 0], [L - a, 0], [L / 2 + 40, h], [L / 2 - 40, h]], sys: 'frame', D: 145, step: p.step, stage: 6, clad: w.sys === 'glass' ? 'larchV' : w.clad, inner: false, insul: false, tint: w.tint, warn: () => {}, trib: 0, q: 1, openings: [] }); buildWall(ctx, W); ctx.env.length = ne; ctx.walls.pop(); void n0; }
      if (round && p.form === 'gable') ctx.warn('Над закруглённой стеной крыша сделана вальмовой: фронтон на дуге не ставится');
    } else {
      const S = O.cellsOf(l.out); if (!top) for (const k of O.cellsOf(p.lv[f + 1].out)) { const [i, j] = k.split(',').map(Number); if (O.inside(up.pts, (i + .5) * O.G, (j + .5) * O.G)) S.delete(k); } const R = O.strips(S); let area = 0;
      for (const r of R) { const q = O.trim(r, F); if (q.length < 3) continue; area += A2(q);
        ctx.add({ stage: 7, layer: 'cover', kind: 'panel', code: 'КР', name: 'Мембрана с клиновидным утеплителем', mat: 'membrane', g: flat(q, yD, 12) });
        if (kind === 'green') ctx.add({ stage: 7, layer: 'cover', kind: 'panel', code: 'ЗК', name: 'Зелёная кровля: дренаж, грунт, седум', mat: 'sod', g: flat(O.trim(r, F, 60), yD + 12, 90) });
        if (kind === 'deck') { const b = bbox2(q), v = b.w >= b.h; for (const s of tiles(q.map(([x, z]) => v ? [x, -z] : [-z, -x]), [], 4000, 148, { gap: 4 })) { const g = v ? plate([0, yD + 42, 0], FX, FY, s, 27) : plate([0, yD + 42, 0], FY, mul(FX, -1), s, 27); ctx.add({ stage: 11, layer: 'deck', kind: 'strip', dir: 'h', code: 'ДТ', name: 'Террасная доска', mat: 'larch', g }); } ctx.item({ name: 'Регулируемые опоры и лаги террасы', mat: 'larch', qty: A2(q) * 2.2, unit: 'м', price: 520, stage: 11 }); }
      }
      if (area > .5) { ctx.item({ name: 'Клиновидный утеплитель, разуклонка к воронкам', mat: 'wool', qty: area * .06, unit: 'м³', stage: 7 }); ctx.item({ name: 'Воронка с обогревом и водосток', mat: 'metal', qty: Math.max(2, Math.ceil(area / 60)), unit: 'шт', price: 9200, stage: 7 }); ctx.env.push({ kind: 'roof', area, D: 195, insul: p.insul }); }
      const ph = 300; for (const w of F.walls) for (const [a0, b0] of expo(w)) { // парапет или перила по открытому краю
        const z = w.d === 0 || w.d === 2, e0 = a0 < 1, e1 = b0 > w.L - 1, W = w.W || makeWall({ O: [w.a[0], y, w.a[1]], U: [w.U[0], 0, w.U[1]] }), U = W.U, t = 90, k0 = e0 ? ends(w.t0, z, t) : 0, k1 = e1 ? ends(w.t1, z, t) : 0, v = H + dh, at = (u, n, h) => W.at(u, v + h, n);
        if (kind === 'deck') { const i = 90, c0 = e0 ? Math.abs(w.t0 - Math.PI / 2) < .01 ? i : w.t0 < -1 ? -i : i * Math.tan(Math.max(0, w.t0) / 2) : 0, c1 = e1 ? Math.abs(w.t1 - Math.PI / 2) < .01 ? i : w.t1 < -1 ? -i : i * Math.tan(Math.max(0, w.t1) / 2) : 0; railing(ctx, at(a0 + c0, -i, 69), at(b0 - c1, -i, 69), 1050, p.grail); }
        else ctx.add({ stage: 6, layer: 'rafter', kind: heavy ? 'pour' : 'bar', code: 'ПРП', name: 'Парапет', mat: heavy ? 'conc' : 'glulam', sec: [t, ph], shp: heavy ? undefined : 0, g: beam(at(a0 + k0, -t / 2, ph / 2), at(b0 - k1, -t / 2, ph / 2), UP, t, ph) });
        const hh = kind === 'deck' ? 69 : ph, cl = w.cl || 20, x0 = e0 ? -over(w.t0, z, D, cl - 20, cl, 0) : 0, x1 = e1 ? over(w.t1, z, D, cl - 20, cl, 0) : 0, c = CLADS[w.clad], mat = w.sys === 'glass' || !c?.mat ? 'metal' : c.mat;
        ctx.add({ stage: 10, layer: 'clad', kind: 'panel', code: 'ОБ', name: 'Фасад парапета', mat, tint: w.tint, g: plate(at(0, Math.max(0, cl - 20), 0), U, UP, [[a0 + x0, 0], [b0 + x1, 0], [b0 + x1, hh], [a0 + x0, hh]], 20) });
        if (kind !== 'deck') { const i0 = e0 ? over(w.t0, z, D, cl, cl + 20, 0) : 0, i1 = e1 ? over(w.t1, z, D, cl, cl + 20, 0) : 0; ctx.add({ stage: 7, layer: 'cover', kind: 'panel', code: 'КПР', name: 'Крышка парапета', mat: 'metal', tint: p.roofTint, g: plate(at(0, -t - 25, ph), U, W.N, [[a0 - (e0 ? 0 : 0), 0], [b0, 0], [b0 + i1, t + cl + 45], [a0 - i0, t + cl + 45]], 3) }); }
      }
    }
    if (st) buildStair(ctx, st, y, H + dh, !top && !!stairRoom(p, f + 1)); void last; y = yD;
  }
  terraces(ctx, m, F0, y0); ctx.draw = { y0, FS: FS.map(F => F.pts) }; void MATS; void WALLS; void norm; void clipHalf; void offset;
}
// Отделка отдельной стены: вся сторона или вся дуга
export function paintOf(p, F, f, w) { let r = {}; for (const o of p.paint || []) if (o.f === f) { const q = O.near(F, o.x, o.z); if (q && q.w.e === w.e) r = { ...r, ...o }; } return r; }
// ---------- террасы на земле ----------
function terraces(ctx, m, F0, y0) {
  const p = m.p; if (!p.terr?.length) return; const house = O.cellsOf(F0.out), G = ctx.gnd || (() => -300), h = 145, o = { stage: 11, layer: 'deck', kind: 'bar', mat: 'larch' }, all = new Set(); for (const k of [...house]) { const [i, j] = k.split(',').map(Number); if (!O.inside(F0.pts, (i + .5) * O.G, (j + .5) * O.G)) house.delete(k); }
  let first = true; for (const t of p.terr) {
    const S = O.rectCells(t.r); for (const k of [...S]) if (house.has(k) || all.has(k)) S.delete(k); for (const k of S) all.add(k); if (!S.size) continue; const yt = y0 - 20, R = O.strips(S), low = Math.min(...R.flatMap(r => bx(r).map(q => G(...q)))), low2 = yt - low < 420;
    for (const r of R) { const w = r[2] - r[0], d = r[3] - r[1], v = w >= d, L = v ? w : d, s = v ? d : w, P = (u, n, y) => v ? [r[0] + u, y, r[1] + n] : [r[0] + n, y, r[1] + u], N3 = v ? [0, 0, 1] : [1, 0, 0];
      if (!low2) { const nr = Math.max(2, Math.ceil(s / 2400) + 1), nu = Math.max(2, Math.ceil(L / 2600) + 1); for (let i = 0; i < nr; i++) { const n = 120 + (s - 240) * i / (nr - 1); for (let k = 0; k < nu; k++) { const q = P(100 + (L - 200) * k / (nu - 1), n, 0); pileAt(ctx, q[0], q[2], yt - 27 - h * 2, G(q[0], q[2])); } ctx.add({ ...o, code: 'ТР', name: 'Прогон террасы', sec: [95, h], g: beam(P(0, n, yt - 27 - h * 1.5), P(L, n, yt - 27 - h * 1.5), UP, 95, h) }); } } else ctx.item({ name: 'Щебёночная подушка и опоры под террасу', mat: 'crush', qty: w * d / 1e6 * .15, unit: 'м³', stage: 1 });
      const nl = Math.ceil((L - 50) / 500); for (let i = 0; i <= nl; i++) { const u = 25 + (L - 50) * i / nl; ctx.add({ ...o, code: 'ЛТ', name: 'Лага террасы', sec: [T, h], g: beam(P(u, 5, yt - 27 - h / 2), P(u, s - 5, yt - 27 - h / 2), UP, T, h) }); }
      for (let n = 0; n + 60 <= s; n += 145) { const bw = Math.min(140, s - n), k = Math.ceil(L / 6000); for (let j = 0; j < k; j++) ctx.add({ ...o, code: 'ДТ', name: 'Террасная доска', sec: [27, bw], g: beam(P(L * j / k, n + bw / 2, yt - 13.5), P(L * (j + 1) / k, n + bw / 2, yt - 13.5), N3, 27, bw) }); } }
    // свободные края: по самому длинному ступени, остальные под перила, если высоко
    const K = (i, j) => i + ',' + j, E = []; for (const k of S) { const [i, j] = k.split(',').map(Number), g = O.G; for (const [dx, dz, a, b] of [[-1, 0, [i, j], [i, j + 1]], [0, 1, [i, j + 1], [i + 1, j + 1]], [1, 0, [i + 1, j + 1], [i + 1, j]], [0, -1, [i + 1, j], [i, j]]]) { const q = K(i + dx, j + dz); if (S.has(q) || house.has(q) || all.has(q)) continue; E.push({ a: a.map(v => v * g), b: b.map(v => v * g), n: [dx, dz] }); } }
    for (let go = 1; go;) { go = 0; for (const e of E) { const i = E.findIndex(q => q !== e && q.n[0] === e.n[0] && q.n[1] === e.n[1] && q.a[0] === e.b[0] && q.a[1] === e.b[1]); if (i >= 0) { e.b = E[i].b; E.splice(i, 1); go = 1; break; } } }
    const len = e => Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]), cz = [(t.r[0] + t.r[2]) / 2, (t.r[1] + t.r[3]) / 2]; E.sort((a, b) => len(b) - len(a)); const e = E[0], hh = yt - low; let gap = null; void cz;
    if (e && hh > 90) { const L = len(e), sw = Math.min(hh > 600 ? 1600 : 3000, L - 200), U = [(e.b[0] - e.a[0]) / L, 0, (e.b[1] - e.a[1]) / L], c = [(e.a[0] + e.b[0]) / 2, 0, (e.a[1] + e.b[1]) / 2]; if (sw > 700) { porch(ctx, c, U, [e.n[0], 0, e.n[1]], sw, yt + 20, { land: 0, rail: first }); gap = [L / 2 - sw / 2 - 40, L / 2 + sw / 2 + 40]; } }
    if (t.rail === 1 || t.rail !== 0 && hh > 600) for (const q of E) { const L = len(q), U = [(q.b[0] - q.a[0]) / L, (q.b[1] - q.a[1]) / L], P = u => [q.a[0] + U[0] * u - q.n[0] * 45, yt, q.a[1] + U[1] * u - q.n[1] * 45]; for (const [a, b] of q === e && gap ? [[45, gap[0]], [gap[1], L - 45]] : [[45, L - 45]]) railing(ctx, P(a), P(b), 1000, p.grail); }
    if (t.cov) { // навес: стойки по краю, рамы, ламели или поликарбонат
      const b = O.bounds(R.flatMap(r => [[r[0], r[1]], [r[2], r[3]]])), yh = yt + Math.min(p.H - 250, 2650), v = b[2] - b[0] >= b[3] - b[1], L = v ? b[2] - b[0] : b[3] - b[1], s = v ? b[3] - b[1] : b[2] - b[0], P = (u, n, y) => v ? [b[0] + u, y, b[1] + n] : [b[0] + n, y, b[1] + u], nu = Math.max(2, Math.ceil(L / 3600) + 1), c = { ...o, layer: 'cover', stage: 7 };
      for (const n of [80, s - 80]) { for (let i = 0; i < nu; i++) { const q = P(80 + (L - 160) * i / (nu - 1), n, 0), kx = Math.floor(q[0] / O.G), kz = Math.floor(q[2] / O.G); if (!S.has(K(kx, kz))) continue; ctx.add({ ...c, layer: 'deck', code: 'СТН', name: 'Стойка навеса', mat: 'glulam', sec: [120, 120], g: beam([q[0], yt, q[2]], [q[0], yh - 195, q[2]], X, 120, 120) }); } ctx.add({ ...c, layer: 'deck', code: 'БН', name: 'Балка навеса', mat: 'glulam', sec: [95, 195], g: beam(P(0, n, yh - 97), P(L, n, yh - 97), UP, 95, 195) }); }
      const k = Math.ceil(L / (t.cov === 'perg' ? 350 : 700)); for (let i = 0; i <= k; i++) { const u = 30 + (L - 60) * i / k; ctx.add({ ...c, layer: 'deck', code: 'ЛМ', name: t.cov === 'perg' ? 'Ламель перголы' : 'Стропило навеса', mat: 'larch', sec: [T, 145], g: beam(P(u, 0, yh + 72), P(u, s, yh + 72), UP, T, 145) }); }
      if (t.cov !== 'perg') { const k = Math.ceil(L / 1200); for (let i = 0; i < k; i++) { const q = [P(L * i / k, -60, 0), P(L * (i + 1) / k - 6, -60, 0), P(L * (i + 1) / k - 6, s + 60, 0), P(L * i / k, s + 60, 0)].map(a => [a[0], a[2]]); ctx.add({ ...c, kind: 'panel', code: 'КР', name: t.cov === 'glass' ? 'Стекло навеса, триплекс' : 'Поликарбонат навеса', mat: t.cov === 'glass' ? 'glassr' : 'polyc', sec: undefined, g: flat(area2(q) < 0 ? q.reverse() : q, yh + 146, 16) }); } }
    } first = false; }
}
