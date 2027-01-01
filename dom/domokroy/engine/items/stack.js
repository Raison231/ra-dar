// Рюкзак: что складывается в стопку и как вещь записана в ячейке. Договор: update-2027/ryukzak.md, igra-predmety.md «Версия 5»
import { useOf } from './rules.js';
import { make, GEAR } from './index.js';
export const MAX = 64;
// Одинаковые снаряды, еда, материалы и мелочь до 64. Инструменты, оружие, приборы, музыка и крупное по одной
const PILE = new Set(['throw', 'eat', 'grow', 'target', 'text', 'none']), ONE = new Set(['bumerang', 'kopyo', 'samolet', 'korona', 'kaskasvet', 'mishen', 'kolco']), SMALL = new Set(['svecha', 'fakel', 'nochnoy', 'sharik', 'flag']);
export function maxOf(asset) { const u = useOf(asset); if (!asset) return 1; if (u && SMALL.has(u.id)) return MAX; if (u?.big || u && ONE.has(u.id)) return 1; if (u && !PILE.has(u.k)) return 1; return Math.max(...(asset.size || [0])) > 1600 && !u?.stack ? 1 : MAX; }
const canon = (k, v) => v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map(q => [q, v[q]])) : typeof v === 'number' ? Math.round(v * 1000) / 1000 : v;
export function idOf(asset) { const u = useOf(asset); if (u?.key) return u.key; const s = JSON.stringify([asset.kind, asset.data], canon); let a = 2166136261, b = 5381; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 16777619); b = Math.imul(b, 33) + c | 0; } return 't' + (a >>> 0).toString(36) + (b >>> 0).toString(36); }
const std = new Map(); // готовый предмет словаря без переделок: в ячейке хранится одно имя
async function plain(id, asset) { const g = GEAR.find(q => q.id === useOf(asset)?.id); if (!g) return null; if (!std.has(g.id)) std.set(g.id, make(g.n).then(r => r ? idOf(r.asset) : '').catch(() => '')); return await std.get(g.id) === id ? g.id : null; }
// a: ключ рецепта в мире, если он там есть; иначе рецепт едет в самой записи
export async function entry(asset, q = 1, { name, pic, a } = {}) { const id = idOf(asset), u = useOf(asset) || {}, g = await plain(id, asset), e = { k: 'thing', id, n: name || asset.name, q, max: maxOf(asset), use: u.k || 'none' }; if (pic) e.pic = pic; if (g) e.g = g; else if (u.key) e.key = u.key; else if (a && !/^[gl]:/.test(a)) e.a = a; else e.js = JSON.stringify(asset); return e; }
