// Общее для подземного мира: номер клетки, случай из зерна, высота природной земли. Без three.js и страницы. Метры.
import { baseH, hash, noise } from '../world/places.js';
export { hash, noise };
export const fl = Math.floor, hyp = Math.hypot, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a, b, t) => a + (b - a) * t;
export const KEY = (x, y, z) => ((x + 131072) * 1024 + y + 512) * 262144 + z + 131072; // единственный номер клетки, до 2^53
export const CELL = k => { const z = k % 262144; k = (k - z) / 262144; const y = k % 1024; return [(k - y) / 1024 - 131072, y - 512, z - 131072]; };
export const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], N6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
export const rng = s => () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// Природная высота в середине клетки: правки людей на неё не влияют, поэтому у всех и всегда одинакова
export class Base { constructor(land) { this.p = land.p; this.seed = land.seed; this.m = new Map(); } at(x, z) { const k = (x + 131072) * 262144 + z + 131072; let h = this.m.get(k); if (h == null) { if (this.m.size > 60000) this.m.clear(); this.m.set(k, h = baseH(this.p, this.seed, x + .5, z + .5)); } return h; } }
const BS = new WeakMap(); export const baseOf = land => { let b = BS.get(land); if (!b || b.seed !== land.seed || b.p !== land.p) BS.set(land, b = new Base(land)); return b; };
