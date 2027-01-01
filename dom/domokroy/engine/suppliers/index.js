// Поиск производств: данные, расстояния, виды по материалам дома. Без DOM. Договор: /mnt/project-files/update-2027/proizvodstva.md
import TOWNS from './geo/towns.js';
let S = null;
// Одна копия базы на всё приложение; грузится при первом вызове
export const load = () => S ||= import('./data/base.js').then(m => { const d = m.default; d.byId = new Map(d.places.map(p => [p.id, p])); d.cat = new Map(d.cats.map(c => [c.id, c])); d.priceOf = new Map(); for (const q of d.prices) if (q.place) d.priceOf.has(q.place) ? d.priceOf.get(q.place).push(q) : d.priceOf.set(q.place, [q]); return d; }).catch(e => { S = null; throw e; });
export const COUNTRY = { ge: 'Грузия', ru: 'Россия', by: 'Беларусь' };
export const KINDS = { factory: 'Производство', sawmill: 'Лесопилка', quarry: 'Карьер', shop: 'Магазин', dealer: 'Дилер', market: 'Рынок', service: 'Услуги' };
export const MAKERS = new Set(['factory', 'sawmill', 'quarry']);
export const towns = TOWNS.split(';').map(s => { const [n, c, lat, lng, k] = s.split(','); return { n, c: { g: 'ge', r: 'ru', b: 'by' }[c], lat: +lat, lng: +lng, k: +k }; });
const low = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[^a-zа-я0-9ა-ჰ]+/g, ' ').trim();
export function findTowns(q, n = 8) { const t = low(q); if (!t) return []; const a = [], b = []; for (const c of towns) { const s = low(c.n); if (s.startsWith(t)) a.push(c); else if (s.includes(' ' + t) || t.length > 3 && s.includes(t)) b.push(c); } return [...a, ...b].slice(0, n); }
export const townBy = (n, c) => towns.find(t => low(t.n) === low(n) && (!c || t.c === c));
export function nearTown(lat, lng) { let b = null, d = 1e9; for (const t of towns) { const k = hav(t, { lat, lng }); if (k < d) { d = k; b = t; } } return b && { ...b, km: d }; }

// ---------- расстояния ----------
const R = Math.PI / 180;
export function hav(a, b) { const s = Math.sin((b.lat - a.lat) * R / 2), t = Math.sin((b.lng - a.lng) * R / 2); return 12742 * Math.asin(Math.sqrt(s * s + Math.cos(a.lat * R) * Math.cos(b.lat * R) * t * t)); }
// Единственный открытый автомобильный переход между Россией и Грузией
export const LARS = { n: 'Верхний Ларс', lat: 42.745, lng: 44.622 };
const WIND = { ge: 1.4, ru: 1.2, by: 1.2 }; // во сколько раз дорога длиннее прямой: оценка, в горах больше
// → { km по прямой, road оценка по дороге, via переход или null }
export function way(a, b) {
  const far = (a.c === 'ge') !== (b.c === 'ge'), km = hav(a, b); if (!far) return { km, road: km * (WIND[b.c] || 1.25), via: null };
  const g = a.c === 'ge' ? a : b, r = g === a ? b : a; return { km, road: hav(g, LARS) * WIND.ge + hav(LARS, r) * WIND.ru, via: LARS };
}

// ---------- деньги ----------
export const UNIT = { m3: 'м³', m2: 'м²', m: 'м', kg: 'кг', t: 'т', pcs: 'шт', set: 'компл.', bag: 'мешок' }, SIGN = { GEL: '₾', USD: '$', EUR: '€', RUB: '₽', BYN: 'Br' };
export const toCur = (S, v, from, to) => { if (from === to) return v; const r = { GEL: 1, ...(S.fx?.rates || {}) }; return r[from] && r[to] ? v * r[from] / r[to] : null; };
const num = v => Number(v).toLocaleString('ru-RU', { maximumFractionDigits: v < 1000 ? 2 : 0 });
export function priceText(q) { const u = UNIT[q.unit] || q.unit, s = SIGN[q.cur] || q.cur; return `${q.type === 'from' ? 'от ' : q.type === 'avg' ? 'в среднем ' : ''}${num(q.price)}${q.max ? '–' + num(q.max) : ''} ${s} за ${u}${q.norm && q.norm.unit !== q.unit ? `, это ${num(q.norm.price)} ${s} за ${UNIT[q.norm.unit] || q.norm.unit}` : ''}`; }
// Сравнимая цена: приведённая к м³, м² или кг, если она посчитана
export const comp = q => q.norm || { unit: q.unit, price: q.price };
// Самая низкая цена места по выбранным видам
export function priceAt(S, id, cats) { const L = (S.priceOf.get(id) || []).filter(q => !cats?.length || cats.includes(q.cat)); return L.length ? L.reduce((a, b) => (toCur(S, comp(b).price, b.cur, 'GEL') ?? 1e12) < (toCur(S, comp(a).price, a.cur, 'GEL') ?? 1e12) ? b : a) : null; }

// ---------- поиск ----------
// o: { cats, at: {lat,lng,c}, countries, makers: только производства, q: текст, n }
export function near(S, o = {}) {
  const C = o.cats?.length ? new Set(o.cats) : null, W = o.countries?.length ? new Set(o.countries) : null, words = low(o.q).split(' ').filter(Boolean), r = [];
  for (const p of S.places) {
    if (W && !W.has(p.c) || C && !p.cats.some(k => C.has(k)) || o.makers && !MAKERS.has(p.kind)) continue;
    if (words.length) { p._t ??= low([p.name, p.local, p.city, p.region, p.addr, p.what, p.note, KINDS[p.kind], ...p.cats.map(k => S.cat.get(k)?.n)].join(' ')); if (!words.every(w => p._t.includes(w.length > 5 ? w.slice(0, -2) : w))) continue; }
    const w = o.at && p.lat != null ? way(o.at, p) : { km: null, road: null, via: null }; r.push({ p, ...w, price: priceAt(S, p.id, o.cats) });
  }
  // Профиль важнее: при равной дороге выше тот, у кого вид главный; без точки в конец
  const score = q => q.road == null ? 1e9 : q.road + 3 + (C && !C.has(q.p.cats[0]) ? q.road * .15 + 3 : 0); r.sort((a, b) => score(a) - score(b) || a.p.name.localeCompare(b.p.name, 'ru')); return o.n ? r.slice(0, o.n) : r;
}
export const kmText = q => q.road == null ? 'расстояние неизвестно' : `${q.p?.geo === 'city' || q.road >= 20 ? 'около ' : ''}${q.road < 10 && q.p?.geo !== 'city' ? q.road.toFixed(1).replace('.', ',') : num(Math.round(q.road / (q.road > 200 ? 10 : 1)) * (q.road > 200 ? 10 : 1) || 1)} км`;

// ---------- материалы дома → виды ----------
const M = { lumber: 'board beamT profT mini log larch clad c30 thermo linden bamb shake', glulam: 'glulam lvl clt', panels: 'osb osb22 ply ply12 ply21 sip walnut lightw', gypsum: 'gyps gypsf pexp0 screed', block: 'gas brick pumice shellst tuff arbolit icf', concrete: 'conc lean print3d f_poly', rebar: 'rebar meshs', metal: 'steel corten inox blackm brass steelc pile hub', fasteners: 'screw', insulation: 'wool eco pir pirb xps wf rock hemp aero foamg straw', membrane: 'memb dmemb profm geotex', roof: 'metal shingle polyc tile slate thatch copper ondulin membrane flash sod', facade: 'plaster clinker stonec fibre hpl', glass: 'glass glassr mirr', windows: 'win sillw', doors: 'door doorin', floor: 'f_oak f_herr f_solid f_lam f_spc f_cork f_bamb f_marm f_micro f_terr wpc', tile: 'f_tile f_big', stone: 'f_stone marb stone pave', aggregate: 'sand gravel sandf crush', bath: 'ceram', plumbing: 'pexp', sauna: 'stove saltb', solar: 'solar', light: 'lamp neonp neonc neony neong', textile: 'fabric upgrey upviolet upgreen upnavy upmust uppink', furniture: 'soft uprust upred', paint: 'paint', garden: 'grass2 courtg courtb courtc courtr courtn netn' };
const BYMAT = {}; for (const k in M) for (const m of M[k].split(' ')) BYMAT[m] = k;
// Название важнее материала: в смете «Тепловой насос» записан как керамика
const WORD = [['pool', /бассейн|перелив|чаш[иа]|подводн/], ['sauna', /саун|парн|хаммам|парогенератор|банн/], ['heating', /теплов\S* насос|котел|радиатор|тепл\S* пол|коллектор|отоплен/], ['hvac', /вентил|кондицион|рекуперат|воздуховод|сплит/], ['solar', /солнечн|инвертор/], ['electric', /щит|кабел|розет|выключат|автомат|провод|электр/], ['light', /светильник|люстр|ламп|бра\b|торшер/], ['bath', /унитаз|раковин|ванна|душ|смесител|инсталляц/], ['plumbing', /труб\S* (пнд|ппр|pex|канализ)|канализац|септик|водоснабж|насосн|скважин|бойлер|гофр/], ['appliances', /холодильник|стиральн|сушильн|плита газ|духов|посудомо|проектор|экран|телевизор|дорожка/], ['kitchen', /кухн|столешниц/], ['textile', /штор|ковер|текстил|подушк|плед/], ['furniture', /диван|кроват|матрас|стол\b|стул|кресл|шкаф|комод|стеллаж|тумб|гантел|скамь/], ['rebar', /арматур/], ['membrane', /гидроизоляц|мембран|пароизоляц|геотекстил|примыкан|псул/], ['aggregate', /щебен|песок|песчан|гравий/], ['stairs', /косоур|лестниц|ступен/], ['tile', /плитк|мозаик|керамогранит/], ['roof', /желоб|водосточ|конек|кровл/], ['cement', /цемент|раствор|кладочн/], ['insulation', /утеплител|звукоизоляц|утеплен/], ['concrete', /бетон(?!н)/], ['glass', /стекл|триплекс/], ['windows', /окн[оа]|панорам|раздвижн/], ['doors', /двер/], ['truss', /ферм[аы]/], ['panels', /фанер|осп|osb|дсп|мдф/], ['lumber', /доск|брус|планкен|вагонк|лиственниц/], ['metal', /профил|уголок|швеллер|сталь|труба/], ['fasteners', /саморез|гвозд|болт|анкер|крепеж/], ['garden', /газон|саженц|дерев[оь]|куст|забор/]];
const WORK = /выемка|разметка|планировка пятна|монтажн\S* шов|затирка|^вода$|вывоз|доставка|монтаж\b|^труд/;
export function catsFor(mat, name = '') { const t = low(name); if (t && WORK.test(t)) return []; if (mat && BYMAT[mat] && !['screw', 'ceram', 'steel', 'stove', 'soft', 'stone', 'pave', 'memb'].includes(mat)) return [BYMAT[mat]]; const w = WORD.find(([, r]) => r.test(t)); return w ? [w[0]] : mat && BYMAT[mat] ? [BYMAT[mat]] : []; }
// Просьба словами: «бетонный завод рядом с Батуми» → { cats, town, countries, makers }
const SAY = [['laser', /лазерн|лазер\b|плазменн/], ['bend', /гибк[аиу] (металл|лист|труб)|листогиб/], ['cnc', /фрезер|чпу/], ['turning', /токар/], ['weld', /сварк|сварщ|сварочн/], ['print3d', /3d печат|3д печат|печат\S* на принтере/], ['pcba', /монтаж плат/], ['pcb', /печатн\S* плат/], ['eparts', /радиодетал|электронн\S* компонент/], ['coating', /порошков|покраска металл|гальван|цинкован/], ['casting', /литье металл|литейн/], ['molding', /литье пластик|пресс форм/], ['gears', /шестерн|зубчат/], ['springs', /пружин/], ['concrete', /бетон(?!омеш)|рбу|миксер/], ['glass', /стекл|стеклопакет|зеркал/], ['lumber', /лесопил|пилорам|пиломат|доск|брус|дерев/], ['precast', /жби|железобетон|плит\S* перекр|кольц/], ['cement', /цемент/], ['block', /кирпич|газобетон|блок/], ['aggregate', /щебен|песок|гравий|карьер/], ['metal', /металл|сталь|прокат/], ['roof', /кровл|крыш|черепиц/], ['tile', /плитк/], ['kitchen', /кухн/], ['furniture', /мебел|диван|кроват/], ['house', /готов\S* дом|домокомплект|модульн/], ['hyper', /гипермаркет|стройматериал/], ...WORD];
export function parse(text) {
  const t = low(text), W = t.split(' '), cats = [SAY.find(([, r]) => r.test(t))?.[0]].filter(Boolean), countries = [/грузи/.test(t) && 'ge', /росси/.test(t) && 'ru', /белару|белорус/.test(t) && 'by'].filter(Boolean);
  let town = null, bl = 0; const stem = s => s.length > 4 ? s.replace(/(ого|ой|ом|ем|ей|ми|а|е|у|ы|и|о|ь|й|я)$/, '') : s; for (const c of towns) { const n = low(c.n).split(' '), i = W.findIndex((_, i) => n.every((w, j) => W[i + j] && (W[i + j] === w || stem(W[i + j]).length > 3 && stem(W[i + j]) === stem(w)))); if (i >= 0 && low(c.n).length > bl && !/^(мосты|горки|они|вале|заречный|северный|восточный|каменка|береза|столин|ветка|круглое)$/.test(low(c.n))) { town = c; bl = low(c.n).length; } }
  return { cats, town, countries, makers: /завод|производств|фабрик|лесопил|карьер/.test(t) };
}
// Что нужно дому: строки сметы складываются по видам. rows: [{ name, mat, qty, unit, sum }]
export function needs(rows) { const G = new Map(); for (const r of rows) { const [k] = catsFor(r.mat, r.name); if (!k || !(r.qty > 0)) continue; const g = G.get(k) || G.set(k, { cat: k, sum: 0, rows: [], q: {} }).get(k); g.sum += r.sum || 0; g.rows.push(r); g.q[r.unit] = (g.q[r.unit] || 0) + r.qty; } for (const g of G.values()) g.rows.sort((a, b) => b.sum - a.sum); return [...G.values()].sort((a, b) => b.sum - a.sum); }
