// Готовые миксы для посадки и готовые места одним нажатием
import { ITEMS } from '../yard/catalog.js';
import { shapeObj, SHAPES } from './soil.js';
import { groveObj } from './grove.js';
import { lakeAt, around } from '../gen/lake.js';
const M = (id, n, mix, o = {}) => ({ id, n, mix, den: 50, lo: .7, hi: 1.2, ...o });
export const WOODS = [
  M('mixed', 'Смешанный лес', { oak: 3, birch: 3, fir: 2, maple: 2, linden: 1, rowan: 1, fern: 2, lilac: 1 }, { den: 62 }),
  M('taiga', 'Хвойный лес', { fir: 5, pine: 3, bluefir: 1, junip: 2, fern: 2 }, { den: 66 }),
  M('birch', 'Берёзовая роща', { birch: 6, aspen: 2, b_tgrass: 3, daisy: 1 }, { den: 55 }),
  M('pinew', 'Сосновый бор', { pine: 6, junip: 2, fern: 1, b_mossy: 1 }, { den: 55 }),
  M('oakw', 'Дубрава', { oak: 5, linden: 2, chestn: 2, fern: 3 }, { den: 50, lo: .8, hi: 1.35 }),
  M('edge', 'Опушка', { birch: 2, rowan: 2, lilac: 2, hydr: 1, b_tgrass: 4, daisy: 3, b_poppy: 2 }, { den: 42, pat: 'clump' }),
  M('south', 'Средиземноморье', { cypress: 4, olive: 3, upine: 2, lav: 4, rose: 1 }, { den: 45 }),
  M('palms', 'Пальмовая роща', { date: 2, washi: 3, coco: 3, trachy: 2, cycas: 2, agave: 1 }, { den: 50 }),
  M('jungle', 'Джунгли', { coco: 2, banana: 5, trachy: 2, bamboo: 4, fern: 5, cordy: 2 }, { den: 78 }),
  M('bamb', 'Бамбуковая роща', { bamboo: 8, fern: 2, b_mossy: 1 }, { den: 80 }),
  M('sakur', 'Сад сакуры', { sakura: 5, jmaple: 1, magnolia: 1, hydr: 2 }, { den: 50, lo: .85, hi: 1.15 }),
  M('apples', 'Яблоневый сад', { apple: 1 }, { den: 52, pat: 'rows', lo: .9, hi: 1.1 }),
  M('citr', 'Мандариновый сад', { citrus: 1 }, { den: 52, pat: 'rows', lo: .9, hi: 1.1 }),
  M('alley', 'Парк', { linden: 3, chestn: 2, maple: 2, rhodo: 2, rose: 1 }, { den: 34, lo: .9, hi: 1.15 }),
  M('savan', 'Саванна', { baobab: 2, drytree: 2, upine: 1, grass: 4, b_tgrass: 5 }, { den: 32, pat: 'clump' }),
  M('flow', 'Цветочное поле', { tulip: 3, daisy: 3, b_poppy: 3, lav: 3, b_tgrass: 2 }, { den: 72 }),
  M('lavf', 'Поле лаванды', { lav: 1 }, { den: 80, pat: 'rows', lo: .9, hi: 1.1 }),
  M('wheatf', 'Поле пшеницы', { wheat: 1 }, { den: 88, pat: 'rows', lo: .9, hi: 1.1 }),
  M('sunff', 'Поле подсолнухов', { sunf: 1 }, { den: 74, pat: 'rows', lo: .85, hi: 1.15 }),
  M('cact', 'Кактусы', { cactus: 4, agave: 2, yucca: 2, b_shard: 1 }, { den: 40, pat: 'clump' }),
];
export const STONES = [
  M('peb', 'Мелкие камешки', { b_pebs: 1 }, { den: 72, lo: .7, hi: 1.3 }),
  M('cob', 'Булыжники', { b_cobb: 3, b_pebs: 2 }, { den: 55, lo: .6, hi: 1.4 }),
  M('bou', 'Валуны', { b_boul: 3, b_big: 1, b_cobb: 2, b_pebs: 2 }, { den: 40, lo: .5, hi: 1.5 }),
  M('sha', 'Острые камни', { b_shard: 3, b_cobb: 2 }, { den: 48, lo: .5, hi: 1.6 }),
  M('sla', 'Плоские камни', { b_slab: 3, b_pebs: 1 }, { den: 50, lo: .6, hi: 1.3 }),
  M('mos', 'Камни во мху', { b_mossy: 4, fern: 2, b_tgrass: 1 }, { den: 48, lo: .5, hi: 1.5 }),
  M('spi', 'Каменный лес', { b_spire: 2, b_shard: 2, b_cobb: 1 }, { den: 45, lo: .6, hi: 1.7, pat: 'clump' }),
  M('lav', 'Лавовые камни', { b_lava: 3 }, { den: 50, lo: .5, hi: 1.6 }),
  M('ice', 'Льдины', { b_ice: 3 }, { den: 45, lo: .5, hi: 1.7 }),
  M('logs', 'Пни и брёвна', { b_log: 2, b_stump: 2, shroom: 1 }, { den: 40, lo: .7, hi: 1.3 }),
];
export const clean = m => Object.fromEntries(Object.entries(m).filter(([t]) => ITEMS[t]));
const by = id => [...WOODS, ...STONES].find(w => w.id === id);
// Кольцо: посадка вокруг середины, середина свободна
const ring = (x, z, r, n = 14, k = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.283 + k) * r, z + Math.sin(i / n * 6.283 + k) * r]);
const G = (L, R, id, seed, o = {}) => { const w = by(id); return groveObj(L, { ...w, R, seed, ...o, mix: clean(o.mix || w.mix) }); }, paint = (L, R, sh, seed) => ({ k: 'soil', t: 'paint', n: 'Покрытие', p: [L[0][0], 0, L[0][1]], r: 0, pts: L.map(p => p.map(v => Math.round(v * 10) / 10)), w: R * 2, hard: .5, sh, x: seed });
// Озеро со своим берегом по рельефу: контур, посадки и тропинка из гальки идут вдоль него, а не по кругу
const shore = (c, k, b) => lakeAt(c.land, { x: c.x, z: c.z, R: c.R * k, seed: c.seed, b }) || lakeAt(c.land, { x: c.x, z: c.z, R: c.R * k * .6, seed: c.seed + 7, b });
const wet = (c, k, b, f) => { const L = shore(c, k, b); return L ? [L, ...f(L)].filter(Boolean) : []; }, al = (L, d, r, f) => { const P = around(L, d, 20); return P.length ? f(P, r) : null; };
export const SPOTS = [
  { id: 'lake', n: 'Лесное озеро', R: 26, d: 'Вода, камни и лес вокруг', make: c => wet(c, .72, '', L => [al(L, c.R * .1, c.R * .13, (P, r) => paint(P, r, 'pebble', c.seed)), al(L, c.R * .14, c.R * .09, (P, r) => G(P, r, 'mos', c.seed + 1)), al(L, c.R * .42, c.R * .24, (P, r) => G(P, r, 'mixed', c.seed + 2))]) },
  { id: 'oasis', n: 'Оазис', R: 24, d: 'Пальмы у воды на песке', make: c => wet(c, .62, 'sand', L => [al(L, c.R * .16, c.R * .3, (P, r) => paint(P, r, 'sand', c.seed)), al(L, c.R * .24, c.R * .18, (P, r) => G(P, r, 'palms', c.seed + 1))]) },
  { id: 'glade', n: 'Поляна в лесу', R: 24, d: 'Ровное место под дом, кругом деревья', make: c => [shapeObj(c.land, 'arena', { ...c, sh: 'meadow' }), G(ring(c.x, c.z, c.R * 1.12, 20), c.R * .32, 'mixed', c.seed + 1)] },
  { id: 'flowh', n: 'Цветущий холм', R: 20, d: 'Холм с цветами и сакурой', make: c => [shapeObj(c.land, 'hill', { ...c, k: .8, sh: 'meadow' }), G([[c.x, c.z]], c.R * .75, 'flow', c.seed + 1, { den: 50 }), G([[c.x, c.z]], c.R * .3, 'sakur', c.seed + 2)] },
  { id: 'view', n: 'Смотровая гора', R: 46, d: 'Плато наверху, лес по склонам', make: c => [shapeObj(c.land, 'plateau', { ...c, k: 1.7, sh: 'grass' }), G(ring(c.x, c.z, c.R * .82, 20), c.R * .16, 'taiga', c.seed + 1), G(ring(c.x, c.z, c.R * .6, 18), c.R * .05, 'bou', c.seed + 2)] },
  { id: 'alps', n: 'Снежная вершина', R: 60, d: 'Скала, снег наверху, ели внизу', make: c => [shapeObj(c.land, 'mount', { ...c, k: 1.15 }), paint([[c.x, c.z]], c.R * .42, 'snow', c.seed), G(ring(c.x, c.z, c.R * .85, 22), c.R * .17, 'taiga', c.seed + 1), G(ring(c.x, c.z, c.R * .6, 14), c.R * .12, 'sha', c.seed + 2)] },
  { id: 'canyon', n: 'Каньон', R: 48, d: 'Ущелье с камнями на дне', make: c => [shapeObj(c.land, 'valley', { ...c, sh: 'clay' }), G([[c.x, c.z]], c.R * .5, 'bou', c.seed + 1, { den: 24 })] },
  { id: 'volc', n: 'Вулкан', R: 55, d: 'Чёрные склоны и лавовые камни', make: c => [shapeObj(c.land, 'volcano', c), G(ring(c.x, c.z, c.R * .6, 16), c.R * .25, 'lav', c.seed + 1, { den: 34 })] },
  { id: 'stoneg', n: 'Каменный сад', R: 14, d: 'Галька, валуны, бамбук и клён', make: c => [shapeObj(c.land, 'arena', { ...c, sh: 'pebble' }), G([[c.x, c.z]], c.R * .5, 'bou', c.seed + 1, { den: 36 }), G(ring(c.x, c.z, c.R * .85, 12), c.R * .16, 'bamb', c.seed + 2), G([[c.x + c.R * .35, c.z]], c.R * .25, 'sakur', c.seed + 3, { mix: { jmaple: 1 } })] },
  { id: 'farm', n: 'Поля и сад', R: 30, d: 'Пашня рядами, пшеница и яблони', make: c => { const a = c.R * .9, q = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [c.x + x * a, c.z + z * a]); return [shapeObj(c.land, 'arena', { ...c, sh: 'field' }), G(q(-.62, -.62, -.04, .62), 1, 'wheatf', c.seed + 1, { poly: 1 }), G(q(.04, -.62, .62, .62), 1, 'apples', c.seed + 2, { poly: 1 })]; } },
  { id: 'dune', n: 'Барханы', R: 50, d: 'Песчаные гребни и кактусы', make: c => [shapeObj(c.land, 'dunes', c), G([[c.x, c.z]], c.R * .7, 'cact', c.seed + 1, { den: 16 })] },
  { id: 'rocks', n: 'Скалистый берег', R: 26, d: 'Острые скалы, валуны и сосны', make: c => [shapeObj(c.land, 'range', { ...c, k: .8 }), G([[c.x, c.z]], c.R * .8, 'sha', c.seed + 1, { den: 34 }), G(ring(c.x, c.z, c.R * .75, 12), c.R * .16, 'pinew', c.seed + 2, { den: 40 })] },
];
void SHAPES;
// Слои одного места ложатся одинаково у всех: сервер ставит им одно время, порядок держит z
for (const s of SPOTS) { const make = s.make; s.make = c => { let n = 0; return make(c).map(o => o.k !== 'soil' || !n++ ? o : { ...o, z: n - 1 }); }; }
