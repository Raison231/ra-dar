// Комната комплектом: стены, отделка, мебель и свет одной покупкой. Считает тот же движок, что и «Обустройство».
import { newProject } from '../catalog.js';
import { build } from '../build.js';
import { makeRooms, USE } from '../outbuild/catalog.js';
import { space, roomAt } from '../interior/space.js';
import { furnishRoom, furnishAll, finish, clear } from '../interior/layout.js';
import { styleOf, STYLES } from '../interior/styles.js';
import { ITEMS, matsOf } from '../interior/catalog.js';
import { MATS as IM } from '../interior/mats.js';
import { price, finishRows, roomName, weight } from '../interior/spec.js';
import { defOf } from '../interior/place.js';
export { STYLES, styleOf, roomName };
// Комнаты каталога: u назначение, a площадь, st стили на витрине (картинка thumbs/kits/<u>-<стиль>.webp)
export const ROOMS = [
  { u: 'sleep', n: 'Спальня', a: 18, st: ['japandi', 'lux', 'classic', 'boho'] }, { u: 'live', n: 'Гостиная', a: 28, st: ['minimal', 'georgia', 'loft', 'mid'] }, { u: 'kitchen', n: 'Кухня-столовая', a: 22, st: ['scandi', 'sea', 'lux'] },
  { u: 'bathroom', n: 'Ванная', a: 10, st: ['minimal', 'classic', 'eco'] }, { u: 'kids', n: 'Детская', a: 16, st: ['pastel', 'scandi', 'boho'] }, { u: 'work', n: 'Кабинет', a: 14, st: ['loft', 'mid'] },
  { u: 'studio', n: 'Студия, всё в одной', a: 34, st: ['japandi', 'loft'] }, { u: 'cinema', n: 'Кинозал', a: 26, st: ['lux', 'neon'] }, { u: 'sauna', n: 'Сауна', a: 9, st: ['eco'] }, { u: 'gym', n: 'Спортзал', a: 24, st: ['loft'] }, { u: 'library', n: 'Библиотека', a: 18, st: ['georgia', 'classic'] }, { u: 'stream', n: 'Студия стримера', a: 14, st: ['neon'] },
];
export const KITS = ROOMS.flatMap(r => r.st.map(s => ({ id: r.u + '-' + s, u: r.u, style: s, n: r.n, a: r.a })));
const BASE = { sofa: 'furniture', bed: 'furniture', table: 'furniture', chair: 'furniture', store: 'furniture', kitchen: 'kitchen', bath: 'bath', light: 'light', rug: 'textile', decor: 'decor', plant: 'plants', curtain: 'textile', tech: 'appliances', fire: 'heating', spa: 'sauna', play: 'play', kids: 'furniture', wall: 'furniture', out: 'garden' }, ONE = { fridge: 'appliances', oven: 'appliances', ac: 'hvac', washer: 'appliances', hot: 'pool', ice: 'pool', pool: 'pool' };
export const itemCat = it => ONE[it.t] || BASE[defOf(it)?.c] || 'furniture';
// Запрос в магазин: «Диван прямой 220 см, букле»
export const itemText = it => { const d = defOf(it), w = Math.round(it.s[0] / 10), big = ['sofa', 'bed', 'table', 'store', 'bath', 'rug'].includes(d.c); return `${it.n || d.n}${big ? ` ${w} см` : ''}`; };
const look = it => { const m = matsOf(it), k = [...(/стеллаж|шкаф|комод|тумб|полк|стол|консол|витрин/i.test(defOf(it)?.n) ? ['front', 'wood', 'top'] : []), 'cloth', 'front', 'wood', 'top', 'rug', 'shade', 'metal'].find(q => m[q] && ITEMS[it.t]?.m?.[q]); return k ? IM[m[k]]?.n || '' : ''; };
// Одна готовая комната
export function kitOf(u, style, seed = 1) {
  const R = ROOMS.find(r => r.u === u) || ROOMS[0], P = newProject('barn'), q = makeRooms({ rooms: [{ u: USE[R.u] ? R.u : 'live', area: R.a, n: R.n }] }); P.mods = q.mods; P.name = `${R.n}, ${styleOf(style).n}`; P.site = undefined; delete P.site;
  const B = build(P), S = space(B, P), LV = S.levels[0], room = LV.list.filter(r => !r.out).sort((a, b) => b.area - a.area)[0], items = furnishRoom(S, LV, room, [], { style, use: R.u, seed }); clear(S, LV, items, room);
  // Для показа комнаты крыша, терраса и фундамент лишние: продаётся обстановка, а не дом
  const top = LV.Y + 2750, view = { ...B, parts: B.parts.filter(p => !['rafter', 'cover', 'roof', 'deck', 'found', 'site'].includes(p.layer) && !(p.g?.o?.[1] > top)) };
  return { P, B, view, S, lv: 0, room, items, fin: { [room.key]: finish(room, styleOf(style), R.u) }, uses: { [room.key]: R.u }, n: R.n, u: R.u, style, seed };
}
// Обстановка всего дома: своя, если есть, иначе по стилю
export function houseKit(P, B, { style = 'japandi', own = true } = {}) { const S = space(B, P), I = own && P.interior?.items?.length ? P.interior : null, D = I ? { items: structuredClone(I.items), fin: I.fin || {}, uses: I.uses || {}, style: I.style } : { ...furnishAll(S, P, { style, seed: 1, uses: {} }), uses: {}, style }; return { P, B, S, ...D, own: !!I }; }
export const rooms = K => K.S.levels.flatMap(LV => LV.list.map(r => ({ r, lv: LV.f, LV }))).filter(q => q.r.area > 1.5);
export const inRoom = (K, r, lv) => K.items.filter(i => (i.lv || 0) === lv && roomAt(K.S.levels[lv] || K.S.levels[0], i.x, i.z) === r);
// Строки покупки. room: только эта комната, иначе весь дом
export function rowsOf(K, room, lv = 0) {
  const M = new Map(), L = room ? inRoom(K, room, lv) : K.items; for (const it of L) { const d = defOf(it); if (!d || d.c === 'form') continue; const p = price(it), k = JSON.stringify([it.t, it.s, it.m, it.o]); if (!p) continue; let q = M.get(k); if (!q) M.set(k, q = { id: 'i' + M.size + it.t, it, ids: [], n: 0, p, name: it.n || d.n, sub: [(d.at === 'wall' || d.win ? [0, 1] : [0, 2]).map(i => Math.round(it.s[i] / 10)).join('×') + ' см', d.c === 'plant' ? '' : look(it)].filter(Boolean).join(', '), cat: itemCat(it), text: itemText(it), kg: weight(it) }); q.n++; q.ids.push(it.id); }
  const F = finishRows(K.S, K.fin).filter(f => !room || f.room === room), G = new Map(); for (const f of F) { const k = f.k + f.id, q = G.get(k) || { id: 'f' + k, fin: f.k, name: `${f.n}: ${f.mat.toLowerCase()}`, a: 0, sum: 0, p: f.pr, cat: f.k === 'floor' ? /плитк|мозаик|мрамор|терраццо|микробетон/i.test(f.mat) ? 'tile' : 'floor' : /плитк|мозаик/i.test(f.mat) ? 'tile' : 'paint', text: f.mat + (f.k === 'floor' ? ' для пола' : f.k === 'wall' ? ' для стен' : ' для потолка') }; q.a += f.a; q.sum += f.sum; G.set(k, q); }
  return [...[...M.values()].map(q => ({ ...q, sum: q.p * q.n })).sort((a, b) => b.sum - a.sum), ...G.values()].map(q => q.fin ? { ...q, sub: `${Math.round(q.a * 10) / 10} м² с запасом`.replace('.', ',') } : q);
}
// Работа: сборка мебели 8 % от цены, отделка по площади. Ориентир в рублях, как вся смета
const LAY = { floor: 1100, wall: 620, ceil: 560 };
export function totals(rows, off = new Set()) { const L = rows.filter(r => !off.has(r.id)), goods = L.reduce((s, r) => s + r.sum, 0), work = L.reduce((s, r) => s + (r.fin ? r.a * LAY[r.fin] : r.sum * .08), 0), kg = L.reduce((s, r) => s + (r.kg || 0) * (r.n || 0), 0); return { goods, work, kg, all: goods + work }; }
export const MARKUP = 30; // та же наценка, что на страницах продажи
