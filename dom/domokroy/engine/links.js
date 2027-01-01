// Переходы между домами: где у модулей входы, как к ним подойти и тёплый коридор из рам, пола и обшивки.
import { add, sub, mul, dot, cross, norm, len, dist, beam, plate, prism, clip3, bbox2, area2, ccw, planeFrame, tiles, circleLoop, D2R } from './geom.js';
import { MATS, ROOFS, OPENINGS, FAMS, GROUND, isSlab } from './catalog.js';
import { insetLoop, T } from './walls.js';
import { pileAt } from './foundation.js';
import { portalLoop, shellMesh } from './shell.js';
import { curve, pondLoop, blob } from './site.js';
import { facet as drawFacet } from './draw/outline.js';

const UP = [0, 1, 0];
export const SHELLS = ['dome', 'zome', 'crystal'], LINKABLE = ['house', 'ngon', 'draw', ...SHELLS], GROUNDED = GROUND;
export const isDoor = t => OPENINGS[t]?.k === 'door' || !!OPENINGS[t]?.door;
const rd = m => (m.rot || 0) * D2R;
export const toW = (m, [x, z]) => { const c = Math.cos(rd(m)), n = Math.sin(rd(m)); return [m.x + x * c + z * n, m.z - x * n + z * c]; };
export const dirW = (m, [x, z]) => { const c = Math.cos(rd(m)), n = Math.sin(rd(m)); return [x * c + z * n, -x * n + z * c]; };
export const toL = (m, [x, z]) => { const c = Math.cos(rd(m)), n = Math.sin(rd(m)), a = x - m.x, b = z - m.z; return [a * c - b * n, a * n + b * c]; };
export const floorAt = m => (m.y || 0) + (isSlab(m.p.found) ? 0 : 217);

// Стороны дома: середина, нормаль, полудлина и перевод координаты вдоль стены в u
export function sides(m) {
  const p = m.p; if (m.fam === 'house') { const W = p.W / 2, L = p.L / 2, all = [{ id: 'front', c: [0, L], n: [0, 1], t: [1, 0], h: W, u: s => s + W }, { id: 'back', c: [0, -L], n: [0, -1], t: [1, 0], h: W, u: s => W - s }, { id: 'left', c: [-W, 0], n: [-1, 0], t: [0, 1], h: L, u: s => s + L }, { id: 'right', c: [W, 0], n: [1, 0], t: [0, 1], h: L, u: s => L - s }]; return GROUNDED.includes(p.form) ? all.slice(0, 2) : all; }
  if (m.fam === 'ngon') { const n = p.n, h = p.R * Math.sin(Math.PI / n), ap = p.R * Math.cos(Math.PI / n); return Array.from({ length: n }, (_, i) => { const a = Math.PI / 2 + i * 2 * Math.PI / n, d = [Math.cos(a), Math.sin(a)]; return { id: 'w' + i, c: [d[0] * ap, d[1] * ap], n: d, t: [-d[1], d[0]], h, u: s => h - s }; }); }
  if (m.fam === 'draw' && p.lv?.length) return drawFacet(p.lv[0].out).walls.map(w => ({ id: 'w' + w.i, c: [(w.a[0] + w.b[0]) / 2 - p.W / 2, (w.a[1] + w.b[1]) / 2 - p.L / 2], n: [-w.U[1], w.U[0]], t: w.U, h: w.L / 2, u: s => s + w.L / 2 }));
  return [];
}
// Где переход к точке target встретится с модулем
function anchor(m, target, w) {
  if (SHELLS.includes(m.fam)) { const t = toL(m, target); return { P: [m.x, m.z], az: Math.atan2(t[0], t[1]) }; }
  const t = toL(m, target); let best = null;
  for (const s of sides(m)) {
    const d = [t[0] - s.c[0], t[1] - s.c[1]], l = Math.hypot(...d) || 1, k = (d[0] * s.n[0] + d[1] * s.n[1]) / l; if (k < .3 || s.h * 2 < w + 500) continue;
    const den = t[0] * s.n[0] + t[1] * s.n[1], f = den > 1 ? (s.c[0] * s.n[0] + s.c[1] * s.n[1]) / den : 1, hit = m.fam === 'draw' ? [d[0], d[1]] : [t[0] * f - s.c[0], t[1] * f - s.c[1]], lim = m.fam === 'house' && GROUNDED.includes(m.p.form) ? Math.max(0, s.h - w / 2 - 200 - 2150 / Math.tan(({ aframe: m.p.pitch, hex: 70, arch: 66, gothic: 68, trapez: 65, penta: 90, capsule: 80 }[m.p.form]) * D2R)) : s.h - w / 2 - 330, q0 = Math.max(-lim, Math.min(lim, hit[0] * s.t[0] + hit[1] * s.t[1])), gate = m.openings.filter(o => o.wall === s.id && !(o.floor > 0) && o.type === 'hole').sort((a, b) => Math.abs(a.u - s.u(q0)) - Math.abs(b.u - s.u(q0)))[0], q = gate ? q0 + (gate.u - s.u(q0)) * (s.u(1) - s.u(0)) : q0, u = s.u(q); // пустой проём задаёт место перехода
    const clash = m.openings.filter(o => o.wall === s.id && !(o.floor > 0) && Math.abs(o.u - u) < ((o.w || OPENINGS[o.type]?.w || 900) + w) / 2 + 330), door = gate || clash.find(o => isDoor(o.type)), sc = k - (door ? .22 : 0) - (m.fam === 'draw' ? l / 9000 : 0);
    if (!best || sc > best.sc) best = { sc, s, q, u, clash, door };
  }
  if (!best) return null; const { s, q, u, clash, door } = best, c = [s.c[0] + s.t[0] * q, s.c[1] + s.t[1] * q];
  return { P: toW(m, c), N: dirW(m, s.n), side: s.id, u, clash, door };
}
// До основной сборки: посчитать все переходы, вставить проёмы в стены и отметить входы в оболочках. mods уже копии.
export function resolveLinks(mods, warn) {
  const by = new Map(mods.map(m => [m.id, m])), nm = m => m.name || FAMS[m.fam].n;
  for (const l of mods) {
    if (l.fam !== 'link') continue; const a = by.get(l.p.a), b = by.get(l.p.b); l.R = null; if (!a || !b || a === b) { warn('Переход ни с чем не соединён: выберите для него два дома'); continue; }
    const fail = why => { l.R = null; warn(`Переход «${nm(a)}» – «${nm(b)}»: ${why}`); };
    if (![a, b].every(m => LINKABLE.includes(m.fam) && !m.p.bare)) { l.R = { walk: [a.id, b.id] }; continue; }
    if (Math.abs(floorAt(a) - floorAt(b)) > 10) { fail('дома на разной высоте, нужен мост или лестница'); continue; }
    let w = l.p.w, A = anchor(a, [b.x, b.z], w), B = A && anchor(b, A.N ? A.P : [a.x, a.z], w); if (A?.N && B?.N) A = anchor(a, B.P, w);
    if (!A || !B) { fail('стены не смотрят друг на друга, поверните один из домов'); continue; }
    const d = [B.P[0] - A.P[0], B.P[1] - A.P[1]], L = Math.hypot(...d), D = [d[0] / L, 0, d[1] / L], sk = q => q.N ? (Math.abs(q.N[0] * D[0] + q.N[1] * D[2])) : 1;
    if (L > 26000) { fail('слишком далеко, поставьте дорожку'); continue; } if (Math.min(sk(A), sk(B)) < .6) { fail('слишком косо к стене, поверните дом'); continue; }
    let h = l.p.h; for (const m of [a, b]) { const p = m.p, S = m === a ? A : B; if (m.fam === 'house' && ['left', 'right'].includes(S.side) && (p.floors || 1) === 1 && !['butterfly'].includes(p.form)) h = Math.min(h, p.H - (p.eave + 90) * Math.tan((p.form === 'flat' ? 2 : p.form === 'gambrel' ? 62 : p.pitch) * D2R) - 150); if (m.fam === 'house' && p.form === 'hip') h = Math.min(h, p.H - (p.eave + 90) * Math.tan(p.pitch * D2R) - 150); if (m.fam === 'ngon') h = Math.min(h, p.H - (p.eave + 90) * Math.tan(p.pitch * D2R) - 150); }
    if (h < 1850) warn(`Переход «${nm(a)}» – «${nm(b)}»: мешает низкий свес, в месте примыкания свес подрезать`); h = Math.max(1900, h);
    l.R = { a, b, A, B, D, L, h, w };
    for (const [m, S] of [[a, A], [b, B]]) {
      if (S.N) { if (S.door) S.door.linked = 1; else { m.openings = m.openings.filter(o => !S.clash.includes(o)); m.openings.push({ wall: S.side, type: 'hole', u: S.u, floor: 0, w: Math.min(w, 1500), h: Math.min(h - 60, (m.p.H || 2500) - 330) }); } }
      else (m.conns ||= []).push({ az: S.az, w, h, shape: l.p.shape, link: l.id });
    }
  }
  for (const m of mods) if (m.conns && m.p.portal && m.p.portal !== 'none') { // вход подвинуть туда, где нет переходов
    const gap = z => Math.min(...m.conns.map(c => { const d = Math.abs(z * D2R - c.az) % (2 * Math.PI); return Math.min(d, 2 * Math.PI - d); })); if (gap(m.p.paz) < .95) { let bz = m.p.paz, bg = gap(bz) - .01; for (let i = 0; i < 24; i++) { const z = (m.p.paz + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 15 + 360) % 360, g = Math.min(1.25, gap(z)); if (g > bg + .02) { bg = g; bz = z; } } if (bg > .6) m.p.paz = bz; else m.p.portal = 'none'; } }
}
// Сам коридор. Строится в координатах участка, когда оба дома уже готовы.
export function link(ctx, m) {
  const R = m.R; if (!R?.A) return; const p = m.p, { D } = R, S = cross(UP, D), fa = floorAt(R.a), fb = floorAt(R.b), y0 = Math.max(fa, fb), fA = R.A.N ? null : R.a.mouth?.[m.id], fB = R.B.N ? null : R.b.mouth?.[m.id], O = [R.A.P[0], y0, R.A.P[1]];
  if (Math.abs(fa - fb) > 30) ctx.warn(`Полы домов отличаются на ${Math.round(Math.abs(fa - fb))} мм: в переходе будет ступень. Одинаковый фундамент её уберёт`);
  const loop = ccw(portalLoop(p.shape, R.w + 180, R.h + 90)), hw = Math.max(...loop.map(q => q[0])), at = (x, y, z) => add(add(O, add(mul(S, x), [0, y, 0])), mul(D, z));
  const z0 = fA ? fA.zIn : 0, z1 = R.L - (fB ? fB.zIn : 0), nA = R.A.N ? [-R.A.N[0], 0, -R.A.N[1]] : mul(D, -1), nB = R.B.N ? [-R.B.N[0], 0, -R.B.N[1]] : D;
  const off = (h, q) => ['none'].includes(h.p.clad) || !h.p.clad ? 6 : 78, PA = { p: R.A.N ? add([R.A.P[0], y0, R.A.P[1]], mul(nA, -off(R.a))) : at(0, 0, z0), n: nA }, PB = { p: R.B.N ? add([R.B.P[0], y0, R.B.P[1]], mul(nB, -off(R.b))) : at(0, 0, z1), n: nB };
  const sl = P => hw * Math.sqrt(Math.max(0, 1 / dot(P.n, D) ** 2 - 1)), ea = sl(PA), eb = sl(PB), out = (fB ? R.L - fB.zOut : R.L) - (fA ? fA.zOut : 0); if (out < 250) { ctx.warn('Дома стоят вплотную: для перехода раздвиньте их хотя бы на полметра'); return; }
  const cl = q => { q = clip3(q, PA.p, PA.n); return q.length ? clip3(q, PB.p, PB.n) : q; }, st = { stage: 3, layer: 'frame', kind: 'bar', mat: 'board' }, glass = p.type === 'glass', open = p.type === 'open';
  // рамы: стойки и верх, шаг не больше 1,2 м
  const s0 = z0 + ea + 105, s1 = z1 - eb - 105, n = Math.max(1, Math.ceil((s1 - s0) / 1200)), zs = s1 - s0 < 120 ? [(s0 + s1) / 2] : Array.from({ length: n + 1 }, (_, i) => s0 + (s1 - s0) * i / n), N = loop.length, bot = i => loop[i][1] < 1 && loop[(i + 1) % N][1] < 1, cy = R.h / 2;
  const bi = (q, r, s) => { const u = norm([r[0] - q[0], r[1] - q[1], 0]), v = norm([s[0] - r[0], s[1] - r[1], 0]), w = norm(add(u, v)); return add(mul(S, w[0]), [0, w[1], 0]); };
  for (const z of zs) loop.forEach((a, i) => { if (bot(i)) return; const b = loop[(i + 1) % N], pr = loop[(i + N - 1) % N], nx = loop[(i + 2) % N], A = at(a[0], a[1], z), B = at(b[0], b[1], z), Zd = norm(sub(B, A)), inn = add(mul(S, -(a[0] + b[0]) / 2), [0, cy - (a[1] + b[1]) / 2, 0]), sg = Math.sign(dot(cross(D, Zd), inn)) || 1;
    ctx.add({ ...st, code: 'ПР', name: 'Рама перехода', sec: [T, 145], g: beam(A, B, D, T, 145, a[1] < 1 ? { p: A, n: UP } : { p: A, n: bi(pr, a, b) }, b[1] < 1 ? { p: B, n: UP } : { p: B, n: bi(a, b, nx) }, { dx: T / 2 * sg }) }); });
  // обшивка по граням профиля
  const lo = z0 - ea - 50, hi = z1 + eb + 50; let A2 = 0;
  loop.forEach((a, i) => { if (bot(i)) return; const b = loop[(i + 1) % N], w = Math.hypot(b[0] - a[0], b[1] - a[1]); if (w < 20) return; const mid = (a[1] + b[1]) / 2, U = norm(sub(at(b[0], b[1], 0), at(a[0], a[1], 0))), Ux = mul(U, -1), nrm = cross(Ux, D), wall = mid < R.h * .62; if (open && wall) return;
    const face = (d, zA, zB) => { const o = q => add(q, mul(nrm, d)); return cl([o(at(b[0], b[1], zA)), o(at(a[0], a[1], zA)), o(at(a[0], a[1], zB)), o(at(b[0], b[1], zB))]); }, put = (q, o, t) => { if (q.length < 3) return; const or = at(b[0], b[1], 0), L2 = q.map(v => { const d = sub(v, or); return [dot(d, Ux), dot(d, D)]; }); if (Math.abs(area2(L2)) < 4000) return; ctx.add({ ...o, g: plate(add(or, mul(nrm, dot(sub(q[0], or), nrm))), Ux, D, L2, t) }); };
    const cuts = [lo, ...zs.slice(1, -1), hi]; A2 += w * (z1 - z0) / 1e6;
    if (glass && wall) for (let k = 0; k + 1 < cuts.length; k++) put(face(2, cuts[k] + 2, cuts[k + 1] - 2), { stage: 9, layer: 'open', kind: 'panel', code: 'СТ', name: 'Стеклопакет перехода', mat: 'glass' }, 28);
    else if (glass) for (let k = 0; k + 1 < cuts.length; k++) put(face(2, cuts[k] + 2, cuts[k + 1] - 2), { stage: 7, layer: 'cover', kind: 'panel', code: 'ПК', name: 'Поликарбонат перехода', mat: 'polyc' }, 10);
    else { for (const q of tiles([[0, lo], [w, lo], [w, hi], [0, hi]], [], 1250, 2500)) { const c = cl(q.map(([x, z]) => add(add(at(b[0], b[1], 0), mul(Ux, x)), mul(D, z)))); put(c, { stage: 7, layer: 'skin', kind: 'sheet', code: 'ОПХ', name: 'Обшивка перехода', mat: 'osb' }, 12); }
      put(face(13, lo, hi), wall ? { stage: 10, layer: 'clad', kind: 'panel', code: 'ФП', name: 'Наружная отделка перехода', mat: ROOFS[p.roof]?.mat || 'metal', tint: p.roofTint } : { stage: 7, layer: 'cover', kind: 'panel', code: 'КР', name: 'Кровля перехода', mat: ROOFS[p.roof]?.mat || 'metal', tint: p.roofTint }, 6);
      if (p.insul && !open) put(face(-140, lo, hi), { stage: 8, layer: 'insul', kind: 'fill', code: 'УТ', name: 'Утеплитель перехода', mat: 'wool' }, 135); } });
  // пол: лаги, настил, сваи
  const eA = fA ? fA.rim : PA, eB = fB ? fB.rim : PB, fc = q => { q = clip3(q, eA.p, eA.n); return q.length ? clip3(q, eB.p, eB.n) : q; }, zAt = (P, x) => dot(sub(P.p, at(x, 0, 0)), P.n) / dot(D, P.n), f0 = Math.min(zAt(eA, -hw), zAt(eA, hw)), f1 = Math.max(zAt(eB, -hw), zAt(eB, hw));
  if (f1 - f0 > 200) {
    if (y0 - (R.a.y || 0) < 100) { const q = fc([at(-hw, 0, f0), at(hw, 0, f0), at(hw, 0, f1), at(-hw, 0, f1)]); if (q.length) { const f = planeFrame(q[0] && dot(cross(sub(q[1], q[0]), sub(q[2], q[0])), UP) < 0 ? [...q].reverse() : q); ctx.add({ stage: 1, layer: 'found', kind: 'pour', code: 'ПЛ', name: 'Плита перехода', mat: 'conc', g: plate(add(f.o, [0, -200, 0]), f.X, f.Y, (f.n[1] < 0 ? [...q].reverse() : q).map(f.to), 200) }); } }
    else {
      for (const x of [-hw + 23, -hw / 3, hw / 3, hw - 23]) { const a = zAt(eA, x), b = zAt(eB, x); if (b - a > 150) ctx.add({ stage: 2, layer: 'floor', kind: 'bar', mat: 'board', code: 'ЛГ', name: 'Лага перехода', sec: [T, 195], g: beam(at(x, -119.5, a), at(x, -119.5, b), UP, T, 195, eA, eB) }); }
      for (const q of tiles([[-hw, f0], [hw, f0], [hw, f1], [-hw, f1]], [], 1250, 2500)) { const c = fc(q.map(([x, z]) => at(x, -22, z))); if (c.length) { const L2 = c.map(v => { const d = sub(v, at(0, -22, 0)); return [dot(d, D), dot(d, S)]; }); if (Math.abs(area2(L2)) > 4000) ctx.add({ stage: 2, layer: 'floor', kind: 'sheet', code: 'НП', name: 'Настил пола', mat: 'osb22', g: plate(at(0, -22, 0), D, S, L2, 22) }); } }
      const nb = Math.max(1, Math.ceil((f1 - f0) / 2200) - 1), up = !!R.a.on; for (let i = 1; i <= nb; i++) { const z = f0 + (f1 - f0) * i / (nb + 1); ctx.add({ stage: 1, layer: 'found', kind: 'bar', mat: 'beamT', code: 'РБ', name: 'Ростверк, брус', sec: [145, 195], g: beam(at(-hw, -217 - 97.5, z), at(hw, -217 - 97.5, z), UP, 145, 195) }); for (const x of [-hw + 200, hw - 200]) if (!up) { const q = at(x, 0, z); pileAt(ctx, q[0], q[2], y0 - 217 - 195, (ctx.gW || (() => -450))(q[0], q[2])); } }
      if (!up) ctx.found = { kind: 'piles', n: nb * 2 };
    }
    ctx.env.push({ kind: 'floor', area: 2 * hw * (f1 - f0) / 1e6, insul: false, D: 195 });
  }
  if (!open) ctx.env.push({ kind: glass ? 'glass' : 'roof', area: A2, D: 145, insul: p.insul });
  ctx.item({ name: 'Гибкое примыкание перехода к дому, лента и фартук', mat: 'memb', qty: 2 * (2 * R.h + R.w) / 1000, unit: 'м', price: 650, stage: 7 });
}

// ---------- входы и дорожки ----------
export const reach = m => { const V = shellMesh(m).V; return Math.max(...V.map(v => Math.hypot(v[0], v[2]))); };
// Куда приходит дорожка: точка у двери и направление наружу, в координатах участка
export function door(m) {
  const p = m.p, out = (x, z, n) => ({ P: toW(m, [x, z]), N: dirW(m, n) });
  if (m.fam === 'house' || m.fam === 'ngon') { const S = sides(m), ds = m.openings.filter(o => isDoor(o.type) && !(o.floor > 0)), o = ds.find(o => o.wall === 'front' || o.wall === 'w0') || ds[0], s = o && S.find(q => q.id === o.wall) || S[0]; const q = o ? s.u(0) - o.u : 0, k = (s.u(1) - s.u(0)) > 0 ? -q : q, off = (s.id === 'front' ? Math.max(p.terrace || 0, p.over > 0 ? 200 : 0) : 0) + 350; return out(s.c[0] + s.t[0] * k + s.n[0] * off, s.c[1] + s.t[1] * k + s.n[1] * off, s.n); }
  if (SHELLS.includes(m.fam)) { if (p.portal === 'none') return null; const a = p.paz * D2R, r = reach(m) + p.pd + 250; return out(r * Math.sin(a), r * Math.cos(a), [Math.sin(a), Math.cos(a)]); }
  const f = { barrel: () => [0, p.L / 2 + 250], yurt: () => [0, p.R + 700], tipi: () => [0, p.R + 600], gazebo: () => [0, p.R * Math.cos(Math.PI / p.n) + 250], deck: () => [0, p.L / 2 + 100], canopy: () => [0, p.L / 2], tub: () => [0, p.R + 1300], pier: () => [0, 150], plan: () => [0, (p.nz || 14) * (p.step || 625) / 2 + 300], platform: () => [p.W / 2 - 700, p.L / 2 + 280 * (Math.ceil(p.H / 180) - 1) + 400], play: () => [0, p.R * .8 + 100] }[m.fam]; if (!f) return null; const [x, z] = f(); return out(x, z, [0, 1]);
}
// Ближайшая точка края озера, круга или другой дорожки
function edge(m, from, mode) {
  if (m.fam === 'path') { const pts = m.route || m.p.pts; if (!pts) return null; return curve(pts, m.p.closed).reduce((b, q) => { const d = Math.hypot(q[0] - from[0], q[1] - from[1]); return !b || d < b.d ? { d, P: q } : b; }, null); }
  const l = m.fam === 'pond' ? pondLoop(m) : m.fam === 'fire' ? circleLoop(m.p.R, 40) : ['zone', 'hill'].includes(m.fam) ? blob(m.p.rx, m.p.rz, m.p.seed) : null; if (!l) { const d = door(m); return d ? { P: d.P, N: d.N } : { P: [m.x, m.z] }; }
  const t = toL(m, from), L = Math.hypot(...t) || 1, q = l.reduce((b, a) => { const k = (a[0] * t[0] + a[1] * t[1]) / Math.hypot(...a) / L; return !b || k > b.k ? { k, a } : b; }, null).a, r = Math.hypot(...q) + (m.fam === 'pond' ? mode === 'in' ? -900 : m.p.beach - 300 : -150); return { P: toW(m, [t[0] / L * r, t[1] / L * r]) };
}
export function resolvePaths(mods) {
  const by = new Map(mods.map(m => [m.id, m])), L = mods.filter(m => m.fam === 'path'); L.sort((a, b) => !!(a.p.from || a.p.to) - !!(b.p.from || b.p.to));
  for (const m of L) { const p = m.p; if (!p.from && !p.to) { m.route = p.pts ? p.pts.map(q => toW(m, q)) : null; if (m.route) m.x = m.z = m.rot = 0; continue; }
    const a = by.get(p.from), b = by.get(p.to); m.route = null; m.x = m.z = m.rot = 0; if (!a || !b) continue; const wet = p.mat === 'water', isE = q => ['pond', 'fire', 'zone', 'hill', 'path'].includes(q.fam), via = p.via || [], da = isE(a) ? null : door(a), db = isE(b) ? null : door(b), ca = da?.P || [a.x, a.z], cb = db?.P || [b.x, b.z];
    const A = da || edge(a, via[0] || cb, wet ? 'in' : ''), B = db || edge(b, via[via.length - 1] || A?.P || ca, wet ? 'in' : ''); if (!A || !B) continue; const s = q => q.N ? [[q.P[0] + q.N[0] * 1300, q.P[1] + q.N[1] * 1300]] : [], d = Math.hypot(A.P[0] - B.P[0], A.P[1] - B.P[1]); m.route = [A.P, ...(d > 4200 ? s(A) : []), ...via, ...(d > 4200 ? s(B) : []), B.P]; if (d < 700 && !via.length) m.route = null; }
}
