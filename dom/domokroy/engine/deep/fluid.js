// Вода и лава в выкопанном: сообщающиеся сосуды. Результат зависит только от раскопа и источников, поэтому у всех одинаков и по сети не ходит.
// src: [{ id, k: 'water' | 'lava', c: [x, y, z] клетка, через которую течёт, lv: уровень источника }]
// E: { open(x, y, z) клетка вынута и пуста, h(x, z) высота земли, sea: уровень моря, ниже него наружу не выливается } → [{ id, k, top, cells: [[x, y, z, шаг]], out: [x, y, z] | null, way: [[x, y, z]] }]
import { KEY, N6, N4, fl } from './util.js';
export const CAP = 9000;
function pour(s, E, lim) { // клетки ниже уровня, куда можно попасть, не поднимаясь выше lim
  const seen = new Map(), Q = [], go = (x, y, z, n, from) => { const k = KEY(x, y, z); if (seen.has(k) || seen.size >= CAP || y >= lim || !E.open(x, y, z)) return; const q = [x, y, z, n, from]; seen.set(k, q); Q.push(q); }; go(...s.c, 0, null); let out = null;
  for (let i = 0; i < Q.length; i++) { const q = Q[i], [x, y, z, n] = q; for (const [a, b, c] of N6) go(x + a, y + b, z + c, n + 1, q); // край раскопа, за которым воздух: оттуда выльется
    if ((!out || y < out[1]) && !(E.sea != null && y + .3 < E.sea)) for (const [a, c] of N4) { const X = x + a, Z = z + c; if (E.h(X + .5, Z + .5) < y + .12 && !E.solid?.(X, y, Z)) { out = [x, y, z, a, c, q]; break; } } }
  return { seen, out };
}
export function flood(src, E) {
  const R = []; for (const s of src) { if (!E.open(...s.c)) continue; let r = pour(s, E, s.lv), top = s.lv, way = [], out = r.out; if (out) { const o = out; for (let q = o[5]; q; q = q[4]) way.push([q[0], q[1], q[2]]); top = Math.min(s.lv, o[1] + .35); const low = [...r.seen.values()].filter(q => q[1] < top); out = [o[0] + .5 + o[3] * .55, o[1] + .3, o[2] + .5 + o[4] * .55, o[3], o[4]]; way = way.filter(q => q[1] + .3 >= top); r = { seen: new Map(low.map(q => [KEY(q[0], q[1], q[2]), q])) }; } R.push({ id: s.id, k: s.k, lv: s.lv, top, out, way, cells: [...r.seen.values()], c: s.c }); }
  return R;
}
// Куда потечёт по склону: точки до ближайшей низины, не дальше n метров
export function stream(h, p, d, n = 60) { const P = [[p[0], p[1], p[2]]]; let [x, , z] = p, [u, v] = d; for (let i = 0; i < n; i++) { const e = 1, gx = h(x - e, z) - h(x + e, z), gz = h(x, z - e) - h(x, z + e), l = Math.hypot(gx, gz); if (l > .03) { u = u * .45 + gx / l * .55; v = v * .45 + gz / l * .55; } const q = Math.hypot(u, v) || 1; u /= q; v /= q; const X = x + u, Z = z + v, Y = h(X, Z), last = P.at(-1)[1]; if (Y > last + .25 || l < .03 && i > 3) break; x = X; z = Z; P.push([x, Math.min(Y, last), z]); } return P; }
void fl;
