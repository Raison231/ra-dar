// Гаражи при доме: под общей крышей, пристройкой сбоку или сзади, навес. Отдельный гараж ставит раздел «Постройки»
import { mod, OPENINGS, GROUND, WALLS, isSlab } from './catalog.js';
import { build } from './build.js';
import { roomsOf, lay } from './rooms.js';
import { canRooms } from './outbuild/layout.js';
import { buildings, findB, tag } from './buildings.js';
import { toW } from './links.js';
import { poly, push } from './rayon.js';
import { solid } from './geom.js';
import { checks } from './checks.js';

export const GARAGES = { in: { n: 'Под общей крышей', d: 'Дом удлиняется, ворота сбоку, дверь прямо в дом' }, att: { n: 'Пристройка', d: 'Своя плита и плоская крыша, дверь в дом' }, port: { n: 'Навес у дома', d: 'Столбы и крыша, машина под навесом' } };
const dot = (a, b) => a[0] * b[0] + a[2] * b[2], isDoor = o => { const t = OPENINGS[o.type]; return t?.k === 'door' || !!t?.door || o.type === 'hole'; }, w2 = o => (o.w || OPENINGS[o.type]?.w || 900) / 2, r10 = v => Math.round(v / 10) * 10;
const QUIET = new Set(['sleep', 'bathroom', 'wc', 'steam', 'sauna', 'pool', 'stair', 'kids']);
const no = text => ({ ok: false, text });
const busy = (P, q, skip) => P.mods.some(m => !skip.includes(m) && !['path', 'zone', 'link', 'fence', 'grove', 'hill'].includes(m.fam) && !m.on && push(poly(q, 0), poly(m)));
export const hostOf = (P, id) => { const b = (id && findB(P, id)) || buildings(P).find(q => q.main); return b && b.mods.map(i => P.mods[i]).find(m => ['house', 'plan'].includes(m.fam) && !m.on && !m.gar) || null; };
export const garagesOf = (P, h) => P.mods.filter(m => m.gar === h?.id && m.fam !== 'zone').map(m => m.fam === 'canopy' ? 'port' : 'att').concat(h?.p.rooms?.some(r => r.u === 'garage') ? ['in'] : []);

// Подъезд: мощение перед воротами. На склоне не кладём, там нужен проект въезда
function drive(P, h, w, x, z, rot) { if ((P.site?.slope || 0) > 4) return; const q = mod('zone', { rx: w / 2, rz: 2750, shape: 'rect', mat: 'stone', seed: 2 }); q.name = 'Подъезд к гаражу'; q.gar = h.id; q.x = Math.round(x); q.z = Math.round(z); q.rot = (Math.round(rot) + 360) % 360; P.mods.push(q); }

// P меняется на месте. o: { kind: in|att|port, cars: 1|2, host, side }
export function addGarage(P, { kind = 'att', cars = 1, host, side } = {}) {
  const m = hostOf(P, host); if (!m) return no('К этой форме гараж не пристроить: нет прямой стены. Поставьте отдельный в «Постройках».'); cars = +cars === 2 ? 2 : 1;
  if (kind === 'in') { const keep = structuredClone({ p: m.p, openings: m.openings, x: m.x, z: m.z }), i = [P.mods.indexOf(m)], test = () => { const B = build(P, { mods: i }); return { w: B.warnings.filter(w => /перемычк|не хватает|Плита на склоне|пересека/.test(w)).length, c: new Set(checks(P, B).list.filter(c => c.u > 1).map(c => c.name)) }; }, a = test(), r = inside(P, m, cars, side); if (!r.ok) return r; for (const s of [null, { raf: 295 }, { raf: 295, step: 300, steel: 1 }, { raf: 295, step: 300, steel: 2 }]) { if (s) Object.assign(m.p, s); const b = test(); if (b.w <= a.w && [...b.c].every(c => a.c.has(c))) return r; } Object.assign(m, keep); P.mods = P.mods.filter(q => q.gar !== m.id || q.fam !== 'zone'); return no('С гаражом под общей крышей этот дом не проходит расчёт: пролёт или стена не выдерживают. Выберите пристройку.'); }
  const f = kind === 'port' ? port : attach, r = f(P, m, cars, side); if (r.ok) return r; // у дома из корпусов пробуем остальные корпуса
  for (const i of findB(P, m.id)?.mods || []) { const h = P.mods[i]; if (h === m || !h || !['house', 'plan'].includes(h.fam) || h.on || h.gar) continue; const q = f(P, h, cars, side); if (q.ok) return q; } return r;
}
export function dropGarage(P, h) { const G = P.mods.filter(q => q.gar === h.id); P.mods = P.mods.filter(q => q.gar !== h.id); h.openings = h.openings.filter(o => !o.gar); return G.length; }

// Под общей крышей: дом удлиняется назад вдоль конька, пролёт стропил не меняется
function inside(P, m, cars, side) {
  const p = m.p; if (!canRooms(m)) return no('Здесь этажи соединяет своя лестница или стены идут от крыши: под общую крышу гараж не встанет. Выберите пристройку.');
  if (p.rooms?.some(r => r.u === 'garage')) return no('Гараж в доме уже есть.'); if (p.W < 5700) return no(`Дом шириной ${(p.W / 1000).toFixed(1).replace('.', ',')} м: машина не поместится. Расширьте дом до 5,7 м или выберите пристройку.`);
  if (p.tside === 'back' || p.tside === 'all' || p.terrace && p.tside === 'wrap2') return no('Сзади терраса. Выберите пристройку.');
  if ((findB(P, m.id)?.mods.length || 1) > 1) return no('Дом собран из нескольких корпусов: удлинить один нельзя. Выберите пристройку.'); if ((P.site?.slope || 0) > 6 && !isSlab(p.found)) return no('Дом стоит на склоне на сваях, а гаражу под общей крышей нужна плита. Выберите пристройку или навес.');
  const g = cars === 2 ? 6400 : 3800, old = p.rooms?.length ? roomsOf(p).map(({ i, ...r }) => r) : [{ f: 0, n: 'Дом', u: 'live', x: 0, z: 0, w: p.W, d: p.L }], K = m.openings.filter(o => /^wP/.test(o.wall)).map(o => { const s = lay(p).find(q => q.side === o.wall && q.f === (o.floor || 0)); return s && { o, ax: s.ax, c: s.c, f: s.f }; }).filter(Boolean);
  const keep = JSON.stringify([p, m.openings, m.x, m.z]), back = m.openings.filter(o => o.wall === 'back'); let lost = 0, via = '';
  p.rooms = [...old.map(r => ({ ...r, z: r.z + g })), { f: 0, n: cars === 2 ? 'Гараж на две машины' : 'Гараж', u: 'garage', x: 0, z: 0, w: p.W, d: g }]; for (let f = 1; f < (p.floors || 1); f++) p.rooms.push({ f, n: 'Комната над гаражом', u: 'sleep', x: 0, z: 0, w: p.W, d: g });
  p.L += g; for (const a of p.arcs || []) a.cz += g; for (const b of p.bays || []) if (b.side === 'left') b.at += g; for (const w of p.walls || []) if (w.ax === 'x') w.c += g; else { w.a += g; w.b += g; }
  m.openings = m.openings.filter(o => o.wall !== 'back' && !/^wP/.test(o.wall)).map(o => o.wall === 'left' || /^roof-/.test(o.wall) ? { ...o, u: o.u + g } : o); const Q = lay(p), at = (f, ax, c, v) => Q.find(s => s.f === f && s.ax === ax && Math.abs(s.c - c) < 60 && s.a < v && s.b > v);
  for (const k of K) { const u = k.ax === 'x' ? k.o.u : k.o.u + g, s = at(k.f, k.ax, k.ax === 'x' ? k.c + g : k.c, u); if (s) m.openings.push({ ...k.o, wall: s.side, u }); }
  const [x, z] = toW(m, [0, -g / 2]); m.x = Math.round(x); m.z = Math.round(z);
  for (let f = 0; f < (p.floors || 1); f++) { // дверь в дом: там же, где была задняя, иначе в самой проходной комнате
    const N = old.filter(r => r.f === f && r.z < 5), d = back.find(o => (o.floor || 0) === f && isDoor(o) && !QUIET.has(N.find(r => p.W - o.u > r.x && p.W - o.u < r.x + r.w)?.u)), C = N.map(r => ({ r, q: (QUIET.has(r.u) ? 10 : 0) + (r.u === 'hall' ? -3 : 0) + (['tech', 'store', 'wardrobe'].includes(r.u) ? -2 : 0) - r.w / 1e5 })).sort((a, b) => a.q - b.q);
    const xs = d ? [p.W - d.u] : C.flatMap(({ r }) => [.5, .3, .7].map(k => r10(r.x + r.w * k))), cross = Q.filter(s => s.f === f && s.ax === 'z'), clear = v => !cross.some(s => Math.abs(s.c - v) < 650) && v > p.D + 700 && v < p.W - p.D - 700, u = xs.find(v => clear(v) && at(f, 'x', g, v)) ?? xs[0], s = at(f, 'x', g, u); if (!s) { const [a, b, c, e] = JSON.parse(keep); m.p = a; m.openings = b; m.x = c; m.z = e; return no('Не нашлось места для двери в гараж. Выберите пристройку.'); }
    const by = N.find(r => u > r.x && u < r.x + r.w); if (!f && by && QUIET.has(by.u)) via = by.n; m.openings.push({ wall: s.side, u, type: 'di8', floor: f }); lost += back.filter(o => (o.floor || 0) === f && !isDoor(o)).length;
  }
  const free = s => { const q = { ...mod('deck', { W: 5000, L: g }), rot: m.rot }, [a, b] = toW(m, [(s === 'left' ? -1 : 1) * (p.W / 2 + 2600 + (p.eave || 0)), -p.L / 2 + g / 2]); q.x = a; q.z = b; return !busy(P, q, [m]); }, sd = side === 'left' || side === 'right' ? side : free('right') || !free('left') ? 'right' : 'left', uz = z => sd === 'left' ? z : p.L - z, D = p.D;
  for (const c of cars === 2 ? [D + 250 + 1300, g - 300 - 1300] : [(g + D - 100) / 2]) m.openings.push({ wall: sd, u: r10(uz(c)), type: 'dgar', floor: 0 }); m.openings.push({ wall: 'back', u: r10(p.W / 2), type: 'wfr', floor: 0 }); for (let f = 1; f < (p.floors || 1); f++) { const o = { type: 'w12', floor: f }; m.openings.push({ ...o, wall: 'back', u: r10(p.W * .3) }, { ...o, wall: 'back', u: r10(p.W * .7) }); }
  const dv = toW(m, [(sd === 'left' ? -1 : 1) * (p.W / 2 + 2850), -p.L / 2 + g / 2]); drive(P, m, cars === 2 ? 6000 : 3200, dv[0], dv[1], (m.rot || 0) + 90);
  let note = ''; if (!isSlab(p.found) && p.found !== 'basement') { p.found = 'slab'; note += ' Фундамент теперь плита: машине нужен ровный въезд без пандуса.'; } if (lost) note += ` Окна на задней стене (${lost}) убраны: за ней теперь гараж.`;
  if (via) note += ` Вход из гаража пока через помещение «${via}»: других комнат у этой стены нет.`;
  return { ok: true, kind: 'in', i: P.mods.indexOf(m), text: `Гараж ${cars === 2 ? 'на две машины' : 'на машину'} под общей крышей, ${Math.round(p.W * g / 1e6)} м², ворота ${sd === 'left' ? 'слева' : 'справа'}, дверь в дом.${note}` };
}

const SIDES = { left: [-1, 0], right: [1, 0], back: [0, -1] };
// Место у стены: модуль q (ширина вдоль qw, глубина ql) вплотную к стене w дома m. Ворота смотрят туда же, куда фасад, у задней стены вбок
function spots(P, m, B, W, L, side, gap) {
  const mi = P.mods.indexOf(m), out = [], R = m.p.rooms?.length ? roomsOf(m.p) : null, Q = R ? lay(m.p) : [];
  for (const w of B.walls.filter(w => w.mod === mi && !w.floor && !/^wP/.test(w.side))) { const len = (w.u1 ?? 0) - (w.u0 || 0); if (len < 3000) continue; const back = w.side === 'back', n = m.fam === 'plan' ? null : SIDES[w.side]; if (side && w.side !== side || m.fam !== 'plan' && !n) continue;
    const ng = Math.atan2(w.N[0], w.N[2]) * 180 / Math.PI, turnBack = back || m.fam === 'plan' && Math.abs(((ng - (m.rot || 0) + 540) % 360) - 180) > 135; if (m.fam === 'plan' && Math.abs(((ng - (m.rot || 0) + 540) % 360) - 180) < 45) continue;
    // gz: мировое направление ворот вдоль стены. У боковой стены к фасаду, у задней вправо или влево
    const fz = [Math.sin((m.rot || 0) * Math.PI / 180), 0, Math.cos((m.rot || 0) * Math.PI / 180)];
    for (const s of turnBack ? [1, -1] : [Math.sign(dot(w.U, fz)) || 1]) for (let t = 0; t <= Math.max(0, len - 1800); t += 300) { // t: насколько ворота отступают от угла дома
      const front = s > 0 ? (w.u1 ?? len) - t : (w.u0 || 0) + t, mid = front - s * L / 2, rot = Math.atan2(w.U[0] * s, w.U[2] * s) * 180 / Math.PI, c = [0, 2].map(k => w.O[k] + w.U[k] * mid + w.N[k] * (W / 2 + gap)), a = Math.min(front, front - s * L), b = a + L, O = m.openings.filter(o => o.wall === w.side && !(o.floor > 0)), hid = O.filter(o => o.u + w2(o) > a - 100 && o.u - w2(o) < b + 100);
      // дверь в дом ближе к задней стене гаража
      let door = null; for (let k = L - 900; k > L * .45; k -= 100) { const u = front - s * k; if (u < (w.u0 || 0) + (m.p.D || 145) + 650 || u > w.u1 - (m.p.D || 145) - 650) continue; let pen = (L - 900 - k) / 1000; if (GROUND.includes(m.p.form)) { if (Math.abs(u - m.p.W / 2) > 500) continue; } if (R) { const [x, z] = w.side === 'left' ? [1, u] : w.side === 'right' ? [m.p.W - 1, m.p.L - u] : [m.p.W - u, 1], r = R.find(r => !r.f && x > r.x && x < r.x + r.w && z > r.z && z < r.z + r.d); if (!r) continue; if (QUIET.has(r.u)) pen += 8; if (r.u === 'stair') continue; if (r.u === 'hall') pen -= 1; if (Q.some(q => !q.f && (back ? q.ax === 'z' && Math.abs(q.c - x) < 620 : q.ax === 'x' && Math.abs(q.c - z) < 620))) continue; } if (!door || pen < door.pen) door = { u, k, pen }; }
      if (!door) continue; const q = { ...mod('deck', { W, L }), x: c[0], z: c[1], rot }, drive = { ...mod('deck', { W, L: 5000 }), rot, x: c[0] + w.U[0] * s * (L / 2 + 2600), z: c[1] + w.U[2] * s * (L / 2 + 2600) }, bays = (m.p.bays || []).filter(v => v.side === w.side).map(v => ({ u: w.side === 'back' || w.side === 'right' ? (back ? m.p.W : m.p.L) - v.at : v.at, r: v.r || (v.w || 3000) / 2 })), glass = hid.reduce((v, o) => v + (isDoor(o) ? 3 : 1) * w2(o) / 500, 0);
      if (bays.some(v => v.u + v.r > a - 200 && v.u - v.r < b + 200)) continue;
      if (m.p.terrace && ['right', 'left'].includes(w.side) && (m.p.tside === 'wrap' || m.p.tside === 'all' || m.p.tside === 'corner' && w.side === 'right') || m.p.terrace && back && m.p.tside === 'all') continue;
      if (busy(P, q, [m])) continue; out.push({ w, s, c, rot, a, b, front, hid, door, sc: glass * 1.5 + door.pen + Math.abs(t - 600) / 1500 + (turnBack ? 1.5 : 0) + (busy(P, drive, [m]) ? 6 : 0) }); } }
  return out.sort((a, b) => a.sc - b.sc);
}
function attach(P, m, cars, side) {
  if (garagesOf(P, m).includes('att')) return no('Пристроенный гараж уже есть.'); if (m.p.ext?.t > 300) return no('К этой стене гараж не пристроить.');
  const W = cars === 2 ? 6600 : 4200, L = 7200, GAP = 110 + (m.p.ext?.t || 0), B0 = build(P), S = spots(P, m, B0, W, L, side, GAP), q = S[0]; if (!q) return no('У дома нет свободной стены на 7 м. Поставьте отдельный гараж в «Постройках» или выберите навес.');
  const b = findB(P, m.id); if (b) tag(P, b); const like = m.fam === 'house' && !['glulam', 'log', 'brus'].includes(m.p.wall) ? m.p.clad : null, clad = like && like !== 'none' ? like : 'larchV';
  const g = mod('house', { W, L, H: 2800, form: 'flat', eave: 0, over: 0, found: 'slab', clad, tint: m.p.tint || 0, roof: 'membrane', wall: 'frame', D: 145, inner: true, insul: true, step: 400, raf: 245, rooms: [{ f: 0, n: cars === 2 ? 'Гараж на две машины' : 'Гараж', u: 'garage', x: 0, z: 0, w: W, d: L }] }); g.name = 'Гараж'; g.gar = m.id; g.bld = m.bld; g.x = q.c[0]; g.z = q.c[1]; g.rot = (Math.round(q.rot) + 360) % 360;
  const onLeft = q.w.N[0] * Math.cos(q.rot * Math.PI / 180) - q.w.N[2] * Math.sin(q.rot * Math.PI / 180) > 0, wall = onLeft ? 'left' : 'right', far = onLeft ? 'right' : 'left', zd = L - q.door.k, uOf = (w, z) => w === 'left' ? z : L - z; // z от задней стены гаража
  g.openings = [...(cars === 2 ? [1750, W - 1750] : [W / 2]).map(u => ({ wall: 'front', u, type: 'dgar', floor: 0 })), { wall: far, u: uOf(far, L * .45), type: 'wfr', floor: 0 }, { wall: 'back', u: W / 2, type: 'wfr', floor: 0 }];
  P.mods.push(g); let B = build(P); const mi = P.mods.indexOf(m), gi = P.mods.indexOf(g), yh = q.w.O[1], yg = B.walls.find(w => w.mod === gi && w.side === 'front').O[1], dy = Math.round(yh - yg); if (dy > 1500 || dy < -60) { P.mods.pop(); return no(dy > 0 ? 'Склон здесь крутой: пол дома выше гаража больше чем на полтора метра. Поставьте отдельный гараж.' : 'Гараж получается выше пола дома. Поставьте отдельный.'); }
  // высота: крыша гаража проходит под свесом дома, а ворота остаются 2,3 м
  const lowOf = () => { let lo = 1e9; const C = Math.cos(g.rot * Math.PI / 180), N = Math.sin(g.rot * Math.PI / 180); for (const t of B.parts) { if (t.mod !== mi || !['rafter', 'cover', 'skin', 'roof', 'facade', 'clad', 'trim'].includes(t.layer) && !(t.stage >= 6 && t.stage <= 7)) continue; for (const v of solid(t.g).verts) { const a = v[0] - g.x, e = v[2] - g.z, x = a * C - e * N, z = a * N + e * C; if (v[1] > yg + 2300 && Math.abs(x) < W / 2 - 60 && Math.abs(z) < L / 2 + 300) lo = Math.min(lo, v[1]); } } return lo; };
  const need = h => h + 330; let note = '', lo = lowOf(); g.p.H = Math.max(2650, r10(Math.max(0, dy) + 2100 + 330)); while (yg + need(g.p.H) > lo - 20 && (m.p.eave || 0) > 0) { m.p.eave = Math.max(0, m.p.eave - 150); B = build(P); lo = lowOf(); note = ' Свес крыши дома укорочен, чтобы гараж прошёл под ним.'; }
  for (const o of q.hid) m.openings.splice(m.openings.indexOf(o), 1); if (q.hid.length) note += ` Проёмы на этой стене (${q.hid.length}) убраны: за ней гараж.`;
  m.openings.push({ wall: q.w.side, u: r10(q.door.u), type: 'd9', ...(WALLS[m.p.wall]?.fam === 'wood' && m.p.wall !== 'frame' ? { h: 1950 } : {}), floor: 0, gar: { y: dy, off: GAP + 145 + 30 } }); g.openings.push({ wall, u: r10(uOf(wall, zd)), type: 'hole', w: 1000, h: 2120, v: dy > 90 ? dy : 0, floor: 0 });
  stiff(P, g, [{ raf: 295 }, { raf: 295, step: 300, steel: 1 }, { raf: 295, step: 300, steel: 2 }, { raf: 295, step: 300, steel: 3, pst: 1200 }]);
  const e = toW(g, [0, L / 2 + 2850]); drive(P, m, cars === 2 ? 6000 : 3200, e[0], e[1], g.rot);
  const sd = { left: 'слева', right: 'справа', back: 'сзади' }[q.w.side] || 'у дома'; return { ok: true, kind: 'att', i: gi, text: `Гараж ${cars === 2 ? 'на две машины' : 'на машину'} пристроен ${sd}, ${Math.round(W * L / 1e6)} м², с дверью в дом${dy > 90 ? ` и ступенями на ${Math.round(dy / 10)} см` : ''}.${note}` };
}
// Усилить, пока расчёт модуля не сойдётся: сечение и шаг стропил, стальные рамы у ворот
function stiff(P, g, steps) { const i = P.mods.indexOf(g), bad = () => { const B = build(P, { mods: [i] }); return checks(P, B).list.some(c => c.u > 1 && c.hard !== false); }; for (const s of steps) { let b; try { b = bad(); } catch { return; } if (!b) return; Object.assign(g.p, s); } }
function port(P, m, cars, side) {
  if (garagesOf(P, m).includes('port')) return no('Навес у дома уже есть.'); const W = cars === 2 ? 6000 : 3600, L = 5800, B = build(P), q = spots(P, m, B, W, L, side, (m.p.eave || 0) + 450 + (m.p.ext?.t || 0))[0]; if (!q) return no('У дома нет свободной стороны для навеса. Поставьте его в «Постройках» отдельно.');
  const b = findB(P, m.id); if (b) tag(P, b); const c = mod('canopy', { W, L, H: 2500, pitch: 6, eave: 250, roof: m.p.roof === 'metal' ? 'metal' : 'metal', roofTint: m.p.roofTint || 0, floor: 'gravel' }); c.name = cars === 2 ? 'Навес на две машины' : 'Навес для машины'; c.gar = m.id; c.bld = m.bld; c.x = Math.round(q.c[0]); c.z = Math.round(q.c[1]); c.rot = (Math.round(q.rot) + 360) % 360; P.mods.push(c); stiff(P, c, [{ step: 450 }, { step: 300 }, { bay: 2000 }]);
  const ci = P.mods.length - 1, e = toW(c, [0, L / 2 + 2750]); drive(P, m, W - 400, e[0], e[1], c.rot); return { ok: true, kind: 'port', i: ci, text: `${c.name} ${{ left: 'слева', right: 'справа', back: 'сзади' }[q.w.side] || 'у дома'}, ${W / 1000} × ${L / 1000} м.`.replace(/(\d)\.(\d)/g, '$1,$2') };
}
