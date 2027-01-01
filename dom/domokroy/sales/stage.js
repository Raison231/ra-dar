// Сцена страниц: модель без фона, целиком в кадре при любых пропорциях. Нужна и странице, и съёмке картинок (posters.mjs)
import * as T from '../lib/three.module.min.js';
export const DIR = { house: [.72, .3, 1], cars: [1, .42, 1.18], items: [.72, .42, 1] };
const ground = new T.Plane(new T.Vector3(0, 1, 0), .004);
export function shadow() { const m = new T.Mesh(new T.PlaneGeometry(300, 300), new T.ShadowMaterial({ opacity: .28, color: 0x17211d })); m.rotation.x = -Math.PI / 2; m.position.y = .001; m.receiveShadow = true; return m; }
// Убрать небо и землю, оставить мягкую тень. under: показывать части ниже земли
export function bare(V, kind, under) {
  if (V.env?.root) { V.env.root.visible = V.env.sky.visible = false; if (V.env.sky2) V.env.sky2.visible = false; V.grid.visible = false; if (!V.hemi.userData.g) V.hemi.userData.g = V.hemi.groundColor.clone(); V.hemi.groundColor.set(0xe9e4da); if (kind === 'items') { V.hemi.intensity = 1.9; } }
  if (V.fl) V.fl.visible = false; V.s.background = null; V.s.fog = null; V.r.setClearColor(0, 0); V.r.clippingPlanes = kind === 'house' && !under ? [ground] : []; V.dirty = 1;
}
export function scene(V) { if (V.env?.root) { V.env.root.visible = V.env.sky.visible = true; if (V.env.sky2) V.env.sky2.visible = true; if (V.hemi.userData.g) V.hemi.groundColor.copy(V.hemi.userData.g); } V.r.clippingPlanes = []; V.dirty = 1; }
export function frame(V, kind, { dir = DIR[kind], pad = .9, under } = {}) {
  const b = V.b.stats?.box || V.b.box.flat(), lo = [b[0], kind === 'house' && !under ? 0 : b[1], b[2]], c = V.cam, t = V.c.target, P = []; for (let i = 0; i < 8; i++) P.push(new T.Vector3(i & 1 ? b[3] : lo[0], i & 2 ? b[4] : lo[1], i & 4 ? b[5] : lo[2]).multiplyScalar(.001));
  const r = P[0].distanceTo(P[7]) / 2; V.c.minDistance = r * .5; V.c.maxDistance = r * 30; c.near = Math.max(.01, r / 40); c.updateProjectionMatrix(); t.copy(P[0]).add(P[7]).multiplyScalar(.5); const d = new T.Vector3(...dir).normalize(); let D = r / Math.sin(c.fov * Math.PI / 360);
  const X = new T.Vector3(), Y = new T.Vector3(), v = new T.Vector3(); for (let n = 0; n < 5; n++) { c.position.copy(t).addScaledVector(d, D); c.lookAt(t); c.updateMatrixWorld(); let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const p of P) { v.copy(p).project(c); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); } const k = Math.tan(c.fov * Math.PI / 360) * D; X.setFromMatrixColumn(c.matrix, 0); Y.setFromMatrixColumn(c.matrix, 1); t.addScaledVector(X, (x0 + x1) / 2 * k * c.aspect).addScaledVector(Y, (y0 + y1) / 2 * k); D *= Math.max(x1 - x0, y1 - y0) / 2 / pad; }
  c.position.copy(t).addScaledVector(d, D); V.c.update(); V.dirty = 1;
}
