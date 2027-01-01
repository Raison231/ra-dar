// Каталог: материалы, сечения, проёмы, отделка, районы, готовые дома.
import { garHomes } from './garhomes.js';
import { bastion } from './bastion.js';
import { more } from './presets.js';
import { villa } from './villa.js';
import { MORE, LIFE } from './materials.js';
import { MATS_OUT, FAMS_OUT, DEF_OUT } from './outbuild/mats.js';
import { MATS_UND, FAMS_UND, DEF_UND } from './under/reg.js';
// Цены редактируются в интерфейсе. src:'p' — из открытых прайсов 2026 г., src:'e' — ориентир, замените своими.

export const MATS = {
  board:   { n: 'Доска строганая сухая, сосна', dens: 480, unit: 'м³', price: 22000, src: 'p', col: 0xd9b27c, stock: [3000, 4000, 6000], timber: 1 },
  beamT:   { n: 'Брус строганый сухой, сосна', dens: 480, unit: 'м³', price: 22000, src: 'p', col: 0xd2a86c, stock: [4000, 6000], timber: 1 },
  profT:   { n: 'Профилированный брус', dens: 480, unit: 'м³', price: 27000, src: 'e', col: 0xd8ab6a, stock: [4000, 6000], timber: 1 },
  glulam:  { n: 'Клеёный брус', dens: 470, unit: 'м³', price: 52000, src: 'e', col: 0xdcb173, stock: [6000, 12000], timber: 1 },
  mini:    { n: 'Мини-брус (шпунтованная доска)', dens: 480, unit: 'м³', price: 32000, src: 'e', col: 0xe0ba82, stock: [4000, 6000], timber: 1 },
  log:     { n: 'Оцилиндрованное бревно, сосна', dens: 550, unit: 'м³', price: 19000, src: 'e', col: 0xc9924f, stock: [3000, 4000, 6000], timber: 1 },
  lvl:     { n: 'LVL-брус', dens: 510, unit: 'м³', price: 65000, src: 'e', col: 0xcfa066, stock: [6000, 9000, 12000], timber: 1 },
  larch:   { n: 'Лиственница строганая', dens: 660, unit: 'м³', price: 48000, src: 'e', col: 0xb97f4a, stock: [3000, 4000, 6000], timber: 1 },
  clad:    { n: 'Планкен / имитация бруса', dens: 500, unit: 'м³', price: 40000, src: 'p', col: 0xb98a55, stock: [3000, 4000, 6000], timber: 1 },
  osb:     { n: 'ОСП-3 12 мм', dens: 620, unit: 'лист', price: 1000, src: 'p', col: 0xcbb083, sheet: [1250, 2500], t: 12 },
  osb22:   { n: 'ОСП-3 22 мм шпунт', dens: 620, unit: 'лист', price: 2300, src: 'e', col: 0xc4a878, sheet: [1250, 2500], t: 22 },
  ply:     { n: 'Фанера ФСФ 18 мм', dens: 680, unit: 'лист', price: 3400, src: 'e', col: 0xd8bb88, sheet: [1250, 2500], t: 18 },
  ply12:   { n: 'Фанера ФК 12 мм', dens: 680, unit: 'лист', price: 2300, src: 'e', col: 0xe0c593, sheet: [1250, 2500], t: 12 },
  gypsf:   { n: 'Гибкий гипсокартон, 2 слоя по 6,5 мм', dens: 800, unit: 'м²', price: 980, src: 'e', col: 0xe9e7e2, t: 13 },
  ceram:   { n: 'Санитарная керамика и техника, белая', dens: 0, unit: 'шт', price: 0, src: 'e', col: 0xf4f4f1 },
  gyps:    { n: 'Гипсокартон 12,5 мм', dens: 750, unit: 'лист', price: 480, src: 'e', col: 0xe9e7e2, sheet: [1200, 2500], t: 12.5 },
  sip:     { n: 'СИП-панель', dens: 130, unit: 'м²', price: 2900, src: 'e', col: 0xd6bd90 },
  clt:     { n: 'CLT-панель', dens: 480, unit: 'м³', price: 62000, src: 'e', col: 0xe2c08b },
  gas:     { n: 'Газобетон D500', dens: 500, unit: 'м³', price: 6800, src: 'e', col: 0xdcdcd6 },
  brick:   { n: 'Керамический блок', dens: 800, unit: 'м³', price: 9500, src: 'e', col: 0xc9785a },
  conc:    { n: 'Бетон B25', dens: 2400, unit: 'м³', price: 7200, src: 'e', col: 0xa9aba9 },
  rebar:   { n: 'Арматура А500С', dens: 7850, unit: 'кг', price: 75, src: 'e', col: 0x5a5a5a },
  steel:   { n: 'Стальные детали', dens: 7850, unit: 'кг', price: 190, src: 'e', col: 0x5d6468 },
  pile:    { n: 'Винтовая свая 108×2500', dens: 0, unit: 'шт', price: 3900, src: 'e', col: 0x4d5256 },
  wool:    { n: 'Минеральная вата', dens: 40, unit: 'м³', price: 3600, src: 'e', col: 0xe6d27a, lam: .040 },
  memb:    { n: 'Мембрана ветро-/пароизоляция', dens: 0, unit: 'м²', price: 75, src: 'e', col: 0xf2f2f2 },
  glass:   { n: 'Стеклопакет', dens: 2500, unit: 'м²', price: 9500, src: 'e', col: 0x9fc4cf },
  fabric:  { n: 'Тент ПВХ 650 г/м²', dens: 900, unit: 'м²', price: 720, src: 'e', col: 0xefe6d2 },
  metal:   { n: 'Фальц / металлочерепица', dens: 7850, unit: 'м²', price: 900, src: 'e', col: 0x3d464b, t: 6 },
  shingle: { n: 'Гибкая черепица', dens: 1600, unit: 'м²', price: 850, src: 'e', col: 0x5b4038, t: 5 },
  shake:   { n: 'Деревянный гонт (дранка)', dens: 500, unit: 'м²', price: 3200, src: 'e', col: 0x8c6a4a, t: 18 },
  polyc:   { n: 'Поликарбонат', dens: 1200, unit: 'м²', price: 1100, src: 'e', col: 0xc7dfe4, t: 10 },
  sod:     { n: 'Зелёная кровля', dens: 900, unit: 'м²', price: 4200, src: 'e', col: 0x6f8f4a, t: 90 },
  plaster: { n: 'Штукатурный фасад', dens: 1600, unit: 'м²', price: 1500, src: 'e', col: 0xefece4, t: 10 },
  pumice:  { n: 'Пемзоблок 390×190×190', dens: 900, unit: 'м³', price: 5200, src: 'e', col: 0xb3aaa0 }, shellst: { n: 'Ракушечник, пильный блок', dens: 1300, unit: 'м³', price: 7400, src: 'e', col: 0xe3cf9f }, tuff: { n: 'Туф, пильный камень', dens: 1500, unit: 'м³', price: 12500, src: 'e', col: 0xc58f7a }, arbolit: { n: 'Арболит D600', dens: 600, unit: 'м³', price: 8800, src: 'e', col: 0xb7a98c },
  straw:   { n: 'Солома прессованная', dens: 110, unit: 'м³', price: 1900, src: 'e', col: 0xe4c565, lam: .052 }, eco: { n: 'Эковата задувная', dens: 55, unit: 'м³', price: 3300, src: 'e', col: 0xb9b6ac, lam: .040 }, pir: { n: 'Сэндвич-панель PIR', dens: 110, unit: 'м²', price: 3600, src: 'e', col: 0xd8dcdc },
  tile:    { n: 'Керамическая черепица', dens: 1900, unit: 'м²', price: 2900, src: 'e', col: 0xb4552f, t: 22 }, slate: { n: 'Сланец', dens: 2700, unit: 'м²', price: 6200, src: 'e', col: 0x4a4f55, t: 14 }, thatch: { n: 'Камыш, 300 мм', dens: 150, unit: 'м²', price: 7800, src: 'e', col: 0xb39a62, t: 300 }, copper: { n: 'Медь, фальц', dens: 8900, unit: 'м²', price: 14500, src: 'e', col: 0xa65f3a, t: 3 }, ondulin: { n: 'Битумные волнистые листы', dens: 900, unit: 'м²', price: 620, src: 'e', col: 0x6e2f28, t: 8 }, membrane: { n: 'ПВХ-мембрана с утеплением', dens: 900, unit: 'м²', price: 1650, src: 'e', col: 0xc9cccb, t: 6 }, solar: { n: 'Солнечные панели на кровле', dens: 300, unit: 'м²', price: 13500, src: 'e', col: 0x1c2b44, t: 40 },
  clinker: { n: 'Клинкерная плитка на клею', dens: 2000, unit: 'м²', price: 4200, src: 'e', col: 0x9a4a36, t: 14 }, stonec: { n: 'Облицовка натуральным камнем', dens: 2400, unit: 'м²', price: 5400, src: 'e', col: 0x9b9489, t: 35 }, grc: { n: 'Стеклофибробетон, фасадная панель', dens: 2000, unit: 'м²', price: 4600, src: 'e', col: 0xaeb0ad, t: 13 }, fibre: { n: 'Фиброцементные панели', dens: 1650, unit: 'м²', price: 2700, src: 'e', col: 0xbfc4c4, t: 10 }, corten: { n: 'Кортен, листы 2 мм', dens: 7850, unit: 'м²', price: 5200, src: 'e', col: 0x9b5230, t: 2 }, hpl: { n: 'HPL-панели', dens: 1400, unit: 'м²', price: 6900, src: 'e', col: 0x55636b, t: 8 },
  sillw:   { n: 'Подоконник, клеёный щит', dens: 0, unit: 'м', price: 1650, src: 'e', col: 0xe2c79a }, flash: { n: 'Отлив, оцинковка с покрытием', dens: 0, unit: 'м', price: 620, src: 'e', col: 0x4b5357 },
  win:     { n: 'Оконный блок', dens: 0, unit: 'м²', price: 15500, src: 'e', col: 0x2f3437 },
  glassr:  { n: 'Триплекс 8+8 для перил', dens: 2500, unit: 'м²', price: 14500, src: 'e', col: 0xbfdde4 },
  doorin:  { n: 'Межкомнатная дверь', dens: 0, unit: 'м²', price: 11000, src: 'e', col: 0xc9b79c },
  door:    { n: 'Дверной блок', dens: 0, unit: 'м²', price: 21000, src: 'e', col: 0x6b4a33 },
  hub:     { n: 'Коннектор купола', dens: 0, unit: 'шт', price: 950, src: 'e', col: 0x3f4548 },
  screw:   { n: 'Крепёж', dens: 0, unit: 'кг', price: 260, src: 'e', col: 0x777777 },
  linden:  { n: 'Липа, вагонка и полок', dens: 490, unit: 'м³', price: 78000, src: 'e', col: 0xecd9b0, stock: [2000, 3000], timber: 1 },
  soft:    { n: 'Мягкие элементы', dens: 40, unit: 'шт', price: 14000, src: 'e', col: 0xd8cfc0 },
  stove:   { n: 'Печь стальная', dens: 0, unit: 'шт', price: 62000, src: 'e', col: 0x2b2f31 },
  stone:   { n: 'Камень', dens: 2400, unit: 'шт', price: 260, src: 'e', col: 0x8f9490 },
  pave:    { n: 'Плита мощения', dens: 2300, unit: 'шт', price: 1450, src: 'e', col: 0xb9b3a6 },
  lamp:    { n: 'Светильник', dens: 0, unit: 'шт', price: 4200, src: 'e', col: 0xffdf9a },
  water:   { n: 'Вода', dens: 1000, unit: 'м³', price: 60, src: 'e', col: 0x4f9fb4 }, water2: { n: 'Вода', dens: 1000, unit: 'м³', price: 0, src: 'e', col: 0x36869e }, water3: { n: 'Вода', dens: 1000, unit: 'м³', price: 0, src: 'e', col: 0x246c87 },
  sand:    { n: 'Песок', dens: 1600, unit: 'м³', price: 1700, src: 'e', col: 0xe9d6a6 }, gravel: { n: 'Гравий', dens: 1600, unit: 'м³', price: 1900, src: 'e', col: 0xbdb8ab }, ash: { n: 'Зола', dens: 0, unit: 'м³', price: 0, src: 'e', col: 0x55504a },
  grass2:  { n: 'Газон', dens: 0, unit: 'м²', price: 320, src: 'e', col: 0x86a95f }, field: { n: 'Луг', dens: 0, unit: 'м²', price: 0, src: 'e', col: 0x93ad66 },
  leaf:    { n: 'Листва', dens: 0, unit: 'шт', price: 0, src: 'e', col: 0x5f8f45 }, leaf2: { n: 'Листва', dens: 0, unit: 'шт', price: 0, src: 'e', col: 0x74a254 }, needle: { n: 'Хвоя', dens: 0, unit: 'шт', price: 0, src: 'e', col: 0x3f6b4a }, needle2: { n: 'Хвоя', dens: 0, unit: 'шт', price: 0, src: 'e', col: 0x4a7a54 }, trunk: { n: 'Ствол', dens: 0, unit: 'шт', price: 0, src: 'e', col: 0x7a5c40 }, reed: { n: 'Камыш', dens: 0, unit: 'шт', price: 0, src: 'e', col: 0x9aa85a },
  flame:   { n: 'Огонь', dens: 0, unit: 'шт', price: 0, src: 'e', col: 0xff8a2a }, flame2: { n: 'Огонь', dens: 0, unit: 'шт', price: 0, src: 'e', col: 0xffc04a }, fl1: { n: 'Цветы', dens: 0, unit: 'шт', price: 0, src: 'e', col: 0xe06a8a }, fl2: { n: 'Цветы', dens: 0, unit: 'шт', price: 0, src: 'e', col: 0xf2d05a }, fl3: { n: 'Цветы', dens: 0, unit: 'шт', price: 0, src: 'e', col: 0xa98be0 },
};

Object.assign(MATS, MORE, MATS_OUT, MATS_UND); for (const k in LIFE) MATS[k].life = LIFE[k];

export const WALLS = {
  frame:  { n: 'Каркас', sub: 'стойки 45 мм + утеплитель', D: 145, opts: [95, 145, 195, 245], fam: 'wood' },
  log:    { n: 'Бревно', sub: 'оцилиндровка, чаша', D: 240, opts: [200, 220, 240, 280, 320], fam: 'wood' },
  timber: { n: 'Брус', sub: 'профилированный', D: 190, opts: [140, 190, 240], fam: 'wood' },
  plank:  { n: 'Доска', sub: 'мини-брус 45 мм в шпунт', D: 45, opts: [45, 70], fam: 'wood' },
  clt:    { n: 'CLT', sub: 'перекрёстно-клеёные панели', D: 140, opts: [100, 140, 180], fam: 'wood' },
  sip:    { n: 'СИП', sub: 'панели 1250 мм', D: 174, opts: [124, 174, 224], fam: 'panel' },
  gas:    { n: 'Газобетон', sub: 'блоки 600×250', D: 375, opts: [300, 375, 400], fam: 'stone' },
  brick:  { n: 'Керамоблок', sub: 'блоки 250×219', D: 380, opts: [380, 440, 510], fam: 'stone' },
  mono:   { n: 'Монолит', sub: 'железобетон B25', D: 200, opts: [160, 200, 250], fam: 'stone' },
  glulam: { n: 'Клеёный брус', sub: 'почти без усадки', D: 200, opts: [160, 200, 240], fam: 'wood', like: 'timber', mat: 'glulam', part: 'Клеёный брус венца' },
  lafet:  { n: 'Лафет', sub: 'двухкантное бревно', D: 220, opts: [180, 220, 260], fam: 'wood', like: 'timber', mat: 'log', pitch: 245, part: 'Лафет венца' },
  eco:    { n: 'Каркас с эковатой', sub: 'стойки 195 мм, задувка', D: 195, opts: [145, 195, 245], fam: 'wood', like: 'frame', fill: 'eco' },
  straw:  { n: 'Каркас с соломой', sub: 'стойки 245 мм, тюки', D: 245, opts: [195, 245], fam: 'wood', like: 'frame', fill: 'straw' },
  pir:    { n: 'Сэндвич-панели', sub: 'сталь + PIR, 1190 мм', D: 150, opts: [120, 150, 200], fam: 'panel', like: 'sip' },
  pumice: { n: 'Пемзоблок', sub: 'местный блок 390×190', D: 390, opts: [190, 390], fam: 'stone', like: 'gas', mat: 'pumice', part: 'Пемзоблок', face: D => D > 300 ? [190, 200] : [390, 200], R: 1.2, lam: .32 },
  shellst: { n: 'Ракушечник', sub: 'пильный блок 380×180', D: 380, opts: [180, 380], fam: 'stone', like: 'gas', mat: 'shellst', part: 'Блок ракушечника', face: D => D > 300 ? [180, 190] : [380, 190], R: .8, lam: .45 },
  tuff:   { n: 'Туф', sub: 'тёсаный камень 400×200', D: 400, opts: [300, 400], fam: 'stone', like: 'gas', mat: 'tuff', part: 'Камень туфа', face: () => [400, 200], R: 1.5, lam: .52 },
  arbolit: { n: 'Арболит', sub: 'блоки 500×200', D: 300, opts: [300, 400], fam: 'stone', like: 'gas', mat: 'arbolit', part: 'Блок арболита', face: () => [500, 200], R: .7, lam: .13 },
  hemp:   { n: 'Гемпкрит', sub: 'костра с известью вокруг стоек', D: 295, opts: [245, 295], fam: 'wood', like: 'frame', fill: 'hemp', inno: 1 },
  icf:    { n: 'Несъёмная опалубка', sub: 'термоблок с бетонным ядром', D: 300, opts: [250, 300, 350], fam: 'stone', like: 'gas', mat: 'icf', part: 'Термоблок', face: () => [1000, 250], R: 3, lam: .072, inno: 1 },
  print3d: { n: '3D-печать', sub: 'слои бетона по 200 мм, полость с засыпкой', D: 400, opts: [350, 400, 450], fam: 'stone', like: 'gas', mat: 'print3d', part: 'Печатный сегмент', face: () => [1500, 200], R: 2, lam: .13, inno: 1 },
  glass:  { n: 'Стекло', sub: 'стойки + стеклопакеты', D: 145, opts: [145, 195], fam: 'wood' },
  tent:   { n: 'Тент', sub: 'стойки + мембрана', D: 95, opts: [95, 145], fam: 'tent' },
};
export const CLADS = {
  none:   { n: 'Без отделки' },
  vert:   { n: 'Планкен вертикальный', mat: 'clad', w: 145, gap: 5, t: 20, dir: 'v' },
  horiz:  { n: 'Имитация бруса', mat: 'clad', w: 145, gap: 3, t: 20, dir: 'h' },
  larchV: { n: 'Лиственница, рейка 95', mat: 'larch', w: 95, gap: 10, t: 27, dir: 'v' },
  metal:  { n: 'Металл, фальц', mat: 'metal', w: 520, gap: 4, t: 6, dir: 'v' },
  plaster:{ n: 'Штукатурка', mat: 'plaster', w: 4000, gap: 0, t: 10, dir: 'v' },
  larchH: { n: 'Лиственница горизонтально', mat: 'larch', w: 145, gap: 8, t: 27, dir: 'h' },
  slim:   { n: 'Тонкая рейка 45', mat: 'larch', w: 45, gap: 15, t: 27, dir: 'v' },
  block:  { n: 'Блок-хаус', mat: 'clad', w: 135, gap: 2, t: 36, dir: 'h' },
  clinker:{ n: 'Клинкер', mat: 'clinker', w: 4000, gap: 0, t: 14, dir: 'v', glue: 1 },
  stone:  { n: 'Натуральный камень', mat: 'stonec', w: 4000, gap: 0, t: 35, dir: 'v', glue: 1 },
  fibre:  { n: 'Фиброцемент', mat: 'fibre', w: 1190, gap: 10, t: 10, dir: 'v' },
  hpl:    { n: 'HPL-панели', mat: 'hpl', w: 1290, gap: 8, t: 8, dir: 'v' },
  arcon:  { n: 'Архитектурный бетон', mat: 'grc', w: 1190, gap: 8, t: 13, dir: 'v' },
  corten: { n: 'Кортен', mat: 'corten', w: 1000, gap: 8, t: 3, dir: 'v' },
  shake:  { n: 'Гонт на фасаде', mat: 'shake', w: 4000, gap: 0, t: 18, dir: 'v' },
};
export const ROOFS = {
  metal: { n: 'Фальц', mat: 'metal' }, shingle: { n: 'Гибкая черепица', mat: 'shingle' }, shake: { n: 'Дранка', mat: 'shake' },
  sod: { n: 'Зелёная', mat: 'sod' }, polyc: { n: 'Поликарбонат', mat: 'polyc' }, fabric: { n: 'Тент', mat: 'fabric' },
  tile: { n: 'Керамическая', mat: 'tile', st: 330 }, slate: { n: 'Сланец', mat: 'slate', deck: 1 }, thatch: { n: 'Камыш', mat: 'thatch', st: 300 }, copper: { n: 'Медь', mat: 'copper', deck: 1, cw: 520 }, ondulin: { n: 'Волнистый лист', mat: 'ondulin', st: 400, cw: 950 }, membrane: { n: 'Мембрана', mat: 'membrane', deck: 1 }, solar: { n: 'Солнечная', mat: 'solar', cw: 1134 }, none: { n: 'Открытые стропила', mat: null },
};
export const FOUNDS = {
  piles: { n: 'Винтовые сваи', sub: 'за 1–2 дня, без бетона', life: 50, cap: 30 }, slab: { n: 'Плита 250 мм', sub: 'на песке и щебне', slab: 250, life: 100 }, strip: { n: 'Ленточный', sub: 'ниже промерзания', life: 100 }, posts: { n: 'Бетонные столбы', sub: 'лёгкие дома, плотный грунт', life: 70, cap: 30 }, bored: { n: 'Буронабивные сваи', sub: 'Ø300, ниже промерзания', life: 100, cap: 40 },
  ush: { n: 'Утеплённая плита', sub: 'УШП: тёплый пол внутри', slab: 100, life: 100, inno: 1 }, foam: { n: 'Плита на пеностекле', sub: 'щебень сам утепляет и дренирует', slab: 200, life: 100, inno: 1 }, mzlf: { n: 'Мелкая лента с утеплением', sub: 'не даёт грунту промёрзнуть', life: 100 }, bgrill: { n: 'Сваи с ростверком', sub: 'буронабивные и бетонная балка', life: 100, cap: 40 }, tise: { n: 'Сваи с пятой', sub: 'ТИСЭ: расширение Ø600 внизу', life: 100, cap: 75, inno: 1 }, basement: { n: 'Подвал', sub: 'этаж под землёй, 2,4 м', life: 100 }, geos: { n: 'Геошурупы', sub: 'без земляных работ, можно убрать', life: 40, cap: 20, inno: 1 },
  skids: { n: 'Полозья (мобильный)' }, none: { n: 'На платформе' },
};
export const isSlab = k => !!FOUNDS[k]?.slab, isStrip = k => k === 'strip' || k === 'mzlf' || k === 'basement';
export const ROOF_FORMS = {
  gable: { n: 'Двускатная' }, shed: { n: 'Односкатная' }, flat: { n: 'Плоская' }, asym: { n: 'Асимметричная' }, gambrel: { n: 'Мансардная' },
  hip: { n: 'Вальмовая' }, halfhip: { n: 'Полувальмовая' }, trap: { n: 'Усечённая' }, segment: { n: 'Лучковая' }, ogive: { n: 'Стрельчатая' }, butterfly: { n: 'Бабочка' }, aframe: { n: 'A-frame' }, gothic: { n: 'Готическая арка' }, arch: { n: 'Арка' }, hex: { n: 'Шестигранный профиль' }, trapez: { n: 'Трапеция' }, penta: { n: 'Пятигранник' }, capsule: { n: 'Капсула' },
};
export const GROUND = ['aframe', 'gothic', 'arch', 'hex', 'trapez', 'penta', 'capsule']; // крыша от земли, боковых стен нет
export const OPENINGS = {
  w6:   { n: 'Окно 600×600', w: 600, h: 600, sill: 1500, k: 'win' },
  w9:   { n: 'Окно 900×1200', w: 900, h: 1200, sill: 900, k: 'win' },
  w12:  { n: 'Окно 1200×1400', w: 1200, h: 1400, sill: 800, k: 'win', m: 1 },
  w18:  { n: 'Окно 1800×1400', w: 1800, h: 1400, sill: 800, k: 'win', m: 2 },
  wfr:  { n: 'Лента 2400×500', w: 2400, h: 500, sill: 1600, k: 'win', m: 2 },
  wpan: { n: 'Панорама 2400×2100', w: 2400, h: 2100, sill: 100, k: 'win', m: 2 },
  wpf:  { n: 'Панорама в пол 3000×2300', w: 3000, h: 2300, sill: 20, k: 'win' },
  wp4:  { n: 'Панорама 4000×2400', w: 4000, h: 2400, sill: 20, k: 'win' },
  wp6:  { n: 'Панорама 6000×2400', w: 6000, h: 2400, sill: 20, k: 'win' },
  wall: { n: 'Панорама во всю стену', w: 5000, h: 2400, sill: 20, k: 'win', fit: 1 },
  wfl:  { n: 'От пола до потолка 2400', w: 2400, h: 2500, sill: 20, k: 'win', full: 1 },
  wfl4: { n: 'От пола до потолка 4200', w: 4200, h: 2500, sill: 20, k: 'win', full: 1 },
  wfa:  { n: 'Вся стена от пола до потолка', w: 5000, h: 2500, sill: 20, k: 'win', fit: 1, full: 1 },
  wfb:  { n: 'Французское 900×2200', w: 900, h: 2200, sill: 20, k: 'win' },
  wst:  { n: 'Узкое в пол 500×2200', w: 500, h: 2200, sill: 20, k: 'win' },
  wrb:  { n: 'Лента 4000×600', w: 4000, h: 600, sill: 1500, k: 'win' },
  wsq:  { n: 'Квадрат 1500×1500', w: 1500, h: 1500, sill: 700, k: 'win' },
  wk:   { n: 'Кухонное 1500×900', w: 1500, h: 900, sill: 1050, k: 'win', m: 1 },
  wba:  { n: 'Банное 500×500', w: 500, h: 500, sill: 1400, k: 'win' },
  wrb2: { n: 'Круглое Ø1400', w: 1400, h: 1400, sill: 800, k: 'win', shape: 'round' },
  wbar: { n: 'Большая арка 2200×2300', w: 2200, h: 2300, sill: 20, k: 'win', shape: 'arch' },
  woct: { n: 'Восьмигранное Ø1000', w: 1000, h: 1000, sill: 1000, k: 'win', shape: 'oct' },
  wtl:  { n: 'Трапеция 1600×1600', w: 1600, h: 1600, sill: 700, k: 'win', shape: 'trap' },
  wrd:  { n: 'Круглое Ø800', w: 800, h: 800, sill: 1100, k: 'win', shape: 'round' },
  warc: { n: 'Арочное 1000×1500', w: 1000, h: 1500, sill: 700, k: 'win', shape: 'arch' },
  wtri: { n: 'Треугольное 1400×1100', w: 1400, h: 1100, sill: 900, k: 'win', shape: 'tri' },
  whex: { n: 'Шестигранное 1000×870', w: 1000, h: 870, sill: 1000, k: 'win', shape: 'hex' },
  d9:   { n: 'Дверь 900×2100', w: 900, h: 2100, sill: 0, k: 'door' },
  d9g:  { n: 'Дверь со стеклом 900×2100', w: 900, h: 2100, sill: 0, k: 'win', door: 1 },
  d15:  { n: 'Двойная 1500×2100', w: 1500, h: 2100, sill: 0, k: 'door', m: 1 },
  dsl:  { n: 'Раздвижная 2400×2200', w: 2400, h: 2200, sill: 0, k: 'win', m: 1, door: 1 },
  d8:   { n: 'Дверь 800×2050', w: 800, h: 2050, sill: 0, k: 'door' },
  d7:   { n: 'Банная 700×1900', w: 700, h: 1900, sill: 0, k: 'door' },
  d12:  { n: 'Полуторная 1200×2100', w: 1200, h: 2100, sill: 0, k: 'door' },
  dfr:  { n: 'Французская 1600×2200', w: 1600, h: 2200, sill: 0, k: 'win', m: 1, door: 1 },
  ds3:  { n: 'Раздвижная 3600×2300', w: 3600, h: 2300, sill: 0, k: 'win', m: 2, door: 1 },
  ds5:  { n: 'Раздвижная 5000×2400', w: 5000, h: 2400, sill: 0, k: 'win', m: 3, door: 1 },
  dfl:  { n: 'Раздвижная до потолка 3000', w: 3000, h: 2500, sill: 0, k: 'win', m: 1, door: 1, full: 1 },
  dfl5: { n: 'Раздвижная до потолка 4800', w: 4800, h: 2500, sill: 0, k: 'win', m: 2, door: 1, full: 1 },
  dgar: { n: 'Ворота 2600×2300', w: 2600, h: 2300, sill: 0, k: 'door', gate: 1 },
  darc: { n: 'Арочная дверь 1000×2100', w: 1000, h: 2100, sill: 0, k: 'door', shape: 'arch' },
  drd:  { n: 'Круглая дверь Ø1900', w: 1900, h: 1900, sill: 50, k: 'door', shape: 'round' },
  di8:  { n: 'Межкомнатная 800×2050', w: 800, h: 2050, sill: 0, k: 'door', inn: 1 },
  hole: { n: 'Пустой проём 1000×2100', w: 1000, h: 2100, sill: 0, k: 'hole' },
};
export const PORTALS = {
  none: { n: 'Без портала' }, rect: { n: 'Прямой портал' }, arch: { n: 'Арочный' }, gable: { n: 'Двускатный' }, trap: { n: 'Трапеция' }, hex: { n: 'Шестигранный' }, tri: { n: 'Треугольный' },
};

// СП 20.13330: Sg (табл. 10.1) и w0 (табл. 11.1), кПа
export const SNOW = { I: .5, II: 1, III: 1.5, IV: 2, V: 2.5, VI: 3, VII: 3.5, VIII: 4 };
export const WIND = { Ia: .17, I: .23, II: .30, III: .38, IV: .48, V: .60, VI: .73, VII: .85 };
// tc — расчётная зимняя температура, dd — градусо-сутки. Ориентиры, проверять по СП 131.13330 и карте районов
// Батуми: tc, отопительный период (75 сут, средняя 6,9 °C) и влажность — ПН 01.05-08, табл. 11 и 13; сейсмика — ПН 01.01-09, прил. 1, по вторичным источникам.
// Нормативные снег и ветер для Батуми подтвердить не удалось: snow/wind — допущение, custom: true просит ввести числа инженера.
export const CITIES = {
  bat: { fr: 100, zone: 1, n: 'Батуми', snow: 'II', wind: 'IV', tc: -1, dd: 980, sea: 1, custom: true, seis: 7, A: .09, rh: 81, rain: 2435, cur: 'GEL' },
  msk: { fr: 1300, n: 'Москва', snow: 'III', wind: 'I', tc: -26, dd: 4550 }, spb: { fr: 1100, n: 'Санкт-Петербург', snow: 'III', wind: 'II', tc: -24, dd: 4500 },
  ekb: { fr: 1650, n: 'Екатеринбург', snow: 'III', wind: 'I', tc: -32, dd: 5700 }, nsk: { fr: 1950, n: 'Новосибирск', snow: 'III', wind: 'III', tc: -37, dd: 6200 },
  krd: { fr: 700, n: 'Краснодар', snow: 'II', wind: 'VI', tc: -14, dd: 2600 }, soc: { fr: 100, n: 'Сочи', snow: 'II', wind: 'III', tc: -2, dd: 1300 },
  kzn: { fr: 1500, n: 'Казань', snow: 'IV', wind: 'II', tc: -31, dd: 5400 }, alt: { fr: 1900, n: 'Горно-Алтайск', snow: 'IV', wind: 'III', tc: -36, dd: 6000 },
  tbs: { fr: 300, alt: 450, n: 'Тбилиси', snow: 'I', wind: 'V', custom: true, cur: 'GEL', tc: -7, dd: 2300 }, alm: { fr: 900, n: 'Алматы', snow: 'II', wind: 'III', tc: -20, dd: 3600 },
  // Зимние данные ниже: температура и градусо-сутки по справочным таблицам, снег и ветер по картам районов; для Грузии снег, ветер и промерзание приняты условно
  mur: { n: 'Мурманск', snow: 'V', wind: 'IV', tc: -27, dd: 6400, fr: 1700, sea: 0 }, ark: { n: 'Архангельск', snow: 'IV', wind: 'II', tc: -31, dd: 6200, fr: 1650 }, yak: { n: 'Якутск', snow: 'II', wind: 'II', tc: -54, dd: 10400, fr: 2500, perma: 1 }, vvo: { n: 'Владивосток', snow: 'II', wind: 'IV', tc: -24, dd: 4700, fr: 1400, seis: 6 }, kgd: { n: 'Калининград', snow: 'I', wind: 'II', tc: -19, dd: 3650, fr: 700 },
  kut: { n: 'Кутаиси', snow: 'I', wind: 'V', custom: true, cur: 'GEL', tc: -3, dd: 1450, fr: 150, seis: 8, A: .12, alt: 150 }, gud: { n: 'Гудаури', snow: 'VIII', wind: 'IV', custom: true, cur: 'GEL', tc: -17, dd: 5400, fr: 1100, seis: 9, A: .2, alt: 2200 }, mes: { n: 'Местиа', snow: 'VII', wind: 'II', custom: true, cur: 'GEL', tc: -14, dd: 4300, fr: 900, seis: 9, A: .2, alt: 1500 }, bak: { n: 'Бакуриани', snow: 'VII', wind: 'II', custom: true, cur: 'GEL', tc: -17, dd: 4900, fr: 1000, seis: 8, A: .15, alt: 1700 }, step: { n: 'Степанцминда', snow: 'V', wind: 'V', custom: true, cur: 'GEL', tc: -14, dd: 4600, fr: 900, seis: 9, A: .2, alt: 1740 }, tlv: { n: 'Телави', snow: 'I', wind: 'III', custom: true, cur: 'GEL', tc: -7, dd: 2300, fr: 300, seis: 8, A: .15, alt: 490 },
};

export const FAMS = {
  house: { n: 'Дом', d: 'Прямоугольный план, любая крыша' }, plan: { n: 'Каркас по плану', d: 'Г, Т, зигзаг, крест' }, draw: { n: 'Свой рисунок', d: 'Контур, нарисованный на участке' }, ngon: { n: 'Многогранник', d: 'Шести-, восьмигранный дом' },
  dome: { n: 'Купол', d: 'Геодезический, пять форм' }, zome: { n: 'Зом', d: 'Ромбы и одинаковые рёбра' }, crystal: { n: 'Кристалл', d: 'Скрученная призма' },
  barrel: { n: 'Бочка', d: 'Клёпки по кругу, овалу, квадрату' }, yurt: { n: 'Юрта', d: 'Решётка, жерди, тоно' }, tipi: { n: 'Типи', d: 'Жерди и выкройка' },
  link: { n: 'Переход', d: 'Коридор между домами', link: 1 }, custom: { n: 'Своя вещь', d: 'Чего нет в каталоге', site: 1 },
  pond: { n: 'Озеро', d: 'Берег, глубина, камни', site: 1, g: 'water' }, pier: { n: 'Пирс', d: 'Настил на сваях', site: 1, g: 'water' }, bridge: { n: 'Мостик', d: 'Арка, перила', site: 1, g: 'water' }, tub: { n: 'Банный чан', d: 'Клёпки, печь, ступени', site: 1, g: 'water' },
  fire: { n: 'Костровая зона', d: 'Кострище и скамьи', site: 1, g: 'rest' }, gazebo: { n: 'Беседка', d: '4–10 граней, стол или гриль', site: 1, g: 'rest' }, canopy: { n: 'Навес', d: 'Навес, пергола, стоянка', site: 1, g: 'rest' }, deck: { n: 'Настил', d: 'Терраса, шезлонги', site: 1, g: 'rest' }, play: { n: 'Детская площадка', d: 'Песочница, качели, горка', site: 1, g: 'rest' }, platform: { n: 'Платформа', d: 'Для дома на дереве, вышка', site: 1, g: 'rest' },
  path: { n: 'Дорожка', d: 'Гравий, доска, плиты, ручей', site: 1, g: 'land' }, zone: { n: 'Покрытие', d: 'Песок, гравий, газон, луг', site: 1, g: 'land' }, grove: { n: 'Деревья', d: 'Лес, хвойные, пальмы, кусты', site: 1, g: 'land' }, hill: { n: 'Холм', d: 'Рельеф уступами', site: 1, g: 'land' }, fence: { n: 'Забор', d: 'По границе участка', site: 1, g: 'land' },
};

Object.assign(FAMS, FAMS_OUT, FAMS_UND);
const F = (wall, u, type, floor = 0) => ({ wall, u, type, floor });
export const DEFAULTS = {
  house: { W: 6000, L: 8000, H: 2700, floors: 1, tside: 'front', balcony: 0, wall: 'frame', D: 145, sys: {}, form: 'gable', pitch: 40, eave: 400, over: 300, step: 600, found: 'piles', clad: 'vert', inner: true, roof: 'metal', insul: true, terrace: 0, stair: false, tint: 0, roofTint: 0 },
  plan: { step: 625, nx: 16, nz: 14, cuts: {}, wall: 'frame', H: 2700, D: 145, posts: 3, sheath: true, inner: false, insul: true, clad: 'none', found: 'piles', form: 'hip', pitch: 30, eave: 500, over: 400, rh: 195, hh: 245, roof: 'shingle', parts: [], ceil: true, mid: true, collar: true, roofOn: true, tint: 0, roofTint: 0 },
  draw: { W: 8000, L: 8000, H: 2900, D: 145, wall: 'frame', clad: 'larchV', tint: 0, found: 'ush', form: 'flat', pitch: 30, eave: 500, over: 400, rh: 195, hh: 245, roof: 'metal', roofTint: 0, step: 600, insul: true, inner: true, grail: 1, floors: 1, fin: { main: 'oak', wet: 'big' }, lv: [{ out: [[0, 0], [0, 8000], [8000, 8000], [8000, 0]], rooms: [] }], ops: [], paint: [], terr: [] },
  ngon: { n: 6, R: 3000, H: 2600, wall: 'frame', D: 145, pitch: 35, eave: 350, step: 600, found: 'piles', clad: 'vert', inner: true, roof: 'shingle', insul: true, tint: 0, roofTint: 0 },
  dome: { R: 3500, freq: 3, cut: .5, shape: 'sphere', kY: 1, node: 'hub', sec: [45, 145], riser: 0, portal: 'arch', pw: 1100, ph: 2200, pd: 900, paz: 0, found: 'piles', roof: 'shingle', glaze: 'hexfront', tris: {}, insul: true, inner: true, tint: 0, roofTint: 0 },
  zome: { n: 10, edge: 1500, tilt: 38, layers: 6, node: 'hub', sec: [45, 145], portal: 'gable', pw: 1000, ph: 2100, pd: 600, paz: 0, found: 'piles', roof: 'shake', glaze: 'top', tris: {}, insul: true, inner: true, tint: 0, roofTint: 0 },
  crystal: { n: 6, R: 2800, H1: 2400, H2: 2200, bulge: 1.15, node: 'hub', sec: [45, 145], portal: 'trap', pw: 1000, ph: 2100, pd: 500, paz: 0, found: 'piles', roof: 'metal', glaze: 'ring', tris: {}, insul: true, inner: true, tint: 0, roofTint: 0 },
  barrel: { R: 1150, L: 4500, shape: 'circle', t: 45, sw: 95, front: 'darc', back: 'wrd', porch: 800, roof: 'shingle', found: 'skids', tint: 0, roofTint: 0 },
  yurt: { raf: 145, R: 3000, H: 1700, pitch: 30, poles: 40, found: 'piles', roof: 'fabric', door: true, tint: 0, roofTint: 0 },
  tipi: { R: 2500, H: 5200, poles: 13, found: 'piles', roof: 'fabric', tint: 0, roofTint: 0 },
  link: { a: null, b: null, type: 'glass', shape: 'gable', w: 1200, h: 2100, insul: false, roof: 'metal', roofTint: 0 }, custom: { spec: null },
  pond: { rx: 9000, rz: 6500, shape: 'free', depth: 1500, beach: 1600, shore: 'sand', seed: 3 }, pier: { W: 1800, L: 6000, h: 420, head: 3600, headL: 2400 }, bridge: { L: 5000, W: 1500, rise: 350, rail: true }, tub: { R: 900, H: 1000 },
  fire: { R: 3000, pit: 480, seats: 5, seat: 'bench', ground: 'gravel', flame: true }, gazebo: { n: 6, R: 2200, H: 2300, pitch: 30, eave: 450, rail: true, fill: 'table', roof: 'shingle', roofTint: 0 }, canopy: { W: 3200, L: 5600, H: 2400, pitch: 8, eave: 300, roof: 'metal', floor: 'gravel', roofTint: 0 }, deck: { W: 4000, L: 3000, h: 300, rail: false, beds: 0 }, play: { R: 4000, sand: true, swing: true, tower: true, ground: 'sand' }, platform: { W: 6400, L: 6400, H: 2700, rail: true, stairs: true, trees: 2 },
  path: { from: null, to: null, via: [], pts: null, closed: false, w: 1400, mat: 'gravel', lamps: false }, zone: { rx: 5000, rz: 4000, shape: 'free', mat: 'sand', seed: 2 }, grove: { n: 7, R: 4200, h: 7500, kind: 'mix', seed: 1 }, hill: { rx: 5000, rz: 4000, h: 900, seed: 5 }, fence: { W: 40000, L: 30000, H: 1100, kind: 'ranch', gate: 3600 },
};
Object.assign(DEFAULTS, DEF_OUT, DEF_UND);
export const mod = (fam, p = {}, openings = [], x = 0, z = 0, rot = 0) => ({ id: newId(), fam, x, z, rot, p: { ...structuredClone(DEFAULTS[fam]), ...p }, openings });
let nid = 0; export const newId = () => 'm' + Date.now().toString(36).slice(-5) + (nid++).toString(36);
export const isSite = m => !!(FAMS[m.fam].site || FAMS[m.fam].link);

const R3 = Math.sqrt(3);
export const PRESETS = [
  { id: 'plan', g: 'frame big', n: 'Дом буквой Т', d: 'Каркас по плану, вальмы и ендовы', m: () => [mod('plan', { nx: 20, nz: 16, cuts: { ab: [7, 6], bc: [6, 7] }, clad: 'horiz' }, [F('wB', 5000 + 1250, 'wpan'), F('wA', 2800, 'w12'), F('wE', 1800, 'd9g'), F('wH', 2000, 'w12'), F('wC', 7200, 'w12'), F('wD', 3000, 'w18'), F('wD', 9000, 'w12')])] },
  { id: 'barn', g: 'frame', n: 'Барнхаус', d: 'Каркас 6×10, стеклянный фронтон', m: () => [mod('house', { W: 6000, L: 10000, H: 2900, pitch: 42, eave: 0, over: 0, clad: 'larchV', sys: { front: 'glass' }, tint: 1 }, [F('front', 3000, 'dsl'), F('left', 2200, 'w12'), F('left', 5400, 'wpan'), F('right', 2500, 'w9'), F('right', 7000, 'w12'), F('back', 3000, 'd9')])] },
  { id: 'dome', g: 'round', n: 'Купол 3V', d: 'Ø7 м, арочный вход', m: () => [mod('dome')] },
  { id: 'ply', g: 'round small', n: 'Фанерный купол', d: 'Каркас под ЧПУ, Ø4 м, 2V, 117 деталей', m: () => [mod('dome', { R: 2000, freq: 2, node: 'ply', ply: 18, boards: 1, bare: true, portal: 'none', glaze: 'none' })] },
  { id: 'izba', g: 'wood', n: 'Изба из бревна', d: 'Оцилиндровка Ø240, 6×7', m: () => [mod('house', { W: 6000, L: 7000, H: 2700, wall: 'log', D: 240, pitch: 38, eave: 600, over: 600, clad: 'none', inner: false, roof: 'shake', terrace: 1600 }, [F('front', 1700, 'w12'), F('front', 4300, 'd9'), F('left', 2200, 'w9'), F('left', 5000, 'w9'), F('right', 3500, 'w12')])] },
  { id: 'aframe', g: 'frame form', n: 'A-frame', d: 'Треугольный дом 6×8', m: () => [mod('house', { W: 6000, L: 8000, form: 'aframe', pitch: 60, sys: { front: 'glass' }, over: 700, roof: 'metal', eave: 0, terrace: 2000, floors: 2, H: 2500 }, [F('front', 3000, 'd9g'), F('back', 3000, 'w12')])] },
  { id: 'timber', g: 'wood', n: 'Дом из бруса', d: '8×8, мансарда', m: () => [mod('house', { W: 8000, L: 8000, wall: 'timber', D: 190, floors: 1, H: 2800, form: 'gambrel', pitch: 60, eave: 400, over: 500, clad: 'none', inner: false, roof: 'shingle' }, [F('front', 2200, 'w18'), F('front', 5600, 'd15'), F('left', 2400, 'w12'), F('left', 5600, 'w12'), F('right', 4000, 'wpan')])] },
  { id: 'plank', g: 'wood small', n: 'Домик из доски', d: 'Мини-брус 45 мм, 3×4', m: () => [mod('house', { W: 3000, L: 4000, H: 2200, wall: 'plank', D: 45, pitch: 25, clad: 'none', inner: false, insul: false, roof: 'shingle', eave: 250, over: 400, terrace: 1200 }, [F('front', 1500, 'd9g'), F('left', 2000, 'w9'), F('right', 2000, 'w9')])] },
  { id: 'gas', g: 'stone big', n: 'Газобетон, 2 этажа', d: '9×9, плита', m: () => [mod('house', { W: 9000, L: 9000, H: 2900, floors: 2, wall: 'gas', D: 375, form: 'hip', pitch: 25, eave: 600, clad: 'plaster', found: 'slab', stair: true, roof: 'metal', step: 450 }, [F('front', 2200, 'w18'), F('front', 5200, 'd9'), F('front', 2200, 'w18', 1), F('front', 6500, 'w12', 1), F('left', 3000, 'w12'), F('left', 6200, 'wpan'), F('left', 4500, 'w12', 1), F('right', 4500, 'w18'), F('right', 4500, 'w12', 1), F('back', 4500, 'dsl')])] },
  { id: 'mono', g: 'stone', n: 'Бетонный куб', d: 'Монолит, плоская крыша', m: () => [mod('house', { W: 7000, L: 9000, H: 3100, wall: 'mono', D: 200, form: 'flat', eave: 900, over: 900, clad: 'none', found: 'slab', roof: 'sod', sys: { front: 'glass' }, terrace: 2500, step: 400 }, [F('front', 3500, 'dsl'), F('left', 3000, 'wfr'), F('left', 6500, 'wpan'), F('right', 4500, 'wfr')])] },
  { id: 'zome', g: 'round form', n: 'Зом', d: 'Ромбовый купол из одинаковых рёбер', m: () => [mod('zome')] },
  { id: 'gothic', g: 'form frame', n: 'Готическая арка', d: 'Гнутый профиль из доски', m: () => [mod('house', { W: 5000, L: 7000, form: 'gothic', pitch: 60, over: 500, eave: 0, roof: 'shake', sys: { front: 'glass' }, H: 2500, terrace: 1200 }, [F('front', 2500, 'd9g'), F('back', 2500, 'wrd')])] },
  { id: 'comb', g: 'form frame', n: 'Соты', d: 'Три шестигранных модуля', m: () => { const R = 2400, a = R * R3 / 2, d = 2 * a + 20, o = { R, roof: 'sod', pitch: 18 }, hole = w => ({ ...F(w, 1200, 'hole'), w: 1300 }), L = [mod('ngon', { ...o }, [F('w0', 1200, 'd9g'), F('w1', 1200, 'w9'), F('w3', 1200, 'w9'), hole('w5'), hole('w4')]), mod('ngon', { ...o }, [F('w0', 1200, 'w12'), F('w4', 1200, 'w9'), F('w5', 1200, 'w12'), hole('w2'), hole('w3')], d * R3 / 2, d / 2), mod('ngon', { ...o }, [F('w5', 1200, 'whex'), F('w3', 1200, 'whex'), hole('w1'), hole('w0')], d * R3 / 2, -d / 2)]; ['Гостиная', 'Спальня', 'Кабинет'].forEach((n, i) => { L[i].name = n; L[i].bld = 'comb'; }); return L; } },
  { id: 'hobbit', g: 'form round', n: 'Дом хоббита', d: 'Арка под зелёной кровлей', m: () => [mod('house', { W: 6000, L: 7000, form: 'arch', over: 300, eave: 0, roof: 'sod', H: 2500, clad: 'horiz' }, [F('front', 3000, 'drd'), F('back', 3000, 'wrd')])] },
  { id: 'barrel', g: 'small round', n: 'Бочка', d: 'Глэмпинг или баня, 4,5 м', m: () => [mod('barrel')] },
  { id: 'crystal', g: 'form', n: 'Кристалл', d: 'Скрученная шестигранная призма', m: () => [mod('crystal')] },
  { id: 'yurt', g: 'round small', n: 'Юрта', d: 'Ø6 м, решётка и тент', m: () => [mod('yurt')] },
  { id: 'tipi', g: 'round small', n: 'Типи', d: 'Ø5 м, 13 жердей', m: () => [mod('tipi')] },
  { id: 'safari', g: 'small', n: 'Сафари-тент', d: 'Каркас, тент, терраса', m: () => [mod('house', { W: 5000, L: 7000, H: 2300, wall: 'tent', D: 95, clad: 'none', inner: false, insul: false, roof: 'fabric', pitch: 30, step: 1200, steel: 1, eave: 500, over: 700, terrace: 2500, sys: { front: 'glass' } }, [F('front', 2500, 'd15'), F('left', 3500, 'w9')])] },
  { id: 'onion', g: 'round form', n: 'Луковица', d: 'Вытянутый купол на барабане', m: () => [mod('dome', { R: 2800, freq: 3, shape: 'onion', kY: 1.25, riser: 900, roof: 'shake', portal: 'gable', glaze: 'top', ph: 2200, pd: 500 })] },
  { id: 'hexbar', g: 'form small', n: 'Шестигранный модуль', d: 'Сотовый профиль, глэмпинг', m: () => [mod('house', { W: 4600, L: 6000, form: 'hex', over: 500, eave: 0, roof: 'metal', sys: { front: 'glass' }, H: 2400, terrace: 1500 }, [F('front', 2300, 'd9g'), F('back', 2300, 'whex')])] },
  { id: 'okta', g: 'wood round', n: 'Восьмигранник', d: 'Брус, шатровая крыша', m: () => [mod('ngon', { n: 8, R: 3400, wall: 'timber', D: 140, clad: 'none', inner: false, pitch: 40, roof: 'shake' }, [F('w0', 1300, 'd9g'), F('w2', 1300, 'w9'), F('w4', 1300, 'w9'), F('w6', 1300, 'w9')])] },
];
PRESETS.push(...more(mod));
PRESETS.push(...garHomes(newId));
PRESETS.unshift({ id: 'villa', n: 'Вилла в Батуми, 670 м²', d: '3 корпуса, 6 спален, круглый холл, спа, бассейн', g: 'sea frame big form', site: { loc: 'batumi', light: 'day', slope: 0, dir: 0, sea: 12 }, m: () => villa(mod) });
PRESETS.splice(1, 0, { id: 'bastion', n: 'Дом с колоннами, подвал и два этажа', d: 'Бетон, дерево и стекло, кинозал, бильярд, 4 спальни', g: 'stone valley big', site: { loc: 'kakheti', light: 'gold', slope: 0, dir: 0 }, m: () => bastion(mod) });
// Цены Грузии, пересчитанные в рубли по 31,95 ₽ за лари (курс НБГ на 31.12.2026). Источник: recount.ge, медианы по доске
export const GEO = { board: 50300, beamT: 50300, clad: 64000, larch: 80000, c30: 56300, screw: 420 };
export const CUR = { RUB: ['₽', 1], GEL: ['₾', 31.95] };
// Место на рельефе знает свой город: оттуда зима, снег и промерзание
export const LOC_CITY = { batumi: 'bat', gudauri: 'gud', svaneti: 'mes', kazbegi: 'step', tbilisi: 'tbs', kakheti: 'tlv' };
export const newProject = id => { const p = PRESETS.find(q => q.id === id) || PRESETS.find(q => q.id === 'plan'), ms = p.m(), ct = LOC_CITY[p.site?.loc] || 'bat', own = ms.filter(m => ['house', 'ngon', 'plan'].includes(m.fam)); if (own.length < 4) for (const m of own) if (m.p.found && !['none', 'skids'].includes(m.p.found) && !['tent', 'glass'].includes(m.p.wall)) { m.p.fin ??= { main: 'oak', wet: 'tile' }; m.p.blind ??= true; } return { v: 1, name: p.n, preset: p.id, city: ct, snow: CITIES[ct].snow, wind: CITIES[ct].wind, cur: 'GEL', rate: 31.95, mods: ms, ...(p.site ? { site: structuredClone(p.site) } : {}), prices: { ...GEO }, cost: { labour: 640, reserve: 8, overhead: 12, crew: 4 }, ledger: [] }; };
