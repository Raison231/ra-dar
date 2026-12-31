// Фундаменты по рельефу и крыльцо. Высоту земли даёт ctx.gnd(x, z): мм относительно верха фундамента (0), в координатах модуля.
import { add, mul, cross, norm, dist, lerp, beam, plate, prism, bbox2, area2, ccw, spanAtX, spanAtY, circleLoop } from './geom.js';
import { insetLoop, T } from './walls.js';
import { OPENINGS } from './catalog.js';

const UP = [0, 1, 0], X = [1, 0, 0], Z = [0, 0, 1], FX = [1, 0, 0], FY = [0, 0, -1];
const flat = (poly, y, t, holes) => plate([0, y, 0], FX, FY, poly.map(([x, z]) => [x, -z]), t, (holes || []).map(h => h.map(([x, z]) => [x, -z])));
// На сколько верх фундамента выше самой высокой точки земли под домом
export const LIFT = { piles: 450, posts: 450, bored: 450, strip: 400, slab: 250, skids: 145 };
export const STOCK = [2500, 3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500];
export const pilesLike = k => k === 'piles' || k === 'posts' || k === 'bored';
const ground = (ctx, kind) => ctx.gnd || (() => -(LIFT[kind] || 450));

// Одна винтовая свая: top — верх оголовка, g — земля. Возвращает длину из каталога
export function pileAt(ctx, x, z, top, g, stage = 1) {
  const need = top - g + 1800, L = STOCK.find(s => s >= need) || Math.ceil(need / 500) * 500;
  ctx.add({ stage, layer: 'found', kind: 'item', qty: 1, unit: 'шт', code: 'СВ', name: `Винтовая свая 108×${L}`, mat: 'pile', k: L / 2500, g: prism([x, top - L, z], Z, X, [circleLoop(54, 10)], 0, L - 10) }); return L;
}
// Бетонная стенка ступенями вдоль контура: каждый кусок не длиннее 2 м, подошва на 500 мм ниже земли, шаг ступени 300
function steppedWall(ctx, poly, w, yTop, G, name, code, inn) {
  const p = inn ? poly : ccw(poly), q0 = inn || insetLoop(p, w), q = inn || p.map(a => q0.reduce((m, v) => Math.hypot(v[0] - a[0], v[1] - a[1]) < Math.hypot(m[0] - a[0], m[1] - a[1]) ? v : m)), n = p.length; let V = 0, A = 0, hMax = 0; const all = [];
  p.forEach((a, i) => { const b = p[(i + 1) % n], c = q[(i + 1) % n], d = q[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.ceil(L / 2000)), at = (u, v, t) => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t]; let run = null;
    for (let j = 0; j < k; j++) { const Q = [at(a, b, j / k), at(a, b, (j + 1) / k), at(d, c, (j + 1) / k), at(d, c, j / k)], g = Math.min(...Q.map(v => G(...v))), bot = Math.floor((g - 500 + 1) / 300) * 300, y = Math.min(yTop - 300, bot); hMax = Math.max(hMax, yTop - g); if (run && run.y === y) { run.Q[1] = Q[1]; run.Q[2] = Q[2]; } else all.push(run = { Q, y }); } });
  for (const r of all) { const ar = Math.abs(area2(r.Q)) / 1e6, h = yTop - r.y; V += ar * h / 1000; A += ar; ctx.add({ stage: 1, layer: 'found', kind: 'pour', code, name, mat: 'conc', g: flat(r.Q, r.y, h) }); }
  return { V, A, hMax, steps: new Set(all.map(r => r.y)).size };
}
export function foundation(ctx, poly, kind, y = 0, heavy, pre) { // pre: готовые контуры для невыпуклого плана; y — верх фундамента
  const A = Math.abs(area2(poly)) / 1e6, b = bbox2(poly), base = { stage: 1, layer: 'found' }, G0 = ground(ctx, kind), G = (x, z) => G0(x, z);
  if (kind === 'none') { ctx.found = { kind }; return; } // дом стоит на готовой платформе
  const gs = [...poly, [(b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2]].map(q => G(...q)), gMin = Math.min(...gs), gMax = Math.max(...gs), drop = gMax - gMin, avg = gs.reduce((s, v) => s + v, 0) / gs.length;
  ctx.item({ name: 'Разметка и планировка пятна', mat: 'screw', qty: A * 1.4, unit: 'м²', price: 120, stage: 0 });
  if (drop > 400) ctx.item({ name: 'Нагорная канава с дренажной трубой', mat: 'screw', qty: (b.w + b.h) / 1000 + 4, unit: 'м', price: 1450, stage: 1 });
  if (kind === 'slab') {
    const big = pre?.big || insetLoop(poly, -300), Ab = Math.abs(area2(big)) / 1e6; ctx.add({ ...base, kind: 'pour', code: 'ПЛ', name: 'Фундаментная плита', mat: 'conc', g: flat(big, y - 250, 250) });
    ctx.item({ name: 'Арматура плиты, 85 кг/м³', mat: 'rebar', qty: A * 1.15 * .25 * 85, unit: 'кг', stage: 1 }); ctx.item({ name: 'Подушка песок + щебень 400 мм', mat: 'screw', qty: A * 1.3 * .4, unit: 'м³', price: 1900, stage: 1 });
    if (drop > 250) { const r = steppedWall(ctx, big, 250, y - 250, G, 'Подпорная стенка под плитой', 'ПС', pre?.bigInn), fill = Math.max(0, (y - 650 - avg) / 1000) * A; ctx.item({ name: 'Арматура подпорной стенки, 90 кг/м³', mat: 'rebar', qty: r.V * 90, unit: 'кг', stage: 1 }); ctx.item({ name: 'Обратная засыпка щебнем с трамбовкой', mat: 'screw', qty: fill * 1.15, unit: 'м³', price: 1900, stage: 1 }); ctx.item({ name: 'Гидроизоляция и дренаж подпорной стенки', mat: 'memb', qty: r.A / .25 * r.hMax / 1000, unit: 'м²', price: 780, stage: 1 }); if (r.hMax > 1500) ctx.warn(`Плита на склоне: подпорная стенка высотой ${(r.hMax / 1000).toFixed(1)} м. На таком уклоне сваи дешевле и безопаснее, стенку считает инженер`); }
    ctx.found = { kind, A: Ab, drop }; return;
  }
  if (kind === 'strip') { const r = steppedWall(ctx, poly, ctx.fw || 400, y, G, 'Ленточный фундамент', 'ЛН', pre?.inn); ctx.item({ name: 'Арматура ленты, 80 кг/м³', mat: 'rebar', qty: r.V * 80, unit: 'кг', stage: 1 }); ctx.item({ name: 'Опалубка ленты', mat: 'board', qty: r.V * 5 * .025, unit: 'м³', stage: 1 }); if (r.hMax > 1800) ctx.warn(`Лента поднимается над землёй на ${(r.hMax / 1000).toFixed(1)} м: это уже цокольная стена, её считает инженер. Проще поставить сваи`); for (const [x, z] of ctx.extra || []) { const b0 = G(x, z) - 500; ctx.add({ ...base, kind: 'pour', code: 'ФТ', name: 'Столбчатый фундамент под колонну', mat: 'conc', main: true, g: flat([[x - 300, z - 300], [x + 300, z - 300], [x + 300, z + 300], [x - 300, z + 300]], b0, y - b0) }); } ctx.found = { kind, A: r.A + (ctx.extra?.length || 0) * .36, drop, steps: r.steps }; return; }
  if (kind === 'skids') {
    const n = b.w > 2200 ? 3 : 2; for (let i = 0; i < n; i++) { const x = b.x0 + 150 + (b.w - 300) * i / (n - 1), s = spanAtX(poly, x); if (s) ctx.add({ ...base, kind: 'bar', code: 'ПЗ', name: 'Полоз', mat: 'larch', sec: [145, 145], g: beam([x, y - 72, s[0]], [x, y - 72, s[1]], UP, 145, 145) }); }
    ctx.found = { kind, A: n * .145 * b.h / 1000 }; return;
  }
  // сваи и столбы: по контуру шаг ≤ 2,2 м, внутри по прогонам
  const pts = [], P = ccw(insetLoop(poly, 80)), rows = [], put = p => { if (!pts.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.min(900, (ctx.pst || 2200) * .5))) pts.push(p); };
  P.forEach(p => pts.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 500) || pts.push(p));
  P.forEach((a, i) => { const c = P[(i + 1) % P.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]), n = Math.ceil(L / (ctx.pst || 2200)), row = [a]; for (let k = 1; k < n; k++) { const q = [a[0] + (c[0] - a[0]) * k / n, a[1] + (c[1] - a[1]) * k / n]; put(q); row.push(q); } row.push(c); rows.push(row); });
  for (const z of midLines(poly, ctx)) { const s = spanAtY(poly, z), n = Math.max(1, Math.ceil((s[1] - s[0]) / (ctx.pst || 2200))); for (let k = 1; k < n; k++) put([s[0] + (s[1] - s[0]) * k / n, z]); }
  for (const e of ctx.extra || []) if (!pts.some(q => Math.hypot(q[0] - e[0], q[1] - e[1]) < 350)) { pts.push(e); ctx.add({ ...base, kind: 'bar', code: 'РБ', name: 'Подкладка под колонну', mat: 'beamT', sec: [145, 195], g: beam([e[0] - 200, y - 97.5, e[1]], [e[0] + 200, y - 97.5, e[1]], UP, 145, 195) }); }
  const top = y - 195; let hi = 0, Vc = 0;
  for (const [x, z] of pts) {
    const g = G(x, z), e = top - g; hi = Math.max(hi, e);
    if (kind === 'piles') { pileAt(ctx, x, z, top, g); ctx.add({ ...base, kind: 'vis', mat: 'pile', name: 'Оголовок', g: plate([x - 125, top - 10, z + 125], FX, FY, [[0, 0], [250, 0], [250, 250], [0, 250]], 10) }); }
    else { const d = kind === 'bored' ? 2500 : 900, L = Math.ceil((e + d) / 50) * 50, r = kind === 'bored' ? 150 : 170; Vc += Math.PI * r * r * L / 1e9; ctx.add({ ...base, kind: 'pour', code: kind === 'bored' ? 'БС' : 'ФТ', name: kind === 'bored' ? `Буронабивная свая Ø300×${L}` : `Бетонный столб Ø340×${L}`, mat: 'conc', main: true, g: prism([x, top - L, z], Z, X, [circleLoop(r, 14)], 0, L) }); ctx.add({ ...base, kind: 'vis', mat: 'pile', name: 'Закладная', g: plate([x - 90, top, z + 90], FX, FY, [[0, 0], [180, 0], [180, 180], [0, 180]], 8) }); }
  }
  if (Vc) { ctx.item({ name: 'Арматура столбов и свай, 110 кг/м³', mat: 'rebar', qty: Vc * 110, unit: 'кг', stage: 1 }); ctx.item({ name: 'Опалубка из картонных труб', mat: 'screw', qty: pts.length * (hi / 1000 + .5), unit: 'м', price: 900, stage: 1 }); ctx.item({ name: 'Закладные пластины с анкерами', mat: 'steel', qty: pts.length, unit: 'шт', price: 650, stage: 1 }); }
  // связи между высокими опорами: крест из трубы в крайних пролётах каждой стороны
  if (hi > 900) for (const row of rows) { const m = row.length - 1; for (const j of m > 2 ? [0, m - 1] : [0]) { const a = row[j], c = row[j + 1], ga = G(...a), gc = G(...c); if (top - Math.max(ga, gc) < 700 || Math.hypot(a[0] - c[0], a[1] - c[1]) < 600) continue; const N = norm(cross([c[0] - a[0], 0, c[1] - a[1]], UP)); for (const s of [0, 1]) { const o = mul(N, s ? 40 : -40), A1 = add([a[0], s ? top - 120 : ga + 250, a[1]], o), C1 = add([c[0], s ? gc + 250 : top - 120, c[1]], o), L = Math.round(dist(A1, C1) / 50) * 50; ctx.add({ ...base, kind: 'item', qty: 1, unit: 'шт', code: 'СЗ', name: `Связь опор, труба 60×60×4, ${L} мм`, mat: 'pile', k: L / 2500 * .55, g: beam(A1, C1, N, 60, 60) }); } } }
  if (hi > 2500) ctx.warn(`Опоры поднимаются над землёй до ${(hi / 1000).toFixed(1)} м: связи добавлены, но устойчивость склона, опор и сейсмику обязан посчитать инженер`);
  ctx.found = { kind: 'piles', type: kind, n: (ctx.found?.n || 0) + pts.length, pts: [...(ctx.found?.pts || []), ...pts], hi, drop }; bearers(ctx, poly, y);
}
const midLines = (poly, ctx) => { if (ctx.mids) return ctx.mids; const b = bbox2(poly), n = Math.ceil(b.h / 4300); return Array.from({ length: n - 1 }, (_, i) => b.y0 + b.h * (i + 1) / n); };
function bearers(ctx, poly, y) {
  const h = 195, P = ccw(poly), n = P.length;
  P.forEach((a, i) => {
    const c = P[(i + 1) % n], p = P[(i + n - 1) % n], d = P[(i + 2) % n], u = (q, r) => norm([r[0] - q[0], 0, r[1] - q[1]]), U = u(a, c), N = cross(U, UP), inn = mul(N, -72);
    const A = add([a[0], y - h / 2, a[1]], inn), C = add([c[0], y - h / 2, c[1]], inn), bis = (v, w) => norm(add(v, w)), L = dist(A, C), k = Math.ceil(L / 6000 - 1e-6);
    for (let j = 0; j < k; j++) ctx.add({ stage: 1, layer: 'found', kind: 'bar', code: 'РБ', name: 'Ростверк, брус', mat: 'beamT', sec: [145, h], g: beam(lerp(A, C, j / k), lerp(A, C, (j + 1) / k), UP, 145, h, j ? null : { p: [a[0], y, a[1]], n: bis(u(p, a), U) }, j < k - 1 ? null : { p: [c[0], y, c[1]], n: bis(U, u(c, d)) }) });
  });
  for (const z of midLines(poly, ctx)) { const s = spanAtY(poly, z), a = s[0] + 145, b = s[1] - 145, k = Math.ceil((b - a) / 6000); for (let j = 0; j < k; j++) ctx.add({ stage: 1, layer: 'found', kind: 'bar', code: 'РБ', name: 'Ростверк, прогон', mat: 'beamT', sec: [145, h], g: beam([a + (b - a) * j / k, y - h / 2, z], [a + (b - a) * (j + 1) / k, y - h / 2, z], UP, 145, h) }); }
}
// Перила: A и B на уровне настила
export function railing(ctx, A, B, h = 1000, glass = 0) {
  const L = dist(A, B); if (L < 250) return; const D = norm([B[0] - A[0], 0, B[2] - A[2]]), S = cross(D, UP), n = Math.max(1, Math.ceil(L / 1500)), o = { stage: 11, layer: 'deck', kind: 'bar', mat: 'larch' }, up = (p, y) => add(p, [0, y, 0]);
  if (glass) { // стеклянное ограждение: зажимной профиль и панели триплекса до 1,2 м
    const k = Math.max(1, Math.ceil(L / 1200)), w = L / k; ctx.item({ name: 'Зажимной алюминиевый профиль перил', mat: 'steel', qty: L / 1000, unit: 'м', price: 9800, stage: 11 }); ctx.add({ stage: 11, layer: 'deck', kind: 'vis', mat: 'steel', name: 'Профиль перил', g: beam(add(A, [0, 50, 0]), add(B, [0, 50, 0]), UP, 60, 100) });
    for (let i = 0; i < k; i++) ctx.add({ stage: 11, layer: 'deck', kind: 'panel', code: 'СТО', name: 'Стекло ограждения, закалённый триплекс 8+8', mat: 'glassr', g: plate(add(add(A, mul(D, w * i + 5)), add(mul(S, -8), [0, 60, 0])), D, UP, [[0, 0], [w - 10, 0], [w - 10, h - 60], [0, h - 60]], 16) }); return; }
  for (let i = 0; i <= n; i++) { const p = lerp(A, B, i / n); ctx.add({ ...o, code: 'СП', name: 'Стойка перил', sec: [70, 70], g: beam(p, up(p, h - 27), D, 70, 70) }); }
  ctx.add({ ...o, code: 'ПО', name: 'Поручень', sec: [27, 95], g: beam(up(A, h - 13), up(B, h - 13), S, 27, 95, { p: A, n: D }, { p: B, n: D }) }); for (const k of [.3, .62]) ctx.add({ ...o, code: 'ЗП', name: 'Заполнение перил', sec: [27, 95], g: beam(add(up(A, h * k), mul(S, 49)), add(up(B, h * k), mul(S, 49)), UP, 27, 95, { p: A, n: D }, { p: B, n: D }) });
}
// Крыльцо: P — точка на наружной грани стены по центру двери, U — вдоль стены, N — наружу, yF — уровень пола у двери
export function porch(ctx, P, U, N, w, yF, { land = 1000, rail = true } = {}) {
  const G = ground(ctx, 'piles'), o = { stage: 11, layer: 'deck', kind: 'bar', mat: 'larch' }, at = (u, y, n) => add(add([P[0], y, P[2]], mul(U, u)), mul(N, n)), g2 = (u, n) => { const q = at(u, 0, n); return G(q[0], q[2]); }, hw = w / 2;
  const top = yF - 20, h0 = top - g2(0, 200); if (h0 < 90) return; let ld = h0 > 380 && land ? land : 0, n = 1, run = 0; for (let i = 0; i < 8; i++) { const h = top - g2(0, ld + run); n = Math.max(1, Math.ceil(h / 180)); run = 290 * (ld ? n - 1 : n); } if (n > 40) { ctx.warn('Дверь висит слишком высоко над склоном: перенесите её на верхнюю сторону дома'); return; }
  const gE = g2(0, ld + run), r = (top - gE) / n, tr = (y, n0) => { for (const d of [0, 145]) ctx.add({ ...o, code: 'СТУ', name: 'Ступень крыльца', sec: [40, 140], g: beam(at(-hw, y - 20, n0 + d + 72), at(hw, y - 20, n0 + d + 72), N, 40, 140) }); };
  if (ld) { // площадка на четырёх опорах
    for (const q of [150, ld - 100]) { for (const s of [-hw + 100, hw - 100]) { const p = at(s, 0, q); pileAt(ctx, p[0], p[2], top - 27 - 290, G(p[0], p[2])); } ctx.add({ ...o, code: 'ПГ', name: 'Прогон крыльца', sec: [95, 145], g: beam(at(-hw, top - 27 - 145 - 72.5, q), at(hw, top - 27 - 145 - 72.5, q), UP, 95, 145) }); }
    const k = Math.max(2, Math.ceil(w / 500) + 1); for (let i = 0; i < k; i++) { const s = -hw + 23 + (w - 46) * i / (k - 1); ctx.add({ ...o, code: 'ЛТ', name: 'Лага крыльца', sec: [T, 145], g: beam(at(s, top - 27 - 72.5, 10), at(s, top - 27 - 72.5, ld), UP, T, 145) }); }
    for (let q = 12; q + 140 <= ld + 25; q += 145) ctx.add({ ...o, code: 'ДТ', name: 'Террасная доска', sec: [27, 140], g: beam(at(-hw, top - 13.5, q + 70), at(hw, top - 13.5, q + 70), N, 27, 140) });
  }
  const m = ld ? n - 1 : n; for (let i = 0; i < m; i++) tr(ld ? top - r * (i + 1) : top - r * i, ld + 5 + i * 290);
  if (m) { const y0 = ld ? top - r : top, a = at(0, y0 - 40, ld + 5), sl = r / 290, L = m * 290, th = 60, H = 240; // тетивы зубом: сплошная доска под ступенями
    for (const s of w > 1300 ? [-hw + 40, 0, hw - 40] : [-hw + 40, hw - 40]) { const pl = [[0, 0]]; for (let i = 0; i < m; i++) { pl.push([(i + 1) * 290, -r * i]); if (i < m - 1) pl.push([(i + 1) * 290, -r * (i + 1)]); } const yb = -r * (m - 1) - (r - 40); pl.push([L, Math.max(yb, -r * (m - 1) - H)]); if (m > 1) { const e = Math.max(0, L - H / sl); pl.push([e < L - 60 ? L - 60 : e, Math.max(yb, -r * (m - 1) - H)]); } pl.push([0, Math.max(yb, -H - th)]); const O = add(a, mul(U, s - T / 2)); ctx.add({ ...o, code: 'КС', name: 'Косоур крыльца', mat: 'beamT', sec: [T, 295], L: Math.hypot(L, r * m), shp: 1, g: plate(O, N, UP, pl, T) }); }
    const f = at(0, 0, ld + run - 60), gf = G(f[0], f[2]); ctx.item({ name: 'Опорная плитка под косоуры 400×400', mat: 'screw', qty: w > 1300 ? 3 : 2, unit: 'шт', price: 380, stage: 1 }); void gf; }
  if (rail && h0 > 600) { for (const s of [-hw + 35, hw - 35]) { if (ld) railing(ctx, at(s, top, 80), at(s, top, ld - 40)); if (m > 1) railing(ctx, at(s, top - r, ld + 80), at(s, top - r * m, ld + (m - 1) * 290 + 80), 950); } }
  if (n > 18) ctx.warn(`Крыльцо в ${n} ступеней: сделайте промежуточную площадку или вход с верхней стороны склона`);
  return { n, r, run: ld + run };
}
// Крыльцо у каждой наружной двери первого этажа
export function porches(ctx, m) {
  if (m.on || m.p.found === 'none') return; const D = m.p.D || 0;
  for (const w of [...ctx.walls]) { if (w.floor || w.side?.startsWith('wP')) continue; for (const o of m.openings) { const t = OPENINGS[o.type]; if (o.linked || o.wall !== w.side || (o.floor || 0) || !(t?.k === 'door' || t?.door) || t.gate) continue; const tr = m.p.terrace > 0 && w.side === 'front', u = o.u, off = 90; const P = add(add(w.O, mul(w.U, u)), mul(w.N, off)); if (!tr) porch(ctx, P, w.U, w.N, Math.max(1000, Math.min(3000, (o.w || t.w) + 200)), w.O[1]); } }
  void D; void OPENINGS;
}
