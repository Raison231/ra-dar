// Районы: чьи участки задевает объект. Участок 64×64 м, номер c:i,j. Те же правила проверяет сервер (dom-net.js)
const fl = x => Math.floor(x / 64), n = x => typeof x === 'number' && Number.isFinite(x);
const ring = (x, z, r, S) => { r = Math.min(Math.max(0, r), 400); for (let i = fl(x - r); i <= fl(x + r); i++) for (let j = fl(z - r); j <= fl(z + r); j++) S.add(i + ',' + j); };
export function cellsOf(id, o) {
  const S = new Set(); let m = /^[vd]:(-?\d+),(-?\d+),(-?\d+)$/.exec(id); if (m) { S.add(Math.floor(+m[1] / 8) + ',' + Math.floor(+m[3] / 8)); return S; } m = /^c:(-?\d+),(-?\d+)$/.exec(id); if (m) { S.add(+m[1] + ',' + +m[2]); return S; } if (!o) return S;
  if (Array.isArray(o.pts)) for (const q of o.pts.slice(0, 400)) { if (Array.isArray(q) && n(q[0]) && n(q[1])) ring(q[0], q[1], (n(o.w) ? o.w : 0) / 2, S); } else if (Array.isArray(o.p) && n(o.p[0]) && n(o.p[2])) ring(o.p[0], o.p[2], n(o.R) ? o.R : n(o.w) && n(o.l) ? Math.max(o.w, o.l) / 2 : Array.isArray(o.size) && n(o.size[0]) && n(o.size[2]) ? Math.max(o.size[0], o.size[2]) / 2 * (n(o.s) ? o.s : 1) : 0, S); return S;
}
export const cellsAt = (x, z, r = 0) => { const S = new Set(); ring(x, z, r, S); return S; };
