// Живая модель машины: каждая деталь отдельной группой, все узлы двигаются по состоянию.
import * as T from '../../lib/three.module.min.js';
import { ap, seg } from '../../engine/cars/motion.js';
import { Mats } from './mats.js';
export const S = .001;
export function geom(m) { // нормали со сглаживанием до 38°
  if (m._g) return m._g; const n = m.f.length / 3, fn = new Float32Array(n * 3), P = m.v, pos = new Float32Array(n * 9), nor = new Float32Array(n * 9), at = new Map(), key = new Array(m.v.length / 3); const xy = new Map(); for (let i = 0; i < key.length; i++) { const a = Math.round(P[i * 3] * 20) * 67108864 + Math.round(P[i * 3 + 1] * 20); let q = xy.get(a); if (q === undefined) xy.set(a, q = xy.size); key[i] = q * 67108864 + Math.round(P[i * 3 + 2] * 20); }
  for (let i = 0; i < n; i++) { const [a, b, c] = [m.f[i * 3], m.f[i * 3 + 1], m.f[i * 3 + 2]], ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2]; fn[i * 3] = uy * vz - uz * vy; fn[i * 3 + 1] = uz * vx - ux * vz; fn[i * 3 + 2] = ux * vy - uy * vx; for (const k of [a, b, c]) { const l = at.get(key[k]); l ? l.push(i) : at.set(key[k], [i]); } }
  for (let i = 0; i < n; i++) { const L = Math.hypot(fn[i * 3], fn[i * 3 + 1], fn[i * 3 + 2]) || 1; for (let j = 0; j < 3; j++) { const k = m.f[i * 3 + j], o = i * 9 + j * 3; pos[o] = P[k * 3] * S; pos[o + 1] = P[k * 3 + 1] * S; pos[o + 2] = P[k * 3 + 2] * S; let x = 0, y = 0, z = 0; for (const q of at.get(key[k])) { const l = Math.hypot(fn[q * 3], fn[q * 3 + 1], fn[q * 3 + 2]) || 1; if ((fn[q * 3] * fn[i * 3] + fn[q * 3 + 1] * fn[i * 3 + 1] + fn[q * 3 + 2] * fn[i * 3 + 2]) / l / L > (m.cr || .79)) { x += fn[q * 3]; y += fn[q * 3 + 1]; z += fn[q * 3 + 2]; } } const l = Math.hypot(x, y, z) || 1; nor[o] = x / l; nor[o + 1] = y / l; nor[o + 2] = z / l; } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); if (m.par) { const w = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) w[i] = m.par[m.f[i]]; g.userData.w = w; g.userData.p0 = pos.slice(); } return m._g = g;
}
const setM = (o, M) => o.set(M[0], M[1], M[2], M[9] * S, M[3], M[4], M[5], M[10] * S, M[6], M[7], M[8], M[11] * S, 0, 0, 0, 1), sm = t => t * t * (3 - 2 * t);
let LK; const link = () => { if (LK) return LK; const P = [], add = (g, x) => { const q = g.toNonIndexed(); q.translate(x, 0, 0); P.push(q); }; for (const x of [-4.6, 4.6]) { const b = new T.BoxGeometry(1.6, 11, 21); add(b, x); } const r = new T.CylinderGeometry(5, 5, 12, 8); r.rotateZ(Math.PI / 2); add(r, 0); const n = P.reduce((s, g) => s + g.attributes.position.count, 0), p = new Float32Array(n * 3), q = new Float32Array(n * 3); let o = 0; for (const g of P) { p.set(g.attributes.position.array, o); q.set(g.attributes.normal.array, o); o += g.attributes.position.count * 3; } for (let i = 0; i < p.length; i++) p[i] *= S; LK = new T.BufferGeometry(); LK.setAttribute('position', new T.BufferAttribute(p, 3)); LK.setAttribute('normal', new T.BufferAttribute(q, 3)); return LK; };
export class CarRig {
  constructor(b, o = {}) { this.b = b; this.mats = o.mats || new Mats(); this.own = !o.mats; this.copy = !!o.copy; this.g = new T.Group(); this.meshes = []; this.live = []; this.flex = []; this.chains = []; this.state = {}; this.inner = false; this.hasIn = false; const box = b.box;
    this.nodes = b.parts.map(p => { const G = new T.Group(); G.userData.p = p; for (const s of p.m) { if (s.in) { this.hasIn = true; continue; } this.mesh(G, p, s, box); } this.g.add(G); return G; }); this.pose({}); }
  mesh(G, p, s, box = this.b.box) {
    const mv = s.mv === undefined || s.mv === null ? (s.in ? null : p.mv) : s.mv, mt = this.mats.get(s.mat, this.b.c, box); let m;
    if (p.chain && s.mat === 'chain') { m = new T.InstancedMesh(link(), mt, this.b.d.links || 100); m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage); this.chains.push({ m, c: p.chain }); }
    else { let g = geom(s.m); if (mv?.flex && this.copy) { const u = g.userData; g = g.clone(); g.userData = u; if (u.p0) g.attributes.position.array.set(u.p0); } m = new T.Mesh(g, mt); } m.userData = { p, k: s.mat, s, base: mt }; m.castShadow = !/^(glass|liner)/.test(s.mat); m.receiveShadow = true; if (s.g != null) m.userData.gear = s.g;
    if (mv?.flex) { m.frustumCulled = false; this.flex.push({ m, mv }); } else if (mv) { m.matrixAutoUpdate = false; this.live.push({ m, mv }); } G.add(m); this.meshes.push(m); return m;
  }
  // Показать внутренности мотора: корпус становится прозрачным
  open(v) { if (this.inner === !!v) return; this.inner = !!v; for (const G of this.nodes) { const p = G.userData.p; if (!p.m.some(s => s.in)) continue; if (v && !G.userData.in) { G.userData.in = []; for (const s of p.m) if (s.in) G.userData.in.push(this.mesh(G, p, s)); } for (const m of G.children) if (m.userData.s.in) m.visible = !!v; } this.pose({}); }
  pose(st = {}) {
    const S0 = Object.assign(this.state, st), { mot, mo } = this.b; if (!mot) return; const B = this.B = mot.solve(S0);
    for (const { m, mv } of this.live) { if (!m.visible) continue; const M = mot.xf(mv, B); if (M) { setM(m.matrix, M); m.matrixWorldNeedsUpdate = true; } }
    for (const { m, mv } of this.flex) { const g = m.geometry, w = g.userData.w, p0 = g.userData.p0; if (!w) continue; const A = B[mv.flex[0]], Z = B[mv.flex[1]]; if (!A && !Z) continue; const a = g.attributes.position.array, q = [0, 0, 0]; for (let i = 0; i < w.length; i++) { const j = i * 3; q[0] = p0[j] / S; q[1] = p0[j + 1] / S; q[2] = p0[j + 2] / S; const u = A ? ap(A, q) : q, v = Z ? ap(Z, q) : q, t = sm(w[i]); a[j] = (u[0] + (v[0] - u[0]) * t) * S; a[j + 1] = (u[1] + (v[1] - u[1]) * t) * S; a[j + 2] = (u[2] + (v[2] - u[2]) * t) * S; } g.attributes.position.needsUpdate = true; }
    for (const { m, c } of this.chains) this.chain(m, c, B, mo.rot.out ? (S0.wheel?.[mo.dr] || 0) * mo.rot.out.k : 0);
  }
  // Цепь: звенья идут по касательным и звёздам, задняя звезда поднимается вместе с маятником
  chain(m, c, B, rot) {
    const up = B['up:' + c.u], C = up ? ap(up, c.C) : c.C, ay = c.A[1], az = c.A[2], cy = C[1], cz = C[2], r1 = c.r1, r2 = this.b.d.spr.r, dy = ay - cy, dz = az - cz, L = Math.hypot(dy, dz), uy = dy / L, uz = dz / L, be = Math.asin(Math.max(-1, Math.min(1, (r2 - r1) / L))), N = m.count, lt = L * Math.cos(be), a1 = (Math.PI - 2 * be) * r1, a2 = (Math.PI + 2 * be) * r2, Lt = 2 * lt + a1 + a2, st = Lt / N, off = ((rot * r1) % st + st) % st, sag = Math.max(0, 14 - lt * .004), O = new T.Matrix4();
    // локальная система: u вдоль от задней к передней, n поперёк (вверх)
    const ny = uz, nz = -uy, sg = ny >= 0 ? 1 : -1, w = (u, n) => [cy + uy * u + ny * n * sg, cz + uz * u + nz * n * sg], sb = Math.sin(be), cb = Math.cos(be); for (let i = 0; i < N; i++) { let s = (i * st + off) % Lt, y, z, ty, tz; const put = (u, n, du, dn) => { [y, z] = w(u, n); ty = uy * du + ny * dn * sg; tz = uz * du + nz * dn * sg; };
      if (s < lt) { const t = s / lt; put(r2 * sb + (L + r1 * sb - r2 * sb) * t, r2 * cb + (r1 * cb - r2 * cb) * t - Math.sin(Math.PI * t) * sag * .3, cb, -sb); } else if ((s -= lt) < a1) { const a = Math.PI / 2 - be - s / r1; put(L + r1 * Math.cos(a), r1 * Math.sin(a), Math.sin(a), -Math.cos(a)); } else if ((s -= a1) < lt) { const t = s / lt; put(L + r1 * sb + (r2 * sb - L - r1 * sb) * t, -r1 * cb + (r1 * cb - r2 * cb) * t - Math.sin(Math.PI * t) * sag, -cb, -sb); } else { s -= lt; const a = -Math.PI / 2 + be - s / r2; put(r2 * Math.cos(a), r2 * Math.sin(a), Math.sin(a), -Math.cos(a)); }
      const l = Math.hypot(ty, tz) || 1; ty /= l; tz /= l; O.set(1, 0, 0, c.A[0] * S, 0, tz, ty, y * S, 0, -ty, tz, z * S, 0, 0, 0, 1); m.setMatrixAt(i, O); } m.instanceMatrix.needsUpdate = true; m.boundingSphere = null;
  }
  // Разобранный мотор: корпус прозрачный, видно поршни, вал и шестерни
  xray(v) { for (const m of this.meshes) if (!m.userData.s.in) { m.material = v ? this.mats.ghost() : m.userData.base; m.castShadow = !v; } }
  dispose() { const seen = new Set(); if (this.copy) for (const q of this.flex) q.m.geometry.dispose(); else for (const m of this.meshes) if (m.geometry !== LK && !seen.has(m.geometry)) { seen.add(m.geometry); m.geometry.dispose(); } if (this.own) this.mats.dispose(); this.g.removeFromParent(); }
}
// Одна или несколько деталей отдельной живой моделью. act(t) двигает их так же, как в машине
export function mini(b, parts, mats, { inside } = {}) {
  const r = new CarRig({ ...b, parts }, { mats, copy: true }), g = new Set(parts.map(p => p.g)), { mo, d } = b, U = mo?.u || []; if (inside && r.hasIn) { r.open(true); r.xray(true); }
  const moving = !!(mo && (r.live.length || r.flex.length || r.chains.length)), ride = moving && (g.has('susp') || g.has('drive') || parts.some(p => p.line)) && !g.has('wheel'), dir = moving && g.has('steer') || g.has('hub') || g.has('wheel');
  r.act = t => { const w = t * 2.2; r.pose({ t: U.map((u, i) => { if (!ride) return 0; const q = Math.sin(t * 1.9 + i * .6); return q > 0 ? q * u.up * .7 : q * u.dn * .7; }), wheel: U.map(u => w * (d.rR || 300) / u.r), crank: t * 6, throttle: .5 + .5 * Math.sin(t * 1.3), brake: Math.max(0, Math.sin(t * 1.3)), clutch: Math.max(0, Math.sin(t * .8)), steer: dir ? Math.sin(t * .9) * .3 : 0 }); }; r.moving = moving; return r;
}
