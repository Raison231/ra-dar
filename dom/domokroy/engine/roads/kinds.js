// Виды дорог и покрытий. Без three.js. Метры. Договор: update-2027/dorogi.md. Новый вид: одна строка здесь, рисование и каталог подхватят сами.
// g группа каталога; sf покрытие; walk тротуар; st: есть разметка (стоп-линии, переходы); ed: линия у края (1 белая, 2 жёлтая); curb: бордюр трассы [цвет, цвет, шаг]
// L: линии [доля полуширины, + метры, рисунок 0 сплошная 1 прерывистая 2 частая 3 редкая, цвет 0 белый 1 жёлтый 2 синий 3 красный 4 голубой неон 5 розовый неон]; не по центру: с двух сторон
// B: цветные полосы [от края, до, цвет, сторона: 0 обе, 1 правая]; arr: стрелки; bay: места вдоль бордюра; gm: трава посередине 0…1; rut: колеи
// md: полуширина разделительной, mt: 1 газон 2 бетон 3 плитка; vg: газон между бордюром и тротуаром; bk: велодорожка на тротуаре; wc цвет плитки, wp: 0 кирпичиком 1 крупная 2 доска
// row: что растёт и стоит вдоль [{ t, gap, d: от наружного края, m: 1 посередине, s }]; rail: ограждение [вид, d, посередине?]; lamp: фонари [вид, шаг]
const A = { surf: 'asphalt', sf: 'asphalt' }, C1 = [[0, 0, 1, 0]], Y2 = [[0, .14, 0, 1]], W2 = [[0, .14, 0, 0]];
export const KINDS = {
  road: { n: 'Дорога', g: 'city', w: 6, ...A, line: 1, st: 1, ed: 1, L: C1 },
  street: { n: 'Улица с тротуаром', g: 'city', w: 7, ...A, line: 1, walk: 1.8, st: 1, ed: 1, L: C1 },
  avenue: { n: 'Проспект', g: 'city', w: 13, ...A, line: 1, walk: 2.6, st: 2, ed: 1, L: [...W2, [.5, 0, 1, 0]] },
  dirt: { n: 'Грунтовка', g: 'soft', w: 4, surf: 'dirt', sf: 'dirt', st: 0, gm: .5 },
  gravelr: { n: 'Гравийная', g: 'soft', w: 4.5, surf: 'gravel', sf: 'gravel', st: 0 },
  cobble: { n: 'Брусчатка', g: 'stone', w: 5, surf: 'concrete', sf: 'cobble', walk: 1.2, st: 0 },
  conc: { n: 'Бетонка, заезд', g: 'old', w: 4, surf: 'concrete', sf: 'concrete', st: 0 },
  track: { n: 'Гоночная трасса', g: 'sport', w: 9, ...A, curb: ['#dadada', '#c23026', 3], st: 3 },
  // город
  alley: { n: 'Аллея с деревьями', g: 'city', w: 7, ...A, walk: 3.4, vg: 1.5, st: 1, ed: 1, L: C1, row: [{ t: 'linden', gap: 11, d: -2.55, s: .7 }], lamp: ['modern', 22] },
  lane1: { n: 'Односторонняя', g: 'city', w: 7, ...A, walk: 1.8, st: 1, ed: 1, L: C1, arr: 1 },
  yard: { n: 'Тихий двор', g: 'city', w: 5.5, ...A, walk: 1.5, wc: '#b58d76', st: 0 },
  velo: { n: 'Улица с велополосами', g: 'city', w: 10, ...A, walk: 1.8, st: 1, L: [...C1, [1, -1.75, 0, 0]], B: [[.12, 1.68, '#a8432f', 0]] },
  velog: { n: 'Зелёные велополосы', g: 'city', w: 10, ...A, walk: 2, st: 1, L: [...C1, [1, -1.75, 2, 0]], B: [[.12, 1.68, '#3f8a5a', 0]] },
  busr: { n: 'С автобусной полосой', g: 'city', w: 13.5, ...A, walk: 2.6, st: 2, L: [...Y2, [1, -3.5, 0, 0]], B: [[.15, 3.42, '#8f3a30', 0]] },
  parkst: { n: 'С парковкой вдоль', g: 'city', w: 11, ...A, walk: 1.8, st: 1, L: [...C1, [1, -2.25, 0, 0]], bay: 1 },
  ystreet: { n: 'С жёлтой осевой', g: 'city', w: 8, ...A, walk: 2, wc: '#b9b4a8', wp: 1, st: 1, ed: 1, L: Y2 },
  blvd: { n: 'Бульвар с деревьями', g: 'city', w: 17, ...A, walk: 2.6, st: 2, ed: 1, md: 2, mt: 1, L: [[.56, .9, 1, 0]], row: [{ t: 'maple', gap: 13, m: 1, s: .75 }, { t: 'bed', gap: 13, m: 1, o: .5 }], lamp: ['modern', 24] },
  palms: { n: 'Пальмовая набережная', g: 'city', w: 15, ...A, walk: 3.4, wc: '#d2b48c', wp: 1, st: 2, ed: 1, md: 1.4, mt: 3, L: [[.55, .7, 1, 0]], row: [{ t: 'washi', gap: 12, m: 1, s: .8 }, { t: 'date', gap: 18, d: -.9, s: .6 }], lamp: ['modern', 24] },
  flower: { n: 'Улица с сакурой', g: 'city', w: 6.5, ...A, walk: 3.2, vg: 1.3, wc: '#c7a79a', st: 1, ed: 1, L: C1, row: [{ t: 'sakura', gap: 10, d: -2.5, s: .7 }, { t: 'rose', gap: 10, d: -2.5, o: .5 }], lamp: ['lantern', 20] },
  av6: { n: 'Широкий проспект', g: 'city', w: 21, ...A, walk: 3, st: 2, ed: 1, L: [...Y2, [.333, 0, 1, 0], [.667, 0, 1, 0]], lamp: ['modern', 26] },
  veloA: { n: 'Улица с велодорожкой', g: 'city', w: 7, ...A, walk: 3.6, bk: 1, st: 1, ed: 1, L: C1, lamp: ['modern', 24] },
  // за городом
  hwy: { n: 'Загородное шоссе', g: 'hwy', w: 9.5, ...A, st: 1, L: [...C1, [1, -1.15, 0, 0]], rail: ['mark'] },
  hwy4: { n: 'Шоссе с отбойником', g: 'hwy', w: 18, ...A, st: 2, L: [[.5, 0, 3, 0], [1, -1.2, 0, 0], [0, .75, 0, 1]], rail: ['rail', .45, 'jersey'] },
  auto: { n: 'Автомагистраль', g: 'hwy', w: 27, ...A, st: 2, md: 2, mt: 1, L: [[.39, 0, 3, 0], [.64, 0, 3, 0], [1, -2, 0, 0], [0, 2.5, 0, 1]], rail: ['rail', .5, 'rail2'], lamp: ['modern', 34] },
  mount: { n: 'Горный серпантин', g: 'hwy', w: 7, ...A, st: 1, ed: 1, L: Y2, rail: ['rail', .35] },
  mstone: { n: 'Горная со стенкой', g: 'hwy', w: 6.5, sf: 'old', surf: 'asphalt', st: 1, ed: 1, L: [[0, 0, 0, 0]], rail: ['stone', .4] },
  coast: { n: 'Дорога у моря', g: 'hwy', w: 7.5, ...A, st: 1, ed: 1, L: C1, rail: ['bal', .4], lamp: ['post', 22] },
  forest: { n: 'Лесная асфальтовая', g: 'hwy', w: 6, sf: 'old', surf: 'asphalt', st: 1, L: C1, row: [{ t: 'fir', gap: 9, d: 4.5, s: .7 }, { t: 'birch', gap: 13, d: 7, s: .8 }, { t: 'fern', gap: 7, d: 2 }] },
  cypr: { n: 'Тосканская аллея', g: 'hwy', w: 5, surf: 'gravel', sf: 'chalk', st: 0, row: [{ t: 'cypress', gap: 7, d: 1.6, s: .8 }] },
  desert: { n: 'Пустынное шоссе', g: 'hwy', w: 8, sf: 'old', surf: 'asphalt', st: 1, ed: 1, L: [[0, 0, 3, 1]], row: [{ t: 'agave', gap: 23, d: 4 }, { t: 'rock', gap: 41, d: 6 }] },
  runway: { n: 'Взлётная полоса', g: 'hwy', w: 30, ...A, st: 0, L: [[0, .25, 3, 0], [1, -1, 0, 0], [1, -1.5, 0, 0]], row: [{ t: 'sphere', gap: 24, d: 1, s: .5 }] },
  taxiw: { n: 'Рулёжная дорожка', g: 'hwy', w: 14, surf: 'concrete', sf: 'plates', st: 0, L: [[0, .0, 0, 1], [1, -.5, 0, 1]], row: [{ t: 'boll', gap: 16, d: .8, s: .6 }] },
  // старые
  oldr: { n: 'Старая дорога', g: 'old', w: 5.5, sf: 'old', surf: 'asphalt', st: 1, L: [[0, 0, 1, 0]] },
  bare: { n: 'Асфальт без разметки', g: 'old', w: 5, ...A, st: 0 },
  plate: { n: 'Из бетонных плит', g: 'old', w: 6, surf: 'concrete', sf: 'plates', st: 0 },
  tracks2: { n: 'Колейная из плит', g: 'old', w: 3.6, surf: 'concrete', sf: 'plates', st: 0, strip: 1 },
  oldcob: { n: 'Старый булыжник', g: 'old', w: 5, surf: 'rock', sf: 'rubble', st: 0 },
  // грунт
  dirt2: { n: 'Широкая грунтовка', g: 'soft', w: 7, surf: 'dirt', sf: 'dirt', st: 0 },
  trail: { n: 'Лесная тропа', g: 'soft', w: 2, surf: 'dirt', sf: 'forestd', st: 0 },
  forestd: { n: 'Лесная колея', g: 'soft', w: 3.6, surf: 'dirt', sf: 'forestd', st: 0, gm: .9, row: [{ t: 'fern', gap: 8, d: 1.2 }] },
  field: { n: 'Полевая в траве', g: 'soft', w: 3.4, surf: 'dirt', sf: 'dirt', st: 0, gm: 1.3, row: [{ t: 'grass', gap: 9, d: 1.4, s: .7 }] },
  clay: { n: 'Красная глина', g: 'soft', w: 5, surf: 'dirt', sf: 'clay', st: 0 },
  sandr: { n: 'Песчаная', g: 'soft', w: 4.5, surf: 'sand', sf: 'sand', st: 0 },
  chalkr: { n: 'Белая щебёнка', g: 'soft', w: 4.5, surf: 'gravel', sf: 'chalk', st: 0 },
  lava: { n: 'Чёрный песок', g: 'soft', w: 5, surf: 'lava', sf: 'black', st: 0 },
  ranch: { n: 'Дорога на ранчо', g: 'soft', w: 4.5, surf: 'dirt', sf: 'dirt', st: 0, gm: .5, rail: ['wood', .8] },
  lavr: { n: 'Лавандовая', g: 'soft', w: 4, surf: 'gravel', sf: 'chalk', st: 0, row: [{ t: 'lav', gap: 1.5, d: .7, s: 1.2 }] },
  // камень и плитка
  brickr: { n: 'Кирпичная ёлочкой', g: 'stone', w: 5.5, surf: 'concrete', sf: 'brick', walk: 1.4, wc: '#b7aca0', st: 0 },
  fanr: { n: 'Европейская веером', g: 'stone', w: 6, surf: 'concrete', sf: 'fan', walk: 1.8, wc: '#a9a59c', wp: 1, st: 0, lamp: ['lantern', 18] },
  hexr: { n: 'Шестигранная плитка', g: 'stone', w: 5, surf: 'concrete', sf: 'hex', st: 0 },
  granr: { n: 'Гранитная', g: 'stone', w: 7, surf: 'concrete', sf: 'granite', walk: 2.2, wc: '#8d8a86', wp: 1, st: 0, lamp: ['modern', 20] },
  colr: { n: 'Цветная плитка', g: 'stone', w: 5, surf: 'concrete', sf: 'color', st: 0 },
  hedger: { n: 'Садовая с изгородью', g: 'stone', w: 4, surf: 'concrete', sf: 'paver', st: 0, rail: ['hedge', .7], lamp: ['boll', 7] },
  pedz: { n: 'Пешеходная улица', g: 'stone', w: 9, surf: 'concrete', sf: 'granite', st: 0, md: 1.1, mt: 1, row: [{ t: 'jmaple', gap: 12, m: 1, s: .9 }, { t: 'bench', gap: 12, d: -.9, turn: 1 }], lamp: ['modern', 16] },
  // пешком и на велосипеде
  bike: { n: 'Велодорожка', g: 'walk', w: 3, sf: 'redas', surf: 'asphalt', st: 0, ed: 1, L: [[0, 0, 2, 0]] },
  bikeg: { n: 'Зелёная велодорожка', g: 'walk', w: 3, sf: 'greenas', surf: 'asphalt', st: 0, ed: 1, L: [[0, 0, 2, 0]] },
  parkw: { n: 'Парковая аллея', g: 'walk', w: 4, surf: 'concrete', sf: 'paver', st: 0, row: [{ t: 'bench', gap: 16, d: .7, turn: 1 }, { t: 'linden', gap: 9, d: 3, s: .7 }], lamp: ['post', 16] },
  board: { n: 'Деревянный настил', g: 'walk', w: 3, surf: 'rock', sf: 'wood', st: 0, rail: ['rope', -.12] },
  pier: { n: 'Дощатая набережная', g: 'walk', w: 6, surf: 'rock', sf: 'wood', st: 0, row: [{ t: 'bench', gap: 15, d: -.7, turn: 1 }], lamp: ['modern', 15] },
  prom: { n: 'Набережная с балюстрадой', g: 'walk', w: 7, surf: 'concrete', sf: 'granite', st: 0, rail: ['bal', -.3], lamp: ['post', 15] },
  garden: { n: 'Садовая дорожка', g: 'walk', w: 1.8, surf: 'gravel', sf: 'chalk', st: 0, row: [{ t: 'ball', gap: 3, d: .6, s: .7 }], lamp: ['boll', 6] },
  japan: { n: 'Японская тропа', g: 'walk', w: 2.4, surf: 'rock', sf: 'rubble', st: 0, row: [{ t: 'bamboo', gap: 6, d: 1.6, s: .8 }, { t: 'torii', gap: 26, m: 1, s: 1.1, one: 1 }], lamp: ['lantern', 9] },
  // спорт
  kart: { n: 'Картинг', g: 'sport', w: 7, ...A, curb: ['#e8e8e8', '#2456c4', 2], st: 3, rail: ['tyre', .9] },
  drag: { n: 'Драг-полоса', g: 'sport', w: 14, surf: 'asphalt', sf: 'fresh', st: 0, L: [[0, 0, 0, 1], [1, -.3, 0, 0]], rail: ['jersey', .5] },
  rally: { n: 'Раллийная', g: 'sport', w: 6, surf: 'gravel', sf: 'clay', st: 0, rail: ['tape', 1.4] },
  drift: { n: 'Дрифт-трасса', g: 'sport', w: 12, surf: 'asphalt', sf: 'fresh', curb: ['#f0c419', '#1c1c1c', 2.4], st: 3, rail: ['tyre', 1] },
  runt: { n: 'Беговая дорожка', g: 'sport', w: 7.3, surf: 'concrete', sf: 'rubber', st: 0, L: [[.333, 0, 0, 0], [.667, 0, 0, 0], [1, -.06, 0, 0], [0, 0, 0, 0]] },
  // необычные
  yellow: { n: 'Из жёлтого кирпича', g: 'magic', w: 4, surf: 'concrete', sf: 'yellow', st: 0, row: [{ t: 'rose', gap: 4, d: .8 }] },
  rainb: { n: 'Радужная', g: 'magic', w: 7, surf: 'asphalt', sf: 'rainbow', st: 0, L: [[1, -.12, 0, 0]] },
  neon: { n: 'Неоновая', g: 'magic', w: 8, surf: 'asphalt', sf: 'neon', st: 3, L: [[1, -.25, 0, 4], [0, 0, 1, 5]], rail: ['neon', .2] },
  stars: { n: 'Звёздная', g: 'magic', w: 6, surf: 'asphalt', sf: 'stars', st: 3, L: [[1, -.15, 0, 4]] },
  icer: { n: 'Ледяная', g: 'magic', w: 7, surf: 'ice', sf: 'ice', st: 0, row: [{ t: 'bluefir', gap: 12, d: 2.5, s: .5 }] },
  chess: { n: 'Шахматная', g: 'magic', w: 6, surf: 'concrete', sf: 'chess', st: 0 },
  carpet: { n: 'Красная дорожка', g: 'magic', w: 2.6, surf: 'concrete', sf: 'carpet', st: 0, L: [[1, -.16, 0, 1]], rail: ['posts', .35] },
  temple: { n: 'Дорога к храму', g: 'magic', w: 6, surf: 'concrete', sf: 'chess2', st: 0, row: [{ t: 'cypress', gap: 9, d: 1.8, s: .7 }, { t: 'amph', gap: 9, d: .8, o: .5 }], lamp: ['torch', 9] }
};
export const GROUPS = [['city', 'Город'], ['hwy', 'За городом'], ['soft', 'Грунт'], ['stone', 'Камень и плитка'], ['walk', 'Пешком'], ['sport', 'Спорт'], ['old', 'Старые'], ['magic', 'Необычные']];
// Покрытия. hard: твёрдое, ложится поверх рыхлого, порядок: что главнее на стыке. p: рисунок (см. шейдер), s: размер элемента, j: шов, a, b: цвета
// p: 0 асфальт, 1 кладка, 2 ёлочка, 3 соты, 4 веер, 5 поперёк дороги, 6 радуга, 7 лёд, 8 ровное, 9 шахматы, 10 неон, 11 звёзды
export const SF = {
  asphalt: { n: 'Асфальт', hard: 1, surf: 'asphalt', p: 0, c: '#4a4d52', a: '#ffffff', s: [0, 0] },
  concrete: { n: 'Бетон', hard: 1, surf: 'concrete', p: 1, s: [3, 3], j: .012, a: '#929089', b: '#97958d', c: '#a7a59d', sh: 0 },
  paver: { n: 'Плитка', hard: 1, surf: 'concrete', p: 1, s: [.4, .2], j: .005, a: '#8e8279', b: '#9e978f', c: '#a8917c' },
  cobble: { n: 'Брусчатка', hard: 1, surf: 'concrete', p: 1, s: [.19, .13], j: .014, a: '#74716f', b: '#97938d', c: '#7d7a76' },
  gravel: { n: 'Гравий', hard: 0, surf: 'gravel', v: .5, c: '#8f8a7e' }, dirt: { n: 'Грунт', hard: 0, surf: 'dirt', v: 0, c: '#8d6b4a' }, sand: { n: 'Песок', hard: 0, surf: 'sand', v: 1, c: '#dcc294' },
  fresh: { n: 'Чёрный асфальт', hard: 1, surf: 'asphalt', p: 0, c: '#303236', a: '#b4b4b8', s: [0, 0] },
  old: { n: 'Старый асфальт', hard: 1, surf: 'asphalt', p: 0, c: '#77777a', a: '#ffffff', s: [1, 1.55] },
  redas: { n: 'Красный асфальт', hard: 1, surf: 'asphalt', p: 8, c: '#a34a38', a: '#9a4534', b: '#a34d3b', s: [0, 0] },
  greenas: { n: 'Зелёный асфальт', hard: 1, surf: 'asphalt', p: 8, c: '#3f7d55', a: '#3a7550', b: '#43815a', s: [0, 0] },
  plates: { n: 'Бетонные плиты', hard: 1, surf: 'concrete', p: 5, s: [6, 2], j: .03, a: '#87857d', b: '#9b988f', c: '#96938a' },
  rubble: { n: 'Булыжник', hard: 1, surf: 'rock', p: 3, s: [.3, .3], j: .03, a: '#6b6761', b: '#98928a', c: '#77726b', w: .09 },
  brick: { n: 'Кирпич ёлочкой', hard: 1, surf: 'concrete', p: 2, s: [.24, .12], j: .005, a: '#8d4b38', b: '#a9614a', c: '#9d5642' },
  fan: { n: 'Веером', hard: 1, surf: 'concrete', p: 4, s: [1.2, .11], j: .012, a: '#716d6a', b: '#98938c', c: '#85817b' },
  hex: { n: 'Соты', hard: 1, surf: 'concrete', p: 3, s: [.34, .34], j: .008, a: '#8a8c90', b: '#a9aaab', c: '#9a9b9e' },
  granite: { n: 'Гранит', hard: 1, surf: 'concrete', p: 1, s: [.9, .6], j: .006, a: '#87827e', b: '#a39c95', c: '#9b958f' },
  color: { n: 'Цветная плитка', hard: 1, surf: 'concrete', p: 1, s: [.2, .2], j: .005, a: '#a2604a', b: '#c9ae7c', c: '#b48663' },
  wood: { n: 'Доска', hard: 1, surf: 'rock', p: 5, s: [.145, 60], j: .007, a: '#86603f', b: '#a67c55', c: '#99704b' },
  rubber: { n: 'Резина', hard: 1, surf: 'concrete', p: 8, a: '#a63d2b', b: '#b04633', c: '#b04633', s: [0, 0] },
  yellow: { n: 'Жёлтый кирпич', hard: 1, surf: 'concrete', p: 1, s: [.26, .13], j: .007, a: '#c99a2e', b: '#e6c053', c: '#dcb040' },
  chess: { n: 'Шахматы', hard: 1, surf: 'concrete', p: 9, s: [1, 1], j: .006, a: '#2d2d30', b: '#dedad2', c: '#8a8884' },
  chess2: { n: 'Мрамор', hard: 1, surf: 'concrete', p: 9, s: [1.2, 1.2], j: .005, a: '#c9bfae', b: '#e4ddd0', c: '#d8cfc0' },
  rainbow: { n: 'Радуга', hard: 1, surf: 'asphalt', p: 6, s: [0, 0], a: '#ffffff', b: '#ffffff', c: '#e0894a' },
  neon: { n: 'Неон', hard: 1, surf: 'asphalt', p: 10, s: [2, 2], a: '#14161f', b: '#1fd6ff', c: '#1d2a44', e: 1 },
  stars: { n: 'Звёзды', hard: 1, surf: 'asphalt', p: 11, s: [1, 1], a: '#0d1030', b: '#3a2468', c: '#231c52', e: 1 },
  ice: { n: 'Лёд', hard: 1, surf: 'ice', p: 7, s: [0, 0], a: '#a9cbdd', b: '#d8eaf2', c: '#bcd9e6' },
  carpet: { n: 'Ковёр', hard: 1, surf: 'concrete', p: 8, s: [0, 0], a: '#8e1722', b: '#a01c28', c: '#9c1b27' },
  clay: { n: 'Глина', hard: 0, surf: 'dirt', v: 0, c: '#b0603c', k: [1.5, .8, .62] },
  chalk: { n: 'Белая щебёнка', hard: 0, surf: 'gravel', v: .5, c: '#cfc8b6', k: [2.1, 2.1, 2.05] },
  black: { n: 'Чёрный песок', hard: 0, surf: 'lava', v: 1, c: '#45413f', k: [.1, .105, .125] },
  forestd: { n: 'Лесная подстилка', hard: 0, surf: 'dirt', v: 0, c: '#6b5236', k: [.62, .6, .52] }
};
Object.keys(KINDS).forEach((k, i) => { KINDS[k].i = i; }); Object.keys(SF).forEach((k, i) => { SF[k].i = i; SF[k].id = k; });
export const rowOf = r => 1 + r.k.i * 2 + (r.o.mk === 0 ? 1 : 0); // строка оформления дороги для шейдера
