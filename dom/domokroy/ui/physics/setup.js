// Физика до открытия мира: форма и вес каждой вещи. Рецепт читаем один раз, дальше ответ из памяти.
import { shapeOf, propShape } from '../../engine/physics/shape.js';
import { recipeOf, keyOf } from '../../engine/world/objects.js';
const M = new Map(), Q = []; let net = null, busy = false, tell = null;
export const MOVE = new Set(['item', 'car', 'mesh', 'prop']);
export const bind = (n, f) => { net = n; tell = f; if (n) pump(); else { Q.length = 0; for (const [k, v] of M) if (!v) M.delete(k); } };
async function pump() { if (busy) return; busy = true; while (Q.length && net) { const o = Q.shift(), k = keyOf(o); if (M.get(k)) continue; try { const { asset } = await recipeOf(o, net); M.set(k, asset ? shapeOf(asset) : 0); tell?.(k); } catch { M.set(k, 0); setTimeout(() => { if (M.get(k) === 0) M.delete(k); }, 30000); } await new Promise(r => setTimeout(r)); } busy = false; }
// null: ещё не знаем, 0: формы нет
export function shape(o) { if (o.k === 'prop') return propShape(o.t) || 0; const k = keyOf(o); if (!k) return 0; if (!M.has(k)) { M.set(k, null); Q.push(o); if (net) pump(); } return M.get(k); }
// Кг, если вещь можно сдвинуть. Огромное, настенное и закреплённое стоит на месте
export function mass(o) { if (!o || !MOVE.has(o.k) || o.fix) return 0; const s = shape(o); if (!s || s.wall) return 0; const k = o.s || 1, d = Math.max(...s.size) * k, m = Math.max(.05, s.kg * k ** 3); return m > 4000 || d > (o.k === 'car' ? 14 : 7) ? 0 : m; }
export function setup(X) { X.shape = o => { const s = MOVE.has(o.k) && shape(o); return s ? s.boxes : null; }; X.mass = mass; }
