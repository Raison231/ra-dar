import { W } from '../kit.js';
export default [
  { id: 'zamok-karta', name: 'Замок по карте', about: 'Приложили брелок и открыли ящик или дверцу', cat: 'security', tags: ['замок', 'карта', 'дверь'], level: 2, place: 'wall',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'RF1', t: 'rc522' }, { id: 'BZ1', t: 'buz' }, { id: 'D1', t: 'led5', p: { c: 'green', vf: 2.1 } }, { id: 'S1', t: 'btn', use: 'изнутри открыть без карты' }, { id: 'LK1', t: 'sole' }, { id: 'PWR1', t: 'psu12v2a' }],
    logic: { vars: { me: '', opened: 0 }, rules: [
      { on: 'RF1.press', do: [{ if: "me == ''", do: ['me = RF1.uid', 'BZ1.tone(1500, 600)'], else: [{ if: 'RF1.uid == me', do: ['opened = now() + 4000', 'BZ1.tone(1200, 100)'], else: ['BZ1.tone(250, 500)', 'wait(1500)'] }] }] },
      { on: 'S1.press', do: ['opened = now() + 4000'] },
      { do: ['LK1.on = now() < opened', 'D1.on = now() < opened'] }] },
    does: { k: 'door', by: 'LK1', power: 8 },
    tips: ['Первая карта становится хозяйской. Простые карты 13,56 МГц копируются: для входной двери в дом этого мало.'] },
  { id: 'zamok-kod', name: 'Сейф с кодом', about: 'Четыре цифры, после трёх ошибок пауза', cat: 'security', tags: ['замок', 'код', 'сейф'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'KEY1', t: 'keypad' }, { id: 'LCD1', t: 'lcd1602' }, { id: 'BZ1', t: 'buz' }, { id: 'LK1', t: 'sole' }, { id: 'PWR1', t: 'psu12v2a' }],
    logic: { vars: { s: '', pin: '2580', stars: '', bad: 0, opened: 0 }, rules: [
      { on: 'KEY1.press', do: ['BZ1.tone(1000, 30)', { if: "KEY1.key == '#'", do: [{ if: 's == pin', do: ['opened = now() + 5000', 'bad = 0', "LCD1.text(1, 'Открыто')"], else: ['bad = bad + 1', "LCD1.text(1, 'Неверно')", 'BZ1.tone(200, 500)', { if: 'bad >= 3', do: [{ for: 'i', from: 1, to: 30, do: ["LCD1.text(1, 'Ждите {30 - i}')", 'wait(1000)'] }, 'bad = 0'] }] }, "s = ''"], else: [{ if: "KEY1.key == '*'", do: ["s = ''"], else: ['s = s + KEY1.key'] }] }, "stars = cut('****', 0, min(len(s), 4))", "LCD1.text(0, 'Код: {stars}')"] },
      { do: ['LK1.on = now() < opened'] }] },
    does: { k: 'door', by: 'LK1', power: 8 },
    tips: ['Код 2580 в первой строке программы смените сразу.'] },
  { id: 'zamok-palec', name: 'Замок по отпечатку', about: 'Открывает только своим', cat: 'security', tags: ['замок', 'отпечаток', 'дверь', '2027'], level: 3, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'FP1', t: 'as608' }, { id: 'BZ1', t: 'buz' }, { id: 'S1', t: 'btn', use: 'держать 3 секунды: записать новый палец' }, { id: 'LK1', t: 'sole' }, { id: 'PWR1', t: 'psu12v2a' }, { id: 'K1', t: 'relay1' }],
    wires: W('PWR1.+>K1.COM K1.NO>LK1.+ PWR1.->LK1.- FP1.TX>U1.D2 FP1.RX>U1.D3 S1.1>U1.D4 BZ1.S>U1.D9 K1.IN>U1.D7'),
    logic: { vars: { opened: 0 }, rules: [
      { on: 'FP1.press || S1.press', do: ['opened = now() + 4000'] },
      { do: ['K1.on = now() < opened'] }] },
    code: [{ n: 'main.ino', lang: 'ino', about: 'Arduino Nano', s: `// AS608: TX на D2, RX на D3 через 1 кОм. Реле на D7 (включается нулём), кнопка на D4, зуммер на D9
#include <SoftwareSerial.h>
#include <Adafruit_Fingerprint.h>
SoftwareSerial link(2, 3);
Adafruit_Fingerprint fp(&link);
unsigned long openTill = 0, held = 0;
void beep(int hz, int ms) { tone(9, hz, ms); delay(ms); }
bool shot(uint8_t slot) { unsigned long t = millis(); while (fp.getImage() != FINGERPRINT_OK) if (millis() - t > 10000) return false; return fp.image2Tz(slot) == FINGERPRINT_OK; }
void enroll() {
  fp.getTemplateCount();
  int id = fp.templateCount + 1;
  beep(800, 200);
  if (!shot(1)) { beep(200, 600); return; }
  beep(1000, 100); while (fp.getImage() != FINGERPRINT_NOFINGER) {}          // убрали палец и приложили ещё раз
  if (shot(2) && fp.createModel() == FINGERPRINT_OK && fp.storeModel(id) == FINGERPRINT_OK) beep(1600, 500); else beep(200, 600);
}
void setup() {
  digitalWrite(7, HIGH); pinMode(7, OUTPUT); pinMode(4, INPUT_PULLUP);
  fp.begin(57600);
  if (!fp.verifyPassword()) for (;;) { beep(200, 200); delay(800); }         // датчик не отвечает
}
void loop() {
  if (digitalRead(4) == LOW) { if (!held) held = millis(); if (millis() - held > 3000) { enroll(); held = 0; } } else held = 0;
  if (fp.getImage() == FINGERPRINT_OK && fp.image2Tz() == FINGERPRINT_OK) {
    if (fp.fingerFastSearch() == FINGERPRINT_OK && fp.confidence > 60) { openTill = millis() + 4000; beep(1400, 100); } else beep(250, 300);
  }
  digitalWrite(7, (long)(openTill - millis()) > 0 ? LOW : HIGH);
}
` }],
    libs: ['Adafruit Fingerprint Sensor Library'],
    does: { k: 'door', by: 'LK1', power: 8 },
    tips: ['Кнопку записи спрячьте внутри: иначе любой добавит свой палец.'] },
  { id: 'signal-dvizhenie', name: 'Сигнализация для дачи', about: 'Движение или открытая дверь: сирена, вход по коду', cat: 'security', tags: ['охрана', 'дача'], level: 2, place: 'wall',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'PIR1', t: 'pir' }, { id: 'RS1', t: 'reed' }, { id: 'KEY1', t: 'keypad' }, { id: 'BZ1', t: 'buz' }, { id: 'PX1', t: 'ws-ring16' }, { id: 'PWR1', t: 'usb5v' }],
    logic: { vars: { s: '', arm: 0, t0: 0, al: 0 }, rules: [
      { on: 'KEY1.press', do: [{ if: "KEY1.key == '#'", do: [{ if: "s == '1357'", do: ['arm = !arm', 'al = 0', 't0 = now() + 20000'] }, "s = ''"], else: ['s = s + KEY1.key'] }] },
      { if: 'arm && now() > t0 && (PIR1.down || !RS1.down)', do: ['al = 1'] },
      { every: 300, do: [{ if: 'al', do: ['PX1.fill(255, 0, 0)', 'BZ1.tone(1200, 140)', 'wait(150)', 'PX1.fill(0, 0, 255)', 'BZ1.tone(2400, 140)'], else: ['PX1.bright = 0.1', { if: 'arm', do: ['PX1.fill(60, 30, 0)'], else: ['PX1.fill(0, 40, 0)'] }] }] }] },
    tips: ['После включения есть 20 секунд, чтобы выйти.'] },
  { id: 'lazer-rastyazhka', name: 'Лазерная растяжка', about: 'Пересекли луч: тревога, как в кино', cat: 'security', tags: ['охрана', 'игра', 'лазер'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'LS1', t: 'laser' }, { id: 'LDR1', t: 'ldr' }, { id: 'BZ1', t: 'buz' }, { id: 'D1', t: 'led5', p: { c: 'red', vf: 2 } }, { id: 'S1', t: 'btn' }, { id: 'PWR1', t: 'usb5v' }],
    logic: { vars: { al: 0, b: 50 }, setup: ['LS1.on = 1'], rules: [
      { every: 20, do: [{ if: 'LDR1.light < b', do: ['al = 1'] }] },
      { on: 'S1.press', do: ['al = 0', 'b = LDR1.light * 0.7'] },
      { every: 400, do: ['D1.on = al', { if: 'al', do: ['BZ1.tone(1900, 250)'] }] }] },
    tips: ['Фоторезистор в чёрной трубке 5 см: дневной свет не мешает.', 'Луч на уровне щиколотки, чтобы не попал в глаза. Зеркалами его можно провести вокруг комнаты.'] },
  { id: 'kamera-dver', name: 'Камера-глазок', about: 'Картинка с двери на странице в домашней сети', cat: 'security', tags: ['камера', 'дверь', 'wi-fi'], level: 2, place: 'wall',
    parts: [{ id: 'U1', t: 'esp32cam' }, { id: 'PWR1', t: 'usb5v' }],
    logic: { vars: { n: 0 }, rules: [
      { every: 1000, do: ['n = n + 1'] }], note: 'камеру симуляция не показывает' },
    code: [{ n: 'main.ino', lang: 'ino', about: 'ESP32-CAM: впишите имя и пароль Wi-Fi', s: `// Плата: AI Thinker ESP32-CAM, ядро esp32 3.x
#include <WiFi.h>
#include <ESPmDNS.h>
#include <WebServer.h>
#include "esp_camera.h"
const char *SSID = "имя сети", *PASS = "пароль";
WebServer web(80);
bool camera() {
  camera_config_t c = {};
  c.pin_d0 = 5; c.pin_d1 = 18; c.pin_d2 = 19; c.pin_d3 = 21; c.pin_d4 = 36; c.pin_d5 = 39; c.pin_d6 = 34; c.pin_d7 = 35;
  c.pin_xclk = 0; c.pin_pclk = 22; c.pin_vsync = 25; c.pin_href = 23; c.pin_sccb_sda = 26; c.pin_sccb_scl = 27; c.pin_pwdn = 32; c.pin_reset = -1;
  c.ledc_channel = LEDC_CHANNEL_0; c.ledc_timer = LEDC_TIMER_0; c.xclk_freq_hz = 20000000; c.pixel_format = PIXFORMAT_JPEG;
  c.frame_size = psramFound() ? FRAMESIZE_SVGA : FRAMESIZE_QVGA; c.jpeg_quality = 12; c.fb_count = psramFound() ? 2 : 1;
  c.fb_location = psramFound() ? CAMERA_FB_IN_PSRAM : CAMERA_FB_IN_DRAM; c.grab_mode = CAMERA_GRAB_LATEST;
  return esp_camera_init(&c) == ESP_OK;
}
void setup() {
  Serial.begin(115200);
  if (!camera()) { Serial.println("Камера не отвечает"); return; }
  WiFi.begin(SSID, PASS); while (WiFi.status() != WL_CONNECTED) { delay(500); Serial.print('.'); }
  MDNS.begin("glazok"); Serial.println(WiFi.localIP());                       // страница http://glazok.local
  web.on("/", [] { web.send(200, "text/html; charset=utf-8", "<meta name=viewport content='width=device-width'><title>Глазок</title><body style='margin:0;background:#111'><img id=i style='width:100%'><script>const i=document.getElementById('i');const n=()=>i.src='/jpg?'+Date.now();i.onload=()=>setTimeout(n,80);i.onerror=()=>setTimeout(n,1000);n()</script>"); });
  web.on("/jpg", [] { camera_fb_t *f = esp_camera_fb_get(); if (!f) { web.send(503, "text/plain", "no"); return; } web.send_P(200, "image/jpeg", (const char *)f->buf, f->len); esp_camera_fb_return(f); });
  web.begin();
}
void loop() { web.handleClient(); if (WiFi.status() != WL_CONNECTED) { WiFi.reconnect(); delay(3000); } }
` }],
    tips: ['Страница открыта всем в вашей сети и без пароля: наружу в интернет её не выставляйте.', 'Прошивается через переходник USB-TTL, на время прошивки IO0 соединяют с GND.'] },
  { id: 'velo-signal', name: 'Сигнализация для велосипеда', about: 'Тронули: пискнул, не отошли: сирена', cat: 'security', tags: ['велосипед', 'охрана'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'nano' }, { id: 'IMU1', t: 'mpu6050' }, { id: 'BZ1', t: 'buz' }, { id: 'IR1', t: 'irrx', use: 'пульт: включить и выключить' }, { id: 'D1', t: 'led5', p: { c: 'red', vf: 2 } }, { id: 'BAT1', t: 'lipo1000' }],
    logic: { vars: { arm: 1, n: 0, x: 0, y: 0, d: 0 }, rules: [
      { on: 'IR1.press', do: ['arm = !arm', 'n = 0', 'BZ1.tone(arm ? 1500 : 700, 150)'] },
      { every: 100, do: ['d = abs(IMU1.ax - x) + abs(IMU1.ay - y)', 'x = x * 0.9 + IMU1.ax * 0.1', 'y = y * 0.9 + IMU1.ay * 0.1', 'D1.on = arm && now() % 2000 < 60', { if: 'arm && d > 0.15', do: ['n = min(n + 3, 30)'], else: ['n = max(n - 0.2, 0)'] }, { if: 'n > 12', do: ['BZ1.tone(1500 + (now() / 2) % 1500, 90)'], else: [{ if: 'n > 2.9', do: ['BZ1.tone(2000, 30)'] }] }] }] } },
  { id: 'gps-treker', name: 'Путевой компьютер с GPS', about: 'Координаты, скорость и пройденный путь', cat: 'security', tags: ['gps', 'поход', 'авто'], level: 2, place: 'table',
    parts: [{ id: 'U1', t: 'esp32' }, { id: 'GPS1', t: 'gps' }, { id: 'OLED1', t: 'oled-sh1106' }, { id: 'BZ1', t: 'buz' }, { id: 'PWR1', t: 'usb5v' }],
    logic: { vars: { km: 0, v: 0 }, rules: [
      { every: 1000, do: ['v = GPS1.kmh > 2 && GPS1.sats > 3 ? GPS1.kmh : 0', 'km = km + v / 3600', "OLED1.big('{v:0}')", "OLED1.text(3, '{km:2} км  спутн. {GPS1.sats}')", "OLED1.text(3, '{GPS1.lat:5} {GPS1.lng:5}')"] }] },
    does: { k: 'measure', by: 'GPS1' } }
];
