// Пещеры и клады: подключение до открытия мира. Договор: update-2027/podzemnyy-mir.md
import { ITEMS } from '../../engine/yard/catalog.js';
import { ORES, ore } from '../../engine/deep/ore.js';
import { noise, hash } from '../../engine/deep/util.js';
import { region, without, GEN } from '../../engine/deep/index.js';
export const ST = { hot: [], fluid: null }; // живое состояние, которое заполняет world.js
// Участки считаются один раз на мир: чистая функция зерна
const RG = new WeakMap(); export const regionOf = (land, i, j) => { let m = RG.get(land); if (!m || m.seed !== land.seed || m.p !== land.p) RG.set(land, m = { seed: land.seed, p: land.p, M: new Map() }); const k = i + ',' + j; let r = m.M.get(k); if (!r) { if (m.M.size > 40) m.M.delete(m.M.keys().next().value); m.M.set(k, r = region(land, i, j)); } return r; };
// Камень с жилой: пятна своего цвета на сером камне
const rock = (o, s) => (x, y) => { const u = x / 128, v = y / 128, t = (a, f) => { const A = Math.PI * 2; return noise(Math.cos(u * A) * f + Math.cos(v * A) * f * .7 + a, Math.sin(u * A) * f + Math.sin(v * A) * f * .7 - a); }, n = t(s * 7.3, 1.9) + .5 * t(s * 3.1 + 9, 4.3), g = .86 + .16 * t(s + 40, 3) + .1 * (hash(x, y, s) - .5); return n > .2 ? [(1 + .35 * hash(x >> 2, y >> 2, s + 1)) * (n > .34 ? 1.08 : .9), o.spot] : g; };
// Кристалл: грани со светлыми рёбрами. Мох: мелкие пучки
const facet = (o, s, k = 1) => (x, y) => { let a = 9, b = 9, id = 0; for (let i = -1; i < 5; i++) for (let j = -1; j < 5; j++) { const u = (i + 4) % 4, v = (j + 4) % 4, X = (i + .15 + .7 * hash(u, v, s)) * 32, Y = (j + .15 + .7 * hash(u, v, s + 7)) * 32, d = Math.hypot((x - X) * 1.5, y - Y) / 32; if (d < a) { b = a; a = d; id = u * 7 + v; } else if (d < b) b = d; } const e = b - a, l = .78 + .42 * hash(id, 3, s) + .22 * (1 - y / 128) * k; return e < .05 ? [1 + .25 * k, o.spot] : l - a * .12; };
const moss = (o, s) => (x, y) => { const h = hash(x >> 1, y >> 1, s), n = noise(x / 11, y / 11 + s); return h > .9 - n * .12 ? [.9 + .5 * h, o.spot] : .7 + .35 * h + .2 * n; };
const LOOK = { am: facet, ob: (o, s) => facet(o, s, .5), gm: moss, sl: facet };
export function setup(X) {
  Object.entries(ORES).forEach(([k, o], i) => { X.mat[k] = { n: o.n, c: o.c, draw: (LOOK[k] || rock)(o, i + 1), ...(o.glow ? { glow: o.glow } : {}) }; X.ores[k] = { n: o.n, c: o.spot, ...(o.glow ? { glow: 1 } : {}) }; });
  X.ore = (x, y, z, land) => ore(x, y, z, land, ST.hot); X.fluid = { at: (x, y, z) => ST.fluid ? ST.fluid(x, y, z) : null };
  // Запись открытой пещеры: сама пещера считается из зерна, в сеть идёт одна строка
  X.kinds.deep = { tidy: o => Array.isArray(o.p) && typeof o.t === 'string' ? o : null, parts(o, land) { if (o.t !== 'cave' || o.v !== GEN) return []; const s = without(regionOf(land, o.i, o.j), o.no); return s.props.filter(q => ITEMS[q.t]).map(q => ({ t: q.t, p: q.p, r: q.r || 0, s: q.s || 1, pin: 1 })); } };
  import('../../engine/bag/index.js').then(m => { for (const [k, o] of Object.entries(ORES)) if (m.MATS) m.MATS[k] = { n: o.n, c: o.spot, ore: 1 }; }).catch(() => { /* рюкзака в этой сборке нет */ });
}
