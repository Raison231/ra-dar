// Сборка проекта: модули → детали с марками, этапы, спецификация.
import { zAt, place, volume, extent, endSlopes, bbox2, area2, R2D, round, solid } from './geom.js';
import { MATS, FAMS, GROUND, CITIES, isSlab } from './catalog.js';
import { house, ngon } from './house.js';
import { shell, barrel, yurt, tipi } from './shell.js';
import { plan } from './plan.js';
import { draw } from './draw/gen.js';
import { prep as drawPrep } from './draw/model.js';
import { hasRooms } from './rooms.js';
import { furnish } from './furnish.js';
import { link, resolveLinks, resolvePaths, toW } from './links.js';
import { liftOf, porches, porch, pilesLike } from './foundation.js';
import { terrain, under } from './terrain.js';
import { snow, frost } from './loads.js';
import { finishes } from './finish.js';
import { glzOf } from './layers.js';
import { viewGlass } from './viewglass.js';
import { interior, useOk } from './inside.js';
import { custom } from './custom.js';
import { pond, path, zone, fire, gazebo, canopy, deck, pier, bridge, tub, play, fence, platform, hill, grove } from './site.js';

import { court, courtSize } from './outbuild/court.js';
import { hall } from './outbuild/hall.js';
import { facade } from './outbuild/facade.js';
import { under as undGen, seat as undSeat } from './under/gen.js';
import { ground as undGround } from './under/calc.js';

export const STAGES = ['Разметка', 'Фундамент', 'Пол и основание', 'Стены и каркас', 'Перекрытие', 'Второй этаж', 'Крыша, стропила', 'Кровля и настилы', 'Обшивка, утепление', 'Окна и двери', 'Фасад', 'Внутри и терраса'];
// Ключ замены материала: вид детали и исходный материал. Утеплители меняются группой
export const subKey = p => (p.kind === 'fill' && p.layer === 'insul' ? 'fill' : p.code) + '|' + (p.mat0 || p.mat);
const GEN = { draw, house, plan, ngon, dome: shell, zome: shell, crystal: shell, barrel, yurt, tipi, link, custom, pond, path, zone, fire, gazebo, canopy, deck, pier, bridge, tub, play, fence, platform, hill, grove, court, hall, under: undGen };
const centre = m => m.fam === 'draw' ? [-m.p.W / 2, -m.p.L / 2] : m.fam === 'house' || m.fam === 'plan' ? [-m.p.W / 2, -m.p.L / 2] : m.fam === 'barrel' ? [0, -m.p.L / 2] : [0, 0];
const LIMIT = 150000; // мм от центра модуля: дальше деталь считается ошибкой геометрии

// Один модуль в своих координатах. Не зависит от места на участке, поэтому запоминается
const cache = new Map(); let held = 0;
function local(m, env = {}) {
  const own = m.fam === 'link' || m.fam === 'path', key = own ? null : JSON.stringify([m.fam, m.p, m.openings, m.use || 0, m.conns || 0, m.name || 0, m.on ? 1 : 0, env.Sg, env.fr || 0, env.g ? env.g.key : 0, env.geo ? env.geo.key : 0]), hit = key && cache.get(key); if (hit) { cache.delete(key); cache.set(key, hit); return hit; }
  const warns = [], ctx = { geo: env.geo, P: m.p, fr: env.fr, perma: env.perma, Sg: env.Sg, onTop: !!m.on, pst: m.p.pst, fw: m.p.fw, jh: m.p.jh, jst: m.p.jst, gW: env.gW, gnd: env.g ? (x, z) => env.g.h(x + centre(m)[0], z + centre(m)[1]) : null, parts: [], items: [], env: [], roofs: [], walls: [], ops: { header: [], stud: [], joist: [], rafter: [] }, warn: s => { if (!warns.includes(s)) warns.push(s); }, add(p) { this.parts.push(p); }, item(i) { this.items.push(i); } };
  try { GEN[m.fam](ctx, m); if (ctx.gnd && m.fam !== 'under') porches(ctx, m); finishes(ctx, m); if (m.p.fac) facade(ctx, m); const n0 = ctx.parts.length; if (hasRooms(m)) { if (m.use !== 'none') furnish(ctx, m); } else if (m.use && useOk(m)) interior(ctx, m); for (let k = n0; k < ctx.parts.length; k++) ctx.parts[k].inside = 1; } catch (e) { if (!FAMS[m.fam].site && m.fam !== 'link' && !m.use) throw e; console.error(e); warns.push(`${m.name || FAMS[m.fam].n}: такое сочетание размеров не собирается, измените размеры`); if (!ctx.parts.length) ctx.parts = []; }
  ctx.parts = ctx.parts.filter(p => p.kind !== 'bar' || p.g.loops[0].every(q => zAt(p.g, p.g.zb, ...q) - zAt(p.g, p.g.za, ...q) > 15)); // вырожденные обрезки
  for (const p of ctx.parts) for (const [i, l] of p.g.loops.entries()) if (l.some((a, k) => near(a, l[(k + 1) % l.length]))) { p.g = { ...p.g, loops: p.g.loops.map((q, j) => j === i ? q.filter((a, k) => !near(a, q[(k + 1) % q.length])) : q), _s: undefined }; }
  viewGlass(ctx, m);
  const sub = m.p.sub, gk = m.p.glz ? glzOf(m.p).k : 1; if (sub || gk !== 1) for (const p of ctx.parts) { if (sub) { const n = sub[subKey(p)]; if (n && MATS[n]) { p.mat0 = p.mat; p.mat = n; } } if (gk !== 1 && p.kind === 'item' && p.mat === 'win') { p.k = (p.k || 1) * gk; p.glz = m.p.glz; } }
  ctx.parts = ctx.parts.flatMap(fitStock);
  const c = centre(m); let bad = 0; const pt = [], y = [1e9, -1e9]; ctx.parts = ctx.parts.filter(p => { if (c[0] || c[1]) p.g = place(p.g, c[0], 0, c[1], 0); const S = solid(p.g).verts; if (!own && S.some(v => !(Math.abs(v[0]) < LIMIT && Math.abs(v[1]) < LIMIT && Math.abs(v[2]) < LIMIT))) { bad++; return false; } if (p.layer !== 'found') for (const v of S) { if (v[1] < y[0]) y[0] = v[1]; if (v[1] > y[1]) y[1] = v[1]; pt.push(v); } measure(p); if (p.kind !== 'vis') p.sig = signature(p); return true; });
  if (bad) warns.push(`${m.name || FAMS[m.fam].n}: ${bad} деталей получились с ошибкой и убраны. Измените частоту или форму`);
  const r = { parts: ctx.parts, items: ctx.items, env: ctx.env, walls: ctx.walls, ops: ctx.ops, truss: ctx.truss, shell: ctx.shell, plan: ctx.plan, found: ctx.found, mouth: ctx.mouth, fin: ctx.fin, cells: ctx.cells, und: ctx.und, holes: ctx.holes, p: m.p, cx: c, warns, hull: hull(pt.map(v => [v[0], v[2]])), y };
  if (key) { cache.set(key, r); held += r.parts.length; while (cache.size > 160 || held > 24000 && cache.size > 6) { const k = cache.keys().next().value; held -= cache.get(k).parts.length; cache.delete(k); } } return r;
}
const midOf = g => { const V = solid(g).verts, a = [1e9, 1e9, -1e9, -1e9]; for (const v of V) { a[0] = Math.min(a[0], v[0]); a[1] = Math.min(a[1], v[2]); a[2] = Math.max(a[2], v[0]); a[3] = Math.max(a[3], v[2]); } return [(a[0] + a[2]) / 2, (a[1] + a[3]) / 2]; };
// Доска длиннее 6 м не продаётся: несущую деталь делаем из ЛВЛ, отделку и всё, что длиннее 12 м, стыкуем
const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < .05; // двойная вершина ломает тело в STEP
const maxL = k => Math.max(...(MATS[k].stock || [6000])) - 20;
function fitStock(p) {
  if (p.kind !== 'bar') return [p]; const [a, b] = extent(p.g), L = b - a; if (L <= maxL(p.mat)) return [p];
  if (['board', 'c30', 'larch'].includes(p.mat) && (p.mat === 'board' || p.mat0 === 'board') && !p.trim && ['frame', 'rafter', 'floor'].includes(p.layer) && p.code !== 'ОБС') { if (L <= maxL('lvl')) return [{ ...p, mat: 'lvl' }]; }
  if (p.mat === 'conc' || p.round) return [p]; const n = Math.ceil(L / maxL(p.mat)), z = i => a + L * i / n; return Array.from({ length: n }, (_, i) => ({ ...p, L: undefined, splice: 1, ops: i ? [] : p.ops, g: { ...p.g, za: i ? z(i) : p.g.za, zb: i < n - 1 ? z(i + 1) : p.g.zb } }));
}
function hull(P) { if (P.length < 4) return P; const a = P.map(p => [Math.round(p[0]), Math.round(p[1])]).sort((p, q) => p[0] - q[0] || p[1] - q[1]), h = l => { const o = []; for (const p of l) { while (o.length > 1 && (o[o.length - 1][0] - o[o.length - 2][0]) * (p[1] - o[o.length - 2][1]) - (o[o.length - 1][1] - o[o.length - 2][1]) * (p[0] - o[o.length - 2][0]) <= 0) o.pop(); o.push(p); } o.pop(); return o; }; return [...h(a), ...h(a.reverse())]; }

// Подготовка: копии модулей, высоты платформ, проёмы переходов, трассы дорожек
// Точка подошвы дома для рельефа: контур в мировых координатах
const footOf = m => { const p = m.p, d = 200; if (m.fam === 'house') { const t = p.terrace || 0, S = p.rooms ? '' : p.tside, l = ['wrap', 'all'].includes(S) ? t : 0, r = S && S !== 'front' ? t : 0, k = S === 'all' ? t : 0; return [[-p.W / 2 - l, -p.L / 2 - k], [p.W / 2 + r, -p.L / 2 - k], [p.W / 2 + r, p.L / 2 + t], [-p.W / 2 - l, p.L / 2 + t]]; } if (m.fam === 'plan') { const s = (p.step || 625) / 2, x = p.nx * s, z = p.nz * s; return [[-x, -z], [x, -z], [x, z], [-x, z]]; } if (m.fam === 'barrel') { const r = p.R + 100, z = p.L / 2 + (p.porch || 0) / 2; return [[-r, -z], [r, -z], [r, z], [-r, z]]; }
  const r = { gazebo: () => p.R + 100, fire: () => p.R, tub: () => p.R + 1300, play: () => p.R, dome: () => p.R + d, zome: () => p.edge * .5 / Math.sin(Math.PI / p.n) * 1.9, crystal: () => p.R * p.bulge, yurt: () => p.R + 300, tipi: () => p.R + 300, ngon: () => p.R }[m.fam]?.(); if (r) return Array.from({ length: 12 }, (_, i) => [r * Math.sin(i * Math.PI / 6), r * Math.cos(i * Math.PI / 6)]);
  if (m.fam === 'pond' || m.fam === 'zone' || m.fam === 'hill') { const k = m.fam === 'pond' ? (p.beach || 0) + 600 : 0; return Array.from({ length: 16 }, (_, i) => [(p.rx * 1.12 + k) * Math.sin(i * Math.PI / 8), (p.rz * 1.12 + k) * Math.cos(i * Math.PI / 8)]); } if (m.fam === 'court') { const [w, l] = courtSize(p); return [[-w / 2, -l / 2], [w / 2, -l / 2], [w / 2, l / 2], [-w / 2, l / 2]]; } const W = (p.W || 2000) / 2, L = (p.L || 2000) / 2; return [[-W, -L], [W, -L], [W, L], [-W, L]]; };
const LEVEL = new Set(['pond', 'fire', 'tub', 'play', 'gazebo', 'canopy', 'deck', 'platform', 'bridge', 'pier', 'barrel', 'custom', 'hill', 'court', 'hall']), DRAPE = new Set(['path', 'zone', 'grove', 'fence']); // выровнять площадку / положить по рельефу
// Высота каждого модуля и земля под ним. Дома, связанные переходами, получают общий уровень пола
function settle(ms, project, warn) {
  const T = terrain(project.site, Math.max(30000, ...ms.map(m => Math.max(Math.abs(m.x || 0), Math.abs(m.z || 0)) + 14000))), pads = [], by = new Map(ms.map(m => [m.id, m])), kindOf = m => m.p.found || (m.fam === 'barrel' ? 'skids' : null), range = P => { const u = under(T, P), n = P.length; return { min: u.min, max: u.max, c: T.h(P.reduce((q, v) => q + v[0], 0) / n, P.reduce((q, v) => q + v[1], 0) / n) }; };
  const houses = [];
  for (const m of ms) { if (m.fam === 'link' || m.fam === 'path' || m.fam === 'under' || m.on) continue; const P = footOf(m).map(q => toW(m, q)), r = range(P); m.rng = r;
    if (LEVEL.has(m.fam)) { m.y = Math.round(m.fam === 'pond' ? r.min + (r.c - r.min) * .5 : r.c); if (m.fam === 'gazebo') m.y += 260; pads.push({ id: m.id, poly: P, y: m.y - (m.fam === 'gazebo' ? 260 : 0) }); if (r.max - r.min > 300) m.cut = (r.max - r.min) / 1000; }
    else if (DRAPE.has(m.fam)) m.y = 0;
    else { if (m.p.found === 'skids' && r.max - r.min > 150) { m.p.found = 'piles'; warn(`${m.name || FAMS[m.fam].n}: на склоне полозья не держат, поставлены винтовые сваи`); } m.y = Math.round(r.max + liftOf(m.p)); houses.push(m); } }
  // общий уровень пола в связке
  const adj = new Map(houses.map(m => [m.id, []])); for (const l of ms) if (l.fam === 'link' && adj.has(l.p.a) && adj.has(l.p.b)) { adj.get(l.p.a).push(l.p.b); adj.get(l.p.b).push(l.p.a); }
  const seen = new Set(), off = m => isSlab(m.p.found) ? 0 : 217; for (const m of houses) { if (seen.has(m.id) || !adj.get(m.id).length) continue; const C = [], S = [m.id]; seen.add(m.id); while (S.length) { const k = S.pop(); C.push(by.get(k)); for (const q of adj.get(k)) if (!seen.has(q)) { seen.add(q); S.push(q); } } const F = Math.max(...C.map(q => q.y + off(q))); if (F - Math.min(...C.map(q => q.y + off(q))) > 1500) warn('Связанные переходами дома стоят на разной высоте склона: все полы подняты до верхнего. Поставьте их вдоль склона, сваи станут короче'); for (const q of C) q.y = F - off(q); }
  for (const m of ms) if (m.on) { const t = by.get(m.on); m.y = (t?.y || 0) + (t?.p.H || 0); }
  const geo = ms.some(m => m.fam === 'under') && undGround(project); if (geo) for (const m of ms) if (m.fam === 'under') undSeat(m, by, T, geo); // подземное встаёт от своего дома
  return { T, pads };
}
const groundOf = (m, T) => { const c = Math.cos((m.rot || 0) * Math.PI / 180), n = Math.sin((m.rot || 0) * Math.PI / 180), Y = m.y || 0, h = (x, z) => Math.round((T.h(m.x + x * c + z * n, m.z - x * n + z * c) - Y) / 10) * 10; return { h, key: T.flat ? Y : [T.loc.id, T.slope, T.dir, T.site.relief, T.zone, m.x, m.z, m.rot || 0, Y].join() }; };
export function prepare(project, warn = () => {}) {
  const ms = project.mods.map(m0 => { const m = structuredClone(m0); m.openings ||= []; m.openings.forEach((o, i) => o.oi = i); delete m.conns; delete m.mouth; return m; }), by = new Map(ms.map(m => [m.id, m]));
  for (const m of ms) if (m.on) { const t = by.get(m.on); if (!t || t.fam !== 'platform') { delete m.on; if (m.p.found === 'none') m.p.found = 'piles'; continue; } const [x, z] = toW(t, [m.ox || 0, m.oz || 0]); m.x = x; m.z = z; m.rot = (t.rot || 0) + (m.rot || 0); if ('found' in m.p) m.p.found = 'none'; } else if (m.p.found === 'none') m.p.found = 'piles';
  for (const m of ms) if (m.fam === 'draw') drawPrep(m, ms);
  const { T, pads } = settle(ms, project, warn); ms.T = T; ms.pads = pads;
  resolveLinks(ms, warn); for (const l of ms) if (l.R?.walk) { const [a, b] = l.R.walk; l.fam0 = 'link'; l.fam = 'path'; l.p = { from: a, to: b, via: [], w: Math.max(1200, l.p.w), mat: 'wood', lamps: false }; } resolvePaths(ms); return ms;
}
// only: номер одного модуля; mods: номера модулей одного здания (чертежи в осях первого из них)
export function build(project, { only = null, marks, mods: pick = null } = {}) {
  if (pick?.length === 1) { only = pick[0]; pick = null; }
  const parts = [], items = [], warnings = [], holes = [], env = [], walls = [], mods = [], warn = s => { if (!warnings.includes(s)) warnings.push(s); }, box = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9], ms = prepare(project, warn);
  const B0 = pick && ms[pick[0]], b0 = B0 ? -(B0.rot || 0) * Math.PI / 180 : 0, kc = Math.cos(b0), kn = Math.sin(b0), vq = v => B0 ? [v[0] * kc + v[2] * kn, v[1], -v[0] * kn + v[2] * kc] : v, t0 = B0 && vq([-B0.x, -(B0.y || 0), -B0.z]), tq = v => { if (!B0) return v; const a = vq(v); return [a[0] + t0[0], a[1] + t0[1], a[2] + t0[2]]; }, gq = g => B0 ? place(g, ...t0, b0) : g;
  const one = (m, mi) => {
    if (pick && !pick.includes(mi)) { mods[mi] = null; return; }
    if (only != null && only !== mi && !(ms[only].fam === 'link' && ms[only].R?.A && [ms[only].R.a, ms[only].R.b].includes(m))) { mods[mi] = null; return; }
    const Sg = snow(project), T = ms.T, dr = DRAPE.has(m.fam), r = local(m, { Sg, fr: FAMS[m.fam].site ? 0 : frost(project), perma: CITIES[project.city]?.perma, gW: T.h, geo: m.fam === 'under' ? undGround(project) : null, g: m.fam !== 'under' && FAMS[m.fam].site || m.fam === 'link' ? null : groundOf(m, T) }), solo = only != null && m.fam !== 'link' && m.fam !== 'path' && ms[only].fam !== 'link', X = solo ? 0 : m.x, Y = solo ? 0 : m.y || 0, Zz = solo ? 0 : m.z, rot = solo ? 0 : (m.rot || 0) * Math.PI / 180, c = Math.cos(rot), n = Math.sin(rot), rv = v => [v[0] * c + v[2] * n, v[1], -v[0] * n + v[2] * c], tw = q => { const a = rv(q); return [a[0] + X, a[1] + Y, a[2] + Zz]; }, tp = q => tw([q[0] + r.cx[0], q[1], q[2] + r.cx[1]]);
    if (r.mouth) m.mouth = Object.fromEntries(Object.entries(r.mouth).map(([k, q]) => [k, { ...q, rim: { p: tw(q.rim.p), n: rv(q.rim.n) } }]));
    if (only != null && only !== mi) return; r.warns.forEach(warn); const own = m.fam === 'link' || m.fam === 'path';
    for (const p of r.parts) { let g = own ? p.g : place(p.g, X, Y, Zz, rot); if (dr && !T.flat && !solo && !p.drape) { const c0 = midOf(g); g = place(g, 0, T.h(c0[0], c0[1]), 0, 0); } parts.push({ ...p, g: gq(g), mod: mi }); }
    if (m.cut && !solo) { const P = footOf(m), A = Math.abs(area2(P)) / 1e6; items.push({ name: 'Срезка и подсыпка площадки на склоне', mat: 'screw', qty: A * m.cut / 4, unit: 'м³', price: 780, stage: 0, mod: mi }); if (m.cut > 1.2) { items.push({ name: 'Подпорная стенка из габионов', mat: 'screw', qty: Math.sqrt(A) * m.cut / 2, unit: 'м³', price: 9800, stage: 1, mod: mi }); if (['pond', 'play', 'fire'].includes(m.fam) && m.cut > 2.5) warn(`${m.name || FAMS[m.fam].n}: перепад под площадкой ${m.cut.toFixed(1)} м. Уменьшите её или перенесите на ровное место`); } }
    r.items.forEach(i => items.push({ ...i, mod: mi })); env.push(...r.env.map(e => ({ ...e, mod: mi }))); r.walls.forEach(w => walls.push({ ...w, mod: mi, O: tq(tp(w.O)), U: vq(rv(w.U)), N: vq(rv(w.N)) }));
    const hul = m.fam === 'under' && ms.some(q => q.fam !== 'under') ? [] : r.hull; for (const h of r.holes || []) holes.push([[h[0], h[1]], [h[2], h[1]], [h[2], h[3]], [h[0], h[3]]].map(q => { const v = tq(tw([q[0], 0, q[1]])); return [v[0], v[2]]; }));
    for (const q of hul) { const v = tq(own ? [q[0], 0, q[1]] : tw([q[0], 0, q[1]])); box[0] = Math.min(box[0], v[0]); box[2] = Math.min(box[2], v[2]); box[3] = Math.max(box[3], v[0]); box[5] = Math.max(box[5], v[2]); } if (hul.length) { const Yq = Y + (B0 ? t0[1] : 0); box[1] = Math.min(box[1], r.y[0] + Yq); box[4] = Math.max(box[4], r.y[1] + Yq); }
    mods[mi] = { ops: r.ops, truss: r.truss, shell: r.shell && { ...r.shell, V: r.shell.V.map(q => tq(tw(q))) }, plan: r.plan, found: r.found, fin: r.fin, cells: r.cells, und: r.und, fam: m.fam, p: r.p, cx: r.cx, name: m.name, id: m.id, at: m };
  };
  ms.forEach((m, i) => m.fam !== 'link' && one(m, i)); ms.forEach((m, i) => m.fam === 'link' && one(m, i));
  if (only == null && !pick) for (const w of ms.T.works || []) items.push({ ...w, mod: 0 });
  if (box[0] > box[3]) box.splice(0, 6, -3000, 0, -3000, 3000, 3000, 3000);
  parts.sort((a, b) => a.stage - b.stage || 0); parts.forEach((p, i) => p.i = i); const md = mods.map((m, i) => m || { ops: { header: [], stud: [], joist: [], rafter: [] }, fam: ms[i].fam, p: ms[i].p, cx: [0, 0], skip: 1 });
  const groups = mark(parts, marks);
  const pits = parts.filter(p => p.pit === 1).map(pitOf); if (pits.length) ms.pads.pits = pits; // ямы под подземными помещениями: сцена вырезает над ними землю
  return { site: project.site, parts, pads: ms.pads, T: ms.T, items: mergeItems(items), groups, warnings, holes, env, walls, mods: md, stats: stats(parts, env, md, box) };
}
const pitOf = p => { const V = [...new Map(solid(p.g).verts.map(v => [Math.round(v[0] / 5) + ',' + Math.round(v[2] / 5), [v[0], v[2]]])).values()], c = [0, 1].map(i => V.reduce((s, v) => s + v[i], 0) / V.length), e = V.map((v, i) => V.map((w, k) => k > i ? [Math.hypot(w[0] - v[0], w[1] - v[1]), w[0] - v[0], w[1] - v[1]] : null)).flat().filter(Boolean).sort((a, b) => a[0] - b[0])[0], a = Math.atan2(e[2], e[1]), C = Math.cos(a), N = Math.sin(a); return { x: c[0], z: c[1], c: C, s: N, hw: Math.max(...V.map(v => Math.abs((v[0] - c[0]) * C + (v[1] - c[1]) * N))), hd: Math.max(...V.map(v => Math.abs(-(v[0] - c[0]) * N + (v[1] - c[1]) * C))) }; };
function measure(p) {
  const g = p.g; if (p.kind === 'vis') return;
  p.vol = volume(g) / 1e9; p.mass = p.kind === 'item' && !p.vol ? 0 : p.vol * (MATS[p.mat]?.dens || 0);
  if (p.kind === 'bar' && !p.L) { const [a, b] = extent(g), s = endSlopes(g); p.L = b - a; p.e = s; }
  if (p.kind === 'strip') { const b = bbox2(g.loops[0]), v = p.dir === 'v'; p.L = v ? b.h : b.w; p.sec = [g.zb - g.za, Math.round(v ? b.w : b.h)]; p.e = stripEnds(g.loops[0], v); }
  if (p.kind === 'sheet' || p.kind === 'panel' || p.kind === 'block' || p.kind === 'pour' || p.kind === 'fill') { p.area = (Math.abs(area2(g.loops[0])) - g.loops.slice(1).reduce((s, l) => s + Math.abs(area2(l)), 0)) / 1e6; const b = bbox2(g.loops[0]); p.bb = [b.w, b.h]; p.t = g.zb - g.za; }
  if (p.L) p.L = round(p.L, 0);
}
function stripEnds(l, v) { const a = v ? 1 : 0, b = bbox2(l), lo = v ? b.y0 : b.x0, hi = v ? b.y1 : b.x1, sl = [0, 0]; for (let i = 0; i < l.length; i++) { const p = l[i], q = l[(i + 1) % l.length], dw = q[1 - a] - p[1 - a], dl = q[a] - p[a]; if (Math.abs(dw) > 3 && Math.abs(dl) > 3) { const m = (p[a] + q[a]) / 2; sl[Math.abs(m - hi) < Math.abs(m - lo) ? 1 : 0] = dl / dw; } } return [[0, sl[0]], [0, sl[1]]]; }
// Угол торца: 0° = прямой рез. [по ширине b, по высоте h]
export const angs = p => (p.e || [[0, 0], [0, 0]]).map(q => q.map(s => round(Math.atan(s) * R2D, 1)));
const canon = p => { if (!p.e) return ''; const [[a, b], [c, d]] = angs(p), v = [[a, b, c, d], [-a, -b, -c, -d], [-c, d, -a, b], [c, -d, a, -b]].map(q => q.map(x => (x || 0).toFixed(1).replace('-0.0', '0.0')).join('/')); return v.sort()[0]; };
const polySig = l => { const n = l.length, e = l.map((p, i) => { const q = l[(i + 1) % n], r = l[(i + 2) % n]; const a = Math.hypot(q[0] - p[0], q[1] - p[1]), b = (Math.atan2(r[1] - q[1], r[0] - q[0]) - Math.atan2(q[1] - p[1], q[0] - p[0]) + 2 * Math.PI) % (2 * Math.PI); return Math.round(a / 2) + '~' + Math.round(b * R2D / 2); }); let best = null; for (let i = 0; i < n; i++) { const s = [...e.slice(i), ...e.slice(0, i)].join(); if (best === null || s < best) best = s; } return best; };
export function signature(p) {
  const o = (p.ops || []).map(q => q.t + q.at).join();
  if (p.kind === 'bar' || p.kind === 'strip') return [p.code, p.mat, p.sec.join('x'), Math.round(p.L / 2) * 2, canon(p), p.bevel ? round(p.bevel, 1) : '', (p.shp || p.g.loops[0].length > 4) && !p.round ? polySig(p.g.loops[0]) : '', o].join('|');
  if (p.kind === 'item') return [p.code, p.name, p.mat].join('|');
  if (p.cnc) return [p.code, p.t].join('|'); // код узла или ребра уже каноничен
  return [p.code, p.mat, Math.round(p.t), polySig(p.g.loops[0])].join('|');
}
function mark(parts, seed) { // seed: марки всего проекта, чтобы альбом одного дома совпадал с общей спецификацией
  const G = new Map(), cnt = {}, S = new Map((seed || []).map(g => [g.sig, g.mark]));
  for (const p of parts) { if (p.kind === 'vis') continue; const s = p.sig; let g = G.get(s); if (!g) { cnt[p.code] = (cnt[p.code] || 0) + 1; G.set(s, g = { sig: s, mark: S.get(s) || (p.cnc ? p.code + (p.code[0] === 'H' && cnt[p.code] > 1 ? '′'.repeat(cnt[p.code] - 1) : cnt[p.code] > 1 ? cnt[p.code] : '') : p.code + '-' + cnt[p.code]), n: 0, vol: 0, mass: 0, area: 0, ex: p, name: p.name, mat: p.mat, kind: p.kind, stage: p.stage, qty: 0 }); } p.mark = g.mark; g.n++; g.vol += p.vol || 0; g.mass += p.mass || 0; g.area += p.area || 0; g.qty += p.qty || 0; }
  return [...G.values()];
}
function mergeItems(l) { const M = new Map(); for (const i of l) { const k = i.name + i.unit + i.stage; if (M.has(k)) { const q = M.get(k); q.qty += i.qty; if (i.m) q.m += i.m; } else M.set(k, { ...i }); } return [...M.values()]; }
function stats(parts, env, mods, box) {
  const s = { n: parts.filter(p => p.kind !== 'vis').length, wood: 0, conc: 0, mass: 0, floor: 0 };
  for (const p of parts) { if (p.kind === 'vis') continue; s.mass += p.mass || 0; if (MATS[p.mat].timber) s.wood += p.vol; if (p.mat === 'conc') s.conc += p.vol; }
  mods.forEach((m, i) => { const f = env.filter(e => e.mod === i && e.kind === 'floor' && !e.up).reduce((a, e) => a + e.area, 0) - (m.p.bays ? env.filter(e => e.mod === i && e.kind === 'floor' && e.up === 0).reduce((a, e) => a + e.area, 0) : 0); s.floor += m.p.bays ? env.filter(e => e.mod === i && e.up != null).reduce((a, e) => a + e.area, 0) : 0; s.floor += f * (m.fam === 'house' && !GROUND.includes(m.p.form) ? m.p.floors : m.fam === 'house' && m.p.form === 'aframe' && m.p.floors > 1 ? 1.25 : 1); s.floor += m.found?.bA || 0; if (m.fam === 'draw') s.floor += env.filter(e => e.mod === i && e.kind === 'floor' && e.up > 0).reduce((a, e) => a + e.area, 0); });
  s.box = box; return s;
}
