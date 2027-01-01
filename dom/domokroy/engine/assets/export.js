// Любая модель платформы → лёгкий GLB для игры Weekend и карты. Договор: update-2027/modeli.md
// Метры, Y вверх, перед +Z, середина по X и Z в нуле, низ на нуле. glTF 2.0 без расширений, цвет в вершинах.
// Узлы: body, glass, glow, wheel_0…; материалы: paint, metal, glass, glow, water. Работает в браузере и в Node.
import { carOf, itemsOf, toAsset, offset, inItem } from './format.js';
import { assetMesh } from './mesh.js';
import { MeshoptSimplifier as MS } from '../../lib/meshopt_simplifier.js';
const F = Float32Array, D = Math.PI / 180, S = .001, r3 = v => Math.round(v * 1000) / 1000;
export const LIMITS = { near: { house: 30000, cars: 30000, items: 8000, mesh: 12000, bytes: 1e6 }, far: { house: 3000, cars: 3000, items: 800, mesh: 1500, bytes: 2e5 } };
export const RIDE = { buggy: 'street', super: 'street', tadpole: 'street', trike: 'street', quad: 'quad', moto: 'moto', jet: 'jetski', jetcar: 'boat', jetboat: 'boat' };
const METAL = new Set(['metal', 'steel', 'hub', 'pile', 'stove']);

// ---------- сбор треугольников: pos, nor в метрах, rgb, материал, узел, номер детали ----------
class Soup {
  constructor() { this.n = 0; this.cap = 0; this.grow(4096); this.part = 0; }
  grow(c) { const g = (a, T, w) => { const b = new T(c * w); if (a) b.set(a); return b; }; this.pos = g(this.pos, F, 9); this.nor = g(this.nor, F, 9); this.col = g(this.col, Uint32Array, 1); this.low = g(this.low, Uint32Array, 1); this.thin = g(this.thin, Uint8Array, 1); this.mat = g(this.mat, Uint8Array, 1); this.node = g(this.node, Uint8Array, 1); this.id = g(this.id, Uint32Array, 1); this.cap = c; }
  add(P, N, col, mat, node = 0, k = 1, o = [0, 0, 0], low = col, thin = 0) { // P, N: по 9 на треугольник
    const t = P.length / 9; while (this.n + t > this.cap) this.grow(this.cap * 2); let n = this.n; const id = ++this.part;
    for (let i = 0; i < P.length; i += 9) { const q = n * 9; for (let j = 0; j < 9; j++) { this.pos[q + j] = P[i + j] * k + o[j % 3]; this.nor[q + j] = N[i + j]; } this.col[n] = col; this.low[n] = low; this.thin[n] = thin; this.mat[n] = mat; this.node[n] = node; this.id[n++] = id; } this.n = n;
  }
}
const MAT = ['paint', 'metal', 'glass', 'glow', 'water', 'rail'], GL = m => m === 2 || m === 5; // rail: стекло перил, вечером не светится

// ---------- дом ----------
const SH = {}; async function shape(p) { // деревья, камни, огонь
  const { t, r, h } = p.sh, k = t === 'cone' ? 'c' : 'b'; if (!SH[k]) { const T = await import('../../lib/three.module.min.js'); let g = (t === 'cone' ? new T.ConeGeometry(1, 1, 7).translate(0, .5, 0) : new T.IcosahedronGeometry(1, 1)); if (g.index) g = g.toNonIndexed(); g.computeVertexNormals(); SH[k] = [g.attributes.position.array, g.attributes.normal.array]; }
  const [P, N] = SH[k], s = t === 'cone' ? [r, h, r] : r, o = p.g.o, a = new F(P.length), b = new F(P.length); for (let i = 0; i < P.length; i += 3) { let l = 0; for (let j = 0; j < 3; j++) { a[i + j] = P[i + j] * s[j] + o[j]; b[i + j] = N[i + j] / s[j]; l += b[i + j] ** 2; } l = Math.sqrt(l) || 1; for (let j = 0; j < 3; j++) b[i + j] /= l; } return [a, b];
}
const TINTS = [null, 0x3a3f41, 0x7a2f22, 0xe9e4d8, 0x2f4f57, 0x5d6b45, 0xc2a06a, 0x1f2324];
async function house(P, o) {
  const { build } = await import('../build.js'), { MATS } = await import('../catalog.js'), { mesh } = await import('../geom.js'), q = new Soup(), B = o.built || build(P, o.mods ? { mods: o.mods } : undefined), skip = new Set(o.inside ? ['insul', 'memb', 'frame'] : ['insul', 'memb']); if (o.site === false) skip.add('site');
  // под досками фасада и кровлей основа красится в их цвет: когда мелкие доски упростятся, стена не станет фанерной
  const top = {}, colOf = p => TINTS[p.tint] ?? MATS[p.mat]?.col ?? 0xbbbbbb; for (const p of B.parts) if (p.layer === 'clad' || p.layer === 'cover') { const k = p.layer + (p.mod ?? ''), m = top[k] ||= new Map(); m.set(colOf(p), (m.get(colOf(p)) || 0) + (p.area || p.vol || 1)); }
  const best = k => top[k] && [...top[k]].sort((a, b) => b[1] - a[1])[0][0], under = p => p.layer === 'skin' || p.layer === 'frame' ? best('clad' + (p.mod ?? '')) : p.layer === 'roof' || p.layer === 'rafter' ? best('cover' + (p.mod ?? '')) : undefined;
  for (const p of B.parts) { if (skip.has(p.layer)) continue; const t = p.sh ? await shape(p) : (m => [m.pos, m.nor])(mesh(p.g)), m = p.mat, mt = m === 'glassr' || m === 'polyc' ? 5 : m === 'glass' ? 2 : m === 'lamp' || m.startsWith('flame') ? 3 : m.startsWith('water') ? 4 : METAL.has(m) ? 1 : 0; q.add(t[0], t[1], colOf(p), mt, 0, S, undefined, under(p), /^(clad|cover|deck|finish)$/.test(p.layer) ? 1 : 0); }
  // вещи, которые человек сам поставил у дома и внутри
  if (o.things && P.things?.list?.length) { const TH = await import('./things.js'); for (const t of P.things.list) { const a = P.things.assets[t.a]; if (!a) continue; const w = TH.where(t, B), c = Math.cos(w.rot * D), s = Math.sin(w.rot * D); for (const g of (await assetMesh(a)).groups) { const A = new F(g.pos.length), N = new F(g.pos.length); for (let i = 0; i < A.length; i += 3) { const x = g.pos[i] * w.k, z = g.pos[i + 2] * w.k; A[i] = w.x + x * c + z * s; A[i + 1] = w.y + g.pos[i + 1] * w.k; A[i + 2] = w.z - x * s + z * c; N[i] = g.nor[i] * c + g.nor[i + 2] * s; N[i + 1] = g.nor[i + 1]; N[i + 2] = -g.nor[i] * s + g.nor[i + 2] * c; } q.add(A, N, g.color, g.opacity < .9 ? 2 : g.glow ? 3 : g.metal > .5 ? 1 : 0, 0, S); } } }
  return { q, name: P.name, extras: {}, B };
}

// ---------- машина: колёса отдельными узлами ----------
async function car(a) {
  const { CarRig } = await import('../../ui/cars/rig.js'), T = await import('../../lib/three.module.min.js'), b = carOf(a), o = offset(a).map(v => v * S), r = new CarRig(b), q = new Soup(), U = b.mo?.u || [], W = [], at = {}, M = new T.Matrix4(), N3 = new T.Matrix3(), E = new T.Matrix4(), v = new T.Vector3(), n = new T.Vector3(), seat = []; let helm = null;
  for (const u of U) if (u.C && u.id) { at[u.id] = W.length + 1; W.push({ c: u.C.map((x, i) => x * S + o[i]), r: u.r * S, w: (u.w || 150) * S, steer: !!u.steer || u.type === 'fork', side: u.C[0] > 50 ? 'left' : u.C[0] < -50 ? 'right' : 'center', axle: /^F/.test(u.id) ? 'front' : 'rear' }); }
  r.g.updateMatrixWorld(true);
  for (const m of r.meshes) { const p = m.userData.p, s = m.userData.s; if (p.man || s.in) continue; const mv = s.mv ?? p.mv, mt = m.userData.base, w = at[/^spin:(.+)$/.exec(mv?.b || '')?.[1]] || 0, P = m.geometry.attributes.position, Q = m.geometry.attributes.normal, K = m.isInstancedMesh ? m.count : 1, A = new F(P.count * 3 * K), B = new F(P.count * 3 * K); let k = 0;
    for (let c = 0; c < K; c++) { M.copy(m.matrixWorld); if (m.isInstancedMesh) { m.getMatrixAt(c, E); M.multiply(E); } N3.getNormalMatrix(M); for (let i = 0; i < P.count; i++, k += 3) { v.fromBufferAttribute(P, i).applyMatrix4(M); n.fromBufferAttribute(Q, i).applyNormalMatrix(N3); A[k] = v.x + o[0]; A[k + 1] = v.y + o[1]; A[k + 2] = v.z + o[2]; B[k] = n.x; B[k + 1] = n.y; B[k + 2] = n.z; } }
    if (/^Рулевое колесо/.test(p.n) && !helm) { const l = [1e9, 1e9, 1e9], h = [-1e9, -1e9, -1e9]; A.forEach((v, i) => { l[i % 3] = Math.min(l[i % 3], v); h[i % 3] = Math.max(h[i % 3], v); }); helm = l.map((v, i) => (v + h[i]) / 2); }
    if (/^seat/.test(m.userData.k)) for (let i = 0; i < A.length; i += 3) seat.push([A[i], A[i + 1], A[i + 2]]);
    const op = mt.transparent && mt.opacity < .9, gl = mt.emissive && mt.emissive.getHex() && mt.emissiveIntensity > 0; q.add(A, B, mt.color.getHex(), op ? 2 : gl || m.userData.k === 'light' ? 3 : mt.metalness > .5 ? 1 : 0, w, 1); }
  r.dispose(); const seats = b.c.seats || 1, saddle = ['quad', 'moto', 'trike', 'jet'].includes(a.data.type);
  return { q, name: a.name, wheels: W, extras: { ride: RIDE[a.data.type] || 'street', type: a.data.type, seats, seat: sit(seat, seats, saddle, a.size, helm), kg: a.info.kg, kw: b.d.E?.kw || null } };
}
// Точка посадки водителя: верх подушки. У машин водитель слева (+X), у седла по оси
function sit(V, seats, saddle, size, H) {
  if (!V.length) return [0, r3(size[1] * S * .5), 0]; let L = V; if (!saddle && H) { const l = L.filter(p => Math.abs(p[0] - H[0]) < .34 && p[2] < H[2] - .12 && p[2] > H[2] - 1.15); if (l.length) L = l; } else if (!saddle) { const zf = Math.max(...L.map(p => p[2])); L = L.filter(p => p[2] > zf - .95); if (seats > 1 && L.some(p => p[0] > .1)) L = L.filter(p => p[0] > .05); }
  const b = [0, 1, 2].map(i => L.reduce((m, p) => [Math.min(m[0], p[i]), Math.max(m[1], p[i])], [1e9, -1e9])), zc = (b[2][0] + b[2][1]) / 2, front = L.filter(p => p[2] >= (saddle ? zc - .12 : zc) && (!saddle || p[2] <= zc + .25)), y = Math.max(...(front.length ? front : L).map(p => p[1])); return [r3((b[0][0] + b[0][1]) / 2), r3(saddle ? y : Math.min(y, b[1][0] + .32)), r3(zc)];
}
async function simple(a) { // предмет или своя модель
  const q = new Soup(), M = await assetMesh(a); if (a.kind !== 'items') for (const g of M.groups) q.add(g.pos, g.nor, g.color, 0, 0, S);
  else { const C = await import('../../ui/predmet/core.js'), o = offset(a); for (const { it, b } of itemsOf(a).L) { const c = Math.cos(it.rot * D), s = Math.sin(it.rot * D); for (const p of b.parts) { const t = C.mesh(p.g), A = new F(t.P.length), N = new F(t.P.length); for (let i = 0; i < A.length; i += 3) { const v = inItem(it, [t.P[i], t.P[i + 1], t.P[i + 2]]); A[i] = v[0] + o[0]; A[i + 1] = v[1] + o[1]; A[i + 2] = v[2] + o[2]; N[i] = t.N[i] * c + t.N[i + 2] * s; N[i + 1] = t.N[i + 1]; N[i + 2] = -t.N[i] * s + t.N[i + 2] * c; } q.add(A, N, C.colorOf(p), ['glass', 'acryl'].includes(p.mat) ? 2 : C.MAT[p.mat].metal ? 1 : 0, 0, S); } } }
  return { q, name: a.name, extras: { kg: a.info.kg } };
}

// ---------- что видно снаружи: рисуем номера треугольников с разных сторон, спрятанное выбрасываем ----------
const pause = () => new Promise(r => setTimeout(r));
async function visible(q, { res = 720, under = false, free, far } = {}) {
  const n = q.n, see = new Uint8Array(n), P = q.pos, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < n * 9; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; }
  const c = lo.map((v, i) => (v + hi[i]) / 2), R = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2 || 1, k = res / 2 / R, Z = new F(res * res), I = new Int32Array(res * res), dirs = [[0, 90]]; for (const [e, m] of [[2, 16], [24, 12], [52, 8]]) for (let i = 0; i < m; i++) dirs.push([(i + (e === 24 ? .5 : 0)) * 360 / m, e]); if (under) for (let i = 0; i < 6; i++) dirs.push([i * 60, -35]);
  const thru = m => !far && GL(m); let last = Date.now(); const X = new F(n * 9);
  for (const [az, el] of dirs) {
    if (Date.now() - last > 30) { await pause(); last = Date.now(); } const a = az * D, e = el * D, f = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], r = [Math.cos(a), 0, -Math.sin(a)], u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
    Z.fill(-1e9); I.fill(-1); for (let i = 0; i < n * 9; i += 3) { const x = P[i] - c[0], y = P[i + 1] - c[1], z = P[i + 2] - c[2]; X[i] = (x * r[0] + y * r[1] + z * r[2]) * k + res / 2; X[i + 1] = (x * u[0] + y * u[1] + z * u[2]) * k + res / 2; X[i + 2] = x * f[0] + y * f[1] + z * f[2]; }
    const tri = (t, put) => { const j = t * 9, x0 = X[j], y0 = X[j + 1], z0 = X[j + 2], x1 = X[j + 3], y1 = X[j + 4], z1 = X[j + 5], x2 = X[j + 6], y2 = X[j + 7], z2 = X[j + 8], A = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(A) < 1e-6) return; const a0 = Math.max(0, Math.ceil(Math.min(x0, x1, x2) - .5)), a1 = Math.min(res - 1, Math.floor(Math.max(x0, x1, x2) - .5)), b0 = Math.max(0, Math.ceil(Math.min(y0, y1, y2) - .5)), b1 = Math.min(res - 1, Math.floor(Math.max(y0, y1, y2) - .5)), iA = 1 / A;
      for (let y = b0; y <= b1; y++) for (let x = a0; x <= a1; x++) { const px = x + .5, py = y + .5, w1 = ((px - x0) * (y2 - y0) - (x2 - x0) * (py - y0)) * iA, w2 = ((x1 - x0) * (py - y0) - (px - x0) * (y1 - y0)) * iA; if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue; put(y * res + x, z0 + (z1 - z0) * w1 + (z2 - z0) * w2); } };
    for (let t = 0; t < n; t++) if (!thru(q.mat[t])) tri(t, (i, z) => { if (z > Z[i]) { Z[i] = z; I[i] = t; } });
    for (let i = 0; i < I.length; i++) if (I[i] >= 0) see[I[i]] = 1; for (let t = 0; t < n; t++) if (thru(q.mat[t]) && !see[t]) tri(t, (i, z) => { if (z > Z[i]) see[t] = 1; });
    // мелкая грань могла не попасть ни в одну точку: проверяем её середину и точки у вершин по глубине
    const eps = 1.2 / k; for (let t = 0; t < n; t++) { if (see[t]) continue; const j = t * 9, gl = GL(q.mat[t]); if (!gl && (X[j + 3] - X[j]) * (X[j + 7] - X[j + 1]) - (X[j + 6] - X[j]) * (X[j + 4] - X[j + 1]) <= 0) continue; for (let m = 0; m < 4 && !see[t]; m++) { const w = m === 3 ? [1 / 3, 1 / 3, 1 / 3] : [0, 1, 2].map(v => v === m ? .8 : .1), x = X[j] * w[0] + X[j + 3] * w[1] + X[j + 6] * w[2], y = X[j + 1] * w[0] + X[j + 4] * w[1] + X[j + 7] * w[2], z = X[j + 2] * w[0] + X[j + 5] * w[1] + X[j + 8] * w[2], i = Math.floor(y) * res + Math.floor(x); if (z > Z[i] - eps) see[t] = 1; } }
  }
  if (free) for (let t = 0; t < n; t++) if (free[q.node[t]]) see[t] = 1;
  return see;
}

// ---------- сварка вершин и упрощение ----------
const LIN = new F(256).map((_, i) => { const v = i / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
const wide = (P, j) => { const a = [P[j + 3] - P[j], P[j + 4] - P[j + 1], P[j + 5] - P[j + 2]], b = [P[j + 6] - P[j], P[j + 7] - P[j + 1], P[j + 8] - P[j + 2]]; return Math.hypot(a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]) / (Math.max(Math.hypot(...a), Math.hypot(...b), Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2])) || 1); };
// соседние доски и листы с зазором меньше tol сшиваются в одну плоскость, дальше она упрощается без дыр
const snap = tol => { const M = new Map(), t2 = tol * tol, key = (x, y, z) => x * 73856093 ^ y * 19349663 ^ z * 83492791; return v => { const a = Math.floor(v[0] / tol), b = Math.floor(v[1] / tol), c = Math.floor(v[2] / tol); let best = null, d = t2; for (let x = a - 1; x <= a + 1; x++) for (let y = b - 1; y <= b + 1; y++) for (let z = c - 1; z <= c + 1; z++) for (const p of M.get(key(x, y, z)) || []) { const e = (p[0] - v[0]) ** 2 + (p[1] - v[1]) ** 2 + (p[2] - v[2]) ** 2; if (e < d) { d = e; best = p; } } if (best) { v[0] = best[0]; v[1] = best[1]; v[2] = best[2]; } else { const k = key(a, b, c), p = [v[0], v[1], v[2]], l = M.get(k); l ? l.push(p) : M.set(k, [p]); } }; };
function weld(q, see, low, face) { // face: что видно без взгляда сквозь стекло, остальное упрощается сильнее
  // упрощённый вид: у досок и листов остаётся лицо, узкие кромки уходят
  if (low) { const W = new F(q.part + 1); see = see.slice(); for (let t = 0; t < q.n; t++) if (q.thin[t]) W[q.id[t]] = Math.max(W[q.id[t]], wide(q.pos, t * 9)); for (let t = 0; t < q.n; t++) if (q.thin[t] && W[q.id[t]] > .06 && wide(q.pos, t * 9) < Math.min(.05, W[q.id[t]] * .6)) see[t] = 0; } // ключ узла и материала → {v: [x y z nx ny nz r g b], ix}
  const ats = new Map(), near = (c, v) => { let f = ats.get(c); if (!f) ats.set(c, f = snap(low)); f(v); }, xyz = new F(3);
  const G = new Map(); for (let t = 0; t < q.n; t++) { if (!see[t]) continue; const c = (low ? q.low : q.col)[t], inn = face && !face[t] && !GL(q.mat[t]), k = ((q.node[t] * 8 + q.mat[t]) * 2 + (inn ? 1 : 0)) * 16777216 + c; let g = G.get(k); if (!g) G.set(k, g = { node: q.node[t], mat: q.mat[t], inn, m: new Map(), v: [], ix: [] }); const j = t * 9, id = []; for (let i = j; i < j + 9; i += 3) { xyz[0] = q.pos[i]; xyz[1] = q.pos[i + 1]; xyz[2] = q.pos[i + 2]; if (low) near(c, xyz); const s = Math.round(xyz[0] * 2e3) + ',' + Math.round(xyz[1] * 2e3) + ',' + Math.round(xyz[2] * 2e3) + ',' + Math.round(q.nor[i] * 40) + ',' + Math.round(q.nor[i + 1] * 40) + ',' + Math.round(q.nor[i + 2] * 40) + ',' + c; let n = g.m.get(s); if (n === undefined) { g.m.set(s, n = g.v.length / 9); g.v.push(xyz[0], xyz[1], xyz[2], q.nor[i], q.nor[i + 1], q.nor[i + 2], LIN[c >> 16 & 255], LIN[c >> 8 & 255], LIN[c & 255]); } id.push(n); } if (id[0] !== id[1] && id[1] !== id[2] && id[0] !== id[2]) g.ix.push(...id); }
  return [...G.values()].filter(g => g.ix.length).map(g => ({ node: g.node, mat: g.mat, inn: g.inn, v: F.from(g.v), ix: Uint32Array.from(g.ix) }));
}
const used = ix => { const s = new Set(ix); return s.size; }, weight = L => L.reduce((s, g) => s + used(g.ix) * 32 + g.ix.length * (g.v.length / 9 > 65535 ? 4 : 2), 2500), count = L => L.reduce((s, g) => s + g.ix.length / 3, 0);
async function reduce(L, tris, bytes, flat, L2) {
  const fit = l => count(l) <= tris && weight(l) <= bytes; if (fit(L)) return { L, err: 0 }; if (L2) L = L2(); await MS.ready; MS.useExperimentalFeatures = true;
  const at = (e, hard) => L.map(g => { const V = g.v.length / 9, p = new F(V * 3), a = new F(V * 6); for (let i = 0; i < V; i++) { p.set(g.v.subarray(i * 9, i * 9 + 3), i * 3); a.set(g.v.subarray(i * 9 + 3, i * 9 + 9), i * 6); } const w = hard ? [.02, .02, .02, .05, .05, .05] : [.1, .1, .1, .3, .3, .3]; if (flat) for (let i = 0; i < 3; i++) w[i] *= 4; let [ix] = MS.simplifyWithAttributes(g.ix, p, 3, a, 6, w.map(x => x * Math.min(1, e * 20)), null, 0, g.inn ? Math.min(.08, e * 12) : e, ['ErrorAbsolute', 'Prune', ...(hard && !GL(g.mat) ? ['Permissive'] : [])]); return { ...g, ix }; }).filter(g => g.ix.length);
  let win = null; for (const hard of [false, true]) { let lo = .0005, hi = hard ? .6 : .12, best = null; for (let i = 0; i < 9; i++) { const e = Math.sqrt(lo * hi), l = at(e, hard); if (fit(l) && l.length) { best = { L: l, err: e }; hi = e; } else lo = e; if (i % 2) await pause(); } if (best && (!win || best.err * 3 < win.err)) win = best; if (win && (flat || win.err < .008)) return win; } if (win) return win;
  // последнее средство: грубая сетка
  const k = tris / count(L) * .9; const l = L.map(g => { const V = g.v.length / 9, p = new F(V * 3); for (let i = 0; i < V; i++) p.set(g.v.subarray(i * 9, i * 9 + 3), i * 3); const [ix] = MS.simplifySloppy(g.ix, p, 3, null, Math.max(12, Math.floor(g.ix.length * Math.min(k, bytes / weight(L)) / 3) * 3), 1); return { ...g, ix }; }).filter(g => g.ix.length); return { L: l, err: 1 };
}

// Насколько упрощённая модель похожа на подробную: доля точек с дырой или чужим цветом, с 10 сторон
function differ(A, B, res = 150) {
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const g of A) for (const i of g.ix) for (let k = 0; k < 3; k++) { const v = g.v[i * 9 + k]; if (v < lo[k]) lo[k] = v; if (v > hi[k]) hi[k] = v; }
  const c = lo.map((v, i) => (v + hi[i]) / 2), R = Math.hypot(...lo.map((v, i) => hi[i] - v)) / 2 || 1, k = res / 2 / R, tol = Math.max(R * .05, 3 / k); let bad = 0, all = 0;
  const draw = (L, r, u, f) => { const Z = new F(res * res).fill(-1e9), C = new F(res * res * 3); for (const g of L) { if (g.mat === 2 || g.mat === 5) continue; const V = g.v.length / 9, X = new F(V * 3); for (let i = 0; i < V; i++) { const x = g.v[i * 9] - c[0], y = g.v[i * 9 + 1] - c[1], z = g.v[i * 9 + 2] - c[2]; X[i * 3] = (x * r[0] + z * r[2]) * k + res / 2; X[i * 3 + 1] = (x * u[0] + y * u[1] + z * u[2]) * k + res / 2; X[i * 3 + 2] = x * f[0] + y * f[1] + z * f[2]; }
    for (let t = 0; t < g.ix.length; t += 3) { const a = g.ix[t] * 3, b = g.ix[t + 1] * 3, d = g.ix[t + 2] * 3, A2 = (X[b] - X[a]) * (X[d + 1] - X[a + 1]) - (X[d] - X[a]) * (X[b + 1] - X[a + 1]); if (A2 < 1e-6) continue; const q = g.ix[t] * 9 + 6, x1 = Math.min(res - 1, Math.floor(Math.max(X[a], X[b], X[d]))), y1 = Math.min(res - 1, Math.floor(Math.max(X[a + 1], X[b + 1], X[d + 1]))); for (let y = Math.max(0, Math.floor(Math.min(X[a + 1], X[b + 1], X[d + 1]))); y <= y1; y++) for (let x = Math.max(0, Math.floor(Math.min(X[a], X[b], X[d]))); x <= x1; x++) { const px = x + .5 - X[a], py = y + .5 - X[a + 1], w1 = (px * (X[d + 1] - X[a + 1]) - (X[d] - X[a]) * py) / A2, w2 = ((X[b] - X[a]) * py - px * (X[b + 1] - X[a + 1])) / A2; if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue; const z = X[a + 2] + (X[b + 2] - X[a + 2]) * w1 + (X[d + 2] - X[a + 2]) * w2, i = y * res + x; if (z > Z[i]) { Z[i] = z; C[i * 3] = g.v[q]; C[i * 3 + 1] = g.v[q + 1]; C[i * 3 + 2] = g.v[q + 2]; } } } } return [Z, C]; };
  for (let n = 0; n < 10; n++) { const a = n * 36 * D, e = (n % 2 ? 50 : 15) * D, f = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], r = [Math.cos(a), 0, -Math.sin(a)], u = [f[1] * r[2], f[2] * r[0] - f[0] * r[2], -f[1] * r[0]], [Z, C] = draw(A, r, u, f), [Y, E] = draw(B, r, u, f); for (let i = 0; i < Z.length; i++) { if (Z[i] < -1e8) continue; all++; if (Y[i] < Z[i] - tol || Math.abs(Math.sqrt(C[i * 3]) - Math.sqrt(E[i * 3])) + Math.abs(Math.sqrt(C[i * 3 + 1]) - Math.sqrt(E[i * 3 + 1])) + Math.abs(Math.sqrt(C[i * 3 + 2]) - Math.sqrt(E[i * 3 + 2])) > .35) bad++; } }
  return all ? bad / all : 0;
}

const join = L => { const M = new Map(); for (const g of L) { const k = g.node * 8 + g.mat; M.has(k) ? M.get(k).push(g) : M.set(k, [g]); } return [...M.values()].map(l => { if (l.length < 2) return l[0]; const v = new F(l.reduce((s, g) => s + g.v.length, 0)), ix = new Uint32Array(l.reduce((s, g) => s + g.ix.length, 0)); let a = 0, b = 0; for (const g of l) { v.set(g.v, a); for (let i = 0; i < g.ix.length; i++) ix[b + i] = g.ix[i] + a / 9; a += g.v.length; b += g.ix.length; } return { node: l[0].node, mat: l[0].mat, v, ix }; }); };

// ---------- запись GLB ----------
function write(name, L, wheels, lv, extras) {
  const j = { asset: { version: '2.0', generator: 'Domokroy' }, scene: 0, scenes: [{ name, nodes: [0] }], nodes: [{ name: 'model', extras, children: [] }], meshes: [], materials: [], accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }] }, bin = [], mi = {}; let off = 0;
  const DEF = [{ metallicFactor: 0, roughnessFactor: .78 }, { metallicFactor: .7, roughnessFactor: .4 }, { baseColorFactor: [1, 1, 1, .42], metallicFactor: .1, roughnessFactor: .08 }, { metallicFactor: 0, roughnessFactor: .5 }, { baseColorFactor: [1, 1, 1, .9], metallicFactor: .1, roughnessFactor: .1 }, { baseColorFactor: [1, 1, 1, .32], metallicFactor: .1, roughnessFactor: .08 }];
  const kindOf = extras.kind; if (lv === 'far') { DEF[2].baseColorFactor = kindOf === 'house' ? [.3, .36, .4, .96] : [1.0, 1.0, 1.0, .94]; DEF[5].baseColorFactor[3] = .4; }
  const mat = k => mi[k] ??= j.materials.push({ name: MAT[k], pbrMetallicRoughness: DEF[k], ...(GL(k) || k === 4 ? { alphaMode: 'BLEND' } : {}), ...(k === 5 ? { doubleSided: true } : {}), ...(k === 2 ? { doubleSided: true, extras: { night: { emissive: [1, .56, .2], intensity: .55, opacity: .85 } } } : {}), ...(k === 3 ? { emissiveFactor: [.25, .2, .12], extras: { night: { emissive: [1, .82, .5], intensity: 2.5 } } } : {}) }) - 1;
  const acc = (a, type, ct, x = {}) => { const pad = (4 - a.byteLength % 4) % 4; j.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: a.byteLength, target: type === 'SCALAR' ? 34963 : 34962 }); bin.push([a, off]); off += a.byteLength + pad; return j.accessors.push({ bufferView: j.bufferViews.length - 1, componentType: ct, count: a.length / { SCALAR: 1, VEC3: 3, VEC4: 4 }[type], type, ...x }) - 1; };
  const prim = (g, c) => { const re = new Map(), ix = g.ix.map(i => { let n = re.get(i); if (n === undefined) re.set(i, n = re.size); return n; }), V = re.size, p = new F(V * 3), n = new F(V * 3), q = new Uint16Array(V * 4), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const [i, k] of re) { for (let m = 0; m < 3; m++) { const v = Math.fround(g.v[i * 9 + m] - c[m]); p[k * 3 + m] = v; lo[m] = Math.min(lo[m], v); hi[m] = Math.max(hi[m], v); n[k * 3 + m] = g.v[i * 9 + 3 + m]; q[k * 4 + m] = Math.round(g.v[i * 9 + 6 + m] * 65535); } q[k * 4 + 3] = 65535; const l = Math.hypot(n[k * 3], n[k * 3 + 1], n[k * 3 + 2]); if (l < .5) { n[k * 3] = 0; n[k * 3 + 1] = 1; n[k * 3 + 2] = 0; } else for (let m = 0; m < 3; m++) n[k * 3 + m] /= l; }
    return { attributes: { POSITION: acc(p, 'VEC3', 5126, { min: lo, max: hi }), NORMAL: acc(n, 'VEC3', 5126), COLOR_0: acc(q, 'VEC4', 5123, { normalized: true }) }, indices: V > 65535 ? acc(Uint32Array.from(ix), 'SCALAR', 5125) : acc(Uint16Array.from(ix), 'SCALAR', 5123), material: mat(g.mat) }; };
  const node = (nm, l, c, x) => { if (!l.length) return; j.meshes.push({ name: nm, primitives: l.map(g => prim(g, c || [0, 0, 0])) }); j.nodes[0].children.push(j.nodes.push({ name: nm, mesh: j.meshes.length - 1, ...(c ? { translation: c.map(r3) } : {}), ...(x ? { extras: x } : {}) }) - 1); };
  const B = L.filter(g => !g.node); node('body', B.filter(g => g.mat < 2)); node('water', B.filter(g => g.mat === 4)); node('glass', B.filter(g => GL(g.mat))); node('glow', B.filter(g => g.mat === 3)); wheels.forEach((w, i) => node('wheel_' + i, L.filter(g => g.node === i + 1), w.c.map(r3), { wheel: true, steer: w.steer, radius: r3(w.r), width: r3(w.w), side: w.side, axle: w.axle }));
  j.buffers[0].byteLength = off; const js = new TextEncoder().encode(JSON.stringify(j)), jl = js.length + (4 - js.length % 4) % 4, out = new Uint8Array(28 + jl + off), d = new DataView(out.buffer); [0x46546C67, 2, out.length, jl, 0x4E4F534A].forEach((v, i) => d.setUint32(i * 4, v, true)); out.fill(32, 20, 20 + jl); out.set(js, 20); d.setUint32(20 + jl, off, true); d.setUint32(24 + jl, 0x004E4942, true); for (const [a, o] of bin) out.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), 28 + jl + o); return out;
}

// Главная функция. kind: 'house' | 'cars' | 'items' | 'mesh', data: проект этого режима или вещь из P.things
// o: levels ['near', 'far'], mods (только эти модули дома), things (вместе с расставленными вещами), site: false (без участка), inside (оставить комнаты), center: false (дом в осях проекта, земля на нуле)
// → { kind, name, size: [мм], extras, near: { glb, tris, bytes, err }, far: {…}, origin: [м] сдвиг дома, built }
export async function exportModel(kind, data, o = {}) {
  const a = kind === 'house' ? null : data?.v === 1 && data.size && data.data ? data : toAsset(kind, data, { name: o.name }), m = kind === 'house' ? await house(data, o) : kind === 'cars' ? await car(a) : await simple(a), q = m.q; if (!q.n) throw Error('В модели нет видимых деталей');
  const W = m.wheels || [], box = () => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < q.n * 9; i++) { const k = i % 3; if (q.pos[i] < lo[k]) lo[k] = q.pos[i]; if (q.pos[i] > hi[k]) hi[k] = q.pos[i]; } return [lo, hi]; };
  let [lo, hi] = box(), origin = [0, 0, 0]; if (o.center !== false) { origin = [(lo[0] + hi[0]) / 2, kind === 'house' ? 0 : lo[1], (lo[2] + hi[2]) / 2]; for (let i = 0; i < q.n * 9; i++) q.pos[i] -= origin[i % 3]; for (const w of W) w.c = w.c.map((v, i) => v - origin[i]); if (m.extras.seat) m.extras.seat = m.extras.seat.map((v, i) => r3(v - origin[i])); [lo, hi] = box(); }
  const see = o.inside ? new Uint8Array(q.n).fill(1) : await visible(q, { under: kind !== 'house' }), face = kind === 'cars' ? await visible(q, { res: 560, far: true }) : null, L = weld(q, see, 0, face), R = { kind, name: o.name || m.name || 'Модель', size: lo.map((v, i) => Math.round((hi[i] - v) * 1000)), below: Math.round(Math.max(0, -lo[1]) * 1000), origin: origin.map(r3), built: m.B || null, extras: { kind, ...m.extras }, raw: q.n, seen: count(L) };
  for (const lv of o.levels || ['near', 'far']) {
    const l = LIMITS[lv], far = lv === 'far', see2 = far && (kind === 'house' || kind === 'cars') ? await visible(q, { res: 480, far: true, under: kind === 'cars' }) : null, src = !far ? L : see2 && kind === 'cars' ? weld(q, see2) : R.near ? R.near.L : L, low = kind !== 'house' ? null : () => weld(q, far ? see2 : see, far ? .03 : .009), T = o.tris?.[lv] || l[kind], Y = o.bytes?.[lv] || l.bytes;
    let k = await reduce(src, T, Y, kind === 'house', low), bad = 0; // дальний вид с дырами получает больше треугольников
    if (far) { const ref = see2 ? weld(q, see2) : src; bad = differ(ref, k.L); for (const m of [1.6, 2.5]) { if (bad < .08 || o.tris?.far) break; await pause(); const x = await reduce(src, T * m, Y * m, kind === 'house', low), b = differ(ref, x.L); if (b < bad) { k = x; bad = b; } } }
    const glb = write(R.name, join(k.L), W, lv, { ...R.extras, name: R.name, size: R.size, lod: lv }); R[lv] = { glb, tris: count(k.L), bytes: glb.length, err: Math.round(k.err * 1000), bad: Math.round(bad * 1000) / 10, L: k.L }; }
  for (const lv of ['near', 'far']) if (R[lv]) delete R[lv].L; return R;
}
