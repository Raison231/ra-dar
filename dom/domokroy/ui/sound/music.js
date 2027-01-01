// Играет то, что сочинил engine/sound/music.js. Пьеса, пауза, следующая пьеса. Новый момент игры: прежняя мелодия уходит, приходит другая
import { ctx, channel } from './bus.js';
import { compose, MOODS, INST, voice, hz } from '../../engine/sound/music.js';
const SR = 24000, BUF = new Map(), LEVEL = .5; let prep = null;
// Ноты-образцы считаем понемногу между кадрами, не больше 3 мс за раз
const ready = c => prep ||= (async () => { for (const k of Object.keys(INST)) { const v = voice(k, SR); while (!v.job(3)) await new Promise(f => setTimeout(f, 24)); const b = c.createBuffer(1, v.a.length, SR); b.getChannelData(0).set(v.a); BUF.set(k, b); await new Promise(f => setTimeout(f, 24)); } return true; })();
// Сколько секунд момент должен продержаться, прежде чем музыка сменится. Часы дня ждут конца пьесы
const HOLD = { danger: 1, deep: 4, ride: 5, build: 12 }, SOFT = new Set(['morning', 'day', 'evening', 'night']);
export class Player {
  constructor() { this.want = 'day'; this.since = 0; this.cur = null; this.next = 0; this.ok = false; }
  start() { const c = this.c = ctx(); if (!c || this.in) return; const i = this.in = c.createGain(), o = this.out = c.createGain(); i.gain.value = LEVEL; o.connect(channel('music')); i.connect(o); this.N = [i, o];
    // Простор: два мягких эха слева и справа вместо тяжёлой реверберации
    const send = c.createGain(), lp = c.createBiquadFilter(); send.gain.value = .32; lp.type = 'lowpass'; lp.frequency.value = 2100; i.connect(send).connect(lp); const D = [.317, .461].map((t, k) => { const d = c.createDelay(1), g = c.createGain(), p = c.createStereoPanner?.(); d.delayTime.value = t; g.gain.value = .42; lp.connect(d); d.connect(g); if (p) { p.pan.value = k ? .6 : -.6; d.connect(p).connect(o); this.N.push(p); } else d.connect(o); this.N.push(d, g); return [d, g]; }); D[0][1].connect(D[1][0]); D[1][1].connect(D[0][0]); this.N.push(send, lp); this.next = c.currentTime + 4; ready(c).then(() => { this.ok = true; }); }
  mood(m, now = false) { if (m !== this.want) { this.want = m; this.since = this.c?.currentTime || 0; } if (now) this.skip(); }
  skip() { this.fade(1.2); this.next = (this.c?.currentTime || 0) + .8; }
  fade(s) { const q = this.cur; if (!q) return; this.cur = null; const t = this.c.currentTime; q.g.gain.cancelScheduledValues(t); q.g.gain.setTargetAtTime(0, t, s / 3); for (const x of q.live) try { x.stop(Math.max(t + s * 1.6, t)); } catch { /* уже доиграла */ } setTimeout(() => q.g.disconnect(), s * 2500); }
  tick() {
    const c = this.c; if (!this.ok || c.state !== 'running') return; const t = c.currentTime, q = this.cur, held = t - this.since;
    if (q && q.mood !== this.want && !(SOFT.has(q.mood) && SOFT.has(this.want)) && held > Math.max(HOLD[this.want] || 8, { ride: 9, build: 12, deep: 6 }[q.mood] || 0)) { this.fade(4); this.next = t + 2.6; return; }
    if (!q) { if (t < this.next) return; const p = compose(this.want, 1 + Math.random() * 1e6 | 0), g = c.createGain(); g.gain.value = MOODS[p.mood].g; g.connect(this.in); this.cur = { ...p, g, t0: t + .15, k: 0, live: new Set() }; return this.feed(t); }
    if (t > q.t0 + q.len) { q.g.disconnect(); this.cur = null; this.next = t + 14 + Math.random() * 22; return; } this.feed(t);
  }
  feed(t) { const q = this.cur; while (q.k < q.ev.length && q.t0 + q.ev[q.k].t < t + 1.4) { const e = q.ev[q.k++], at = Math.max(t, q.t0 + e.t); if (q.t0 + e.t < t - .3) continue; this.note(q, e, at); } }
  note(q, e, at) { const c = this.c, s = c.createBufferSource(), g = c.createGain(); s.buffer = BUF.get(e.i); s.playbackRate.value = e.i === 'kick' || e.i === 'shake' ? 1 : hz(e.m) / hz(INST[e.i].m); g.gain.value = e.v; s.connect(g); if (e.p && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = e.p; g.connect(p).connect(q.g); } else g.connect(q.g); s.start(at); q.live.add(s); s.onended = () => q.live.delete(s); }
  stop() { this.fade(.5); const N = this.N; this.N = null; this.in = null; if (N) setTimeout(() => N.forEach(n => n.disconnect()), 900); this.ok = false; this.c = null; }
}
