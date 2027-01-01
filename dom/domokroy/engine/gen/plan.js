// Сборщик района: кладёт здания, вещи, дороги и зелень так, чтобы ничего не пересекалось, не стояло в воде и на обрыве. Без three.js.
import { Land } from '../world/land.js';
import { modsOf, fromSrc, sizeOfSrc, nameOfSrc, ROADS } from '../world/objects.js';
import { X } from '../world/ext.js';
import { ITEMS } from '../yard/catalog.js';
import { Occ, rnd, r2, PI, hyp, cl } from './site.js';
import './reg.js';
import * as MB from './builds.js';
import * as MI from './made.js';
const SZ = new Map(); // размер вещи игрока: ключ → [w,h,l]
export const setPlayer = (key, size) => SZ.set(key, size);
export const sizeS = s => !s ? null : s.startsWith('tpl:genb:') ? MB.sizeOf(s.slice(9)) : s.startsWith('tpl:gen:') ? MI.sizeOf(s.slice(8)) : SZ.get(s) || sizeOfSrc(s);
const TREES = { batumi: ['palm', 'date', 'magnolia', 'citrus'], kakheti: ['cypress', 'olive', 'apple', 'linden'], borjomi: ['fir', 'birch', 'maple', 'pine'], kazbegi: ['pine', 'birch', 'fir', 'fir'], gudauri: ['fir', 'bluefir', 'pine', 'fir'], lake: ['birch', 'willow', 'pine', 'maple'], island: ['coco', 'date', 'banana', 'palm'], gareji: ['olive', 'cypress', 'upine', 'olive'], canyon: ['olive', 'yucca', 'upine', 'agave'], dunes: ['date', 'washi', 'agave', 'date'], autumn: ['maple', 'birch', 'oak', 'maple'], plain: ['oak', 'linden', 'apple', 'sakura'] };
export const HOMES = { batumi: ['panor', 'batv', 'seab', 'balk', 'ajara', 'barn', 'gscand', 'butter'], kakheti: ['winery', 'balk', 'hempo', 'barn', 'strawh', 'gstone', 'long', 'tbil'], borjomi: ['borj', 'chalet', 'barn', 'ogiveh', 'aframe', 'trapz', 'izba', 'gizba'], kazbegi: ['kazbar', 'chalet', 'aframe', 'gudaf', 'ridge', 'barn', 'dome'], gudauri: ['snezh', 'gudaf', 'chalet', 'aframe', 'barn', 'izba', 'gchal'], lake: ['lakeh', 'pentah', 'barn', 'aframe', 'balk', 'timber', 'gscand'], island: ['panor', 'seab', 'batv', 'safari', 'yurt', 'zome', 'butter'], gareji: ['gareh', 'strawh', 'tbil', 'hempo', 'dome', 'printh', 'barn'], canyon: ['gareh', 'printh', 'tbil', 'dome', 'butter', 'segh', 'strawh'], dunes: ['gareh', 'dome', 'printh', 'safari', 'yurt', 'butter', 'segh'], autumn: ['barn', 'aframe', 'chalet', 'ogiveh', 'manst', 'izba', 'gplan'], plain: ['barn', 'long', 'balk', 'segh', 'butter', 'manst', 'tbil', 'gtwo'] };
const G = { b: 'tpl:build:', h: 'tpl:house:', s: 'tpl:genb:', i: 'tpl:gen:', c: 'tpl:cars:', t: 'tpl:items:' };
// 'b:coffee' → полный адрес
export const full = s => s && s[1] === ':' && G[s[0]] ? G[s[0]] + s.slice(2) : s;
export class Plan {
  constructor(S, { seed = 1, budget = 800, player = [], pal = null } = {}) {
    this.S = S; this.q = rnd(seed * 7919 + 13); this.o = []; this.budget = budget; this.occ = new Occ(); for (const [k, l] of S.occ.g) this.occ.g.set(k, l.slice()); this.terr = []; this.tag = 0; this.used = new Map(); this.miss = 0;
    this.T = (TREES[S.place] || TREES.plain).map(t => ITEMS[t] ? t : 'oak'); this.C = pal ?? Math.floor(this.q() * 5); this.player = player; this.new = !!ROADS.avenue; this.net = { nodes: [], chains: [] };
  }
  put(o, pr) { o._ = pr; o._s = this.tag; this.o.push(o); return o; }
  on(x, z) { return this.terr.some(t => hyp(t.x - x, t.z - z) < t.R * .72); }
  ground(x, z) { let h = this.S.h(x, z); for (const t of this.terr) if (hyp(t.x - x, t.z - z) < t.R * .72) h = t.y; return h; }
  dry(x, z, m = .55) { const w = this.S.water; return w == null || this.ground(x, z) > w + m; }
  // Можно ли занять прямоугольник: граница круга, вода, уклон, соседи
  free(x, z, w, l, r, { gap = .6, rise = 2.2, skip = -1, wet = .55 } = {}) {
    const S = this.S; if (!S.can(x, z, 0)) return false; const c = Math.cos(r), s = Math.sin(r); let lo = 1e9, hi = -1e9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const u = i * w / 2, v = j * l / 2, a = x + u * c + v * s, b = z - u * s + v * c; if (!S.can(a, b, 0) || !this.dry(a, b, wet)) return false; const h = this.ground(a, b); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    return hi - lo <= rise && !this.occ.hit(x, z, w + gap * 2, l + gap * 2, r, skip);
  }
  // Здание или вещь по адресу. Возвращает запись или null
  src(s, x, z, r = 0, { gap = .8, rise, skip = -1, pr = 1, force = 0, e = {}, tag = 0, wet } = {}) {
    s = full(s); const own = this.player.some(p => p.key === s), sz = sizeS(s), big = /^tpl:(house|build|genb)/.test(s) || own && this.player.find(p => p.key === s)?.kind === 'house'; if (!sz) return null; if (!force && !this.free(x, z, sz[0], sz[2], r, { gap, rise: rise ?? (big ? 2.6 : 1.2), skip, wet })) { this.miss++; return null; }
    this.occ.add(x, z, sz[0], sz[2], r, tag); this.used.set(s, (this.used.get(s) || 0) + 1); const p = { p: [r2(x), 0, r2(z)], r: r2(r), ...e }; if (own) { const w = this.player.find(q => q.key === s); return this.put({ k: w.kind === 'house' ? 'house' : w.kind === 'cars' ? 'car' : 'item', a: s, n: w.name, size: sz, by0: w.author, ...p }, pr); } if (!big && !s.startsWith('tpl:cars')) { const c = Math.cos(r), n = Math.sin(r), [hw, hl] = [sz[0] / 2, sz[2] / 2], H = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]].map(([u, v]) => this.ground(x + u * c + v * n, z - u * n + v * c)); if ((Math.max(...H) - Math.min(...H)) / Math.hypot(sz[0], sz[2]) > .1) p.fix = 1; } /* на склоне вещь закреплена, иначе опрокинется */ return this.put(fromSrc(s, p), pr);
  }
  prop(t, x, z, { r = 0, s = 1, pr = 3, w = .8, skip = -1, force = 0, e = {} } = {}) { if (!ITEMS[t]) return null; if (!this.S.can(x, z, 0) || !this.dry(x, z, .3) || !force && this.occ.hit(x, z, w, w, 0, skip)) return null; this.occ.add(x, z, w, w, 0); if (Math.hypot(this.ground(x + .5, z) - this.ground(x - .5, z), this.ground(x, z + .5) - this.ground(x, z - .5)) > .04) e = { ...e, fix: 1 }; return this.put({ k: 'prop', t, p: [r2(x), 0, r2(z)], r: r2(r), ...(s !== 1 ? { s: r2(s) } : {}), ...e }, pr); }
  tree(x, z, { i = Math.floor(this.q() * 4), s = this.q.in(.75, 1.15), pr = 4, skip = -1, w = 1.6 } = {}) { return this.prop(this.T[i % 4], x, z, { s, r: this.q.in(0, 6), pr, skip, w }); }
  area(t, x, z, w, l, { r = 0, sh = 'rect', pr = 1, e = {} } = {}) { return this.put({ k: 'area', t, p: [r2(x), 0, r2(z)], w: r2(w), l: r2(l), sh, r: r2(r), ...e }, pr); }
  line(t, pts, w, { pr = 1, e = {}, occ = 1 } = {}) { pts = pts.map(p => [r2(p[0]), r2(p[1])]); if (pts.length < 2) return null; if (occ) { const tw = w + 2 * (ROADS[t]?.walk || 0); for (let i = 1; i < pts.length; i++) this.occ.seg(pts[i - 1], pts[i], tw, ROADS[t] ? 'road' : 'line'); } const L = []; for (let i = 0; i < pts.length - 1; i += 100) L.push(this.put({ k: 'line', t, pts: pts.slice(i, i + 101), w, p: [pts[i][0], 0, pts[i][1]], r: 0, ...e }, pr)); return L; }
  // Местные оси: u вправо, v вперёд (к дороге, к морю)
  frame(x, z, r, skip) {
    const c = Math.cos(r), s = Math.sin(r), P = this, at = (u, v) => [x + u * c + v * s, z - u * s + v * c]; return { x, z, r, at, P, q: P.q, S: P.S, skip, src: (k, u, v, a = 0, o = {}) => P.src(k, ...at(u, v), r + a, { skip, ...o }), prop: (t, u, v, a = 0, o = {}) => P.prop(t, ...at(u, v), { r: r + a, skip, ...o }), tree: (u, v, o = {}) => P.tree(...at(u, v), { skip, ...o }), area: (t, u, v, w, l, o = {}) => P.S.can(...at(u, v), 0) ? P.area(t, ...at(u, v), w, l, { ...o, r: r + (o.r || 0) }) : null, line: (t, L, w, o = {}) => { const g = L.map(p => at(...p)).filter(p => P.S.can(p[0], p[1], 0) && P.dry(p[0], p[1], .1)); return g.length > 1 ? P.line(t, g, w, { occ: 0, ...o }) : null; },
      // ряд зданий слева направо, лица на v
      row(list, u0, u1, v, a = 0, gap = 2.5) { let u = u0, n = 0; for (const k of list) { const z = sizeS(full(k)); if (!z || u + z[0] > u1) continue; if (this.src(k, u + z[0] / 2, v - z[2] / 2, a)) n++; u += z[0] + gap; } return [n, u - gap]; } };
  }
  // Место под площадку w×l: если склон, подсыпаем террасу
  reserve(x, z, w, l, r, { gap = 1, rise = 2.4, lift = 9 } = {}) {
    const S = this.S, c = Math.cos(r), s = Math.sin(r); let lo = 1e9, hi = -1e9, out = 0, n = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const u = i * w / 4, v = j * l / 4, a = x + u * c + v * s, b = z - u * s + v * c; n++; if (!S.can(a, b, 0)) { out++; continue; } if (!this.dry(a, b, .6)) return null; const h = this.ground(a, b); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    if (out > n * .34 || hi - lo > lift || this.occ.hit(x, z, w + gap * 2, l + gap * 2, r)) return null; const d = hyp(w, l) / 2; if (hi - lo > rise) { const R = Math.min(88, d * 1.4); if (!S.can(x, z, Math.min(R * .7, S.R * .6))) return null; const y = r2((lo + hi) / 2); if (S.water != null && y < S.water + 1) return null; this.terr.push({ x, z, R, y }); const o = this.put({ k: 'land', p: [r2(x), y, r2(z)], r: 0, R: r2(R), lv: 1, hard: .68 }, 0); void o; }
    const tag = ++this.tag; this.occ.add(x, z, w, l, r, tag); return this.frame(x, z, r, tag);
  }
  // Случайное здание из списка, которое давно не ставили
  pick(list, max = 9) { let b = null, m = 1e9; for (const s of list) { const n = (this.used.get(full(s)) || 0) + this.q() * .9; if (n < m) { m = n; b = s; } } return m < max ? b : null; }
  // Высоты и порядок: сначала земля, потом дороги, площадки, здания, вещи. Лишнее сверх запаса отбрасывается с краёв
  done() {
    const S = this.S; let L = this.o; const keep = L.filter(o => o._ <= 1), rest = L.filter(o => o._ > 1), d = o => o.p ? hyp(o.p[0] - S.x, o.p[2] - S.z) : 0; if (L.length > this.budget) { rest.sort((a, b) => a._ - b._ || d(a) - d(b)); L = [...keep, ...rest.slice(0, Math.max(0, this.budget - keep.length))]; }
    const ord = o => o.k === 'land' ? 0 : o.k === 'line' && ROADS[o.t] ? 1 : o.k === 'area' || o.k === 'lot' ? 2 : o.k === 'line' ? 3 : o.k === 'house' ? 4 : 5; L = L.map(o => [ord(o), ord(o) < 2 ? 0 : d(o), o]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(q => q[2]);
    const all = new Map(S.list.map(o => [o.id, o])), g = new Land({ place: S.place, seed: S.land.seed }); let n = 0; const set = f => { for (const o of L) if (f(o) && !o.id) { o.id = 'q' + ++n; all.set(o.id, o); } g.set(modsOf(all, g).filter(m => m.f)); };
    set(o => o.k === 'land' || o.k === 'line' && !!ROADS[o.t]); for (const o of L) if (o.p && o.k !== 'land' && !o.pin) { const r = o.r || 0, f = o.k === 'house' ? o.size[2] / 2 + 2 : 0, c = g.raw(o.p[0], o.p[2]); o.p[1] = r2(f ? cl(g.raw(o.p[0] + Math.sin(r) * f, o.p[2] + Math.cos(r) * f), c - .9, c + 1.2) : c); }
    set(o => o.k === 'house' || o.k === 'area' || o.k === 'lot'); for (const o of L) if (o.p && !o.pin && ['prop', 'item', 'car', 'mesh', 'gate'].includes(o.k)) o.p[1] = r2(g.raw(o.p[0], o.p[2])); for (const o of L) { delete o.id; delete o._; delete o._s; if (!o.by0) delete o.by0; } return L;
  }
}
export { nameOfSrc, X };
