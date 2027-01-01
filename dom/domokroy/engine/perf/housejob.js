// Сборка дома для мира: сетки, комнаты, мебель, проходимость. Одинаково работает в фоне (worker) и на странице.
// В фоне построенное переводим в данные без функций: strip, на странице функции возвращает revive.
import * as T from '../../lib/three.module.min.js';
import { mesh as tri } from '../geom.js';
import { MATS } from '../catalog.js';
import { built } from '../world/objects.js';
import { space } from '../interior/space.js';
import { furnishAll } from '../interior/layout.js';
import { Nav, isDoor, isLeaf, gatesOf } from '../walk/nav.js';
import { blocksOf } from '../walk/blocks.js';
import { terrain } from '../terrain.js';
const S = .001, BODY = { h: 1450, r: 170 }, CELL = 100;
const FL = new Set(['water', 'water2', 'water3', 'sand', 'gravel', 'grass2', 'field', 'ash']);
// Детали → массивы точек по видам материала; far: только крупное. tints: краски отделки из ui/view3d.js
export function arrays(parts, c, far, tints) {
  const G = {}, col = new T.Color(); for (const p of parts) {
    if (p.inside || p.sh && p.sh.t === 'flame' || p.layer === 'insul' || p.layer === 'memb' || p.mat === 'turf') continue; if (far && (p.layer === 'inner' || p.layer === 'finish' || p.layer === 'frame' || p.layer === 'floor' || p.layer === 'found' && p.kind === 'bar')) continue;
    const m = p.mat, k = m === 'glassr' || m === 'polyc' ? 'rl' : m === 'glass' ? 'gl' : m.startsWith('water') ? 'wt' : m.startsWith('flame') || m === 'lamp' || m === 'ulamp' ? 'fl' : ['metal', 'steel', 'hub', 'pile', 'stove'].includes(m) ? 'me' : 'x'; let t;
    if (p.sh) { const r = Array.isArray(p.sh.r) ? p.sh.r : [p.sh.r, p.sh.r, p.sh.r], b = (p.sh.t === 'cone' ? new T.ConeGeometry(1, p.sh.h, 8).translate(0, p.sh.h / 2, 0).scale(r[0], 1, r[2]).toNonIndexed() : new T.IcosahedronGeometry(1, 1).scale(...r)); b.computeVertexNormals(); t = { pos: Array.from(b.attributes.position.array, (v, i) => v + p.g.o[i % 3]), nor: b.attributes.normal.array }; } else t = tri(p.g);
    col.set(tints[p.tint] ?? MATS[m]?.col ?? 0xbbbbbb); if (MATS[m]?.timber && !FL.has(m)) col.offsetHSL(0, 0, ((p.i * 7919) % 97 / 97 - .5) * .08);
    const q = G[k] ||= { L: [], n: 0 }; q.L.push([t, col.r, col.g, col.b]); q.n += t.pos.length;
  }
  const o = {}; for (const k in G) { const { L, n } = G[k], P = new Float32Array(n), N = new Float32Array(n), C = new Float32Array(n); let i = 0; for (const [t, r, g, b] of L) for (let j = 0; j < t.pos.length; j += 3, i += 3) { P[i] = (t.pos[j] - c[0]) * S; P[i + 1] = t.pos[j + 1] * S; P[i + 2] = (t.pos[j + 2] - c[1]) * S; N[i] = t.nor[j]; N[i + 1] = t.nor[j + 1]; N[i + 2] = t.nor[j + 2]; C[i] = r; C[i + 1] = g; C[i + 2] = b; } o[k] = { p: P, n: N, c: C }; } return o;
}
export function shellOf(sk, house, tints) { const b = built(sk, house), ops = new Set(b.B.parts.filter(isDoor).map(p => p.op).filter(Boolean)), parts = b.B.parts.filter(p => !isLeaf(p, ops)); const near = arrays(parts, b.c, 0, tints), far = b.B.parts.length > 900 ? arrays(parts, b.c, 1, tints) : null; return { b, near, far, ops }; }
export const solids = B => B.parts.filter(p => !p.inside).map(p => Array.isArray(p.sh?.r) ? { ...p, sh: { ...p.sh, r: Math.max(p.sh.r[0], p.sh.r[2]) } } : p);
export function navOf(b, L) { const so = solids(b.B), nav = new Nav(so, { doors: gatesOf(b.S), blocks: blocksOf({ mods: b.P.mods }, b.B, b.S, L), ground: () => 0 }); nav.climbs(so, b.S, BODY); return nav; }
export const example = b => { try { return furnishAll(b.S, b.P, { style: 'japandi', seed: 1 }); } catch { return { items: [], fin: null }; } };
// ---------- перевод в данные и обратно ----------
export function strip(o, M = new Map()) { if (typeof o === 'function') return undefined; if (!o || typeof o !== 'object' || ArrayBuffer.isView(o)) return o; const w = M.get(o); if (w) return w; if (o instanceof Map) { const r = new Map(); M.set(o, r); for (const [k, v] of o) r.set(k, strip(v, M)); return r; } if (o instanceof Set) return o; if (Array.isArray(o)) { const r = new Array(o.length); M.set(o, r); for (let i = 0; i < o.length; i++) r[i] = strip(o[i], M); return r; } const r = {}; M.set(o, r); for (const k of Object.keys(o)) { const v = strip(o[k], M); if (v !== undefined) r[k] = v; } return r; }
export function reviveShell(b) { const ms = b.P.mods, T0 = b.B.T; const t = terrain(b.P.site, Math.max(30000, ...ms.map(m => Math.max(Math.abs(m.x || 0), Math.abs(m.z || 0)) + 14000))); b.B.T = Object.assign(T0 || {}, t); return b; }
export function reviveSpace(S, T) { S.T = T; for (const L of S.levels) { const { bx, nx, nz, segs } = L, H = new Map(), HC = 500, hi = v => Math.floor(v / HC), hk = (i, j) => (i + 5e4) * 1e5 + j + 5e4; segs.forEach((s, k) => { const x1 = hi(Math.max(s[0], s[2])), z0 = hi(Math.min(s[1], s[3])), z1 = hi(Math.max(s[1], s[3])); for (let i = hi(Math.min(s[0], s[2])); i <= x1; i++) for (let j = z0; j <= z1; j++) { const q = hk(i, j); let l = H.get(q); if (!l) H.set(q, l = []); l.push(k); } });
  const mark = new Uint32Array(segs.length); let turn = 0; L.near = (a, b, c, d) => { const o = [], x1 = hi(c), z1 = hi(d); turn++; for (let i = hi(a); i <= x1; i++) for (let j = hi(b); j <= z1; j++) { const l = H.get(hk(i, j)); if (l) for (const k of l) if (mark[k] !== turn) { mark[k] = turn; o.push(k); } } return o; };
  L.cell = (x, z) => { const i = Math.floor((x - bx[0]) / CELL), j = Math.floor((z - bx[1]) / CELL); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; }; L.cx = i => bx[0] + (i % nx + .5) * CELL; L.cz = i => bx[1] + (Math.floor(i / nx) + .5) * CELL; } return S; }
export function reviveNav(n) { const v = Object.assign(Object.create(Nav.prototype), n); v.ground = () => 0; v.lid = null; return v; }
// ---------- задача ----------
// { k: 'shell', sk, house, tints } → { b, near, far, ops } · { k: 'inside', sk, house, items? } → { S, F?, nav? }
const B = new Map(), keep = (sk, v) => { B.set(sk, v); if (B.size > 6) B.delete(B.keys().next().value); return v; };
export function job(m) {
  if (m.k === 'shell') { const r = shellOf(m.sk, m.house, m.tints); keep(m.sk, r.b); return { b: strip(r.b), near: r.near, far: r.far, ops: r.ops }; }
  const b = B.get(m.sk) || keep(m.sk, built(m.sk, m.house)); b.S ||= space(b.B, b.P); const F = m.items ? null : example(b), pit = b.B.parts.some(p => p.pit); let nav = null; if (!pit) { const n = navOf(b, m.items || F.items); n.ground = n.lid = null; nav = { ...n }; } return { S: m.needS ? strip({ ...b.S, T: null }) : null, F, nav };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { const buf = (o, s = new Set()) => { for (const g of [o.near, o.far]) for (const k in g || {}) for (const a in g[k]) s.add(g[k][a].buffer); for (const a of ['lo', 'hi', 'at', 'wet']) if (o.nav?.[a]?.buffer) s.add(o.nav[a].buffer); return [...s]; }; self.onmessage = e => { const { n, m } = e.data; try { const r = job(m); self.postMessage({ n, r }, buf(r)); } catch (x) { self.postMessage({ n, e: x.message }); } }; self.postMessage({ ok: 1 }); }
