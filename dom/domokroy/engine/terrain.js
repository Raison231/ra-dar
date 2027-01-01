// Рельеф участка: чистая функция высоты земли. Без three.js и без случайности: один и тот же site даёт одну и ту же землю.
// site = {loc, light, slope 0..35°, dir 0..359° (куда спуск, 0 = к +Z, 90 = к +X), relief 0..1, hour, sky, season}
// Высоты и типы местности приняты условно, это не изыскания: перед стройкой нужна топосъёмка и геология.
import { realLoc, realTerrain, realSun, okGeo } from './map/real.js'; // настоящее место: site.geo
const loc = (id, n, why, slope, dir, relief, alt, zone, o = {}) => [id, { id, n, why, slope, dir, relief, alt, zone, ...o }];
// zone: open поле, valley долина, forest лес, coast берег, mountain открытый горный склон
// scene: land — цвета, hills [высота фона, м; начало, м], water [вид, направление, расстояние], trees {вид: густота}
export const LOCS = Object.fromEntries([
  loc('flat', 'Ровный участок', 'Простая посадка, подойдёт любой фундамент', 0, 0, 0, 100, 'open', { hills: [26, 220], trees: { oak: .5, bush: .4 }, wood: .25 }),
  loc('lake', 'Горное озеро', 'Лёгкий спуск к воде, рядом хвойный лес', 6, 200, .25, 1600, 'valley', { hills: [185, 330], snow: 105, water: ['lake', 205, 95], trees: { fir: 1, bush: .3 }, wood: .7 }),
  loc('batumi', 'Берег моря, Батуми', 'Почти ровно, влажно и ветрено', 1, 205, .1, 5, 'coast', { hills: [150, 260], side: 60, water: ['sea', 215, 70], trees: { palm: 1, oak: .35, bush: .6 }, wood: .5 }),
  loc('cliff', 'Над морем', 'Дом на краю высокого берега, сильный ветер', 9, 205, .3, 120, 'coast', { hills: [120, 260], side: 60, water: ['cliff', 215, 62], trees: { pine: .8, bush: .7 }, wood: .4 }),
  loc('adjara', 'Горная Аджария', 'Зелёный склон с густым лесом', 18, 195, .4, 700, 'forest', { hills: [125, 230], trees: { beech: 1, fir: .35, bush: .8 }, wood: 1 }),
  loc('borjomi', 'Лес Боржоми', 'Поляна среди елей и сосен', 7, 340, .35, 850, 'forest', { hills: [95, 200], trees: { fir: 1.5, pine: .6, bush: .5 }, wood: 1.2 }),
  loc('river', 'Ущелье с рекой', 'Терраса над горной рекой', 11, 195, .4, 900, 'valley', { hills: [165, 240], water: ['river', 195, 66], trees: { beech: .7, fir: .6, bush: .7 }, wood: .8, rocks: 1 }),
  loc('svaneti', 'Сванетия, Местия', 'Склон с видом на башни и ледники', 14, 200, .35, 1450, 'mountain', { hills: [270, 400], snow: 120, trees: { fir: .7, bush: .3 }, wood: .55, towers: 1 }),
  loc('kazbegi', 'Степанцминда, Казбек', 'Открытый альпийский луг под вершиной', 10, 205, .3, 1750, 'mountain', { hills: [105, 380], snow: 105, peak: 1, trees: { bush: .15 }, wood: .06, rocks: .6 }),
  loc('gudauri', 'Гудаури, снежный склон', 'Много снега, крутой склон', 20, 150, .3, 2200, 'mountain', { hills: [230, 330], snow: -99, trees: { fir: .15 }, wood: .06, rocks: .4 }),
  loc('kakheti', 'Кахетия, виноградники', 'Пологая долина, вдали Кавказ', 3, 200, .1, 450, 'valley', { hills: [330, 900], snow: 150, trees: { cypress: .8, oak: .4, bush: .2 }, wood: .15, vines: 1, dry: .3 }),
  loc('tbilisi', 'Холмы у Тбилиси', 'Сухой склон, сильный ветер', 15, 200, .3, 600, 'open', { hills: [130, 120], trees: { cypress: .7, pine: .5, bush: .8 }, wood: .3, dry: .7 }),
  loc('gareji', 'Степь Гареджи', 'Полупустыня с полосатыми холмами', 5, 200, .45, 700, 'open', { hills: [140, 130], trees: { bush: .5 }, wood: .02, rocks: 1, dry: 1, bands: 1 }),
]);
// el — высота солнца, eve — вечер
export const LIGHTS = Object.fromEntries([
  ['day', 'День', 'Чистый свет, видно материалы', { h: 13.5 }], ['dawn', 'Утро', 'Низкое солнце с востока', { el: 9 }], ['gold', 'Золотой час', 'Тёплый боковой свет', { el: 8, eve: 1 }],
  ['dusk', 'Сумерки', 'Небо синее, окна светятся', { el: -5, eve: 1 }], ['night', 'Ночь', 'Луна и свет в доме', { h: 23 }], ['cloud', 'Пасмурно', 'Мягкий свет без теней', { h: 13, sky: 'clouds' }],
  ['fog', 'Туман', 'Горное утро в дымке', { el: 16, sky: 'fog' }], ['rain', 'Дождь', 'Как дом смотрится в непогоду', { h: 15, sky: 'rain' }], ['snow', 'Снегопад', 'Зимний день', { h: 13, sky: 'snow', season: 'winter' }],
].map(([id, n, why, o]) => [id, { id, n, why, ...o }]));
export const SKIES = { clear: 'Ясно', clouds: 'Облачно', fog: 'Туман', rain: 'Дождь', snow: 'Снег' };
export const SEASONS = { spring: 'Весна', summer: 'Лето', autumn: 'Осень', winter: 'Зима' };

const D = Math.PI / 180, LAT = 41.7 * D, DECL = { summer: 23, spring: 6, autumn: -6, winter: -22 }, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), num = (v, d) => Number.isFinite(+v) && v !== null && v !== '' && v !== undefined ? +v : d;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b) * 2 - 1; }
const fbm = (x, y, n = 4) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * noise(x, y); [x, y] = [x * 1.62 + y * 1.18 + 7.3, -x * 1.18 + y * 1.62 + 3.1]; a *= .5; } return s; };
const ridge = (x, y, n = 5) => { let s = 0, a = .5, w = 1; for (let i = 0; i < n; i++) { const r = (1 - Math.abs(noise(x, y))) ** 2; s += a * r * w; w = clamp(r * 1.6, 0, 1); [x, y] = [x * 1.62 + y * 1.18 + 5.7, -x * 1.18 + y * 1.62 + 1.9]; a *= .5; } return s; };

// Приводит site к полному виду: незаданное берётся из локации
export function norm(site) {
  if (!site) site = {}; const real = okGeo(site.geo), l = real ? realLoc(site.geo) : LOCS[site.loc] || LOCS.flat, g = LIGHTS[site.light] || LIGHTS.day;
  const season = SEASONS[site.season] ? site.season : g.season || (l.id === 'gudauri' ? 'winter' : 'summer');
  const hour = num(site.hour, g.h ?? hourAt(g.el, g.eve, season));
  return { loc: l.id, L: l, light: g.id, slope: real ? Math.min(60, l.slope) : clamp(num(site.slope, l.slope), 0, 35), dir: real ? l.dir : ((num(site.dir, l.dir) % 360) + 360) % 360, relief: real ? l.relief : clamp(num(site.relief, l.relief), 0, 1), sea: Number.isFinite(site.sea) ? site.sea : undefined, season, hour: ((hour % 24) + 24) % 24, sky: SKIES[site.sky] ? site.sky : g.sky || 'clear' };
}
// Солнце над Грузией (41,7° с. ш.), солнечное время. Север = −Z, восток = +X. Возвращает направление на солнце и высоту в градусах
export function sun(hour, season = 'summer', geo) { if (geo) return realSun(hour, season, geo); const d = DECL[season] * D, H = (hour - 12) * 15 * D, y = Math.sin(LAT) * Math.sin(d) + Math.cos(LAT) * Math.cos(d) * Math.cos(H), e = -Math.cos(d) * Math.sin(H), s = Math.sin(LAT) * Math.cos(d) * Math.cos(H) - Math.cos(LAT) * Math.sin(d); return { v: [e, y, s], el: Math.asin(clamp(y, -1, 1)) / D }; }
export function hourAt(el, eve, season = 'summer') { const d = DECL[season] * D, c = clamp((Math.sin(el * D) - Math.sin(LAT) * Math.sin(d)) / (Math.cos(LAT) * Math.cos(d)), -1, 1), H = Math.acos(c) / D / 15; return Math.round((12 + (eve ? H : -H)) * 10) / 10; }

// zone — радиус застройки в мм: внутри него земля = склон + неровности, дальше начинается пейзаж. На высоты под домом zone не влияет, пока дом внутри.
export function terrain(site, zone = 30000) {
  const s = norm(site); if (s.L.geo) return realTerrain(s, zone); const L = s.L, R0 = Math.max(24, zone / 1000), tan = Math.tan(s.slope * D), dx = Math.sin(s.dir * D), dz = Math.cos(s.dir * D), flat = s.slope < .05 && s.relief < .005;
  const bump = (x, z) => s.relief ? s.relief * (.95 * noise(x / 11 + 3.7, z / 11 + 9.2) + .3 * noise(x / 4.1 + 1.3, z / 4.1 + 5.5)) : 0, b0 = bump(0, 0);
  const near = (x, z) => -tan * (x * dx + z * dz) + bump(x, z) - b0; // метры
  const plane = (x, z) => { const q = x * dx + z * dz, a = Math.abs(q), e = a < R0 ? a : R0 + 55 * (1 - Math.exp((R0 - a) / 55)); return -tan * Math.sign(q) * e + bump(x, z) - b0; };
  let W = null;
  if (L.water) { const [kind, ang0, dist] = L.water, ang = s.sea ?? ang0, a = ang * D, c = [Math.sin(a), Math.cos(a)], d = R0 - 24 + dist, low = -tan * (R0 + 55) - s.relief; W = { kind, c, d, y: low - { lake: 1.6, sea: 1.6, river: 6, cliff: 46 }[kind] }; }
  const far = (x, z) => { // пейзаж, метры
    const r = Math.hypot(x, z), a = Math.atan2(x, -z) / D, back = L.side != null ? .5 + .5 * Math.cos((a - L.side) * D) : .42 + .58 * (.5 + .5 * Math.cos((a + 20) * D)), q = r - R0; let h = plane(x, z);
    const [H, st] = L.hills; h += (fbm(x / 70 + 11, z / 70 + 4) * 9 + fbm(x / 23, z / 23) * 1.6) * smooth(0, 90, q) * (L.id === 'flat' || L.id === 'kakheti' || L.id === 'batumi' ? .45 : 1);
    const m = smooth(st * .45, st * 2.6, q) * back; if (m > 0) h += H * m * (L.snow != null || L.bands ? ridge(x / (H * 1.25) + 2.2, z / (H * 1.25) + 6.1) * 1.55 : .35 + .9 * (fbm(x / (H * 1.7) + 1, z / (H * 1.7) + 8) + .45));
    if (L.peak) { const px = x + 1010, pz = z + 800, p = Math.hypot(px, pz); h += 400 * Math.max(0, 1 - p / 620) ** 1.35 * (.82 + .36 * ridge(x / 150, z / 150)); }
    return h;
  };
  const basin = (x, z) => { // 0 суша … 1 дно
    const u = x * W.c[0] + z * W.c[1], v = x * W.c[1] - z * W.c[0], n = noise(x / 34 + 2, z / 34 + 7) * 9;
    if (W.kind === 'lake') { const e = Math.hypot((u - W.d - 105) / 118, v / 190); return 1 - smooth(.8, 1.06, e + n / 150); }
    if (W.kind === 'river') { const e = Math.abs(u - W.d - 9 - 16 * Math.sin(v / 85) + n * .3); return 1 - smooth(7, 30, e); }
    return W.kind === 'cliff' ? smooth(W.d - 5, W.d + 34, u + n * .8) : smooth(W.d - 26, W.d + 60, u + n);
  };
  const hm = (x, z) => { const r = Math.hypot(x, z); if (r <= R0) return near(x, z); let h = far(x, z); if (W) { h = Math.max(h, W.y + 1.2); const k = basin(x, z) * smooth(R0, R0 + 14, r); h = mix(h, W.y - (W.kind === 'river' ? 1.6 : 7), k); } return mix(near(x, z), h, smooth(R0, R0 + 12, r)); };
  return { site: s, loc: L, flat, slope: s.slope, dir: s.dir, down: [dx, dz], zone: R0 * 1000, water: W && { kind: W.kind, y: W.y * 1000 }, alt: L.alt, zoneType: L.zone, h: (x, z) => flat && Math.hypot(x, z) <= R0 * 1000 ? 0 : hm(x / 1000, z / 1000) * 1000 };
}
// Земля под контуром [[x,z],…] в мировых мм: крайние высоты, перепад, отметки в углах
export function under(T, poly, step = 500) {
  const at = poly.map(([x, z]) => [x, z, T.h(x, z)]); if (T.flat) return { min: 0, max: 0, drop: 0, avg: 0, at };
  let min = 1e9, max = -1e9, s = 0, n = 0; const put = h => { min = Math.min(min, h); max = Math.max(max, h); };
  poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length], k = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step)); for (let j = 0; j < k; j++) put(T.h(a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k)); });
  const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), st = Math.max(step, (x1 - x0) / 40, (z1 - z0) / 40);
  const inside = (x, z) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [d, e] = poly[j]; if (b > z !== e > z && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
  for (let x = x0 + st / 2; x < x1; x += st) for (let z = z0 + st / 2; z < z1; z += st) if (inside(x, z)) { const h = T.h(x, z); put(h); s += h; n++; }
  return { min, max, drop: max - min, avg: n ? s / n : (min + max) / 2, at };
}
