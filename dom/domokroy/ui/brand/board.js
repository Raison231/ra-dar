// Щиты вывески для сцены three.js. Одинаковая вывеска у всех зданий делит картинку и материал
import * as T from '../../lib/three.module.min.js';
import { spots } from '../../engine/brand/place.js';
import { draw, ratioOf } from './draw.js';
const TX = new Map(); let night = 0; const glow = b => b.look.glow ? .12 + night * .95 : 0;
export const setNight = n => { night = n; for (const e of TX.values()) e.m.emissiveIntensity = glow(e.b); };
const body = new T.MeshStandardMaterial({ color: 0x1c211f, roughness: .55, metalness: .35 });
function face(b, ratio) { const k = `${b.id}:${b.v}:${ratio.toFixed(1)}`; let e = TX.get(k); if (!e) { const t = new T.CanvasTexture(draw(b, +ratio.toFixed(1))); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; e = { n: 0, k, b, t, m: new T.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, roughness: .6 }) }; e.m.emissiveIntensity = glow(b); TX.set(k, e); } e.n++; return e; }
export function board(b, o) { // o: поля spots без ratio
  const g = new T.Group(), use = []; g.name = 'brand'; for (const q of spots({ ...o, ratio: ratioOf(b) })) {
    const u = new T.Group(); u.position.set(...q.c); u.rotation.y = q.r; const e = face(b, q.w / q.h); use.push(e); const box = (w, h, d, x, y, z) => { const m = new T.Mesh(new T.BoxGeometry(w, h, d).translate(x, y, z), body); m.castShadow = m.receiveShadow = true; u.add(m); }, two = q.k === 'post' || q.k === 'roof';
    box(q.w + .05, q.h + .05, q.d, 0, 0, -q.d / 2 - .004); const pl = new T.PlaneGeometry(q.w, q.h); u.add(new T.Mesh(pl, e.m)); if (two) { const z = new T.Mesh(pl, e.m); z.rotation.y = Math.PI; z.position.z = -q.d - .008; u.add(z); }
    if (q.foot != null) { const y1 = -q.h / 2, l = Math.max(.05, y1 - (q.foot - q.c[1])); for (const a of q.k === 'post' ? [-.28, .28] : q.w > 4 ? [-.42, -.14, .14, .42] : [-.38, .38]) box(.09, l, .09, a * q.w, y1 - l / 2, -q.d / 2); }
    g.add(u); }
  g.userData.off = () => { g.removeFromParent(); g.traverse(m => m.geometry?.dispose()); for (const e of use) if (--e.n <= 0) { TX.delete(e.k); e.t.dispose(); e.m.dispose(); } }; return g;
}
