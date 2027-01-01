// Мини-игра «Разбудите дом»: где загорится свет, о чём спросит дом, где спрятался кот. Считается из самого дома, без DOM.
import { ITEMS } from '../interior/catalog.js';
import { roomAt, axes } from '../interior/space.js';
import { roomHere, seatOf } from '../walk/nav.js';
const R = Math.PI / 180, MAX = 6;
// Что зажигаем: первая группа, которая нашлась в комнате, важнее следующих
const KIND = [
  ['fire', ['stove', 'fpl', 'hang', 'bio'], 'Огонь', ['Печь просыпается первой. Дальше проснётся всё остальное.', 'Раз есть огонь, значит, здесь уже живут.']],
  ['steam', ['polok', 'saunas'], 'Парная', ['Здесь говорят шёпотом и никуда не спешат.']],
  ['kitchen', ['kit', 'island'], 'Кухня', ['Здесь решаются все важные разговоры. Обычно стоя.', 'Первым утром вы включите чайник именно тут.']],
  ['table', ['dine'], 'Стол', ['За этим столом соберутся свои.', 'Стол ждёт. Ему нужны люди и крошки.']],
  ['sofa', ['sofa3', 'sofal', 'sofac', 'sofar', 'osofa', 'arm', 'egg', 'lounge'], 'Место для вечера', ['Сюда садятся на минуту и остаются до ночи.', 'Хорошее место, чтобы ничего не делать.']],
  ['bed', ['bed', 'bedsoft', 'bedlow', 'canopy', 'daybed', 'bunk'], 'Место для сна', ['Здесь начинается каждое утро.', 'Отсюда слышно дом ночью: он тихо поскрипывает и дышит.']],
  ['desk', ['desk', 'office', 'cbench'], 'Место для дела', ['Тут появляются идеи. Некоторые даже хорошие.']],
  ['water', ['tub', 'hot', 'ice', 'shower'], 'Вода', ['Вода всё смывает: дорогу, пыль и понедельник.']],
];
const WORD = { garage: ['Гараж', 'Машина тоже возвращается домой. Оставьте ей свет.'], stair: ['Лестница', 'По ней будут бегать. Поручень лучше сразу покрепче.'], hall: ['Прихожая', 'Здесь снимают обувь и настроение.'], tech: ['Техническая', 'Сердце дома: насосы, щиток и порядок.'], spa: ['Отдых', 'Здесь время идёт медленнее.'] };
const nf = (v, d = 0) => Number(v).toLocaleString('ru-RU', { maximumFractionDigits: d }), hash = s => { let h = 7; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return h; };
const pick = (l, h) => l[h % l.length];

// Точки света. walk: { nav, body, from } откуда начинает человек; items: обстановка
export function spotsOf(S, B, items, { nav, body, from, seed = 1, name = r => r.n }) {
  const o = [], C = [], go = (p, t = 30000) => { const w = nav.path(from, p, body, { max: t }); return !!w?.ok; }, face = (it, r) => { const { Z } = axes(it.r * R); for (const d of [it.s[2] / 2 + 450, it.s[2] / 2 + 800]) for (const s of [1, -1]) { const p = nav.near(it.x + Z[0] * d * s, it.z + Z[1] * d * s, r.y, body, { max: 500, same: (x, z) => roomHere(S, x, z, r.y)?.r === r }); if (p) return p; } return null; };
  for (const LV of S.levels) for (const r of LV.list) {
    if (r.out || r.area < 3) continue; const inn = items.filter(i => i.lv === LV.f && roomAt(LV, i.x, i.z) === r), w = Math.sqrt(r.area), n0 = C.length, W = WORD[r.u];
    for (const [k, ids, n, say] of KIND) { const it = inn.find(i => ids.includes(i.t)); if (it) C.push({ k, n, say: pick(say, hash(k + seed)), it, r, lv: LV.f, w: w + 4 - (C.length - n0) * 1.2 }); }
    if (C.length === n0 || W) { C.length = W ? n0 : C.length; C.push({ k: 'room', n: W ? W[0] : name(r), say: W ? W[1] : `${nf(r.area)} м², и каждый метр хочет быть полезным.`, r, lv: LV.f, w: w + 3.5 }); }
  }
  C.sort((a, b) => b.w - a.w); const seen = new Set(), put = c => { const p = c.it ? face(c.it, c.r) : nav.near(c.r.cx, c.r.cz, c.r.y, body, { max: 2500, same: (x, z) => roomHere(S, x, z, c.r.y)?.r === c.r }); if (!p || o.some(q => q.lv === c.lv && Math.hypot(q.x - p.x, q.z - p.z) < 1300) || !go(p)) return; seen.add(c.r); o.push({ id: 's' + o.length, k: c.k, n: c.n, room: name(c.r), key: c.r.key, say: c.say, lv: c.lv, x: p.x, y: p.y, z: p.z, lamp: c.it ? [c.it.x, c.it.z] : [p.x, p.z] }); };
  let tries = 0; for (const c of C) if (o.length < MAX - 1 && !seen.has(c.r) && !(o.some(q => q.k === c.k) && C.some(d => d.r === c.r && !o.some(q => q.k === d.k))) && tries++ < 12) put(c); // сначала по одной в комнату
  for (const c of C) if (o.length < (S.levels.length > 1 ? MAX - 1 : 4) && tries++ < 20) put(c);
  const out = S.levels.flatMap(L => L.list.filter(r => r.out && r.area > 5).map(r => ({ r, lv: L.f }))).sort((a, b) => b.r.area - a.r.area)[0]; if (out && o.length < MAX) { const p = nav.near(out.r.cx, out.r.cz, out.r.y, body, { max: 2500 }); if (p && Math.hypot(p.x - from.x, p.z - from.z) > 1200 && go(p)) o.push({ id: 's' + o.length, k: 'deck', n: 'Терраса', room: 'Терраса', say: 'Снаружи дом светится, как фонарь. Ради этого и строят террасы.', lv: out.lv, x: p.x, y: p.y, z: p.z, lamp: [p.x, p.z] }); }
  // Внутрь не попасть (типи, фанерный купол): зажигаем огни вокруг
  if (o.length < 3) { const b = B.stats.box, cx = (b[0] + b[3]) / 2, cz = (b[2] + b[5]) / 2, L = [['С лицевой стороны', 'Отсюда дом видят гости.'], ['Со стороны утра', 'Сюда первым приходит солнце.'], ['За домом', 'Сюда смотрят только хозяева.'], ['Со стороны вечера', 'Здесь лучше всего видно закат.']]; L.forEach(([n, say], i) => { const a = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][i], x = cx - Math.sin(a) * ((b[3] - b[0]) / 2 + 1900) * (i % 2 ? -1 : 1), z = cz - Math.cos(a) * ((b[5] - b[2]) / 2 + 1900), p = nav.near(x, z, nav.ground(x, z), body, { max: 3000, tall: 1500 }); if (p && o.length < 5) o.push({ id: 'o' + i, k: 'yard', n, room: 'Участок', say, lv: 0, x: p.x, y: p.y, z: p.z, lamp: [p.x, p.z], ring: 1 }); }); }
  return o;
}
// Три варианта числа: настоящее и два правдоподобных
// Все три круглые, иначе точное число выдаёт себя
const near3 = (v, h, f) => { const r = x => { const e = 10 ** Math.max(0, Math.floor(Math.log10(x)) - 1); return Math.max(1, Math.round(x / e) * e); }, [a, b] = pick([[.45, 2.1], [.3, 1.8], [2.2, 4], [.25, .55]], h); return { ok: f(r(v)), no: [f(r(v * a)), f(r(v * b))] }; };
// Вопросы: один про характер дома, остальные из расчёта
export function questions(P, B, tale, seed = 1) {
  const s = B.stats, h = hash((P.preset || P.name) + seed), L = [tale.q], n = B.parts.filter(p => p.kind !== 'vis').length, t = s.mass / 1000, top = Math.round((s.box[4] - s.box[1]) / 100) / 10;
  const q1 = near3(n, h, v => nf(v)), car = Math.max(1, Math.round(s.mass / 1400)), q2 = near3(car, h >>> 3, v => nf(v));
  if (P.preset !== 'ply') L.push({ q: 'Угадайте, из скольких примерно деталей меня собирают?', ...q1, why: `Ровно ${nf(n)}. Каждая подписана и есть в списке деталей.` });
  if (car >= 4 && q2.ok !== q2.no[0] && q2.ok !== q2.no[1]) L.push({ q: 'Сколько я вешу, если считать легковыми машинами?', ...q2, why: `Около ${nf(t, t < 10 ? 1 : 0)} т. Это всё держит фундамент.` });
  if (L.length < 3 && top > 1.5) L.push({ q: 'Какого я роста от земли до верха?', ok: nf(top, 1) + ' м', no: [nf(top * 1.7, 1) + ' м', nf(top * .55, 1) + ' м'], why: `${nf(top, 1)} м. Это как ${nf(top / 1.75, 1)} взрослого человека.` });
  return L.slice(0, 3).map((q, i) => { const a = [q.ok, ...q.no], k = (h >>> (i * 2 + 1)) % 3, o = [a[1], a[2]]; o.splice(k, 0, a[0]); return { q: q.q, list: o, ok: k, why: q.why }; });
}
// Где спрятался кот: на мягком или в дальнем углу, но туда можно дойти
export function catSpot(S, items, spots, { nav, body, from, seed = 1 }) {
  const soft = ['bed', 'bedsoft', 'bedlow', 'sofa3', 'sofal', 'arm', 'egg', 'puf', 'bag', 'rug', 'rugo', 'skin', 'daybed', 'lounge', 'chaise', 'tv', 'dine', 'coffee'], L = items.filter(i => soft.includes(i.t) && i.s[1] < 1000).map(it => { const r = S.levels[it.lv] && roomAt(S.levels[it.lv], it.x, it.z); return r ? { it, r, d: Math.min(...spots.map(s => s.lv === it.lv ? Math.hypot(s.x - it.x, s.z - it.z) : 9000)) } : null; }).filter(Boolean).sort((a, b) => b.d - a.d).slice(0, 4);
  const h = hash('cat' + seed); for (let n = 0; n < L.length; n++) { const q = L[(h + n) % L.length], p = nav.near(q.it.x, q.it.z, q.r.y, body, { max: 2200 }); if (!p || !nav.path(from, p, body, { max: 30000 })?.ok) continue; const seat = seatOf(q.it), y = (q.it._y ?? q.r.y) + (seat ? seat.h : q.it.s[1]); return { x: q.it.x, z: q.it.z, y, lv: q.it.lv, r: (q.it.r || 0) * R + .5, on: ITEMS[q.it.t]?.n }; }
  const s = spots.at(-1); if (!s) return null; for (const [a, b] of [[1500, 900], [-1500, 900], [900, -1500], [-900, -1500], [700, 700]]) { const p = nav.near(s.x + a, s.z + b, s.y, body, { max: 900 }); if (p) return { ...p, lv: s.lv, r: 1, on: null }; } return { x: s.x, z: s.z, y: s.y, lv: s.lv, r: 0, on: null };
}
// Звёзды: весь свет, вопросы, кот
export const stars = r => (r.lit >= r.all ? 1 : 0) + (r.right >= Math.ceil(r.asked * 2 / 3) ? 1 : 0) + (r.cat ? 1 : 0);
