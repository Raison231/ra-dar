/* РаДар · «Галерея»: общие правила для сервера, страницы /galereya и кабинета Ра.
   ROOMS   интерьеры: снимок gal/rooms/<id>.jpg, карта света <id>-l.jpg, миниатюра <id>-s.jpg
           px сколько пикселей снимка шириной 1536 приходится на 1 см стены; free [x0, y0, x1, y1] свободная часть стены; at точка, вокруг которой висит картина
   Свой интерьер Александра хранится как q (четыре угла прямоугольника на стене, доли снимка, по часовой от левого верхнего) и s (его размер в см)
   plane(room)      единый вид обоих: {q, s, at}, где at центр картины в см от левого верхнего угла прямоугольника
   homo(s, q)       матрица перспективы: сантиметры стены → доли снимка
   ptsOf(usd, r, v) цена в запасах: доллары × r, где r самый выгодный курс магазина, поэтому запасами не выходит дешевле, чем деньгами */
(function (root, make) { if (typeof module === 'object' && module.exports) module.exports = make(); else root.RAGAL = make(); })(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const IW = 1536, IH = 1024;
  const ROOMS = [
    { id: 'utro', n: 'Утренняя гостиная', px: 3.4, free: [250, 30, 1270, 515], at: [745, 268] },
    { id: 'vecher', n: 'Вечерняя гостиная', px: 3.6, free: [170, 24, 1360, 480], at: [768, 250] },
    { id: 'spalnya', n: 'Спальня', px: 3.8, free: [250, 24, 1280, 485], at: [768, 252] },
    { id: 'kabinet', n: 'Кабинет', px: 3.2, free: [300, 30, 1230, 540], at: [745, 285] },
    { id: 'zal', n: 'Выставочный зал', px: 1.75, free: [90, 110, 1446, 640], at: [768, 372] },
    { id: 'stolovaya', n: 'Столовая', px: 3.1, free: [520, 30, 1480, 560], at: [850, 290] },
    { id: 'loft', n: 'Лофт', px: 3.3, free: [300, 30, 1500, 535], at: [775, 285] },
    { id: 'parizh', n: 'Парижская квартира', px: 3.5, free: [275, 48, 1262, 440], at: [768, 245] },
    { id: 'tishina', n: 'Тихая прихожая', px: 3.8, free: [290, 30, 1460, 630], at: [780, 330] },
    { id: 'restoran', n: 'Ресторан', px: 3, free: [90, 70, 1446, 535], at: [768, 300] },
    { id: 'villa', n: 'Вилла у моря', px: 3.4, free: [330, 30, 1380, 545], at: [800, 290] },
    { id: 'priem', n: 'Комната для встреч', px: 3.3, free: [230, 24, 1490, 480], at: [775, 260] }
  ];
  const byId = Object.fromEntries(ROOMS.map(r => [r.id, r]));
  const FRAMES = { none: ['Без рамы', '', 0], black: ['В чёрной раме', '#17151a', 2], white: ['В белой раме', '#efece6', 2], oak: ['В раме из дуба', '#b08a5b', 2.2], walnut: ['В раме из ореха', '#5a3a26', 2.4], gold: ['В золотой раме', '#c39a4c', 4] }; // подпись, цвет, ширина в см
  const MODES = { fix: 'Точная цена', gift: 'Свободный взнос', ask: 'Цена по запросу' };

  const plane = r => { if (r.q) return { q: r.q, s: r.s, at: [r.s[0] / 2, r.s[1] / 2], own: true }; const [a, b, c, d] = r.free, f = (x, y) => [x / IW, y / IH]; return { q: [f(a, b), f(c, b), f(c, d), f(a, d)], s: [(c - a) / r.px, (d - b) / r.px], at: [(r.at[0] - a) / r.px, (r.at[1] - b) / r.px] }; };
  /* прямоугольник s[0]×s[1] → четырёхугольник q. Матрица 3×3 построчно */
  function homo(s, q) {
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, a1 = x1 - x2, a2 = x3 - x2, b1 = y1 - y2, b2 = y3 - y2, d = a1 * b2 - a2 * b1;
    const g = (sx * b2 - a2 * sy) / d, h = (a1 * sy - sx * b1) / d; return [(x1 - x0 + g * x1) / s[0], (x3 - x0 + h * x3) / s[1], x0, (y1 - y0 + g * y1) / s[0], (y3 - y0 + h * y3) / s[1], y0, g / s[0], h / s[1], 1];
  }
  const map = (m, x, y) => { const w = m[6] * x + m[7] * y + m[8]; return [(m[0] * x + m[1] * y + m[2]) / w, (m[3] * x + m[4] * y + m[5]) / w]; };
  const inv = m => { const [a, b, c, d, e, f, g, h, i] = m, A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, D = a * A + b * B + c * C; return [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d].map(v => v / D); };
  /* четырёхугольник годится, если он выпуклый, идёт по часовой и не вырожден */
  const okQuad = q => Array.isArray(q) && q.length === 4 && q.every(p => Array.isArray(p) && p.length === 2 && p.every(v => Number.isFinite(v) && v >= -.02 && v <= 1.02)) && [0, 1, 2, 3].every(i => { const a = q[i], b = q[(i + 1) % 4], c = q[(i + 2) % 4]; return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 2e-4; });
  /* помещается ли картина на свободную стену. У своих интерьеров границ стены не знаем, поэтому решает Александр */
  const fits = (r, w, h, fr) => { if (r.q) return true; const p = plane(r), b = (FRAMES[fr] || FRAMES.none)[2] * 2; return w + b <= p.s[0] && h + b <= p.s[1]; };

  const worth = w => (w.energy || 0) + (w.resource || 0) * 3 + (w.state || 0) * 9;
  const split = v => { const state = Math.floor(v * .4 / 9), resource = Math.floor(v * .4 / 3); return { energy: Math.round(v - state * 9 - resource * 3), resource, state }; }; // смесь та же, что у раздела «Картины» в «Возможностях»
  const PMAX = 2e6, ptsOf = (usd, rate, own) => { const v = own > 0 ? own : Math.ceil(usd * rate / 10) * 10; return v > 0 && v <= PMAX ? split(v) : null; };
  /* самый выгодный курс среди пакетов и боксов: сколько энергии даёт один доллар */
  const rateOf = items => items.reduce((m, x) => x.w && !x.off && x.usd > 0 ? Math.max(m, worth(x.w) / x.usd) : m, 100);

  const HOLD = 48, code = id => 'РА-К-' + String(id).padStart(4, '0');
  /* чего не хватает до публикации */
  const lacks = a => [!a.title && 'название', !a.main && 'главное фото', !(a.w > 0 && a.h > 0) && 'размер', a.mode === 'fix' && !(a.usd > 0) && 'цена', a.mode === 'gift' && !(a.min > 0) && 'минимальный взнос'].filter(Boolean);

  /* ---------- созвучия: несколько картин на одной стене ----------
     Набор: items [{id, pct}] картины и сколько процентов каждой Александр берёт на себя, usd своя цена за всё (0: считаем сами), scenes [{id, p: [{id, x, y}]}] стены, x и y центр картины в см от точки at интерьера */
  const SMAX = 12, setCode = id => 'РА-С-' + String(id).padStart(4, '0'), cent = v => Math.round(v * 100) / 100, baseOf = x => x.mode === 'fix' ? x.usd : x.mode === 'gift' ? x.min : 0, cutPct = v => Math.max(0, Math.min(95, Math.trunc(+v) || 0));
  /* цена набора. full сумма картин по отдельности, sum после процентов по картинам, usd итог, pct сколько Александр берёт на себя от всей суммы */
  function setPrice(s, find) {
    const parts = s.items.map(o => { const x = find(o.id), b = x ? baseOf(x) : 0, pct = cutPct(o.pct); return { id: o.id, full: b, pct: b ? pct : 0, usd: cent(b * (100 - pct) / 100) }; }), ask = parts.some(p => !(p.full > 0)), full = cent(parts.reduce((n, p) => n + p.full, 0)), sum = cent(parts.reduce((n, p) => n + p.usd, 0)), own = +s.usd > 0 ? cent(+s.usd) : 0, usd = own || (ask ? 0 : sum);
    return { parts, ask: ask && !own, full: ask ? 0 : full, sum, own, usd, pct: !ask && usd < full ? Math.floor(cent((1 - usd / full) * 100)) : 0 };
  }
  const outer = a => { const b = (FRAMES[a.frame] || FRAMES.none)[2] * 2; return { w: a.w + b, h: a.h + b }; };
  const boxOf = (p, z) => p.length ? { x0: Math.min(...p.map((o, i) => o.x - z[i].w / 2)), x1: Math.max(...p.map((o, i) => o.x + z[i].w / 2)), y0: Math.min(...p.map((o, i) => o.y - z[i].h / 2)), y1: Math.max(...p.map((o, i) => o.y + z[i].h / 2)) } : { x0: 0, x1: 0, y0: 0, y1: 0 };
  const cross = (p, z) => p.some((a, i) => p.some((b, j) => j > i && Math.abs(a.x - b.x) < (z[i].w + z[j].w) / 2 - .5 && Math.abs(a.y - b.y) < (z[i].h + z[j].h) / 2 - .5));
  const WAYS = { row: 'В ряд', top: 'По верхнему краю', grid: 'В два ряда', col: 'Столбиком', cloud: 'Облаком' };
  /* готовая развеска: z размеры картин с рамами, gap зазор в см. Ответ: центры картин, вся группа вокруг нуля */
  function arrange(way, z, gap) {
    const line = (I, y) => { const W = I.reduce((n, i) => n + z[i].w, 0) + gap * (I.length - 1), H = Math.max(...I.map(i => z[i].h)); let x = -W / 2; return { H, p: I.map(i => { x += z[i].w; const o = { i, x: x - z[i].w / 2, y: way === 'top' ? y - H / 2 + z[i].h / 2 : y }; x += gap; return o; }) }; }, all = z.map((_, i) => i); let L = [];
    if (way === 'col') { let y = 0; L = all.map(i => { const o = { i, x: 0, y: y + z[i].h / 2 }; y += z[i].h + gap; return o; }); }
    else if (way === 'grid' && z.length > 2) { /* делим так, чтобы ряды вышли близкими по ширине */ const W = z.reduce((n, a) => n + a.w, 0); let n = 0, k = 0; while (k < z.length - 1 && n + z[k].w / 2 < W / 2) n += z[k++].w; const a = line(all.slice(0, Math.max(1, k)), 0), b = line(all.slice(Math.max(1, k)), 0), d = (a.H + b.H) / 2 + gap; L = [...a.p, ...b.p.map(o => ({ ...o, y: o.y + d }))]; }
    else if (way === 'cloud') { /* самая большая в центре, остальные по одной прикладываем туда, где группа остаётся плотнее */
      const I = [...all].sort((a, b) => z[b].w * z[b].h - z[a].w * z[a].h); L = [{ i: I[0], x: 0, y: 0 }];
      for (const i of I.slice(1)) { let best = null; for (const o of L) { const dx = (z[i].w + z[o.i].w) / 2 + gap, dy = (z[i].h + z[o.i].h) / 2 + gap, ex = (z[o.i].w - z[i].w) / 2, ey = (z[o.i].h - z[i].h) / 2, C = []; for (const s of [-1, 1]) for (const t of [-1, 0, 1]) { C.push([o.x + s * dx, o.y + t * ey], [o.x + t * ex, o.y + s * dy]); }
        for (const [x, y] of C) { if (L.some(q => Math.abs(q.x - x) < (z[i].w + z[q.i].w) / 2 + gap - .01 && Math.abs(q.y - y) < (z[i].h + z[q.i].h) / 2 + gap - .01)) continue; const T = [...L, { i, x, y }], b = boxOf(T, T.map(q => z[q.i])), v = (b.x1 - b.x0) + 1.5 * (b.y1 - b.y0) + Math.hypot(x, y) * .3; if (!best || v < best.v) best = { v, i, x, y }; } }
        L.push({ i, x: best.x, y: best.y }); } }
    else L = line(all, 0).p;
    L.sort((a, b) => a.i - b.i); const b = boxOf(L, z), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2; return L.map(o => ({ x: o.x - cx, y: o.y - cy }));
  }
  /* двигает всю группу внутрь стены. ok: поместилась ли она целиком. У своих интерьеров края стены не знаем */
  function settle(room, p, z) { if (room.q) return { p, ok: true }; const P = plane(room), b = boxOf(p, z), sh = (lo, hi, at, full) => hi - lo > full + .01 ? [full / 2 - at - (lo + hi) / 2, false] : [lo < -at ? -at - lo : hi > full - at ? full - at - hi : 0, true], [dx, a] = sh(b.x0, b.x1, P.at[0], P.s[0]), [dy, c] = sh(b.y0, b.y1, P.at[1], P.s[1]); return { p: p.map(o => ({ ...o, x: o.x + dx, y: o.y + dy })), ok: a && c }; }
  const setLacks = (s, find) => [!s.title && 'название', s.items.length < 2 && 'хотя бы две картины', s.items.some(o => { const x = find(o.id); return !x || x.status !== 'live'; }) && 'только картины, которые в продаже', !(s.scenes || []).length && 'хотя бы один интерьер'].filter(Boolean);
  return { SMAX, setCode, setPrice, baseOf, outer, boxOf, cross, WAYS, arrange, settle, setLacks, cutPct, IW, IH, ROOMS, byId, FRAMES, MODES, plane, homo, map, inv, okQuad, fits, worth, split, ptsOf, rateOf, PMAX, HOLD, code, lacks };
});
