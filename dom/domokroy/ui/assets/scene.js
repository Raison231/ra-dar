// Все вещи проекта одним слоем: участок, дом изнутри, съёмка, страница проекта. Метры, координаты участка
import * as T from '../../lib/three.module.min.js';
import { assetNode } from './node.js';
import { keyOf } from '../../engine/assets/format.js';
import { where, settle, ground, clean } from '../../engine/assets/things.js';
const S = .001, D = Math.PI / 180;
export class Things {
  constructor(parent = null, { live = false, onReady = null } = {}) { this.g = new T.Group(); this.g.name = 'things'; this.live = live; this.onReady = onReady; this.m = new Map(); this.run = 0; parent?.add(this.g); }
  // settle: дом мог измениться, вещи снова встают на свои поверхности. ready: обещание, что всё построено
  set(P, B, { h = null, fix = true } = {}) {
    if (P) clean(P); this.P = P; this.B = B; this.h = h; const L = (P?.things?.list || []).filter(q => !q.off && P.things.assets?.[q.a]), ids = new Set(L.map(q => q.id)); if (fix && B && L.length) try { settle(P, B); } catch (e) { console.error(e); }
    for (const [id, o] of this.m) if (!ids.has(id)) this.drop(id, o); const keys = new Map(), todo = [];
    for (const q of L) { const a = P.things.assets[q.a]; if (!keys.has(q.a)) keys.set(q.a, keyOf(a)); const k = keys.get(q.a); let o = this.m.get(q.id); if (!o || o.key !== k) { const box = new T.Group(); box.userData.place = q.id; this.g.add(box); const was = o; o = { key: k, box, node: null, a, was }; this.m.set(q.id, o); todo.push(o); } this.pose(o, q); }
    const n = ++this.run; return this.ready = (async () => { for (const o of todo) { if (!o.box.parent) continue; await new Promise(r => setTimeout(r)); try { const node = await assetNode(o.a, { live: this.live }); if (!o.box.parent) { node.dispose(); continue; } o.node = node; o.box.add(node.g); } catch (e) { console.error('Вещь не построилась:', e); } if (o.was) { this.free(o.was); o.was = null; } this.onReady?.(); } return n === this.run; })();
  }
  pose(o, q) { const w = where(q, this.B), y = !q.mod && this.h ? this.h(w.x * S, w.z * S) + (q.y || 0) * S : w.y * S; o.box.position.set(w.x * S, y, w.z * S); o.box.rotation.set(0, w.rot * D, 0); if (!q.mod && !q.pin && o.a.kind === 'cars' && this.B?.T && !this.B.T.flat) this.lean(o, w, y); o.box.scale.setScalar(w.k); o.box.updateMatrixWorld(true); }
  // Машина на склоне стоит по земле: высоты под четырьмя краями дают наклон
  lean(o, w, y) { const a = w.rot * D, c = Math.cos(a), s = Math.sin(a), h = this.h || ((x, z) => ground(this.B, x / S, z / S) * S), X = o.a.size[0] * S * .42 * w.k, Z = o.a.size[2] * S * .36 * w.k, x = w.x * S, z = w.z * S, f = h(x + s * Z, z + c * Z), b = h(x - s * Z, z - c * Z), l = h(x + c * X, z - s * X), r = h(x - c * X, z + s * X), ex = new T.Vector3(c * 2 * X, l - r, -s * 2 * X).normalize(), ez = new T.Vector3(s * 2 * Z, f - b, c * 2 * Z).normalize(), ey = ez.clone().cross(ex).normalize(); ez.crossVectors(ex, ey); o.box.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(ex, ey, ez)); o.box.position.y = Math.max(y, (f + b + l + r) / 4); }
  // Сдвинули одну вещь: двигаем без пересборки
  touch(id) { const q = this.P?.things?.list?.find(t => t.id === id), o = this.m.get(id); if (q && o) this.pose(o, q); }
  free(o) { o.node?.dispose(); o.box.removeFromParent(); } drop(id, o) { if (o.was) this.free(o.was); this.free(o); this.m.delete(id); }
  node(id) { return this.m.get(id)?.node || null; } box(id) { return this.m.get(id)?.box || null; }
  // Ближайшая вещь под лучом: { id, dist, point, normal } в метрах
  cast(ray) { let best = null; for (const [id, o] of this.m) { if (!o.node) continue; const h = ray.intersectObject(o.box, true).find(q => q.object.visible); if (h && (!best || h.distance < best.dist)) best = { id, dist: h.distance, point: h.point, normal: h.face?.normal.clone().transformDirection(h.object.matrixWorld) }; } return best; }
  dispose() { for (const [id, o] of [...this.m]) this.drop(id, o); this.g.removeFromParent(); }
}
