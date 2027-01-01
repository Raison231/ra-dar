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

// Места: руль первым, дальше пассажиры. p: таз человека в координатах вещи, м. k: поза из ui/walk/people.js
// 'drive' за рулём в кресле, 'pass' в кресле рядом, 'moto' верхом, 'sit' на подушке. r: куда смотрит, если не вперёд
const seatCache = new Map();
// Верх техники в точке x, z (мм, оси машины): есть ли на что сесть
function tops(b) { const T = []; for (const p of b.parts) if (!p.man) for (const { m } of p.m || []) { const { v, f } = m || {}; if (v) for (let i = 0; i < f.length; i += 3) { const q = [f[i] * 3, f[i + 1] * 3, f[i + 2] * 3]; T.push([v[q[0]], v[q[0] + 1], v[q[0] + 2], v[q[1]], v[q[1] + 1], v[q[1] + 2], v[q[2]], v[q[2] + 1], v[q[2] + 2]]); } } return (x, z) => { let y = -1e9; for (const t of T) { const d = (t[5] - t[8]) * (t[0] - t[6]) + (t[6] - t[3]) * (t[2] - t[8]); if (Math.abs(d) < 1e-6) continue; const u = ((t[5] - t[8]) * (x - t[6]) + (t[6] - t[3]) * (z - t[8])) / d, w = ((t[8] - t[2]) * (x - t[6]) + (t[0] - t[6]) * (z - t[8])) / d; if (u < 0 || w < 0 || u + w > 1) continue; y = Math.max(y, u * t[1] + w * t[4] + (1 - u - w) * t[7]); } return y; }; }
export function seats(asset) {
  const key = JSON.stringify(asset.data); if (seatCache.has(key)) return seatCache.get(key); const o = offset(asset), S = .001, out = [];
  try {
    const c = structuredClone(asset.data); c.driverOn = 1; const b = build(c), m = b.parts.find(p => p.man), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; m.m[0].m.v.forEach((v, k) => { const i = k % 3; lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); });
    const L = b.d.seatsXZ, car = !!L?.length, x0 = (lo[0] + hi[0]) / 2, h = car ? [x0, hi[1] - 671, lo[2] + 467] : [x0, hi[1] - 754, lo[2] + 200], add = (k, x, y, z, r) => out.push({ p: [(x + o[0]) * S, (y + o[1]) * S, (z + o[2]) * S], k, ...(r ? { r } : 0) }); add(car ? 'drive' : 'moto', ...h);
    if (car) { const D = L.reduce((a, s) => Math.hypot(s[0] - h[0], s[1] - h[2] + 130) < Math.hypot(a[0] - h[0], a[1] - h[2] + 130) ? s : a); for (const s of L.filter(s => s !== D).sort((a, b) => Math.abs(a[1] - D[1]) - Math.abs(b[1] - D[1]) || a[0] - b[0])) add('pass', h[0] + s[0] - D[0], h[1], h[2] + s[1] - D[1]); }
    { const w = b.parts.find(p => /^Рулевое колесо/.test(p.n)), g = b.parts.find(p => p.bar1), V = (w || g)?.m.flatMap(q => Array.from(q.m.v || [])), T = ([x, y, z]) => [(x + o[0]) * S, (y + o[1]) * S, (z + o[2]) * S]; if (V?.length) { let l = [1e9, 1e9, 1e9], u = [-1e9, -1e9, -1e9]; V.forEach((v, k) => { const i = k % 3; l[i] = Math.min(l[i], v); u[i] = Math.max(u[i], v); }); const c = T([(l[0] + u[0]) / 2, (l[1] + u[1]) / 2, (l[2] + u[2]) / 2]); if (w) out[0].hands = { c: b.d.hand?.length ? T(b.d.hand) : c, r: (u[0] - l[0]) / 2 * S * .92, a: Math.atan2(u[2] - l[2] - 30, u[1] - l[1]) }; else { let n = 0, y = 0, z = 0; for (let i = 0; i < V.length; i += 3) if (V[i] > u[0] - 70) { n++; y += V[i + 1]; z += V[i + 2]; } const q = T([u[0] - 62, y / n, z / n]); out[0].hands = { c: [c[0], q[1] + .012, T([0, 0, h[2]])[2] < q[2] ? (T(b.d.hand || [0, 0, (l[2] + u[2]) / 2])[2]) : q[2]], g: q[0] - c[0], z: 0, gz: q[2] }; } } }
    const t = tops(b), flat = (x, z, y0, y1) => { const a = [t(x, z), t(x, z + 90), t(x, z - 90), t(x + 110, z), t(x - 110, z)], lo = Math.min(...a), hi = Math.max(...a); return lo > y0 && hi < y1 && hi - lo < 130 ? hi : null; };
    if (String(asset.data.type) === 'jetboat') { // подушка на корме: спиной к рулю, ноги на площадке; диваны на носу, если они есть
      const zs = Math.min(...L.map(s => s[1])); for (let z = -b.L / 2 || -asset.size[2] / 2 - o[2]; z < zs - 500; z += 60) { const y = flat(-400, z, h[1] - 250, h[1] + 480); if (y != null && y - h[1] > 60 && flat(400, z, h[1] - 250, h[1] + 480) != null && t(-400, z - 480) < y - 250) { for (const x of [-400, 400]) add('sit', x, y + 70, z + 130, Math.PI); break; } }
      for (let z = zs + 1400; z < asset.size[2] / 2 - o[2] - 900; z += 60) { const y = flat(-385, z, h[1] - 420, h[1] - 60), f = t(0, z); if (y != null && f < y - 250 && f > -1e8 && flat(385, z, h[1] - 420, h[1] - 60) != null && t(0, z - 150) < y - 250) { add('sit', -430, y + 70, z + 60, Math.PI / 2); add('sit', 430, y + 70, z + 60, -Math.PI / 2); break; } }
    } else if (!car) { const y0 = t(0, h[2]); for (let k = 1; k < (asset.data.type === 'jet' ? 3 : 2); k++) { const z = h[2] - 430 * k, y = t(0, z), e = t(0, z - 70), ok = Math.abs(y - y0) < 160 && Math.abs(e - y0) < 160; if (k > 1 && !ok) break; add('moto', h[0], h[1] + (ok ? cl(y - y0, -60, 120) : 40), z); } }
  } catch (e) { console.error(e); if (!out.length) out.push({ p: [0, asset.size[1] * S * .45, 0], k: 'moto' }); }
  seatCache.set(key, out); return out;
}

// Куда водитель кладёт руки: { l, r } в осях фигуры (начало у таза). st: поворот колёс, рад, влево плюс
export function grips(s, st = 0, dy = .02) {
  const H = s?.hands; if (!H) return null; const P = (x, y, z) => [x - s.p[0], y - s.p[1] + dy, z - s.p[2]], [x, y, z] = H.c;
  if (H.g) { const c = Math.cos(st), n = Math.sin(st), d = H.gz - z; return { l: P(x + H.g * c + d * n, y, z - H.g * n + d * c), r: P(x - H.g * c + d * n, y, z + H.g * n + d * c) }; }
  const q = cl(st * 2.4, -1.1, 1.1), u = [Math.cos(H.a), Math.sin(H.a)], w = (k, t) => { const a = Math.cos(t) * H.r * k, b = Math.sin(t) * H.r; return P(x + a, y + b * u[0], z + b * u[1] - .03); }; return { l: w(1, .25 - q), r: w(-1, .25 + q) };
}

export class Ride {
  // env: h(x,z) высота земли; surf(x,z) ключ SURF; hit(x,z,y0,y1) → мешает ли что-то в столбике; water: уровень воды или null; jet: техника на воде
  constructor(asset, env) {
    this.asset = asset; this.env = env; this.b = carOf(asset); const m = this.m = model(this.b); this.jet = m.kind === 'jet'; if (m.eng?.cvt && !this.jet) { const f = m.ratio; m.ratio = g => f(g) * (g ? 1 : 2.3); m.eng = { ...m.eng, inertia: m.eng.inertia * .08 }; /* у скутерного мотора за вариатором стоит свой редуктор, без него машина не трогается */ } this.off = offset(asset).map(v => v / 1000); this.c = m.cg.map((v, i) => v + this.off[i]); const wy = env.water ?? 0; this.grid = new Map();
    const land = this.land = { p: { land: this.jet ? 0 : 1, water: this.jet ? 0 : null }, road: 'asphalt', h: (x, z) => this.h(x, z), surf: (x, z) => { const s = env.surf?.(x, z); return SURF[s] ? s : 'grass'; }, micro: (x, z, s) => { const r = SURF[s].rough; return r ? r * (noise(x * 1.9 + 5, z * 1.9) + .6 * noise(x * 5.3, z * 5.3 + 8)) : 0; }, sea: (x, z, t) => wy + .045 * Math.sin(x * .5 + t * 1.3) + .03 * Math.sin(z * .8 - t * 1.7 + x * .3) };
    this.sim = new Sim(m, land); const [w, h, l] = asset.size.map(v => v / 1000); this.w = w; this.l = l; this.tall = h; this.E = []; const X = w / 2 - .04, Z = l / 2 - .04, nx = Math.max(2, Math.ceil(w / .28)), nz = Math.max(3, Math.ceil(l / .3)); for (let i = 0; i <= nx; i++) for (const s of [1, -1]) this.E.push([-X + 2 * X * i / nx, s * Z, 0, -s]); for (let i = 1; i < nz; i++) for (const s of [1, -1]) this.E.push([s * X, -Z + 2 * Z * i / nz, -s, 0]); this.bump = 0;
  }
  // Земля под колёсами сглажена сеткой 20 см: бордюр превращается в короткий заезд
  at(i, j) { const k = (i + 40000) * 80001 + j; let v = this.grid.get(k); if (v === undefined) { if (this.grid.size > 50000) this.grid.clear(); const x = i * G, z = j * G, p = this.pl; this.grid.set(k, v = this.env.h(x, z, p ? p[1] + (x - p[0]) * p[3] + (z - p[2]) * p[4] + .4 : undefined)); } return v; }
  // Плоскость днища: под ней и ищем дорогу, поэтому в тоннеле машина не выскакивает на поверхность
  level() { const S = this.sim, d = S.W(this.c), x = S.p[0] - d[0], y = S.p[1] - d[1], z = S.p[2] - d[2], u = S.W([0, 1, 0]), k = u[1] > .6 ? 1 / u[1] : 0; if (this.py0 == null || Math.abs(y - this.py0) > .5) { this.py0 = y; this.grid.clear(); } this.pl = [x, y, z, -u[0] * k, -u[2] * k]; }
  h(x, z) { const u = x / G, v = z / G, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (this.at(i, j) * (1 - a) + this.at(i + 1, j) * a) * (1 - b) + (this.at(i, j + 1) * (1 - a) + this.at(i + 1, j + 1) * a) * b; }
  fresh() { this.grid.clear(); }
  // Поставить: { p:[x,y,z] середина низа, r | q }. v: скорость вперёд
  place({ p, r, q }, v = 0) { this.pl = [p[0], p[1], p[2], 0, 0]; this.grid.clear(); const yaw = r ?? (q ? Math.atan2(2 * (q[0] * q[2] + q[1] * q[3]), 1 - 2 * (q[0] * q[0] + q[1] * q[1])) : 0), c = Math.cos(yaw), s = Math.sin(yaw), S = this.sim; S.reset(p[0] + this.c[0] * c + this.c[2] * s, p[2] - this.c[0] * s + this.c[2] * c, yaw, v); if (this.jet) S.p[1] += this.env.water ?? 0; else if (Math.abs(p[1] - (S.p[1] - this.m.cg[1])) < .5) S.p[1] = Math.max(S.p[1], p[1] + this.m.cg[1]); this.good = null; this.bump = 0; this.py0 = null; this.level(); this.in({}); return this; }
  // steer: влево +1, gas и brake 0…1 (тормоз на месте включает задний ход), hand: ручник
  in({ steer = 0, gas = 0, brake = 0, hand = 0 }) { Object.assign(this.sim.in, { steer: cl(steer, -1, 1), thr: cl(gas, 0, 1), brk: cl(brake, 0, 1), hand, rev: brake > .1 ? 1 : 0 }); if (!gas && !brake && !hand && !this.jet) this.sim.in.brk = Math.abs(this.sim.speed) > 1.2 ? .14 : .35; /* отпустили газ: торможение двигателем, на месте не катится */ this.tc ??= 1; this.want = { thr: this.sim.in.thr, steer: this.sim.in.steer, hand }; }
  step(dt) {
    dt = Math.min(dt, .2); const S = this.sim; this.bump *= .8; for (let left = dt; left > 1e-4;) { const d = Math.min(left, 1 / 90); this.level(); this.assist(d); S.step(d); this.collide(); left -= d; }
    if (!S.p.every(Number.isFinite) || S.p[1] < this.h(S.p[0], S.p[2]) - 4 && !this.jet) { const g = this.keep || { p: [0, 0, 0], r: 0 }; this.place(g); } else if (S.upside > 1.3) { const q = this.pose(); this.place({ p: q.p, r: q.r }); this.flip = 1; } else if (!this.hitN && Math.abs(S.roll) < .5) this.keep = this.pose();
  }
  // Помощь водителю: палец даёт полный газ, поэтому на траве и песке не даём колёсам сорваться и ловим занос
  assist(d) {
    const S = this.sim, I = S.in; if (this.jet || !this.want) return; const g = this.want, s = S.slipD || 0; const lim = S.m.kind === 'bike' ? .09 : .13; this.tc = s > lim ? Math.max(.12, this.tc - d * 9 * (s - lim + .03)) : Math.min(1, this.tc + d * 1.5); I.thr = I.rev ? g.thr : g.thr * this.tc;
    const fx = S.R[2], fz = S.R[8], vx = S.v[0], vz = S.v[2], V = Math.hypot(vx, vz), f = vx * fx + vz * fz; let c = 0; if (S.m.kind !== 'bike' && V > 3 && f > 1) { const b = Math.atan2(vx * fz - vz * fx, f); c = Math.abs(b) > .035 ? cl(b * 1.5, -.5, .5) : 0; if (!g.hand) I.steer = cl(g.steer + c / (S.smax || .5), -1, 1); }
    if (g.hand || S.m.kind === 'bike' || V <= 3 || f <= 1) I.steer = g.steer; if (S.m.kind === 'bike' && V > 3) I.steer = cl(g.steer - S.o[1] * 1.2 * (1 - Math.abs(g.steer)) - Math.atan2(vx * fz - vz * fx, Math.max(1, f)) * -1.5 * (1 - Math.abs(g.steer)), -1, 1);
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
  pose() { const S = this.sim, d = S.W(this.c), x = S.p[0] - d[0], y = S.p[1] - d[1], z = S.p[2] - d[2]; return { p: [x, y, z], q: [...S.q], r: S.yaw, v: S.speed, st: S.st, t: this.trav() }; }
  // Колёса стоят на видимой дороге: шину в модели не сминаем, поэтому поднимаем колесо на её прогиб
  trav() { const S = this.sim, U = this.m.units, up = S.R[4]; return S.w.map((w, i) => { const u = U[i], c = w.c; let t = w.t; if (c && !this.jet && up > .5) { const d = this.h(c[0], c[2]) - (c[1] - u.r * up); if (d > 0) t += Math.min(d, .09) / up; } return Math.round(t * 1000); }); }
  rig() { const q = this.sim.pose(); q.t = this.trav(); return q; }
  // Куда выйти: точки у борта, сначала со стороны водителя
  doors() { const q = this.pose(), c = Math.cos(q.r), s = Math.sin(q.r), X = this.w / 2 + .45, Z = this.l / 2 + .5; return [[X, 0], [-X, 0], [X, -.8], [-X, -.8], [0, -Z], [0, Z]].map(([x, z]) => [q.p[0] + x * c + z * s, q.p[1], q.p[2] - x * s + z * c]); }
}
