// Сети дома целиком: электрика и вода одним расчётом. Результат запоминается по дому и правкам.
import { field } from './base.js';
import { power, loadTest, COL } from './power.js';
import { water, flowTest, WCOL } from './water.js';
import { engineering, defaults } from '../engineering.js';
import { thermal } from '../checks.js';
export { loadTest, flowTest };
export { PK, KINDS, COL, SOILN, dU } from './power.js';
export { FX, WCOL } from './water.js';
let last = null, lastF = null;
export const geoKey = P => JSON.stringify([P.mods, P.blds, P.main, P.interior?.items?.length ? P.interior.items : 0, P.interior?.uses, P.city, P.alt, P.site, P.frost]);
const key = P => geoKey(P) + JSON.stringify([P.eng, P.seti, P.yard?.plot]);
// Считать сети: { E электрика, W вода, F места }. tick вызывается между комнатами, чтобы экран не замирал
export async function seti(P, B, { tick } = {}) {
  const k = key(P); if (last?.k === k) { B.seti = last; return last; } const gk = geoKey(P), F = lastF?.gk === gk ? lastF.F : await field(P, B, { tick }); F.P = P; F.B = B; for (const l of F.S.levels) for (const r of l.list) r.cnt = null; lastF = { gk, F };
  const g = defaults(P), s = P.seti || {}, o = { ...s.o }; try { o.kW = engineering(P, B, thermal(P, B)).kW; } catch { o.kW = 8; } o.gasin = g.heat === 'gas'; const E = power(F, g, o, s.el || {}); if (tick) await tick('Вода'); const W = water(F, g, o, s.wa || {}, E);
  last = { k, col: { el: COL, wa: WCOL }, E, W, F, g, rows: [...E.rows || [], ...W.rows] }; B.seti = last; return last;
}
