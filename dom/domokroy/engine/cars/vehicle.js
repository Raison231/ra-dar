// Данные машины для тест-драйва: масса, инерция, подвеска, мотор, пределы деталей и датчики. Без three.js.
import { ENG, TYRE, wheels } from './catalog.js';
import { clamp } from './geo.js';
import { drive, springs, steer, draft } from './checks.js';
import { strength } from './fea.js';
const g = 9.81, IDLE = { gx390: 1400, gy6: 1700, zs250: 1500, yfz450: 1750, cb500: 1300, vtw: 1200, busa: 1150, smart: 800, vaz83: 850, vaz126: 850, k20: 750, vw16: 850, ej25: 750, tr1: 1300, svho: 1300 };
// Настройка подвески из проекта: 1 = как посчитано
export const tune = c => { const t = c.drive || {}, v = k => clamp(+t[k] || 1, .3, 3); return { kF: v('kF'), kR: v('kR'), cF: v('cF'), cR: v('cR') }; };
export function torque(E, rpm) { const w = Math.max(1, rpm * Math.PI / 30); if (E.ev) return Math.min(E.nm, E.kw * 1000 / w); const x = rpm / E.rpm; return x > 1.06 ? 0 : Math.min(E.nm * (.72 + .28 * Math.sin(Math.PI * clamp(x / .75, 0, 1) / 2)), E.kw * 1000 / w); }
export function vehicle(b) {
  const { c, d, M, cg } = b, E = ENG[c.eng], n = wheels(c), sr = steer(b), q = tune(c), I = [0, 0, 0], own = (a, z) => ((z[0][a] - z[1][a]) / 1000) ** 2 / 12;
  for (const p of b.parts) { if (!p.kg) continue; const r = p.c.map((v, i) => (v - cg[i]) / 1000); for (let i = 0; i < 3; i++) { const j = (i + 1) % 3, k = (i + 2) % 3; I[i] += p.kg * (r[j] ** 2 + r[k] ** 2 + own(j, p.box) + own(k, p.box)); } }
  if (c.driverOn === 0) { const r = (d.ride || [0, (d.boat ? d.sole + 90 : d.car ? d.yb : d.y0) + 350, (d.zB || 400) + 300]).map((v, i) => (v - cg[i]) / 1000); for (let i = 0; i < 3; i++) I[i] += c.driver * (r[(i + 1) % 3] ** 2 + r[(i + 2) % 3] ** 2 + .12); }
  const cor = (M - b.parts.reduce((s, p) => s + (p.kg || 0), 0)) / M; for (let i = 0; i < 3; i++) I[i] *= 1 + Math.max(0, cor);
  const wf = n ? clamp(cg[2] / d.wb, .1, .9) : 0, U = b.mo.u, F = U.filter(u => u.C[2] > d.wb / 2).length, R = U.length - F, road = ['super', 'moto', 'trike', 'tadpole'].includes(c.type);
  const units = U.map(u => { const f = u.C[2] > d.wb / 2, T = TYRE[f ? c.wF : c.wR], W = M * g * (f ? wf / F : (1 - wf) / R), mu = Math.round(T.r * 12.7 * .035 + (c.type === 'moto' ? 8 : 12) + T.w * .03), ms = Math.max(15, W / g - mu), fr = road ? 1.9 : 1.5, rigid = u.type === 'rigid', k0 = (2 * Math.PI * fr) ** 2 * ms / 1000, k = rigid ? T.k * 1 : k0 * q[f ? 'kF' : 'kR'], cc = 2 * Math.sqrt(k0 * 1000 * ms) / 1000, cz = q[f ? 'cF' : 'cR'], up = rigid ? 0 : u.up, dn = rigid ? 0 : u.dn; return { id: u.id, C: u.C, r: u.r, w: u.w, steer: !!u.steer, drive: !!u.drive, solid: !!u.solid, rigid, k, cb: rigid ? 0 : cc * .24 * cz, cr: rigid ? 0 : cc * .5 * cz, up, dn, kt: T.k, mu, W, tyre: T.k0 || TYRE[f ? c.wF : c.wR].k, brake: Math.round(W * (road ? 1.35 : 1) * u.r / 1000 * (f ? 1.35 : 1)), mr: u.mr }; });
  for (const u of units) u.kt = ({ road: 200, moto: 180, motoat: 150, at: 120, mud: 125, kart: 110 })[u.tyre] || 150;
  for (const u of units) if (u.rigid) u.k = u.kt;
  const ch = E.drive === 'chain' ? c.z2 / c.z1 : 1, max = Math.round(E.rpm * (E.ev ? 1 : 1.06)), curve = []; for (let i = 0; i <= 14; i++) { const r = E.ev ? max * i / 14 : IDLE[c.eng] + (max - IDLE[c.eng]) * i / 14; curve.push([Math.round(r), +torque(E, Math.min(r, E.rpm * 1.055)).toFixed(1)]); }
  const dr = drive(b), st = strength(b), part = t => b.parts.find(p => p.t === t), sum = new Map(), put = (t, k, name) => { const p = part(t); if (!p) return; const o = sum.get(p.mark); if (!o || o.util < k) sum.set(p.mark, { mark: p.mark, n: p.n, case: name, util: k }); };
  const NM = { bump: 'ямы и приземление, 3g', wave: 'удар о волну, 4g', twist: 'диагональный вывес', brake: 'торможение', roll: 'опрокидывание' }; for (const [k, m] of Object.entries(st.uc)) for (const [t, v] of m) put(t, v, NM[k]); const limits = [...sum.values()].sort((a, z) => z.util - a.util), J = n ? 3 : 4;
  // нагрузка при перегрузках: линейно от расчётных случаев (вертикаль 3g, вывес половиной веса, торможение 0,9g)
  function loadAt(gz = 1, gx = 0, gy = 0) { const o = new Map(), a = (m, k) => { if (m && k) for (const [t, v] of m) o.set(t, (o.get(t) || 0) + v * k); }; a(st.uc.bump, Math.abs(gz) / J); a(st.uc.twist, Math.min(1.5, Math.abs(gy) * .5)); a(st.uc.brake, Math.max(0, -gx) / .9); const r = new Map(); for (const [t, v] of o) { const p = part(t); if (!p) continue; const w = r.get(p.mark); if (!w || w.util < v) r.set(p.mark, { mark: p.mark, n: p.n, util: v }); } return [...r.values()].sort((x, y) => y.util - x.util); }
  const h = d.hull, hull = n ? null : { L: h.z1 - h.z0, W: c.W, draft: draft(b).y, thrust: Math.round(({ tr1: 3300, svho: 5700 })[c.eng] || E.kw * 33), vmax: Math.round(dr.vm || 0) };
  return { M, m0: b.m0, cg, I, box: b.box, wb: d.wb || 0, units, eng: { id: c.eng, n: E.n, idle: E.ev ? 0 : IDLE[c.eng], max, kw: E.kw, nm: E.nm, curve, g: E.g, pr: E.pr, fd: E.fd, z: E.drive === 'chain' ? [c.z1, c.z2] : null, cvt: !!E.cvt, ev: !!E.ev, inertia: +(E.ev ? .02 + E.kg * .0004 : .012 + E.kg * .0011).toFixed(3), kwh: d.kwh || 0, drive: E.drive }, ratio: i => (E.g[clamp(i, 0, E.g.length - 1)] || 1) * E.pr * E.fd * ch, cda: dr.CdA || 1, maxSteer: (sr?.max || (n ? 32 : 25)) * Math.PI / 180, kind: n ? n === 2 ? 'bike' : 'car' : 'jet', hull, limits, loadAt };
}
export { sensors } from './sensors.js';
