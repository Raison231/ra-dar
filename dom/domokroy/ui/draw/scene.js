// Мебель нарисованных домов в общей сцене: видна через окна и сверху, когда крыша снята
import * as T from '../../lib/three.module.min.js';
import { objectOf } from '../interior/view.js';
import { defOf } from '../../engine/interior/place.js';
import { toLoc, isIn, deckH, isSlab } from '../../engine/draw/model.js';
const S = .001;
export default async ({ P, B }) => {
  const L = P.interior?.items, D = P.mods.map((m, i) => m.fam === 'draw' && B.mods[i]?.at).filter(Boolean); if (!L?.length || !D.length) return null;
  const g = new T.Group(); let t = performance.now(); g.name = 'draw-in'; for (const it of L) {
    if (it.t === 'model') continue; const i = P.mods.findIndex((m, i) => m.fam === 'draw' && B.mods[i]?.at && isIn(m.p, it.lv, ...toLoc(m, [it.x, it.z]))); if (i < 0) continue; const m = B.mods[i], p = P.mods[i].p, y = (m.at.y || 0) + (isSlab(p.found) ? 0 : 217) + it.lv * (p.H + deckH(p)) + 16, d = defOf(it);
    try { const o = objectOf(it); o.position.set(it.x * S, (y + (it.dy || 0) + (d?.at === 'ceil' ? P.mods[i].p.H - 30 - it.s[1] : 0)) * S, it.z * S); o.rotation.y = it.r * Math.PI / 180; o.userData.it = it; for (const q of o.children) q.castShadow = false; g.add(o); } catch { /* вещь пропускаем */ }
    if (performance.now() - t > 8) { await new Promise(r => setTimeout(r)); t = performance.now(); }
  }
  return g;
};
