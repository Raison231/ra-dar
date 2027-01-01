// Настоящий участок: система координат, сетки высот, рельеф под домом, солнце на своей широте. Без DOM и three.js.
// P.site.geo = { v:1, lng, lat, hd, alt, s, a, n, st, g, pad?, name? }
//   hd   куда смотрит фасад (+Z): градусы по часовой от севера; alt высота точки над морем, м
//   s, a крутизна склона под домом в градусах и куда он спускается (азимут)
//   g    высоты вокруг точки: n×n через st метров, строки с севера на юг, Int16, сантиметры от alt, base64
//   pad  срезанная полка: { m:'mid'|'cut'|'fill', y (мм), l:[[x,z]…] (мм), k крутизна откоса, wall:1 подпорная стенка }
// Участок (x вправо от фасада, z вперёд) → восток, север: E = −x·cos hd + z·sin hd, N = x·sin hd + z·cos hd
const D = Math.PI / 180, cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const KM = 111320, kx = lat => KM * Math.cos(lat * D); // метры в градусе
export const toEN = (hd, x, z) => { const c = Math.cos(hd * D), s = Math.sin(hd * D); return [-x * c + z * s, x * s + z * c]; };
export const fromEN = (hd, e, n) => { const c = Math.cos(hd * D), s = Math.sin(hd * D); return [-e * c + n * s, e * s + n * c]; };
export const toLL = (g, e, n) => [g.lng + e / kx(g.lat), g.lat + n / KM], ofLL = (g, lng, lat) => [(lng - g.lng) * kx(g.lat), (lat - g.lat) * KM];
export const wind8 = a => ['север', 'северо-восток', 'восток', 'юго-восток', 'юг', 'юго-запад', 'запад', 'северо-запад'][Math.round(((a % 360) + 360) % 360 / 45) % 8];

// ---------- сетки ----------
export const pack = A => { const u = new Uint8Array(Int16Array.from(A, v => cl(Math.round(v), -32767, 32767)).buffer); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
const unpack = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Int16Array(u.buffer); };
// Сетка { n, st, H }: H в метрах над морем, центр сетки в точке участка
const lin = (G, e, n) => { const c = (G.n - 1) / 2, u = cl(e / G.st + c, 0, G.n - 1.001), v = cl(c - n / G.st, 0, G.n - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * G.n + i, H = G.H; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + G.n] * (1 - a) + H[k + G.n + 1] * a) * b; };
const W = t => { const a = t * t, b = a * t; return [(-b + 2 * a - t) / 2, (3 * b - 5 * a + 2) / 2, (-3 * b + 4 * a + t) / 2, (b - a) / 2]; };
const cub = (G, e, n) => { const N = G.n, c = (N - 1) / 2, u = e / G.st + c, v = c - n / G.st; if (u < 1 || v < 1 || u >= N - 2 || v >= N - 2) return lin(G, e, n); const i = u | 0, j = v | 0, a = W(u - i), b = W(v - j), H = G.H; let s = 0; for (let q = 0; q < 4; q++) { const k = (j + q - 1) * N + i; s += b[q] * (a[0] * H[k - 1] + a[1] * H[k] + a[2] * H[k + 1] + a[3] * H[k + 2]); } return s; };
// Дальний рельеф приходит из сети или из готового места и живёт в памяти: на расчёт фундамента он не влияет
const FAR = new Map(); export const keyOf = g => `${(+g.lng).toFixed(6)},${(+g.lat).toFixed(6)}`;
export const setFar = (g, list) => { FAR.set(keyOf(g), list.slice().sort((a, b) => a.st * a.n - b.st * b.n)); while (FAR.size > 6) FAR.delete(FAR.keys().next().value); }, getFar = g => FAR.get(keyOf(g));
const NEAR = new Map(); const near = g => { const k = g.g; let G = NEAR.get(k); if (!G) { const q = unpack(k), H = new Float32Array(q.length); for (let i = 0; i < q.length; i++) H[i] = q[i] / 100; NEAR.set(k, G = { n: g.n, st: g.st, H }); while (NEAR.size > 8) NEAR.delete(NEAR.keys().next().value); } return G; };
// Высота в метрах над морем в точке (восток, север от центра). quick: линейно, для теней и дали
export function sampler(g, quick) {
  const N = near(g), F = getFar(g) || [], R = (N.n - 1) / 2 * N.st, f = quick ? lin : cub, one = (G, e, n) => G === N ? f(G, e, n) + g.alt : lin(G, e, n), L = [N, ...F.filter(G => (G.n - 1) / 2 * G.st > R * 1.2)];
  return (e, n) => { const r = Math.max(Math.abs(e), Math.abs(n)), cv = r > 3000 ? (e * e + n * n) / 14.7e6 : 0; for (let i = 0; i < L.length; i++) { const G = L[i], h = (G.n - 1) / 2 * G.st, next = L[i + 1]; if (r < h * .8 || !next && r < h) return one(G, e, n) - cv; if (r < h) { const t = sm(h * .8, h, r); return one(G, e, n) * (1 - t) + one(next, e, n) * t - cv; } } return one(L[L.length - 1], e, n) - cv; };
}
export const reach = g => { const F = getFar(g); return F ? Math.max(...F.map(G => (G.n - 1) / 2 * G.st)) : (g.n - 1) / 2 * g.st; };
// Из функции высот в поле участка
export function makeGeo({ lng, lat, hd = 180, name }, H, { n = 65, st = 5 } = {}) {
  const c = (n - 1) / 2, alt = H(0, 0), A = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) A.push((H((i - c) * st, (c - j) * st) - alt) * 100);
  const g = { v: 1, lng: +(+lng).toFixed(7), lat: +(+lat).toFixed(7), hd: ((Math.round(hd) % 360) + 360) % 360, alt: Math.round(alt * 10) / 10, n, st, g: pack(A) }; if (name) g.name = name; return fit(g);
}
// Крутизна и направление спуска: плоскость по кругу 15 м
export function fit(g, R = 15) { const h = sampler(g, 1); let sx = 0, sy = 0, k = 0; for (let i = 0; i < 24; i++) for (const r of [R * .5, R]) { const a = i / 24 * 2 * Math.PI, e = Math.sin(a) * r, n = Math.cos(a) * r, v = h(e, n) - g.alt; sx += v * e / (r * r); sy += v * n / (r * r); k++; } const gx = 2 * sx / k, gy = 2 * sy / k, t = Math.hypot(gx, gy); g.s = Math.round(Math.atan(t) / D * 10) / 10; g.a = t < .003 ? 0 : Math.round((Math.atan2(-gx, -gy) / D + 360) % 360); return g; }
export const okGeo = g => !!g && typeof g.g === 'string' && Number.isFinite(g.lng) && Number.isFinite(g.lat) && Number.isFinite(g.alt) && g.n > 8 && g.st > 0 && g.g.length >= g.n * g.n * 2 * 4 / 3 - 4;

// ---------- то, что ждёт engine/terrain.js ----------
export function realLoc(g) {
  const key = ['geo', keyOf(g), g.hd, g.pad ? JSON.stringify(g.pad) : '', getFar(g) ? 1 : 0].join(':');
  return { id: key, geo: g, n: g.name || 'Своё место', why: `Настоящее место: ${g.s < 1.5 ? 'почти ровно' : `склон ${String(Math.round(g.s)).replace('.', ',')}°, спуск на ${wind8(g.a)}`}`, slope: g.s, dir: ((g.hd - g.a) % 360 + 360) % 360, relief: .2, alt: Math.round(g.alt), zone: g.alt > 1200 ? 'mountain' : g.s > 8 ? 'forest' : g.alt < 30 ? 'coast' : 'open', hills: [0, 1e6], trees: {}, wood: 0 };
}
const inP = (l, x, z) => { let c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [a, b] = l[i], [d, e] = l[j]; if (b > z !== e > z && x < (d - a) * (z - b) / (e - b) + a) c = !c; } return c; };
const dP = (l, x, z) => { let d = 1e9; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const [a, b] = l[i], [e, f] = l[j], t = cl(((x - a) * (e - a) + (z - b) * (f - b)) / ((e - a) ** 2 + (f - b) ** 2 || 1)); d = Math.min(d, Math.hypot(x - a - (e - a) * t, z - b - (f - b) * t)); } return d; };
export const padDist = (pad, x, z) => inP(pad.l, x, z) ? 0 : dP(pad.l, x, z);
export function realTerrain(s, zone = 30000) {
  const L = s.L, g = L.geo, h0 = sampler(g), c = Math.cos(g.hd * D), n = Math.sin(g.hd * D), raw = (x, z) => (h0((-x * c + z * n) / 1000, (x * n + z * c) / 1000) - g.alt) * 1000, pad = g.pad, k = pad?.k || 1;
  let b = null; if (pad) { const xs = pad.l.map(p => p[0]), zs = pad.l.map(p => p[1]); b = [Math.min(...xs) - 4e4, Math.min(...zs) - 4e4, Math.max(...xs) + 4e4, Math.max(...zs) + 4e4]; }
  const h = pad ? (x, z) => { const v = raw(x, z); if (x < b[0] || z < b[1] || x > b[2] || z > b[3]) return v; const d = padDist(pad, x, z) * k; return Math.max(Math.min(v, pad.y + d), pad.y - d); } : raw;
  return { site: s, loc: L, flat: false, real: g, slope: s.slope, dir: s.dir, down: [Math.sin(s.dir * D), Math.cos(s.dir * D)], zone: Math.max(24000, zone), water: null, alt: L.alt, zoneType: L.zone, raw, h, works: pad ? works(pad, raw) : [] };
}
// Земляные работы полки: выемка, насыпь, подпорная стенка
const WK = new Map();
export function earth(pad, raw) {
  const xs = pad.l.map(p => p[0]), zs = pad.l.map(p => p[1]), m = 12000, st = 500, k = pad.k || 1; let cut = 0, fill = 0, area = 0, hi = 0, lo = 0; for (let x = Math.min(...xs) - m; x < Math.max(...xs) + m; x += st) for (let z = Math.min(...zs) - m; z < Math.max(...zs) + m; z += st) { const v = raw(x, z), d = padDist(pad, x, z), y = Math.max(Math.min(v, pad.y + d * k), pad.y - d * k), q = (v - y) / 1000 * st * st / 1e6; if (q > 0) cut += q; else fill -= q; if (Math.abs(v - y) > 30) area += st * st / 1e6; if (!d) { hi = Math.max(hi, (v - pad.y) / 1000); lo = Math.max(lo, (pad.y - v) / 1000); } }
  let wall = 0; if (pad.wall) pad.l.forEach((a, i) => { const q = pad.l[(i + 1) % pad.l.length], L = Math.hypot(q[0] - a[0], q[1] - a[1]), t = Math.ceil(L / 1000); for (let j = 0; j < t; j++) { const u = (j + .5) / t, d = Math.abs(raw(a[0] + (q[0] - a[0]) * u, a[1] + (q[1] - a[1]) * u) - pad.y) / 1000; if (d > .4) wall += d * L / t / 1000; } });
  return { cut, fill, area, wall, hi, lo };
}
function works(pad, raw) {
  const key = JSON.stringify(pad) + raw(0, 9000) + raw(9000, 0); let e = WK.get(key); if (!e) { WK.set(key, e = earth(pad, raw)); if (WK.size > 30) WK.delete(WK.keys().next().value); }
  const r = []; if (e.cut > .5) r.push({ name: 'Выемка грунта под полку на склоне', mat: 'screw', qty: e.cut, unit: 'м³', price: 780, stage: 0 }); if (e.fill > .5) r.push({ name: 'Насыпь полки с послойным уплотнением', mat: 'screw', qty: e.fill, unit: 'м³', price: 780, stage: 0 });
  if (e.cut - e.fill > 5) r.push({ name: 'Вывоз лишнего грунта', mat: 'screw', qty: (e.cut - e.fill) * 1.25, unit: 'м³', price: 650, stage: 0 }); if (e.wall > 1) r.push({ name: 'Подпорная стенка из габионов вокруг полки', mat: 'screw', qty: e.wall * 1, unit: 'м³', price: 9800, stage: 1 }); return r;
}

// ---------- солнце ----------
const DECL = { summer: 23, spring: 6, autumn: -6, winter: -22 };
// Направление на солнце: восток, вверх, юг; солнечное время
export function sunENU(hour, season, lat) { const d = (DECL[season] ?? 23) * D, p = lat * D, H = (hour - 12) * 15 * D; return [-Math.cos(d) * Math.sin(H), Math.sin(p) * Math.sin(d) + Math.cos(p) * Math.cos(d) * Math.cos(H), Math.sin(p) * Math.cos(d) * Math.cos(H) - Math.cos(p) * Math.sin(d)]; }
export function realSun(hour, season, g) { const [e, y, s] = sunENU(hour, season, g.lat), [x, z] = fromEN(g.hd, e, -s); return { v: [x, y, z], el: Math.asin(cl(y, -1, 1)) / D }; }
// Линия гор вокруг: высота горизонта в градусах для 72 направлений (азимут i·5°), глаз на высоте eye
export function horizon(g, eye = 2) { const h = sampler(g, 1), R = reach(g), a0 = h(0, 0) + eye, O = []; for (let i = 0; i < 72; i++) { const a = i * 5 * D, s = Math.sin(a), c = Math.cos(a); let m = -5; for (let r = 25; r < R; r *= 1.07) m = Math.max(m, Math.atan2(h(s * r, c * r) - a0, r) / D); O.push(m); } return O; }
export const horAt = (H, az) => { const u = ((az % 360) + 360) % 360 / 5, i = Math.floor(u), t = u - i; return H[i % 72] * (1 - t) + H[(i + 1) % 72] * t; };
// День по сезону: когда солнце выходит из-за гор и когда уходит, сколько часов светит на место
export function daylight(g, season, H = horizon(g)) { let on = 0, a = null, b = null, rise = null, set = null; for (let t = 0; t < 24; t += 1 / 12) { const [e, y, s] = sunENU(t, season, g.lat), el = Math.asin(y) / D, az = Math.atan2(e, -s) / D; if (el > 0) { rise ??= t; set = t; if (el > horAt(H, az)) { on += 1 / 12; a ??= t; b = t; } } } return { on, from: a, to: b, rise, set }; }
