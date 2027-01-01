// Блоки на экране: рисунок материалов без файлов, сетка на каждый кусок 8×8×8.
import * as T from '../../lib/three.module.min.js';
import { MAT, meshOf } from '../../engine/world/vox.js';
import { hash } from '../../engine/world/places.js';
const N = 128, tx = {}, mt = {};
// Рисунок: светлота 0…1 в точке; цвет берётся из MAT
const br = (x, y, bw, bh, j, s) => { const r = Math.floor(y / bh), u = x + (r % 2) * bw / 2, c = Math.floor(u / bw) % Math.round(N / bw), fx = (u % bw + bw) % bw, fy = y % bh; return fx < j || fy < j ? -1 : hash(c, r, s); };
const PT = {
  br: (x, y) => { const v = br(x, y, 32, 16, 2, 1); return v < 0 ? [1.25, 0xcfc4b4] : .8 + v * .34; }, rf: (x, y) => { const r = Math.floor(y / 16), v = hash(Math.floor((x + (r % 2) * 8) / 16) % 8, r, 2); return .7 + v * .25 + (y % 16) / 40 - (((x + (r % 2) * 8) % 16) < 1.5 ? .25 : 0); },
  pl: (x, y) => { const r = Math.floor(y / 21.4); return (y % 21.4 < 1.5 ? .5 : .88 + hash(r, 3) * .2) + Math.sin(y * 1.3 + Math.sin(x * .05 + r * 9) * 3 + r * 40) * .045; }, lo: (x, y) => { const f = (y % 32) / 32; return .52 + Math.sin(f * Math.PI) * .58 + Math.sin(x * .21 + y) * .03; },
  st: (x, y) => { const v = br(x, y, 64, 32, 2, 4); return v < 0 ? .62 : .86 + v * .24; }, cb: (x, y) => { const v = br(x, y, 21.34, 21.34, 3, 5); return v < 0 ? .5 : .75 + v * .4; }, co: (x, y) => (x < 1 || y < 1 ? .82 : 1) - (Math.hypot(x - 24, y - 24) < 3 || Math.hypot(x - 104, y - 104) < 3 ? .22 : 0), ma: (x, y) => 1 - Math.max(0, .16 - Math.abs(Math.sin(x * .049 + y * .098 + Math.sin(y * .049) * 2))) * 1.5,
  gr: (x, y) => .72 + hash(x >> 1, y >> 1, 6) * .5, hd: (x, y) => .55 + hash(x >> 2, y >> 2, 7) * .7, sa: (x, y) => .93 + hash(x >> 1, y >> 1, 8) * .1, dk: (x, y) => x % 32 < 2 ? 1.5 : 1, gl: (x, y) => x < 3 || y < 3 || x > 124 || y > 124 ? .7 : 1,
};
const draw = k => { const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), d = g.createImageData(N, N), f = PT[k] || (() => 1), q = new T.Color(MAT[k].c).getHex(T.SRGBColorSpace), A = [q >> 16, q >> 8 & 255, q & 255]; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let v = f(x, N - 1 - y), B = A; if (Array.isArray(v)) { B = [v[1] >> 16, v[1] >> 8 & 255, v[1] & 255]; v = .9; } v *= .965 + hash(x, y, 11) * .07; const i = (y * N + x) * 4; for (let e = 0; e < 3; e++) d.data[i + e] = Math.min(255, B[e] * v); d.data[i + 3] = 255; } g.putImageData(d, 0, 0); return c; };
const tex = k => tx[k] ||= (() => { const t = new T.CanvasTexture(draw(k)); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; })();
const mat = k => mt[k] ||= new T.MeshStandardMaterial({ map: tex(k), roughness: { gl: .06, ma: .25, dk: .4 }[k] ?? .9, metalness: k === 'dk' ? .5 : 0, side: T.DoubleSide, shadowSide: T.DoubleSide, ...(k === 'gl' ? { transparent: true, opacity: .38, depthWrite: false, envMapIntensity: 1.6 } : {}), ...(k === 'lm' ? { emissive: 0xffc46a, emissiveIntensity: .5 } : {}) });
export const blockPic = k => (tx['p' + k] ||= draw(k).toDataURL());
export const nightBlocks = n => { mat('lm').emissiveIntensity = .5 + n * 2; };
export class VoxView {
  constructor(scene, V) { this.s = scene; this.V = V; this.M = new Map(); this.g = new T.Group(); scene.add(this.g); this.q = new Set(); this.lamps = []; }
  dirty(id) { this.q.add(id); const [i, j, k] = id.slice(2).split(',').map(Number); for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const n = `v:${i + a},${j + b},${k + c}`; if (this.V.C.has(n)) this.q.add(n); } }
  flush() { if (!this.q.size) return 0; for (const id of this.q) this.make(id); this.q.clear(); return 1; }
  make(id) { const old = this.M.get(id); if (old) { for (const m of old.children) m.geometry.dispose(); this.g.remove(old); this.M.delete(id); } const G = meshOf(this.V, id), g = new T.Group(); for (const [k, q] of Object.entries(G)) { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(q.u, 2)); b.computeBoundingSphere(); const m = new T.Mesh(b, mat(k)); m.castShadow = k !== 'gl'; m.receiveShadow = true; g.add(m); } if (g.children.length) { this.g.add(g); this.M.set(id, g); } }
  one(c) { const V = new this.V.constructor(); V.set({ id: 'v:0,0,0', 0: c }); const g = new T.Group(); for (const [k, q] of Object.entries(meshOf(V, 'v:0,0,0'))) { const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(q.p, 3)); b.setAttribute('normal', new T.Float32BufferAttribute(q.n, 3)); b.setAttribute('uv', new T.Float32BufferAttribute(q.u, 2)); g.add(new T.Mesh(b, mat(k))); } return g; }
  dispose() { for (const g of this.M.values()) for (const m of g.children) m.geometry.dispose(); this.s.remove(this.g); }
}
