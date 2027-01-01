import { W } from '../kit.js';
export default [
  { id: 'van-de-graaf', name: 'Генератор Ван де Граафа', about: 'Лента заряжает купол: волосы дыбом и искры до пары сантиметров', cat: 'lab', tags: ['электростатика', 'физика', 'молния'], level: 3, place: 'table',
    parts: [{ id: 'M1', t: 'm130', use: 'крутит нижний ролик', at: [30, 50, 0], rot: [0, 90, 0] }, { id: 'BAT1', t: 'aa4', at: [0, 4, 0] }],
    logic: null,
    moves: [{ id: 'roll', by: 'M1', parts: ['B4'], k: 'spin', at: [0, 60, 0], axis: [1, 0, 0] }],
    tips: ['Потенциал шара ограничен его размером: радиус 6 см и 3 МВ/м дают до 180 кВ в сухом воздухе, на деле 40–80 кВ.', 'Запас энергии меньше 0,1 Дж, искра щиплет, но людям с кардиостимулятором прибор опасен. Держите подальше от телефонов и плат.', 'Во влажном воздухе не работает: просушите ленту феном.', 'Щётки стоят в 1–2 мм от ленты и её не касаются.'],
    body: { parts: [{ id: 'B1', name: 'Основание', type: 'round', from: [0, 0, 0], to: [0, 40, 0], d: 120, mat: 'petg' }, { id: 'B2', name: 'Труба ПВХ', type: 'round', from: [0, 40, 0], to: [0, 300, 0], d: 40, mat: 'acryl', buy: true }, { id: 'B3', name: 'Купол, два полушария', type: 'round', from: [0, 270, 0], to: [0, 390, 0], d: 120, mat: 'inox', buy: true }, { id: 'B4', name: 'Ролик нижний, фторопласт', type: 'round', from: [-14, 60, 0], to: [14, 60, 0], d: 14, mat: 'petg', make: { k: 'lathe', mat: 'фторопласт', tol: .1, note: 'бочка: середина на 0,5 мм толще, чтобы лента не сползала' } }, { id: 'B5', name: 'Ролик верхний, нейлон', type: 'round', from: [-14, 320, 0], to: [14, 320, 0], d: 14, mat: 'petg', make: { k: 'lathe', mat: 'нейлон', tol: .1 } }, { id: 'B6', name: 'Резиновая лента', type: 'board', at: [-10, 60, 6], size: [20, 260, 1], mat: 'soft', buy: true }, { id: 'B7', name: 'Щётка верхняя, медь', type: 'board', at: [-10, 318, 9], size: [20, 4, 2], mat: 'steel' }, { id: 'B8', name: 'Щётка нижняя, медь', type: 'board', at: [-10, 58, 9], size: [20, 4, 2], mat: 'steel' }] } },
  { id: 'elektroskop', name: 'Электронный электроскоп', about: 'Чувствует заряженную расчёску за полметра', cat: 'lab', tags: ['электростатика', 'физика', 'учёба'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'PX1', t: 'ws-ring16' }, { id: 'BZ1', t: 'buz' }, { id: 'R1', t: 'res', p: { r: 1000000 } }, { id: 'J1', t: 'antenna' }],
    wires: W('J1.X>U1.A0 R1.1>U1.A0 R1.2>U1.GND U1.D6>PX1.DIN BZ1.S>U1.D9'),
    logic: { vars: { k: 0 }, rules: [
      { every: 30, do: ['k = k * 0.9', 'PX1.clear()', { for: 'i', from: 0, to: 15, do: [{ if: 'i < k', do: ['PX1.hue(i, 240 - i * 15)'] }] }] }], note: 'вход A0 читает только свой код, здесь показана шкала' },
    code: [{ n: 'main.ino', lang: 'ino', about: 'Arduino Nano или Uno', s: `// Антенна 15 см на A0, 1 МОм с A0 на GND, кольцо WS2812B на D6, зуммер на D9
#include <Adafruit_NeoPixel.h>
Adafruit_NeoPixel ring(16, 6, NEO_GRB + NEO_KHZ800);
float base = 0, level = 0;
void setup() { ring.begin(); ring.setBrightness(60); ring.show(); for (int i = 0; i < 200; i++) { base += analogRead(A0); delay(2); } base /= 200; }
void loop() {
  int lo = 1023, hi = 0;                                  // размах за 40 мс: период сети 50 Гц гасится
  unsigned long t = millis();
  while (millis() - t < 40) { int v = analogRead(A0); lo = min(lo, v); hi = max(hi, v); }
  float d = hi - lo;
  base += (d - base) * 0.002;                             // медленный фон комнаты
  level = max(level * 0.9f, constrain((d - base) / 20.0f, 0, 16));
  for (int i = 0; i < 16; i++) ring.setPixelColor(i, i < level ? ring.ColorHSV(43690 - i * 2730) : 0);
  ring.show();
  if (level > 6) tone(9, 300 + level * 100, 20);
}
` }],
    libs: ['Adafruit NeoPixel'],
    tips: ['Потрите расчёску о волосы и проведите рядом с антенной.', 'Антенной не касайтесь заряженной рукой: разряд до 15 кВ может убить вход платы.'] },
  { id: 'oscillograf', name: 'Карманный осциллограф', about: 'Кривая напряжения 0–5 В, звук и датчики, до 5 кГц', cat: 'lab', tags: ['лаборатория', 'измерение'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'OLED1', t: 'oled' }, { id: 'POT1', t: 'pot', use: 'развёртка' }, { id: 'S1', t: 'btn', use: 'замереть' }, { id: 'R1', t: 'res', p: { r: 1000 } }, { id: 'J1', t: 'clamps', use: 'щупы' }],
    wires: W('J1.+>R1.1 R1.2>U1.A0 POT1.W>U1.A1 S1.1>U1.D2'),
    logic: { vars: { x: 0 }, rules: [
      { every: 100, do: ["OLED1.text(0, 'развёртка {POT1.v * 100:0}')"] }], note: 'кривую рисует свой код, здесь показана только развёртка' },
    code: [{ n: 'main.ino', lang: 'ino', about: 'Arduino Nano: экран 128×64 на A4 и A5', s: `// Щуп через 1 кОм на A0 (только 0…5 В!), развёртка на A1, «замереть» на D2
#include <U8g2lib.h>
U8G2_SSD1306_128X64_NONAME_1_HW_I2C lcd(U8G2_R0, U8X8_PIN_NONE);
uint8_t buf[128];
void setup() {
  pinMode(2, INPUT_PULLUP); lcd.begin(); lcd.setBusClock(400000); lcd.setFont(u8g2_font_5x7_tr);
  ADCSRA = (ADCSRA & ~7) | 4;                              // АЦП быстрее: делитель 16, около 77 тысяч замеров в секунду
}
void loop() {
  static uint8_t lo, hi; static float hz; static unsigned int us;
  if (digitalRead(2)) {
    us = map(analogRead(A1), 0, 1023, 0, 500);
    analogRead(A0);
    unsigned long t = millis(); int p = analogRead(A0), v;
    while (millis() - t < 50) { v = analogRead(A0); if (p < 512 && v >= 512) break; p = v; }   // ждём подъёма через середину
    unsigned long a = micros();
    for (int i = 0; i < 128; i++) { buf[i] = analogRead(A0) >> 2; if (us) delayMicroseconds(us); }
    float dt = (micros() - a) / 128.0;
    lo = 255; hi = 0; for (uint8_t b : buf) { lo = min(lo, b); hi = max(hi, b); }
    int first = -1, last = 0, n = 0; uint8_t mid = (lo + hi) / 2;
    for (int i = 1; i < 128; i++) if (buf[i - 1] < mid && buf[i] >= mid) { if (first < 0) first = i; else { last = i; n++; } }
    hz = n ? 1e6 * n / ((last - first) * dt) : 0;
  }
  lcd.firstPage();
  do {
    for (int i = 1; i < 128; i++) lcd.drawLine(i - 1, 63 - buf[i - 1] / 5, i, 63 - buf[i] / 5);
    lcd.setCursor(0, 7); lcd.print(lo / 51.0, 1); lcd.print(F("-")); lcd.print(hi / 51.0, 1); lcd.print(F("V "));
    lcd.print((long)hz); lcd.print(F("Hz"));
  } while (lcd.nextPage());
}
` }],
    libs: ['U8g2'],
    does: { k: 'measure', by: 'U1' },
    tips: ['Вход только 0–5 В. Для 12 В добавьте делитель 10 кОм и 4,7 кОм. Сеть 230 В не подключать никогда.'] },
  { id: 'sonar', name: 'Радар с экраном', about: 'Поворачивается и рисует, что стоит вокруг', cat: 'lab', tags: ['радар', 'учёба'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'US1', t: 'hcsr04', at: [0, 48, 4] }, { id: 'SV1', t: 'sg90', at: [0, 6, 0] }, { id: 'OLED1', t: 'oled' }, { id: 'BZ1', t: 'buz' }],
    logic: { vars: { g: 15, d: 4 }, rules: [
      { every: 60, do: ['g = g + d', { if: 'g >= 165 || g <= 15', do: ['d = -d'] }, 'SV1.angle = g', "OLED1.text(0, 'угол {g}')", "OLED1.text(1, '{US1.cm:0} см')", 'OLED1.bar(5, limit(US1.cm / 100, 0, 1))', { if: 'US1.cm > 2 && US1.cm < 30', do: ['BZ1.tone(2000 - US1.cm * 40, 30)'] }] }] },
    moves: [{ id: 'yaw', by: 'SV1', parts: ['B2', 'US1'], k: 'spin', at: [0, 40, 0], axis: [0, 1, 0], off: -90 }],
    does: { k: 'measure', by: 'US1' },
    body: { parts: [{ id: 'B1', name: 'Основание', type: 'round', from: [0, 0, 0], to: [0, 36, 0], d: 90, mat: 'petg' }, { id: 'B2', name: 'Держатель', type: 'board', at: [-26, 40, -8], size: [52, 8, 24], mat: 'petg' }] } },
  { id: 'pirometr', name: 'Бесконтактный термометр', about: 'Навёл и увидел температуру: чай, батарея, двигатель', cat: 'lab', tags: ['измерение', 'температура'], level: 2, place: 'hand',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'TIR1', t: 'mlx90614' }, { id: 'OLED1', t: 'oled' }, { id: 'LS1', t: 'laser' }, { id: 'S1', t: 'btn' }, { id: 'BAT1', t: 'aa4' }],
    logic: { vars: { mx: -100 }, rules: [
      { every: 100, do: ['LS1.on = S1.down', { if: 'S1.down', do: ['mx = max(mx, TIR1.t)', "OLED1.big('{TIR1.t:1}')", "OLED1.text(3, 'макс {mx:1}  воздух {TIR1.ta:0}')"], else: ['mx = -100'] }] }] },
    does: { k: 'measure', by: 'TIR1', hold: 1 },
    tips: ['Угол зрения широкий, около 90°: подносите на 2–5 см.', 'Блестящий металл врёт: наклейте малярный скотч.'] },
  { id: 'termostat-peltier', name: 'Мини-холодильник на Пельтье', about: 'Охлаждает банку или образцы до +5 °C и держит', cat: 'lab', tags: ['холод', 'физика', 'напиток'], level: 3, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'TE1', t: 'peltier' }, { id: 'FAN1', t: 'fan120' }, { id: 'DS1', t: 'ds18b20', use: 'внутри' }, { id: 'DS2', t: 'ds18b20', use: 'на горячем радиаторе' }, { id: 'ENC1', t: 'enc' }, { id: 'LCD1', t: 'lcd1602' }, { id: 'PWR1', t: 'psu12v10a' }],
    logic: { vars: { set: 8, run: 0 }, setup: ['ENC1.pos = 8'], rules: [
      { every: 1000, do: ['ENC1.pos = limit(ENC1.pos, 3, 20)', 'set = ENC1.pos', { if: 'DS1.t > set + 0.5', do: ['run = 1'] }, { if: 'DS1.t < set - 0.5 || DS2.t > 65 || DS1.t < -50', do: ['run = 0'] }, 'TE1.on = run', 'FAN1.on = run || DS2.t > 30', "LCD1.text(0, '{DS1.t:1} / {set} C')", "LCD1.text(1, 'Радиатор {DS2.t:0}')"] }] },
    does: { k: 'cool', by: 'TE1', power: 45 },
    tips: ['Тепла снаружи выделяется больше, чем забирается холода: радиатор от процессора обязателен.', 'Включать и выключать, а не регулировать ШИМ: так элемент служит дольше. Поэтому ступени, а не плавно.'] },
  { id: 'seismograf', name: 'Сейсмограф', about: 'Ловит толчки и шаги соседей, рисует силу на экране', cat: 'lab', tags: ['физика', 'землетрясение'], level: 2, place: 'floor',
    parts: [{ id: 'U1', t: 'esp32' }, { id: 'IMU1', t: 'mpu6050' }, { id: 'OLED1', t: 'oled-sh1106' }, { id: 'BZ1', t: 'buz' }, { id: 'PWR1', t: 'usb5v' }],
    logic: { vars: { z0: 1, d: 0, mx: 0 }, rules: [
      { every: 20, do: ['z0 = z0 * 0.999 + IMU1.az * 0.001', 'd = max(d * 0.95, abs(IMU1.az - z0))', 'mx = max(mx, d)'] },
      { every: 200, do: ["OLED1.text(0, '{d * 1000:0} мg')", "OLED1.text(1, 'макс {mx * 1000:0}')", 'OLED1.bar(5, limit(d * 10, 0, 1))', { if: 'd > 0.06', do: ['BZ1.tone(1500, 150)'] }] }] },
    tips: ['Поставьте на пол у несущей стены, прижмите грузом. Слабые дальние землетрясения датчик не увидит.'] },
  { id: 'cvetomer', name: 'Определитель цвета', about: 'Поднесли к предмету и узнали цвет, кольцо повторяет его', cat: 'lab', tags: ['цвет', 'краска', 'дизайн'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'CL1', t: 'tcs34725' }, { id: 'PX1', t: 'ws-ring16' }, { id: 'OLED1', t: 'oled' }, { id: 'S1', t: 'btn' }],
    logic: { vars: { k: 1 }, rules: [
      { on: 'S1.press', do: ['k = 255 / max(1, max(CL1.r, max(CL1.g, CL1.b)))', 'PX1.bright = 0.3', 'PX1.fill(CL1.r * k, CL1.g * k, CL1.b * k)', "OLED1.text(0, 'R {CL1.r * k:0}')", "OLED1.text(1, 'G {CL1.g * k:0}')", "OLED1.text(2, 'B {CL1.b * k:0}')"] }] },
    does: { k: 'measure', by: 'CL1' } },
  { id: 'luksometr', name: 'Люксметр', about: 'Хватает ли света на столе, растению, при съёмке', cat: 'lab', tags: ['свет', 'измерение', 'фото'], level: 1, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'LX1', t: 'bh1750' }, { id: 'OLED1', t: 'oled' }],
    logic: { rules: [
      { every: 250, do: ["OLED1.big('{LX1.lux:0}')", "OLED1.text(3, LX1.lux < 150 ? 'темно' : LX1.lux < 500 ? 'комната' : LX1.lux < 2000 ? 'рабочий стол' : 'улица')"] }] },
    does: { k: 'measure', by: 'LX1' } },
  { id: 'pulsometr', name: 'Пульсометр', about: 'Положили палец и увидели пульс', cat: 'lab', tags: ['здоровье', 'пульс', 'спорт'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'esp32' }, { id: 'HR1', t: 'max30102' }, { id: 'OLED1', t: 'oled' }, { id: 'BZ1', t: 'buz' }, { id: 'BAT1', t: 'lipo1000' }],
    logic: { rules: [
      { every: 500, do: [{ if: 'HR1.ir > 50000', do: ["OLED1.big('{HR1.bpm:0}')", "OLED1.text(3, 'уд/мин')", { if: 'HR1.bpm > 40', do: ['BZ1.tone(900, 20)'] }], else: ["OLED1.big('ПАЛЕЦ')"] }] }] },
    does: { k: 'measure', by: 'HR1' },
    tips: ['Не давите: лёгкое касание даёт точнее. Это не медицинский прибор.'] },
  { id: 'ekg', name: 'Учебный кардиограф', about: 'Кривая сердца на экране компьютера', cat: 'lab', tags: ['здоровье', 'сердце', 'учёба'], level: 3, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'EC1', t: 'ad8232' }, { id: 'D1', t: 'led5', p: { c: 'red', vf: 2 } }, { id: 'BAT1', t: 'aa4' }, { id: 'R1', t: 'res', p: { r: 330 } }],
    wires: W('EC1.OUTPUT>U1.A0 EC1.LO+>U1.D10 EC1.LO->U1.D11 U1.D13>R1.1 R1.2>D1.A'),
    logic: { rules: [
      { every: 10, do: ['D1.on = EC1.ecg > 65'] }] },
    code: [{ n: 'main.ino', lang: 'ino', about: 'Arduino Nano, график смотрите в плоттере Arduino IDE', s: `// AD8232: OUTPUT на A0, LO+ на D10, LO- на D11
float slow = 512, fast = 512;
void setup() { Serial.begin(115200); pinMode(10, INPUT); pinMode(11, INPUT); pinMode(13, OUTPUT); }
void loop() {
  static unsigned long next = 0;
  if (micros() < next) return;
  next = micros() + 4000;                                            // 250 замеров в секунду
  if (digitalRead(10) || digitalRead(11)) { Serial.println(512); return; }   // электрод отклеился
  float v = analogRead(A0);
  slow += (v - slow) * 0.005; fast += (v - fast) * 0.35;             // убираем дыхание и помеху сети
  float y = fast - slow + 512;
  digitalWrite(13, y > 640);
  Serial.println(y, 0);
}
` }],
    does: { k: 'measure', by: 'EC1' },
    tips: ['Питание только от батареек, ноутбук отключён от зарядки. Не для диагноза: это учебный прибор.'] },
  { id: 'osanka', name: 'Датчик осанки', about: 'Ссутулился: лёгкая вибрация на спине', cat: 'lab', tags: ['здоровье', 'спина', 'носимое'], level: 2, place: 'hand',
    parts: [{ id: 'U1', t: 'esp32-c3' }, { id: 'IMU1', t: 'mpu6050' }, { id: 'V1', t: 'vibro-mod' }, { id: 'S1', t: 'btn', use: 'запомнить ровную спину' }, { id: 'BAT1', t: 'lipo1000' }],
    logic: { vars: { z: 0, t0: 0 }, rules: [
      { on: 'S1.press', do: ['z = IMU1.pitch', 'V1.on = 1', 'wait(100)', 'V1.on = 0'] },
      { every: 200, do: [{ if: 'abs(IMU1.pitch - z) < 12', do: ['t0 = now()'] }, { if: 'now() - t0 > 8000', do: ['V1.on = 1', 'wait(250)', 'V1.on = 0', 'wait(700)'] }] }] } },
  { id: 'vozduh-datchik', name: 'Нюхач', about: 'Запахи, спирт, дым: шкала на огоньках', cat: 'lab', tags: ['воздух', 'кухня', 'учёба'], level: 1, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'AIR1', t: 'mq135' }, { id: 'DHT1', t: 'aht20' }, { id: 'PX1', t: 'ws-ring16' }, { id: 'OLED1', t: 'oled' }, { id: 'PWR1', t: 'usb5v' }],
    logic: { setup: ['PX1.bright = 0.15'], rules: [
      { every: 300, do: ['PX1.clear()', { for: 'i', from: 0, to: 15, do: [{ if: 'i < AIR1.air * 0.16', do: ['PX1.hue(i, 120 - i * 8)'] }] }, "OLED1.text(0, 'Воздух {AIR1.air:0}')", "OLED1.text(1, '{DHT1.t:1} C  {DHT1.h:0} %')"] }] },
    does: { k: 'measure', by: 'AIR1' } }
];
