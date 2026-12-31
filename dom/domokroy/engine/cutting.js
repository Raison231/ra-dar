// Раскрой: линейный (доска, брус, бревно), листовой (ОСП, фанера, ГКЛ), карта распила бревна.
import { bbox2, area2, ccw } from './geom.js';
import { MATS } from './catalog.js';
import { angs } from './build.js';

// Строганый размер → заготовка с припуском на сушку и строжку
export const rough = (mat, sec) => ['board', 'clad', 'larch'].includes(mat) ? sec.map(s => s <= 32 ? s + 5 : Math.ceil((s + 4) / 5) * 5) : sec.map(s => s);
const nomW = w => [40, 70, 95, 120, 145, 195, 245, 295].find(q => q >= w - .5) || w;

export function linear(parts, { kerf = 4, trim = 15, stock } = {}) {
  const G = new Map();
  for (const p of parts) {
    if (p.kind !== 'bar' && p.kind !== 'strip') continue; const M = MATS[p.mat];
    const s = p.round ? [p.sec[0]] : p.kind === 'strip' ? [p.sec[0], p.dir === 'v' || p.mat !== 'board' ? nomW(p.sec[1]) : 95] : [...p.sec].sort((a, b) => a - b).map((v, i) => i && p.mat === 'board' && !p.g.loops[0].some(q => 0) ? nomW(v) : v);
    const k = p.mat + '|' + s.join('×'); if (!G.has(k)) G.set(k, { key: k, mat: p.mat, sec: s, round: !!p.round, list: new Map(), n: 0, net: 0, stock: stock?.[p.mat] || M.stock || [6000] });
    const g = G.get(k), L = Math.max(5, Math.round(p.L)), id = p.mark + '|' + L; if (!g.list.has(id)) g.list.set(id, { L, mark: p.mark, n: 0, a: angs(p) }); g.list.get(id).n++; g.n++; g.net += L;
  }
  return [...G.values()].map(g => pack1(g, kerf, trim)).sort((a, b) => b.vol - a.vol);
}
function pack1(g, kerf, trim) {
  const items = [...g.list.values()].sort((a, b) => b.L - a.L).map(q => ({ ...q })), bars = [], st = [...g.stock].sort((a, b) => a - b), max = st[st.length - 1];
  for (const it of items) if (Math.ceil((it.L + kerf) / 5) > Math.floor((max - trim + kerf) / 5)) { for (let i = 0; i < it.n; i++) bars.push({ stock: Math.ceil((it.L + trim) / 500) * 500, cuts: [it], n: 1, special: true }); it.n = 0; } // длинномер под заказ
  const Q = 5; let guard = 0;
  while (items.some(q => q.n) && guard++ < 5000) {
    const act = items.filter(q => q.n > 0); let best = null;
    for (const S of st) { // ограниченный рюкзак по сетке 5 мм; самая длинная деталь обязательна
      if (act[0].L + trim > S) continue; const cap = Math.floor((S - trim + kerf) / Q), first = Math.ceil((act[0].L + kerf) / Q), dp = new Int32Array(cap + 1).fill(-1), use = []; dp[first] = 0;
      act.forEach((it, k) => { const w = Math.ceil((it.L + kerf) / Q), m = Math.min(it.n - (k ? 0 : 1), Math.floor(cap / w)), u = new Uint16Array(cap + 1); for (let c = w; c <= cap; c++) if (dp[c] < 0 && dp[c - w] >= 0 && u[c - w] < m) { dp[c] = k + 1; u[c] = u[c - w] + 1; } use.push(w); });
      let c = cap; while (c > 0 && dp[c] < 0) c--; if (c <= 0) continue; const cnt = {}; cnt[0] = 1; const fill = c; while (dp[c] > 0) { const k = dp[c] - 1; cnt[k] = (cnt[k] || 0) + 1; c -= use[k]; }
      const util = Object.entries(cnt).reduce((s, [k, n]) => s + act[k].L * n, 0) / S; if (!best || util > best.util + .004) best = { S, cnt, util };
    }
    const rep = Math.max(1, Math.min(...Object.entries(best.cnt).map(([k, n]) => Math.floor(act[k].n / n)))), cuts = [];
    for (const [k, n] of Object.entries(best.cnt)) { act[k].n -= n * rep; for (let i = 0; i < n; i++) cuts.push({ L: act[k].L, mark: act[k].mark, a: act[k].a }); }
    bars.push({ stock: best.S, cuts: cuts.sort((a, b) => b.L - a.L), n: rep });
  }
  const tot = bars.reduce((s, b) => s + b.stock * b.n, 0), pcs = bars.reduce((s, b) => s + b.n, 0), r = rough(g.mat, g.sec), A = g.round ? Math.PI * (g.sec[0] / 2) ** 2 : r[0] * r[1];
  const byLen = {}; bars.forEach(b => byLen[b.stock] = (byLen[b.stock] || 0) + b.n);
  return { ...g, bars, tot, pcs, byLen, rough: r, vol: A * tot / 1e9, waste: 1 - g.net / tot };
}

// ---------- Листы ----------
function minRect(poly, size = [1e9, 1e9]) { // поворот к описанному прямоугольнику наименьшей площади
  let best = null; const P = ccw(poly);
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 5) continue; const c = (b[0] - a[0]) / L, s = (b[1] - a[1]) / L, rot = q => [q[0] * c + q[1] * s, -q[0] * s + q[1] * c], R = P.map(rot), bb = bbox2(R); const A = bb.w * bb.h + (Math.max(bb.w, bb.h) > size[0] + .1 || Math.min(bb.w, bb.h) > size[1] + .1 ? 1e12 : 0); if (!best || A < best.A * .995 - 1 || (A < best.A * 1.005 && Math.min(bb.w, bb.h) < Math.min(best.w, best.h) - 1)) best = { A, rot: q => { const z = rot(q); return [z[0] - bb.x0, z[1] - bb.y0]; }, w: bb.w, h: bb.h }; }
  if (best.A > 1e11 && size[0] < 1e8) for (let d = 0; d < 180; d++) { const c = Math.cos(d * Math.PI / 180), s = Math.sin(d * Math.PI / 180), rot = q => [q[0] * c + q[1] * s, -q[0] * s + q[1] * c], bb = bbox2(P.map(rot)); if (Math.max(bb.w, bb.h) <= size[0] && Math.min(bb.w, bb.h) <= size[1]) return { A: 0, rot: q => { const z = rot(q); return [z[0] - bb.x0, z[1] - bb.y0]; }, w: bb.w, h: bb.h }; }
  return best;
}
const sat = (A, B, g) => { for (const P of [A, B]) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], pr = Q => Q.map(q => q[0] * n[0] + q[1] * n[1]), x = pr(A), y = pr(B); if (Math.max(...x) + g <= Math.min(...y) + .01 || Math.max(...y) + g <= Math.min(...x) + .01) return false; } return true; };
export function sheets(parts, { cnc = { L: 2440, W: 1220, margin: 10, gap: 10 }, gap = 5 } = {}) {
  const G = new Map();
  for (const p of parts) { if (p.kind !== 'sheet') continue; const M = MATS[p.mat], k = p.mat + (p.cnc ? '|cnc|' + p.t : '|' + Math.round(p.t)); if (!G.has(k)) G.set(k, { key: k, mat: p.mat, cnc: !!p.cnc, t: Math.round(p.t * 10) / 10, name: M.n + (p.cnc ? `, ${p.t} мм, ЧПУ` : ''), size: p.cnc ? [cnc.L, cnc.W] : [M.sheet[1], M.sheet[0]], margin: p.cnc ? cnc.margin : 0, gap: p.cnc ? cnc.gap : gap, list: [] }); G.get(k).list.push(p); }
  return [...G.values()].map(nest);
}
function nest(g) {
  const cache = new Map(), un = [];
  for (const p of g.list) { let c = cache.get(p.mark); if (!c) { const r = minRect(p.g.loops[0], [g.size[0] - 2 * g.margin, g.size[1] - 2 * g.margin]); c = { w: r.w, h: r.h, polys: p.g.loops.map(l => l.map(r.rot)), mark: p.mark, area: p.area, label: p.label, labels: p.labels?.map(l => { const [x, y] = r.rot([l.x, l.y]); return { s: l.s, x, y }; }), c: r.rot([0, 0]), hub: p.node != null, n: 0 }; cache.set(p.mark, c); } c.n++; }
  for (const c of cache.values()) { const thin = c.area * 1e6 / (c.w * c.h) < .66; let n = c.n;
    if (thin && n > 1) { // пара треугольников валетом
      const A = c.polys[0]; let sh = c.w + g.gap; for (let x = c.w + g.gap; x > 0; x -= 5) { const B = A.map(([a, b]) => [c.w - a + x, c.h - b]); if (sat(A, B, g.gap)) break; sh = x; }
      const B = c.polys.map(l => l.map(([a, b]) => [c.w - a + sh, c.h - b])), x0 = Math.min(0, bbox2(B[0]).x0), w = Math.max(c.w, bbox2(B[0]).x1) - x0;
      const [SL, SW] = [g.size[0] - 2 * g.margin, g.size[1] - 2 * g.margin]; if (((w <= SL && c.h <= SW) || (w <= SW && c.h <= SL)) && w < c.w * 1.85) while (n > 1) { un.push({ w, h: c.h, parts: [{ ...c, dx: -x0 }, { ...c, polys: B, dx: -x0 }] }); n -= 2; } }
    while (n-- > 0) un.push({ w: c.w, h: c.h, parts: [{ ...c, dx: 0 }] }); }
  const run = cmp => pack2([...un].sort(cmp), g), res = [run((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h), run((a, b) => b.w * b.h - a.w * a.h), run((a, b) => Math.min(b.w, b.h) - Math.min(a.w, a.h))];
  const best = res.sort((a, b) => a.length - b.length || a[a.length - 1].fill - b[b.length - 1].fill)[0], A = g.list.reduce((s, p) => s + p.area, 0);
  return { ...g, list: undefined, count: g.list.length, sheets: best, n: best.length, area: A, waste: 1 - A / (best.length * g.size[0] * g.size[1] / 1e6) };
}
function pack2(items, g) { // MaxRects, лучший короткий остаток
  const W = g.size[0] - 2 * g.margin + g.gap, H = g.size[1] - 2 * g.margin + g.gap, out = [];
  for (const it of items) {
    const w = it.w + g.gap, h = it.h + g.gap; let best = null;
    const tryS = (s, si) => { for (const f of s.free) for (const r of [0, 1]) { const a = r ? h : w, b = r ? w : h; if (a > f[2] + .01 || b > f[3] + .01) continue; const q = Math.min(f[2] - a, f[3] - b), z = Math.max(f[2] - a, f[3] - b); if (!best || q < best.q - .01 || (Math.abs(q - best.q) < .01 && z < best.z)) best = { q, z, s, x: f[0], y: f[1], r, a, b }; } };
    for (const s of out) { tryS(s); if (best) break; }
    if (!best) { const s = { free: [[0, 0, W, H]], put: [], fill: 0 }; out.push(s); tryS(s); if (!best) { s.over = true; best = { s, x: 0, y: 0, r: w < h ? 1 : 0, a: Math.min(W, w), b: Math.min(H, h) }; } }
    const { s, x, y, r, a, b } = best;
    for (const p of it.parts) { const T = ([u, v]) => r ? [x + g.margin + (it.h - v), y + g.margin + u + p.dx] : [x + g.margin + u + p.dx, y + g.margin + v]; s.put.push({ mark: p.mark, label: p.label, polys: p.polys.map(l => l.map(T)), labels: p.labels?.map(l => { const [X, Y] = T([l.x, l.y]); return { s: l.s, x: X, y: Y }; }), c: p.hub ? T(p.c) : null, area: p.area }); s.fill += p.area; }
    const nf = []; for (const f of s.free) { if (x >= f[0] + f[2] - .01 || x + a <= f[0] + .01 || y >= f[1] + f[3] - .01 || y + b <= f[1] + .01) { nf.push(f); continue; } if (x > f[0]) nf.push([f[0], f[1], x - f[0], f[3]]); if (x + a < f[0] + f[2]) nf.push([x + a, f[1], f[0] + f[2] - x - a, f[3]]); if (y > f[1]) nf.push([f[0], f[1], f[2], y - f[1]]); if (y + b < f[1] + f[3]) nf.push([f[0], y + b, f[2], f[1] + f[3] - y - b]); }
    s.free = nf.filter((f, i) => f[2] > 20 && f[3] > 20 && !nf.some((q, j) => j !== i && q[0] <= f[0] && q[1] <= f[1] && q[0] + q[2] >= f[0] + f[2] && q[1] + q[3] >= f[1] + f[3] && (j < i || q[0] !== f[0] || q[1] !== f[1] || q[2] !== f[2] || q[3] !== f[3])));
  }
  return out;
}

// ---------- Распил бревна ----------
export function sawPattern(d, b, h, kerf = 4) { // d — вершинный диаметр, доска b×h
  const R = d / 2; let best = { n: 0, rects: [] };
  for (const [t, w] of [[b, h], [h, b]]) for (let rows = 1; rows * w + (rows - 1) * kerf <= d; rows++) { const rects = [], H = rows * w + (rows - 1) * kerf; for (let i = 0; i < rows; i++) { const y0 = -H / 2 + i * (w + kerf), m = Math.max(Math.abs(y0), Math.abs(y0 + w)); if (m >= R) continue; const half = Math.sqrt(R * R - m * m), n = Math.floor((2 * half + kerf) / (t + kerf)), x0 = -(n * t + (n - 1) * kerf) / 2; for (let k = 0; k < n; k++) rects.push([x0 + k * (t + kerf), y0, t, w]); } if (rects.length > best.n) best = { n: rects.length, rects }; }
  return { ...best, d, yield: best.n * b * h / (Math.PI * R * R) };
}
export function sawlogs(lin, { dia = 240, len = 6000 } = {}) {
  return lin.filter(g => ['board', 'beamT', 'clad', 'larch', 'mini', 'profT'].includes(g.mat)).map(g => { const p = sawPattern(dia, g.rough[0], g.rough[1]); let P = p, d = dia; while (!P.n && d < 520) { d += 20; P = sawPattern(d, g.rough[0], g.rough[1]); } const m = g.tot / len, logs = P.n ? Math.ceil(m / P.n) : 0; const dm = d + 8 * len / 2000; return { mat: g.mat, sec: g.rough, pat: P, logs, vol: logs * Math.PI * (dm / 2) ** 2 * len / 1e9, sawn: g.vol }; });
}
