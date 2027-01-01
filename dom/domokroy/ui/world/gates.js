// Ворота и калитка: столбы стоят, створки слушают open. Ноль узла посередине проёма на земле.
import * as T from '../../lib/three.module.min.js';
const M = {}, mat = (k, c, m = 0) => M[k] ||= new T.MeshStandardMaterial({ color: c, roughness: m ? .45 : .8, metalness: m }), bx = (g, w, h, d, x, y, z, m) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y + h / 2, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
export class Gate {
  constructor(o) {
    this.g = new T.Group(); this.o = o; const w = this.w = o.w || 4, h = this.h = o.h || 1.9, dk = mat('dk', 0x25292b, .6), wd = mat('wd', 0xa9784a), wd2 = mat('wd2', 0x9a6b40), st = mat('st', 0xb5aea1), two = o.t === 'swing'; this.k = o.open ? 1 : 0; this.L = [];
    for (const s of [-1, 1]) { bx(this.g, .3, h + .18, .3, s * (w / 2 + .15), 0, 0, st); bx(this.g, .38, .07, .38, s * (w / 2 + .15), h + .18, 0, dk); }
    const leaf = (W, x, s) => { const p = new T.Group(); p.position.x = x; const c = s * W / 2; bx(p, W - .02, .07, .05, c, .07, 0, dk); bx(p, W - .02, .07, .05, c, h - .1, 0, dk); for (const a of [-1, 1]) bx(p, .06, h - .1, .05, c + a * (W / 2 - .04), .07, 0, dk); const n = Math.max(4, Math.floor((h - .3) / .135)); for (let i = 0; i < n; i++) bx(p, W - .14, .115, .025, c, .17 + i * (h - .3) / n, 0, i % 2 ? wd : wd2); bx(p, .1, .03, .09, c + s * (W / 2 - .12), .98, .04, dk); this.g.add(p); this.L.push({ p, s, x, W }); };
    if (two) { leaf(w / 2, -w / 2, 1); leaf(w / 2, w / 2, -1); } else { leaf(w, -w / 2, 1); if (o.t === 'slide') { bx(this.g, w * 2 + .2, .04, .1, w / 2, 0, -.2, dk); this.L[0].p.position.z = -.22; } }
    this.pose(o); this.turn();
  }
  pose(o) { this.o = o; this.g.position.set(...o.p); this.g.rotation.y = o.r || 0; }
  turn() { const e = this.k * this.k * (3 - 2 * this.k); for (const l of this.L) if (this.o.t === 'slide') l.p.position.x = l.x + e * (l.W + .12); else l.p.rotation.y = l.s * e * 1.62; }
  tick(dt) { const t = this.o.open ? 1 : 0; if (this.k === t) return 0; this.k += Math.sign(t - this.k) * Math.min(Math.abs(t - this.k), dt / (this.o.t === 'slide' ? 1.5 : .9)); this.turn(); return 1; }
  // Мешающие коробки: [u0, v0, u1, v1, высота] в осях ворот
  boxes() { const w = this.w, h = this.h, B = [[-w / 2 - .3, -.15, -w / 2, .15, h], [w / 2, -.15, w / 2 + .3, .15, h]]; if (this.k < .6) B.push([-w / 2, this.o.t === 'slide' ? -.27 : -.05, w / 2, this.o.t === 'slide' ? -.17 : .05, h]); return B; }
  dispose() { this.g.traverse(o => o.geometry?.dispose()); this.g.removeFromParent(); }
}
