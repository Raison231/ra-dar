// Ценник дома: каждая строка сметы с видом товара, зоной дома и ценой. Чистые данные, без DOM.
import { MATS, CITIES } from '../catalog.js';
import { price } from '../cost.js';
import { catOf, textOf, offers, known } from './match.js';
// Зоны, на которых в сцене висят ценники
export const ZONES = { found: 'Фундамент', frame: 'Стены и каркас', roof: 'Крыша', open: 'Окна и двери', facade: 'Фасад', warm: 'Утепление и плёнки', inner: 'Отделка внутри', floor: 'Полы и перекрытия', deck: 'Терраса и балкон', site: 'Участок и вода', fix: 'Крепёж и мелочи', net: 'Сети дома' };
const LAYER = { found: 'found', frame: 'frame', skin: 'frame', shell: 'frame', rafter: 'roof', cover: 'roof', roof: 'roof', open: 'open', clad: 'facade', insul: 'warm', inner: 'inner', finish: 'floor', floor: 'floor', deck: 'deck', site: 'site' };
export const zoneOf = p => LAYER[p.layer] || 'frame';
const BYCAT = { membrane: 'warm', insulation: 'warm', windows: 'open', doors: 'open', glass: 'open', roof: 'roof', facade: 'facade', bath: 'inner', sauna: 'inner', appliances: 'inner', furniture: 'inner', light: 'inner', pool: 'site', concrete: 'found', rebar: 'found', aggregate: 'found', tile: 'inner', stone: 'site', floor: 'floor' };
export const countryOf = P => CITIES[P.city]?.cur === 'GEL' ? 'ge' : 'ru';
const cost1 = (P, p) => { if (p.price1 != null) return p.price1 * (p.unit && p.unit !== 'шт' ? p.qty || 1 : 1); const M = MATS[p.mat], pr = price(P, p.mat) * (p.k || 1); return M.unit === 'м³' ? (p.vol || 0) * pr : M.unit === 'м²' ? (p.area || p.qty || 0) * pr : M.unit === 'лист' ? (p.area || 0) / (M.sheet[0] * M.sheet[1] / 1e6) * pr : M.unit === 'кг' ? (p.mass || 0) * pr : (p.qty || 1) * pr; };
// Все строки: коробка, полы, сети. zones: сумма материалов по зонам, сходится со сметой до рубля
export function book(P, B, est) {
  const by = {}, part = {}; for (const p of B.parts) { if (p.kind === 'vis' || p.fin) continue; const c = cost1(P, p); if (!(c > 0)) continue; const k = p.kind === 'item' ? 'i|' + p.name : p.mat; (by[k] ||= {})[zoneOf(p)] = ((by[k] || {})[zoneOf(p)] || 0) + c; part[k] = (part[k] || 0) + c; }
  const zones = {}, rows = [], add = (z, v) => zones[z] = (zones[z] || 0) + v;
  for (const [src, L] of [['box', est.rows], ['fin', est.fin.rows], ['eng', est.eng.rows]]) for (const r of L) {
    const cat = catOf(r.mat, r.name), k = part['i|' + r.name] ? 'i|' + r.name : r.mat, parts = src === 'box' && !(r.group === 'Прочее') && part[k], zs = src === 'eng' ? { net: 1 } : src === 'fin' ? { floor: 1 } : parts ? by[k] : { [r.stage === 1 ? 'found' : r.mat === 'screw' && cat === 'fasteners' ? 'fix' : BYCAT[cat] || (MATS[r.mat]?.timber ? 'frame' : 'fix')]: 1 }, t = Object.values(zs).reduce((a, v) => a + v, 0);
    for (const z in zs) add(z, r.sum * zs[z] / t); const s0 = P.ceny?.src?.[r.mat], own = s0 && s0.v === P.prices?.[r.mat] ? s0 : null;
    rows.push({ id: src + '|' + r.name, src, name: r.name, mat: r.mat, cat, qty: r.qty, unit: r.unit, price: r.price, sum: r.sum, group: r.group, zone: Object.keys(zs).sort((a, b) => zs[b] - zs[a])[0], zs: Object.keys(zs), text: textOf(r.name, r.mat), work: cat === 'work', real: own && MATS[r.mat]?.unit === r.unit ? own : null });
  }
  return { rows, zones: Object.entries(zones).filter(q => q[1] > 1).sort((a, b) => b[1] - a[1]), mat: rows.reduce((s, r) => s + r.sum, 0), all: est.all, work: est.all - rows.reduce((s, r) => s + r.sum, 0) };
}
// Настоящие цены из базы для материалов этого дома: { mat: { v, offer, n, … } }
export function realPrices(S, P, rows, { c, city } = {}) { const o = {}; for (const m of new Set(rows.map(r => r.mat))) { if (!known(m)) continue; const q = offers(S, m, { c: c || countryOf(P), city, rate: P.rate || 31.95 }); if (q) o[m] = q; } return o; }
// Записать их в проект: смета, раскрой и карточки пересчитаются сами
export function applyReal(P, R, S) { const src = { ...P.ceny?.src }; P.prices = { ...P.prices }; for (const m in R) { const b = R[m].best; src[m] ||= {}; if (!('was' in src[m])) src[m].was = P.prices[m] ?? null; P.prices[m] = R[m].v; Object.assign(src[m], { v: R[m].v, item: b.item, url: b.url, at: b.srcAt || b.at, shop: b.shop || S?.places?.find(q => q.id === b.place)?.name || '', n: R[m].n }); } P.ceny = { ...P.ceny, v: 1, src }; }
export function dropReal(P) { const s = P.ceny?.src || {}; P.prices = { ...P.prices }; for (const m in s) { if (P.prices[m] !== s[m].v) continue; if (s[m].was == null) delete P.prices[m]; else P.prices[m] = s[m].was; } if (P.ceny) delete P.ceny.src; }
