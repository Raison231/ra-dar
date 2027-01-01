// Что и где стоит: P.things. Здесь только данные и геометрия, без интерфейса. Договор: update-2027/veshchi.md
import { mesh, solid } from '../geom.js';
import { toW, toL } from '../links.js';
import { toAsset, checkAsset, itemsOf, inItem, offset, keyOf } from './format.js';
export const MAX = 200; const D = Math.PI / 180, r1 = v => Math.round(v * 10) / 10, deg = a => ((a % 360) + 360) % 360, num = (v, d) => Number.isFinite(+v) && v !== null && v !== '' ? +v : d, kOf = v => Math.max(.1, Math.min(10, num(v, 1)));
const uid = (p, o) => { let i = 1; while (o[p + i]) i++; return p + i; };
export function things(P) { const t = P.things; if (!t || typeof t !== 'object' || !Array.isArray(t.list)) P.things = { v: 1, assets: {}, list: [] }; P.things.assets ||= {}; return P.things; }
// Проект мог прийти из сети: негодные вещи и места убираем, числа приводим. Один раз на каждый объект things
const okd = new WeakSet(), BIG = 1e6, lim = v => Math.max(-BIG, Math.min(BIG, num(v, 0)));
export function clean(P) { const t = P?.things; if (t == null || okd.has(t)) return P; if (typeof t !== 'object' || !Array.isArray(t.list) || !t.assets || typeof t.assets !== 'object') { delete P.things; return P; }
  const A = {}, ids = new Set(); for (const [k, a] of Object.entries(t.assets).slice(0, MAX)) { const b = /^a\d{1,6}$/.test(k) && checkAsset(a); if (b) A[k] = b; }
  t.list = t.list.filter(q => q && typeof q === 'object' && /^t\d{1,6}$/.test(q.id) && A[q.a] && !ids.has(q.id) && ids.add(q.id)).slice(0, MAX).map(q => ({ id: q.id, a: q.a, x: lim(q.x), y: lim(q.y), z: lim(q.z), rot: lim(q.rot), mod: typeof q.mod === 'string' ? q.mod : null, k: kOf(q.k), ...(Array.isArray(q.w) ? { w: [0, 1, 2].map(i => lim(q.w[i])) } : {}), ...(q.pin ? { pin: 1 } : {}), ...(q.off ? { off: 1 } : {}) })); t.assets = A; if (Array.isArray(t.hosts)) t.hosts = t.hosts.filter(h => typeof h === 'string').slice(0, 500); else delete t.hosts; okd.add(t); return P; }
export const count = P => P.things?.list?.length || 0;
const gc = T => { const u = new Set(T.list.map(q => q.a)); for (const k of Object.keys(T.assets)) if (!u.has(k)) delete T.assets[k]; };
function put(T, a) { for (const [k, b] of Object.entries(T.assets)) if (b.kind === a.kind && (a.src ? b.src === a.src : !b.src && keyOf(b) === keyOf(a))) { if (a.at > b.at) T.assets[k] = a; return k; } const k = uid('a', T.assets); T.assets[k] = a; return k; }
export const modOf = (B, id) => id ? B?.mods?.find(m => m?.at?.id === id)?.at || null : null;

// ---------- высоты ----------
const inPoly = (l, x, z) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [a, b] = l[i], [e, f] = l[j]; if (b > z !== f > z && x < (e - a) * (z - b) / (f - b) + a) c = !c; } return c; };
export function ground(B, x, z) { for (const p of B?.pads || []) if (inPoly(p.poly, x, z)) return p.y; return B?.T ? B.T.h(x, z) : 0; }
const SKIP = new Set(['insul', 'site', 'open', 'ceil']), boxes = new WeakMap();
function grid(B) { // детали по клеткам 1 м, чтобы не перебирать весь дом
  let g = boxes.get(B.parts); if (g) return g; g = new Map(); for (const p of B.parts) { if (p.kind === 'vis' && !p.inside || p.kind === 'fill' || p.sh || SKIP.has(p.layer)) continue; const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const v of solid(p.g).verts) for (let i = 0; i < 3; i++) { if (v[i] < b[i]) b[i] = v[i]; if (v[i] > b[i + 3]) b[i + 3] = v[i]; }
    const q = { p, b, t: null }; for (let i = Math.floor(b[0] / 1000); i <= Math.floor(b[3] / 1000); i++) for (let j = Math.floor(b[2] / 1000); j <= Math.floor(b[5] / 1000); j++) { const k = i * 1e5 + j; (g.get(k) || g.set(k, []).get(k)).push(q); } } boxes.set(B.parts, g); return g;
}
// Все почти горизонтальные верхние грани дома в точке: [{y, mod, p}] сверху вниз
export function column(B, x, z) {
  const o = []; for (const q of grid(B).get(Math.floor(x / 1000) * 1e5 + Math.floor(z / 1000)) || []) { const b = q.b; if (x < b[0] || x > b[3] || z < b[2] || z > b[5]) continue; const P = (q.t ||= mesh(q.p.g)).pos, N = q.t.nor; for (let i = 0; i < P.length; i += 9) { if (N[i + 1] < .9) continue; const x0 = P[i], z0 = P[i + 2], ax = P[i + 3] - x0, az = P[i + 5] - z0, bx = P[i + 6] - x0, bz = P[i + 8] - z0, d = ax * bz - bx * az; if (Math.abs(d) < 1e-6) continue; const u = ((x - x0) * bz - bx * (z - z0)) / d, v = (ax * (z - z0) - (x - x0) * az) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue; o.push({ y: P[i + 1] + (P[i + 4] - P[i + 1]) * u + (P[i + 7] - P[i + 1]) * v, mod: q.p.mod, p: q.p }); } }
  return o.sort((a, b) => b.y - a.y);
}
// Верх другой вещи под точкой: стол, полка, подиум
function topOf(a, w, x, z, yMax) {
  const c = Math.cos(-w.rot * D), s = Math.sin(-w.rot * D), dx = (x - w.x) / w.k, dz = (z - w.z) / w.k, l = [dx * c + dz * s, -dx * s + dz * c]; if (Math.abs(l[0]) > a.size[0] / 2 || Math.abs(l[1]) > a.size[2] / 2) return null; let y = null; const up = v => { const q = w.y + v * w.k; if (q <= yMax && (y == null || q > y)) y = q; };
  if (a.kind === 'items') { const o = offset(a); for (const { it, b } of itemsOf(a).L) { const c2 = Math.cos(-it.rot * D), s2 = Math.sin(-it.rot * D), ex = l[0] - o[0] - it.x, ez = l[1] - o[2] - it.z, e = [ex * c2 + ez * s2, -ex * s2 + ez * c2]; for (const p of b.parts) if (p.kind !== 'fast' && p.box[0][0] <= e[0] && p.box[1][0] >= e[0] && p.box[0][2] <= e[1] && p.box[1][2] >= e[1]) up(p.box[1][1] + it.y + o[1]); } } else if (a.kind === 'mesh') up(a.size[1]); return y;
}
// Место вещи на участке, мм. mod пропал из проекта: берём последнее известное место
export function where(q, B) { const k = kOf(q.k), m = modOf(B, q.mod); if (m) { const [x, z] = toW(m, [q.x, q.z]); return { x, y: (m.y || 0) + (q.y || 0), z, rot: deg((m.rot || 0) + (q.rot || 0)), k }; } const [x, z, r] = q.mod && q.w ? q.w : [q.x, q.z, q.rot]; return { x, y: ground(B, x, z) + (q.mod ? 0 : q.y || 0), z, rot: deg(r || 0), k }; }
// Записать место: abs в координатах участка, mod на чём стоит
function write(q, B, abs, id) { const m = modOf(B, id); q.w = [r1(abs.x), r1(abs.z), r1(deg(abs.rot))]; if (m) { const [x, z] = toL(m, [abs.x, abs.z]); Object.assign(q, { mod: id, x: r1(x), z: r1(z), y: r1(abs.y - (m.y || 0)), rot: r1(deg(abs.rot - (m.rot || 0))) }); } else Object.assign(q, { mod: null, x: r1(abs.x), z: r1(abs.z), y: r1(abs.y - ground(B, abs.x, abs.z)), rot: r1(deg(abs.rot)) }); return q; }
// Опустить на ближайшую поверхность не выше yMax: пол, терраса, крыша, стол, земля
export function support(P, B, x, z, yMax, skip) {
  const g = ground(B, x, z); let best = { y: g, mod: null }; const c = B ? column(B, x, z).find(s => s.y <= yMax) : null; if (c && c.y > g - 30) best = { y: c.y, mod: B.mods[c.mod]?.at?.id || null };
  for (const q of P.things?.list || []) { if (q.id === skip || q.off) continue; const a = P.things.assets[q.a]; if (!a) continue; const w = where(q, B), y = topOf(a, w, x, z, yMax); if (y != null && y > best.y) best = { y, mod: q.mod, on: q.id }; } return best;
}
// o: {x, z, rot, y, k} в координатах участка; y задаёт, с какой высоты опускать
export function place(P, B, q, o = {}) { const w = where(q, B), n = { x: num(o.x, w.x), y: num(o.y, w.y), z: num(o.z, w.z), rot: num(o.rot, w.rot) }; if (o.k != null) q.k = kOf(o.k); if (q.pin) { const c = support(P, B, n.x, n.z, n.y + 1, q.id); return write(q, B, n, q.mod && modOf(B, q.mod) ? q.mod : c.mod); } const s = support(P, B, n.x, n.z, n.y + (o.step ?? 350), q.id); return write(q, B, { ...n, y: s.y }, s.mod); }
// Дом изменился: всё, что стояло, снова встаёт на свои поверхности. Снизу вверх, чтобы ваза шла за столом
export function settle(P, B) {
  if (!count(P)) return 0; let n = 0; const T = P.things, ids = B.mods.map(m => m?.at?.id).filter(Boolean), other = !!T.hosts?.length && !T.hosts.some(h => ids.includes(h)), lost = T.list.filter(q => T.assets[q.a] && q.mod && !modOf(B, q.mod)); T.hosts = ids;
  if (lost.length || other) n += rehome(P, B, lost, other ? T.list.filter(q => T.assets[q.a] && !q.mod && !q.pin) : []);
  const L = T.list.filter(q => T.assets[q.a]).map(q => [q, where(q, B).y]).sort((a, b) => a[1] - b[1]); for (const [q] of L) { const was = JSON.stringify(q), y = where(q, B).y; if (!q.pin) { const w = where(q, B); place(P, B, q, { step: y - support(P, B, w.x, w.z, y + 150, q.id).y > 400 ? 350 : 150 }); } else place(P, B, q); if (JSON.stringify(q) !== was) n++; } return n;
}
// Дом заменили или модуль убрали. Вещь остаётся на месте, если там свободно; иначе переезжает: из дома в дом, с участка на участок. Лампа едет вместе со столом
function rehome(P, B, lost, land) {
  const T = P.things, size = q => T.assets[q.a].size, old = new Map(lost.map(q => { const [x, z, rot] = q.w || [q.x, q.z, q.rot]; return [q, { x, z, rot, y: q.y, k: kOf(q.k) }]; })), host = new Map(); lost.sort((a, b) => a.y - b.y);
  for (const q of lost) { const o = old.get(q), p = lost.find(r => { if (r === q || r.mod !== q.mod || r.y >= q.y) return false; const t = topOf(T.assets[r.a], old.get(r), o.x, o.z, o.y + 2); return t != null && Math.abs(t - o.y) < 3; }); if (p) host.set(q, p); }
  const todo = [...lost, ...land], off = new Map(todo.map(q => [q, q.off])); for (const q of todo) q.off = 1; // ещё не расставленные не мешают
  for (const q of todo) {
    const inn = old.has(q), o = old.get(q) || where(q, B), p = host.get(q); delete q.off;
    if (p) { const a = old.get(p), b = where(p, B), t = (b.rot - a.rot) * D, dx = o.x - a.x, dz = o.z - a.z, x = b.x + dx * Math.cos(t) + dz * Math.sin(t), z = b.z - dx * Math.sin(t) + dz * Math.cos(t); q.mod = null; write(q, B, { x, y: b.y + o.y - a.y, z, rot: o.rot + b.rot - a.rot }, p.mod); }
    else { const g = ground(B, o.x, o.z), f = inn ? roomLevel(B, o.x, o.z) : null, w = { x: o.x, z: o.z, rot: deg(o.rot || 0), k: kOf(q.k), y: f ?? o.y }; if (inn && f == null) w.y = g; let to = w; if (f == null && column(B, o.x, o.z).some(c => c.y > g + 60) || blocked(B, w, size(q), 20) || meets(P, B, q.id, w, size(q))) { const r = inn ? roomSpot(P, B, size(q)) : null, s = r || spot(P, B, size(q)); to = r || { x: s[0], z: s[1], y: ground(B, s[0], s[1]), rot: w.rot }; }
      delete q.pin; q.mod = null; place(P, B, q, { x: to.x, y: to.y, z: to.z, rot: to.rot, step: 60 }); }
    if (off.get(q)) q.off = 1;
  } return todo.length;
}
// Этажи под вещью: поверхности с просветом над ними не меньше 1,5 м, снизу вверх
export function levels(B, x, z) { const g = ground(B, x, z), c = column(B, x, z).filter(s => !s.p.inside).map(s => s.y).filter(y => y > g - 30).sort((a, b) => a - b), o = [g], all = [...c, Infinity]; for (let i = 0; i < c.length; i++) if (all[i + 1] - c[i] > 1500) { if (c[i] - o.at(-1) < 400) { if (o.length > 1 || c[i] - g < 1200) o[o.length - 1] = c[i]; } else o.push(c[i]); } return o; }

// Пол помещения в точке: настоящий пол дома, над которым есть потолок или крыша. Подполье не считается
const roomLevel = (B, x, z) => { const c = column(B, x, z); return levels(B, x, z).find(v => c.some(s => Math.abs(s.y - v) < 2) && c.some(s => s.y > v + 1500)); };

// ---------- правки ----------
export function add(P, asset, o = {}, B) {
  const T = things(P); if (T.list.length >= MAX) throw Error(`В одном проекте не больше ${MAX} вещей`); const a = put(T, asset), q = { id: uid('t', Object.fromEntries(T.list.map(t => [t.id, 1]))), a, x: num(o.x, 0), y: num(o.y, 0), z: num(o.z, 0), rot: num(o.rot, 0), mod: o.mod || null, k: kOf(o.k) }; if (o.pin) q.pin = 1; T.list.push(q); return B ? place(P, B, q, { y: o.y ?? 1e9, step: 0, ...o }) : q;
}
export const get = (P, id) => P.things?.list?.find(q => q.id === id) || null, assetAt = (P, id) => P.things?.assets?.[get(P, id)?.a] || null;
export function move(P, id, o, B) { const q = get(P, id); return q && place(P, B, q, o); }
export function remove(P, id) { const T = things(P), n = T.list.length; T.list = T.list.filter(q => q.id !== id); gc(T); return T.list.length < n; }
export function copy(P, id, B) { const q = get(P, id); if (!q) return null; const T = things(P); if (T.list.length >= MAX) throw Error(`В одном проекте не больше ${MAX} вещей`); const n = { ...q, id: uid('t', Object.fromEntries(T.list.map(t => [t.id, 1]))) }; T.list.push(n); const w = where(q, B), a = T.assets[q.a], d = a.size[0] * w.k + 200; return place(P, B, n, { x: w.x + Math.cos(w.rot * D) * d, z: w.z - Math.sin(w.rot * D) * d }); }
export function swap(P, id, asset) { const T = things(P), q = get(P, id); if (!q) return null; q.a = put(T, asset); gc(T); return q; }
// Свободное место рядом с домом: ищем от фасада по кругу, чтобы не задеть дома и другие вещи
export function spot(P, B, size, near) {
  const b = B.stats.box, cx = (b[0] + b[3]) / 2, r = Math.hypot(size[0], size[2]) / 2 + 400, W = all(P, B), c0 = near || [b[3] + r, b[5] - size[2] / 2], free = (x, z) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const X = x + i * r * .8, Z = z + j * r * .8; if (column(B, X, Z).some(s => s.y > ground(B, X, Z) + 60)) return false; } return !W.some(w => Math.hypot(w.x - x, w.z - z) < r + Math.hypot(w.asset.size[0], w.asset.size[2]) / 2 * w.k); };
  for (let n = 0; n < 220; n++) { const a = n * 2.4, d = 420 * Math.sqrt(n), x = c0[0] + Math.cos(a) * d, z = c0[1] + Math.sin(a) * d; if (free(x, z)) return [Math.round(x / 50) * 50, Math.round(z / 50) * 50]; } return [cx, b[5] + r + 2000];
}
export function all(P, B) { const o = []; for (const q of P.things?.list || []) { const asset = P.things.assets?.[q.a]; if (!asset || q.off) continue; const w = where(q, B), c = Math.abs(Math.cos(w.rot * D)), s = Math.abs(Math.sin(w.rot * D)), [X, Y, Z] = asset.size.map(v => v * w.k), hx = (X * c + Z * s) / 2, hz = (X * s + Z * c) / 2; o.push({ place: q, asset, ...w, box: [[w.x - hx, w.y, w.z - hz], [w.x + hx, w.y + Y, w.z + hz]] }); } return o; }
// Вещь изменили в своём режиме: берём новую версию. lookup(id) → {data, at} | null
export function refresh(P, lookup) { let n = 0; for (const [k, a] of Object.entries(P.things?.assets || {})) { if (!a.src || a.src.startsWith('tpl:') || a.frozen) continue; const r = lookup(a.src); if (!r || !(r.at > a.at)) continue; try { const b = toAsset(a.kind, r.data, { src: a.src, at: r.at }); if (keyOf(b) !== keyOf(a) || b.name !== a.name) n++; P.things.assets[k] = b; } catch (e) { console.warn('Вещь не обновилась:', e.message); } } return n; }
// Задевает ли вещь детали дома: стены, столбы, встроенную мебель. Сравниваются габариты, у повёрнутых стен с запасом
export function blocked(B, w, size, gap = 0) {
  const c = Math.abs(Math.cos(w.rot * D)), s = Math.abs(Math.sin(w.rot * D)), k = w.k || 1, hx = (size[0] * c + size[2] * s) * k / 2 + gap, hz = (size[0] * s + size[2] * c) * k / 2 + gap, lo = w.y + 60, hi = w.y + Math.max(80, size[1] * k - 20), G = grid(B), seen = new Set(), a = [w.x - hx, w.x + hx, w.z - hz, w.z + hz];
  for (let i = Math.floor(a[0] / 1000); i <= Math.floor(a[1] / 1000); i++) for (let j = Math.floor(a[2] / 1000); j <= Math.floor(a[3] / 1000); j++) for (const q of G.get(i * 1e5 + j) || []) { if (seen.has(q)) continue; seen.add(q); const b = q.b; if (b[3] > a[0] + 5 && b[0] < a[1] - 5 && b[5] > a[2] + 5 && b[2] < a[3] - 5 && b[4] > lo && b[1] < hi && !['cover', 'roof', 'rafter'].includes(q.p.layer)) return q.p; } return null;
}
const meets = (P, B, id, w, size) => all(P, B).some(o => { if (o.place.id === id) return false; const c = Math.abs(Math.cos(w.rot * D)), s = Math.abs(Math.sin(w.rot * D)), hx = (size[0] * c + size[2] * s) * w.k / 2, hz = (size[0] * s + size[2] * c) * w.k / 2; return o.box[0][0] < w.x + hx && o.box[1][0] > w.x - hx && o.box[0][2] < w.z + hz && o.box[1][2] > w.z - hz && o.box[0][1] < w.y + size[1] * w.k - 5 && o.box[1][1] > w.y + 5; });
// Свободное место на полу дома: от центра дома по спирали. null, если не помещается
export function roomSpot(P, B, size, id) {
  const hosts = B.mods.filter(m => m && ['house', 'ngon', 'plan', 'dome', 'zome', 'crystal', 'barrel', 'yurt', 'tipi'].includes(m.fam) && m.at).sort((a, b) => (b.at.id === id) - (a.at.id === id)); for (const m of hosts) { const R = Math.max(m.p.W || 0, m.p.L || 0, (m.p.R || 0) * 2, 4000) / 2; for (let n = 0; n < 400; n++) { const a = n * 2.4, d = 300 * Math.sqrt(n); if (d > R) break; const x = Math.round((m.at.x + Math.cos(a) * d) / 50) * 50, z = Math.round((m.at.z + Math.sin(a) * d) / 50) * 50, y = roomLevel(B, x, z); if (y == null) continue; for (const rot of [0, 90]) { const w = { x, y, z, rot, k: 1 }; if (!blocked(B, w, size, 60) && !meets(P, B, null, w, size)) return w; } } } return null;
}
export const clash = (P, B, id) => { const q = get(P, id), a = assetAt(P, id); if (!q || !a) return null; const w = where(q, B), p = blocked(B, w, a.size); return p ? { house: p } : meets(P, B, id, w, a.size) ? { thing: 1 } : null; };
