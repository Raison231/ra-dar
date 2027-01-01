// Дороги мира. Договор: update-2027/dorogi.md. Без three.js.
import { Net } from './net.js';
import { KINDS, SF, GROUPS } from './kinds.js';
import { AREAS } from '../yard/catalog.js';
export { KINDS, SF, GROUPS, Net }; export { lotOf, parking, stalls, cross, ring, ringOf, toW, toL, areaOf, inside } from './make.js';
const num = (v, a, b, d = 0) => Number.isFinite(+v) && v !== null ? Math.max(a, Math.min(b, +v)) : d;
// Чужая запись площадки: только разумные числа
export function tidyLot(o) { if (!Array.isArray(o.p) || !Array.isArray(o.pts)) return null; const q = { ...o, p: [0, 1, 2].map(i => num(o.p[i], -1e5, 1e5)), r: num(o.r, -1e4, 1e4), pts: o.pts.slice(0, 60).filter(Array.isArray).map(v => [num(v[0], -400, 400), num(v[1], -400, 400)]) }; if (q.pts.length < 3) return null; if (o.s != null) q.s = num(o.s, .1, 10, 1); q.up = num(o.up, -8, 12); if (!SF[q.sf]) q.sf = 'dirt'; q.size = [0, 1].map(i => Math.max(1, ...q.pts.map(v => Math.abs(v[i]) * 2))); q.size = [q.size[0], .3, q.size[1]]; return q; }
// Подключить сеть к земле: высота с полотном и покрытие
export function attach(land) { if (land.net) return land.net; const N = land.net = new Net(), h = land.h0 = land.h.bind(land), s = land.surf.bind(land); land.h = (x, z) => h(x, z) + (N.any ? N.top(x, z) : 0); land.surf = (x, z) => N.any && N.surf(x, z) || s(x, z); return N; }
// Правки земли от всех дорог и площадок. mods: то, что уже собрано (холмы, площадки домов)
export function roadMods(objects, land, mods) {
  const L = [], K = [], P = []; for (const o of objects.values()) if (o.k === 'line' && KINDS[o.t] && o.pts?.length > 1) L.push(o); else if (o.k === 'lot') K.push(o); else if (o.k === 'house' && o.p && o.size && !o.nopad) P.push([o.p[0], o.p[2], o.r || 0, o.size[0] * (o.s || 1), o.size[2] * (o.s || 1)]); else if (o.k === 'area' && o.p && AREAS[o.t]?.flat) P.push([o.p[0], o.p[2], o.r || 0, o.w, o.l]);
  if (!L.length && !K.length && !land.net) return []; const pre = mods.filter(m => m.f && m.o <= 3); return attach(land).build(L, K, land, pre, P);
}
