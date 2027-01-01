import { W } from '../kit.js';
export default [
  { id: 'lampa-nastroenie', name: 'Лампа настроения', about: 'Переливается или горит одним цветом, яркость касанием', cat: 'light', tags: ['свет', 'спальня', 'подарок'], level: 1, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'PX1', t: 'ws-ring24', at: [0, 41, 0] }, { id: 'T1', t: 'touch', use: 'режим' }, { id: 'POT1', t: 'pot', use: 'цвет или скорость' }, { id: 'PWR1', t: 'usb5v' }],
    logic: { vars: { m: 0, p: 0 }, setup: ['PX1.bright = 0.35'], rules: [
      { on: 'T1.press', do: ['m = (m + 1) % 4'] },
      { every: 25, do: ['p = (p + 0.3 + POT1.v * 4) % 360', { for: 'i', from: 0, to: 23, do: [{ if: 'm == 0', do: ['PX1.hue(i, (p + i * 15) % 360)'] }, { if: 'm == 1', do: ['PX1.hue(i, POT1.v * 360)'] }, { if: 'm == 2', do: ['PX1.set(i, 200 + random(0, 55), 70 + random(0, 40), 5)'] }, { if: 'm == 3', do: ['PX1.set(i, 0, 0, 0)'] }] }] }] },
    does: { k: 'light', by: 'PX1', power: 3 },
    tips: ['Плафон из белого PLA в один-два слоя рассеивает свет лучше акрила.'],
    body: { parts: [{ id: 'B1', name: 'Основание', type: 'round', from: [0, 0, 0], to: [0, 40, 0], d: 120, mat: 'ply' }, { id: 'B2', name: 'Плафон матовый', type: 'round', from: [0, 42, 0], to: [0, 190, 0], d: 110, mat: 'acryl' }] } },
  { id: 'svecha', name: 'Свеча, которую задувают', about: 'Мерцает как живая, подули и погасла', cat: 'light', tags: ['свет', 'романтика'], level: 1, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'PX1', t: 'ws-ring16' }, { id: 'MIC1', t: 'sound' }, { id: 'T1', t: 'touch', use: 'зажечь' }, { id: 'PWR1', t: 'usb5v' }],
    logic: { vars: { on: 1, n: 0 }, rules: [
      { every: 40, do: [{ if: 'MIC1.loud > 45', do: ['n = n + 1'], else: ['n = max(n - 1, 0)'] }, { if: 'n > 6', do: ['on = 0'] }, 'PX1.bright = on ? 0.15 + random(0, 20) / 100 : 0', 'PX1.fill(255, 90 + random(0, 30), 10)'] },
      { on: 'T1.press', do: ['on = 1', 'n = 0'] }] },
    does: { k: 'light', by: 'PX1', power: 1 } },
  { id: 'cvetomuzyka', name: 'Цветомузыка', about: 'Лента прыгает под музыку из комнаты', cat: 'light', tags: ['музыка', 'свет', 'вечеринка'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'MIC1', t: 'mic' }, { id: 'PX1', t: 'strip' }, { id: 'POT1', t: 'pot', use: 'чувствительность' }, { id: 'PWR1', t: 'psu5v5a' }],
    logic: { vars: { k: 0, h: 0, pk: 0 }, setup: ['PX1.bright = 0.5'], rules: [
      { every: 20, do: ['pk = max(pk * 0.86, MIC1.level * (0.5 + POT1.v * 2))', 'k = limit(pk / 100 * 30, 0, 30)', 'h = (h + pk / 60) % 360', { for: 'i', from: 0, to: 29, do: [{ if: 'i < k', do: ['PX1.hue(30 + i, (h + i * 4) % 360)', 'PX1.hue(29 - i, (h + i * 4) % 360)'], else: ['PX1.set(30 + i, 0, 0, 0)', 'PX1.set(29 - i, 0, 0, 0)'] }] }] }] },
    does: { k: 'light', by: 'PX1', power: 10 } },
  { id: 'zerkalo-beskonechnost', name: 'Бесконечное зеркало', about: 'Тоннель огней вглубь стены', cat: 'light', tags: ['свет', 'декор', '2027'], level: 2, place: 'wall',
    parts: [{ id: 'U1', t: 'esp32' }, { id: 'PX1', t: 'ws-ring60' }, { id: 'T1', t: 'touch' }, { id: 'PWR1', t: 'psu5v5a' }],
    logic: { vars: { m: 0, p: 0 }, setup: ['PX1.bright = 0.4'], rules: [
      { on: 'T1.press', do: ['m = (m + 1) % 3'] },
      { every: 30, do: ['p = (p + 1) % 360', { for: 'i', from: 0, to: 59, do: [{ if: 'm == 0', do: ['PX1.hue(i, (p + i * 6) % 360)'] }, { if: 'm == 1', do: ['PX1.hue(i, 190 + 30 * sin(p * 3 + i * 12))'] }, { if: 'm == 2', do: [{ if: '(i + int(p / 4)) % 10 < 3', do: ['PX1.set(i, 255, 120, 20)'], else: ['PX1.set(i, 0, 0, 0)'] }] }] }] }], panel: [{ k: 'm', n: 'Режим', min: 0, max: 2, u: '' }] },
    does: { k: 'light', by: 'PX1', power: 8 },
    tips: ['Переднее стекло это акрил с зеркальной плёнкой 70–80 %.'],
    body: { parts: [{ id: 'B1', name: 'Кольцо', type: 'sheet', plane: 'xy', at: 0, t: 30, outline: { c: [0, 110], d: 220 }, holes: [{ c: [0, 110], d: 200 }], mat: 'ply' }, { id: 'B2', name: 'Зеркало', type: 'sheet', plane: 'xy', at: -4, t: 4, outline: { c: [0, 110], d: 216 }, mat: 'glass', buy: true }, { id: 'B3', name: 'Полупрозрачное зеркало', type: 'sheet', plane: 'xy', at: 30, t: 3, outline: { c: [0, 110], d: 216 }, mat: 'acryl', buy: true }] } },
  { id: 'svetofor', name: 'Светофор для детской', about: 'Настоящий порядок сигналов, кнопка пешехода', cat: 'light', tags: ['дети', 'учёба', 'первая сборка'], level: 1, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'D1', t: 'led5', p: { c: 'red', vf: 2 } }, { id: 'D2', t: 'led5', p: { c: 'yellow', vf: 2 } }, { id: 'D3', t: 'led5', p: { c: 'green', vf: 2.1 } }, { id: 'S1', t: 'btn' }, { id: 'BZ1', t: 'buz' }],
    logic: { vars: { t: 0, go: 0 }, rules: [
      { on: 'S1.press', do: [{ if: 't < 10', do: ['t = 10'] }] },
      { every: 1000, do: ['t = (t + 1) % 24', 'D3.on = t < 12 || t < 15 && t % 2', 'D2.on = t == 15 || t == 16 || t == 23', 'D1.on = t > 16', { if: 't > 16 && t < 23', do: ['BZ1.tone(1000, 60)'] }] }] },
    does: { k: 'light', by: 'D1' } },
  { id: 'mp3-pleer', name: 'Сказочник', about: 'Приложили фигурку с меткой: заиграла её сказка', cat: 'music', tags: ['дети', 'музыка', 'rfid', '2027'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'PL1', t: 'dfp' }, { id: 'SP1', t: 'spk' }, { id: 'SD1', t: 'sdcard' }, { id: 'RF1', t: 'rc522' }, { id: 'POT1', t: 'pot', use: 'громкость' }, { id: 'PWR1', t: 'usb5v' }],
    logic: { vars: { a: '', b: '', c: '', n: 0 }, rules: [
      { every: 300, do: ['PL1.vol = round(POT1.v * 25)'] },
      { on: 'RF1.press', do: [{ if: "a == '' || a == RF1.uid", do: ['a = RF1.uid', 'n = 1'], else: [{ if: "b == '' || b == RF1.uid", do: ['b = RF1.uid', 'n = 2'], else: [{ if: "c == '' || c == RF1.uid", do: ['c = RF1.uid', 'n = 3'] }] }] }, 'PL1.play(n)'] }] },
    tips: ['Метки-наклейки 13,56 МГц клейте под фигурки. Сказки 0001.mp3, 0002.mp3, 0003.mp3 в папке mp3.'] },
  { id: 'termenvoks', name: 'Терменвокс', about: 'Играете руками в воздухе: одна высота, другая пауза', cat: 'music', tags: ['музыка', 'инструмент'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'TOF1', t: 'vl53l0x' }, { id: 'US1', t: 'hcsr04' }, { id: 'BZ1', t: 'buz' }, { id: 'PX1', t: 'ws-ring16' }, { id: 'PWR1', t: 'usb5v' }],
    logic: { vars: { n: 0, f: 0 }, setup: ['PX1.bright = 0.2'], rules: [
      { every: 40, do: [{ if: 'TOF1.mm > 30 && TOF1.mm < 500 && (US1.cm > 15 || US1.cm < 2)', do: ['n = int((TOF1.mm - 30) / 47)', 'f = pick(n, 262, 294, 330, 392, 440, 523, 587, 659, 784, 880)', 'BZ1.tone(f, 60)', 'PX1.fill(0, 0, 0)', 'PX1.hue(n, n * 36)'], else: ['BZ1.off()', 'PX1.clear()'] }] }] },
    does: { k: 'sound', by: 'BZ1' },
    tips: ['Ноты пентатоники: фальшиво сыграть невозможно.'] },
  { id: 'pianino', name: 'Пианино на касаниях', about: 'Восемь клавиш из фольги, картона или бананов', cat: 'music', tags: ['музыка', 'дети', 'учёба'], level: 1, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'T1', t: 'touch' }, { id: 'T2', t: 'touch' }, { id: 'T3', t: 'touch' }, { id: 'T4', t: 'touch' }, { id: 'T5', t: 'touch' }, { id: 'T6', t: 'touch' }, { id: 'T7', t: 'touch' }, { id: 'T8', t: 'touch' }, { id: 'BZ1', t: 'buz' }],
    logic: { rules: [
      { every: 15, do: [{ if: 'T1.down', do: ['BZ1.tone(262, 40)'], else: [{ if: 'T2.down', do: ['BZ1.tone(294, 40)'], else: [{ if: 'T3.down', do: ['BZ1.tone(330, 40)'], else: [{ if: 'T4.down', do: ['BZ1.tone(349, 40)'], else: [{ if: 'T5.down', do: ['BZ1.tone(392, 40)'], else: [{ if: 'T6.down', do: ['BZ1.tone(440, 40)'], else: [{ if: 'T7.down', do: ['BZ1.tone(494, 40)'], else: [{ if: 'T8.down', do: ['BZ1.tone(523, 40)'], else: ['BZ1.off()'] }] }] }] }] }] }] }] }] }] },
    does: { k: 'sound', by: 'BZ1' } },
  { id: 'lazer-arfa', name: 'Лазерная арфа', about: 'Три луча вместо струн', cat: 'music', tags: ['музыка', 'лазер', 'сцена'], level: 3, place: 'table',
    parts: [{ id: 'U1', t: 'uno-r3' }, { id: 'LS1', t: 'laser' }, { id: 'LS2', t: 'laser' }, { id: 'LS3', t: 'laser' }, { id: 'LDR1', t: 'ldr' }, { id: 'LDR2', t: 'ldr' }, { id: 'LDR3', t: 'ldr' }, { id: 'BZ1', t: 'buz' }, { id: 'PWR1', t: 'usb5v' }],
    logic: { setup: ['LS1.on = 1', 'LS2.on = 1', 'LS3.on = 1'], rules: [
      { every: 15, do: [{ if: 'LDR1.light < 40', do: ['BZ1.tone(392, 50)'], else: [{ if: 'LDR2.light < 40', do: ['BZ1.tone(494, 50)'], else: [{ if: 'LDR3.light < 40', do: ['BZ1.tone(587, 50)'] }] }] }] }] },
    does: { k: 'sound', by: 'BZ1' },
    tips: ['Лучи ведите снизу вверх в закрытую рамку, чтобы не светили в зал.'] },
  { id: 'simon', name: 'Игра «Повтори»', about: 'Четыре цвета и звука, последовательность растёт', cat: 'game', tags: ['игра', 'память', 'дети'], level: 1, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'D1', t: 'led5', p: { c: 'red', vf: 2 } }, { id: 'D2', t: 'led5', p: { c: 'green', vf: 2.1 } }, { id: 'D3', t: 'led5', p: { c: 'blue', vf: 3.1 } }, { id: 'D4', t: 'led5', p: { c: 'yellow', vf: 2 } }, { id: 'S1', t: 'btn-arcade' }, { id: 'S2', t: 'btn-arcade' }, { id: 'S3', t: 'btn-arcade' }, { id: 'S4', t: 'btn-arcade' }, { id: 'BZ1', t: 'buz' }],
    logic: { vars: { seed: 7, n: 1, i: 0, x: 0, k: 0, show: 1, hit: -1 }, rules: [
      { if: 'show', do: ['wait(700)', 'x = seed', { for: 'j', from: 1, to: 'n', do: ['x = (x * 13 + 7) % 97', 'k = x % 4', 'D1.on = k == 0', 'D2.on = k == 1', 'D3.on = k == 2', 'D4.on = k == 3', 'BZ1.tone(pick(k, 330, 392, 494, 659), 300)', 'wait(350)', 'D1.on = 0', 'D2.on = 0', 'D3.on = 0', 'D4.on = 0', 'wait(150)'] }, 'show = 0', 'i = 0', 'x = seed', 'hit = -1'] },
      { on: 'S1.press', do: ['hit = 0'] },
      { on: 'S2.press', do: ['hit = 1'] },
      { on: 'S3.press', do: ['hit = 2'] },
      { on: 'S4.press', do: ['hit = 3'] },
      { if: 'hit >= 0 && !show', do: ['x = (x * 13 + 7) % 97', 'BZ1.tone(pick(hit, 330, 392, 494, 659), 150)', { if: 'hit == x % 4', do: ['i = i + 1', { if: 'i == n', do: ['n = n + 1', 'show = 1'] }], else: ['BZ1.tone(120, 900)', 'wait(1000)', 'n = 1', 'seed = 1 + now() % 90', 'show = 1'] }, 'hit = -1'] }] } },
  { id: 'reakciya', name: 'Кто быстрее', about: 'Загорелось: жми первым. Время реакции в тысячных', cat: 'game', tags: ['игра', 'вечеринка'], level: 1, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'S1', t: 'btn-arcade' }, { id: 'S2', t: 'btn-arcade' }, { id: 'PX1', t: 'ws-ring16' }, { id: 'DIG1', t: 'tm1637' }, { id: 'BZ1', t: 'buz' }, { id: 'PWR1', t: 'usb5v' }],
    logic: { vars: { st: 0, t0: 0, a: 0, b: 0 }, setup: ['PX1.bright = 0.3'], rules: [
      { if: 'st == 0', do: ['PX1.fill(40, 0, 0)', 'wait(1500)', 'wait(random(200, 2000))', 't0 = now()', 'PX1.fill(0, 255, 60)', 'BZ1.tone(1000, 80)', 'st = 1'] },
      { on: 'st == 1 && (S1.down || S2.down)', do: ['DIG1.num(now() - t0)', { if: 'S1.down', do: ['a = a + 1', 'PX1.fill(0, 80, 255)'], else: ['b = b + 1', 'PX1.fill(255, 120, 0)'] }, 'wait(2000)', 'DIG1.time(a, b)', 'wait(1500)', 'st = 0'] }] } },
  { id: 'zmeika', name: 'Змейка на огоньках', about: 'Классическая змейка на панели 8×8 и джойстике', cat: 'game', tags: ['игра', 'ретро'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'PX1', t: 'ws-matrix64' }, { id: 'JS1', t: 'joy' }, { id: 'BZ1', t: 'buz' }, { id: 'PWR1', t: 'psu5v5a' }],
    wires: W('U1.D6>PX1.DIN JS1.VRX>U1.A0 JS1.VRY>U1.A1 BZ1.S>U1.D9'),
    logic: { vars: { x: 3, y: 3, dx: 1, dy: 0, fx: 6, fy: 5, n: 2 }, setup: ['PX1.bright = 0.15'], rules: [
      { every: 50, do: [{ if: 'abs(JS1.x) > 0.5', do: ['dx = JS1.x > 0 ? 1 : -1', 'dy = 0'] }, { if: 'abs(JS1.y) > 0.5', do: ['dy = JS1.y > 0 ? -1 : 1', 'dx = 0'] }] },
      { every: 280, do: ['x = (x + dx + 8) % 8', 'y = (y + dy + 8) % 8', { if: 'x == fx && y == fy', do: ['n = n + 1', 'fx = random(0, 7)', 'fy = random(0, 7)', 'BZ1.tone(900, 60)'] }, 'PX1.clear()', 'PX1.set(fy * 8 + fx, 255, 0, 0)', 'PX1.set(y * 8 + x, 0, 255, 60)'] }], note: 'в симуляции хвост не рисуется, в коде для платы змейка полная' },
    code: [{ n: 'main.ino', lang: 'ino', about: 'Arduino Nano: панель на D6, джойстик на A0 и A1, зуммер на D9', s: `#include <Adafruit_NeoPixel.h>
Adafruit_NeoPixel px(64, 6, NEO_GRB + NEO_KHZ800);
uint8_t body[64]; int len, dir, food; unsigned long next;         // клетка = y * 8 + x
bool hit(int c, int n) { for (int i = 0; i < n; i++) if (body[i] == c) return true; return false; }
void feed() { if (len >= 64) return; do food = random(64); while (hit(food, len)); }
void start() { len = 3; dir = 0; body[0] = 27; body[1] = 26; body[2] = 25; feed(); }
void setup() { randomSeed(analogRead(A3)); px.begin(); px.setBrightness(40); start(); }
void loop() {
  static int want = 0;
  int x = analogRead(A0) - 512, y = analogRead(A1) - 512;
  if (abs(x) > 250 && dir % 2 == 1) want = x > 0 ? 0 : 2;         // 0 вправо, 1 вниз, 2 влево, 3 вверх
  if (abs(y) > 250 && dir % 2 == 0) want = y > 0 ? 1 : 3;
  if (millis() < next) return;
  next = millis() + max(110, 320 - len * 8);
  dir = want;
  int cx = body[0] % 8, cy = body[0] / 8;
  cx = (cx + (dir == 0) - (dir == 2) + 8) % 8; cy = (cy + (dir == 1) - (dir == 3) + 8) % 8;
  int c = cy * 8 + cx;
  if (hit(c, len - 1)) { for (int i = 0; i < 3; i++) { px.fill(px.Color(255, 0, 0)); px.show(); tone(9, 200, 100); delay(200); px.clear(); px.show(); delay(150); } want = 0; start(); return; }
  bool eat = c == food;
  if (eat && len < 64) len++;
  for (int i = len - 1; i > 0; i--) body[i] = body[i - 1];
  body[0] = c;
  if (eat) { tone(9, 900, 60); feed(); }
  px.clear(); px.setPixelColor(food, px.Color(255, 0, 0));
  for (int i = 0; i < len; i++) px.setPixelColor(body[i], i ? px.Color(0, 90, 20) : px.Color(0, 255, 60));
  px.show();
}
` }],
    libs: ['Adafruit NeoPixel'],
    tips: ['У панелей с «змейкой» в разводке нечётные ряды идут задом наперёд: если картинка ломаная, берите панель с прямым порядком.'] },
  { id: 'bespoleznaya', name: 'Бесполезная коробка', about: 'Включили тумблер: вылезла рука и выключила', cat: 'game', tags: ['шутка', 'подарок', 'робот'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'S1', t: 'btn', use: 'тумблер, замкнут: включено', at: [40, 86, 0] }, { id: 'SV1', t: 'sg90', use: 'крышка', at: [-60, 40, -30] }, { id: 'SV2', t: 'sg90', use: 'рука', at: [-50, 20, 0], rot: [90, 0, 0] }, { id: 'BZ1', t: 'buz' }, { id: 'PWR1', t: 'usb5v' }],
    logic: { vars: { n: 0 }, setup: ['SV1.angle = 10', 'SV2.angle = 5'], rules: [
      { on: 'S1.press', do: ['n = n + 1', 'wait(random(100, 1500))', 'SV1.angle = 70', { if: 'n % 4 == 3', do: ['wait(900)', 'SV1.angle = 10', 'wait(600)', 'SV1.angle = 70'] }, 'wait(300)', 'SV2.angle = 130', 'wait(450)', 'SV2.angle = 5', 'wait(400)', 'SV1.angle = 10', { if: 'n % 5 == 0', do: ['BZ1.tone(300, 200)', 'wait(250)', 'BZ1.tone(220, 400)'] }] }] },
    moves: [{ id: 'lid', by: 'SV1', parts: ['B6'], k: 'spin', at: [-75, 80, 0], axis: [0, 0, 1], off: -10 }, { id: 'arm', by: 'SV2', parts: ['B8'], k: 'spin', at: [-50, 46, 0], axis: [0, 0, 1], off: -5 }],
    body: { parts: [{ id: 'B1', name: 'Дно', type: 'board', at: [-75, 0, -50], size: [150, 6, 100], mat: 'ply' }, { id: 'B2', name: 'Перед', type: 'board', at: [-75, 6, 44], size: [150, 74, 6], mat: 'ply' }, { id: 'B3', name: 'Зад', type: 'board', at: [-75, 6, -50], size: [150, 74, 6], mat: 'ply' }, { id: 'B4', name: 'Бок левый', type: 'board', at: [-75, 6, -44], size: [6, 74, 88], mat: 'ply' }, { id: 'B5', name: 'Бок правый', type: 'board', at: [69, 6, -44], size: [6, 74, 88], mat: 'ply' }, { id: 'B6', name: 'Крышка половина', type: 'board', at: [-75, 80, -50], size: [75, 6, 100], mat: 'ply' }, { id: 'B7', name: 'Панель с тумблером', type: 'board', at: [0, 80, -50], size: [75, 6, 100], mat: 'ply' }, { id: 'B8', name: 'Рука', type: 'board', at: [-50, 40, -6], size: [60, 12, 12], mat: 'petg' }] } },
  { id: 'turel', name: 'Турель на резинках', about: 'Наводится джойстиком и стреляет резинками', cat: 'game', tags: ['игра', 'стрельба', 'офис'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'JS1', t: 'joy' }, { id: 'SV1', t: 'mg90s', at: [0, 10, 0] }, { id: 'SV2', t: 'mg90s', at: [-34, 84, 0], rot: [0, 90, 0] }, { id: 'SV3', t: 'sg90-360', use: 'спускает по одной', at: [20, 108, -50], rot: [0, 90, 0] }, { id: 'LS1', t: 'laser', at: [0, 112, 100] }, { id: 'PWR1', t: 'usb5v' }],
    logic: { vars: { x: 90, y: 90 }, setup: ['SV3.angle = 90'], rules: [
      { every: 20, do: [{ if: 'abs(JS1.x) > 0.15', do: ['x = limit(x - JS1.x * 1.5, 10, 170)'] }, { if: 'abs(JS1.y) > 0.15', do: ['y = limit(y + JS1.y, 70, 130)'] }, 'SV1.angle = x', 'SV2.angle = y', 'LS1.on = 1'] },
      { on: 'JS1.press', do: ['SV3.angle = 130', 'wait(180)', 'SV3.angle = 90'] }] },
    moves: [{ id: 'yaw', by: 'SV1', parts: ['B2', 'B3', 'B4', 'SV2', 'SV3', 'LS1'], k: 'spin', at: [0, 42, 0], axis: [0, 1, 0], off: -90 }, { id: 'tilt', by: 'SV2', parts: ['B3', 'B4', 'SV3', 'LS1'], k: 'spin', at: [0, 96, 0], axis: [-1, 0, 0], off: -90 }, { id: 'sear', by: 'SV3', parts: ['B4'], k: 'spin', at: [0, 120, -50], axis: [1, 0, 0] }],
    does: { k: 'shoot', by: 'SV3', part: 'B3', r: 4 },
    tips: ['В людей и животных не целиться, лазер не в глаза.'],
    body: { parts: [{ id: 'B1', name: 'Основание', type: 'round', from: [0, 0, 0], to: [0, 40, 0], d: 110, mat: 'ply' }, { id: 'B2', name: 'Вилка', type: 'board', at: [-24, 42, -16], size: [48, 50, 32], mat: 'petg' }, { id: 'B3', name: 'Ствол', type: 'board', at: [-8, 96, -60], size: [16, 16, 200], mat: 'ply' }, { id: 'B4', name: 'Звёздочка спуска', type: 'round', from: [-8, 120, -50], to: [8, 120, -50], d: 26, mat: 'petg' }] } },
  { id: 'mech', name: 'Световой меч', about: 'Загорается от рукояти, гудит и вспыхивает при ударе', cat: 'game', tags: ['игра', 'косплей', 'свет'], level: 2, place: 'hand',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'PX1', t: 'strip', p: { n: 54 }, at: [0, 760, 0], rot: [0, 0, 90] }, { id: 'IMU1', t: 'mpu6050' }, { id: 'BZ1', t: 'buz' }, { id: 'S1', t: 'btn-metal' }, { id: 'BAT1', t: 'li18650', at: [0, 60, 0], rot: [0, 0, 90] }],
    logic: { vars: { on: 0, k: 0, h: 120, f: 0 }, setup: ['PX1.bright = 0.25'], rules: [
      { on: 'S1.press', do: ['on = !on', 'BZ1.tone(on ? 200 : 90, 300)'] },
      { on: 'S1.held > 1200', do: ['h = (h + 60) % 360'] },
      { every: 20, do: ['k = limit(k + (on ? 3 : -3), 0, 54)', 'f = abs(IMU1.ax) + abs(IMU1.ay) + abs(IMU1.az)', { for: 'i', from: 0, to: 53, do: [{ if: 'i < k', do: [{ if: 'f > 4', do: ['PX1.set(i, 255, 255, 255)'], else: ['PX1.hue(i, h)'] }], else: ['PX1.set(i, 0, 0, 0)'] }] }, { if: 'k > 0', do: ['BZ1.tone(f > 4 ? 900 : 80 + (abs(IMU1.gx) + abs(IMU1.gy)) * 0.5, 25)'] }] }] },
    does: { k: 'swing', by: 'PX1', part: 'B2', power: 8, r: .9, hold: 1 },
    tips: ['54 светодиода белым берут до 3,2 А, а MT3608 даёт около 1 А: яркость в программе ограничена 25 % не случайно.'],
    body: { parts: [{ id: 'B1', name: 'Рукоять', type: 'round', from: [0, 0, 0], to: [0, 260, 0], d: 38, mat: 'alu' }, { id: 'B2', name: 'Клинок, трубка из поликарбоната', type: 'round', from: [0, 260, 0], to: [0, 1180, 0], d: 25, mat: 'acryl', buy: true }] } },
  { id: 'buzzer-viktorina', name: 'Кнопки для викторины', about: 'Кто первый нажал, тот и отвечает: четыре команды', cat: 'game', tags: ['игра', 'викторина', 'вечеринка'], level: 1, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'S1', t: 'btn-arcade' }, { id: 'S2', t: 'btn-arcade' }, { id: 'S3', t: 'btn-arcade' }, { id: 'S4', t: 'btn-arcade' }, { id: 'S5', t: 'btn', use: 'ведущий: следующий вопрос' }, { id: 'PX1', t: 'ws-ring16' }, { id: 'BZ1', t: 'buz' }, { id: 'PWR1', t: 'usb5v' }],
    logic: { vars: { w: 0 }, setup: ['PX1.bright = 0.4'], rules: [
      { if: 'w == 0', do: ['w = S1.down ? 1 : S2.down ? 2 : S3.down ? 3 : S4.down ? 4 : 0', { if: 'w > 0', do: ['PX1.fill(w == 1 || w == 4 ? 255 : 0, w == 2 || w == 4 ? 200 : 0, w == 3 ? 255 : 0)', 'BZ1.tone(400 + w * 150, 500)'] }] },
      { on: 'S5.press', do: ['w = 0', 'PX1.clear()'] }] } }
];
