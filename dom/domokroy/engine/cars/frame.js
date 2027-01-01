// Рамы: набор труб с осями, гибами и запилами. Порядок труб = порядок стыковки: более ранняя идёт насквозь, поздняя запиливается по ней.
import { TUBE, ENG, TYRE } from './catalog.js';
import { add, sub, mul, dot, cross, norm, len, dist, lerp, mir, perp, bendPath, sweep, clamp, D, rot } from './geo.js';

export class Frame {
  constructor(c) { this.c = c; this.t = []; this.by = {}; this.at = {}; this.pl = []; }
  tube(id, n, pts, o = {}) { const sec = o.s || 'm', [od, w, price] = TUBE[this.c.px?.['t:' + id.replace(/[LR]$/, '')]] || TUBE[sec === 'm' ? this.c.tubeM : this.c.tubeA], t = { id, n, pts, R: o.R ?? Math.max(60, od * 3), od, w, price, sec, grp: o.g || 'frame', bp: bendPath(pts, o.R ?? Math.max(60, od * 3)) }; this.t.push(t); this.by[id] = t; return t; }
  pair(id, n, pts, o) { this.tube(id + 'L', n + ' Л', pts, o); this.tube(id + 'R', n + ' П', pts.map(mir), o); }
  cross(id, n, p, o) { this.tube(id, n, [p, mir(p)], { s: 'a', ...o }); }
  // Точка на прямом участке трубы, где координата ax равна val
  on(id, ax, val, k = 0) { const P = this.by[id].pts, hit = []; for (let i = 0; i < P.length - 1; i++) { const a = P[i][ax], b = P[i + 1][ax]; if (Math.abs(a - b) > 1e-6 && (val - a) * (val - b) <= 1e-6) hit.push(lerp(P[i], P[i + 1], (val - a) / (b - a))); } if (!hit.length) { const A = P[0], Z = P.at(-1); return Math.abs(A[ax] - val) < Math.abs(Z[ax] - val) ? A : Z; } return hit[Math.min(k, hit.length - 1)]; }
}

// ---------- Общие размеры ----------
export function dims(c) {
  const wF = TYRE[c.wF], wR = TYRE[c.wR], E = ENG[c.eng], d = { rF: (wF?.d || 0) / 2, rR: (wR?.d || 0) / 2, wF: wF?.w || 0, wR: wR?.w || 0, y0: c.clr || 0, E };
  if (['buggy', 'super', 'tadpole'].includes(c.type)) {
    const one = c.seats === 1; d.wf = one ? 340 : 610; d.fw = c.type === 'super' ? 215 : 190; const el = E.behind ? 330 : E.dim[2] + 130; d.single = c.type === 'tadpole';
    d.zB = Math.round(d.single ? d.rR + 175 + Math.max(120, E.dim[2] * .75) : Math.max(d.rR + 85, el)); d.rows = c.seats === 4 ? 2 : 1; d.cab = d.rows === 2 ? 860 : 0; d.minWb = Math.ceil((d.zB + d.cab + 1080) / 10) * 10; d.wb = Math.max(c.wb, d.minWb);
    d.zD = Math.min(d.wb - d.rF - 95, d.zB + d.cab + 980); d.H = c.H; d.zP = Math.min(d.zD + 420, d.wb + 40); d.zG = E.behind ? -Math.min(700, E.dim[2] * .7) : -Math.max(210, d.rR * .75); d.zN = d.wb + 175;
    d.xr = d.single ? 130 : Math.min(clamp(E.dim[0] / 2 + 25, 230, 455), c.tR / 2 - d.wR / 2 - 90); d.ys = 340; d.tilt = c.type === 'super' ? 130 : 70; d.wt = d.wf - (c.type === 'super' ? 90 : 60);
  } else d.wb = c.wb;
  return d;
}

const wF0 = k => clamp(TYRE[k].r * 12.7 / 165, .72, 1.12);
// Балка верхних рычагов между стойками: стоит так, чтобы верхний рычаг шёл почти параллельно нижнему, тогда колесо не заваливается на ходе
function upBeam(F, d, id, n, pa, pb, lo, up, z, r, k, at) { const l = lo(z)[1] - 6, y = r + 88 * k + .88 * (l - (r - 88 * k)) + 4, hi = up(z)[1]; if (y > hi - 55) { F.at[at] = up; return; } const yy = Math.max(y, l + 105); F.pair(id, `Балка ${n} верхних рычагов`, [F.on(pa + 'L', 1, yy), F.on(pb + 'L', 1, yy)], { s: 'm' }); F.at[at] = q => F.on(id + 'L', 2, q); }
function cage(F, c, d) {
  const { y0, wf, fw, zB, zD, wb, H, xr, zG, zN, wt, tilt } = d, open = c.frame === 'open', sup = c.type === 'super', top = y0 + H, zt = y => zB - tilt * (y - y0) / H, up = y0 + (sup ? 300 : 330), Hh = open ? Math.min(H, sup ? 900 : 1060) : H, topH = y0 + Hh;
  const zz = d.single ? d.rR + 120 : zG, zk = d.single ? zB : zB;
  F.pair('rail', 'Лонжерон нижний', [[xr, y0 + (d.single ? 60 : 20), zz], ...(d.single ? [] : [[xr + 4, y0 + 8, 185]]), [wf, y0, zk - 75], [wf, y0, zD + 60], [fw, y0 + 30, zN]]);
  F.tube('hoop', 'Главная дуга', [[wf, y0, zB], [wf + 15, y0 + Hh * .55, zt(y0 + Hh * .55)], [wt - 40, topH, zt(topH)], [-(wt - 40), topH, zt(topH)], [-wf - 15, y0 + Hh * .55, zt(y0 + Hh * .55)], [-wf, y0, zB]], { R: 120 });
  if (c.frame === 'four') { const z2 = zB + d.cab; F.tube('hoop2', 'Вторая дуга', [[wf, y0, z2], [wf + 15, y0 + H * .55, z2 - 30], [wt - 40, top, z2 - 60], [-(wt - 40), top, z2 - 60], [-wf - 15, y0 + H * .55, z2 - 30], [-wf, y0, z2]], { R: 120 }); }
  const xR = wt - 110, dy = Math.min(420, (H - 60) * .42);
  if (open) { const yl = y0 + (sup ? 520 : 600), zl = zD - 60; F.tube('fhoop', 'Передняя дуга', [[wf, y0, zD], [wf - 10, y0 + 330, zD - 25], [wf - 90, yl, zl], [-(wf - 90), yl, zl], [-wf + 10, y0 + 330, zD - 25], [-wf, y0, zD]], { R: 90 }); }
  else { const z1 = c.frame === 'four' ? zB + d.cab - 60 : zt(top), zW = zD - (sup ? Math.min(620, zD - z1 - 260) : dy), a = [xR, top, z1], b = [xR - 10, top - (sup ? 40 : 30), zW]; F.pair('halo', 'Крыша и стойка', [a, b, [wf, y0, zD]], { R: 130 }); if (c.frame === 'four') F.pair('roof2', 'Продольная крыши', [[xR, top, zt(top)], [xR, top, z1]], {}); }
  const leg = open ? 'fhoop' : 'haloL', L = y => { const p = F.on(leg, 1, y0 + y); return [Math.abs(p[0]), p[1], p[2]]; }, hp = y => { const p = F.on('hoop', 1, y0 + y); return [Math.abs(p[0]), p[1], p[2]]; };
  const sf = L(up - y0 + 10), sr = hp(up - y0);
  if (c.frame === 'four') { const m = F.on('hoop2', 1, up + 5); F.pair('sim', 'Боковая защита задняя', [sr, m]); F.pair('sim2', 'Боковая защита передняя', [m, sf]); } else F.pair('sim', 'Боковая защита', [sr, sf]);
  // нос
  const yn = up - 15, f0 = L(yn - y0 - 25); F.pair('nose', 'Верхняя балка носа', [f0, [fw, yn, zN]]);
  const RL = z => F.on('railL', 2, z), NL = z => F.on('noseL', 2, z); F.at.RL = RL; F.at.NL = NL;
  for (const [k, z, n] of [['a', zN - 24, 'передняя'], ['b', wb - 175, 'задняя']]) { F.pair('nv' + k, `Стойка носа ${n}`, [RL(z), NL(z)], { s: 'a' }); F.cross('nl' + k, `Поперечина носа ${n}, низ`, RL(z)); F.cross('nu' + k, `Поперечина носа ${n}, верх`, NL(z)); }
  upBeam(F, d, 'uf', 'передних', 'nva', 'nvb', RL, NL, wb, d.rF, wF0(c.wF), 'UF');
  const nw = NL(wb), yS = y0 + (sup || d.single ? 470 : 600); F.at.fs = [nw[0] * .82, yS, wb]; F.tube('stow', 'Башня передних амортизаторов', [nw, [nw[0] * .82, yS, wb], [-nw[0] * .82, yS, wb], mir(nw)], { s: 'm', R: 60 });
  F.pair('nd', 'Раскос носа', [RL(wb - 175), NL(zN - 24)], { s: 'a' });
  // пол и поперечины
  F.cross('fb', 'Поперечина пола задняя', [wf, y0, zB]); F.cross('fd', 'Поперечина пола передняя', [wf, y0, zD]); if (d.rows === 2) F.cross('fm', 'Поперечина пола средняя', [wf, y0, zB + d.cab]);
  F.cross('dash', 'Поперечина приборной панели', L(up - y0 + 110), { s: 'm' });
  F.tube('fx', 'Диагональ пола', [[wf, y0, zB + (d.rows === 2 ? d.cab : 0)], [-wf, y0, zD]], { s: 'a' });
  if (!open) { F.cross('rf', 'Поперечина крыши передняя', F.on('haloL', 2, F.by.haloL.pts[1][2] - 150), { s: 'm' }); F.tube('rx', 'Диагональ крыши', [F.on('haloL', 2, F.by.haloL.pts[0][2] + 85), F.on('haloR', 2, F.by.haloL.pts[1][2] - 150)], { s: 'a' }); }
  const yu = y0 + Math.max(320, d.rR * .95), ur = Math.abs(yu + 45 - sr[1]) < 60 ? sr[1] - y0 + 62 : yu - y0 + 45, hb = hp(!d.single && Math.abs(Hh * .55 - 110 - ur) < 55 ? ur + 58 : Hh * .55 - 110); F.cross('belt', 'Поперечина ремней', hb, { s: 'm' }); F.at.belt = hb;
  F.tube('hd', 'Диагональ главной дуги', [mir(hp(60)), hp(Hh * .55 - 175)], { s: 'm' });
  // задняя часть
  if (d.single) {
    F.at.pv = RL(zz + 12); F.pair('rb', 'Подкос дуги', [hp(Hh * .62), RL(zz + 70)], { s: 'm' }); F.cross('r1', 'Поперечина маятника', RL(zz + 12)); F.cross('r2', 'Поперечина амортизатора', F.on('rbL', 1, y0 + 395), { s: 'm' }); F.at.rs = F.on('rbL', 1, y0 + 395);
  } else {
    const g2 = [xr, yu, zz]; F.pair('ru', 'Верхняя балка мотора', [hp(ur), [xr + 4, yu + (hp(ur)[1] - yu) * .3, 185], g2]); const RU = z => F.on('ruL', 2, z); F.at.RU = RU;
    F.pair('rva', 'Стойка кормы', [RL(zz + 25), RU(zz + 25)], { s: 'a' }); F.cross('r1', 'Поперечина кормы, низ', RL(zz + 25)); F.cross('r2', 'Поперечина кормы, верх', RU(zz + 25)); const zv = Math.min(150, zB - 200); F.pair('rvb', 'Стойка подвески', [RL(zv), RU(zv)], { s: 'a' }); F.cross('r3', 'Поперечина под мотором', RL(zv)); if (c.sR === 'aarm') upBeam(F, d, 'ub', 'задних', 'rva', 'rvb', RL, RU, 0, d.rR, wF0(c.wR), 'UB');
    F.pair('rb', 'Подкос дуги', [hp(Hh * .55 - 5), RU(zz + 110)], { s: 'm' }); F.at.rs = F.on('rbL', 1, yu + 95); F.cross('r4', 'Поперечина амортизаторов', F.at.rs, { s: 'm' }); F.pair('rd', 'Раскос кормы', [RL(zv - 1), RU(zz + 26)], { s: 'a' });
  }
  if (c.bar && !d.single) { const y = y0 + (sup ? 60 : 130), b = RL(zN - 85); F.tube('bump', 'Передний отбойник', [NL(zN - 140), [fw + 60, y0 + 330, zN + 130], [fw + 60, y0 + 90, zN + 130], [b[0], b[1], b[2]]], { s: 'a', R: 60 }); const t = F.by.bump; t.n = 'Передний отбойник Л'; F.tube('bumpR', 'Передний отбойник П', t.pts.map(mir), { s: 'a', R: 60 }); F.cross('bx', 'Поперечина отбойника', [fw + 60, y0 + 210, zN + 130]); }
}

function quad(F, c, d) {
  const { y0, wb } = d, zP = d.rR + 165, xi = 95, zf = wb + 150, yt = y0 + 450; d.zP = zP; d.H = 470;
  F.pair('low', 'Нижняя балка', [[xi + 15, y0 + 130, zP], [xi + 15, y0, zP + 130], [xi + 15, y0, wb - 330], [xi - 10, y0 + 40, zf]], { R: 90 });
  F.pair('top', 'Верхняя балка', [[xi, y0 + 440, -110], [xi + 5, yt - 40, zP + 10], [xi + 5, yt + 10, wb - 420], [xi - 20, y0 + 270, zf]], { R: 90 }); const lo = z => F.on('lowL', 2, z), tp = z => F.on('topL', 2, z); F.at.RL = lo; F.at.NL = tp;
  F.pair('pv', 'Стойка маятника', [lo(zP + 6), tp(zP + 6)], { s: 'm' }); F.cross('p1', 'Поперечина маятника', lo(zP + 6), { s: 'm' }); F.cross('p2', 'Поперечина седла', tp(zP + 6)); F.pair('ps', 'Подкос седла', [F.on('pvL', 1, y0 + 230), tp(-40)], { s: 'a' }); F.cross('p3', 'Поперечина кормы', tp(-100)); F.cross('sh', 'Поперечина амортизатора', tp(zP - 70), { s: 'm' }); F.at.rs = [0, tp(zP - 70)[1], zP - 70];
  for (const [k, z, n] of [['a', zf - 22, 'передняя'], ['b', wb - 175, 'задняя']]) { F.pair('nv' + k, `Стойка носа ${n}`, [lo(z), tp(z)], { s: 'a' }); F.cross('nl' + k, `Поперечина носа ${n}, низ`, lo(z)); F.cross('nu' + k, `Поперечина носа ${n}, верх`, tp(z)); }
  upBeam(F, d, 'uf', 'передних', 'nva', 'nvb', lo, tp, wb, d.rF, wF0(c.wF), 'UF'); F.cross('m1', 'Поперечина под мотором', lo(zP + 200)); const q = tp(wb - 20); F.at.fs = [q[0] + 25, q[1] + 170, wb - 20]; F.tube('stow', 'Башня амортизаторов', [q, F.at.fs, mir(F.at.fs), mir(q)], { R: 50 }); F.at.bar = [0, q[1] + 330, wb - 330]; F.at.st = [0, q[1] + 170, wb - 20];
  if (c.rack) { const y = y0 + 560; F.tube('rkr', 'Задний багажник', [[xi, y0 + 440, -90], [230, y, -120], [230, y, -420], [-230, y, -420], [-230, y, -120], [-xi, y0 + 440, -90]].map((p, i) => i === 0 || i === 5 ? [Math.sign(p[0]) * tp(-90)[0], tp(-90)[1], -90] : p), { s: 'a', R: 60 }); F.cross('rk2', 'Поперечина багажника', [230, y, -270]); F.cross('rk3', 'Поперечина багажника', [230, y, -190]); }
  if (c.bar) { const b = lo(zf - 20), e = tp(zf - 40); F.tube('bump', 'Отбойник', [e, [170, e[1] + 30, zf + 150], [170, y0 + 90, zf + 150], b], { s: 'a', R: 60 }); F.by.bump.n = 'Отбойник Л'; F.tube('bumpR', 'Отбойник П', F.by.bump.pts.map(mir), { s: 'a', R: 60 }); F.cross('bx', 'Поперечина отбойника', [170, y0 + 180, zf + 150]); }
}

// Рулевая геометрия: наклон rake от вертикали, вылет траверс off
export function head(c, d) { const a = (c.rake || 26) * D, off = c.rake > 30 ? 45 : 32, u = [0, Math.cos(a), -Math.sin(a)], f = [0, Math.sin(a), Math.cos(a)], ax = [0, d.rF, d.wb], A = sub(ax, mul(f, off)), h = Math.max(d.rF + 185, 470), lo = add(A, mul(u, h)), hi = add(lo, mul(u, 170)); return { a, u, f, ax, off, lo, hi, trail: (d.rF * Math.sin(a) - off) / Math.cos(a) }; }

function moto(F, c, d) {
  const h = head(c, d), { y0, wb } = d, E = d.E, tri = c.type === 'trike', hard = c.frame === 'hard', xm = clamp(E.dim[0] / 2 - 40, 110, 175); d.h = h; const zP = d.rR + (hard ? 60 : 130), yP = Math.max(y0 + 130, d.rR + 15), hm = lerp(h.lo, h.hi, .82), hl = lerp(h.lo, h.hi, .16), ySeat = tri || hard ? y0 + 470 : y0 + Math.max(560, 470 + (c.body === 'scram' ? 90 : 60)); d.zP = zP; d.yP = yP; d.ySeat = ySeat;
  F.tube('head', 'Рулевая колонка', [h.lo, h.hi], { s: 'm', R: 0 }); F.by.head.od = 54; F.by.head.w = 5; F.by.head.sp = 'Точёная втулка под подшипники'; F.by.head.price = 40;
  const zs = zP + 25, zx = 135; if (tri) { const xa = d.xa = c.tR / 2 - d.wR / 2 - 95; F.tube('ax1', 'Поперечина моста передняя', [[xa, d.rR, zx], [-xa, d.rR, zx]], { s: 'm' }); F.tube('ax2', 'Поперечина моста задняя', [[xa, d.rR, -zx], [-xa, d.rR, -zx]], { s: 'm' }); } const E1 = Math.max(E.dim[1] + 40, 420);
  if (c.frame === 'trellis') {
    F.pair('tt', 'Верхний пояс', [add(hm, [20, 0, -4]), [xm + 15, Math.max(ySeat - 90, y0 + 430), zP + 250], [xm - 10, ySeat - 70, zP - 10], [70, ySeat + 40, -120]], { s: 'm', R: 90 });
    F.pair('tl', 'Нижний пояс', [add(hl, [20, 0, -2]), [xm + 15, Math.max(y0 + 250, hl[1] - 330), zP + 300], [xm, yP - 20, zP - 20]], { s: 'm', R: 90 });
    const T = z => F.on('ttL', 2, z), W = z => F.on('tlL', 2, z), z0 = zP + 48, z1 = wb - (wb - h.lo[2]) - 130, N = 5; for (let i = 0; i < N; i++) { const a = z0 + (z1 - z0) * i / N, b = z0 + (z1 - z0) * (i + 1) / N; F.pair('w' + i, `Раскос ${i + 1}`, i % 2 ? [T(a), W(b - 28)] : [W(a), T(b - 28)], { s: 'a' }); }
    F.cross('x1', 'Поперечина пояса', T(zP + 260)); F.cross('x2', 'Поперечина маятника', W(zP + 12), { s: 'm' }); F.cross('x3', 'Поперечина седла', T(zP - 20)); F.at.RL = W; F.at.TP = T; F.pair('ss', 'Подкос седла', [W(zP - 8), T(-40)], { s: 'a' });
    F.tube('loop', 'Дуга хвоста', [T(-70), [80, ySeat + 55, -260], [-80, ySeat + 55, -260], mir(T(-70))], { s: 'a', R: 60 });
  } else {
    const back = hard ? (tri ? zx : 25) : null, xb = xm + 15;
    F.pair('dn', 'Передняя колыбель', [add(hl, [22, -2, -4]), [xb, y0 + 25, Math.min(h.lo[2] + 60, zP + 60 + E.dim[2] + 170)], [xb, y0 + 12, zP + 70], hard ? [tri ? xb : 120 + d.wR * .1, tri ? d.rR : d.rR, back] : [xb - 10, yP + 10, zP]], { R: 90 });
    F.pair('tt', 'Верхняя балка', [add(hm, [22, 0, -4]), [xb - 30, ySeat - 40, zP + 260], [xb - 30, ySeat - 60, hard ? zP + 40 : zs - 60], hard ? [tri ? xb - 70 : 125 + d.wR * .1, d.rR + (tri ? 0 : 45), tri ? zx : back + 15] : [75, ySeat + (c.body === 'cafe' ? 10 : 30), -140]], { s: 'm', R: 110 });
    const T = z => F.on('ttL', 2, z), W = z => { const p = F.by.dnL.pts, i = 1; return F.on('dnL', 2, z, 9); }; F.at.RL = W; F.at.TP = T; const W0 = z => { const p = F.by.dnL.pts; return z > p[2][2] ? lerp(p[1], p[2], clamp((p[1][2] - z) / (p[1][2] - p[2][2]), 0, 1)) : lerp(p[2], p[3], (p[2][2] - z) / (p[2][2] - p[3][2])); }; F.at.RL = W0;
    F.pair('sv', 'Подседельная стойка', [W0(hard ? zP + 90 : zP + 8), T(hard ? zP + 80 : zs)], { s: 'm' }); F.cross('x1', 'Поперечина нижняя', W0(zP + 96)); F.cross('x2', 'Поперечина маятника', F.on('svL', 1, hard ? y0 + 110 : yP + 50), { s: 'm' }); F.cross('x3', 'Поперечина седла', T(hard ? zP + 120 : zs + 45)); F.cross('x4', 'Поперечина передняя', W0(F.by.dnL.pts[1][2] - 60)); F.pair('gu', 'Усилитель колонки', [lerp(F.by.dnL.pts[0], F.by.dnL.pts[1], .3), T(h.lo[2] - 170)], { s: 'a' });
    if (!hard) { F.pair('ss', 'Подкос седла', [F.on('svL', 1, yP + 130), T(-60)], { s: 'a' }); F.tube('loop', 'Дуга хвоста', [T(-100), [70, ySeat + (c.body === 'cafe' ? 30 : 45), -250], [-70, ySeat + (c.body === 'cafe' ? 30 : 45), -250], mir(T(-100))], { s: 'a', R: 55 }); F.cross('sx', 'Поперечина амортизаторов', T(-30), { s: 'm' }); F.at.rs = T(-30); }
  }
  if (tri) { // задний мост: две поперечины и щёки под подшипники оси
    const xa = d.xa, y = d.rR, soft = !hard;
    if (soft) { F.pair('bl', 'Продольная моста нижняя', [F.on('svL', 1, yP + 100), [150, y, zx]], { s: 'm' }); F.pair('bu', 'Подкос моста', [F.at.TP(-60), [220, y, -zx]], { s: 'm' }); F.pair('bv', 'Подкос моста передний', [F.at.TP(-20), [220, y, zx]], { s: 'a' }); } else { F.pair('bu', 'Подкос моста', [F.on('ttL', 1, y + 150, 9), [xa * .6, y, -zx]], { s: 'm' }); }
    F.pair('sd', 'Щека моста', [[xa - 14, y, zx], [xa - 14, y, -zx]], { s: 'm' }); F.pair('sm', 'Продольная моста', [[d.wR * .1 + 120, y, zx], [d.wR * .1 + 120, y, -zx]], { s: 'a' });
    if (c.rack) { const w = Math.min(260, xa - 24), yy = Math.max(y + d.rR + 170, d.ySeat + 125); F.tube('rk', 'Рама ящика', [[w, y, zx], [w, yy, zx], [-w, yy, zx], [-w, y, zx]], { s: 'a', R: 60 }); F.tube('rk1', 'Рама ящика задняя', [[w, y, -zx], [w, yy, -zx], [-w, yy, -zx], [-w, y, -zx]], { s: 'a', R: 60 }); F.pair('rk2', 'Продольная ящика', [[w - 55, yy, zx], [w - 55, yy, -zx]], { s: 'a' }); }
  }
}

function jet(F, c, d) {
  const L = c.L, W = c.W, boat = c.type === 'jetboat', car = c.type !== 'jet', y = boat ? 180 : 190, xe = clamp(d.E.dim[0] / 2 + 40, 180, 290), z0 = -L / 2 + 520, z1 = L / 2 - (car ? 900 : 850); d.L = L; d.W = W; d.car = car; d.xe = xe; d.z0 = z0; d.z1 = z1; d.yb = y; d.wb = L; d.boat = boat; d.H = boat ? 0 : car ? 760 : 0; const xs = boat ? Math.min(W / 2 - 220, 690) : W / 2 - (car ? 190 : 150); if (boat) { d.sole = 270; d.y0w = 1; }
  d.ze = boat ? z0 + 150 + d.E.dim[2] / 2 : car ? z0 + 420 + d.E.dim[2] / 2 : -L * .07; if (boat) { d.aft = Math.max(760, 88 + d.E.dim[1] + 50); d.zw = d.ze + d.E.dim[2] / 2 + 130 + 880; }
  const zs = [z0 + 20, d.ze - d.E.dim[2] / 2 - 60, d.ze + d.E.dim[2] / 2 + 60, z1 - 20]; zs.forEach((z, i) => { F.tube('x' + i, `Поперечина ${i + 1}`, [[xs, y + 60, z], [xe + 70, y, z], [-xe - 70, y, z], [-xs, y + 60, z]], { s: 'm', R: 60 }); });
  zs.slice(1).forEach((z, i) => F.pair('bed' + i, `Ложе мотора ${i + 1}`, [[xe, y, zs[i]], [xe, y, z]]));
  F.pair('side', 'Бортовая балка', [[xs, y + 60, zs[0] - 40], [xs, y + 60, zs[3] + 40]], { s: 'm' });
  if (car) { const zb = d.ze + d.E.dim[2] / 2 + 130, H = d.H; d.zB = zb; if (!boat) { F.tube('hoop', 'Дуга за сиденьями', [[xs, y + 60, zb], [xs - 20, y + 60 + H * .6, zb - 60], [xs - 110, y + 60 + H, zb - 110], [-(xs - 110), y + 60 + H, zb - 110], [-xs + 20, y + 60 + H * .6, zb - 60], [-xs, y + 60, zb]], { R: 110 }); F.pair('rb', 'Подкос дуги', [F.on('hoop', 1, y + 60 + H * .5), [xs, y + 60, z0 + 60]], { s: 'm' }); const t = F.on('hoop', 1, y + 60 + H * .5); F.cross('belt', 'Поперечина ремней', t); } F.cross('dash', 'Поперечина приборной панели', [xs, y + 60, zb + 940]); const yh = boat ? d.sole + 490 : y + 440; F.tube('fh', boat ? 'Дуга консоли' : 'Передняя дуга', [[xs, y + 60, zb + 900], [xs - 60, yh, zb + 850], [-xs + 60, yh, zb + 850], [-xs, y + 60, zb + 900]], { s: 'a', R: 90 }); F.at.st = [0, yh, zb + 850]; }
  else { const T = d.top = Math.max(575, 88 + d.E.dim[1] + 12), zt = d.ze + d.E.dim[2] / 2 + 160; F.pair('tw', 'Рулевая стойка', [[xe, y, zt + 180], [60, T + 175, zt]], { s: 'm' }); F.cross('tx', 'Поперечина руля', F.on('twL', 1, T + 155)); F.pair('sb', 'Балка седла', [F.on('twL', 1, T - 20), [130, T - 40, z0 + 60]], { s: 'm' }); F.pair('sv', 'Стойка седла', [[xe, y, z0 + 90], F.on('sbL', 2, z0 + 90)], { s: 'a' }); F.pair('sw', 'Стойка седла', [[xe, y, d.ze + 60], F.on('sbL', 2, d.ze + 60)], { s: 'a' }); F.cross('sx', 'Поперечина седла', F.on('sbL', 2, z0 + 120)); F.at.st = [0, T + 175, zt]; }
}

export function frame(c) { const d = dims(c), F = new Frame(c); F.d = d; if (['buggy', 'super', 'tadpole'].includes(c.type)) cage(F, c, d); else if (c.type === 'quad') quad(F, c, d); else if (c.type === 'moto' || c.type === 'trike') moto(F, c, d); else jet(F, c, d); join(F); return F; }

// ---------- Стыки и запилы ----------
const segs = t => t.bp.path.slice(1).map((b, i) => [t.bp.path[i], b]);
export function near(p, t) { let best = { d: 1e9 }; segs(t).forEach(([a, b], i) => { const v = sub(b, a), L = len(v), k = clamp(dot(sub(p, a), v) / (L * L), 0, 1), q = add(a, mul(v, k)), d = dist(p, q); if (d < best.d) best = { d, q, i, k, dir: mul(v, 1 / L), end: (i === 0 && k * L < 1) || (i === t.bp.path.length - 2 && (1 - k) * L < 1) }; }); return best; }
function join(F) {
  F.nodes = []; const T = F.t;
  T.forEach((t, i) => { t.i = i; t.cut = [null, null]; t.j = [[], []]; });
  T.forEach((t, i) => { for (const e of [0, 1]) { const P = t.bp.path, p = e ? P.at(-1) : P[0], ax = norm(e ? sub(P.at(-2), p) : sub(P[1], p)); for (const o of T) { if (o === t) continue; const n = near(p, o); if (n.d > o.od / 2 + 4) continue; const ang = Math.acos(clamp(Math.abs(dot(ax, n.dir)), 0, 1)) / D; t.j[e].push({ t: o, d: n.d, ang, end: n.end, thr: o.i < i }); } t.j[e].sort((a, b) => a.t.i - b.t.i); const by = t.j[e].filter(q => q.thr); t.main = t.main || []; t.main[e] = by.length ? by.reduce((a, b) => (b.end < a.end || b.end === a.end && b.ang > a.ang) ? b : a) : null; } });
  for (const t of T) for (const e of [0, 1]) t.cut[e] = coper(t, e);
}
// Для каждой образующей трубы: на каком расстоянии от конца оси она встречает более ранние трубы
function coper(t, e) {
  const L = t.j[e].filter(q => q.thr); if (!L.length) return null; const P = t.bp.path, p = e ? P.at(-1) : P[0], ax = norm(e ? sub(P.at(-2), p) : sub(P[1], p)), S = L.flatMap(q => segs(q.t).map(([a, b]) => ({ a, b, r: q.t.od / 2 }))).filter(s => { const v = sub(s.b, s.a), k = clamp(dot(sub(p, s.a), v) / dot(v, v), 0, 1); return dist(p, add(s.a, mul(v, k))) < 170; });
  return (off) => { const o = add(p, off); let best = null; for (const s of S) { const v = sub(s.b, s.a), l = len(v), n = mul(v, 1 / l), w = sub(o, s.a), dp = sub(ax, mul(n, dot(ax, n))), wp = sub(w, mul(n, dot(w, n))), A = dot(dp, dp), B = dot(dp, wp), C = dot(wp, wp) - s.r * s.r, q = B * B - A * C; if (A < .03 || q < 0) continue; const h = (-B + Math.sqrt(q)) / A, z = dot(add(w, mul(ax, h)), n); if (h > 260 || z < -s.r * .3 || z > l + s.r * .3) continue; if (best == null || h > best) best = h; } return best ?? 0; };
}
export function tubeMesh(t, seg = 20) { const r = t.od / 2, P = t.bp.path, f = e => t.cut[e] && ((a, q, X, Y) => t.cut[e](add(mul(X, q * Math.cos(a)), mul(Y, q * Math.sin(a))))); return sweep(P, r, seg, r - t.w, f(0), f(1)); }
// Развёртка запила: 72 точки по окружности, мм от конца самой длинной образующей
export function template(t, e, n = 72) { if (!t.cut[e]) return null; const P = t.bp.path, T = norm(e ? sub(P.at(-1), P.at(-2)) : sub(P[1], P[0])), r = t.od / 2, X = perp(T), Y = cross(T, X), v = Array.from({ length: n + 1 }, (_, i) => { const a = 2 * Math.PI * i / n; return t.cut[e](add(mul(X, r * Math.cos(a)), mul(Y, r * Math.sin(a)))); }), m = Math.min(...v); return { v: v.map(x => x - m), min: m, C: Math.PI * t.od }; }
