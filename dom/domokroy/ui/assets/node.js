// Вещь → узел three.js в метрах. Одинаковые вещи делят геометрию. live: машина с подвижными колёсами и рулём
import * as T from '../../lib/three.module.min.js';
import { assetMesh } from '../../engine/assets/mesh.js';
import { keyOf, carOf, offset } from '../../engine/assets/format.js';
const S = .001, cache = new Map(); // ключ → { p: Promise<[{g, m}]>, n, off }
async function make(a) {
  const M = await assetMesh(a), car = a.kind === 'cars', o = car ? offset(a) : [0, 0, 0]; return M.groups.map(q => { const g = new T.BufferGeometry(), P = q.pos; for (let i = 0; i < P.length; i++) P[i] = (P[i] - o[i % 3]) * S; g.setAttribute('position', new T.BufferAttribute(P, 3)); g.setAttribute('normal', new T.BufferAttribute(q.nor, 3)); g.computeBoundingSphere(); g.computeBoundingBox();
    const m = q.mat || new T.MeshStandardMaterial({ color: q.color, roughness: q.rough, metalness: q.metal, transparent: q.opacity < 1, opacity: q.opacity, side: a.kind === 'mesh' || q.opacity < 1 ? T.DoubleSide : T.FrontSide, depthWrite: q.opacity >= 1 }); return { g, m, sh: !(m.transparent && m.opacity < .9) }; });
}
export async function assetNode(asset, { live = false } = {}) {
  const root = new T.Group(); root.userData.size = asset.size;
  if (live && asset.kind === 'cars') { const { CarRig } = await import('../cars/rig.js'), rig = new CarRig(carOf(asset), { copy: true }), o = offset(asset); rig.g.position.set(o[0] * S, o[1] * S, o[2] * S); for (const m of rig.meshes) if (m.userData.p.man) m.visible = false; root.add(rig.g); return { g: root, rig, size: asset.size, dispose() { rig.dispose(); root.removeFromParent(); } }; }
  const k = keyOf(asset); let c = cache.get(k); if (!c) { c = { n: 0, p: make(asset) }; cache.set(k, c); c.p.catch(() => cache.delete(k)); } c.n++; const L = await c.p; if (asset.kind === 'cars') { const o = offset(asset); root.position.set(0, 0, 0); const q = new T.Group(); q.position.set(o[0] * S, o[1] * S, o[2] * S); for (const { g, m, sh } of L) q.add(mk(g, m, sh)); root.add(q); } else for (const { g, m, sh } of L) root.add(mk(g, m, sh));
  let off = false; return { g: root, rig: null, size: asset.size, dispose() { if (off) return; off = true; root.removeFromParent(); if (--c.n <= 0) { cache.delete(k); for (const { g, m } of L) { g.dispose(); m.dispose(); } } } };
}
const mk = (g, m, sh) => { const o = new T.Mesh(g, m); o.castShadow = sh; o.receiveShadow = true; return o; };
// Картинка вещи для плитки: свой маленький рендер, один на страницу
let R = null; const pics = new Map();
export async function thumb(asset, w = 220, h = 148) {
  const k = w + keyOf(asset); if (pics.has(k)) return pics.get(k); const n = await assetNode(asset); R ||= (() => { const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.toneMapping = T.ACESFilmicToneMapping; const s = new T.Scene(), sun = new T.DirectionalLight(0xfff2da, 3); sun.position.set(3, 5, 4); s.add(new T.HemisphereLight(0xffffff, 0x9a9a88, 1.9), sun); return { r, s, c: new T.PerspectiveCamera(30, w / h, .01, 300) }; })();
  const [X, Y, Z] = asset.size.map(v => v * S), d = Math.hypot(X, Y, Z) / 2 / Math.sin(15 * Math.PI / 180) * .92; R.r.setSize(w, h, false); R.s.add(n.g); R.c.position.set(d * .62, Y / 2 + d * .34, d * .7); R.c.lookAt(0, Y / 2, 0); R.r.render(R.s, R.c); const u = R.r.domElement.toDataURL('image/webp', .8); n.dispose(); if (pics.size > 80) pics.clear(); pics.set(k, u); return u;
}
