// Плавные стены раскопа. Клетки остаются клетками, меняется только форма стен: мягкая клетка скругляет углы рядом с собой. Без three.js.
// Мягкость хранится в том же куске мира v:i,j,k полем 's<номер клетки>': 1. Пещеры мягкие сами по себе. Рисунок, пол, столкновения и луч берут одну форму.
import { idOf, fieldOf } from '../world/vox.js';
import { noise } from '../world/places.js';
const fl = Math.floor, AIRC = 'aiC0', B3 = [0, 1, 2, 3, 4, 5, 6, 7].map(i => [i & 1, i >> 1 & 1, i >> 2 & 1]), KEY = (x, y, z) => ((x + 4096) * 8192 + y + 4096) * 8192 + z + 4096;
const EDGE = []; for (let a = 0; a < 8; a++) for (const d of [1, 2, 4]) if (!(a & d)) EDGE.push([a, a | d]);
// Запас пустоты клетки: 0 сплошная земля, 1 пусто, поверхность там, где половина. В мире лежит числом 1…9 у своей стороны половины
const pack = v => Math.max(1, Math.min(9, Math.round(Math.abs(v - .5) * 18))) , unpack = (k, dug) => dug ? .5 + k / 18 : .5 - k / 18;
export class Soft {
  constructor(E) { this.E = E; this.V = E.vox; this.land = E.land; this.T = new Map(); this.C = new Map(); this.L = new Map(); this.k = ''; }
  fresh() { const k = this.V.dv + ':' + this.V.v + ':' + this.E.vv + ':' + this.land.vh; if (k !== this.k) { this.k = k; this.C.clear(); this.T.clear(); this.L.clear(); } }
  // Верхняя клетка, куда ещё заходит земля: на склоне смотрим и углы
  top(i, k) { const q = i * 1e5 + k; let v = this.T.get(q); if (v === undefined) { const L = this.land, h = Math.max(L.h(i + .5, k + .5), L.h(i, k), L.h(i + 1, k), L.h(i, k + 1), L.h(i + 1, k + 1)); this.T.set(q, v = fl(h - .002)); } return v; }
  // Сама по себе пустая клетка пещеры, её никто не трогал
  wild(x, y, z) { const id = idOf(x, y, z), f = fieldOf(x, y, z), W = this.V.B.get(id); return !!W && W[f] === AIRC && !this.V.P.get(id)?.[f] && this.V.dug(x, y, z); }
  // Запас пустоты; -1: вынуто ровным кубиком. Над землёй запас продолжается вверх, поэтому край ямы сходит на нет, а не обрывается
  val(x, y, z) {
    const t = this.top(x, z); if (y > t + 1) return 0; if (y > t) { const v = this.val(x, t, z); return v <= .06 ? Math.max(v, -1) : Math.min(1, v + .5); } const q = KEY(x, y, z); let v = this.L.get(q); if (v !== undefined) return v; const d = this.V.dug(x, y, z), id = idOf(x, y, z), P = this.V.P.get(id), f = fieldOf(x, y, z), k = P?.['s' + f];
    if (k >= 1 && k <= 9) v = unpack(k, d); else if (d && !this.wild(x, y, z)) v = -1; else { let n = 0, w = d ? 1 : 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const Y = Math.min(y + b, this.top(x + a, z + c)); if (this.V.dug(x + a, Y, z + c)) { n++; if (!w && this.wild(x + a, Y, z + c)) w = 1; } } v = !w ? 0 : .5 + (n / 27 - .5) * 1.3; v = d ? Math.max(.58, Math.min(1, v)) : Math.max(0, Math.min(.42, v)); }
    if (this.L.size > 90000) this.L.clear(); this.L.set(q, v); return v;
  }
  // Узел сетки: восемь клеток вокруг. u: все по одну сторону; h: рядом ровная клетка, блок или подвал; m: маска вынутых; v: запасы
  node(x, y, z) {
    const q = KEY(x, y, z); let n = this.C.get(q); if (n !== undefined) return n; let m = 0, hard = 0; const V = [0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 8; i++) { const b = B3[i], X = x - 1 + b[0], Z = z - 1 + b[2], Y = y - 1 + b[1], v = V[i] = this.val(X, Y, Z); if (v < 0 || v > .5) m |= 1 << i; if (v < 0 || this.V.get(X, Y, Z)) hard = 1; else if (v <= .5 && this.E.V.size && this.E.inVoid(X + .5, Y + .5, Z + .5)) hard = 1; }
    n = { m, h: hard, u: m === 0 || m === 255 ? 1 : 0, v: V }; if (this.C.size > 60000) this.C.clear(); this.C.set(q, n); return n;
  }
  // Доля пустоты в точке: больше половины, значит выкопано
  f(x, y, z) {
    const a = Math.round(x), b = Math.round(y), c = Math.round(z), n = this.node(a, b, c); if (n.u && (n.h || !n.m)) return n.m ? 1 : 0; if (n.h) { const i = (x >= a ? 1 : 0) | (y >= b ? 2 : 0) | (z >= c ? 4 : 0); return n.m >> i & 1; }
    const u = x - a + .5, v = y - b + .5, w = z - c + .5; let s = 0; for (let i = 0; i < 8; i++) s += n.v[i] * (i & 1 ? u : 1 - u) * (i & 2 ? v : 1 - v) * (i & 4 ? w : 1 - w); return s;
  }
  // Вершина стены: где прошла поверхность, нормаль в землю, s: насколько её можно шевелить
  vert(x, y, z) {
    const n = this.node(x, y, z); if (n.p) return n; n.p = [x, y, z]; n.n = [0, 0, 0]; n.s = 0; if (n.h || n.u) return n; for (let i = 0; i < 8; i++) for (let t = 0; t < 3; t++) n.n[t] -= (n.v[i] - .5) * (B3[i][t] - .5); const l = Math.hypot(...n.n); if (l > .001) n.n = n.n.map(v => v / l);
    let c = 0; const p = [0, 0, 0]; for (const [a, b] of EDGE) if ((n.m >> a & 1) !== (n.m >> b & 1)) { c++; const k = (.5 - n.v[a]) / (n.v[b] - n.v[a]); for (let t = 0; t < 3; t++) p[t] += B3[a][t] + (B3[b][t] - B3[a][t]) * k - .5; } n.p = [x + p[0] / c, y + p[1] / c, z + p[2] / c]; n.s = 1; return n;
  }
  // Что изменит форма sd(x, y, z): сколько метров до её края, внутри больше нуля. { air: клетки вынуть, soft: [[x, y, z, запас]] }
  carve(box, sd) {
    this.fresh(); const air = [], soft = []; for (let x = fl(box[0]) - 1; x <= fl(box[3]) + 1; x++) for (let z = fl(box[2]) - 1; z <= fl(box[5]) + 1; z++) { const t = this.top(x, z), h = this.land.h(x + .5, z + .5); for (let y = fl(box[1]) - 1; y <= Math.min(t, fl(box[4]) + 1); y++) { const v = Math.max(0, Math.min(1, .5 + sd(x + .5, Math.min(y + .5, h - .05), z + .5) / 2)); if (v < .06) continue; const w = this.val(x, y, z); if (w < 0 || this.V.get(x, y, z) || this.E.V.size && this.E.inVoid(x + .5, y + .5, z + .5) || v <= w + .03) continue; if (v > .5 && !this.V.dug(x, y, z)) air.push([x, y, z]); soft.push([x, y, z, v]); } } return { air, soft, fill: [] };
  }
  // Сгладить шар: каждая клетка становится средней из соседей, ровные кубики становятся мягкими
  blur(p, R) {
    this.fresh(); const r = Math.ceil(R), c = p.map(fl), air = [], soft = [], fill = [], at = (x, y, z) => { const v = this.val(x, y, z); return v < 0 ? 1 : v; }; for (let x = c[0] - r; x <= c[0] + r; x++) for (let z = c[2] - r; z <= c[2] + r; z++) for (let y = c[1] - r; y <= Math.min(c[1] + r, this.top(x, z)); y++) {
      if (Math.hypot(x + .5 - p[0], y + .5 - p[1], z + .5 - p[2]) > R || this.V.get(x, y, z) || this.E.V.size && this.E.inVoid(x + .5, y + .5, z + .5)) continue; const w = this.val(x, y, z), o = at(x, y, z); let s = 0, k = 0, lo = 1, hi = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let d = -1; d < 2; d++) { const g = 1 / (1 + Math.abs(a) + Math.abs(b) + Math.abs(d)), v = at(x + a, y + b, z + d); s += v * g; k += g; lo = Math.min(lo, v); hi = Math.max(hi, v); }
      if (hi - lo < .05 && w >= 0) continue; const v = s / k, d = this.V.dug(x, y, z); if (Math.abs(v - o) < .03 && w >= 0) continue; if (v > .5 && !d) air.push([x, y, z]); else if (v <= .5 && d) fill.push([x, y, z]); soft.push([x, y, z, v]); } return { air, soft, fill };
  }
  // Край без пола рядом: стена доходит до самой травы
  rim(n) { for (const i of [0, 1, 4, 5]) if (!(n.m >> i & 1) && n.m >> (i | 2) & 1) return false; return true; }
  // Верх срезан меньше чем на полклетки: пол там есть, а вынутой клетки нет
  shave(x, z) { const t = this.top(x, z); return this.V.get(x, t, z) ? 0 : this.V.dug(x, t, z) ? 1 : this.val(x, t, z) > .06 ? 2 : 0; }
  rough(x, y, z) { return noise(x * .83 + y * 1.21 + 3.7, z * .83 - y * 1.07) * .1 + noise(x * 2.3 - y * 1.9, z * 2.3 + y * 2.1 + 9) * .035; }
  // ---------- правила мира поверх этой формы ----------
  bind() {
    const E = this.E, S = this, V = this.V, L = this.land, was = {}, own = {}; for (const k of ['dug', 'floor', 'ray', 'sky']) { own[k] = Object.hasOwn(E, k); was[k] = E[k].bind(E); }
    E.dug = (x, y, z) => { if (!V.D.size) return false; S.fresh(); return y > L.h(x, z) ? V.dug(fl(x), fl(y), fl(z)) : S.f(x, y, z) > .5; };
    E.floor = (x, z, y, step = .5) => {
      if (!E.any || !E.near(x, z)) return was.floor(x, z, y, step); const g = L.h(x, z); if (!E.hole(x, z, g) && g <= y + step) return g; const a0 = Math.min(y + step, g - .002), air = h => E.dug(x, h, z); let a = a0; if (E.V.size && E.inVoid(x, Math.min(y + .1, g - .01), z) && !air(a)) return null; while (!air(a)) if ((a -= .1) < y - .15) return null;
      if (a < a0) { let lo = a, hi = a + .1; for (let i = 0; i < 6; i++) { const m = (lo + hi) / 2; if (air(m)) lo = m; else hi = m; } a = lo; } let b = a, n = 0; for (; n++ < 400;) { b = a - .2; if (!air(b)) break; a = b; } for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (air(m)) a = m; else b = m; } return Math.min(Math.round(a * 500) / 500, g);
    };
    // У попадания в мягкую стену та клетка, которую видно, и главная ось стены
    E.ray = (...q) => { const h = was.ray(...q); if (!h?.under || !h.c) return h; const p = h.p, n = S.node(...p.map(Math.round)); if (n.h || n.u) return h; let g = [0, 1, 2].map(t => { const e = [0, 0, 0]; e[t] = .15; return S.f(p[0] + e[0], p[1] + e[1], p[2] + e[2]) - S.f(p[0] - e[0], p[1] - e[1], p[2] - e[2]); }); const l = Math.hypot(...g) || 1; g = g.map(v => v / l); const s = p.map((v, t) => v - g[t] * .35), c0 = p.map(Math.round); let c = null, d = 1e9; for (const b of B3) { const X = c0.map((v, t) => v - 1 + b[t]); if (V.dug(...X) || !E.under(...X)) continue; const r = Math.hypot(X[0] + .5 - s[0], X[1] + .5 - s[1], X[2] + .5 - s[2]); if (r < d) { d = r; c = X; } } const ax = [0, 1, 2].sort((a, b) => Math.abs(g[b]) - Math.abs(g[a]))[0], nn = [0, 0, 0]; nn[ax] = g[ax] < 0 ? -1 : 1; return { ...h, n: nn, sn: g, ...(c ? { c } : {}) }; };
    E.sky = (x, y, z) => { const i = fl(x), j = fl(y), k = fl(z); if (y >= L.h(x, z) || V.dug(i, j, k) || !E.dug(x, y, z)) return was.sky(x, y, z); let v = 0; for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]]) v = Math.max(v, E.cell(i + a, j + b, k + c) >> 4); return v / 15; };
    return () => { for (const k in was) if (own[k]) E[k] = was[k]; else delete E[k]; };
  }
}
// ---------- чем копают: формы удара, метры до края ----------
const soften = (a, b, r = .5) => { const h = Math.max(0, r - Math.abs(a - b)) / r; return Math.min(a, b) - h * h * r * .25; };
export const ball = (p, R) => ({ box: [p[0] - R, p[1] - R, p[2] - R, p[0] + R, p[1] + R, p[2] + R], sd: (x, y, z) => R - Math.hypot(x - p[0], y - p[1], z - p[2]) });
// Ход вперёд от точки p (пол) в сторону d: сводом, пол с уклоном sl (минус вниз)
export function way(p, d, { R = 1.4, sl = 0, len = 2.4, H = 2.5, back = .6 } = {}) { const l = Math.hypot(d[0], d[2]) || 1, u = d[0] / l, w = d[2] / l, c = 1 / Math.hypot(1, sl), q = len + back + R; return { box: [p[0] - q, p[1] - Math.abs(sl) * q - 1, p[2] - q, p[0] + q, p[1] + Math.abs(sl) * q + H + 1, p[2] + q], sd: (x, y, z) => { const a = (x - p[0]) * u + (z - p[2]) * w, b = Math.abs((x - p[0]) * w - (z - p[2]) * u), f = (y - p[1] - sl * Math.max(0, a)) * c, top = Math.hypot(Math.max(0, f - (H - R)), b); return Math.min(a + back, soften(len - a, soften(f, R - top, .7), .8)); } }; }
export { idOf, fieldOf, pack };
