// Что под ногами персонажа в «Мире» → поверхность для шагов. S сцена, p место, on что ответил stand()
import { surfOf, voxOf } from '../../engine/sound/steps.js';
export function under(S, p, on, swim) {
  if (swim) return 'swim'; const [x, y, z] = p, g = S.land.h(x, z), wl = S.land.p.water; if (!on && wl != null && y < wl - .06 && y > g - .5) return 'wade';
  if (on === 'vox') return voxOf(S.vox.get(Math.floor(x), Math.floor(y - .1), Math.floor(z))); if (on === 'dig') return g - y > 5 ? 'rock' : 'dirt'; if (on) return S.O.get(on)?.k === 'car' ? 'metal' : 'wood'; return surfOf(S.surf(x, z, y));
}
