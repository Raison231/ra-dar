// Вещи видны в сцене дома всегда, без открытия раздела «Мои вещи». Подключение: scene: './assets/house.js' в ui/modes.js
import { Things } from './scene.js';
import { refresh, count, clean } from '../../engine/assets/things.js';
import { store } from '../store.js';
const on = new WeakMap(); export const layerOf = V => on.get(V);
const find = id => { const r = store.list.find(p => p.id === id); return r ? { data: r.data, at: r.at } : null; };
export const fresh = P => refresh(clean(P), find);
// Функция слоя для V.overlay: строка scene в ui/modes.js
export default function layer({ P, B, view: V }) { const L = on.get(V) || make(V); clean(P); if (!count(P) && !L.used) return null; L.used = true; fresh(P); L.set(P, B); return L.g; }
function make(V) {
  const L = new Things(null, { onReady: () => V.dirty = 1 }); on.set(V, L);
  // Машину или предмет изменили в своём разделе: копия у дома обновится сама
  store.subs.add(() => { const P = V.ovP; if (P && count(P) && Object.values(P.things.assets).some(a => a?.src && find(a.src)?.at > a.at)) V.overlays(P); }); return L;
}
export function attach(V) { const L = on.get(V) || make(V); if (V.ovf?.get('things') !== layer) V.overlay('things', layer); return L; }
