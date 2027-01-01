// Стены: одна плоская стена с выпуклым контуром и проёмами → детали выбранной системы.
import { add, mul, dot, cross, norm, beam, plate, prism, clipHalf, clipRect, bbox2, area2, ccw, spanAtX, spanAtY, tiles, rectMinus, circleLoop, logLoop, R2D } from './geom.js';
import { MATS, WALLS, CLADS, OPENINGS } from './catalog.js';
import { EXT } from './layers.js';
import { pickHeader, bearing, baseSys } from './loads.js';

const UP = [0, 1, 0];
export const T = 45; // толщина строганой доски 50

export function makeWall(o) { return { ...o, N: cross(o.U, UP), at: (u, v, n = 0) => add(add(o.O, mul(o.U, u)), add([0, v, 0], mul(cross(o.U, UP), n))) }; }
const dirW = (w, n) => add(mul(w.U, n[0]), [0, n[1], 0]);

// Усадка: на сколько увеличить проём сверху (доля высоты)
export const padOf = (sys, W) => sys !== 'frame' && sys !== 'tent' ? 120 : W <= 1800 ? 125 : W <= 3000 ? 170 : 215; // место под стойки проёма
export const SHRINK = { log: .05, timber: .03, plank: .015, clt: 0, frame: 0 };
export function shapeLoop(shape, w, h) {
  if (shape === 'round') return circleLoop(1, 28).map(([x, y]) => [x * w / 2, y * h / 2]);
  if (shape === 'arch') { const r = w / 2, k = h / 2 - r, o = [[-r, -h / 2], [r, -h / 2]]; for (let i = 0; i <= 14; i++) { const a = Math.PI * i / 14; o.push([r * Math.cos(a), k + r * Math.sin(a)]); } return o; }
  if (shape === 'tri') return [[-w / 2, -h / 2], [w / 2, -h / 2], [0, h / 2]];
  if (shape === 'oct') return Array.from({ length: 8 }, (_, i) => { const a = Math.PI / 8 + i * Math.PI / 4, k = Math.cos(Math.PI / 8); return [w / 2 * Math.cos(a) / k, h / 2 * Math.sin(a) / k]; });
  if (shape === 'trap') return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, -h / 2 + h * .55]];
  if (shape === 'hex') return [[-w / 4, -h / 2], [w / 4, -h / 2], [w / 2, 0], [w / 4, h / 2], [-w / 4, h / 2], [-w / 2, 0]];
  return [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]];
}
export function insetLoop(l, d) { // выпуклый контур внутрь на d
  l = ccw(l); let p = l;
  for (let i = 0; i < l.length; i++) {
    const a = l[i], b = l[(i + 1) % l.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L];
    if (p.length) p = clipHalf(p, n[0], n[1], n[0] * a[0] + n[1] * a[1] - d);
  }
  return p;
}
function edges(outline) {
  const l = ccw(outline), v0 = bbox2(l).y0;
  return l.map((a, i) => {
    const b = l[(i + 1) % l.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L];
    return { a, b, n, L, bottom: Math.abs(a[1] - v0) < 1 && Math.abs(b[1] - v0) < 1, vert: Math.abs(b[0] - a[0]) < 1 };
  }).filter(e => e.L > 1);
}
const edgeAtU = (es, u, top) => es.find(e => !e.vert && (e.n[1] > 0) === top && u >= Math.min(e.a[0], e.b[0]) - .01 && u <= Math.max(e.a[0], e.b[0]) + .01);
const edgeAtV = (es, v, right) => es.find(e => Math.abs(e.a[1] - e.b[1]) > 1 && (e.n[0] > 0) === right && v >= Math.min(e.a[1], e.b[1]) - .01 && v <= Math.max(e.a[1], e.b[1]) + .01);
const planeE = (w, e, off, n = 0) => ({ p: w.at(e.a[0] - e.n[0] * off, e.a[1] - e.n[1] * off, n), n: dirW(w, e.n) });

export function resolveOpenings(w, list, sys) {
  const b = bbox2(w.outline), out = [];
  for (const o of list) {
    const c = OPENINGS[o.type]; if (!c) continue;
    const fr = sys === 'frame' || sys === 'tent', W = o.w || (c.fit ? Math.max(1200, Math.min(b.w - 700, c.full ? 6000 : 1e5)) : c.w), H0 = o.h || (c.fit ? Math.min(c.h, bbox2(w.outline).h - 330) : c.h); let H = H0; const v0 = o.v ?? c.sill, pd = padOf(sys, W), gp = fr ? 122 : 60;
    let u = Math.max(b.x0 + W / 2 + pd, Math.min(b.x1 - W / 2 - pd, o.u));
    // от пола до потолка: верх под перемычкой, у скошенной стены по низкому краю
    if (c.full && !o.h) { const tp = Math.min(...[u - W / 2, u + W / 2].map(x => spanAtX(w.outline, x)?.[1] ?? 0)); let k = 245; if (sys === 'frame') { for (; k < 640; k += 50) { const h = pickHeader(W + 30, w.q ?? 1.2, k - 15 - T * (w.top2 === false ? 1 : 2) - 5, w.D); if (h && h.u <= 1) break; } }
      else if (sys === 'gas' || sys === 'brick') { const f = WALLS[w.sys]?.face, bh = f ? f(w.D)[1] : sys === 'gas' ? 250 : 219; k = Math.ceil((W <= 1270 ? 200 : W <= 2170 ? 250 : W <= 3170 ? 380 : 500) / bh) * bh + 20; } else if (!fr) k = W > 3500 ? 420 : 280;
      H = Math.max(1900, Math.min(3200, Math.floor((tp - v0 - k) / 10) * 10)); }
    const fit = u0 => [u0 - W / 2, u0 + W / 2].every(x => { const s = spanAtX(w.outline, x); return s && s[1] >= v0 + H + 60; });
    if (!fit(u)) { const m = (b.x0 + b.x1) / 2; let ok = false; for (let t = 0; t <= 1; t += .05) if (fit(u + (m - u) * t)) { u += (m - u) * t; ok = true; break; } if (!ok) { w.warn?.(`${c.n} не помещается в стену`); continue; } }
    if (out.some(q => u - W / 2 < q.nu1 + gp && u + W / 2 > q.nu0 - gp && v0 < q.v1 + 60 && v0 + H > q.v0 - 60)) { w.warn?.(`${c.n} пересекается с соседним проёмом`); continue; }
    const cl = sys === 'log' || sys === 'timber' || sys === 'plank' ? 55 : 15;
    out.push({ ...c, m: c.k === 'win' && !c.shape ? Math.max(c.m || 0, Math.ceil(W / 1500) - 1) : c.m, nu0: u - W / 2, nu1: u + W / 2, src: o, oi: o.oi, W, H, u, v: v0, u0: u - W / 2 - cl, u1: u + W / 2 + cl, v0: Math.max(b.y0, v0 - (v0 > 0 ? cl : 0)), v1: v0 + H + cl + Math.round((SHRINK[sys] || 0) * H) });
  }
  return out;
}

export function buildWall(ctx, w) {
  const kind = w.sys, sys = baseSys(kind), D = w.D, ops = w.ops = resolveOpenings(w, w.openings || [], sys);
  const holes = ops.map(o => [o.u0, o.v0, o.u1, o.v1]);
  const base = { wall: w.id, stage: w.stage }, bw = bbox2(w.outline);
  ctx.walls.push({ id: w.id, side: w.side, floor: w.floor, O: w.O, U: w.U, N: w.N, D, sys: kind, u0: bw.x0, u1: bw.x1, h: bw.y1 });
  const A = Math.abs(area2(w.outline)) / 1e6, Ah = ops.reduce((s, o) => s + o.W * o.H, 0) / 1e6;
  ctx.env.push({ kind: 'wall', sys: kind, D, area: A - Ah, insul: w.insul, id: w.id });
  if (sys === 'frame' || sys === 'tent') frame(ctx, w, holes, base);
  else if (sys === 'log' || sys === 'timber' || sys === 'plank') courses(ctx, w, holes, base);
  else if (sys === 'gas' || sys === 'brick') blocks(ctx, w, holes, base);
  else if (sys === 'glass') glassWall(ctx, w, holes, base);
  else panels(ctx, w, holes, base);

  if (kind === 'icf') { ctx.item({ name: 'Бетон B25 в термоблоки, ядро 150 мм', mat: 'conc', qty: (A - Ah) * .15 * 1.03, unit: 'м³', stage: w.stage }); ctx.item({ name: 'Арматура стен в термоблоках, Ø10', mat: 'rebar', qty: (A - Ah) * 9, unit: 'кг', stage: w.stage }); }
  if (kind === 'print3d') { ctx.item({ name: 'Перлит в полость напечатанной стены', mat: 'sandf', qty: (A - Ah) * D / 1000 * .5, unit: 'м³', price: 4200, stage: w.stage }); ctx.item({ name: 'Арматура и связи напечатанной стены', mat: 'rebar', qty: (A - Ah) * 5, unit: 'кг', stage: w.stage }); }
  // Слои
  let out = 0;
  if (sys === 'frame') {
    for (const p of tiles(w.outline, holes, 1250, 2500)) ctx.add({ ...base, stage: w.stage + 1, code: 'ОСП', name: 'Обшивка стены', mat: 'osb', kind: 'sheet', layer: 'skin', g: plate(w.at(0, 0, 0), w.U, UP, p, 12) });
    out = 12;
    if (w.insul) {
      for (const p of tiles(w.outline, holes, 1200, 1e5)) ctx.add({ ...base, stage: w.stage + 1, code: 'УТ', name: 'Утеплитель стены', mat: WALLS[kind].fill || 'wool', kind: 'fill', layer: 'insul', g: plate(w.at(0, 0, -D + 8), w.U, UP, p, D - 16) });
      ctx.item({ name: 'Пароизоляция и ветрозащита стен', mat: 'memb', qty: (A - Ah) * 2.2, unit: 'м²', stage: w.stage + 1 });
    }
    if (w.inner) for (const p of tiles(w.outline, holes, 1200, 2500)) ctx.add({ ...base, stage: 11, code: 'ГКЛ', name: 'Внутренняя обшивка', mat: 'gyps', kind: 'sheet', layer: 'inner', g: plate(w.at(0, 0, -D - 12.5), w.U, UP, p, 12.5) });
  }
  const ex = ctx.P?.ext, EX = ex?.t && EXT[ex.m] && !['glass', 'tent', 'log', 'timber', 'plank'].includes(sys);
  if (EX) { // наружный утеплитель выбранной толщины, слоями до 150 мм
    const k = Math.ceil(ex.t / 150), t = ex.t / k; for (let i = 0; i < k; i++) for (const p of tiles(w.outline, holes, 1200, 1e5)) ctx.add({ ...base, stage: 8, code: 'УТН', name: `Наружное утепление, ${EXT[ex.m].n.toLowerCase()}`, mat: EXT[ex.m].mat, kind: 'fill', layer: 'insul', g: plate(w.at(0, 0, out + t * i), w.U, UP, p, t) });
    ctx.item({ name: 'Фасадные дюбели и длинные саморезы утеплителя', mat: 'screw', qty: (A - Ah) * 6, unit: 'шт', price: 26, stage: 8 }); out += ex.t;
  } else if ((sys === 'mono' || sys === 'clt') && w.insul) { // наружное утепление
    for (const p of tiles(w.outline, holes, 1200, 1e5)) ctx.add({ ...base, stage: 8, code: 'УТ', name: 'Наружное утепление 150 мм', mat: 'wool', kind: 'fill', layer: 'insul', g: plate(w.at(0, 0, 0), w.U, UP, p, 150) });
    out = 150;
  }
  let cl = w.clad || 'none'; if (out > 12 && cl === 'none') cl = 'plaster'; // утеплитель нельзя оставлять открытым
  const c = CLADS[cl];
  if (c.mat && sys !== 'glass' && sys !== 'tent') {
    const vent = c.mat === 'plaster' || c.glue ? 0 : 40, n0 = out + vent;
    if (vent) ctx.item({ name: 'Обрешётка вентзазора 45×45', mat: 'board', qty: (A - Ah) / .6 * .045 * .045, unit: 'м³', stage: 10, m: (A - Ah) / .6 });
    const v = c.dir === 'v', tl = tiles(w.outline, holes, v ? c.w + c.gap : 6000, v ? 6000 : c.w + c.gap, { gap: 0 });
    for (const p0 of tl) {
      const b = bbox2(p0), p = clipRect(p0, b.x0, b.y0, v ? Math.min(b.x1, b.x0 + c.w) : b.x1, v ? b.y1 : Math.min(b.y1, b.y0 + c.w));
      if (!p.length) continue;
      ctx.add({ ...base, stage: 10, code: 'ОБ', name: c.n, mat: c.mat, kind: MATS[c.mat].timber ? 'strip' : 'panel', dir: c.dir, layer: 'clad', tint: w.tint, g: plate(w.at(0, 0, n0), w.U, UP, p, c.t) });
    }
    out = n0 + c.t;
  }
  for (const o of ops) opening(ctx, w, o, out);
}

function vbar(ctx, w, u, v0, v1, ca, cb, P, b = T, D = w.D) { // вертикальная деталь
  if (v1 - v0 < 40) return;
  ctx.add({ kind: 'bar', mat: 'board', layer: 'frame', sec: [b, D], ...P, g: beam(w.at(u, v0, -D / 2), w.at(u, v1, -D / 2), w.N, b, D, ca, cb) });
}
function hbar(ctx, w, a, b, P, t = T, D = w.D, ca, cb) {
  ctx.add({ kind: 'bar', mat: 'board', layer: 'frame', sec: [t, D], ...P, g: beam(w.at(a[0], a[1], -D / 2), w.at(b[0], b[1], -D / 2), w.N, t, D, ca, cb) });
}
function splitBar(ctx, w, a, b, P, t, D, ca, cb, max = 6000) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / max - 1e-6);
  for (let i = 0; i < n; i++) {
    const f = k => [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n];
    hbar(ctx, w, f(i), f(i + 1), P, t, D, i ? null : ca, i === n - 1 ? cb : null);
  }
}
function plates(ctx, w, es, base, nTop) {
  for (let i = 0; i < es.length; i++) {
    const e = es[i]; if (e.vert) continue;
    const prev = es[(i + es.length - 1) % es.length], next = es[(i + 1) % es.length];
    const layers = e.bottom || e.n[1] < 0 ? 1 : nTop;
    for (let k = 0; k < layers; k++) {
      const off = T * (k + .5), a = [e.a[0] - e.n[0] * off, e.a[1] - e.n[1] * off], b = [e.b[0] - e.n[0] * off, e.b[1] - e.n[1] * off];
      const cut = (o, at) => { // стык с соседним ребром: вертикальный край режем вертикально, наклонный — по биссектрисе
        if (o.vert) return { p: w.at(at[0], at[1]), n: w.U };
        if (o.bottom || e.bottom) return { p: w.at(o.a[0], o.a[1]), n: dirW(w, e.bottom ? o.n : o.n) };
        const d = [e.n[0] + o.n[0], e.n[1] + o.n[1]]; return { p: w.at(at[0], at[1]), n: dirW(w, [-d[1], d[0]]) };
      };
      const n = e.bottom ? 'Нижняя обвязка' : 'Верхняя обвязка';
      splitBar(ctx, w, a, b, { ...base, code: 'ОВ', name: n }, T, w.D, cut(prev, e.a), cut(next, e.b));
    }
  }
}
function frame(ctx, w, holes, base) {
  const es = edges(w.outline), b = bbox2(w.outline), tent = baseSys(w.sys) === 'tent', nTop = tent ? 1 : 2;
  plates(ctx, w, es, base, nTop);
  const stud = (u, name = 'Стойка', code = 'СТ', cutBy = holes, by) => {
    const s = spanAtX(w.outline, u); if (!s) return;
    const et = edgeAtU(es, u, true), eb = edgeAtU(es, u, false); if (!et || !eb) return;
    const top = u - T / 2 < Math.min(et.a[0], et.b[0]) || u + T / 2 > Math.max(et.a[0], et.b[0])
      ? { p: w.at(u, Math.min(...[u - T / 2, u + T / 2].map(x => spanAtX(w.outline, x)?.[1] ?? s[1])) - T * nTop / Math.max(.3, et.n[1])), n: UP } : planeE(w, et, T * nTop);
    let segs = [[s[0], s[1], planeE(w, eb, T), top]];
    for (const h of cutBy) if (u + T / 2 > h[0] && u - T / 2 < h[2]) segs = segs.flatMap(q => h[1] >= q[1] || h[3] <= q[0] ? [q] : [[q[0], h[1], q[2], null], [h[3], q[1], null, q[3]]].filter(z => z[1] - z[0] > 60));
    for (const q of segs) vbar(ctx, w, u, q[0], q[1], q[2], q[3], { ...base, by, code: q[2] && q[3] ? code : 'СК', name: q[2] && q[3] ? name : 'Короткая стойка' });
  };
  const used = [];
  const q = w.q ?? 1.2, side = (i, s) => { // сколько стоек войдёт между проёмом и соседом или углом
    const h = holes[i], e = s < 0 ? h[0] : h[2]; let g = (s < 0 ? e - b.x0 : b.x1 - e) - T; holes.forEach((k, j) => { if (j === i || k[1] > h[3] + 300 || k[3] < h[1] - 300) return; const d = s < 0 ? e - k[2] : k[0] - e; if (d > -1) g = Math.min(g, d / 2); }); return Math.max(1, Math.floor((g + 1) / T)); };
  const ext = holes.map(([u0, v0, u1, v1], i) => {
    const wd = u1 - u0, op = w.ops[i], by = op.oi, xs = [u0 - T, (u0 + u1) / 2, u1 + T];
    const room = Math.min(...xs.map(u => spanAtX(w.outline, u)?.[1] ?? 0)) - T * nTop * (nTop > 1 && Math.abs((spanAtX(w.outline, u0)?.[1] ?? 0) - (spanAtX(w.outline, u1)?.[1] ?? 0)) > 5 ? 1.4 : 1) - v1 + .5;
    const pk = pickHeader(wd, q, room, w.D), H = pk?.h || 0, nj0 = bearing(wd, q, w.D), nk0 = wd > 2400 ? 2 : 1; let ej = [1, 1];
    if (!pk || pk.u > 1.02) w.warn?.(`${op.n}: над проёмом ${pk ? 'не хватает высоты для расчётной перемычки' : 'нет места для перемычки'}. Опустите верх проёма или поднимите стену`);
    [-1, 1].forEach((s, k) => {
      const e = s < 0 ? u0 : u1, fit = side(i, s), nj = Math.min(nj0, Math.max(1, fit - 1)), nk = Math.min(nk0, Math.max(0, fit - nj)); ej[k] = nj;
      for (let n = 0; n < nj; n++) { const u = e + s * T * (n + .5); vbar(ctx, w, u, b.y0 + T, v1, null, null, { ...base, by, code: 'СО', name: 'Опорная стойка проёма' }); used.push(u); }
      for (let n = 0; n < nk; n++) { const u = e + s * T * (nj + n + .5); stud(u, 'Стойка проёма', 'СП', holes.filter((_, j) => j !== i), by); used.push(u); }
    });
    if (H) for (let k = 0; k < pk.n; k++) ctx.add({ ...base, by, kind: 'bar', code: 'ПР', name: pk.mat === 'lvl' ? 'Перемычка LVL' : 'Перемычка', mat: pk.mat, layer: 'frame', sec: [T, H], g: beam(w.at(u0 - T * ej[0], v1 + H / 2, -T / 2 - k * (w.D - T) / (pk.n - 1)), w.at(u1 + T * ej[1], v1 + H / 2, -T / 2 - k * (w.D - T) / (pk.n - 1)), UP, T, H) });
    if (v0 > b.y0 + 60) hbar(ctx, w, [u0, v0 - T / 2], [u1, v0 - T / 2], { ...base, by, code: 'ПД', name: 'Подоконная доска' });
    ctx.ops.header.push({ span: wd, H, n: pk?.n || 0, mat: pk?.mat, s: pk?.s, f: pk?.f, R: pk?.R, q, wall: w.id, name: op.n });
    return [u0 - T * ej[0], v0 > b.y0 + 60 ? v0 - T : v0, u1 + T * ej[1], v1 + H];
  });
  const free = u => used.every(x => Math.abs(x - u) >= T - .5);
  const at = [b.x0 + T / 2]; for (let u = b.x0 + w.step; u < b.x1 - T * 1.5; u += w.step) at.push(u); at.push(b.x1 - T / 2);
  for (const u of at) if (free(u) && (spanAtX(w.outline, u)?.[1] ?? 0) - b.y0 > 150) stud(u, 'Стойка', 'СТ', ext);
  ctx.ops.stud.push({ H: b.y1 - b.y0, D: w.D, step: w.step, wall: w.id, trib: w.trib || 0 });
  if (tent) for (const p of tiles(w.outline, holes, 1500, 1e5)) ctx.add({ ...base, stage: 9, code: 'ТН', name: 'Полотнище стены', mat: 'fabric', kind: 'panel', layer: 'skin', tint: w.tint, g: plate(w.at(0, 0, 2), w.U, UP, p, 3) });
}
function glassWall(ctx, w, holes, base) {
  const es = edges(w.outline), b = bbox2(w.outline);
  plates(ctx, w, es, { ...base }, 1);
  const n = Math.max(2, Math.round((b.x1 - b.x0) / 1300)), us = [];
  for (let i = 1; i < n; i++) us.push(b.x0 + (b.x1 - b.x0) * i / n);
  const vs = []; for (let v = b.y0 + 2260; v < b.y1 - 500; v += 2200) vs.push(v);
  let mull = us.filter(u => holes.every(h => u < h[0] - 250 || u > h[2] + 250)).map(u => [u, holes]);
  for (const h of holes) mull.push([h[0] - T / 2, []], [h[2] + T / 2, []]);
  for (const u of us) for (const h of holes) if (u > h[0] - 250 && u < h[2] + 250 && !mull.some(m => m[0] === u)) mull.push([u, [[h[0] - 250, b.y0, h[2] + 250, h[3] + T]]]);
  const cutH = holes.map(h => [h[0], h[1], h[2], h[3]]);
  for (const [u, hs] of mull) {
    const s = spanAtX(w.outline, u), et = edgeAtU(es, u, true), eb = edgeAtU(es, u, false); if (!s || !et || !eb) continue;
    let v0 = s[0], ca = planeE(w, eb, T); for (const h of hs) if (u > h[0] && u < h[2]) { v0 = h[3]; ca = null; }
    const tip = u - T < Math.min(et.a[0], et.b[0]) || u + T > Math.max(et.a[0], et.b[0]);
    const cb = tip ? { p: w.at(u, Math.min(spanAtX(w.outline, u - T / 2)?.[1] ?? 0, spanAtX(w.outline, u + T / 2)?.[1] ?? 0) - T / Math.max(.3, et.n[1])), n: UP } : planeE(w, et, T);
    vbar(ctx, w, u, v0, s[1], ca, cb, { ...base, code: 'СВ', name: 'Стойка витража' });
  }
  const verts = mull.map(m => m[0]).sort((x, y) => x - y);
  const inner = insetLoop(w.outline, T);
  for (const h of holes) hbar(ctx, w, [h[0], h[3] + T / 2], [h[2], h[3] + T / 2], { ...base, code: 'РВ', name: 'Ригель витража' });
  for (const v of vs) {
    const s = spanAtY(inner, v); if (!s) continue; let u = s[0];
    for (const x of [...verts.filter(x => x > s[0] + T && x < s[1] - T), s[1] + T / 2]) {
      const u1 = x - T / 2, m = (u + u1) / 2;
      if (u1 - u > 120 && !holes.some(h => m > h[0] && m < h[2] && v < h[3] + 150)) hbar(ctx, w, [u, v], [u1, v], { ...base, code: 'РВ', name: 'Ригель витража' });
      u = x + T / 2;
    }
  }
  const cu = [b.x0, ...verts, b.x1], cv = [b.y0, ...vs, b.y1];
  for (let i = 0; i + 1 < cu.length; i++) for (let j = 0; j + 1 < cv.length; j++)
    for (const r of rectMinus([cu[i] + T / 2, cv[j] + (j ? T / 2 : 0), cu[i + 1] - T / 2, cv[j + 1] - (j + 2 < cv.length ? T / 2 : 0)], cutH.map(h => [h[0], h[1], h[2], h[3] + T]))) {
      const p = clipRect(inner, ...r); if (!p.length || Math.abs(area2(p)) < 30000) continue;
      ctx.add({ ...base, stage: 9, code: 'СТП', name: 'Стеклопакет витража', mat: 'glass', kind: 'panel', layer: 'open', g: plate(w.at(0, 0, -w.D / 2 - 16), w.U, UP, p, 32) });
    }
  const A = Math.abs(area2(w.outline)) / 1e6; ctx.env[ctx.env.length - 1].kind = 'glass';
  ctx.env[ctx.env.length - 1].area = A - holes.reduce((s, h) => s + (h[2] - h[0]) * (h[3] - h[1]), 0) / 1e6;
}

export const coursePitch = (sys, D) => WALLS[sys]?.pitch ? WALLS[sys].pitch : sys === 'log' ? Math.round(D * .866) : sys === 'plank' ? 135 : D === 140 ? 140 : 185;
function courses(ctx, w, holes, base) {
  const { D } = w, sys = baseSys(w.sys), W0 = WALLS[w.sys], p = coursePitch(w.sys, D), es = edges(w.outline), b = bbox2(w.outline), log = sys === 'log';
  const N = mul(w.N, -1), mat = W0.mat || { log: 'log', timber: 'profT', plank: 'mini' }[sys], code = { log: 'Б', timber: 'БР', plank: 'ДШ' }[sys];
  const half = log && w.phase ? 1 : 0, prof = log ? logLoop(D, p) : [[-D / 2, -p / 2], [D / 2, -p / 2], [D / 2, p / 2], [-D / 2, p / 2]];
  const ext = w.ext || [0, 0], cross = w.cross || [];
  for (let i = 0; ; i++) {
    const c = b.y0 + (half ? i * p : p / 2 + i * p); if (c - p / 2 > b.y1 - 25) break;
    const lo = Math.max(b.y0, c - p / 2), hi = Math.min(b.y1, c + p / 2), vm = Math.min((lo + hi) / 2, b.y1 - 1), sp = spanAtY(w.outline, vm); if (!sp || sp[1] - sp[0] < 350) continue;
    let loop = prof; if (c - p / 2 < b.y0 - 1) loop = clipHalf(loop, 0, -1, c - b.y0); if (c + p / 2 > b.y1 + 1) loop = clipHalf(loop, 0, 1, b.y1 - c);
    if (!loop.length) continue;
    const el = edgeAtV(es, vm, false), er = edgeAtV(es, vm, true);
    const alt = w.alt != null && (i + w.alt) % 2 ? D : 0; // тёплый угол: ряды через один
    const L0 = el && !el.vert ? sp[0] : sp[0] - ext[0] + alt, R0 = er && !er.vert ? sp[1] : sp[1] + ext[1] - alt;
    const pl = w.endPl || [], ca0 = el && !el.vert ? planeE(w, el, 0) : pl[0], cb0 = er && !er.vert ? planeE(w, er, 0) : pl[1];
    let segs = [[L0, R0, ca0, cb0]];
    for (const h of holes) if (Math.min(hi, h[3]) - Math.max(lo, h[1]) > p * .3) segs = segs.flatMap(q => h[0] >= q[1] || h[2] <= q[0] ? [q] : [[q[0], h[0], q[2], null], [h[2], q[1], null, q[3]]].filter(z => z[1] - z[0] > 120));
    for (const q of segs) {
      const L = q[1] - q[0], n = Math.ceil(L / 6000 - 1e-6), cuts = [q[0]];
      for (let k = 1; k < n; k++) cuts.push(q[0] + L * (k + (i % 2 ? .12 : -.12)) / n); cuts.push(q[1]);
      for (let k = 0; k + 1 < cuts.length; k++) {
        const [a, z] = [cuts[k], cuts[k + 1]], op = [];
        for (const x of cross) if (x > a + 10 && x < z - 10) op.push({ t: log ? 'чаша' : 'паз ½', at: Math.round(x - a), d: Math.round(log ? p / 2 : p / 4), w: D });
        if (sys !== 'plank') for (let x = 400 + (i % 2 ? 350 : 0); x < z - a - 250; x += 1500) op.push({ t: 'нагель', at: Math.round(x), d: Math.round(p * 1.5), w: 25 });
        if (cuts.length > 2) op.push({ t: 'стык в замок', at: k ? 0 : Math.round(z - a), d: Math.round(D / 2), w: 50 });
        for (const s of [q[2] && k === 0 ? 0 : 1]) if (s && a > sp[0] + 1 && holes.some(h => Math.abs(h[2] - a) < 1)) op.push({ t: 'паз обсады', at: 0, d: 50, w: 50 });
        if (holes.some(h => Math.abs(h[0] - z) < 1)) op.push({ t: 'паз обсады', at: Math.round(z - a), d: 50, w: 50 });
        ctx.add({ ...base, kind: 'bar', mat, code, name: W0.part ? W0.part : log ? 'Бревно венца' : sys === 'timber' ? 'Брус венца' : 'Доска венца', layer: 'frame', sec: log ? [D] : [D, Math.round(bbox2(loop).h)], round: log, ops: op, row: i,
          g: prism(w.at(a, c, -D / 2), N, UP, [loop], k === 0 ? q[2] || 0 : 0, k + 2 === cuts.length && q[3] ? q[3] : z - a) });
      }
    }
    if (sys !== 'plank') ctx.item({ name: 'Межвенцовый утеплитель (джут)', mat: 'memb', qty: (sp[1] - sp[0]) / 1000 * .2, unit: 'м²', stage: w.stage });
  }
  if (sys !== 'plank') holes.forEach((h, i) => { // целые венцы над проёмом работают как балка
    const n = Math.min(3, Math.floor(((spanAtX(w.outline, (h[0] + h[2]) / 2)?.[1] ?? 0) - h[3]) / p + .1)), L = h[2] - h[0], q = w.q ?? 1.2, B = log ? D * .62 : D, H = p * .92; if (n < 1) return w.warn?.(`${w.ops[i].n}: над проёмом не осталось целого венца. Опустите верх проёма или поднимите стену`);
    const W = n * B * H * H / 6, I = n * B * H ** 3 / 12; ctx.ops.header.push({ span: L, H: Math.round(H), n, b: Math.round(B), s: q * (L / 1000) ** 2 / 8 * 1e6 / W, f: 5 / 384 * (q / 1.25) * L ** 4 / (10000 * I), R: 13, q, wall: w.id, name: w.ops[i].n, log: 1 }); });
}
function blocks(ctx, w, holes, base) {
  const W0 = WALLS[w.sys], gas = w.sys === 'gas', [bl, bh] = W0.face ? W0.face(w.D) : gas ? [600, 250] : [250, 219], mat = W0.mat || (gas ? 'gas' : 'brick'), b = bbox2(w.outline), lint = [];
  holes.forEach((h, i) => { const sp = h[2] - h[0], y = h[3], top = spanAtX(w.outline, (h[0] + h[2]) / 2)?.[1] ?? 0, need = sp <= 1300 ? 200 : sp <= 2200 ? 250 : sp <= 3200 ? 380 : 500, lh = Math.min(Math.ceil(need / bh) * bh, Math.max(0, top - y)); lint.push([h[0] - 250, y, h[2] + 250, y + lh]); ctx.ops.header.push({ span: sp, H: lh, n: 0, wall: w.id });
    if (lh < need - 5 || sp > 5000) w.warn?.(`${w.ops[i].n}: ${sp > 5000 ? 'перемычка длиннее 5 м, нужна рама по расчёту' : 'над проёмом мало места для железобетонной перемычки'}`); if (lh > 60) ctx.item({ name: 'Арматура перемычек, Ø12 и хомуты', mat: 'rebar', qty: (sp + 500) / 1000 * (sp > 2200 ? 7.6 : 5), unit: 'кг', stage: w.stage });
    const p = lh > 60 ? clipRect(w.outline, h[0] - 250, y, h[2] + 250, y + lh) : [];
    if (p.length) ctx.add({ ...base, by: w.ops[i].oi, kind: 'pour', code: 'ПМ', name: 'Перемычка железобетонная', mat: 'conc', layer: 'frame', g: plate(w.at(0, 0, -w.D), w.U, UP, p, w.D) }); });
  for (const p of tiles(w.outline, [...holes, ...lint], bl, bh, { stagger: bl / 2, gap: 3, min: 30 }))
    ctx.add({ ...base, kind: 'block', code: 'БЛ', name: W0.part || (gas ? 'Блок газобетонный' : 'Блок керамический'), mat, layer: 'frame', g: plate(w.at(0, 0, -w.D), w.U, UP, p, w.D), whole: bl * bh * .985 });
  ctx.item({ name: 'Клей для кладки, мешок 25 кг', mat: 'screw', qty: Math.abs(area2(w.outline)) / 1e6 * w.D / 1000 * 1.1, unit: 'мешок', price: 420, stage: w.stage });
}
function panels(ctx, w, holes, base) {
  const S = { clt: [2950, 9000, 'CLT-панель', 'ПН'], sip: [1250, 2800, 'СИП-панель', 'СИ'], mono: [3000, 3300, 'Захватка бетонирования', 'МН'], pir: [1190, 9000, 'Сэндвич-панель', 'ПС'] }[w.sys === 'pir' ? 'pir' : baseSys(w.sys)], sy = baseSys(w.sys), core = w.D - 24;
  for (const p of tiles(w.outline, holes, S[0], S[1], { gap: sy === 'mono' ? 0 : 3 }))
    ctx.add({ ...base, kind: sy === 'mono' ? 'pour' : 'panel', code: S[3], name: S[2], mat: sy === 'mono' ? 'conc' : w.sys, layer: 'frame', g: plate(w.at(0, 0, -w.D), w.U, UP, p, w.D) });
  const A = Math.abs(area2(w.outline)) / 1e6 - holes.reduce((s, h) => s + (h[2] - h[0]) * (h[3] - h[1]), 0) / 1e6;
  if (sy === 'mono') { ctx.item({ name: 'Арматура стен, 90 кг/м³', mat: 'rebar', qty: A * w.D / 1000 * 90, unit: 'кг', stage: w.stage }); ctx.item({ name: 'Опалубка щитовая, аренда', mat: 'screw', qty: A * 2, unit: 'м²', price: 650, stage: w.stage }); }
  holes.forEach((h, i) => { const L = h[2] - h[0], o = w.ops[i], by = o.oi, q = w.q ?? 1.2, top = spanAtX(w.outline, (h[0] + h[2]) / 2)?.[1] ?? 0, room = top - h[3], c = -w.D / 2, B = { ...base, by, kind: 'bar', mat: 'board', layer: 'frame' };
    if (sy === 'sip') { // брус в пазах панели по периметру проёма, сверху расчётная перемычка
      const pk = pickHeader(L, q, room - 40, core); if (!pk || pk.u > 1.02) w.warn?.(`${o.n}: над проёмом мало места для перемычки в панели. Опустите верх проёма`); const H = pk?.h || 0, bot = h[1] > 60, d = Math.round(core), n = L > 2400 ? 2 : 1;
      for (const s of [-1, 1]) for (let k = 0; k < n; k++) { const u = (s < 0 ? h[0] : h[2]) + s * T * (k + .5); ctx.add({ ...B, code: 'ЗБ', name: 'Закладной брус проёма, в паз панели', sec: [T, d], g: beam(w.at(u, bbox2(w.outline).y0 + 2, c), w.at(u, h[3], c), w.N, T, d) }); }
      if (bot) ctx.add({ ...B, code: 'ЗБ', name: 'Закладной брус проёма, в паз панели', sec: [T, d], g: beam(w.at(h[0], h[1] - T / 2, c), w.at(h[2], h[1] - T / 2, c), w.N, T, d) });
      if (H) for (let k = 0; k < pk.n; k++) { const z = -12 - T / 2 - k * (core - T) / (pk.n - 1); ctx.add({ ...B, code: 'ПР', mat: pk.mat, name: pk.mat === 'lvl' ? 'Перемычка LVL' : 'Перемычка', sec: [T, H], g: beam(w.at(h[0] - T * n, h[3] + H / 2, z), w.at(h[2] + T * n, h[3] + H / 2, z), UP, T, H) }); }
      ctx.ops.header.push({ span: L, H, n: pk?.n || 0, mat: pk?.mat, s: pk?.s, f: pk?.f, R: pk?.R, q, wall: w.id, name: o.n });
    } else if (sy === 'clt') { const bb = w.D * .6, W = bb * room * room / 6, I = bb * room ** 3 / 12; if (room < 200) w.warn?.(`${o.n}: над проёмом осталось ${Math.round(room)} мм панели, нужно от 200 мм`); ctx.ops.header.push({ span: L, H: Math.round(room), n: room > 0 ? 1 : 0, b: Math.round(bb), s: q * (L / 1000) ** 2 / 8 * 1e6 / W, f: 5 / 384 * (q / 1.25) * L ** 4 / (10000 * I), R: 13, q, wall: w.id, name: o.n }); }
    else { ctx.ops.header.push({ span: L, H: Math.round(room), n: 0, wall: w.id }); ctx.item({ name: 'Усиление проёмов в монолите, Ø12 по контуру и диагональные стержни', mat: 'rebar', qty: (2 * (L + h[3] - h[1]) / 1000 * 2 + 9.6) * .888 * (L > 2400 ? 1.8 : 1), unit: 'кг', stage: w.stage }); if (room < 250) w.warn?.(`${o.n}: над проёмом меньше 250 мм бетона, перемычку должен рассчитать инженер`); } });
}

export function opening(ctx, w, o, out) {
  const base = { wall: w.id, op: o.src, stage: 9, layer: 'open', vis: true }, sy = baseSys(w.sys);
  const thin = w.D < 100, t = thin ? Math.max(40, w.D) : 70, n0 = thin ? -w.D : sy === 'glass' ? -w.D / 2 - 35 : -Math.min(w.D * .5, 100) - 20;
  const C = w.at(o.u, o.v + o.H / 2, n0), L = shapeLoop(o.shape, o.W, o.H), area = Math.abs(area2(L)) / 1e6;
  if (o.shape) { // доборная рамка закрывает прямоугольный проём вокруг фигурного окна
    const R = [[-o.W / 2 - 60, -(o.H / 2) - (o.v > 0 ? 60 : 0)], [o.W / 2 + 60, -(o.H / 2) - (o.v > 0 ? 60 : 0)], [o.W / 2 + 60, o.H / 2 + 80], [-o.W / 2 - 60, o.H / 2 + 80]];
    const S = insetLoop(L, 8), add1 = (poly, h) => ctx.add({ ...base, vis: false, kind: 'sheet', code: 'НК', name: 'Фигурный наличник', mat: 'ply', g: plate(w.at(o.u, o.v + o.H / 2, out), w.U, UP, poly, 18, h) });
    if (o.W < 1080) add1(R, [S]); else for (const k of [1, -1]) { // большой проём: две половины, чтобы вошли в лист
      const half = clipHalf(S, k, 0, 0).filter(q => Math.abs(q[0]) > .5).sort((a, b) => Math.atan2(a[1], -k * a[0]) - Math.atan2(b[1], -k * b[0])), sy = [Math.min(...S.map(q => q[1])), Math.max(...S.map(q => q[1]))];
      add1([[0, R[0][1]], [0, sy[0]], ...half, [0, sy[1]], [0, R[2][1]], [-k * R[2][0], R[2][1]], [-k * R[1][0], R[1][1]]]); }
  } else if (w.sys !== 'glass' && o.k !== 'hole') {
    const c = 80, bar = (a, b) => ctx.add({ ...base, vis: false, kind: 'bar', code: 'НЛ', name: 'Наличник', mat: 'clad', sec: [20, c], g: beam(w.at(...a, out + 10), w.at(...b, out + 10), w.N, c, 20) });
    const x0 = o.u - o.W / 2, x1 = o.u + o.W / 2, y0 = o.v, y1 = o.v + o.H;
    bar([x0 - c / 2, y0], [x0 - c / 2, y1]); bar([x1 + c / 2, y0], [x1 + c / 2, y1]); bar([x0 - c, y1 + c / 2], [x1 + c, y1 + c / 2]); if (y0 > 60) bar([x0 - c, y0 - c / 2], [x1 + c, y0 - c / 2]);
  }
  if (sy !== 'tent' && sy !== 'glass') finish(ctx, w, o, out, base, n0, t, sy);
  if (o.k === 'hole') return;
  const f = 65, inn = insetLoop(L, f), rel = (x, y) => add(C, add(mul(w.U, x), [0, y, 0]));
  ctx.add({ ...base, kind: 'item', code: o.k === 'win' && !o.door ? 'ОК' : 'ДВ', name: o.n, mat: o.k === 'win' ? 'win' : o.inn ? 'doorin' : 'door', mesh: 'win', qty: area, unit: 'м²', main: true, g: plate(C, w.U, UP, L, t, [inn]) });
  ctx.env.push({ kind: o.k === 'win' ? 'window' : 'door', area, id: w.id });
  if (o.k === 'win') ctx.add({ ...base, kind: 'vis', mat: 'glass', name: o.n, g: plate(add(C, mul(w.N, t / 2 - 12)), w.U, UP, inn, 24) });
  else ctx.add({ ...base, kind: 'vis', mat: o.inn ? 'doorin' : 'door', name: o.n, g: plate(add(C, mul(w.N, t / 2 - 22)), w.U, UP, inn, 44) });
  for (let i = 1; i <= (o.m || 0); i++) { const x = -o.W / 2 + o.W * i / (o.m + 1); ctx.add({ ...base, kind: 'vis', mat: 'win', name: o.n, g: beam(add(rel(x, -o.H / 2 + f), mul(w.N, t / 2)), add(rel(x, o.H / 2 - f), mul(w.N, t / 2)), w.N, 70, t - 6) }); }
  if (o.k === 'door' || o.door) ctx.add({ ...base, kind: 'vis', mat: 'steel', name: 'Ручка', g: beam(add(rel(o.W / 2 - f - 60 - (o.m ? o.W / 2 : 0), Math.min(0, 950 - o.H / 2)), mul(w.N, t + 25)), add(rel(o.W / 2 - f - 60 - (o.m ? o.W / 2 : 0), Math.min(0, 950 - o.H / 2) + 220), mul(w.N, t + 25)), w.N, 24, 24) });
}

// Всё, что появляется вокруг проёма: обсада, откосы, подоконник, отлив, монтажный шов, крепёж
function finish(ctx, w, o, out, base, n0, t, sy) {
  const logs = ['log', 'timber', 'plank'].includes(sy), x0 = o.u - o.W / 2, x1 = o.u + o.W / 2, y0 = o.v, y1 = o.v + o.H, win = o.v > 60, B = { ...base, vis: false, kind: 'bar', mat: 'board' }, per = 2 * (o.W + o.H) / 1000, c0 = 8;
  if (logs) { // обсадная коробка держит торцы венцов и не мешает усадке
    const d = sy === 'plank' ? 95 : [95, 145, 195, 245].findLast(q => q <= w.D) || 95, z = -w.D / 2, b = y0 > 60 ? y0 - c0 : 0, bar = (p, q, name) => ctx.add({ ...B, stage: w.stage + 1, layer: 'frame', code: 'ОБС', name, sec: [T, d], g: beam(w.at(...p, z), w.at(...q, z), w.N, T, d) });
    for (const s of [-1, 1]) bar([o.u + s * (o.W / 2 + c0 + T / 2), b], [o.u + s * (o.W / 2 + c0 + T / 2), y1 + c0], 'Обсада, стойка с пазом'); bar([x0 - c0 - T, y1 + c0 + T / 2], [x1 + c0 + T, y1 + c0 + T / 2], 'Обсада, верх'); if (win) bar([x0 - c0 - T, y0 - c0 - T / 2], [x1 + c0 + T, y0 - c0 - T / 2], 'Обсада, низ');
    ctx.item({ name: 'Скользящий брусок 50×50 в паз обсады', mat: 'board', qty: 2 * o.H / 1000 * .0025, unit: 'м³', m: 2 * o.H / 1000, stage: w.stage + 1 }); ctx.item({ name: 'Джут в усадочный зазор над окнами и дверьми', mat: 'memb', qty: (o.W + 2 * o.H) / 1000 * (w.D / 1000), unit: 'м²', stage: 9 });
  }
  if (o.k === 'hole') return;
  const wood = logs || w.fam === 'wood' || ['frame', 'clt', 'sip'].includes(sy), inner = w.inner && sy === 'frame' ? 12.5 : 0, ni = -w.D - inner, di = n0 - ni, dO = out - (n0 + t), rect = !o.shape, tr = (a, b, z, d, name, code) => { if (d < 14) return; const thin = 18; ctx.add(d <= 295 && wood ? { ...B, code, name, mat: 'clad', sec: [thin, Math.round(d)], g: beam(w.at(...a, z), w.at(...b, z), w.N, thin, d) } : { ...B, kind: 'panel', code, name, mat: 'plaster', g: a[1] === b[1] ? plate(w.at(a[0], a[1] + 5, z - d / 2), w.U, mul(w.N, 1), [[0, 0], [b[0] - a[0], 0], [b[0] - a[0], d], [0, d]], 10) : plate(w.at(a[0] + 5, a[1], z - d / 2), mul(w.N, 1), UP, [[0, 0], [d, 0], [d, b[1] - a[1]], [0, b[1] - a[1]]], 10) }); };
  if (rect && w.D >= 95) {
    const zi = ni + di / 2, zo = out - dO / 2; for (const [z, d, nm, cd] of [[zi, di, 'Откос внутренний', 'ОТВ'], [zo, dO, 'Откос наружный', 'ОТН']]) { tr([x0 + 9, y0 + (win ? 0 : 5)], [x0 + 9, y1], z, d, nm, cd); tr([x1 - 9, y0 + (win ? 0 : 5)], [x1 - 9, y1], z, d, nm, cd); tr([x0 + 18, y1 - 9], [x1 - 18, y1 - 9], z, d, nm, cd); }
    if (win) { const d = Math.round(di + 40), L = Math.round(o.W + 60); ctx.add({ ...B, kind: 'item', code: 'ПОД', name: `Подоконник ${L}×${d}`, mat: 'sillw', qty: L / 1000, unit: 'м', g: plate(w.at(x0 - 30, y0 - 4, ni - 40), w.U, mul(w.N, 1), [[0, 0], [L, 0], [L, d], [0, d]], 28) });
      const e = Math.round(dO + 40), E = Math.round(o.W + 40); if (dO > 5) ctx.add({ ...B, kind: 'item', code: 'ОТЛ', name: `Отлив ${E}×${e}`, mat: 'flash', qty: E / 1000, unit: 'м', g: plate(w.at(x0 - 20, y0 + 2, n0 + t), w.U, mul(w.N, 1), [[0, 0], [E, 0], [E, e], [0, e]], 3) }); }
  }
  ctx.item({ name: 'Монтажный шов: пена, ПСУЛ снаружи, пароизоляция внутри', mat: 'memb', qty: per, unit: 'м', price: 290, stage: 9 });
  ctx.item({ name: 'Анкерные пластины и саморезы рамы', mat: 'screw', qty: Math.ceil(per / .6), unit: 'шт', price: 55, stage: 9 });
  if (!win && !o.inn) ctx.item({ name: 'Гидроизоляция порога', mat: 'memb', qty: o.W / 1000 + .4, unit: 'м', price: 450, stage: 9 });
}
