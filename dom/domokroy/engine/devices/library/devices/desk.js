import { W } from '../kit.js';
export default [
  { id: 'kalkulyator', name: 'Калькулятор', about: 'Складывает, вычитает, умножает и делит, как настоящий', cat: 'desk', tags: ['калькулятор', 'учёба'], level: 1, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'KEY1', t: 'keypad', use: 'A плюс, B минус, C умножить, D разделить, # равно, * сброс' }, { id: 'LCD1', t: 'lcd1602' }],
    logic: { vars: { s: '', x: 0, op: '', r: 0 }, rules: [
      { on: 'KEY1.press', do: [{ if: "KEY1.key == '*'", do: ["s = ''", 'x = 0', "op = ''", 'LCD1.clear()'], else: [{ if: "KEY1.key == '#'", do: ["r = op == '+' ? x + num(s) : op == '-' ? x - num(s) : op == 'x' ? x * num(s) : op == '/' && num(s) != 0 ? x / num(s) : num(s)", "LCD1.text(1, '= {r:3}')", 'x = r', "s = ''", "op = ''"], else: [{ if: "KEY1.key == 'A' || KEY1.key == 'B' || KEY1.key == 'C' || KEY1.key == 'D'", do: [{ if: 'len(s) > 0', do: ['x = num(s)'] }, "op = KEY1.key == 'A' ? '+' : KEY1.key == 'B' ? '-' : KEY1.key == 'C' ? 'x' : '/'", "s = ''"], else: [{ if: 'len(s) < 9', do: ['s = s + KEY1.key'] }] }, "LCD1.text(0, op == '' ? s : '{x:2} {op} {s}')"] }] }] }] },
    tips: ['Число после знака равно можно сразу продолжить: оно становится первым.'] },
  { id: 'konverter', name: 'Переводчик единиц', about: 'Дюймы, фунты, галлоны, градусы Фаренгейта: крутите ручку и читайте', cat: 'desk', tags: ['калькулятор', 'мастерская'], level: 1, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'ENC1', t: 'enc' }, { id: 'OLED1', t: 'oled' }],
    logic: { vars: { m: 0 }, rules: [
      { on: 'ENC1.press', do: ['m = (m + 1) % 4', 'ENC1.pos = 0', 'OLED1.clear()'] },
      { every: 120, do: ["OLED1.text(2, pick(m, 'Дюймы в мм', 'Фунты в кг', 'Галлоны в л', 'F v C'))", "OLED1.text(2, '{ENC1.pos}')", "OLED1.big('{m == 0 ? ENC1.pos * 25.4 : m == 1 ? ENC1.pos * 0.4536 : m == 2 ? ENC1.pos * 3.785 : (ENC1.pos - 32) / 1.8:1}')"] }] } },
  { id: 'schetchik-klik', name: 'Счётчик-кликер', about: 'Считает людей, повторы, петли; держите кнопку, чтобы обнулить', cat: 'desk', tags: ['счётчик'], level: 1, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'S1', t: 'btn-arcade' }, { id: 'DIG1', t: 'tm1637' }, { id: 'BZ1', t: 'buz' }],
    logic: { vars: { n: 0 }, rules: [
      { on: 'S1.press', do: ['n = n + 1', 'BZ1.tone(1200, 20)'] },
      { on: 'S1.held > 1500', do: ['n = 0', 'BZ1.tone(300, 200)'] },
      { every: 100, do: ['DIG1.num(n)'] }] } },
  { id: 'makropad', name: 'Макропад на 3 клавиши', about: 'USB-клавиатура с вашими сочетаниями: копировать, вставить, скриншот', cat: 'desk', tags: ['клавиатура', 'работа', '2027'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'pico-w' }, { id: 'S1', t: 'btn' }, { id: 'S2', t: 'btn' }, { id: 'S3', t: 'btn' }, { id: 'D1', t: 'led5', p: { c: 'green', vf: 2.1 } }, { id: 'R1', t: 'res', p: { r: 330 } }],
    wires: W('U1.GP2>S1.1 U1.GP3>S2.1 U1.GP4>S3.1 U1.GP15>R1.1 R1.2>D1.A'),
    logic: { rules: [
      { do: ['D1.on = S1.down || S2.down || S3.down'] }], note: 'в симуляции видно только нажатия, клавиатуру компьютера изображает настоящая плата' },
    code: [{ n: 'main.ino', lang: 'ino', about: 'Raspberry Pi Pico, плата подключается как обычная клавиатура', s: `// Плата: Raspberry Pi Pico (ядро Earle Philhower), библиотека Keyboard входит в ядро
#include <Keyboard.h>
const int PIN[3] = {2, 3, 4};          // кнопки между GP2, GP3, GP4 и GND
const int LED = 15;                    // светодиод через 330 Ом
bool was[3];
unsigned long at[3];
void combo(uint8_t mod, char key) { Keyboard.press(mod); Keyboard.press(key); delay(30); Keyboard.releaseAll(); }
void act(int i) {
  if (i == 0) combo(KEY_LEFT_CTRL, 'c');                                    // на Mac: KEY_LEFT_GUI
  if (i == 1) combo(KEY_LEFT_CTRL, 'v');
  if (i == 2) { Keyboard.press(KEY_LEFT_GUI); combo(KEY_LEFT_SHIFT, 's'); }  // скриншот области в Windows
}
void setup() { for (int p : PIN) pinMode(p, INPUT_PULLUP); pinMode(LED, OUTPUT); Keyboard.begin(); }
void loop() {
  for (int i = 0; i < 3; i++) {
    bool d = digitalRead(PIN[i]) == LOW;
    if (d != was[i] && millis() - at[i] > 20) { was[i] = d; at[i] = millis(); if (d) act(i); }
  }
  digitalWrite(LED, was[0] || was[1] || was[2]);
}
` }],
    tips: ['Вместо обычных кнопок подойдут механические переключатели MX и колпачки от клавиатуры.'] },
  { id: 'robot-glazki', name: 'Настольный робот с глазами', about: 'Смотрит по сторонам, моргает, радуется касанию и засыпает в темноте', cat: 'desk', tags: ['робот', 'компаньон', 'глаза', '2027'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'esp32' }, { id: 'OLED1', t: 'oled-sh1106' }, { id: 'T1', t: 'touch' }, { id: 'LDR1', t: 'ldr' }, { id: 'SV1', t: 'sg90', at: [0, 8, 0] }, { id: 'BZ1', t: 'buz' }, { id: 'PWR1', t: 'usb5v' }],
    logic: { vars: { mood: 0, t: 0 }, setup: ["OLED1.big('O   O')", 'SV1.angle = 90'], rules: [
      { on: 'T1.press', do: ['mood = 1', 't = now()', "OLED1.big('^   ^')", 'BZ1.tone(880, 80)', 'wait(100)', 'BZ1.tone(1320, 120)'] },
      { on: 'mood && now() - t > 3000', do: ['mood = 0', "OLED1.big('O   O')"] },
      { every: 4000, do: [{ if: 'LDR1.light < 8', do: ["OLED1.big('u   u')", 'SV1.angle = 90'], else: [{ if: '!mood', do: ["OLED1.big('_   _')", 'wait(150)', "OLED1.big('O   O')", 'SV1.angle = random(50, 130)'] }] }] }] },
    moves: [{ id: 'head', by: 'SV1', parts: ['B2', 'B3', 'B4', 'OLED1', 'T1'], k: 'spin', at: [0, 42, 0], axis: [0, 1, 0] }],
    tips: ['Касание ставьте под макушку: пластик до 2 мм ему не мешает.'],
    body: { parts: [{ id: 'B1', name: 'Основание', type: 'round', from: [0, 0, 0], to: [0, 40, 0], d: 80, mat: 'petg' }, { id: 'B2', name: 'Голова', type: 'board', at: [-34, 42, -26], size: [68, 56, 52], mat: 'petg' }, { id: 'B3', name: 'Ушко левое', type: 'round', from: [-24, 98, 0], to: [-24, 112, 0], d: 12, mat: 'petg' }, { id: 'B4', name: 'Ушко правое', type: 'round', from: [24, 98, 0], to: [24, 112, 0], d: 12, mat: 'petg' }] } },
  { id: 'shar-otvetov', name: 'Шар ответов', about: 'Потрясите и задайте вопрос', cat: 'desk', tags: ['игра', 'гадание'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'esp32-c3' }, { id: 'IMU1', t: 'mpu6050' }, { id: 'TFT1', t: 'tft-round' }, { id: 'V1', t: 'vibro-mod' }, { id: 'BAT1', t: 'lipo1000' }],
    logic: { vars: { f: 0 }, setup: ["TFT1.big('?')"], rules: [
      { every: 50, do: ['f = sqrt(IMU1.ax * IMU1.ax + IMU1.ay * IMU1.ay + IMU1.az * IMU1.az)'] },
      { on: 'f > 2', do: ['TFT1.clear()', 'V1.on = 1', 'wait(600)', 'V1.on = 0', "TFT1.big(pick(random(0, 8), 'ДА', 'НЕТ', 'ПОЗЖЕ', 'СМЕЛО', 'НЕ СЕЙЧАС', 'ТОЧНО', 'СПРОСИ ЕЩЁ', 'ВЕРЮ'))"] }] } },
  { id: 'kosti', name: 'Электронные кости', about: 'Потрясли и выпало число от 1 до 6', cat: 'desk', tags: ['игра', 'настолка'], level: 1, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'VB1', t: 'vibro-sw' }, { id: 'MX1', t: 'matrix1' }, { id: 'BZ1', t: 'buz' }],
    logic: { vars: { n: 1 }, setup: ['MX1.bright = 0.2'], rules: [
      { on: 'VB1.press', do: [{ for: 'i', from: 0, to: 8, do: ['n = random(1, 6)', "MX1.text('{n}')", 'BZ1.tone(300 + i * 60, 30)', 'wait(60 + i * 20)'] }] }] } },
  { id: 'ventilyator-stol', name: 'Умный настольный вентилятор', about: 'Чем жарче, тем быстрее; ручкой задаёте, с какой температуры дуть', cat: 'desk', tags: ['вентилятор', 'лето'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'DHT1', t: 'dht22' }, { id: 'POT1', t: 'pot' }, { id: 'FAN1', t: 'fan120' }, { id: 'OLED1', t: 'oled' }, { id: 'PWR1', t: 'psu12v2a' }],
    logic: { vars: { t0: 25, k: 0 }, rules: [
      { every: 2000, do: ['t0 = round(map(POT1.v, 0, 1, 18, 32))', 'k = DHT1.t < t0 ? 0 : limit(0.35 + (DHT1.t - t0) * 0.13, 0.35, 1)', 'FAN1.level = k', "OLED1.text(0, 'Сейчас {DHT1.t:1} C')", "OLED1.text(1, 'Дуть с {t0} C')", 'OLED1.bar(5, k)'] }] },
    does: { k: 'cool', by: 'FAN1', power: 3, r: 1.5 },
    tips: ['Ниже 30 % вентилятор 120 мм может не стронуться, поэтому минимум 35 %.'] },
  { id: 'co2-monitor', name: 'Монитор CO₂ на столе', about: 'Показывает, когда пора проветрить: зелёный, жёлтый, красный', cat: 'desk', tags: ['воздух', 'здоровье', 'CO2', '2027'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'esp32' }, { id: 'CO1', t: 'scd41' }, { id: 'TFT1', t: 'tft' }, { id: 'PX1', t: 'ws-ring16' }, { id: 'PWR1', t: 'usb5v' }],
    logic: { setup: ['PX1.bright = 0.1'], rules: [
      { every: 5000, do: ["TFT1.big('{CO1.co2:0}')", "TFT1.text(5, 'ppm CO2   {CO1.t:1} C   {CO1.h:0} %')", { if: 'CO1.co2 > 1400', do: ['PX1.fill(255, 0, 0)'], else: [{ if: 'CO1.co2 > 900', do: ['PX1.fill(255, 120, 0)'], else: ['PX1.fill(0, 160, 40)'] }] }] }] },
    tips: ['До 900 ppm воздух свежий, от 1400 ppm тяжело думать: откройте окно.'] },
  { id: 'podsvetka-monitor', name: 'Подсветка за монитором', about: 'Тёплый фон за экраном, яркость и цвет ручкой', cat: 'desk', tags: ['свет', 'стол'], level: 1, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'ENC1', t: 'enc' }, { id: 'PX1', t: 'strip' }, { id: 'PWR1', t: 'psu5v5a' }],
    logic: { vars: { m: 0 }, setup: ['ENC1.pos = 10'], rules: [
      { on: 'ENC1.press', do: ['m = (m + 1) % 3'] },
      { every: 40, do: ['ENC1.pos = limit(ENC1.pos, 0, 30)', 'PX1.bright = ENC1.pos / 30 * 0.7', { if: 'm == 0', do: ['PX1.fill(255, 150, 60)'], else: [{ if: 'm == 1', do: ['PX1.fill(200, 220, 255)'], else: [{ for: 'i', from: 0, to: 59, do: ['PX1.hue(i, (i * 6 + now() / 30) % 360)'] }] }] }] }] },
    tips: ['Питание ленты подавайте с двух концов, иначе дальний край желтеет.'] },
  { id: 'vesy-kofe', name: 'Весы для кофе с таймером', about: 'Граммы и секунды пролива на одном экране', cat: 'desk', tags: ['кофе', 'кухня', 'весы'], level: 2, place: 'table', rig: 'scale',
    parts: [{ id: 'U1', t: 'esp32' }, { id: 'W1', t: 'hx711' }, { id: 'OLED1', t: 'oled-sh1106' }, { id: 'T1', t: 'touch', use: 'обнулить' }, { id: 'T2', t: 'touch', use: 'пуск и стоп таймера' }, { id: 'BAT1', t: 'lipo1000' }],
    logic: { vars: { t0: 0, sec: 0, run: 0 }, rules: [
      { on: 'T1.press', do: ['W1.tare()', 'sec = 0', 'run = 0'] },
      { on: 'T2.press', do: ['run = !run', 't0 = now() - sec * 1000'] },
      { every: 200, do: [{ if: 'run', do: ['sec = (now() - t0) / 1000'] }, "OLED1.big('{W1.g:1} g')", "OLED1.text(3, '{sec:0} s   {sec > 0 ? W1.g / sec : 0:1} g/s')"] }] },
    tips: ['Балка крепится к дну с одного края, а площадка к другому, между ними зазор 2–3 мм.', 'Калибровка: положите ровно 200 г и подберите множитель в коде.'] },
  { id: 'status-dver', name: 'Табло «Занято»', about: 'Горит красным, пока вы на созвоне; одним нажатием', cat: 'desk', tags: ['работа', 'дверь'], level: 1, place: 'wall',
    parts: [{ id: 'U1', t: 'esp32' }, { id: 'S1', t: 'btn-arcade' }, { id: 'PX1', t: 'ws-strip30' }, { id: 'PWR1', t: 'usb5v' }],
    logic: { vars: { busy: 0 }, setup: ['PX1.bright = 0.25'], rules: [
      { on: 'S1.press', do: ['busy = !busy'] },
      { every: 200, do: [{ if: 'busy', do: ['PX1.fill(255, 0, 0)'], else: ['PX1.fill(0, 90, 20)'] }] }], panel: [{ k: 'busy', n: 'Занят', t: 'switch' }] } }
];
