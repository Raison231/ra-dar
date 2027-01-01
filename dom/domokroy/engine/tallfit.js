// Подбор сечений под проверки: после новых этажей, террасы на крыше или тяжёлых комнат дом усиливается сам.
// strengthen(P, id) правит только балки, стропила, шаг свай, высоту этажа и стальные рамы. Возвращает, что изменено, словами
import { build } from './build.js';
import { checks } from './checks.js';
import { isSlab } from './catalog.js';
import { uStair } from './rooms.js';
import { ceilOf, hatchOf, fireOf, liftOf, setFire, setLift, doorsFix } from './tall.js';
const H = [195, 245, 295, 345, 395], up = v => H.find(h => h > (v || 195) + 1);
export function strengthen(P, id, max = 9) {
  const mi = P.mods.findIndex(m => m.id === id), m = P.mods[mi], p = m?.p, did = new Map(); if (!m || m.fam !== 'house') return []; let last = '';
  for (let k = 0; k < max; k++) { const B = build(P, { only: mi }), L = checks(P, B).list.filter(q => q.u > 1 && (q.mod == null || q.mod === mi)), bad = [...new Set(L.map(q => q.n || q.name))].join(); let ch = 0; if (!L.length || bad + k === last) break; last = bad; const worst = re => L.filter(q => re.test(q.n || q.name)).sort((a, b) => b.u - a.u)[0];
    const roof = worst(/под террасой на крыше|проёма на крышу|Стропил/), mid = worst(/Балки перекрытия|Лаги пола/), head = worst(/Перемычка/), sh = worst(/Поперечная жёсткость/), pile = worst(/Нагрузка на сваю/);
    if (roof) { const n = up(p.raf || p.rh); if (n) { p.raf = n; ch = 1; did.set('raf', `балки крыши ${n} мм`); } else if (p.step > 400) { p.step = 400; ch = 1; did.set('step', 'шаг балок крыши и стоек 400 мм'); } }
    if (mid) { const n = up(p.jh); if (n) { p.jh = mid.u > 2.2 && up(n) || n; ch = 1; did.set('jh', `балки перекрытия ${p.jh} мм`); } else if ((p.jst || 400) > 300) { p.jst = 300; ch = 1; did.set('jst', 'шаг балок перекрытия 300 мм'); } }
    const fits = () => !p.rooms?.length || [...Array((p.floors || 1) - 1).keys()].every(f => uStair(p, f, ceilOf(p))?.ok !== false) && (!p.roofdeck?.up || hatchOf(m, 0)?.ok); if (head && p.H < 3200) { const h0 = p.H, ok0 = fits(); p.H = Math.min(3200, h0 + 100); if (ok0 && !fits()) p.H = h0; else ch = 1; if (ch && p.H > h0) did.set('H', `высота этажа ${(p.H / 1000).toFixed(1).replace('.', ',')} м`); }
    if (sh && (p.steel || 0) < 6) { p.steel = (p.steel || 0) + 1; ch = 1; did.set('steel', `стальных рам: ${p.steel}`); }
    if (pile && !isSlab(p.found) && (p.pst || 2200) > 1000) { p.pst = Math.round((p.pst || 2200) / Math.min(1.5, Math.max(1.1, pile.u)) / 50) * 50; ch = 1; did.set('pst', `сваи через ${(p.pst / 1000).toFixed(1).replace('.', ',')} м`); }
    if (!ch) break; }
  if (did.has('jh') || did.has('H')) doorsFix(m);
  if (p.fire && !fireOf(m)) { const q = setFire(m); did.set('fire', q.ok ? 'камин переставлен' : 'камин убран: не осталось места'); } if (p.lift && !liftOf(m)) { const q = setLift(m); did.set('lift', q.ok ? 'лифт переставлен' : 'лифт убран: не осталось места'); }
  return [...did.values()];
}
