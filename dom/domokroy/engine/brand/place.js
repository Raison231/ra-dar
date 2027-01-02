// Где на здании висит вывеска: без three.js, всё в метрах здания (перед +Z, ноль на земле в середине).
// Щит: { c: [x, y, z] середина лица, r поворот вокруг Y, w, h, d толщина, k: 'wall' | 'pylon' | 'roof' | 'post', foot? низ опор }
const S = .001;
export const SIZES = [1, 1.35, 1.75], ROOF = 1, POST = 2, IDOK = /^u\d{1,12}-[0-9a-f]{8}$/;
const yaw = n => Math.atan2(n[0], n[2]);
// Прежняя вывеска фасада: коробка из деталей «ВВС», щит закрывает её целиком вместе с буквами
function old(parts, c) {
  const L = []; for (const p of parts) {
    if (p.code !== 'ВВС' && p.code !== 'ПЛН') continue; const g = p.g, q = g.loops[0], W = q[2][0] - q[0][0], H = q[2][1] - q[0][1], at = (a, b, z) => [0, 1, 2].map(i => (g.o[i] + g.X[i] * a + g.Y[i] * b + g.Z[i] * z - (i === 0 ? c[0] : i === 2 ? c[1] : 0)) * S);
    if (p.code === 'ПЛН') { L.push({ k: 'pylon', c: at(W / 2, H - 1000, 90 + 90 + 20), r: yaw(g.Z), w: 1.28, h: 1.04, d: .09 }); continue; }
    const hk = +(/высота (\d+)/.exec(p.name) || [])[1] || 400; L.push(H > 40 ? { k: 'wall', c: at(W / 2, H / 2, 180), r: yaw(g.Z), w: W * S, h: H * S, d: .23 } : { k: 'wall', c: at(W / 2, hk * .38, 186), r: yaw(g.Z), w: W * S, h: hk * 1.2 * S, d: .23 });
  } return L;
}
// Самая дальняя к зрителю точка по лучу: arr это массивы треугольников в метрах, ax ось луча ('z' вперёд, 'y' вверх)
function reach(arrs, pts, ax) {
  const [u, v, w] = ax === 'z' ? [0, 1, 2] : [0, 2, 1], out = pts.map(() => -1e9);
  for (const P of arrs) for (let i = 0; i < P.length; i += 9) {
    const ax0 = P[i + u], ay = P[i + v], bx = P[i + 3 + u], by = P[i + 3 + v], cx = P[i + 6 + u], cy = P[i + 6 + v]; const x0 = Math.min(ax0, bx, cx), x1 = Math.max(ax0, bx, cx), y0 = Math.min(ay, by, cy), y1 = Math.max(ay, by, cy);
    for (let k = 0; k < pts.length; k++) { const [x, y] = pts[k]; if (x < x0 || x > x1 || y < y0 || y > y1) continue; const D = (by - cy) * (ax0 - cx) + (cx - bx) * (ay - cy); if (Math.abs(D) < 1e-12) continue; const a = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / D, b = ((cy - ay) * (x - cx) + (ax0 - cx) * (y - cy)) / D, e = 1 - a - b; if (a < -1e-6 || b < -1e-6 || e < -1e-6) continue; const z = a * P[i + w] + b * P[i + 3 + w] + e * P[i + 6 + w]; if (z > out[k]) out[k] = z; }
  } return out;
}
// Отрезок сплошного здания вокруг точки: идём в обе стороны по линии, пока есть крыша или стена. Нужен, когда в записи мира несколько построек сразу
function span(hit, W) { const st = .3, n = Math.ceil(W / st), P = []; for (let i = -n; i <= n; i++) P.push(i * st); const H = hit(P); let a = n, b = n; if (!H[n]) return null; while (a > 0 && H[a - 1]) a--; while (b < 2 * n && H[b + 1]) b++; return [P[a] - st / 2, P[b] + st / 2]; }
// Все щиты здания. size [ш, в, г] м; ratio ширина к высоте у содержимого; more: ROOF | POST; s размер 0..2
export function spots({ parts, c = [0, 0], arrs, size, ratio = 3, more = 0, s = 0 }) {
  const L = old(parts || [], c), k = SIZES[s] || 1, [W, , D] = size, A = arrs || []; const wall = L.find(q => q.k === 'wall');
  if (wall) { const h = Math.max(wall.h, .55) * k, w = Math.max(wall.w * (k > 1 ? Math.min(k, 1.2) : 1), h * Math.min(ratio, 4)); wall.c[1] += (h - wall.h) / 2; wall.h = h; wall.w = Math.min(w, Math.max(wall.w, W * .96)); }
  else { // над входом: вперёд всего, что выступает, чтобы щит не утонул в стене и навесе
    const xs = []; for (let x = -W / 2 + .15; x < W / 2; x += .3) xs.push(x); const R = [-.3, 0, .3].map(q => reach(A, xs.map(x => [x, D * q]), 'y')), Z = xs.map((x, i) => R.some(r => r[i] > 1.8)), G = []; // крыши сверху: стекло и двери отрезок не рвут
     xs.forEach((x, i) => Z[i] && (Z[i - 1] ? G.at(-1)[1] = x : G.push([x, x]))); const q = G.sort((a, b) => b[1] - b[0] - a[1] + a[0])[0], own = q ? q[1] - q[0] + .3 : W, X = q && own < W * .8 ? (q[0] + q[1]) / 2 : 0;
    const h = .62 * k, w = Math.min(h * ratio, own * .8), y = Math.min(2.75 + h / 2, Math.max(2.3, size[1] - h / 2)), P = []; for (const a of [-.48, -.24, 0, .24, .48]) for (const b of [-.45, 0, .45]) P.push([X + a * w, y + b * h]); const z = Math.max(...reach(A, P, 'z')); L.push({ k: 'wall', c: [X, y, (z > -1e8 ? z : D / 2) + .16], r: 0, w, h, d: .12 });
  }
  const f = L.find(q => q.k === 'wall'), n = [Math.sin(f.r), Math.cos(f.r)];
  const b = f.c[0], e = f.c[2] - n[1] * 1.1, x0 = b - n[0] * 1.1, sp = more && A.length ? span(Q => reach(A, Q.map(t => [x0 + t * n[1], e - t * n[0]]), 'y').map(y => y > 1.8), W) : null, B = sp ? Math.min(W, sp[1] - sp[0]) : W;
  if (more & ROOF) { const h = Math.max(.9, Math.min(2.2, B / 7)) * k, w = Math.min(h * ratio, B * 1.05), P = [-.45, -.2, 0, .2, .45].map(a => [x0 + a * w * n[1], e - a * w * n[0]]), T = reach(A, P, 'y'), top = Math.max(...T, f.c[1] + f.h / 2), lo = Math.min(...T.filter(v => v > -1e8), top); L.push({ k: 'roof', c: [x0, top + .25 + h / 2, e], r: f.r, w, h, d: .14, foot: lo - .1 }); }
  if (more & POST) { const h = 1.5 * k, w = h * Math.max(.9, Math.min(1.8, ratio)), side = W / 2 + w / 2 + .8; let c = [side * Math.cos(f.r), 3.1 + h / 2, D / 2 + 1.2]; if (sp && B < W * .8) { // рядом со своим зданием, если там свободно
      const t = sp[1] + w / 2 + .8, x = x0 + t * n[1] + n[0] * 2.3, z = e - t * n[0] + n[1] * 2.3; if (reach(A, [-.5, -.25, 0, .25, .5].map(a => [x + a * w * n[1], z - a * w * n[0]]), 'y').every(y => y < 1)) c = [x, c[1], z]; }
    L.push({ k: 'post', c, r: f.r, w, h, d: .22, foot: -1.5 }); }
  return L;
}
// Что из записи мира показываем: чужие и битые номера отбрасываем
export const pick = o => typeof o?.br === 'string' && IDOK.test(o.br) ? { id: o.br, more: (o.bra | 0) & 3, s: Math.max(0, Math.min(2, o.brs | 0)) } : null;
export const isMine = (id, u) => !!u && IDOK.test(id || '') && id.startsWith(`u${u.id}-`);
