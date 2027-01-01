// Прямоугольные и многогранные дома: фундамент, полы, стены, стропила, кровля, лестница, терраса.
import { add, sub, mul, dot, cross, norm, len, dist, lerp, beam, plate, prism, clipHalf, clipRect, clip3, bbox2, area2, ccw, spanAtX, spanAtY, tiles, planeFrame, D2R, circleLoop } from './geom.js';
import { MATS, WALLS, ROOFS, CLADS, GROUND, OPENINGS, isSlab } from './catalog.js';
import { EXT } from './layers.js';
import { makeWall, buildWall, T, insetLoop, resolveOpenings } from './walls.js';
import { foundation, pileAt, railing, porch } from './foundation.js';
import { baseSys, isLog, lineLoad } from './loads.js';
import { hasRooms, partitions, flatRoof, flatUp, bearLines, uStair, buildStair, balcony, bay, baysOf, bayHole, bayPoly, arcWall, deckAround, roofDeck, spiral, edging, trimClad, hasBase, baseH, BW, cladAt } from './rooms.js';
import { holesAt, buildLift, buildVoids, buildFire, fireOf, hatchOf, buildHatch, deckTop } from './tall.js';
import { porchOf, portico, balconies, skinOf } from './portico.js';

const UP = [0, 1, 0], X = [1, 0, 0], Z = [0, 0, 1];
// Контур плана [x,z]. Плита на высоте y толщиной t вниз
const FX = [1, 0, 0], FY = [0, 0, -1]; // X×Y = up
export const flat = (poly, y, t, holes) => plate([0, y, 0], FX, FY, poly.map(([x, z]) => [x, -z]), t, (holes || []).map(h => h.map(([x, z]) => [x, -z])));

export const JOIST = 195, PLYW = 22;
export { foundation } from './foundation.js';
// Лаги/балки поверх y; возвращает верх чистового основания. dir 'z' — вдоль Z
export function floorDeck(ctx, poly, y, { stage = 2, h = JOIST, step = 400, dir = 'z', hole, insul = true, sheet = 'osb22', name = 'Лага пола', mid = [], tag = 'floor', cuts = [], holes = [] } = {}) {
  if (tag === 'mid' || tag === 'floor') { h = ctx.jh || h; step = Math.min(step, ctx.jst || step); }
  const b = bbox2(poly), lo = dir === 'z' ? b.x0 : b.y0, hi = dir === 'z' ? b.x1 : b.y1, at = [];
  for (let u = lo + T / 2; u < hi - T; u += step) at.push(u); at.push(hi - T / 2);
  let max = 0; if (holes.length && hole) holes = [hole, ...holes]; const HL = holes.map(q => dir === 'z' ? q : [q[1], q[0], q[3], q[2]]); // отверстия в осях балок
  const P3 = (u, v) => dir === 'z' ? [u, y + h / 2, v] : [v, y + h / 2, u];
  const jo = (u, a, c, nm = name) => { if (c - a < 120) return; const X = [a, ...cuts.filter(q => q > a + 400 && q < c - 400), c]; if (X.length > 2) { for (let i = 0; i + 1 < X.length; i++) { max = Math.max(max, X[i + 1] - X[i]); ctx.add({ stage, layer: 'floor', kind: 'bar', code: 'ЛГ', name: nm, mat: X[i + 1] - X[i] > 6000 || h > 245 ? 'lvl' : 'board', sec: [T, h], tag, g: beam(P3(u, X[i]), P3(u, X[i + 1]), UP, T, h) }); } return; } const n = Math.ceil((c - a) / 6000 - 1e-6); max = Math.max(max, c - a);
    for (let k = 0; k < n; k++) ctx.add({ stage, layer: 'floor', kind: 'bar', code: 'ЛГ', name: nm, mat: h > 245 ? 'lvl' : 'board', sec: [T, h], tag, g: beam(P3(u, a + (c - a) * k / n), P3(u, a + (c - a) * (k + 1) / n), UP, T, h) }); };
  for (const u of at) {
    const sp = [u - T / 2 + 1, u + T / 2 - 1].map(q => dir === 'z' ? spanAtX(poly, q) : spanAtY(poly, q)); if (sp.some(s => !s)) continue;
    const sl = k => T * Math.min(4, Math.hypot(1, (sp[1][k] - sp[0][k]) / (T - 2))), a = Math.max(sp[0][0], sp[1][0]) + sl(0), c = Math.min(sp[0][1], sp[1][1]) - sl(1), H = hole && (dir === 'z' ? [hole[0], hole[1], hole[2], hole[3]] : [hole[1], hole[0], hole[3], hole[2]]);
    if (HL.length) { if (HL.some(q => [q[0] - T / 2, q[2] + T / 2].some(e => Math.abs(u - e) < T + 2 && e > lo + T && e < hi - T))) continue; let S = [[a, c]]; for (const q of HL) if (u > q[0] - T / 2 && u < q[2] + T / 2) S = S.flatMap(([s, e]) => q[3] + T <= s || q[1] - T >= e ? [[s, e]] : [[s, q[1] - T], [q[3] + T, e]]); for (const [s, e] of S) jo(u, s, e); continue; }
    if (H && u > H[0] - T / 2 && u < H[2] + T / 2) { jo(u, a, H[1] - T); jo(u, H[3] + T, c); } else jo(u, a, c);
  }
  const us0 = []; for (const [hi0, q] of HL.entries()) { // усиленные балки по бокам отверстия и обвязка его концов
    for (const e of [q[0] - T / 2, q[2] + T / 2]) { if (e < lo + T || e > hi - T || us0.some(v => Math.abs(v - e) < T)) continue; us0.push(e); const sp = dir === 'z' ? spanAtX(poly, e) : spanAtY(poly, e); if (!sp) continue; let S = [[sp[0] + T, sp[1] - T]]; HL.forEach((w, k) => { if (k !== hi0 && e > w[0] - T && e < w[2] + T) S = S.flatMap(([s, d]) => w[3] + T <= s || w[1] - T >= d ? [[s, d]] : [[s, w[1] - T], [w[3] + T, d]]); }); for (const [s, d] of S) jo(e, s, d, 'Балка у отверстия, усиленная'); }
    for (const e of [q[1] - T / 2, q[3] + T / 2]) { const sp = dir === 'z' ? [b.y0, b.y1] : [b.x0, b.x1]; if (e < sp[0] + 100 || e > sp[1] - 100) continue; const a = Math.max(lo + T, q[0]), c = Math.min(hi - T, q[2]); ctx.add({ stage, layer: 'floor', kind: 'bar', code: 'ОП', name: 'Обвязка отверстия в перекрытии', mat: 'lvl', sec: [T, h], g: beam(P3(a, e), P3(c, e), UP, T, h) }); } }
  const P = ccw(poly), n = P.length; // торцевая обвязка
  P.forEach((a, i) => { const c = P[(i + 1) % n], U = norm([c[0] - a[0], 0, c[1] - a[1]]); if (Math.abs(dir === 'z' ? U[0] : U[2]) < .2) return;
    const N = cross(U, UP), A = add([a[0], y + h / 2, a[1]], mul(N, T / 2)), C = add([c[0], y + h / 2, c[1]], mul(N, T / 2)), L = dist(A, C), k = Math.ceil(L / 6000 - 1e-6), pr = P[(i + n - 1) % n], nx = P[(i + 2) % n];
    const V = (q, r) => norm([r[0] - q[0], 0, r[1] - q[1]]), rect = Math.abs(dot(V(pr, a), U)) < .02;
    for (let j = 0; j < k; j++) ctx.add({ stage, layer: 'floor', kind: 'bar', code: 'ОП', name: 'Обвязка перекрытия', mat: h > 245 ? 'lvl' : 'board', sec: [T, h], g: beam(lerp(A, C, j / k), lerp(A, C, (j + 1) / k), UP, T, h, j || rect ? null : { p: [a[0], 0, a[1]], n: norm(add(V(pr, a), U)) }, j < k - 1 || rect ? null : { p: [c[0], 0, c[1]], n: norm(add(U, V(c, nx))) }) }); });
  if (hole && !HL.length) for (const e of [hole[1] - T / 2, hole[3] + T / 2]) if (dir === 'z' && e > b.y0 + 100 && e < b.y1 - 100) ctx.add({ stage, layer: 'floor', kind: 'bar', code: 'ОП', name: 'Обвязка проёма лестницы', mat: 'lvl', sec: [T, h], g: beam([hole[0] - T, y + h / 2, e], [hole[2] + T, y + h / 2, e], UP, T, h) });
  const hs = HL.length ? holes.map(q => [q[0], -q[3], q[2], -q[1]]) : hole ? [[hole[0], -hole[3], hole[2], -hole[1]]] : [], t = sheet ? MATS[sheet].t : 0;
  if (sheet) for (const p of tiles(poly.map(([x, z]) => [x, -z]), hs, 2500, 1250, { stagger: 1250 })) ctx.add({ stage, layer: 'floor', kind: 'sheet', code: 'НП', name: 'Настил пола', mat: sheet, g: plate([0, y + h, 0], FX, FY, p, t) });
  if (insul) { ctx.add({ stage, layer: 'insul', kind: 'fill', code: 'УТ', name: 'Утеплитель перекрытия', mat: 'wool', g: flat(insetLoop(poly, 60), y + 5, h - 10) }); }
  ctx.ops.joist.push({ span: Math.min(max, mid.length ? Math.max(...mid) : max), h, step, tag, mat: h > 245 || max > 6000 ? 'lvl' : 'board' });
  return y + h + t;
}
// Кровельный пирог на плоскости: poly — 3D-контур низа стропил, h — высота стропил
export function roofSkin(ctx, poly, h, p, { skylights = [], insulPoly, deep, cut = [] } = {}) {
  const f = planeFrame(poly), P2 = poly.map(f.to), A = Math.abs(area2(P2)) / 1e6, R = ROOFS[p.roof], L = 'roof';
  const holes = skylights.map(s => { const b = bbox2(P2), cx = (b.x0 + b.x1) / 2 + (s.u || 0), cy = b.y0 + b.h * (s.v ?? .55); return [cx - s.w / 2, cy - s.h / 2, cx + s.w / 2, cy + s.h / 2]; }); for (const c of cut) { const b = bbox2(c.map(f.to)); holes.push([b.x0, b.y0, b.x1, b.y1]); }
  ctx.env.push({ kind: 'roof', area: (insulPoly ? Math.abs(area2(insulPoly.map(f.to))) / 1e6 : A), D: h, insul: p.insul });
  if (p.insul) { const ip = (insulPoly || poly).map(f.to); if (Math.abs(area2(ip)) > 1e5) for (const iq of holes.length ? tiles(ip, holes.map(q => [q[0] - 30, q[1] - 30, q[2] + 30, q[3] + 30]), 1200, 1e5) : [ip]) ctx.add({ stage: 8, layer: 'insul', kind: 'fill', code: 'УТ', name: 'Утеплитель кровли', mat: 'wool', g: plate(f.from(0, 0, 8), f.X, f.Y, iq, h - 16) }); ctx.item({ name: 'Подкровельная мембрана и пароизоляция', mat: 'memb', qty: A * 2.2, unit: 'м²', stage: 7 }); }
  const rx = p.rx?.t && EXT[p.rx.m] && p.roof !== 'fabric' ? p.rx : null; if (!R.mat) return A;
  let z = h; if (rx) { const k = Math.ceil(rx.t / 150), t = rx.t / k; for (let i = 0; i < k; i++) for (const q of tiles(P2, holes, 1200, 1e5)) ctx.add({ stage: 7, layer: 'insul', kind: 'fill', code: 'УТК', name: `Утеплитель поверх стропил, ${EXT[rx.m].n.toLowerCase()}`, mat: EXT[rx.m].mat, g: plate(f.from(0, 0, h + t * i), f.X, f.Y, q, t) }); ctx.item({ name: 'Саморезы через утеплитель в стропила', mat: 'screw', qty: A * 5, unit: 'шт', price: 42, stage: 7 }); z += rx.t; }
  if (p.roof !== 'fabric') {
    const b = bbox2(P2), solidDeck = p.roof === 'shingle' || p.roof === 'sod' || R.deck, st = R.st || (p.roof === 'shake' ? 200 : 350), w = 95, t = 25;
    if (solidDeck) { for (const q of tiles(P2, holes, 2500, 1250, { stagger: 1250 })) ctx.add({ stage: 7, layer: L, kind: 'sheet', code: 'ОСП', name: 'Сплошной настил кровли', mat: 'osb', g: plate(f.from(0, 0, z), f.X, f.Y, q, 12) }); z += 12; }
    else { for (let y = b.y0; y < b.y1 - 30; y += st) for (const q of tiles(P2, holes, 6000, w, { v0: y }).filter(q => bbox2(q).y0 < y + 1)) { ctx.add({ stage: 7, layer: L, kind: 'strip', dir: 'h', code: 'ОБР', name: 'Обрешётка кровли', mat: 'board', g: plate(f.from(0, 0, z), f.X, f.Y, q, t) }); } z += t; }
  }
  const M = MATS[R.mat], t = M.t || 3, cw = R.cw || p.roof === 'metal' ? R.cw || 520 : p.roof === 'fabric' ? 1500 : 1200;
  for (const q of tiles(P2, holes, cw, 1e5)) ctx.add({ stage: 7, layer: 'cover', kind: 'panel', code: 'КР', name: 'Кровля: ' + R.n.toLowerCase(), mat: R.mat, tint: p.roofTint, g: plate(f.from(0, 0, z), f.X, f.Y, p.roof === 'metal' || R.cw ? insetX(q, 4) : q, t) });
  if (p.roof === 'metal') for (let x = bbox2(P2).x0 + 520; x < bbox2(P2).x1 - 50; x += 520) { const s = spanAtX(P2, x); if (s && s[1] - s[0] > 100) ctx.add({ stage: 7, layer: 'cover', kind: 'vis', mat: R.mat, tint: p.roofTint, name: 'Фальц', g: beam(f.from(x, s[0] + 5, z + 15), f.from(x, s[1] - 5, z + 15), f.n, 8, 30) }); }
  for (const [i, s] of skylights.entries()) { const [x0, y0, x1, y1] = holes[i];
    ctx.item({ name: 'Оклад и монтажный набор мансардного окна', mat: 'flash', qty: 1, unit: 'шт', price: 9800, stage: 7 }); ctx.item({ name: 'Откосы мансардного окна, влагостойкий щит', mat: 'ply12', qty: 2 * (s.w + s.h) / 1e6 * (h + 60), unit: 'м²', price: 1400, stage: 11 });
    ctx.add({ stage: 9, layer: 'open', op: s.src, by: s.by, kind: 'item', mat: 'win', code: 'ОК', name: `Мансардное окно ${s.w}×${s.h}`, qty: s.w * s.h / 1e6, unit: 'м²', main: true, g: plate(f.from(0, 0, z - 20), f.X, f.Y, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], 70, [[[x0 + 60, y0 + 60], [x1 - 60, y0 + 60], [x1 - 60, y1 - 60], [x0 + 60, y1 - 60]]]) });
    ctx.add({ stage: 9, layer: 'open', op: s.src, by: s.by, kind: 'vis', mat: 'glass', name: 'Мансардное окно', g: plate(f.from(0, 0, z + 20), f.X, f.Y, [[x0 + 60, y0 + 60], [x1 - 60, y0 + 60], [x1 - 60, y1 - 60], [x0 + 60, y1 - 60]], 20) }); }
  return A;
}
const insetX = (q, g) => { const b = bbox2(q); return clipRect(q, b.x0, b.y0, b.x1 - g, b.y1); };

// Профиль крыши (низ стропил) в осях x,y. H — высота боковой стены, D — толщина стены
export function roofProfile(p, H, D) {
  const W = p.W, t = Math.tan(p.pitch * D2R), h = p.rh || 195, s = Math.min(D, h / (3 * Math.sin(p.pitch * D2R)));
  switch (p.form) {
    case 'gable': return { pts: [[0, H - s * t], [W / 2, H - s * t + W / 2 * t], [W, H - s * t]], s, side: [H, H] };
    case 'asym': { const xr = W * .33, y0 = H - s * t, yr = y0 + xr * t, t2 = (yr - y0) / (W - xr); return { pts: [[0, y0], [xr, yr], [W, H - s * t2]], s, side: [H, H] }; }
    case 'gambrel': { const x1 = W * .17, t1 = Math.tan(62 * D2R), y0 = H - s * t1 * .6, y1 = y0 + x1 * t1, t2 = Math.tan(28 * D2R); return { pts: [[0, y0], [x1, y1], [W / 2, y1 + (W / 2 - x1) * t2], [W - x1, y1], [W, y0]], s: s * .6, side: [H, H] }; }
    case 'shed': case 'flat': { const a = p.form === 'flat' ? 2 : Math.min(p.pitch, 25), k = Math.tan(a * D2R), S = Math.min(D, h / (3 * Math.sin(a * D2R))); return { pts: [[0, H - S * k], [W, H - S * k + W * k]], s: S, side: [H, H - S * k + W * k], shed: k }; }
    case 'halfhip': { const a = W * .25; return { pts: [[0, H - s * t], [a, H - s * t + a * t], [W - a, H - s * t + a * t], [W, H - s * t]], s, side: [H, H], hip: 1, half: a }; }
    case 'trap': { const x1 = W * .27; return { pts: [[0, H - s * t], [x1, H - s * t + x1 * t], [W - x1, H - s * t + x1 * t], [W, H - s * t]], s, side: [H, H] }; }
    case 'segment': case 'ogive': { const L = [], n = p.form === 'segment' ? 8 : 5, up = p.form === 'segment' ? W * .3 : W * .62; for (let i = 0; i <= n; i++) { const u = i / n; L.push(p.form === 'segment' ? [W * u, up * 4 * u * (1 - u)] : [W / 2 * u, up * (1 - (1 - u) ** 1.7)]); } if (p.form === 'ogive') L.push(...L.slice(0, -1).reverse().map(([x, y]) => [W - x, y])); const k = L[1][1] / L[1][0], S = Math.min(D, h / (3 * Math.sin(Math.atan(k)))); return { pts: L.map(([x, y]) => [x, y + H - S * k]), s: S, side: [H, H], curve: 1 }; }
    case 'butterfly': { const k = Math.tan(Math.min(p.pitch, 15) * D2R), dy = W / 2 * k; return { pts: [[0, H + dy], [W / 2, H], [W, H + dy]], s: D, side: [H + dy, H + dy], fly: k }; }
    case 'aframe': return { pts: [[0, 0], [W / 2, W / 2 * t], [W, 0]], s: 0, ground: 1 };
    case 'hex': { const e = W * .22, h1 = p.H * .55; return { pts: [[e, 0], [0, h1], [e, 2 * h1], [W - e, 2 * h1], [W, h1], [W - e, 0]], s: 0, ground: 1 }; }
    case 'trapez': { const x = W * .24, h1 = p.H + 350; return { pts: [[0, 0], [x, h1], [W - x, h1], [W, 0]], s: 0, ground: 1 }; }
    case 'penta': { const e = W * .1, h1 = p.H * .95; return { pts: [[e, 0], [0, h1], [W / 2, h1 + W * .36], [W, h1], [W - e, 0]], s: 0, ground: 1, foot: .1 }; }
    case 'capsule': { const n = 12, r = W / 2; return { pts: Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n), c = Math.cos(a), q = Math.sin(a), k = 2 / 3.2; return [r + r * Math.sign(c) * Math.abs(c) ** k, (p.H + 250) * q ** k]; }), s: 0, ground: 1 }; }
    case 'arch': { const n = 10, r = W / 2; return { pts: Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n); return [r + r * Math.cos(a), r * 1.08 * Math.sin(a)]; }), s: 0, ground: 1 }; }
    case 'gothic': { const n = 5, R = W * .95, L = []; const c = R; const a1 = Math.acos((c - W / 2) / R); for (let i = 0; i <= n; i++) { const a = a1 * i / n; L.push([c - R * Math.cos(a), R * Math.sin(a) * 1.05]); } return { pts: [...L, ...L.slice(0, -1).reverse().map(([x, y]) => [W - x, y])], s: 0, ground: 1 }; }
  }
  return { pts: [], side: [H, H], s, hip: 1 };
}
// какой отрезок ската самый длинный: на него ставим мансардные окна
const segsWide = (U, sd, W, e, g) => { let k = -1, m = 0; for (let i = 0; i + 1 < U.length; i++) { const c = (U[i][0] + U[i + 1][0]) / 2; if ((c < W / 2 ? 'left' : 'right') !== sd) continue; const l = Math.hypot(U[i + 1][0] - U[i][0], U[i + 1][1] - U[i][1]); if (l > m + 1) { m = l; k = i; } } return k; };
const offsetUp = (pts, h) => pts.map((p, i) => { // верхняя кромка стропил
  const N = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
  const n1 = i ? N(pts[i - 1], p) : null, n2 = i < pts.length - 1 ? N(p, pts[i + 1]) : null;
  if (!n1 || !n2) { const n = n1 || n2; return [p[0] + n[0] * h, p[1] + n[1] * h]; }
  const m = [n1[0] + n2[0], n1[1] + n2[1]], k = 2 * h / (m[0] * m[0] + m[1] * m[1]); return [p[0] + m[0] * k, p[1] + m[1] * k];
});

// Несущая стена первого этажа, под которой в подвале нет стены: стальная балка на колоннах
function underBeams(ctx, p, L, yB) { for (const z of L) { const n = Math.ceil((p.W - 2 * BW) / 4500), a = BW, c = p.W - BW; for (let i = 0; i < n; i++) ctx.add({ stage: 1, layer: 'frame', kind: 'bar', code: 'БСТ', name: 'Стальная балка под несущую стену, двутавр 20Ш1', mat: 'steel', sec: [150, 196], g: beam([a + (c - a) * i / n, -98, z], [a + (c - a) * (i + 1) / n, -98, z], UP, 20, 196) }); for (let i = 1; i < n; i++) { const x = a + (c - a) * i / n; ctx.add({ stage: 1, layer: 'frame', kind: 'pour', code: 'КЛЖ', name: 'Колонна подвала, железобетон 250×250', mat: 'conc', g: beam([x, yB, z], [x, -196, z], X, 250, 250) }); } } }
export function house(ctx, m) {
  ctx.alt = m.openings.some(o => o.wall !== 'front' && !o.wall.startsWith('wP') && !(o.floor > 0) && (OPENINGS[o.type]?.k === 'door' || OPENINGS[o.type]?.door)); // есть вход не с террасы
  const p = m.p, W = p.W, L = p.L, sysOf = id => p.sys?.[id] || p.wall, D = p.D, poly = [[0, 0], [W, 0], [W, L], [0, L]];
  const heavy = WALLS[p.wall].fam === 'stone', ground = GROUND.includes(p.form), rh = p.raf || (ground ? (p.form === 'aframe' ? 195 : 170) : 195); p.rh = rh;
  let fpoly = poly;
  const ft = { hex: .22, penta: .1 }[p.form]; if (ft) fpoly = [[W * ft, 0], [W * (1 - ft), 0], [W * (1 - ft), L], [W * ft, L]];
  // большой пролёт перекрытия: прогоны на колоннах
  const RM = hasRooms(m) && !ground, flatZ = RM && p.form === 'flat'; const flo = ground || RM ? 1 : p.floors || 1, sp = Math.min(W, L), long = Math.max(W, L), ng = flo > 1 && sp - 2 * D > 4700 ? Math.ceil((sp - 2 * D) / 4500) - 1 : 0, gl = Array.from({ length: ng }, (_, i) => sp * (i + 1) / (ng + 1)), nc = Math.max(2, Math.ceil((long - 2 * D) / 3600)), cx = Array.from({ length: nc - 1 }, (_, i) => D + (long - 2 * D) * (i + 1) / nc), posts = gl.flatMap(a => cx.map(b => W < L ? [a, b] : [b, a]));
  if (RM) { const q = [0, ...new Set([].concat(...Array.from({ length: p.floors || 1 }, (_, f) => bearLines(p, f)))), L].sort((a, b) => a - b); ctx.mids = q.slice(1).flatMap((v, i) => { const s = v - q[i], n = Math.ceil(s / 4300); return Array.from({ length: n }, (_, k) => q[i] + s * (k + 1) / n); }).filter(v => v < L - 1); }
  const BS = RM && hasBase(p), yB = -baseH(p); if (BS) { ctx.base = 1; const b = bearLines(p, -1), up = bearLines(p, 0).filter(z => !b.some(v => Math.abs(v - z) < 150)); ctx.mids = [...b, ...up].sort((a, c) => a - c); underBeams(ctx, p, up, yB); }
  ctx.extra = posts; foundation(ctx, fpoly, p.found, 0, heavy);
  if (RM) for (const b of baysOf(p)) { const fd = ctx.found, mk = ctx.mids; ctx.mids = []; if (isSlab(p.found)) { const q = bayPoly(p, b, 60, 0); foundation(ctx, bayPoly(p, b), p.found, 0, heavy, { convex: 1, big: q, bigInn: insetLoop(q, 250) }); ctx.found = { ...fd, A: fd.A + ctx.found.A }; } else { ctx.found = null; const n0 = ctx.parts.length; ctx.extra = []; foundation(ctx, bayPoly(p, b), p.found, 0, heavy); void n0; ctx.found = { ...fd, n: (fd.n || 0) + (ctx.found.n || 0), A: (fd.A || 0) + (ctx.found.A || 0) || undefined }; floorDeck(ctx, bayPoly(p, b), 0, { insul: p.insul, dir: ['front', 'back'].includes(b.side) ? 'z' : 'x' }); } ctx.mids = mk; }
  let y = 0;
  const thin = Math.min(W, 4300);
  if (isSlab(p.found)) { ctx.item({ name: 'Затирка и гидроизоляция плиты под чистовой пол', mat: 'memb', qty: W * L / 1e6, unit: 'м²', price: 620, stage: 2 }); }
  const usB = BS ? uStair(p, -1, -yB + (ctx.jh || JOIST) + PLYW) : null; if (BS && !usB) ctx.warn('В подвале нет комнаты «Лестница»: спуска из дома нет, добавьте её над или под лестницей первого этажа');
  if (!isSlab(p.found)) y = floorDeck(ctx, fpoly, 0, { insul: p.insul, ...(BS ? { cuts: ctx.mids, hole: usB?.hole } : {}), holes: holesAt(m, 0), mid: ctx.mids ? [Math.max(...[...ctx.mids, L].map((v, i) => v - (i ? ctx.mids[i - 1] : 0)))] : [L / Math.ceil(L / 4300)] });
  ctx.env.push({ kind: 'floor', area: W * L / 1e6, insul: p.insul, D: isSlab(p.found) ? 100 : 195 });
  ctx.lv = [{ f: 0, y, poly: fpoly, ...(usB ? { hole: usB.hole } : {}), holes: holesAt(m, 0) }]; const y0 = y, FH = JOIST + PLYW, prof = roofProfile(p, p.H, D), upZ = flatUp(p);
  const floors = ground ? 1 : p.floors, us = RM && floors > 1 ? uStair(p, 0, p.H + (ctx.jh || JOIST) + PLYW) : null, stairs = p.stair && floors > 1 && !RM, warn = s => ctx.warn(s);
  const US = [us]; if (RM) for (let f = 1; f < floors - 1; f++) US.push(uStair(p, f, p.H + (ctx.jh || JOIST) + PLYW)); let yPrev = 0; if (RM) for (let f = 0; f < floors - 1; f++) if (!US[f] && !p.bays?.some(b => b.stair && !f)) ctx.warn(`С ${f + 1} этажа нет лестницы наверх: назначьте одну из комнат этажа лестницей`);
  const hole = us ? us.hole : stairs ? [W - D - 1050, L - D - 4100, W - D - 50, L - D - 300] : null;
  const ext = baseSys(p.wall) === 'log' ? 250 : baseSys(p.wall) === 'plank' ? 120 : 0, crs = isLog(p.wall);
  const gsys = id => { const s = sysOf(id); return s; };
  const girders = (yt, f) => { const tr = sp / (ng + 1), s0 = (long - 2 * D) / nc, q = (.6 * 1.2 + 1.5 * 1.3) * tr / 1000, h = [240, 280, 320, 360, 400, 440].find(h => q * (s0 / 1000) ** 2 / 8 * 1e6 / (140 * h * h / 6) < 11 && 5 / 384 * q * .8 * s0 ** 4 / (11000 * 140 * h ** 3 / 12) < s0 / 280) || 440, Q = (a, b, y) => W < L ? [a, y, b] : [b, y, a], o = { stage: 4, layer: 'frame', kind: 'bar', mat: 'glulam' };
    for (const a of gl) { const X2 = [D - 40, ...cx, long - D + 40]; for (let i = 0; i + 1 < X2.length; i++) ctx.add({ ...o, code: 'ПРГ', name: 'Прогон перекрытия', sec: [140, h], g: beam(Q(a, X2[i], yt - h / 2), Q(a, X2[i + 1], yt - h / 2), UP, 140, h) }); for (const b of cx) ctx.add({ ...o, stage: f ? 5 : 3, code: 'КЛН', name: 'Колонна', sec: [140, 140], g: beam(Q(a, b, yt - h - p.H + (ctx.jh || JOIST) * 0), Q(a, b, yt - h), Z, 140, 140, { p: [0, f ? yt - p.H : y0, 0], n: UP }) }); }
    ctx.ops.joist.push({ span: s0, h, b: 140, step: tr, tag: 'gird' }); ctx.item({ name: 'Бобышки под колонны в толще пола и стальные башмаки', mat: 'steel', qty: posts.length, unit: 'компл.', price: 1900, stage: 3 }); };
  const wallQ = (id, ab) => { const l = bearLines(p, 0), z = id === 'front' ? L - (l[l.length - 1] ?? 0) : id === 'back' ? l[0] ?? L : 600, fr = id === 'front' || id === 'back', roof = flatZ ? fr ? z / 2 + p.over : 300 : fr ? 300 : W / 2 + p.eave; return lineLoad(p, ctx.Sg ?? 1, roof, 0) + ab * (2.67 * (fr ? z / 2 : 300) / 1000 + 1.4); };
  if (BS) { const t = skinOf(p), h = y0, E4 = [[[0, 0, L], X, W], [[W, 0, 0], [-1, 0, 0], W], [[0, 0, 0], Z, L], [[W, 0, L], [0, 0, -1], L]]; for (const [O, U, l] of E4) { const N = cross(U, UP), e = t, pt = n => add(add(O, [0, -40, 0]), mul(N, n)), o = [[-e, 0], [l + e, 0], [l + e, h + 40], [-e, h + 40]]; ctx.add({ stage: 8, layer: 'insul', kind: 'fill', code: 'УТП', name: 'Утепление торца перекрытия над подвалом', mat: 'xps', g: plate(pt(0), U, UP, [[0, 0], [l, 0], [l, h + 40], [0, h + 40]], t - 20) }); ctx.add({ stage: 10, layer: 'clad', kind: 'panel', code: 'ПЦК', name: 'Отделка торца перекрытия', mat: CLADS[cladAt(p, 'front', 0)]?.mat || 'plaster', g: plate(pt(t - 18), U, UP, o, 15) }); } ctx.lv.push({ f: -1, y: yB, poly: fpoly }); partitions(ctx, m, -1, yB, false); if (usB) buildStair(ctx, usB, yB, y0 - yB, !!us); ctx.found.bA = (W - 2 * BW) * (L - 2 * BW) / 1e6; }
  const PO = porchOf(p);
  for (let f = 0; f < floors; f++) {
    const top = f === floors - 1, stage = f ? 5 : 3, H = p.H, side = top && !ground ? prof.side : [H, H];
    const mk = (id, O, U, outline, full, extra = {}) => {
      const sys = gsys(id), c = isLog(sys), gl = !c && crs;
      buildWall(ctx, makeWall({ id: `f${f}-${id}`, side: id, floor: f, O, U, outline, sys, D: sys === 'glass' ? Math.min(D, 195) < 95 ? 95 : Math.min(D, 195) : D, step: p.step, stage, clad: c && p.clad === 'none' ? 'none' : cladAt(p, id, f), inner: p.inner && !c, insul: p.insul, tint: p.tint, warn, q: RM ? wallQ(id, floors - 1 - f) : lineLoad(p, ctx.Sg ?? 1, (['left', 'right'].includes(id) ? W / 2 : prof.hip ? W / 4 : 300) + p.eave * (['left', 'right'].includes(id) ? 1 : 0), ['left', 'right'].includes(id) || prof.hip ? floors - 1 - f : 0),
        openings: [...(RM ? bayHole(p, id, f) : []), ...m.openings.filter(o => o.wall === id && (o.floor || 0) === f)], ...(c ? { ext: baseSys(sys) === 'timber' ? [0, 0] : [ext, ext], cross: [D / 2, full - D / 2] } : {}), ...extra }));
    };
    if (!ground) {
      const c = crs, gz = c ? 0 : D;
      const sideWall = (id, O, U, h) => { const cc = isLog(gsys(id)); mk(id, O, U, [[0, 0], [L, 0], [L, h], [0, h]], L, { trib: W / 2, ...(cc ? { alt: baseSys(p.wall) === 'timber' ? 0 : null } : crs ? {} : {}) }); };
      if (flatZ && top) { mk('left', [0, y, 0], Z, [[0, 0], [L, 0], [L, upZ(L)], [0, upZ(0)]], L); mk('right', [W, y, L], [0, 0, -1], [[0, 0], [L, 0], [L, upZ(0)], [0, upZ(L)]], L); } else { sideWall('left', [0, y, 0], Z, flatZ ? H : side[0]); sideWall('right', [W, y, L], [0, 0, -1], flatZ ? H : side[1]); }
      const gable = (id, O, U, flip) => {
        const cc = isLog(gsys(id)), ins = cc ? 0 : D, E = { phase: 1, alt: baseSys(p.wall) === 'timber' ? 1 : null };
        let outs;
        if (flatZ && top) { const h = id === 'front' ? upZ(L) : H; outs = [[[0, 0], [W, 0], [W, h], [0, h]]]; }
        else if (!top || prof.hip && !prof.half) outs = [[[0, 0], [W, 0], [W, H], [0, H]]];
        else if (prof.fly) { const q = prof.pts; outs = [[[0, 0], [W / 2, 0], [W / 2, q[1][1]], [0, q[0][1]]], [[W / 2, 0], [W, 0], [W, q[2][1]], [W / 2, q[1][1]]]]; }
        else { let q = prof.pts.map(a => [...a]); if (flip) q = q.map(([x, h]) => [W - x, h]).reverse(); // спереди u=x, сзади u=W-x
          outs = [[[0, 0], [W, 0], ...q.reverse()]]; }
        outs.forEach((o, i) => { const poly = clipRect(ccw(o), ins, 0, W - ins, 1e5); mk(id, O, U, poly, W, { ...E, id: `f${f}-${id}${i || ''}`, openings: [...(RM ? bayHole(p, id, f) : []), ...m.openings.filter(q => q.wall === id && (q.floor || 0) === f && (outs.length < 2 || (q.u < W / 2) === !i))] }); });
      };
      gable('front', [0, y, L], X, false); gable('back', [W, y, 0], [-1, 0, 0], true);
    } else {
      const inn = [...insetProfile(prof.pts, 0)], o = [...inn].reverse(), bl = o[o.length - 1], br = o[0];
      const outl = ccw([...o]);
      mk('front', [0, y, L], X, outl, W); mk('back', [W, y, 0], [-1, 0, 0], outl.map(([x, h]) => [W - x, h]).reverse(), W);
    }
    if (RM) { if (p.bays?.length) trimClad(ctx, m, f, 0); partitions(ctx, m, f, y, top); (p.arcs || []).forEach((a, i) => (a.f || 0) === f && arcWall(ctx, m, a, i, y, top && flatZ ? upZ(Math.max(0, a.cz - a.r - 50)) - 15 : H - 5)); for (const b of baysOf(p)) if (f < b.floors) { bay(ctx, m, b, f, y, H, { floorDeck, fh: (ctx.jh || JOIST) + PLYW }); if (b.stair && !f && b.floors > 1) spiral(ctx, p, b, y, H + (ctx.jh || JOIST) + PLYW); } } if (RM && US[f] && f < floors - 1) buildStair(ctx, US[f], y, H + (ctx.jh || JOIST) + PLYW, +(!!US[f + 1] || f === floors - 2 && !!(p.roofdeck?.up && hatchOf(m, 0))), f ? yPrev + (y - yPrev) / 2 : usB ? yB : y);
    if (f < floors - 1) { yPrev = y; y += H; const hf = RM ? US[f]?.hole : hole, HF = holesAt(m, f + 1); y = floorDeck(ctx, poly, y, { stage: 4, dir: RM ? 'z' : W < L ? 'x' : 'z', hole: hf, holes: HF, insul: false, name: 'Балка перекрытия', tag: 'mid', cuts: RM ? bearLines(p, f) : gl }); ctx.lv.push({ f: f + 1, y, poly, hole: hf, holes: HF }); if (RM) for (const b of baysOf(p)) if (f + 1 < b.floors && !b.void) { const n0 = ctx.ops.joist.length; floorDeck(ctx, bayPoly(p, b), y - (ctx.jh || JOIST) - PLYW, { stage: 4, dir: ['front', 'back'].includes(b.side) ? 'z' : 'x', insul: false, name: 'Балка эркера', tag: 'mid' }); ctx.ops.joist.length = n0; }
      if (!f && p.balcony > 0 && !p.nobal && !PO) balcony(ctx, p, y, p.balcony); if (ng) girders(y - (ctx.jh || JOIST) - PLYW, f); }
  }
  if (!RM && floors > 1 && Math.min(W, L) > 5200) { // средняя опора перекрытия
    const lng = W < L ? L : W, sp = W < L ? W : L, n = Math.ceil((lng - 2 * D) / 6000), yb = y0 + p.H - 245 / 2, c = sp / 2;
    const P = (a, yy) => W < L ? [c, yy, a] : [a, yy, c];
    for (let k = 0; k < n; k++) for (const q of [-1, 1]) { const o = W < L ? [q * 23, 0, 0] : [0, 0, q * 23], a = D + (lng - 2 * D) * k / n, b = D + (lng - 2 * D) * (k + 1) / n; ctx.add({ stage: 3, layer: 'floor', kind: 'bar', code: 'ПГ', name: 'Прогон перекрытия', mat: 'lvl', sec: [45, 245], g: beam(add(P(a, yb), o), add(P(b, yb), o), UP, 45, 245) }); }
    const np = Math.ceil((lng - 2 * D) / 3000); for (let k = 1; k < np; k++) { const a = D + (lng - 2 * D) * k / np; ctx.add({ stage: 3, layer: 'floor', kind: 'bar', code: 'КЛ', name: 'Колонна', mat: 'beamT', sec: [145, 145], g: beam(P(a, y0), P(a, y0 + p.H - 245), X, 145, 145) }); }
    ctx.ops.joist.filter(j => j.tag === 'mid').forEach(j => j.span = sp / 2);
  }
  if (stairs) for (let f = 0; f < floors - 1; f++) stair(ctx, hole, ctx.lv.find(q => q.f === f)?.y ?? y0 + f * (p.H + FH), p.H + FH);
  // Крыша
  if (p.steel) for (let i = 0; i < p.steel; i++) { // стальные рамы на горизонтальную нагрузку: торцы, потом середина
    const z = i === 0 ? L - D - 110 : i === 1 ? D + 110 : D + (L - 2 * D) * (i - 1) / (p.steel - 1), x0 = D + 110, x1 = W - D - 110, yt = y0 + p.H - 260; if (ground) break; const o = { stage: 3, layer: 'frame', kind: 'item', qty: 1, unit: 'шт', mat: 'steel' }, B = (nm, a, b, k) => ctx.add({ ...o, code: 'СРМ', name: `${nm} стальной рамы, двутавр 140×140, ${Math.round(dist(a, b))} мм`, price1: Math.round(dist(a, b) / 1000 * 25 * 135), g: beam(a, b, k ? UP : Z, 140, 140) }); B('Стойка', [x0, y0, z], [x0, yt, z]); B('Стойка', [x1, y0, z], [x1, yt, z]); B('Ригель', [x0 - 70, yt + 70, z], [x1 + 70, yt + 70, z], 1); ctx.item({ name: 'Монтаж стальной рамы: анкеры, болты М20, сварка узлов', mat: 'steel', qty: 1, unit: 'компл.', price: 14500, stage: 3 }); }
  const yR = y, sky = side => m.openings.filter(o => o.wall === side && o.sky);
  if (PO) portico(ctx, m); if (p.balc?.length) balconies(ctx, m); if (RM) { ctx.flo = floors > 2 ? ctx.lv.filter(l => l.f >= 0).map(l => l.y) : [y0, y]; if (BS) ctx.flo[-1] = yB; edging(ctx, p, y0, (ctx.jh || JOIST) + PLYW); } if (RM) { buildVoids(ctx, m); buildLift(ctx, m); } if (flatZ) { const Q = p.roofdeck?.up ? hatchOf(m, yR) : null; flatRoof(ctx, p, yR, roofSkin, Q, fireOf(m)); if (p.roofdeck) roofDeck(ctx, p, yR, Q); if (p.roofdeck?.up) buildHatch(ctx, m, Q, yR, floors > 1 ? yPrev + (yR - yPrev) / 2 : usB ? yB : yR); } else if (prof.hip) hipRoof(ctx, [[0, 0], [W, 0], [W, L], [0, L]], yR + p.H, p, D, prof.half);
  else {
    const U = prof.pts, Q = offsetUp(U, rh), n = U.length, base = { stage: ground ? 3 : 6, layer: 'rafter', kind: 'bar', mat: 'board', sec: [T, rh] };
    const zs = []; const cnt = Math.ceil((L - T) / p.step); for (let i = 0; i <= cnt; i++) zs.push(T / 2 + (L - T) * i / cnt);
    if (p.over > 250) zs.unshift(-p.over + T / 2), zs.push(L + p.over - T / 2);
    const segs = [];
    for (let i = 0; i + 1 < n; i++) {
      let [a, b, qa, qb] = [U[i], U[i + 1], Q[i], Q[i + 1]], pg;
      const sl = (b[1] - a[1]) / (b[0] - a[0] || 1e-9), first = i === 0, last = i === n - 2;
      const cosA = Math.abs(b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-3, vh = rh / cosA, up = x => a[1] + (x - a[0]) * sl;
      let pts = [a, b, qb, qa];
      if (ground) { if (first) { const x = (0 - qa[1]) / ((qb[1] - qa[1]) / (qb[0] - qa[0] || 1e-9)) + qa[0]; pts = [a, b, qb, [x, 0]]; } if (last) { const x = qb[0] - qb[1] / ((qb[1] - qa[1]) / (qb[0] - qa[0] || 1e-9)); pts = [a, b, [x, 0], qa]; } }
      else {
        const e = p.eave, s = prof.s, H0 = prof.side;
        const L1 = first ? [[-e, up(-e) + vh], [-e, up(-e)], ...(prof.fly ? [] : [[0, up(0)], [0, H0[0]], [s, H0[0]]])] : [qa, a];
        const R1 = last ? (prof.shed != null ? [[W - D, up(W - D)], [W - D, H0[1]], [W, H0[1]]] : prof.fly ? [] : [[W - s, H0[1]], [W, H0[1]], [W, up(W)]]).concat([[W + e, up(W + e)], [W + e, up(W + e) + vh]]) : [b, qb];
        pts = [...L1, ...R1];
        if (n === 3 && prof.pts.length === 3 && !prof.fly) { if (first) pts = [...L1, [b[0], up(b[0])], [b[0], up(b[0]) + vh]]; else pts = [[a[0], b[1] - (b[0] - a[0]) * sl + vh], a, ...R1]; }
      }
      const ridge = !ground || p.form === 'aframe' || p.form === 'gothic', xm = W / 2, apex = p.form === 'asym' ? W * .33 : p.form === 'shed' || p.form === 'flat' || prof.fly ? null : (n % 2 ? U[(n - 1) / 2][0] : null);
      if (ridge && apex != null) { if (Math.abs(b[0] - apex) < 1) pts = clipHalf(pts, 1, 0, apex - T / 2); if (Math.abs(a[0] - apex) < 1) pts = clipHalf(pts, -1, 0, -(apex + T / 2)); }
      segs.push({ a, b, qa, qb, first, last, pts, sl, cosA, apex });
      const Ls = Math.hypot(b[0] - a[0], b[1] - a[1]), dir = [(b[0] - a[0]) / Ls, (b[1] - a[1]) / Ls], ext = pts.map(q => q[0] * dir[0] + q[1] * dir[1]), len0 = Math.max(...ext) - Math.min(...ext);
      const long = len0 > 6000, ang = Math.atan2(Math.abs(b[1] - a[1]), Math.abs(b[0] - a[0])) / D2R;
      // мансардные окна: встать между стропил, иначе подрезать ноги и поставить ригели
      const e0 = !ground && first ? p.eave : 0, e1 = !ground && last ? p.eave : 0, A = [a[0] - e0, a[1] - e0 * sl], Bq = [b[0] + e1, b[1] + e1 * sl], Lf = Math.hypot(Bq[0] - A[0], Bq[1] - A[1]), sd = (A[0] + Bq[0]) / 2 < W / 2 ? 'left' : 'right', gapZ = zs.length > 3 ? (L - T) / cnt : 600, wide = segsWide(U, sd, W, p.eave, ground);
      const sky = !p.nosky && Lf > 1700 && wide === i ? m.openings.filter(o => o.wall === 'roof-' + sd).map(o => { const h = Math.min(o.h || 1180, Lf - 900), w0 = o.w || 550, zi = zs.filter(z => z > 0 && z < L), fits = w0 <= gapZ - T + 1; let z = Math.max(w0 / 2 + 150, Math.min(L - w0 / 2 - 150, o.u)); if (fits && zi.length > 1) z = zi.slice(1).map((q, k) => (q + zi[k]) / 2).reduce((m2, q) => Math.abs(q - z) < Math.abs(m2 - z) ? q : m2, 1e9); else z = zi.reduce((m2, q) => Math.abs(q - z) < Math.abs(m2 - z) ? q : m2, 1e9); const v = Math.max((h / 2 + 350) / Lf, Math.min(1 - (h / 2 + 300) / Lf, o.v ?? .55)); return { z, w: w0, h, v, by: o.oi, src: o, c: v * Lf }; }).filter((q, k, l) => !l.slice(0, k).some(r => Math.abs(r.z - q.z) < (r.w + q.w) / 2 + 60 && Math.abs(r.c - q.c) < (r.h + q.h) / 2 + 120)) : [];
      segs[segs.length - 1].sky = sky; const tA = A[0] * dir[0] + A[1] * dir[1], up1 = sd === 'left' ? 1 : -1, along = c => tA + (up1 > 0 ? c : Lf - c), nrm = [-dir[1], dir[0]], pt = (t, n) => { const k = t - tA; return [A[0] + dir[0] * k + nrm[0] * n, A[1] + dir[1] * k + nrm[1] * n]; };
      for (const q of sky) { const t0 = along(q.c) - q.h / 2 - 30, t1 = along(q.c) + q.h / 2 + 30, zz = zs.filter(z => z > 0 && z < L), cutZ = zz.filter(z => Math.abs(z - q.z) < q.w / 2 + T / 2 - 1), lo = Math.max(...zz.filter(z => z <= q.z - q.w / 2 - T / 2 + 1)), hi = Math.min(...zz.filter(z => z >= q.z + q.w / 2 + T / 2 - 1)); q.cut = cutZ; q.t0 = t0 - T * (cutZ.length ? 2 : 1); q.t1 = t1 + T * (cutZ.length ? 2 : 1);
        if (!Number.isFinite(lo) || !Number.isFinite(hi)) continue; const by = q.by, H2 = rh;
        for (const [t, k] of [[t0, -1], [t1, 1]]) for (let n = 0; n < (cutZ.length ? 2 : 1); n++) { const c = pt(t + k * T * (n + .5), H2 / 2), dbl = cutZ.length ? T : 0; ctx.add({ ...base, by, code: 'РМ', name: 'Ригель мансардного окна', sec: [T, H2], g: beam([c[0], yR + c[1], lo + T / 2 + dbl], [c[0], yR + c[1], hi - T / 2 - dbl], [nrm[0], nrm[1], 0], T, H2) }); }
        if (cutZ.length) for (const z of [lo + T, hi - T]) { const L1 = pt(tA + 200, H2 / 2), L2 = pt(tA + Lf - 200, H2 / 2); ctx.add({ ...base, by, code: 'СУ', mat: Lf - 400 > 6000 ? 'lvl' : 'board', name: 'Усиление стропила у окна', sec: [T, H2], g: beam([L1[0], yR + L1[1], z], [L2[0], yR + L2[1], z], [nrm[0], nrm[1], 0], T, H2) }); }
        if (q.w < 60) ctx.warn(''); }
      for (const z of zs) { const seat = !ground && (first || last) && !prof.fly, hit = sky.find(q => q.cut?.includes(z)); let list = [pts];
        if (hit) list = [clipHalf(pts, dir[0], dir[1], hit.t0), clipHalf(pts, -dir[0], -dir[1], -hit.t1)].filter(q => q.length > 2);
        for (const pp of list) { const ex = pp.map(q => q[0] * dir[0] + q[1] * dir[1]), len1 = Math.max(...ex) - Math.min(...ex);
          ctx.add({ ...base, mat: len1 > 6000 ? 'lvl' : 'board', by: hit?.by, code: ground && n > 3 ? 'РБ' : hit ? 'СРК' : 'СР', name: ground ? (n > 3 ? 'Сегмент ребра' : 'Стропильная нога') : hit ? 'Стропило короткое' : 'Стропило', L: len1, ang: ang, seat, ops: seat && z > 0 && z < L && !hit ? [{ t: 'запил на мауэрлат', at: Math.round((p.eave) / cosA), d: Math.round(prof.s * Math.sin(ang * D2R)), w: Math.round(prof.s) }] : [],
            g: plate([0, yR, z - T / 2], X, UP, pp, T) }); } }
      if (ground || !first && !last) ctx.nodesNote = 1;
    }
    const apx = segs.find(s => s.apex != null)?.apex, z0 = p.over > 250 ? -p.over : 0, z1 = L - z0;
    if (apx != null && (!ground || p.form === 'aframe' || p.form === 'gothic')) {
      const s = segs.find(s => Math.abs(s.b[0] - apx) < 1), topY = s.b[1] + rh / s.cosA - (T / 2) * Math.abs(s.sl), hb = Math.min(245, rh / s.cosA), k = Math.ceil((z1 - z0) / 6000 - 1e-6);
      for (let j = 0; j < k; j++) ctx.add({ ...base, code: 'КН', name: 'Коньковая доска', sec: [T, Math.round(hb)], g: beam([apx, yR + topY - hb / 2, z0 + (z1 - z0) * j / k], [apx, yR + topY - hb / 2, z0 + (z1 - z0) * (j + 1) / k], UP, T, hb) });
      if (p.roof !== 'none') for (const q of [-1, 1]) { const g = segs.find(g => q < 0 ? Math.abs(g.b[0] - apx) < 1 : Math.abs(g.a[0] - apx) < 1), yt = yR + topY + 45 / g.cosA, w = 170, sl = -q * Math.abs(g.sl), l = Math.hypot(1, sl), A = [apx, yt, z1 + 20], B = [apx + q * w / l, yt + q * w / l * sl, z1 + 20], d = norm(sub(q < 0 ? A : B, q < 0 ? B : A));
        ctx.add({ stage: 7, layer: 'cover', kind: 'vis', name: 'Коньковая планка', mat: ROOFS[p.roof].mat, tint: p.roofTint, g: plate(q < 0 ? B : A, d, [0, 0, -1], [[0, 0], [w, 0], [w, z1 - z0 + 40], [0, z1 - z0 + 40]], 6) }); }
      if (p.roof !== 'none') ctx.item({ name: 'Коньковая планка', mat: 'metal', qty: (z1 - z0) / 1000, unit: 'м', price: 650, stage: 7 });
      if (p.form !== 'gothic') { // затяжки / ригели
        const yt = p.form === 'aframe' ? null : segs[0].b[1] - (p.form === 'gambrel' ? 0 : (segs[0].b[1] - p.H) * .33), last = segs[segs.length - 1];
        if (yt) { const xAt = (g, yy) => g.a[0] + (yy - g.a[1]) / g.sl, x0 = xAt(segs[0], Math.min(yt, segs[0].b[1] - 1)), x1 = xAt(last, Math.min(yt, last.a[1] - 1)), h = 145;
          for (const z of zs) if (z > 0 && z < L) ctx.add({ ...base, code: 'РГ', name: 'Затяжка', sec: [T, h], g: beam([x0, yR + yt - h / 2, z + T], [x1, yR + yt - h / 2, z + T], UP, T, h, { p: [x0, yR + yt, z], n: norm([-segs[0].sl, 1, 0]) }, { p: [x1, yR + yt, z], n: norm([-last.sl, 1, 0]) }) }); }
      }
    }
    if (prof.curve) { const s0 = segs[0], s9 = segs[segs.length - 1], yt = prof.pts[1][1] - 25, x0 = s0.a[0] + (yt - s0.a[1]) / s0.sl, x1 = s9.a[0] + (yt - s9.a[1]) / s9.sl, h = 195, k = Math.ceil((x1 - x0) / 6000); for (const z of zs) if (z > 0 && z < L) for (let j = 0; j < k; j++) ctx.add({ ...base, code: 'РГ', name: 'Затяжка арки', sec: [T, h], g: beam([x0 + (x1 - x0) * j / k, yR + yt - h / 2, z + T], [x0 + (x1 - x0) * (j + 1) / k, yR + yt - h / 2, z + T], UP, T, h, j ? null : { p: [x0, yR + yt, z], n: norm([-s0.sl, 1, 0]) }, j < k - 1 ? null : { p: [x1, yR + yt, z], n: norm([-s9.sl, 1, 0]) }) }); }
    if (p.form === 'aframe' && p.floors > 1) { // антресоль
      const yy = yR + p.H, t = Math.tan(p.pitch * D2R), x0 = p.H / t, l = L * .55, pl = [[x0, 0], [W - x0, 0], [W - x0, l], [x0, l]];
      if (W - 2 * x0 > 1800) { floorDeck(ctx, pl, yy - JOIST, { stage: 4, dir: 'x', insul: false, name: 'Балка антресоли', step: p.step, tag: 'mid' }); ladder(ctx, [W / 2 + 300, l], y0, p.H + PLYW); } else ctx.warn('Антресоль не помещается: увеличьте ширину или уклон');
    }
    if (prof.fly) ctx.add({ ...base, code: 'ПГ', name: 'Балка ендовы', mat: 'lvl', sec: [90, 295], g: beam([W / 2, yR + p.H - 148, 0], [W / 2, yR + p.H - 148, L], UP, 90, 295) });
    const o0 = q => q.v;
    segs.forEach((s, i) => { // плоскости кровли
      let a = s.a, b = s.b; const e = p.eave;
      if (!ground) { if (s.first) a = [-e, s.a[1] - e * s.sl]; if (s.last) b = [W + e, s.b[1] + e * s.sl]; }
      if (ground && p.form === 'hex' && s.first | s.last) { /* стены-скаты */ }
      const P3 = [[a[0], yR + a[1], z1], [b[0], yR + b[1], z1], [b[0], yR + b[1], z0], [a[0], yR + a[1], z0]];
      const I3 = [[s.a[0], yR + s.a[1], L], [s.b[0], yR + s.b[1], L], [s.b[0], yR + s.b[1], 0], [s.a[0], yR + s.a[1], 0]];
      const sd = (a[0] + b[0]) / 2 < W / 2 ? 'left' : 'right';
      const sk = s.sky.map(q => ({ u: (sd === 'left' ? 1 : -1) * (q.z - L / 2), v: o0(q, a, b), w: q.w, h: q.h, by: q.by, src: q.src }));
      roofSkin(ctx, P3, rh, p, { skylights: sk, insulPoly: I3 });
      ctx.roofs.push({ poly: P3.map(q => add(q, [0, 0, 0])), side: sd, h: rh });
    });
    const s0 = segs[0]; ctx.ops.rafter.push({ span: p.form === 'aframe' ? (p.floors > 1 ? W / 2 - p.H / Math.tan(p.pitch * D2R) : W / 2) : ground ? Math.hypot(s0.b[0] - s0.a[0], s0.b[1] - s0.a[1]) : (p.form === 'shed' || p.form === 'flat' ? (W > 5000 ? W / 2 : W) : p.form === 'gambrel' ? W * .33 : p.form === 'trap' ? W * .46 : W / 2) , pitch: Math.atan(Math.abs(s0.sl)) / D2R, h: rh, step: p.step, tie: !ground && !prof.fly && prof.shed == null });
    if (['shed', 'flat'].includes(p.form) && W > 5000) { // средний прогон с колоннами
      const s = segs[0], yb = yR + s.a[1] + (W / 2 - s.a[0]) * s.sl - 122, k = Math.ceil((L - 2 * D) / 6000), np = Math.ceil((L - 2 * D) / 3000);
      for (let j = 0; j < k; j++) for (const q of [-23, 23]) ctx.add({ stage: 6, layer: 'rafter', kind: 'bar', code: 'ПГ', name: 'Прогон кровли', mat: 'lvl', sec: [45, 245], g: beam([W / 2 + q, yb, D + (L - 2 * D) * j / k], [W / 2 + q, yb, D + (L - 2 * D) * (j + 1) / k], UP, 45, 245) });
      for (let j = 1; j < np; j++) { const z = D + (L - 2 * D) * j / np; ctx.add({ stage: 6, layer: 'rafter', kind: 'bar', code: 'КЛ', name: 'Колонна', mat: 'beamT', sec: [145, 145], g: beam([W / 2, yR, z], [W / 2, yb - 122, z], X, 145, 145) }); }
    }
  }
  buildFire(ctx, m, flatZ && p.roofdeck ? deckTop(p, yR) : 0);
  if (p.terrace > 0) RM ? deckAround(ctx, p, y0) : terrace(ctx, fpoly, W, L, p, y0);
}
const insetProfile = (pts, d) => pts;

function hipRoof(ctx, poly, y, p, D, cut = 0) {
  const b = bbox2(poly), W = b.w, L = b.h, t = Math.tan(p.pitch * D2R), e = p.eave, rh = p.rh, s = Math.min(D, rh / (3 * Math.sin(p.pitch * D2R))), half = Math.min(W, L) / 2;
  const yb = y - (s + e) * t, apexY = y - s * t + half * t, C = [[-e, -e], [W + e, -e], [W + e, L + e], [-e, L + e]].map(([x, z]) => [x, yb, z]);
  const R0 = W <= L ? [W / 2, apexY, W / 2] : [L / 2, apexY, L / 2], R1 = W <= L ? [W / 2, apexY, L - W / 2] : [W - L / 2, apexY, L / 2];
  if (cut) { const a = cut, yk = yb + a * t, zi = W / 2 - a, A0 = [W / 2, apexY, zi], A1 = [W / 2, apexY, L - zi], k = [[a - e, yk, -e], [W + e - a, yk, -e], [W + e - a, yk, L + e], [a - e, yk, L + e]];
    facetRoof(ctx, [[C[0], C[3], k[3], A1, A0, k[0]], [C[2], C[1], k[1], A0, A1, k[2]], [k[1], k[0], A0], [k[3], k[2], A1]], p, rh, { wallPoly: poly }); const n = Math.ceil(dist(A0, A1) / 6000); for (let j = 0; j < n; j++) ctx.add({ stage: 6, layer: 'rafter', kind: 'bar', mat: 'board', code: 'КН', name: 'Коньковая доска', sec: [T, 245], g: beam(add(lerp(A0, A1, j / n), [0, 80, 0]), add(lerp(A0, A1, (j + 1) / n), [0, 80, 0]), UP, T, 245) }); ctx.ops.rafter.push({ span: half, pitch: p.pitch, h: rh, step: p.step, tie: true }); return; }
  const faces = W <= L ? [[C[1], C[0], R0], [C[0], C[3], R1, R0], [C[3], C[2], R1], [C[2], C[1], R0, R1]] : [[C[1], C[0], R0, R1], [C[0], C[3], R0], [C[3], C[2], R1, R0], [C[2], C[1], R1]];
  facetRoof(ctx, faces, p, rh, { wallPoly: poly });
  if (dist(R0, R1) > 100) { const k = Math.ceil(dist(R0, R1) / 6000); for (let j = 0; j < k; j++) ctx.add({ stage: 6, layer: 'rafter', kind: 'bar', mat: 'board', code: 'КН', name: 'Коньковая доска', sec: [T, 245], g: beam(add(lerp(R0, R1, j / k), [0, 80, 0]), add(lerp(R0, R1, (j + 1) / k), [0, 80, 0]), UP, T, 245) }); }
  ctx.ops.rafter.push({ span: half, pitch: p.pitch, h: rh, step: p.step, tie: true });
}
// Кровля из граней: накосные ноги по рёбрам + нарожники в каждой грани
export function facetRoof(ctx, faces, p, rh, { wallPoly, hub } = {}) {
  const done = new Set(), key = (a, b) => [a, b].map(q => q.map(Math.round).join()).sort().join('|');
  const cen = mul(faces.flat().reduce(add, [0, 0, 0]), 1 / faces.flat().length);
  faces.forEach((poly, fi) => {
    const f = planeFrame(poly); if (f.n[1] < 0) { poly = [...poly].reverse(); } const F = planeFrame(poly), P = poly.map(F.to), b = bbox2(P);
    for (let i = 0; i < poly.length; i++) { // рёбра между гранями
      const a = poly[i], c = poly[(i + 1) % poly.length], k = key(a, c); if (Math.abs(a[1] - c[1]) < 50 || done.has(k)) continue; done.add(k);
      const lo = a[1] < c[1] ? a : c, hi = a[1] < c[1] ? c : a, d = norm(sub(hi, lo)), H = norm([d[0], 0, d[2]]), hiE = hub ? add(hi, mul(H, -hub)) : hi;
      const L = dist(lo, hi), k2 = L > 6000;
      ctx.add({ stage: 6, layer: 'rafter', kind: 'bar', mat: k2 ? 'lvl' : 'board', code: 'НН', name: 'Накосная нога', sec: [T, rh], g: beam(add(lo, [0, rh / 2 / Math.hypot(d[0], d[2]), 0]), add(hi, [0, rh / 2 / Math.hypot(d[0], d[2]), 0]), UP, T, rh, { p: lo, n: H }, { p: hiE, n: H }) });
    }
    const n = Math.max(1, Math.round(b.w / p.step));
    for (let i = 1; i < n; i++) {
      const x = b.x0 + b.w * i / n, s = spanAtX(P, x); if (!s || s[1] - s[0] < 500) continue;
      const p0 = F.from(x, s[0], rh / 2), p1 = F.from(x, s[1], rh / 2), E = norm([F.Y[0], 0, F.Y[2]]);
      const e = P.findIndex((q, j) => { const r = P[(j + 1) % P.length]; return Math.abs(q[1] - b.y0) > 1 | Math.abs(r[1] - b.y0) > 1 && x >= Math.min(q[0], r[0]) - .1 && x <= Math.max(q[0], r[0]) + .1 && Math.abs((q[1] + (r[1] - q[1]) * (x - q[0]) / (r[0] - q[0] || 1)) - s[1]) < 2; });
      const A = poly[e], B = poly[(e + 1) % poly.length]; let nn = E, off = 0;
      if (A && B) { const h = norm([B[0] - A[0], 0, B[2] - A[2]]); nn = cross(h, UP); if (dot(nn, E) < 0) nn = mul(nn, -1); off = T / 2 + 1; }
      ctx.add({ stage: 6, layer: 'rafter', kind: 'bar', mat: s[1] - s[0] > 6000 ? 'lvl' : 'board', code: 'НР', name: 'Нарожник', sec: [T, rh], ops: [{ t: 'запил на мауэрлат', at: Math.round(p.eave / Math.max(.2, len([F.Y[0], 0, F.Y[2]]))), d: Math.round(rh / 3), w: 120 }], g: beam(p0, p1, F.n, T, rh, { p: F.from(x, s[0]), n: E }, { p: add(F.from(x, s[1]), mul(nn, -off)), n: nn }) });
    }
    let ip = poly; if (wallPoly) { const w = ccw(wallPoly.map(([x, z]) => [x, z])); w.forEach((a, i) => { const c = w[(i + 1) % w.length], U = norm([c[0] - a[0], 0, c[1] - a[1]]), N = [U[2], 0, -U[0]]; if (ip.length) ip = clip3(ip, [a[0], 0, a[1]], N); }); }
    roofSkin(ctx, poly, rh, p, { insulPoly: ip.length ? ip : poly });
    ctx.roofs.push({ poly, side: 'f' + fi, h: rh });
  });
}
function stair(ctx, h, y, H) {
  const n = Math.round(H / 180), r = H / n, run = h[3] - h[1], g = Math.min(280, run / (n - 1)), w = h[2] - h[0], z0 = h[1] + 100;
  if (Math.abs(2 * r + g - 630) > 60) ctx.warn(`Лестница: 2h+b = ${Math.round(2 * r + g)} мм, норма 600–660`);
  const zt = z0 + g * (n - 1), pts = [[0, 0], [260, 0], [g * (n - 1), H - r - 40], [g * (n - 1), H - 10], [g * (n - 1) - 60, H - 10], [0, r + 60]];
  for (const x of [h[0] + 20, h[2] - 65]) ctx.add({ stage: 11, layer: 'inner', kind: 'bar', code: 'КС', name: 'Косоур / тетива', mat: 'beamT', sec: [45, 295], L: Math.hypot(H, g * n), g: plate([x, y, z0], Z, UP, pts, 45) });
  for (let i = 1; i < n; i++) ctx.add({ stage: 11, layer: 'inner', kind: 'bar', code: 'СТУ', name: 'Ступень', mat: 'larch', sec: [40, Math.round(g + 30)], g: beam([h[0], y + r * i - 20, z0 + g * (i - .5)], [h[2], y + r * i - 20, z0 + g * (i - .5)], Z, 40, Math.round(g + 30)) });
}
function ladder(ctx, [x, z], y, H) { for (const s of [0, 500]) ctx.add({ stage: 11, layer: 'inner', kind: 'bar', code: 'КС', name: 'Тетива лестницы', mat: 'board', sec: [45, 120], g: beam([x + s, y, z + H * .3], [x + s, y + H, z + 40], Z, 45, 120, { p: [0, y, 0], n: UP }) }); for (let i = 1; i < H / 260; i++) { const k = i * 260 / H; ctx.add({ stage: 11, layer: 'inner', kind: 'bar', code: 'СТУ', name: 'Перекладина', mat: 'larch', sec: [45, 95], g: beam([x + 22, y + k * H, z + H * .3 * (1 - k) + 40 * k], [x + 478, y + k * H, z + H * .3 * (1 - k) + 40 * k], UP, 95, 45) }); } }
// Где идёт настил: спереди, углом, с трёх сторон или вокруг дома
export const deckSides = p => ({ corner: ['front', 'right'], wrap: ['front', 'right', 'left'], all: ['front', 'right', 'left', 'back'] }[p.tside] || ['front']);
export function terrace(ctx, poly, W, L, p, y0) {
  const b = bbox2(poly), S = deckSides(p), has = k => S.includes(k), t = p.terrace, e0 = 60 + (p.ext?.t || 0), yt = isSlab(p.found) ? y0 - 20 : Math.max(y0 - 20, 150), h = 145, G = ctx.gnd || (() => -450), o = { stage: 11, layer: 'deck', kind: 'bar', mat: 'larch' }, all = has('back');
  const F = { front: { O: [b.x0, L], U: [1, 0], N: [0, 1], a: has('left') ? -t : 0, b: b.w + (has('right') ? t : 0) }, right: { O: [b.x1, L], U: [0, -1], N: [1, 0], a: 5 - e0, b: L + (all ? e0 - 5 : 0) }, left: { O: [b.x0, 0], U: [0, 1], N: [-1, 0], a: all ? 5 - e0 : 0, b: L + e0 - 5 }, back: { O: [b.x1, 0], U: [-1, 0], N: [0, -1], a: -t, b: b.w + t } };
  const at = (f, u, n) => [f.O[0] + f.U[0] * u + f.N[0] * n, f.O[1] + f.U[1] * u + f.N[1] * n], lowest = Math.min(...S.flatMap(k => [F[k].a, (F[k].a + F[k].b) / 2, F[k].b].map(u => G(...at(F[k], u, t))))), low = isSlab(p.found) && lowest > -350, hh = yt - lowest, sw = Math.min(p.tw || 1600, b.w - 400), cx = b.w / 2;
  const r = !ctx.onTop && !(hh > 1500 && ctx.alt) && (() => { const c = at(F.front, cx, t); return porch(ctx, [c[0], 0, c[1]], X, Z, sw, yt + 20, { land: 0 }); })();
  for (const k of S) { const f = F[k], len = f.b - f.a, P = (u, n, y) => { const q = at(f, u, n); return [q[0], y, q[1]]; }, N3 = [f.N[0], 0, f.N[1]], rows = t > 1800 ? [e0 + 240, t - 150] : [t - 150], nx = Math.max(3, Math.ceil(len / 2600) + 1), xs = Array.from({ length: nx }, (_, i) => f.a + 100 + (len - 200) * i / (nx - 1));
    if (!low) for (const n of rows) { for (const u of xs) { const q = at(f, u, n); pileAt(ctx, q[0], q[1], yt - 27 - h * 2, G(q[0], q[1])); } ctx.add({ ...o, code: 'ТР', name: 'Прогон террасы', sec: [95, h], g: beam(P(f.a, n, yt - 27 - h * 1.5), P(f.b, n, yt - 27 - h * 1.5), UP, 95, h) }); }
    const nl = Math.ceil((len - 50) / 500); for (let i = 0; i <= nl; i++) { const u = f.a + 25 + (len - 50) * i / nl; ctx.add({ ...o, code: 'ЛТ', name: 'Лага террасы', sec: [T, h], g: beam(P(u, e0, yt - 27 - h / 2), P(u, t, yt - 27 - h / 2), UP, T, h) }); }
    for (let n = e0; n + 140 <= t + 1; n += 145) { const m = Math.ceil(len / 6000); for (let j = 0; j < m; j++) ctx.add({ ...o, code: 'ДТ', name: 'Террасная доска', sec: [27, 140], g: beam(P(f.a + len * j / m, n + 70, yt - 13.5), P(f.a + len * (j + 1) / m, n + 70, yt - 13.5), N3, 27, 140) }); }
    if (!ctx.onTop && hh > 600) { const R = (u0, n0, u1, n1) => railing(ctx, P(u0, n0, yt), P(u1, n1, yt), 1000, p.grail), A = f.a + 40, Z1 = f.b - 40, n = t - 45, free = { front: [!has('left'), !has('right')], right: [false, !all], left: [!all, false], back: [false, false] }[k], A0 = k === 'front' || k === 'back' ? A : f.a + 5, B0 = k === 'front' || k === 'back' ? Z1 : f.b - 5; if (free[0]) R(k === 'left' ? 40 : A, e0, k === 'left' ? 40 : A, n); if (free[1]) R(Z1, e0, Z1, n);
      if (k === 'front' && r) { R(A0, n, cx - sw / 2 - 40, n); R(cx + sw / 2 + 40, n, B0, n); } else R(free[0] && k === 'left' ? 40 : A0, n, B0, n); } }
}

export function ngon(ctx, m) {
  const p = m.p, n = p.n, R = p.R, D = p.D, a0 = Math.PI / 2 - Math.PI / n, V = Array.from({ length: n }, (_, i) => { const a = a0 + i * 2 * Math.PI / n; return [R * Math.cos(a), R * Math.sin(a)]; });
  // контур: V[i] → V[i+1]; стена w0 смотрит на +Z
  foundation(ctx, V, p.found, 0); let y = 0;
  if (!isSlab(p.found)) y = floorDeck(ctx, V, 0, { insul: p.insul, mid: [2 * R / Math.ceil(2 * R / 4300)] }); else ctx.add({ stage: 11, layer: 'floor', kind: 'pour', code: 'СЖ', name: 'Стяжка пола', mat: 'conc', g: flat(insetLoop(V, D), -60, 60) });
  ctx.lv = [{ f: 0, y, poly: V }]; const A = Math.abs(area2(V)) / 1e6; ctx.env.push({ kind: 'floor', area: A, insul: p.insul, D: 195 });
  const side = 2 * R * Math.sin(Math.PI / n), k = D * Math.tan(Math.PI / n), crs = isLog(p.wall);
  for (let i = 0; i < n; i++) {
    const a = V[(i + 1) % n], b = V[i], U = norm([b[0] - a[0], 0, b[1] - a[1]]), id = 'w' + i, sys = p.sys?.[id] || p.wall, c = isLog(sys);
    const w = makeWall({ id: 'f0-' + id, side: id, floor: 0, O: [a[0], y, a[1]], U, outline: c ? [[0, 0], [side, 0], [side, p.H], [0, p.H]] : [[k, 0], [side - k, 0], [side - k, p.H], [k, p.H]], sys, D: sys === 'glass' ? Math.min(D, 195) : D, step: p.step, stage: 3, clad: p.clad, inner: p.inner && !c, insul: p.insul, tint: p.tint, warn: s => ctx.warn(s), trib: R, q: lineLoad(p, ctx.Sg ?? 1, R * .6 + p.eave), openings: m.openings.filter(o => o.wall === id) });
    if (c) { const cut = (P, s) => ({ p: [P[0], 0, P[1]], n: norm(cross(UP, [P[0], 0, P[1]])) }); w.endPl = [cut(a), cut(b)]; }
    buildWall(ctx, w);
    if (!c) ctx.add({ stage: 3, layer: 'frame', kind: 'bar', code: 'УГ', name: 'Угловая стойка, фигурная', mat: 'glulam', sec: [Math.round(2 * k), D], wall: id, g: prism([b[0], y, b[1]], norm([-b[1], 0, b[0]]), norm([b[0], 0, b[1]]), [cornerLoop(D, n)], 0, p.H) });
  }
  const t = Math.tan(p.pitch * D2R), ap = R * Math.cos(Math.PI / n), s = Math.min(D, 195 / (3 * Math.sin(p.pitch * D2R))), e = (ap + p.eave) / ap, yb = y + p.H - (s + p.eave) * t, top = [0, yb + (ap + p.eave) * t, 0];
  p.rh = 195; facetRoof(ctx, V.map((a, i) => { const b = V[(i + 1) % n]; return [[b[0] * e, yb, b[1] * e], [a[0] * e, yb, a[1] * e], top]; }), p, 195, { wallPoly: V, hub: 90 });
  ctx.add({ stage: 6, layer: 'rafter', kind: 'bar', code: 'БК', name: 'Центральная бабка', mat: 'glulam', sec: [175, 175], g: prism(add(top, [0, -150, 0]), X, [0, 0, -1], [circleLoop(88, n)], 0, 480) });
  ctx.ops.rafter.push({ span: ap, pitch: p.pitch, h: 195, step: p.step, tie: true });
}
function cornerLoop(D, n) { // ромб-вставка между торцами каркасных стен
  const a = Math.PI / n, k = D * Math.tan(a), T1 = [-Math.cos(a), -Math.sin(a)], T2 = [Math.cos(a), -Math.sin(a)], N1 = [Math.sin(a) * -1, Math.cos(a) * -1];
  const p1 = [T1[0] * k, T1[1] * k], p2 = [T2[0] * k, T2[1] * k], inn = [0, -D / Math.cos(a)];
  return ccw([[0, 0], p1, inn, p2]);
}
