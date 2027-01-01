// Искры, дым, брызги, огонь, конфетти: один слой точек на весь мир, без текстур
import * as T from '../../lib/three.module.min.js';
const N = 1600, R = (a = 1) => (Math.random() - .5) * 2 * a;
export class Fx {
  constructor(scene) {
    this.i = 0; this.P = new Float32Array(N * 3); this.C = new Float32Array(N * 4); this.S = new Float32Array(N); this.q = Array(N).fill(null); this.live = 0; const g = this.geo = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.P, 3).setUsage(T.DynamicDrawUsage)); g.setAttribute('aC', new T.BufferAttribute(this.C, 4).setUsage(T.DynamicDrawUsage)); g.setAttribute('aS', new T.BufferAttribute(this.S, 1).setUsage(T.DynamicDrawUsage));
    const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uH: { value: 400 } }, vertexShader: 'uniform float uH; attribute vec4 aC; attribute float aS; varying vec4 vC; void main(){ vC=aC; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=min(uH*.35,aS*projectionMatrix[1][1]*uH*.55/max(.3,-p.z)); }', fragmentShader: 'varying vec4 vC; void main(){ float d=length(gl_PointCoord-.5); if(d>.5||vC.a<.01) discard; gl_FragColor=vec4(vC.rgb, vC.a*smoothstep(.5,.28,d)); }' });
    this.o = new T.Points(g, m); this.o.frustumCulled = false; this.o.visible = false; this.o.renderOrder = 5; this.o.raycast = () => {}; scene.add(this.o); this.col = new T.Color();
  }
  one(p, v, c, s, life, x = {}) { const i = this.i = (this.i + 1) % N, k = this.col.set(c); if (!this.q[i]) this.live++; this.q[i] = { v, t: life, T: life, s, g: x.g ?? 9, a: x.a ?? 1, grow: x.grow || 0, drag: x.drag || 0, floor: x.floor }; this.P.set(p, i * 3); this.C.set([k.r, k.g, k.b, this.q[i].a], i * 4); this.S[i] = s; }
  burst(kind, p, d = [0, 1, 0], c) {
    const go = (n, f) => { for (let i = 0; i < n; i++) f(i); }, j = (q, r) => q.map(v => v + R(r)), pick = a => a[Math.random() * a.length | 0], V = (k, u, r) => [d[0] * k + R(r), d[1] * k + u + R(r), d[2] * k + R(r)];
    if (kind === 'dust') go(9, () => this.one(j(p, .05), V(.8, .6, .7), c ?? 0xb9ab93, .09, .5, { g: 1.5, a: .55, grow: .25 }));
    if (kind === 'chips') go(14, () => this.one(j(p, .05), V(2.2, 1.5, 1.4), pick([0xe2b982, 0xb98a52, 0x8a5a34]), .05, .8));
    if (kind === 'spark') go(16, () => this.one(p, V(2.5, 1.5, 2.6), pick([0xffe27a, 0xffb03a, 0xffffff]), .035, .45));
    if (kind === 'voda') go(10, () => this.one(p, V(1.3, 1, 1.1), pick([0x7cc8ef, 0xcfeeff]), .05, .5, { a: .8 }));
    if (kind === 'sneg') go(18, () => this.one(j(p, .05), V(1.5, 1.2, 1.5), 0xffffff, .07, .7, { g: 5 }));
    if (kind === 'kraska') go(22, () => this.one(p, V(1.8, 1.2, 1.8), c ?? 0x7d5bb5, .08, .6));
    if (kind === 'iskra') go(22, () => this.one(j(p, .1), [R(3), R(3), R(3)], pick([0xbfeeff, 0x6fd2ff, 0xffffff]), .045, .3, { g: 0 }));
    if (kind === 'ogon') go(16, () => this.one(j(p, .1), [R(.6), 1 + Math.random() * 1.6, R(.6)], pick([0xff7a1a, 0xffc04a, 0xff4a1a]), .15, .6, { g: -2, a: .85, grow: -.15 }));
    if (kind === 'steklo') go(16, () => this.one(p, V(1.6, 1.6, 1.7), pick([0xe6f6fa, 0xa9d3dc]), .05, .7));
    if (kind === 'pop' || kind === 'salut') { const n = kind === 'pop' ? 26 : 90, s = kind === 'pop' ? 3 : 8, K = [0xd8402c, 0xf2b92d, 0x2f7fc1, 0x4f9a4a, 0xea7fa3, 0xffffff], one = pick(K); go(n, () => { const a = Math.random() * 6.28, z = R(), q = Math.sqrt(1 - z * z), k = s * (.6 + Math.random() * .4); this.one(p, [Math.cos(a) * q * k, z * k + 1, Math.sin(a) * q * k], kind === 'pop' ? pick(K) : Math.random() < .7 ? one : 0xfff2b0, kind === 'pop' ? .06 : .13, kind === 'pop' ? .8 : 1.5, { g: kind === 'pop' ? 6 : 2.4, drag: kind === 'pop' ? 1 : 1.6 }); }); }
    if (kind === 'bah') { go(34, () => this.one(j(p, .2), [R(5), R(4) + 2, R(5)], pick([0xff7a1a, 0xffd24a, 0xff4a1a]), .32, .5, { g: 0, drag: 4, grow: .8, a: .9 })); go(20, () => this.one(j(p, .3), [R(2), 1.5 + Math.random() * 2, R(2)], 0x5a5a58, .4, 1.5, { g: -1, drag: 1.5, grow: .7, a: .45 })); }
    if (kind === 'chudo') go(26, () => this.one(j(p, .25), [R(1), 1 + R(1), R(1)], pick([0xffe27a, 0xffffff, 0xea7fa3, 0x8fd0ea]), .06, .9, { g: -.5, drag: 1 }));
    if (kind === 'dym') go(3, () => this.one(j(p, .15), [R(.25), .9, R(.25)], 0x6b6b68, .2, 1.4, { g: -.4, a: .35, grow: .35 }));
    if (kind === 'puzyr') go(8, () => this.one(p, V(.6, .4, .7), 0xdff3ff, .03, .35, { g: 2 }));
  }
  tick(dt) {
    if (!this.live) { this.o.visible = false; return; } this.o.visible = true; for (let i = 0; i < N; i++) { const q = this.q[i]; if (!q) continue; q.t -= dt; if (q.t <= 0) { this.q[i] = null; this.live--; this.C[i * 4 + 3] = 0; continue; } const k = Math.max(0, 1 - q.drag * dt); q.v[1] -= q.g * dt; for (let j = 0; j < 3; j++) { q.v[j] *= k; this.P[i * 3 + j] += q.v[j] * dt; } this.S[i] = Math.max(.01, this.S[i] + q.grow * dt); this.C[i * 4 + 3] = q.a * Math.min(1, q.t / q.T * 1.6); }
    for (const a of Object.values(this.geo.attributes)) a.needsUpdate = true;
  }
  dispose() { this.o.removeFromParent(); this.geo.dispose(); this.o.material.dispose(); }
}
