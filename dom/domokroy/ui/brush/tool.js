// Кисть земли и посадка областью: инструменты мира «soil» и «sad», правка посадки «gedit». Договор: update-2027/kisti.md
import * as T from '../../lib/three.module.min.js';
import { ITEMS, isPlant } from '../../engine/yard/catalog.js';
import { MODES, SHAPES, Stroke, shapeObj, live } from '../../engine/brush/soil.js';
import { groveObj, guess, scatter, simplify, isStone, depth, box } from '../../engine/brush/grove.js';
import { SPOTS } from '../../engine/brush/mixes.js';
import { lakeMods } from '../../engine/gen/lake.js';
const hyp = Math.hypot, r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, seed = () => Math.random() * 1e6 | 0, LIVE = '~live', now = () => performance.now();
const CAP = { yard: 150, item: 60, car: 30, home: 24 }, word = (n, a, b, c) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 11 || n % 100 > 14) ? b : c}`;
const wipe = C => { for (const o of [...C.g.children]) { C.g.remove(o); o.geometry?.dispose(); } }, ring = (C, x, z, R, c) => { const u = C.S.ground.u; u.uB.value.set(x, z, R, 1); u.uC.value.set(c); }, noRing = C => { C.S.ground.u.uB.value.w = 0; };
const may = C => (x, z) => !C.net.canAt || C.net.canAt(x, z, 0);
// Новая земля открывается под всем мазком
const open = (C, L) => { const s = new Set(); for (const p of L) { const k = Math.floor(p[0] / 64) + ',' + Math.floor(p[1] / 64); if (!s.has(k) && s.size < 12) { s.add(k); C.cell([p[0], 0, p[1]]); } } };
// Сажаем позже любой прежней вырубки, даже если часы у игроков расходятся
const stamp = C => { let t = Date.now(); for (const o of C.S.O.values()) if ((o.k === 'soil' || o.k === 'clear') && +o.at >= t) t = +o.at + 1; return t; };
// ---------- ведение пальцем, мышью или взглядом ----------
// У каждого инструмента: begin(C, h), step(C, h, dt), end(C, ok). Второй палец отдаёт жест камере
const base = {
  down(h, C) { const touch = C.W.god.touch; C.bs = { h, t0: now(), on: 0, m: [...C.W.god.m] }; if (!touch) this.go(C); return true; },
  go(C) { const b = C.bs; if (!b || b.on) return; if (!C.ok) { C.bs = null; return; } b.on = 1; C.W.el.classList.add('br-on'); b.last = now(); b.m = [...C.W.god.m]; this.begin(C, b.h); },
  two: C => C.W.mode === 'god' && (C.W.god.P.size > 1 || C.W.god.act === 'two' || C.W.god.act === 'none'),
  hover(h, C) { const b = C.bs; if (!b && C.W.god.touch && C.W.mode === 'god') return noRing(C); if (!h) { if (!b) noRing(C); return; } const c = this.col(C.t); ring(C, h.p[0], h.p[2], this.rad(C.t), c); if (b) { b.h = h; if (!b.on && hyp(C.W.god.m[0] - b.m[0], C.W.god.m[1] - b.m[1]) > 9) this.go(C); } else this.look?.(C, h); },
  up(h, C) { const b = C.bs; if (!b) return; if (this.two(C)) return this.stop(C); if (h) b.h = h; if (!b.on) { this.go(C); if (C.bs) this.step(C, b.h, .25); } this.finish(C, 1); },
  stop(C) { const b = C.bs; if (!b) return; if (b.on) this.finish(C, now() - b.t0 > 420 ? 1 : 0); else C.bs = null; },
  finish(C, ok) { const b = C.bs; C.bs = null; C.W.el.classList.remove('br-on'); this.end(C, ok, b); if (C.W.god.touch) noRing(C); },
  // От лица: прицел, держим кнопку или палец
  use(h, C) { C.W.walk.fire = { t: .34 }; if (!C.bs) { C.bs = { h, t0: now(), walk: 1, on: 0 }; this.go(C); } return null; },
  tick(C, dt) { const b = C.bs; if (!b) return; if (b.walk) { if (!C.W.walk.fire) { if (now() - b.t0 < 260) this.step(C, b.h, .2); return this.finish(C, 1); } const h = C.W.aim(60); if (h) { b.h = h; ring(C, h.p[0], h.p[2], this.rad(C.t), this.col(C.t)); } return this.step(C, b.h, dt); } if (this.two(C)) return this.stop(C); if (!C.W.god.act) return this.finish(C, 1); if (!b.on) { if (now() - b.t0 > 170) this.go(C); return; } this.step(C, b.h, dt); },
  clear(C) { C.bs = null; C.W.el.classList.remove('br-on'); wipe(C); noRing(C); if (C.S.O.has(LIVE)) C.S.cut(LIVE); },
};
const extra = (C, L) => { C.S.extra = L; C.S.re = 1; };
const preview = (C, objs) => extra(C, objs.flatMap((o, i) => o.k === 'lake' ? lakeMods({ ...o, id: LIVE + i }, C.S.land).map((m, j) => ({ ...m, o: 9e15 + i * 64 + j })) : live({ ...o, id: LIVE + i }, C.S.land, i)));
// ---------- земля ----------
const soil = {
  ...base, rad: t => t.R, col: t => t.f === 'brush' ? MODES[t.m].col : t.flip < 0 ? 0x8fc7ff : 0xffd27a,
  plan(C, h, s) { const t = C.t, x = r1(h.p[0]), z = r1(h.p[2]); return t.f === 'shape' ? [shapeObj(C.S.land, t.m, { x, z, R: t.R, seed: s, flip: t.flip || 1 })] : SPOTS.find(q => q.id === t.m).make({ land: C.S.land, x, z, R: t.R, y: C.S.land.h(x, z), seed: s }); },
  begin(C, h) { const t = C.t, b = C.bs; if (t.f !== 'brush') { b.seed = seed(); b.at = ''; return this.step(C, h, 0); } b.s = new Stroke(C.S.land, { t: t.m, R: t.R, soft: t.soft ?? .65, val: t.val, sh: t.sh, seed: seed(), can: may(C) }); b.s.move(h.p[0], h.p[2]); },
  step(C, h, dt) {
    const t = C.t, b = C.bs; if (t.f !== 'brush') { const k = h.p[0].toFixed(0) + h.p[2].toFixed(0); if (k === b.at || now() - (b.pt || 0) < 90) return; b.at = k; b.pt = now(); b.p = [h.p[0], h.p[2]]; extra(C, []); b.h = h; return preview(C, this.plan(C, h, b.seed).filter(o => o.k === 'soil' || o.k === 'lake')); }
    const g = C.W.god.m, key = b.walk ? 0 : g[0] + ',' + g[1]; if (b.walk || key !== b.gk) { b.gk = key; if (!(b.walk && hyp(h.p[0] - (b.wx ?? 1e9), h.p[2] - b.wz) < .25)) { b.wx = h.p[0]; b.wz = h.p[2]; b.s.move(h.p[0], h.p[2]); } } b.s.add(Math.min(dt, .1)); if (b.v !== b.s.v && now() - (b.pt || 0) > (C.W.lite ? 85 : 55)) { b.v = b.s.v; b.pt = now(); preview(C, b.s.objects()); }
  },
  end(C, ok, b) {
    const t = C.t; C.S.extra = null; C.S.re = 1; if (!ok) return; if (t.f !== 'brush') { const p = b.p || [b.h.p[0], b.h.p[2]]; if (!may(C)(...p)) return C.W.toast('Это чужой район. Менять землю там разрешает его хозяин.'); C.S.flush(); const L = this.plan(C, { p: [p[0], 0, p[1]] }, b.seed), at = stamp(C); if (!L.length) return C.W.toast('Здесь озеру не хватает места. Покажите другое'); open(C, [p]); C.net.batch(() => { for (const o of L) C.net.put(o.k === 'grove' ? { ...o, c: at + 4000 } : o); }); C.W.emit('placed', null); return C.W.toast(t.n + ': готово', 1); }
    const L = b.s.objects(); if (!L.length) return b.s.no && C.W.toast('Это чужой район. Менять землю там разрешает его хозяин.'); open(C, b.s.P); const near = (x, z) => b.s.P.some(p => hyp(p[0] - x, p[1] - z) < t.R), del = []; if (t.m === 'clear' || t.m === 'back') for (const o of C.S.O.values()) if (o.p && (t.m === 'clear' ? o.k === 'prop' && (isPlant(ITEMS[o.t]) || isStone(o.t)) : o.k === 'clear') && near(o.p[0], o.p[2]) && C.net.can('edit', o.id)) del.push(o.id);
    C.net.batch(() => { for (const id of del) C.net.del(id); for (const o of L) C.net.put(o); }); C.W.emit('placed', null);
  },
  look(C, h) { if (C.t.f !== 'brush' && C.W.mode === 'god') return; void h; },
  tip: W => { const t = W.tools.t; return t.f === 'brush' ? MODES[t.m].tip : t.f === 'shape' ? 'Нажмите и ведите: видно, как ляжет. Отпустите, и готово' : 'Нажмите, где будет это место'; },
  card: t => t.f === 'shape' && SHAPES[t.m].d ? [['flip', 'rot', t.flip < 0 ? 'Вверх' : 'Вниз']] : [], act(a, C) { if (a === 'flip') C.t.flip = -(C.t.flip || 1); },
};
// ---------- посадка ----------
const plan = (C, L, poly) => { const t = C.t, b = C.bs; return groveObj(L, { n: t.n, R: t.R, mix: t.mix || { b_pebs: 1 }, den: t.den, pat: t.pat, lo: t.lo, hi: t.hi, seed: b.seed, c: b.c, poly }); };
const sad = {
  ...base, rad: t => t.way === 'poly' ? .6 : t.R, col: () => 0xbfe79a,
  begin(C, h) { const b = C.bs; b.seed = seed(); b.c = stamp(C); b.L = []; b.can = may(C); if (C.t.f === 'real') this.sizes(C); this.step(C, h, 0); },
  // Габариты видов: по ним вещи не встают друг в друга
  sizes(C) { const t = C.t; t.K = t.kinds.map(k => { const d = C.S.dims(k.o); return { w: Math.max(d[0], .3), l: Math.max(d[2], .3), h: Math.max(d[1], .2), house: k.o.k === 'house', fix: k.o.k !== 'prop' }; }); },
  step(C, h) {
    const t = C.t, b = C.bs, x = r1(h.p[0]), z = r1(h.p[2]), l = b.L.at(-1), g = t.way === 'poly' ? .8 : t.R * .5; if (!l || hyp(x - l[0], z - l[1]) >= g) { if (b.can(x, z) || t.way === 'poly') { if (b.L.length < 290) b.L.push([x, z]); b.ch = 1; } else b.no = 1; } if (!b.ch || now() - (b.pt || 0) < (C.W.lite ? 220 : 140)) return; b.pt = now(); b.ch = 0; if (t.way === 'poly') { wipe(C); if (b.L.length > 1) C.g.add(C.ribbon([...b.L, b.L[0]], .35, 0xbfe79a)); return; } this.show(C);
  },
  show(C) { const t = C.t, b = C.bs; if (!b.L.length) return; const o = plan(C, b.L, t.way === 'poly' && b.L.length > 2); if (t.f === 'real') return this.boxes(C, o); C.S.set(LIVE, { ...o, id: LIVE }); },
  spots(C, o) { const t = C.t, can = C.net.canAt ? (x, z, r) => C.net.canAt(x, z, r) : null, S = C.S; return scatter(o, S.land, C.net.objects, t.K, { cap: CAP[t.g], can: (x, z, r) => (!can || can(x, z, r)) && !S.houseAt(x, z, r) && ![...S.boxesAt(x, z, r)].some(q => !q.tree && !q.part && hyp(q.x - x, q.z - z) < r + Math.max(q.hw, q.hd)) }); },
  boxes(C, o) { const L = this.spots(C, o); wipe(C); if (!L.length) return; const m = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1).translate(0, .5, 0), this.mt ||= new T.MeshBasicMaterial({ color: 0xbfe79a, transparent: true, opacity: .5, fog: false }), L.length), M = new T.Matrix4(), Q = new T.Quaternion(), U = new T.Vector3(0, 1, 0); L.forEach((q, i) => { const k = C.t.K[q.n]; m.setMatrixAt(i, M.compose(new T.Vector3(q.x, q.y, q.z), Q.setFromAxisAngle(U, q.r), new T.Vector3(k.w * q.s, k.h * q.s, k.l * q.s))); }); m.frustumCulled = false; C.g.add(m); },
  end(C, ok, b) {
    const t = C.t, S = C.S; wipe(C); if (S.O.has(LIVE)) S.cut(LIVE); if (!ok) return; let L = b.L, poly = t.way === 'poly'; if (poly) { if (L.length < 4) return C.W.toast('Обведите место пальцем по кругу'); L = simplify(L); if (L.some(p => !b.can(...p))) return C.W.toast('Область заходит в чужой район'); } if (!L.length) return b.no && C.W.toast('Это чужой район. Сажать там разрешает его хозяин.'); C.bs = b; const o = plan(C, L, poly); C.bs = null; open(C, L);
    if (t.f === 'real') { const Q = this.spots(C, o); if (!Q.length) return C.W.toast('Здесь не поместилось: возьмите ровное свободное место пошире'); C.net.batch(() => { for (const q of Q) { const { id, p, r, ...e } = structuredClone(t.kinds[q.n].o); void [id, p, r]; C.net.put({ ...e, p: [q.x, q.y, q.z], r: q.r, ...(e.k === 'prop' ? { s: q.s } : {}) }); } }); C.W.emit('placed', null); return C.W.toast(`Поставлено: ${Q.length}${Q.length >= CAP[t.g] ? ', больше за один раз нельзя' : ''}`, 1); }
    const id = C.net.put(o); C.W.emit('placed', id); const n = C.W.brush?.count(id) ?? guess(o); if (!n) { C.net.undo(); return C.W.toast('Здесь не растёт: вода, крутой склон или занято'); } const st = Object.keys(o.mix).every(isStone); C.W.toast((st ? 'Разложено: ' : 'Посажено: ') + word(n, st ? 'камень' : 'растение', st ? 'камня' : 'растения', st ? 'камней' : 'растений'), 1);
  },
  tip: W => W.tools.t.way === 'poly' ? 'Обведите область по краю' : 'Ведите по земле: засадится всё внутри круга',
  card: (t, W) => W.mode === 'god' ? [] : [['way', 'move', t.way === 'poly' ? 'Кистью' : 'Обвести'], ['less', 'small', 'Реже'], ['more', 'big', 'Гуще']],
  act(a, C) { const t = C.t; C.W.brush?.opt(a, t); },
};
// ---------- правка посадки: нажали на лес ----------
const gedit = {
  hover(h, C) { const o = C.S.O.get(C.t.id); if (!o || C.g.children.length) return; const b = box(o), P = []; if (o.sh === 'poly') P.push(...o.pts, o.pts[0]); else if (o.pts.length === 1) for (let i = 0; i <= 40; i++) P.push([o.pts[0][0] + Math.cos(i * .157) * o.w / 2, o.pts[0][1] + Math.sin(i * .157) * o.w / 2]); else P.push([b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [b[0], b[1]]); C.g.add(C.ribbon(P, .3, 0xe2401f)); },
  use(h, C) { const o = C.S.O.get(C.t.id); if (!o || !depth(o, h.p[0], h.p[2])) C.set(null); return null; },
  tip: () => 'Меняйте густоту и размер. Нажмите мимо, чтобы закончить', clear: wipe,
  card: (t, W) => { const n = W.brush.count(t.id); return [['less', 'minus', 'Реже'], ['more', 'plus', 'Гуще'], ['mix', 're', 'Иначе'], ['small', 'small', 'Мельче'], ['big', 'big', 'Крупнее'], ['all', 'del', 'Убрать ' + n, 'no']]; },
  act(a, C) { const id = C.t.id, o = C.S.O.get(id); if (!o) return; if (!C.net.can('edit', id)) return C.W.toast('Это чужое, хозяин запретил менять'); if (a === 'all') { C.set(null); C.net.del(id); return C.W.toast('Посадка убрана', 1); } const was = Object.keys(o).filter(k => k.startsWith('c_')), no = Object.fromEntries(was.map(k => [k, null])), cl = (v, a, b) => Math.max(a, Math.min(b, v)); C.net.patch(id, a === 'less' || a === 'more' ? { den: Math.round(cl(o.den + (a === 'more' ? 12 : -12), 4, 100)), ...no } : a === 'mix' ? { x: seed(), ...no } : { s: r2(cl((o.s || 1) * (a === 'big' ? 1.15 : .87), .3, 3)) }); C.W.emit('tool', C.t); },
};
export const tools = { soil, sad, gedit };
