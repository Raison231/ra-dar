import { W } from '../kit.js';
export default [
  { id: 'robot-linia', name: 'Робот по линии', about: 'Едет по чёрной изоленте на полу, петли и повороты', cat: 'robot', tags: ['робот', 'учёба', 'гонки'], level: 2, place: 'floor', rig: 'rover',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'U2', t: 'tb6612' }, { id: 'M1', t: 'tt' }, { id: 'M2', t: 'tt' }, { id: 'BAT1', t: 'li18650x2' }, { id: 'LN1', t: 'line', use: 'левый' }, { id: 'LN2', t: 'line', use: 'средний' }, { id: 'LN3', t: 'line', use: 'правый' }],
    logic: { vars: { e: 0, d: 0, last: 0 }, rules: [
      { every: 10, do: [{ if: 'LN1.down || LN2.down || LN3.down', do: ['e = (LN3.down ? 1 : 0) - (LN1.down ? 1 : 0)'], else: ['e = last > 0 ? 1.6 : last < 0 ? -1.6 : 0'] }, 'd = e - last', 'last = e', 'M1.speed = limit(0.45 + e * 0.3 + d * 0.5, -0.5, 1)', 'M2.speed = limit(0.45 - e * 0.3 - d * 0.5, -0.5, 1)'] }] },
    does: { k: 'ride', by: 'M1', power: 4 },
    tips: ['Датчики держите на высоте 6–8 мм и подстройте синим винтом: над чёрным огонёк гаснет.', 'Если едет назад, поменяйте местами провода мотора.'] },
  { id: 'robot-obezd', name: 'Робот, который объезжает препятствия', about: 'Вертит головой, меряет расстояние и выбирает свободную сторону', cat: 'robot', tags: ['робот', 'учёба'], level: 2, place: 'floor', rig: 'rover',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'U2', t: 'tb6612' }, { id: 'M1', t: 'tt' }, { id: 'M2', t: 'tt' }, { id: 'BAT1', t: 'li18650x2' }, { id: 'US1', t: 'hcsr04' }, { id: 'SV1', t: 'sg90' }],
    logic: { vars: { l: 0, q: 0 }, setup: ['SV1.angle = 90'], rules: [
      { every: 60, do: [{ if: 'US1.cm > 2 && US1.cm < 25', do: ['M1.speed = 0', 'M2.speed = 0', 'SV1.angle = 160', 'wait(450)', 'l = US1.cm', 'SV1.angle = 20', 'wait(600)', 'q = US1.cm', 'SV1.angle = 90', 'wait(300)', 'M1.speed = -0.6', 'M2.speed = -0.6', 'wait(250)', 'M1.speed = l > q ? -0.7 : 0.7', 'M2.speed = l > q ? 0.7 : -0.7', 'wait(380)'], else: ['M1.speed = 0.6', 'M2.speed = 0.6'] }] }] },
    does: { k: 'ride', by: 'M1', power: 4 },
    tips: ['Ткань и мягкая мебель гасят ультразвук: робот может их не увидеть.'] },
  { id: 'robot-bluetooth', name: 'Машинка с телефона', about: 'Рулите с телефона Android по Bluetooth', cat: 'robot', tags: ['машинка', 'bluetooth', 'игрушка'], level: 2, place: 'floor', rig: 'rover',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'U2', t: 'tb6612' }, { id: 'M1', t: 'tt' }, { id: 'M2', t: 'tt' }, { id: 'BAT1', t: 'li18650x2' }, { id: 'BT1', t: 'hc05' }, { id: 'D1', t: 'led5', p: { c: 'white', vf: 3.1 } }, { id: 'D2', t: 'led5', p: { c: 'white', vf: 3.1 } }, { id: 'BZ1', t: 'buz' }],
    logic: { vars: { c: '', x: 0, y: 0 }, rules: [
      { on: 'BT1.press', do: ['c = cut(BT1.got, 0, 1)', "y = c == 'F' ? 1 : c == 'B' ? -1 : 0", "x = c == 'L' ? -0.5 : c == 'R' ? 0.5 : 0", { if: "c == 'H'", do: ['BZ1.tone(440, 300)'] }, { if: "c == 'W'", do: ['D1.on = !D1.on', 'D2.on = D1.on'] }, 'M1.speed = limit(y + x, -1, 1)', 'M2.speed = limit(y - x, -1, 1)'] }] },
    does: { k: 'ride', by: 'M1', power: 5 },
    tips: ['Подойдёт любое приложение Bluetooth RC Car: команды F, B, L, R, S, H (гудок), W (фары).', 'Для айфона нужен ESP32 с BLE: HC-05 он не видит.'] },
  { id: 'robot-pult', name: 'Вездеход с радиопультом', about: 'Слушает наш пульт по радио, при потере связи останавливается', cat: 'robot', tags: ['машинка', 'радио', 'пульт'], level: 3, place: 'floor', rig: 'rover',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'U2', t: 'tb6612' }, { id: 'M1', t: 'tt' }, { id: 'M2', t: 'tt' }, { id: 'BAT1', t: 'li18650x2' }, { id: 'NR1', t: 'nrf24' }],
    logic: { vars: { t0: 0, x: 0, y: 0 }, rules: [
      { on: 'NR1.press', do: ['t0 = now()', 'x = num(cut(NR1.got, 0, 4)) / 100 - 11', 'y = num(cut(NR1.got, 4, 8)) / 100 - 11'] },
      { every: 20, do: [{ if: 'now() - t0 > 400', do: ['x = 0', 'y = 0'] }, 'M1.speed = limit(y + x * 0.7, -1, 1)', 'M2.speed = limit(y - x * 0.7, -1, 1)'] }] },
    does: { k: 'ride', by: 'M1', power: 5 },
    tips: ['Пара к прибору «Радиопульт».'] },
  { id: 'radiopult', name: 'Радиопульт', about: 'Два джойстика и кнопки, связь до 50 м', cat: 'robot', tags: ['радио', 'пульт'], level: 2, place: 'hand',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'JS1', t: 'joy' }, { id: 'NR1', t: 'nrf24' }, { id: 'D1', t: 'led5', p: { c: 'green', vf: 2.1 } }, { id: 'BAT1', t: 'aa4' }],
    logic: { vars: { a: 1100, b: 1100 }, rules: [
      { every: 40, do: ['a = int(JS1.x * 100) + 1100', 'b = int(JS1.y * 100) + 1100', "NR1.send('{a:0}{b:0}')", 'D1.on = JS1.down'] }] },
    tips: ['На модуль nRF24 прямо на ножки питания припаяйте 10–470 мкФ: половина «нерабочих» модулей оживает.'] },
  { id: 'robot-balans', name: 'Балансирующий робот', about: 'Стоит на двух колёсах и не падает', cat: 'robot', tags: ['робот', 'баланс', 'ПИД'], level: 3, place: 'floor',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'U2', t: 'tb6612' }, { id: 'M1', t: 'n20', at: [-36, 27, 0], rot: [0, 90, 0] }, { id: 'M2', t: 'n20', at: [36, 27, 0], rot: [0, 90, 0] }, { id: 'IMU1', t: 'mpu6050' }, { id: 'POT1', t: 'pot', use: 'подстройка точки равновесия' }, { id: 'BAT1', t: 'li18650x2', at: [0, 124, 0], rot: [0, 90, 0] }],
    logic: { vars: { e: 0, i: 0, u: 0, z: 0 }, rules: [
      { every: 10, do: ['z = (POT1.v - 0.5) * 10', 'e = IMU1.pitch - z', { if: 'abs(e) > 35', do: ['i = 0', 'u = 0'], else: ['i = limit(i + e * 0.01, -8, 8)', 'u = limit(e * 0.07 + i * 0.35 + IMU1.gy * 0.0045, -1, 1)'] }, 'M1.speed = u', 'M2.speed = u'] }] },
    moves: [{ id: 'l', by: 'M1', parts: ['B2'], k: 'spin', at: [0, 32, 0], axis: [1, 0, 0] }, { id: 'r', by: 'M2', parts: ['B3'], k: 'spin', at: [0, 32, 0], axis: [1, 0, 0] }],
    does: { k: 'ride', by: 'M1', power: 3 },
    tips: ['Батарею ставьте наверх: высокий робот падает медленнее и балансирует легче.', 'Коэффициенты стартовые. Дрожит: уменьшите 0.07. Вяло падает: увеличьте.', 'Моторам N20 нужен редуктор с минимальным люфтом, возьмите 300–400 об/мин, если 200 не успевают.'],
    body: { parts: [{ id: 'B1', name: 'Плата нижняя', type: 'board', at: [-55, 34, -20], size: [110, 4, 40], mat: 'ply' }, { id: 'B4', name: 'Плата верхняя', type: 'board', at: [-55, 120, -20], size: [110, 4, 40], mat: 'ply' }, { id: 'B5', name: 'Стенка левая', type: 'board', at: [-55, 38, -20], size: [4, 82, 40], mat: 'ply' }, { id: 'B6', name: 'Стенка правая', type: 'board', at: [51, 38, -20], size: [4, 82, 40], mat: 'ply' }, { id: 'B2', name: 'Колесо левое', type: 'round', from: [-78, 32, 0], to: [-58, 32, 0], d: 64, mat: 'petg', buy: true }, { id: 'B3', name: 'Колесо правое', type: 'round', from: [58, 32, 0], to: [78, 32, 0], d: 64, mat: 'petg', buy: true }] } },
  { id: 'ruka-4osi', name: 'Рука-манипулятор на 4 оси', about: 'Берёт предметы, управление двумя джойстиками', cat: 'robot', tags: ['робот', 'рука', 'манипулятор'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'JS1', t: 'joy', at: [-50, 0, 150] }, { id: 'JS2', t: 'joy', at: [50, 0, 150] }, { id: 'SV1', t: 'mg996r', use: 'поворот', at: [0, 6, 0] }, { id: 'SV2', t: 'mg996r', use: 'плечо', at: [0, 62, 0], rot: [0, 90, 0] }, { id: 'SV3', t: 'mg996r', use: 'локоть', at: [0, 186, 0], rot: [0, 90, 0] }, { id: 'SV4', t: 'sg90', use: 'захват', at: [0, 216, 96] }, { id: 'PWR1', t: 'psu5v5a' }],
    logic: { vars: { a: 90, b: 90, c: 90, g: 60 }, setup: ['SV1.angle = 90', 'SV2.angle = 90', 'SV3.angle = 90', 'SV4.angle = 60'], rules: [
      { every: 20, do: [{ if: 'abs(JS1.x) > 0.15', do: ['a = limit(a + JS1.x * 1.5, 0, 180)'] }, { if: 'abs(JS1.y) > 0.15', do: ['b = limit(b + JS1.y * 1.2, 20, 160)'] }, { if: 'abs(JS2.y) > 0.15', do: ['c = limit(c + JS2.y * 1.2, 10, 170)'] }, { if: 'abs(JS2.x) > 0.15', do: ['g = limit(g + JS2.x * 2, 20, 100)'] }, 'SV1.angle = a', 'SV2.angle = b', 'SV3.angle = c', 'SV4.angle = g'] }] },
    moves: [{ id: 'yaw', by: 'SV1', parts: ['B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'SV2', 'SV3', 'SV4'], k: 'spin', at: [0, 52, 0], axis: [0, 1, 0], off: -90 }, { id: 'sh', by: 'SV2', parts: ['B3', 'B4', 'B5', 'B6', 'B7', 'SV3', 'SV4'], k: 'spin', at: [0, 95, 2], axis: [1, 0, 0], off: -90 }, { id: 'el', by: 'SV3', parts: ['B5', 'B6', 'B7', 'SV4'], k: 'spin', at: [0, 208, 2], axis: [1, 0, 0], off: -90 }, { id: 'grip', by: 'SV4', parts: ['B7'], k: 'spin', at: [17, 206, 110], axis: [0, 1, 0], off: -60 }],
    tips: ['MG996R даёт около 1 Н·м: на вылете 25 см рука держит до 250–300 г вместе с захватом.', 'Три серво на упоре возьмут до 7,5 А, блок 5 А это предел: не нагружайте все оси сразу.'],
    body: { parts: [{ id: 'B1', name: 'Основание', type: 'round', from: [0, 0, 0], to: [0, 50, 0], d: 110, mat: 'petg' }, { id: 'B2', name: 'Поворотный стол', type: 'round', from: [0, 52, 0], to: [0, 58, 0], d: 90, mat: 'petg' }, { id: 'B3', name: 'Плечо', type: 'board', at: [-24, 90, -8], size: [8, 120, 20], mat: 'petg' }, { id: 'B4', name: 'Плечо, вторая щека', type: 'board', at: [18, 90, -8], size: [8, 120, 20], mat: 'petg' }, { id: 'B5', name: 'Предплечье', type: 'board', at: [-6, 200, 0], size: [12, 16, 110], mat: 'petg' }, { id: 'B6', name: 'Губка неподвижная', type: 'board', at: [-22, 200, 110], size: [10, 12, 44], mat: 'petg' }, { id: 'B7', name: 'Губка подвижная', type: 'board', at: [12, 200, 110], size: [10, 12, 44], mat: 'petg' }] } },
  { id: 'robot-otto', name: 'Двуногий робот', about: 'Ходит, танцует и пищит, четыре маленьких серво', cat: 'robot', tags: ['робот', 'ходьба', 'игрушка'], level: 2, place: 'floor',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'SV1', t: 'sg90', use: 'бедро левое', at: [-19, 66, 0] }, { id: 'SV2', t: 'sg90', use: 'бедро правое', at: [19, 66, 0] }, { id: 'SV3', t: 'sg90', use: 'стопа левая', at: [-19, 24, -22] }, { id: 'SV4', t: 'sg90', use: 'стопа правая', at: [19, 24, -22] }, { id: 'US1', t: 'hcsr04', at: [0, 128, 26] }, { id: 'BZ1', t: 'buz' }, { id: 'BAT1', t: 'li18650' }],
    logic: { vars: { p: 0, go: 1 }, setup: ['SV1.angle = 90', 'SV2.angle = 90', 'SV3.angle = 90', 'SV4.angle = 90'], rules: [
      { every: 200, do: ['go = US1.cm > 15 || US1.cm < 2'] },
      { every: 20, do: ['p = (p + (go ? 6 : 0)) % 360', 'SV1.angle = 90 + 22 * sin(p)', 'SV2.angle = 90 + 22 * sin(p)', 'SV3.angle = 90 + 20 * cos(p)', 'SV4.angle = 90 + 20 * cos(p)'] },
      { on: '!go', do: ['BZ1.tone(700, 100)', 'wait(150)', 'BZ1.tone(500, 200)'] }] },
    moves: [{ id: 'hl', by: 'SV1', parts: ['B3', 'B5', 'SV3'], k: 'spin', at: [-19, 62, 0], axis: [0, 1, 0], off: -90 }, { id: 'hr', by: 'SV2', parts: ['B4', 'B6', 'SV4'], k: 'spin', at: [19, 62, 0], axis: [0, 1, 0], off: -90 }, { id: 'fl', by: 'SV3', parts: ['B5'], k: 'spin', at: [-19, 16, 0], axis: [0, 0, 1], off: -90 }, { id: 'fr', by: 'SV4', parts: ['B6'], k: 'spin', at: [19, 16, 0], axis: [0, 0, 1], off: -90 }],
    tips: ['Перед сборкой выставьте все серво на 90° и только потом надевайте качалки.'],
    body: { parts: [{ id: 'B1', name: 'Туловище', type: 'board', at: [-36, 62, -34], size: [72, 50, 68], mat: 'petg' }, { id: 'B2', name: 'Голова', type: 'board', at: [-36, 114, -34], size: [72, 46, 68], mat: 'petg' }, { id: 'B3', name: 'Нога левая', type: 'board', at: [-30, 22, -12], size: [22, 38, 24], mat: 'petg' }, { id: 'B4', name: 'Нога правая', type: 'board', at: [8, 22, -12], size: [22, 38, 24], mat: 'petg' }, { id: 'B5', name: 'Стопа левая', type: 'board', at: [-44, 0, -30], size: [42, 14, 62], mat: 'petg' }, { id: 'B6', name: 'Стопа правая', type: 'board', at: [2, 0, -30], size: [42, 14, 62], mat: 'petg' }] } },
  { id: 'robot-pauk', name: 'Четвероногий робот', about: 'Идёт рысью, восемь серво на одном драйвере', cat: 'robot', tags: ['робот', 'паук', 'ходьба', '2027'], level: 3, place: 'floor',
    parts: [{ id: 'U1', t: 'esp32' }, { id: 'SV1', t: 'mg90s', use: 'бедро спереди слева', at: [-36, 62, 55] }, { id: 'SV2', t: 'mg90s', at: [36, 62, 55] }, { id: 'SV3', t: 'mg90s', at: [-36, 62, -55] }, { id: 'SV4', t: 'mg90s', at: [36, 62, -55] }, { id: 'SV5', t: 'mg90s', use: 'колено спереди слева', at: [-74, 40, 71] }, { id: 'SV6', t: 'mg90s', at: [74, 40, 71] }, { id: 'SV7', t: 'mg90s', at: [-74, 40, -39] }, { id: 'SV8', t: 'mg90s', at: [74, 40, -39] }, { id: 'IMU1', t: 'mpu6050' }, { id: 'BAT1', t: 'li18650x2' }],
    logic: { vars: { p: 0, run: 1, h: 0 }, rules: [
      { every: 20, do: ['p = (p + (run ? 7 : 0)) % 360', 'h = 18', 'SV1.angle = 90 + 22 * sin(p)', 'SV4.angle = 90 - 22 * sin(p)', 'SV2.angle = 90 - 22 * sin(p + 180)', 'SV3.angle = 90 + 22 * sin(p + 180)', 'SV5.angle = 90 - h * max(0, cos(p))', 'SV8.angle = 90 + h * max(0, cos(p))', 'SV6.angle = 90 + h * max(0, cos(p + 180))', 'SV7.angle = 90 - h * max(0, cos(p + 180))'] }], panel: [{ k: 'run', n: 'Идти', t: 'switch' }] },
    moves: [{ id: 'hip1', by: 'SV1', parts: ['B2', 'B3', 'SV5'], k: 'spin', at: [-60, 56, 55], axis: [1, 0, 0], off: -90 }, { id: 'knee1', by: 'SV5', parts: ['B3'], k: 'spin', at: [-60, 48, 75], axis: [1, 0, 0], off: -90 }, { id: 'hip2', by: 'SV2', parts: ['B4', 'B5', 'SV6'], k: 'spin', at: [60, 56, 55], axis: [1, 0, 0], off: -90 }, { id: 'knee2', by: 'SV6', parts: ['B5'], k: 'spin', at: [60, 48, 75], axis: [1, 0, 0], off: -90 }, { id: 'hip3', by: 'SV3', parts: ['B6', 'B7', 'SV7'], k: 'spin', at: [-60, 56, -55], axis: [1, 0, 0], off: -90 }, { id: 'knee3', by: 'SV7', parts: ['B7'], k: 'spin', at: [-60, 48, -35], axis: [1, 0, 0], off: -90 }, { id: 'hip4', by: 'SV4', parts: ['B8', 'B9', 'SV8'], k: 'spin', at: [60, 56, -55], axis: [1, 0, 0], off: -90 }, { id: 'knee4', by: 'SV8', parts: ['B9'], k: 'spin', at: [60, 48, -35], axis: [1, 0, 0], off: -90 }],
    tips: ['Восемь MG90S на упоре берут до 5,6 А, при ходьбе 1–2 А: питать от XL4015, не от платы.'],
    body: { parts: [{ id: 'B1', name: 'Корпус', type: 'board', at: [-45, 60, -70], size: [90, 34, 140], mat: 'petg' }, { id: 'B2', name: 'Бедро 1', type: 'board', at: [-67, 42, 45], size: [14, 22, 40], mat: 'petg' }, { id: 'B3', name: 'Голень 1', type: 'board', at: [-64, 0, 69], size: [8, 52, 12], mat: 'petg' }, { id: 'B4', name: 'Бедро 2', type: 'board', at: [53, 42, 45], size: [14, 22, 40], mat: 'petg' }, { id: 'B5', name: 'Голень 2', type: 'board', at: [56, 0, 69], size: [8, 52, 12], mat: 'petg' }, { id: 'B6', name: 'Бедро 3', type: 'board', at: [-67, 42, -65], size: [14, 22, 40], mat: 'petg' }, { id: 'B7', name: 'Голень 3', type: 'board', at: [-64, 0, -41], size: [8, 52, 12], mat: 'petg' }, { id: 'B8', name: 'Бедро 4', type: 'board', at: [53, 42, -65], size: [14, 22, 40], mat: 'petg' }, { id: 'B9', name: 'Голень 4', type: 'board', at: [56, 0, -41], size: [8, 52, 12], mat: 'petg' }] } },
  { id: 'sumo', name: 'Мини-сумо', about: 'Ищет соперника и выталкивает с ринга, чувствует белый край', cat: 'robot', tags: ['робот', 'соревнования'], level: 2, place: 'floor', rig: 'rover',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'U2', t: 'tb6612' }, { id: 'M1', t: 'tt' }, { id: 'M2', t: 'tt' }, { id: 'BAT1', t: 'li18650x2' }, { id: 'US1', t: 'hcsr04' }, { id: 'LN1', t: 'line' }, { id: 'LN2', t: 'line' }, { id: 'S1', t: 'btn' }],
    logic: { vars: { on: 0 }, rules: [
      { on: 'S1.press', do: ['wait(2000)', 'wait(2000)', 'wait(1000)', 'on = !on'] },
      { every: 15, do: [{ if: '!on', do: ['M1.speed = 0', 'M2.speed = 0'], else: [{ if: '!LN1.down || !LN2.down', do: ['M1.speed = -1', 'M2.speed = -1', 'wait(250)', 'M1.speed = 1', 'M2.speed = -1', 'wait(220)'], else: [{ if: 'US1.cm > 1 && US1.cm < 45', do: ['M1.speed = 1', 'M2.speed = 1'], else: ['M1.speed = 0.6', 'M2.speed = -0.6'] }] }] }] }] },
    does: { k: 'ride', by: 'M1', power: 6 },
    tips: ['Ринг чёрный с белым краем. После кнопки по правилам 5 секунд ожидания.'] },
  { id: 'golova-sledit', name: 'Голова, которая следит', about: 'Поворачивается за рукой или лицом перед ней', cat: 'robot', tags: ['робот', 'слежение'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'US1', t: 'hcsr04', at: [0, 80, 24] }, { id: 'IR1', t: 'obstacle' }, { id: 'IR2', t: 'obstacle' }, { id: 'SV1', t: 'sg90', at: [0, 6, 0] }, { id: 'SV2', t: 'sg90', at: [-36, 70, 0], rot: [0, 0, 90] }, { id: 'PWR1', t: 'usb5v' }],
    logic: { vars: { x: 90, y: 90 }, rules: [
      { every: 30, do: [{ if: 'IR1.down && !IR2.down', do: ['x = limit(x + 2, 10, 170)'] }, { if: 'IR2.down && !IR1.down', do: ['x = limit(x - 2, 10, 170)'] }, 'y = US1.cm > 3 && US1.cm < 30 ? limit(y - 1, 60, 120) : limit(y + 0.3, 60, 90)', 'SV1.angle = x', 'SV2.angle = y'] }] },
    moves: [{ id: 'yaw', by: 'SV1', parts: ['B2', 'B3', 'SV2', 'US1', 'IR1', 'IR2'], k: 'spin', at: [0, 40, 0], axis: [0, 1, 0], off: -90 }, { id: 'tilt', by: 'SV2', parts: ['B3', 'US1', 'IR1', 'IR2'], k: 'spin', at: [0, 82, 0], axis: [1, 0, 0], off: -90 }],
    body: { parts: [{ id: 'B1', name: 'Основание', type: 'round', from: [0, 0, 0], to: [0, 36, 0], d: 90, mat: 'petg' }, { id: 'B2', name: 'Вилка', type: 'board', at: [-24, 40, -14], size: [48, 6, 28], mat: 'petg' }, { id: 'B3', name: 'Голова', type: 'board', at: [-30, 66, -14], size: [60, 40, 34], mat: 'petg' }] } },
  { id: 'tank', name: 'Гусеничный вездеход с камерой', about: 'Картинка с камеры в телефоне, управление по Wi-Fi', cat: 'robot', tags: ['робот', 'камера', 'wi-fi', '2027'], level: 3, place: 'floor',
    parts: [{ id: 'U1', t: 'esp32cam', at: [0, 76, 62], rot: [90, 0, 0] }, { id: 'U2', t: 'drv8833' }, { id: 'M1', t: 'tt', at: [-46, 34, -50], rot: [0, 90, 0] }, { id: 'M2', t: 'tt', at: [46, 34, -50], rot: [0, 90, 0] }, { id: 'BAT1', t: 'li18650x2' }],
    wires: W('U1.IO12>U2.AIN1 U1.IO13>U2.AIN2 U1.IO14>U2.BIN1 U1.IO15>U2.BIN2 U2.OUT1>M1.+ U2.OUT2>M1.- U2.OUT3>M2.+ U2.OUT4>M2.-'),
    logic: { vars: { x: 0, y: 0 }, rules: [
      { every: 30, do: ['M1.speed = limit(y + x, -1, 1)', 'M2.speed = limit(y - x, -1, 1)'] }], panel: [{ k: 'y', n: 'Вперёд и назад', min: -1, max: 1, u: '' }, { k: 'x', n: 'Поворот', min: -1, max: 1, u: '' }], note: 'в симуляции камера картинку не даёт' },
    does: { k: 'ride', by: 'M1', power: 5 },
    tips: ['IO12 при включении должен быть в нуле: вход драйвера это обеспечивает.', 'Камера греется, оставьте щели.'],
    code: [{ n: 'main.ino', lang: 'ino', about: 'ESP32-CAM: картинка и рычаги на странице 192.168.4.1', s: `// Плата: AI Thinker ESP32-CAM, ядро esp32 3.x. Сеть TANK, пароль 12345678, страница http://192.168.4.1
#include <WiFi.h>
#include <WebServer.h>
#include "esp_camera.h"
const int LF = 12, LB = 13, RF = 14, RB = 15;      // входы DRV8833
WebServer web(80);
unsigned long last = 0;
const char PAGE[] PROGMEM = R"(<!doctype html><meta name=viewport content="width=device-width"><title>Вездеход</title>
<style>body{margin:0;background:#111;color:#eee;font:16px sans-serif;text-align:center}img{width:100%;max-width:640px}#p{width:240px;height:240px;border-radius:50%;background:#333;margin:12px auto;touch-action:none}</style>
<img id=c><div id=p></div><script>
const c=document.getElementById('c'),p=document.getElementById('p');let x=0,y=0;
function pic(){const i=new Image();i.onload=()=>{c.src=i.src;setTimeout(pic,30)};i.onerror=()=>setTimeout(pic,300);i.src='/jpg?'+Date.now()}pic();
p.onpointermove=e=>{const r=p.getBoundingClientRect();x=((e.clientX-r.left)/r.width*2-1).toFixed(2);y=(1-(e.clientY-r.top)/r.height*2).toFixed(2)};
p.onpointerup=p.onpointerleave=()=>{x=0;y=0};setInterval(()=>fetch('/go?x='+x+'&y='+y).catch(()=>{}),120)</script>)";
void motor(int p, int q, float v) { int k = constrain(fabs(v), 0, 1) * 255; analogWrite(p, v > 0 ? k : 0); analogWrite(q, v < 0 ? k : 0); }
void drive(float x, float y) { motor(LF, LB, constrain(y + x, -1, 1)); motor(RF, RB, constrain(y - x, -1, 1)); }
bool camera() {
  camera_config_t c = {};
  c.pin_d0 = 5; c.pin_d1 = 18; c.pin_d2 = 19; c.pin_d3 = 21; c.pin_d4 = 36; c.pin_d5 = 39; c.pin_d6 = 34; c.pin_d7 = 35;
  c.pin_xclk = 0; c.pin_pclk = 22; c.pin_vsync = 25; c.pin_href = 23; c.pin_sccb_sda = 26; c.pin_sccb_scl = 27; c.pin_pwdn = 32; c.pin_reset = -1;
  c.ledc_channel = LEDC_CHANNEL_7; c.ledc_timer = LEDC_TIMER_3; c.xclk_freq_hz = 20000000; c.pixel_format = PIXFORMAT_JPEG;
  c.frame_size = FRAMESIZE_QVGA; c.jpeg_quality = 14; c.fb_count = psramFound() ? 2 : 1; c.fb_location = psramFound() ? CAMERA_FB_IN_PSRAM : CAMERA_FB_IN_DRAM; c.grab_mode = CAMERA_GRAB_LATEST;
  return esp_camera_init(&c) == ESP_OK;
}
void setup() {
  for (int p : std::initializer_list<int>{LF, LB, RF, RB}) { pinMode(p, OUTPUT); digitalWrite(p, LOW); }
  Serial.begin(115200);
  if (!camera()) Serial.println("Камера не отвечает: проверьте шлейф");
  WiFi.softAP("TANK", "12345678");
  web.on("/", [] { web.send_P(200, "text/html; charset=utf-8", PAGE); });
  web.on("/go", [] { drive(web.arg("x").toFloat(), web.arg("y").toFloat()); last = millis(); web.send(200, "text/plain", "ok"); });
  web.on("/jpg", [] { camera_fb_t *f = esp_camera_fb_get(); if (!f) { web.send(503, "text/plain", "no"); return; } web.send_P(200, "image/jpeg", (const char *)f->buf, f->len); esp_camera_fb_return(f); });
  web.begin();
}
void loop() { web.handleClient(); if (millis() - last > 500) drive(0, 0); }   // связь пропала: стоим
` }],
    body: { parts: [{ id: 'B1', name: 'Корпус', type: 'board', at: [-60, 30, -90], size: [120, 44, 180], mat: 'petg' }, { id: 'B2', name: 'Гусеница левая', type: 'board', at: [-92, 0, -95], size: [28, 60, 190], mat: 'soft', buy: true }, { id: 'B3', name: 'Гусеница правая', type: 'board', at: [64, 0, -95], size: [28, 60, 190], mat: 'soft', buy: true }, { id: 'B4', name: 'Башня камеры', type: 'board', at: [-22, 74, 40], size: [44, 34, 20], mat: 'petg' }] } },
  { id: 'gazon-robot', name: 'Робот-газонокосилка, малый', about: 'Косит лёгкими бритвами, поднимешь или наклонишь: нож сразу стоит', cat: 'robot', tags: ['газон', 'сад', 'робот'], level: 3, place: 'yard',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'U2', t: 'bts7960' }, { id: 'U3', t: 'bts7960' }, { id: 'M1', t: 'geared12', at: [-96, 52, -110], rot: [0, 90, 0] }, { id: 'M2', t: 'geared12', at: [96, 52, -110], rot: [0, 90, 0] }, { id: 'M3', t: 'm775-12', at: [0, 38, 30], rot: [90, 0, 0] }, { id: 'US1', t: 'jsnsr04t' }, { id: 'IMU1', t: 'mpu6050', use: 'наклонили или подняли: нож стоп' }, { id: 'S1', t: 'btn-metal', use: 'стоп и пуск' }, { id: 'BAT1', t: 'li18650x3' }],
    logic: { vars: { on: 0 }, rules: [
      { on: 'S1.press', do: ['on = !on'] },
      { every: 50, do: [{ if: 'abs(IMU1.roll) > 25 || abs(IMU1.pitch) > 25', do: ['on = 0'] }, 'M3.speed = on ? 0.7 : 0', { if: '!on', do: ['M1.speed = 0', 'M2.speed = 0'], else: [{ if: 'US1.cm > 20 && US1.cm < 45', do: ['M1.speed = -0.7', 'M2.speed = -0.7', 'wait(900)', 'M1.speed = 0.7', 'M2.speed = -0.7', 'wait(random(600, 1600))'], else: ['M1.speed = 0.8', 'M2.speed = 0.8'] }] }] }] },
    moves: [{ id: 'l', by: 'M1', parts: ['B2'], k: 'spin', at: [0, 70, -110], axis: [1, 0, 0] }, { id: 'r', by: 'M2', parts: ['B3'], k: 'spin', at: [0, 70, -110], axis: [1, 0, 0] }, { id: 'cut', by: 'M3', parts: ['B6'], k: 'spin', at: [0, 30, 30], axis: [0, 1, 0] }],
    does: { k: 'saw', by: 'M3', part: 'B6', power: 30, r: .2 },
    tips: ['Край газона не чувствует: нужен забор или бортик. Детей и животных на газоне во время работы быть не должно.', 'Ножи это три лезвия на винтах, которые складываются при ударе о камень.'],
    body: { parts: [{ id: 'B1', name: 'Дека', type: 'board', at: [-140, 60, -190], size: [280, 9, 380], mat: 'ply', r: 30 }, { id: 'B4', name: 'Кожух', type: 'board', at: [-130, 69, -180], size: [260, 90, 360], mat: 'petg' }, { id: 'B2', name: 'Колесо левое', type: 'round', from: [-178, 70, -110], to: [-148, 70, -110], d: 140, mat: 'petg', buy: true }, { id: 'B3', name: 'Колесо правое', type: 'round', from: [148, 70, -110], to: [178, 70, -110], d: 140, mat: 'petg', buy: true }, { id: 'B5', name: 'Ролик', type: 'round', from: [0, 0, 150], to: [0, 58, 150], d: 50, mat: 'petg', buy: true }, { id: 'B6', name: 'Диск ножей', type: 'round', from: [0, 30, 30], to: [0, 34, 30], d: 200, mat: 'alu' }] } }
];
