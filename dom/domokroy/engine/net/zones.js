// Районы: чьи участки задевает объект. Участок 64×64 м, номер c:i,j. Те же правила проверяет сервер (dom-net.js)
// Форма района: поле zf участка, 256 знаков 0-f, сетка 32×32 клетки по 2 м, строки по z, старший бит слева. Нет поля: занят весь участок
const fl = x => Math.floor(x / 64), n = x => typeof x === 'number' && Number.isFinite(x);
export const ZF = /^[0-9a-f]{256}$/, bit = (f, u, v) => parseInt(f[v * 8 + (u >> 2)], 16) >> 3 - (u & 3) & 1;
// Задевает ли круг (x, z, r) или прямоугольник [x0, z0, x1, z1] занятую часть участка
const hit = (o, i, j, x0, z0, x1, z1, x, z, r) => { const f = o?.zf; if (typeof f !== 'string' || !ZF.test(f)) return true; const c = (q, a) => Math.max(0, Math.min(31, Math.floor((q - a * 64) / 2))); for (let v = c(z0, j); v <= c(z1, j); v++) for (let u = c(x0, i); u <= c(x1, i); u++) { if (!bit(f, u, v)) continue; if (x == null) return true; const a = i * 64 + u * 2, b = j * 64 + v * 2, dx = x - Math.max(a, Math.min(a + 2, x)), dz = z - Math.max(b, Math.min(b + 2, z)); if (dx * dx + dz * dz <= r * r) return true; } return false; };
const ring = (x, z, r, S, at) => { r = Math.min(Math.max(0, r), 400); for (let i = fl(x - r); i <= fl(x + r); i++) for (let j = fl(z - r); j <= fl(z + r); j++) { const c = i + ',' + j; if (!S.has(c) && (!at || hit(at(c), i, j, x - r, z - r, x + r, z + r, x, z, r))) S.add(c); } };
// at(номер) → участок; без него форма не учитывается
// f: изменённые клетки куска v:, проверяются только они
export function cellsOf(id, o, at, f) {
  const S = new Set(); let m = /^[vd]:(-?\d+),(-?\d+),(-?\d+)$/.exec(id); if (m) { const a = +m[1], b = +m[3], i = Math.floor(a / 8), j = Math.floor(b / 8), c = i + ',' + j; const K = f && Object.keys(f).filter(k => /^\d{1,3}$/.test(k)), q = at?.(c); if (!at || (K?.length ? K.some(k => hit(q, i, j, a * 8 + (k & 7), b * 8 + (k >> 3 & 7), a * 8 + (k & 7) + .9, b * 8 + (k >> 3 & 7) + .9)) : hit(q, i, j, a * 8, b * 8, a * 8 + 7.9, b * 8 + 7.9))) S.add(c); return S; } m = /^c:(-?\d+),(-?\d+)$/.exec(id); if (m) { S.add(+m[1] + ',' + +m[2]); return S; } if (!o) return S;
  if (Array.isArray(o.pts)) for (const q of o.pts.slice(0, 400)) { if (Array.isArray(q) && n(q[0]) && n(q[1])) ring(q[0], q[1], (n(o.w) ? o.w : 0) / 2, S, at); } else if (Array.isArray(o.p) && n(o.p[0]) && n(o.p[2])) ring(o.p[0], o.p[2], n(o.R) ? o.R : n(o.w) && n(o.l) ? Math.max(o.w, o.l) / 2 : Array.isArray(o.size) && n(o.size[0]) && n(o.size[2]) ? Math.max(o.size[0], o.size[2]) / 2 * (n(o.s) ? o.s : 1) : 0, S, at); return S;
}
export const cellsAt = (x, z, r = 0, at) => { const S = new Set(); ring(x, z, r, S, at); return S; };
// Сколько клеток по 2 м занято: целый участок 1024
export const areaOf = o => typeof o?.zf === 'string' && ZF.test(o.zf) ? [...o.zf].reduce((a, c) => a + [0, 1, 1, 2, 1, 2, 2, 3, 1, 2, 2, 3, 2, 3, 3, 4][parseInt(c, 16)], 0) : 1024;
// Что правка меняет в куске v:: put заменяет кусок целиком, patch только названные клетки. s<номер> плавность той же клетки (kisti.md)
export const diff = (id, k, d, cur) => { if (!id.startsWith('v:') || !d) return null; const r = {}; for (const x of Object.keys(k === 'put' ? { ...cur, ...d } : d)) { const m = /^s?(\d{1,3})$/.exec(x); if (m && (d[x] ?? null) !== (cur?.[x] ?? null)) r[m[1]] = 1; } return r; };
