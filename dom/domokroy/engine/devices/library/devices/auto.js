import { W } from '../kit.js';
export default [
  { id: 'parktronik-garazh', name: 'Парковка в гараже', about: 'Светофор на стене: ближе, ближе, стоп', cat: 'auto', tags: ['машина', 'гараж'], level: 1, place: 'wall',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'US1', t: 'hcsr04' }, { id: 'PX1', t: 'ws-strip30' }, { id: 'BZ1', t: 'buz' }, { id: 'PWR1', t: 'usb5v' }],
    logic: { vars: { k: 0, t0: 0, was: 0 }, setup: ['PX1.bright = 0.3'], rules: [
      { every: 100, do: [{ if: 'abs(US1.cm - was) > 3', do: ['t0 = now()', 'was = US1.cm'] }, { if: 'now() - t0 > 30000 || US1.cm < 2', do: ['PX1.clear()'], else: ['k = limit(map(US1.cm, 30, 200, 30, 0), 0, 30)', { for: 'i', from: 0, to: 29, do: [{ if: 'i < k', do: ['PX1.set(i, k > 27 ? 255 : k > 18 ? 255 : 0, k > 27 ? 0 : k > 18 ? 120 : 200, 0)'], else: ['PX1.set(i, 0, 0, 0)'] }] }, { if: 'US1.cm < 35', do: ['BZ1.tone(1000, 90)'] }] }] }] },
    does: { k: 'measure', by: 'US1' },
    tips: ['Датчик на высоте бампера. Через 30 секунд без движения огни гаснут.'] },
  { id: 'voltmetr-avto', name: 'Монитор бортовой сети', about: 'Заряд аккумулятора и работа генератора', cat: 'auto', tags: ['машина', 'аккумулятор'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'VD1', t: 'vdiv' }, { id: 'OLED1', t: 'oled' }, { id: 'BZ1', t: 'buz' }, { id: 'PWR1', t: 'auto12' }],
    wires: W('PWR1.+>VD1.VIN'),
    logic: { vars: { v: 0 }, rules: [
      { every: 500, do: ['v = VD1.volt', "OLED1.big('{v:2}')", "OLED1.text(3, v > 14.9 ? 'ПЕРЕЗАРЯД' : v > 13.2 ? 'заряд идёт' : v > 12.4 ? 'заряжен' : v > 12 ? 'половина' : 'РАЗРЯЖЕН')", { if: 'v > 14.9 || v < 11.8', do: ['BZ1.tone(1500, 100)'] }] }] },
    does: { k: 'measure', by: 'VD1' },
    tips: ['В сети машины бывают выбросы выше 40 В: на входе поставьте TVS-диод SMBJ16A.'] },
  { id: 'velokompyuter', name: 'Велокомпьютер', about: 'Скорость и путь по магниту на спице', cat: 'auto', tags: ['велосипед', 'спорт'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'esp32-c3' }, { id: 'HL1', t: 'reed', use: 'геркон на вилке' }, { id: 'OLED1', t: 'oled' }, { id: 'S1', t: 'btn' }, { id: 'BAT1', t: 'lipo1000' }],
    logic: { vars: { t0: 0, dt: 0, km: 0, v: 0 }, rules: [
      { on: 'HL1.press', do: ['dt = now() - t0', 't0 = now()', { if: 'dt > 80', do: ['km = km + 0.0021', 'v = 7560 / dt'] }] },
      { every: 300, do: [{ if: 'now() - t0 > 3000', do: ['v = 0'] }, "OLED1.big('{v:0}')", "OLED1.text(3, '{km:2} км')"] },
      { on: 'S1.held > 1500', do: ['km = 0'] }] },
    does: { k: 'measure', by: 'HL1' },
    tips: ['0,0021 км это длина окружности колеса 26–27 дюймов. Измерьте свою рулеткой: 7560 = длина в метрах × 3600.'] },
  { id: 'povorotniki', name: 'Поворотники на рюкзак', about: 'Стрелки и стоп-сигнал для самоката и велосипеда', cat: 'auto', tags: ['велосипед', 'самокат', 'безопасность'], level: 2, place: 'hand',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'PX1', t: 'ws-matrix64' }, { id: 'S1', t: 'btn', use: 'налево' }, { id: 'S2', t: 'btn', use: 'направо' }, { id: 'IMU1', t: 'mpu6050' }, { id: 'BAT1', t: 'li18650' }],
    logic: { vars: { d: 0, t0: 0, p: 0, st: 0 }, setup: ['PX1.bright = 0.2'], rules: [
      { on: 'S1.press', do: ['d = d == 1 ? 0 : 1', 't0 = now()'] },
      { on: 'S2.press', do: ['d = d == 2 ? 0 : 2', 't0 = now()'] },
      { every: 90, do: ['p = (p + 1) % 8', { if: 'now() - t0 > 12000', do: ['d = 0'] }, { if: 'IMU1.ax < -0.35', do: ['st = now() + 1200'] }, 'PX1.clear()', { if: 'now() < st', do: ['PX1.fill(255, 0, 0)'], else: [{ if: 'd > 0', do: [{ for: 'y', from: 0, to: 7, do: ['PX1.set(y * 8 + (d == 2 ? (p + 8 - int(abs(y - 3))) % 8 : 7 - (p + 8 - int(abs(y - 3))) % 8), 255, 110, 0)'] }], else: [{ if: 'p < 2', do: ['PX1.fill(60, 0, 0)'] }] }] }] }] },
    does: { k: 'light', by: 'PX1', power: 3 } },
  { id: 'lora-messendzher', name: 'Мессенджер без интернета', about: 'Короткие сообщения на километры: горы, поход, дача', cat: 'radio', tags: ['lora', 'поход', 'связь', 'meshtastic', '2027'], level: 3, place: 'hand',
    parts: [{ id: 'U1', t: 'esp32' }, { id: 'RA1', t: 'lora' }, { id: 'OLED1', t: 'oled-sh1106' }, { id: 'ENC1', t: 'enc' }, { id: 'BZ1', t: 'buz' }, { id: 'BAT1', t: 'li18650' }],
    logic: { vars: { n: 0, got: '' }, rules: [
      { every: 150, do: ['n = int(abs(ENC1.pos)) % 6', "OLED1.text(3, '> ' + pick(n, 'Я дома', 'Где ты?', 'Всё хорошо', 'Нужна помощь', 'Еду', 'Да'))"] },
      { on: 'ENC1.press', do: ["RA1.send(pick(n, 'Я дома', 'Где ты?', 'Всё хорошо', 'Нужна помощь', 'Еду', 'Да'))", 'BZ1.tone(900, 60)'] },
      { on: 'RA1.press', do: ['got = RA1.got', "OLED1.text(1, '{got}')", 'BZ1.tone(1400, 200)'] }] },
    tips: ['Нужны два таких прибора. Антенну прикрутить до включения.', 'Хотите сеть с телефоном и картой: на плату ESP32 с LoRa ставится готовая прошивка Meshtastic, но пины у неё свои.', 'Частоту и мощность проверьте по правилам своей страны.'] },
  { id: 'datchik-dalniy', name: 'Дальний датчик для дачи', about: 'Температура и протечка в доме за несколько километров', cat: 'radio', tags: ['lora', 'дача', 'датчик'], level: 3, place: 'table',
    parts: [{ id: 'BAT1', t: 'li18650' }, { id: 'U1', t: 'esp32' }, { id: 'RA1', t: 'lora' }, { id: 'DS1', t: 'ds18b20' }, { id: 'WT1', t: 'water' }, { id: 'SOL1', t: 'solar6v' }, { id: 'PW1', t: 'tp4056' }],
    wires: W('SOL1.+>PW1.IN+ SOL1.->PW1.IN-'),
    logic: { vars: { n: 0 }, rules: [
      { every: 300000, do: ['n = n + 1', "RA1.send('{n};{DS1.t:1};{WT1.water:0}')"] },
      { on: 'WT1.water > 30', do: ["RA1.send('ПРОТЕЧКА')"] }] },
    tips: ['Приёмник это «Мессенджер без интернета»: строка появится у него на экране.'] },
  { id: 'kopiya-pulta', name: 'Копия пульта', about: 'Запоминает кнопки любого ИК-пульта и повторяет их', cat: 'radio', tags: ['пульт', 'телевизор', 'кондиционер'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'IR1', t: 'irrx' }, { id: 'IRT1', t: 'ir-tx' }, { id: 'S1', t: 'btn' }, { id: 'S2', t: 'btn' }, { id: 'S3', t: 'btn', use: 'держать: записать следующий код на кнопку 1 или 2' }, { id: 'OLED1', t: 'oled' }],
    logic: { vars: { a: '', b: '', rec: 0 }, rules: [
      { on: 'S3.press', do: ['rec = 1', "OLED1.big('ЖДУ')"] },
      { on: 'IR1.press', do: [{ if: 'rec == 1', do: ['a = IR1.code', 'rec = 2', "OLED1.big('1 готово')"], else: [{ if: 'rec == 2', do: ['b = IR1.code', 'rec = 0', "OLED1.big('2 готово')"] }] }] },
      { on: 'S1.press', do: ['IRT1.send(a)'] },
      { on: 'S2.press', do: ['IRT1.send(b)'] }], note: 'в симуляции копируется только номер кнопки, настоящая плата запоминает посылку целиком' },
    wires: W('IR1.OUT>U1.D2 IRT1.DAT>U1.D3 S1.1>U1.D4 S2.1>U1.D5 S3.1>U1.D6'),
    libs: ['IRremote', 'U8g2'],
    code: [{ n: 'main.ino', lang: 'ino', about: 'Arduino Nano: запоминает посылку целиком, с адресом и протоколом', s: `// Приёмник на D2, передатчик на D3, кнопки: «1» D4, «2» D5, «записать» D6, экран на A4 и A5
#include <IRremote.hpp>
#include <U8g2lib.h>
U8G2_SSD1306_128X64_NONAME_1_HW_I2C lcd(U8G2_R0, U8X8_PIN_NONE);
IRData key[2]; bool full[2] = {false, false}; int slot = -1;
void show(const char *s) { lcd.firstPage(); do { lcd.setFont(u8g2_font_10x20_t_cyrillic); lcd.drawUTF8(4, 38, s); } while (lcd.nextPage()); }
bool pressed(uint8_t pin) { if (digitalRead(pin)) return false; delay(25); if (digitalRead(pin)) return false; while (!digitalRead(pin)) {} return true; }
void play(int i) { if (!full[i]) { show("пусто"); return; } IrReceiver.stop(); IrSender.write(&key[i], 1); IrReceiver.start(); show(i ? "отправил 2" : "отправил 1"); }
void setup() { for (uint8_t p = 4; p <= 6; p++) pinMode(p, INPUT_PULLUP); lcd.begin(); IrReceiver.begin(2); IrSender.begin(3); show("готов"); }
void loop() {
  if (pressed(6)) { slot = 0; show("жму: код 1"); IrReceiver.resume(); }
  if (IrReceiver.decode()) {
    bool rep = IrReceiver.decodedIRData.flags & IRDATA_FLAGS_IS_REPEAT;
    if (slot >= 0 && !rep && IrReceiver.decodedIRData.protocol != UNKNOWN) {
      key[slot] = IrReceiver.decodedIRData; key[slot].flags = 0; full[slot] = true;
      slot = slot == 0 ? 1 : -1; show(slot == 1 ? "теперь код 2" : "записано"); delay(400);
    }
    IrReceiver.resume();
  }
  if (pressed(4)) play(0);
  if (pressed(5)) play(1);
}
` }],
    tips: ['Кондиционеры шлют длинные посылки: простая копия с ними часто не работает, для них нужна библиотека IRremoteESP8266.'] },
  { id: 'ventilyator-ruchnoi', name: 'Карманный вентилятор', about: 'Три скорости, заряжается от USB-C', cat: 'auto', tags: ['лето', 'вентилятор'], level: 2, place: 'hand',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'M1', t: 'm130', at: [0, 175, 0] }, { id: 'S1', t: 'btn' }, { id: 'BAT1', t: 'li18650', at: [0, 30, 0], rot: [0, 0, 90] }],
    logic: { vars: { m: 0 }, rules: [
      { on: 'S1.press', do: ['m = (m + 1) % 4'] },
      { every: 50, do: ['M1.speed = pick(m, 0, 0.45, 0.7, 1)'] }] },
    moves: [{ id: 'fan', by: 'M1', parts: ['B3'], k: 'spin', at: [0, 185, 12], axis: [0, 0, 1] }],
    does: { k: 'cool', by: 'M1', power: 2, r: .5, hold: 1 },
    body: { parts: [{ id: 'B1', name: 'Ручка', type: 'round', from: [0, 0, 0], to: [0, 130, 0], d: 34, mat: 'petg' }, { id: 'B2', name: 'Кольцо', type: 'round', from: [0, 185, -8], to: [0, 185, 8], d: 104, mat: 'petg' }, { id: 'B3', name: 'Лопасти', type: 'round', from: [0, 185, 10], to: [0, 185, 16], d: 90, mat: 'petg' }] } },
  { id: 'kater', name: 'Катер на радиоуправлении', about: 'Бесколлекторный мотор, руль, радио до 50 м', cat: 'auto', tags: ['лодка', 'радио', 'вода', 'игрушка'], level: 3, place: 'yard',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'NR1', t: 'nrf24' }, { id: 'ESC1', t: 'esc30' }, { id: 'M1', t: 'bldc2212', at: [0, 20, -120], rot: [90, 0, 0] }, { id: 'SV1', t: 'mg90s', at: [0, 74, -222] }, { id: 'BAT1', t: 'li18650x3' }],
    logic: { vars: { t0: 0, x: 0, y: 0 }, setup: ['ESC1.level = 0', 'SV1.angle = 90', 'wait(2000)'], rules: [
      { on: 'NR1.press', do: ['t0 = now()', 'x = num(cut(NR1.got, 0, 4)) / 100 - 11', 'y = num(cut(NR1.got, 4, 8)) / 100 - 11'] },
      { every: 20, do: [{ if: 'now() - t0 > 500', do: ['y = 0', 'x = 0'] }, 'ESC1.level = limit(y, 0, 0.7)', 'SV1.angle = 90 + x * 35'] }] },
    moves: [{ id: 'prop', by: 'M1', parts: ['B4'], k: 'spin', at: [0, 14, -248], axis: [0, 0, 1] }, { id: 'rud', by: 'SV1', parts: ['B3'], k: 'spin', at: [0, 0, -246], axis: [0, 1, 0], off: -90 }],
    does: { k: 'ride', by: 'M1', power: 100 },
    tips: ['Пульт «Радиопульт». Плату залейте лаком, дейдвуд набейте смазкой.', 'У этого ESC выход 5 В питает и плату, и руль.'],
    body: { parts: [{ id: 'B1', name: 'Корпус', type: 'ribs', axis: 'z', from: -240, to: 240, t: 6, gap: 0, sections: [{ at: 0, outline: [[-70, 70], [-60, 0], [60, 0], [70, 70]] }, { at: .6, outline: [[-70, 74], [-55, 4], [55, 4], [70, 74]] }, { at: 1, outline: [[-6, 92], [-4, 60], [4, 60], [6, 92]] }], mat: 'petg' }, { id: 'B2', name: 'Палуба', type: 'board', at: [-66, 70, -230], size: [132, 4, 330], mat: 'ply' }, { id: 'B3', name: 'Руль', type: 'board', at: [-2, -34, -262], size: [4, 46, 30], mat: 'petg' }, { id: 'B4', name: 'Винт', type: 'round', from: [0, 14, -250], to: [0, 14, -246], d: 36, mat: 'petg' }] } },
  { id: 'magnit-zahvat', name: 'Магнитный кран', about: 'Поднимает железо электромагнитом и лебёдкой', cat: 'auto', tags: ['кран', 'магнит', 'игрушка', 'физика'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'U2', t: 'l298n' }, { id: 'M1', t: 'n20', use: 'лебёдка', at: [26, 344, -40], rot: [0, 90, 0] }, { id: 'MG1', t: 'magnet5', at: [0, 188, 220] }, { id: 'JS1', t: 'joy' }, { id: 'SV1', t: 'mg996r', use: 'поворот стрелы', at: [0, 12, 0] }, { id: 'PWR1', t: 'psu12v2a' }, { id: 'PW1', t: 'xl4015' }, { id: 'Q1', t: 'mos' }],
    wires: W('PW1.OUT+>Q1.VIN+'),
    logic: { vars: { x: 90, hold: 0 }, rules: [
      { on: 'JS1.press', do: ['hold = !hold'] },
      { every: 20, do: [{ if: 'abs(JS1.x) > 0.15', do: ['x = limit(x + JS1.x, 10, 170)'] }, 'SV1.angle = x', 'M1.speed = abs(JS1.y) > 0.15 ? JS1.y * 0.5 : 0', 'MG1.on = hold'] }] },
    moves: [{ id: 'yaw', by: 'SV1', parts: ['B2', 'B3', 'B4', 'B5', 'M1', 'MG1'], k: 'spin', at: [0, 56, 0], axis: [0, 1, 0], off: -90 }, { id: 'drum', by: 'M1', parts: ['B4'], k: 'spin', at: [0, 350, -40], axis: [1, 0, 0] }],
    tips: ['Магнит держит 5 кг только на толстой ровной стали вплотную. Через 1 мм краски в разы меньше.', 'XL4015 для магнита и серво выставьте на 5,2 В.'],
    body: { parts: [{ id: 'B1', name: 'Основание', type: 'board', at: [-90, 0, -90], size: [180, 12, 180], mat: 'ply' }, { id: 'B2', name: 'Башня', type: 'round', from: [0, 56, 0], to: [0, 320, 0], d: 30, mat: 'alu' }, { id: 'B3', name: 'Стрела', type: 'board', at: [-10, 320, -60], size: [20, 20, 300], mat: 'alu' }, { id: 'B4', name: 'Барабан', type: 'round', from: [-12, 350, -40], to: [12, 350, -40], d: 24, mat: 'petg' }, { id: 'B5', name: 'Трос', type: 'round', from: [0, 210, 220], to: [0, 320, 220], d: 2, mat: 'steel' }] } },
  { id: 'antizapotevatel', name: 'Антизапотеватель фар и зеркал', about: 'Сушит стекло, когда влажность высокая', cat: 'auto', tags: ['машина', 'зеркало'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'DHT1', t: 'aht20' }, { id: 'FAN1', t: 'fan40' }, { id: 'HT1', t: 'heatpad' }, { id: 'D1', t: 'led5', p: { c: 'blue', vf: 3.1 } }, { id: 'PWR1', t: 'auto12' }, { id: 'PW1', t: 'xl4015' }, { id: 'Q1', t: 'mos' }],
    wires: W('PW1.OUT+>Q1.VIN+ Q1.OUT+>FAN1.+ Q1.OUT->FAN1.-'),
    logic: { rules: [
      { every: 3000, do: [{ if: 'DHT1.h > 75', do: ['FAN1.on = 1', 'HT1.on = 1'] }, { if: 'DHT1.h < 60', do: ['FAN1.on = 0', 'HT1.on = 0'] }, 'D1.on = HT1.on'] }] },
    does: { k: 'heat', by: 'HT1', power: 12 } }
];
