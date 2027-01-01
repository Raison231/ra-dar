// Паспорт проекта: всё, что показывает страница проекта и страница покупателя. Чистые данные, без DOM: работает в браузере и в Node.
// passport(проект, {kind}) → f. Новый дом, машина или вещь описываются сами, отдельные тексты не нужны.
import { all as things, clean as tidy } from '../engine/assets/things.js';
import { MATS, WALLS, CLADS, ROOFS, FOUNDS, ROOF_FORMS, CITIES, FAMS, CUR, PRESETS, GROUND } from '../engine/catalog.js';
import { build } from '../engine/build.js';
import { linear, sheets } from '../engine/cutting.js';
import { estimate } from '../engine/cost.js';
import { thermal, checks } from '../engine/checks.js';
import { engineering, HEAT, VENT, SEWER, WATER } from '../engine/engineering.js';
import { wallPie, roofPie, floorPie, Rwall, Rroof, Rfloor, glzOf } from '../engine/layers.js';
import { hasRooms, roomsOf, roomAreas, roomMid } from '../engine/rooms.js';
import { LOCS } from '../engine/terrain.js';
import { planSvg } from './plan.js';

export const MARKUP = 30; // наценка страницы продажи, %, если продавец не задал свою
export const nf = (v, d = 0) => Number(v).toLocaleString('ru-RU', { maximumFractionDigits: d }).replace(/\u00a0/g, '\u202f');
export const plural = (n, a, b, c) => { const k = Math.abs(Math.round(n)) % 100, q = k % 10; return k > 10 && k < 20 ? c : q === 1 ? a : q > 1 && q < 5 ? b : c; };
const low = s => s && !/^[A-ZА-Я]{2}|^HPL|^Ø/.test(s) ? s[0].toLowerCase() + s.slice(1) : s;
export const nice = v => { const k = v >= 1e6 ? 1e4 : v >= 1e5 ? 1e3 : v >= 1e4 ? 100 : v >= 1e3 ? 10 : 5; return Math.round(v / k) * k; };
export const sell = (cost, markup = MARKUP) => nice(cost * (1 + markup / 100));
export const money = (v, s) => nf(v) + '\u202f' + s;

const WALLT = { frame: 'каркасный', log: 'бревенчатый', timber: 'из бруса', plank: 'из мини-бруса', clt: 'из CLT-панелей', sip: 'из СИП-панелей', gas: 'из газобетона', brick: 'из керамоблока', mono: 'монолитный', glulam: 'из клеёного бруса', lafet: 'из лафета', eco: 'каркасный с эковатой', straw: 'каркасный с соломой', pir: 'из сэндвич-панелей', pumice: 'из пемзоблока', shellst: 'из ракушечника', tuff: 'из туфа', arbolit: 'из арболита', hemp: 'из гемпкрита', icf: 'монолитный в термоблоках', print3d: 'напечатанный на 3D-принтере', glass: 'стеклянный', tent: 'тентовый' };
const FAMT = { dome: 'Купольный дом', zome: 'Дом-зом', crystal: 'Дом-кристалл', barrel: 'Дом-бочка', yurt: 'Юрта', tipi: 'Типи' };
const PLACE = { flat: 'на ровном участке', lake: 'у горного озера', batumi: 'на берегу моря в Батуми', cliff: 'над морем', adjara: 'в горной Аджарии', borjomi: 'в лесу Боржоми', river: 'в ущелье у реки', svaneti: 'в Местии, на склоне', kazbegi: 'под Казбеком', gudauri: 'в Гудаури', kakheti: 'среди виноградников Кахетии', tbilisi: 'на холмах у Тбилиси', gareji: 'в степи Гареджи' };
const pie = (n, sub, l, R) => ({ n, sub, R: R > 0 ? +R.toFixed(1) : 0, list: l.filter(q => !q.ground && (q.t >= 1 || q.air)).map(q => ({ n: q.n, t: q.t, col: q.air ? null : '#' + (MATS[q.mat]?.col ?? 0xcccccc).toString(16).padStart(6, '0') })) });

// Опубликованный проект приходит без внутренних цен продавца: для расчёта сроков берутся обычные
const FLAT = { loc: 'flat', light: 'day', slope: 0, dir: 0 };
const withCost = P => ({ ...P, prices: P.prices || {}, cost: P.cost || { labour: 640, reserve: 8, overhead: 12, crew: P.crew || 4 } });
export function house(P0, B) {
  const P = withCost(P0); B ||= build(P);
  const lin = linear(B.parts), sh = sheets(B.parts, { cnc: P.cnc }), th = thermal(P, B), en = engineering(P, B, th), est = estimate(P, B, lin, sh, en.rows), ck = checks(P, B).list, pre = PRESETS.find(p => p.id === P.preset);
  const [sym, one] = CUR[P.cur] || CUR.RUB, cv = v => v / (P.cur === 'GEL' ? P.rate || one : 1), S = B.stats, own = B.mods.map((m, i) => ({ m, i })).filter(({ m }) => !FAMS[m.fam].site && m.fam !== 'link' && !m.skip);
  const at = i => B.env.filter(e => e.mod === i && e.kind === 'floor').reduce((s, e) => s + e.area, 0), main = [...own].sort((a, b) => at(b.i) - at(a.i))[0]?.m || B.mods[0], p = main.p, flat = ['house', 'ngon', 'plan'].includes(main.fam), bare = !!p.bare || S.floor < 4;
  const floors = Math.max(1, ...own.map(({ m }) => m.fam === 'house' && !(GROUND.includes(m.p.form) && m.p.form !== 'aframe') ? m.p.floors || 1 : 1)), city = CITIES[P.city] || {}, loc = P.site?.loc && LOCS[P.site.loc];
  // помещения
  const rooms = own.flatMap(({ m }) => { if (!hasRooms(m)) return []; const A = roomAreas(m.p); return roomsOf(m.p).map((r, k) => ({ n: r.n || 'Комната', f: r.f || 0, u: r.u, A: A[k], house: own.length > 1 ? m.name : '', c: toWorld(m, roomMid(m.p, r)) })); }).filter(r => r.A > 1);
  const cnt = (...u) => rooms.filter(r => u.includes(r.u)).length, beds = cnt('sleep'), baths = cnt('bathroom', 'shower');
  const plans = bare ? [] : Array.from({ length: floors }, (_, f) => planSvg(B, own, f, rooms)).filter(Boolean);
  // описание словами
  const w = WALLS[p.wall], rep = own.length > 1 && !rooms.length ? `${own.length} ${plural(own.length, 'модуль', 'модуля', 'модулей')}` : '', area = Math.round(S.floor);
  const nk = rep ? 'комплекс' : 'дом', wt = WALLT[p.wall] || '', [w1, ...w2] = wt.split(' '), adj = /ый$/.test(w1), same = new Set(own.map(({ m }) => m.fam)).size < 2;
  const what = flat && same ? [['Одноэтажный', 'Двухэтажный', 'Трёхэтажный'][floors - 1] || 'Многоэтажный', adj ? w1 : '', nk, ...(adj ? w2 : [wt])].filter(Boolean).join(' ') : rep ? 'Комплекс домиков' : FAMT[main.fam] || 'Сборная конструкция';
  const wallsT = flat ? p.clad !== 'none' && CLADS[p.clad]?.mat ? `Фасад: ${low(CLADS[p.clad].n)}` : `Стены: ${low(w?.n || '')}` : '', roofT = ROOFS[p.roof]?.mat ? `кровля: ${low(ROOFS[p.roof].n)}` : '', fT = FOUNDS[p.found]?.n && !['none'].includes(p.found) ? `основание: ${low(FOUNDS[p.found].n.replace(/ \(.*/, ''))}` : '', tail = [wallsT, roofT, fT].filter(Boolean).join(', ');
  const text = bare ? `Каркас из ${nf(S.n)} ${plural(S.n, 'детали', 'деталей', 'деталей')}. Раскрой, чертежи и порядок сборки входят в проект.` : `${what}${rep ? `: ${rep}` : ''}, ${area} м² пола${rooms.length ? `, ${beds} ${plural(beds, 'спальня', 'спальни', 'спален')} и ${baths} ${plural(baths, 'ванная', 'ванные', 'ванных')}` : ''}. ${tail ? tail[0].toUpperCase() + tail.slice(1) + '.' : ''}`.trim();
  // участок и соседние постройки
  const site = B.mods.filter(m => FAMS[m.fam].site && !m.skip).reduce((o, m) => { const k = m.name || FAMS[m.fam].n; o[k] = (o[k] || 0) + 1; return o; }, {}), around = Object.entries(site).map(([n, k]) => k > 1 ? `${n}, ${k} шт.` : n);
  const layers = flat && !bare ? [pie('Стена', w?.n, wallPie(p), Rwall(p, p.wall, p.D, p.insul)), ...(p.roof !== 'none' ? [pie('Крыша', ROOF_FORMS[p.form]?.n || 'Скатная', roofPie(p), Rroof(p, undefined, p.insul))] : []), pie('Пол', FOUNDS[p.found]?.n, floorPie(p), Rfloor(p))] : [];
  const g = en.g, infra = S.floor < 4 || !en.rows.length ? [] : [
    ['Тепло', `${HEAT[g.heat].n}. Дому нужно до ${nf(Math.max(th.kW, .1), 1)} кВт при ${city.tc} °C на улице`], ['Воздух', `${VENT[g.vent].n} вентиляция, ${VENT[g.vent].sub}`], ['Вода', `${g.water === 'well' ? 'Скважина с насосом' : 'Ввод от водопровода'}, ${nf(en.pts)} ${plural(en.pts, 'точка', 'точки', 'точек')} подключения`], ['Канализация', { city: 'Подключение к городской сети', septic: `Септик с полем фильтрации на ${en.ppl} человек`, bio: `Станция биоочистки на ${en.ppl} человек` }[g.sewer]],
    ['Электрика', 'Розетки, свет, щит с защитой, заземление, датчики дыма и протечки'], ...(g.pv > 0 ? [['Солнце', `Панели на ${nf(g.pv, 1)} кВт`]] : []), ['Окна', `${glzOf(p).n} стеклопакет, ${glzOf(p).sub.replace(/, обычный выбор/, '')}`]];
  const own2 = things(tidy(P), B).reduce((o, t) => { const n = t.asset.name || 'Вещь'; o[n] = (o[n] || 0) + 1; return o; }, {}), ownN = Object.entries(own2).map(([n, k]) => k > 1 ? `${n}, ${k} шт.` : n);
  if (ownN.length) infra.push(['Стоит в проекте', `${ownN.slice(0, 8).join(', ')}${ownN.length > 8 ? ` и ещё ${ownN.length - 8}` : ''}. В цену дома не входит`]);
  // цены: себестоимость в валюте проекта, наценку добавляет страница
  const crew = P.cost.crew * 6.4, kit = est.mat * (1 + P.cost.reserve / 100), d2 = Math.ceil((est.fin.hours + est.eng.hours) / crew), full = est.fin.total + est.eng.total > 1, k = P.cost;
  const tiers = [{ id: 'kit', n: 'Комплект деталей', d: 'Собираете сами или со своей бригадой', cost: cv(kit), days: 0, inc: ['Материалы коробки с запасом', 'Раскрой и марки деталей', 'Чертежи и порядок сборки'] },
    { id: 'box', n: bare ? 'Собранный каркас' : 'Коробка', d: bare ? 'Детали и сборка на месте' : 'Дом стоит, внутри черновой пол', cost: cv(est.total), days: est.days, inc: bare ? ['Всё из комплекта', 'Сборка бригадой'] : ['Фундамент, стены, крыша', ...(B.env.some(e => e.kind === 'window' || e.kind === 'glass' || e.kind === 'door') ? ['Окна и двери'] : []), ...(p.insul ? ['Утепление и фасад'] : []), 'Работа бригады'] },
    ...(full ? [{ id: 'full', n: 'Дом с инженерией', d: 'Можно подключать и обставлять', cost: cv(est.all), days: est.days + d2, inc: ['Всё из коробки', ...(est.fin.total > 1 ? ['Чистовые полы'] : []), 'Отопление и вентиляция', 'Вода, канализация, электрика'] }] : [])];
  const days = est.days, span = d => d < 10 ? `${nf(d, 1)} ${d % 1 ? 'дня' : plural(d, 'день', 'дня', 'дней')}` : `${Math.ceil(d / 5)} ${plural(Math.ceil(d / 5), 'неделя', 'недели', 'недель')}`;
  const box = S.box, dim = flat && own.length === 1 && main.fam === 'house' ? `${nf(p.W / 1000, 1)} × ${nf(p.L / 1000, 1)} м` : '', top = Math.round((Math.max(...B.parts.filter(q => q.layer === 'rafter' || q.layer === 'cover' || q.layer === 'shell').map(q => q.g.o[1]), 0)) / 100) / 10; void box; void top;
  return { v: 1, kind: 'house', preset: P.preset, name: P.name, lead: pre && pre.n === P.name ? pre.d : what, text, what, area, floors, beds, baths, cur: sym, tiers, markup: MARKUP,
    big: [...(bare ? [] : [[nf(S.floor, S.floor < 30 ? 1 : 0) + ' м²', 'площадь пола']]), ...(rooms.length ? [[String(beds), plural(beds, 'спальня', 'спальни', 'спален') + (baths ? `, ${baths} ${plural(baths, 'ванная', 'ванные', 'ванных')}` : '')]] : [[nf(S.n), plural(S.n, 'деталь', 'детали', 'деталей') + ' с марками и чертежами']]), [span(days).replace(/ /, '\u202f'), 'сборка коробки бригадой из ' + k.crew]],
    specs: [...(dim ? [['Размер', dim]] : []), ...(flat ? [['Этажи', String(floors)], ['Стены', `${w.n}, ${w.sub}`]] : [['Конструкция', `${FAMS[main.fam].n}, ${low(FAMS[main.fam].d || '')}`]]), ...(CLADS[p.clad]?.mat ? [['Фасад', CLADS[p.clad].n]] : []), ...(ROOFS[p.roof] ? [['Кровля', ROOFS[p.roof].n]] : []), ...(FOUNDS[p.found] && p.found !== 'none' ? [['Фундамент', `${FOUNDS[p.found].n}${FOUNDS[p.found].life ? `, служит около ${FOUNDS[p.found].life} лет` : ''}`]] : []), ...(S.wood > .1 ? [['Дерево', `${nf(S.wood, 1)} м³`]] : []), ['Масса', S.mass < 1500 ? `${nf(S.mass)} кг` : `${nf(S.mass / 1000)} т`], ...(city.n ? [['Климат расчёта', city.n]] : [])],
    place: { id: P.site?.loc || '', n: loc ? PLACE[P.site.loc] || loc.n : '', slope: P.site?.slope || 0, around }, rooms, plans, layers, infra, steps: est.plan.map(r => ({ n: r.name, s: r.start, d: r.days, k: r.stage, e: +((B.parts.findLastIndex(q => q.stage <= r.stage) + 1) / B.parts.length).toFixed(4) })), days,
    bad: ck.filter(c => c.u > 1).map(c => ({ n: c.name, fix: c.fix })), warn: B.warnings, costs: { rows: [['Материалы коробки', cv(est.mat)], ['Работа', cv(est.lab)], [`Запас ${k.reserve} %`, cv(est.res)], [`Накладные ${k.overhead} %`, cv(est.ovh)], ...(est.fin.total > 1 ? [['Чистовые полы с работой', cv(est.fin.total)]] : []), ...(est.eng.total > 1 ? [['Инженерия с работой', cv(est.eng.total)]] : [])], total: cv(est.all) },
    out: ['Участок и разрешение на строительство', 'Доставка материалов', 'Подключение к сетям за границей участка', ...(rooms.length || !bare ? ['Мебель, кухня и сантехника, которых нет в смете'] : []), 'Геология и проверка проекта инженером'], n: S.n, make: flat => flat && P.site ? build({ ...P, site: FLAT }) : P.site ? B : { ...B, site: FLAT }, note: 'Дни посчитаны по трудозатратам. Поставка материалов и выдержка бетона сверх этого.' };
}
// Координаты комнаты на участке
function toWorld(m, [x, z]) { const a = m.at, r = (a.rot || 0) * Math.PI / 180, X = x + m.cx[0], Z = z + m.cx[1]; return [X * Math.cos(r) + Z * Math.sin(r) + a.x, -X * Math.sin(r) + Z * Math.cos(r) + a.z]; }

// ---------- техника ----------
export async function car(c0) {
  const [{ build: bc, GR }, C, M, K] = await Promise.all([import('../engine/cars/build.js'), import('../engine/cars/catalog.js'), import('../engine/cars/bom.js'), import('../engine/cars/checks.js')]), { kind, ...c } = c0; void kind;
  const b = bc(c), E = C.ENG[b.c.eng], [sym, k] = C.CUR[b.c.cur] || C.CUR.GEL, rate = b.c.rate || k, $ = M.money(b), R = K.calc(b), T = C.TYPES[b.c.type], pre = C.PRESETS.find(p => p.id === b.c.preset), n = b.parts.filter(p => !p.man).length, sz = [0, 1, 2].map(i => (b.box[1][i] - b.box[0][i]) / 1000), base = C.BASE[b.c.base], water = b.c.type[0] === 'j', vm = R.dr?.vm, hp = E.kw * 1.36;
  return { v: 1, kind: 'cars', preset: b.c.preset, name: b.c.name || pre?.n || T, lead: pre?.d || T, what: T, text: `${T}, ${nf(b.m0)} кг без людей. Мотор ${E.n}, ${nf(hp)} л. с.${base && b.c.base !== 'none' ? ` Агрегаты от донора: ${base.n}.` : ''}`, cur: sym, markup: MARKUP, make: () => b,
    big: [[nf(b.m0) + ' кг', 'масса без людей'], [nf(hp) + ' л. с.', E.n], vm ? [nf(vm) + ' км/ч', 'расчётная скорость'] : [nf(n), plural(n, 'деталь', 'детали', 'деталей')]],
    specs: [['Тип', T], ['Мест', String(b.c.seats || 1)], ['Размер', `${nf(sz[2], 2)} × ${nf(sz[0], 2)} × ${nf(sz[1], 2)} м`], ['Мотор', `${E.n}, ${nf(E.kw, 1)} кВт`], ...(E.nm ? [['Момент', `${nf(E.nm)} Н·м`]] : []), ...(b.c.sR && !water && C.SUSP[b.c.sR] ? [['Задняя подвеска', C.SUSP[b.c.sR]]] : []), ['Рама', C.STEEL[b.c.steel]?.n || 'Сталь'], ['Корпус', { print: '3D-печать по частям', glass: 'Стеклопластик' }[b.c.fab] || C.BODIES[b.c.body]?.[0] || 'Без корпуса']],
    units: GR.map(([g, nm]) => { const L = b.parts.filter(p => p.g === g && !p.man); return L.length ? [nm, L.length, L.reduce((s, p) => s + p.kg, 0)] : null; }).filter(Boolean),
    rooms: [], plans: [], layers: [], infra: [], steps: [], place: { around: [] }, bad: (R.list || []).filter(q => q.ok === -1 || q.ok === false).map(q => ({ n: q.n, fix: q.why || q.note || '' })), warn: b.warn || [], n,
    tiers: [{ id: 'kit', n: 'Комплект для сборки', d: 'Рама, узлы, корпус и покупные детали', cost: $.total * rate, days: 0, inc: ['Трубы и пластины рамы', base && b.c.base !== 'none' ? 'Донор или его агрегаты' : 'Мотор и привод', 'Корпус и покупные узлы', 'Чертежи, схема проводки, порядок сборки'] }], costs: { rows: $.g.map(([a, v]) => [a, v * rate]), total: $.total * rate },
    out: ['Сборка и сварка: её считает мастерская', 'Доставка', 'Регистрация: правила для самодельной техники свои в каждой стране'], note: '' };
}
// ---------- предметы ----------
const RATE = 31.95, WORK = 640; // ₽ за лари и ₽ за час, как в смете домов
export async function item(spec) {
  const C = await import('../ui/predmet/core.js'), b = C.build(spec), sz = b.stats.size, by = {}; let mat = 0;
  for (const p of b.parts) { const a = MATS[C.MAT[p.mat].app] || MATS.board, v = (p.v || 0) / 1e9, per = p.mat === 'soft' ? 11000 : a.sheet ? a.price / (a.sheet[0] * a.sheet[1] * a.t / 1e9) : a.unit === 'м³' ? a.price : a.unit === 'кг' ? a.price * a.dens : a.unit === 'шт' ? 9000 : a.price / ((a.t || 10) / 1000), c = v * per * 1.25; mat += c; const k = C.MAT[p.mat].n; by[k] = (by[k] || 0) + (p.kind === 'fast' ? 0 : 1); }
  const hw = b.stats.fast * 12, h = 1.5 + b.stats.n * .09 + b.stats.uniq * .25, mats = Object.entries(by).filter(q => q[1]).sort((a, c) => c[1] - a[1]), n = b.stats.n;
  return { v: 1, kind: 'items', preset: spec.id, name: spec.name, lead: spec.why || '', what: 'Предмет', text: `${sz.map(v => nf(v / 10)).join(' × ')} см, ${nf(b.stats.mass, 1)} кг. ${mats[0]?.[0] || ''}, ${n} ${plural(n, 'деталь', 'детали', 'деталей')} с разметкой под крепёж.`, cur: '₾', markup: MARKUP, make: () => itemScene(C, b),
    big: [[nf(n), plural(n, 'деталь', 'детали', 'деталей')], [nf(b.stats.mass, 1) + ' кг', 'вес'], [nf(Math.max(...sz) / 10) + ' см', 'самая длинная сторона']],
    specs: [['Ширина', `${nf(sz[0])} мм`], ['Глубина', `${nf(sz[1])} мм`], ['Высота', `${nf(sz[2])} мм`], ['Материал', mats.map(q => q[0]).slice(0, 3).join(', ')], ...(b.stats.fast ? [['Крепёж', `${nf(b.stats.fast)} шт.`]] : [])], units: b.groups.filter(g => g.kind !== 'fast').slice(0, 12).map(g => [g.name, g.n, g.mass]),
    rooms: [], plans: [], layers: [], infra: [], steps: [], place: { around: [] }, bad: [], warn: b.warn || [], n,
    tiers: [{ id: 'kit', n: 'Готовые детали', d: 'Раскроены и обработаны, собираются дома', cost: (mat + hw + h * WORK) / RATE, days: 0, inc: ['Детали с отверстиями и пазами', 'Крепёж', 'Инструкция по сборке'] }], costs: { rows: [['Материалы с отходом', mat / RATE], ['Крепёж', hw / RATE], [`Изготовление, ${nf(h, 1)} ч`, h * WORK / RATE]], total: (mat + hw + h * WORK) / RATE }, out: ['Доставка', 'Покраска в цвет'], note: '' };
}
const itemScene = (C, b) => ({ parts: b.parts.map((p, i) => ({ ...p, i, mat: C.MAT[p.mat].app, layer: p.layer || 'item', stage: 11 })), stats: { box: b.box.flat() }, pads: [], site: FLAT });
export const kindOf = d => d?.kind === 'cars' || d?.kind === 'items' ? d.kind : 'house';
// Съёмке предмет нужен проектом со списком items
export const filmItem = d => d.items ? d : { v: 1, name: d.name, items: [{ id: 'a', ref: 'a', name: d.name, spec: d.spec || d, x: 0, z: 0, rot: 0 }] };
export const itemSpec = d => { const i = d.items ? d.items.find(q => q.id === d.act) || d.items[0] : d; return i.spec ? { ...i.spec, name: i.name || i.spec.name || d.name } : i; }; // проект раздела «Предметы» хранит несколько вещей
export const passport = async (d, kind = kindOf(d)) => kind === 'cars' ? car(d) : kind === 'items' ? item(itemSpec(d)) : house(d);
// Цены страницы: без себестоимости и наценки, покупателю их не показываем
export const prices = (f, markup = f.markup) => f.tiers.map(({ cost, ...t }) => ({ ...t, price: sell(cost, markup) }));

// Проект для публикации: без себестоимости, своих цен, наценки и рабочих заметок продавца
export function clean(d) { const { prices, cost, ledger, sales, refText, film, films, ...r } = structuredClone(d); void films; void prices; void ledger; void sales; void refText; void film; if (cost?.crew) r.crew = cost.crew; return r; }
// Открыть вторую наценку нельзя: наружу уходят только готовые цены
// film: одна выбранная запись из P.films или null, остальные ролики проекта наружу не уходят
export function pub(d, f, sale = {}, film = null) { const { markup, base, ...s } = sale; void base; return { v: 1, kind: f.kind, name: s.title || f.name, project: clean(d), sale: s, prices: prices(f, markup ?? f.markup), ...(film && s.film !== 'none' ? { film } : {}), at: Date.now() }; }
// Ролик по шаблону, пока продавец не выбрал свой
export const FILM = { house: { tpl: 'dom-prodazha', fmt: '9x16' }, cars: { tpl: 'car-prodazha', fmt: '9x16' }, items: { tpl: 'item-market', fmt: '1x1' } };
