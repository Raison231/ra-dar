// Лучи и столкновения: в мире тысячи посаженных деревьев, а луч камеры и шаг задевают единицы. Ответ тот же, что в ui/world/scene.js,
// перебираем только то, что рядом. Препятствия посадок и остальных вещей храним отдельно: сдвинулась машина, деревья не пересчитываем.
import { X, partsOf } from '../../engine/world/ext.js';
const B = 16, GR = new WeakMap(), NONE = new Set(['vox', 'land', 'clear', 'cell', 'area', 'line']), key = (x, z) => x * 65536 + z;
const grid = L => { let g = GR.get(L); if (g) return g; GR.set(L, g = { m: new Map(), n: L.length, b: [1e9, 1e9, -1e9, -1e9] }); L.forEach((q, i) => { const x = Math.floor(q.p[0] / B), z = Math.floor(q.p[2] / B), k = key(x, z), b = g.b; (g.m.get(k) || g.m.set(k, []).get(k)).push(i); b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z); }); return g; };
// Самая широкая вещь посадки с запасом: 12 м от середины
const PAD = 12;
export function near(L, q) { const g = grid(L), b = g.b, x0 = Math.max(b[0], Math.floor((q[0] - PAD) / B)), z0 = Math.max(b[1], Math.floor((q[1] - PAD) / B)), x1 = Math.min(b[2], Math.floor((q[2] + PAD) / B)), z1 = Math.min(b[3], Math.floor((q[3] + PAD) / B)), o = []; for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) { const l = g.m.get(key(x, z)); if (l) for (const i of l) o.push(i); } return o.sort((a, c) => a - c).map(i => L[i]); }
export class Two { constructor(a, b) { this.a = a; this.b = b; this.c = new Map(); } get(k) { const a = this.a.get(k), b = this.b.get(k); if (!a) return b; if (!b) return a; let c = this.c.get(k); if (!c) this.c.set(k, c = a.concat(b)); return c; } }
export function find(sc, wrapIndex) {
  const P = Object.getPrototypeOf(sc), own = {}, put = (k, f) => { own[k] = Object.hasOwn(sc, k) ? sc[k] : null; sc[k] = f; return f; }; let dead = 0, old = 1, solo = [], many = [], box = null, pick = 0, A = null, AK = [], T = 0;
  const flat0 = sc.flat, set0 = sc.set, cut0 = sc.cut, ray0 = sc.ray; put('set', function (...a) { old = 1; return set0.apply(this, a); }); put('cut', function (...a) { old = 1; return cut0.apply(this, a); });
  const sort = () => { old = 0; solo = []; many = []; for (const o of sc.O.values()) { const k = X.kinds[o.k]; if (k?.parts) many.push(o); else if (!k && !NONE.has(o.k)) solo.push(o); } };
  // Вещи посадки, которые двигает физика, стоят не там, где записаны: их отдаём всегда
  const moved = L => { let o = null; for (const id of sc.lv.keys()) if (id.startsWith(L[0].of + '/')) { const q = L.find(t => t.id === id); if (q) (o ||= []).push(q); } return o; };
  put('flat', function* () {
    if (box) { if (old) sort(); yield* solo; for (const o of many) { const L = partsOf(o, this.land); if (!L?.length) continue; const n = near(L, box), m = sc.lv.size ? moved(L) : null; if (m) for (const q of m) if (!n.includes(q)) n.push(q); yield* n; } return; }
    if (pick === 1) { for (const o of many) { const L = partsOf(o, this.land); if (L) yield* L; } return; } if (pick === 2) { yield* this.O.values(); return; } yield* flat0.call(this);
  });
  const ray = put('ray', function (o, d, max = 60, q) { const b = box, x = o[0] + d[0] * max, z = o[2] + d[2] * max; box = dead ? null : [Math.min(o[0], x), Math.min(o[2], z), Math.max(o[0], x), Math.max(o[2], z)]; try { return ray0.call(this, o, d, max, q); } finally { box = b; } });
  // Препятствия: посадки отдельно от остального
  const ix = sc.index, idx = put('index', function () { if (this.solid) return; if (dead) return ix.call(this); const b0 = box; box = null; /* из луча тоже собираем всё */ wrapIndex(() => { if (old) sort(); let lv = ''; for (const id of this.lv.keys()) if (id.includes('/')) lv += id; const K = many.map(o => partsOf(o, this.land)); K.push(lv); if (!A || K.length !== AK.length || K.some((q, i) => q !== AK[i])) { AK = K; pick = 1; try { ix.call(this); } finally { pick = 0; } A = this.solid; this.solid = null; T++; } pick = 2; try { ix.call(this); } finally { pick = 0; } this.solid = new Two(A, this.solid); }, this); box = b0; });
  const back = (k, f) => { if (sc[k] === f) { if (own[k]) sc[k] = own[k]; else delete sc[k]; } }; void P;
  return { get made() { return T; }, off() { dead = 1; box = null; A = null; sc.solid = null; for (const k of ['set', 'cut', 'flat']) back(k, sc[k]); back('ray', ray); back('index', idx); } };
}
