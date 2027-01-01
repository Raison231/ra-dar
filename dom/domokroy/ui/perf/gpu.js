// Чтобы видеокарта не останавливала игру. Два правила:
// 1. Число источников света в кадре всегда одно и то же. Иначе новая лампа заставляет браузер заново собрать все материалы мира, это до секунды стоянки.
// 2. Новый материал собирается в стороне, вещь появляется, когда он готов. Пока ждём, остальной мир движется.
import * as T from '../../lib/three.module.min.js';
const SEEN = new WeakMap(), sig = o => { const g = o.geometry?.attributes || {}; return [o.isInstancedMesh ? 1 : 0, o.instanceColor ? 1 : 0, o.receiveShadow ? 1 : 0, o.isSkinnedMesh ? 1 : 0, o.isPoints || o.isLine || o.isSprite ? 1 : 0, g.color?.itemSize || 0, g.tangent ? 1 : 0, g.uv1 ? 1 : 0, Object.keys(o.geometry?.morphAttributes || {}).length].join(''); };
const fresh = o => { let n = false; for (const m of [o.material].flat()) if (m && !SEEN.get(m)?.has(sig(o))) n = true; return n; }, seen = o => { for (const m of [o.material].flat()) if (m) (SEEN.get(m) || SEEN.set(m, new Set()).get(m)).add(sig(o)); }, draws = o => (o.isMesh || o.isPoints || o.isLine || o.isSprite) && o.material;
export function gpu(sc, { points = 4, mark = () => 0, hold = true } = {}) {
  const r = sc.renderer, scene = sc.scene, W2 = new T.Scene(), now = () => performance.now(), L = new Set(), slots = [], hid = [], held = new Map(), wait = []; let Q = [], dead = 0, spots = 0, pts = Math.min(1, points), warm = null, on = 0, n = 0;
  for (let i = 0; i < points; i++) { const p = new T.PointLight(0xffffff, 0, 10, 1.5); p.userData.pf = 1; p.visible = i < pts; scene.add(p); slots.push(p); }
  const inside = o => { while (o) { if (o === scene) return true; o = o.parent; } return false; }, shown = o => { while (o) { if (!o.visible) return false; if (o === scene) return true; o = o.parent; } return false; };
  const take = o => { if (o.isLight && (o.isPointLight || o.isSpotLight) && !o.userData.pf) L.add(o); }; scene.traverse(take);
  const A = T.Object3D.prototype, add = A.add, add1 = function (...a) { if (!dead) for (const o of a) if (o?.isObject3D) Q.push(o); return add.apply(this, a); }; A.add = add1;
  // Запасная сцена с тем же светом: по ней собираем материал, не трогая кадр
  const like = (ns, np = pts) => { W2.fog = scene.fog; W2.environment = scene.environment; W2.clear(); let d = 0; for (const o of scene.children) if (o.isLight && o.visible && !o.isPointLight && !o.isSpotLight) { const c = new o.constructor(); c.castShadow = o.castShadow; add.call(W2, c); d++; } void d; for (let i = 0; i < np; i++) add.call(W2, new T.PointLight()); for (let i = 0; i < ns; i++) add.call(W2, new T.SpotLight()); };
  const build = (list, ns, np) => { like(ns, np); try { r.compile({ traverse: f => list.forEach(f), traverseVisible() {} }, sc.camera, W2); } catch (e) { console.warn('Материал заранее:', e.message); } };
  const ready = o => [o.material].flat().every(m => { const p = m && r.properties.get(m).currentProgram; return !p || p.isReady(); });
  function before() {
    if (dead) return; const t = now(), cam = sc.camera.position; n++;
    if (Q.length) { const q = Q; Q = []; for (const o of q) { if (!inside(o)) continue; o.traverse(m => { take(m); if (on && hold && draws(m) && !held.has(m) && fresh(m)) { held.set(m, { t, s: 0 }); wait.push(m); } }); } }
    // Собираем понемногу: не больше 3 мс за кадр
    while (wait.length && now() - t < 3) { const o = wait.shift(), h = held.get(o); if (!h) continue; if (!inside(o)) { held.delete(o); continue; } build([o], spots); seen(o); h.s = 1; }
    let out = 0; for (const [o, h] of held) { if (!h.s) continue; if (out < 4 && ready(o) || t - h.t > 2500) { held.delete(o); out++; } } if (out) mark('новые материалы');
    // Свет: ближайшие лампы в постоянные места
    const P = [], S = []; for (const l of L) { if (!l.parent) { L.delete(l); continue; } if (!l.visible) continue; if (l.isSpotLight) { if (l.intensity > 0 && shown(l)) S.push(l); hide(l); continue; } if (l.intensity > .001 && shown(l)) { l.getWorldPosition(v); P.push([v.distanceTo(cam) - (l.distance || 20) * .5, l, v.x, v.y, v.z]); } hide(l); } P.sort((a, b) => a[0] - b[0]);
    slots.forEach((s, i) => { const q = P[i]; if (!q) { s.intensity = 0; return; } s.position.set(q[2], q[3], q[4]); s.color.copy(q[1].color); s.intensity = q[1].intensity; s.distance = q[1].distance; s.decay = q[1].decay; });
    // Другой набор света (полное число мест, фонарь с лучом) включаем, когда все материалы для него собраны
    const want = Math.min(1, S.length); if (want !== spots || pts !== points) { if (!warm || warm.k !== want) { const M = []; const U = new Set(); scene.traverse(o => { if (draws(o)) { const k = [o.material].flat().map(m => m.uuid).join() + sig(o); if (!U.has(k)) { U.add(k); M.push(o); } } }); warm = { k: want, M, D: [], t }; } const a = now(); while (warm.M.length && now() - a < 3) { const o = warm.M.pop(); build([o], want, points); warm.D.push(o); } if (!warm.M.length && (warm.D.every(ready) || t - warm.t > 4000)) { spots = want; pts = points; slots.forEach(p => { p.visible = true; }); warm = null; } } else warm = null;
    if (spots) { const l = S[0]; if (l) show(l); else { dark ||= (() => { const q = new T.SpotLight(0xffffff, 0, 1); q.userData.pf = 1; add.call(scene, q); return q; })(); dark.visible = true; } } if (dark && (!spots || S[0])) dark.visible = false;
    for (const o of held.keys()) if (o.visible) { o.visible = false; hid.push(o); }
  }
  let dark = null; const v = new T.Vector3(), hide = l => { l.visible = false; hid.push(l); }, show = l => { l.visible = true; };
  function after() { for (const o of hid) o.visible = true; hid.length = 0; }
  return { before, after, start() { on = 1; Q = []; }, get held() { return held.size; }, get spots() { return spots; }, lights: L, off() { dead = 1; after(); if (A.add === add1) A.add = add; for (const s of slots) s.removeFromParent(); dark?.removeFromParent(); held.clear(); } };
}
