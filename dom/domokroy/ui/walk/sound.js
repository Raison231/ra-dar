// Шаги и двери: короткие шумы из генератора, файлов нет
const K = { wood: [420, 3, .09, .16], hard: [1500, 2, .05, .1], deck: [300, 4, .1, .18], grass: [2600, .7, .11, .05], land: [150, 1.5, .2, .4] };
export class Steps {
  start() { if (!this.c) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; const c = this.c = new A(), b = this.b = c.createBuffer(1, c.sampleRate * .5, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; } this.c.resume?.(); this.on = true; }
  stop() { this.on = false; }
  hit(f, q, l, v, at = 0) { const c = this.c; if (!c || !this.on || c.state !== 'running') return; const s = c.createBufferSource(), p = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime + at; s.buffer = this.b; p.type = 'bandpass'; p.frequency.value = f; p.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0008, t + l); s.connect(p).connect(g).connect(c.destination); s.start(t, Math.random() * .2, l + .02); }
  step(k, w) { const [f, q, l, v] = K[k] || K.wood, m = w?.cat ? .15 : w?.kid ? .6 : 1; this.hit(f * (.9 + Math.random() * .2), q, l, v * m); }
  door() { this.hit(210, 6, .12, .2); this.hit(900, 9, .05, .07, .03); }
  dispose() { this.on = false; this.c?.close?.(); this.c = null; }
}
