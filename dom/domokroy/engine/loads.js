// Нагрузки и подбор перемычек. Общие формулы для сборки деталей и для проверок.
import { SNOW, WIND, WALLS, CITIES } from './catalog.js';
import { norm } from './terrain.js';
export const R_WOOD = 13, E_WOOD = 10000, R_LVL = 25, E_LVL = 13000;
export const mu = a => a <= 30 ? 1 : a >= 60 ? 0 : (60 - a) / 30;
export const baseSys = k => WALLS[k]?.like || k;
export const isLog = k => ['log', 'timber', 'plank'].includes(baseSys(k));
export const altOf = pr => pr.site ? +norm(pr.site).L.alt || 0 : 0;
export const slopeOf = pr => pr.site ? norm(pr.site).slope : 0;
// Снег с высотой: +0,15 кПа на каждые 100 м выше 500 м. Принято условно, местных норм нет
export const snow = pr => pr.sg ?? Math.min(6, (SNOW[pr.snow] ?? 1.5) + Math.max(0, altOf(pr) - Math.max(500, CITIES[pr.city]?.alt || 0)) / 100 * .15);
// Глубина промерзания суглинка, мм: по городу, в горах прибавка за высоту. Ориентир, точное число даёт геология
export const frost = pr => { const c = CITIES[pr.city] || {}, a = altOf(pr), b = c.fr ?? 1200; return pr.frost ?? Math.round((c.cur === 'GEL' && a > (c.alt || 0) + 300 ? Math.min(1300, Math.max(b, a * .5)) : b) / 50) * 50; };
// Ветер на склоне и гребне: до +30 %. Принято условно
export const wind = pr => pr.w0 ?? (WIND[pr.wind] ?? .23) * (1 + Math.min(.3, Math.max(0, slopeOf(pr) - 5) * .015));
export const deadRoof = p => ({ sod: 2, fabric: .1, tile: .95, slate: .85, thatch: .75, solar: .7, membrane: .5 }[p.roof] ?? (p.insul ? .55 : .35));
export const lineLoad = (p, Sg, trib, above = 0) => (deadRoof(p) * 1.2 + Sg * mu(p.pitch || 0) * 1.4 + above * 2.67) * trib / 1000 + .6 + above * 1.4; // кН/м, расчётная

const CAND = [];
for (const [mat, hs, R, E] of [['board', [95, 145, 195, 245], R_WOOD, E_WOOD], ['lvl', [200, 240, 300, 360, 400], R_LVL, E_LVL]]) for (const n of [2, 3, 4]) for (const h of hs) CAND.push({ mat, n, h, R, E, c: n * h * (mat === 'lvl' ? 2.6 : 1) });
CAND.sort((a, b) => a.c - b.c);
// L — пролёт, мм; q — кН/м; room — место по высоте; D — толщина стены
export function pickHeader(L, q, room, D) {
  const nm = Math.max(2, Math.floor(D / 45)), all = CAND.filter(c => c.h <= room && c.n <= nm).map(c => { const l = L / 1000, W = c.n * 45 * c.h ** 2 / 6, I = c.n * 45 * c.h ** 3 / 12, s = q * l * l / 8 * 1e6 / W, f = 5 / 384 * (q / 1.25) * L ** 4 / (c.E * I); return { ...c, s, f, lim: L / 300, u: Math.max(s / c.R, f / (L / 300)) }; });
  if (!all.length) return null; return all.find(c => c.u <= .95) || all.sort((a, b) => a.u - b.u)[0];
}
export const bearing = (L, q, D) => Math.max(1, Math.min(3, Math.ceil(q * L / 2 / (45 * D * 2.5)))); // смятие нижней обвязки 2,5 МПа
