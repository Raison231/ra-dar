// Звуки сюжета: перезвон, мяу, салют. Всё из генератора, файлов нет
import { Steps } from '../walk/sound.js';
export class Sound extends Steps {
  tone(f, l, v, { at = 0, type = 'sine', to, pan } = {}) { const c = this.c; if (!c || !this.on || c.state !== 'running') return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + l); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.0006, t + l); let e = o.connect(g); if (pan != null && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); e = g.connect(p); } e.connect(c.destination); o.start(t); o.stop(t + l + .05); }
  light(n = 0) { const k = [523, 587, 659, 784, 880, 1047][n % 6]; this.tone(k, 1.3, .12); this.tone(k * 2, .9, .04, { at: .05 }); this.tone(k * 1.5, 1.1, .05, { at: .12 }); }
  yes() { this.tone(659, .25, .1); this.tone(988, .5, .1, { at: .11 }); }
  no() { this.tone(280, .3, .08, { to: 210 }); }
  meow(v = 1, pan = 0) { for (const [k, q] of [[1, .07], [2, .03]]) { this.tone(520 * k, .16, q * v, { to: 820 * k, type: 'triangle', pan }); this.tone(820 * k, .34, q * v, { at: .14, to: 430 * k, type: 'triangle', pan }); } }
  purr() { for (let i = 0; i < 9; i++) this.hit(90, 2, .09, .18, i * .11); }
  knock(n = 0) { this.hit(260 + n * 30, 5, .11, .22); this.hit(900, 6, .04, .06, .01); }
  coin() { this.tone(1319, .09, .07); this.tone(1760, .35, .07, { at: .07 }); }
  boom() { this.hit(70, .8, .5, .35); this.hit(2400, .6, .45, .05, .05); }
}
