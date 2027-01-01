// Езда по любой земле: физика тест-драйва (engine/drive) + столкновения с тем, что стоит вокруг. Без three.js.
// Метры, секунды, радианы; место техники = середина низа, перед +Z. Годится и для прогулки у дома, и для онлайн-мира.
import { Sim } from '../drive/sim.js';
import { model } from '../drive/model.js';
import { SURF, noise } from '../drive/places.js';
import { carOf, offset } from '../assets/format.js';
import { build } from '../cars/build.js';
const cl = (v, a, b) => Math.min(b, Math.max(a, v)), G = .2;
export const canRide = a => a?.kind === 'cars';
export const isJet = a => String(a?.data?.type || '')[0] === 'j';

// Места: руль первым, дальше пассажиры. p: таз человека в координатах вещи, м. k: 'car' полулёжа, 'moto' верхом
const seatCache = new Map();
export function seats(asset) {
  const key = JSON.stringify(asset.data); if (seatCache.has(key)) return seatCache.get(key); const o = offset(asset), S = .001, out = []; try { const c = structuredClone(asset.data); c.driverOn = 1; const b = build(c), m = b.parts.find(p => p.man), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; m.m[0].m.v.forEach((v, k) => { const i = k % 3; lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); }); const car = lo[0] > -250 || hi[0] < 250 || Math.abs(lo[0] + hi[0]) > 60, h = car ? [(lo[0] + hi[0]) / 2, hi[1] - 671, lo[2] + 467] : [(lo[0] + hi[0]) / 2, hi[1] - 754, lo[2] + 200], q = (x, y, z) => ({ p: [(x + o[0]) * S, (y + o[1]) * S, (z + o[2]) * S], k: car ? 'car' : 'moto' }); out.push(q(...h)); const L = b.d.seatsXZ; if (car && L?.length > 1) { const d = L.reduce((a, s) => Math.hypot(s[0] - h[0], s[1] - h[2] + 130) < Math.hypot(a[0] - h[0], a[1] - h[2] + 130) ? s : a); for (const s of L) if (s !== d) out.push(q(h[0] + s[0] - d[0], h[1], h[2] + s[1] - d[1])); } else if (!car) out.push(q(h[0], h[1] + 40, h[2] - 430)); } catch (e) { console.error(e); out.push({ p: [0, asset.size[1] * S * .45, 0], k: 'moto' }); }
  seatCache.set(key, out); return out;
}

export class Ride {
  // env: h(x,z) высота земли; surf(x,z) ключ SURF; hit(x,z,y0,y1) → мешает ли что-то в столбике; water: уровень воды или null; jet: техника на воде
  constructor(asset, env) {
    this.asset = asset; this.env = env; this.b = carOf(asset); const m = this.m = model(this.b); this.jet = m.kind === 'jet'; this.off = offset(asset).map(v => v / 1000); this.c = m.cg.map((v, i) => v + this.off[i]); const wy = env.water ?? 0; this.grid = new Map();
    const land = this.land = { p: { land: this.jet ? 0 : 1, water: this.jet ? 0 : null }, road: 'asphalt', h: (x, z) => this.h(x, z), surf: (x, z) => { const s = env.surf?.(x, z); return SURF[s] ? s : 'grass'; }, micro: (x, z, s) => { const r = SURF[s].rough; return r ? r * (noise(x * 1.9 + 5, z * 1.9) + .6 * noise(x * 5.3, z * 5.3 + 8)) : 0; }, sea: (x, z, t) => wy + .045 * Math.sin(x * .5 + t * 1.3) + .03 * Math.sin(z * .8 - t * 1.7 + x * .3) };
    this.sim = new Sim(m, land); const [w, h, l] = asset.size.map(v => v / 1000); this.w = w; this.l = l; this.tall = h; this.E = []; const X = w / 2 - .04, Z = l / 2 - .04, nx = Math.max(2, Math.ceil(w / .28)), nz = Math.max(3, Math.ceil(l / .3)); for (let i = 0; i <= nx; i++) for (const s of [1, -1]) this.E.push([-X + 2 * X * i / nx, s * Z, 0, -s]); for (let i = 1; i < nz; i++) for (const s of [1, -1]) this.E.push([s * X, -Z + 2 * Z * i / nz, -s, 0]); this.bump = 0;
  }
  // Земля под колёсами сглажена сеткой 20 см: бордюр превращается в короткий заезд
  at(i, j) { const k = (i + 40000) * 80001 + j; let v = this.grid.get(k); if (v === undefined) { if (this.grid.size > 50000) this.grid.clear(); this.grid.set(k, v = this.env.h(i * G, j * G)); } return v; }
  h(x, z) { const u = x / G, v = z / G, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (this.at(i, j) * (1 - a) + this.at(i + 1, j) * a) * (1 - b) + (this.at(i, j + 1) * (1 - a) + this.at(i + 1, j + 1) * a) * b; }
  fresh() { this.grid.clear(); }
  // Поставить: { p:[x,y,z] середина низа, r | q }. v: скорость вперёд
  place({ p, r, q }, v = 0) { const yaw = r ?? (q ? Math.atan2(2 * (q[0] * q[2] + q[1] * q[3]), 1 - 2 * (q[0] * q[0] + q[1] * q[1])) : 0), c = Math.cos(yaw), s = Math.sin(yaw), S = this.sim; S.reset(p[0] + this.c[0] * c + this.c[2] * s, p[2] - this.c[0] * s + this.c[2] * c, yaw, v); if (this.jet) S.p[1] += this.env.water ?? 0; else if (Math.abs(p[1] - (S.p[1] - this.m.cg[1])) < .5) S.p[1] = Math.max(S.p[1], p[1] + this.m.cg[1]); this.good = null; this.bump = 0; this.in({}); return this; }
  // steer: влево +1, gas и brake 0…1 (тормоз на месте включает задний ход), hand: ручник
  in({ steer = 0, gas = 0, brake = 0, hand = 0 }) { Object.assign(this.sim.in, { steer: cl(steer, -1, 1), thr: cl(gas, 0, 1), brk: cl(brake, 0, 1), hand, rev: brake > .1 ? 1 : 0 }); }
  step(dt) {
    dt = Math.min(dt, .05); const S = this.sim; this.bump *= .8; for (let left = dt; left > 1e-4;) { const d = Math.min(left, 1 / 90); S.step(d); this.collide(); left -= d; }
    if (!S.p.every(Number.isFinite) || S.p[1] < this.h(S.p[0], S.p[2]) - 4 && !this.jet) { const g = this.keep || { p: [0, 0, 0], r: 0 }; this.place(g); } else if (S.upside > 1.3) { const q = this.pose(); this.place({ p: q.p, r: q.r }); this.flip = 1; } else if (!this.hitN && Math.abs(S.roll) < .5) this.keep = this.pose();
  }
  collide() {
    const S = this.sim, e = this.env; if (!e.hit) return; let k = 0; for (let n = 0; n < 7; n++) {
      const yaw = S.yaw, c = Math.cos(yaw), s = Math.sin(yaw), ox = S.p[0] - this.c[0] * c - this.c[2] * s, oz = S.p[2] + this.c[0] * s - this.c[2] * c; let nx = 0, nz = 0, cx = 0, cz = 0, h = 0;
      for (const [x, z, a, b] of this.E) { const X = ox + x * c + z * s, Z = oz - x * s + z * c, y = this.jet ? e.water : this.h(X, Z); if (e.hit(X, Z, y + (this.jet ? .1 : .34), y + Math.min(1.5, Math.max(.7, this.tall)), this.jet)) { h++; nx += a * c + b * s; nz += -a * s + b * c; cx += X; cz += Z; } }
      if (!h) { if (!n) this.good = { p: [...S.p], q: [...S.q], R: S.R }; break; } k++; const l = Math.hypot(nx, nz); if (l < .25 || n === 6) { if (this.good) { S.p = [...this.good.p]; S.q = [...this.good.q]; S.R = S.mat(); } S.v = S.v.map(v => v * -.1); S.o = [0, 0, 0]; break; }
      nx /= l; nz /= l; cx /= h; cz /= h; S.p[0] += nx * .03; S.p[2] += nz * .03; const vn = S.v[0] * nx + S.v[2] * nz; if (vn < 0) { S.v[0] -= 1.18 * vn * nx; S.v[2] -= 1.18 * vn * nz; for (const i of [0, 2]) S.v[i] *= .96; S.o[1] = cl(S.o[1] + ((cz - S.p[2]) * nx - (cx - S.p[0]) * nz) * -vn * .35, -2.2, 2.2); this.bump = Math.max(this.bump, -vn); } }
    this.hitN = k;
  }
  get speed() { return this.sim.speed; }
  // Место вещи: то же, что у стоящей техники в veshchi.md и mir.md
  pose() { const S = this.sim, d = S.W(this.c), x = S.p[0] - d[0], y = S.p[1] - d[1], z = S.p[2] - d[2]; return { p: [x, y, z], q: [...S.q], r: S.yaw, v: S.speed, st: S.st, t: S.w.map(w => Math.round(w.t * 1000)) }; }
  rig() { return this.sim.pose(); }
  // Куда выйти: точки у борта, сначала со стороны водителя
  doors() { const q = this.pose(), c = Math.cos(q.r), s = Math.sin(q.r), X = this.w / 2 + .45, Z = this.l / 2 + .5; return [[X, 0], [-X, 0], [X, -.8], [-X, -.8], [0, -Z], [0, Z]].map(([x, z]) => [q.p[0] + x * c + z * s, q.p[1], q.p[2] - x * s + z * c]); }
}
