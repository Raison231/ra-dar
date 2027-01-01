// Трёхмерный вид материалов, которые дают только станки (картинки рюкзака, вещь в руках)
import { lathe, turn, shift, part as M } from '../items/shape.js';
import { toAsset } from '../assets/format.js';
const mem = new Map(), item = (n, parts) => toAsset('items', { items: [{ name: n, spec: { name: n, parts, use: { k: 'none' } } }], name: n }), gem = (n, c, e) => item(n, [M('Камень', lathe([[1, 0], [62, 62], [62, 70], [38, 92], [1, 92]], 'y', [0, 0, 0], 10), c, 'glass'), M('Сердце', lathe([[1, 14], [44, 62], [28, 84], [1, 84]], 'y', [0, 0, 0], 10), e, 'petg')]);
const A = { fp: () => item('Железный лист', [0, 1, 2].map(i => M('Лист', shift(turn(lathe([[1, 0], [96, 0], [96, 9], [1, 9]], 'y', [0, 0, 0], 4), 'y', 45 + i * 7), [0, i * 15, 0]), i % 2 ? 0x9aa5ae : 0xb7c1c9, 'inox'))), bd: () => gem('Бриллиант', 0xdffaff, 0x9fe4ff), eg: () => gem('Огранённый изумруд', 0x5cf29b, 0x17b860) };
export const art = k => { if (!mem.has(k)) mem.set(k, A[k]()); return mem.get(k); };
export const ARTS = Object.keys(A);
