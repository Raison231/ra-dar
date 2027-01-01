// Техника на ходу: живая модель (колёса, руль, подвеска) и люди на местах. Место = середина низа, метры.
import * as T from '../../lib/three.module.min.js';
import { Car } from '../drive/car.js';
import { carOf, offset } from '../../engine/assets/format.js';
import { seats, grips } from '../../engine/ride/ride.js';
const Q = new T.Quaternion(), V = new T.Vector3(), ONE = new T.Vector3(1, 1, 1);
export class RideCar {
  constructor(asset, parent) { this.asset = asset; this.g = new T.Group(); this.g.matrixAutoUpdate = false; this.car = new Car(carOf(asset)); const o = offset(asset); this.car.g.position.set(o[0] / 1000, o[1] / 1000, o[2] / 1000); this.g.add(this.car.g); this.men = new Map(); parent?.add(this.g); }
  get seats() { return this.sl ||= seats(this.asset); }
  // q: { p, q | r }; rig: состояние для колёс и руля (Ride.rig()), не обязательно
  set(q, rig) { if (q.q) Q.set(...q.q); else Q.setFromAxisAngle(V.set(0, 1, 0), q.r || 0); this.g.matrix.compose(V.set(...q.p), Q, ONE); this.g.matrixWorldNeedsUpdate = true; if (rig) this.car.pose(rig); }
  // Чужая машина: колёса крутим по скорости. s: { v, st, t }
  roll(s, dt) { this.a = (this.a || 0) + (s.v || 0) * dt / .3; const n = this.car.b.parts.filter(p => p.t === 'wheel').length || 4; this.car.pose({ t: s.t || [], steer: s.st || 0, wheel: Array(Math.max(n, 4)).fill(this.a) }); }
  // Посадить фигуру из ui/walk/people.js на место i. null: освободить
  sit(i, man) { const old = this.men.get(i); if (old && old !== man) { old.g.removeFromParent(); old.g.scale.setScalar(1); old.g.rotation.set(0, 0, 0); this.men.delete(i); } if (!man) return; const s = this.seats[i] || this.seats[0]; this.men.set(i, man); this.g.add(man.g); const cat = man.H < .5; man.g.position.set(s.p[0], s.p[1] - (cat ? .1 : .02), s.p[2] + (cat ? .1 : 0)); man.g.rotation.set(0, s.r || 0, 0); man.g.visible = true; for (let k = 0; k < 20; k++) man.pose({ k: cat ? 'sit' : s.k, hands: i || cat ? null : grips(s) }, 0, .1); }
  pose(t, dt, st = 0) { for (const [i, m] of this.men) m.pose({ k: m.H < .5 ? 'sit' : (this.seats[i] || this.seats[0]).k, st: i ? 0 : st, hands: i || m.H < .5 ? null : grips(this.seats[0], st) }, t, dt); }
  eye(i = 0) { const s = this.seats[i] || this.seats[0], m = this.men.get(i), H = m ? m.H : 1.7; return V.set(s.p[0], s.p[1] + (H < .5 ? .15 : H * .395), s.p[2] + (s.k === 'moto' ? .22 : s.k === 'sit' ? 0 : -.12)).applyMatrix4(this.g.matrix).clone(); }
  dispose() { for (const i of [...this.men.keys()]) this.sit(i, null); this.car.dispose(); this.g.removeFromParent(); }
}
// Камера за техникой. look: { yaw, pit, hold } что повернул палец; ray(from, dir, max) → сколько свободно, м
export class RideCam {
  constructor() { this.yaw = null; }
  tick(cam, rc, q, dt, { first = false, look, zoom = 1, ray }) {
    const e = k => 1 - Math.exp(-dt * k), rev = q.v < -1.2; look.hold = Math.max(0, (look.hold || 0) - dt); if (!look.hold && Math.abs(q.v) > 1) { look.yaw += (0 - look.yaw) * e(2.5); look.pit += (0 - look.pit) * e(2); }
    if (first) { const p = rc.eye(0), f = new T.Vector3(0, 0, 1).transformDirection(rc.g.matrix), y = Math.atan2(f.x, f.z) + Math.PI + look.yaw; cam.near = .05; cam.position.copy(p); cam.rotation.set(Math.asin(Math.max(-1, Math.min(1, f.y))) + look.pit, y, 0, 'YXZ'); this.yaw = q.r; return; }
    const t = q.r + (rev ? 0 : 0); if (this.yaw == null) this.yaw = t; this.yaw += Math.atan2(Math.sin(t - this.yaw), Math.cos(t - this.yaw)) * e(4.2); const a = this.yaw + Math.PI + look.yaw, L = rc.asset.size[2] / 1000, h = rc.asset.size[1] / 1000, c = [q.p[0], q.p[1] + h * .72, q.p[2]], p = Math.max(-.05, Math.min(1.25, .24 + look.pit)), d = [Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p)], want = (L * 1.1 + 2.1 + Math.min(2, Math.abs(q.v) * .09)) * zoom; let D = want; if (ray) D = Math.max(1.1, Math.min(want, ray(c, d, want) - .15)); this.d = this.d == null ? D : this.d + (D - this.d) * e(D < this.d ? 18 : 3); cam.near = .08; cam.position.set(c[0] + d[0] * this.d, c[1] + d[1] * this.d, c[2] + d[2] * this.d); cam.lookAt(c[0], c[1] + .25, c[2]);
  }
}
// Гудок и короткий удар
export function beep(ctx, hit) { if (!ctx) return; const t = ctx.currentTime, g = ctx.createGain(); g.connect(ctx.destination); if (hit) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(40, t + .18); g.gain.setValueAtTime(Math.min(.5, hit * .1), t); g.gain.exponentialRampToValueAtTime(.001, t + .22); o.connect(g); o.start(t); o.stop(t + .24); return; } g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(.16, t + .02); g.gain.setValueAtTime(.16, t + .34); g.gain.linearRampToValueAtTime(.0001, t + .42); for (const f of [415, 523]) { const o = ctx.createOscillator(); o.type = 'square'; o.frequency.value = f; const q = ctx.createBiquadFilter(); q.type = 'lowpass'; q.frequency.value = 1700; o.connect(q).connect(g); o.start(t); o.stop(t + .44); } }
