// Что изменила правка: детали, раскрой, смета. Чистые функции, подходят любому разделу.
import { MATS } from './catalog.js';
// D: { lin, sh, est } — раскрой погонажа, раскрой листов и смета текущей сборки
export function snapshot(b, D) {
  const parts = {}; for (const p of b.parts) { if (p.kind === 'vis') continue; const k = p.code + '|' + p.name, q = parts[k] ||= { code: p.code, name: p.name, mat: p.mat, n: 0, vol: 0, area: 0, kind: p.kind }; q.n++; q.vol += p.vol || 0; q.area += p.area || 0; }
  const buy = {}; for (const g of D.lin) buy['l' + g.mat + g.rough.join('×')] = { name: `${MATS[g.mat].n} ${g.round ? 'Ø' + g.sec[0] : g.rough.join('×')}`, n: g.pcs, unit: 'шт' }; for (const g of D.sh) { const k = 's' + g.name + g.size.join('×'); buy[k] = { name: g.name, n: (buy[k]?.n || 0) + g.n, unit: 'л.' }; }
  return { parts, buy, total: D.est.total, mat: D.est.mat, hours: D.est.hours, n: b.stats.n, wood: b.stats.wood };
}
// Разница: parts — детали (штуки или м² у обшивки), buy — сколько хлыстов и листов купить
export function diff(a, b) {
  const parts = [], buy = [];
  for (const k of new Set([...Object.keys(a.parts), ...Object.keys(b.parts)])) { const x = a.parts[k], y = b.parts[k], r = y || x, dn = (y?.n || 0) - (x?.n || 0), dv = (y?.vol || 0) - (x?.vol || 0), da = (y?.area || 0) - (x?.area || 0), face = ['sheet', 'panel', 'fill', 'pour'].includes(r.kind) || r.code === 'ОБ'; if (dn || Math.abs(dv) > 5e-4 || Math.abs(da) > .01) parts.push({ code: r.code, name: r.name, mat: r.mat, dn, dv, da, face, cut: !dn }); }
  for (const k of new Set([...Object.keys(a.buy), ...Object.keys(b.buy)])) { const d = (b.buy[k]?.n || 0) - (a.buy[k]?.n || 0); if (d) buy.push({ ...(b.buy[k] || a.buy[k]), d }); }
  return { parts: parts.sort((p, q) => p.face - q.face || Math.abs(q.dn) - Math.abs(p.dn)), buy, money: b.total - a.total, hours: b.hours - a.hours, n: b.n - a.n, wood: b.wood - a.wood, same: !parts.length && !buy.length };
}
