// Вывески в проекте дома и в «Постройках». P.brands = { [номер здания]: { br, bra, brs } }, поля как у здания в «Мире»
import * as T from '../../lib/three.module.min.js';
import { mesh } from '../../engine/geom.js';
import { buildings, partsB } from '../../engine/buildings.js';
import { pick } from '../../engine/brand/place.js';
import { board } from './board.js';
import { get, want, sub } from './store.js';
const S = .001; let live = null;
// Слой сцены дома (view3d.overlay)
export default function scene({ P, B, view }) {
  const g = new T.Group(), L = []; if (!live) live = sub(() => view.ovP?.brands && view.overlays(view.ovP)); if (!P.brands || !B) return g;
  for (const b of buildings(P)) {
    const q = pick(P.brands[b.id]); if (!q) continue; want(q.id); const e = get(q.id); if (!e) continue; const a = (b.rot || 0) * Math.PI / 180, C = Math.cos(a), N = Math.sin(a), rt = v => [v[0] * C - v[2] * N, v[1], v[0] * N + v[2] * C], ps = partsB(B, b).filter(p => !p.inside);
    const parts = ps.filter(p => p.code === 'ВВС' || p.code === 'ПЛН').map(p => ({ code: p.code, name: p.name, g: { ...p.g, o: rt([p.g.o[0] - b.x, p.g.o[1], p.g.o[2] - b.z]), X: rt(p.g.X), Y: rt(p.g.Y), Z: rt(p.g.Z) } }));
    let top = 0; const arrs = []; for (const p of ps) { if (p.sh) continue; const t = mesh(p.g).pos, o = new Float32Array(t.length); for (let i = 0; i < t.length; i += 3) { const v = rt([t[i] - b.x, t[i + 1], t[i + 2] - b.z]); o[i] = v[0] * S; o[i + 1] = v[1] * S; o[i + 2] = v[2] * S; if (o[i + 1] > top) top = o[i + 1]; } arrs.push(o); }
    const u = board(e, { parts, arrs, size: [b.w * S, top, b.l * S], more: q.more, s: q.s }); u.position.set(b.x * S, 0, b.z * S); u.rotation.y = a; g.add(u); L.push(u);
  }
  g.userData.free = () => L.forEach(u => u.userData.off()); return g;
}
export const watch = c => c.view?.overlay?.('brands', scene);
export async function openProjectBrand(c, b) {
  const { openBrand } = await import('./panel.js'), P = () => c.house().P; return openBrand({ name: '', can: true, get: () => P().brands?.[b.id] || {}, set: f => c.change(p => { const q = { ...p.brands?.[b.id], ...f }; for (const k in q) if (q[k] == null || q[k] === '') delete q[k]; p.brands = { ...p.brands, [b.id]: q }; if (!q.br) delete p.brands[b.id]; if (!Object.keys(p.brands).length) delete p.brands; }) });
}
