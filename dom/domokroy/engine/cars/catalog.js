// Каталог техники: моторы, доноры, шины, трубы, готовые проекты.
// src: ключ источника из SRC. Без src значение справочное: сверить с шильдиком или продавцом.
export const SRC = {
  gx: ['Honda GX390, лист характеристик', 'https://www.flowfitonline.com/uploads/PDFproducts/TS_GX390.pdf'],
  gy6: ['GY6 157QMJ, Monster Scooter Parts', 'https://monsterscooterparts.com/products/150cc-long-case-gy6-157qmj-auto-cvt'],
  zs: ['Zongshen 250 4+1, TDR Moto', 'https://www.tdrmoto.com.au/products/250cc-zongshen-atv-engine-4-1-reverse-gear-4-quad-bike-buggy-motor-go-kart-mower'],
  qs: ['QS138 90H, Electro & Company', 'https://electroandcompany.com/products/qsmotor-qs138-4000w-with-splines-1'],
  busa: ['Suzuki Hayabusa, Wikipedia', 'https://en.wikipedia.org/wiki/Suzuki_Hayabusa'],
  yfz: ['Yamaha YFZ450R, характеристики', 'https://yamahamotorsports.com/models/26-yfz450r/specs'],
  ex: ['Yamaha WaveRunner EX, характеристики', 'https://global.yamaha-motor.com/business/waverunner/products/ex/spec.html'],
  lux: ['Гидромобиль Series HD, Lux Afrique', 'https://www.luxafrique.boutique/products/series-hd'],
  vaz: ['ВАЗ 2108, Авто Mail', 'https://auto.mail.ru/catalog/lada_vaz/2108/i/'],
  vw: ['VW Käfer 1600, Volkswagen Newsroom', 'https://www.volkswagen-newsroom.com/en/vehicle-data-beetle-kaefer-16001600i-profile-19604'],
  manx: ['Meyers Manx, Wikipedia', 'https://en.wikipedia.org/wiki/Meyers_Manx'],
  baja: ['Baja SAE India 2026, правила каркаса', 'https://www.bajasaeindia.org/upload/Resource/BAJA%20SAEINDIA%20RULEBOOK%202026_Rev00_hBAJA_1751182154.pdf'],
  scca: ['SCCA Time Trials 2026, трубы каркаса по массе', 'https://www.scca.com/wp-content/uploads/2026/06/TT-Rules_v102726.pdf'],
  uly: ['Багги из Ульяновска, «За рулём»', 'https://www.zr.ru/content/articles/12580-samodelnoje_baggi_iz_ulanovska_soberi_sam/'],
  sam: ['«Самострел», «За рулём»', 'https://www.zr.ru/content/articles/11131-samostrel/']
};
// look: форма, drive: chain | axle (мотор с коробкой и дифференциалом) | jet. g: передачи, pr: первичная, fd: главная пара. dim: [ширина, высота, длина]
export const ENG = {
  gx390: { n: 'Honda GX390', t: 'Промышленный, 389 см³', kw: 8.7, nm: 26.5, rpm: 3600, kg: 31.7, dim: [460, 448, 406], look: 'gx', drive: 'chain', g: [2.4, .78], cvt: 1, pr: 1, fd: 1, price: 620, src: 'gx', cool: 'air' },
  gy6: { n: 'GY6 150 с вариатором', t: 'Скутерный, без передач', kw: 6.9, nm: 8.3, rpm: 7500, kg: 32, dim: [380, 380, 700], look: 'cvt', drive: 'chain', g: [2.4, .82], cvt: 1, pr: 1, fd: 3.2, price: 425, src: 'gy6', cool: 'air' },
  zs250: { n: 'Zongshen 250, 4 передачи + задняя', t: 'Квадроциклетный', kw: 11.5, nm: 17.5, rpm: 6500, kg: 33, dim: [358, 458, 324], look: 'single', drive: 'chain', g: [2.77, 1.8, 1.36, 1.05], pr: 3.33, fd: 1, price: 560, src: 'zs', cool: 'air' },
  yfz450: { n: 'Yamaha 450 от YFZ450R', t: 'Спортивный одноцилиндровый', kw: 28, nm: 40, rpm: 9500, kg: 38, dim: [360, 480, 380], look: 'single', drive: 'chain', g: [2.42, 1.92, 1.56, 1.29, 1.09], pr: 2.66, fd: 1, price: 1500, cool: 'water' },
  cb500: { n: 'Honda CB500, два цилиндра', t: 'Мотоциклетный', kw: 40, nm: 46, rpm: 9500, kg: 68, dim: [460, 480, 420], look: 'twin', drive: 'chain', g: [3.46, 2.24, 1.75, 1.48, 1.28, 1.13], pr: 1.95, fd: 1, price: 750, cool: 'water' },
  vtw: { n: 'V-образный 650, два цилиндра', t: 'Чопперный', kw: 38, nm: 60, rpm: 7500, kg: 72, dim: [420, 520, 460], look: 'vtwin', drive: 'chain', g: [2.67, 1.71, 1.32, 1.1, .92], pr: 1.68, fd: 1, price: 900, cool: 'air' },
  busa: { n: 'Suzuki Hayabusa 1340', t: 'Четыре цилиндра, спортбайк', kw: 145, nm: 132, rpm: 11000, kg: 82, dim: [560, 520, 480], look: 'bike4', drive: 'chain', g: [2.62, 1.94, 1.53, 1.29, 1.14, 1.04], pr: 1.6, fd: 1, price: 3800, src: 'busa', cool: 'water' },
  smart: { n: 'Smart Fortwo 0.7 турбо', t: 'Задний агрегат целиком', kw: 45, nm: 95, rpm: 6000, kg: 118, dim: [820, 560, 520], look: 'car', drive: 'axle', g: [3.6, 2.5, 1.7, 1.2, .9, .7], pr: 1, fd: 4.2, price: 900, cool: 'water' },
  vaz83: { n: 'ВАЗ-21083, 1.5', t: 'Поперечный, с коробкой 2108', kw: 51.5, nm: 106, rpm: 5600, kg: 152, dim: [860, 620, 520], look: 'car', drive: 'axle', g: [3.64, 1.95, 1.36, .94, .78], pr: 1, fd: 3.94, price: 550, src: 'vaz', cool: 'water' },
  vaz126: { n: 'ВАЗ-21126, 1.6 16V', t: 'Поперечный, от Приоры', kw: 72, nm: 145, rpm: 5600, kg: 158, dim: [860, 640, 520], look: 'car', drive: 'axle', g: [3.64, 1.95, 1.36, .94, .78], pr: 1, fd: 3.7, price: 900, cool: 'water' },
  k20: { n: 'Honda K20', t: 'Поперечный, 16V', kw: 118, nm: 191, rpm: 6800, kg: 195, dim: [900, 640, 560], look: 'car', drive: 'axle', g: [3.06, 1.77, 1.21, .92, .74], pr: 1, fd: 4.4, price: 2400, cool: 'water' },
  vw16: { n: 'VW 1600, оппозитный', t: 'Воздушный, за задней осью', kw: 37, nm: 106, rpm: 4000, kg: 160, dim: [760, 560, 900], look: 'flat', drive: 'axle', behind: 1, g: [3.8, 2.06, 1.26, .89], pr: 1, fd: 4.13, price: 1700, cool: 'air' },
  ej25: { n: 'Subaru EJ25, оппозитный', t: 'Водяной, за задней осью', kw: 121, nm: 226, rpm: 5600, kg: 215, dim: [800, 600, 980], look: 'flat', drive: 'axle', behind: 1, g: [3.45, 2.06, 1.45, 1.09, .78], pr: 1, fd: 4.11, price: 2100, cool: 'water' },
  qs138: { n: 'QS138 90H, электро', t: '4 кВт долго, 13,5 кВт пиково', kw: 13.5, nm: 72, rpm: 4000, kg: 13.6, dim: [240, 230, 230], look: 'emotor', drive: 'chain', g: [1], pr: 1, fd: 1, price: 699, src: 'qs', cool: 'air', ev: 1, cont: 4 },
  leaf: { n: 'Nissan Leaf EM57 с редуктором', t: '110 кВт, электро', kw: 110, nm: 254, rpm: 9800, kg: 84, dim: [560, 420, 420], look: 'emotor2', drive: 'axle', g: [1], pr: 1, fd: 8.19, price: 2200, cool: 'water', ev: 1, cont: 80 },
  tr1: { n: 'Yamaha TR-1 1049', t: 'Морской, три цилиндра', kw: 74, nm: 100, rpm: 7600, kg: 68, dim: [380, 560, 620], look: 'marine', drive: 'jet', g: [1], pr: 1, fd: 1, price: 4200, src: 'ex', cool: 'open' },
  svho: { n: 'Yamaha 1812 с наддувом', t: 'Морской, 250 л.с.', kw: 184, nm: 230, rpm: 7600, kg: 118, dim: [460, 620, 820], look: 'marine', drive: 'jet', g: [1], pr: 1, fd: 1, price: 9500, src: 'lux', cool: 'open' }
};
// База: что за машина разбирается на узлы. take = что снять с донора
export const BASE = {
  none: { n: 'С нуля, всё новое', d: 'Все узлы покупаются отдельно', types: ['buggy', 'super', 'quad', 'trike', 'tadpole', 'moto', 'jet', 'jetcar'] },
  vaz2108: { n: 'ВАЗ 2108–2115', d: 'Мотор с коробкой переезжает за сиденья, ступицы и тормоза родные', types: ['buggy', 'super', 'tadpole'], eng: ['vaz83', 'vaz126'], pcd: '4×98', brg: 'v2108', tF: 1370, tR: 1370, src: 'vaz', take: ['Двигатель с коробкой и приводами', 'Поворотные кулаки и ступицы, 4 шт. (передние на обе оси)', 'Подшипники 2108-3103020 (256907), менять на новые', 'Диски, суппорты, главный цилиндр', 'Рулевая рейка и наконечники', 'Бак, бензонасос, радиатор с вентилятором', 'Жгут и блок управления (для инжектора)'] },
  vw: { n: 'VW Жук', d: 'Платформа укорачивается на 362 мм, как у классического пляжного багги', types: ['buggy', 'super'], eng: ['vw16', 'ej25'], pcd: '5×205', brg: 'tap', tF: 1308, tR: 1349, wb: 2038, pan: 1, src: 'manx', take: ['Платформа с центральным тоннелем', 'Передняя балка с торсионами и кулаками', 'Двигатель с коробкой-трансаксом и полуосями', 'Педальный узел, рычаг коробки, тросы', 'Рулевой редуктор и колонка', 'Тормозные барабаны или диски'] },
  smart: { n: 'Smart Fortwo 450', d: 'Готовый задний агрегат: мотор, коробка-робот, подвеска', types: ['super', 'buggy', 'tadpole'], eng: ['smart'], pcd: '3×112', brg: 'dac34', tF: 1270, tR: 1350, take: ['Задний подрамник с мотором, коробкой и ступицами', 'Передние ступицы с кулаками', 'Блоки управления, жгут, ключ', 'Селектор и педали', 'Радиатор, интеркулер, бак'] },
  civic: { n: 'Honda Civic с K20', d: 'Мотор ставится перед задней осью', types: ['super', 'buggy'], eng: ['k20'], pcd: '5×114,3', brg: 'dac38', tF: 1470, tR: 1470, take: ['Двигатель, коробка, приводы, трос переключения', 'Передние кулаки со ступицами', 'Суппорты и диски', 'Рейка, колонка, педали', 'Блок управления со жгутом'] },
  subaru: { n: 'Subaru Impreza 2.5', d: 'Низкий оппозитный мотор, коробка с заблокированным полным приводом', types: ['buggy', 'super'], eng: ['ej25'], pcd: '5×100', brg: 'dac38', tF: 1470, tR: 1465, take: ['Двигатель и коробка', 'Приводы, ступицы, кулаки', 'Тормоза, рейка, педали', 'Блок управления со жгутом', 'Радиатор и топливный насос'] },
  leaf: { n: 'Nissan Leaf', d: 'Электромотор с редуктором и модули батареи', types: ['buggy', 'super', 'tadpole'], eng: ['leaf'], pcd: '5×114,3', brg: 'dac38', tF: 1530, tR: 1535, take: ['Мотор, редуктор, инвертор', 'Модули батареи', 'Приводы и ступицы', 'Зарядное устройство и преобразователь 12 В', 'Насос и радиатор охлаждения'] },
  busa: { n: 'Мотоцикл Hayabusa', d: 'Мотор, жгут и приборка от мотоцикла', types: ['buggy', 'super', 'tadpole', 'moto', 'trike'], eng: ['busa'], brg: 'b6205', src: 'busa', take: ['Двигатель с коробкой', 'Жгут, блок управления, приборка, замок', 'Дроссели, бензонасос, радиатор', 'Выпуск', 'Вилка, колёса, тормоза (для мотоцикла и трайка)'] },
  cb500: { n: 'Мотоцикл Honda CB500', d: 'Недорогой донор с живым мотором', types: ['moto', 'trike', 'tadpole', 'buggy', 'quad'], eng: ['cb500'], brg: 'b6304', take: ['Двигатель с коробкой', 'Вилка, траверсы, колёса, тормоза', 'Жгут, коммутатор, приборка', 'Радиатор, карбюраторы, выпуск'] },
  scooter: { n: 'Скутер 150', d: 'Вариатор, без переключения передач', types: ['buggy', 'super', 'tadpole', 'trike', 'moto'], eng: ['gy6'], brg: 'b6205', take: ['Двигатель с вариатором', 'Коммутатор, катушка, жгут', 'Тормозная машинка с диском', 'Бак, фары, замок зажигания'] },
  atv: { n: 'Китайский квадроцикл 250', d: 'Мотор с задней передачей, ступицы, рычаги', types: ['quad', 'buggy', 'tadpole', 'trike', 'super'], eng: ['zs250'], pcd: '4×110', brg: 'b6205', src: 'zs', take: ['Двигатель 4 передачи + задняя', 'Кулаки, ступицы, тормоза', 'Задняя ось с подшипниковым узлом', 'Амортизаторы', 'Жгут, замок, приборка'] },
  yfz: { n: 'Yamaha YFZ450R', d: 'Спортивный квадроцикл', types: ['quad', 'buggy', 'trike'], eng: ['yfz450'], pcd: '4×144 / 4×115', brg: 'b6205', src: 'yfz', take: ['Двигатель с впрыском и жгутом', 'Рычаги, кулаки, амортизаторы', 'Задняя ось, маятник', 'Колёса и тормоза'] },
  wave: { n: 'Гидроцикл Yamaha EX', d: 'Двигатель, водомёт, пульт', types: ['jet', 'jetcar'], eng: ['tr1'], src: 'ex', take: ['Двигатель с жгутом и блоком', 'Водомёт Ø144 мм с импеллером и валом', 'Руль с тросом сопла, чека безопасности', 'Выпуск с водяным затвором', 'Бак 50 л'] },
  wave18: { n: 'Гидроцикл Yamaha 1.8', d: 'Для тяжёлого корпуса-машины', types: ['jetcar', 'jet'], eng: ['svho'], src: 'lux', take: ['Двигатель с наддувом и охладителем', 'Водомёт с импеллером и валом', 'Блок управления, пульт, чека', 'Выпуск с водяным затвором', 'Бак'] }
};
// Подшипниковые узлы: ring = [внутренний, наружный, ширина]; C = динамическая грузоподъёмность одного, кН
export const BRG = {
  v2108: { n: '256907, двухрядный, ступица 2108', a: '2108-3103020', ring: [34, 64, 37], q: 1, price: 14 },
  dac34: { n: 'DAC34640037, ступичный двухрядный', a: 'DAC34640037', ring: [34, 64, 37], q: 1, price: 16 },
  dac38: { n: 'DAC38740050, ступичный двухрядный', a: 'DAC38740050', ring: [38, 74, 50], q: 1, price: 22 },
  tap: { n: 'Пара конических, ступица Жука', a: 'LM11949 + L44649', ring: [22, 50, 40], q: 1, price: 24 },
  b6205: { n: '6205-2RS, шариковый закрытый', a: '6205-2RS', ring: [25, 52, 15], q: 2, C: 14.8, price: 5 },
  b6206: { n: '6206-2RS, шариковый закрытый', a: '6206-2RS', ring: [30, 62, 16], q: 2, C: 20.3, price: 7 },
  b6304: { n: '6304-2RS, шариковый закрытый', a: '6304-2RS', ring: [20, 52, 15], q: 2, C: 16.8, price: 5 }
};
const mm = (w, p, r) => 2 * w * p / 100 + r * 25.4;
// Шины: d наружный диаметр, w ширина, r посадка в дюймах, k: at вездеход | road | mud | moto | kart
const T = (n, d, w, r, k, kg, price) => ({ n, d: Math.round(d), w, r, k, kg, price });
export const TYRE = {
  k10: T('10×4.50-5, карт', 254, 114, 5, 'kart', 1.8, 28), k11: T('11×7.10-5, карт', 279, 180, 5, 'kart', 2.6, 34),
  a20: T('AT20×10-9', 508, 254, 9, 'at', 6.5, 85), a21: T('AT21×7-10', 533, 178, 10, 'at', 5, 75), a25: T('AT25×8-12', 635, 203, 12, 'at', 8.5, 95), a2510: T('AT25×10-12', 635, 254, 12, 'at', 10, 110),
  a27: T('27×9-14, грязевая', 686, 229, 14, 'mud', 13, 140), a2711: T('27×11-14, грязевая', 686, 279, 14, 'mud', 15.5, 155), a30: T('30×10-14, вездеход', 762, 254, 14, 'at', 15, 185), a31: T('31×10.5 R15, грязевая', 787, 267, 15, 'mud', 21, 170),
  r13: T('165/70 R13', mm(165, 70, 13), 165, 13, 'road', 6.2, 48), r13w: T('195/50 R13, полуслик', mm(195, 50, 13), 195, 13, 'road', 7, 120), r15b: T('165/80 R15', mm(165, 80, 15), 165, 15, 'road', 8, 95), r15w: T('235/75 R15, вездеход', mm(235, 75, 15), 235, 15, 'at', 14, 120),
  r15s: T('175/55 R15', mm(175, 55, 15), 175, 15, 'road', 7, 80), r17: T('225/45 R17', mm(225, 45, 17), 225, 17, 'road', 9.5, 95), r18: T('255/35 R18', mm(255, 35, 18), 255, 18, 'road', 10.5, 130), r14: T('185/55 R14', mm(185, 55, 14), 185, 14, 'road', 7, 65),
  m17f: T('120/70 ZR17', mm(120, 70, 17), 120, 17, 'moto', 4.2, 130), m17r: T('190/50 ZR17', mm(190, 50, 17), 190, 17, 'moto', 6.2, 180), m21: T('90/90-21, эндуро', mm(90, 90, 21), 90, 21, 'motoat', 4, 85), m18: T('140/80-18, эндуро', mm(140, 80, 18), 140, 18, 'motoat', 6, 95), m19: T('110/80-19', mm(110, 80, 19), 110, 19, 'motoat', 4.6, 95), m16: T('130/90-16, толстая', mm(130, 90, 16), 130, 16, 'moto', 6.8, 110), m18w: T('240/40 R18, чоппер', mm(240, 40, 18), 240, 18, 'moto', 8.5, 210), m13: T('130/60-13, скутер', mm(130, 60, 13), 130, 13, 'moto', 3.6, 45)
};
export const RIM = { steel: 'Штампованный', five: 'Пять лучей', ten: 'Десять лучей', mesh: 'Сетка', turbo: 'Турбина', bead: 'С бедлоком', wire: 'Спицы' };
// Трубы: наружный Ø, стенка
export const TUBE = { t20: [20, 1.5, 3.2], t25: [25, 2, 4.6], t254: [25.4, 3.05, 7.5], t28: [28, 2, 5], t32: [32, 2, 5.8], t381: [38.1, 2.41, 9], t42: [42, 2.5, 9.6], t445: [44.5, 2.41, 11], t48: [48, 3, 12.5] };
export const STEEL = { st20: { n: 'Сталь 20, бесшовная', sy: 245, k: 1 }, c1018: { n: 'DOM 1018/1020', sy: 365, k: 1.35, src: 'baja' }, cr4130: { n: '4130 (30ХГСА), нормализованная', sy: 460, k: 2.1 } };
export const FIL = { petg: { n: 'PETG', ro: 1.27, price: 20, why: 'корпус в тени, салон' }, asa: { n: 'ASA', ro: 1.07, price: 28, why: 'наружные детали, держит солнце' }, pacf: { n: 'PA-CF', ro: 1.12, price: 70, why: 'кронштейны и узлы под нагрузкой' }, tpu: { n: 'TPU 95A', ro: 1.21, price: 30, why: 'уплотнители и пыльники' } };
export const BED = { 220: '220 мм, Ender и аналоги', 256: '256 мм, Bambu Lab P1, X1, A1', 300: '300 мм, крупный настольный', 350: '350 мм, Voron и аналоги', 500: '500 мм, большой формат' };
export const PAINT = ['#d8371c', '#f2b705', '#1f6f5c', '#1d4ed8', '#f4f1ea', '#111517', '#7c8a93', '#6d28d9', '#e76f9b', '#8a9a5b', '#ff6b00', '#0e7c9a'];
export const CUR = { GEL: ['₾', 2.7], USD: ['$', 1], RUB: ['₽', 86] };
export const TYPES = { buggy: 'Багги', super: 'Мини-суперкар', quad: 'Квадроцикл', tadpole: 'Трайк, два колеса впереди', trike: 'Трайк, два колеса сзади', moto: 'Мотоцикл', jet: 'Гидроцикл', jetcar: 'Гидромобиль' };
export const wheels = c => ({ buggy: 4, super: 4, quad: 4, tadpole: 3, trike: 3, moto: 2, jet: 0, jetcar: 0 }[c.type]);
// Каркасы и корпуса по типам
export const FRAMES = { buggy: { cage: ['Полная клетка', 'дуга, крыша, стойки'], open: ['Открытая', 'дуга за головой и низкая рама спереди'], four: ['Клетка на 4 места', 'удлинённая, две дуги'] }, super: { cage: ['Купе', 'низкая клетка под крышей'], open: ['Родстер', 'дуга за сиденьями'] }, quad: { sport: ['Спортивная', 'двойная колыбель'], util: ['Рабочая', 'с багажниками'] }, tadpole: { open: ['Открытая', 'дуга за сиденьем'], cage: ['С кабиной', 'клетка под колпак'] }, trike: { hard: ['Чоппер', 'без задней подвески'], soft: ['Классика', 'дуплекс, прямая посадка'] }, moto: { cradle: ['Дуплекс', 'двойная колыбель'], trellis: ['Ферма', 'решётка из коротких труб'], hard: ['Хардтейл', 'чоппер без задней подвески'] }, jet: { deck: ['Подрамник в корпусе', 'ложе мотора и рулевая стойка'] }, jetcar: { deck: ['Подрамник с дугой', 'сиденья рядом, руль'] } };
export const BODIES = { klin: ['Клин', 'острые грани, низкий нос'], volna: ['Волна', 'округлые крылья, короткий свес'], grand: ['Гранд', 'длинный капот, покатая корма'], granit: ['Гранит', 'плоские грани, один излом крыши'], plyazh: ['Пляжный', 'открытая ванна, круглые арки'], kub: ['Куб', 'прямые борта, мини-внедорожник'], baja: ['Скелет', 'щитки поверх клетки'], kapsula: ['Капсула', 'каплевидная кабина'], cross: ['Кросс', 'острые крылья'], cafe: ['Кафе-рейсер', 'длинный бак, горб'], scram: ['Скрэмблер', 'плоское седло'], chop: ['Чоппер', 'капля-бак'], jet: ['Волнорез', 'узкий гидроцикл'], none: ['Без корпуса', 'голая рама'] };
export const BODYFOR = { buggy: ['baja', 'plyazh', 'kub', 'granit', 'klin', 'volna', 'none'], super: ['klin', 'volna', 'grand', 'granit', 'kub', 'plyazh', 'none'], quad: ['cross', 'none'], tadpole: ['kapsula', 'baja', 'none'], trike: ['chop', 'scram', 'none'], moto: ['cafe', 'scram', 'chop', 'none'], jet: ['jet'], jetcar: ['klin', 'volna', 'grand', 'granit'] };
export const SUSP = { aarm: 'Два рычага', trail: 'Продольный рычаг', swing: 'Маятник, цельная ось' };

const B = (id, n, d, o) => ({ id, n, d, c: { name: n, base: 'none', seats: 2, sR: 'aarm', rim: 'five', paint: '#d8371c', trim: '#111517', tubeM: 't381', tubeA: 't28', steel: 'c1018', fab: 'print', bed: 256, fil: 'asa', driver: 80, light: 1, ...o } });
export const PRESETS = [
  B('duna', 'Дюна', 'Двухместный песчаный багги на агрегате 2108', { type: 'buggy', frame: 'cage', base: 'vaz2108', eng: 'vaz83', wb: 2350, tF: 1560, tR: 1560, clr: 300, H: 1180, wF: 'a27', wR: 'a2711', rim: 'bead', body: 'baja', tubeM: 't42', wing: 1, bar: 1, spare: 1 }),
  B('sprint', 'Спринт', 'Одноместный лёгкий багги, мотор 250', { type: 'buggy', frame: 'cage', base: 'atv', eng: 'zs250', seats: 1, wb: 1750, tF: 1250, tR: 1200, clr: 220, H: 1130, wF: 'a21', wR: 'a20', rim: 'steel', body: 'baja', sR: 'swing', paint: '#f2b705', tubeM: 't32', tubeA: 't25' }),
  B('plyazh', 'Пляжный 68', 'Классика на платформе Жука', { type: 'buggy', frame: 'open', base: 'vw', eng: 'vw16', wb: 2038, tF: 1340, tR: 1400, clr: 240, H: 1050, wF: 'r15b', wR: 'r15w', rim: 'five', body: 'plyazh', paint: '#0e7c9a' }),
  B('artel', 'Артель', 'Четыре места, оппозитный мотор', { type: 'buggy', frame: 'four', base: 'subaru', eng: 'ej25', seats: 4, wb: 3150, tF: 1640, tR: 1640, clr: 320, H: 1200, wF: 'a30', wR: 'a30', rim: 'bead', body: 'baja', paint: '#8a9a5b', tubeM: 't445', tubeA: 't32', bar: 1, spare: 1 }),
  B('kub', 'Куб', 'Мини-внедорожник с крышей', { type: 'buggy', frame: 'cage', base: 'smart', eng: 'smart', wb: 2100, tF: 1360, tR: 1360, clr: 260, H: 1200, wF: 'a25', wR: 'a25', rim: 'steel', body: 'kub', paint: '#f4f1ea', bar: 1, spare: 1 }),
  B('klin', 'Клин', 'Мини-суперкар на Smart, гранёный', { type: 'super', frame: 'cage', base: 'smart', eng: 'smart', wb: 2300, tF: 1420, tR: 1440, clr: 140, H: 960, wF: 'r17', wR: 'r18', rim: 'turbo', body: 'klin', paint: '#f2b705', wing: 1 }),
  B('volna', 'Волна', 'Мини-суперкар с мотором K20', { type: 'super', frame: 'cage', base: 'civic', eng: 'k20', wb: 2420, tF: 1460, tR: 1460, clr: 130, H: 960, wF: 'r17', wR: 'r18', rim: 'five', body: 'volna', paint: '#d8371c' }),
  B('grand', 'Гранд', 'Родстер с длинным капотом, на 2108', { type: 'super', frame: 'open', base: 'vaz2108', eng: 'vaz126', wb: 2380, tF: 1420, tR: 1420, clr: 150, H: 960, wF: 'r17', wR: 'r17', rim: 'mesh', body: 'grand', paint: '#1d4ed8' }),
  B('granit', 'Гранит', 'Электрический, плоские панели', { type: 'super', frame: 'cage', base: 'leaf', eng: 'leaf', wb: 2450, tF: 1520, tR: 1520, clr: 190, H: 1050, wF: 'r17', wR: 'r17', rim: 'turbo', body: 'granit', paint: '#7c8a93', bar: 1 }),
  B('tur', 'Прогулочный', 'Маленький прокатный с вариатором', { type: 'super', frame: 'open', base: 'scooter', eng: 'gy6', wb: 1950, tF: 1380, tR: 1340, clr: 130, H: 930, wF: 'r13w', wR: 'r13w', rim: 'ten', body: 'klin', sR: 'swing', paint: '#ff6b00', tubeM: 't32', tubeA: 't25' }),
  B('kvadro', 'Квадро 450', 'Спортивный квадроцикл', { type: 'quad', frame: 'sport', base: 'yfz', eng: 'yfz450', seats: 1, wb: 1270, tF: 1060, tR: 985, clr: 250, wF: 'a21', wR: 'a20', rim: 'bead', body: 'cross', sR: 'swing', paint: '#1d4ed8', tubeM: 't32', tubeA: 't25' }),
  B('voz', 'Рабочий', 'Квадроцикл с багажниками и лебёдкой', { type: 'quad', frame: 'util', base: 'atv', eng: 'zs250', seats: 1, wb: 1300, tF: 960, tR: 960, clr: 270, wF: 'a25', wR: 'a2510', rim: 'steel', body: 'cross', sR: 'swing', paint: '#8a9a5b', tubeM: 't32', tubeA: 't25', rack: 1, winch: 1, bar: 1 }),
  B('strela', 'Стрела', 'Трайк, два колеса впереди, мотор Hayabusa', { type: 'tadpole', frame: 'open', base: 'busa', eng: 'busa', wb: 2350, tF: 1500, clr: 130, H: 900, wF: 'r17', wR: 'm17r', rim: 'ten', body: 'baja', sR: 'swing', paint: '#111517', trim: '#d8371c' }),
  B('kapsula', 'Капсула', 'Трайк с кабиной, электро', { type: 'tadpole', frame: 'cage', eng: 'qs138', seats: 1, wb: 1950, tF: 1250, clr: 150, H: 1100, wF: 'r14', wR: 'm13', rim: 'ten', body: 'kapsula', sR: 'swing', paint: '#f4f1ea', tubeM: 't32', tubeA: 't25' }),
  B('chopper', 'Вольный', 'Трайк-чоппер с V-мотором', { type: 'trike', frame: 'hard', eng: 'vtw', seats: 1, wb: 1950, tR: 1150, clr: 170, rake: 36, wF: 'm19', wR: 'r15w', rim: 'five', body: 'chop', paint: '#6d28d9', tubeM: 't32', tubeA: 't25' }),
  B('gruz', 'Каботаж', 'Электротрайк на каждый день', { type: 'trike', frame: 'soft', eng: 'qs138', seats: 1, wb: 1650, tR: 980, clr: 170, rake: 27, wF: 'm16', wR: 'm13', rim: 'ten', body: 'scram', paint: '#1f6f5c', tubeM: 't32', tubeA: 't25', rack: 1 }),
  B('cafe', 'Кафе 500', 'Кафе-рейсер на моторе CB500', { type: 'moto', frame: 'cradle', base: 'cb500', eng: 'cb500', seats: 1, wb: 1440, clr: 170, rake: 26, wF: 'm17f', wR: 'm17r', rim: 'wire', body: 'cafe', sR: 'swing', paint: '#1f6f5c', tubeM: 't32', tubeA: 't25' }),
  B('scram', 'Скрэмблер 250', 'Лёгкий, для грунта', { type: 'moto', frame: 'cradle', eng: 'zs250', seats: 1, wb: 1420, clr: 260, rake: 27, wF: 'm21', wR: 'm18', rim: 'wire', body: 'scram', sR: 'swing', paint: '#ff6b00', tubeM: 't32', tubeA: 't25' }),
  B('volt', 'Вольт', 'Электромотоцикл с рамой-фермой', { type: 'moto', frame: 'trellis', eng: 'qs138', seats: 1, wb: 1400, clr: 190, rake: 25, wF: 'm17f', wR: 'm17f', rim: 'ten', body: 'scram', sR: 'swing', paint: '#f4f1ea', trim: '#d8371c', tubeM: 't28', tubeA: 't20' }),
  B('bober', 'Бобёр', 'Хардтейл с V-мотором', { type: 'moto', frame: 'hard', eng: 'vtw', seats: 1, wb: 1650, clr: 150, rake: 34, wF: 'm16', wR: 'm18w', rim: 'wire', body: 'chop', paint: '#111517', trim: '#7c8a93', tubeM: 't32', tubeA: 't25' }),
  B('volnorez', 'Волнорез', 'Гидроцикл на два места', { type: 'jet', frame: 'deck', base: 'wave', eng: 'tr1', L: 3130, W: 1130, body: 'jet', paint: '#0e7c9a', trim: '#f4f1ea', fab: 'glass', tubeM: 't32', tubeA: 't25', steel: 'st20' }),
  B('akvaklin', 'Акваклин', 'Гидромобиль в форме гранёного суперкара', { type: 'jetcar', frame: 'deck', base: 'wave18', eng: 'svho', L: 3900, W: 1650, body: 'klin', paint: '#ff6b00', fab: 'glass', rim: 'turbo', tubeM: 't32', tubeA: 't25', steel: 'st20' }),
  B('akvavolna', 'Аквамарин', 'Гидромобиль с округлыми крыльями', { type: 'jetcar', frame: 'deck', base: 'wave18', eng: 'svho', L: 3900, W: 1650, body: 'volna', paint: '#f4f1ea', fab: 'glass', rim: 'five', tubeM: 't32', tubeA: 't25', steel: 'st20' })
];
export const preset = id => ({ v: 1, preset: id, cur: 'GEL', ...structuredClone((PRESETS.find(p => p.id === id) || PRESETS[0]).c) });
