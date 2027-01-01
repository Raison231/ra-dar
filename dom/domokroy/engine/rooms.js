// Дом по комнатам: перегородки и линии опор из списка комнат, лестница с площадкой, плоская крыша вдоль дома, балкон.
// Комната: { f этаж, n имя, x, z, w, d в мм от левого заднего угла, u назначение, o: 1 — открыта к соседней комнате с o: 1 }
import { add, sub, mul, dist, norm, beam, plate, bbox2, tiles } from './geom.js';
import { makeWall, buildWall, T } from './walls.js';
import { ROOFS, CLADS, isSlab } from './catalog.js';
import { lineLoad, baseSys } from './loads.js';
import { pileAt, railing, porch } from './foundation.js';
import { skinOf, porchOf } from './portico.js';

const UP = [0, 1, 0], X = [1, 0, 0], Z = [0, 0, 1], FX = [1, 0, 0], FY = [0, 0, -1], E = 1.5;
const flat = (poly, y, t) => plate([0, y, 0], FX, FY, poly.map(([x, z]) => [x, -z]), t);
export const hasRooms = m => m.fam === 'house' && !!m.p.rooms?.length;

// Комнаты в размерах дома: если дом растянули ползунком, комнаты тянутся вместе с ним
export function roomsOf(p) {
  const R = p.rooms || [], W0 = Math.max(...R.map(r => r.x + r.w)), L0 = Math.max(...R.map(r => r.z + r.d)), kx = p.W / W0, kz = p.L / L0, r1 = v => Math.round(v / 10) * 10;
  const fit = R.map((r, i) => { const x = r1(r.x * kx), z = r1(r.z * kz); return { ...r, i, x, z, w: r1((r.x + r.w) * kx) - x, d: r1((r.z + r.d) * kz) - z }; }), out = [];
  for (let f = 0; f < (p.floors || 1); f++) { const l = fit.filter(r => (r.f || 0) === f); out.push(...(l.length ? l : out.filter(r => r.f === f - 1).map(r => ({ ...r, f })))); }
  if (p.found === 'basement') out.push(...fit.filter(r => r.f === -1));
  return out;
}
// Отделка по частям: p.clads = { front, back, left, right, up }, up — этажи выше первого
export const cladAt = (p, side, f) => { const c = p.clads, k = c && ((f > 0 && c.up) || c[side]); return CLADS[k] ? k : p.clad; };
// Подвал с комнатами: толщина его стен, высота от пола до низа балок, отметка пола от верха фундамента
export const BW = 300, hasBase = p => p.found === 'basement' && !!p.rooms?.some(r => r.f === -1), baseH = p => (p.bh || 2400) + 217, floorsOf = p => [...Array(p.floors || 1).keys(), ...(hasBase(p) ? [-1] : [])];
// Перегородки этажа: общие стороны комнат. Стена поперёк всего дома держит балки
export function lay(p) {
  const R = roomsOf(p), out = [];
  for (const f of floorsOf(p)) {
    const D = f < 0 ? BW : p.D, Db = f < 0 ? 200 : 145, Dn = f < 0 ? 100 : 95;
    const F = R.filter(r => r.f === f), find = (c0, s0, c1, s1) => { // c — координата линии, s — вдоль неё
      const S = []; for (const a of F) for (const b of F) { if (Math.abs(a[c0] + a[c1] - b[c0]) > E || a.o && b.o) continue; const lo = Math.max(a[s0], b[s0]), hi = Math.min(a[s0] + a[s1], b[s0] + b[s1]); if (hi - lo > 200) S.push({ c: b[c0], a: lo, b: hi }); } return S.sort((q, w) => q.c - w.c || q.a - w.a); };
    const join = (S, ok) => { const o = []; for (const s of S) { const l = o[o.length - 1]; if (l && Math.abs(l.c - s.c) < E && s.a - l.b < E && ok(s.c, s.a)) l.b = Math.max(l.b, s.b); else o.push({ ...s }); } return o; };
    const xs = join(find('z', 'x', 'd', 'w'), () => true).map(s => ({ ...s, ax: 'x', bear: s.b - s.a > p.W * .9, D: s.b - s.a > p.W * .9 ? Db : Dn }));
    const zs = join(find('x', 'z', 'w', 'd'), (c, z) => !xs.some(w => Math.abs(w.c - z) < E && w.a <= c && w.b >= c)).map(s => ({ ...s, ax: 'z', bear: 0, D: Dn }));
    for (const w of xs) { w.a = Math.max(w.a, D + 13); w.b = Math.min(w.b, p.W - D - 13); }
    for (const w of zs) { const at = v => xs.find(q => Math.abs(q.c - v) < E && q.a < w.c + E + D && q.b > w.c - E - D), a = at(w.a), b = at(w.b); w.a = a ? a.c + a.D / 2 + 25 : Math.max(w.a, D + 13); w.b = b ? b.c - b.D / 2 - 25 : Math.min(w.b, p.L - D - 13); }
    [...xs, ...zs, ...(p.walls || []).filter(w => (w.f || 0) === f).map(w => ({ ...w, bear: 0, D: 95 }))].filter(w => w.b - w.a > 300).forEach((w, i) => out.push({ ...w, f, side: 'wP' + (i + 1) }));
  }
  return out;
}
export const bearLines = (p, f) => lay(p).filter(w => w.f === f && w.bear).map(w => w.c);
const spansOf = (p, l) => { const q = [0, ...l, p.L]; return q.slice(1).map((v, i) => v - q[i]); };

// Плоская крыша: уклон 2° от моря (перед) назад, стропила вдоль дома от стены к стене через линии опор
export const flatUp = p => { const k = Math.tan(2 * Math.PI / 180), y0 = p.H - p.D * k; return z => y0 + z * k; };

export function partitions(ctx, m, f, y, last) {
  const p = m.p, all = lay(p), L = all.filter(w => w.f === f), up = flatUp(p), fl = p.form === 'flat', above = (p.floors || 1) - 1 - f, bs = f < 0, HF = bs ? baseH(p) : p.H, lines = L.filter(w => w.bear).map(w => w.c), sh = ctx.ops.shear ||= { x: 0, z: 0 };
  for (const q of L) {
    const xw = q.ax === 'x', U = xw ? X : Z, O = xw ? [0, y, q.c + q.D / 2] : [q.c - q.D / 2, y, 0], i = lines.indexOf(q.c), nb = [i ? lines[i - 1] : 0, i < lines.length - 1 ? lines[i + 1] : p.L], trib = q.bear ? (nb[1] - nb[0]) / 2 : 0;
    const hz = v => last && fl ? xw ? up(q.c - q.D / 2) : up(v) - 15 : HF - (q.bear ? 0 : 5), ql = q.bear ? lineLoad(p, ctx.Sg ?? 1, trib, above) + (last ? 0 : 0) : .5, id = `f${f}-${q.side}`, nh = ctx.ops.header.length, np = ctx.parts.length, ne = ctx.env.length, ni = ctx.items.length;
    const w = makeWall({ id, side: q.side, floor: f, O, U, outline: [[q.a, 0], [q.b, 0], [q.b, hz(q.b)], [q.a, hz(q.a)]], sys: bs ? q.bear ? 'mono' : 'gas' : 'frame', D: q.D, step: p.step, stage: bs ? q.bear ? 1 : 3 : f ? 5 : 3, clad: 'none', inner: false, insul: false, tint: 0, warn: s => ctx.warn(s), trib, q: ql, openings: m.openings.filter(o => o.wall === q.side && (o.floor || 0) === f) });
    buildWall(ctx, w); ctx.env.length = ne; if (!q.bear) ctx.ops.header.length = nh; const holes = (w.ops || []).map(o => [o.u0, o.v0, o.u1, o.v1]), out = q.bear && !bs ? 12 : 0;
    ctx.parts.push(...ctx.parts.splice(np).filter(x => q.bear || x.layer !== 'skin').map(x => x.kind === 'item' && x.code === 'ДВ' ? { ...x, inner: 1 } : x)); void ni;
    if (q.bear && !bs) { for (const s of tiles(w.outline, holes, 1220, 2440)) ctx.add({ wall: id, stage: f ? 5 : 3, code: 'ДФР', name: 'Диафрагма, фанера 12 мм, гвозди через 75 мм', mat: 'ply12', kind: 'sheet', layer: 'skin', g: plate(w.at(0, 0, -q.D - 12), U, UP, s, 12) }); ctx.parts.forEach((x, k) => { if (k >= np && x.wall === id && x.layer === 'skin' && x.mat === 'osb') { x.mat = 'ply12'; x.name = 'Диафрагма, фанера 12 мм, гвозди через 75 мм'; x.code = 'ДФР'; } }); }
    if (p.inner) for (const n of [out, -q.D - 12.5 - out]) for (const s of tiles(w.outline, holes, 1200, 2500)) ctx.add({ wall: id, stage: 11, code: 'ГКЛ', name: 'Обшивка перегородки', mat: 'gyps', kind: 'sheet', layer: 'inner', g: plate(w.at(0, 0, n), U, UP, s, 12.5) });
    if (p.insul && !bs) for (const s of tiles(w.outline, holes, 1200, 1e5)) ctx.add({ wall: id, stage: 8, code: 'УТ', name: 'Звукоизоляция перегородки', mat: 'wool', kind: 'fill', layer: 'insul', g: plate(w.at(0, 0, -q.D + 8), U, UP, s, q.D - 16) });
    if (!f && q.bear) sh.x += Math.max(0, q.b - q.a - (w.ops || []).reduce((s, o) => s + o.W + 300, 0)) / 1000 * 2.4; // две диафрагмы с частым гвоздём против одной ОСП
  }
}

export function flatRoof(ctx, p, yR, skin, hut, flue) {
  const { W, L, D } = p, up = flatUp(p), lines = bearLines(p, (p.floors || 1) - 1), rh = p.rh, of = Math.max(200, p.over), ob = Math.min(of, 600), H0 = p.H, H1 = up(L), base = { stage: 6, layer: 'rafter', kind: 'bar' };
  const n = Math.ceil((W - T) / p.step), P = (z, v) => [z, v], nodes = [-ob, ...lines, L + of], sp = Math.max(...spansOf(p, lines));
  const hq = hut?.hole, tr = [...(hq ? [hq[0] - 1.5 * T - 14, hq[2] + 1.5 * T + 14] : []), ...(flue ? [flue.x - 215 - 1.5 * T, flue.x + 215 + 1.5 * T] : [])], XS = Array.from({ length: n + 1 }, (_, i) => T / 2 + (W - T) * i / n).filter(x => !tr.some(t => Math.abs(t - x) < T + 1) && !(flue && Math.abs(x - flue.x) < 240)).concat(tr.flatMap((t, i) => t > T && t < W - T ? [t, t + (i % 2 ? T : -T)].filter(v => v > T / 2 && v < W - T / 2) : [])).filter((x, i, l) => !l.some((v, k) => k < i && Math.abs(v - x) < T - 1));
  if (hq) { const c0 = Math.max(hq[0] - 14, D), c1 = Math.min(hq[2] + 14, W - D); for (const z of [hq[1] - 14 - T / 2, hq[3] + 14 + T / 2]) if (z > D && z < L - D && !lines.some(c => Math.abs(c - z) < T)) ctx.add({ ...base, code: 'РМ', name: 'Ригель проёма лестницы в крыше', mat: 'lvl', sec: [T, rh], g: beam([c0, yR + up(z) + rh / 2, z], [c1, yR + up(z) + rh / 2, z], UP, T, rh) }); ctx.ops.joist.push({ span: Math.max(...spansOf(p, lines)), h: rh, b: 2 * T, step: Math.round((c1 - c0) / 2 / 2 + p.step / 2), live: 3, mat: rh > 245 || sp > 6000 ? 'lvl' : 'board', tag: 'roofh' }); }
  for (const x of XS) { for (let k = 0; k + 1 < nodes.length; k++) {
    let a = nodes[k], b = nodes[k + 1]; if (hq && x > hq[0] - 14 && x < hq[2] + 14 && hq[1] < b && hq[3] > a) { const z0 = hq[1] - 14 - T, z1 = hq[3] + 14 + T; for (const [s, e] of [[a, Math.min(b, z0)], [Math.max(a, z1), b]]) if (e - s > 150) { const lo = k || s > a ? [P(s, up(s))] : [P(s, up(s)), P(0, up(0)), P(0, H0), P(D, H0)], hi = k + 2 < nodes.length || e < b ? [P(e, up(e))] : [P(L - D, up(L - D)), P(L - D, H1), P(L, H1), P(e, up(e))]; ctx.add({ ...base, code: 'СРК', name: 'Стропило плоской крыши, короткое', mat: rh > 245 ? 'lvl' : 'board', sec: [T, rh], L: e - s, g: plate([x + T / 2, yR, 0], Z, UP, [...lo, ...hi, P(e, up(e) + rh), P(s, up(s) + rh)], T) }); } continue; }
    const lo = k ? [P(a, up(a))] : [P(a, up(a)), P(0, up(0)), P(0, H0), P(D, H0)], hi = k + 2 < nodes.length ? [P(b, up(b))] : [P(L - D, up(L - D)), P(L - D, H1), P(L, H1), P(b, up(b))], len = b - a, pts = [...lo, ...hi, P(b, up(b) + rh), P(a, up(a) + rh)];
    ctx.add({ ...base, code: 'СР', name: 'Стропило плоской крыши', mat: len > 5980 || rh > 245 ? 'lvl' : 'board', sec: [T, rh], L: len, g: plate([x + T / 2, yR, 0], Z, UP, pts, T) }); } }
  for (const c of lines) ctx.item({ name: 'Накладки на стык стропил над опорой', mat: 'steel', qty: n + 1, unit: 'шт', price: 180, stage: 6 });
  const e = 120, P3 = [[-e, yR + up(L + of), L + of], [W + e, yR + up(L + of), L + of], [W + e, yR + up(-ob), -ob], [-e, yR + up(-ob), -ob]], I3 = [[0, yR + up(L), L], [W, yR + up(L), L], [W, yR + up(0), 0], [0, yR + up(0), 0]];
  skin(ctx, P3, rh, p, { insulPoly: I3, ...(hq ? { cut: [[[hq[0] - 14, hq[1] - 14], [hq[2] + 14, hq[1] - 14], [hq[2] + 14, hq[3] + 14], [hq[0] - 14, hq[3] + 14]].map(([x, z]) => [x, yR + up(z), z])] } : {}) }); ctx.roofs.push({ poly: P3, side: 'left', h: rh });
  // лобовая доска и подшивка свесов
  const fb = (a, b, N) => { const l = dist(a, b), k = Math.ceil(l / 5900), d = norm(sub(b, a)); for (let j = 0; j < k; j++) ctx.add({ stage: 7, layer: 'cover', kind: 'bar', trim: 1, code: 'ЛБ', name: 'Лобовая доска', mat: 'larch', sec: [27, rh + 50], g: beam(add(a, mul(d, l * j / k)), add(a, mul(d, l * (j + 1) / k)), N, rh + 50, 27) }); };
  const m0 = rh / 2 + 15; fb([-e, yR + up(L + of) + m0, L + of + 14], [W + e, yR + up(L + of) + m0, L + of + 14], Z); fb([-e, yR + up(-ob) + m0, -ob - 14], [W + e, yR + up(-ob) + m0, -ob - 14], Z);
  for (const x of [-e - 14, W + e + 14]) fb([x, yR + up(-ob) + m0, -ob - 28], [x, yR + up(L + of) + m0, L + of + 28], X);
  for (const [z0, z1] of [[L + 95, L + of - 5], [-ob + 5, -95]]) for (let z = z0; z + 90 <= z1; z += 100) { const k = Math.ceil((W + 2 * e) / 5900); for (let j = 0; j < k; j++) ctx.add({ stage: 10, layer: 'clad', kind: 'bar', trim: 1, code: 'ПШ', name: 'Подшивка свеса', mat: 'clad', sec: [20, 95], g: beam([-e + (W + 2 * e) * j / k, yR + up(z) - 10, z + 47], [-e + (W + 2 * e) * (j + 1) / k, yR + up(z) - 10, z + 47], Z, 20, 95) }); }
  ctx.item({ name: 'Жёлоб и водосточные трубы', mat: 'metal', qty: W / 1000 + 2 * (yR + p.H) / 1000, unit: 'м', price: 1650, stage: 7 }); void ROOFS;
  ctx.ops.rafter.push({ span: sp, pitch: 2, h: rh, step: p.step, tie: false, mat: sp > 5980 || rh > 245 ? 'lvl' : 'board' });
}

// Лестница в два марша с площадкой. Возвращает проём в перекрытии и функцию сборки
export function uStair(p, f, H) {
  const r = roomsOf(p).find(q => q.f === f && q.u === 'stair'); if (!r) return null; const D = hasBase(p) ? Math.max(p.D, BW) : p.D, xa = r.x < E ? D + 20 : r.x + 65, xb = r.x + r.w > p.W - E ? p.W - D - 20 : r.x + r.w - 65, za = r.z < E ? D + 20 : r.z + 90, zb = r.z + r.d > p.L - E ? p.L - D - 20 : r.z + r.d - 90, rot = r.d > r.w, [x0, x1, z0, z1] = rot ? [za, zb, xa, xb] : [xa, xb, za, zb]; // rot: марши вдоль дома, вход спереди
  const n = 2 * Math.ceil(H / 2 / 178), rs = H / n, w1 = Math.min(1150, (z1 - z0 - 90) / 2), w = x0 + Math.max(950, w1) + 240 * (n / 2 - 1) >= x1 - 550 ? Math.min(w1, 950) : w1, ld = Math.max(950, w), k = n / 2 - 1, g = Math.min(290, Math.max(240, (x1 - x0 - ld - 750) / k)), xe = x0 + ld + g * k, h = [x0 - 20, z0 - 20, xe + 30, z0 + 2 * w + 90]; // площадка в начале, вход в конце
  return { hole: rot ? [h[1], h[0], h[3], h[2]] : h, h, rot, ok: xe < x1 - 550 && w > 850, r, n, rs, w, g, k, x0, z0, ld, xe };
}
export function buildStair(ctx, s, y, H, next, yFoot = y) { // next: выше начинается следующий марш, проход к нему не закрываем
  const { rs, w, g, k, x0, z0, ld, xe, n, rot } = s, P = ([a, b, c]) => rot ? [c, b, a] : [a, b, c], X = rot ? [0, 0, 1] : [1, 0, 0], o = { stage: 11, layer: 'inner', kind: 'bar' }, bm = (a, b, ...q) => beam(P(a), P(b), ...q), yl = y + rs * n / 2, zA = z0 + w + 70, zB = z0, xs = x0 + ld;
  if (!s.ok) ctx.warn('Лестница не помещается в комнату: сделайте её длиннее или шире'); if (Math.abs(2 * rs + g - 630) > 45) ctx.warn(`Лестница: 2h+b = ${Math.round(2 * rs + g)} мм, норма 600–660`);
  const step = (x, yt, z) => ctx.add({ ...o, code: 'СТУ', name: 'Ступень', mat: 'larch', sec: [40, Math.round(g + 30)], g: bm([x, yt - 20, z], [x, yt - 20, z + w], X, 40, Math.round(g + 30)) });
  const string = (dir, xa, ya, z) => { const L = g * k, R = rs * k, c = Math.min(L, L * (260 / Math.max(260, R))), q = dir > 0 ? [[0, -40], [c, -40], [L, R - 300], [L, R - 40]] : [[0, -40], [-L, R - 40], [-L, R - 300], [-c, -40]]; ctx.add({ ...o, code: 'КС', name: 'Косоур', mat: 'glulam', sec: [45, 260], L: Math.hypot(L, R), g: plate(P([xa, ya, z + (rot ? 45 : 0)]), X, UP, q, 45) }); };
  // первый марш от входа к площадке, второй обратно
  for (let i = 0; i < k; i++) { step(xe - g * (i + .5), y + rs * (i + 1), zA); step(xs + g * (i + .5), yl + rs * (i + 1), zB); }
  for (const z of [zA + 30, zA + w - 75]) string(-1, xe, y + 40, z); for (const z of [zB + 30, zB + w - 75]) string(1, xs, yl, z);
  // площадка: рама, стойки, настил
  const zE = z0 + 2 * w + 70; for (const x of [x0 + 25, xs - 25]) ctx.add({ ...o, code: 'РМП', name: 'Рама площадки', mat: 'board', sec: [45, 195], g: bm([x, yl - 40 - 98, z0], [x, yl - 40 - 98, zE], UP, 45, 195) }); for (let i = 0; i <= 3; i++) { const z = z0 + 23 + (zE - z0 - 46) * i / 3; ctx.add({ ...o, code: 'РМП', name: 'Лага площадки', mat: 'board', sec: [45, 195], g: bm([x0 + 48, yl - 40 - 98, z], [xs - 48, yl - 40 - 98, z], UP, 45, 195) }); }
  for (const x of [x0 + 50, xs - 50]) for (const z of [z0 + 50, zE - 50]) ctx.add({ ...o, code: 'СТП', name: 'Стойка площадки', mat: 'beamT', sec: [95, 95], g: bm([x, yFoot, z], [x, yl - 40 - 195, z], X, 95, 95) });
  const m = Math.round(ld / 145); for (let i = 0; i < m; i++) ctx.add({ ...o, code: 'НПЛ', name: 'Доска площадки', mat: 'larch', sec: [40, Math.round(ld / m - 3)], g: bm([x0 + ld * (i + .5) / m, yl - 20, z0], [x0 + ld * (i + .5) / m, yl - 20, zE], X, 40, Math.round(ld / m - 3)) });
  const zr = zA - 35, rail = (A, B) => { const Lr = dist(A, B), q = Math.max(1, Math.ceil(Lr / 1100)), h = 950; for (let i = 0; i <= q; i++) { const a = add(A, mul(sub(B, A), i / q)); ctx.add({ ...o, code: 'СПЛ', name: 'Стойка перил лестницы', mat: 'larch', sec: [45, 45], g: bm(a, add(a, [0, h, 0]), X, 45, 45) }); } ctx.add({ ...o, code: 'ПРЛ', name: 'Поручень лестницы', mat: 'larch', sec: [45, 70], g: bm(add(A, [0, h + 20, 0]), add(B, [0, h + 20, 0]), UP, 70, 40) }); };
  rail([xe - 60, y + rs, zr], [xs + 60, yl, zr]); const y2 = y + H; rail([xs + 40, yl + rs, zr], [xe - 60, y2, zr]); const zh = s.h[3] + 45, xh = s.h[2] + 45; rail([x0 + 40, y2, zh], [xh, y2, zh]); if (!next) rail([xh, y2, zh], [xh, y2, zA + 0]);
}

// Балкон второго этажа перед фасадом: прогон на колоннах, лаги на стене и прогоне
export function balcony(ctx, p, y, d) {
  const { L } = p, W0 = p.W, yt = y - 25, h = 195, z0 = L + 62 + (p.ext?.t || 0), z1 = L + d, G = ctx.gnd || (() => -450), o = { stage: 11, layer: 'deck', kind: 'bar', mat: 'larch' }, zb = z1 - 120, yb = yt - 27 - h;
  let S = [[0, W0]]; for (const b of baysOf(p)) if (b.side === 'front') S = S.flatMap(([q, r]) => [[q, Math.min(r, b.at - b.r - 130)], [Math.max(q, b.at + b.r + 130), r]].filter(k => k[1] - k[0] > 1200));
  for (const [xa, xb] of S) { const W = xb - xa, n = Math.max(1, Math.ceil(W / 6200)), hb = W / n > 5000 ? 360 : W / n > 3500 ? 280 : 200;
    for (let k = 0; k < n; k++) ctx.add({ ...o, mat: 'glulam', code: 'ПРБ', name: 'Прогон балкона', sec: [140, hb], g: beam([xa + W * k / n, yb - hb / 2, zb], [xa + W * (k + 1) / n, yb - hb / 2, zb], UP, 140, hb) });
    for (let k = 0; k <= n; k++) { const x = Math.max(xa + 80, Math.min(xb - 80, xa + W * k / n)), g = G(x, zb), bt = isSlab(p.found) ? g + 20 : -195; if (isSlab(p.found)) ctx.add({ stage: 1, layer: 'found', kind: 'pour', code: 'ФТ', name: 'Столбчатый фундамент под колонну', mat: 'conc', main: true, g: flat([[x - 300, zb - 300], [x + 300, zb - 300], [x + 300, zb + 300], [x - 300, zb + 300]], g - 700, 720) }); else pileAt(ctx, x, zb, -195, g); ctx.add({ ...o, stage: 3, mat: 'glulam', code: 'КЛН', name: 'Колонна балкона', sec: [140, 140], g: beam([x, bt, zb], [x, yb - hb, zb], X, 140, 140) }); }
    ctx.add({ ...o, code: 'ОПБ', name: 'Опорный брус балкона на стене', sec: [T, h], g: beam([xa, yb + h / 2, z0 - T / 2 + 12], [xb, yb + h / 2, z0 - T / 2 + 12], UP, T, h) });
    const c = Math.ceil((W - T) / 400); for (let i = 0; i <= c; i++) { const x = xa + T / 2 + (W - T) * i / c; ctx.add({ ...o, code: 'ЛБК', name: 'Лага балкона', sec: [T, h], g: beam([x, yb + h / 2, z0 + 12], [x, yb + h / 2, z1], UP, T, h) }); }
    for (let z = z0; z + 140 <= z1 + 1; z += 145) { const q = Math.ceil(W / 5900); for (let k = 0; k < q; k++) ctx.add({ ...o, code: 'ДТ', name: 'Террасная доска', sec: [27, 140], g: beam([xa + W * k / q, yt - 13.5, z + 70], [xa + W * (k + 1) / q, yt - 13.5, z + 70], Z, 27, 140) }); }
    const R = (a, b) => railing(ctx, a, b, 1100, p.grail); R([xa + 40, yt, z0 + 40], [xa + 40, yt, z1 - 45]); R([xa + 40, yt, z1 - 45], [xb - 40, yt, z1 - 45]); R([xb - 40, yt, z1 - 45], [xb - 40, yt, z0 + 40]);
    ctx.item({ name: 'Анкеры балкона через стену, гидроизоляция примыкания', mat: 'steel', qty: Math.ceil(W / 600), unit: 'шт', price: 420, stage: 11 }); ctx.ops.joist.push({ span: W / n - 140, h: hb, b: 140, step: d / 2, live: 3, tag: 'balcb' }); }
  ctx.ops.joist.push({ span: d - 180, h, step: 400, live: 3, tag: 'balc' });
}
void bbox2; void flat;

// Правка планировки: сдвинуть сторону комнаты вместе со всеми соседями на этой линии. Несущую линию двигаем на всех этажах
export function moveEdge(p, f, ax, c, d, min = 900) {
  const R = roomsOf(p), [s, l] = ax === 'x' ? ['z', 'd'] : ['x', 'w'], bear = lay(p).some(w => w.f === f && w.ax === ax && w.bear && Math.abs(w.c - c) < E), lim = ax === 'x' ? p.L : p.W; if (c < E || c > lim - E) return false;
  const next = R.map(r => { if (r.f !== f && !bear) return r; const q = { ...r }; if (Math.abs(r[s] - c) < E) { q[s] += d; q[l] -= d; } else if (Math.abs(r[s] + r[l] - c) < E) q[l] += d; return q; });
  if (next.some(r => r.w < min || r.d < min)) return false; p.rooms = next.map(({ i, ...r }) => r); return true;
}

// ---------- Дуги и полукруглые эркеры ----------
// Дуговая перегородка: { f, n, cx, cz, r, a0, a1, door } — углы в градусах, 0 вправо, 90 назад (от фасада), против часовой в плане
const D2 = Math.PI / 180, ARC = 95;
export function arcWall(ctx, m, a, i, y, H) {
  const p = m.p, r = a.r, D = ARC, id = `f${a.f || 0}-arc${i + 1}`, side = 'arc' + (i + 1), full = Math.abs(a.a1 - a.a0) >= 359.5, a0 = a.a0 * D2, a1 = full ? a0 + 2 * Math.PI : a.a1 * D2, P = (t, q) => [a.cx + q * Math.cos(t), a.cz - q * Math.sin(t)], base = { wall: id, stage: a.f ? 5 : 3, layer: 'frame' };
  if (r < 850) ctx.warn(`${a.n || 'Дуговая стена'}: радиус меньше 0,85 м не согнуть, увеличьте`);
  const parts = []; let cuts = [];
  if (a.door != null) { const dw = a.dw || 800, c = dw + 300, h = Math.asin(Math.min(1, c / 2 / r)); let t = a.door * D2; while (t < a0) t += 2 * Math.PI; while (t > a1 && t - 2 * Math.PI > a0) t -= 2 * Math.PI; if (!full) t = Math.max(a0 + h, Math.min(a1 - h, t)); const h2 = Math.asin(Math.min(1, (c / 2 + 3) / (r - D / 2))); cuts = [t - h2, t + h2];
    const N = [Math.cos(t), 0, -Math.sin(t)], U = [-N[2], 0, N[0]].map((v, k) => k === 1 ? 0 : v), Un = [N[2], 0, -N[0]], rc = r * Math.cos(h), Q = add([a.cx, y, a.cz], mul(N, rc + D / 2)), O = add(Q, mul(Un, -c / 2)), ne = ctx.env.length, np = ctx.parts.length, nh = ctx.ops.header.length; void U;
    const w = makeWall({ id, side, floor: a.f || 0, O, U: Un, outline: [[0, 0], [c, 0], [c, H], [0, H]], sys: 'frame', D, step: 600, stage: base.stage, clad: 'none', inner: false, insul: false, warn: s => ctx.warn(s), trib: 0, q: .5, openings: [{ wall: side, type: a.dw ? 'hole' : 'di8', u: c / 2, floor: a.f || 0, ...(a.dw ? { w: a.dw, h: 2300 } : {}) }] }); buildWall(ctx, w); ctx.env.length = ne; ctx.ops.header.length = nh; ctx.parts.push(...ctx.parts.splice(np).filter(x => x.layer !== 'skin'));
    const holes = (w.ops || []).map(o => [o.u0, o.v0, o.u1, o.v1]); for (const n of [0, -D - 12.5]) for (const s of tiles(w.outline, holes, 1200, 2500)) ctx.add({ wall: id, stage: 11, code: 'ГКЛ', name: 'Обшивка перегородки', mat: 'gyps', kind: 'sheet', layer: 'inner', g: plate(w.at(0, 0, n), Un, UP, s, 12.5) }); }
  if (cuts.length) { if (full) parts.push([cuts[1], cuts[0] + 2 * Math.PI]); else parts.push([a0, cuts[0]], [cuts[1], a1]); } else parts.push([a0, a1]);
  for (const [t0, t1] of parts) { const len = r * (t1 - t0); if (len < 120) continue;
    // обвязка из двух слоёв фанеры, вырезанной по дуге; стыки слоёв вразбежку
    for (const [v, lay] of [[0, 0], [18, 1], [H - 36, 0], [H - 18, 1]]) { const mx = Math.min(1.1, 2 * Math.asin(Math.min(.95, 1150 / (r + D / 2)))), n = Math.max(1, Math.ceil((t1 - t0) / mx)), ed = [t0]; for (let k = 1; k < n; k++) ed.push(t0 + (t1 - t0) * (k + (lay ? -.35 : 0)) / n); ed.push(t1);
      for (let k = 0; k + 1 < ed.length; k++) { const s = Math.max(2, Math.ceil((ed[k + 1] - ed[k]) / .1)), A = j => ed[k] + (ed[k + 1] - ed[k]) * j / s, l = [...Array.from({ length: s + 1 }, (_, j) => P(A(j), r + D / 2)), ...Array.from({ length: s + 1 }, (_, j) => P(A(s - j), r - D / 2))]; ctx.add({ ...base, kind: 'sheet', code: 'ОВД', name: 'Обвязка дуговая, фанера 18 мм', mat: 'ply', g: flat(l, y + v, 18) }); } }
    const n = Math.max(1, Math.ceil(len / 300)), th = 13; for (let k = 0; k <= n; k++) { const t = t0 + (t1 - t0) * k / n + (k ? k === n ? -T / 2 / r : 0 : T / 2 / r), q = P(t, r), N = [Math.cos(t), 0, -Math.sin(t)]; ctx.add({ ...base, kind: 'bar', code: 'СТД', name: 'Стойка дуговой стены', mat: 'board', sec: [T, D], g: beam([q[0], y + 36, q[1]], [q[0], y + H - 36, q[1]], N, T, D) }); }
    for (let k = 0; k < n; k++) for (const [ra, nm] of [[r + D / 2, 1], [r - D / 2 - th, 0]]) { const b0 = t0 + (t1 - t0) * k / n, b1 = t0 + (t1 - t0) * (k + 1) / n; const rv = nm ? ra / Math.cos((b1 - b0) / 2) + .5 : ra - .5, Q0 = P(b0, rv), Q1 = P(b1, rv), c = Math.hypot(Q1[0] - Q0[0], Q1[1] - Q0[1]), Uc = [(Q1[0] - Q0[0]) / c, 0, (Q1[1] - Q0[1]) / c]; ctx.add({ wall: id, stage: 11, layer: 'inner', kind: 'panel', code: 'ГКГ', name: 'Гибкий гипсокартон 2×6,5 мм', mat: 'gypsf', g: plate([Q0[0], y, Q0[1]], Uc, UP, [[0, 0], [c, 0], [c, H], [0, H]], th) }); }
    if (p.insul) ctx.item({ name: 'Звукоизоляция дуговой стены', mat: 'wool', qty: len * H * .08 / 1e9 * 1000, unit: 'м³', stage: 8 }); }
}
// Полукруглый эркер: { side, at, r, floors, n граней } — at от левого заднего угла вдоль фасада
export const baysOf = p => (p.bays || []).map((b, i) => { const lim = ['front', 'back'].includes(b.side) ? p.W : p.L, r = Math.min(b.r, lim / 2 - 250), at = Math.max(r + 200, Math.min(lim - r - 200, b.at)); return { n: Math.max(5, Math.min(9, Math.round(Math.PI * r / 1300))), floors: 1, ...b, r, at, i, w: Math.min(2 * r - 800, 5600) }; });
export const bayHole = (p, side, f) => baysOf(p).filter(b => b.side === side && f < b.floors).map(b => ({ wall: side, type: 'hole', floor: f, w: b.w, h: Math.min(2500, p.H - 560), u: side === 'back' ? p.W - b.at : side === 'right' ? p.L - b.at : b.at, bay: 1 }));
const frameOf = (p, b) => b.side === 'front' ? { O: [b.at, p.L], U: [1, 0], N: [0, 1] } : b.side === 'back' ? { O: [b.at, 0], U: [-1, 0], N: [0, -1] } : b.side === 'left' ? { O: [0, b.at], U: [0, 1], N: [-1, 0] } : { O: [p.W, b.at], U: [0, -1], N: [1, 0] };
export const bayPoly = (p, b, dr = 0, d0 = 0) => { const F = frameOf(p, b), q = (u, n) => [F.O[0] + F.U[0] * u + F.N[0] * n, F.O[1] + F.U[1] * u + F.N[1] * n], R = b.r + dr, l = Array.from({ length: b.n + 1 }, (_, k) => { const t = Math.PI * k / b.n; return [-R * Math.cos(t), R * Math.sin(t)]; }); if (d0) { const s = Math.sqrt(Math.max(1, R * R - d0 * d0)); return [[-s, d0], ...l.filter(v => v[1] > d0 + 1), [s, d0]].map(v => q(...v)); } return l.map(v => q(...v)); };
export function bay(ctx, m, b, f, y, H, tools) {
  const p = m.p, D = 145, V = bayPoly(p, b), n = b.n, h = Math.PI / 2 / n, kk = D * Math.tan(h), side = 2 * b.r * Math.sin(h), last = f === b.floors - 1; if (last && f === (p.floors || 1) - 1 && b.side === 'back' && p.form === 'flat') H -= 295;
  for (let k = 0; k < n; k++) { const A = V[k], B = V[k + 1], U = norm([B[0] - A[0], 0, B[1] - A[1]]), sd = `bay${b.i + 1}.${k + 1}`, ops = m.openings.filter(o => o.wall === sd && (o.floor || 0) === f), door = b.door === k + 1 && !f;
    const w = makeWall({ id: `f${f}-${sd}`, side: sd, floor: f, O: [A[0], y, A[1]], U, outline: [[kk, 0], [side - kk, 0], [side - kk, H], [kk, H]], sys: b.solid ? 'frame' : 'glass', D, step: 400, stage: f ? 5 : 3, clad: p.clad, inner: p.inner, insul: p.insul, tint: p.tint, warn: s => ctx.warn(s), trib: b.r / 2, q: lineLoad(p, ctx.Sg ?? 1, b.r / 2, b.floors - 1 - f), openings: [...ops, ...(door ? [{ wall: sd, type: 'd9g', u: side / 2, floor: 0 }] : [])] }); buildWall(ctx, w); }
  const F = frameOf(p, b), a = h; for (let k = 0; k <= n; k++) { const v = V[k], R = norm([v[0] - F.O[0], 0, v[1] - F.O[1]]), Xk = norm([R[2], 0, -R[0]]), Y = cr(UP, Xk); let l = cor(D, a); const sg = dot2(Y, R) < 0 ? -1 : 1; l = l.map(([s, t]) => [s, t * sg]); const pt = ([s, t]) => [v[0] + Xk[0] * s + Y[0] * t, v[1] + Xk[2] * s + Y[2] * t]; let q = l.map(pt); if (k === 0 || k === n) { const nz = ([x, z]) => (x - F.O[0]) * F.N[0] + (z - F.O[1]) * F.N[1]; q = clipN(q, nz, 14); } if (q.length > 2 && Math.abs(ar(q)) > 400) ctx.add({ stage: f ? 5 : 3, layer: 'frame', kind: 'bar', wall: `f${f}-bay${b.i + 1}.${Math.min(n, k + 1)}`, code: 'УГ', name: 'Угловая стойка эркера, фигурная', mat: 'glulam', sec: [Math.round(2 * kk), D], shp: 1, g: flat(q, y, H) }); }
  if (last) { const yT = y + H, rp = bayPoly(p, b, 120, 95), n0 = ctx.ops.joist.length, dir = ['front', 'back'].includes(b.side) ? 'z' : 'x', jh = 195; tools.floorDeck(ctx, bayPoly(p, b, 0, 90), yT, { stage: 6, dir, h: jh, insul: p.insul, sheet: 'osb22', name: 'Балка крыши эркера', tag: 'bay' }); ctx.ops.joist.length = n0; ctx.ops.rafter.push({ span: b.r, pitch: 0, h: jh, step: 400 });
    ctx.add({ stage: 7, layer: 'cover', kind: 'panel', code: 'КР', name: 'Мембрана крыши эркера', mat: 'membrane', g: flat(rp, yT + jh + 22, 12) }); ctx.item({ name: 'Клиновидный утеплитель, уклон крыши эркера', mat: 'wool', qty: Math.PI * b.r * b.r / 2e6 * .06, unit: 'м³', stage: 7 }); }
  if (b.void && !last) for (let k = 0; k < n; k++) { const q = b.r - D / Math.cos(h), W2 = v => [F.O[0] + (v[0] - F.O[0]) * q / b.r, F.O[1] + (v[1] - F.O[1]) * q / b.r]; ctx.add({ stage: 4, layer: 'frame', kind: 'bar', code: 'РГК', name: 'Кольцевой ригель эркера', mat: 'glulam', sec: [D, Math.round(tools.fh)], L: side, shp: 1, g: flat([V[k], V[k + 1], W2(V[k + 1]), W2(V[k])], y + H, tools.fh) }); }
  if (last && b.deck && (p.floors || 1) > b.floors) bayDeck(ctx, p, b, y + H + tools.fh - 25);
  if (!(b.void && f)) ctx.env.push({ kind: 'floor', area: Math.PI * b.r * b.r / 2e6 * (n * Math.sin(Math.PI / n) / Math.PI), insul: p.insul, D: 195, up: f });
}
const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot2 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], ar = l => l.reduce((s, q, i) => { const r = l[(i + 1) % l.length]; return s + q[0] * r[1] - q[1] * r[0]; }, 0) / 2;
const clipN = (l, f, v) => { const o = []; l.forEach((a, i) => { const b = l[(i + 1) % l.length], p = f(a) - v, q = f(b) - v; if (p >= 0) o.push(a); if (p >= 0 !== q >= 0) { const t = p / (p - q); o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }); return o; };
const cor = (D, a) => { const k = D * Math.tan(a), c = Math.cos(a), s = Math.sin(a); return [[0, 0], [k * c, -k * s], [0, -D / c], [-k * c, -k * s]]; };

// Терраса перед фасадом: настил обходит эркеры первого этажа. tl, tr — продолжение влево и вправо, ts — середина ступеней, tw — их ширина
export function deckAround(ctx, p, y0) {
  const { W, L } = p, x0 = -(p.tl || 0), x1 = W + (p.tr || 0), z0 = L + 90 + (p.ext?.t || 0), z1 = L + p.terrace, yt = y0 - 20, h = 145, o = { stage: 11, layer: 'deck', kind: 'bar', mat: 'larch' }, G = ctx.gnd || (() => -250), low = Math.min(G(x0, z1), G(x1, z1), G((x0 + x1) / 2, z1)) > yt - 27 - h - 180;
  const B = baysOf(p).filter(b => b.side === 'front').map(b => ({ ...b, R: b.r + 75 })), cutX = z => B.map(b => { const d = z - L; return d < b.R ? [b.at - Math.sqrt(b.R * b.R - d * d), b.at + Math.sqrt(b.R * b.R - d * d)] : null; }).filter(Boolean), minus = (a, b, H) => { let S = [[a, b]]; for (const [u, v] of H) S = S.flatMap(([q, r]) => v <= q || u >= r ? [[q, r]] : [[q, u], [v, r]].filter(k => k[1] - k[0] > 120)); return S; };
  for (let z = z0; z + 140 <= z1 + 1; z += 145) for (const [a, b] of minus(x0, x1, cutX(z))) { const k = Math.ceil((b - a) / 5950); for (let j = 0; j < k; j++) ctx.add({ ...o, code: 'ДТ', name: 'Террасная доска', sec: [27, 140], g: beam([a + (b - a) * j / k, yt - 13.5, z + 70], [a + (b - a) * (j + 1) / k, yt - 13.5, z + 70], Z, 27, 140) }); }
  const n = Math.ceil((x1 - x0 - T) / 450); let pads = 0; for (let i = 0; i <= n; i++) { const x = x0 + T / 2 + (x1 - x0 - T) * i / n, s = Math.max(z0, ...B.map(b => Math.abs(x - b.at) < b.R ? L + Math.sqrt(b.R * b.R - (x - b.at) ** 2) + 60 : 0)); if (z1 - s < 200) continue; pads += Math.ceil((z1 - s) / 700) + 1; ctx.add({ ...o, code: 'ЛТ', name: 'Лага террасы', sec: [T, h], g: beam([x, yt - 27 - h / 2, s], [x, yt - 27 - h / 2, z1], UP, T, h) }); }
  if (low) ctx.item({ name: 'Регулируемые опоры террасы на бетонных плитках', mat: 'screw', qty: pads, unit: 'шт', price: 390, stage: 11 }); else { const nx = Math.ceil((x1 - x0) / 2400), nz = Math.max(1, Math.ceil((z1 - z0 - 400) / 2200)); for (let j = 0; j <= nz; j++) { const z = z0 + 250 + (z1 - z0 - 400) * j / nz; for (const [a, b] of minus(x0, x1, cutX(z))) ctx.add({ ...o, code: 'ТР', name: 'Прогон террасы', sec: [95, h], g: beam([a, yt - 27 - h * 1.5, z], [b, yt - 27 - h * 1.5, z], UP, 95, h) }); for (let i = 0; i <= nx; i++) { const x = x0 + 100 + (x1 - x0 - 200) * i / nx; if (!cutX(z).some(q => x > q[0] - 100 && x < q[1] + 100)) pileAt(ctx, x, z, yt - 27 - h * 2, G(x, z)); } } }
  const cx = p.ts ?? (x0 + x1) / 2, sw = Math.min(p.tw || 1600, x1 - x0 - 400), hh = yt - G(cx, z1); if (ctx.onTop) return; if (p.tw !== 0) porch(ctx, [cx, 0, z1], X, Z, sw, yt + 20, { land: 0 });
  if (hh > 600) { const R = (a, b) => railing(ctx, a, b, 1000, p.grail); R([x0 + 40, yt, z0], [x0 + 40, yt, z1 - 45]); R([x1 - 40, yt, z0], [x1 - 40, yt, z1 - 45]); R([x0 + 40, yt, z1 - 45], [cx - sw / 2 - 40, yt, z1 - 45]); R([cx + sw / 2 + 40, yt, z1 - 45], [x1 - 40, yt, z1 - 45]); }
}

// Терраса на крыше эркера: настил по кругу и ограждение
function bayDeck(ctx, p, b, yt) {
  const F = frameOf(p, b), V = bayPoly(p, b, 100, 95), N = [F.N[0], F.N[1]], f = q => (q[0] - F.O[0]) * N[0] + (q[1] - F.O[1]) * N[1], g = q => -f(q);
  for (let d = 95; d < b.r + 100; d += 145) { let q = clipN(clipN(V, f, d), g, -(d + 140)); if (q.length < 3 || Math.abs(ar(q)) < 9000) continue; const us = q.map(v => (v[0] - F.O[0]) * F.U[0] + (v[1] - F.O[1]) * F.U[1]), lo = Math.min(...us), hi = Math.max(...us), k = Math.ceil((hi - lo) / 5900), u = v => (v[0] - F.O[0]) * F.U[0] + (v[1] - F.O[1]) * F.U[1]; for (let j = 0; j < k; j++) { const c = k < 2 ? q : clipN(clipN(q, u, lo + (hi - lo) * j / k), v => -u(v), -(lo + (hi - lo) * (j + 1) / k)); if (c.length > 2) ctx.add({ stage: 11, layer: 'deck', kind: 'bar', mat: 'larch', code: 'ДТ', name: 'Террасная доска, концы по дуге', sec: [27, 140], L: (hi - lo) / k, shp: 1, g: flat(c, yt - 27, 27) }); } }
  const R = bayPoly(p, b, 30, 110); for (let k = 0; k + 1 < R.length; k++) railing(ctx, [R[k][0], yt, R[k][1]], [R[k + 1][0], yt, R[k + 1][1]], 1100, p.grail);
  ctx.item({ name: 'Регулируемые опоры настила на кровле', mat: 'screw', qty: Math.ceil(Math.PI * b.r * b.r / 2e6 * 3.2), unit: 'шт', price: 390, stage: 11 });
}
// Эксплуатируемая крыша: настил на опорах, ограждение и мостик к соседнему объёму. rd: { bs: 'left'|'right', bz, bw, bl }
export function roofDeck(ctx, p, yR, hut) {
  const rd = p.roofdeck, { W, L } = p, yt = yR + flatUp(p)(L) + p.rh + 150, x0 = 60, x1 = W - 60, z0 = 60, z1 = L - 60, o = { stage: 11, layer: 'deck', kind: 'bar', mat: 'larch' }, R = (a, b) => railing(ctx, [a[0], yt, a[1]], [b[0], yt, b[1]], 1100, p.grail);
  const run = (a, b, z) => { const k = Math.ceil((b - a) / 5950); for (let j = 0; j < k; j++) ctx.add({ ...o, code: 'ДТ', name: 'Террасная доска', sec: [27, 140], g: beam([a + (b - a) * j / k, yt - 13.5, z + 70], [a + (b - a) * (j + 1) / k, yt - 13.5, z + 70], Z, 27, 140) }); };
  const bz0 = rd.bl ? rd.bz - rd.bw / 2 : 0, bz1 = rd.bl ? rd.bz + rd.bw / 2 : 0, lf = rd.bs !== 'right'; for (let z = z0; z + 140 <= z1; z += 145) { const br = rd.bl && z >= bz0 && z + 140 <= bz1, A = br && lf ? -rd.bl : x0, B = br && !lf ? W + rd.bl : x1, h = hut?.out; if (h && z + 140 > h[1] - 70 && z < h[3] + 70) { if (h[0] - 70 - A > 150) run(A, h[0] - 70, z); if (B - h[2] - 70 > 150) run(h[2] + 70, B, z); } else run(A, B, z); }
  for (let i = 0, n = Math.ceil((W - 165) / 450); i <= n; i++) { const x = x0 + 25 + (x1 - x0 - 50) * i / n; const h = hut?.out; for (const [s, e] of h && x > h[0] - 95 && x < h[2] + 95 ? [[z0, h[1] - 70], [h[3] + 70, z1]] : [[z0, z1]]) if (e - s > 120) ctx.add({ ...o, code: 'ЛТ', name: 'Лага настила на крыше', sec: [45, 70], g: beam([x, yt - 27 - 35, s], [x, yt - 27 - 35, e], UP, 45, 70) }); }
  ctx.item({ name: 'Регулируемые опоры настила на кровле', mat: 'screw', qty: Math.ceil(W * L / 1e6 * 3.2), unit: 'шт', price: 390, stage: 11 }); ctx.ops.joist.push({ span: Math.max(...spansOf(p, bearLines(p, (p.floors || 1) - 1))), h: p.rh, step: p.step, live: 3, tag: 'roofd' });
  const a = x0 + 40, b = x1 - 40, c = z0 + 40, d = z1 - 40; R([a, d], [b, d]); R([b, c], [a, c]); for (const [x, on] of [[a, lf], [b, !lf]]) if (rd.bl && on) { R([x, c], [x, bz0 - 20]); R([x, bz1 + 20], [x, d]); } else R([x, c], [x, d]);
  if (rd.bl) { const e = lf ? [-rd.bl, -30] : [W + 30, W + rd.bl]; for (const z of [bz0 + 45, (bz0 + bz1) / 2, bz1 - 45]) ctx.add({ ...o, mat: 'glulam', code: 'БМ', name: 'Балка мостика', sec: [95, 195], g: beam([e[0], yt - 27 - 97.5, z], [e[1], yt - 27 - 97.5, z], UP, 95, 195) }); for (const z of [bz0 + 40, bz1 - 40]) R([e[0] + 30, z], [e[1] - 30, z]); ctx.item({ name: 'Опорные столики мостика на стенах двух корпусов', mat: 'steel', qty: 6, unit: 'шт', price: 2900, stage: 11 }); ctx.ops.joist.push({ span: rd.bl, h: 195, b: 95, step: rd.bw / 2, live: 3, tag: 'balcb' }); }
}
// Дуговая лестница внутри эркера со вторым светом
export function spiral(ctx, p, b, y, H) {
  const F = frameOf(p, b), h = Math.PI / 2 / b.n, ro = b.r * Math.cos(h) - 145 - 60, w = Math.min(1100, ro - 900), ri = ro - w, rm = (ro + ri) / 2, n = Math.ceil(H / 178), rs = H / n, k = n - 1, da = 272 / rm, t1 = Math.PI - .16, t0 = t1 - da * k, Q = (t, r, d = 0) => [F.O[0] - F.U[0] * r * Math.cos(t) + F.N[0] * (r * Math.sin(t) + d), F.O[1] - F.U[1] * r * Math.cos(t) + F.N[1] * (r * Math.sin(t) + d)], o = { stage: 11, layer: 'inner', kind: 'bar' }, st = { stage: 11, layer: 'inner', kind: 'item', qty: 1, unit: 'шт', mat: 'steel' };
  if (t0 < .45) ctx.warn('Дуговая лестница длиннее эркера: увеличьте радиус или уменьшите высоту этажа');
  const vp = (a, b2, v, tk, x) => { const d = [b2[0] - a[0], 0, b2[1] - a[1]], l = Math.hypot(d[0], d[2]), U = mul(d, 1 / l), q = v(l); if (q.length > 2 && Math.abs(ar(q)) > 500) ctx.add({ ...x, g: plate([a[0], 0, a[1]], U, UP, ar(q) < 0 ? [...q].reverse() : q, tk) }); };
  for (let i = 0; i < k; i++) { const a = t0 + da * i, c = a + da, yb = y + rs * (i + 1) - 40, nz = r => a - 25 / r; ctx.add({ ...o, code: 'СТД', name: 'Ступень забежная, щит', mat: 'larch', sec: [40, Math.round(ro * da + 25)], L: w, shp: 1, g: flat([Q(nz(ri), ri), Q(nz(ro), ro), Q(c - .002, ro), Q(c - .002, ri)], yb, 40) });
    for (const r of [ri + 70, ro - 70]) vp(Q(a, r), Q(c, r), l => clipN([[0, yb - rs - 220], [l, yb - 220], [l, yb - 1], [0, yb - rs - 1]], q => q[1], y + 1), 12, { ...st, code: 'КСС', name: 'Косоур стальной 12 мм, звено', price1: Math.round(Math.hypot(r * da, rs) / 1000 * .22 * 94 * 160) });
    if (i % 2 === 0 && i + 1 < k + 1) { const e = Math.min(t1, a + 2 * da), l2 = (e - a) / da; ctx.add({ ...o, code: 'СПЛ', name: 'Стойка перил лестницы', mat: 'larch', sec: [45, 45], g: beam([Q(a + .03, ri + 35)[0], yb + 40, Q(a + .03, ri + 35)[1]], [Q(a + .03, ri + 35)[0], yb + 1040, Q(a + .03, ri + 35)[1]], X, 45, 45) });
      vp(Q(a + .055, ri + 35), Q(e, ri + 35), l => [[0, yb + 140], [l, yb + 140 + rs * (l2 - .3)], [l, yb + 960 + rs * (l2 - .3)], [0, yb + 960]], 10, { stage: 11, layer: 'inner', kind: 'panel', code: 'СТО', name: 'Стекло ограждения лестницы, закалённое', mat: 'glassr' });
      for (const r of [ri + 35, ro - 25]) { const A = Q(a, r), B = Q(e, r); ctx.add({ ...o, code: 'ПРЛ', name: 'Поручень лестницы', mat: 'larch', sec: [45, 70], g: beam([A[0], yb + 1060, A[1]], [B[0], yb + 1060 + rs * l2, B[1]], UP, 70, 40) }); } } }
  for (const i of [Math.round(k * .3), Math.round(k * .62), k - 1]) for (const r of [ri + 70, ro - 70]) { const q = Q(t0 + da * i, r), yt = y + rs * i - 40 - 224; ctx.add({ ...st, code: 'СТС', name: `Стойка лестницы, труба 80×80, ${Math.round(yt - y)} мм`, price1: Math.round((yt - y) / 1000 * 9.2 * 160), g: beam([q[0], y, q[1]], [q[0], yt, q[1]], X, 80, 80) }); }
  const y2 = y + H, m = 20; ctx.add({ ...o, code: 'ПЛД', name: 'Площадка дуговой лестницы, щит', mat: 'larch', sec: [40, 420], L: w, shp: 1, g: flat(clipN([Q(t1, ri), Q(t1, ro), Q(Math.PI, ro), Q(Math.PI, ri)], v => (v[0] - F.O[0]) * F.N[0] + (v[1] - F.O[1]) * F.N[1], m), y2 - 40, 40) }); ctx.item({ name: 'Кронштейны площадки и ступеней, болты М10', mat: 'steel', qty: k * 2 + 4, unit: 'шт', price: 320, stage: 11 });
  const P = u => [F.O[0] + F.U[0] * u - F.N[0] * p.D / 2, y2, F.O[1] + F.U[1] * u - F.N[1] * p.D / 2]; railing(ctx, P(-b.w / 2 + 60), P(ri - 30), 1100, p.grail);
}

// Угловые столбики и пояс между этажами: закрывают торцы стен и перекрытия снаружи
export function edging(ctx, p, y0, fh) {
  if (!p.clad || p.clad === 'none') return; const { W, L, H } = p, o = { stage: 10, layer: 'clad', kind: 'bar', trim: 1, mat: 'larch' }, n = p.floors || 1, up = flatUp(p), B = baysOf(p).filter(b => b.floors > 1);
  const em = (f, sd = 'front') => { const c = p.clads && CLADS[cladAt(p, sd, f)]?.mat; return c ? { mat: c } : {}; };
  const k0 = p.clads && skinOf(p) === 205 ? 205 : 0, ps = k0 || 80, po = k0 ? 102 : 41, br = k0 ? k0 + 2 : 66; // толстое наружное утепление: угол закрывает сплошной элемент
  for (const [x, z, sx, sz] of [[0, 0, -1, -1], [W, 0, 1, -1], [W, L, 1, 1], [0, L, -1, 1]]) for (let f = 0; f < n; f++) { const a = y0 + f * (H + fh) + (f ? 0 : 10), b = f < n - 1 ? y0 + (f + 1) * (H + fh) : y0 + f * (H + fh) + (z ? up(L) : up(0)) - 25; ctx.add({ ...o, ...em(f), code: 'УГС', name: 'Угловой столбик фасада', sec: [ps, ps], g: beam([x + sx * po, a, z + sz * po], [x + sx * po, b, z + sz * po], X, ps, ps) }); }
  if (!k0 && baseSys(p.wall) !== 'log') for (const z of [0, L]) for (const x of [0, W - p.D]) for (let f = 0; f < n; f++) { const a = y0 + f * (H + fh) + (f ? 0 : 10), b = f < n - 1 ? y0 + (f + 1) * (H + fh) : y0 + f * (H + fh) + (z ? up(L) : up(0)) - 25, w = p.D / 2, bl = z && f < n - 1 && (p.balcony > 0 || B.length || p.bays?.length) ? 260 : 0; for (const k of [0, 1]) ctx.add({ ...o, ...em(f, z ? 'front' : 'back'), code: 'НЩУ', name: 'Нащельник угла фасада', sec: [20, Math.round(w - 3)], g: beam([x + w * (k + .5), a, z + (z ? 1 : -1) * 68], [x + w * (k + .5), b - bl, z + (z ? 1 : -1) * 68], X, 20, w - 3) }); }
  if (k0) for (const z of [0, L]) for (const x of [-4, W - p.D - 62]) for (let f = 0; f < n; f++) { const w = p.D + 66, a = y0 + f * (H + fh) + (f ? 0 : 10), b = f < n - 1 ? y0 + (f + 1) * (H + fh) - fh : y0 + f * (H + fh) + (z ? up(L) : up(0)) - 25; ctx.add({ ...o, ...em(f, z ? 'front' : 'back'), code: 'НЩУ', name: 'Нащельник угла фасада', sec: [20, w], g: beam([x + w / 2, a, z + (z ? 1 : -1) * (k0 + 5)], [x + w / 2, b, z + (z ? 1 : -1) * (k0 + 5)], X, 20, w) }); }
  for (let f = 0; f + 1 < n; f++) { const y = y0 + (f + 1) * H + f * fh + fh / 2, run = (a, b, N) => { const l = dist(a, b), k = Math.ceil(l / 5900), d = norm(sub(b, a)); for (let j = 0; j < k; j++) for (const s of [-1, 1]) ctx.add({ ...o, ...em(f), code: 'ПЯС', name: 'Пояс между этажами', sec: [27, Math.round(fh / 2)], g: beam(add(add(a, [0, s * fh / 4, 0]), mul(d, l * j / k)), add(add(a, [0, s * fh / 4, 0]), mul(d, l * (j + 1) / k)), N, fh / 2, 27) }); };
    if (!p.bays?.length && (f > 0 || k0)) { const Q = f ? null : porchOf(p), e = k0 ? 0 : p.D + 2; for (const [a, b] of f || !(p.balcony > 0) && !Q ? [[e, W - e]] : Q ? [[e, Q.x0 - 155], [Q.x1 + 155, W - e]] : []) if (b - a > 100) run([a, y, L + br], [b, y, L + br], Z); } run([-br, y, 0], [-br, y, L], X); run([W + br, y, 0], [W + br, y, L], X); let S = [[p.D + 2, W - p.D - 2]]; for (const b of B) if (b.side === 'back') S = S.flatMap(([q, r]) => [[q, Math.min(r, W - (W - b.at) - b.r - 10)], [Math.max(q, b.at + b.r + 10), r]].filter(k => k[1] - k[0] > 100)); if (k0 && S.length) { S[0][0] = Math.min(S[0][0], 0) || 0; S.at(-1)[1] = W; } for (const [a, b] of S) run([a, y, -br], [b, y, -br], Z); }
}

// Обшивка фасада не заходит под стены эркера
export function trimClad(ctx, m, f, from) {
  const p = m.p; for (const b of baysOf(p)) { if (f >= b.floors) continue; const id = `f${f}-${b.side}`, F = frameOf(p, b), top = f === b.floors - 1 ? 235 : 1e4, lo = -b.r - 12, hi = b.r + 12, out = [];
    for (const q of ctx.parts.splice(from)) { if (q.wall !== id || q.layer !== 'clad' || !q.g.loops) { out.push(q); continue; } const g = q.g, N = [F.U[0], 0, F.U[1]], o = [F.O[0], 0, F.O[1]], k = dot2(g.X, N), c = dot2(sub(g.o, o), N); if (Math.abs(k) < .99) { const V = g.loops[0].map(v => c + dot2(g.Y, N) * v[1]), z = dot2(cr(g.X, g.Y), N); if (Math.min(...V, ...V.map(v => v + z * 100)) > hi || Math.max(...V) < lo) out.push(q); else if (Math.abs(g.X[1]) > .9 === false) out.push(q); continue; }
      const u = v => c + k * v[0], us = g.loops[0].map(u), a = Math.min(...us), e = Math.max(...us); if (a > hi - 1 || e < lo + 1) { out.push(q); continue; } for (const [fn, v] of [[w => -u(w), -lo], [u, hi]]) { const l = clipN(g.loops[0], fn, v); if (l.length > 2 && Math.abs(ar(l)) > 3000) out.push({ ...q, g: { ...g, loops: [l] } }); } void top; }
    ctx.parts.push(...out); }
}

// Площади комнат по осям стен с учётом дуг и эркеров. Ключ — номер комнаты в roomsOf
export function roomAreas(p) {
  const R = roomsOf(p), A = R.map(() => 0), s = 100, q = s * s / 1e6;
  for (const f of floorsOf(p)) { const F = R.map((r, k) => ({ r, k })).filter(({ r }) => r.f === f), at = (x, z) => F.find(({ r }) => x > r.x && x < r.x + r.w && z > r.z && z < r.z + r.d), arcs = (p.arcs || []).filter(a => (a.f || 0) === f), Wl = (p.walls || []).filter(w => (w.f || 0) === f).map(w => w.c).sort((a, b) => a - b);
    for (let x = s / 2; x < p.W; x += s) for (let z = s / 2; z < p.L; z += s) { let h = at(x, z); if (!h) continue; for (const a of arcs) { const o = at(a.cx, Math.max(60, Math.min(p.L - 60, a.cz))); if (!o || o.k !== h.k) continue; const an = ((Math.atan2(a.cz - z, x - a.cx) / D2 - a.a0) % 360 + 360) % 360; if (an > a.a1 - a.a0 + 6 && a.a1 - a.a0 < 359 || Math.hypot(x - a.cx, z - a.cz) < a.r) continue; if (Wl.length > 1 && x > Wl[0] && x < Wl[Wl.length - 1]) continue; const n = F.filter(({ r, k }) => k !== h.k && z > r.z && z < r.z + r.d && r.o).sort((m, l) => Math.abs(m.r.x + m.r.w / 2 - x) - Math.abs(l.r.x + l.r.w / 2 - x))[0]; if (n) h = n; } A[h.k] += q; }
    for (const b of baysOf(p)) { if (f < 0 || f >= b.floors || b.void && f) continue; const F2 = frameOf(p, b), h = at(F2.O[0] - F2.N[0] * 300, F2.O[1] - F2.N[1] * 300); if (h) A[h.k] += b.r * b.r / 2 * b.n * Math.sin(Math.PI / b.n) / 1e6; } }
  return A;
}
// Окна со стороны комнаты: подписи для чертежа, центр комнаты без эркера
export const roomMid = (p, r) => { const a = (p.arcs || []).find(a => (a.f || 0) === r.f && a.cx > r.x && a.cx < r.x + r.w && a.cz > r.z - 60 && a.cz < r.z + r.d + 60 && r.w > a.r); return a ? [a.cx, Math.max(r.z, a.cz - a.r) / 2 + Math.min(r.z + r.d, a.cz + a.r) / 2] : [r.x + r.w / 2, r.z + r.d / 2]; };
