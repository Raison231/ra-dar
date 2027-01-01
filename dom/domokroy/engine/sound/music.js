// Фоновая музыка: сочиняется на ходу, каждый раз новая. compose(настроение, зерно) → { bpm, len, ev: [{ t, i, m, v, d, p }] }
// t секунды, i инструмент, m нота MIDI, v сила, d длина, p место слева-справа. Без страницы, одно зерно даёт одну и ту же пьесу
import { rng, cl } from './dsp.js';
const MAJ = [0, 2, 4, 5, 7, 9, 11], LYD = [0, 2, 4, 6, 7, 9, 11], MIN = [0, 2, 3, 5, 7, 8, 10], DOR = [0, 2, 3, 5, 7, 9, 10], MIX = [0, 2, 4, 5, 7, 9, 10];
// key: тоники на выбор, pr: гармонии на выбор (ступени лада), lead: кто ведёт мелодию, low/hi: границы мелодии, den: как часто, g: громкость настроения
export const MOODS = {
  morning: { n: 'Утро', g: .42, bpm: [66, 74], sc: MAJ, key: [60, 62, 65], pr: [[0, 4, 5, 3], [0, 2, 3, 0], [3, 0, 4, 5]], lead: ['kal', 'keys'], den: .5, pad: .8, arp: 'kal', arpV: .35, bass: .4 },
  day: { n: 'День', g: .45, bpm: [74, 82], sc: LYD, key: [55, 60, 62], pr: [[0, 1, 0, 5], [0, 4, 1, 0], [5, 1, 0, 4]], lead: ['keys', 'kal', 'flute'], den: .55, pad: .6, arp: 'kal', arpV: .4, bass: .55 },
  evening: { n: 'Вечер', g: .45, bpm: [60, 68], sc: MAJ, key: [53, 57, 58], pr: [[0, 5, 1, 4], [3, 2, 1, 0], [5, 3, 0, 4]], lead: ['keys', 'flute'], den: .45, pad: .9, arp: 'keys', arpV: .28, bass: .5 },
  night: { n: 'Ночь', g: .6, bpm: [50, 56], sc: DOR, key: [50, 52, 57], pr: [[0, 3, 0, 6], [0, 5, 3, 0], [0, 2, 3, 6]], lead: ['bell', 'keys'], den: .3, pad: 1, arp: null, bass: .35 },
  rain: { n: 'Дождь', g: .42, bpm: [56, 62], sc: DOR, key: [57, 52, 59], pr: [[0, 6, 3, 0], [0, 2, 6, 3], [3, 0, 6, 0]], lead: ['keys'], den: .5, pad: .8, arp: 'keys', arpV: .25, bass: .4 },
  snow: { n: 'Снег', g: .55, bpm: [56, 62], sc: LYD, key: [62, 65, 60], pr: [[0, 1, 0, 1], [0, 4, 5, 1], [5, 0, 1, 0]], lead: ['bell', 'kal'], den: .4, pad: .9, arp: 'bell', arpV: .2, bass: .3 },
  deep: { n: 'Под землёй', g: .85, bpm: [42, 48], sc: MIN, key: [45, 47, 50], pr: [[0, 0, 5, 0], [0, 3, 0, 6], [0, 5, 3, 0]], lead: ['bell', 'flute'], den: .2, pad: 1.1, arp: null, bass: .8, dark: 1 },
  ride: { n: 'Дорога', g: .65, bpm: [88, 98], sc: MIX, key: [52, 55, 57], pr: [[0, 6, 3, 0], [0, 4, 6, 3], [5, 3, 0, 6]], lead: ['keys', 'kal'], den: .4, pad: .55, arp: 'pluck', arpV: .5, bass: .85, beat: 1 },
  build: { n: 'Стройка', g: .55, bpm: [80, 88], sc: MAJ, key: [60, 55, 58], pr: [[0, 3, 0, 4], [0, 5, 3, 4], [3, 4, 0, 0]], lead: ['pluck', 'kal'], den: .5, pad: .45, arp: 'pluck', arpV: .38, bass: .6, beat: .45 },
  danger: { n: 'Тревога', g: .8, bpm: [72, 78], sc: MIN, key: [45, 48, 43], pr: [[0, 5, 0, 5], [0, 6, 5, 0], [0, 0, 3, 5]], lead: ['bell'], den: .22, pad: .9, arp: null, bass: 1, beat: .7, dark: 1 },
};
const RHY = [[0, 1, 1.5, 3], [0, .5, 1, 2.5], [0, 1.5, 2, 3], [.5, 1, 2, 3.5], [0, 2, 2.5], [0, 1, 2, 3], [0, 3]];
export function compose(mood, seed = 1, { bars = 32 } = {}) {
  const M = MOODS[mood] || MOODS.day, R = rng(seed * 7919 + mood.length * 31), pick = a => a[R() * a.length | 0], bpm = M.bpm[0] + R() * (M.bpm[1] - M.bpm[0]), B = 60 / bpm, root = pick(M.key), pr = pick(M.pr), lead = pick(M.lead), ev = [], sc = M.sc;
  const deg = (d, base = root) => base + sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7), add = (beat, i, m, v, d, p = 0) => { if (v > .01) ev.push({ t: Math.max(0, beat * B + (R() - .5) * .018), i, m, v: v * (.86 + R() * .22), d: d * B, p }); };
  const fold = (m, lo, hi) => { while (m < lo) m += 12; while (m > hi) m -= 12; return m; }, lo = M.dark ? 57 : 65, hi = M.dark ? 76 : 86;
  // Мотив: четыре коротких хода по ладу, потом с изменениями. Так мелодия узнаётся, а не блуждает
  const motif = () => { let d = pick([0, 2, 4]); return pick(RHY).map(t => { const q = [t, d]; d += pick([-2, -1, -1, 1, 1, 2, 3]); d = cl(d, -2, 8); return q; }); }, A = motif(), C = motif(), arpP = pick([[0, 2, 1, 2], [0, 1, 2, 3], [0, 2, 3, 1], [2, 1, 0, 1]]), half = R() < .5;
  let prev = null; for (let b = 0; b < bars; b++) {
    const t = b * 4, sec = Math.floor(b / 8), end = b >= bars - 4, d0 = pr[(b >> 1) % 4], ch = [d0, d0 + 2, d0 + 4, d0 + 6], intro = b < 4, full = !intro && !end;
    if (b % 2 === 0) { // аккорд на два такта, голоса двигаются на ближайшие ноты
      const V = ch.slice(0, M.dark ? 3 : 4).map((d, i) => { let m = fold(deg(d), 50, 71); if (prev?.[i] != null) for (const k of [m - 12, m + 12]) if (Math.abs(k - prev[i]) < Math.abs(m - prev[i]) && k > 47 && k < 74) m = k; return m; }); prev = V; V.forEach((m, i) => add(t, 'pad', m, M.pad * .3, 9, (i - 1.5) * .3)); add(t, 'bass', fold(deg(d0), 33, 45), M.bass * (intro ? .5 : 1) * .6, 6); if (M.beat && full) { add(t + 2.5, 'bass', fold(deg(d0), 33, 45), M.bass * .32, 1.5); add(t + 4, 'bass', fold(deg(d0 + 4), 33, 47), M.bass * .36, 3); } }
    if (M.arp && !intro && sec % 2 === (half ? 0 : 1) | sec === 2 && !end) for (let k = 0; k < (M.beat ? 8 : 4); k++) if (R() < .86) add(t + k * (M.beat ? .5 : 1), M.arp, fold(deg(ch[arpP[k % 4]]), 62, 81), M.arpV * .45 * (k % 4 ? .75 : 1), 1, k % 2 ? .35 : -.35);
    const Q = b % 8; if (!end && b > 1 && R() < M.den * (Q < 2 || Q === 4 || Q === 5 ? 1.5 : .55)) { const m0 = Q >= 4 && Q < 6 ? C : A, sh = Q === 5 || Q === 1 ? pick([0, 0, 1, -1]) : 0; m0.forEach(([q, d], i) => { if (i && R() < .14) return; const strong = q % 2 === 0, n = strong && !ch.some(c => (c - d - sh) % 7 === 0) ? ch.reduce((a, c) => { const k = c + 7 * Math.round((d + sh - c) / 7); return Math.abs(k - d - sh) < Math.abs(a - d - sh) ? k : a; }, 99) : d + sh; add(t + q, lead, fold(deg(n, root + 12), lo, hi), .5 * (strong ? 1 : .8), 2, .12); }); }
    if (M.beat && full && b >= 8) { add(t, 'kick', 36, .5 * M.beat, .5); add(t + 2, 'kick', 36, .34 * M.beat, .5); for (let k = 0; k < 8; k++) if (!M.dark) add(t + k * .5 + (k % 2 ? .05 : 0), 'shake', 60, (k % 2 ? .2 : .1) * M.beat, .2, .25); }
  }
  add(bars * 4, 'pad', fold(deg(pr[0]), 50, 65), M.pad * .3, 8); add(bars * 4, 'keys', fold(deg(pr[0], root + 12), lo, hi), .3, 4); ev.sort((a, b) => a.t - b.t);
  // Две ноты в полутоне друг от друга в один миг режут слух: тихую убираем
  const TN = e => !['pad', 'bass', 'kick', 'shake'].includes(e.i), drop = new Set(); ev.forEach((a, i) => { if (TN(a)) for (let j = i + 1; j < ev.length && ev[j].t - a.t < .12; j++) if (TN(ev[j]) && Math.abs(ev[j].m - a.m) === 1) drop.add(ev[j].v < a.v ? ev[j] : a); });
  return { mood, bpm, len: bars * 4 * B + 8, lead, root, sc, ev: ev.filter(e => !drop.has(e)) };
}
// Инструменты: одна нота каждого, остальные высоты получаются скоростью. hz ноты-образца, f(i, sr) → отсчёт
const S = Math.sin, W = 2 * Math.PI, ex = Math.exp;
export const INST = {
  keys: { m: 67, sec: 3.2, v: .3, f(t, w) { const a = Math.min(1, t / .006); return a * (S(w * t + .9 * ex(-t * 7) * S(w * 2 * t)) * ex(-t * 1.5) + .24 * S(w * 2.003 * t) * ex(-t * 2.6) + .07 * S(w * 3.01 * t) * ex(-t * 4.5)); } },
  kal: { m: 74, sec: 1.8, v: .26, f(t, w) { return Math.min(1, t / .003) * (S(w * t) * ex(-t * 3.2) + .2 * S(w * 2.76 * t) * ex(-t * 11) + .08 * S(w * 5.4 * t) * ex(-t * 24)); } },
  pluck: { m: 69, sec: 1.1, v: .25, f(t, w) { return Math.min(1, t / .004) * (S(w * t) * ex(-t * 5) + .34 * S(2 * w * t) * ex(-t * 8) + .15 * S(3 * w * t) * ex(-t * 12) + .06 * S(4 * w * t) * ex(-t * 17)); } },
  bell: { m: 81, sec: 4, v: .16, f(t, w) { return Math.min(1, t / .005) * (S(w * t) * ex(-t * 1.1) + .3 * S(w * 2.01 * t) * ex(-t * 1.9) + .1 * S(w * 3.9 * t) * ex(-t * 5)); } },
  flute: { m: 74, sec: 2.6, v: .11, f(t, w) { const a = Math.min(1, t / .16) ** 1.5 * Math.min(1, Math.max(0, (2.6 - t) / 1.5)) ** 1.6, p = w * t + .035 * w / 30 * S(W * 4.7 * t) * Math.min(1, t); return a * (S(p) + .16 * S(2 * p) + .04 * S(3 * p)); } },
  pad: { m: 60, sec: 8.5, v: .2, f(t, w) { const a = Math.sin(Math.PI / 2 * Math.min(1, t / 2.4)) ** 2 * Math.cos(Math.PI / 2 * Math.max(0, Math.min(1, (t - 4.8) / 3.7))) ** 2; let s = 0; for (const [k, v] of [[.9975, .5], [1.0025, .5], [2.003, .2], [1.998, .14], [3.004, .06]]) s += v * S(w * k * t + k * 9); return a * s * (.92 + .08 * S(W * .31 * t)); } },
  bass: { m: 40, sec: 3, v: .42, f(t, w) { return Math.min(1, t / .03) * (S(w * t) * ex(-t * 1.1) + .35 * S(2 * w * t) * ex(-t * 1.9) + .12 * S(3 * w * t) * ex(-t * 3)); } },
  kick: { m: 36, sec: .35, v: .5, f(t) { return Math.min(1, t / .004) * S(W * (52 * t + 1.5 * (1 - ex(-t * 32)))) * ex(-t * 13); } },
  shake: { m: 60, sec: .16, v: .16, f(t, w, r) { return Math.min(1, t / .018) * r * ex(-t * 34); } },
};
export const hz = m => 440 * 2 ** ((m - 69) / 12);
// Считает ноту кусками, чтобы не дёргать игру: job(мс) → true, когда готово
export function voice(k, sr) { const q = INST[k], n = q.sec * sr | 0, a = new Float32Array(n), w = W * hz(q.m), R = rng(k.length * 99); let i = 0, l = 0; const end = .03 * sr; return { a, job(ms) { const t0 = performance.now(); while (i < n) { const e = Math.min(n, i + 512); for (; i < e; i++) { const r = R() * 2 - 1, h = r - l; l = r; a[i] = q.v * q.f(i / sr, w, h) * Math.min(1, (n - i) / end); } if (performance.now() - t0 > ms) return i >= n; } return true; } }; }
// Какое настроение сейчас. s: { mode, deep, ride, hour, wx, place, danger }
export function moodOf(s) { if (s.danger) return 'danger'; if (s.deep) return 'deep'; if (s.ride) return 'ride'; if (s.mode === 'god') return 'build'; const h = s.hour; if (s.wx === 'rain') return 'rain'; const night = h < 5 || h >= 20.6; if (night) return 'night'; if (s.wx === 'snow' || s.winter) return h >= 17.5 ? 'evening' : 'snow'; return h < 9 ? 'morning' : h < 17.5 ? 'day' : 'evening'; }
