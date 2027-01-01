// Карточка любой детали дома: модель, размеры, расчёт, чем заменить, как сделать, с чем соединяется. Формат: update-2027/interface.md
import { MATS, WALLS, ROOFS, CLADS, FOUNDS, OPENINGS } from './catalog.js';
import { FINISH, STR } from './materials.js';
import { mesh, solid, bbox2 } from './geom.js';
import { angs, STAGES, subKey } from './build.js';
import { price } from './cost.js';
import { EXT, GLZ } from './layers.js';
const nf = (v, d = 0) => Number(v).toLocaleString('ru-RU', { minimumFractionDigits: 0, maximumFractionDigits: d });
// Семейства: материал меняется сразу у всех деталей одной роли
export const ROLES = {
  stud: { n: 'Каркас стен', c: ['СТ', 'СП', 'СО', 'СК', 'ПД', 'ОВ', 'СТД'], m: ['board', 'c30', 'larch'], k: /Стойки каркаса|жёсткость/ },
  head: { n: 'Перемычки', c: ['ПР'], m: ['board', 'lvl', 'c30', 'larch'], k: /Перемычка/ },
  raf: { n: 'Стропильная система', c: ['СР', 'СРК', 'СУ', 'РМ', 'КН', 'НН', 'НР', 'НС', 'ЕН', 'РГ', 'ПБ', 'УК'], m: ['board', 'c30', 'larch', 'lvl'], k: /Стропила/ },
  floor: { n: 'Балки пола', c: ['ЛГ', 'ОП'], m: ['board', 'c30', 'larch', 'lvl'], k: /Лаги пола|Балки перекрытия|Потолочные/ },
  gird: { n: 'Прогоны и колонны', c: ['ПРГ', 'КЛН', 'ПРБ'], m: ['glulam', 'lvl', 'larch'], k: /Прогон/ },
  bear: { n: 'Обвязка свай', c: ['РБ'], m: ['beamT', 'larch', 'glulam'], k: /сваю|опор/ },
  deck: { n: 'Настил террасы и балкона', c: ['ДТ', 'СТУ', 'НПЛ'], m: ['larch', 'thermo', 'wpc', 'bamb'] },
  dlag: { n: 'Лаги террасы и балкона', c: ['ЛТ', 'ТР', 'ЛБК', 'ОПБ', 'ПГ'], m: ['larch', 'c30', 'glulam'], k: /балкона/ },
  rail: { n: 'Перила', c: ['СП', 'ПО', 'ЗП'], base: 'larch', m: ['larch', 'thermo', 'bamb'] },
  clad: { n: 'Дощатый фасад', c: ['ОБ', 'НЛ', 'ПШ', 'ОТН'], base: 'clad', m: ['clad', 'larch', 'thermo'] },
  cladl: { n: 'Фасад из лиственницы', c: ['ОБ', 'НЩУ', 'УГС', 'ПЯС', 'ЛБ'], base: 'larch', m: ['larch', 'thermo', 'clad'] },
  bat: { n: 'Обрешётка', c: ['ОБР'], m: ['board', 'larch', 'c30'] },
  skin: { n: 'Обшивка каркаса', c: ['ОСП', 'ДФР'], m: ['osb', 'ply12'] }, sub: { n: 'Настил пола', c: ['НП'], m: ['osb22', 'ply21'] }, inn: { n: 'Внутренняя обшивка', c: ['ГКЛ', 'ФН'], base: 'gyps', m: ['gyps', 'pexp0', 'ply12'] },
  fill: { n: 'Утеплитель', fill: 1, m: ['wool', 'eco', 'rock', 'wf', 'straw', 'hemp'] },
};
export const roleOf = p => { const m0 = p.mat0 || p.mat; if (p.kind === 'fill' && p.layer === 'insul') return ['УТН', 'УТК'].includes(p.code) ? null : 'fill'; for (const [k, r] of Object.entries(ROLES)) if (!r.fill && r.c.includes(p.code) && (r.base ? r.base === m0 : r.m.includes(m0)) && !(p.code === 'СП' && k === 'stud' && p.layer === 'deck')) return k; return null; };
// Записать замену в проект: у всех домов, где есть такая деталь
export function setMaterial(P, B, p, id) {
  const k = roleOf(p); if (!k) return; const R = ROLES[k], m0 = p.mat0 || p.mat, mods = new Set(B.parts.filter(q => q.mark === p.mark).map(q => q.mod));
  for (const i of mods) { const m = P.mods[i], s = { ...m.p.sub }; for (const c of R.fill ? ['fill'] : R.c) for (const b of R.fill ? [m0] : R.base ? [R.base] : [m0]) { if (id === b) delete s[c + '|' + b]; else s[c + '|' + b] = id; } if (Object.keys(s).length) m.p.sub = s; else delete m.p.sub; }
}
const HOW = { ОВ: 'гвозди 90 мм, по два в торец', СТ: 'гвозди 90 мм через обвязку', СП: 'гвозди 90 мм шагом 300', СО: 'гвозди 90 мм шагом 300', ПР: 'опора на стойки проёма, гвозди 90', ОСП: 'гвозди 50 мм шагом 150 по краю', СР: 'саморез 6×200 и уголок', КН: 'гвозди 90 мм, по три', РГ: 'болт М12 с шайбой', ЛГ: 'опора лаги или уголок', ОП: 'гвозди 90 мм в торец', НП: 'клей и саморезы 55 мм шагом 150', РБ: 'болты к оголовку, угол вполдерева', СВ: 'оголовок, 4 болта М10', ГШ: 'фланец, 4 болта М10', БС: 'закладная пластина с анкерами', ПЛ: 'анкер М12 шагом 1 м, отсечная гидроизоляция', ЛН: 'анкер М12 шагом 1 м, отсечная гидроизоляция', РСТ: 'анкер М12 шагом 1 м, отсечная гидроизоляция', ОБ: 'саморез нержавеющий, зазор между досками', ОБР: 'гвозди 70 мм, по два', КР: 'кляммеры или саморезы с шайбой', ГКЛ: 'саморезы 35 мм шагом 250', УТ: 'враспор, без щелей', УТН: 'тарельчатые дюбели', УТК: 'саморезы через контрбрусок', ОК: 'анкерные пластины, пена, ленты', ДВ: 'анкерные пластины, пена, ленты', ДТ: 'саморез нержавеющий, зазор 5 мм', ЛТ: 'уголок или саморез 6×160', ТР: 'болт к оголовку' };
const box3 = p => { if (p._b) return p._b; const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const v of solid(p.g).verts) for (let i = 0; i < 3; i++) { b[i] = Math.min(b[i], v[i]); b[i + 3] = Math.max(b[i + 3], v[i]); } return p._b = b; };
function joins(B, p) { const a = box3(p), e = 6, out = new Map(); for (const q of B.parts) { if (q.kind === 'vis' || q.mark === p.mark || q.mod !== p.mod || q.layer === 'site') continue; const b = box3(q); if (b[0] < a[3] + e && b[3] > a[0] - e && b[1] < a[4] + e && b[4] > a[1] - e && b[2] < a[5] + e && b[5] > a[2] - e) { const k = q.code; if (!out.has(k)) out.set(k, { mark: q.mark, name: q.name, how: HOW[q.code] || HOW[p.code] || (q.kind === 'bar' ? 'гвозди или уголок' : 'по узлу в альбоме') }); if (out.size > 7) break; } } return [...out.values()]; }
function make(p, g) {
  const A = p.e ? angs(p) : null, o = []; if (p.kind === 'bar' || p.kind === 'strip') { o.push(`Отпилить ${nf(p.L)} мм`); if (A) { const q = A.flat().map(v => Math.abs(v)); if (Math.max(...q) > .3) o.push(`Торцы под углом ${[...new Set(q.filter(v => v > .3).map(v => nf(v, 1) + '°'))].join(' и ')}`); else o.push('Торцы прямые, 90°'); } for (const x of (p.ops || []).slice(0, 5)) o.push(`${x.t[0].toUpperCase() + x.t.slice(1)}: ${nf(x.at)} мм от края${x.d ? `, глубина ${nf(x.d)}` : ''}${x.w ? `, ширина ${nf(x.w)}` : ''}`); if (MATS[p.mat].timber && p.layer !== 'inner') o.push('Обработать торцы антисептиком'); o.push(`Подписать марку ${p.mark}`); }
  else if (p.kind === 'sheet') o.push('Раскроить по карте в разделе «Раскрой»', 'Зазор между листами 3 мм', `Подписать марку ${p.mark}`); else if (p.kind === 'pour') o.push('Опалубка и каркас арматуры, защитный слой 40 мм', 'Укладка без перерыва, вибрирование', 'Влажный уход 7 дней, нагрузка через 28 дней'); else if (p.under || p.kind === 'fill' && p.layer === 'found') o.push(...({ sandf: ['Слоями по 150 мм', 'Пролить водой и утрамбовать виброплитой'], crush: ['Слоями по 150 мм', 'Утрамбовать, сверху выровнять'], foamg: ['Слоями до 300 мм', 'Два прохода лёгкой виброплитой, усадка 1,3 к 1'], xps: ['Стыки слоёв вразбежку', 'Щели от 2 мм запенить'], geotex: ['Нахлёст полотен 200 мм'], dmemb: ['Нахлёст 100 мм, швы проварить', 'Завести на стену выше земли на 300 мм'] }[p.mat] || ['Выровнять под рейку'])); else if (p.fin) o.push('Материал выдержать в доме 48 часов', 'Зазор у стен 10 мм, закрывается плинтусом', 'Укладывать по раскладке из альбома'); else if (p.kind === 'fill') o.push('Резать на 10 мм шире проёма между стойками', 'Два слоя со сдвигом стыков', 'Закрыть пароизоляцией, стыки проклеить'); void g; return o;
}
const OPT = (id, label, list, value) => ({ id, label, type: list.length > 4 ? 'pick' : 'seg', value: String(value), list: list.length > 4 ? list.map(([v, n, note]) => ({ id: String(v), name: n, note })) : list.map(([v, n]) => [String(v), n]) });
// Настройки, которые пересобирают дом
function options(P, B, p) {
  const m = P.mods[p.mod], q = m.p, o = [], c = p.code; const num = (k, label, l, d) => o.push(OPT(k, label, l.map(v => [v, v + ' мм']), q[k] ?? d));
  if (['СТ', 'СП', 'СО'].includes(c) && p.layer === 'frame' && WALLS[q.wall]) { num('D', 'Глубина стойки', WALLS[q.wall].opts, q.D); if (q.step) num('step', 'Шаг стоек', [400, 500, 600], q.step); }
  if (['СР', 'СРК', 'КН'].includes(c)) { num('raf', 'Высота стропила', [145, 195, 245], q.rh || 195); if (q.step) num('step', 'Шаг стропил', [400, 500, 600], q.step); }
  if (['ЛГ', 'ОП'].includes(c)) { num('jh', 'Высота балки', [195, 245], 195); num('jst', 'Шаг балок', [300, 400], 400); }
  if (['СВ', 'ГШ', 'БС', 'РБ', 'РСТ'].includes(c) && p.layer === 'found') num('pst', 'Шаг опор', [1500, 1800, 2200], 2200);
  if (c === 'ЛН') num('fw', 'Ширина ленты', [300, 400, 500, 600], 400);
  if (p.layer === 'found' && q.found && q.found !== 'none') o.push(OPT('found', 'Фундамент', Object.entries(FOUNDS).filter(([k]) => !['none', 'skids'].includes(k)).map(([k, v]) => [k, v.n, v.sub]), q.found));
  if (c === 'КР' && 'roof' in q) o.push(OPT('roof', 'Кровля', Object.entries(ROOFS).filter(([k]) => !['none', 'fabric'].includes(k)).map(([k, v]) => [k, v.n, `служит ${MATS[v.mat].life} лет`]), q.roof));
  if (c === 'ОБ' && 'clad' in q) o.push(OPT('clad', 'Фасад', Object.entries(CLADS).filter(([k]) => k !== 'none').map(([k, v]) => [k, v.n, `служит ${MATS[v.mat].life} лет`]), q.clad));
  if (['БЛ', 'Б', 'БР', 'СИ', 'МН', 'ПС', 'ДШ'].includes(c) && p.layer === 'frame' && WALLS[q.wall]) { num('D', 'Толщина стены', WALLS[q.wall].opts, q.D); o.push(OPT('wall', 'Материал стены', Object.entries(WALLS).filter(([k]) => !['tent', 'glass'].includes(k)).map(([k, v]) => [k, v.n, v.sub]), q.wall)); }
  if (['УТН', 'УТ'].includes(c) && p.wall) { o.push(OPT('ext', 'Утепление снаружи', [[0, 'Нет'], [50, '50 мм'], [100, '100 мм'], [150, '150 мм'], [200, '200 мм'], [250, '250 мм']], q.ext?.t || 0)); if (q.ext?.t) o.push(OPT('extm', 'Чем утеплять', Object.entries(EXT).filter(([k]) => k !== 'aero').map(([k, v]) => [k, v.n]), q.ext.m)); }
  if (c === 'УТК' || c === 'УТ' && !p.wall && p.name.includes('кров')) o.push(OPT('rx', 'Поверх стропил', [[0, 'Нет'], [50, '50 мм'], [100, '100 мм'], [150, '150 мм'], [200, '200 мм']], q.rx?.t || 0));
  if (p.fin) { const R = q.rooms?.length && p.room != null && typeof p.room === 'number'; o.push(OPT('fin', R ? 'Пол в этой комнате' : 'Чистовой пол', Object.entries(FINISH).map(([k, v]) => [k, v.n, v.sub]), Object.keys(FINISH).find(k => FINISH[k].mat === p.mat))); }
  if (['ОК', 'ДВ'].includes(c) && p.op?.oi != null && !p.op.sky) { const w = m.openings[p.op.oi], T = OPENINGS[w?.type]; if (T) { if (!T.fit) o.push({ id: 'ow', label: 'Ширина', type: 'range', value: w.w || T.w, min: 400, max: 6000, step: 50, unit: 'мм' }); if (!T.full) o.push({ id: 'oh', label: 'Высота', type: 'range', value: w.h || T.h, min: 400, max: 3000, step: 50, unit: 'мм' }); } }
  if (p.mat === 'win' || ['СТП', 'СТ'].includes(c) && p.mat === 'glass') o.push(OPT('glz', 'Стеклопакет во всём доме', Object.entries(GLZ).map(([k, v]) => [k, v.n, `${v.sub}, U = ${(1 / v.R).toFixed(2).replace('.', ',')}`]), q.glz || 'three'));
  return o;
}
export function setOption(P, B, p, id, v) {
  const each = f => { for (const i of new Set(B.parts.filter(q => q.mark === p.mark).map(q => q.mod))) f(P.mods[i].p, P.mods[i]); };
  if (id === 'ow' || id === 'oh') { const o = P.mods[p.mod].openings[p.op.oi]; o[id[1]] = +v; return; }
  each((q, m) => { if (id === 'ext') { if (+v) q.ext = { m: q.ext?.m || 'rock', t: +v }; else delete q.ext; } else if (id === 'extm') q.ext = { ...q.ext, m: v }; else if (id === 'rx') { if (+v) q.rx = { m: q.rx?.m || 'pirb', t: +v }; else delete q.rx; }
    else if (id === 'fin') { if (typeof p.room === 'number' && q.rooms?.[p.room] && m === P.mods[p.mod]) q.rooms[p.room].fin = v; else q.fin = { ...q.fin, main: v }; } else if (id === 'wall') { q.wall = v; q.D = WALLS[v].D; } else q[id] = ['found', 'roof', 'clad', 'glz'].includes(id) ? v : +v; });
}
export function card(P, B, D, mark, { money, cur = 1 } = {}) {
  const g = B.groups.find(q => q.mark === mark); if (!g) return null; const p = g.ex, M = MATS[p.mat], M0 = m => MATS[m], bar = p.kind === 'bar' || p.kind === 'strip'; void cur;
  const cost = (mt, q = p) => { const u = MATS[mt].unit, pr = price(P, mt) * (q.k || 1); if (q.price1 != null) return q.price1; return u === 'м³' ? q.vol * pr : u === 'м²' ? (q.area || q.qty || 0) * pr : u === 'лист' ? (q.area || 0) / (MATS[mt].sheet ? MATS[mt].sheet[0] * MATS[mt].sheet[1] / 1e6 : 3) * pr : u === 'кг' ? (q.mass || 0) * pr : (q.qty || 1) * pr; }, one = cost(p.mat), kg = p.mass || 0;
  const facts = [['Материал', M.n]]; if (bar) facts.push(['Сечение', p.round ? 'Ø' + p.sec[0] : [...p.sec].sort((a, b) => a - b).join('×') + ' мм'], ['Длина', nf(p.L) + ' мм']); else if (p.bb && p.kind !== 'item') facts.push(['Размер', `${nf(p.bb[0])}×${nf(p.bb[1])}×${nf(p.t, 1)} мм`]); if (p.area && !bar) facts.push(['Площадь', nf(p.area, 2) + ' м²']); if (kg > .01) facts.push(['Масса', nf(kg, kg < 10 ? 2 : 0) + ' кг']); if (one > 0) facts.push(['Цена детали', money(one)]); facts.push(['В доме', `${g.n} шт`]);
  const more = [['Этап', STAGES[p.stage]]]; if (g.mass > .1) more.push(['Масса всех', nf(g.mass) + ' кг']); if (g.vol > .001) more.push(['Объём всех', nf(g.vol, 3) + ' м³']); if (g.area > .01) more.push(['Площадь всех', nf(g.area, 1) + ' м²']); if (one > 0) more.push(['Цена всех', money(one * g.n)]); if (M.life) more.push(['Срок службы', `около ${M.life} лет`]); if (M.lam) more.push(['Теплопроводность', M.lam + ' Вт/(м·К)']); if (M.dens) more.push(['Плотность', M.dens + ' кг/м³']); if (STR[p.mat]) more.push(['Прочность на изгиб', STR[p.mat][0] + ' МПа'], ['Модуль упругости', nf(STR[p.mat][1]) + ' МПа']); if (bar && M.stock) more.push(['Продаётся длиной', M.stock.map(v => v / 1000).join(', ') + ' м']); const lin = bar && D.lin.find(l => l.mat === p.mat && l.bars.some(b => b.cuts.some(c => c.mark === mark))); if (lin) more.push(['Обрезки в раскрое', nf(lin.waste * 100) + ' %']);
  const role = roleOf(p), R = ROLES[role], m0 = p.mat0 || p.mat, ck = (R?.k ? D.chk.list.filter(q => R.k.test(q.name) && (q.mi == null || q.mi === p.mod)) : /^(СВ|ГШ|БС|ЛН|ПЛ|ФТ|РСТ|ПЯТ|СТП)$/.test(p.code) && p.layer === 'found' ? D.chk.list.filter(q => /сваю|грунт|опор/.test(q.name) && q.mi === p.mod) : p.code === 'БЛ' || p.code === 'МН' ? D.chk.list.filter(q => /Кладка|жёсткость/.test(q.name) && q.mi === p.mod) : []).slice(0, 4);
  const calc = ck.map(q => ({ name: q.name, value: `${nf(q.val, 1)} из ${nf(q.lim, 1)} ${q.unit}`, use: Math.min(q.u, 9), ok: q.u > 1 ? -1 : q.u > .92 ? 0 : 1, text: q.note + (q.u > 1 ? `. Исправить: ${q.fix}` : '') }));
  if (M.lam && p.t > 9 && p.kind === 'fill') calc.push({ name: 'Сопротивление теплу', value: `${nf(p.t / 1000 / M.lam, 2)} м²·К/Вт`, text: `Слой ${nf(p.t)} мм` });
  let materials = null, list = R ? R.m : null; if (list) { if (!list.includes(m0)) list = [m0, ...list]; const S0 = STR[p.mat] || [13, 1e4]; list = list.map(k => { const s = STR[k], u = s && calc.length ? Math.max(...ck.map(q => q.u * (/прогиб/.test(q.name) ? S0[1] / s[1] : S0[0] / s[0])), 0) : 0, x = M0(k), dl = x.lam && M.lam ? `λ ${String(x.lam).replace('.', ',')}` : ''; return { id: k, name: x.n, note: [x.life && `служит ${x.life} лет`, dl].filter(Boolean).join(', '), kg: p.vol ? nf(p.vol * x.dens, 1) + ' кг' : '', price: money(cost(k)), ok: u > 1.001 ? -1 : u > .92 ? 0 : 1, look: { color: x.col } }; }); materials = { cur: p.mat, list }; }
  const T = mesh(p.g), metal = ['metal', 'steel', 'pile', 'hub', 'copper', 'steelc', 'corten'].includes(p.mat);
  const model = [{ pos: T.pos, nor: T.nor, color: M.col, rough: metal ? .4 : p.mat === 'glass' ? .06 : .78, metal: metal ? .7 : 0, opacity: p.mat === 'glass' ? .4 : 1 }];
  if (['ОК', 'ДВ'].includes(p.code)) for (const q of B.parts) if (q.kind === 'vis' && q.mod === p.mod && q.op === p.op && q.wall === p.wall) { const t = mesh(q.g); model.push({ pos: t.pos, nor: t.nor, color: MATS[q.mat].col, rough: q.mat === 'glass' ? .05 : .5, metal: q.mat === 'steel' ? .8 : 0, opacity: q.mat === 'glass' ? .4 : 1 }); }
  const opts = options(P, B, p), nm = p.name.replace(/, подрезка|, целая/, '');
  return { title: nm, mark, sub: `${R ? R.n : STAGES[p.stage]}`, qty: g.n, model, facts, more, calc, materials, options: opts, joins: joins(B, p), make: make(p, g), buy: one > 0 ? { price: money(one * g.n), note: `за все ${g.n} шт., ${M.src === 'p' ? 'цена из прайса' : 'цена ориентировочная'}` } : null, warn: ck.some(q => q.u > 1) ? 'Предварительный расчёт не проходит. Выберите сечение или материал крепче.' : null, p, sheet: p.kind === 'sheet' };
}
void bbox2; void subKey;
