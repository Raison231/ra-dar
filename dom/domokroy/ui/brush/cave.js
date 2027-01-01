// Стены раскопа плавной формы и ровный край ямы. Подменяет рисунок DigView на время мира; клетки, свет и обновление остаются его.
import * as T from '../../lib/three.module.min.js';
import { X } from '../../engine/world/ext.js';
import { cellOf, MAT } from '../../engine/world/vox.js';
const N = 1024, Q = .25, W = N * Q, fl = Math.floor;
// Лицо клетки: сосед, углы, две оси вдоль лица
const FACE = [[[1, 0, 0], [[1, 0, 0], [1, 0, 1], [1, 1, 1], [1, 1, 0]]], [[-1, 0, 0], [[0, 0, 1], [0, 0, 0], [0, 1, 0], [0, 1, 1]]], [[0, 1, 0], [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]]], [[0, -1, 0], [[0, 0, 1], [1, 0, 1], [1, 0, 0], [0, 0, 0]]], [[0, 0, 1], [[1, 0, 1], [0, 0, 1], [0, 1, 1], [1, 1, 1]]], [[0, 0, -1], [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]]]];
// Краска стен на наклонных местах переходит, а не режется
function skin(m) {
  const f = m.onBeforeCompile; m.onBeforeCompile = s => { f(s); const was = s.fragmentShader; s.fragmentShader = was
    .replace('vec3 w=abs(vN);', 'vec3 vn=normalize(vN),w=abs(vn),bw=pow(w,vec3(5.));bw/=bw.x+bw.y+bw.z;')
    .replace('vec2 q=w.y>.5?vP.xz:w.x>.5?vP.zy:vP.xy;', 'vec2 q=w.y>=w.x&&w.y>=w.z?vP.xz:w.x>=w.z?vP.zy:vP.xy;')
    .replace('g1=texture2D(dt,q*.11).rgb', 'g1=texture2D(dt,vP.xz*.11).rgb*bw.y+texture2D(dt,vP.zy*.11).rgb*bw.x+texture2D(dt,vP.xy*.11).rgb*bw.z')
    .replace('g2=texture2D(dt,q*.53).rgb', 'g2=texture2D(dt,vP.xz*.53).rgb*bw.y+texture2D(dt,vP.zy*.53).rgb*bw.x+texture2D(dt,vP.xy*.53).rgb*bw.z')
    .replace('g3=texture2D(dt,q*1.9).rgb', 'g3=texture2D(dt,vP.xz*1.9).rgb*bw.y+texture2D(dt,vP.zy*1.9).rgb*bw.x+texture2D(dt,vP.xy*1.9).rgb*bw.z')
    .replace('c*=w.y>.5?(vN.y<0.?1.:.72):w.x>.5?.86:.94;', 'c*=bw.y*(vn.y<0.?1.:.72)+bw.x*.86+bw.z*.94;').replace('if(w.y<.5){', 'if(w.y<.6){');
    if (s.fragmentShader === was) console.warn('Кисти: краска раскопа изменилась, наклоны без перехода'); };
  m.customProgramCacheKey = () => 'mir-dig-soft'; return m;
}
export function smoothWalls(dv, S, { lite = false, ground = null } = {}) {
  const E = dv.E, land = dv.land, V = E.vox, was = {}, m0 = dv.m, old = [dv.t.minFilter, dv.t.magFilter]; for (const k of ['make', 'mask', 'around']) { was[k] = Object.hasOwn(dv, k) ? dv[k] : null; }
  dv.m = skin(dv.mat()); dv.t.minFilter = dv.t.magFilter = T.LinearFilter; dv.t.needsUpdate = true;
  // ---------- край ямы: плавная линия вместо зубцов ----------
  const mask0 = dv.mask.bind(dv);
  dv.mask = (fx, fz) => {
    mask0(fx, fz); if (!V.D.size) return; S.fresh(); const A = dv.map, x0 = dv.x, z0 = dv.z, CC = new Set(); let any = 0;
    for (const c of V.cols) { const [i, k] = c.split(',').map(v => v * 8); if (i + 8 < x0 || i > x0 + W || k + 8 < z0 || k > z0 + W) continue; for (let a = 0; a < 8; a++) for (let b = 0; b < 8; b++) if (V.dug(i + a, S.top(i + a, k + b), k + b)) for (let p = -2; p < 3; p++) for (let q = -2; q < 3; q++) CC.add((i + a + p + 4096) * 8192 + k + b + q + 4096); }
    for (const q of CC) { const i = fl(q / 8192) - 4096, k = q % 8192 - 4096; for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) { const X = i + (a + .5) * Q, Z = k + (b + .5) * Q, u = Math.floor((X - x0) / Q), v = Math.floor((Z - z0) / Q); if (u < 0 || v < 0 || u >= N || v >= N) continue; const o = (v * N + u) * 2, f = S.f(X, land.h(X, Z) - .002, Z), g = Math.round(Math.max(0, Math.min(1, .5 + (f - .6) * 1.6)) * 255), w = f === 0 || f === 1 ? f * 255 : g; if (E.V.size && E.inVoid(X, land.h(X, Z) - .9, Z)) { A[o] = Math.max(A[o], w); } else A[o] = w; if (w > 127) { any = 1; A[o + 1] = 255; } } }
    if (any) dv.any = 1; dv.t.needsUpdate = true;
  };
  // Юбка под краем куска земли висит занавеской в вырытом ходе: у ближних кусков над раскопом её не рисуем
  const trim = o => { const n = o.userData.n, g = o.geometry; if (n !== 32 || !V.cols.size) return o; const e = g.attributes.position.getX((n + 1) ** 2 - 1), { x, z } = o.position; for (const c of V.cols) { const [i, k] = c.split(',').map(v => v * 8); if (i + 10 > x && i - 2 < x + e && k + 10 > z && k - 2 < z + e) { g.setDrawRange(0, n * n * 6); break; } } return o; }, pc = ground && Object.hasOwn(ground, 'piece') ? ground.piece : null, piece = ground?.piece.bind(ground);
  if (ground) { ground.piece = (...q) => trim(piece(...q)); const m = dv.mask; dv.mask = (...q) => { m(...q); for (const o of ground.C.values()) trim(o); }; }
  // ---------- стены ----------
  const SUB = lite ? 1 : 2, mix = (A, a, b, n) => { const o = new Array(n); for (let i = 0; i < n; i++) o[i] = (A[0][i] * (1 - a) + A[1][i] * a) * (1 - b) + (A[3][i] * (1 - a) + A[2][i] * a) * b; return o; };
  dv.make = id => {
    const o0 = dv.M.get(id); if (o0) { o0.geometry.dispose(); dv.g.remove(o0); dv.M.delete(id); } const a = V.D.get(id); if (!a) return; S.fresh(); const o = cellOf(id), P = [], R = [], I = [], L = [], OC = [], cc = new T.Color(), H = new Map(), h = (x, z) => { const k = x * 1e5 + z; let v = H.get(k); if (v == null) H.set(k, v = land.h(x, z)); return v; }, full = (x, y, z) => { const c = V.get(x, y, z); return c && c[2] === 'C' && !c.startsWith('gl'); };
    const lc = (i, j, k) => j > S.top(i, k) ? 240 : E.cell(i, j, k), VT = new Set(), LAT = FACE.filter(f => !f[0][1]), DN = [...LAT, FACE[3]], cell = (x, y, z, FC) => {
      for (const [n, F] of FC) { const X0 = x + n[0], Y = y + n[1], Z = z + n[2]; if (V.dug(X0, Y, Z) || FC !== FACE && !n[1] && Y > S.top(X0, Z)) continue; const ho = h(X0 + .5, Z + .5); if (n[1] > 0 ? Y >= ho - .02 : n[1] < 0 ? 0 : Math.max(h(x + F[0][0], z + F[0][2]), h(x + F[1][0], z + F[1][2])) <= y + .01) continue; if (E.inVoid(X0 + .5, Y + .5, Z + .5)) continue; const ok = X.ore?.(X0, Y, Z, land), od = ok && (X.ores[ok] || MAT[ok]); if (od) cc.set(od.c); const oc = od ? [cc.r, cc.g, cc.b, od.glow ? 2 : 1] : [0, 0, 0, 0], K = []; let soft = 0;
        for (const f of F) {
          const q = S.vert(x + f[0], y + f[1], z + f[2]); let [vx, vy, vz] = q.p, s = q.s; if (s) soft = 1; const g = s ? land.h(vx, vz) : h(vx, vz); if (!n[1] && f[1] && !s) vy = Math.max(y, Math.min(vy, g)); else if (s && (vy > g - .012 || y + f[1] > g && S.rim(q))) { vy = g - .012; s = 0; } else if (vy > g) vy = g;
          const T1 = n[0] ? [0, f[1] * 2 - 1, 0] : [f[0] * 2 - 1, 0, 0], T2 = n[2] ? [0, f[1] * 2 - 1, 0] : [0, 0, f[2] * 2 - 1]; let a1 = 0, a2 = 0; for (const [p, r] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const v = lc(x + T1[0] * p + T2[0] * r, y + T1[1] * p + T2[1] * r, z + T1[2] * p + T2[2] * r); a1 += v >> 4; a2 += v & 15; }
          const nn = q.h || !(q.n[0] || q.n[1] || q.n[2]) ? n : q.n, k = s ? S.rough(vx, vy, vz) * (lite ? .5 : 0) : 0; K.push([vx + q.n[0] * k, vy + q.n[1] * k, vz + q.n[2] * k, ...nn, a1 / 60, a2 / 60, Math.max(0, g - vy), q.n[0] * s, q.n[1] * s, q.n[2] * s]);
        }
        const m = soft ? SUB : 1, k0 = P.length / 3; for (let b = 0; b <= m; b++) for (let c = 0; c <= m; c++) { const v = m === 1 ? K[b ? 2 + (c ? 0 : 1) : c] : mix(K, c / m, b / m, 12), r = m > 1 ? S.rough(v[0], v[1], v[2]) : 0; P.push(v[0] + v[9] * r, v[1] + v[10] * r, v[2] + v[11] * r); R.push(v[3], v[4], v[5]); L.push(v[6], v[7], v[8]); OC.push(...oc); } for (let b = 0; b < m; b++) for (let c = 0; c < m; c++) { const k = k0 + b * (m + 1) + c; I.push(k, k + 1, k + m + 2, k, k + m + 2, k + m + 1); } }
    };
    for (let e = 0; e < 512; e++) { if (!a[e]) continue; const x = o[0] + (e & 7), y = o[1] + (e >> 6), z = o[2] + (e >> 3 & 7); if (y >= S.top(x, z)) for (let p = -2; p < 3; p++) for (let q = -2; q < 3; q++) { const k = (x + p) * 1e5 + z + q; if (VT.has(k)) continue; VT.add(k); const t = S.shave(x + p, z + q); if (t) cell(x + p, S.top(x + p, z + q) + 1, z + q, t > 1 ? DN : LAT); } if (!full(x, y, z)) cell(x, y, z, FACE); }
    if (!I.length) return; const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('nr', new T.Float32BufferAttribute(R, 3)); g.setAttribute('lt', new T.Float32BufferAttribute(L, 3)); g.setAttribute('oc', new T.Float32BufferAttribute(OC, 4)); g.setIndex(I); g.computeBoundingSphere(); const me = new T.Mesh(g, dv.m); dv.g.add(me); dv.M.set(id, me);
  };
  dv.around = id => { const [i, j, k] = id.slice(2).split(',').map(Number), L = [id]; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) if (a || b || c) { const n = `v:${i + a},${j + b},${k + c}`; if (V.D.has(n)) L.push(n); } return L; };
  for (const id of V.D.keys()) dv.make(id); if (V.D.size) dv.mask(dv.x + W / 2, dv.z + W / 2);
  return () => { if (ground) { if (pc) ground.piece = pc; else delete ground.piece; } for (const k in was) if (was[k]) dv[k] = was[k]; else delete dv[k]; dv.m.dispose(); dv.m = m0; dv.t.minFilter = old[0]; dv.t.magFilter = old[1]; dv.t.needsUpdate = true; for (const m of dv.M.values()) m.material = m0; };
}
