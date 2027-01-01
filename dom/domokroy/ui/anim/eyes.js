// Вид из глаз: свои предплечья и кисти, вещь в них, те же удары, что видят друзья со стороны
import * as T from '../../lib/three.module.min.js';
import { HOLDS } from '../../engine/anim/hold.js';
import { frame } from '../../engine/anim/acts.js';
import { look } from './rig.js';
const V = T.Vector3, UP = new V(0, 1, 0), lerp = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); }, q = new T.Quaternion(), q2 = new T.Quaternion(), d1 = new V(), d2 = new V(), d3 = new V();
// Точка у плеч → точка перед глазами: в кадре помещается и замах, и удар
const see = (R, kx) => [Math.max(-.36, R[0] * .55 - .12) * kx, R[1] * .3 - .09, .52 + R[2] * .3];
export class Eyes {
  constructor(hh) { this.hh = hh; this.R = new T.Group(); this.L = new T.Group(); this.Ru = new T.Group(); this.Lu = new T.Group(); hh.add(this.R, this.L, this.Ru, this.Lu); this.key = ''; }
  // Предплечья берём у самого персонажа: рукав, перчатка и часы те же
  skin(man) { const k = ['fr', 'fl', 'ar', 'al'].map(n => man.J[n]?.children.filter(o => !o.userData.grip).map(o => o.uuid).join()).join('|'); if (k === this.key) return; this.key = k; for (const [g, n] of [[this.R, 'fr'], [this.L, 'fl'], [this.Ru, 'ar'], [this.Lu, 'al']]) { g.clear(); for (const o of man.J[n]?.children || []) if (!o.userData.grip && o !== man.J.fr && o !== man.J.fl) { const c = o.clone(); c.traverse(m => { m.castShadow = false; m.frustumCulled = false; }); g.add(c); } } }
  // Кисть в точке hand, локоть в сторону el, плечо уходит за нижний край кадра
  arm(g, u, hand, el, b, a) { d1.set(...el).sub(hand).normalize(); g.position.copy(hand).addScaledVector(d1, b); g.quaternion.setFromUnitVectors(UP, d1); d2.set(el[0] * 1.5, el[1] * 1.9, el[2] - .1).sub(g.position).normalize(); u.position.copy(g.position).addScaledVector(d2, a); u.quaternion.setFromUnitVectors(UP, d2); g.visible = u.visible = true; }
  hide() { for (const g of [this.R, this.L, this.Ru, this.Lu]) g.visible = false; }
  tick(rig, held, man, t, walk) {
    this.skin(man); const hp = this.hh.position, base = [-hp.x, hp.y, -hp.z], rel = P => P.map((v, i) => v - base[i]), G = rig.gr; let H = G ? HOLDS[G.hold] : null; const f = H?.fp || [0, -.12, 0, 0, 0, 1]; let P = [f[0], f[1], f[2]], D = [f[3], f[4], f[5]], U = [0, 1, 0], roll = 0, L = null, lw = 0, two = G?.two != null && H?.two ? 1 : 0, str = 0, show = !!held;
    const kx = Math.max(.42, Math.min(1, hp.x / .3)), side = G && !G.u?.str && ['shaft', 'blade', 'guard'].includes(G.hold), over = (k, a, w) => { const Z = rel(see(k.R, kx)); P = lerp(P, Z, w); D = lerp(D, side ? [k.d[0] + .42, k.d[1] + .26, k.d[2]] : k.d, w); if (k.u) U = lerp(U, k.u, w); roll += ((a.roll || 0) - roll) * w; if (k.L) { L = rel(see(k.L, kx)); lw = w; } if (a.two || !a.k && G?.two != null) two = Math.max(two, w); show = show || w > .02; };
    const go = walk ? Math.min(1, rig.sp / 4) : 0, ph = rig.f.ph || 0; P = [P[0] + Math.sin(ph) * .018 * go, P[1] + Math.abs(Math.cos(ph)) * .022 * go + Math.sin(t * 1.6) * .003, P[2]];
    if (rig.rw > 0 && rig.lastRun) { const k = rig.lastRun.f(rig.lastRun.t); over(k, {}, sm(rig.rw)); if (k.sh) P = P.map(v => v + (Math.random() - .5) * k.sh * rig.rw); }
    if (rig.dw > .01) { const s = rig.fpDraw(); if (s) { over(s.k, s.a, rig.dw); if (s.a.draw === 'str') str = rig.dw; } } if (rig.act) { const a = rig.act, k = frame(a.a, Math.min(1, a.t / a.T)); over(k, a.a, sm(a.w)); if (a.a.beat) { L = [.12, .05 + Math.sin(a.t / a.T * Math.PI) * .12, .1]; lw = 1; } if (a.a.sup) { two = 0; } if (a.a.draw === 'str') str = 0; }
    look(q, d1.set(...D), d2.set(...U)); if (roll) q.multiply(q2.setFromAxisAngle(d3.set(0, 0, 1), roll)); const p = new V(...P); if (held) { held.position.copy(p); held.quaternion.copy(q); } this.hide(); if (rig.cat) return; const b = rig.b;
    if (show) this.arm(this.R, this.Ru, p, [-.2, -.62, -.42], b, rig.a); let l = null; if (str > .05 && rig.nock) { const n = rig.nock(); if (n) l = n.clone().applyQuaternion(q).add(p); } else if (two > .3 && G?.two != null) { l = new V(0, G.hold === 'gun2' ? .02 : 0, G.two * rig.gk).applyQuaternion(q).add(p); } else if (L && lw > .05) l = new V(...lerp([.5, -.7, -.1], L, sm(lw))); if (l) this.arm(this.L, this.Lu, l, [.72, -.6, -.3], b, rig.a);
  }
  off() { for (const g of [this.R, this.L, this.Ru, this.Lu]) g.removeFromParent(); }
}
