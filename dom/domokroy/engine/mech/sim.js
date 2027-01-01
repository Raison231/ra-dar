// Расчёт завода. Чистая функция: снимок состояния + прошедшие секунды → новое состояние. В сеть идут только снимки, поэтому у всех одно и то же.
// Без three.js и страницы. Время целыми секундами от 01.01.2027.
import { RECIPES, byAt, plain } from './recipes.js';
export const EPOCH = Date.UTC(2027, 0, 1) / 1000, nowS = () => Math.floor(Date.now() / 1000 - EPOCH), CAP = 3 * 3600; // пока никого не было, завод отработал не больше трёх часов
// in, out: сколько всего вещей помещается; per: сколько одного вида на входе; b: коробки [x0,y0,z0,x1,y1,z1] в метрах; gen: сам добывает
export const DEF = {
  pit: { n: 'Карьер', d: 'Экскаватор снимает землю слоями и достаёт всё, что под ней лежит', out: 400, gen: 4, area: 1, b: [] },
  drill: { n: 'Буровая', d: 'Бурит вниз до 40 метров, туда, где алмазы и золото', size: [3.4, 7.2, 3.4], out: 200, gen: 6, b: [[-1.5, 0, -1.5, 1.5, 1, 1.5], [-.9, 1, -.9, .9, 6.6, .9]] },
  furnace: { n: 'Плавильня', d: 'Плавит руду в слитки, песок в стекло, землю в кирпич. Топится углём', size: [2.4, 4.4, 2.4], in: 900, per: 64, out: 128, fuel: 1, b: [[-1.2, 0, -1.2, 1.2, 2.5, 1.2], [-.35, 2.5, -.95, .35, 4.4, -.25]] },
  crusher: { n: 'Дробилка', d: 'Размалывает камень в песок. Внутри окаменелостей бывают сюрпризы', size: [2.4, 2.6, 2.2], in: 900, per: 64, out: 128, b: [[-1.2, 0, -1.1, 1.2, 2.5, 1.1]] },
  press: { n: 'Пресс', d: 'Давит с огромной силой: слиток в листы, уголь в алмаз', size: [2, 3.4, 2], in: 900, per: 64, out: 64, b: [[-1, 0, -1, 1, 3.3, 1]] },
  cutter: { n: 'Гранильный станок', d: 'Превращает алмаз в бриллиант', size: [1.8, 1.7, 1.2], in: 900, per: 64, out: 64, b: [[-.9, 0, -.6, .9, 1.25, .6]] },
  store: { n: 'Склад', d: 'Хранит до 2000 вещей, принимает с конвейера и отдаёт на конвейер', size: [3, 2.2, 2.2], in: 2000, per: 999, store: 1, b: [[-1.5, 0, -1.1, 1.5, 2, 1.1]] },
  power: { n: 'Генератор', d: 'Ускоряет вдвое всё в 24 метрах вокруг. Уголь сжигает раз в минуту', size: [2.6, 2.5, 1.7], in: 64, per: 64, power: 24, b: [[-1.3, 0, -.85, 1.3, 1.75, .85]] },
  belt: { n: 'Конвейер', d: 'Везёт вещи от одного механизма к другому', line: 1, b: [] },
};
export const FUEL = 4, BURN = 60; // порций на один уголь в плавильне, секунд на уголь в генераторе
// ---------- содержимое строкой: 'fe12ug4' ----------
export const parse = s => { const o = {}; for (const m of String(s || '').matchAll(/([a-z]{2})(\d{1,4})/g)) if (+m[2] > 0) o[m[1]] = (o[m[1]] || 0) + +m[2]; return o; };
export const pack = o => Object.entries(o).filter(q => q[1] > 0).map(([k, v]) => k + v).join('');
export const sum = o => { let n = 0; for (const k in o) n += o[k]; return n; };
const KINDS = per => per < 100 ? 15 : 12, FEED = 16; // видов в одном месте: строка поля не длиннее 60 знаков; сколько одного вида подаёт конвейер
// Сколько ещё войдёт
export const room = (box, k, total, per = 999) => box[k] == null && Object.keys(box).length >= KINDS(per) ? 0 : Math.max(0, Math.min(per - (box[k] || 0), total - sum(box)));
const put = (box, k, n) => { box[k] = (box[k] || 0) + n; }, cut = (box, k, n) => { box[k] -= n; if (!(box[k] > 0)) delete box[k]; };
// ---------- снимок ----------
// u_s: 'время.ход.пройдено.топливо' (время и пройдено по основанию 36), u_i вход, u_o выход, u_on 0 выключен, u_r выбранный рецепт, u_h печь у лавы: уголь не нужен. Где уголь входит в рецепт, он же и топит
export const read = o => { const [t, p, d, f] = String(o.u_s || '').split('.'); return { id: o.id, t: o.t, on: o.u_on !== 0, r: o.u_r || null, at: t ? parseInt(t, 36) || 0 : null, p: +p || 0, d: d ? parseInt(d, 36) || 0 : 0, f: +f || 0, h: o.u_h ? 1 : 0, i: parse(o.u_i), o: parse(o.u_o), c: null, w: '' }; };
export const write = (s, at) => ({ u_s: [at.toString(36), s.p, s.d.toString(36), s.f].join('.'), u_i: pack(s.i) || null, u_o: pack(s.o) || null });
const cache = {}; const list = t => cache[t] ||= byAt(t);
export const takes = (t, k) => { const D = DEF[t]; return !!D.store || (D.fuel || D.power) && k === 'ug' || list(t).some(r => r.in.some(q => q[0] === k)); };
// Сколько этой вещи станок готов принять. Уголь нужен и топливом, поэтому для него свой запас
// belt: везёт конвейер, а не человек
export const want = (s, k, belt) => { const D = DEF[s.t]; if (!D.in || !takes(s.t, k)) return 0; if (s.r && !D.store && !(k === 'ug' && D.fuel)) { const r = RECIPES.find(q => q.id === s.r); if (r && !r.in.some(q => q[0] === k)) return 0; } if (belt && !s.r && !D.store && k !== 'ug' && !list(s.t).some(r => !plain(r) && r.in.some(q => q[0] === k))) return 0; return room(s.i, k, D.in, D.per); };
const ready = (s, r) => r.in.every(([k, n]) => (s.i[k] || 0) >= n);
export const choose = s => s.r ? list(s.t).find(r => r.id === s.r && ready(s, r)) || null : list(s.t).find(r => ready(s, r)) || null;
// Завод: { M: Map id → состояние, L: [[откуда, куда]], yield(id, номер) → {код: штук} | null, near(id) → [генераторы] }
// Один шаг: секунда. Возвращает true, если хоть что-то изменилось
export function step(F) {
  let ch = false; const { M, L } = F, hot = new Set();
  for (const s of F.order) if (DEF[s.t].power) { s.w = ''; if (!s.on) { s.w = 'off'; continue; } if (s.f <= 0) { if (!s.i.ug) { s.w = 'fuel'; continue; } cut(s.i, 'ug', 1); s.f = BURN; } s.f--; hot.add(s.id); ch = true; }
  for (const s of F.order) {
    const D = DEF[s.t]; if (D.power || D.store) continue; s.w = ''; if (!s.on) { s.w = 'off'; continue; } const v = F.boost?.get(s.id)?.some(id => hot.has(id)) ? 2 : 1; s.v = v;
    if (D.gen) { if (sum(s.o) >= D.out - 20) { s.w = 'full'; continue; } const y = F.yield(s.id, s.d); if (!y) { s.w = 'end'; continue; } s.p += v; ch = true; if (s.p >= D.gen) { s.p = 0; s.d++; for (const k in y) { const n = Math.min(y[k], room(s.o, k, D.out)); if (n > 0) put(s.o, k, n); } } continue; }
    const r = choose(s); if (!r) { s.c = null; s.p = 0; s.w = 'empty'; continue; } if (s.c !== r.id) { if (s.c) s.p = 0; s.c = r.id; } if (room(s.o, r.out[0], D.out) < r.out[1]) { s.w = 'full'; continue; }
    const heat = D.fuel && !s.h && !r.in.some(q => q[0] === 'ug'); if (heat && s.f <= 0) { if (!s.i.ug) { s.w = 'fuel'; continue; } cut(s.i, 'ug', 1); s.f = FUEL; ch = true; }
    s.p += v; ch = true; if (s.p >= r.sec) { s.p = 0; for (const [k, n] of r.in) cut(s.i, k, n); put(s.o, r.out[0], r.out[1]); if (r.wow) (F.wow ||= new Map()).set(r.id, s.id); if (heat) s.f--; }
  }
  for (const l of L) { const a = M.get(l[0]), b = M.get(l[1]); l[2] = null; if (!a || !b) continue; const src = DEF[a.t].store ? a.i : a.o; for (const k in src) if (want(b, k, 1) > (DEF[b.t].store ? 0 : DEF[b.t].per - FEED)) { cut(src, k, 1); put(b.i, k, 1); l[2] = k; ch = true; break; } }
  return ch;
}
export function order(F) { F.order = [...F.M.values()].sort((a, b) => a.id < b.id ? -1 : 1); F.L.sort((a, b) => a[0] + a[1] < b[0] + b[1] ? -1 : 1); return F; }
// Довести завод до времени to. Ограничение max шагов за вызов, чтобы не занимать кадр. true: догнали
export function run(F, to, max = 1e9) { let n = 0; while (F.at < to) { if (n++ >= max) return false; F.at++; if (!step(F)) { F.at = to; F.idle = 1; return true; } F.idle = 0; } return true; }
// Заводы: всё, что соединено конвейерами или питается от одного генератора, считается вместе. objs: записи k:'mech'
export function split(objs) {
  const N = new Map(), up = new Map(), find = a => { while (up.get(a) !== a) a = up.get(a); return a; }, join = (a, b) => up.set(find(a), find(b)); for (const o of objs) if (o.t !== 'belt' && DEF[o.t]) { N.set(o.id, o); up.set(o.id, o.id); }
  const L = objs.filter(o => o.t === 'belt' && N.has(o.a) && N.has(o.b) && o.a !== o.b); for (const o of L) join(o.a, o.b); const P = [...N.values()].filter(o => DEF[o.t].power), boost = new Map(); for (const g of P) for (const o of N.values()) if (!DEF[o.t].power && !DEF[o.t].store && Math.hypot(o.p[0] - g.p[0], o.p[2] - g.p[2]) < DEF.power.power) { (boost.get(o.id) || boost.set(o.id, []).get(o.id)).push(g.id); join(o.id, g.id); }
  const G = new Map(); for (const id of N.keys()) { const r = find(id); (G.get(r) || G.set(r, { ids: [], belts: [], boost }).get(r)).ids.push(id); } for (const o of L) G.get(find(o.a)).belts.push(o); return [...G.values()];
}
