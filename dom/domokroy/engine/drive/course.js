// Полоса испытаний: набор препятствий подряд. h(x,z) в метрах, z от −150 до 150, x поперёк. Едем вперёд по +Z.
import { noise } from './places.js';
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); }, bell = (u, w) => Math.abs(u) < w ? .5 + .5 * Math.cos(Math.PI * u / w) : 0;
// len длина участка, v скорость по умолчанию км/ч, f(x, u, k): u от начала участка, k высота в долях от стандартной
export const OBST = {
  police: { n: 'Лежачие полицейские', d: 'три подряд, 7 см', len: 26, v: 25, f: (x, u, k) => .07 * k * [4, 12, 20].reduce((s, c) => s + Math.sqrt(Math.max(0, 1 - ((u - c) / .45) ** 2)), 0) },
  comb: { n: 'Гребёнка', d: 'частые волны 4 см', len: 24, v: 45, f: (x, u, k) => .02 * k * (1 - Math.cos(u * 2 * Math.PI / .8)) * sm(0, 1, u) * sm(24, 23, u) },
  waves: { n: 'Длинные волны', d: 'раскачка кузова, 20 см', len: 36, v: 28, f: (x, u, k) => .1 * k * (1 - Math.cos(u * 2 * Math.PI / 7.2)) * sm(0, 3, u) * sm(36, 33, u) },
  diag: { n: 'Диагональ', d: 'бугры в шахматном порядке, 22 см', len: 30, v: 12, f: (x, u, k) => .22 * k * [3, 7, 11, 15, 19, 23, 27].reduce((s, c, i) => s + bell(u - c, 1.3) * sm(-.15, .25, i % 2 ? x : -x), 0) },
  pits: { n: 'Ямы', d: 'провалы 12 см под колёсами', len: 26, v: 30, f: (x, u, k) => -.12 * k * [[4, .7], [9, -.7], [13, .7], [18, -.7], [22, .7]].reduce((s, [c, a]) => s + sm(.62, .4, Math.abs(u - c)) * sm(.62, .42, Math.abs(x - a)), 0) },
  rocks: { n: 'Камни', d: 'случайные валуны до 20 см', len: 32, v: 14, f: (x, u, k) => .2 * k * Math.max(0, noise(x * 1.15 + 3, u * 1.05) * .75 + noise(x * 2.7, u * 2.6 + 4) * .4) * sm(0, 1.5, u) * sm(32, 30.5, u) },
  logs: { n: 'Брёвна', d: 'поперёк, толщина 12 см', len: 28, v: 12, f: (x, u, k) => { let h = 0; for (const c of [4, 9, 13.5, 17.5, 21, 24]) { const q = Math.abs(u - c), r = .06 * k + .015; if (q < r) h = Math.max(h, r + Math.sqrt(r * r - q * q) - .04); } return Math.max(0, h); } },
  step: { n: 'Бордюры', d: 'уступы 14 см вверх и вниз', len: 26, v: 15, f: (x, u, k) => .14 * k * (sm(4, 4.05, u) * sm(9, 8.95, u) + sm(14, 14.05, u) * sm(20, 19.95, u)) },
  jump: { n: 'Трамплин', d: 'вылет с 70 см', len: 44, v: 42, f: (x, u, k) => u < 4 ? 0 : u < 11 ? .7 * k * ((u - 4) / 7) ** 1.35 : u < 21 ? 0 : u < 33 ? .42 * k * sm(21, 23, u) * (1 - sm(24, 33, u)) : 0 },
  hill: { n: 'Горка', d: 'подъём 40 %, спуск', len: 40, v: 16, f: (x, u, k) => 3.2 * k * sm(3, 16, u) * sm(38, 24, u) },
  tilt: { n: 'Косогор', d: 'боковой уклон 24°', len: 34, v: 18, f: (x, u, k) => .445 * k * (x + 6) * .5 * sm(2, 10, u) * sm(32, 24, u) },
  brake: { n: 'Торможение', d: 'разгон и стоп до линии', len: 40, v: 60, f: () => 0, act: 'brake' },
  slalom: { n: 'Змейка', d: 'повороты вокруг шести конусов', len: 60, v: 34, f: () => 0, act: 'slalom' }
};
export const PRESETS = { city: ['Город', ['police', 'pits', 'step', 'brake']], trail: ['Бездорожье', ['comb', 'diag', 'rocks', 'logs', 'hill']], race: ['Ралли', ['comb', 'waves', 'jump', 'slalom']], full: ['Всё сразу', ['police', 'comb', 'pits', 'waves', 'diag', 'step', 'jump']] };
const Z0 = -128, ZE = 138;
export class Course {
  // list: ['police', …]; k: высота 0.4…2; speed: null = своя скорость каждого, иначе км/ч
  constructor(list, { k = 1, speed = 0, surf = null } = {}) { this.k = k; this.s = surf; this.items = []; let z = Z0; for (const id of list) { const o = OBST[id]; if (!o || z + o.len > ZE) { (this.skipped ||= []).push(id); continue; } this.items.push({ id, o, z0: z, z1: z + o.len, v: (speed || o.v) / 3.6 }); z += o.len + 5; } this.end = z; this.start = -146; }
  item(z) { return this.items.find(q => z >= q.z0 && z < q.z1); }
  h(x, z) { const q = this.item(z); if (!q) return 0; let h = q.o.f(x, z - q.z0, this.k); if (this.lift) h += 0; return h * sm(6, 5, Math.abs(x)); }
  surf() { return this.s; }
}
