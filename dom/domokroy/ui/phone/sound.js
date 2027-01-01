// Звуки телефона: вызов, гудки, сообщение, отбой. Без файлов, всё синтезом. Ответы помощника вслух: голос браузера
let cx = null, tm = 0;
const ctx = () => { const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return null; cx ||= new C(); if (cx.state !== 'running') cx.resume().catch(() => {}); return cx; };
function note(f, at, len, v = .08, type = 'sine') { const c = ctx(); if (!c) return; const t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .015); g.gain.setValueAtTime(v, t + len * .6); g.gain.exponentialRampToValueAtTime(.0006, t + len); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + len + .02); }
export const quiet = { get on() { try { return localStorage.getItem('dk.phone.q') === '1'; } catch { return false; } }, set on(v) { try { localStorage.setItem('dk.phone.q', v ? '1' : '0'); } catch { /* закрыта */ } } };
export const stop = () => { clearInterval(tm); tm = 0; };
export function ring() { stop(); if (quiet.on) return; const f = () => { [659, 784, 988, 784, 659, 784, 988].forEach((n, i) => note(n, i * .13, .2, .07, 'triangle')); navigator.vibrate?.([200, 100, 200]); }; f(); tm = setInterval(f, 2400); }
export function dial() { stop(); const f = () => note(425, 0, 1, .035); f(); tm = setInterval(f, 3200); }
export const ping = () => { if (!quiet.on) { note(880, 0, .12, .05); note(1175, .09, .18, .05); } }, off = () => { stop(); note(440, 0, .14, .05); note(330, .13, .2, .05); }, up = () => { stop(); note(523, 0, .1, .05); note(784, .09, .16, .05); };
/* вслух; обещание завершается, когда договорил */
export const say = t => new Promise(f => { const s = globalThis.speechSynthesis; if (!s || !t) return f(); s.cancel(); const u = new SpeechSynthesisUtterance(t); u.lang = 'ru-RU'; const v = s.getVoices().find(v => /^ru/i.test(v.lang)); if (v) u.voice = v; const e = setTimeout(f, 1500 + t.length * 110); u.onend = u.onerror = () => { clearTimeout(e); f(); }; s.speak(u); }), mute = () => globalThis.speechSynthesis?.cancel();
