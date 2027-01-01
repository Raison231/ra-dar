// Шаги и двери. Для каждой поверхности по шесть разных шагов, подряд один и тот же не звучит
import { ctx, channel, live } from './bus.js';
import { step as make, surfOf } from '../../engine/sound/steps.js';
const N = 6, SR = 24000, BUF = new Map(), TODO = []; let busy = 0;
const key = (k, i, o) => k + (o.land ? 'L' : o.run ? 'R' : '') + i;
function make1(c, k, i, o) { const id = key(k, i, o); let b = BUF.get(id); if (!b) { const a = make(k, SR, i * 131 + 17, o); b = c.createBuffer(1, a.length, SR); b.getChannelData(0).set(a); BUF.set(id, b); } return b; }
// Остальные пять готовим по одному между кадрами, чтобы шаг не дёргал игру
function later(c) { if (busy || !TODO.length) return; busy = 1; setTimeout(() => { busy = 0; const q = TODO.shift(); if (q) make1(c, ...q); later(c); }, 60); }
function pick(c, k, last, o) { const L = []; for (let i = 0; i < N; i++) if (BUF.has(key(k, i, o))) L.push(i); if (!L.length) { for (let i = 1; i < N; i++) TODO.push([k, i, o]); later(c); return 0; } const R = L.length > 1 ? L.filter(i => i !== last) : L; return R[Math.random() * R.length | 0]; }
export class Steps {
  start() { const c = ctx(); if (!c) return; this.c = c; this.on = true; if (!this.b) { const b = this.b = c.createBuffer(1, c.sampleRate * .5, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } }
  stop() { this.on = false; }
  // Короткий шум: двери, стук. Им пользуется и сюжет
  hit(f, q, l, v, at = 0) { const c = this.c; if (!c || !this.on || !live()) return; const s = c.createBufferSource(), p = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at; s.buffer = this.b; p.type = 'bandpass'; p.frequency.value = f; p.Q.value = q; g.gain.setValueAtTime(.0005, t); g.gain.linearRampToValueAtTime(v, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + l); s.connect(p).connect(g).connect(channel('step')); s.start(t, Math.random() * .2, l + .02); }
  // k: поверхность (grass, sand, dirt, gravel, snow, hard, rock, wood, deck, metal, glass, ice, wade, swim) или имя покрытия; 'land' старое имя прыжка. o: { run, land }
  step(k, w, o = {}) { const c = this.c; if (!c || !this.on || !live()) return; if (k === 'land') { k = 'dirt'; o = { land: 1 }; } k = surfOf(k); const i = pick(c, k, k === this.lk ? this.li : -1, o); this.li = i; this.lk = k; const s = c.createBufferSource(), g = c.createGain(); s.buffer = make1(c, k, i, o); s.playbackRate.value = (.94 + Math.random() * .12) * (w?.cat ? 1.35 : w?.kid ? 1.14 : 1); g.gain.value = (w?.cat ? .15 : w?.kid ? .6 : 1) * (.82 + Math.random() * .3); let e = s.connect(g); if (c.createStereoPanner) { const p = c.createStereoPanner(); this.sd = -(this.sd || 1); p.pan.value = this.sd * .09; e = g.connect(p); } e.connect(channel('step')); s.start(); }
  door() { this.hit(210, 6, .12, .16); this.hit(900, 9, .05, .05, .03); }
  dispose() { this.on = false; this.c = null; }
}
