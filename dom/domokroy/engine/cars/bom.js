// Ведомости: спецификация, закупка с донором, раскрой труб и листов, провода, порядок сборки.
import { BASE, ENG, TUBE, STEEL, FIL, CUR, TYRE } from './catalog.js';
import { GR } from './parts.js';
import * as G from './geo.js';
export const MADE = { tube: 'Режем и гнём', plate: 'Лазер', weld: 'Сварка', print: '3D-печать', panel: '3D-печать', lam: 'Стеклопластик', turn: 'Токарь', buy: 'Купить', donor: 'С донора' };
export const donorPrice = { vaz2108: 900, vw: 2500, smart: 1300, civic: 3000, subaru: 2600, leaf: 6500, busa: 3600, cb500: 1200, scooter: 500, atv: 1100, yfz: 2800, wave: 4500, wave18: 11000 };
const carD = /^(Ступица|Тормозной диск|Суппорт|Полуось|Рулевая рейка|Радиатор|Топл|Бак|Педальный|Рычаг переключения|Аккумулятор|Батарея|Инвертор|Поворотный кулак|Стойка ступицы|Подушка мотора|Блок предохранителей|Приборы)/, bikeD = /^(Перо вилки|Траверса|Шток|Ось передняя|Тормозной диск|Суппорт|Радиатор|Приборка|Фара|Руль Ø22|Глушитель|Выпускной|Ступица|Поворотный кулак|Ось цельная|Водомёт|Вал водомёта|Трос поворота|Выпуск с водяным|Бак 50|Приборы|Аккумулятор|Звезда ведущая)/;
export const isDonor = (c, p) => c.base !== 'none' && c.parted !== 1 && p.k !== 'tube' && (p.engine || (['vaz2108', 'vw', 'smart', 'civic', 'subaru', 'leaf'].includes(c.base) ? carD : bikeD).test(p.n));
const bare = s => s.replace(/ [ЛП]$/, '');
export function bom(b) {
  const { c } = b, M = new Map(); for (const p of b.parts) { if (p.man) continue; const k = p.mark; let r = M.get(k); if (!r) M.set(k, r = { mark: k, g: p.g, st: p.st, n: bare(p.n), k: isDonor(c, p) || p.k === 'donor' ? 'donor' : p.k, q: 0, kg: 0, usd: 0, find: p.find, note: p.note, parts: [], one: p }); r.q++; r.kg += p.kg; r.parts.push(p); const own = c.prices?.[r.n]; r.usd += r.k === 'donor' && p.k !== 'donor' ? 0 : own ?? p.usd; if (own != null) r.own = 1; }
  const rows = [...M.values()].sort((a, d) => a.st - d.st || a.mark.localeCompare(d.mark, 'ru', { numeric: true })); if (c.base !== 'none' && c.parted !== 1) { const n = `Донор целиком: ${BASE[c.base].n}`; rows.push({ mark: 'Н1', g: 'donor', st: 98, n, k: 'buy', q: 1, kg: 0, usd: c.prices?.[n] ?? donorPrice[c.base] ?? 1500, own: c.prices?.[n] != null, find: BASE[c.base].n + ' на запчасти', note: 'Цена ориентировочная, проверьте объявления рядом с вами', parts: [] }); }
  b.ext.forEach(([n, kg, usd, find], i) => rows.push({ mark: 'Р' + (i + 1), g: 'ext', st: 99, n, k: 'buy', q: 1, kg, usd: c.prices?.[n] ?? usd, own: c.prices?.[n] != null, find, parts: [] })); return rows;
}
export function money(b, rows = bom(b)) { const g = {}; for (const r of rows) { const k = { tube: 'Трубы рамы', plate: 'Лазерная резка', weld: 'Сварные узлы', print: 'Пластик для печати', panel: 'Пластик для печати', lam: 'Стеклопластик', turn: 'Токарные детали', donor: 'Донор', buy: r.g === 'donor' ? 'Донор' : r.g === 'ext' ? 'Расходники' : 'Покупные узлы' }[r.k]; g[k] = (g[k] || 0) + r.usd; } return { g: Object.entries(g).filter(q => q[1] > .5).sort((a, d) => d[1] - a[1]), total: rows.reduce((s, r) => s + r.usd, 0) }; }
export const price = (c, usd) => { const [s, k] = CUR[c.cur] || CUR.GEL; return Math.round(usd * (c.rate || k)).toLocaleString('ru-RU') + ' ' + s; };
const Q = encodeURIComponent; export const links = f => f ? [['Google', 'https://www.google.com/search?q=' + Q(f + ' купить')], ['AliExpress', 'https://www.aliexpress.com/wholesale?SearchText=' + Q(f)], ['eBay', 'https://www.ebay.com/sch/i.html?_nkw=' + Q(f)]] : [];

// ---------- трубы ----------
export function tubes(b) { // марка, длина заготовки, таблица гибки, углы запила
  const M = new Map(); for (const p of b.parts) if (p.t && !p.t.sp) { let r = M.get(p.mark); if (!r) { const t = p.t, L = t.bp.len; M.set(p.mark, r = { mark: p.mark, n: bare(p.n), od: t.od, w: t.w, L: Math.round(L), cut: Math.round(L + 6), t, q: 0, ps: [], bends: t.bp.bends.map(q => ({ s: Math.round(q.s), rot: q.rot, ang: +q.ang.toFixed(1), r: Math.round(q.r) })), tail: Math.round(t.bp.tail), ends: [0, 1].map(e => { const j = t.main[e]; return j ? { to: b.parts.find(q => q.t === j.t)?.mark, ang: Math.round(j.ang), od: j.t.od } : null; }) }); } r.q++; r.ps.push(p); } return [...M.values()]; }
const ffd = (L, S, kerf) => { const B = []; for (const x of L.sort((a, b) => b.L - a.L)) { let h = B.find(q => q.left >= x.L + kerf); if (!h) { const s = x.L > S ? Math.ceil(x.L / 500) * 500 : S; B.push(h = { S: s, left: s, c: [] }); } h.c.push(x); h.left -= x.L + kerf; } return B; };
export function bars(b, S = 6000) { const M = {}; for (const r of tubes(b)) for (let i = 0; i < r.q; i++) (M[r.od + '×' + r.w] ||= []).push({ L: r.cut, m: r.mark }); for (const p of b.parts) (p.tubes || []).forEach((t, i) => (M[+t.od.toFixed(1) + '×' + t.w] ||= []).push({ L: Math.round(t.L + 6), m: p.mark + '.' + (i + 1) })); return Object.entries(M).map(([k, l]) => { const B = ffd(l, S, 3); return { k, bars: B, m: l.reduce((s, x) => s + x.L, 0) / 1000, use: l.reduce((s, x) => s + x.L, 0) / B.reduce((s, x) => s + x.S, 0) }; }).sort((a, b) => b.m - a.m); }
// ---------- листы: полочная раскладка ----------
export function nest(b, W = 2500, H = 1250, gap = 8) {
  const M = {}; for (const r of bom(b)) if (r.k === 'plate') { const f = r.one.flat; (M[f.mat + '|' + f.t] ||= []).push(...r.parts.map(() => ({ r, f }))); } const out = [];
  for (const [k, l] of Object.entries(M)) { const [mat, t] = k.split('|'), it = l.map(({ r, f }) => { const x = f.loops[0].map(p => p[0]), y = f.loops[0].map(p => p[1]), x0 = Math.min(...x), y0 = Math.min(...y), w = Math.max(...x) - x0, h = Math.max(...y) - y0, rot = h > w && h <= W || h > H; const L = f.loops.map(q => q.map(([a, c]) => rot ? [c - y0, w - (a - x0)] : [a - x0, c - y0])); return { mark: r.mark, w: rot ? h : w, h: rot ? w : h, L }; }).sort((a, b) => b.h - a.h || b.w - a.w), S = []; for (const p of it) { let ok = 0; for (const s of S) { for (const sh of s.sh) if (sh.x + p.w + gap <= W && p.h <= sh.h) { s.p.push({ ...p, x: sh.x, y: sh.y }); sh.x += p.w + gap; ok = 1; break; } if (ok) break; if (s.y + p.h + gap <= H) { s.sh.push({ x: gap + p.w + gap, y: s.y, h: p.h }); s.p.push({ ...p, x: gap, y: s.y }); s.y += p.h + gap; ok = 1; break; } } if (!ok) S.push({ sh: [{ x: gap * 2 + p.w, y: gap, h: p.h }], y: gap * 2 + p.h, p: [{ ...p, x: gap, y: gap }] }); } S.forEach((s, i) => out.push({ mat, t: +t, i: i + 1, W, H, p: s.p, used: s.y })); } return out;
}
// ---------- электрика ----------
export function wiring(b) {
  const { c } = b, E = ENG[c.eng], ev = E.ev, jet = c.type[0] === 'j', bike = ['moto', 'trike', 'quad'].includes(c.type), W = [], add = (n, a, z, mm, f, col) => W.push({ n, a, z, mm, f, col });
  add('Питание 12 В', 'Аккумулятор +', 'Блок предохранителей', bike ? 6 : 16, bike ? 30 : 80, 'красный'); add('Масса', 'Аккумулятор −', jet ? 'Общая шина массы' : 'Рама, точка у мотора', bike ? 6 : 16, 0, 'чёрный');
  if (!ev) { add('Стартер', 'Аккумулятор +', 'Втягивающее реле', bike ? 10 : 25, 0, 'красный'); add('Зажигание', 'Предохранитель F1', 'Замок, затем катушка или блок мотора', 1.5, 15, 'красно-синий'); add('Топливный насос', 'Реле K1', 'Насос в баке', 1.5, 10, 'розовый'); if (E.cool === 'water' && !jet) add('Вентилятор радиатора', 'Реле K2', 'Мотор вентилятора', 2.5, 20, 'красно-чёрный'); add('Датчик температуры', 'Блок цилиндров', 'MIGI Dash, вход T1', .5, 0, 'зелёный'); add('Датчик давления масла', 'Блок цилиндров', 'MIGI Dash, вход D2', .5, 0, 'серый'); add('Генератор, зарядка', 'Генератор', 'Аккумулятор +', bike ? 4 : 10, bike ? 20 : 60, 'коричневый'); }
  else { add('Силовая линия батареи', 'Батарея +', 'Контактор, контроллер мотора', E.kw > 40 ? 50 : 25, E.kw > 40 ? 350 : 150, 'оранжевый'); add('Фазы мотора, 3 шт.', 'Контроллер', 'Мотор', E.kw > 40 ? 50 : 25, 0, 'оранжевый'); add('Преобразователь 12 В', 'Батарея', 'Аккумулятор 12 В', 4, 20, 'красный'); add('Аварийный выключатель', 'Кнопка-грибок', 'Катушка контактора', 1, 3, 'жёлтый'); add('Педаль или ручка газа', 'Датчик Холла', 'Контроллер', .5, 0, 'бело-зелёный'); }
  if (jet) { add('Чека безопасности', 'Выключатель на руле', 'Зажигание', 1, 0, 'жёлтый'); add('Трюмная помпа', 'Предохранитель F6', 'Помпа с поплавком, мимо замка', 1.5, 7.5, 'коричнево-белый'); add('Ходовые огни', 'Предохранитель F4', 'Красный, зелёный и белый огни', .75, 5, 'серый'); }
  else { add('Ближний и дальний свет', 'Реле K3', 'Фары', 1.5, 15, 'бело-синий'); add('Габариты и стоп', 'Предохранитель F4', 'Задние фонари, датчик на педали', .75, 7.5, 'бело-красный'); add('Поворотники', 'Реле поворотов', 'Четыре указателя', .75, 7.5, 'сине-жёлтый'); add('Сигнал', 'Предохранитель F5', 'Кнопка на руле, сигнал', 1, 10, 'зелёно-чёрный'); }
  if (c.winch) add('Лебёдка', 'Аккумулятор +', 'Контактор лебёдки', 16, 100, 'красный'); add('Питание MIGI Dash', 'Предохранитель F3', 'Преобразователь 12 → 5 В', .5, 2, 'оранжевый'); if (!jet) add('Датчик скорости', 'Датчик Холла у ступицы', 'MIGI Dash, вход D4', .35, 0, 'бело-жёлтый'); return W;
}
export const DASH = [['ESP32 DevKit', 'мозг панели, Wi-Fi и Bluetooth', 'ESP32 DevKit V1', 1, 7], ['MCP2515 + TJA1050', 'чтение шины CAN донора или контроллера', 'MCP2515 CAN модуль', 1, 3], ['Преобразователь LM2596', '12 → 5 В', 'LM2596 модуль', 1, 2], ['Реле 4 канала, 5 В', 'вентилятор, насос, свет, запас', 'модуль реле 4 канала 5В', 1, 5], ['DS18B20 в гильзе', 'температура мотора', 'DS18B20 водонепроницаемый', 1, 2], ['Датчик Холла A3144', 'скорость по магниту на ступице', 'A3144 датчик холла', 1, 1], ['MPU6050', 'крен и предупреждение об опрокидывании', 'MPU6050 модуль', 1, 2], ['Дисплей TFT 2,8″ ILI9341', 'экран панели', 'ILI9341 2.8 TFT', 1, 9], ['Резисторы 100 и 22 кОм', 'делитель напряжения аккумулятора', 'набор резисторов', 1, 2]];
export const PINS = [['D4', 'датчик Холла, скорость', 'подтяжка 10 кОм к 3,3 В'], ['D5', 'температура DS18B20', 'подтяжка 4,7 кОм'], ['D34', 'напряжение 12 В через делитель 100k / 22k', 'не больше 3,3 В на входе'], ['D21 / D22', 'SDA / SCL для MPU6050', ''], ['D18 / D19 / D23', 'SPI: экран и MCP2515', 'общая шина'], ['D15 / D2', 'экран CS / DC', ''], ['D27', 'MCP2515 CS', ''], ['D25', 'реле вентилятора', 'включение при 95 °C, выключение при 88 °C'], ['D26', 'реле свободное', '']];
export const sketch = b => `// MIGI Dash для «${b.c.name}». ESP32, Arduino IDE.
// Библиотеки: OneWire, DallasTemperature, Adafruit_MPU6050, Adafruit_ILI9341.
// Черновик прошивки: на железе не проверялся. Сначала проверьте на столе без машины.
#include <OneWire.h>
#include <DallasTemperature.h>
#include <Adafruit_MPU6050.h>
#include <Adafruit_ILI9341.h>
const float WHEEL_M = ${(Math.PI * (b.d.rR || 300) * 2 / 1000 * .97).toFixed(3)};   // длина окружности заднего колеса, м
const float TILT_WARN = ${b.tilt ? Math.round(b.tilt * .6) : 25};      // градусы крена для предупреждения
const float FAN_ON = 95, FAN_OFF = 88;
const int MAGNETS = 1;
OneWire ow(5); DallasTemperature temp(&ow); Adafruit_MPU6050 mpu; Adafruit_ILI9341 tft(15, 2);
volatile uint32_t last = 0, period = 0;
void IRAM_ATTR hall() { uint32_t t = micros(); if (t - last > 8000) { period = t - last; last = t; } }
void setup() {
  Serial.begin(115200); pinMode(25, OUTPUT); digitalWrite(25, LOW); pinMode(4, INPUT_PULLUP);
  attachInterrupt(digitalPinToInterrupt(4), hall, FALLING);
  temp.begin(); temp.setWaitForConversion(false); temp.requestTemperatures(); mpu.begin(); tft.begin(); tft.setRotation(1); tft.fillScreen(ILI9341_BLACK);
}
void loop() {
  static uint32_t t0 = 0; if (millis() - t0 < 200) return; t0 = millis();
  noInterrupts(); uint32_t p = period, l = last; interrupts();
  float kmh = (micros() - l < 1500000 && p) ? WHEEL_M / MAGNETS / (p / 1e6) * 3.6 : 0;
  static float c = 0; static int n = 0; if (++n % 5 == 0) { float x = temp.getTempCByIndex(0); if (x > -50) c = x; temp.requestTemperatures(); }
  float v = analogReadMilliVolts(34) / 1000.0 * (100 + 22) / 22;
  sensors_event_t a, g, q; mpu.getEvent(&a, &g, &q);
  float roll = atan2(a.acceleration.x, a.acceleration.z) * 57.3;
  if (c > FAN_ON) digitalWrite(25, HIGH); if (c < FAN_OFF) digitalWrite(25, LOW);
  tft.setTextColor(ILI9341_WHITE, ILI9341_BLACK); tft.setTextSize(6); tft.setCursor(20, 30); tft.printf("%3.0f", kmh);
  tft.setTextSize(2); tft.setCursor(20, 120); tft.printf("T %3.0f C   %4.1f V  ", c, v);
  tft.setCursor(20, 160); tft.setTextColor(fabs(roll) > TILT_WARN ? ILI9341_RED : ILI9341_WHITE, ILI9341_BLACK); tft.printf("ROLL %4.0f ", roll);
}
`;
// ---------- сборка ----------
export function steps(b) {
  const { c } = b, E = ENG[c.eng], jet = c.type[0] === 'j', T = { frame: ['Рама', ['Соберите ровный стол или кондуктор, разметьте ось машины.', 'Прихватите трубы по порядку марок: сначала дуги и лонжероны, потом поперечины и раскосы.', 'Проверьте диагонали: разница слева и справа не больше 2 мм.', 'Варите короткими швами вразброс, чтобы рамку не повело. Ответственные швы делает аттестованный сварщик.']], tabs: ['Кронштейны и проушины', ['Приварите проушины с вставленными болтами: так отверстия останутся соосными.', 'Подгоните кронштейны мотора по реальному мотору, не по модели.']], susp: ['Подвеска', ['Запрессуйте втулки, соберите рычаги, затяните болты под нагрузкой, когда машина стоит.', 'Затяжка болтов 8.8: M8 25 Н·м, M10 49 Н·м, M12 85 Н·м.']], hub: ['Ступицы и тормоза', ['Запрессуйте подшипники через оправку за наружное кольцо.', 'Проверьте осевой люфт ступицы и биение диска.', 'Прокачайте тормоза от дальнего колеса к ближнему.']], wheel: ['Колёса', ['Затяните гайки крест-накрест, проверьте затяжку после первых 50 км.']], eng: [jet ? 'Мотор на ложе' : 'Мотор', [`Опустите мотор (${E.kg} кг) талью, закрепите через подушки.`, 'Проверьте зазор до труб: не меньше 15 мм с учётом качания.']], drive: ['Привод', b.d.links ? ['Выставьте звёзды в одной плоскости по линейке.', 'Прогиб цепи 25–35 мм посередине.', 'Закройте цепь кожухом.'] : jet ? ['Отцентруйте вал мотора и водомёта: перекос не больше 0,2 мм.', 'Загерметизируйте водовод.'] : ['Поставьте приводы, проверьте, что ШРУС не упирается в крайних точках хода подвески.']], steer: ['Управление', ['Соберите рейку или вилку, проверьте, что руль идёт от упора до упора без закусывания.', ...(jet ? [] : ['Выставьте схождение и развал по разделу «Расчёты».'])]], fluid: ['Питание и охлаждение', ['Топливный шланг ведите отдельно от выпуска и проводов.', 'Проверьте герметичность до первого пуска.']], elec: ['Электрика', ['Проложите жгут по раме в гофре, закрепите напечатанными хомутами.', 'Подключайте массу аккумулятора последней.']], cabin: [['buggy', 'super', 'tadpole', 'jetcar'].includes(c.type) ? 'Салон' : 'Посадка', ['Ремни крепите к поперечине рамы, не к креслу.', 'Проверьте обзор и доступ к педалям в шлеме.']], body: ['Корпус', c.fab === 'print' ? ['Соберите куски панелей на клей и болты M4 через готовые отверстия.', 'Прошпаклюйте стыки, загрунтуйте, покрасьте.', 'Для прочности приклейте с изнанки слой стеклоткани 200 г/м².'] : ['Снимите панели с матриц, обрежьте по кромке, просверлите крепёж.', 'Покрасьте и навесьте.']] };
  return GR.map(([g], i) => { const ps = b.parts.filter(p => p.g === g && !p.man); if (!ps.length) return null; const M = new Map(); ps.forEach(p => M.set(p.mark, { mark: p.mark, n: bare(p.n), q: (M.get(p.mark)?.q || 0) + 1 })); return { g, i, n: T[g][0], t: T[g][1], l: [...M.values()], ps }; }).filter(Boolean);
}
