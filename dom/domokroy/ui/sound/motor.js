// Звук мотора, шин и воды. Три записи тактов на разных оборотах плавно сменяют друг друга, фильтры дают каждому мотору свой голос
// new Motor(eng) · start() · tick(sim | { v, k }, тихо) · stop() · dispose(). Пассажиру: m.k = модель (ratio, units), tick({ v })
import { ctx, channel, noise } from './bus.js';
import { Box, LAYERS, weights, loop, roll, toneOf } from '../../engine/sound/motor.js';
const SR = 22050, LOOPS = new Map(), cl = (v, a, b) => Math.max(a, Math.min(b, v));
// Записи считаем по одной между кадрами: сел в машину, и звук появляется через мгновение
async function bufs(c, e, T, idle) { const id = e.id || 'x'; let p = LOOPS.get(id); if (!p) { p = (async () => { const L = []; for (const [i, r] of LAYERS(T, idle).entries()) { await new Promise(f => setTimeout(f, 16)); const q = loop(T, r, SR, 1.5, 7 + i), b = c.createBuffer(1, q.a.length, SR); b.getChannelData(0).set(q.a); L.push({ b, rpm: q.rpm }); } return L; })(); LOOPS.set(id, p); if (LOOPS.size > 6) LOOPS.delete(LOOPS.keys().next().value); } return p; }
// Наибольшая скорость на последней передаче, м/с
export function vtopOf(m) { if (!m?.units?.length) return 27; const e = m.eng, u = m.units.find(q => q.drive) || m.units[0], r = m.ratio(Math.max(0, (e.g?.length || 1) - 1)); return cl(e.max * Math.PI / 30 / r * u.r, 8, 75); }
export class Motor {
  constructor(eng, m = null) { this.eng = eng; this.m = m; this.on = false; }
  start() { const c = ctx(); if (!c) return; if (this.c && this.made === this.eng) { this.on = true; return; } this.cut(); this.c = c; this.build(); this.on = true; }
  build() {
    const c = this.c, e = this.made = this.eng, T = this.T = toneOf(e), N = this.N = [], g = v => { const q = c.createGain(); q.gain.value = v; N.push(q); return q; }, out = this.out = g(0); out.connect(channel('motor')); this.S = []; this.box = null; const eg = this.eg = g(0); eg.connect(out);
    if (T.ev) { this.o = [['sine', 1, .5], ['sine', 2.02, .12], ['triangle', .5, .22]].map(([t, k, v]) => { const o = c.createOscillator(), q = g(v); o.type = t; o.frequency.value = 20; o.connect(q).connect(eg); o.start(); this.S.push(o); return [o, k]; }); }
    else { const lp = this.lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400; lp.Q.value = .5; N.push(lp); let inp = lp; for (const [f, d] of T.body) { const b = c.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; b.gain.value = d; b.Q.value = 1.1; b.connect(inp); inp = b; N.push(b); } lp.connect(eg); const idle = e.idle || 900; this.L = null; bufs(c, e, T, idle).then(R => { if (this.N !== N) return; this.L = R.map(({ b, rpm }) => { const s = c.createBufferSource(), q = g(0); s.buffer = b; s.loop = true; s.connect(q).connect(inp); s.start(); this.S.push(s); return { s, q, rpm }; }); this.refs = this.L.map(l => l.rpm); }); }
    const band = (type, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), a = g(0); s.buffer = noise(); s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; N.push(b); s.connect(b).connect(a).connect(out); s.start(0, Math.random() * 2); this.S.push(s); return [b, a]; }; [this.rf, this.rg] = band('lowpass', 420, .3); [this.sf, this.sg] = band('bandpass', 950, 1.4); this.t = 0;
  }
  stop() { this.on = false; if (this.c && this.out) this.out.gain.setTargetAtTime(0, this.c.currentTime, .05); }
  tick(s, quiet) {
    if (!this.c || !this.on) return; if (this.made !== this.eng) { this.cut(); this.build(); } const c = this.c, t = c.currentTime, n = performance.now(), dt = this.t ? (n - this.t) / 1000 : .016; if (dt < .012) return; this.t = n; const full = s.rpm != null, m = s.m || this.m, B = this.box ||= new Box(this.eng, { vtop: vtopOf(m), jet: m?.kind === 'jet' }), v = Math.abs(full ? s.speed : s.v || 0);
    B.tick(full ? { v, thr: s.tn ?? s.thr, rpm: s.rpm, gear: s.gear } : { v }, dt); const to = (p, x, k = .04) => p.setTargetAtTime(x, t, k);
    if (this.T.ev) { for (const [o, k] of this.o) to(o.frequency, Math.max(18, B.rpm * k)); to(this.eg.gain, .085 * B.vol * this.T.v, .06); } else if (this.L) { const w = weights(this.refs, B.rpm); this.L.forEach((l, i) => { to(l.s.playbackRate, B.rpm / l.rpm, .025); to(l.q.gain, w[i]); }); to(this.lp.frequency, this.T.lp * (.95 + 2 * B.br), .07); to(this.eg.gain, .24 * B.vol * this.T.v, .05); }
    const W = full ? s.w || [] : [], on = W.filter(w => w.on), jet = m?.kind === 'jet', surf = jet ? 'water' : on[0]?.surf || this.surf || 'dirt', r = roll(surf, full && !jet && W.length && !on.length ? 0 : v), sl = Math.max(0, ...on.map(w => w.sl || 0)); to(this.rf.frequency, r.f, .15); to(this.rg.gain, r.v, .12); const hard = surf === 'asphalt' || surf === 'concrete'; to(this.sf.frequency, hard ? 1050 : 620, .1); to(this.sg.gain, Math.min(hard ? .07 : .05, Math.max(0, sl - 1.8) * .014), .07); to(this.out.gain, quiet ? 0 : 1, .1);
  }
  cut() { const c = this.c, S = this.S, N = this.N; if (!S) return; this.S = this.N = null; try { this.out.gain.setTargetAtTime(0, c.currentTime, .03); for (const s of S) s.stop(c.currentTime + .2); } catch { /* уже молчит */ } setTimeout(() => N.forEach(n => n.disconnect()), 300); }
  dispose() { this.on = false; this.cut(); this.c = null; }
}
