// Смета, трудозатраты, график.
import { MATS } from './catalog.js';
import { STAGES } from './build.js';
const NORM = { bar: p => p.mat === 'log' ? .75 : p.vol > .05 ? .5 : .2, strip: () => .09, sheet: () => .3, panel: p => .25 + p.area * .22, fill: p => p.area * .06, block: () => .1, pour: p => 1.5 + p.vol * 3.5, item: p => p.unit === 'шт' ? .6 : 1.2 + (p.qty || 0) * 1.1 };
export const price = (pr, k) => pr.prices?.[k] ?? MATS[k].price;
export function estimate(pr, b, lin, sh) {
  const rows = [], add = (name, mat, qty, unit, pr_, stage, group) => qty > 0 && rows.push({ name, mat, qty, unit, price: pr_, sum: qty * pr_, stage, group });
  for (const g of lin) add(`${MATS[g.mat].n} ${g.round ? 'Ø' + g.sec[0] : g.rough.join('×')}`, g.mat, g.vol, 'м³', price(pr, g.mat), 3, 'Пиломатериалы');
  for (const s of sh) { const k = s.size[0] * s.size[1] / (2500 * 1250), t = s.cnc ? s.t / 18 : 1; add(`${s.name}, ${s.size.join('×')}`, s.mat, s.n, 'лист', Math.round(price(pr, s.mat) * k * t), 7, 'Листы'); }
  const A = {}; for (const p of b.parts) { if (!['panel', 'fill', 'block', 'pour', 'item'].includes(p.kind)) continue; const k = p.kind + p.mat + (p.main || p.kind === 'item' ? p.name : ''), q = A[k] || (A[k] = { p, area: 0, vol: 0, qty: 0, n: 0 }); q.area += p.area || 0; q.vol += p.kind === 'block' ? (p.whole * p.t / 1e9 * Math.min(1, Math.ceil(p.area * 1e6 / p.whole * 2) / 2)) : p.vol || 0; q.qty += p.qty || 0; q.n++; }
  for (const q of Object.values(A)) { const { p } = q, M = MATS[p.mat], P = price(pr, p.mat) * (p.k || 1); if (p.kind === 'item') add(p.name, p.mat, p.unit === 'шт' ? q.n : q.qty, p.unit, p.price1 ?? P, p.stage, p.stage === 9 ? 'Окна и двери' : 'Изделия'); else if (M.unit === 'м²') add(M.n, p.mat, q.area * 1.08, 'м²', P, p.stage, 'Покрытия и панели'); else add(M.n, p.mat, q.vol * 1.05, 'м³', P, p.stage, p.kind === 'fill' ? 'Утепление' : 'Бетон и блоки'); }
  for (const i of b.items) add(i.name, i.mat, i.qty, i.unit, i.price ?? price(pr, i.mat), i.stage, 'Прочее');
  add('Крепёж: саморезы, гвозди, уголки', 'screw', b.stats.wood * 9 + sh.reduce((s, q) => s + q.n * .35, 0), 'кг', price(pr, 'screw'), 3, 'Прочее');
  const C = pr.cost, hrs = Array(12).fill(0); for (const p of b.parts) if (p.kind !== 'vis') hrs[p.stage] += (NORM[p.kind]?.(p) || .1); hrs[0] += 6; for (const i of b.items) hrs[i.stage] += Math.min(8, i.qty * .03);
  const mat = rows.reduce((s, r) => s + r.sum, 0), H = hrs.reduce((a, c) => a + c, 0), lab = H * C.labour, res = (mat + lab) * C.reserve / 100, ovh = (mat + lab) * C.overhead / 100, perDay = C.crew * 8 * .8; let d = 0;
  const plan = hrs.map((h, i) => { const n = h > .5 ? Math.max(.5, Math.ceil(h / perDay * 2) / 2) : 0, r = { stage: i, name: STAGES[i], h, start: d, days: n }; d += n; return r; }).filter(r => r.days);
  const groups = {}; rows.forEach(r => groups[r.group] = (groups[r.group] || 0) + r.sum);
  return { rows: rows.sort((a, b) => b.sum - a.sum), groups, mat, lab, hours: H, res, ovh, total: mat + lab + res + ovh, plan, days: d, perM2: (mat + lab + res + ovh) / Math.max(1, b.stats.floor) };
}
