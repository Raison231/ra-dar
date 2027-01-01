// Локации мира: рельеф, краски, небо, дикая природа. Без three.js. Метры, Y вверх. Места условные, «по мотивам», а не съёмка местности.
export const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
import { noise, fbm } from '../drive/places.js';
export { noise, fbm };
const ridge = (x, y, n = 4) => { let s = 0, a = .5, w = 1; for (let i = 0; i < n; i++) { const r = (1 - Math.abs(noise(x, y))) ** 2; s += a * r * w; w = cl(r * 1.6); [x, y] = [x * 1.62 + y * 1.18 + 5.7, -x * 1.18 + y * 1.62 + 1.9]; a *= .5; } return s; };
// relief: [высота холмов, длина волны]; flat: радиус ровного места в середине; hills: [высота гор, откуда начинаются]
// trees: чего сколько на гектар; surf: покрытие земли (ключи SURF); water: уровень воды
const P = (id, n, why, pic, o) => [id, { id, n, why, pic, land: 1, relief: [9, 130], flat: 110, hills: [140, 420], snow: null, surf: 'grass', az: 40, cov: .3, fog: [420, 2600], season: 'summer', tuft: 1, trees: {}, col: {}, ...o }];
export const P0 = Object.fromEntries([
  P('batumi', 'Берег у Батуми', 'Море, пальмы и горы за спиной', 'drive/beach', { relief: [4, 120], hills: [300, 460], snow: 250, sea: 1, water: -1.6, az: 205, trees: { palm: 9, bush: 16, beech: 5, rock: 3 }, col: { off: 0x7f9148, off2: 0x98a05a, rock: 0x7f7a70, sand: 0xd6bf92, water: 0x2a8a9d, deep: 0x17566b } }),
  P('kakheti', 'Долина Алазани', 'Широкая равнина и виноградники', 'loc-kakheti', { relief: [5, 190], flat: 170, hills: [320, 620], snow: 230, trees: { oak: 7, cypress: 7, bush: 12, rock: 2 }, col: { off: 0x8a9a4c, off2: 0xa9a75c, rock: 0x7b7668 } }),
  P('borjomi', 'Лес Боржоми', 'Поляна среди елей и сосен', 'drive/forest', { relief: [11, 120], flat: 80, hills: [190, 340], trees: { fir: 95, pine: 42, bush: 34, rock: 7 }, col: { off: 0x5f7a38, off2: 0x7a8a44, rock: 0x6d6a60 } }),
  P('kazbegi', 'Казбек, альпийский луг', 'Снежная вершина над долиной', 'drive/kazbegi', { relief: [14, 150], flat: 100, hills: [380, 420], snow: 170, peak: 1, az: 60, trees: { rock: 16, fir: 4, bush: 5 }, col: { off: 0x7f934a, off2: 0x9a9f5c, rock: 0x77756f } }),
  P('gudauri', 'Гудаури, зима', 'Снег, ели и тёплый свет в окнах', 'drive/gudauri', { relief: [13, 140], flat: 90, hills: [420, 380], snow: -99, surf: 'snow', season: 'winter', tuft: 0, az: 70, trees: { firs: 42, rock: 6 }, col: { off: 0xf1f5f9, off2: 0xdfe8f1, rock: 0x6f747c }, winter: 1 }),
  P('lake', 'Горное озеро', 'Тихая вода и лес вокруг', 'loc-lake', { relief: [8, 120], flat: 90, hills: [340, 440], snow: 190, lake: [185, 20, 95], water: -1.4, az: 90, trees: { fir: 40, beech: 16, bush: 18, rock: 9 }, col: { off: 0x6b8142, off2: 0x85914e, rock: 0x7b7a78, sand: 0xa59c84, water: 0x2b8590, deep: 0x114c5c } }),
  P('island', 'Остров', 'Песок, кокосы и бирюзовая вода', 'drive/lagoon', { relief: [5, 110], flat: 90, hills: [0, 9999], isle: 210, water: -1.5, az: 40, trees: { palm: 26, bush: 20, rock: 5 }, col: { off: 0x86a04c, off2: 0xa5ae5e, rock: 0x7d7b70, sand: 0xe6d3a3, water: 0x27b3ba, deep: 0x0f7891 } }),
  P('gareji', 'Степь Гареджи', 'Полосатые холмы, сухая трава', 'drive/gareji', { relief: [12, 120], flat: 110, hills: [230, 380], bands: 1, surf: 'dirt', az: 80, cov: .15, trees: { drybush: 26, rock: 10 }, col: { off: 0xb59f66, off2: 0xc7b27a, rock: 0xb4704e } }),
  P('canyon', 'Красный каньон', 'Скалы и ровное дно', 'drive/canyon', { relief: [8, 110], flat: 110, hills: [240, 330], bands: 1, mesa: 1, surf: 'dirt', az: 130, cov: .12, tuft: .25, trees: { rock: 22, drybush: 15 }, col: { off: 0xb7683f, off2: 0xc98253, rock: 0xa9512f } }),
  P('dunes', 'Пустыня', 'Барханы до горизонта', 'drive/dunes', { relief: [13, 110], flat: 90, dune: 1, hills: [60, 600], surf: 'sand', az: 115, cov: .08, tuft: 0, trees: { drybush: 4, palm: 1 }, col: { off: 0xdcb27a, off2: 0xe7c493, rock: 0xc79a62 } }),
  P('autumn', 'Осенний лес', 'Рыжие клёны и мягкий свет', 'drive/autumn', { relief: [9, 120], flat: 90, hills: [140, 360], az: 85, cov: .4, season: 'autumn', trees: { maple: 74, fir: 14, bush: 22, rock: 5 }, col: { off: 0x9a853e, off2: 0xb08f43, rock: 0x726c62 } }),
  P('plain', 'Чистое поле', 'Ровно во все стороны, для большого города', 'loc-flat', { relief: [1.2, 260], flat: 320, hills: [90, 900], trees: { oak: 2, bush: 3 }, col: { off: 0x7f9a4a, off2: 0x94a457, rock: 0x77756f } }),
]);
export const PLACES = Object.values(P0).map(({ id, n, why, pic }) => ({ id, n, why, pic: `thumbs/${pic}.webp` }));
export const placeOf = id => P0[id] || P0.kakheti;
// Природный рельеф: одинаков у всех игроков, зависит только от места и зерна
export function baseH(p, seed, x, z) {
  const r = Math.hypot(x, z), s = seed * 13.7, [A, l] = p.relief, k = sm(p.flat * .55, p.flat * 1.9, r), [H, st] = p.hills; let h = k * A * (fbm(x / l + s, z / l - s, 3) + .18) + .12 * noise(x / 23 - s, z / 23 + s);
  if (p.dune) h += k * A * .8 * (1 - Math.abs(noise(x / 75 + s, z / 130 + s))) ** 1.6;
  if (p.isle) { const q = r * (1 + .16 * noise(x / 120 + s, z / 120 - s)); return mix(h + .4, p.water - 9, sm(p.isle - 26, p.isle + 60, q)); }
  if (r > st * .6) { const back = p.sea ? sm(.45, -.25, x / r) : .72 + .28 * Math.cos(Math.atan2(x, z) - 2.6), m = sm(st * .7, st * 2.9, r) * back, w = H * 1.5; if (m > 0) { let q = H * m * (p.snow != null || p.bands ? ridge(x / w + s, z / w - s) * 1.45 : .45 + .9 * (fbm(x / w + s, z / w - s) + .35)); if (p.mesa) q = mix(q, Math.round(q / 30) * 30, .7); h += q; } }
  if (p.peak) { const d = Math.hypot(x + 900, z - 1300); h += 640 * Math.max(0, 1 - d / 900) ** 1.3 * (.8 + .4 * ridge(x / 190, z / 190)); }
  if (p.sea) h = mix(h, p.water - 8, sm(118, 215, x + 16 * noise(z / 90 + s, 3)));
  if (p.lake) { const [a, b, R] = p.lake, d = Math.hypot(x - a, (z - b) * 1.25) * (1 + .18 * noise(x / 60 + s, z / 60)); h = mix(h, p.water - 5, sm(R + 26, R - 34, d)); }
  return h;
}
export const hash = (x, y, s = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s + 1 | 0, 2147483587 | 0); h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 15; h = Math.imul(h, 2246822519 | 0); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
// Час мира. null: сутки идут сами и одинаковы у всех, 24 минуты
export const hourOf = (meta, now = Date.now()) => meta?.hour != null ? +meta.hour : now / 6e4 % 24;
// Высота солнца в градусах
export const sunEl = h => h < 5 || h > 20.6 ? -18 : h < 7 ? mix(-16, 9, (h - 5) / 2) : h < 12 ? mix(9, 52, sm(7, 12, h)) : h < 17.5 ? mix(52, 16, sm(12, 17.5, h)) : mix(16, -18, (h - 17.5) / 3.1);
export const WX = { clear: 'Ясно', cloud: 'Облака', rain: 'Дождь', snow: 'Снег', fog: 'Туман' };

export { fresh, TPL } from './fresh.js';
