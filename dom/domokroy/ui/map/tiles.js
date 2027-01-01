// Данные настоящего места из сети: высоты (AWS Terrain Tiles), снимок (Mapbox Satellite), дома, дороги, вода (Mapbox Streets)
import { makeGeo, setFar, getFar, KM, kx, keyOf } from '../../engine/map/real.js';
import { KEY } from './key.js';
const A = 'https://api.mapbox.com/v4/', DEM = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/';
export const px = (lng, lat, z) => { const n = 2 ** z, s = Math.sin(lat * Math.PI / 180); return [(lng + 180) / 360 * n, (.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n]; };
export const ll = (x, y, z) => { const n = 2 ** z; return [x / n * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) * 180 / Math.PI]; };
const get = async (u, k, tries = 2) => { for (let i = 0; ; i++) try { const r = await fetch(u, { signal: AbortSignal.timeout?.(20000) }); if (r.status === 404 || r.status === 204) return null; if (!r.ok) throw Error('Сервер карт ответил ' + r.status); return await r[k](); } catch (e) { if (i >= tries - 1) throw e; } };
const cache = new Map(), keep = (k, f, n = 90) => { let v = cache.get(k); if (!v) { v = f().catch(e => { cache.delete(k); throw e; }); cache.set(k, v); while (cache.size > n) cache.delete(cache.keys().next().value); } return v; };

// ---------- высоты ----------
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const dem = (z, x, y) => keep(`d${z}/${x}/${y}`, async () => { const m = 2 ** z; if (y < 0 || y >= m) return null; const b = await get(`${DEM}${z}/${((x % m) + m) % m}/${y}.png`, 'blob'); if (!b) return null; const im = await createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), c = cv(256, 256), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); im.close?.(); const d = g.getImageData(0, 0, 256, 256).data, H = new Float32Array(65536); for (let i = 0; i < 65536; i++) H[i] = d[i * 4] * 256 + d[i * 4 + 1] + d[i * 4 + 2] / 256 - 32768; return H; });
// Функция высот на квадрате ±R метров вокруг точки
export async function field(lng, lat, R, z) {
  const d = R / KM, e = R / kx(lat), [x0, y0] = px(lng - e, lat + d, z), [x1, y1] = px(lng + e, lat - d, z), T = {}, J = []; for (let x = Math.floor(x0 - .01); x <= Math.floor(x1 + .01); x++) for (let y = Math.floor(y0 - .01); y <= Math.floor(y1 + .01); y++) J.push(dem(z, x, y).then(H => T[x + '/' + y] = H));
  await Promise.all(J); if (!Object.values(T).some(Boolean)) throw Error('Для этого места нет данных о высотах'); const at = (i, j) => { const x = Math.floor(i / 256), y = Math.floor(j / 256), H = T[x + '/' + y]; return H ? H[(j - y * 256) * 256 + i - x * 256] : 0; };
  return (E, N) => { const [X, Y] = px(lng + E / kx(lat), lat + N / KM, z), u = X * 256 - .5, v = Y * 256 - .5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; };
}
const grid = (h, n, st, blur = 0) => { const c = (n - 1) / 2; let H = new Float32Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = h((i - c) * st, (c - j) * st); while (blur--) { const Q = H.slice(), g = (i, j) => H[Math.max(0, Math.min(n - 1, j)) * n + Math.max(0, Math.min(n - 1, i))]; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) Q[j * n + i] = (g(i, j) * 4 + (g(i - 1, j) + g(i + 1, j) + g(i, j - 1) + g(i, j + 1)) * 2 + g(i - 1, j - 1) + g(i + 1, j - 1) + g(i - 1, j + 1) + g(i + 1, j + 1)) / 16; H = Q; } return { n, st, H }; };
// Поле участка: то, на чём считается фундамент. Сглажено, чтобы шум съёмки не стал ямами под домом
export async function geoAt(lng, lat, o = {}) { const h = await field(lng, lat, 200, 15), G = grid(h, 73, 5, 3), c = 36; return makeGeo({ lng, lat, ...o }, (e, n) => { const i = Math.max(0, Math.min(72, Math.round(e / 5) + c)), j = Math.max(0, Math.min(72, c - Math.round(n / 5))); return G.H[j * 73 + i]; }); }
export async function farAt(g) { if (getFar(g)) return getFar(g); const [a, b, c] = await Promise.all([field(g.lng, g.lat, 730, 14), field(g.lng, g.lat, 5800, 12), field(g.lng, g.lat, 30200, 10)]), L = [grid(a, 97, 15, 1), grid(b, 129, 90), grid(c, 129, 470)]; setFar(g, L); return L; }
// Высота в одной точке: для подписи под курсором
export const heightAt = async (lng, lat) => (await field(lng, lat, 5, 13))(0, 0);

// ---------- снимок: квадрат ±R метров на холсте size ----------
export async function photo(g, R, z, size) {
  const c = cv(size, size), x = c.getContext('2d', { willReadFrequently: true }), [X, Y] = px(g.lng, g.lat, z), m = 40075016.7 * Math.cos(g.lat * Math.PI / 180) / 2 ** z, k = size / (2 * R) * m, r = R / m, J = []; let ok = 0;
  for (let i = Math.floor(X - r); i <= Math.floor(X + r); i++) for (let j = Math.floor(Y - r); j <= Math.floor(Y + r); j++) J.push(get(`${A}mapbox.satellite/${z}/${i}/${j}@2x.jpg90?access_token=${KEY}`, 'blob').then(b => b && createImageBitmap(b)).then(im => { if (!im) return; ok++; const a = Math.round((i - X) * k + size / 2), b = Math.round((j - Y) * k + size / 2), a1 = Math.round((i + 1 - X) * k + size / 2), b1 = Math.round((j + 1 - Y) * k + size / 2); x.drawImage(im, a, b, a1 - a, b1 - b); im.close?.(); }).catch(() => {}));
  await Promise.all(J); if (!ok) throw Error('Снимок не загрузился'); return c;
}

// ---------- векторные тайлы (protobuf) ----------
function pbf(u) { let p = 0; const V = new DataView(u.buffer, u.byteOffset, u.byteLength), td = new TextDecoder(), vi = () => { let r = 0, s = 1, b; do { b = u[p++]; r += (b & 127) * s; s *= 128; } while (b > 127); return r; }; return { get p() { return p; }, set p(v) { p = v; }, end: u.length, vi, sub() { const n = vi(), r = u.subarray(p, p + n); p += n; return r; }, str() { return td.decode(this.sub()); }, f32() { p += 4; return V.getFloat32(p - 4, true); }, f64() { p += 8; return V.getFloat64(p - 8, true); }, skip(w) { if (w === 0) vi(); else if (w === 1) p += 8; else if (w === 2) p += vi(); else p += 4; } }; }
const each = (u, f) => { const r = pbf(u); while (r.p < r.end) { const t = r.vi(); if (!f(t >> 3, r, t & 7)) r.skip(t & 7); } }, zz = n => n % 2 ? -(n + 1) / 2 : n / 2;
export function mvt(buf, want) {
  const out = {}; each(new Uint8Array(buf), (f, r) => { if (f !== 3) return 0; const u = r.sub(); let name = ''; const K = [], V = [], F = []; let ext = 4096; each(u, (q, l) => { if (q === 1) name = l.str(); else if (q === 2) F.push(l.sub()); else if (q === 3) K.push(l.str()); else if (q === 4) { let v; each(l.sub(), (t, s) => { v = t === 1 ? s.str() : t === 2 ? s.f32() : t === 3 ? s.f64() : t === 6 ? zz(s.vi()) : t === 7 ? !!s.vi() : s.vi(); return 1; }); V.push(v); } else if (q === 5) ext = l.vi(); else return 0; return 1; });
    if (want && !want.includes(name)) return 1; out[name] = F.map(b => { let ty = 0, tg = [], g = []; each(b, (q, l) => { if (q === 2) { const s = pbf(l.sub()); while (s.p < s.end) tg.push(s.vi()); } else if (q === 3) ty = l.vi(); else if (q === 4) { const s = pbf(l.sub()); while (s.p < s.end) g.push(s.vi()); } else return 0; return 1; }); const pr = {}; for (let i = 0; i < tg.length; i += 2) pr[K[tg[i]]] = V[tg[i + 1]]; const L = []; let x = 0, y = 0, cur, i = 0; while (i < g.length) { const c = g[i] & 7, n = g[i++] >> 3; if (c === 7) { cur?.length && cur.push([...cur[0]]); continue; } for (let k = 0; k < n; k++) { x += zz(g[i++]); y += zz(g[i++]); if (c === 1) L.push(cur = []); cur.push([x / ext, y / ext]); } } return { t: ty, p: pr, l: L }; }); return 1; }); return out;
}
// Всё вокруг точки, координаты в метрах от неё: [восток, север]
async function vec(g, z, R, want) {
  const [X, Y] = px(g.lng, g.lat, z), m = 40075016.7 * Math.cos(g.lat * Math.PI / 180) / 2 ** z, r = R / m, O = {}, J = []; for (let i = Math.floor(X - r); i <= Math.floor(X + r); i++) for (let j = Math.floor(Y - r); j <= Math.floor(Y + r); j++) J.push(get(`${A}mapbox.mapbox-streets-v8/${z}/${i}/${j}.mvt?access_token=${KEY}`, 'arrayBuffer').then(b => { if (!b) return; const q = mvt(b, want); for (const k in q) for (const f of q[k]) (O[k] ||= []).push({ ...f, l: f.l.map(l => l.map(([a, c]) => [(i + a - X) * m, (Y - j - c) * m])) }); }).catch(() => {}));
  await Promise.all(J); return O;
}
export const around = g => keep('v' + keyOf(g), async () => { const [a, b] = await Promise.all([vec(g, 15, 900, ['building', 'road', 'water', 'waterway', 'landuse', 'poi_label', 'natural_label', 'transit_stop_label']), vec(g, 12, 6000, ['water', 'place_label', 'natural_label', 'road'])]); return { near: a, far: b }; }, 400);
const seg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t); };
const dl = f => { let d = 1e9; for (const l of f.l) for (let i = 1; i < l.length; i++) d = Math.min(d, seg(0, 0, l[i - 1], l[i])); return d; };
const ROAD = { motorway: 'трасса', trunk: 'трасса', primary: 'главная дорога', secondary: 'дорога', tertiary: 'дорога', street: 'улица', street_limited: 'улица', service: 'проезд', track: 'грунтовка' };
export const DRIVE = new Set(Object.keys(ROAD));
export function facts(v) {
  const nm = p => p.name_ru || p.name || '', r = [], R = (v.near.road || []).filter(f => f.t === 2 && DRIVE.has(f.p.class)).map(f => ({ d: dl(f), c: ROAD[f.p.class], n: nm(f.p), k: f.p.class })).sort((a, b) => a.d - b.d), main = R.find(q => ['motorway', 'trunk', 'primary', 'secondary', 'tertiary'].includes(q.k)); const M = d => d < 950 ? `${Math.max(5, Math.round(d / 5) * 5)} м` : `${(d / 1000).toFixed(1).replace('.', ',')} км`;
  r.push(R[0] ? ['Подъезд', `${R[0].n || R[0].c}, ${M(R[0].d)}`, R[0].d > 150 ? 1 : 0] : ['Подъезд', 'дорог в 900 м нет на карте', 2]); if (main && main !== R[0]) r.push(['Большая дорога', `${main.n || main.c}, ${M(main.d)}`]);
  const B = (v.near.building || []).map(f => dl(f)).sort((a, b) => a - b); r.push(['Соседи', B.length ? `ближайший дом ${M(B[0])}, в 200 м домов: ${B.filter(d => d < 200).length}` : 'домов рядом нет']); const W = [...(v.near.water || []), ...(v.near.waterway || []), ...(v.far.water || [])].map(f => dl(f)).sort((a, b) => a - b); if (W.length && W[0] < 6000) r.push(['Вода', `${M(W[0])} до берега`, W[0] < 50 ? 2 : 0]);
  const P = (v.far.place_label || []).map(f => ({ n: nm(f.p), d: Math.hypot(...f.l[0][0]) })).filter(q => q.n).sort((a, b) => a.d - b.d); if (P[0]) r.push(['Населённый пункт', `${P[0].n}, ${M(P[0].d)}`]); const S = (v.near.transit_stop_label || []).map(f => Math.hypot(...f.l[0][0])).sort((a, b) => a - b); if (S.length) r.push(['Остановка', M(S[0])]);
  const N = [...(v.far.natural_label || [])].filter(f => f.p.elevation_m > 0).map(f => ({ n: nm(f.p), h: f.p.elevation_m, d: Math.hypot(...f.l[0][0]) })).filter(q => q.n).sort((a, b) => b.h - a.h)[0]; if (N) r.push(['Вершина рядом', `${N.n}, ${N.h} м, ${M(N.d)}`]); return { rows: r, place: P[0]?.n || '' };
}

// ---------- поиск ----------
export async function find(q, near) {
  const c = q.match(/(-?\d{1,3}[.,]\d{2,})\s*[°,; ]+\s*(-?\d{1,3}[.,]\d{2,})/) || q.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/); if (c) { const a = c.slice(1, 3).map(s => +s.replace(',', '.')); if (Math.abs(a[0]) <= 85) return [{ n: `${a[0]}, ${a[1]}`, sub: 'Координаты: широта, долгота', lng: a[1], lat: a[0], pt: 1 }]; }
  const j = await get(`https://api.mapbox.com/geocoding/v5/mapbox.places/${encodeURIComponent(q.replace(/;/g, ' ').slice(0, 120))}.json?language=ru&limit=6${near ? `&proximity=${near.map(v => v.toFixed(3))}` : ''}&access_token=${KEY}`, 'json'); return (j?.features || []).map(f => ({ n: f.text_ru || f.text, sub: (f.place_name_ru || f.place_name || '').split(', ').slice(1).join(', '), lng: f.center[0], lat: f.center[1], bbox: f.bbox, pt: ['address', 'poi'].includes(f.place_type?.[0]) ? 1 : 0 }));
}
