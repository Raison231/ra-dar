// Механизмы: подключение до открытия мира. Запись k:'mech' одна на станок, конвейер или карьер. Договор: update-2027/mehanizmy.md
import { DEF } from '../../engine/mech/sim.js';
import { NEW } from '../../engine/mech/recipes.js';
import { MATS } from '../../engine/bag/index.js';
import { pitMod } from '../../engine/mech/pit.js';
import { belt } from './belt.js';
import { art, ARTS } from '../../engine/mech/art.js';
import { tools, SETS } from './tools.js';
import { single, mats, model } from './models.js';
import { packModel } from '../../engine/model3d.js';
import { shot } from '../bag/shot.js';
for (const [k, o] of Object.entries(NEW)) MATS[k] ||= { n: o.n, c: o.c, ore: 1, made: 1 };
for (const k of ARTS) MATS[k].art = () => art(k);
export const ALL = new WeakMap(); // земля мира → { O: записи по id, dug: сколько работ сделано в карьере }
export const store = land => { let q = ALL.get(land); if (!q) ALL.set(land, q = { O: new Map(), dug: new Map(), v: 0 }); return q; };
const fin = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite), num = (v, a, b, d) => Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : d;
const fixed = o => { const { u_s, u_i, u_o, u_on, u_r, at, ...q } = o; void [u_s, u_i, u_o, u_on, u_r, at]; return JSON.stringify(q); };
const snapD = o => parseInt(String(o.u_s || '').split('.')[2] || '0', 36) || 0;
// Бункер карьера: у въезда, но сбоку от спуска
export const hopperOf = o => { const e = o.e || 0, W = e % 2 ? o.l : o.w, L = e % 2 ? o.w : o.l, x = -(W / 2 - 2), z = L / 2 + 2.4, c = [1, 0, -1, 0][e], n = [0, -1, 0, 1][e]; return [o.p[0] + x * c + z * n, 0, o.p[2] - x * n + z * c]; };
// ---------- каталог ----------
const ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 20V10l5 3.500V10l5 3.500V4h4l1 9.500V20zM7 17h2M12 17h2"/></svg>';
const ORDER = ['furnace', 'drill', 'crusher', 'press', 'cutter', 'store', 'power'], PIC = new Map(); let want = null, MT = null;
// Картинки плиток снимаем с самих моделей, по одной
async function pics(again) { for (const k of [...Object.keys(SETS), 'pit', ...ORDER, 'belt']) { if (PIC.has(k)) continue; PIC.set(k, ''); try { const n = single({ pit: 'exc', melt: 'furnace', glass: 'crusher', gems: 'cutter' }[k] || k, MT ||= mats()); PIC.set(k, await shot(n, { size: 192, key: 'mech:' + k })); } catch (e) { console.warn('Картинка механизма', e.message); } want?.(); } void again; }
export const pic = k => PIC.get(k) || '';
// Макет при установке и переносе: та же модель общим рецептом
const packed = new Map(), recipe = t => { if (!DEF[t]?.size) throw Error('Такого механизма нет'); if (!packed.has(t)) { const m = model(t), pos = [], col = [], add = (g, at = [0, 0, 0]) => { const q = g.index ? g.toNonIndexed() : g, P = q.attributes.position, C = q.attributes.color; for (let i = 0; i < P.count; i++) { pos.push((P.getX(i) + at[0]) * 1000, (P.getY(i) + at[1]) * 1000, (P.getZ(i) + at[2]) * 1000); const s = v => v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055; col.push(s(C.getX(i)), s(C.getY(i)), s(C.getZ(i))); } }; add(m.body); for (const p of m.parts) add(p.geo, p.at); packed.set(t, { v: 1, kind: 'mesh', name: DEF[t].n, size: DEF[t].size.map(v => v * 1000), src: 'tpl:mech:' + t, at: 0, data: { mesh: packModel({ name: DEF[t].n, size: DEF[t].size.map(v => v * 1000), pos: Float32Array.from(pos), col: Float32Array.from(col) }, { tris: 9000 }) }, info: {} }); } return packed.get(t); };
const tile = k => ({ src: 'tpl:mech:' + k, n: DEF[k].n, d: DEF[k].d, pic: pic(k) }), TOOLS = [{ k: 'pit', n: 'Карьер', tool: () => ({ t: 'mpit' }) }, { k: 'belt', n: 'Конвейер', tool: () => ({ t: 'mbelt' }) }];
const all = () => [...TOOLS.map(q => ({ ...q, tk: 't:' + q.n, pic: pic(q.k) })), ...ORDER.map(tile)], sets = () => Object.entries(SETS).map(([k, s]) => ({ n: s.n, d: s.d, tk: 'ms:' + k, pic: pic(k), tool: () => ({ t: 'mset', set: k }) }));
export function setup(X) {
  Object.assign(X.tools, tools); X.src.mech = { k: 'mech', recipe, size: t => DEF[t]?.size, name: t => DEF[t]?.n, list: () => X.src.mech.shut?.() ? [] : [...all(), ...sets()] };
  let g = 'all'; X.secs.push({ id: 'mech', n: 'Механизмы', icon: ICON, after: 'item', html(ct) { want = () => { if (ct.s === 'mech') ct.W.repaint?.(); }; pics(); ct.L = g === 'all' ? all() : sets(); return `<div class="mr-sub"><button data-mg="all" aria-pressed="${g === 'all'}">По одному</button><button data-mg="sets" aria-pressed="${g === 'sets'}">Готовые заводы</button><button data-mh>Как это работает</button></div><div class="mr-tl">${ct.L.map((x, i) => ct.tile(x, i)).join('')}</div>`; }, click(d, ct) { if (d.mg) { g = d.mg; return 1; } if (d.mh != null) { ct.W.mech?.help(); return 1; } return null; }, open() { /* раздел помнит вкладку */ } });
  X.kinds.mech = {
    tidy(o) { if (!DEF[o.t] || !fin(o.p)) return null; const q = { ...o, r: num(o.r, -1e4, 1e4, 0), s: o.s == null ? undefined : num(o.s, .5, 2, 1) }; if (o.t === 'belt') return typeof o.a === 'string' && typeof o.b === 'string' ? q : null; if (o.t === 'pit') { q.w = Math.round(num(o.w, 12, 40, 16) / 4) * 4; q.l = Math.round(num(o.l, 12, 40, 16) / 4) * 4; q.e = num(o.e, 0, 3, 0) | 0; q.p = [Math.round(o.p[0]), 0, Math.round(o.p[2])]; q.r = 0; q.p[1] = o.p[1]; q.size = [q.w, .5, q.l]; } else q.size = DEF[o.t].size; return q; },
    set(S, o, was) { const q = store(S.land); q.O.set(o.id, o); if (!was || fixed(was) !== fixed(o)) { q.v++; S.re = 1; } if (o.t === 'pit' && !q.live) q.dug.set(o.id, snapD(o)); q.on?.(o, was); },
    cut(S, o) { const q = store(S.land); q.O.delete(o.id); q.dug.delete(o.id); q.v++; S.re = 1; q.on?.(null, o); },
    at(o, x, z) { if (o.t === 'pit') return Math.abs(x - o.p[0]) < o.w / 2 + 1 && Math.abs(z - o.p[2]) < o.l / 2 + 1 ? o.w * o.l : 0; return 0; },
    boxes(o, S, box) { const q = store(S.land); if (o.t === 'belt') { for (const b of belt(o, q.O, S.land)?.seg || []) box(o, b.x, b.z, b.r, .36, b.l / 2, b.y - .7, b.y + .04); return; } if (o.t === 'pit') { const h = hopperOf(o), y = S.land.h(h[0], h[2]); return box(o, h[0], h[2], 0, 1, 1, y, y + 2); } const s = o.s || 1, y = S.yOf(o), c = Math.cos(o.r), n = Math.sin(o.r); for (const b of DEF[o.t].b) { const u = (b[0] + b[3]) / 2 * s, w = (b[2] + b[5]) / 2 * s; box(o, o.p[0] + u * c + w * n, o.p[2] - u * n + w * c, o.r, (b[3] - b[0]) / 2 * s, (b[5] - b[2]) / 2 * s, y + b[1] * s, y + b[4] * s); } },
  };
  X.mods.push((objects, land) => { const q = ALL.get(land), R = []; if (!q?.O.size) return R; for (const o of q.O.values()) { if (o.t === 'pit') { R.push(pitMod(o, land, q.dug.get(o.id) || 0)); const h = hopperOf(o); R.push(free(o.id + ':h', h[0], h[2], 2)); } else if (o.t === 'belt') { const b = belt(o, q.O, null); if (b) R.push({ id: o.id, o: 5, at: 0, key: 'belt' + [b.A, b.B].join(), b: [Math.min(b.A[0], b.B[0]) - 2, Math.min(b.A[2], b.B[2]) - 2, Math.max(b.A[0], b.B[0]) + 2, Math.max(b.A[2], b.B[2]) + 2], free: (x, z, r) => b.dist(x, z) < .6 + r }); } else R.push(free(o.id, o.p[0], o.p[2], Math.max(...DEF[o.t].size.filter((_, i) => i !== 1)) * .6 * (o.s || 1))); } return R; });
}
const free = (id, x0, z0, R) => ({ id, o: 5, at: 0, key: 'mech' + [x0, z0, R].join(), b: [x0 - R - 2, z0 - R - 2, x0 + R + 2, z0 + R + 2], free: (x, z, r) => Math.hypot(x - x0, z - z0) < R + r });
