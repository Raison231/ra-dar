// Один звуковой выход на всю игру: дорожки «шаги», «мотор», «музыка», «природа», общий мягкий ограничитель.
// Браузер даёт звук только после касания: пробуждаем контекст сами, в фоне он спит. Договор: update-2027/zvuk.md
const A = globalThis.AudioContext || globalThis.webkitAudioContext, KEY = 'mir.zvuk', DEF = { all: 1, step: 1, motor: 1, music: 1, amb: 1 }; let c = null, out = null, noiseB = null, asleep = false; const ch = new Map(), duck = new Map();
let set = { ...DEF }; try { set = { ...DEF, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { /* память закрыта */ }
const wake = () => { if (c && c.state !== 'running' && !document.hidden && !asleep) c.resume?.().catch?.(() => {}); };
export function ctx() {
  if (!A) return null; if (c) { wake(); return c; } c = new A(); out = c.createGain(); out.gain.value = set.all; const l = c.createDynamicsCompressor(); l.threshold.value = -12; l.knee.value = 10; l.ratio.value = 6; l.attack.value = .004; l.release.value = .18; const mk = c.createGain(); mk.gain.value = .55; /* ограничитель сам добавляет около 5 дБ, возвращаем как было */ out.connect(l).connect(mk).connect(c.destination);
  for (const n of ['pointerdown', 'pointerup', 'touchend', 'keydown']) addEventListener(n, wake, { capture: true, passive: true }); document.addEventListener('visibilitychange', () => { if (document.hidden) c.suspend?.().catch?.(() => {}); else wake(); }); wake(); return c;
}
const gainOf = n => (set[n] ?? 1) * (duck.get(n) ?? 1);
export function channel(n) { if (!ctx()) return null; let g = ch.get(n); if (!g) { g = c.createGain(); g.gain.value = gainOf(n); g.connect(out); ch.set(n, g); } return g; }
export const volume = n => set[n] ?? 1;
export function setVolume(n, v) { set[n] = Math.max(0, Math.min(1, v)); try { localStorage.setItem(KEY, JSON.stringify(set)); } catch { /* память закрыта */ } if (!c) return; if (n === 'all') out.gain.setTargetAtTime(set.all, c.currentTime, .05); else ch.get(n)?.gain.setTargetAtTime(gainOf(n), c.currentTime, .05); }
// Приглушить дорожку: говорят друзья, играет магнитола. k 1 вернуть
export function hush(n, k, t = .25) { if ((duck.get(n) ?? 1) === k) return; duck.set(n, k); ch.get(n)?.gain.setTargetAtTime(gainOf(n), c.currentTime, t); }
export function noise() { if (noiseB) return noiseB; const n = c.sampleRate * 3 | 0, b = noiseB = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let v = 0; for (let i = 0; i < n; i++) d[i] = v = v * .55 + (Math.random() * 2 - 1) * .45; const k = c.sampleRate * .05 | 0; for (let i = 0; i < k; i++) { const t = i / k; d[n - k + i] = d[n - k + i] * Math.sqrt(1 - t) + d[i] * Math.sqrt(t); } return b; }
export const live = () => c?.state === 'running';
