// Кто где живёт. Всё считается из зерна мира и общего времени, поэтому у всех игроков те же существа в тех же местах, а сеть молчит, пока их не трогают.
import { hash } from '../world/places.js';
import { KEY } from '../deep/util.js';
import { KINDS } from './kinds.js';
const fl = Math.floor, hyp = Math.hypot, TAU = Math.PI * 2;
export const CELL = 72, SLOT = 8 * 60e3, CSLOT = 20 * 60e3;
export const isNight = h => h >= 20.5 || h < 5, isEve = h => h >= 18.5 || h < 6;
const pick = (u, W) => { let s = 0; for (const w of Object.values(W)) s += w; u *= s; for (const k in W) if ((u -= W[k]) < 0) return k; return Object.keys(W)[0]; };
// Наверху: места по очереди [доля, когда, кто]. Существ мало: гость, а не толпа
const TOP = [
  { q: .34, when: 'day', W: { zay: 4, lis: 3 } },
  { q: .5, when: 'eve', W: { lesh: 3, ogon: 3, fil: 2.5, lis: 1.5, ush: 1 } },
  { q: .3, when: 'night', W: { buka: 1 } },
];
export const now2 = (when, h) => when === 'any' || (when === 'day' ? !isEve(h) : when === 'night' ? isNight(h) : isEve(h));
export function surface(seed, i, j, slot) {
  const S = seed * 19 + 7, L = []; TOP.forEach((q, n) => { const a = i * 131 + n * 17, b = j * 97 + slot % 99991; if (hash(a, b, S) >= q.q) return; L.push({ id: `s${slot}.${i}.${j}.${n}`, k: pick(hash(a, b, S + 1), q.W), when: q.when, x: (i + .12 + .76 * hash(a, b, S + 2)) * CELL, z: (j + .12 + .76 * hash(a, b, S + 3)) * CELL, u: hash(a, b, S + 4) }); }); return L;
}
// В пещере: зал по теме, маленькие комнаты по одному и не везде
const HALL = { mush: ['grib', 'grib', 'kap'], crystal: ['hrust', 'ush', 'kam'], lake: ['kap', 'ush', 'kap'], ruins: ['kam', 'ush', 'buka'], bones: ['kam', 'kap', 'ush'], ice: ['hrust', 'hrust', 'kap'], lava: ['ugol', 'ugol', 'kam'], mine: ['krot', 'krot', 'ugol'] };
const ROOM = { glow: { grib: 3, krot: 1, ogon: 1 }, camp: { krot: 3, lis: 1 }, pool: { kap: 2, ush: 2 }, ore: { krot: 3, kam: 1, ugol: 1 } };
export function cave(s, slot) {
  const L = [], S = (s.p[0] * 7 + s.p[2] * 13 | 0) + 3, put = (k, pt, n) => L.push({ id: `c${s.id}.${pt}.${n}.${slot}`, k, when: 'any', pt, u: hash(pt * 5 + n, slot % 99991, S + 1) });
  if (s.volc) { if (hash(slot % 99991, 1, S) < .6) put('ugol', 0, 0); return L; }
  (HALL[s.hall] || []).forEach((k, n) => { if (!n || hash(n, slot % 99991, S) < .6) put(k, 0, n); }); for (let pt = 1; pt < 5; pt++) { const t = s.parts[pt]?.t; if (ROOM[t] && hash(pt + 20, slot % 99991, S) < .45) put(pick(hash(pt, slot % 99991, S + 2), ROOM[t]), pt, 0); } return L;
}
// Пол части пещеры: клетки, где можно стоять
const FL = new WeakMap();
export function floors(s, pt) {
  let M = FL.get(s); if (!M) FL.set(s, M = new Map()); let F = M.get(pt); if (F) return F; F = new Map(); const y0 = s.parts[pt]?.p[1] ?? -1e9, sol = k => { const c = s.solid?.get(k); return c && c[2] !== 'T'; };
  for (const [x, y, z, p] of s.air) { if (p !== pt || y < y0) continue; const k = KEY(x, y, z), up = KEY(x, y + 1, z); if ((s.set.has(KEY(x, y - 1, z)) && !sol(KEY(x, y - 1, z))) || sol(k) || !s.set.has(up) || sol(up)) continue; const c = x + ',' + z; if (!(F.get(c) <= y)) F.set(c, y); } M.set(pt, F); return F;
}
// Тропа: от дома до нескольких мест и обратно. ok(x, z, y) → высота или null
export function trail(u, home, R, ok) {
  const P = []; for (let n = 0; n < 9 && P.length < 4; n++) { const a = (u * 7.3 + n * .381966) * TAU, d = R * (.45 + .55 * hash(n, u * 1e4 | 0, 3)), N = Math.ceil(d / .5); let y = home[1], good = 0; for (let i = 1; i <= N; i++) { const q = ok(home[0] + Math.sin(a) * d * i / N, home[2] + Math.cos(a) * d * i / N, y); if (q == null || Math.abs(q - y) > 1.05) break; y = q; good = i; } const g = (good < N ? good - 1 : good) / N * d; if (g > 1.2) P.push([home[0] + Math.sin(a) * g, home[2] + Math.cos(a) * g]); } return P;
}
export function plan(m, home, P) { // расписание: [откуда, куда, сколько идти, сколько стоять], мс
  const v = KINDS[m.k].v, L = []; let T = 0; const leg = (a, b, n) => { const go = hyp(b[0] - a[0], b[1] - a[1]) / v * 1000, st = 2500 + 7000 * hash(n, m.u * 1e4 | 0, 9); L.push({ a, b, t: T, go, st }); T += go + st; }; const h = [home[0], home[2]]; if (!P.length) return { L: [{ a: h, b: h, t: 0, go: 0, st: 1e4 }], T: 1e4, o: 0 }; P.forEach((p, n) => { leg(h, p, n * 2); leg(p, h, n * 2 + 1); }); return { L, T, o: m.u * T };
}
// Где существо сейчас: одинаково у всех в одно и то же время
export function where(pl, t) { const q = (t + pl.o) % pl.T; let g = pl.L[0]; for (const l of pl.L) { if (l.t > q) break; g = l; } const k = g.go ? Math.min(1, (q - g.t) / g.go) : 1, dx = g.b[0] - g.a[0], dz = g.b[1] - g.a[1]; return { x: g.a[0] + dx * k, z: g.a[1] + dz * k, r: dx || dz ? Math.atan2(dx, dz) : 0, go: k < 1 }; }
