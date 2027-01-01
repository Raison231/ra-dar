// Провода постоянного тока: машины, приборы, участок. Всё в обе стороны, если не сказано, что минус идёт по кузову.
import { ampOf } from './sim.js';
export const MM2 = [.22, .35, .5, .75, 1, 1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70], FUSE = [1, 2, 3, 5, 7.5, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100, 125, 150, 200, 250, 300];
const AL = { cu: .0175, al: .0285, cca: .0265 }, TM = { auto: 105, pvc: 70, sil: 180, home: 70 }, KA = { .22: 24, .35: 22, .5: 20, .75: 18, 1: 17, 1.5: 15, 2.5: 13, 4: 11, 6: 9, 10: 7, 16: 5, 25: 3, 35: 2, 50: 1, 70: 0 };
// Длительный ток: таблица для ПВХ в пучке при 30 °C, поправка на изоляцию и жару
export const izOf = (mm2, { kind = 'auto', T = 30, mat = 'cu' } = {}) => ampOf(mm2) * Math.sqrt(Math.max(0, TM[kind] - T) / (TM[kind] - 30)) * (kind === 'sil' ? 1.5 : 1) * (mat === 'cu' ? 1 : .78);
export function cable({ I, len, mm2, v = 12, mat = 'cu', T = 30, kind = 'auto', back = 1 }) {
  const iz = izOf(mm2, { kind, T, mat }), tw = T + (TM[kind] - T) * (I / iz) ** 2 * .75, r = AL[mat] * (1 + .0039 * (Math.min(tw, TM[kind]) - 20)) * len / 1000 * (back ? 2 : 1) / mm2, drop = I * r; return { r, drop, dropPct: drop / v * 100, tWire: tw, imax: iz, ok: I <= iz, loss: I * drop, how: 'calc', howT: 'est' };
}
export function fuseFor({ I, mm2, kind = 'auto', T = 30, start = 1 }) { const iz = izOf(mm2, { kind, T }), a = FUSE.find(x => x >= I * 1.25 * Math.max(1, start)) ?? FUSE[FUSE.length - 1]; return { a, ok: a <= iz * 1.05, iz }; }
export function pickWire({ I, len, v = 12, dropPct = 3, kind = 'auto', T = 30, mat = 'cu', back = 1, start = 1, short = 0 }) {
  // short: секундный ток (стартер, лебёдка рывком): нагрев по трети тока, предохранитель на линию не ставят
  for (const mm2 of MM2) { const c = cable({ I, len, mm2, v, mat, T, kind, back }), f = fuseFor({ I, mm2, kind, T, start }); if ((c.ok || short && I * .33 <= c.imax) && c.dropPct <= dropPct && (f.ok || short)) return { mm2, awg: KA[mm2], drop: c.drop, dropPct: c.dropPct, tWire: short ? null : c.tWire, fuse: short ? null : f.a, by: cable({ I, len, mm2: MM2[Math.max(0, MM2.indexOf(mm2) - 1)], v, mat, T, kind, back }).dropPct > dropPct ? 'просадка' : 'нагрев', how: 'calc' }; } return { mm2: null, fuse: null, why: 'Нужен провод толще 70 мм² или выше напряжение' };
}
// Жгут: потребители → сечение, предохранитель, просадка; итог по источнику
export function harness(L, { v = 13.8, kind = 'auto', T = 60, back = 0, dropPct = 3, src = 0 } = {}) { const lines = L.map(x => ({ ...x, ...pickWire({ I: x.I ?? x.w / v, len: x.len, v, kind, T, back, dropPct: x.dropPct ?? dropPct, start: x.start || 1, short: x.short }), I: x.I ?? x.w / v })), sum = lines.reduce((s, x) => s + x.I * (x.duty ?? 1), 0), peak = lines.reduce((s, x) => s + x.I, 0); return Object.assign(lines, { sum, peak, ok: !src || sum <= src, note: src && sum > src ? `Потребители берут ${Math.round(sum)} А, а источник даёт ${src} А: аккумулятор будет разряжаться` : '' }); }
