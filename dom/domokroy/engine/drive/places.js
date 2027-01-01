// Места для тест-драйва: рельеф, дорога-кольцо, покрытие, небо. Без three.js и без случайности.
// Метры. Y вверх. Всё условное: это игровые места «по мотивам», а не съёмка местности.
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const hash = (x, y) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263); h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
export function noise(x, y) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b) * 2 - 1; }
export const fbm = (x, y, n = 4) => { let s = 0, a = .5; for (let i = 0; i < n; i++) { s += a * noise(x, y); [x, y] = [x * 1.62 + y * 1.18 + 7.3, -x * 1.18 + y * 1.62 + 3.1]; a *= .5; } return s; };
const ridge = (x, y, n = 5) => { let s = 0, a = .5, w = 1; for (let i = 0; i < n; i++) { const r = (1 - Math.abs(noise(x, y))) ** 2; s += a * r * w; w = cl(r * 1.6); [x, y] = [x * 1.62 + y * 1.18 + 5.7, -x * 1.18 + y * 1.62 + 1.9]; a *= .5; } return s; };

// Покрытия: mu сцепление, roll сопротивление качению, rough неровность (м), dust что летит из-под колёс, t — тип для подбора шин
export const SURF = {
  asphalt: { n: 'Асфальт', mu: 1, roll: .013, rough: .002, dust: null, t: 'hard' },
  concrete: { n: 'Бетон', mu: .95, roll: .014, rough: .002, dust: null, t: 'hard' },
  gravel: { n: 'Гравий', mu: .68, roll: .026, rough: .009, dust: 0xb9ab96, t: 'loose' },
  dirt: { n: 'Грунт', mu: .72, roll: .028, rough: .012, dust: 0x9c7a58, t: 'loose' },
  mud: { n: 'Грязь', mu: .45, roll: .07, rough: .016, dust: 0x4c3a28, t: 'soft' },
  sand: { n: 'Песок', mu: .56, roll: .075, rough: .008, dust: 0xdcbf8e, t: 'soft' },
  snow: { n: 'Укатанный снег', mu: .36, roll: .034, rough: .007, dust: 0xf4f8fb, t: 'soft' },
  ice: { n: 'Лёд', mu: .15, roll: .014, rough: .001, dust: 0xe8f4fa, t: 'hard' },
  rock: { n: 'Камень', mu: .82, roll: .032, rough: .03, dust: 0x8d8a84, t: 'hard' },
  salt: { n: 'Соль', mu: .74, roll: .017, rough: .002, dust: 0xf0eee6, t: 'hard' },
  lava: { n: 'Чёрный песок', mu: .6, roll: .048, rough: .012, dust: 0x3a3634, t: 'soft' },
  grass: { n: 'Трава', mu: .56, roll: .05, rough: .018, dust: 0x7d7a4c, t: 'soft' }
};
// Сцепление шины на этом типе покрытия относительно обычной
const TY = { road: { hard: 1, loose: .86, soft: .7 }, at: { hard: .86, loose: 1.02, soft: 1.08 }, mud: { hard: .78, loose: 1.02, soft: 1.18 }, moto: { hard: 1.08, loose: .8, soft: .62 }, motoat: { hard: .9, loose: 1.05, soft: 1.08 }, kart: { hard: 1, loose: .74, soft: .55 } };
export const grip = (s, tyre) => SURF[s].mu * (TY[tyre] || TY.road)[SURF[s].t];

const P = (id, n, why, o) => [id, { id, n, why, land: 1, seed: 1, relief: [6, 90, 1.2, 24], hills: [90, 420], snow: null, road: 'gravel', off: 'grass', el: 32, az: 40, cov: .35, fog: [260, 1900], bumps: .05, trees: {}, col: {}, loop: [235, .13, .1, .03], ...o }];
// relief: [высота холмов, длина, мелкие, длина]; hills: [высота гор, где начинаются]; el высота солнца
export const PLACES = Object.fromEntries([
  P('kazbegi', 'Казбек, альпийский луг', 'Гравийка под снежной вершиной', { seed: 2, relief: [11, 110, 1.4, 26], hills: [330, 380], snow: 170, peak: 1, el: 30, az: 60, trees: { rock: .9, tuft: 1 }, col: { off: 0x7f8f4a, off2: 0x9a9a5c, road: 0xa59a88, rock: 0x77756f } }),
  P('gudauri', 'Гудаури, снежный перевал', 'Зима, укатанный снег и ели', { seed: 5, relief: [13, 120, 1.2, 28], hills: [460, 350], snow: -99, road: 'snow', off: 'snow', el: 17, az: 70, cov: .3, trees: { fir: 1, rock: .4 }, col: { off: 0xf1f5f9, off2: 0xdfe8f1, road: 0xe3eaf1, rock: 0x6f747c }, winter: 1, bumps: .06 }),
  P('forest', 'Лес Боржоми', 'Грунтовка среди елей и сосен', { seed: 9, relief: [9, 80, 1.3, 22], hills: [130, 330], road: 'dirt', el: 34, az: 25, trees: { fir: 2, pine: 1.1, bush: .8, tuft: 1 }, col: { off: 0x5f7236, off2: 0x79803f, road: 0x8a6c4e, rock: 0x6d6a60 }, bumps: .09 }),
  P('mud', 'Колея после дождя', 'Скользкая грязь и низкие облака', { seed: 12, relief: [6, 70, 1.4, 20], hills: [70, 330], road: 'mud', el: 24, az: 100, cov: .95, fog: [90, 900], trees: { oak: 1.2, bush: 1.2, tuft: 1 }, col: { off: 0x5d6a35, off2: 0x6f6a3e, road: 0x4b3a29, rock: 0x5e5a52 }, bumps: .14, wet: 1 }),
  P('dunes', 'Дюны', 'Глубокий песок, длинные волны', { seed: 15, relief: [15, 95, 2.4, 30], dune: 1, hills: [60, 420], road: 'sand', off: 'sand', el: 22, az: 115, cov: .08, trees: { drybush: .25 }, col: { off: 0xdcb27a, off2: 0xe7c493, road: 0xd2a66c, rock: 0xc79a62 }, bumps: .1 }),
  P('gareji', 'Степь Гареджи', 'Полосатые холмы и сухая трава', { seed: 18, relief: [10, 85, 1.8, 22], hills: [230, 330], bands: 1, road: 'dirt', el: 27, az: 80, cov: .15, trees: { drybush: 1, rock: .7, tuft: .5 }, col: { off: 0xb59f66, off2: 0xc7b27a, road: 0xb8966a, rock: 0xb4704e }, bumps: .08 }),
  P('canyon', 'Красный каньон', 'Скалы, камни, крутые перепады', { seed: 22, relief: [14, 75, 2.6, 20], hills: [210, 290], bands: 1, mesa: 1, road: 'rock', off: 'dirt', el: 25, az: 130, cov: .12, trees: { rock: 1.6, drybush: .6 }, col: { off: 0xb7683f, off2: 0xc98253, road: 0xa8623f, rock: 0xa9512f }, bumps: .13 }),
  P('river', 'Русло горной реки', 'Булыжник и брод', { seed: 27, relief: [7, 90, 1.6, 18], hills: [230, 300], snow: 190, road: 'rock', el: 38, az: 50, water: -1.1, trees: { fir: 1, beech: .8, rock: 1.8, bush: .5 }, col: { off: 0x74804a, off2: 0x8a8765, road: 0x918c82, rock: 0x7b7a76 }, bumps: .12, dip: 2.6 }),
  P('beach', 'Берег у Батуми', 'Мокрый песок, море и пальмы', { seed: 31, relief: [3, 100, .7, 25], hills: [300, 400], snow: 260, road: 'sand', off: 'sand', el: 12, az: 268, cov: .3, sea: 1, water: -1.4, trees: { palm: 1, bush: .4 }, col: { off: 0xcdb58a, off2: 0xb9a981, road: 0xb79d73, rock: 0x7f7a70 }, bumps: .05 }),
  P('serpantin', 'Горный серпантин', 'Асфальт для быстрых машин', { seed: 36, relief: [16, 130, 1.2, 30], hills: [400, 350], snow: 250, road: 'asphalt', off: 'gravel', el: 21, az: 95, trees: { fir: .8, cypress: .5, bush: .6, rock: .6 }, col: { off: 0x808a55, off2: 0x958f68, road: 0x4b4e51, rock: 0x85827b }, bumps: .012, loop: [240, .16, .12, .04], line: 1 }),
  P('autumn', 'Осенний лес', 'Листва, мягкий свет, гравий', { seed: 41, relief: [8, 85, 1.2, 22], hills: [120, 330], el: 15, az: 85, cov: .4, trees: { maple: 1.8, fir: .4, bush: .6, tuft: .6 }, col: { off: 0x9a7c3e, off2: 0xb0863e, road: 0x93806a, rock: 0x726c62 }, bumps: .07 }),
  P('lava', 'Лавовое поле', 'Чёрный песок, туман и мох', { seed: 46, relief: [9, 70, 2.2, 16], hills: [190, 320], snow: 165, road: 'lava', off: 'lava', el: 12, az: 60, cov: .75, fog: [130, 1200], trees: { rock: 2 }, col: { off: 0x3c3a39, off2: 0x5c6640, road: 0x2f2d2d, rock: 0x3a3634 }, bumps: .1 }),
  P('ice', 'Замёрзшее озеро', 'Лёд, почти нет сцепления', { seed: 50, relief: [.6, 140, .1, 40], hills: [420, 340], snow: -99, road: 'ice', off: 'snow', el: 9, az: 75, cov: .2, trees: { fir: .5 }, col: { off: 0xe9f1f6, off2: 0xd8e6ef, road: 0x6fa9c4, rock: 0x70767e }, winter: 1, bumps: .004 }),
  P('salt', 'Солончак', 'Ровно до горизонта, для скорости', { seed: 55, relief: [.3, 200, .04, 60], hills: [260, 640], road: 'salt', off: 'salt', el: 14, az: 100, cov: .1, fog: [500, 2600], col: { off: 0xeeebe2, off2: 0xe0dccf, road: 0xcfc6b8, rock: 0x8f8795 }, bumps: .003, loop: [300, .06, .03, 0] }),
  P('track', 'Ночная трасса', 'Асфальт, фонари, ровное покрытие', { seed: 60, relief: [2, 160, .3, 40], hills: [90, 420], road: 'asphalt', off: 'grass', el: -16, az: 60, cov: .2, night: 1, lamps: 1, line: 1, trees: { oak: .7, bush: .3 }, col: { off: 0x4a5a34, off2: 0x55613a, road: 0x3f4245, rock: 0x5a5a5a }, bumps: .004 }),
  P('lagoon', 'Лагуна', 'Тихая вода, хорошо видно осадку', { land: 0, seed: 70, el: 38, az: 40, cov: .25, wave: .12, hills: [70, 430], trees: { palm: .8 }, col: { off: 0xd9c793, off2: 0x6f8c4a, rock: 0x7d7b70, water: 0x1fa7b0, deep: 0x0d6f8c } }),
  P('blacksea', 'Чёрное море', 'Свежий ветер, волна до метра', { land: 0, seed: 74, el: 27, az: 230, cov: .5, wave: .42, hills: [210, 480], trees: { oak: .5 }, col: { off: 0x6b7f45, off2: 0x5e6f43, rock: 0x807b70, water: 0x1c6f86, deep: 0x0d3f58 } }),
  P('lake', 'Горное озеро', 'Холодная вода под ледником', { land: 0, seed: 78, el: 24, az: 90, cov: .2, wave: .08, hills: [330, 420], snow: 130, trees: { fir: 1 }, col: { off: 0x6e7c44, off2: 0x7a7f55, rock: 0x7b7a78, water: 0x1f7f8a, deep: 0x0b4757 } }),
  P('sunset', 'Закат на море', 'Длинная зыбь и низкое солнце', { land: 0, seed: 82, el: 4, az: 200, cov: .45, wave: .3, hills: [150, 600], col: { off: 0x5c6440, off2: 0x5c6440, rock: 0x6b6460, water: 0x2f6d80, deep: 0x15384c } })
]);
export const TIMES = { auto: 'Как есть', day: 'День', gold: 'Закат', dusk: 'Сумерки', night: 'Ночь' };
export const elev = (p, t) => ({ day: 40, gold: 7, dusk: -4, night: -18 }[t] ?? p.el);
export const placesFor = kind => Object.values(PLACES).filter(p => kind === 'jet' ? !p.land : p.land);

const TAU = Math.PI * 2, N = 1024;
export const HALF = 4, EDGE = 9, STRIP = { x: 6, z: 150 }; // полуширина дороги, край подсыпки, полоса испытаний
export class Land {
  constructor(id) {
    const p = this.p = PLACES[id] || PLACES.kazbegi, [R0, a, b, c] = p.loop, s = p.seed; this.id = p.id; this.course = null;
    this.r = t => R0 * (1 + a * Math.sin(2 * t + s) + b * Math.sin(3 * t + s * 1.7) + c * Math.sin(5 * t + s * 2.3)); this.dr = t => R0 * (2 * a * Math.cos(2 * t + s) + 3 * b * Math.cos(3 * t + s * 1.7) + 5 * c * Math.cos(5 * t + s * 2.3));
    this.L = new Float32Array(N + 1); for (let i = 1; i <= N; i++) { const t = (i - .5) / N * TAU; this.L[i] = this.L[i - 1] + Math.hypot(this.r(t), this.dr(t)) * TAU / N; } this.len = this.L[N];
    this.off = p.off; this.road = p.road; if (!p.land) return; const raw = new Float32Array(N); for (let i = 0; i < N; i++) { const t = i / N * TAU, q = this.r(t); raw[i] = this.base(q * Math.sin(t), q * Math.cos(t)); }
    this.ry = new Float32Array(N); const W = 9; for (let i = 0; i < N; i++) { let v = 0, w = 0; for (let k = -W; k <= W; k++) { const g = 1 - Math.abs(k) / (W + 1); v += raw[(i + k + N) % N] * g; w += g; } this.ry[i] = v / w; } if (p.dip) for (let i = 0; i < N; i++) for (const c0 of [.22, .71]) { const d = (i / N - c0) * this.len; this.ry[i] = mix(this.ry[i], p.water - .28, sm(34, 10, Math.abs(d))); } if (p.sea) for (let i = 0; i < N; i++) this.ry[i] = Math.max(this.ry[i], p.water + .5);
    this.G = 2.5; this.n = 321; const h = this.H = new Float32Array(this.n * this.n), o = (this.n - 1) / 2 * this.G; this.o = o; for (let j = 0; j < this.n; j++) for (let i = 0; i < this.n; i++) h[j * this.n + i] = this.ground(i * this.G - o, j * this.G - o);
  }
  // Природный рельеф без дороги
  base(x, z) { const p = this.p, [A, l, a, m] = p.relief, s = p.seed * 13.7, r = Math.hypot(x, z); let h = A * fbm(x / l + s, z / l - s, 3) + a * noise(x / m - s, z / m + s); if (p.dune) h += A * .55 * (1 - Math.abs(noise(x / 60 + s, z / 105 + s))) ** 1.6 - A * .25; if (p.mesa) h += 13 * sm(.12, .22, noise(x / 85 + s * 2, z / 85 + s)) * sm(20, 60, Math.abs(r - this.r(Math.atan2(x, z)))); if (p.sea) h = mix(h, p.water - 7, sm(232, 330, x)); if (p.dip) h = Math.max(h, p.water - 1.6);
    const q = sm(STRIP.x + 5, STRIP.x + 45, Math.abs(x)), w = sm(STRIP.z + 6, STRIP.z + 40, Math.abs(z)); return h * Math.max(q, w); }
  // Горы вокруг, начинаются за дорогой
  far(x, z) { const p = this.p, [H, st] = p.hills, r = Math.hypot(x, z), s = p.seed * 3.1, a = Math.atan2(x, z), back = p.sea ? sm(.55, -.3, Math.sin(a)) : p.land ? .72 + .28 * Math.cos(a - 2.6) : sm(.1, .75, .5 + .5 * Math.cos(a - .5)), m = sm(st * .75, st * 2.7, r) * back; let h = 0; if (m > 0) { const k = H * 1.5; h = H * m * (p.snow != null || p.bands ? ridge(x / k + s, z / k - s) * 1.5 : .45 + .9 * (fbm(x / k + s, z / k - s) + .35)); if (p.mesa) h = mix(h, Math.round(h / 34) * 34, .72); } if (p.peak) { const d = Math.hypot(x + 780, z - 1150); h += 560 * Math.max(0, 1 - d / 760) ** 1.3 * (.8 + .4 * ridge(x / 170, z / 170)); } return h; }
  ground(x, z) { const t = Math.atan2(x, z), d = Math.abs(this.dist(x, z, t)), k = 1 - sm(HALF + 1, 24, d); let h = this.base(x, z); if (k > 0) h = mix(h, this.roadY(t), k); const r = Math.hypot(x, z); return r > 250 ? h + this.far(x, z) * sm(260, 340, r) * sm(12, 60, d) : h; }
  dist(x, z, t = Math.atan2(x, z)) { const r = this.r(t), q = this.dr(t) / r; return (Math.hypot(x, z) - r) / Math.sqrt(1 + q * q); }
  roadY(t) { const f = ((t / TAU) % 1 + 1) % 1 * N, i = Math.floor(f), u = f - i, y = this.ry, a = y[(i + N - 1) % N], b = y[i % N], c = y[(i + 1) % N], d = y[(i + 2) % N]; return b + .5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a))); }
  // Дорога: путь s ↔ угол
  sOf(t) { const f = ((t / TAU) % 1 + 1) % 1 * N, i = Math.floor(f); return mix(this.L[i], this.L[i + 1], f - i); }
  tOf(s) { s = ((s % this.len) + this.len) % this.len; let a = 0, b = N; while (b - a > 1) { const m = a + b >> 1; this.L[m] <= s ? a = m : b = m; } return (a + (s - this.L[a]) / (this.L[b] - this.L[a])) / N * TAU; }
  at(s, off = 0) { const t = this.tOf(s), r = this.r(t), q = this.dr(t), x = r * Math.sin(t), z = r * Math.cos(t), tx = q * Math.sin(t) + r * Math.cos(t), tz = q * Math.cos(t) - r * Math.sin(t), l = Math.hypot(tx, tz); return { x: x + tz / l * off, z: z - tx / l * off, dx: tx / l, dz: tz / l, t, yaw: Math.atan2(tx, tz) }; }
  curve(s) { const a = this.at(s - 4), b = this.at(s + 4), k = a.dx * b.dz - a.dz * b.dx; return -Math.asin(cl(k, -1, 1)) / 8; } // влево плюс
  // Точка старта с лучшей панорамой: далёкие вершины в кадре, ближний холм не закрывает, солнце не в затылок; на берегу видно море
  spot() { if (this._sp != null) return this._sp; const p = this.p, S = p.az * Math.PI / 180, sx = Math.sin(S), sz = Math.cos(S); let best = -1e9; for (let k = 0; k < 36; k++) { const s = this.len * k / 36, a = this.at(s), c = this.at(s - 9), y = (p.land ? this.h(c.x, c.z) : 0) + 1.7; let near = -9, sky = -9, wet = 0; for (const o of [-.35, -.12, .12, .35]) { const ux = Math.sin(a.yaw + o), uz = Math.cos(a.yaw + o); for (let d = 20; d < 1900; d *= 1.14) { const X = c.x + ux * d, Z = c.z + uz * d, R = Math.hypot(X, Z), h = p.land ? R < 360 ? this.h(X, Z) : (R < 900 ? this.base(X, Z) : 0) + this.far(X, Z) : R > 300 ? this.far(X, Z) - 4 : -1, e = (h - y) / d; if (d < 330) near = Math.max(near, e); else sky = Math.max(sky, e); if (p.sea && h < p.water) wet++; } } const f = a.dx * sx + a.dz * sz, v = Math.min(.34, sky) * 60 - Math.max(0, near - .07) * 90 - Math.abs(f - .25) * 6 + wet * .35; if (v > best) { best = v; this._sp = s; } } return this._sp; }
  grid(x, z) { const G = this.G, n = this.n, u = cl((x + this.o) / G, 0, n - 1.001), v = cl((z + this.o) / G, 0, n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, H = this.H, k = j * n + i; return a + b < 1 ? H[k] + a * (H[k + 1] - H[k]) + b * (H[k + n] - H[k]) : H[k + n + 1] + (1 - a) * (H[k + n] - H[k + n + 1]) + (1 - b) * (H[k + 1] - H[k + n + 1]); }
  // Профиль дороги: бугры, колея, обочина с плавным переходом в землю
  strip(x, z, t, d) { const p = this.p, s = this.sOf(t), a = Math.abs(d), B = p.bumps, y = this.roadY(t) + B * (1.1 * noise(s / 7.3, d / 5 + p.seed) + .7 * noise(s / 2.7 + 9, d / 2.4)) - (p.road === 'mud' || p.road === 'sand' || p.road === 'snow' ? B * .9 * Math.exp(-(((a - .8) / .3) ** 2)) : 0) - .012 * a; if (a <= HALF) return y; const k = sm(HALF, EDGE, a), g = this.grid(x, z); return Math.max(mix(y, g, k), g + .03 * (1 - k)) ; }
  zone(x, z) { if (this.course && Math.abs(x) < STRIP.x && Math.abs(z) < STRIP.z) return 2; const t = Math.atan2(x, z), d = this.dist(x, z, t); this._t = t; this._d = d; return Math.abs(d) < EDGE ? 1 : 0; }
  h(x, z) { const k = this.zone(x, z); if (k === 2) return this.course.h(x, z); return k ? this.strip(x, z, this._t, this._d) : this.grid(x, z); }
  surf(x, z) { const k = this.zone(x, z); return k === 2 ? this.course.surf(x, z) || this.road : k && Math.abs(this._d) < HALF + .6 ? this.road : this.off; }
  micro(x, z, s) { const r = SURF[s].rough; return r ? r * (noise(x * 1.9 + 5, z * 1.9) + .6 * noise(x * 5.3, z * 5.3 + 8)) : 0; }
  // Волны: сумма синусов, та же формула стоит в шейдере воды
  waves() { const A = this.p.wave || 0; return this._w ||= [[.9, .35, 13, .55], [-.4, .92, 8.2, .32], [.65, -.76, 5.1, .2], [-.86, -.5, 3.1, .11]].map(([x, z, l, a]) => { const k = TAU / l, q = Math.hypot(x, z); return [x / q * k, z / q * k, Math.sqrt(9.81 * k), a * A]; }); }
  sea(x, z, t) { let h = 0; for (const [a, b, w, A] of this.waves()) h += A * Math.sin(a * x + b * z + w * t); return h; }
}
