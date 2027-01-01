// Мазок кисти: один объект мира k:'soil' меняет высоту и материал земли. Без three.js. Договор: update-2027/kisti.md
// { k:'soil', t: режим, p, pts: [[x, z, …числа режима]], w: диаметр, hard: 0..0.95, d: сила/высота, sh: материал, x: зерно, z: слой в готовом месте, at }
import { baseH, sm, mix, cl, hash, noise, fbm } from '../world/places.js';
const hyp = Math.hypot, GN = 8, r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
const ridge = (x, z) => 1 - Math.abs(noise(x, z)) * 1.7;
// Материалы. c: цвет, c2: второй цвет пятнами, surf: сцепление и звук, slope: крутизна насыпи, sc: что рассыпано сверху [вещь, шаг м, размер от, до], green: трава остаётся
export const MATS = {
  '': { n: 'Своя земля', slope: .62 },
  grass: { n: 'Трава', c: 0x6f9440, c2: 0x86a54c, surf: 'grass', slope: .7, green: 1, sc: [['b_tgrass', 2.6, .6, 1.1]] },
  meadow: { n: 'Цветущий луг', c: 0x7c9a48, c2: 0x9aab55, surf: 'grass', slope: .7, green: 1, sc: [['b_tgrass', 2.4, .6, 1.2], ['daisy', 3.2, .7, 1.2], ['b_poppy', 3, .7, 1.2]] },
  moss: { n: 'Мох', c: 0x55702f, c2: 0x6d7f35, surf: 'grass', slope: .8, sc: [['b_mossy', 6, .5, 1.1], ['fern', 5, .5, .9]] },
  dirt: { n: 'Земля', c: 0x7a5c41, c2: 0x8f7050, surf: 'dirt', slope: .68 },
  field: { n: 'Пашня', c: 0x5f4431, c2: 0x7d5c40, surf: 'dirt', slope: .6, rows: 1 },
  clay: { n: 'Глина', c: 0xa9603c, c2: 0xbd7650, surf: 'dirt', slope: .8 },
  sand: { n: 'Песок', c: 0xdcc08a, c2: 0xe8d2a2, surf: 'sand', slope: .58 },
  gravel: { n: 'Гравий', c: 0xa79d8c, c2: 0xbdb3a1, surf: 'gravel', slope: .7, sc: [['b_pebs', 1.5, .7, 1.2]] },
  pebble: { n: 'Галька', c: 0xb3aa9b, c2: 0x9d978d, surf: 'gravel', slope: .62, sc: [['b_pebs', 1.25, .9, 1.5], ['b_cobb', 3.4, .5, 1]] },
  stones: { n: 'Камни', c: 0x968d7e, c2: 0xaaa08f, surf: 'rock', slope: .85, sc: [['b_cobb', 1.9, .7, 1.3], ['b_boul', 5, .5, 1.1], ['b_pebs', 1.9, .8, 1.3]] },
  rock: { n: 'Скала', c: 0x877d70, c2: 0x9d9384, surf: 'rock', slope: 1.25, sc: [['b_shard', 6, .6, 1.4], ['b_cobb', 4, .6, 1.2]] },
  bark: { n: 'Хвоя и кора', c: 0x6b4a33, c2: 0x80583a, surf: 'dirt', slope: .6, sc: [['b_log', 11, .6, 1], ['b_stump', 12, .6, 1]] },
  leaves: { n: 'Листва', c: 0xb0712f, c2: 0xc98f3a, surf: 'dirt', slope: .55 },
  snow: { n: 'Снег', c: 0xf2f6fa, c2: 0xe2eaf2, surf: 'snow', slope: .75 },
  ice: { n: 'Лёд', c: 0xbfdfeb, c2: 0xd6ecf3, surf: 'ice', slope: 1.1, sc: [['b_ice', 6, .5, 1.3]] },
  lava: { n: 'Чёрный песок', c: 0x3b3735, c2: 0x4d4744, surf: 'lava', slope: .66, sc: [['b_lava', 4.5, .5, 1.3]] },
  crater: { n: 'Вырытая земля', hid: 1, c: 0x5b4433, c2: 0x7a5f45, surf: 'dirt', slope: .68, sc: [['b_cobb', 2.7, .35, .8], ['b_pebs', 2.1, .6, 1.1]] },
  burnt: { n: 'Гарь', hid: 1, c: 0x2f2925, c2: 0x5a4534, surf: 'dirt', slope: .68, sc: [['b_cobb', 2.3, .4, 1.1], ['b_shard', 5, .3, .7], ['b_pebs', 2, .7, 1.3]] },
  salt: { n: 'Соль', c: 0xece9df, c2: 0xdcd6c6, surf: 'salt', slope: .7 },
};
// Режимы. hold: растёт, пока держите; val: третий ползунок [название, от, до, обычно, единица]; gap: шаг мазков в радиусах
const S = ['Сила', 10, 100, 50, '%'], H = (n, a, b, v) => [n, a, b, v, 'м'];
export const MODES = {
  up: { n: 'Поднять', col: 0xffd27a, hold: 1, gap: .4, val: S, tip: 'Держите и ведите: земля растёт' },
  down: { n: 'Опустить', col: 0x8fc7ff, hold: 1, gap: .4, val: S, tip: 'Держите и ведите: земля уходит вниз' },
  flat: { n: 'Выровнять', col: 0xffffff, gap: .5, tip: 'Ведите от места, по высоте которого ровнять' },
  smooth: { n: 'Сгладить', col: 0xe6f3ff, gap: .4, val: S, tip: 'Ведите по резким местам: они станут плавными' },
  pour: { n: 'Насыпать', col: 0xffc46a, hold: 1, gap: .45, val: S, mat: 1, tip: 'Держите: куча растёт и осыпается по краям' },
  fill: { n: 'Засыпать', col: 0xc8f0a0, gap: .4, mat: 1, tip: 'Начните с края ямы и ведите внутрь: засыплю до этой высоты' },
  paint: { n: 'Покрыть', col: 0xffffff, gap: .4, mat: 1, tip: 'Ведите: меняется только покрытие, высота та же' },
  ridge: { n: 'Вал', col: 0xffd27a, gap: .28, val: H('Высота', .5, 15, 2.5), mat: 1, tip: 'Ведите линию: получится ровная насыпь' },
  river: { n: 'Русло', col: 0x8fc7ff, gap: .28, val: H('Глубина', .5, 12, 2), mat: 1, tip: 'Ведите линию: получится канава или русло' },
  ramp: { n: 'Склон', col: 0xffffff, line: 1, mat: 1, tip: 'Ведите от нижней точки к верхней: выйдет плавный подъём' },
  terrace: { n: 'Террасы', col: 0xf3d9a0, gap: .45, val: H('Ступень', .5, 5, 1.5), tip: 'Ведите по склону: он станет ступенями' },
  rough: { n: 'Бугры', col: 0xffe0b0, gap: .5, val: H('Высота', .2, 4, .8), mat: 1, tip: 'Ведите: ровное место станет живым и неровным' },
  crag: { n: 'Скалы', col: 0xd0cbc2, hold: 1, gap: .45, val: S, mat: 1, tip: 'Держите и ведите: растут острые скалы' },
  hole: { n: 'Копать', col: 0xffb066, hold: 1, gap: .6, val: S, dig: 1, tip: 'Держите: яма глубже, вокруг ложится вынутая земля' },
  bore: { n: 'Бур', col: 0xffb066, hold: 1, gap: 9, val: S, dig: 1, tip: 'Держите на месте: бур уходит вглубь, стенки ровные' },
  boom: { n: 'Динамит', col: 0xff6a3a, tap: 1, val: S, dig: 1, tip: 'Нажмите: рванёт там, куда показали' },
  clear: { n: 'Убрать деревья', col: 0xff9a7a, gap: .5, tip: 'Ведите по деревьям и кустам' },
  back: { n: 'Вернуть как было', col: 0xc8f0a0, gap: .45, tip: 'Ведите: вернётся природная земля и покрытие' },
};
// Готовые формы одним нажатием: q 0..1 от середины, u, v в долях радиуса, c зерно
const wob = (u, v, c, k = .16) => k * noise(u * 2.3 + c, v * 2.3 - c);
export const SHAPES = {
  hill: { n: 'Холм', R: 22, d: 7, f: (q, u, v, c) => 1 - sm(0, 1, q + wob(u, v, c)) },
  mount: { n: 'Гора', R: 55, d: 38, mat: 'rock', f: (q, u, v, c) => Math.max(0, 1 - q - wob(u, v, c, .1)) ** 1.25 * (.62 + .5 * ridge(u * 2.6 + c, v * 2.6)) },
  range: { n: 'Хребет', R: 60, d: 22, mat: 'rock', f: (q, u, v, c) => (1 - sm(.05, .42, Math.abs(v + .16 * Math.sin(u * 4 + c)))) * (1 - sm(.55, 1, Math.abs(u))) * (.6 + .5 * ridge(u * 4 + c, v * 3)) },
  plateau: { n: 'Плато', R: 32, d: 8, f: (q, u, v, c) => 1 - sm(.68, .93, q + wob(u, v, c, .12)) },
  mesa: { n: 'Столовая гора', R: 30, d: 20, mat: 'clay', f: (q, u, v, c) => { const k = q + wob(u, v, c, .14); return .62 * (1 - sm(.55, .66, k)) + .38 * (1 - sm(.68, 1, k)); } },
  crater: { n: 'Кратер', R: 30, d: 7, mat: 'dirt', f: (q, u, v, c) => { const k = q + wob(u, v, c, .07); return k < .55 ? mix(-.75, 1, sm(.12, .55, k)) : 1 - sm(.55, 1, k); } },
  volcano: { n: 'Вулкан', R: 55, d: 34, mat: 'lava', f: (q, u, v, c) => { const k = q + wob(u, v, c, .06), a = Math.max(0, 1 - k) ** 1.5 * 1.25; return k < .2 ? mix(.55, .8, sm(.02, .2, k)) : Math.min(a, .9); } },
  pit: { n: 'Котлован', R: 18, d: -5, mat: 'dirt', f: (q, u, v, c) => 1 - sm(.6, .95, q + wob(u, v, c, .06)) },
  valley: { n: 'Ущелье', R: 48, d: -11, mat: 'rock', f: (q, u, v, c) => (1 - sm(.1, .32, Math.abs(v + .2 * Math.sin(u * 3.4 + c)))) * (1 - sm(.6, 1, Math.abs(u))) },
  dunes: { n: 'Барханы', R: 45, d: 5, mat: 'sand', f: (q, u, v, c) => (1 - sm(.6, 1, q)) * (.25 + .75 * ridge(u * 1.6 + c, v * 4.2 + .6 * noise(u * 3, c)) ** 2) },
  steps: { n: 'Амфитеатр', R: 24, d: -6, f: q => Math.round((1 - sm(.15, 1, q)) * 5) / 5 },
  arena: { n: 'Поляна', R: 26, d: 0, lv: 1, mat: 'grass', f: () => 0 },
};
const isShape = t => !!SHAPES[t];
export const known = t => !!MODES[t] || isShape(t);
// ---------- правки земли ----------
const mem = new WeakMap();
export const live = (o, land, n) => groups(o, land, 9e15 + n * 64, 1); // пока ведут: поверх всего
export function soilMods(o, land) { let c = mem.get(o); if (!c || c.land !== land) mem.set(o, c = { land, L: groups(o, land, (+o.at || 0) + hash(o.pts.length, o.pts[0][0] * 10 | 0, +o.x || 0) * .4 + (+o.z || 0), 0) }); return c.L; }
const HOLE = { hole: 1, bore: 1, boom: 1 };
const reach = (o, p, R) => HOLE[o.t] ? (p[3] || R) * 1.6 : o.t === 'pour' ? p[3] / (MATS[o.sh || '']?.slope || .62) * 1.5 + R * .5 : R;
function groups(o, land, at, lv) { const out = []; if (o.t === 'ramp' || isShape(o.t)) return [group(o, land, o.pts, at, 0, lv)]; for (let i = 0; i < o.pts.length; i += GN) out.push(group(o, land, o.pts.slice(i, i + GN), at + i * .001, i / GN, lv)); return out; }
function group(o, land, L, at, g, lv) {
  const R = o.w / 2, hard = o.hard ?? .35, t = o.t, d = +o.d || 0, M = MATS[o.sh || ''] || MATS[''], c = hash(o.x | 0, 3) * 40, b = [1e9, 1e9, -1e9, -1e9], sh = SHAPES[t], sl = M.slope; for (const p of L) { const r = reach(o, p, R) + 2; b[0] = Math.min(b[0], p[0] - r); b[1] = Math.min(b[1], p[1] - r); b[2] = Math.max(b[2], p[0] + r); b[3] = Math.max(b[3], p[1] + r); }
  const e0 = Math.min(hard, .9), K = (x, z, p) => { const q = hyp(x - p[0], z - p[1]) / R; return q >= 1 ? 0 : 1 - sm(e0, 1, q); }; let f = null, str = null;
  const each = fn => (x, z, h) => { for (const p of L) { const q = hyp(x - p[0], z - p[1]) / R; if (q < 1) h = fn(h, 1 - sm(e0, 1, q), p, x, z, q); } return h; };
  if (sh) { const [x0, z0, y0] = L[0], a = (o.x | 0) % 628 / 100, ca = Math.cos(a), sa = Math.sin(a), rot = (x, z) => { const u = (x - x0) / R, v = (z - z0) / R; return [u * ca + v * sa, v * ca - u * sa]; }; f = (x, z, h) => { const q = hyp(x - x0, z - z0) / R; if (q >= 1.2) return h; const [u, v] = rot(x, z), k = 1 - sm(.82, 1.15, q); if (sh.lv) return mix(h, y0, 1 - sm(.6, 1, q)); return h + d * sh.f(q, u, v, c) * k; }; str = (x, z) => { const q = hyp(x - x0, z - z0) / R; if (q >= 1.2) return 0; const [u, v] = rot(x, z); return sh.lv ? 1 - sm(.7, 1, q) : sm(.04, .3, Math.abs(sh.f(q, u, v, c))) * (1 - sm(.85, 1.1, q)); }; }
  else if (t === 'up' || t === 'down') f = each((h, k, p) => h + p[2] * k);
  else if (t === 'flat') f = each((h, k, p) => mix(h, p[2], k));
  else if (t === 'smooth') f = each((h, k, p, x, z) => mix(h, p[2] + p[3] * (x - p[0]) + p[4] * (z - p[1]), k * d));
  else if (t === 'fill') f = each((h, k, p) => h >= p[2] ? h : mix(h, p[2], k));
  else if (t === 'pour') { const r0 = R * .18; f = (x, z, h) => { for (const p of L) { const q = hyp(x - p[0], z - p[1]), m = reach(o, p, R); if (q >= m) continue; const top = p[2] + p[3] + r0 * sl * .5 - sl * (Math.sqrt(q * q + r0 * r0) - r0 * .5) * (1 + .1 * noise(x * .45 + c, z * .45)); if (top > h) h = mix(h, top, 1 - sm(.72, 1, q / m)); } return h; }; str = (x, z) => { let s = 0; for (const p of L) { const q = hyp(x - p[0], z - p[1]), m = p[3] / sl + r0; s = Math.max(s, 1 - sm(.82, 1.12, q / m + .12 * noise(x * .6, z * .6))); } return s; }; }
  else if (t === 'ridge' || t === 'river') { const s = t === 'ridge' ? 1 : -1; f = each((h, k, p, x, z, q) => { const g = p[2] + p[3] * (x - p[0]) + p[4] * (z - p[1]) + s * d * (1 - sm(e0 * .7, 1, q)), e = (g - h) * s; return e > 0 ? h + s * e * (1 - sm(.75, 1, q)) : h; }); }
  else if (t === 'terrace') f = each((h, k) => { const n = h / d, i = Math.floor(n); return mix(h, (i + sm(.62, .98, n - i)) * d, k); });
  else if (t === 'rough') f = each((h, k, p, x, z) => h + d * .55 * k * noise(x / (R * .3 + 2) + c, z / (R * .3 + 2) - c));
  else if (t === 'crag') { const m = R * .42 + 2.5; f = each((h, k, p, x, z) => h + p[2] * k * cl(.1 + 1.25 * Math.max(0, ridge(x / m + c, z / m - c)) ** 1.6 + .25 * noise(x / 2.6, z / 2.6), 0, 1.6)); }
  else if (t === 'ramp') { const A = L[0], B = L[1] || L[0], ux = B[0] - A[0], uz = B[1] - A[1], l2 = ux * ux + uz * uz || 1, pr = (x, z) => { const u = cl(((x - A[0]) * ux + (z - A[1]) * uz) / l2); return [u, hyp(x - A[0] - ux * u, z - A[1] - uz * u) / R]; }; f = (x, z, h) => { const [u, q] = pr(x, z); return q >= 1 ? h : mix(h, mix(A[2], B[2], u), 1 - sm(Math.max(.3, e0), 1, q)); }; str = (x, z) => 1 - sm(.55, .95, pr(x, z)[1] + .1 * noise(x * .5, z * .5)); }
  else if (HOLE[t]) { const st = t === 'bore' ? .72 : t === 'boom' ? .12 : .22, rim = t === 'bore' ? .05 : t === 'boom' ? .2 : .16, q0 = (x, z, p) => hyp(x - p[0], z - p[1]) / (p[3] || R) * (1 + (t === 'bore' ? .03 : .11) * noise(x * .5 + c, z * .5 - c)); f = (x, z, h) => { for (const p of L) { const q = q0(x, z, p); if (q < 1.5) h += -p[2] * (1 - sm(st, 1, q)) + Math.min(1.6, p[2] * rim) * sm(.72, 1.02, q) * (1 - sm(1.05, 1.5, q)); } return h; }; str = (x, z) => { let s = 0; for (const p of L) s = Math.max(s, (1 - sm(1, 1.45, q0(x, z, p))) * Math.min(1, p[2] * 2.5)); return s; }; }
  else if (t === 'back') f = each((h, k, p, x, z) => mix(h, baseH(land.p, land.seed, x, z), k));
  str ||= (x, z) => { let s = 0; for (const p of L) { const q = hyp(x - p[0], z - p[1]) / R; if (q < 1.1) s = Math.max(s, 1 - sm(Math.max(.3, e0 * .9), 1, q + .13 * noise(x * .4 + c, z * .4))); } return s; };
  const kept = (x, z) => cover(land, x, z, at), S0 = (x, z) => { const s = str(x, z); return s > 0 ? s * kept(x, z) : 0; }, m = { id: `${o.id}:${g}`, o: 1, at, b, key: `${t}${o.w},${hard},${d},${o.sh || ''},${o.x || 0};${JSON.stringify(L)}`, f, ...(lv ? { live: 1 } : {}) };
  if (t === 'back') m.undo = (x, z) => { let s = 1; for (const p of L) s *= 1 - K(x, z, p); return s; };
  if (t === 'clear') { m.f = null; m.paint = () => null; m.cut = 1; m.free = (x, z) => L.some(p => hyp(x - p[0], z - p[1]) < R) && kept(x, z) > .5; }
  else if (o.sh && M.c != null && t !== 'back') { m.str = S0; const s2 = M.c2; m.paint = (x, z) => { const s = S0(x, z); if (s < .02) return null; const k = M.rows ? .5 + .5 * Math.sin(x * 1.57) : cl(.5 + 1.1 * fbm(x / 7 + c, z / 7, 2)), a = M.c, e = s2; return [(Math.round(mix(a >> 16, e >> 16, k)) << 16) | (Math.round(mix(a >> 8 & 255, e >> 8 & 255, k)) << 8) | Math.round(mix(a & 255, e & 255, k)), s]; }; m.surf = M.surf; m.in = (x, z) => S0(x, z) > .5; if (!M.green) m.free = (x, z, r) => r < .3 && S0(x, z) > .45; }
  if (HOLE[t]) { m.cut = 1; m.free = (x, z) => L.some(p => hyp(x - p[0], z - p[1]) < (p[3] || R) * 1.05) && kept(x, z) > .5; }
  return m;
}
// Что осталось после «Вернуть как было», сделанного позже
function cover(land, x, z, at) { let s = 1; for (const m of land.at(x, z)) if (m.undo && m.at > at && x >= m.b[0] && x <= m.b[2] && z >= m.b[1] && z <= m.b[3]) s *= m.undo(x, z); return s; }
// Занято ли место для того, что сажают. at: когда посадили; старые вырубки не мешают
export function blocked(land, objects, x, z, r, at, stone) { if (land.hole?.(x, z, r)) return true; for (const m of land.at(x, z)) { if (!m.free) continue; if (m.cut || m.o === 5) { if (stone || (m.o === 5 ? +objects?.get(m.id)?.at || 0 : m.at) < at) continue; } if (m.free(x, z, r)) return true; } return false; }
// ---------- россыпь поверх материала ----------
export const have = { fn: () => true }; // есть ли такая вещь в каталоге, задаёт reg.js
export function soilParts(o, land) {
  const M = MATS[o.sh || '']; if (!M?.sc || o.t === 'back' || o.t === 'clear') return []; const G = soilMods(o, land).filter(m => m.str), out = [], sd = (o.x | 0) * 13 + 5; if (!G.length) return out; const seen = new Set(), area = G.reduce((s, m) => s + (m.b[2] - m.b[0]) * (m.b[3] - m.b[1]), 0), kd = Math.max(1, Math.sqrt(area / 5200));
  M.sc.forEach(([t, step0, a, b], n) => { if (!have.fn(t)) return; const step = step0 * kd; for (const m of G) for (let i = Math.floor(m.b[0] / step); i <= m.b[2] / step; i++) for (let j = Math.floor(m.b[1] / step); j <= m.b[3] / step; j++) { const k = n + '.' + i + '.' + j; if (seen.has(k)) continue; const x = (i + .1 + .8 * hash(i, j, sd + n)) * step, z = (j + .1 + .8 * hash(i, j, sd + n + 50)) * step; if (m.str(x, z) < .55 + .4 * hash(i, j, sd + n + 90)) continue; seen.add(k); if (out.length >= 420 || M.green && hash(i, j, sd + n + 20) < .35 || blocked(land, null, x, z, .4, 0, 1) || M.green && land.p.water != null && land.h(x, z) < land.p.water + .6) continue; out.push({ i: k, t, p: [r2(x), 0, r2(z)], r: r2(hash(i, j, sd + n + 7) * 6.28), s: r2(a + (b - a) * hash(i, j, sd + n + 9)) }); } });
  return out;
}
// ---------- кисть ----------
const R0 = R => 3 + R * .9, boomD = (R, v = 50) => r2(R * .5 * (.5 + v / 100));
// Земля без того, что рисуется сейчас
export function ground(land, x, z) { let h = baseH(land.p, land.seed, x, z); for (const m of land.at(x, z)) if (m.f && !m.live && x >= m.b[0] && x <= m.b[2] && z >= m.b[1] && z <= m.b[3]) h = m.f(x, z, h); return h; }
// Плоскость, которая лучше всего ложится на землю в круге
function plane(land, x, z, R) { let y = 0, gx = 0, gz = 0, n = 0, l = 0; const g = (a, b) => { const h = ground(land, x + a, z + b); y += h; n++; gx += h * a; gz += h * b; l += a * a; }; g(0, 0); for (const k of [.5, .9]) for (let i = 0; i < 8; i++) g(Math.cos(i * .785) * R * k, Math.sin(i * .785) * R * k); return [r2(y / n), r3(gx / l), r3(gz / l)]; }
// Мазок: begin → move → add по времени → objects()
export class Stroke {
  // o: { t, R, soft 0..1 (1 самая мягкая), val, sh, seed, can(x, z) }
  constructor(land, o) { this.land = land; this.o = o; this.m = MODES[o.t] || null; this.P = []; this.y = null; this.v = 0; this.last = null; this.no = 0; }
  get d() { const { t, val } = this.o; return t === 'smooth' ? r2(.15 + .75 * val / 100) : this.m?.val?.[4] === 'м' ? val : 0; }
  rate() { const { R, val } = this.o; return R * .5 * (val ?? 50) / 50; }
  dab(x, z) { const { t, R, can } = this.o; x = r1(x); z = r1(z); if (can && !can(x, z)) { this.no++; return; } const L = this.land; this.y ??= r2(ground(L, x, z)); let p = [x, z]; if (t === 'up' || t === 'down' || t === 'crag') p.push(0); else if (t === 'flat' || t === 'fill') p.push(this.y); else if (t === 'smooth' || t === 'ridge' || t === 'river') p.push(...plane(L, x, z, t === 'smooth' ? R : R * .8)); else if (t === 'pour') p.push(r2(ground(L, x, z)), 0); else if (HOLE[t]) p.push(t === 'boom' ? boomD(R, this.o.val) : 0, R); this.P.push(p); this.v++; }
  // Провести в точку. Между точками мазки ставятся сами, дыр не бывает
  move(x, z) { const { t, R } = this.o; if (this.P.length > 900) return; if (t === 'ramp') { const y = r2(ground(this.land, x, z)); if (!this.P.length) this.P.push([r1(x), r1(z), y]); else this.P[1] = [r1(x), r1(z), y]; this.v++; return; } if (!this.last) { this.last = [x, z]; this.dab(x, z); this.add(.07); return; } const g = Math.max(.8, R * (this.m.gap || .4)), d = hyp(x - this.last[0], z - this.last[1]), n = Math.floor(d / g); for (let i = 1; i <= Math.min(n, 60); i++) { this.dab(this.last[0] + (x - this.last[0]) / d * g * i, this.last[1] + (z - this.last[1]) / d * g * i); this.add(.07); } if (n) this.last = [this.last[0] + (x - this.last[0]) / d * g * n, this.last[1] + (z - this.last[1]) / d * g * n]; }
  // Держат: земля растёт
  add(dt) { const { t } = this.o, p = this.P.at(-1); if (!p || !this.m?.hold) return; const k = this.rate() * dt; if (t === 'up') p[2] = r2(Math.min(40, p[2] + k)); else if (t === 'down') p[2] = r2(Math.max(-30, p[2] - k)); else if (t === 'crag') p[2] = r2(Math.min(40, p[2] + k * .9)); else if (t === 'hole' || t === 'bore') p[2] = r2(Math.min(t === 'bore' ? 30 : R0(this.o.R), p[2] + k * (t === 'bore' ? 1.6 : .7))); else if (t === 'pour') p[3] = r2(Math.min(40, p[3] + k * (p[3] < this.o.R * .25 ? 1.6 : .8))); this.v++; }
  objects() { const { t, R, soft, sh, seed } = this.o, out = []; if (t === 'ramp' && this.P.length < 2) return out; for (let i = 0; i < this.P.length; i += 200) { const L = this.P.slice(i, i + 200); out.push({ k: 'soil', t, n: this.m.n, p: [L[0][0], 0, L[0][1]], r: 0, pts: L, w: r1(R * 2), hard: r2(.95 * (1 - (soft ?? .63))), ...(this.d ? { d: this.d } : {}), ...(this.m.dig ? { sh: t === 'boom' ? 'burnt' : 'crater' } : sh && this.m.mat ? { sh } : {}), x: seed | 0 }); } return out; }
}
export const shapeObj = (land, t, { x, z, R, k = 1, sh, seed = 1, flip = 1 }) => { const s = SHAPES[t]; return { k: 'soil', t, n: s.n, p: [r1(x), 0, r1(z)], r: 0, pts: [[r1(x), r1(z), r2(ground(land, x, z))]], w: r1(R * 2), hard: .35, d: r2(s.d * (R / s.R) ** .85 * k * flip), ...((sh ?? s.mat) ? { sh: sh ?? s.mat } : {}), x: seed | 0 }; };
const N = (v, d, a, b) => Number.isFinite(+v) && v !== null ? cl(+v, a, b) : d;
export function soilTidy(o) { if (!known(o.t) || !Array.isArray(o.pts)) return null; const need = { hole: 4, bore: 4, boom: 4, smooth: 5, ridge: 5, river: 5, pour: 4, paint: 2, terrace: 2, rough: 2, clear: 2, back: 2 }[o.t] || 3, pts = o.pts.slice(0, 260).filter(p => Array.isArray(p) && p.length >= need && p.every(Number.isFinite)).map(p => p.map((v, i) => i < 2 ? cl(v, -1e5, 1e5) : cl(v, -900, 3000))); if (!pts.length || o.t === 'ramp' && pts.length < 2) return null; return { ...o, pts, p: [pts[0][0], 0, pts[0][1]], r: 0, w: N(o.w, 12, 2, 260), hard: N(o.hard, .35, 0, .95), d: o.t === 'terrace' ? N(o.d, 1.5, .3, 20) : N(o.d, 0, -80, 120), x: N(o.x, 1, 0, 1e9) | 0, sh: MATS[o.sh] ? o.sh : '' }; }
