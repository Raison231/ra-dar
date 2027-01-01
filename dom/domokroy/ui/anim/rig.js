// Движения поверх готовой фигуры человечка (ui/walk/people.js): руки тянутся к точкам, вещь лежит в кисти как надо, стопы держатся за землю.
// Сама фигура и одежда не меняются: слой накладывается после обычной позы и снимается методом off()
import * as T from '../../lib/three.module.min.js';
import { HOLDS } from '../../engine/anim/hold.js';
import { ACTS, RUNS, frame } from '../../engine/anim/acts.js';
import { emoteOf } from '../../engine/anim/emotes.js';
const V = T.Vector3, Q = T.Quaternion, PI = Math.PI, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ez = (dt, k) => 1 - Math.exp(-dt * k), mix = (a, b, k) => a + (b - a) * k, m3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), sm = x => { x = cl(x); return x * x * (3 - 2 * x); };
// Общие часы танцев: все рядом двигаются в такт
export const clock = () => (window.__beat ?? Date.now() / 1000) % 3600;
const N = ['al', 'fl', 'ar', 'fr', 'tl', 'sl', 'tr', 'sr'], X = new V(1, 0, 0), UP = new V(0, 1, 0), v1 = new V(), v2 = new V(), v3 = new V(), v4 = new V(), v5 = new V(), v6 = new V(), q1 = new Q(), q2 = new Q(), q3 = new Q(), mA = new T.Matrix4(), mB = new T.Matrix4(), eu = new T.Euler();
// Две кости тянутся к точке: to в осях родителя от сустава, hint куда смотрит локоть или колено, s знак сгиба (-1 рука, 1 нога)
function bend(out, to, a, b, hint, s) {
  const d = Math.max(.06, Math.min(to.length(), (a + b) * .998)), c = cl((d * d - a * a - b * b) / (2 * a * b), -1, 1), f = s * Math.acos(c); v1.copy(to).normalize(); v2.set(0, -a - b * Math.cos(f), -b * Math.sin(f)).normalize(); v3.set(0, -1, 0).addScaledVector(v2, v2.y); if (v3.lengthSq() < 1e-6) v3.set(0, 0, s); v3.normalize();
  v4.copy(hint).addScaledVector(v1, -hint.dot(v1)); if (v4.lengthSq() < 1e-6) v4.set(0, 0, s).addScaledVector(v1, -s * v1.z); v4.normalize(); mA.makeBasis(v1, v4, v5.crossVectors(v1, v4)); mB.makeBasis(v2, v3, v6.crossVectors(v2, v3)).invert(); out.setFromRotationMatrix(mA.multiply(mB)); return f;
}
export const look = (o, d, u = UP) => { v1.copy(d).normalize(); v2.copy(u).addScaledVector(v1, -u.dot(v1)); if (v2.lengthSq() < 1e-5) v2.set(0, 0, 1).addScaledVector(v1, -v1.z); v2.normalize(); return o.setFromRotationMatrix(mA.makeBasis(v3.crossVectors(v2, v1), v2, v1)); };
const tilt = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0], v[1] * c + v[2] * s, -v[1] * s + v[2] * c]; }, turn = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; };

export class Rig {
  constructor(f, who) {
    this.f = f; this.cat = !f.J.fr; this.w = who; this.t = 0; this.tg = {}; this.base = null; this.em = null; this.act = null; this.hw = 0; this.run = null; this.rw = 0; this.ew = 0; this.h = 0; this.tw = 0; this.hot = 0; this.draw = 0; this.dw = 0; this.shake = 0; this.air = 0; this.gy = 0; this.seed = Math.random() * 9; this.far = 0;
    if (!this.cat) { const { J } = f, w = f.J.al.position; this.sx = w.x; this.sy = w.y; this.a = -J.fl.position.y; const H = f.H, kid = who.kid, k = H / 1.75, ar = .042 * k * (kid ? 1.1 : who.s); this.k = k; const tl = this.sy / .84; this.b = tl * .44 + ar * .7; this.L = this.a + this.b; this.th = -J.sl.position.y; this.lb = f.legL - this.th; this.hx = J.tl.position.x; this.hy = J.tl.position.y; }
    const was = this.was = f.pose, my = this.my = (st, t, dt) => { if (this.dead) return was(st, t, dt); if (this.st0) st = { ...st, ...this.st0 }; this.restore(); was(st, t, dt); this.save(); if (this.far) { this.tg = {}; return; } this.step(st, t, dt); this.commit(); }; f.pose = my;
  }
  get nodes() { return this.cat ? [this.f.body, this.f.J.head] : [this.f.body, this.f.J.head, ...N.map(n => this.f.J[n])]; }
  save() { const b = this.base ||= this.nodes.map(() => ({ q: new Q(), p: new V() })); this.nodes.forEach((o, i) => { b[i].q.copy(o.quaternion); b[i].p.copy(o.position); }); }
  restore() { if (this.base) this.nodes.forEach((o, i) => { o.quaternion.copy(this.base[i].q); if (!i) o.position.copy(this.base[i].p); }); }
  off() { this.dead = 1; this.restore(); this.hand(null); if (this.f.pose === this.my) this.f.pose = this.was; }
  // ---------- что происходит ----------
  /* вещь в правой руке: grip узел в предплечье, gr = gripOf(use, size), k масштаб вещи */
  hand(key, gr, k = 1, grip = key) { this.grip = grip || null; if (this.key === key) return; this.key = key || null; this.gr = key ? gr : null; this.gk = k; if (!this.act?.a.draw) this.act = null; this.run = null; this.hot = 0; this.draw = 0; this.nock = null; this.n = null; }
  /* удар, бросок, выстрел. id из acts.js */
  hit(id, o = {}) { let a = ACTS[id]; if (!a || this.cat) return null; if (a.alt) { const i = this.n = ((this.n ?? -1) + 1) % (a.alt.length + 1); if (i) { id = a.alt[i - 1]; a = ACTS[id]; } } const p = this.act; this.act = { a, id, spin: o.spin, t: (o.from || 0) * a.T, w: p ? p.w : 0, T: a.T * (o.slow || 1), from: p && p.a.shot && a.shot ? 1 : 0 }; this.hot = a.shot ? 1.3 : 1.8; this.stopEm(1); return this.act; }
  hold(id) { this.run = id && RUNS[id] ? { f: RUNS[id], t: 0 } : null; if (id) this.stopEm(1); }
  /* движение из emotes.js. wait: стоим с протянутой рукой и ждём друга; peer() → [x, z] где он стоит, относительно нас */
  play(id, o = {}) { const e = emoteOf(id); if (!e) return null; this.out = this.em && this.em.e !== e ? { s: this.last, w: this.ew } : null; this.em = { e, t: o.t || 0, wait: !!o.wait, end: 0 }; this.act = null; this.run = null; return e; }
  stopEm(fast) { if (this.em && !this.em.end) this.em.end = fast ? 2 : 1; }
  // ---------- кадр ----------
  step(st, t, dt) {
    this.t += dt; const f = this.f, K = st.k, sp = this.sp = st.sp || 0, go = K === 'walk', free = go || K === 'stand' || K === 'fall', E = this.em; this.on = 0; this.tg = {}; this.st = K;
    if (E) { E.t += dt; if (E.e.T && E.t >= E.e.T && !E.wait) E.end = Math.max(E.end, 1); if (!free || go && !E.e.walk && !this.st0?.k) E.end = 2; this.ew = mix(this.ew, E.end ? 0 : 1, ez(dt, E.end ? E.end === 2 ? 14 : 8 : 9)); if (E.end && this.ew < .03) { this.em = null; this.ew = 0; } } else this.ew = 0;
    if (this.cat) return this.catStep(st, dt); if (!free && !this.gr && !this.em) return; this.sit = !free;
    const A = this.act; if (A) { A.t += dt; const x = A.t / A.T; A.w = x < 1 ? Math.min(1, A.w + dt / (A.a.shot ? .035 : .07)) : A.w - dt / (A.a.shot ? .32 : .2); if (x >= 1 && A.w <= 0) this.act = null; } this.hot = Math.max(0, this.hot - dt); this.rw = cl(this.rw + (this.run ? dt / .14 : -dt / .2)); if (this.run) { this.run.t += dt; this.lastRun = this.run; } this.dw = mix(this.dw, this.draw > 0 ? 1 : 0, ez(dt, this.draw > 0 ? 16 : 9)); this.air = mix(this.air, K === 'fall' ? 1 : 0, ez(dt, K === 'fall' ? 9 : 16));
    if (K === 'fall') this.fell = 1; else if (this.fell) { this.fell = 0; this.land = .32; } this.land = Math.max(0, (this.land || 0) - dt);
    let s = this.idle(st, t, sp); if (this.gr) s = this.holding(s, st, sp); if (this.rw > 0 && this.lastRun) s = this.blend(s, this.aimed(this.lastRun.f(this.lastRun.t), {}), sm(this.rw)); if (this.dw > .01 && this.gr) { const d = this.drawn(); if (d) s = this.blend(s, d, this.dw); } if (this.act) { const q = this.act; const x = cl(q.t / q.T); if (q.spin) { const o = this.aimed({ R: [-.5, -.12, .72], d: [-.55, .04, .85], L: [.6, -.2, .2], b: [.14, 0, 0], Y: -.05, foot: [[.1, 0, .05], [-.1, 0, -.05]], h: .2 }, { k: 1 }); s = this.blend(s, o, sm(q.w)); s.gy = sm(x) * PI * 2; } else s = this.blend(s, this.aimed(frame(q.a, x), q.a), sm(q.w)); }
    if (this.em) { const e = this.em.e, o = this.em.wait ? { ...e.wait } : e.f(e.T ? Math.min(this.em.t, e.T) : e.g === 'dance' || e.id === 'waltz' ? clock() : this.em.t, e.T ? cl(this.em.t / e.T) : 0); this.last = o; o.emote = 1; s = this.emote(s, o, this.ew, go && (e.walk || this.st0?.k)); } this.solve(s, go, dt);
  }
  // Обычная жизнь: дыхание, взгляд по сторонам, прыжок, приземление
  idle(st, t, sp) {
    const s = { b: [0, 0, 0], Y: 0, aw: 0 }, q = this.seed + this.t, still = st.k === 'stand'; this.still = mix(this.still || 0, still ? 1 : 0, .1); if (still) { const b = Math.sin(q * 1.6); s.b = [b * .012, Math.sin(q * .37) * .05, Math.sin(q * .53) * .018]; s.sway = b; s.hd = [Math.sin(q * .71) * .03, Math.sin(q * .23) ** 3 * .3, 0]; }
    if (this.air > .02) { const w = Math.sin(q * 9) * .07; s.R = [-.72, .16 + w, .16]; s.L = [.72, .16 - w, .16]; s.aR = s.aL = this.air; s.eR = [-1, -.4, -.3]; s.eL = [1, -.4, -.3]; s.fk = [[-.62, .05, .9], [.1, -.05, .55]]; s.fw = this.air; s.b = [.1 * this.air, 0, 0]; }
    if (this.land > 0) { const k = Math.sin(this.land / .32 * PI); s.Y -= .13 * k; s.b[0] += .2 * k; s.fix = 1; } return s;
  }
  // Вещь просто в руке: несём на плече, у бедра, светим, обнимаем большую
  holding(s, st, sp) {
    const G = this.gr; let H = HOLDS[G.hold]; if (G.hold === 'shaft' && this.hot > 0 && !this.sit) H = HOLDS.ready; const pk = H === HOLDS.ready ? 1 : 0; this.pk = mix(this.pk ?? pk, pk, .14); if (G.hold === 'shaft') H = { ...HOLDS.ready, R: m3(HOLDS.shaft.R, HOLDS.ready.R, this.pk), d: m3(HOLDS.shaft.d, HOLDS.ready.d, this.pk), b: HOLDS.ready.b.map(v => v * this.pk), two: this.pk > .55 ? 1 : 0, tw: sm((this.pk - .55) * 3), gait: mix(.5, .3, this.pk) };
    const ph = this.f.ph || 0, g = H.gait * (st.k === 'walk' ? Math.min(1, sp / 2.4) : 0), c = Math.sin(ph), R = [H.R[0], H.R[1] + Math.abs(Math.cos(ph)) * .045 * g + (s.sway || 0) * .012, H.R[2] - c * .17 * g], o = { R, d: [...H.d], u: H.u, b: (H.b || [0, 0, 0]).slice(), Y: 0, aR: 1, two: G.two != null && H.two ? G.two : null, tw: H.tw ?? 1 }; if (H.aim) { o.R = tilt(R, this.h * .5); o.d = tilt(o.d, this.h); } if (H.hug) { const w = this.wide || .2; o.R = [-w, R[1], R[2]]; o.L = [w, R[1], R[2]]; o.aL = 1; o.mid = 1; } o.d[1] += c * .05 * g;
    if (G.hold === 'guitar') o.two = .42; return { ...s, ...o, b: s.b.map((v, i) => v + o.b[i]), Y: s.Y, L: o.L || s.L, aL: o.aL ?? s.aL, eL: o.L ? null : s.eL };
  }
  // Кадр смотрит туда же, куда игрок: вниз под ноги, вверх в потолок, вбок на ходу
  aimed(k, a) { const dh = cl(this.h - (a.h0 || 0), -1.25, 1.25) * (k.h ?? 1), o = { ...k, R: turn(tilt(k.R, dh * .72), this.tw), d: turn(tilt(k.d, dh), this.tw), L: k.L && turn(tilt(k.L, dh * .72), this.tw), u: k.u && turn(k.u, this.tw), b: [k.b[0] - dh * .34, k.b[1] + this.tw * .75, k.b[2]], Y: k.Y - Math.max(0, -dh - .15) * .1, aR: 1, aL: k.L ? 1 : 0, two: a.two && this.gr?.two != null ? this.gr.two : null, tw: 1, roll: a.roll || 0, fix: 1 }; if (!a.two && this.lastRun && !a.k && this.gr?.two != null) o.two = this.gr.two; if (a.beat) { const b = Math.sin(cl(this.act.t / this.act.T) * PI), l = this.n2 = this.n2 === undefined ? 0 : this.n2; void l; o.L = [.16, -.3 + b * .3, .52]; o.aL = 1; } if (a.pluck) o.pl = Math.sin(cl(this.act.t / this.act.T) * PI * 2); if (a.sup) { o.sup = 1; } return o; }
  // То же для вида из глаз: кадр без поворота за взглядом
  fpDraw() { const a = ACTS[this.gr?.act]; if (!a?.shot) return null; const c = cl(this.draw), k = { ...a.k[0] }; if (a.draw === 'spin') { const w = this.t * (8 + c * 12); k.R = [-.26 + Math.sin(w) * .12, .74, .06 + Math.cos(w) * .12]; k.d = [Math.sin(w), -.2, Math.cos(w)]; } if (a.draw === 'arm') k.R = m3([-.38, -.5, .5], k.R, .5 + c * .4); return { k, a }; }
  // Натянута тетива, занесена рука, раскручена праща
  drawn() {
    const a = ACTS[this.gr.act]; if (!a?.shot) return null; const c = cl(this.draw), k0 = { ...a.k[0] }; if (a.draw === 'arm') return this.aimed({ ...k0, b: k0.b.map(v => v * (.5 + .5 * c)) }, a); if (a.draw === 'spin') { const w = this.t * (8 + c * 12); return this.aimed({ ...k0, R: [-.26 + Math.sin(w) * .12, .74, .06 + Math.cos(w) * .12], d: [Math.sin(w), -.2, Math.cos(w)], h: 0 }, a); }
    const o = this.aimed(k0, a); if (a.draw === 'str') o.str = 1; return o;
  }
  blend(a, b, w) { if (w >= .999 && !b.mid) return { ...b, b: b.b, hd: b.hd || a.hd, L: b.L || a.L, aL: b.L ? 1 : b.two != null || b.str || b.sup ? 0 : a.aL, _2: b }; const o = { ...a, ...b }; for (const k of ['R', 'd', 'L', 'b']) o[k] = a[k] && b[k] ? m3(a[k], b[k], w) : b[k] || a[k]; o.Y = mix(a.Y || 0, b.Y || 0, w); o.aR = a.aR ? 1 : w; o.aL = b.L ? a.aL ? mix(a.aL, 1, w) : w : (a.aL || 0) * (b.two != null ? 1 - w : 1); o.u = a.u && b.u ? m3(a.u, b.u, w) : w > .5 ? b.u : a.u; o.roll = mix(a.roll || 0, b.roll || 0, w); o.two = b.two ?? a.two; o.tw = b.two != null ? a.two != null ? mix(a.tw, 1, w) : w : a.two != null ? a.tw * (1 - w) : 0; if (b.foot) { o.foot = a.foot ? [m3(a.foot[0], b.foot[0], w), m3(a.foot[1], b.foot[1], w)] : b.foot.map(f => f.map(v => v * w)); } o.hd = b.hd ? m3(a.hd || [0, 0, 0], b.hd, w) : a.hd; o.sh = (b.sh || 0) * w; if (b.str) o.str = w; else if (a.str) o.str = a.str * (1 - w); if (b.sup) o.sup = w; return o; }
  emote(s, e, w, walk) {
    const o = { ...s, ...e, b: m3(s.b, e.b || [0, 0, 0], w), Y: mix(s.Y || 0, walk ? 0 : e.Y || 0, w), hd: m3(s.hd || [0, 0, 0], e.hd || [0, 0, 0], w), ew: w, two: null, str: 0, sup: 0, roll: 0, sh: 0, d: s.d, u: s.u, spin: e.roll };
    for (const [h, a] of [['R', 'aR'], ['L', 'aL']]) { if (e[h]) { o[h] = s[a] && s[h] ? m3(s[h], e[h], w) : e[h]; o[a] = s[a] ? mix(s[a], 1, w) : w; } else { o[h] = s[h]; o[a] = s[a]; } } if (walk) { o.foot = null; o.up = 0; o.X = o.Z = 0; o.b = [o.b[0] * .5, o.b[1], o.b[2]]; } else o.fix = 1; if (s.d && e.R) o.d = m3(s.d, [0, .5, .8], w * .6); return o;
  }
  // ---------- сборка: сначала таз и корпус, потом ноги, руки, вещь ----------
  solve(s, go, dt) {
    const f = this.f, J = f.J, B = this.base, k = this.k, g = this.tg, bq = B[0].q, bp = B[0].p, ew = s.ew ?? 1; if (this.sit) { s.b = [0, 0, 0]; s.Y = 0; s.foot = null; s.fix = 0; s.hd = null; }
    const pos = g.p = v1.copy(bp).clone(); let [rx, ry, rz] = s.b; if (this.shake || s.sh) { const a = (s.sh || 0) * Math.sin(this.t * 90); rx += a * .5; ry += a * .4; } const gy = (s.gy || 0) * ew;
    pos.y += (s.Y || 0) * k + (s.up || 0) * k * ew; pos.x += (s.X || 0) * k * ew; pos.z += (s.Z || 0) * k * ew; const body = g.q = new Q().setFromEuler(eu.set(rx, ry, rz, 'YXZ')); if (!go || this.act || this.rw) body.multiply(bq); else body.multiply(bq);
    let plank = 0, rigid = s.fk ? (s.fw ?? ew) : 0; if (s.plank != null) { plank = ew; const h = mix(.62, .22, s.plank) * k; body.slerp(q1.setFromEuler(eu.set(PI / 2 - .2 - .1 * (1 - s.plank), 0, 0)), plank); pos.y = mix(pos.y, h * .7 + .06 * k, plank); } if (s.bed) { body.slerp(q1.setFromEuler(eu.set(-PI / 2, 0, 0)), ew); pos.y = mix(pos.y, .13 * k, ew); } if (s.seat) pos.y = mix(pos.y, (.12 + (s.up || 0)) * k, ew);
    if (s.flip) { body.multiply(q1.setFromAxisAngle(X, s.flip)); } if (s.spin) { const a = s.spin, h = f.legL + .0; body.premultiply(q1.setFromAxisAngle(v2.set(0, 0, 1), a)); const c = Math.cos(a), R0 = h + this.sy * .5; pos.y = mix(pos.y, mix(h, R0 * .92, (1 - c) / 2), ew); pos.x += Math.sin(a) * .15 * ew; } if (gy) body.premultiply(q1.setFromAxisAngle(UP, gy)); this.gy = gy;
    g.n = new Map(); const inv = q2.copy(body).invert().clone();
    // ноги
    const fixed = !go && !this.sit && (s.fix || s.foot || s.Y || s.b.some(v => Math.abs(v) > .004)) && !plank && !s.bed && !s.seat && rigid < .5;
    for (const [i, n, a] of [[0, 'l', 1], [1, 'r', -1]]) {
      const t = J['t' + n], sh = J['s' + n], bt = B[2 + 4 + i * 2].q, bs = B[2 + 5 + i * 2].q, tq = new Q(), sq = new Q();
      if (s.seat) { const z = s.seat === 1, to = z ? new V(-a * .24 * k, -.03 * k, .3 * k) : new V(a * .03 * k, -.07 * k, .46 * k), kn = bend(tq, to, this.th, this.lb, z ? new V(a, .05, .35) : new V(a * .2, 1, .2), 1); sq.setFromAxisAngle(X, kn); tq.slerpQuaternions(bt, tq.clone(), ew); sq.slerpQuaternions(bs, sq.clone(), ew); }
      else if (s.fk && rigid > 0) { const L = s.fk[i]; tq.setFromEuler(eu.set(L[0], 0, L[1])); sq.setFromAxisAngle(X, L[2]); tq.slerpQuaternions(bt, tq.clone(), rigid); sq.slerpQuaternions(bs, sq.clone(), rigid); }
      else if (plank) { tq.setFromEuler(eu.set(.16, 0, 0)); sq.setFromAxisAngle(X, .02); tq.slerpQuaternions(bt, tq.clone(), plank); sq.slerpQuaternions(bs, sq.clone(), plank); }
      else if (fixed) { const F = s.foot?.[i] || [0, 0, 0], w = s.foot && s.emote ? ew : 1; v2.set(a * Math.abs(this.hx), this.hy, 0).applyQuaternion(body).add(pos); const to = v4.set(a * Math.abs(this.hx) + F[0] * k * w, F[1] * k * w + (s.up || 0) * k * ew * (s.up > .06 ? .85 : 0), F[2] * k * w); if (gy) to.applyAxisAngle(UP, gy); v5.copy(to).sub(v2).applyQuaternion(inv); const tgt = v5.clone(); v6.set(a * .22 + F[0], .1, 1); if (gy) v6.applyAxisAngle(UP, gy); const kn = bend(tq, tgt, this.th, this.lb, v6.applyQuaternion(inv).clone(), 1); sq.setFromAxisAngle(X, kn); }
      else { tq.copy(bq).multiply(bt).premultiply(inv); sq.copy(bs); } g.n.set(t, tq); g.n.set(sh, sq);
    }
    // голова смотрит вперёд, как бы ни гнулся корпус
    const hd = s.hd || [0, 0, 0], hq = new Q().setFromEuler(eu.set(hd[0] - rx * .7 + (this.act || this.dw > .3 || this.rw > .3 ? -this.h * .5 : 0), hd[1] - ry * .75 + (this.act ? this.tw * .8 : 0), hd[2] - rz * .6, 'YXZ')); g.n.set(J.head, hq.premultiply(B[1].q)); if (plank) g.n.get(J.head).premultiply(q1.setFromAxisAngle(X, -.7 * plank)); if (s.hidden) g.n.delete(J.head);
    // руки. Точка считается от середины плеч, оси фигуры; loc: оси тела
    const mid = new V(0, this.sy, 0).applyQuaternion(body).add(pos), pt = R => { const p = new V(R[0], R[1], R[2]).multiplyScalar(this.L); if (s.loc && ew > .5) p.applyQuaternion(body); else if (gy) p.applyAxisAngle(UP, gy); return p.add(mid); };
    const arm = (n, a, P, w, hint) => { const A = J['a' + n], F = J['f' + n], i = n === 'l' ? 2 : 4, S0 = v2.set(a * Math.abs(this.sx), this.sy, 0).applyQuaternion(body).add(pos), to = P.clone().sub(S0).applyQuaternion(inv), h = hint ? new V(...hint) : new V(a * (to.y > 0 ? .9 : .55), -1, -.3); if (hint && gy && !s.loc) h.applyAxisAngle(UP, gy); if (!(s.loc && ew > .5)) h.applyQuaternion(inv); const aq = new Q(), fl = bend(aq, to, this.a, this.b, h, -1), fq = new Q().setFromAxisAngle(X, fl); if (w < .999) { aq.slerpQuaternions(B[i].q, aq.clone(), w); fq.slerpQuaternions(B[i + 1].q, fq.clone(), w); } g.n.set(A, aq); g.n.set(F, fq); };
    const handAt = n => { const A = J['a' + n], i = n === 'l' ? 2 : 4, aq = g.n.get(A) || B[i].q, fq = g.n.get(J['f' + n]) || B[i + 1].q, q = new Q().copy(body).multiply(aq); return { p: new V(0, -this.a, 0).applyQuaternion(q).add(v2.copy(A.position).applyQuaternion(body)).add(pos).add(v3.set(0, -this.b, 0).applyQuaternion(q.multiply(fq))), q }; };
    if (plank) { for (const [n, a] of [['l', 1], ['r', -1]]) arm(n, a, new V(a * .3 * k, .03, mid.z + .02), plank, [a, .3, -.6]); }
    else { if (s.R && s.aR) arm('r', -1, pt(s.R), s.aR, s.eR); if (s.L && s.aL) arm('l', 1, pt(s.L), s.aL, s.eL); if (!s.R && this.gr) arm('r', -1, pt(HOLDS.thing.R), 1); if (s.emote && !s.R && !s.L) { /* руки как были */ } }
    // вещь в кисти
    if (this.grip) { const h = handAt('r'), D = new V(...(s.d || [0, 0, 1])), U = s.u ? new V(...s.u) : new V(0, 1, 0); if (gy) { D.applyAxisAngle(UP, gy); U.applyAxisAngle(UP, gy); } if (s.loc) { D.applyQuaternion(body); U.applyQuaternion(body); } const W = look(new Q(), D, U); if (s.roll) W.multiply(q1.setFromAxisAngle(v2.set(0, 0, 1), s.roll)); g.grip = h.q.clone().invert().multiply(W); if (s.sh) { h.p.x += Math.sin(this.t * 97) * s.sh * .4; }
      let P2 = null, w2 = 0; if (s.str && this.nock) { P2 = this.nock(); if (P2) { P2 = P2.clone().applyQuaternion(W).add(h.p); w2 = s.str; } } else if (s.sup) { P2 = new V(.05, -.07, -.01).multiplyScalar(k).applyQuaternion(W).add(h.p); w2 = s.sup; } else if (s.two != null && !this.em) { P2 = new V(0, this.gr.act === 'strum' ? .03 : this.gr.hold === 'gun2' ? .02 : 0, s.two * this.gk).applyQuaternion(W).add(h.p); w2 = s.tw ?? 1; } if (P2 && w2 > .02) arm('l', 1, P2, w2, [1, -.8, -.2]); }
  }
  commit() {
    const g = this.tg; if (!g.n || this.dead) return; this.f.body.quaternion.copy(g.q); this.f.body.position.copy(g.p); for (const [o, q] of g.n) o.quaternion.copy(q);
    if (this.grip && g.grip) { this.grip.position.set(0, -this.b, 0); this.grip.quaternion.copy(g.grip); } const s = this.f.J.skirt; if (s && g.n) { const q = g.n.get(this.f.J.tl), r = g.n.get(this.f.J.tr); if (q && r) { const e = Math.min(eu.setFromQuaternion(q, 'XYZ').x, eu.setFromQuaternion(r, 'XYZ').x), z = Math.max(eu.setFromQuaternion(q, 'XYZ').x, eu.setFromQuaternion(r, 'XYZ').x); s.rotation.x = Math.max(-1.3, (e + z) / 2); s.scale.z = 1 + Math.min(.9, (z - e) * .5); } }
  }
  // Кот: подпрыгивает, крутится, садится, ложится
  catStep(st, dt) { const E = this.em; if (!E) return; const w = this.ew, t = E.e.g === 'dance' ? clock() : E.t, g = this.tg, b = Math.abs(Math.sin(t * 6)), B = this.base, id = E.e.id, q = new Q(), p = B[0].p.clone(); let rx = 0, ry = 0, rz = 0, y = 0; if (id === 'flip') { const x = cl(E.t / 1.25); rx = -sm(x) * PI * 2; y = Math.sin(x * PI) * .55; } else if (id === 'wheel') { rz = sm(E.t / 1.5) * PI * 2; y = Math.sin(cl(E.t / 1.5) * PI) * .16; } else if (id === 'zen') y = .3 + Math.sin(t) * .04; else if (['sun', 'sit'].includes(id)) { y = -.08; } else if (E.e.g === 'dance') { y = b * .09; ry = Math.sin(t * 3) * .7; rz = Math.sin(t * 6) * .16; } else { rx = -.62; y = .07 + b * .03; }
    q.setFromEuler(eu.set(rx * w, ry * w, rz * w, 'YXZ')); g.q = q.multiply(B[0].q); p.y += y * w; g.p = p; g.n = new Map([[this.f.J.head, B[1].q]]); }
}
