// Чистовые полы: раскладка по рядам с переносом обрезка, подложка, клей, гидроизоляция, упаковки. Координаты те же, что у модуля до центровки.
import { plate, clipRect, bbox2, area2, ccw } from './geom.js';
import { insetLoop } from './walls.js';
import { isSlab, OPENINGS } from './catalog.js';
import { FINISH } from './materials.js';
import { hasRooms, roomsOf, lay, baysOf, bayPoly } from './rooms.js';
const FX = [1, 0, 0], FY = [0, 0, -1], WET = new Set(['bathroom', 'shower', 'wc', 'hamam', 'laundry', 'sauna', 'tech', 'steam', 'snow', 'wash', 'plunge', 'pool', 'dress']);
const box = (a, b, c, d) => [[a, b], [c, b], [c, d], [a, d]], ar = l => Math.abs(area2(l));
export const wetRoom = u => WET.has(u);
// Комнаты с контуром чистового пола
export function cells(ctx, m) {
  const p = m.p, lv = ctx.lv || [], out = [];
  if (hasRooms(m)) { const W = lay(p), D = p.D + 13; for (const r of roomsOf(p)) { const l = lv.find(q => q.f === r.f); if (!l || r.u === 'void' && r.f > 0) continue; const wa = (ax, c) => (W.find(w => w.f === r.f && w.ax === ax && Math.abs(w.c - c) < 2 && w.b > (ax === 'x' ? r.x : r.z) + 200 && w.a < (ax === 'x' ? r.x + r.w : r.z + r.d) - 200)?.D ?? -25) / 2 + 12.5, e = (ax, c, end) => c < 2 || c > end - 2 ? D : wa(ax, c);
      out.push({ i: r.i, n: r.n || 'Комната', u: r.u, f: r.f, fin: r.fin, y: l.y, hole: l.hole, ...(l.holes?.length ? { holes: l.holes } : {}), poly: box(r.x + e('z', r.x, p.W), r.z + e('x', r.z, p.L), r.x + r.w - e('z', r.x + r.w, p.W), r.z + r.d - e('x', r.z + r.d, p.L)) }); }
    for (const b of baysOf(p)) for (const l of lv) { if (l.f >= b.floors || b.void && l.f) continue; const q = bayPoly(p, b); if (!q || q.length < 3) continue; const at = b.side === 'front' ? [b.at, p.L - 300] : b.side === 'back' ? [b.at, 300] : b.side === 'left' ? [300, b.at] : [p.W - 300, b.at], r = roomsOf(p).find(r => r.f === l.f && at[0] > r.x && at[0] < r.x + r.w && at[1] > r.z && at[1] < r.z + r.d); out.push({ i: 'b' + b.i, n: `${r?.n || 'Комната'}, эркер`, u: r?.u, f: l.f, fin: r?.fin, y: l.y, poly: insetLoop(ccw(q), D) }); } }
  else if (ctx.dcells) out.push(...ctx.dcells);
  else if (ctx.cellPolys) for (const [k, q] of ctx.cellPolys.entries()) out.push({ i: 'p' + k, n: ctx.cellPolys.length > 1 ? `Зона ${k + 1}` : 'Дом', f: 0, y: lv[0]?.y ?? 0, poly: q });
  else for (const l of lv) if (l.poly) { const q = insetLoop(ccw(l.poly), (p.D || 145) + 13); out.push({ i: 'f' + l.f, n: lv.length > 1 ? `${l.f + 1} этаж` : 'Дом', f: l.f, y: l.y, hole: l.hole, poly: q }); }
  return out.filter(c => c.poly.length > 2 && ar(c.poly) > 2e5 && bbox2(c.poly).w > 300 && bbox2(c.poly).h > 300);
}
// Раскладка: ряды вдоль длинной стороны, начало ряда от обрезка прошлого ряда
export function layout(poly, F, hole) {
  const HS = !hole?.length ? [] : Array.isArray(hole[0]) ? hole : [hole];
  const b = bbox2(poly), A = (ar(poly) - HS.reduce((s, h) => { const q = clipRect(poly, ...h); return s + (q.length > 2 ? ar(q) : 0); }, 0)) / 1e6, g = F.gap || 0, out = [];
  if (F.seam) return { pcs: [poly], full: 0, A, boards: 0, waste: 0 };
  const swap = b.h > b.w, P = swap ? poly.map(([x, z]) => [z, x]) : poly, H = HS.map(h => swap ? [h[1], h[0], h[3], h[2]] : h), B = bbox2(P), W = F.w, L = F.l; let used = 0, left = 0, pj = [];
  const put = (x0, y0, x1, y1) => { const q = clipRect(P, x0 + g / 2, y0 + g / 2, x1 - g / 2, y1 - g / 2); if (q.length > 2 && ar(q) > 400) out.push(swap ? q.map(([x, z]) => [z, x]) : q); };
  if (F.n === 'Ёлка') { const cx = B.x0, cy = B.y0, S = Math.round(L / W) * W, N = Math.ceil((B.h + S) / W) + 2, M = Math.ceil((B.w + B.h + 2 * S) / (2 * S)) + 1; let n = 0; for (let i = -Math.ceil(S / W) - 1; i < N; i++) for (let k = -M; k <= M; k++) for (const r of [[i * W + 2 * S * k, i * W, i * W + S + 2 * S * k, i * W + W], [i * W - W + 2 * S * k, i * W, i * W + 2 * S * k, i * W + S]]) { const l0 = out.length; if (r[0] + cx > B.x1 || r[2] + cx < B.x0 || r[1] + cy > B.y1 || r[3] + cy < B.y0) continue; put(r[0] + cx, r[1] + cy, r[2] + cx, r[3] + cy); if (out.length > l0) n++; } return { pcs: out, boards: n, A, waste: 1 - A / (n * W * L / 1e6) }; }
  const nr = Math.ceil(B.h / W - 1e-6), tile = F.base === 'tile', y0 = tile ? B.y0 - (nr * W - B.h) / 2 : B.y0; // плитка от середины, доска от стены
  for (let k = 0; k < nr; k++) { const a = Math.max(B.y0, y0 + k * W), c = Math.min(B.y1, y0 + (k + 1) * W), row = clipRect(P, B.x0 - 1, a, B.x1 + 1, c); if (row.length < 3) continue; const rb = bbox2(row); let S = [[rb.x0, rb.x1]]; for (const h of H) if (a < h[3] && c > h[1]) S = S.flatMap(([u, v]) => h[2] <= u || h[0] >= v ? [[u, v]] : [[u, h[0]], [h[2], v]].filter(q => q[1] - q[0] > 40));
    if (F.roll) { for (const [u, v] of S) { put(u, a, v, c); used += (v - u) / L; } continue; }
    const jo = []; for (const [u, v] of S) { let x = u; if (tile) { const n0 = Math.ceil((v - u) / L), o = (n0 * L - (v - u)) / 2, off = k % 2 && F.l !== F.w ? L / 2 : 0; for (let q = u - o - off; q < v; q += L) if (q + L > u + 5) { put(Math.max(u, q), a, Math.min(v, q + L), c); used++; } continue; }
      let first = left >= 300 && !pj.some(j => Math.abs(j - (u + left)) < 250) ? left : 0; if (!first) { used++; const w = v - u, want = (k % 3) * L / 3 + (L % 7); first = L; if (pj.some(j => Math.abs(j - (u + L)) < 250) && w > L) first = Math.max(300, L - Math.max(300, want || 400)); left = L - first; } else left = 0;
      while (x < v - 1) { const e = Math.min(v, x + first); put(x, a, e, c); if (e < v) { jo.push(e); x = e; used++; first = L; } else { const rest = x + first - v; if (rest > left) left = rest; x = v; } } }
    pj = jo; }
  return { pcs: out, boards: F.roll ? 0 : used, roll: F.roll ? used * L / 1000 : 0, A, waste: Math.max(0, 1 - A / (used * W * L / 1e6)) };
}
const BASE = { cork3: [['Подложка пробковая 3 мм', 'м²', 1.05, 260]], xps3: [['Подложка под ламинат 3 мм', 'м²', 1.05, 95]], xps1: [['Подложка под кварцвинил 1,5 мм', 'м²', 1.05, 160]], glue: [['Клей и грунт под чистовой пол', 'кг', 1.3, 420]], ply: [['Фанера 12 мм под массив', 'м²', 1.08, 780], ['Паркетный клей и саморезы', 'кг', 1.2, 420]], tile: [['Плиточный клей С2', 'кг', 5, 42], ['Затирка', 'кг', .45, 230], ['Система выравнивания плитки', 'шт', 6, 9]], micro: [['Праймер, сетка и лак микроцемента', 'м²', 1.05, 1250]], none: [] };
export function finishes(ctx, m) {
  const p = m.p, set = p.fin, list = cells(ctx, m); if (!set) { ctx.cells = list; return; } const sum = [], slab = isSlab(p.found), it = (name, qty, unit, price, mat = 'memb') => qty > 0 && ctx.item({ name, mat, qty, unit, price, stage: 11, fin: 1 }); let A0 = 0;
  for (const c of list) { const wet = wetRoom(c.u), k = FINISH[c.fin] ? c.fin : wet ? set.wet || 'tile' : set.main; let F = FINISH[k]; if (!F) continue; if (wet && !F.wet && !c.fin) F = FINISH.tile; if (F.slab && !(slab && !c.f)) F = FINISH.micro;
    const L = layout(c.poly, F, c.holes ? [...(c.hole ? [c.hole] : []), ...c.holes] : c.hole), y = c.y + (F.base === 'ply' ? 12 : F.base === 'tile' ? 5 : 2), bb = bbox2(c.poly), per = c.poly.reduce((s, v, i) => s + Math.hypot(v[0] - c.poly[(i + 1) % c.poly.length][0], v[1] - c.poly[(i + 1) % c.poly.length][1]), 0) / 1000; if (!c.f) A0 += L.A;
    for (const q of L.pcs) { const qb = bbox2(q), full = F.w && Math.abs(ar(q) - (F.w - (F.gap || 0)) * (F.l - (F.gap || 0))) < 900; ctx.add({ stage: 11, layer: 'finish', kind: 'panel', code: F.seam ? 'НАЛ' : F.base === 'tile' ? 'ПЛТ' : F.roll ? 'РУЛ' : 'ПОЛ', name: full ? `${F.n}, целая` : `${F.n}${F.seam ? '' : ', подрезка'}`, mat: F.mat, fin: 1, room: c.i, g: plate([0, y, 0], FX, FY, q.map(([x, z]) => [x, -z]), F.t, F.seam && c.hole && c.hole[0] > bb.x0 && c.hole[2] < bb.x1 && c.hole[1] > bb.y0 && c.hole[3] < bb.y1 ? [[[c.hole[0], -c.hole[1]], [c.hole[2], -c.hole[1]], [c.hole[2], -c.hole[3]], [c.hole[0], -c.hole[3]]]] : []) }); void qb; }
    const buy = F.seam ? L.A * 1.05 : F.roll ? L.roll * F.w / 1000 : L.boards * F.w * F.l / 1e6 * 1.02, packs = F.pack ? Math.ceil(buy / F.pack) : 0;
    ctx.item({ name: `${F.n}, ${F.sub}`, mat: F.mat, qty: F.pack ? packs * F.pack : buy, unit: 'м²', stage: 11, fin: 1, m: packs || undefined });
    for (const [n, u, q, pr] of BASE[F.base]) it(n, L.A * q, u, pr); if (wet) { it('Обмазочная гидроизоляция с лентой, 2 слоя', L.A + per * .2, 'м²', 620, 'dmemb'); if (!slab || c.f) it('Влагостойкий гипсоволокнистый лист, 2×10 мм', L.A * 1.05, 'м²', 860, 'gyps'); }
    it('Плинтус с креплением', Math.max(0, per - .9) * 1.05, 'м', 420, 'clad');
    sum.push({ i: c.i, n: c.n, u: c.u, f: c.f, k: Object.keys(FINISH).find(q => FINISH[q] === F), A: L.A, boards: L.boards, packs, roll: L.roll, waste: L.waste, poly: c.poly, hole: c.hole, pcs: L.pcs, wet });
  }
  if (slab && A0 && p.found !== 'ush' && !p.warm) it('Стяжка 50 мм с сеткой', A0 * .05 * 1.05, 'м³', undefined, 'screed');
  if (!slab && A0) { it('Черновой пол: брусок 45×45 и доска 22 мм под утеплитель', A0 * 1.1 * .026, 'м³', undefined, 'board'); it('Ветрозащитная плёнка снизу и пароизоляция сверху пола', A0 * 2.3, 'м²', undefined, 'memb'); it('Сетка стальная от грызунов снизу лаг', A0 * 1.1, 'м²', 190, 'steel'); it('Герметик и лента на стыки настила', A0 * .4, 'м', 60, 'memb'); }
  void OPENINGS; ctx.fin = sum;
}
