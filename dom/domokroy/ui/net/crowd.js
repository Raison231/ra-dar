// Чужие игроки в сцене: фигурка в своём цвете, имя и чем занят, предмет в руках; у креатора метка на земле. Метры.
import * as T from '../../lib/three.module.min.js';
import { figure, whoOf } from '../walk/people.js';

function label(text, sub, color) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), k = 2, F = s => `600 ${s * k}px Onest,system-ui,sans-serif`; x.font = F(30); const cut = (s, w) => { while (s.length > 1 && x.measureText(s).width > w) s = s.slice(0, -2) + '…'; return s; }; text = cut(text, 380 * k); const w1 = x.measureText(text).width; x.font = F(21); sub = sub ? cut(sub, 400 * k) : ''; const w2 = sub ? x.measureText(sub).width : 0, W = Math.ceil(Math.max(w1 + 34 * k, w2) + 36 * k), H = (sub ? 80 : 50) * k; c.width = W; c.height = H;
  x.fillStyle = 'rgba(16,24,20,.78)'; x.beginPath(); x.roundRect(0, 0, W, H, 24 * k); x.fill(); x.fillStyle = color; x.beginPath(); x.arc((W - w1) / 2 - 2 * k, 26 * k, 8 * k, 0, 7); x.fill(); x.fillStyle = '#fff'; x.textBaseline = 'middle'; x.font = F(30); x.fillText(text, (W - w1) / 2 + 14 * k, 27 * k); if (sub) { x.font = F(21); x.fillStyle = '#cfe0d6'; x.fillText(sub, (W - w2) / 2, 59 * k); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const s = new T.Sprite(new T.SpriteMaterial({ map: t, depthTest: false, transparent: true, toneMapped: false, fog: false })); s.renderOrder = 50; s.userData.k = [W / H, sub ? 1.6 : 1]; return s;
}
const drop = (o, own = 1) => o?.traverse(m => { m.geometry?.dispose(); if (own) for (const a of [].concat(m.material || [])) { a.map?.dispose(); a.dispose(); } });
const UP = new T.Vector3(0, 1, 0), V = new T.Vector3();

export class Crowd {
  /* hold(h) → Object3D: предмет в руке; seat(id, n, obj) → [x,y,z] место в машине; node(id) → узел машины */
  constructor(scene, net, { hold, seat, node } = {}) { Object.assign(this, { scene, net, hold, seat, node }); this.g = new T.Group(); this.g.name = 'people'; scene.add(this.g); this.M = new Map(); this.t = 0; this.off = [net.on('leave', p => this.rm(p.id)), net.on('reset', () => { for (const id of [...this.M.keys()]) if (!net.players.has(id)) this.rm(id); })]; }
  rm(id) { const m = this.M.get(id); if (!m) return; this.M.delete(id); m.g.removeFromParent(); drop(m.fig?.g, 0); drop(m.lab); drop(m.cur); }
  mk(p) { const m = { g: new T.Group(), who: null, pos: new T.Vector3(), sp: 0, first: true }; this.g.add(m.g); this.M.set(p.id, m); return m; }
  body(m, p, s) { const w = s.w || 'nika'; if (m.who === w) return; if (m.fig) { m.fig.g.removeFromParent(); drop(m.fig.g, 0); } m.who = w; const W = whoOf(w), c = new T.Color(p.color).getHex(); m.fig = figure(W.cat ? W : { ...W, top: c }); m.fig.g.traverse(o => { if (o.isMesh) o.castShadow = true; }); m.g.add(m.fig.g); m.h = W.h / 1000; m.item = undefined; }
  cursor(m, p) { if (m.cur) return; const c = new T.Color(p.color), g = m.cur = new T.Group(), mat = new T.MeshBasicMaterial({ color: c, transparent: true, opacity: .85, depthWrite: false, toneMapped: false }); const r = new T.Mesh(new T.RingGeometry(.55, .75, 40).rotateX(-Math.PI / 2), mat), k = new T.Mesh(new T.ConeGeometry(.28, .7, 24).rotateX(Math.PI).translate(0, 1.3, 0), mat.clone()); r.position.y = .06; g.add(r, k); g.userData.k = k; m.g.add(g); }
  tick(dt, camera) {
    this.t += dt; const mine = this.net.seatOf(); for (const p of this.net.players.values()) {
      const s = this.net.at(p.id); if (!s) continue; const m = this.M.get(p.id) || this.mk(p), ride = this.net.seatOf(p.id), god = s.m === 'god' && !ride; m.g.visible = !p.away || !!ride; let top = 2;
      const sub = p.away ? 'не на связи' : p.doing?.t || '', key = p.name + '|' + sub; if (m.key !== key) { m.key = key; if (m.lab) { m.lab.removeFromParent(); drop(m.lab); } m.lab = label(p.name, sub, p.color); m.g.add(m.lab); }
      if (god) { this.cursor(m, p); m.cur.visible = true; if (m.fig) m.fig.g.visible = false; const c = Array.isArray(s.c) ? s.c : s.p; m.g.position.set(c[0], c[1], c[2]); m.g.quaternion.identity(); m.cur.userData.k.position.y = Math.sin(this.t * 3) * .12; top = 2.2; }
      else { if (m.cur) m.cur.visible = false; this.body(m, p, s); const f = m.fig; f.g.visible = true; let k = 'stand', sp = 0;
        if (ride) { const n = this.node?.(ride.id), o = this.net.objects.get(ride.id), q = this.seat?.(ride.id, ride.seat, o) || guess(o, ride.seat); if (n) { n.updateWorldMatrix(true, false); m.g.position.copy(n.localToWorld(V.set(q[0], q[1], q[2]))); n.getWorldQuaternion(m.g.quaternion); this.g.worldToLocal(m.g.position); } else m.g.position.set(s.p[0], s.p[1], s.p[2]); k = m.h > .5 && q.k || 'sit'; }
        else { m.g.position.set(s.p[0], s.p[1], s.p[2]); m.g.quaternion.setFromAxisAngle(UP, s.r || 0); const d = m.first ? 0 : Math.hypot(s.p[0] - m.pos.x, s.p[2] - m.pos.z) / Math.max(dt, .004); m.sp += ((d > 20 ? 0 : d) - m.sp) * Math.min(1, dt * 9); sp = m.sp; k = ['sit', 'lie', 'swim', 'climb', 'fall'].includes(s.a) ? s.a : s.a === 'jump' ? 'fall' : sp > .15 ? 'walk' : 'stand'; }
        m.pos.set(s.p[0], s.p[1], s.p[2]); m.first = false; f.pose({ k, sp, look: 0 }, this.t, dt); this.carry(m, s.hold); if (m.held && !ride && f.J.ar) { f.J.ar.rotation.x = -1.15; f.J.fr.rotation.x = -.35; } top = (ride ? m.h * .78 : m.h) + .28; }
      /* подпись: вблизи как живая, вдали не мельче читаемого и не на весь экран */
      const L = m.lab, d = camera.position.distanceTo(V.copy(m.g.position).setY(m.g.position.y + top)), h = Math.min(Math.max(.2, d * .028), 2.4) * L.userData.k[1]; L.scale.set(h * L.userData.k[0], h, 1); L.position.set(0, top + h / 2, 0); L.visible = d < 260 && d > .8 && !(ride && d < 12 && mine?.id === ride.id);
    }
  }
  carry(m, h) { const key = h ? typeof h === 'string' ? h : JSON.stringify(h) : ''; if (m.item === key) return; m.item = key; m.held?.removeFromParent(); m.held = null; if (!key || !this.hold || !m.fig.J.fr) return; Promise.resolve(this.hold(h)).then(o => { if (!o || m.item !== key || !this.g.parent) return; m.held = o; const w = new T.Group(); w.position.y = -.25 * m.h / 1.75; w.rotation.x = 1.5; w.add(o); m.held = w; m.fig.J.fr.add(w); }).catch(e => console.error(e)); }
  dispose() { for (const f of this.off) f(); for (const id of [...this.M.keys()]) this.rm(id); this.g.removeFromParent(); }
}
const guess = (o, n) => { const [w, h] = o?.size || [1.6, 1.4, 3]; return [n === 0 && (o?.seats || 1) < 2 ? 0 : (n % 2 ? -1 : 1) * w * .22, h * .3, -Math.floor(n / 2) * .85]; };
