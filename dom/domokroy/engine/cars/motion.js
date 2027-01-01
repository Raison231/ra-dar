// Движение узлов: тела машины и их положение по состоянию (ход подвески, руль, вращение). Без three.js.
// Матрица тела: [r00,r01,r02, r10,r11,r12, r20,r21,r22, tx,ty,tz], точка p → R·p + t. Все в мм.
import { add, sub, mul, dot, cross, norm, len, dist, clamp } from './geo.js';
export const I = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];
export const ap = (m, p) => [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[9], m[3] * p[0] + m[4] * p[1] + m[5] * p[2] + m[10], m[6] * p[0] + m[7] * p[1] + m[8] * p[2] + m[11]];
export const mm = (a, b) => { const o = new Array(12); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; const t = ap(a, [b[9], b[10], b[11]]); o[9] = t[0]; o[10] = t[1]; o[11] = t[2]; return o; };
export const shift = d => [1, 0, 0, 0, 1, 0, 0, 0, 1, d[0], d[1], d[2]];
const about = (R, c, to = c) => { const m = [...R, 0, 0, 0], q = ap(m, c); m[9] = to[0] - q[0]; m[10] = to[1] - q[1]; m[11] = to[2] - q[2]; return m; };
const axR = (ax, a) => { const [x, y, z] = norm(ax), s = Math.sin(a), c = Math.cos(a), k = 1 - c; return [c + x * x * k, x * y * k - z * s, x * z * k + y * s, y * x * k + z * s, c + y * y * k, y * z * k - x * s, z * x * k - y * s, z * y * k + x * s, c + z * z * k]; };
export const turn = (c, ax, a) => about(axR(ax, a), c);
const alignR = (u, v) => { const w = cross(u, v), s = len(w), c = clamp(dot(u, v), -1, 1); return s < 1e-9 ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : axR(w, Math.atan2(s, c)); };
// Отрезок a0b0 → a1b1. mode: 's' тянется, 'a' держится за a, 'b' держится за b
export function seg(a0, b0, a1, b1, mode) {
  const L0 = dist(a0, b0), L1 = dist(a1, b1), u = mul(sub(b0, a0), 1 / L0), v = mul(sub(b1, a1), 1 / (L1 || 1)), R = alignR(u, v); if (mode === 'b') return about(R, b0, b1); if (mode === 'a') return about(R, a0, a1);
  const k = L1 / L0 - 1, S = [0, 1, 2].flatMap(i => [0, 1, 2].map(j => (i === j ? 1 : 0) + k * u[i] * u[j])), q = [...R, 0, 0, 0], M = mm(q, [...S, 0, 0, 0]).slice(0, 9); return about(M, a0, a1);
}
// Кулиса поршня: t в радианах от верхней мёртвой точки
export const slider = (r, l, a) => r * Math.cos(a) + Math.sqrt(l * l - (r * Math.sin(a)) ** 2);
const lift = (a, a0, a1) => { const x = (a - a0) / (a1 - a0); return x > 0 && x < 1 ? Math.sin(Math.PI * x) ** 2 : 0; };

// Угол рычага, при котором конец B поднимается на t
function arm(P, ax, B, t) { const f = a => ap(turn(P, ax, a), B)[1] - B[1] - t; let a = 0; for (let i = 0; i < 12; i++) { const v = f(a), g = (f(a + 1e-4) - v) / 1e-4; if (Math.abs(g) < 1e-3) break; const n = clamp(a - v / g, -1.1, 1.1); if (Math.abs(n - a) < 1e-7) { a = n; break; } a = n; } return a; }
function wheelMove(u, t, st) { // тела одного колеса; t: подъём центра колеса
  if (u.type === 'aarm' && t) { let q = t, o; for (let i = 0; i < 5; i++) { o = wheelAt(u, q, 0); const e = t - (ap(o.up, u.C)[1] - u.C[1]); if (Math.abs(e) < .05) break; q += e; } return st ? wheelAt(u, q, st) : o; } return wheelAt(u, t, st);
}
function wheelAt(u, t, st) {
  const o = {}; if (u.type === 'aarm') {
    const al = norm(sub(u.lo[1], u.lo[0])), lo = turn(u.lo[0], al, arm(u.lo[0], al, u.LB, t)), LB = ap(lo, u.LB), au = norm(sub(u.ua[1], u.ua[0])), L = dist(u.LB, u.UB); let a = arm(u.ua[0], au, u.UB, t); const f = x => dist(ap(turn(u.ua[0], au, x), u.UB), LB) - L; for (let i = 0; i < 14; i++) { const v = f(a), g = (f(a + 1e-4) - v) / 1e-4; if (Math.abs(v) < 1e-4 || Math.abs(g) < 1e-3) break; a = clamp(a - v / g, -1.1, 1.1); }
    const hi = turn(u.ua[0], au, a), UB = ap(hi, u.UB), k0 = norm(sub(u.UB, u.LB)), k1 = norm(sub(UB, LB)); let up = about(alignR(k0, k1), u.LB, LB); o.cam = Math.acos(clamp(dot(k0, k1), -1, 1)); o.err = Math.abs(dist(LB, UB) - L); if (u.steer && st) up = mm(turn(LB, k1, st), up); o.lo = lo; o.hi = hi; o.up = up;
  } else if (u.type === 'swing' || u.type === 'trail') { const ax = u.ax || [1, 0, 0]; o.lo = o.up = turn(u.pv, ax, arm(u.pv, ax, u.C, t)); }
  else if (u.type === 'fork') { const k = turn(u.h, u.u, st || 0); o.hi = k; o.up = o.lo = mm(k, shift(mul(u.u, t / Math.max(.3, u.u[1])))); }
  else o.lo = o.up = shift([0, 0, 0]); return o;
}
// Поворот по Аккерману: средний угол → угол каждого колеса
export const acker = (st, C, wb) => { if (Math.abs(st) < 1e-5) return 0; const R = wb / Math.tan(Math.abs(st)), s = Math.sign(st) * Math.sign(C[0] || 1); return Math.sign(st) * Math.atan(wb / Math.max(200, R - s * Math.abs(C[0]))); };
export function motion(b) {
  const { d } = b, mo = b.mo, U = mo.u;
  function solve(s = {}) {
    const B = { ch: I }, st = clamp(s.steer || 0, -.75, .75), cr = s.crank || 0, t = i => clamp(s.t?.[i] || 0, -U[i].dn, U[i].up); let rk = 0, nr = 0;
    U.forEach((u, i) => { const a = u.type === 'fork' ? st : u.steer ? acker(st, u.C, d.wb) : 0, o = wheelMove(u, t(i), a, d.wb); if (u.type === 'swing' && u.pair != null) { const o2 = wheelMove(u, (t(i) + t(u.pair)) / 2, 0); Object.assign(o, o2); } for (const k of ['lo', 'hi', 'up']) if (o[k]) B[k + ':' + u.id] = o[k]; const w = s.wheel?.[u.solid ? U.findIndex(q => q.solid) : i] || 0; B['spin:' + u.id] = mm(o.up, turn(u.C, [1, 0, 0], w)); if (u.arm) { rk += ap(o.up, u.arm)[0] - ap(wheelMove(u, t(i), 0).up, u.arm)[0]; nr++; } });
    B.rack = shift([nr ? rk / nr : 0, 0, 0]); if (mo.sw) B.sw = turn(mo.sw.c, mo.sw.ax, (mo.sw.k || 1) * st); if (mo.bars) B.bars = turn(mo.bars.c, mo.bars.ax, st); if (mo.noz) B.noz = turn(mo.noz, [0, 1, 0], st * .6);
    if (mo.cr) { const E = mo.cr; B.crank = turn(E.c, E.ax, cr * E.dir); B.cam = null; for (const [i, q] of E.cyl.entries()) { const p = cr - q.f, x = slider(E.r, E.l, p) - (E.r + E.l); B['pis' + i] = shift(mul(q.d, x)); const pin = add(q.o, mul(ap([...axR(E.ax, p * E.dir), 0, 0, 0], q.d), E.r)), w = add(q.o, mul(q.d, x + E.r + E.l)), p0 = add(q.o, mul(q.d, E.r)), w0 = add(q.o, mul(q.d, E.r + E.l)); B['rod' + i] = seg(p0, w0, pin, w, 'a'); const c4 = ((p / Math.PI * 180) % 720 + 720) % 720, v = -E.lift; B['vin' + i] = shift(mul(q.d, v * Math.max(lift(c4, 350, 580), lift(c4 + 720, 350, 580)))); B['vex' + i] = shift(mul(q.d, v * Math.max(lift(c4, 140, 370), lift(c4 - 720, 140, 370)))); }
      for (const [i, k] of E.cams.entries()) B['cam' + i] = turn(k.c, E.ax, cr / 2 * E.dir); }
    const ax = s.wheel?.[mo.dr] || 0; for (const [k, r] of Object.entries(mo.rot)) B[k] = turn(r.c, r.ax, (r.of === 'crank' ? cr : r.of === 'axle' ? ax : s.fan ?? cr * .8) * (r.k || 1));
    if (mo.ped) [s.clutch, s.brake, s.throttle].forEach((v, i) => B['ped' + i] = turn(mo.ped, [1, 0, 0], -(v || 0) * .22));
    return B;
  }
  // Преобразование одной сетки по её правилу
  const M = q => q || I; function xf(mv, B) { if (!mv || mv.flex) return null; if (mv.b) return M(B[mv.b]); return seg(mv.p, mv.q, ap(M(B[mv.A]), mv.p), ap(M(B[mv.Z]), mv.q), mv.m); }
  return { u: U, solve, xf };
}
// Границы хода: по ходу штока амортизатора и углу рычага
export function travel(b) { for (const [i, u] of b.mo.u.entries()) { u.i = i; if (u.type === 'rigid') { u.up = u.dn = 0; continue; } if (u.type === 'fork') { u.up = u.fk || 85; u.dn = 35; u.mr = Math.max(.3, u.u[1]); continue; } const S = u.sh; if (!S) { u.up = 60; u.dn = 40; continue; } const L0 = dist(S.p, S.q), C = L0 * .19, R = L0 * .085, mx = (u.r || 300) * .62, L = t => { const o = wheelMove(u, t, 0); return dist(ap(o.lo, S.p), S.q); }, ok = t => { const o = wheelMove(u, t, 0); return !(o.err > .05) && !(o.cam > .2) && Math.abs(ap(o.up, u.C)[1] - u.C[1] - t) < 1 && Math.abs(ap(o.up, u.C)[0] - u.C[0]) < 55; }; u.stroke = C + R; let t = 0; while (t < mx && L0 - L(t + 2) < C && ok(t + 2)) t += 2; u.up = t; t = 0; while (t < mx * .6 && L(-t - 2) - L0 < R && ok(-t - 2)) t += 2; u.dn = t; u.mr = (L(-10) - L(10)) / 20; } }
