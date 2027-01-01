// Вода и лава на экране: поверхность в выкопанном, струи, ручьи, озеро в кратере. Куда течёт, считает engine/deep/fluid.js
import * as T from '../../lib/three.module.min.js';
import { LT, LIT } from '../world/digview.js';
import { grain } from '../world/ground.js';
import { flood, stream, KEY, fl } from '../../engine/deep/index.js';
export const TM = { value: 0 };
const mat = lava => {
  const m = new T.MeshBasicMaterial({ side: T.DoubleSide, transparent: !lava, depthWrite: lava, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  m.onBeforeCompile = s => { Object.assign(s.uniforms, { ...LT, dt: { value: grain() }, tm: TM });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 lt;attribute vec3 fw;varying vec3 vP;varying vec2 vT;varying vec3 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP=(modelMatrix*vec4(position,1.)).xyz;vT=lt;vF=fw;');
    // fw: x, y координаты вдоль и поперёк струи, z: 1 у струи, 0 у глади
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP,vF;varying vec2 vT;uniform sampler2D dt;uniform float tm;uniform vec3 uDay;uniform vec4 uT;${LIT}`).replace('#include <color_fragment>', lava
      ? 'vec2 q=mix(vP.xz,vec2(vF.y*1.4,vF.x-tm*.9),vF.z);vec2 w=(texture2D(dt,q*.06+tm*.006).rg-.5)*.9;float a=texture2D(dt,q*.085+w*.22+vec2(tm*.008,-tm*.005)).r,b=texture2D(dt,q*.27-w*.3-tm*.011).g;float h=a*.72+b*.42;float cr=smoothstep(.36,.62,h);vec3 c=mix(vec3(1.,.72,.22),vec3(1.,.27,.03),smoothstep(.3,.48,h));c=mix(c,vec3(.16,.035,.02),cr*(vF.z>.5?.55:.86));c+=vec3(.5,.16,.02)*(.5+.5*sin(tm*.7+a*9.))*(1.-cr)*.5;if(vF.z>.5)c=mix(c,vec3(.2,.05,.03),smoothstep(.55,1.,abs(vF.y)));diffuseColor.rgb=c*1.25;'
      : 'vec2 q=mix(vP.xz,vec2(vF.y*1.6,vF.x-tm*2.6),vF.z);vec3 a=texture2D(dt,q*.07+tm*.014).rgb,b=texture2D(dt,q*.21-vec2(tm*.03,tm*.021)).rgb,e=texture2D(dt,q*.6+vec2(-tm*.05,tm*.04)).rgb;float r=a.r*.5+b.g*.4+e.g*.25;vec3 L=dgL(vT,vP);vec3 c=mix(vec3(.05,.2,.25),vec3(.16,.44,.48),r);c+=vec3(.75,.9,.95)*smoothstep(.66,.8,r)*.55;if(vF.z>.5)c=mix(c,vec3(.85,.95,1.),.35+.4*smoothstep(.5,.7,r));diffuseColor.rgb=c*(L*1.25+.05);diffuseColor.a=vF.z>.5?.72*(1.-smoothstep(.7,1.,abs(vF.y))):.8;'); };
  m.customProgramCacheKey = () => 'deep-' + (lava ? 'lava' : 'water'); return m;
};
export const MAT = { water: mat(0), lava: mat(1) };
export const geo = (P, L, F, I) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('lt', new T.Float32BufferAttribute(L, 2)); g.setAttribute('fw', new T.Float32BufferAttribute(F, 3)); g.setIndex(I); g.computeBoundingSphere(); return g; };
// Лента по точкам [x, y, z]: ручей по склону
export function ribbon(P, w, up = .12, lit = () => [1, 0]) { const V = [], L = [], F = [], I = []; let d = 0; P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, nx = -(b[2] - a[2]) / l, nz = (b[0] - a[0]) / l, W = w * (.75 + .25 * Math.sin(i * 1.7)) * Math.min(1, (P.length - 1 - i) / 3 + .25); if (i) d += Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1], p[2] - P[i - 1][2]); for (const s of [-1, 1]) { V.push(p[0] + nx * W * s, p[1] + up, p[2] + nz * W * s); L.push(...lit(p)); F.push(d, s, 1); } if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k); } }); return geo(V, L, F, I); }
// Диск с мелкими сторонами: озеро в кратере. Берега вырезает сам рельеф
export function disc(r) { const V = [0, 0, 0], L = [1, 0], F = [0, 0, 0], I = []; for (let i = 0; i <= 40; i++) { const a = i / 40 * Math.PI * 2; V.push(Math.sin(a) * r, 0, Math.cos(a) * r); L.push(1, 0); F.push(0, 0, 0); if (i) I.push(0, i, i + 1); } return geo(V, L, F, I); }
export class Fluids {
  constructor(sc) { this.S = sc; this.g = new T.Group(); sc.scene.add(this.g); this.B = new Map(); this.M = new Map(); this.first = true; this.lk = ''; }
  open = (x, y, z) => { const V = this.S.vox; if (!V.dug(x, y, z)) return false; const c = V.get(x, y, z); return !(c && c[2] === 'C'); };
  // src: источники рядом. jump: показать сразу, без подъёма
  run(src, jump = false) {
    const S = this.S, R = flood(src, { open: this.open, h: (x, z) => S.land.h(x, z), sea: S.land.p.water, solid: (x, y, z) => { const c = S.vox.get(x, y, z); return !!c && c[2] === 'C'; } }), seen = new Set(); this.M.clear();
    for (const r of R) { seen.add(r.id); let b = this.B.get(r.id); const n = r.cells.length, H = new Map(); for (const c of r.cells) H.set(c[1], (H.get(c[1]) || 0) + 1); const Y = [...H.keys()].sort((a, b) => a - b), vol = lv => { let v = 0; for (const y of Y) v += H.get(y) * Math.max(0, Math.min(1, lv - y)); return v; }, lvOf = v => { let p = Y[0] ?? r.top; for (const y of Y) { const q = H.get(y); if (v <= q) return y + v / q; v -= q; p = y + 1; } return Math.min(p, r.top); };
      if (!b) { b = { id: r.id, k: r.k, lv: jump || r.calm ? r.top : lvOf(.2), o: new T.Group(), key: '' }; this.g.add(b.o); this.B.set(r.id, b); } else if (!jump && n > b.n + 1) b.lv = Math.min(r.top, lvOf(Math.min(b.vol, vol(r.top)))); else if (jump) b.lv = r.top; Object.assign(b, { r, n, top: r.top, volOf: vol, size: vol(r.top), key: '' }); b.vol = vol(b.lv); for (const c of r.cells) { const k = KEY(c[0], c[1], c[2]), w = this.M.get(k); if (!w || w.top < b.top) this.M.set(k, b); } }
    for (const [id, b] of this.B) if (!seen.has(id)) { this.clear(b); b.o.removeFromParent(); this.B.delete(id); } this.glow(); this.first = false; return R;
  }
  clear(b) { for (const m of [...b.o.children]) { m.geometry.dispose(); b.o.remove(m); } }
  // Лава светит на стены: её свет идёт вместе со светильниками пещер
  glow() { const L = []; for (const b of this.B.values()) if (b.k === 'lava') { const top = new Map(); for (const c of b.r.cells) if (c[0] % 3 === 0 && c[2] % 3 === 0) { const k = c[0] + ',' + c[2]; if (!(top.get(k)?.[1] > c[1])) top.set(k, c); } for (const c of top.values()) if (L.length < 120) L.push([c[0], c[1], c[2], 14]); } const k = L.join(';'); if (k === this.lk) return; this.lk = k; if (L.length) this.S.E.OL.set('deep:glow', L); else this.S.E.OL.delete('deep:glow'); this.S.vox.dv++; }
  lit(x, y, z) { const v = this.S.E.cell(x, y, z); return [(v >> 4) / 15, (v & 15) / 15]; }
  draw(b) {
    this.clear(b); const E = this.S.E, y = Math.ceil(b.lv - 1e-4) - 1, P = [], L = [], F = [], I = [], has = new Set(); for (const c of b.r.cells) if (c[1] === y) has.add(c[0] + ',' + c[2]); for (const c of b.r.cells) { if (c[1] !== y || this.M.get(KEY(c[0], c[1], c[2])) !== b) continue; const k = P.length / 3, x = c[0], z = c[2]; for (const [a, d] of [[0, 0], [0, 1], [1, 1], [1, 0]]) { let s = 0, l = 0, n = 0; for (const [u, v] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const X = x + a + u, Z = z + d + v; if (!has.has(X + ',' + Z)) continue; const q = E.cell(X, y, Z), q2 = E.cell(X, y + 1, Z); s += Math.max(q >> 4, q2 >> 4); l += Math.max(q & 15, q2 & 15); n++; } P.push(x + a, 0, z + d); L.push(s / (n || 1) / 15, l / (n || 1) / 15); F.push(0, 0, 0); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); }
    if (I.length) { const m = b.flat = new T.Mesh(geo(P, L, F, I), MAT[b.k]); m.position.y = b.lv; m.renderOrder = 2; b.o.add(m); } else b.flat = null;
    // Вылилось наружу: ручей вниз по склону
    if (b.r.out && b.lv > b.top - .5) { const o = b.r.out, h = (x, z) => this.S.land.h(x, z), W = stream(h, [o[0], Math.max(o[1], h(o[0], o[2])), o[2]], [o[3], o[4]], b.k === 'lava' ? 45 : 60); W.unshift([o[0] - o[3] * .9, o[1], o[2] - o[4] * .9]); b.path = W; if (W.length > 1) { const m = new T.Mesh(ribbon(W, b.k === 'lava' ? .75 : .55), MAT[b.k]); m.renderOrder = 2; b.o.add(m); } } else b.path = null;
    b.fall = null; if (b.lv < b.top - .6) { const [x, y0, z] = b.r.c; if (y0 > b.lv + .2) { let y1 = y0; while (this.open(x, y1 - 1, z) && y1 - 1 > b.lv) y1--; const h = y0 + .9 - Math.max(b.lv, y1), P = [], L = [], F = [], I = [], l = this.lit(x, y0, z); for (const a of [0, 1.05, 2.1]) { const k = P.length / 3, c = Math.cos(a) * .45, s = Math.sin(a) * .45; for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(x + .5 + c * u, y0 + .9 - h * v, z + .5 + s * u); L.push(...l); F.push(h * v, u * .9, 1); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); } const m = b.fall = new T.Mesh(geo(P, L, F, I), MAT[b.k]); m.renderOrder = 3; b.o.add(m); } }
    b.key = y + ':' + (b.lv >= b.top);
  }
  // Сколько прибывает: большая полость наполняется дольше, но не дольше полминуты
  tick(dt) { TM.value += dt; let busy = 0; for (const b of this.B.values()) { if (b.lv < b.top) { busy = b; b.vol = Math.min(b.size, b.vol + dt * Math.max(b.k === 'lava' ? 5 : 12, b.size / 25)); const lo = b.lv; let a = lo, c = b.top; for (let i = 0; i < 12; i++) { const m = (a + c) / 2; if (b.volOf(m) < b.vol) a = m; else c = m; } b.lv = b.size - b.vol < .01 ? b.top : Math.max(lo, c); } const y = Math.ceil(b.lv - 1e-4) - 1 + ':' + (b.lv >= b.top); if (y !== b.key) this.draw(b); else if (b.flat) b.flat.position.y = b.lv; } return busy; }
  at(x, y, z) { const b = this.M.get(KEY(fl(x), fl(y), fl(z))); return b && b.lv > fl(y) + .02 ? { k: b.k, y: b.lv } : null; }
  // Рядом ли ручей лавы
  nearPath(p, r = .8) { for (const b of this.B.values()) if (b.k === 'lava' && b.path) for (const q of b.path) if (Math.hypot(q[0] - p[0], q[2] - p[2]) < r && Math.abs(q[1] - p[1]) < 1) return true; return false; }
  off() { for (const b of this.B.values()) this.clear(b); this.g.removeFromParent(); this.S.E.OL.delete('deep:glow'); this.S.vox.dv++; }
}
