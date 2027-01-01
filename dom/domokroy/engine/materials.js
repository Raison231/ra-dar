// Дополнительные материалы: слои под фундаментом, утеплители, чистовые полы, доска повышенной прочности.
// price в рублях, все цены «ориентир» (src: 'e'). lam — расчётная теплопроводность, Вт/(м·К). comp — запас на уплотнение. life — срок службы, лет, ориентир.
const e = o => ({ src: 'e', ...o });
export const MORE = {
  geotex: e({ n: 'Геотекстиль 200 г/м²', dens: 100, unit: 'м²', price: 55, col: 0xdfe3e2, t: 2, life: 50 }),
  sandf: e({ n: 'Песок средний, с трамбовкой', dens: 1700, unit: 'м³', price: 1700, col: 0xe3c98d, comp: 1.15, lam: 1.2, life: 100 }),
  crush: e({ n: 'Щебень 20–40, с трамбовкой', dens: 1500, unit: 'м³', price: 2300, col: 0xa9a59c, comp: 1.2, lam: 1.4, life: 100 }),
  foamg: e({ n: 'Пеностекольный щебень, с трамбовкой', dens: 170, unit: 'м³', price: 7900, col: 0x7d8488, comp: 1.3, lam: .12, life: 100 }),
  xps: e({ n: 'Экструдированный пенополистирол', dens: 34, unit: 'м³', price: 9800, col: 0xf0a25e, lam: .034, life: 50 }),
  dmemb: e({ n: 'Гидроизоляция рулонная, 2 слоя', dens: 1100, unit: 'м²', price: 620, col: 0x2c3033, t: 6, life: 40 }),
  profm: e({ n: 'Профилированная мембрана', dens: 100, unit: 'м²', price: 210, col: 0x40474b, t: 8, life: 50 }),
  lean: e({ n: 'Подбетонка B7,5', dens: 2300, unit: 'м³', price: 5600, col: 0xc3c4c0, lam: 1.7, life: 100 }),
  screed: e({ n: 'Стяжка цементно-песчаная', dens: 1900, unit: 'м³', price: 6900, col: 0xb9b5ab, lam: .9, life: 60 }),
  wf: e({ n: 'Древесноволокнистая плита', dens: 160, unit: 'м³', price: 21000, col: 0xa9825a, lam: .042, life: 50 }),
  rock: e({ n: 'Фасадная минеральная вата', dens: 110, unit: 'м³', price: 8600, col: 0xb7a46a, lam: .038, life: 50 }),
  pirb: e({ n: 'Плита PIR', dens: 34, unit: 'м³', price: 19500, col: 0xe8dfb0, lam: .024, life: 40 }),
  hemp: e({ n: 'Гемпкрит, костра с известью', dens: 330, unit: 'м³', price: 11500, col: 0xcfc39a, lam: .075, life: 100 }),
  aero: e({ n: 'Аэрогелевый мат', dens: 180, unit: 'м³', price: 210000, col: 0xe5eaec, lam: .016, life: 40 }),
  icf: e({ n: 'Блок несъёмной опалубки', dens: 1450, unit: 'м³', price: 9900, col: 0xd9dee0, lam: .045, life: 80 }),
  print3d: e({ n: 'Бетон для строительной 3D-печати', dens: 1500, unit: 'м³', price: 15500, col: 0xbab6ae, lam: .42, life: 80 }),
  c30: e({ n: 'Доска сортированная C30', dens: 460, unit: 'м³', price: 34000, col: 0xe3bf8a, stock: [3000, 4000, 6000], timber: 1, life: 60 }),
  thermo: e({ n: 'Термососна', dens: 420, unit: 'м³', price: 68000, col: 0x8c5a34, stock: [3000, 4000], timber: 1, life: 30 }),
  wpc: e({ n: 'Террасная доска ДПК', dens: 1250, unit: 'м³', price: 98000, col: 0x6d5a4a, stock: [3000, 4000, 6000], timber: 1, life: 25 }),
  bamb: e({ n: 'Прессованный бамбук', dens: 1150, unit: 'м³', price: 185000, col: 0x7a5533, stock: [2000, 4000], timber: 1, life: 30 }),
  ply21: e({ n: 'Фанера ФСФ 21 мм', dens: 680, unit: 'лист', price: 4300, col: 0xd2b27c, sheet: [1250, 2500], t: 21, life: 50 }), pexp0: e({ n: 'Гипсоволокнистый лист 12,5 мм', dens: 1200, unit: 'лист', price: 890, col: 0xd9d6cd, sheet: [1200, 2500], t: 12.5, life: 50 }),
  steelc: e({ n: 'Профиль стальной оцинкованный', dens: 7850, unit: 'кг', price: 145, col: 0x9aa3a8, life: 60 }),
  pexp: e({ n: 'Труба PEX-a 16×2', dens: 0, unit: 'м', price: 95, col: 0xc8442c, life: 50 }),
  // чистовые полы
  f_oak: e({ n: 'Инженерная доска, дуб', dens: 680, unit: 'м²', price: 5200, col: 0xc89a63, life: 40 }), f_herr: e({ n: 'Инженерная ёлка, дуб', dens: 680, unit: 'м²', price: 6400, col: 0xb98650, life: 40 }), f_solid: e({ n: 'Массивная доска, лиственница', dens: 660, unit: 'м²', price: 3600, col: 0xc18a52, life: 60 }),
  f_lam: e({ n: 'Ламинат 33 класса', dens: 850, unit: 'м²', price: 1450, col: 0xcdb08a, life: 15 }), f_spc: e({ n: 'Кварцвинил на каменной основе', dens: 2000, unit: 'м²', price: 2300, col: 0xb9a184, life: 25 }), f_cork: e({ n: 'Пробковый пол', dens: 520, unit: 'м²', price: 3900, col: 0xb98a5b, life: 25 }), f_bamb: e({ n: 'Бамбуковая доска', dens: 1050, unit: 'м²', price: 4700, col: 0x9a6b40, life: 35 }), f_marm: e({ n: 'Натуральный линолеум', dens: 1200, unit: 'м²', price: 2600, col: 0x9fae93, life: 30 }),
  f_tile: e({ n: 'Керамогранит 600×600', dens: 2300, unit: 'м²', price: 2200, col: 0xcfcac0, life: 60 }), f_big: e({ n: 'Керамогранит 1200×600', dens: 2300, unit: 'м²', price: 3300, col: 0xb8b4ac, life: 60 }), f_stone: e({ n: 'Плитка из травертина 600×300', dens: 2500, unit: 'м²', price: 5900, col: 0xd9c7a5, life: 80 }), f_micro: e({ n: 'Микроцемент', dens: 1800, unit: 'м²', price: 4400, col: 0xa8a6a1, life: 25 }), f_poly: e({ n: 'Полированный бетон', dens: 2300, unit: 'м²', price: 1900, col: 0x9c9d9b, life: 60 }), f_terr: e({ n: 'Терраццо', dens: 2300, unit: 'м²', price: 7600, col: 0xd6d2c8, life: 80 }),
};
// Чистовые полы. w×l — размер доски или плитки, t — толщина, pack — м² в упаковке, wet — можно в мокрую зону, warm — на тёплый пол, base: что под ним
export const FINISH = {
  oak: { n: 'Инженерная доска', sub: 'дуб 190×1900', mat: 'f_oak', w: 190, l: 1900, t: 14, pack: 2.89, warm: 1, base: 'cork3' },
  herr: { n: 'Ёлка', sub: 'дуб 120×600', mat: 'f_herr', w: 120, l: 600, t: 14, pack: 1.44, warm: 1, base: 'glue', waste: .06 },
  solid: { n: 'Массив лиственницы', sub: 'доска 120×2000', mat: 'f_solid', w: 120, l: 2000, t: 20, pack: 1.44, base: 'ply' },
  bamb: { n: 'Бамбук', sub: 'доска 142×1850', mat: 'f_bamb', w: 142, l: 1850, t: 14, pack: 2.1, warm: 1, base: 'cork3' },
  lam: { n: 'Ламинат', sub: '33 класс, 192×1285', mat: 'f_lam', w: 192, l: 1285, t: 8, pack: 2.22, warm: 1, base: 'xps3' },
  spc: { n: 'Кварцвинил', sub: 'SPC 180×1220', mat: 'f_spc', w: 180, l: 1220, t: 5, pack: 2.2, wet: 1, warm: 1, base: 'xps1' },
  cork: { n: 'Пробка', sub: '295×905', mat: 'f_cork', w: 295, l: 905, t: 10, pack: 2.14, base: 'none' },
  tile: { n: 'Керамогранит', sub: '600×600', mat: 'f_tile', w: 600, l: 600, t: 10, pack: 1.44, wet: 1, warm: 1, gap: 2, base: 'tile' },
  big: { n: 'Крупный формат', sub: 'керамогранит 1200×600', mat: 'f_big', w: 600, l: 1200, t: 10, pack: 1.44, wet: 1, warm: 1, gap: 2, base: 'tile' },
  stone: { n: 'Травертин', sub: 'плитка 600×300', mat: 'f_stone', w: 300, l: 600, t: 15, pack: .9, wet: 1, warm: 1, gap: 2, base: 'tile' },
  marm: { n: 'Мармолеум', sub: 'натуральный, рулон 2 м', mat: 'f_marm', w: 2000, l: 20000, t: 3, roll: 1, warm: 1, base: 'glue' },
  micro: { n: 'Микроцемент', sub: 'бесшовный', mat: 'f_micro', t: 3, seam: 1, wet: 1, warm: 1, base: 'micro' },
  poly: { n: 'Полированный бетон', sub: 'шлифовка самой плиты', mat: 'f_poly', t: 2, seam: 1, wet: 1, warm: 1, slab: 1, base: 'none' },
  terr: { n: 'Терраццо', sub: 'наливное, с крошкой', mat: 'f_terr', t: 12, seam: 1, wet: 1, warm: 1, base: 'glue' },
};
// Прочность для проверок: R изгиб и сжатие, E, МПа. Приняты для оценки, осторожно; точные значения даёт сертификат партии
export const STR = { board: [13, 10000], beamT: [13, 10000], c30: [16, 12000], larch: [15.6, 10000], glulam: [15, 11000], lvl: [25, 13000], thermo: [9, 9000], wpc: [9, 3000], bamb: [18, 12000] };
export const LIFE = { board: 60, beamT: 60, profT: 60, glulam: 80, log: 70, lvl: 60, larch: 35, clad: 25, osb: 45, osb22: 45, ply: 50, ply12: 50, gyps: 40, gypsf: 40, sip: 45, clt: 80, gas: 70, brick: 100, conc: 100, rebar: 100, steel: 60, pile: 50, wool: 45, memb: 35, glass: 30, win: 30, door: 30, metal: 40, shingle: 25, shake: 30, polyc: 15, sod: 40, plaster: 25, pumice: 80, shellst: 90, tuff: 120, arbolit: 50, straw: 60, eco: 50, pir: 40, tile: 80, slate: 100, thatch: 30, copper: 100, ondulin: 20, membrane: 30, solar: 25, clinker: 80, stonec: 100, grc: 60, fibre: 50, corten: 80, hpl: 35, fabric: 12, sillw: 30, flash: 30, linden: 20, mini: 50 };
