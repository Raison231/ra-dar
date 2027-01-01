// Что ещё мешает пройти, кроме деталей дома: мебель, машины и предметы, посадки и заборы участка
import { ITEMS as Y, LINES, AREAS, isPlant } from '../yard/catalog.js';
import { norm, line, plotFence, lampsOf, ageOf } from '../yard/yard.js';
import { defOf, yOf } from '../interior/place.js';
import { where, ground } from '../assets/things.js';
const IN = 80;
export function blocksOf(P, B, S, items = []) {
  const o = [], g = (x, z) => ground(B, x, z);
  for (const it of items) { const d = defOf(it), L = S.levels[it.lv] || S.levels[0]; if (!d || d.at !== 'floor' || d.flat || d.win || d.over || d.stand || it.s[1] < 200) continue; const y = yOf(S, L, items.filter(q => q.lv === it.lv), it); it._y = y; if ((it.dy || 0) > 1700) continue; o.push({ x: it.x, z: it.z, w: Math.max(80, it.s[0] - IN * 2), d: Math.max(80, it.s[2] - IN * 2), r: it.r, y0: y + 10, y1: y + Math.max(700, it.s[1]), it: it.id }); }
  for (const q of P.things?.list || []) { const a = P.things.assets?.[q.a]; if (!a || q.off || a.kind === 'cars') continue; /* технику двигают: она в nav.dyn */ const w = where(q, B); o.push({ x: w.x, z: w.z, w: a.size[0] * w.k * .94, d: a.size[2] * w.k * .94, r: w.rot, y0: w.y + 10, y1: w.y + Math.max(700, a.size[1] * w.k) }); }
  if (P.yard) { const y = norm(P.yard); for (const i of [...y.items, ...y.paths.flatMap(lampsOf)]) { const d = Y[i.k]; if (!d) continue; const s = i.s * ageOf(y, d), pl = isPlant(d), low = d.c === 'bush', w = pl && !low ? 320 : d.w[0] * s * .85, l = pl && !low ? 320 : (d.w[1] || d.w[0]) * s * .85, h = (d.h || 1000) * s; if (h < 420 && !pl || low && h < 500) continue; const b = g(i.x, i.z); o.push({ x: i.x, z: i.z, w, d: l, r: i.r, round: pl, y0: b - 200, y1: b + h }); }
    const wall = (l, k, h) => { for (let i = 1; i < l.length; i++) { const [a, b] = l[i - 1], [c, d] = l[i], L = Math.hypot(c - a, d - b); for (let t = 0; t < L; t += 1000) { const e = Math.min(L, t + 1000), m = (t + e) / 2 / L, x = a + (c - a) * m, z = b + (d - b) * m, y = g(x, z); o.push({ x, z, w: e - t + 20, d: Math.max(120, k), r: Math.atan2(-(d - b), c - a) * 180 / Math.PI, y0: y - 300, y1: y + h }); } } };
    for (const p of y.paths) { const d = LINES[p.k]; if (d?.c === 'fence') wall(line(p), p.w || d.w, d.h); } const f = plotFence(y.plot); if (f?.pts) wall(f.pts, 120, LINES[f.k]?.h || 1500); }
  return o;
}
export const waters = P => P.yard ? norm(P.yard).areas.filter(a => AREAS[a.k]?.water) : [];
