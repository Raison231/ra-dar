// Посадка дома на настоящий склон: перепад, разворот, место поровнее, полка, сравнение фундаментов
import { sampler, toEN, fromEN, realLoc, realTerrain, earth, fit, makeGeo } from './real.js';
import { build } from '../build.js';
import { solid, extent } from '../geom.js';
const D = Math.PI / 180;
const FAM = new Set(['house', 'plan', 'ngon', 'dome', 'zome', 'crystal', 'barrel', 'yurt', 'tipi']);
export const homes = P => P.mods.filter(m => FAM.has(m.fam) && !m.on);
// Прямоугольник всех домов на участке, мм: [x0, z0, x1, z1]
export function foot(P, B) { const b = [1e9, 1e9, -1e9, -1e9], ids = new Set(homes(P).map(m => m.id)); const S = B.parts.filter(p => ['found', 'frame', 'floor'].includes(p.layer) && ids.has(P.mods[p.mod]?.id)); for (const p of S) for (const v of solid(p.g).verts) { b[0] = Math.min(b[0], v[0]); b[1] = Math.min(b[1], v[2]); b[2] = Math.max(b[2], v[0]); b[3] = Math.max(b[3], v[2]); } if (b[0] > b[2]) { const s = B.stats.box; return [s[0], s[2], s[3], s[5]]; } return b.map(Math.round); }
const grid = (b, k = 7) => { const o = []; for (let i = 0; i < k; i++) for (let j = 0; j < k; j++) o.push([b[0] + (b[2] - b[0]) * i / (k - 1), b[1] + (b[3] - b[1]) * j / (k - 1)]); return o; };
// Перепад земли под домом, м, при развороте hd и сдвиге (e, n)
export function dropAt(g, b, hd = g.hd, e0 = 0, n0 = 0, h = sampler(g, 1)) { let a = 1e9, c = -1e9; for (const [x, z] of grid(b)) { const [e, n] = toEN(hd, x / 1000, z / 1000), v = h(e + e0, n + n0); a = Math.min(a, v); c = Math.max(c, v); } return c - a; }
// Развороты с наименьшим перепадом. Из равных лучше тот, где фасад смотрит вниз по склону, на вид
export function bestTurn(g, b) { const h = sampler(g, 1), L = []; for (let hd = 0; hd < 360; hd += 5) { const d = dropAt(g, b, hd, 0, 0, h); L.push({ hd, d, k: d - .0015 * Math.cos((hd - g.a) * D) * Math.max(1, d) * 60 }); } return L.sort((p, q) => p.k - q.k)[0]; }
// Место поровнее не дальше R метров
export function flatter(g, b, R = 60) { const h = sampler(g, 1), d0 = dropAt(g, b, g.hd, 0, 0, h); let best = { e: 0, n: 0, d: d0, k: d0 }; for (let r = 5; r <= R; r += 5) for (let i = 0; i < 24; i++) { const e = Math.sin(i * 15 * D) * r, n = Math.cos(i * 15 * D) * r, d = dropAt(g, b, g.hd, e, n, h), k = d + r * .012; if (k < best.k) best = { e, n, d, k }; } return { ...best, d0, r: Math.hypot(best.e, best.n) }; }
// Полка под дом. m: 'mid' срезка равна насыпи, 'cut' только срезать, 'fill' только подсыпать
export function padOf(g, b, m = 'mid', { mg = 2500, wall = 0 } = {}) {
  const l = [[b[0] - mg, b[1] - mg], [b[2] + mg, b[1] - mg], [b[2] + mg, b[3] + mg], [b[0] - mg, b[3] + mg]], T = realTerrain({ L: realLoc({ ...g, pad: undefined }), slope: g.s, dir: 0 }), H = grid([l[0][0], l[0][1], l[2][0], l[2][1]], 11).map(([x, z]) => T.raw(x, z)).sort((p, q) => p - q);
  const y = m === 'cut' ? H[Math.floor(H.length * .06)] : m === 'fill' ? H[Math.floor(H.length * .94)] : H.reduce((s, v) => s + v, 0) / H.length; return { m, y: Math.round(y / 10) * 10, l: l.map(p => p.map(Math.round)), k: wall ? 6 : .8, ...(wall ? { wall: 1 } : {}) };
}
export const works = (g, pad) => earth(pad, realTerrain({ L: realLoc({ ...g, pad: undefined }), slope: g.s, dir: 0 }).raw);
// Дом или полка сдвинулись: полка идёт за домом
export const repad = (g, b) => { if (g.pad) g.pad = padOf(g, b, g.pad.m, { wall: g.pad.wall }); return g; };

// Варианты посадки. f: фундамент, pad: полка
export const WAYS = [
  { id: 'piles', n: 'На сваях', d: 'Склон не трогаем, дом поднят над ним', f: 'piles' },
  { id: 'strip', n: 'Лента ступенями', d: 'Бетон идёт по склону уступами', f: 'strip', max: 2.6 },
  { id: 'base', n: 'Цоколь в склон', d: 'Нижний этаж врезан в холм', f: 'basement', min: .8, max: 4.5 },
  { id: 'mid', n: 'Полка', d: 'Срезать сверху, подсыпать снизу, дом на плите', f: 'ush', pad: 'mid', min: .5 },
  { id: 'wall', n: 'Полка со стенкой', d: 'Ровная площадка и габионы, места нужно меньше', f: 'ush', pad: 'mid', wall: 1, min: 1 },
];
export const setWay = (P, w, b) => { const g = P.site.geo; if (w.pad) g.pad = padOf(g, b, w.pad, { wall: w.wall }); else delete g.pad; for (const m of homes(P)) if ('found' in (m.p || {})) m.p.found = w.f; return P; };
export const wayOf = P => { const g = P.site?.geo, f = homes(P).find(m => m.p?.found)?.p.found; if (!g) return null; return WAYS.find(w => !!w.pad === !!g.pad && !!w.wall === !!g.pad?.wall && w.f === f)?.id || null; };
export const suits = (w, drop) => drop >= (w.min || 0) && drop <= (w.max || 99);
// Расчёт одного варианта: est(P, B) → общая цена коробки; сравнивается разница
export function tryWay(P, w, b, est) { const q = structuredClone({ ...P, films: undefined, sales: undefined, things: undefined, interior: undefined }); setWay(q, w, b); const B = build(q), pile = Math.max(0, ...B.parts.filter(p => p.code === 'СВ').map(p => { const [a, c] = extent(p.g); return (c - a) / 1000; })), conc = B.parts.filter(p => p.layer === 'found' && p.mat === 'conc').reduce((s, p) => s + (p.vol || 0), 0), e = q.site.geo.pad && works(q.site.geo, q.site.geo.pad); return { id: w.id, total: est ? est(q, B) : 0, piles: B.parts.filter(p => p.code === 'СВ').length, pile, conc, cut: e?.cut || 0, fill: e?.fill || 0, warn: B.warnings.length }; }
// Перенести участок на (e, n) метров, высоты берём из дальних сеток или из своей же
export const moved = (g, e, n, H) => { const h = H || sampler(g), q = makeGeo({ lng: g.lng + e / (111320 * Math.cos(g.lat * D)), lat: g.lat + n / 111320, hd: g.hd, name: g.name }, (a, b) => h(a + e, b + n), { n: g.n, st: g.st }); return q; };
export { fit, fromEN };
