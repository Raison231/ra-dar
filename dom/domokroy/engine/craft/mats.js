// Материалы крафта и то, что каждый материал даёт вещи. Без страницы. Договор: update-2027/kraft.md
import { toAsset } from '../assets/format.js';
import { lathe, ball, tube, ring, curve, turn, shift, part as M } from '../items/shape.js';
import { MAT } from '../world/vox.js';
import { ORES } from '../deep/ore.js';
const PI = Math.PI, B = (name, at, size, paint, mat = 'steel', r = 4) => ({ type: 'board', name, mat, paint, at, size, r });
const bar = c => () => [[-62, 0], [4, 0], [-29, 46]].map(([x, y], i) => M('Слиток ' + (i + 1), tube([[x + 29, y + 22, -85], [x + 29, y + 22, 85]], [27, 20], 4), c, 'inox'));
// Чего нет ни в земле, ни среди блоков: n название, c цвет, parts форма
export const MADE = {
  ci: { n: 'Медный слиток', c: 0xd0713a }, fi: { n: 'Железный слиток', c: 0xa9b0b4 }, si: { n: 'Стальной слиток', c: 0x6f8494 }, gi: { n: 'Серебряный слиток', c: 0xe6edf2 }, zi: { n: 'Золотой слиток', c: 0xffc93a },
  ve: { n: 'Верёвка', c: 0xc9a66b, parts: () => [0, 1, 2, 3].map(i => M('Виток', ring(74 - i % 2 * 8, 13, [0, 14 + i * 24, 0]), i % 2 ? 0xb8935a : 0xc9a66b, 'soft')) },
  me: { n: 'Механизм', c: 0xb98a3a, parts: () => [[0, 60, 0, 52, 0xc99a3e], [70, 104, 14, 34, 0x8a9398]].flatMap(([x, y, z, r, c]) => [M('Шестерня', lathe([[14, -12], [r, -12], [r, 12], [14, 12]], 'z', [x, y, z], 24), c, 'inox'), ...Array.from({ length: 10 }, (_, i) => M('Зуб', shift(turn(tube([[0, r - 4, 0], [0, r + 13, 0]], [7, 11], 4), 'z', i * 36), [x, y, z]), c, 'inox'))]) },
  po: { n: 'Порох', c: 0x3a3c40, parts: () => [M('Мешочек', lathe([[2, 0], [58, 4], [70, 50], [44, 104], [20, 120], [36, 140]], 'y'), 0xb08a58, 'soft'), M('Порох', ball(33, [0, 138, 0], [1, .5, 1]), 0x2b2d31, 'stone'), M('Завязка', ring(23, 6, [0, 120, 0]), 0x7c2230, 'soft')] },
  li: { n: 'Линза', c: 0xa9dcea, parts: () => [M('Стекло', ball(66, [0, 76, 0], [1, 1, .22]), 0xa9dcea, 'glass'), M('Оправа', ring(68, 8, [0, 76, 0], 'z'), 0xd0713a, 'inox')] },
  ba: { n: 'Батарейка', c: 0x4f9a4a, parts: () => [M('Корпус', lathe([[2, 0], [40, 0], [40, 104], [2, 104]], 'y'), 0x25292b, 'petg'), M('Верх', lathe([[2, 104], [40, 104], [40, 138], [2, 138]], 'y'), 0xd0713a, 'petg'), M('Контакт', lathe([[14, 138], [14, 150], [2, 150]], 'y'), 0xc9d0d4, 'inox')] },
  kr: { n: 'Кристалл силы', c: 0x8fd8ff, parts: () => [[0, 0, 150, 0], [34, 10, 92, 26], [-32, -6, 104, -24], [6, 34, 74, 0]].map(([x, z, h, a], i) => M('Кристалл', shift(turn(lathe([[18, 0], [25, h * .62], [1, h]], 'y', [0, 0, 0], 6), 'z', -a), [x, 0, z]), i % 2 ? 0xcaa2f5 : 0x8fd8ff, 'glass')) },
};
for (const k of ['ci', 'fi', 'si', 'gi', 'zi']) MADE[k].parts = bar(MADE[k].c);
// Добытое из земли в 3D: камень с жилой или друза кристаллов
const GEM = ['am', 'em', 'di', 'sl'], ore = (k, o) => GEM.includes(k) ? [[0, 0, 120, 0], [32, 8, 78, 28], [-30, -4, 88, -26]].map(([x, z, h, a], i) => M('Кристалл', shift(turn(lathe([[16, 0], [24, h * .5], [1, h]], 'y', [0, 0, 0], 6), 'z', -a), [x, 0, z]), o.spot, i % 2 ? 'petg' : 'glass')) : k === 'gm' ? [0, 1, 2, 3, 4].map(i => M('Мох', ball(34 - i * 3, [Math.sin(i * 2.4) * 42, 22, Math.cos(i * 2.4) * 42], [1, .7, 1], 6), i % 2 ? o.c : o.spot, 'soft')) : [M('Камень', ball(74, [0, 58, 0], [1.1, .8, .95], 4), o.c, 'stone'), ...[[56, 74, 30], [-44, 86, 32], [8, 112, 20], [6, 52, 68], [-52, 40, 48]].map((p, i) => M('Жила', ball(23 - i, p, [1, .8, 1], 3), o.spot, k === 'ug' || k === 'fo' ? 'stone' : 'inox'))];
const memo = new Map(), item = (n, parts) => toAsset('items', { items: [{ name: n, spec: { name: n, parts, use: { k: 'none' } } }], name: n });
// Вещь для картинки материала: слиток, руда, земля. null: такого не знаем
export function art(m) { if (!memo.has(m)) memo.set(m, MADE[m] ? item(MADE[m].n, MADE[m].parts()) : ORES[m] ? item(ORES[m].n, ore(m, ORES[m])) : m === 'ze' ? item('Земля', [M('Ком', ball(70, [0, 52, 0], [1.15, .75, 1], 5), 0x7a5a3c, 'soft'), M('Трава', ball(56, [4, 82, 0], [1.1, .38, 1], 5), 0x6f9440, 'soft')]) : null); return memo.get(m); }
// Рюкзаку: названия, цвета и 3D-вид
export function register(MATS) { for (const [k, o] of Object.entries(MADE)) MATS[k] = { n: o.n, c: o.c, ore: 1, made: 1 }; for (const k of [...Object.keys(MADE), ...Object.keys(ORES), 'ze']) if (MATS[k]) MATS[k].art = () => art(k); }

// Что материал даёт вещи. a прилагательное [м, ж, с, мн], c цвет, mat вид детали, k множитель силы, остальное: особые свойства
const A = (s, t = '') => t === 'о' ? [s + 'ой', s + 'ая', s + 'ое', s + 'ые'] : t === 'и' ? [s + 'ий', s + 'ая', s + 'ое', s + 'ие'] : [s + 'ый', s + 'ая', s + 'ое', s + 'ые'];
export const GIVE = {
  cu: { a: A('Медн'), c: 0xd0713a, mat: 'inox', k: 1.25 }, fe: { a: A('Железн'), c: 0xa9b0b4, mat: 'steel', k: 1.5 }, st: { a: A('Стальн', 'о'), c: 0x6f8494, mat: 'inox', k: 1.85 }, ag: { a: A('Серебрян'), c: 0xe6edf2, mat: 'inox', k: 1.3, quick: .6 }, au: { a: A('Золот', 'о'), c: 0xffc93a, mat: 'inox', k: 1.3, rainbow: 1 },
  di: { a: A('Алмазн'), c: 0x8ff0ff, mat: 'glass', k: 2.4 }, em: { a: A('Изумрудн'), c: 0x28d07a, mat: 'glass', k: 1.4, homing: 1 }, am: { a: A('Аметистов'), c: 0xa878e0, mat: 'glass', k: 1.3, float: 1 }, ob: { a: A('Обсидианов'), c: 0x352c42, mat: 'stone', k: 1.9 },
  ug: { a: A('Огненн'), c: 0x3a2a24, mat: null, k: 1, fx: 'ogon' }, sl: { a: A('Морозн'), c: 0xdff3fb, mat: null, k: 1, fx: 'sneg' }, sn: { a: A('Снежн'), c: 0xf3f7fa, mat: null, k: 1, fx: 'sneg' }, ba: { a: A('Электрическ', 'и'), c: 0x6fd2ff, mat: null, k: 1.1, fx: 'iskra', quick: .7 },
  gm: { a: ['Светящийся', 'Светящаяся', 'Светящееся', 'Светящиеся'], c: 0x8dffc4, mat: null, k: 1, glow: 1 }, kr: { a: A('Волшебн'), c: 0x8fd8ff, mat: 'glass', k: 2, glow: 1, homing: 1 }, fo: { a: ['Древний', 'Древняя', 'Древнее', 'Древние'], c: 0xeadfc4, mat: 'stone', k: 1.2, size: 1.5 },
  po: { a: A('Взрывн', 'о'), c: 0x3a3c40, mat: null, k: 1.2, boom: 1 }, me: { a: A('Механическ', 'и'), c: 0xb98a3a, mat: 'inox', k: 1.15, quick: .45 }, ve: { a: ['Возвратный', 'Возвратная', 'Возвратное', 'Возвратные'], c: 0xc9a66b, mat: 'soft', k: 1, back: 1 }, li: { a: A('Дальнобойн'), c: 0xa9dcea, mat: 'glass', k: 1.5 },
  gl: { a: A('Стеклянн'), c: 0xbfe0ea, mat: 'glass', k: 1 }, lm: { a: ['Светящийся', 'Светящаяся', 'Светящееся', 'Светящиеся'], c: 0xffd9a0, mat: null, k: 1, glow: 1 },
  ...Object.fromEntries([['br', 'Кирпичн', 'stone'], ['pl', 'Дощат', 'board'], ['lo', 'Бревенчат', 'board'], ['st0', 'Каменн', 'stone'], ['cb', 'Каменн', 'stone'], ['co', 'Бетонн', 'stone'], ['wh', 'Бел', 0], ['rf', 'Черепичн', 'stone'], ['dk', 'Чёрн', 'steel'], ['ma', 'Мраморн', 'stone'], ['gr', 'Травян', 0, 'о'], ['hd', 'Зелён', 0], ['sa', 'Песочн', 0], ['re', 'Красн', 0], ['or', 'Оранжев', 0], ['ye', 'Жёлт', 0], ['mi', 'Мятн', 0], ['bl', 'Син', 0, 'н'], ['vi', 'Сиренев', 0], ['pk', 'Розов', 0], ['bk', 'Тёмн', 0]].map(([k, s, mat, t]) => [k, { a: t === 'н' ? ['Синий', 'Синяя', 'Синее', 'Синие'] : A(s, t), c: MAT[k.slice(0, 2)].c, mat: mat || null, k: 1, paint: 1 }])),
};
// Запись рюкзака → код в GIVE и сколько её нужно
const TO = { ci: 'cu', fi: 'fe', si: 'st', gi: 'ag', zi: 'au', ve: 've', me: 'me', po: 'po', li: 'li', ba: 'ba', kr: 'kr' }, RAW = ['cu', 'fe', 'ag', 'au'];
export function giveOf(e) { if (e?.k === 'block') { const g = e.m === 'st' ? 'st0' : e.m; return GIVE[g] ? { g, q: 1 } : null; } if (e?.k !== 'mat') return null; const g = TO[e.m] || e.m; return ORES[e.m] || TO[e.m] ? GIVE[g] ? { g, q: RAW.includes(e.m) ? 3 : 1 } : null : null; }
