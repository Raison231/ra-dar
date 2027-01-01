// Объекты мира: рецепт ↔ запись в net.objects. Дома строит engine/build.js, вещи engine/assets. Без three.js.
import { build } from '../build.js';
import { newProject, PRESETS } from '../catalog.js';
import { solid } from '../geom.js';
import { makeBuilding, OUT, CATS as OCATS } from '../outbuild/catalog.js';
import { PRESETS as CARS } from '../cars/catalog.js';
import { KINDS, specOf } from '../../ui/predmet/kinds.js';
import { toAsset, template } from '../assets/format.js';
import { seats as rideSeats } from '../ride/ride.js';
import { clean, where } from '../assets/things.js';
import { norm } from '../yard/yard.js';
import { ITEMS, LINES, AREAS } from '../yard/catalog.js';
import { SIZES } from './sizes.js';
import { X } from './ext.js';
import { landMod, padMod, zoneMod, roadMod, clearMod } from './land.js';
import { cl } from './places.js';
export { SIZES };
const S = .001, D = Math.PI / 180, r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000, spec = id => { const k = KINDS.find(q => q.id === id); return k && specOf(k); };
export const isHouse = P => !!P && Array.isArray(P.mods);
export const dist2 = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
// Дом из шаблона: 'tpl:house:barn', 'tpl:build:b34'. В мире земля ровная, поэтому склон и место из проекта не берём
let under = null; export const setUnder = m => { under = m; };
export function houseTpl(src) { const [, k, id] = src.split(':'); if (X.src[k]) return X.src[k].recipe(id); if (k === 'under') { const P = under?.underTpl(id); if (!P) throw Error('Такого сооружения нет'); return P; } if (k === 'house') { if (!PRESETS.some(p => p.id === id)) throw Error('Такого дома нет'); return newProject(id); } const b = makeBuilding(id); if (!b) throw Error('Такой постройки нет'); return { ...newProject('barn'), name: b.n, preset: undefined, site: undefined, mods: b.mods }; }
const level = P => { const q = { ...P, mods: P.mods }; q.site = { ...(P.site || {}), loc: 'flat', slope: 0, dir: 0 }; return q; };
const mem = new Map(); // последние сборки
export function built(key, P) { // { P, B, box:[мм], c:[cx,cz], size:[м] }
  if (key && mem.has(key)) { const v = mem.get(key); mem.delete(key); mem.set(key, v); return v; } const q = level(structuredClone(P)), B = build(q), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const p of B.parts) { if (p.inside || p.sh) continue; for (const v of solid(p.g).verts) for (let i = 0; i < 3; i++) { if (v[i] < lo[i]) lo[i] = v[i]; if (v[i] > hi[i]) hi[i] = v[i]; } } if (lo[0] > hi[0]) throw Error('Дом пустой');
  const v = { P: q, B, box: [...lo, ...hi], c: [(lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2], size: [r2((hi[0] - lo[0]) * S), r2(hi[1] * S), r2((hi[2] - lo[2]) * S)] }; if (key) { mem.set(key, v); if (mem.size > 24) mem.delete(mem.keys().next().value); } return v;
}
export const keyOf = o => o.a || o.src || '';
// Рецепт объекта: { house: P } или { asset }
export async function recipeOf(o, net) { if (o.a) { const r = await net.getAsset(o.a); if (!r) throw Error('Рецепт не найден'); return isHouse(r) ? { house: r } : { asset: r }; } const k = String(o.src || '').split(':'); if (k[0] !== 'tpl') throw Error('Нет рецепта'); if (X.src[k[1]]) { const r = await X.src[k[1]].recipe(k.slice(2).join(':'), o); return isHouse(r) ? { house: r } : { asset: r }; } return ['house', 'build', 'under'].includes(k[1]) ? { house: houseTpl(o.src) } : { asset: template(k[1], k.slice(2).join(':'), spec) }; }
const xs = (src, f) => { const k = String(src).split(':'); return X.src[k[1]]?.[f]?.(k.slice(2).join(':')); };
export const sizeOfSrc = src => xs(src, 'size') || (/^tpl:under:/.test(src) && under?.UTPL.find(u => u.src === src || 'tpl:under:' + u.id === src)?.size) || SIZES[src]?.slice(0, 3) || [2, 1, 2];
export const nameOfSrc = src => { const [, k, id] = String(src).split(':'); return xs(src, 'name') || (k === 'under' ? under?.UTPL.find(u => u.id === id)?.n : k === 'house' ? PRESETS.find(p => p.id === id)?.n : k === 'build' ? OUT.find(p => p.id === id)?.n : k === 'cars' ? CARS.find(p => p.id === id)?.n : KINDS.find(p => p.id === id)?.name) || 'Предмет'; };
const KN = { cars: 'car', items: 'item', mesh: 'mesh', house: 'house', build: 'house', under: 'house' };
// Сколько человек едет: без этого поля сесть в общую машину нельзя
export const seatsOf = a => { try { return Math.min(12, rideSeats(a).length) || 1; } catch { return 1; } };
const seatsSrc = src => { const [, k, id] = src.split(':'); if (k !== 'cars') return 0; try { return seatsOf(template('cars', id)); } catch { return 1; } }, SEAT = new Map();
// Машины, поставленные раньше, получают честное число мест
export const freshSeats = src => { if (!String(src).startsWith('tpl:cars:')) return 0; if (!SEAT.has(src)) SEAT.set(src, seatsSrc(src)); return SEAT.get(src); };
export const fromSrc = (src, { p = [0, 0, 0], r = 0, ...x } = {}) => { const k = KN[src.split(':')[1]] || X.src[src.split(':')[1]]?.k; if (k === 'car' && !SEAT.has(src)) SEAT.set(src, seatsSrc(src)); return { k, src, n: nameOfSrc(src), size: sizeOfSrc(src), ...(k === 'car' ? { seats: SEAT.get(src) } : {}), p, r, ...x }; };
// Большое P без служебного: картинки, ролики и страница продажи в мир не едут
export const slim = P => { const q = structuredClone(P); for (const k of ['films', 'sales', 'map', 'pic', 'thumb', 'ledger', 'things', 'yard', 'variants', '_out']) delete q[k]; return q; };
// Рецепт → объект. Дом с участка приносит с собой машины, вещи, деревья и дорожки: rest, их кладут вместе с домом
export async function asObject(net, x, { src = null, p = [0, 0, 0], r = 0, n } = {}) {
  if (typeof x === 'string') return fromSrc(x, { p, r }); if (isHouse(x)) { const q = slim(x), b = built('', q); return { k: 'house', a: await net.asset(q), ...(src ? { from: src } : {}), n: n || x.name || 'Дом', size: b.size, p, r }; }
  const a = x.v && x.kind && x.size ? x : toAsset(x.kind, x.data || x, { name: n }); return { k: KN[a.kind], a: await net.asset(a), ...(src || a.src ? { from: src || a.src } : {}), n: n || a.name, size: a.size.map(v => r2(v * S)), ...(a.kind === 'cars' ? { seats: seatsOf(a) } : {}), p, r };
}
export async function around(net, P, o) { // что стоит вокруг дома в проекте: объекты мира с полем g = id дома
  const q = structuredClone(P); clean(q); const b = built('', slim(q)), out = [], c = Math.cos(o.r), s = Math.sin(o.r), at = (x, z, y = 0) => { const a = (x - b.c[0]) * S, d = (z - b.c[1]) * S; return [r2(o.p[0] + a * c + d * s), r2(o.p[1] + y), r2(o.p[2] - a * s + d * c)]; }, turn = d => r3(o.r + (d || 0) * D);
  for (const t of q.things?.list || []) { const a = q.things.assets?.[t.a]; if (!a || t.off || out.length > 120) continue; const w = where(t, b.B), e = await asObject(net, a, {}); out.push({ ...e, p: at(w.x, w.z, w.y * S), r: turn(w.rot), ...(w.k !== 1 ? { s: w.k } : {}), ...(t.mod || w.y > 60 ? { pin: 1 } : {}) }); }
  if (q.yard) { const y = norm(q.yard); for (const i of y.items.slice(0, 400)) out.push({ k: 'prop', t: i.k, p: at(i.x, i.z), r: turn(i.r), s: i.s, ...(i.c != null ? { c: i.c } : {}) }); for (const l of y.paths.slice(0, 80)) out.push({ k: 'line', t: l.k, w: r2(l.w * S), pts: l.pts.slice(0, 60).map(([x, z]) => { const v = at(x, z); return [v[0], v[2]]; }), p: at(...l.pts[0]), r: 0, ...(l.lamps ? { lamps: l.lamps, gap: l.gap * S } : {}), ...(l.h ? { h: l.h * S } : {}) }); for (const a of y.areas.slice(0, 40)) out.push({ k: 'area', t: a.k, p: at(a.x, a.z), r: turn(a.r), w: r2(a.w * S), l: r2(a.l * S), sh: a.sh }); }
  return out;
}
// Дороги мира поверх дорожек участка
export const ROADS = { road: { n: 'Дорога', w: 6, surf: 'asphalt', line: 1 }, street: { n: 'Улица с тротуаром', w: 7, surf: 'asphalt', line: 1, walk: 1.8 }, dirt: { n: 'Грунтовка', w: 4, surf: 'dirt' }, track: { n: 'Гоночная трасса', w: 9, surf: 'asphalt', curb: 1 } };
const PS = { gravel: 'gravel', slab: 'rock', paver: 'concrete', big: 'concrete', deck: 'concrete', drive: 'concrete', sandp: 'sand', bark: 'dirt' }, AS = { patio: 'concrete', pstone: 'rock', pave2: 'concrete', grav2: 'gravel', beach: 'sand', park: 'asphalt', rink: 'ice', court: 'concrete' };
// Правки земли от всех объектов
export function modsOf(objects, land) {
  const o = [], late = []; for (const q of objects.values()) { if (X.kinds[q.k]) { const m = X.kinds[q.k].mods?.(q, land); if (m) o.push(...[m].flat()); } else if (q.k === 'land' && q.p) o.push(landMod(q)); else if (q.k === 'clear' && q.p) o.push(clearMod(q)); else if (q.k === 'house' && q.p && q.size) { if (q.nopad) continue; const s = q.s || 1; o.push(padMod(q, q.size[0] * s, q.size[2] * s)); } else if (q.k === 'area' && q.p) { const d = AREAS[q.t]; if (d) o.push(d.flat ? padMod(q, q.w, q.l, { m: 1, fade: 3, surf: AS[q.t] }) : zoneMod(q, q.w, q.l, AS[q.t])); } else if (q.k === 'line' && q.pts?.length > 1) late.push(q); else if ((q.k === 'car' || q.k === 'item' || q.k === 'mesh' || q.k === 'prop' || q.k === 'gate') && q.p) { const w = q.size ? [q.size[0], q.size[2]] : q.k === 'gate' ? [q.w || 4, 1] : (ITEMS[q.t]?.w || [600, 600]).map(v => Math.min(v, 1800) * S); o.push({ ...zoneMod(q, w[0], w[1]), f: null, surf: undefined }); } else if (q.k === 'vox') { const [i, j, k] = q.id.slice(2).split(',').map(Number); void j; o.push({ ...zoneMod({ id: q.id, p: [i * 8 + 4, 0, k * 8 + 4], r: 0 }, 8, 8), surf: undefined, key: q.id }); } }
  // дороги считаются от земли с холмами, но без площадок
  const was = land.M; if (late.length) { const q = new land.constructor({ place: land.p.id, seed: land.seed }); q.set(o.filter(m => m.o === 1)); if (X.roads?.mods) o.push(...X.roads.mods(late.filter(l => ROADS[l.t]), q)); for (const l of late) { if (X.roads?.mods && ROADS[l.t]) continue; const R = ROADS[l.t], d = LINES[l.t]; o.push(roadMod(l, q, { w: (l.w || R?.w || (d?.w || 1200) * S) + (R?.walk ? R.walk * 2 : 0), flat: R ? 1 : 0, surf: R?.surf || PS[l.t] })); } } for (const f of X.mods) try { o.push(...f(objects, land, o)); } catch (e) { console.error(e); } void was; return o;
}
// Чужая запись: приводим числа к разумным, непонятное не рисуем
const num = (v, d, a = -1e5, b = 1e5) => Number.isFinite(+v) && v !== null && v !== '' ? cl(+v, a, b) : d;
export function tidy(o) { if (!o || typeof o !== 'object' || typeof o.id !== 'string') return null; if (o.k === 'vox') return /^v:-?\d+,-?\d+,-?\d+$/.test(o.id) ? o : null; if (o.k === 'cell') return /^c:-?\d+,-?\d+$/.test(o.id) ? o : null; if (o.k === 'area' && o.t === 'pondl' && X.pond && Array.isArray(o.p)) o = X.pond(o); if (X.kinds[o.k]) return X.kinds[o.k].tidy ? X.kinds[o.k].tidy({ ...o }) : { ...o }; const q = { ...o }; if (o.p != null || !['line'].includes(o.k)) { if (!Array.isArray(o.p)) return null; q.p = [num(o.p[0], 0), num(o.p[1], 0, -500, 3000), num(o.p[2], 0)]; } q.r = num(o.r, 0, -1e4, 1e4); if (o.s != null) q.s = num(o.s, 1, .05, 20); if (o.size) q.size = [0, 1, 2].map(i => num(o.size?.[i], 1, .02, 200)); else if (o.src) q.size = sizeOfSrc(o.src); if (['house', 'car', 'item', 'mesh'].includes(o.k) && !q.size) q.size = [1, 1, 1]; if (o.q && !(Array.isArray(o.q) && o.q.length === 4 && o.q.every(Number.isFinite))) delete q.q; if (o.k === 'line') { q.pts = (Array.isArray(o.pts) ? o.pts : []).slice(0, 120).filter(Array.isArray).map(v => [num(v[0], 0), num(v[1], 0)]); if (q.pts.length < 2) return null; if (o.w != null) q.w = num(o.w, 2, .1, 30); } if (o.k === 'area') { if (!AREAS[o.t]) return null; q.w = num(o.w, AREAS[o.t].s[0] * S, .8, 60); q.l = num(o.l, AREAS[o.t].s[1] * S, .8, 60); } if (o.k === 'prop' && !ITEMS[o.t]) return null; return q; }
// Каталог: что можно поставить
export const GATES = { swing: ['Распашные ворота', 4, 1.9], slide: ['Откатные ворота', 4.4, 1.9], wicket: ['Калитка', 1.1, 1.8] };
const BT = OCATS.filter(c => c[0] !== 'biz');
export function catalog() { return { house: PRESETS.filter(p => SIZES['tpl:house:' + p.id]).map(p => ({ src: 'tpl:house:' + p.id, n: p.n, d: p.d || p.why || '', pic: `thumbs/${p.id}.webp` })), biz: OUT.filter(p => p.cat === 'biz' && SIZES['tpl:build:' + p.id]).map(p => ({ src: 'tpl:build:' + p.id, n: p.n, d: p.d, pic: `thumbs/outbuild/${p.id}.webp` })), build: OUT.filter(p => p.cat !== 'biz' && SIZES['tpl:build:' + p.id]).map(p => ({ src: 'tpl:build:' + p.id, n: p.n, d: p.d, cat: p.cat, pic: `thumbs/outbuild/${p.id}.webp` })), bcats: BT, car: CARS.map(p => ({ src: 'tpl:cars:' + p.id, n: p.n, d: p.why || '', pic: `thumbs/cars/p-${p.id}.webp` })), item: KINDS.map(k => ({ src: 'tpl:items:' + k.id, n: k.name, d: k.why || '', pic: `ui/predmet/img/${k.id}.webp` })) }; }
