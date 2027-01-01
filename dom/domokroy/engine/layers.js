// «Пироги» дома: из чего и какой толщины состоят стена, крыша, пол и основание. Один источник для тепла, разреза и карточек.
import { MATS, WALLS, ROOFS, CLADS, FOUNDS, isSlab } from './catalog.js';
import { FINISH } from './materials.js';
import { baseSys } from './loads.js';
const L = (n, mat, t, o = {}) => ({ n, mat, t, R: 0, ...o }), lamOf = (p, mat) => (MATS[p.sub?.['fill|' + mat] || mat]?.lam) || .04;
const cav = (t, lam) => t / 1000 / (lam * 1.05) * .85; // утеплитель между стойками: 5 % на влажность, 15 % съедает дерево
export const EXT = { wf: { n: 'Древесное волокно', mat: 'wf' }, rock: { n: 'Фасадная вата', mat: 'rock' }, pirb: { n: 'Плиты PIR', mat: 'pirb' }, xps: { n: 'ЭППС', mat: 'xps' }, aero: { n: 'Аэрогель', mat: 'aero', max: 40 } };
export const GLZ = { two: { n: 'Однокамерный', sub: '2 стекла', R: .52, k: .86 }, three: { n: 'Двухкамерный', sub: '3 стекла, обычный выбор', R: .72, k: 1 }, warm: { n: 'Тёплый', sub: '3 стекла, аргон, 2 покрытия', R: 1.05, k: 1.28 }, pass: { n: 'Пассивный', sub: '4 стекла или криптон', R: 1.3, k: 1.75 }, vac: { n: 'Вакуумный', sub: '8 мм вместо 44', R: 1.7, k: 2.6 } };
export const glzOf = p => GLZ[p.glz] || GLZ.three;
// Снаружи внутрь
export function wallPie(p, sys = p.wall, D = p.D, insul = p.insul) {
  const b = baseSys(sys), W = WALLS[sys] || {}, o = [], c = CLADS[p.clad], ex = p.ext?.t && EXT[p.ext.m] && !['glass', 'tent', 'log', 'timber', 'plank'].includes(b) ? p.ext : null, own = (b === 'mono' || b === 'clt') && insul && !ex;
  if (b === 'glass') return [L('Стеклопакет в стойках', 'glass', 44, { R: glzOf(p).R - .16 })]; if (b === 'tent') return [L('Тент', 'fabric', 1)];
  if (c?.mat) { o.push(L(c.n, c.mat, c.t)); if (!(c.mat === 'plaster' || c.glue)) o.push(L('Вентзазор с обрешёткой 45×45', null, 40, { air: 1 })); } else if (own || ex) o.push(L('Штукатурка по сетке', 'plaster', 10));
  if (ex) o.push(L(`${EXT[ex.m].n} снаружи`, EXT[ex.m].mat, ex.t, { R: ex.t / 1000 / (MATS[EXT[ex.m].mat].lam * 1.05) * .97 })); if (own) o.push(L('Фасадная вата', 'wool', 150, { R: cav(150, .04) }));
  if (b === 'frame') { o.push(L('Ветрозащита', 'memb', .5), L('Обшивка ОСП-3', 'osb', 12, { R: .09 })); const f = W.fill || 'wool'; o.push(L(`${insul ? MATS[p.sub?.['fill|' + f] || f].n : 'Пустой каркас'} между стойками 45×${D}`, insul ? p.sub?.['fill|' + f] || f : 'board', D, { R: insul ? cav(D, lamOf(p, f)) - .09 : .1, wood: 1 }), L('Пароизоляция', 'memb', .2)); }
  else if (b === 'sip') o.push(L(W.n, sys === 'pir' ? 'pir' : 'sip', D, { R: sys === 'pir' ? D / 1000 / .025 * .9 : (D / 1000 - .024) / .038 * .95 }));
  else { const lam = W.lam || { log: .15 / .9, timber: .15, plank: .15, clt: .13, gas: .14, brick: .18, mono: 1.9 }[b] || .2, l2 = { glulam: .13, lafet: .158 }[sys] || lam; o.push(L(W.n + (b === 'mono' ? ', железобетон' : ''), W.mat || { log: 'log', timber: 'profT', plank: 'mini', clt: 'clt', gas: 'gas', brick: 'brick', mono: 'conc' }[b], D, { R: D / 1000 / l2 })); }
  if (p.inner && b === 'frame') o.push(L('Гипсокартон', 'gyps', 12.5, { R: 0 })); else if (['gas', 'brick', 'mono'].includes(b)) o.push(L('Штукатурка внутри', 'plaster', 15));
  return o;
}
export function roofPie(p, D = p.rh || p.raf || 195, insul = p.insul) {
  const r = ROOFS[p.roof] || {}, o = []; if (r.mat) o.push(L(r.n + ', покрытие', r.mat, MATS[r.mat].t || 3)); if (p.roof === 'solar') o.push(L('Рельсы панелей', 'steelc', 40));
  if (r.deck || p.roof === 'shingle' || p.roof === 'sod') o.push(L('Сплошной настил ОСП-3', 'osb', 12)); else if (r.mat && p.roof !== 'fabric') o.push(L('Обрешётка 25×95 и вентзазор', 'board', 25, { air: 1 })); if (!insul && !p.rx?.t) return o;
  o.push(L('Подкровельная мембрана', 'memb', .5)); if (p.rx?.t && EXT[p.rx.m]) o.push(L(`${EXT[p.rx.m].n} поверх стропил`, EXT[p.rx.m].mat, p.rx.t, { R: p.rx.t / 1000 / (MATS[EXT[p.rx.m].mat].lam * 1.05) * .97 }));
  if (insul) o.push(L(`${MATS[p.sub?.['fill|wool'] || 'wool'].n} между стропилами 45×${D}`, p.sub?.['fill|wool'] || 'wool', D, { R: cav(D, lamOf(p, 'wool')), wood: 1 }), L('Пароизоляция', 'memb', .2)); if (p.inner) o.push(L('Гипсокартон', 'gyps', 12.5)); return o;
}
// Сверху вниз, до грунта. f — номер этажа
export function floorPie(p, f = 0, u) {
  const k = u || p.fin?.main, F = FINISH[k], slab = isSlab(p.found), o = []; if (F) { o.push(L(`${F.n}, ${F.sub}`, F.mat, F.t)); if (F.base === 'tile') o.push(L('Плиточный клей', 'screed', 5)); else if (F.base === 'ply') o.push(L('Фанера под массив', 'ply12', 12)); else if (['cork3', 'xps3', 'xps1'].includes(F.base)) o.push(L('Подложка', 'memb', 3)); }
  if (f) { if (p.warm) o.push(L('Сухой тёплый пол: пластины и труба', 'pexp', 25)); o.push(L('Настил ОСП-3', 'osb22', 22), L(`Балки 45×${p.jh || 195}, звукоизоляция`, 'board', p.jh || 195, { wood: 1 }), L('Потолок, гипсокартон', 'gyps', 12.5)); return o; }
  if (slab) { const S = FOUNDS[p.found]; if (F && p.found !== 'ush') o.push(L(p.warm === 'water' ? 'Стяжка 65 мм с трубой тёплого пола' : 'Стяжка с сеткой', 'screed', p.warm ? 65 : 50)); o.push(L(S.n === 'Утеплённая плита' ? 'Плита с трубой тёплого пола' : 'Железобетонная плита B25', 'conc', S.slab));
    if (p.found === 'ush') o.push(L('ЭППС, 2 слоя по 100 мм', 'xps', 200, { R: .2 / .0357 }), L('Щебень с дренажом', 'crush', 200), L('Песок с трамбовкой', 'sandf', 150)); else if (p.found === 'foam') o.push(L('Разделительная мембрана', 'profm', 8), L('Пеностекольный щебень', 'foamg', 300, { R: .3 / .13 })); else o.push(...(p.insul ? [L('ЭППС', 'xps', 100, { R: .1 / .0357 })] : []), L('Гидроизоляция', 'dmemb', 6), L('Щебень', 'crush', 200), L('Песок с трамбовкой', 'sandf', 200)); o.push(L('Геотекстиль', 'geotex', 2), L('Грунт', null, 200, { ground: 1 })); return o; }
  if (p.warm) o.push(L('Сухой тёплый пол: пластины и труба', 'pexp', 25)); o.push(L('Настил ОСП-3 22 мм', 'osb22', 22), L('Пароизоляция', 'memb', .2)); const fl = p.sub?.['fill|wool'] || 'wool'; o.push(L(`${p.insul ? MATS[fl].n : 'Лаги без утеплителя'}, лаги 45×${p.jh || 195}`, p.insul ? fl : 'board', p.jh || 195, { R: p.insul ? cav(p.jh || 195, MATS[fl].lam) : .2, wood: 1 }), L('Ветрозащита и сетка от грызунов', 'memb', .5), L('Черновая доска', 'board', 22, { R: 0 }));
  o.push(L({ strip: 'Подполье с продухами', mzlf: 'Подполье с продухами', basement: 'Подвал, 2,4 м', none: 'Платформа', skids: 'Продуваемый зазор' }[p.found] || 'Продуваемое подполье', null, 200, { air: 1 }), L('Грунт', null, 200, { ground: 1 })); return o;
}
export const Rsum = (l, rs) => l.reduce((s, q) => s + q.R, rs);
export const Rwall = (p, sys, D, ins) => Rsum(wallPie(p, sys, D, ins), .16), Rroof = (p, D, ins) => Rsum(roofPie(p, D, ins), .3), Rfloor = p => Rsum(floorPie(p), .4);
// Температура по толщине: точки [глубина, °C] и где может выпасть вода при влажности rh
export function profile(l, rsi, rse, ti, te, rh = .5) {
  const R = Rsum(l, rsi + rse), q = (ti - te) / R; let t = te + q * rse, x = 0; const out = [[0, t]]; for (const a of l) { x += a.t; t += q * a.R; out.push([x, t]); }
  const g = Math.log(rh) + 17.62 * ti / (243.12 + ti), dew = 243.12 * g / (17.62 - g); return { pts: out, dew, q, tw: ti - q * rsi };
}
