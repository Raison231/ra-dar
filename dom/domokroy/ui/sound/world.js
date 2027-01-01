// Музыка и природа в «Мире»: смотрит, что происходит, и выбирает настроение. Голос друзей и диктовка важнее музыки
// W.sound = { open(), mood(имя, секунд), next(), now }. Договор: update-2027/zvuk.md
import { hourOf } from '../../engine/world/places.js';
import { moodOf } from '../../engine/sound/music.js';
import { Player } from './music.js';
import { Nature } from './amb.js';
import { hush } from './bus.js';
import { open } from './panel.js';
const LEAF = ['palm', 'bush', 'beech', 'oak', 'cypress', 'fir', 'pine', 'maple'];
// Пока человек диктует просьбу, музыка молчит, иначе она попадает в микрофон
const ears = { n: 0 }; function listen() { const P = (globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition)?.prototype; if (!P || P.dkm) return; const s = P.start; P.dkm = 1; P.start = function () { ears.n++; hush('music', 0, .08); hush('amb', 0, .08); let on = 1; const back = () => { if (on) { on = 0; ears.n--; } }; this.addEventListener('end', back, { once: true }); try { return s.call(this); } catch (e) { back(); throw e; } }; }
export function world(W) {
  listen(); const P = new Player(), A = new Nature(), p0 = W.land.p, green = Math.min(1, LEAF.reduce((s, k) => s + (p0.trees[k] || 0), 0) / 30); let t0 = 0, n = 0, said = 0, water = 0, high = 0, deep = 0, inside = 0, force = null; P.start(); A.start();
  const look = () => { const g = W.me.ground || W.me.p, [x, y, z] = g, god = W.mode === 'god', land = W.land, top = god ? y : land.h(x, z); deep = !god && y < top - 2.2 ? 1 : 0; inside = !god && !deep && W.sc.houseAt(x, z, 0) ? 1 : 0;
    if (n % 4 === 0) { const wl = p0.water; water = 0; if (wl != null) for (const r of [6, 18, 40]) { let k = 0; for (let i = 0; i < 6; i++) if (land.raw(x + Math.sin(i * 1.047) * r, z + Math.cos(i * 1.047) * r) < wl - .1) k++; if (k) { water = (r === 6 ? 1 : r === 18 ? .65 : .3) * (p0.sea || p0.isle ? 1 : .35); break; } } high = Math.max(0, Math.min(1, ((god ? y + 20 : y) - 25) / 90)); } n++; };
  const tick = () => { const t = performance.now(); if (t - t0 < 450) return; t0 = t; if (document.hidden) return; look(); const hour = hourOf(W.net.meta), wx = W.net.meta.wx || 'clear'; if (force && t > force.till) force = null; P.mood(force?.m || moodOf({ mode: W.mode, deep, ride: W.mode === 'ride', hour, wx, winter: p0.winter }));
    const v = W.voice?.talk; if (v?.on && v.list.some(m => v.level(m.vid) > .06) || globalThis.speechSynthesis?.speaking) said = t; const talk = t - said < 1500 && said, mic = ears.n > 0; const r = globalThis.dkRadio, tape = r && t - r.t < 1500 && r.d < 26; /* рядом играет магнитола или пульт диджея: две мелодии сразу не нужны */ hush('music', mic || tape ? 0 : talk ? .25 : 1, talk || mic ? .12 : .8); hush('amb', mic ? 0 : talk ? .4 : 1, .3); hush('motor', mic ? .3 : talk ? .55 : 1, .2); P.tick(); A.tick({ deep, inside, wx, hour, winter: p0.winter, water, high, green }); };
  // Музыку кормим по таймеру, а не по кадрам: при рывке картинки она не должна спотыкаться
  const tm = setInterval(() => { try { tick(); } catch (e) { console.error('Звук:', e); clearInterval(tm); } }, 480);
  W.sound = { open: () => open(P), mood: (m, sec = 20) => { force = m ? { m, till: performance.now() + sec * 1000 } : null; }, next: () => P.skip(), get now() { return { want: P.want, cur: P.cur?.mood || null, deep, inside, water, high }; } };
  return { off() { clearInterval(tm); P.stop(); A.stop(); for (const k of ['music', 'amb', 'motor']) hush(k, 1); delete W.sound; } };
}
