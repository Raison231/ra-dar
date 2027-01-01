// Данные машины из engine/cars/vehicle.js → готовые для физики величины: метры, Н/м, точки касания.
import { ENG } from '../cars/catalog.js';
import { vehicle, tune } from '../cars/vehicle.js';
const G = 9.81;

export function model(b) {
  const v = vehicle(b);
  const E = ENG[b.c.eng], S = 1e-3, cg = v.cg.map(q => q * S), clr = (b.c.clr || 200) * S, bx = v.box, U = (v.units || []).map((u, i) => ({ i, id: u.id, front: u.id[0] === 'F', p: [u.C[0] * S - cg[0], u.C[1] * S - cg[1], u.C[2] * S - cg[2]], r: u.r * S, w: u.w * S, steer: !!u.steer, drive: !!u.drive, k: u.k * 1000, cb: u.cb * 1000, cr: u.cr * 1000, up: Math.max(.004, u.up * S), dn: Math.max(.003, u.dn * S), mu: u.mu, W: u.W, tyre: u.tyre, kt: u.kt * 1000, brake: u.brake, solid: !!u.solid, Iw: Math.max(.25, u.mu * .55 * (u.r * S) ** 2 * .9) }));
  for (const u of U) if (u.rigid || v.units[u.i].rigid) Object.assign(u, { rigid: 1, k: 1.6e5, cb: 4600, cr: 4600, up: .05, dn: .012 }); // мост без подвески: работает только шина
  // статические нагрузки приводим к равновесию по центру масс, чтобы машина стояла ровно
  if (U.length) { const F = U.filter(u => u.front), R = U.filter(u => !u.front), zf = F[0].p[2], zr = R[0].p[2], wf = -zr / (zf - zr); for (const u of U) { const x = u.front ? F : R, s = x.length === 2 ? .5 + (x.find(q => q !== u).p[0] / (x.find(q => q !== u).p[0] - u.p[0]) - .5) : 1; u.W = v.M * G * (u.front ? wf : 1 - wf) * s; } }
  const x1 = Math.min(bx[1][0], 900) * S, y1 = bx[1][1] * S - cg[1], y0 = clr - cg[1], z0 = bx[0][2] * S - cg[2], z1 = bx[1][2] * S - cg[2], hit = [], xf = v.kind === 'bike' ? .18 : Math.min(.4, x1 * .5); // точки кузова, которые могут коснуться земли
  if (v.kind !== 'jet') { const zw = v.wb * S; for (const f of [.12, .5, .88]) for (const s of [1, -1]) hit.push([s * xf - cg[0], y0, zw * f - cg[2], 'pan']); for (const s of [1, -1]) { hit.push([s * x1 * .8, y0 + .12, z1 - .05, 'nose'], [s * x1 * .8, y0 + .14, z0 + .05, 'tail'], [s * x1 * .75, y1, zw * .42 - cg[2], 'top'], [s * x1, y0 + .3, zw * .5 - cg[2], 'side']); if (v.kind === 'bike') hit.push([s * .38, y1 - .15, zw * .7 - cg[2], 'side']); } }
  let tip = 9; if (v.kind === 'car') { const F = U.filter(u => u.front), R = U.filter(u => !u.front), wf = F.reduce((q, u) => q + u.W, 0) / (v.M * G), hw = Math.max(...U.map(u => Math.abs(u.p[0]))); tip = hw * (F.length === 1 ? 1 - wf : R.length === 1 ? wf : 1) / cg[1]; }
  return { b, v, tip, M: v.M, Ms: v.M - U.reduce((s, u) => s + u.mu, 0), I: v.I, cg, wb: v.wb * S, units: U, eng: v.eng, ratio: v.ratio, cda: v.cda, maxSteer: v.maxSteer || .55, kind: v.kind, hit, E, hull: v.hull, clr, tune: tune(b.c), shaft: b.parts.filter(p => p.shaft != null).map(p => p.shaft), loadAt: v.loadAt };
}
