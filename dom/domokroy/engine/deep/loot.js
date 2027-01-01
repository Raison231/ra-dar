// Что лежит в сундуках, где зарыты клады, какие бывают события. Без three.js. Вид находки: { m: код } материал, { g: id } готовый предмет, { w: 1 } одежда
import { hash, rng, baseOf, hyp, fl } from './util.js';
import { REG } from './gen.js';
// Сундук: tier 1 обычный, 2 хороший, 3 главный. Каждому, кто открыл, содержимое одно и то же
const GEAR = { 1: ['fonarik', 'lopata', 'kirka', 'fakel', 'kaskasvet'], 2: ['mech', 'shchit', 'luk', 'kryuk', 'kaskasvet', 'dinamit'], 3: ['korona', 'svetmech', 'palochka', 'molot', 'ranets'] };
export function chest(seed, tier, have = () => true) {
  const R = rng(seed), L = [], m = (k, a, b) => L.push({ m: k, q: a + fl(R() * (b - a + 1)) }), one = A => A[fl(R() * A.length)];
  if (tier === 1) { m(one(['ug', 'fe', 'cu']), 4, 9); m(one(['fe', 'cu', 'sl', 'fo']), 2, 5); if (R() < .5) m('ag', 1, 3); } else if (tier === 2) { m(one(['fe', 'ag']), 5, 10); m(one(['au', 'am']), 2, 5); if (R() < .4) m(one(['em', 'di']), 1, 2); } else { m('au', 6, 12); m(one(['di', 'em', 'am']), 3, 6); m(one(['ag', 'am']), 4, 8); }
  const g = GEAR[tier].filter(have); if (g.length && R() < [0, .55, .8, 1][tier]) L.push({ g: one(g), q: 1 }); if (R() < [0, .3, .6, .9][tier]) L.push({ w: 1 + fl(R() * 1e6), q: 1, tier }); return L;
}
// Зарытые клады участка: неглубоко, над частью лежит крестик из досок
export function buried(land, i, j) {
  const S = land.seed * 17 + 3, B = baseOf(land), p = land.p, wl = p.water ?? -1e9, out = [], n = hash(i, j, S) < .25 ? 0 : hash(i, j, S + 1) < .65 ? 1 : 2; for (let q = 0; q < n; q++) { const x = fl(i * REG + 6 + hash(i * 7 + q, j, S + 2) * (REG - 12)), z = fl(j * REG + 6 + hash(i, j * 7 + q, S + 3) * (REG - 12)), h = B.at(x, z); if (h < wl + 1.5 || hyp(x, z) < 24) continue; const d = 1.6 + hash(x, z, S + 4) * 2; out.push({ id: `k:${i},${j},${q}`, x: x + .5, z: z + .5, y: h - d, h, d, tier: d > 3 ? 2 : 1, mark: hash(x, z, S + 5) < .55 }); } return out;
}
// События мира: раз в SLOT минут, одно на всех
export const SLOT = 12 * 60e3;
export const EVENTS = {
  meteor: { n: 'Падает метеорит', d: 'Там, куда он упадёт, останутся редкие камни', T: 480, col: '#ffb066' }, drop: { n: 'Посылка с неба', d: 'Ящик спускается на парашюте', T: 480, col: '#8fc7ff' }, rush: { n: 'Золотая лихорадка', d: 'Пять минут в земле вдвое больше добычи', T: 300, col: '#ffd24a' }, quake: { n: 'Подземный толчок', d: 'Где-то рядом открылся ход в пещеру', T: 240, col: '#d9a06a' }, fires: { n: 'Светлячки знают дорогу', d: 'Идите за ними: они ведут к пещере', T: 300, col: '#b6ff8a' }, volcano: { n: 'Вулкан проснулся', d: 'Из кратера летят камни, в них обсидиан и золото', T: 240, col: '#ff6a3a' },
};
export const slotOf = (t = Date.now()) => fl(t / SLOT), pickEvent = (seed, slot, have) => { const L = Object.keys(EVENTS).filter(k => have[k] !== false); return L[fl(hash(slot, seed, 91) * L.length)]; };
