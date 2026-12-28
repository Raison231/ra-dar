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
  return { IW, IH, ROOMS, byId, FRAMES, MODES, plane, homo, map, inv, okQuad, fits, worth, split, ptsOf, rateOf, PMAX, HOLD, code, lacks };
});
