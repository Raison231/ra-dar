// Судья: измеряет собранное здание числами. По нему решаем, стал ли движок лучше. Чистый модуль, без страницы.
import { build } from '../build.js'; import { checks } from '../checks.js'; import { overlaps } from '../rayon.js'; import { isSite, newProject } from '../catalog.js'; import { roomsOf } from '../rooms.js'; import { centre } from '../plan-say/place.js';
const LIT = /^(live|sleep|kitchen|dine|work|kids|library|gym|hall2)$/, PASS = /^(hall|stair|corr)/;
// Комнаты одного дома в осях дома: ширина, глубина, есть ли окно
export function roomFacts(m) {
  const p = m.p; if (m.fam !== 'house' || !p.rooms?.length) return []; const E = 260, sys = p.sys || {};
  return roomsOf(p).map(r => {
    const on = { front: r.z + r.d > p.L - E, back: r.z < E, left: r.x < E, right: r.x + r.w > p.W - E }, span = { front: [r.x, r.x + r.w], back: [p.W - r.x - r.w, p.W - r.x], left: [r.z, r.z + r.d], right: [p.L - r.z - r.d, p.L - r.z] };
    const lit = Object.keys(on).some(s => on[s] && (sys[s] === 'glass' || (m.openings || []).some(o => o.wall === s && (o.floor || 0) === (r.f || 0) && !/^d(9|8|gar|15)$/.test(o.type) && o.u > span[s][0] - 50 && o.u < span[s][1] + 50)));
    return { u: r.u, n: r.n, f: r.f || 0, a: r.w * r.d / 1e6, k: Math.max(r.w, r.d) / Math.max(1, Math.min(r.w, r.d)), lit, edge: Object.values(on).some(Boolean) };
  });
}
const quiet = w => /снег|грунт|геолог|склон|опоры поднимаются|поднимается над земл|подобрано предварительно/i.test(w);
// P0: проект, в котором стоит (город, снег, склон). mods: только это здание. Возвращает числа, меньше hard = лучше, больше soft = лучше
export function measure(P0, mods) {
  const P = { ...P0, mods, main: undefined, blds: undefined, yard: undefined, interior: undefined, things: undefined }, B = build(P), C = checks(P, B), bad = C.list.filter(c => c.u > 1), warn = [...new Set(B.warnings)].filter(w => !quiet(w)), ov = overlaps(mods).length;
  const R = mods.flatMap(roomFacts), all = R.reduce((s, r) => s + r.a, 0), pass = R.filter(r => PASS.test(r.u)).reduce((s, r) => s + r.a, 0), need = R.filter(r => LIT.test(r.u)), dark = need.filter(r => !r.lit).length, slim = R.filter(r => !PASS.test(r.u) && r.a > 5 && r.k > 2.4).length, tiny = R.filter(r => LIT.test(r.u) && r.a < 7).length;
  const floor = B.stats.floor || 1, body = mods.filter(m => !isSite(m) && m.fam !== 'link').length, mass = B.parts.reduce((s, p) => s + (p.kind === 'vis' ? 0 : p.mass || 0), 0) / floor, load = C.list.length ? C.list[0].u : 0;
  const hard = { over: bad.length, warn: warn.length, clash: ov }, q = { light: need.length ? 1 - dark / need.length : 1, shape: R.length ? 1 - slim / R.length : 1, use: all ? 1 - Math.max(0, pass / all - .12) : 1, size: need.length ? 1 - tiny / need.length : 1 };
  return { hard, bad: bad.slice(0, 4).map(c => c.name), warn: warn.slice(0, 4), soft: Math.round(100 * (q.light * .4 + q.shape * .2 + q.use * .2 + q.size * .2)), q, floor, body, rooms: R, mass: Math.round(mass), load: +load.toFixed(2), n: B.parts.length, warm: R.length > 0 };
}
export const hardSum = h => h.over * 3 + h.warn + h.clash * 4;
export { centre, newProject };
