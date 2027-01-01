// Пространство дома для обстановки: этажи, комнаты, террасы, стены, двери и окна вычисляются из деталей build(P).
// Поэтому режим работает с любым домом: купол, юрта, сруб, вилла по комнатам. Все размеры в мм, мировые координаты.
import { noFloor } from '../tall.js';
import { ALIAS } from './biz-names.js';
import { solid, section } from '../geom.js';
import { FAMS, OPENINGS } from '../catalog.js';
import { roomsOf, hasRooms, hasBase, baseH } from '../rooms.js';
import { roomAt as drawRoom, isIn as drawIn } from '../draw/model.js';

export const C = 100;                                          // клетка сетки
export const BANDS = [120, 350, 650, 950, 1300, 1700, 2100, 2500]; // высоты сечений над полом
const isSite = m => !!FAMS[m.fam]?.site;
const yr = p => { let a = 1e9, b = -1e9; for (const v of solid(p.g).verts) { if (v[1] < a) a = v[1]; if (v[1] > b) b = v[1]; } return [a, b]; };
const skip = p => p.inside || p.sh || p.layer === 'insul';

// Горизонтальные верхние грани детали: [y, [[x,z],...]]
function tops(p) { const S = solid(p.g), out = []; for (const f of S.faces) { const l = f[0].map(i => S.verts[i]); let n = [0, 0, 0]; for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); } const L = Math.hypot(...n) || 1; if (Math.abs(n[1]) / L < .995) continue; const y = l.reduce((s, v) => s + v[1], 0) / l.length; out.push([y, l.map(v => [v[0], v[2]]), Math.abs(n[1]) / 2e6]); } if (!out.length) return out; const m = Math.max(...out.map(o => o[0])); return out.filter(o => o[0] > m - 1); }

// Уровни чистого пола каждого дома: большая площадка, над которой нет другой ближе 1,7 м
function floorsOf(parts, B, m) {
  const H = new Map(); for (const p of parts) { if (!['floor', 'found', 'finish'].includes(p.layer) && p.kind !== 'pour') continue; if (p.kind === 'bar' && p.layer === 'found') continue; for (const [y, , a] of tops(p)) { const k = Math.round(y / 10) * 10; H.set(k, (H.get(k) || 0) + a); } }
  let L = [...H].filter(q => q[1] > 2.5).sort((a, b) => a[0] - b[0]); const mx = Math.max(0, ...L.map(q => q[1])); L = L.filter(q => q[1] > mx * .22);
  const out = []; for (const [y] of L) { if (out.length && y - out[out.length - 1] < 1700) out[out.length - 1] = y; else out.push(y); }
  if (!out.length) out.push(m.y || 0); const n = ['house', 'draw'].includes(m.fam) ? Math.max(1, m.p.floors || 1) : 1; // подвал ниже пола дома на этаж: обстановка в него не ставится
  const up = out.filter(y => y > (m.y || 0) - 900); return (up.length ? up : out).slice(0, n);
}

export function space(B, P) {
  const T = B.T, house = P.mods.map((m, i) => ({ m, i, at: B.mods[i]?.at || m })).filter(q => !isSite(q.m) && q.m.fam !== 'path' && !['deck', 'gazebo', 'canopy', 'platform', 'pier', 'bridge', 'tub'].includes(q.m.fam));
  const by = new Map(); for (const p of B.parts) { if (skip(p)) continue; if (!by.has(p.mod)) by.set(p.mod, []); by.get(p.mod).push(p); }
  const FL = {}; let nl = 1; for (const q of house) { const f = floorsOf(by.get(q.i) || [], B, q.at); FL[q.i] = f; nl = Math.max(nl, f.length); }
  const bl = house.some(q => hasRooms(q.m) && hasBase(q.m.p)) ? nl++ : -1; if (bl > 0) for (const q of house) if (hasRooms(q.m) && hasBase(q.m.p)) { FL[q.i].length = bl; FL[q.i][bl] = (q.at.y || 0) - baseH(q.m.p); } // подвал: последний уровень
  const base = Math.min(...Object.values(FL).map(f => f[0]), 1e9); const y0 = base > 1e8 ? 0 : base;
  // границы сетки: дома и всё, что стоит рядом
  let bx = [1e9, 1e9, -1e9, -1e9]; for (const [mi, l] of by) { if (isSite(P.mods[mi]) && P.mods[mi].fam !== 'deck') continue; for (const p of l) for (const v of solid(p.g).verts) { bx[0] = Math.min(bx[0], v[0]); bx[1] = Math.min(bx[1], v[2]); bx[2] = Math.max(bx[2], v[0]); bx[3] = Math.max(bx[3], v[2]); } }
  if (bx[0] > bx[2]) bx = [-3e3, -3e3, 3e3, 3e3]; const PAD = 5000; bx = [bx[0] - PAD, bx[1] - PAD, bx[2] + PAD, bx[3] + PAD]; const nx = Math.ceil((bx[2] - bx[0]) / C), nz = Math.ceil((bx[3] - bx[1]) / C), N = nx * nz, ix = x => Math.floor((x - bx[0]) / C), iz = z => Math.floor((z - bx[1]) / C), cell = (x, z) => { const i = ix(x), j = iz(z); return i < 0 || j < 0 || i >= nx || j >= nz ? -1 : j * nx + i; };
  const levels = []; for (let f = 0; f < nl; f++) levels.push(level(f));
  return { levels, T, bx, nx, nz, FL };

  function level(f) {
    const rf = f === bl ? -1 : f, BL = f === bl; // этаж в описании дома: у подвала -1
    const yOf = {}; for (const q of house) if (FL[q.i][f] != null) yOf[q.i] = FL[q.i][f]; const Y = f ? Math.min(...Object.values(yOf)) : y0;
    // отрезки сечений: стены, перегородки, лестницы, колонны
    const segs = [], doors = [], wins = [], up = new Float32Array(N).fill(-1e9), wall = new Uint8Array(N);
    const fillTop = (poly, y) => { let a = 1e9, b = -1e9; for (const q of poly) { a = Math.min(a, q[1]); b = Math.max(b, q[1]); } for (let j = Math.max(0, iz(a)); j <= Math.min(nz - 1, iz(b)); j++) { const z = bx[1] + (j + .5) * C, X = []; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; if ((p[1] > z) !== (q[1] > z)) X.push(p[0] + (q[0] - p[0]) * (z - p[1]) / (q[1] - p[1])); } X.sort((p, q) => p - q); for (let k = 0; k + 1 < X.length; k += 2) for (let i = Math.max(0, Math.ceil((X[k] - bx[0]) / C - .75)); i <= Math.min(nx - 1, Math.floor((X[k + 1] - bx[0]) / C - .25)); i++) { const c = j * nx + i; if (y > up[c]) up[c] = y; } } };
    for (const [mi, l] of by) { const m = P.mods[mi], fy = yOf[mi] ?? (isSite(m) || !FL[mi] ? (f ? null : Y) : null); if (fy == null) continue;
      for (const p of l) { const [a, b] = yr(p); if (a > fy + 2600 || b < fy - 2600) continue;
        if (['floor', 'deck', 'found', 'site', 'finish'].includes(p.layer) || p.kind === 'pour') for (const [y, poly] of tops(p)) if (y < fy + 90) fillTop(poly, y);
        if (p.layer === 'open' && b > fy + 200) opening(p, fy, a, b);
        if (b > fy + 110) BANDS.forEach((h, k) => { const y = fy + h; if (y <= a || y >= b) return; for (const [s, t] of section(p.g, { p: [0, y, 0], n: [0, 1, 0] })) segs.push([s[0], s[2], t[0], t[2], 1 << k]); }); } }
    // проёмы без двери
    for (const q of house) ((q.m.fam === 'draw' ? q.at : q.m).openings || []).forEach(o => { if ((o.floor || 0) !== rf) return; const O = OPENINGS[o.type]; if (O?.k !== 'hole') return; const w = B.walls.find(w => w.mod === q.i && w.side === o.wall && (w.floor || 0) === rf); if (w) doors.push({ x: w.O[0] + w.U[0] * o.u, z: w.O[2] + w.U[2] * o.u, ux: w.U[0], uz: w.U[2], w: o.w || O.w, open: 1 }); });
    function opening(p, fy, a, b) { if (!['ДВ', 'ОК', 'СТП'].includes(p.code)) return; const V = solid(p.g).verts, c = V.reduce((s, v) => [s[0] + v[0] / V.length, s[1] + v[2] / V.length], [0, 0]); let d = 0, u = [1, 0]; for (const v of V) for (const w of V) { const q = Math.hypot(v[0] - w[0], v[2] - w[2]); if (q > d) { d = q; u = [(w[0] - v[0]) / q, (w[2] - v[2]) / q]; } } const nm = OPENINGS[p.op?.type], o = { x: c[0], z: c[1], ux: u[0], uz: u[1], w: nm ? p.op.w || nm.w : d, sill: Math.max(0, a - fy), top: b - fy }; if (nm) { const w = B.walls.find(w => w.mod === p.mod && w.side === p.op.wall && (w.floor || 0) === (p.op.floor || 0)); if (w) { o.ux = w.U[0]; o.uz = w.U[2]; } }
      if (p.code === 'ДВ') { if (a < fy + 400 && !doors.some(q => Math.hypot(q.x - o.x, q.z - o.z) < 200)) doors.push(o); if (p.mat === 'win' && b - a > 1500) wins.push({ ...o, door: 1 }); } else if (b < fy + 4000) wins.push(o); }
    // пространственный указатель отрезков
    const HC = 500, hash = new Map(), hi = v => Math.floor(v / HC), hj = hi, hk = (i, j) => (i + 5e4) * 1e5 + j + 5e4, put = (s, k) => { const x0 = hi(Math.min(s[0], s[2])), x1 = hi(Math.max(s[0], s[2])), z0 = hj(Math.min(s[1], s[3])), z1 = hj(Math.max(s[1], s[3])); for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const q = hk(i, j); let l = hash.get(q); if (!l) hash.set(q, l = []); l.push(k); } }; segs.forEach(put);
    const mark = new Uint32Array(segs.length); let turn = 0; const near = (a, b, c, d) => { const S = [], x1 = hi(c), z1 = hj(d); if (++turn > 4e9) { mark.fill(0); turn = 1; } for (let i = hi(a); i <= x1; i++) for (let j = hj(b); j <= z1; j++) { const l = hash.get(hk(i, j)); if (l) for (let n = 0; n < l.length; n++) { const k = l[n]; if (mark[k] !== turn) { mark[k] = turn; S.push(k); } } } return S; };
    // стены на высоте 0,95 и 1,3 м закрывают клетки
    const wm = 1 << 3 | 1 << 4; for (const s of segs) if (s[4] & wm) { const L = Math.hypot(s[2] - s[0], s[3] - s[1]), n = Math.ceil(L / 40) || 1; for (let i = 0; i <= n; i++) { const c = cell(s[0] + (s[2] - s[0]) * i / n, s[1] + (s[3] - s[1]) * i / n); if (c >= 0) wall[c] = 1; } }
    // улица заливается от края
    const lab = new Int32Array(N), st = new Int32Array(N); const fill = (s, v, ok) => { let n = 0, sp = 0; st[sp++] = s; lab[s] = v; while (sp) { const c = st[--sp]; n++; const i = c % nx; for (const d of [i ? c - 1 : -1, i < nx - 1 ? c + 1 : -1, c - nx, c + nx]) if (d >= 0 && d < N && !lab[d] && !wall[d] && ok(d)) { lab[d] = v; st[sp++] = d; } } return n; }; fill(0, -1, () => true);
    const rooms = [], room = new Int16Array(N); let v = 1; const comps = [];
    for (let c = 0; c < N; c++) if (!lab[c] && !wall[c]) { const k = ++v, n = fill(c, k, () => true); if (n * C * C / 1e6 > 1) comps.push(k); }
    // полость стены комнатой не считается: нужна клетка, вокруг которой свободно 0,35 м
    const wide = new Set(); for (let j = 4; j < nz - 4; j++) for (let i = 4; i < nx - 4; i++) { const c = j * nx + i, k = lab[c]; if (k < 2 || wide.has(k)) continue; let ok = 1; for (let a = -3; a <= 3 && ok; a++) for (let b = -3; b <= 3; b++) if (lab[c + a * nx + b] !== k) { ok = 0; break; } if (ok) wide.add(k); }
    const good = new Set(comps.filter(k => wide.has(k))), add = r => { rooms.push(r); return rooms.length; }, key = new Map();
    const HR = house.filter(q => yOf[q.i] != null).map(q => { const a = -(q.at.rot || 0) * Math.PI / 180, R = hasRooms(q.m) ? roomsOf(q.m.p).filter(r => r.f === rf) : null, p = q.m.p; return { q, R, loc: (x, z) => { const dx = x - q.at.x, dz = z - q.at.z, c = Math.cos(a), s = Math.sin(a); return [dx * c + dz * s + (p.W || 0) / 2, -dx * s + dz * c + (p.L || 0) / 2]; } }; });
    const own = (x, z) => { let best = null, bd = 1e18; for (const h of HR) { const [u, w] = h.loc(x, z), p = h.q.m.p, d = p.W ? Math.hypot(Math.max(0, -u, u - p.W), Math.max(0, -w, w - p.L)) : Math.max(0, Math.hypot(u, w) - (p.R || p.edge || 2500)); if (d < bd) { bd = d; best = [h, u, w]; } } return best; };
    // замкнутый перилами кусок снаружи контура дома — балкон или терраса, а не комната
    const cin = {}; for (let c = 0; c < N; c++) { const k = lab[c]; if (!good.has(k)) continue; const x = bx[0] + (c % nx + .5) * C, z = bx[1] + (Math.floor(c / nx) + .5) * C, o = own(x, z), q = cin[k] ||= [0, 0]; q[0]++; if (o) { const p = o[0].q.m.p; if (o[0].q.m.fam === 'draw' ? drawIn(p, rf, o[1], o[2]) : o[0].q.m.fam !== 'house' || o[1] > 0 && o[1] < p.W && o[2] > 0 && o[2] < p.L) q[1]++; } }
    const usesOf = q => ({ bath: 'sauna', kids: 'kids', cafe: 'dine', yoga: 'gym' })[q.m.use] || (q.m.use && q.m.use !== 'none' ? q.m.use : null);
    // переход между домами: не комната, мебель там не стоит; у круглых домов вход из него без двери, проход держим свободным
    const LK = []; if (!f) for (const m of B.mods) { const l = m?.at, r = l?.fam === 'link' && l.R; if (!r?.A?.P || !r?.B?.P) continue; const e = [[r.A, r.a], [r.B, r.b]].map(([e, h]) => { const k = h?.mouth?.[l.id]; if (!k || e.az == null) return e.P; const sx = Math.sin(e.az), sz = Math.cos(e.az), q = [e.P[0] + sx * k.zIn, e.P[1] + sz * k.zIn]; doors.push({ x: q[0], z: q[1], ux: sz, uz: -sx, w: r.w || 1200, open: 1 }); return q; }), dx = e[1][0] - e[0][0], dz = e[1][1] - e[0][1], L = Math.hypot(dx, dz); if (L > 100) LK.push({ p: e[0], ux: dx / L, uz: dz / L, L, w: (r.w || 1200) / 2 + 150 }); }
    const inLink = (x, z) => LK.some(l => { const a = (x - l.p[0]) * l.ux + (z - l.p[1]) * l.uz; return a > 0 && a < l.L && Math.abs((z - l.p[1]) * l.ux - (x - l.p[0]) * l.uz) < l.w; });
    for (let c = 0; c < N; c++) { const k = lab[c]; if (!good.has(k)) continue; const x = bx[0] + (c % nx + .5) * C, z = bx[1] + (Math.floor(c / nx) + .5) * C, o = inLink(x, z) ? null : own(x, z); if (!o) continue; const [h, u, w] = o, id = h.q.m.id;
      let kk, mk; if (cin[k][1] < cin[k][0] * .3) { kk = `${id}:${f}:b${k}`; mk = () => ({ n: f ? 'Балкон' : 'Терраса', u: 'terrace', out: 1 }); } else if (h.q.m.fam === 'draw') { const r = drawRoom(h.q.m.p, rf, u, w); if (!r || !drawIn(h.q.m.p, rf, u, w)) continue; kk = `${id}:${f}:${r.k}`; mk = () => ({ n: r.n, u: ALIAS[r.u] || r.u || 'hall', drw: 1 }); } else if (h.R) { const p = h.q.m.p, U = Math.min(p.W - 1, Math.max(1, u)), W = Math.min(p.L - 1, Math.max(1, w)), r = h.R.find(r => U >= r.x && U < r.x + r.w && W >= r.z && W < r.z + r.d); if (!r || noFloor(h.q.m, rf, U, W)) continue; kk = `${id}:${f}:${h.R.indexOf(r)}`; mk = () => ({ n: r.n, u: ALIAS[r.u] || r.u || 'hall' }); } else { kk = `${id}:${f}:c${k}`; mk = () => ({ n: '', u: null, whole: 1, pre: usesOf(h.q) }); }
      if (!key.has(kk)) key.set(kk, add({ key: kk, mod: h.q.i, f, y: yOf[h.q.i], n0: 0, sx: 0, sz: 0, b: [1e9, 1e9, -1e9, -1e9], ...mk() })); const ri = key.get(kk), r = rooms[ri - 1]; room[c] = ri; r.n0++; r.sx += x; r.sz += z; r.b = [Math.min(r.b[0], x - C / 2), Math.min(r.b[1], z - C / 2), Math.max(r.b[2], x + C / 2), Math.max(r.b[3], z + C / 2)]; }
    // терраса: настил снаружи рядом с уровнем пола
    const seen = new Uint8Array(N), deckOk = c => lab[c] === -1 && up[c] > Y - 900 && up[c] > (T ? T.h(bx[0] + (c % nx + .5) * C, bx[1] + (Math.floor(c / nx) + .5) * C) : 0) + 60 && !wall[c];
    for (let c = 0; c < N; c++) if (!seen[c] && !room[c] && deckOk(c)) { const l = [], q = [c]; seen[c] = 1; while (q.length) { const a = q.pop(); l.push(a); for (const d of [a - 1, a + 1, a - nx, a + nx]) if (d >= 0 && d < N && !seen[d] && deckOk(d) && Math.abs(up[d] - up[a]) < 60) { seen[d] = 1; q.push(d); } } if (l.length < 260) continue; { let a = 1e9, b = -1e9, c0 = 1e9, d = -1e9; for (const q of l) { const i = q % nx, j = Math.floor(q / nx); a = Math.min(a, i); b = Math.max(b, i); c0 = Math.min(c0, j); d = Math.max(d, j); } if (Math.min(b - a, d - c0) < 5) continue; } /* ступень входа не терраса */ const r = { key: '', f, out: 1, n: f ? 'Балкон' : 'Терраса', u: 'terrace', n0: 0, sx: 0, sz: 0, b: [1e9, 1e9, -1e9, -1e9], y: 0 }; const id = add(r); for (const a of l) { const x = bx[0] + (a % nx + .5) * C, z = bx[1] + (Math.floor(a / nx) + .5) * C; room[a] = id; r.n0++; r.sx += x; r.sz += z; r.y += up[a]; r.b = [Math.min(r.b[0], x - C / 2), Math.min(r.b[1], z - C / 2), Math.max(r.b[2], x + C / 2), Math.max(r.b[3], z + C / 2)]; } r.y /= r.n0; const o = own(r.sx / r.n0, r.sz / r.n0); r.mod = o ? o[0].q.i : 0; r.key = `${o ? o[0].q.m.id : 'x'}:${f}:t${rooms.filter(q => q.out && q.mod === r.mod).length}`; }
    for (let i = rooms.length; i--;) if (rooms[i].n0 < 100) rooms[i].bad = 1; const cnt = {}; const LV = { f, ...(BL ? { base: 1, n: 'Подвал' } : {}), Y, yOf, segs, doors, wins, up, wall, lab, room, rooms, near, cell, cx: i => bx[0] + (i % nx + .5) * C, cz: i => bx[1] + (Math.floor(i / nx) + .5) * C, nx, nz, bx };
    for (const r of rooms) { if (r.bad) continue; r.area = r.n0 * C * C / 1e6; r.cx = r.sx / r.n0; r.cz = r.sz / r.n0; r.min = Math.min(r.b[2] - r.b[0], r.b[3] - r.b[1]); r.ceil = ceil(LV, r); if (!r.ceil && !r.out) { r.out = 1; r.n = f ? 'Балкон' : 'Терраса'; r.u = 'terrace'; } if (r.out && P.mods[r.mod]?.fam === 'tipi') { r.n = 'Внутри'; r.u = 'sleep'; } if (!r.n) { r.n = r.whole && !r.pre ? r.area < 7 ? 'Комната' : nl > 1 && f ? 'Верхний этаж' : 'Общая комната' : { sauna: 'Баня', sleep: 'Спальня', live: 'Гостиная', kitchen: 'Кухня', dine: 'Кафе', work: 'Мастерская', kids: 'Детская', gym: 'Зал' }[r.pre] || 'Комната'; r.u = r.pre || (r.whole ? r.area < 7 ? 'work' : f ? 'sleep' : 'studio' : 'hall'); } cnt[r.n] = (cnt[r.n] || 0) + 1; if (cnt[r.n] > 1) r.n += ' ' + cnt[r.n]; }
    LV.list = rooms.filter(r => !r.bad).sort((a, b) => !!a.out - !!b.out || b.area - a.area); return LV;
  }
  // высота потолка над серединой комнаты; 0 — крыши нет, это улица
  function ceil(LV, r) { if (r.out) return 0; let h = 1e9, cov = 0; const pts = [[r.cx, r.cz], ...[[-1, 0], [1, 0], [0, -1], [0, 1]].map(([a, b]) => [r.cx + a * (r.b[2] - r.b[0]) / 4, r.cz + b * (r.b[3] - r.b[1]) / 4])];
    for (const p of by.get(r.mod) || []) { if (['open', 'clad', 'deck', 'site', 'found'].includes(p.layer)) continue; const a = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; for (const v of solid(p.g).verts) for (let i = 0; i < 3; i++) { a[i] = Math.min(a[i], v[i]); a[i + 3] = Math.max(a[i + 3], v[i]); } if (a[4] < r.y + 1900) continue; pts.forEach(([x, z], i) => { if (a[0] <= x && a[3] >= x && a[2] <= z && a[5] >= z) { cov |= 1 << i; if (!i && a[1] > r.y + 1900) h = Math.min(h, a[1] - r.y); } }); }
    return cov ? h > 9000 ? 2600 : Math.round(h) : 0; }
}

// ---------- проверки места ----------
export const bandMask = (a, b) => { let m = 0; BANDS.forEach((h, i) => { if (h >= a && h <= b) m |= 1 << i; }); return m || 1 << BANDS.reduce((k, h, i) => Math.abs(h - (a + b) / 2) < Math.abs(BANDS[k] - (a + b) / 2) ? i : k, 0); };
// Прямоугольник: центр x,z, размеры w,d, поворот r (радианы, вокруг Y)
export const axes = r => { const c = Math.cos(r), s = Math.sin(r); return { X: [c, -s], Z: [s, c] }; };
export const corners = o => { const { X, Z } = axes(o.r), w = o.w / 2, d = o.d / 2; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => [o.x + X[0] * a + Z[0] * b, o.z + X[1] * a + Z[1] * b]); };
export const boxOf = l => { const b = [1e9, 1e9, -1e9, -1e9]; for (const [x, z] of l) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z); } return b; };
// Стена внутри прямоугольника? eps: насколько можно касаться
export function hitWall(LV, o, a = 0, b = 2000, eps = 12) {
  const { X, Z } = axes(o.r), w = o.w / 2 - eps, d = o.d / 2 - eps, B = boxOf(corners(o)), M = bandMask(a + 20, b - 20); if (w <= 0 || d <= 0) return false;
  for (const k of LV.near(...B)) { const s = LV.segs[k]; if (!(s[4] & M)) continue; const u0 = (s[0] - o.x) * X[0] + (s[1] - o.z) * X[1], v0 = (s[0] - o.x) * Z[0] + (s[1] - o.z) * Z[1], u1 = (s[2] - o.x) * X[0] + (s[3] - o.z) * X[1], v1 = (s[2] - o.x) * Z[0] + (s[3] - o.z) * Z[1]; let t0 = 0, t1 = 1, ok = 1; for (const [p, q, h] of [[u0, u1 - u0, w], [v0, v1 - v0, d]]) { if (Math.abs(q) < 1e-9) { if (Math.abs(p) > h) { ok = 0; break; } } else { let a = (-h - p) / q, b = (h - p) / q; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) { ok = 0; break; } } } if (ok) return true; }
  return false;
}
// Расстояние от точки до стены по направлению для полосы шириной w
export function reach(LV, x, z, dx, dz, w, a, b, max = 6000) {
  const M = bandMask(a, b), px = -dz, pz = dx, h = w / 2 - 15, B = boxOf([[x - px * h, z - pz * h], [x + px * h, z + pz * h], [x - px * h + dx * max, z - pz * h + dz * max], [x + px * h + dx * max, z + pz * h + dz * max]]); let best = max;
  for (const k of LV.near(...B)) { const s = LV.segs[k]; if (!(s[4] & M)) continue; let u0 = (s[0] - x) * px + (s[1] - z) * pz, v0 = (s[0] - x) * dx + (s[1] - z) * dz, u1 = (s[2] - x) * px + (s[3] - z) * pz, v1 = (s[2] - x) * dx + (s[3] - z) * dz; if (u0 > u1) [u0, v0, u1, v1] = [u1, v1, u0, v0]; if (u1 < -h || u0 > h) continue; const at = u => u1 - u0 < 1e-6 ? Math.min(v0, v1) : v0 + (v1 - v0) * (u - u0) / (u1 - u0), c = [at(Math.max(u0, -h)), at(Math.min(u1, h))]; for (const v of c) if (v > -1 && v < best) best = v; } return best;
}
// Пересекаются ли два прямоугольника (с зазором)
export function overlap(p, q, gap = 0) { return !apart(p, q, gap) && !apart(q, p, gap); }
// Разделяет ли их одна из сторон m. Без массивов: расстановка мебели зовёт это миллионы раз
function apart(m, n, gap) {
  const X0 = Math.cos(m.r), Z0 = Math.sin(m.r), X1 = -Z0, c = Math.cos(n.r), s = Math.sin(n.r), w = n.w / 2, d = n.d / 2, hu = m.w / 2 + gap - 2, hv = m.d / 2 + gap - 2, lu = -(m.w / 2) - gap + 2, lv = -(m.d / 2) - gap + 2; let u0 = 1e12, u1 = -1e12, v0 = 1e12, v1 = -1e12;
  for (let i = 0; i < 4; i++) { const a = i === 1 || i === 2 ? w : -w, b = i > 1 ? d : -d, x = n.x + c * a + s * b - m.x, z = n.z + -s * a + c * b - m.z, u = x * X0 + z * X1, v = x * Z0 + z * X0; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
  return u0 > hu || u1 < lu || v0 > hv || v1 < lv;
}
export const roomAt = (LV, x, z) => { const c = LV.cell(x, z); return c < 0 ? null : LV.rooms[LV.room[c] - 1] || null; };
// Высота опоры под точкой: пол комнаты, настил террасы или земля
export function floorAt(S, LV, x, z) { const r = roomAt(LV, x, z); if (r && !r.out) return r.y; const c = LV.cell(x, z), g = S.T ? S.T.h(x, z) : 0; return c >= 0 && LV.up[c] > g ? LV.up[c] : LV.f ? r?.y ?? LV.Y : g; }
export const voidAt = (LV, x, z) => { const c = LV.cell(x, z); return c >= 0 && LV.f > 0 && LV.up[c] < LV.Y - 200 && (LV.lab[c] > 1 || !LV.room[c]); };
