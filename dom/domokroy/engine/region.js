// Регион: требования к теплу, промерзание, снег, влага, сейсмика, и готовые наборы дома от обычных до новых.
import { CITIES, WALLS, ROOFS, CLADS, FOUNDS, FAMS, MATS, GROUND, isSlab } from './catalog.js';
import { LIFE } from './materials.js';
import { frost, snow, altOf, baseSys } from './loads.js';
import { Rwall, Rroof, Rfloor, glzOf } from './layers.js';
// Грузия: минимальные требования к энергоэффективности, предельный U для жилья, зоны 1/2/3 (matsne.gov.ge, документ 5215148)
const GE = { wall: [.5, .38, .25], roof: [.4, .3, .2], floor: [.5, .38, .25], win: [2.2, 1.8, 1.8], door: [2.75, 2.2, 2.2] };
export const zoneOf = pr => { const c = CITIES[pr.city] || {}, a = altOf(pr) || c.alt || 0; if (c.cur !== 'GEL') return 0; const z = c.zone || { kut: 1, bat: 1, tbs: 2, tlv: 2 }[pr.city] || 3; return z === 1 && a > 900 ? 2 : z; };
export function need(pr) {
  const c = CITIES[pr.city] || CITIES.msk, z = zoneOf(pr); if (z) { const q = k => 1 / GE[k][z - 1]; return { z, wall: q('wall'), roof: q('roof'), floor: q('floor'), win: q('win'), door: q('door'), src: `Минимальные требования Грузии, зона ${z}` }; }
  return { z: 0, wall: .00035 * c.dd + 1.4, roof: .0005 * c.dd + 2.2, floor: .00045 * c.dd + 1.9, win: c.dd > 6000 ? .75 : c.dd > 4000 ? .65 : c.dd > 2000 ? .5 : .4, door: .8, src: 'СП 50.13330, базовые значения' };
}
export function facts(pr) {
  const c = CITIES[pr.city] || CITIES.msk, a = altOf(pr) || c.alt || 0, fr = frost(pr), s = snow(pr), o = [];
  o.push(['Зима', `${c.tc} °C в самые холодные дни`, c.tc < -30 ? 'Берите тёплые окна и утеплённое основание' : c.tc < -10 ? 'Обычной зимы хватает стены с внешним утеплением' : 'Главный враг не мороз, а сырость и летний перегрев']);
  o.push(['Промерзание', fr > 100 ? `около ${(fr / 1000).toFixed(1).replace('.', ',')} м` : 'почти нет', c.perma ? 'Вечная мерзлота: только сваи с продуваемым подпольем' : fr > 1300 ? 'Лента выйдет глубокой. Выгоднее утеплённая плита или сваи' : fr > 400 ? 'Подошва ниже промерзания или утеплённая отмостка' : 'Глубину задаёт плотный грунт, а не мороз']);
  o.push(['Снег', `${s.toFixed(1).replace('.', ',')} кПа на земле`, s > 3 ? 'Уклон от 35°, стропила чаще, снегозадержатели над входом' : s > 1.5 ? 'Подойдёт любая крыша с уклоном от 20°' : 'Можно и плоскую крышу']);
  if (c.seis) o.push(['Сейсмика', `${c.seis} баллов`, 'Лёгкие стены безопаснее камня. Каменным нужен железобетонный каркас или стальные рамы']);
  if (c.sea || c.rh > 75) o.push(['Море и влага', c.rh ? `влажность ${c.rh} %` : 'солёный воздух', 'Вентзазор, свес крыши от 600 мм, крепёж нержавеющий А4, пол выше земли на 400 мм']);
  if (a > 1000) o.push(['Высота', `${a} м`, 'Сильное солнце и перепад за сутки: дерево красить каждые 3–4 года или брать камень и металл']);
  return o;
}
// Подобрать утепление стены, крыши и окон под требования с запасом k
export function fit(p, pr, { k = 1, ext, rx, glz } = {}) {
  const q = need(pr), W = WALLS[p.wall], ds = W?.opts || [p.D]; p.insul = true; delete p.ext; delete p.rx; const okW = () => Rwall(p, p.wall, p.D, true) >= q.wall * k;
  p.D = ds.includes(W.D) ? W.D : ds[0]; if (!okW() && !ext) p.D = ds.find(d => (p.D = d, okW())) || ds[ds.length - 1]; if (!okW()) for (const t of [50, 100, 150, 200, 250]) { p.ext = { m: ext || 'rock', t }; if (okW()) break; }
  if (['log', 'timber', 'plank'].includes(baseSys(p.wall))) delete p.ext;
  const okR = () => Rroof({ ...p, rh: undefined }, p.raf || 195, true) >= q.roof * k; if (!okR() && !(p.raf >= 245)) p.raf = 245; if (!okR()) for (const t of [50, 100, 150, 200, 250]) { p.rx = { m: rx || 'pirb', t }; if (okR()) break; }
  p.glz = glz || (q.win > .95 ? 'pass' : q.win > .72 ? 'warm' : 'three'); return p;
}
const wood = p => FOUNDS[p.found] && !isSlab(p.found);
// Наборы: обычный, крепкий и новый. use — не подходит в этом месте
export const SETS = [
  { id: 'base', n: 'Обычный каркас', tag: 'Обычный', d: 'Доска, минеральная вата, фальц', set: (p, c) => ({ wall: 'frame', clad: 'horiz', roof: 'metal', found: c.perma ? 'piles' : 'piles', fin: { main: 'lam', wet: 'tile' } }) },
  { id: 'warm', n: 'Тёплый каркас', tag: 'Долговечный', d: 'Каркас в древесном волокне, лиственница, тёплая плита', k: 1.25, ext: 'wf', set: (p, c) => ({ wall: 'frame', clad: c.sea ? 'fibre' : 'larchV', roof: 'metal', found: c.perma ? 'piles' : 'ush', warm: 'water', fin: { main: 'oak', wet: 'tile' } }), glz: 'warm' },
  { id: 'stone', n: 'Каменный дом', tag: 'Долговечный', d: 'Блок, фасадная вата, черепица', ext: 'rock', set: (p, c) => ({ wall: c.cur === 'GEL' ? 'pumice' : 'gas', clad: 'plaster', roof: 'tile', found: c.perma ? 'bored' : c.fr > 1200 ? 'ush' : 'strip', fin: { main: 'tile', wet: 'tile' } }) },
  { id: 'clt', n: 'Клеёные панели', tag: 'Современный', d: 'CLT, древесное волокно, сланец', k: 1.15, ext: 'wf', set: (p, c) => ({ wall: 'clt', clad: 'larchV', roof: 'slate', found: c.perma ? 'piles' : 'foam', warm: 'water', fin: { main: 'oak', wet: 'big' } }), glz: 'warm' },
  { id: 'hemp', n: 'Гемпкрит', tag: 'Новый', d: 'Дышащая стена из костры и извести, без плёнок', ext: 'wf', set: (p, c) => ({ wall: 'hemp', clad: 'plaster', roof: 'shake', found: c.perma ? 'geos' : 'foam', fin: { main: 'cork', wet: 'stone' } }) },
  { id: 'icf', n: 'Монолит в термоблоке', tag: 'Новый', d: 'Железобетон в утеплителе, держит сейсмику', set: (p, c) => ({ wall: 'icf', clad: 'plaster', roof: 'metal', found: c.perma ? 'bored' : 'ush', warm: 'water', fin: { main: 'spc', wet: 'big' } }), ext: 'rock', glz: 'warm' },
  { id: 'print', n: 'Напечатанный дом', tag: 'Новый', d: '3D-печать бетоном, солнечная крыша, вакуумные окна', k: 1.1, ext: 'pirb', set: (p, c) => ({ wall: 'print3d', clad: 'plaster', roof: 'solar', found: c.perma ? 'bored' : 'foam', warm: 'water', fin: { main: 'micro', wet: 'micro' } }), glz: 'vac' },
];
export const canSet = m => ['house', 'ngon'].includes(m.fam) && !m.p.bare;
export function applySet(m, pr, id) {
  const S = SETS.find(q => q.id === id), c = { ...(CITIES[pr.city] || {}), fr: frost(pr) }, p = m.p, low = (p.pitch || 0) < 12 || p.form === 'flat' || p.form === 'butterfly', keep = p.found === 'none' || p.found === 'skids' ? { found: p.found } : {}; Object.assign(p, { warm: undefined }, S.set(p, c), keep); if (low && !['metal', 'solar', 'membrane', 'sod'].includes(p.roof)) p.roof = 'membrane'; if (low && p.roof === 'solar' && p.form === 'flat') p.roof = 'membrane'; if (c.perma && p.found === 'ush') p.found = 'piles'; if (snow(pr) > 3) { p.raf = 245; p.step = Math.min(p.step || 600, 450); }
  if (GROUND.includes(p.form) && S.id !== 'base') p.wall = 'frame'; if (p.sys) for (const k in p.sys) if (p.sys[k] !== 'glass') delete p.sys[k]; delete p.sub; p.inner = true; p.blind = true; fit(p, pr, S); return p;
}
// Срок службы и уход: что и когда менять за 50 лет
export function care(p) {
  const o = [], W = WALLS[p.wall], wm = W?.mat || { frame: 'board', eco: 'board', straw: 'board', hemp: 'hemp', sip: 'sip', pir: 'pir', clt: 'clt', gas: 'gas', brick: 'brick', mono: 'conc' }[p.wall] || 'board', add = (n, y, what, every) => o.push({ n, y, what, every });
  add('Фундамент', FOUNDS[p.found]?.life || 50, wood(p) ? 'осмотр металла и отмостки' : 'чистить дренаж', 5); add('Стены', LIFE[wm] ?? MATS[wm]?.life ?? 60, 'осмотр углов и примыканий', 5);
  const c = CLADS[p.clad]; if (c?.mat) add('Фасад: ' + c.n.toLowerCase(), MATS[c.mat].life || 25, ['clad', 'larch'].includes(c.mat) ? 'масло или краска' : c.mat === 'plaster' ? 'покраска, трещины' : 'мойка, проверка крепежа', ['clad', 'larch'].includes(c.mat) ? 4 : 10);
  const r = ROOFS[p.roof]; if (r?.mat) add('Кровля: ' + r.n.toLowerCase(), MATS[r.mat].life || 30, 'ендовы, водостоки, саморезы', 2); add('Окна: ' + glzOf(p).n.toLowerCase(), p.glz === 'vac' ? 25 : 30, 'регулировка, уплотнители', 3); return o;
}
// Замены за 50 лет: доля от цены материалов группы
export function repair50(p, est) { const row = f => est.rows.filter(f).reduce((s, r) => s + r.sum, 0) * 1.6; let s = 0; const c = CLADS[p.clad], r = ROOFS[p.roof], n = l => Math.max(0, Math.ceil(50 / (l || 30)) - 1); if (c?.mat) s += n(MATS[c.mat].life) * row(q => q.mat === c.mat) + (['clad', 'larch'].includes(c.mat) ? 8 * row(q => q.mat === c.mat) * .12 : 0); if (r?.mat) s += n(MATS[r.mat].life) * row(q => q.mat === r.mat); s += n(p.glz === 'vac' ? 25 : 30) * row(q => q.mat === 'win'); return s; }
void FAMS; void Rfloor;
