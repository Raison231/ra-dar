// Моды сервера: какие включены. Без three.js и страницы. Договор: update-2027/mody.md
// Набор лежит в net.meta.mods: { '*': 0, bury: 1, things: 2 }. 0 выключен, 1 для всех, 2 для хозяина и помощников, '*' для тех, что не названы.
// Набора нет (все прежние миры): включено всё.
import { MODS } from './list.js';
export { MODS };
const BY = Object.fromEntries(MODS.map(m => [m.id, m]));
export const modOf = id => BY[id] || null;
const raw = (set, id) => { const v = set?.[id] ?? set?.['*'] ?? 1; return v === 0 || v === false ? 0 : v === 2 && !BY[id]?.one ? 2 : 1; };
// Действующее значение: мод без того, на чём он держится, не работает
export const valueOf = (set, id, seen = 0) => { const m = BY[id]; if (!m) return 1; let v = raw(set, id); for (const n of m.needs || []) { const w = seen > 8 ? 1 : valueOf(set, n, seen + 1); if (!w) return 0; if (w === 2 && v) v = 2; } return v; };
export const isOn = (set, id, staff = false) => { const v = valueOf(set, id); return v === 1 || v === 2 && !!staff; };
// Полный набор, где названы все моды; всё включено: null, в мире тогда ничего не хранится
export const pack = q => MODS.every(m => q[m.id] === 1) && q['*'] !== 0 ? null : q;
const full = set => Object.fromEntries([...(set?.['*'] === 0 ? [['*', 0]] : []), ...MODS.map(m => [m.id, valueOf(set, m.id)])]);
// Переключить один: включаем и то, без чего он не работает, выключаем и то, что держится на нём
export function put(set, id, v) { const q = full(set), up = i => { for (const n of BY[i]?.needs || []) if (!q[n]) { q[n] = 1; up(n); } }, down = i => { for (const m of MODS) if (m.needs?.includes(i) && q[m.id]) { q[m.id] = 0; down(m.id); } }; if (!BY[id]) return pack(q); q[id] = v; v ? up(id) : down(id); return pack(q); }
// Готовые наборы. '*': 0 значит, что и будущие моды сами не включатся
const only = L => ({ '*': 0, ...Object.fromEntries(MODS.map(m => [m.id, L.includes(m.id) ? 1 : 0])) });
export const SETS = [
  { id: 'all', n: 'Всё включено', d: 'Все моды, и новые тоже придут сами', mods: null },
  { id: 'base', n: 'Основная игра', d: 'Дома, блоки, дороги и природа, без модов', mods: only([]) },
  { id: 'build', n: 'Стройка', d: 'Всё, чтобы строить город вместе', mods: only(['roads', 'brush', 'bury', 'gen', 'biz', 'inter', 'props', 'zone', 'voice']) },
  { id: 'drive', n: 'Гонки с друзьями', d: 'Техника, трассы, физика и голос', mods: only(['tech', 'race', 'roads', 'brush', 'phys', 'voice']) },
];
const sig = set => MODS.map(m => valueOf(set, m.id)).join('') + (set?.['*'] === 0 ? '-' : '');
export const setOf = mods => SETS.find(s => sig(s.mods) === sig(mods)) || null;
export const count = mods => MODS.filter(m => valueOf(mods, m.id)).length;
export const label = mods => { const n = count(mods), t = n % 10, h = n % 100; return !n ? 'без модов' : n === MODS.length ? 'все моды' : `${n} ${t === 1 && h !== 11 ? 'мод' : t > 1 && t < 5 && (h < 10 || h > 20) ? 'мода' : 'модов'}`; };
// Что изменилось между двумя наборами, словами для всех в мире
export function diff(a, b) { const on = [], off = []; for (const m of MODS) { const x = valueOf(a, m.id), y = valueOf(b, m.id); if (!x && y) on.push(m.n); else if (x && !y) off.push(m.n); } return { on, off }; }
