// Ископаемые в нетронутой земле: жилами, чем глубже, тем ценнее. Одинаковы у всех. Коды лежат в мирах игроков, не менять.
import { baseOf, hash, fl } from './util.js';
// код: название, цвет камня с жилой, свечение; d: с какой и до какой глубины; w: как часто; r: размер жилы
const O = (n, c, spot, d, w, r, o = {}) => ({ n, c, spot, d, w, r, ...o });
export const ORES = {
  ug: O('Уголь', 0x3a3836, 0x17171a, [2, 26], .11, 1.7), cu: O('Медь', 0x8a7f74, 0xd0713a, [3, 22], .075, 1.5), fe: O('Железо', 0x8d857b, 0xc99a78, [4, 40], .09, 1.5), sl: O('Соль', 0xd9d4cc, 0xffffff, [3, 16], .027, 1.8), fo: O('Окаменелость', 0x9a8c74, 0xeadfc4, [3, 20], .027, 1.1),
  ag: O('Серебро', 0x84858a, 0xe6edf2, [12, 40], .045, 1.3), am: O('Аметист', 0x7d55b8, 0xcaa2f5, [14, 40], .027, 1.3, { glow: .35 }), au: O('Золото', 0x8c8068, 0xffc93a, [15, 40], .04, 1.25), em: O('Изумруд', 0x6f7f74, 0x28d07a, [18, 40], .02, 1, { glow: .12 }), di: O('Алмаз', 0x7c8a92, 0x8ff0ff, [24, 40], .03, 1, { glow: .18 }),
  ob: O('Обсидиан', 0x231f2b, 0x5a4b70, null, 0, 0), gm: O('Светящийся мох', 0x3e8f6a, 0x8dffc4, null, 0, 0, { glow: .5 }),
};
export const VEIN = Object.entries(ORES).filter(([, o]) => o.d).map(([k, o]) => ({ k, ...o }));
const G = 5; // жила живёт в своём кубе 5×5×5 м
// hot: [[x, y, z, R]] места у лавы: там больше золота и обсидиан
export function ore(x, y, z, land, hot = null) {
  const s = land.seed * 13 + 5, i = fl(x / G), j = fl(y / G), k = fl(z / G), u = hash(i * 31 + j, k * 17 - j, s), near = hot?.length && hot.some(h => (x - h[0]) ** 2 + (y - h[1]) ** 2 + (z - h[2]) ** 2 < h[3] * h[3]); if (near && hash(x * 3 + y, z, s + 9) < .22) return 'ob'; if (u > (near ? .7 : .5)) return null;
  const d = baseOf(land).at(x, z) - y; if (d < 2) return null; let v = near ? u * .62 : u, c = null; for (const q of VEIN) { const w = d >= q.d[0] && d <= q.d[1] ? q.w : 0; if (v < w) { c = q; break; } v -= w; } if (!c) return null;
  const h = (a, n) => a * G + 1.3 + hash(i + n, j * 7 + k, s + n) * (G - 2.6), dx = x + .5 - h(i, 1), dy = y + .5 - h(j, 2), dz = z + .5 - h(k, 3), q = dx * dx + dy * dy + dz * dz; return q < c.r * c.r * (.55 + .75 * hash(x + y * 3, z - y, s + 4)) ? c.k : null;
}
