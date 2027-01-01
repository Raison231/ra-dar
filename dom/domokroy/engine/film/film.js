// Ролик как данные: куски, подписи, звук. Здесь раскладка по времени, приведение к виду и правки таймлайна.
import { SHOTS, EASE, LENS } from './shots.js';
import { MUSIC } from './music.js';
export const FMT = { '9x16': ['Вертикально', 1080, 1920, 'Рилс, сторис, шортс'], '16x9': ['Широко', 1920, 1080, 'YouTube, сайт, презентация'], '1x1': ['Квадрат', 1080, 1080, 'Лента, маркетплейс'], '4x5': ['Лента 4:5', 1080, 1350, 'Пост в ленте'] };
export const TR = { cut: ['Склейка', 0], fade: ['Растворение', .5], black: ['Через чёрное', .6], white: ['Вспышка', .36], whip: ['Смаз вбок', .34], zoom: ['Зум', .4], wipe: ['Шторка', .5], slide: ['Сдвиг', .45], iris: ['Круг', .5] };
export const LOOKS = { clean: 'Чисто', warm: 'Тёплый', cold: 'Холодный', film: 'Плёнка', drama: 'Драма', pastel: 'Пастель', mono: 'Чёрно-белый', night: 'Неон' };
export const MATTE = { none: 'Как есть', clay: 'Белый макет', draft: 'Чертёж' };
export const FRAMES = { none: 'Без рамки', phone: 'Телефон', laptop: 'Ноутбук', poster: 'Постер', card: 'Карточка' };
export const STYLES = { big: 'Заголовок', mid: 'Подзаголовок', num: 'Цифра', low: 'Подпись снизу', tag: 'Плашка', list: 'Список', cta: 'Кнопка', sign: 'Подпись автора' };
export const ANIMS = { up: 'Снизу', mask: 'Из-за линии', type: 'Печатается', pop: 'Пружина', fade: 'Проявляется', words: 'По словам', none: 'Сразу' };
const num = (v, d) => Number.isFinite(+v) && v !== null && v !== '' ? +v : d, cl = (v, a, b) => Math.max(a, Math.min(b, v)), pick = (o, k, d) => Object.hasOwn(o, k) ? k : d, s = (v, n) => String(v ?? '').slice(0, n);
let n = 0; export const uid = p => p + Date.now().toString(36).slice(-5) + (n++).toString(36);
export const MIN = .3, r30 = v => Math.round(v * 30) / 30;
// Чужой или старый ролик → полный и безопасный вид. Неизвестное отбрасывается
export function check(f) {
  if (!f || typeof f !== 'object' || !Array.isArray(f.clips)) return null; const ids = new Set(), id = (v, p) => { v = typeof v === 'string' && /^[\w-]{1,40}$/.test(v) && !ids.has(v) ? v : uid(p); ids.add(v); return v; };
  const clips = f.clips.slice(0, 120).map(c => { if (!c) return null; const k = pick({ shot: 1, media: 1, card: 1 }, c.k, 'shot'), q = { id: id(c.id, 'c'), k, d: Math.round(cl(num(c.d, 4), MIN, 120) * 1000) / 1000 };
    if (c.tr && TR[c.tr.k] && c.tr.k !== 'cut') q.tr = { k: c.tr.k, d: r30(cl(num(c.tr.d, TR[c.tr.k][1]), .1, 2)) };
    if (k === 'shot') { q.shot = pick(SHOTS, c.shot, 'arc'); const p = {}; for (const a of ['az', 'el', 'dist', 'h', 'n']) if (c.p?.[a] != null && Number.isFinite(+c.p[a])) p[a] = a === 'dist' ? cl(+c.p[a], .15, 8) : +c.p[a]; if (c.p?.dir === -1) p.dir = -1; if (q.shot === 'path') p.pts = (c.p?.pts || []).slice(0, 400).filter(a => Array.isArray(a?.p) && Array.isArray(a.t) && [...a.p, ...a.t].length === 6 && [...a.p, ...a.t].every(Number.isFinite)).map(a => ({ p: a.p, t: a.t, f: cl(num(a.f, 40), 5, 120), ...(a.w ? { w: cl(num(a.w, 1), .05, 20) } : {}) })); q.p = p;
      if (EASE[c.ease]) q.ease = c.ease; if (LENS[c.lens]) q.lens = c.lens; else if (Number.isFinite(c.lens)) q.lens = cl(c.lens, 5, 110); for (const a of ['dof', 'shake']) if (c[a] != null) q[a] = cl(num(c[a], 0), 0, 3); if (MATTE[c.matte] && c.matte !== 'none') q.matte = c.matte; if (c.asm) q.asm = c.asm.slice(0, 2).map(v => cl(num(v, 1), 0, 1)); if (c.ex) q.ex = cl(num(c.ex, 0), 0, 1.4); for (const a of ['dims', 'tags', 'nobody', 'drive', 'things']) if (c[a] != null) q[a] = c[a] ? 1 : 0; if (Array.isArray(c.w) && c.w.length === 2 && c.w.every(Number.isFinite)) q.w = c.w.map(v => cl(v, 0, 1)); if (c.speed) q.speed = cl(num(c.speed, 1), .1, 4); }
    if (k === 'media') { q.m = s(c.m, 60); q.in = Math.max(0, num(c.in, 0)); q.kb = num(c.kb, 1); q.fit = c.fit === 'in' ? 'in' : 'fill'; q.vol = cl(num(c.vol, 0), 0, 1); q.img = c.img ? 1 : 0; q.n = s(c.n, 60); }
    if (k === 'card') { q.bg = s(c.bg || '#14201c', 9); q.bg2 = s(c.bg2 || '', 9); }
    if (c.set) q.set = setOf(c.set); if (LOOKS[c.look]) q.look = c.look; if (FRAMES[c.frame] && c.frame !== 'none') q.frame = c.frame; return q; }).filter(Boolean);
  if (!clips.length) return null; const has = new Set(clips.map(c => c.id)), L = f.look || {}, a = f.audio || {};
  const texts = (f.texts || []).slice(0, 120).filter(t => t && has.has(t.c)).map(t => ({ id: id(t.id, 't'), c: t.c, o: Math.max(-20, r30(num(t.o, 0))), d: r30(cl(num(t.d, 2), .3, 120)), text: s(t.text, 400), st: pick(STYLES, t.st, 'big'), an: pick(ANIMS, t.an, 'up'), x: cl(num(t.x, .5), 0, 1), y: cl(num(t.y, .2), 0, 1), k: cl(num(t.k, 1), .3, 3), ...(t.al ? { al: pick({ left: 1, center: 1, right: 1 }, t.al, 'center') } : {}), ...(t.col ? { col: s(t.col, 9) } : {}) }));
  return { v: 1, fmt: pick(FMT, f.fmt, '9x16'), ...(f.tpl ? { tpl: s(f.tpl, 40) } : {}), set: setOf(f.set), clips, texts, audio: { music: pick(MUSIC, a.music, 'luxe'), vol: cl(num(a.vol, .6), 0, 1), fx: cl(num(a.fx, .6), 0, 1), ...(a.own ? { own: s(a.own, 60), on: s(a.on, 60) } : {}), vo: (a.vo || []).slice(0, 20).map(v => ({ id: id(v.id, 'v'), m: s(v.m, 60), at: Math.max(0, num(v.at, 0)), d: Math.max(.1, num(v.d, 1)), n: s(v.n, 60) })) }, look: { g: pick(LOOKS, L.g, 'clean'), grain: cl(num(L.grain, .15), 0, 1), vig: cl(num(L.vig, .25), 0, 1), bloom: cl(num(L.bloom, .3), 0, 1), bars: L.bars ? 1 : 0, acc: s(L.acc || '#ff7a2f', 9), ink: s(L.ink || '#ffffff', 9) }, ...(f.furn === 0 ? { furn: 0 } : {}), brand: s(f.brand, 60), call: s(f.call, 80) };
}
// Место съёмки: own место проекта, studio фон, road дорога тест-драйва
const setOf = q => { if (!q || typeof q !== 'object') return null; const o = { k: pick({ own: 1, studio: 1, road: 1 }, q.k, 'own') }; if (q.id) o.id = s(q.id, 30); for (const k of ['hour', 'slope']) if (q[k] != null && Number.isFinite(+q[k])) o[k] = +q[k]; for (const k of ['sky', 'season', 'time']) if (q[k]) o[k] = s(q[k], 12); return o; };
// Раскладка: куски встык, переход рисует хвост прошлого куска поверх начала следующего
export function layout(f) { let t = 0; const L = f.clips.map((c, i) => { const q = { c, i, t0: t, t1: t + c.d }; t += c.d; return q; }); L.total = t; L.at = x => { for (const q of L) if (x < q.t1 - 1e-6) return q; return L.at(-1) || L[L.length - 1]; }; return { list: L, total: t }; }
export function when(f, t) { const { list, total } = layout(f); let q = list.find(q => t < q.t1 - 1e-6) || list[list.length - 1]; const o = { q, u: (t - q.t0) / q.c.d, s: t - q.t0, total }, tr = q.i && q.c.tr; if (tr && o.s < tr.d) { const b = list[q.i - 1]; o.prev = { q: b, u: (t - b.t0) / b.c.d, s: t - b.t0 }; o.tr = tr; o.k = o.s / tr.d; } return o; }
export const textsAt = (f, t) => { const st = new Map(layout(f).list.map(q => [q.c.id, q.t0])); return f.texts.map(x => ({ x, s: t - st.get(x.c) - x.o })).filter(q => q.s >= 0 && q.s < q.x.d); };
// ---------- правки: возвращают новый ролик ----------
const re = (f, clips, texts = f.texts) => ({ ...f, clips, texts });
export const put = (f, c, i = f.clips.length) => re(f, [...f.clips.slice(0, i), c, ...f.clips.slice(i)]);
export const set = (f, id, o) => re(f, f.clips.map(c => c.id === id ? { ...c, ...o } : c));
export const setText = (f, id, o) => re(f, f.clips, f.texts.map(t => t.id === id ? { ...t, ...o } : t));
export const drop = (f, id) => f.clips.length < 2 ? f : re(f, f.clips.filter(c => c.id !== id), f.texts.filter(t => t.c !== id));
export const move = (f, id, to) => { const i = f.clips.findIndex(c => c.id === id), l = [...f.clips], [c] = l.splice(i, 1); l.splice(cl(to, 0, l.length), 0, c); return re(f, l); };
export function copy(f, id) { const i = f.clips.findIndex(c => c.id === id), c = { ...structuredClone(f.clips[i]), id: uid('c') }; return re(put(f, c, i + 1), put(f, c, i + 1).clips, [...f.texts, ...f.texts.filter(t => t.c === id).map(t => ({ ...t, id: uid('t'), c: c.id }))]); }
// Разрез: у пролёта обе половины продолжают одно движение (поля a и b: какую часть пролёта показать)
export function split(f, t) { const w = when(f, t), c = w.q.c, a = r30(w.s); if (a < MIN || c.d - a < MIN) return f; const [x, y] = c.w || [0, 1], m = x + (y - x) * (a / c.d), l = { ...c, d: a }, r = { ...structuredClone(c), id: uid('c'), d: r30(c.d - a) }; delete r.tr; if (c.k === 'shot') { l.w = [x, m]; r.w = [m, y]; } if (c.k === 'media') r.in = (c.in || 0) + a; const g = re(f, f.clips.flatMap(q => q.id === c.id ? [l, r] : [q])); g.texts = f.texts.map(q => q.c === c.id && q.o >= a ? { ...q, c: r.id, o: r30(q.o - a) } : q); return g; }
// Длины кусков под такт музыки
export const beats = f => { const b = 60 / MUSIC[f.audio.music].bpm; let t = 0, e = 0; return re(f, f.clips.map(c => { t += c.d; const k = Math.max(1, Math.round((t - e) / b)), d = k * b; e += d; return { ...c, d: Math.round(d * 1000) / 1000 }; })); };
