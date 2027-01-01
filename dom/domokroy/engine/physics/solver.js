// Твёрдые тела: вес, удары, трение, стопки, качение, плавание. Один расчёт для предметов, техники, людей и построек.
// Без three.js и страницы. Метры, секунды, кг. Шаг постоянный 1/60 с.
import { mat, rot, unrot, boxBox, ballBox, ballBall } from './collide.js';
const G = 9.81, H = 1 / 60, IT = 6, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(a[0], a[1], a[2]), cl = (v, a, b) => v < a ? a : v > b ? b : v;
export const turn = (q, w, t) => { const [x, y, z, s] = q, k = t / 2, n = [x + k * (w[0] * s + w[1] * z - w[2] * y), y + k * (w[1] * s + w[2] * x - w[0] * z), z + k * (w[2] * s + w[0] * y - w[1] * x), s + k * (-w[0] * x - w[1] * y - w[2] * z)], l = Math.hypot(...n) || 1; return n.map(v => v / l); };
export const yawQ = r => [0, Math.sin(r / 2), 0, Math.cos(r / 2)], yawOf = q => Math.atan2(2 * (q[3] * q[1] + q[0] * q[2]), 1 - 2 * (q[1] * q[1] + q[0] * q[0]));

// Тело. shape: { boxes: [[x0,y0,z0,x1,y1,z1]…] от середины низа, ball?: радиус, com, I: [x,y,z] на 1 кг, size } из shape.js
// k: 'dyn' живое, 'kin' ведут снаружи (человек, чужая вещь), 'car' ведут снаружи, но отдачу получает
export class Body {
  constructor(id, sh, { p, q, kg = 1, k = 'dyn', v = [0, 0, 0], w = [0, 0, 0], e = .12, mu = .55, rough = 0, sink = false, s = 1, cap = 0 } = {}) {
    Object.assign(this, { id, sh, kg, k, e, mu, rough, sink, s, cap, v: [...v], w: [...w], q: q ? [...q] : [0, 0, 0, 1], R: new Array(9), asleep: false, still: 0, jn: 0, W: new Array(9), pv: [0, 0, 0], pw: [0, 0, 0], touch: new Set(), moved: 0 });
    this.com = sh.com.map(x => x * s); this.B = sh.ball ? [] : sh.boxes.map(b => ({ l: [0, 1, 2].map(i => (b[i] + b[i + 3]) / 2 * s - this.com[i]), h: [0, 1, 2].map(i => Math.max(.004, (b[i + 3] - b[i]) / 2 * s)), c: [0, 0, 0], R: this.R })); for (const b of this.B) b.r = len(b.h); this.r = sh.ball ? sh.ball * s : 0; this.balls = sh.balls ? sh.balls.map(b => ({ l: [0, 1, 2].map(i => b[i] * s - this.com[i]), r: b[3] * s, c: [0, 0, 0] })) : null;
    this.pts = this.r ? [] : hull(this.B); this.rad = this.r || Math.max(...(this.balls ? this.balls.map(b => len(b.l) + b.r) : this.pts.map(len))); this.min = this.r || (this.balls ? .2 : Math.min(...[0, 1, 2].map(i => sh.size[i] * s / 2))); this.im = k === 'kin' ? 0 : 1 / kg; this.ii = k === 'kin' ? [0, 0, 0] : sh.I.map(x => 1 / Math.max(1e-5, x * kg * s * s)); this.c = [0, 0, 0]; this.place(p || [0, 0, 0], this.q);
  }
  // p: середина низа вещи, как в записи мира
  place(p, q = this.q) { this.q = [...q]; mat(this.q, this.R); const o = rot(this.R, this.com); this.c = [p[0] + o[0], p[1] + o[1], p[2] + o[2]]; this.sync(); }
  get p() { const o = rot(this.R, this.com); return [this.c[0] - o[0], this.c[1] - o[1], this.c[2] - o[2]]; }
  sync() {
    const R = mat(this.q, this.R), c = this.c; for (const b of this.B) { const o = rot(R, b.l); b.c[0] = c[0] + o[0]; b.c[1] = c[1] + o[1]; b.c[2] = c[2] + o[2]; } if (this.balls) for (const b of this.balls) { const o = rot(R, b.l); b.c = [c[0] + o[0], c[1] + o[1], c[2] + o[2]]; }
    const [a, b, d] = this.ii, W = this.W; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) W[i * 3 + j] = R[i] * a * R[j] + R[3 + i] * b * R[3 + j] + R[6 + i] * d * R[6 + j]; if (this.k === 'car') { W.fill(0); W[4] = b; }
  }
  // Габарит по осям мира
  ext() { if (this.r) return [this.r, this.r, this.r]; const o = [0, 0, 0]; for (const p of this.pts) { const w = rot(this.R, p); for (let i = 0; i < 3; i++) o[i] = Math.max(o[i], Math.abs(w[i])); } return o; }
  low() { if (this.r) return this.c[1] - this.r; let m = 1e9; for (const p of this.pts) m = Math.min(m, rot(this.R, p)[1]); return this.c[1] + m; }
  at(r) { return [this.v[0] + this.w[1] * r[2] - this.w[2] * r[1], this.v[1] + this.w[2] * r[0] - this.w[0] * r[2], this.v[2] + this.w[0] * r[1] - this.w[1] * r[0]]; }
  // Толчок J (кг·м/с) в точке
  hit(J, at) { if (!this.im) return; for (let i = 0; i < 3; i++) this.v[i] += J[i] * this.im; if (at) { const r = [at[0] - this.c[0], at[1] - this.c[1], at[2] - this.c[2]], t = cross(r, J), W = this.W; for (let i = 0; i < 3; i++) this.w[i] += W[i * 3] * t[0] + W[i * 3 + 1] * t[1] + W[i * 3 + 2] * t[2]; } this.wake(); }
  wake() { this.asleep = false; this.still = 0; this.slow = 0; }
}
// Отдача ведомой машине: мелочь почти не тормозит, тяжёлое останавливает по-настоящему
export const recoil = b => { let m = 0; for (const t of b.touch) m = Math.max(m, t.kg); return cl(m / b.kg * 1.5, .25, 1); };
// Точки, которыми тело касается земли: самые крайние из углов всех коробок
function hull(B) {
  const P = []; for (const b of B) for (let m = 0; m < 8; m++) P.push([0, 1, 2].map(i => b.l[i] + (m >> i & 1 ? 1 : -1) * b.h[i])); if (!P.length) return [[0, 0, 0]]; const o = new Set(), D = []; for (const y of [-1, 1]) for (let i = 0; i < 8; i++) { const a = i / 8 * 2 * Math.PI + .39; D.push([Math.cos(a), y * 1.5, Math.sin(a)], [Math.cos(a) * 1.5, y * .6, Math.sin(a) * 1.5]); } for (let k = 0; k < 3; k++) for (const g of [-1, 1]) for (const [u, v] of [[.2, .17], [-.2, .17], [.17, -.2], [-.17, -.2]]) { const d = [0, 0, 0]; d[k] = g; d[(k + 1) % 3] = u; d[(k + 2) % 3] = v; D.push(d); } for (const d of D) { let b = null, m = -1e9; for (const p of P) { const q = dot(p, d); if (q > m + 1e-6) { m = q; b = p; } } o.add(b); }
  const L = [], E = Math.min(.03, Math.max(...P.map(len)) * .12); for (const p of o) if (!L.some(q => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < E)) L.push(p); return L;
}

// env: { ground(x, z, y) → { y, n } | y, mu(x, z, y), point(x, y, z) → { d, n } | null (внутри дома или породы),
//        boxes(x, y, z, r, body) → [{ c, R, h, id }] неподвижные коробки рядом, water: уровень | null, ray(o, d, L) → { d, n } | null }
export class World {
  constructor(env) { this.env = env; this.L = new Map(); this.acc = 0; this.pairs = new Map(); this.stats = { n: 0, c: 0 }; this.onHit = null; this.onSleep = null; }
  add(b) { this.L.set(b.id, b); return b; }
  get(id) { return this.L.get(id); }
  del(id) { this.L.delete(id); for (const k of this.pairs.keys()) { const [a, b] = k.split('|'); if (a === id || b === id) this.pairs.delete(k); } }
  // Ведомых снаружи (машина, человек) проводим по пути кадра шаг за шагом: на медленном телефоне машина не проскочит сквозь вещь
  tick(dt) { this.acc = Math.min(this.acc + dt, H * (this.cap || 3) + 1e-4); const n = Math.floor(this.acc / H), K = n ? [...this.L.values()].filter(b => b.k !== 'dyn' && !b.far) : []; for (const b of K) { b.to = [...b.c]; if (!b.was || Math.hypot(b.was[0] - b.c[0], b.was[1] - b.c[1], b.was[2] - b.c[2]) > 4) b.was = b.to; } for (let i = 1; i <= n; i++) { for (const b of K) { for (let t = 0; t < 3; t++) b.c[t] = b.was[t] + (b.to[t] - b.was[t]) * i / n; b.sync(); } this.step(H); } this.acc -= n * H; for (const b of K) { b.was = b.to; b.c = [...b.to]; b.sync(); } return n; }
  step(h) {
    const all = [...this.L.values()], A = all.filter(b => b.k === 'dyn' && !b.asleep); if (!A.length && !all.some(b => b.k !== 'dyn' && !b.far && len(b.v) > .05)) { this.stats.n = 0; return; } let sp = 0; for (const b of A) sp = Math.max(sp, len(b.v) * h / Math.max(.03, b.min)); const n = cl(Math.ceil(sp / 1.2), 2, 4); for (const b of all) b.jn = 0; for (let i = 0; i < n; i++) this.sub(h / n, all); this.sleep(h); this.stats.n = A.length;
  }
  sub(h, all) {
    const E = this.env, C = [], wl = E.water; for (const b of all) if (b.k !== 'dyn') b.go = !b.far && len(b.v) > .05;
    for (const b of all) if (b.k === 'dyn' && !b.asleep) {
      b.v[1] -= G * h * (b.float ?? 1); let f = 0; if (wl != null && b.c[1] - b.rad < wl && !E.dry?.(b.c[0], b.c[1], b.c[2])) { const y = b.ext()[1]; f = cl((wl - b.c[1] + y) / (2 * y), 0, 1); b.v[1] += G * h * f * (b.sink ? .35 : 1.7); const k = 1 - Math.min(.5, f * h * 2.2); for (let i = 0; i < 3; i++) { b.v[i] *= k; b.w[i] *= k; } const up = [b.R[3], b.R[4], b.R[5]], t = cross(up, [0, 1, 0]); if (!b.sink && up[1] > -.2) for (let i = 0; i < 3; i++) b.w[i] += t[i] * f * h * 6; } b.wet = f;
      const kv = 1 - .03 * h, kw = 1 - .5 * h; for (let i = 0; i < 3; i++) { b.v[i] *= kv; b.w[i] *= kw; } const L = len(b.v); if (L > 45) b.v = b.v.map(x => x * 45 / L); const W = len(b.w); if (W > 30) b.w = b.w.map(x => x * 30 / W); b.touch.clear(); b.sup = 0; b.u = [...b.v];
    }
    // касания
    for (const b of all) { if (b.k !== 'dyn' || b.asleep) continue; this.statics(b, h, C); }
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j], da = a.k === 'dyn', db = b.k === 'dyn'; if (!da && !db || (da ? a.asleep : !a.go) && (db ? b.asleep : !b.go)) continue; const r = a.rad + b.rad + .02, x = a.c[0] - b.c[0], y = a.c[1] - b.c[1], z = a.c[2] - b.c[2]; if (x * x + y * y + z * z > r * r) continue; this.pair(a, b, C); }
    for (const c of C) this.prep(c, h); for (const c of C) this.warm(c);
    for (let t = 0; t < IT; t++) if (t & 1) for (let i = C.length - 1; i >= 0; i--) this.solve(C[i]); else for (const c of C) this.solve(c);
    // глубину убираем отдельно, чтобы стопка не подпрыгивала
    for (const b of all) { b.pv[0] = b.pv[1] = b.pv[2] = b.pw[0] = b.pw[1] = b.pw[2] = 0; } for (let t = 0; t < 3; t++) for (const c of C) this.push(c);
    const N = new Map(); for (const c of C) { if (c.j <= 0) continue; c.a.jn += c.j; c.b && (c.b.jn += c.j); (N.get(c.key) || N.set(c.key, []).get(c.key)).push(c); if (c.b) { c.a.touch.add(c.b); c.b.touch.add(c.a); } if (c.n[1] > .5) c.a.sup = 1; if (c.b && c.n[1] < -.5) c.b.sup = 1; } this.pairs = N;
    for (const c of C) if (!c.old && c.vn0 < -.9 && c.j > 0) this.onHit?.(c.a, c.b, c);
    for (const b of all) { if (b.k !== 'dyn' || b.asleep) continue; const d = len(b.v) * h; let k = 1; if (d > b.min * .9 && E.ray) { const u = b.v.map(x => x / (d / h)), q = E.ray(b.c, u, d + b.min * .5, b); if (q && q.d < d + b.min * .5) { k = Math.max(0, q.d - b.min * .5) / d; } } for (let i = 0; i < 3; i++) b.c[i] += b.v[i] * h * k + b.pv[i] * h; b.q = turn(b.q, [b.w[0] + b.pw[0], b.w[1] + b.pw[1], b.w[2] + b.pw[2]], h); b.sync(); }
    this.stats.c = C.length;
  }
  statics(b, h, C) {
    const E = this.env, put = (q, id, mu) => { if (q) for (const o of q) C.push({ a: b, b: null, key: b.id + '|' + id, sid: id, mu: Math.sqrt(b.mu * mu), ...o }); }, near = b.r ? [[0, -b.r, 0]] : b.pts;
    if (!b.near || Math.hypot(b.near.c[0] - b.c[0], b.near.c[1] - b.c[1], b.near.c[2] - b.c[2]) > .35 || b.near.v !== E.v) b.near = { c: [...b.c], v: E.v, L: E.boxes?.(b.c[0], b.c[1], b.c[2], b.rad + .45, b) || [], in: !!E.inner?.(b.c[0], b.c[1], b.c[2], b.rad + .45) };
    const g0 = []; for (const p of near) { const r = b.r ? p : rot(b.R, p), x = b.c[0] + r[0], y = b.c[1] + r[1], z = b.c[2] + r[2], g = E.ground(x, z, y), gap = y - g; if (gap < .02 + Math.max(0, -b.v[1] * h)) { const n = E.normal?.(x, z, y) || [0, 1, 0]; if (b.r) { const d = b.r - (b.c[1] - g) * n[1]; if (d > -.02) g0.push({ p: [b.c[0] - n[0] * b.r, b.c[1] - n[1] * b.r, b.c[2] - n[2] * b.r], n, d }); } else g0.push({ p: [x, y, z], n, d: -gap * n[1] }); } } if (g0.length) put(g0, 'g', E.mu?.(b.c[0], b.c[2], b.c[1]) ?? .7);
    if (b.near.in && E.point) { const L = [], P = b.r ? [[0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]].map(d => d.map(v => v * b.r)) : near; for (const p of P) { const r = b.r ? p : rot(b.R, p), x = b.c[0] + r[0], y = b.c[1] + r[1], z = b.c[2] + r[2], q = E.point(x, y, z, b); if (q) L.push({ p: [x, y, z], n: q.n, d: q.d }); } if (L.length) put(L, 'h', .6); }
    for (const s of b.near.L) { if (b.r) put(ballBox(b.c, b.r, s), s.id ?? 's', s.mu ?? .6); else for (const q of b.B) if ((q.c[0] - s.c[0]) ** 2 + (q.c[1] - s.c[1]) ** 2 + (q.c[2] - s.c[2]) ** 2 < (q.r + (s.r ||= len(s.h)) + .012) ** 2) put(boxBox(q, s), s.id ?? 's', s.mu ?? .6); }
  }
  pair(a, b, C) {
    if (a.k !== 'dyn') [a, b] = [b, a]; if (a.skip === b.id || b.skip === a.id) return; const o = [], mu = Math.sqrt(a.mu * b.mu), put = (q, f) => { if (q) for (const c of q) o.push(f ? { ...c, n: c.n.map(v => -v) } : c); };
    const sa = a.r ? [{ c: a.c, r: a.r }] : a.balls, sb = b.r ? [{ c: b.c, r: b.r }] : b.balls; if (sa && sb) for (const x of sa) for (const y of sb) put(ballBall(x.c, x.r, y.c, y.r)); else if (sa) for (const x of sa) for (const y of b.B) put(ballBox(x.c, x.r, y)); else if (sb) for (const y of sb) for (const x of a.B) put(ballBox(y.c, y.r, x), 1); else { const far = (q, c, r) => (q.c[0] - c[0]) ** 2 + (q.c[1] - c[1]) ** 2 + (q.c[2] - c[2]) ** 2 > (q.r + r + .012) ** 2, Y = b.B.length > 1 ? b.B.filter(y => !far(y, a.c, a.rad)) : b.B; if (Y.length) for (const x of a.B) { if (far(x, b.c, b.rad)) continue; for (const y of Y) if (!far(x, y.c, y.r)) put(boxBox(x, y)); } }
    // Вещь под бампером едущей машины толкаем вперёд, а не вдавливаем в дорогу
    if (b.k === 'car' && a.c[1] < b.c[1] + .1) { const l = Math.hypot(b.v[0], b.v[2]); if (l > 1) for (const c of o) if (Math.abs(c.n[1]) > .5) { c.n = [b.v[0] / l, 0, b.v[2] / l]; c.d = Math.min(c.d, .03); } }
    if (!o.length) return; if (o.length > 8) { o.sort((p, q) => q.d - p.d); o.length = 8; }
    // спящее просыпается, если его задели всерьёз
    for (const [x, y] of [[a, b], [b, a]]) if (x.k === 'dyn' && x.asleep && !y.far) { let vn = 0; for (const c of o) { const u = y.at([c.p[0] - y.c[0], c.p[1] - y.c[1], c.p[2] - y.c[2]]); vn = Math.max(vn, Math.abs(dot(u, c.n))); } if (vn > .12 && (y.cap ? y.cap * .016 > x.kg * .02 : y.kg * vn > x.kg * .015)) { x.wake(); this.onWake?.(x, y); } }
    for (const c of o) C.push({ a, b, key: a.id + '|' + b.id, mu, ...c });
  }
  prep(c, h) {
    const { a, b, n, p } = c, ra = c.ra = [p[0] - a.c[0], p[1] - a.c[1], p[2] - a.c[2]], rb = c.rb = b ? [p[0] - b.c[0], p[1] - b.c[1], p[2] - b.c[2]] : null, t1 = Math.abs(n[1]) > .7 ? [1, 0, 0] : [0, 1, 0], k = dot(t1, n); for (let i = 0; i < 3; i++) t1[i] -= n[i] * k; const l = len(t1); c.t = [t1.map(v => v / l)]; c.t.push(cross(n, c.t[0]));
    c.ma = a.k === 'dyn' && !a.asleep ? a.im : 0; c.mb = b && (b.k === 'car' || b.k === 'dyn' && !b.asleep) ? b.im : 0; const mass = d => { let m = c.ma + c.mb; if (c.ma) { const x = cross(ra, d), W = a.W; m += x[0] * (W[0] * x[0] + W[1] * x[1] + W[2] * x[2]) + x[1] * (W[3] * x[0] + W[4] * x[1] + W[5] * x[2]) + x[2] * (W[6] * x[0] + W[7] * x[1] + W[8] * x[2]); } if (c.mb) { const x = cross(rb, d), W = b.W; m += x[0] * (W[0] * x[0] + W[1] * x[1] + W[2] * x[2]) + x[1] * (W[3] * x[0] + W[4] * x[1] + W[5] * x[2]) + x[2] * (W[6] * x[0] + W[7] * x[1] + W[8] * x[2]); } return m > 0 ? 1 / m : 0; };
    c.mn = mass(n); c.mt = [mass(c.t[0]), mass(c.t[1])]; const vn = c.vn0 = dot(this.rel(c), n), e = Math.max(a.e, b ? b.e : 0) * (c.sid === 'g' ? .9 : 1); c.bias = vn < -.8 ? -e * vn : c.d < 0 ? c.d / h : 0; const pd = c.d - .004; c.pb = pd > 0 && !b?.cap ? Math.min(2.5, pd * .25 / h) : 0; c.pj = 0; c.j = 0; c.f = [0, 0]; c.max = b?.cap && !a.asleep ? b.cap * h : 1e9;
  }
  // Начать с прошлых усилий: стопка не проседает
  warm(c) {
    const { p, n } = c, old = this.pairs.get(c.key); if (old) { let m = null, d = .0016; for (const o of old) { if (o.used) continue; const q = (o.p[0] - p[0]) ** 2 + (o.p[1] - p[1]) ** 2 + (o.p[2] - p[2]) ** 2; if (q < d && dot(o.n, n) > .9) { d = q; m = o; } } if (m) { m.used = 1; c.old = 1; c.j = Math.min(m.j, c.max); c.f = [m.f[0], m.f[1]]; this.app(c, n, c.j); this.app(c, c.t[0], c.f[0]); this.app(c, c.t[1], c.f[1]); } }
  }
  rel(c) { const u = c.a.at(c.ra); if (c.b) { const v = c.b.at(c.rb); u[0] -= v[0]; u[1] -= v[1]; u[2] -= v[2]; } return u; }
  // Без новых массивов: эти три строки выполняются тысячи раз за кадр
  solve(c) { const o = c.j, j = cl(o + (c.bias - this.along(c, c.n)) * c.mn, 0, c.max); if (j !== o) { c.j = j; this.app(c, c.n, j - o); } const M = c.mu * c.j, f = c.f; for (let i = 0; i < 2; i++) { const o = f[i], n = cl(o - this.along(c, c.t[i]) * c.mt[i], -M, M); if (n !== o) { f[i] = n; this.app(c, c.t[i], n - o); } } }
  along(c, d) { const a = c.a, r = c.ra, v = a.v, w = a.w; let x = v[0] + w[1] * r[2] - w[2] * r[1], y = v[1] + w[2] * r[0] - w[0] * r[2], z = v[2] + w[0] * r[1] - w[1] * r[0]; if (c.b) { const r = c.rb, v = c.b.v, w = c.b.w; x -= v[0] + w[1] * r[2] - w[2] * r[1]; y -= v[1] + w[2] * r[0] - w[0] * r[2]; z -= v[2] + w[0] * r[1] - w[1] * r[0]; } return x * d[0] + y * d[1] + z * d[2]; }
  push(c) { if (!c.pb) return; const n = c.n, a = c.a, r = c.ra, v = a.pv, w = a.pw; let x = v[0] + w[1] * r[2] - w[2] * r[1], y = v[1] + w[2] * r[0] - w[0] * r[2], z = v[2] + w[0] * r[1] - w[1] * r[0]; if (c.b) { const r = c.rb, v = c.b.pv, w = c.b.pw; x -= v[0] + w[1] * r[2] - w[2] * r[1]; y -= v[1] + w[2] * r[0] - w[0] * r[2]; z -= v[2] + w[0] * r[1] - w[1] * r[0]; } const o = c.pj, j = Math.max(0, o + (c.pb - x * n[0] - y * n[1] - z * n[2]) * c.mn); if (j === o) return; c.pj = j; if (c.ma) this.kick(a, a.pv, a.pw, r, c.ma, n, j - o); if (c.mb && c.b.k === 'dyn') this.kick(c.b, c.b.pv, c.b.pw, c.rb, c.mb, n, o - j); }
  app(c, d, j) { if (c.ma) this.kick(c.a, c.a.v, c.a.w, c.ra, c.ma, d, j); if (c.mb) this.kick(c.b, c.b.v, c.b.w, c.rb, c.mb, d, -j); }
  kick(b, v, w, r, m, d, J) { v[0] += d[0] * J * m; v[1] += d[1] * J * m; v[2] += d[2] * J * m; const x = (r[1] * d[2] - r[2] * d[1]) * J, y = (r[2] * d[0] - r[0] * d[2]) * J, z = (r[0] * d[1] - r[1] * d[0]) * J, W = b.W; w[0] += W[0] * x + W[1] * y + W[2] * z; w[1] += W[3] * x + W[4] * y + W[5] * z; w[2] += W[6] * x + W[7] * y + W[8] * z; }
  // Улеглось: полсекунды почти не движется и стоит на чём-то. Касающиеся засыпают вместе
  sleep(h) {
    for (const b of this.L.values()) { if (b.k !== 'dyn' || b.asleep) continue; if (b.r && b.sup) { const k = 1 - Math.min(.5, h * (b.roll ?? .6)); for (let i = 0; i < 3; i++) b.w[i] *= k; b.v[0] *= k; b.v[2] *= k; } const s = len(b.v), w = len(b.w) * Math.min(1, b.rad); b.slow = s < .35 && w < .7 ? Math.min(8, (b.slow || 0) + h) : Math.max(0, (b.slow || 0) - h * 4); if (b.sup && !b.r && s < .25 && w < .4) { const k = 1 - (4 + 2 * b.slow) * h; for (let i = 0; i < 3; i++) { b.v[i] *= k; b.w[i] *= k; } } const o = b.an, dq = o ? 1 - Math.abs(b.q[0] * o.q[0] + b.q[1] * o.q[1] + b.q[2] * o.q[2] + b.q[3] * o.q[3]) : 1; if (o && s < .3 && w < .5 && (b.sup || b.wet > .1) && Math.hypot(b.c[0] - o.c[0], b.c[1] - o.c[1], b.c[2] - o.c[2]) < .007 * (1 + b.slow) && dq * b.rad < 4e-5 * (1 + b.slow) ** 2) b.still += h; else { b.an = { c: [...b.c], q: [...b.q] }; b.still = 0; } }
    for (const b of this.L.values()) if (b.k === 'dyn' && !b.asleep && b.still > .45 && ![...b.touch].some(t => t.k === 'dyn' && !t.asleep && t.still < .15)) { b.asleep = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; this.onSleep?.(b); }
  }
}
export { unrot, rot, mat };
