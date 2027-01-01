// Правка проекта руками: перенос, размеры граней, повороты, растяжение без изменения толщин, сцена из предметов.
import * as C from './core.js';
import { sliceModel } from '../../engine/model3d.js';
const A3 = [0, 1, 2], D = Math.PI / 180, own = ['wall', 'roof', 'floor'], r1 = v => Math.round(v * 10) / 10;
export const bare = q => { const o = { ...q }; delete o.repeat; delete o.mirror; return o; };
export const parts1 = q => C.expand({ parts: [q] }, []);
export function boxOf(list) { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const p of list) { const q = p.box || (p.box = pbox(p.g)); for (const i of A3) { a[i] = Math.min(a[i], q[0][i]); b[i] = Math.max(b[i], q[1][i]); } } return [a, b]; }
export function pbox(g) { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (const v of C.solid(g).v) for (const i of A3) { if (v[i] < a[i]) a[i] = v[i]; if (v[i] > b[i]) b[i] = v[i]; } return [a, b]; }

// Каждая координата записи проходит через f(значение, ось)
export function mapEntry(q, f) {
  let o; if (q.type === 'wall') { const y = +q.y || 0; o = { ...q, from: [f(+q.from[0], 0), f(+q.from[1], 2)], to: [f(+q.to[0], 0), f(+q.to[1], 2)], y: f(y, 1), h: f(y + (+q.h || 2500), 1) - f(y, 1) }; }
  else if (own.includes(q.type)) { const s = (a, b, i) => [f(+a, i), f(+b, i)], [x0, x1] = s(q.x0, q.x1, 0), [z0, z1] = s(q.z0, q.z1, 2); o = { ...q, x0, x1, z0, z1, y: f(+q.y || 0, 1) }; }
  else { o = C.each(q, f); if (q.type === 'board' || q.type === 'mesh') o.size = q.size.map((s, i) => f(+q.at[i] + +s, i) - f(+q.at[i], i)); if (q.type === 'sheet') { const w = { xy: 2, zy: 0, xz: 1 }[q.plane], a = +q.at || 0; o.at = f(a, w); o.t = f(a + (+q.t || 18), w) - o.at; } }
  if (q.mirror) o.mirror = [].concat(q.mirror).map(m => { const a = typeof m === 'string' ? { axis: m, at: 0 } : m; return { axis: a.axis, at: f(+a.at || 0, 'xyz'.indexOf(a.axis)) }; });
  return o;
}
export const move = (q, d) => { const o = mapEntry(q, (v, i) => r1(v + d[i])); if (q.mirror) o.mirror = q.mirror; return o; };
// Пол всегда на нуле: тогда координаты проекта и построенной модели совпадают
export function norm(spec) { const ps = C.expand(spec, []); if (!ps.length) return spec; const y = boxOf(ps)[0][1]; return Math.abs(y) < .01 ? spec : { ...spec, parts: spec.parts.map(q => mapEntry(q, (v, i) => i === 1 ? v - y : v)) }; }

// Растянуть предмет целиком. Толщины и сечения остаются, тянутся только промежутки, поэтому касания деталей сохраняются.
export function resize(spec, ax, want) { let w = want, s = spec; for (let i = 0; i < 4; i++) { s = stretch(spec, ax, w); const b = boxOf(C.expand(s, []).filter(p => p.kind !== 'fast')), d = want - (b[1][ax] - b[0][ax]); if (Math.abs(d) < 1) break; w += d; } return s; }
function stretch(spec, ax, want) {
  const ex = C.expand(spec, []).filter(p => p.kind !== 'fast'), [lo, hi] = boxOf(ex).map(v => v[ax]), iv = []; if (!(want > 0) || hi - lo < 1) throw Error('Нужен размер больше нуля');
  for (const p of ex) { if (p.rib || p.spacer) continue; const a = p.box[0][ax], b = p.box[1][ax]; if (b - a <= (p.kind === 'bar' ? 110 : 60) && b - a < (hi - lo) * .6) iv.push([a, b]); }
  if (ax === 1) for (const q of spec.parts) if (q.type === 'floor') iv.push([+q.y || 0, (+q.y || 0) + (q.sec?.[1] || 195) + (q.deck === 0 ? 0 : +q.deckT || 18)]);
  iv.sort((a, b) => a[0] - b[0]); const M = []; for (const [a, b] of iv) { const l = M.at(-1); if (l && a <= l[1] + .5) l[1] = Math.max(l[1], b); else M.push([a, b]); }
  let hard = M.reduce((s, [a, b]) => s + b - a, 0), gap = hi - lo - hard; if (gap < 5) { M.length = 0; hard = 0; gap = hi - lo; } const r = (want - hard) / gap; if (r < .08) throw Error(`Меньше ${Math.ceil(hard + gap * .08)} мм не получится: упираемся в толщину деталей`);
  const f = v => { if (v < lo) return v; let o = lo, at = lo; for (const [a, b] of M) { if (v <= a) return o + (v - at) * r; o += (a - at) * r; if (v <= b) return o + v - a; o += b - a; at = b; } return v > hi ? o + (hi - at) * r + v - hi : o + (v - at) * r; };
  const k = want / (hi - lo), out = [];
  for (const q0 of spec.parts) { const s = q0.repeat?.step, n = q0.repeat?.n || 1, list = n > 1 && s && s[ax] ? Array.from({ length: Math.min(200, n) }, (_, i) => { const o = { ...q0 }; delete o.repeat; return own.includes(q0.type) ? o : C.each(o, (v, j) => v + s[j] * i); }) : [q0];
    const sym = c => M.every(m => m.every(v => Math.abs(f(v) + f(2 * c - v) - 2 * f(c)) < .5)), ms = [].concat(q0.mirror || []).map(m => typeof m === 'string' ? { axis: m, at: 0 } : m), bad = ms.filter(m => 'xyz'.indexOf(m.axis) === ax && !sym(+m.at || 0));
    if (bad.length) { const l0 = list.map(q => ({ ...q, mirror: ms.filter(m => !bad.includes(m)) })); list.splice(0, list.length, ...l0, ...bad.flatMap(m => l0.map(q => C.flip(q, ax, +m.at || 0)))); }
    for (const q of list) { const o = mapEntry(q, (v, i) => i === ax ? r1(f(v)) : v); if (q.type === 'sheet' && q.outline?.c && { xy: [0, 1], zy: [2, 1], xz: [0, 2] }[q.plane].includes(ax)) o.outline = { ...o.outline, d: r1(q.outline.d * k) };
      if (q.type === 'ribs' && 'xyz'.indexOf(q.axis || 'x') === ax) { const t = +o.t || 18, g = o.gap == null ? t : +o.gap, m = Math.max(2, Math.round((o.to - o.from + g) / (t + g))); o.to = r1(o.from + m * t + (m - 1) * g); } out.push(o); } }
  return { ...spec, parts: out };
}

// Поворот записи на 90° вокруг оси через центр c
export function turn(q, ax, c) {
  const [u, v] = [[1, 2], [2, 0], [0, 1]][ax], T = p => { const o = [...p]; o[u] = r1(c[u] - (p[v] - c[v])); o[v] = r1(c[v] + (p[u] - c[u])); return o; }; const o = { ...q };
  if (q.type === 'board' || q.type === 'mesh') { if (q.type === 'mesh') { const l = q.ops || [], n = l.length; o.ops = n > 2 && [1, 2, 3].every(i => l[n - i] === ax) ? l.slice(0, -3) : [...l, ax]; } if (q.rot?.some(Number)) { o.rot = A3.map(i => (+q.rot[i] || 0) + (i === ax ? 90 : 0)); return o; } const m = q.at.map((a, i) => +a + q.size[i] / 2), s = [...q.size], n = T(m); [s[u], s[v]] = [s[v], s[u]]; o.size = s; o.at = n.map((a, i) => r1(a - s[i] / 2)); return o; }
  if (q.type === 'bar' || q.type === 'round') { o.from = T(q.from.map(Number)); o.to = T(q.to.map(Number)); const z = [0, 0, 0], w = [...(q.up || [0, 1, 0])]; z[ax] = w[ax]; z[u] = -w[v]; z[v] = w[u]; o.up = z; if (ax !== 1) delete o.ends; return o; }
  if (q.type === 'sheet' && ax !== 1) { o.rot = A3.map(i => (+q.rot?.[i] || 0) + (i === ax ? 90 : 0)); return o; }
  if (ax !== 1 || !['sheet', 'ribs'].includes(q.type)) throw Error('Эту деталь можно повернуть только вокруг вертикали');
  const X = z => r1(c[0] + (z - c[2])), Z = x => r1(c[2] - (x - c[0])), pl = q.type === 'ribs' ? { x: 'zy', y: 'xz', z: 'xy' }[q.axis || 'x'] : q.plane, F = pl === 'xy' ? p => [Z(p[0]), p[1]] : pl === 'zy' ? p => [X(p[0]), p[1]] : p => [X(p[1]), Z(p[0])], L = l => Array.isArray(l) ? l.map(p => F(p.map(Number))) : { ...l, c: F(l.c) };
  if (q.outline) o.outline = L(q.outline); if (q.holes) o.holes = q.holes.map(L); if (Array.isArray(q.rods)) o.rods = L(q.rods);
  if (q.type === 'sheet') { const a = +q.at || 0, t = +q.t || 18; o.plane = { xy: 'zy', zy: 'xy', xz: 'xz' }[pl]; o.at = pl === 'xy' ? X(a) : pl === 'zy' ? r1(Z(a + t)) : a; return o; }
  o.axis = { x: 'z', z: 'x', y: 'y' }[q.axis || 'x']; o.sections = q.sections?.map(s => ({ ...s, outline: L(s.outline), at: pl === 'zy' ? 1 - s.at : s.at })); if (pl === 'zy') { o.from = Z(+q.to); o.to = Z(+q.from || 0); } if (pl === 'xy') { o.from = X(+q.from || 0); o.to = X(+q.to); } return o;
}
// Опустить на ближайшую опору снизу
export function drop(q, others) { const b = boxOf(parts1(bare(q)).filter(p => p.kind !== 'fast')), y = others.filter(o => o[1][1] <= b[0][1] + 1 && [0, 2].every(i => o[1][i] > b[0][i] + 1 && o[0][i] < b[1][i] - 1)).reduce((m, o) => Math.max(m, o[1][1]), 0); return move(q, [0, y - b[0][1], 0]); }
// Ручки размера: точка, ось и новая запись при сдвиге на mm
export function handles(q) {
  const o = []; if ((q.type === 'board' || q.type === 'mesh') && !q.rot?.some(Number)) for (const i of A3) for (const s of [0, 1]) { const p = q.at.map((a, j) => +a + (j === i ? s * q.size[j] : q.size[j] / 2)), a = [0, 0, 0]; a[i] = 1; o.push({ p, a, i, f: d => { const z = { ...q, at: [...q.at], size: [...q.size] }; if (!s) z.at[i] = r1(+q.at[i] + d); z.size[i] = r1(+q.size[i] + (s ? d : -d)); return z.size[i] >= 3 ? z : null; } }); }
  if (q.type === 'bar' || q.type === 'round') { const v = q.to.map((t, i) => t - q.from[i]), L = Math.hypot(...v) || 1, a = v.map(x => x / L), i = a.findIndex(x => Math.abs(x) > .999); for (const k of ['from', 'to']) o.push({ p: q[k].map(Number), a, i, f: d => { const l = k === 'to' ? L + d : L - d; return l < 10 ? null : { ...q, [k]: q[k].map((x, j) => r1(+x + a[j] * d)) }; } }); }
  if (q.type === 'ribs') { const i = 'xyz'.indexOf(q.axis || 'x'), t = +q.t || 18, g = q.gap == null ? t : +q.gap, b = boxOf(parts1(bare(q))), a = [0, 0, 0]; a[i] = 1; for (const s of [0, 1]) { const p = b[0].map((x, j) => (x + b[1][j]) / 2); p[i] = s ? +q.to : +q.from || 0; o.push({ p, a, i, f: d => { const L = +q.to - (+q.from || 0) + (s ? d : -d), n = Math.max(2, Math.round((L + g) / (t + g))), l = n * t + (n - 1) * g; return s ? { ...q, to: r1((+q.from || 0) + l) } : { ...q, from: r1(+q.to - l) }; } }); } }
  if (q.type === 'sheet' && !q.rot?.some(Number)) { const [u, v, w] = { xy: [0, 1, 2], zy: [2, 1, 0], xz: [0, 2, 1] }[q.plane], b = boxOf(parts1(bare(q))); for (const i of [u, v]) for (const s of [0, 1]) { const p = b[0].map((x, j) => (x + b[1][j]) / 2), a = [0, 0, 0]; p[i] = b[s][i]; a[i] = 1; const L = b[1][i] - b[0][i], base = b[1 - s][i]; o.push({ p, a, i, f: d => { const k = (L + (s ? d : -d)) / L; if (L * k < 10) return null; if (q.outline?.c) return { ...q, outline: { ...q.outline, d: r1(q.outline.d * k) } }; return mapEntry(q, (x, j) => j === i ? r1(base + (x - base) * k) : x); } }); } const p = b[0].map((x, j) => (x + b[1][j]) / 2), a = [0, 0, 0]; p[w] = b[1][w]; a[w] = 1; }
  return o;
}
// Доска становится листом с контуром, круг становится многоугольником
export function toSheet(q) {
  if (q.type === 'board') { const [a, s] = [q.at.map(Number), q.size.map(Number)], k = s.indexOf(Math.min(...s)), pl = ['zy', 'xz', 'xy'][k], [u, v] = [[2, 1], [0, 2], [0, 1]][k], o = { ...q, type: 'sheet', plane: pl, at: a[k], t: s[k], outline: [[a[u], a[v]], [a[u] + s[u], a[v]], [a[u] + s[u], a[v] + s[v]], [a[u], a[v] + s[v]]] }; delete o.size; if (C.MAT[o.mat]?.stock && !C.MAT[o.mat].sheet) o.mat = 'panel'; return o; }
  if (q.type === 'sheet' && q.outline?.c) { const { c, d } = q.outline; return { ...q, smooth: true, outline: Array.from({ length: 12 }, (_, i) => { const a = i * Math.PI / 6; return [r1(+c[0] + d / 2 * Math.cos(a)), r1(+c[1] + d / 2 * Math.sin(a))]; }) }; }
  return q;
}
const cen = (x, z, w, d) => [Math.round(x - w / 2), Math.round(z - d / 2)];
export const PAL = [
  ['Полка', (x, y, z) => { const [a, b] = cen(x, z, 600, 300); return { type: 'board', name: 'Полка', mat: 'ply', at: [a, y, b], size: [600, 18, 300] }; }],
  ['Стенка', (x, y, z) => { const [a, b] = cen(x, z, 18, 300); return { type: 'board', name: 'Стенка', mat: 'ply', at: [a, y, b], size: [18, 600, 300] }; }],
  ['Задник', (x, y, z) => { const [a, b] = cen(x, z, 600, 6); return { type: 'board', name: 'Задняя стенка', mat: 'ply', at: [a, y, b], size: [600, 600, 6] }; }],
  ['Брусок', (x, y, z) => ({ type: 'bar', name: 'Брусок', mat: 'board', from: [x - 300, y + 22.5, z], to: [x + 300, y + 22.5, z], sec: [45, 45] })],
  ['Стойка', (x, y, z) => ({ type: 'bar', name: 'Стойка', mat: 'board', from: [x, y, z], to: [x, y + 700, z], sec: [45, 45], up: [0, 0, 1] })],
  ['Ножка', (x, y, z) => ({ type: 'round', name: 'Ножка', mat: 'hard', from: [x, y, z], to: [x, y + 400, z], d: 30 })],
  ['Круг', (x, y, z) => ({ type: 'sheet', name: 'Круглый щит', mat: 'panel', plane: 'xz', at: y, t: 18, outline: { c: [x, z], d: 500 } })],
  ['Кольцо', (x, y, z) => ({ type: 'sheet', name: 'Кольцо', mat: 'ply', plane: 'xz', at: y, t: 18, outline: { c: [x, z], d: 400 }, holes: [{ c: [x, z], d: 280 }] })],
  ['Дуга', (x, y, z) => ({ type: 'sheet', name: 'Арка', mat: 'ply', plane: 'xy', at: z - 9, t: 18, smooth: false, outline: arc(x, y) })],
  ['Нарисовать', (x, y, z) => ({ type: 'sheet', name: 'Фигурная деталь', mat: 'ply', plane: 'xy', at: z - 9, t: 18, r: 60, outline: [[-200, 0], [200, 0], [240, 200], [120, 420], [-120, 420], [-240, 200]].map(p => [p[0] + x, p[1] + y]) }), 1],
  ['Рёбра', (x, y, z) => ({ type: 'ribs', name: 'Ребро', mat: 'ply', axis: 'x', from: x - 297, to: x + 297, t: 18, gap: 18, rods: 2, rod: 8, spacer: 40, smooth: true, sections: [0, .5, 1].map((at, i) => ({ at, outline: [[-200, 0], [200, 0], [220, 160 + (i === 1) * 40], [0, 260 - (i === 1) * 60], [-220, 160 + (i === 1) * 40]].map(p => [p[0] + z, p[1] + y]) })) })],
  ['Стекло', (x, y, z) => { const [a, b] = cen(x, z, 600, 6); return { type: 'board', name: 'Стекло', mat: 'glass', buy: true, at: [a, y, b], size: [600, 600, 6] }; }],
  ['Подушка', (x, y, z) => { const [a, b] = cen(x, z, 450, 450); return { type: 'board', name: 'Подушка', mat: 'soft', buy: true, r: 40, at: [a, y, b], size: [450, 80, 450] }; }],
];
function arc(x, y) { const o = [], P = (r, a) => [r1(x + r * Math.cos(a)), r1(y + 200 + r * Math.sin(a))]; o.push([x + 300, y]); for (let i = 0; i <= 16; i++) o.push(P(300, i * Math.PI / 16)); o.push([x - 300, y], [x - 230, y]); for (let i = 16; i >= 0; i--) o.push(P(230, i * Math.PI / 16)); o.push([x + 230, y]); return o; }

// ---------- сцена ----------
export const rotV = (v, a) => { const c = Math.cos(a * D), s = Math.sin(a * D); return [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c]; };
export const toWorld = (it, p) => { const r = rotV(p, it.rot || 0); return [r[0] + it.x, r[1] + (it.y || 0), r[2] + it.z]; };
export const toLocal = (it, p) => rotV([p[0] - it.x, p[1] - (it.y || 0), p[2] - it.z], -(it.rot || 0));
export const center = b => [(b.box[0][0] + b.box[1][0]) / 2, 0, (b.box[0][2] + b.box[1][2]) / 2];
export function worldBox(it, box) { const a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9]; for (let m = 0; m < 8; m++) toWorld(it, A3.map(i => box[m >> i & 1][i])).forEach((v, i) => { a[i] = Math.min(a[i], v); b[i] = Math.max(b[i], v); }); return [a, b]; }
export const rotateItem = (it, b, rot) => { const c = center(b), w = toWorld(it, c), n = { ...it, rot: ((rot % 360) + 360) % 360 }, r = rotV(c, n.rot); return { ...n, x: r1(w[0] - r[0]), z: r1(w[2] - r[2]) }; };
export function placeG(g, it) { const R = v => rotV(v, it.rot || 0), E = e => typeof e === 'number' ? e : { p: toWorld(it, e.p), n: R(e.n) }; return { ...g, o: toWorld(it, g.o), X: R(g.X), Y: R(g.Y), Z: R(g.Z), za: E(g.za), zb: E(g.zb) }; }
// Общая модель сцены: детали стоят на своих местах, марки получают номер предмета (2-С1)
export function merge(items, bld, name) {
  const parts = [], groups = [], steps = [], H = {}, warn = [], box = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]]; let mass = 0, n = 0, fast = 0;
  items.forEach((it, k) => { const b = bld(it.spec), G = new Map(), off = parts.length; for (const p of b.parts) { const g = placeG(p.g, it), q = { ...p, g, i: parts.length, box: null, mark: p.mark && `${k + 1}-${p.mark}` }; q.box = pbox(g); parts.push(q); G.set(p, q); } for (const g of b.groups) groups.push({ ...g, mark: `${k + 1}-${g.mark}`, name: g.name, ex: G.get(g.ex) || g.ex, parts: g.parts.map(p => G.get(p) || p) }); for (const s of b.steps) steps.push({ n: steps.length + 1, from: s.from + off, to: s.to + off, text: `${it.name}. ${s.text}` }); for (const h of b.hardware) H[h.name] = (H[h.name] || 0) + h.n; warn.push(...b.warn.map(w => `${it.name}: ${w}`)); const w = worldBox(it, b.box); for (const i of A3) { box[0][i] = Math.min(box[0][i], w[0][i]); box[1][i] = Math.max(box[1][i], w[1][i]); } mass += b.stats.mass; n += b.stats.n; fast += b.stats.fast; });
  if (H['Клей ПВА D3, шт.']) H['Клей ПВА D3, шт.'] = 1; return { spec: { name }, parts, groups, joints: [], hardware: Object.entries(H).map(([name, n]) => ({ name, n })), steps, warn, box, stats: { n, uniq: groups.length, fast, mass, tip: null, size: [0, 2, 1].map(k => Math.round(box[1][k] - box[0][k])) } };
}
// На какой высоте стоит предмет, поставленный на другой: самая верхняя деталь под его центром
export function topAt(host, hb, w) { const l = toLocal(host, w); let y = null; for (const p of hb.parts) if (p.kind !== 'fast' && p.box[0][0] <= l[0] && p.box[1][0] >= l[0] && p.box[0][2] <= l[2] && p.box[1][2] >= l[2]) y = Math.max(y ?? 0, p.box[1][1]); return y == null ? null : (host.y || 0) + y; }
export function hits(items, bld) { const W = items.map(it => { const b = bld(it.spec); return { it, w: worldBox(it, b.box), ps: null, b }; }), o = [], ov = (a, b, e = 3) => A3.every(i => a[1][i] > b[0][i] + e && b[1][i] > a[0][i] + e), rug = q => q.b.box[1][1] - q.b.box[0][1] < 30, L = q => q.ps ||= q.b.parts.filter(p => p.kind !== 'fast').map(p => worldBox(q.it, p.box)); for (let i = 0; i < W.length; i++) for (let j = i + 1; j < W.length; j++) if (!rug(W[i]) && !rug(W[j]) && ov(W[i].w, W[j].w) && L(W[i]).some(a => L(W[j]).some(b => ov(a, b)))) o.push([W[i].it.name, W[j].it.name]); return o; }

// Толщина или сечение записи меняются так, чтобы касания с соседями остались: пробуем обе стороны и берём ту, где меньше замечаний
export function thick(spec, i, t, build) { const q = spec.parts[i], V = [], put = n => { const s = { ...spec, parts: spec.parts.map((x, j) => j === i ? n : x) }, b = build(s); V.push({ s, k: b.warn.length * 1000 - b.joints.length }); }; if (q.type === 'sheet') for (const e of [0, -1]) put({ ...q, t, at: r1((+q.at || 0) + e * (t - (+q.t || 18))) }); else if (q.type === 'board') { const k = q.size.map(Number).indexOf(Math.min(...q.size.map(Number))); for (const e of [0, -1]) { const at = [...q.at], z = [...q.size]; at[k] = r1(+at[k] + e * (t - +z[k])); z[k] = t; put({ ...q, at, size: z }); } } else put({ ...q, t }); return V.sort((a, b) => a.k - b.k)[0].s; }
// Модель → слои или рёбра из листа. Наружный контур каждого слоя, внутренние пустоты и отдельные островки не режутся
export function toRibs(q, { axis = 'y', t = 18, gap = 0, rod = 8 } = {}) {
  const u = C.unit3(q.data, q.ops), ax = 'xyz'.indexOf(axis), P = new Float32Array(u.P.length); for (let i = 0; i < P.length; i++) P[i] = u.P[i] * q.size[i % 3] + +q.at[i % 3]; const L = sliceModel({ pos: P, size: q.size }, { axis: ax, t, gap, max: 160 }).filter(s => s.loops.length); if (L.length < 2) throw Error('Модель тоньше двух листов: возьмите лист тоньше или увеличьте размер');
  const n = L.length, a = L[0].at, inner = L.reduce((s, l) => s + l.loops.length - 1, 0), N = 90, sec = L.map((l, i) => ({ at: n > 1 ? i / (n - 1) : 0, outline: even(l.loops[0], N) })); for (let i = 1; i < n; i++) sec[i].outline = near(sec[i - 1].outline, sec[i].outline);
  return { part: { type: 'ribs', name: gap ? 'Ребро' : 'Слой', mat: 'ply', axis, from: r1(a), to: r1(a + n * t + (n - 1) * gap), t, gap, rod, linear: true, sections: sec, ...(gap ? {} : { rods: 0, rod: 0 }) }, n, inner };
}
function even(l, n) { if (C.area2(l) < 0) l = [...l].reverse(); const S = [0]; l.forEach((p, i) => { const b = l[(i + 1) % l.length]; S.push(S[i] + Math.hypot(b[0] - p[0], b[1] - p[1])); }); let j = 0; return Array.from({ length: n }, (_, i) => { const s = S.at(-1) * i / n; while (S[j + 1] < s) j++; const f = (s - S[j]) / (S[j + 1] - S[j] || 1), a = l[j], b = l[(j + 1) % l.length]; return [r1(a[0] + (b[0] - a[0]) * f), r1(a[1] + (b[1] - a[1]) * f)]; }); }
function near(a, b) { let m = 1e18, k = 0; for (let s = 0; s < b.length; s++) { let d = 0; for (let i = 0; i < a.length && d < m; i += 3) { const q = b[(i + s) % b.length]; d += (q[0] - a[i][0]) ** 2 + (q[1] - a[i][1]) ** 2; } if (d < m) { m = d; k = s; } } return [...b.slice(k), ...b.slice(0, k)]; }
// Для нейросети: загруженную модель заменяем ссылкой, после ответа возвращаем
export const slim = s => ({ ...s, parts: s.parts.map((q, i) => q.type === 'mesh' ? { ...q, data: '@' + i } : q) });
export const full = (s, was) => ({ ...s, parts: s.parts.map(q => q.type === 'mesh' ? { ...q, data: was.parts[+String(q.data).slice(1)]?.data || q.data } : q) });
