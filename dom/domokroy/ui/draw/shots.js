// Картинки шаблонов: комната со снятыми стенами, как макет. Один маленький рендер на всё
import * as T from '../../lib/three.module.min.js';
import { objectOf } from '../interior/view.js';
import { world as W } from '../interior/paint.js';
import { defOf } from '../../engine/interior/place.js';
import { FLOORS, WALLS } from '../../engine/interior/mats.js';
const S = .001; let Q = null; const cache = new Map(), queue = []; let busy = 0;
function studio() { if (Q) return Q; const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(300, 220); r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; const s = new T.Scene(), cam = new T.PerspectiveCamera(28, 300 / 220, .1, 200), g = new T.Group(), e = new T.Scene(); e.background = new T.Color(0xdcd8d0); const b = new T.Mesh(new T.PlaneGeometry(6, 4), new T.MeshBasicMaterial({ color: 0xffffff, side: 2 })); b.material.color.setScalar(3); b.position.set(-3, 4, 2); b.lookAt(0, 0, 0); e.add(b); const pm = new T.PMREMGenerator(r); s.environment = pm.fromScene(e, .04).texture; s.environmentIntensity = .8; const k = new T.DirectionalLight(0xfff3e2, 2.1); k.position.set(-2, 5, 3); s.add(k, g); return Q = { r, s, cam, g }; }
const colOf = q => new T.Color(q?.a ?? 0xd8c7a8);
export function shoot(room, items, fin, H) {
  const { r, s, cam, g } = studio(); g.clear(); const keep = ['uCut', 'uY', 'uNight', 'uLit'].map(k => [k, W[k]?.value]); if (W.uCut) W.uCut.value = 0; if (W.uY) W.uY.value = -1e5; if (W.uNight) W.uNight.value = .35;
  const [x0, z0, x1, z1] = room.b, w = (x1 - x0) * S, d = (z1 - z0) * S, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, h = Math.min(2.5, H * S), lam = c => new T.MeshStandardMaterial({ color: c, roughness: .85 });
  const fl = new T.Mesh(new T.BoxGeometry(w + .2, .1, d + .2), lam(colOf(FLOORS[fin?.floor]))); fl.position.y = -.05; g.add(fl); const wm = lam(colOf(WALLS[fin?.wall])); // две дальние стены
  const a = new T.Mesh(new T.BoxGeometry(w + .2, h, .1), wm), b = new T.Mesh(new T.BoxGeometry(.1, h, d + .2), wm); a.position.set(0, h / 2, -d / 2 - .05); b.position.set(-w / 2 - .05, h / 2, 0); g.add(a, b);
  for (const it of items) { if (it.t === 'model') continue; const q = defOf(it); try { const o = objectOf(it); o.position.set((it.x - cx) * S, ((it.dy || 0) + (q?.at === 'ceil' ? h * 1000 - it.s[1] : 0)) * S, (it.z - cz) * S); o.rotation.y = it.r * Math.PI / 180; g.add(o); } catch { /* пропускаем */ } }
  const R = Math.hypot(w, d, h * .8) / 2; cam.position.set(.72, .95, 1).normalize().multiplyScalar(R / Math.sin(14 * Math.PI / 180) * .86); cam.lookAt(0, h * .18, 0); r.render(s, cam); const u = r.domElement.toDataURL('image/webp', .84); for (const o of [fl, a, b]) { o.geometry.dispose(); o.material.dispose(); } for (const [k, v] of keep) if (W[k]) W[k].value = v; return u;
}
// Очередь: по одной картинке за кадр. get() → [room, items, fin, H]
export const have = k => cache.get(k);
export function ask(key, get, done) { if (cache.has(key)) return done(cache.get(key)); queue.push([key, get, done]); if (busy) return; busy = 1; const go = () => { const q = queue.shift(); if (!q) { busy = 0; return; } let u = cache.get(q[0]); if (!u) { try { u = shoot(...q[1]()); } catch (e) { console.warn('шаблон', q[0], e); u = ''; } cache.set(q[0], u); if (cache.size > 160) cache.delete(cache.keys().next().value); } q[2](u); setTimeout(go, 12); }; setTimeout(go, 30); }
export const stop = () => { queue.length = 0; };
