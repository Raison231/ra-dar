// Предварительные проверки: нагрузки, балки, стойки, стержневая система оболочки (МКЭ), основание, тепло.
// Это НЕ проект КР: итог подтверждает инженер-конструктор.
import { sub, add, mul, dot, cross, len, norm, dist } from './geom.js';
import { MATS, CITIES, WALLS, GROUND, FAMS, FOUNDS } from './catalog.js';
import { R_WOOD, E_WOOD, R_LVL, E_LVL, mu, baseSys, altOf, slopeOf, snow, wind as windOf, deadRoof } from './loads.js';
import { glzOf, Rwall, Rroof, Rfloor } from './layers.js';
import { need } from './region.js';
import { STR } from './materials.js';
export { R_WOOD, E_WOOD, R_LVL };
export const PILE_KN = 30;
const fi = l => l > 70 ? 3000 / (l * l) : 1 - .8 * (l / 100) ** 2;

export function checks(pr, b) {
  const Sg = snow(pr), w0 = windOf(pr), out = []; let cur = 0; const push = (name, val, lim, unit, note, fix, key) => out.push({ name, val, lim, unit, note, fix, key, mi: cur, u: val / lim });
  const city = CITIES[pr.city] || {};
  b.mods.forEach((m, mi) => {
    cur = mi; const p = m.p, sb = p.sub || {}, SR = (code, mat) => STR[sb[code + '|' + mat]] || (mat === 'lvl' ? [R_LVL, E_LVL] : [R_WOOD, E_WOOD]), mn = (code, mat) => sb[code + '|' + mat] ? ', ' + MATS[sb[code + '|' + mat]].n.toLowerCase() : '', tag = b.mods.length > 1 ? `${m.name || 'Модуль ' + (mi + 1)}: ` : '', dead = deadRoof(p), T = 45;
    for (const r of m.ops.rafter) {
      const [Rr, Er] = SR('СР', r.mat || 'board'), c = Math.cos(r.pitch * Math.PI / 180), S = Sg * mu(r.pitch), step = r.step / 1000, l = r.span / 1000 * (r.pitch > 75 ? .5 : 1), wind = r.pitch > 45 ? .8 * w0 : 0;
      const q = (dead * 1.2 / c + S * 1.4 + wind * 1.4) * step, qn = (dead / c + S + wind) * step, h = r.h, W = T * h * h / 6, I = T * h ** 3 / 12, M = q * l * l / 8 * 1e6, f = 5 / 384 * qn * (l * 1000) ** 4 / (Er * I) / c;
      push(tag + 'Стропила, изгиб', M / W, Rr, 'МПа', `45×${h}${mn('СР', r.mat || 'board')}, пролёт ${l.toFixed(2)} м, шаг ${r.step.toFixed(0)}, q = ${q.toFixed(2)} кН/м`, 'поставьте стропила чаще или выше сечением', 'raf'); push(tag + 'Стропила, прогиб', f, l * 1000 / 200, 'мм', 'предел L/200', 'поставьте стропила чаще или выше сечением', 'raf');
    }
    for (const j of m.ops.joist) { const l = j.span / 1000, s = j.step / 1000, at = j.tag === 'attic', q = (at ? .5 * 1.2 + .7 * 1.3 : .6 * 1.2 + (j.live || 1.5) * 1.3) * s, qn = (at ? 1.2 : .6 + (j.live || 1.5)) * s, W = (j.b || T) * j.h * j.h / 6, I = (j.b || T) * j.h ** 3 / 12, jc = { balc: ['ЛБК', 'larch'], balcb: ['ПРБ', 'glulam'], gird: ['ПРГ', 'glulam'] }[j.tag] || ['ЛГ', j.mat || 'board'], [Rj, Ej] = SR(...jc), nm = j.tag === 'balc' ? 'Лаги балкона' : j.tag === 'balcb' ? 'Прогон балкона' : at ? 'Потолочные балки' : j.tag === 'gird' ? 'Прогоны перекрытия' : j.tag === 'mid' ? 'Балки перекрытия' : j.b ? 'Балки моста' : 'Лаги пола'; push(tag + nm + ', изгиб', q * l * l / 8 * 1e6 / W, Rj, 'МПа', `${j.b || 45}×${j.h}, пролёт ${l.toFixed(2)} м, шаг ${j.step}`, 'поставьте балки чаще или выше', 'joist'); push(tag + nm + ', прогиб', 5 / 384 * qn * (l * 1000) ** 4 / (Ej * I), l * 1000 / 250, 'мм', `полезная ${at ? '0,7' : String(j.live || 1.5).replace('.', ',')} кПа, предел L/250`, 'поставьте балки чаще или выше', 'joist'); }
    const S0 = Sg * mu(p.pitch || 0), fl = p.floors || 1, line = trib => (dead * 1.2 + S0 * 1.4 + (fl - 1) * 2.67) * trib / 1000;
    const st = m.ops.stud.filter(s => s.trib).sort((x, y) => y.H * y.trib - x.H * x.trib)[0];
    if (st) { const N = line(st.trib) * st.step / 1000 * 1000, lam = st.H / (.289 * st.D), s = N / (fi(lam) * T * st.D); push(tag + 'Стойки каркаса, сжатие', s, SR('СТ', 'board')[0], 'МПа', `45×${st.D}${mn('СТ', 'board')}, высота ${(st.H / 1000).toFixed(2)} м, λ = ${lam.toFixed(0)}, N = ${(N / 1000).toFixed(1)} кН`, 'увеличьте толщину стены', 'D'); }
    const H = m.ops.header.filter(h => h.q != null).map(h => { const q = STR[sb['ПР|' + h.mat]]; return q ? { ...h, f: h.f * (h.mat === 'lvl' ? E_LVL : E_WOOD) / q[1], R: q[0] } : h; }), hd = H.map(h => ({ ...h, u: h.n ? Math.max(h.s / h.R, h.f / (h.span / 300)) : 9 })).sort((x, y) => y.u - x.u)[0];
    if (hd && !hd.n) push(tag + 'Перемычка над проёмом', 9, 1, '', `${hd.name || 'Проём'} ${Math.round(hd.span)} мм: сверху нет места под перемычку`, 'поднимите стену или опустите верх проёма', 'head');
    else if (hd) { const nm = hd.log ? `венцы над проёмом, высота ${hd.H}` : hd.b ? `усиление ${hd.b}×${hd.H}` : `${hd.n}×45×${hd.H} ${hd.mat === 'lvl' ? 'ЛВЛ' : 'доска'}`, one = `${nm}, проём ${Math.round(hd.span)} мм, q = ${hd.q.toFixed(1)} кН/м. Проверены все проёмы: ${H.length}, показан худший`; if (hd.s / hd.R >= hd.f / (hd.span / 300)) push(tag + 'Перемычка над проёмом, изгиб', hd.s, hd.R, 'МПа', one, 'поднимите стену, чтобы перемычка стала выше, или сделайте проём уже', 'head'); else push(tag + 'Перемычка над проёмом, прогиб', hd.f, hd.span / 300, 'мм', one + ', предел L/300, чтобы стекло не заклинило', 'поднимите стену, чтобы перемычка стала выше, или сделайте проём уже', 'head'); }
    if (WALLS[p.wall]?.fam === 'stone') { const A = p.D, R = WALLS[p.wall].R || { gas: 1.0, brick: 1.8, mono: 14 }[p.wall], N = line(p.W / 2) + (p.floors * p.H / 1000) * p.D / 1000 * MATS[p.wall === 'mono' ? 'conc' : WALLS[p.wall].mat || p.wall].dens / 100 * 1.1; push(tag + 'Кладка, сжатие', N / A, R, 'МПа', `стена ${p.D} мм, N = ${N.toFixed(0)} кН/м`, 'увеличьте толщину стены', 'D'); }
    if (m.truss) { const r = shellFem(m.truss, { Sg, w0, dead: p.bare ? .1 : dead + .25, bare: p.bare }); m.fem = r; if (r) { push(tag + 'Рёбра оболочки, сжатие', r.sig, r.node === 'ply' ? 8 : R_WOOD, 'МПа', `МКЭ: ${r.n} узлов, ${r.e} рёбер, N = ${r.N.toFixed(1)} кН, λ = ${r.lam.toFixed(0)}; ${r.combo}`, p.bare ? 'поставьте 2 доски в ребро или возьмите фанеру толще' : 'увеличьте сечение или частоту', 'sec'); push(tag + 'Перемещение узла', r.disp, r.R / 200, 'мм', 'предел R/200', 'увеличьте сечение', 'sec'); } }
    const mass = b.parts.filter(q => q.mod === mi && q.kind !== 'vis').reduce((s, q) => s + (q.mass || 0), 0), A = b.env.filter(e => e.mod === mi && e.kind === 'floor').reduce((s, e) => s + e.area, 0) || 10, up = b.parts.filter(q => q.mod === mi && q.kind !== 'vis' && q.layer !== 'found').reduce((s, q) => s + (q.mass || 0), 0), tot = mass / 100 * 1.1 + A * (S0 * 1.4 + fl * 1.95);
    if (p.wall && p.wall !== 'glass' && m.fam === 'house' && !GROUND.includes(p.form)) { // горизонтальная сила на стены: ветер и сейсмика
      const H = p.H * fl / 1000 + p.W / 4000, wind = w0 * 1.4 * 1.3 * p.L / 1000 * H / 2, G = up / 100 * .9 + (S0 * .5) * p.W * p.L / 1e6, seis = (city.A || 0) * 2.5 * .4 * 1.3 * G, V = Math.max(wind, seis);
      const L = ['front', 'back'].reduce((s, id) => s + Math.max(0, p.W - (p.sys?.[id] === 'glass' ? p.W : 0) - (b.parts.filter(q => q.mod === mi && q.main && q.wall === 'f0-' + id).reduce((t, q) => t + (q.g.loops[0].reduce((u, z) => Math.max(u, z[0]), 0) * 2) + 300, 0))) / 1000, 0) + (m.ops.shear?.x || 0), cap = { frame: 4.5, sip: 6, clt: 15, log: 5, timber: 5, plank: 2, gas: WALLS[p.wall].R < 1 ? 8 : 12, brick: 20, mono: 90, tent: .8 }[baseSys(p.wall)], st = (p.steel || 0) * 45;
      push(tag + 'Поперечная жёсткость стен', L ? Math.max(0, V - st) / L : V > st ? 99 : 0, cap, 'кН/м', `${seis > wind ? 'сейсмика' : 'ветер'}: ${V.toFixed(0)} кН (ветер ${wind.toFixed(0)}, сейсмика ${seis.toFixed(0)}) на ${L.toFixed(1)} м глухих торцевых стен${st ? `, стальные рамы берут ${st} кН` : ''}; несущая принята условно`, 'поставьте стальную раму или добавьте глухой участок торцевой стены', 'shear'); }
    if (m.found?.kind === 'piles') push(tag + 'Нагрузка на сваю', tot / m.found.n, FOUNDS[m.found.type]?.cap || PILE_KN, 'кН', `${m.found.n} опор, всего ${tot.toFixed(0)} кН. Несущая ${FOUNDS[m.found.type]?.cap || PILE_KN} кН принята условно, нужна геология`, 'поставьте сваи чаще или выберите плиту', 'pile'); else if (m.found?.A) push(tag + 'Давление на грунт', tot / m.found.A, 150, 'кПа', `R₀ = 150 кПа принято условно, нужна геология`, 'сделайте ленту шире или стены легче', 'base');
    if (m.found?.hi > 600) { const e = (m.found.hi + 600) / 1000, lam = m.found.type === 'piles' ? e * 1000 * .7 / 36.8 : e * 1000 * .7 / 85; push(tag + 'Гибкость опор над склоном', lam, 120, '', `самая высокая опора ${(m.found.hi / 1000).toFixed(1)} м над землёй, со связями. Устойчивость склона не проверена, нужна геология`, 'поверните дом вдоль склона или сделайте площадку', 'slope'); }
  });
  // Грузия: ориентир по классу сложности здания, пороги по вторичному обзору
  const foot = b.mods.reduce((s, m, mi) => s + (FAMS[m.fam].site ? 0 : b.env.filter(e => e.mod === mi && e.kind === 'floor').reduce((t, e) => t + e.area, 0)), 0), hgt = Math.max(0, ...b.mods.map((m, mi) => { if (FAMS[m.fam].site) return 0; let a = 1e9, c = -1e9; for (const q of b.parts) if (q.mod === mi) { const y = q.g.o[1]; a = Math.min(a, y); c = Math.max(c, y); } return c - a; })) / 1000, notes = [];
  if (city.cur === 'GEL' && (foot > 500 || hgt > 12)) notes.push(`Пятно ${foot.toFixed(0)} м², высота от низа фундамента около ${hgt.toFixed(1)} м. В Грузии больше 500 м² или выше 12 м это, вероятно, III класс: понадобится экспертиза проекта. Пороги предварительные, уточните у архитектора.`);
  if (altOf(pr) > 500 && pr.sg == null) notes.push(`Высота ${altOf(pr)} м над морем: снег принят ${Sg.toFixed(1)} кПа с условной прибавкой за высоту. Местных данных нет, число должен дать инженер.`);
  if (slopeOf(pr) >= 8) notes.push(`Склон ${slopeOf(pr)}°: ветер увеличен условно, устойчивость склона и сход снега не проверены. Нужны геология и инженер.`);
  return { notes, list: out.sort((a, b) => b.u - a.u), Sg, w0, city, assumed: city.custom && (pr.sg == null || pr.w0 == null) };
}

// Пространственная ферма: метод перемещений, разложение Холецкого
export function solveTruss(V, bars, fixed, F) {
  const n = V.length, id = new Int32Array(n * 3).fill(-1); let k = 0; for (let i = 0; i < n; i++) if (!fixed.has(i)) for (let d = 0; d < 3; d++) id[i * 3 + d] = k++;
  const K = Array.from({ length: k }, () => new Float64Array(k)), f = new Float64Array(k);
  for (const b of bars) { const d = sub(V[b.b], V[b.a]), L = len(d), u = mul(d, 1 / L), c = b.EA / L; for (const [p, sp] of [[b.a, 1], [b.b, -1]]) for (const [q, sq] of [[b.a, 1], [b.b, -1]]) for (let i = 0; i < 3; i++) { const I = id[p * 3 + i]; if (I < 0) continue; for (let j = 0; j < 3; j++) { const J = id[q * 3 + j]; if (J >= 0) K[I][J] += sp * sq * c * u[i] * u[j]; } } }
  F.forEach((v, i) => { for (let d = 0; d < 3; d++) if (id[i * 3 + d] >= 0) f[id[i * 3 + d]] = v[d]; });
  for (let i = 0; i < k; i++) { const Ki = K[i]; for (let j = 0; j <= i; j++) { const Kj = K[j]; let s = Ki[j]; for (let m = 0; m < j; m++) s -= Ki[m] * Kj[m]; if (i === j) { if (s <= 1e-6) return null; Ki[i] = Math.sqrt(s); } else Ki[j] = s / Kj[j]; } }
  for (let i = 0; i < k; i++) { let s = f[i]; for (let m = 0; m < i; m++) s -= K[i][m] * f[m]; f[i] = s / K[i][i]; } for (let i = k - 1; i >= 0; i--) { let s = f[i]; for (let m = i + 1; m < k; m++) s -= K[m][i] * f[m]; f[i] = s / K[i][i]; }
  const u = V.map((_, i) => [0, 1, 2].map(d => id[i * 3 + d] < 0 ? 0 : f[id[i * 3 + d]])), N = bars.map(b => { const d = sub(V[b.b], V[b.a]), L = len(d); return b.EA / L * dot(sub(u[b.b], u[b.a]), mul(d, 1 / L)); }); return { u, N };
}
function shellFem(t, { Sg, w0, dead, bare }) {
  const { V, E, F, rim, sec } = t, A = sec[0] * sec[1], Em = t.node === 'ply' ? 7000 : E_WOOD, bars = E.map(e => ({ a: e.a, b: e.b, EA: Em * A, L: dist(V[e.a], V[e.b]) })), nE = bars.length;
  F.forEach(f => { if (f.length === 4) bars.push({ a: f[0], b: f[2], EA: Em * 12 * 150 }, { a: f[1], b: f[3], EA: Em * 12 * 150 }); }); // обшивка ромба как диагонали
  const load = fn => { const L = V.map(() => [0, 0, 0]); F.forEach((f, i) => { const q = f.map(k => V[k]); let n = [0, 0, 0]; for (let k = 1; k + 1 < q.length; k++) n = add(n, mul(cross(sub(q[k], q[0]), sub(q[k + 1], q[0])), .5)); const ar = len(n), u = norm(n), c = mul(q.reduce(add, [0, 0, 0]), 1 / q.length), v = mul(fn(u, c), ar / 1e6 * 1000 / f.length); f.forEach(k => L[k] = add(L[k], v)); }); return L; };
  const ang = u => Math.acos(Math.min(1, Math.abs(u[1]))) * 180 / Math.PI, sn = u => Sg * 1.4 * mu(ang(u)) * Math.max(0, u[1]), g = dead * 1.2;
  const cases = [['полный снег', u => [0, -g - sn(u), 0]], ['снег на половине', (u, c) => [0, -g - (c[0] > 0 ? sn(u) * 1.25 : 0), 0]], ['ветер сбоку', u => { const cp = u[0] < 0 ? .8 * -u[0] : -.5; return add([0, -dead * .9, 0], mul(u, -cp * w0 * 1.4 * 1)); }]];
  let best = null; for (const [nm, fn] of cases) { const r = solveTruss(V, bars, rim, load(fn)); if (!r) return null; const disp = Math.max(...r.u.map(len)); r.N.slice(0, nE).forEach((N, i) => { const L = bars[i].L, lam = L / (.289 * (bare ? sec[0] : sec[1])), s = N < 0 ? -N / (Math.min(1, fi(lam)) * A) : N / (A * .7); if (!best || s > best.sig) best = { ...best, sig: s, N: N / 1000, lam, combo: nm }; }); best.disp = Math.max(best.disp || 0, disp); best.all = best.all || []; r.N.slice(0, nE).forEach((N, i) => { if (Math.abs(N) > Math.abs(best.all[i] || 0)) best.all[i] = N; }); }
  return { ...best, n: V.length, e: nE, node: t.node, R: Math.max(...V.map(v => Math.hypot(v[0], v[2]))) };
}

export function thermal(pr, b) {
  const c = CITIES[pr.city] || CITIES.msk, dT = 20 - c.tc, rows = [], add_ = (n, A, R, req) => { if (A > .05) { const q = rows.find(r => r.n === n); if (q) { q.UA += A / R; q.A += A; q.R = q.A / q.UA; } else rows.push({ n, A, R, UA: A / R, req }); } };
  const q = need(pr), rw = q.wall, rr = q.roof, rf = q.floor; let V = 0;
  for (const e of b.env) { const m = b.mods[e.mod], p = m?.p || {}, full = ['house', 'plan', 'ngon'].includes(m?.fam), w = d => e.insul ? d / 1000 / .042 * .85 : 0, G = glzOf(p);
    if (e.kind === 'wall') add_('Стены', e.area, e.sys === 'glass' ? G.R : Rwall(p, e.sys, e.D, e.insul), e.sys === 'glass' ? q.win : rw);
    if (e.kind === 'roof') add_('Кровля', e.area, full ? Rroof(p, e.D, e.insul) : .3 + w(e.D), rr); if (e.kind === 'floor') { if (!(e.up > 0)) add_('Пол', e.area, full ? Rfloor(p) : .4 + w(e.D), rf); V += e.area * 2.7; } if (e.kind === 'window' || e.kind === 'glass') add_('Окна и витражи', e.area, G.R, q.win); if (e.kind === 'door') add_('Двери', e.area, .8, q.door); if (e.kind === 'tent') add_('Тент', e.area, .18, rw); }
  const hrv = pr.eng?.vent === 'hrv' ? .2 : pr.eng?.vent === 'room' ? .35 : 1, UA = rows.reduce((s, r) => s + r.UA, 0), vent = V * .35 * .335 * hrv; return { rows: rows.sort((a, b) => b.UA - a.UA), kW: (UA + vent) * dT / 1000, vent, year: (UA + vent) * c.dd * 24 / 1000, dT, city: c, UA, V, need: q };
}
