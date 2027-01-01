// Как звучит мотор. Две части: записи рабочих тактов (loop) и «звуковая коробка» (Box), которая решает, что слышно сейчас.
// Звук не повторяет обороты расчёта один к одному: на отсечке и на последней передаче он успокаивается, иначе ревёт.
import { cl, mix, sm, rng, filt } from './dsp.js';
// at: вспышки в долях рабочего цикла (два оборота), пара [место, сила]; top: самые высокие слышимые обороты; body: окраска корпуса и выхлопа [Гц, дБ]; lp: яркость; sub: низ; air: шум впуска
const E4 = [[0, 1], [.25, .96], [.5, 1], [.75, .95]];
export const TONE = {
  gx390: { n: 'одноцилиндровый, ровный стук', at: [[0, 1]], top: 2900, body: [[110, 5], [420, 3]], lp: 900, sub: .5, air: .16, v: .9, tau: .17 },
  gy6: { n: 'скутер', at: [[0, 1]], top: 4700, body: [[170, 4], [650, 3]], lp: 1100, sub: .4, air: .14, v: .75, tau: .26 },
  zs250: { n: 'квадроцикл', at: [[0, 1]], top: 4300, body: [[135, 5], [520, 3]], lp: 1100, sub: .5, air: .16, v: .85, tau: .21 },
  yfz450: { n: 'спортивный одноцилиндровый', at: [[0, 1]], top: 5400, body: [[125, 6], [480, 4]], lp: 1350, sub: .55, air: .18, v: .9, tau: .24 },
  cb500: { n: 'рядная двойка', at: [[0, 1], [.25, .9]], top: 5600, body: [[150, 4], [560, 3]], lp: 1250, sub: .4, air: .13, v: .8, tau: .15 },
  vtw: { n: 'V-образная двойка, неровный рокот', at: [[0, 1], [.428, .86]], top: 3900, body: [[85, 6], [300, 4]], lp: 850, sub: .6, air: .1, v: .95, tau: .11 },
  busa: { n: 'четвёрка спортбайка', at: E4, top: 6900, body: [[210, 3], [780, 4]], lp: 1700, sub: .25, air: .12, v: .72, tau: .24 },
  smart: { n: 'три цилиндра, тёплый', at: [[0, 1], [.333, .9], [.667, .96]], top: 4000, body: [[120, 4], [430, 3]], lp: 950, sub: .4, air: .15, v: .75, tau: .17 },
  vaz83: { n: 'карбюраторная четвёрка', at: [[0, 1], [.252, .86], [.5, .95], [.747, .88]], top: 3900, body: [[115, 5], [380, 4]], lp: 950, sub: .45, air: .17, v: .8, tau: .19 },
  vaz126: { n: 'четвёрка 16 клапанов', at: E4, top: 4100, body: [[130, 4], [460, 3]], lp: 1050, sub: .4, air: .13, v: .76, tau: .2 },
  k20: { n: 'оборотистая четвёрка', at: E4, top: 5000, body: [[155, 4], [620, 4]], lp: 1400, sub: .35, air: .14, v: .76, tau: .2 },
  vw16: { n: 'оппозитная, воздушная', at: [[0, 1], [.235, .7], [.5, .95], [.765, .68]], top: 3300, body: [[95, 5], [340, 5]], lp: 1000, sub: .45, air: .24, v: .82, tau: .15 },
  ej25: { n: 'оппозитная, с бульканьем', at: [[0, 1], [.272, .6], [.5, .94], [.772, .56]], top: 3800, body: [[90, 6], [290, 4]], lp: 950, sub: .55, air: .12, v: .85, tau: .15 },
  tr1: { n: 'водомётная тройка', at: [[0, 1], [.333, .94], [.667, .97]], top: 4500, body: [[140, 4], [520, 2]], lp: 900, sub: .4, air: .2, v: .7, tau: .18 },
  svho: { n: 'водомётная четвёрка с наддувом', at: E4, top: 4700, body: [[120, 5], [400, 3]], lp: 950, sub: .45, air: .2, v: .75, tau: .18 },
  qs138: { n: 'электромотор с цепью', ev: 1, hz: 330, v: .55 }, leaf: { n: 'электромотор с редуктором', ev: 1, hz: 400, v: .5 }, ejet: { n: 'электроводомёт', ev: 1, hz: 260, v: .5 },
};
export const toneOf = e => TONE[e?.id] || (e?.ev ? TONE.leaf : TONE.vaz126);
// Кольцо рабочих тактов на оборотах rpm: соседние такты чуть разные, поэтому повтор не слышен. → { a: Float32Array, rpm }
export function loop(T, rpm, sr, sec = 1.5, seed = 7) {
  const R = rng(seed), cyc = Math.max(8, Math.round(sec * rpm / 120)), N = Math.round(cyc * 120 / rpm * sr), L = N / cyc, a = new Float32Array(N), tau = T.tau * L, rise = Math.max(3, L * .012), len = Math.min(N, tau * 6 | 0); let n1 = 0;
  for (let c = 0; c < cyc; c++) for (const [p, v] of T.at) { const at = (c + p + (R() - .5) * .006) * L, o = Math.round(at), k = v * (.9 + R() * .2); for (let i = 0; i < len; i++) { const e = i < rise ? .5 - .5 * Math.cos(Math.PI * i / rise) : Math.exp(-(i - rise) / tau); n1 += ((R() * 2 - 1) - n1) * .35; a[(o + i + N) % N] += k * e * (1 + n1 * T.air * 3) * Math.cos(Math.PI * .9 * Math.min(1, i / tau / 2.4)); } }
  for (let c = 0; c < N; c++) a[c] += T.sub * .5 * Math.sin(2 * Math.PI * c / L * T.at.length);
  const q = 1 - Math.exp(-2 * Math.PI * 420 / sr); let w = a[N - 1]; for (let k = 0; k < 2; k++) for (let i = 0; i < N; i++) { w += (a[i] - w) * q; if (k) a[i] = a[i] - .9 * w; } /* низ ниже 400 Гц тише: на телефоне его не слышно, в наушниках он гудит */
  let m = 0; for (const x of a) m += x; m /= N; let s = 0; for (let i = 0; i < N; i++) { a[i] = Math.tanh((a[i] - m) * .8); s += a[i] ** 2; } s = Math.sqrt(s / N); for (let i = 0; i < N; i++) a[i] *= .2 / s; return { a, rpm: 120 * sr * cyc / N };
}
// Три записи: холостые, середина, верх
export const LAYERS = (T, idle) => [idle * 1.05, Math.sqrt(idle * T.top), T.top * .92];
// Вес каждой записи на этих оборотах: соседние плавно сменяют друг друга
export function weights(refs, rpm) { const l = Math.log(rpm), w = refs.map(() => 0); let i = 0; while (i < refs.length - 2 && rpm > refs[i + 1]) i++; const t = sm(0, 1, (l - Math.log(refs[i])) / (Math.log(refs[i + 1]) - Math.log(refs[i]))); w[i] = Math.cos(t * Math.PI / 2); w[i + 1] = Math.sin(t * Math.PI / 2); return w; }
// Ступени для моторов без коробки (вариатор): доля наибольшей скорости, где слышно переключение
const STEPS = [.2, .4, .63];
export class Box {
  constructor(eng, { vtop = 20, jet = 0 } = {}) { Object.assign(this, { e: eng, T: toneOf(eng), vtop: Math.max(6, vtop), jet, g: 0, cut: 0, calm: 0, hold: 0, acc: 0, v: null, rpm: 0, load: 0, vol: 0, br: 0, big: 0, tired: 0 }); this.idle = eng.ev ? 0 : eng.idle || 900; this.rpm = this.idle; this.n = jet || eng.ev ? 1 : eng.cvt || (eng.g?.length || 1) < 2 ? STEPS.length + 1 : eng.g.length; this.virt = this.n > 1 && (eng.cvt || (eng.g?.length || 1) < 2); }
  // s: { v м/с, thr 0..1, rpm, gear, rev, air }. Пассажиру хватает v: остальное оценивается
  tick(s, dt) {
    dt = cl(dt, .001, .1); const e = this.e, T = this.T, v = Math.abs(s.v || 0), a = this.v == null ? 0 : (v - this.v) / dt; this.v = v; this.acc += (a - this.acc) * (1 - Math.exp(-dt * 3)); const guess = s.rpm == null, thr = s.thr != null ? cl(s.thr) : v < .4 ? 0 : cl(.35 + this.acc * .3); const u = v / this.vtop;
    let g = this.g, x; if (this.virt || guess && this.n > 1) { const S = this.virt ? STEPS : Array.from({ length: this.n - 1 }, (_, i) => ((i + 1) / this.n) ** 1.25); while (g < S.length && u > S[g] * (.86 + .14 * thr) + .012) g++; while (g > 0 && u < S[g - 1] * (.86 + .14 * thr) - .05) g--; const lo = g ? S[g - 1] : 0, hi = g < S.length ? S[g] : 1; x = g ? .5 + .38 * cl((u - lo) / (hi - lo)) : .3 * thr + .6 * cl(u / hi); if (u < .01) x = .28 * thr; } else if (this.n === 1 || guess) { g = 0; x = e.ev ? cl(u) : cl(.62 * u + .2 * thr); } else { g = s.gear || 0; x = cl((s.rpm - this.idle) / (e.max - this.idle)); }
    if (g !== this.g) { this.cut = g > this.g ? .16 : .1; this.g = g; } this.cut = Math.max(0, this.cut - dt);
    // Скорость устоялась: «повышенная передача», тише и ниже. Нажал сильнее или разгоняется: мотор снова слышен
    const kick = thr - (this.th0 ?? thr); this.th0 = (this.th0 ?? thr) + kick * (1 - Math.exp(-dt * 1.2)); this.hold = v > 2.5 && Math.abs(this.acc) < (this.calm > .5 ? 1.1 : .75) && kick < .3 ? this.hold + dt : Math.max(0, this.hold - dt * 4); if (this.hold > 1.3 && this.big !== 1) { this.big = 1; if (this.n > 1) this.cut = .16; } if (this.hold < .3) this.big = 0; this.calm += ((this.big ? 1 : 0) - this.calm) * (1 - Math.exp(-dt * (this.big ? .9 : 2.6)));
    // Долгий газ не должен утомлять: через несколько секунд мотор отходит на второй план
    this.tired = cl(this.tired + (thr > .45 ? dt / 9 : -dt / 2.5)); const tr = sm(.3, 1, this.tired);
    // Верх сжат: последние обороты не поднимают тон
    const y = (x < .6 ? x : .6 + .25 * (1 - Math.exp(-(x - .6) / .25))) * mix(1, .66, this.calm) * (1 - .1 * tr), top = T.ev ? T.hz : T.top, want = T.ev ? y * top : this.idle + (top - this.idle) * y / .8; this.rpm += (want - this.rpm) * (1 - Math.exp(-dt * (T.ev ? 8 : this.cut > 0 ? 16 : 9)));
    const ld = this.cut > 0 ? .1 : thr; this.load += (ld - this.load) * (1 - Math.exp(-dt * (ld < this.load ? 14 : 7))); const k = T.ev ? .15 + .85 * cl(v / 9) : 1, V = T.ev ? k * (.35 + .65 * this.load) * (v > .2 || thr > .05 ? 1 : 0) : .34 + .2 * y + .46 * this.load; this.vol = V * mix(1, .5, this.calm) * (1 - .4 * tr * (1 - .6 * this.calm)); this.br = cl(.15 + .45 * y + .55 * this.load * mix(1, .45, this.calm)) * (1 - .25 * tr); return this;
  }
}
// Шины, ветер и вода: мягкий шум с потолком громкости
const ROLL = { asphalt: [330, .55], concrete: [380, .55], dirt: [520, .8], gravel: [900, .95], sand: [430, .6], grass: [620, .6], snow: [480, .6], ice: [700, .35], rock: [560, .85], salt: [500, .6], lava: [600, .8], mud: [300, .7], water: [480, 1] };
export const roll = (s, v) => { const [f, k] = ROLL[s] || ROLL.dirt; return { f: f * (1 + Math.min(.5, v * .012)), v: k * .075 * v / (v + 11) }; };
