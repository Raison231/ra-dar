// Электростатика: искры, заряд, ёмкость, удар статикой по плате. Формулы для сухого воздуха у земли; влажность учтена оценкой.
export const E0 = 8.854e-12, EPS = { air: 1, pla: 2.7, abs: 2.9, glass: 6, acryl: 3.2, wood: 2.5, paper: 3, pet: 3.2, ptfe: 2.1 };
// Напряжение пробоя воздушного промежутка, В. d в мм. Формула для однородного поля; у острия пробивает раньше
export const breakdown = (mm, { P = 1013, T = 20, tip = 0 } = {}) => { const s = .386 * P * .75006 / (273 + T) , d = Math.max(mm, .01) / 10; const V = (24.22 * s * d + 6.08 * Math.sqrt(s * d)) * 1000; return tip ? Math.min(V, 1000 * mm * 1.1 + 500) : V; };
export const gapFor = V => { let a = .01, b = 1000; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; breakdown(m) < V ? a = m : b = m; } return a; };
export const plates = (cm2, mm, mat = 'air') => E0 * (EPS[mat] || 1) * cm2 * 1e-4 / (mm / 1000), sphere = r => 4 * Math.PI * E0 * r, energy = (C, V) => C * V * V / 2;
// Шар генератора Ван де Граафа: потолок напряжения, заряд, энергия, время заряда током ленты
export function vanDeGraaff({ r = .1, uA = 2, hum = 40 }) { const E = 3e6 * .8 * (hum > 70 ? .5 : hum > 50 ? .75 : 1), V = E * r, C = sphere(r), Q = C * V; return { V, C, Q, J: energy(C, V), sec: Q / (uA * 1e-6), spark: gapFor(V), safe: energy(C, V) < .35, how: 'est' }; }
// Лента из двух материалов: чем дальше в ряду, тем сильнее заряд
export const TRIBO = ['стекло', 'нейлон', 'шерсть', 'шёлк', 'алюминий', 'бумага', 'хлопок', 'дерево', 'латекс', 'полиэстер', 'полистирол', 'полиэтилен', 'ПВХ', 'тефлон'];
export const tribo = (a, b) => { const i = TRIBO.indexOf(a), j = TRIBO.indexOf(b); return i < 0 || j < 0 ? null : { plus: i < j ? a : b, minus: i < j ? b : a, power: Math.abs(i - j) / (TRIBO.length - 1), how: 'est' }; };
// Сколько вольт набирает человек: по влажности и полу (оценка по справочнику ESD Association)
export const walk = ({ hum = 40, floor = 'carpet' } = {}) => { const k = { carpet: [35000, 1500], vinyl: [12000, 250], wood: [6000, 150] }[floor] || [12000, 250], x = Math.min(1, Math.max(0, (hum - 15) / 60)); return Math.round(k[0] * (k[1] / k[0]) ** x); };
// Стойкость деталей к удару с руки (модель человека: 100 пФ, 1,5 кОм), В
const HOLD = { mcu: 2000, mosfet: 500, bjt: 4000, led: 1500, load: 2000, driver: 2000, reg: 2000, servo: 4000, battery: 1e5, supply: 8000, motor: 1e5, resistor: 1e5, cap: 1e4, diode: 1e4, button: 15000, switch: 15000, pot: 1e4, relay: 15000, speaker: 1e4, node: 1e6, fuse: 1e6, heater: 1e6, solenoid: 1e5 };
export function esd(q, V) { const h = q.c?.drv === 'moskey' ? 4000 : HOLD[q.e?.m] ?? 2000, I = V / 1500; return { V, I, J: energy(1e-10, V), hold: h, ok: V < h, n: V < h ? `${q.n}: выдержит, запас ${Math.round(h / V * 10) / 10}`.replace('.', ',') : `${q.n}: может погибнуть или начать сбоить`, fix: 'Работайте с браслетом или коснитесь батареи перед пайкой. Открытые выводы корпуса защитите диодом TVS', how: 'est' }; }
// Сенсорная площадка: насколько палец меняет ёмкость сквозь стенку
export const touchPad = ({ cm2 = 2, mm = 2, mat = 'pla' }) => { const base = 15e-12, d = plates(Math.min(cm2, 1.5), mm, mat); return { pF: d * 1e12, pct: d / base * 100, ok: d / base > .03, how: 'est' }; };
