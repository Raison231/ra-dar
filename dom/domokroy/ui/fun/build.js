// Сборка: при открытии проекта модель собирается на месте с таймером, «Показать сборку» на весь экран, «Собрать на время» своими руками.
// Сцена режима не копируется: на время показа её блок переезжает в этот экран и возвращается обратно.
import * as CR from '../cars.js';
import * as PF from '../predmet.js';
import { STAGES } from '../../engine/build.js';
import { GR } from '../../engine/cars/parts.js';
import { icon } from './css.js';

const $ = (s, r = document) => r.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), calm = matchMedia('(prefers-reduced-motion:reduce)');
const nf = (v, d = 0) => Number(v).toLocaleString('ru-RU', { maximumFractionDigits: d }), sec = v => v.toFixed(1).replace('.', ','), pl = (n, a, b, c) => { const d = n % 10, h = n % 100; return d === 1 && h !== 11 ? a : d > 1 && d < 5 && (h < 12 || h > 14) ? b : c; };
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mem = { get(k, d) { try { return localStorage.getItem('dom.fun.' + k) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('dom.fun.' + k, v); } catch { /* закрыто */ } } };
export const opts = { get intro() { return mem.get('intro', '1') === '1'; }, set intro(v) { mem.set('intro', v ? '1' : '0'); }, get snd() { return mem.get('snd', '1') === '1'; }, set snd(v) { mem.set('snd', v ? '1' : '0'); } };
let api = {};

// ---------- общий вид трёх режимов: { kind, key, name, V, n, steps:[{n, c, a, b}], seek(k), end(), facts } ----------
// a и b: доли шкалы, на которых этап начинается и закончен
function fromView(V, N, raw) { // ui/view3d.js: деталь i появляется, когда uT дойдёт до i / N
  const U = V.u.uT, K = V.u.uK, T = 1.05, steps = raw.map(s => ({ n: s.n, c: s.to - s.from + 1, a: clamp(s.from / N / T), b: clamp(((s.to + 1) / N + 1 / K.value) / T) }));
  return { steps, seek(k) { V.anim = 0; V.want = U.value = k * T; V.dirty = 1; }, end() { V.anim = 0; V.want = U.value = 2; V.dirty = 1; } };
}
function host() {
  const h = location.hash.slice(1); let q = null;
  if (h.startsWith('cars')) {
    const a = CR.asm?.(); if (!a) return null; const { V, B } = a, G = GR.map(([g, n], i) => ({ n, i, c: B.parts.filter(p => p.g === g && !p.man).length })).filter(x => x.c), m = G.length, n = G.reduce((s, x) => s + x.c, 0);
    q = { kind: 'cars', key: 'cars:' + (a.id || ''), rec: 'cars:' + (a.P.preset || a.P.type), name: a.P.name || 'Машина', V, n, steps: G.map((x, j) => ({ n: x.n, c: x.c, a: j / m, b: (j + 1) / m })), seek(k) { const t = Math.min(m - 1e-4, k * m), j = Math.floor(t); V.play = 0; V.stage = G[j].i + Math.min(.999, t - j); V.place(); }, end() { V.stop(99); } };
  } else if (h.startsWith('predmet')) {
    const a = PF.asm?.(); if (!a) return null; const ps = a.V.b.parts, raw = []; if (!ps?.length) return null;
    if (a.items) ps.forEach((p, i) => { const l = raw.at(-1); if (l?.k === p.own) l.to = i; else raw.push({ k: p.own, n: a.items.find(x => x.id === p.own)?.name || 'Предмет', from: i, to: i }); });
    else for (const s of a.steps) { const l = raw.at(-1), u = [...new Set(ps.slice(s.from, s.to + 1).filter(p => p.kind !== 'fast').map(p => p.name || 'Деталь'))], n = u.slice(0, 2).join(' и ').toLowerCase().replace(/^./, c => c.toUpperCase()); if (l && l.n === n) l.to = s.to; else raw.push({ n, from: s.from, to: s.to }); }
    q = { kind: 'items', key: `items:${a.id}:${a.items ? '*' : a.item}`, rec: 'items:' + a.name.toLowerCase().slice(0, 40), name: a.name, V: a.V, n: ps.filter(p => p.kind !== 'fast').length, scene: !!a.items, ...fromView(a.V, ps.length, raw) };
  } else {
    const A = window.__app; if (!A?.V?.b || $('#stage').hidden) return null; const B = A.V.b, ps = B.parts, raw = []; ps.forEach((p, i) => { const l = raw.at(-1); if (l && p.stage <= l.k) l.to = i; else raw.push({ k: p.stage, n: STAGES[p.stage] || 'Сборка', from: i, to: i }); });
    const real = () => { try { const e = A.D.est, c = A.P.cost.crew; return `На настоящей стройке это примерно ${nf(e.days, 1)} ${e.days % 1 ? 'дня' : pl(e.days, 'рабочий день', 'рабочих дня', 'рабочих дней')}, бригада ${c} ${pl(c, 'человек', 'человека', 'человек')}.`; } catch { return ''; } };
    q = { kind: 'house', key: `house:${A.id}:${A.P.preset || ''}`, rec: 'house:' + (A.P.preset || 'own'), name: A.P.name, V: A.V, n: ps.filter(p => p.kind !== 'vis').length, real, ...fromView(A.V, ps.length, raw) };
  }
  return q.steps.length && q.V.el.clientWidth ? q : null;
}
const stepAt = (H, k) => Math.max(0, H.steps.findLastIndex(s => k >= s.a));
const flag = v => { if (v) document.documentElement.dataset.assembling = '1'; else delete document.documentElement.dataset.assembling; }; // обложку проекта в это время не снимаем
// Снимок сцены для списка проектов не должен застать полусобранную модель
function guard(V) { const o = V.shot, U = V.u?.uT; if (!U) return () => {}; V.shot = (...a) => { const t = U.value; U.value = 2; try { return o.apply(V, a); } finally { U.value = t; V.dirty = 1; } }; return () => { delete V.shot; }; }

// ---------- сборка на месте при открытии проекта ----------
let seen = '', run = null, film = null;
function intro(H) {
  const el = H.V.el, chip = document.createElement('div'), dur = 1900 + Math.min(2600, H.n * .9), t0 = performance.now(), un = guard(H.V); let raf = 0, off = 0, last = -1; chip.className = 'fun-i'; chip.setAttribute('role', 'status'); chip.innerHTML = '<p><span></span><b></b></p><i></i>'; el.append(chip); const nm = $('span', chip), tm = $('b', chip), bar = $('i', chip); flag(1);
  const stop = full => { if (off) return; off = 1; cancelAnimationFrame(raf); un(); H.end(); flag(0); run = null; for (const e of EV) removeEventListener(e, cut, true); if (!full) return chip.remove(); const t = (performance.now() - t0) / 1000; chip.classList.add('ok'); chip.innerHTML = `<p>${H.kind === 'house' ? 'Дом собран' : 'Собрано'} за ${sec(t)} с, ${nf(H.n)} ${pl(H.n, 'деталь', 'детали', 'деталей')}</p>`; setTimeout(() => chip.style.opacity = 0, 3200); setTimeout(() => chip.remove(), 3700); };
  const cut = e => { if (e.type !== 'pointerdown' || e.target.closest?.('canvas,button,a,input,select,[role=button]')) stop(); }, EV = ['pointerdown', 'keydown', 'wheel', 'hashchange'];
  const tick = now => { if (!el.isConnected || !el.clientWidth) return stop(); const k = clamp((now - t0) / dur), i = stepAt(H, k); H.seek(k); tm.textContent = sec((now - t0) / 1000) + ' с'; bar.style.setProperty('--k', k); if (i !== last) { last = i; nm.textContent = H.steps[i].n; } if (k < 1) raf = requestAnimationFrame(tick); else stop(true); };
  for (const e of EV) addEventListener(e, cut, true); H.seek(0); raf = requestAnimationFrame(tick); run = { stop };
}
const asmTab = () => /^(sborka|cars-sborka|predmet-sborka)$/.test(location.hash.slice(1)), PLAIN = ['', 'dom', 'konstruktor', 'rayon', 'cars-konstruktor', 'predmet-konstruktor', 'predmet-scena'];
function look() { // зовётся после каждой перерисовки
  if (film) return; const H = host(); if (H && H.key !== seen) { const same = seen.split(':').slice(0, 2).join() === H.key.split(':').slice(0, 2).join() && H.kind !== 'house'; run?.stop(); seen = H.key; if (!same && opts.intro && !calm.matches && PLAIN.includes(location.hash.slice(1)) && !document.documentElement.dataset.full) intro(H); }
  if (asmTab() && H) { const d = $('#items:not([hidden]) .mc-d, #items:not([hidden]) .pf-c') || $('#dockIn'); if (d && !$('.fun-go', d)) { const b = document.createElement('div'); b.className = 'fun-go'; b.innerHTML = `<button class="btn" data-fun="film">Показать сборку</button>${quizable(H) ? '<button class="btn" data-fun="quiz">Собрать на время</button>' : ''}`; d.append(b); } }
}
const quizable = H => !H.scene && new Set(H.steps.map(s => s.n)).size >= 3;
document.addEventListener('click', e => { const b = e.target.closest?.('[data-fun]'); if (b && !film) openBuild(b.dataset.fun); });

// ---------- звук ----------
let ac = null; const note = (f, t = 0, d = .12, v = .12, type = 'triangle') => { if (!opts.snd) return; try { ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume(); const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + t; o.type = type; o.frequency.setValueAtTime(f, s); o.frequency.exponentialRampToValueAtTime(f * .7, s + d); g.gain.setValueAtTime(v, s); g.gain.exponentialRampToValueAtTime(.0001, s + d); o.connect(g).connect(ac.destination); o.start(s); o.stop(s + d); } catch { /* без звука */ } };
const knock = i => { note(150 + i * 14, 0, .1, .2, 'sine'); note(900 + i * 40, 0, .03, .05, 'square'); }, fanfare = () => [392, 494, 587, 784].forEach((f, i) => note(f, i * .09, .35, .1)), buzz = () => note(130, 0, .22, .12, 'sawtooth');

// ---------- экран сборки ----------
const X = '<svg width="20" height="20" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 4l10 10M14 4L4 14" stroke="currentColor" stroke-width="1.700" stroke-linecap="round"/></svg>', SND = on => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z${on ? 'M15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11' : 'M16 9.500l5 5M21 9.500l-5 5'}"/></svg>`;
export function openBuild(mode = 'film') {
  const H = host(); if (!H || film) return false; run?.stop();
  const { V } = H, home = V.el, mark = document.createComment('сцена'), cam = V.cam.position.clone(), tgt = V.c.target.clone(), hidden = V.hidden && new Set(V.hidden), ev = ['onClick', 'onDown', 'onHover'].map(k => [k, V[k]]), spin = V.spin, ex = V.u ? V.u.uE.value : V.exT, back = document.activeElement, un = guard(V);
  const w = document.createElement('div'); w.className = 'fun-b3'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-label', 'Сборка: ' + H.name);
  w.innerHTML = `<div class="v"></div><canvas aria-hidden="true"></canvas><div class="top"><button class="ic" data-b="close" aria-label="Закрыть" title="Закрыть">${X}</button><div class="clk"><b>0,0</b><span>секунд</span></div><button class="ic" data-b="snd" aria-label="Звук" aria-pressed="${opts.snd}">${SND(opts.snd)}</button></div><section class="pan"></section>`;
  home.before(mark); document.body.append(w); $('.v', w).append(home); const pan = $('.pan', w), clk = $('.clk', w), tb = $('b', clk), main = $('#main'), hd = $('header'), bar = $('#bar'); for (const e of [main, hd, bar]) if (e) e.inert = true; flag(1); document.documentElement.dataset.full = '';
  for (const [k] of ev) V[k] = null; V.mark?.(); V.explode(0, 1); if (hidden) V.layers(new Set()); if ('spin' in V) V.spin = 0;
  let raf = 0, k = 0, last = performance.now(), t0 = last, orbit = !calm.matches, rate = 1, now0 = 0, st = -1, play = 0, goal = 0, done = 0, conf = null, tm = 0, Z = {};
  const frame = (far = H.kind === 'house' ? .92 : 1.1) => { V.size(); V.fit(); const p = V.cam.position, t = V.c.target; p.sub(t).multiplyScalar(far).add(t); const sh = pan.offsetHeight / Math.max(1, innerHeight); if (innerHeight > 480) { const d = p.distanceTo(t) * Math.tan(V.cam.fov * Math.PI / 360) * sh * .8; t.y -= d; p.y -= d; } V.c.update(); V.dirty = 1; };
  const turn = a => { const p = V.cam.position, t = V.c.target, x = p.x - t.x, z = p.z - t.z, c = Math.cos(a), s = Math.sin(a); p.x = t.x + x * c + z * s; p.z = t.z + z * c - x * s; V.dirty = 1; };
  home.addEventListener('pointerdown', () => orbit = false, { signal: (Z.ab = new AbortController()).signal });
  const seg = () => `<div class="fun-sg" aria-hidden="true">${H.steps.map(() => '<i></i>').join('')}</div>`, paintSeg = () => w.querySelectorAll('.fun-sg i').forEach((e, i) => { const s = H.steps[i]; e.style.setProperty('--k', clamp((k - s.a) / Math.max(1e-6, (H.steps[i + 1]?.a ?? 1) - s.a))); });
  const show = h => { pan.innerHTML = h; pan.classList.remove('in'); void pan.offsetWidth; pan.classList.add('in'); }, clock = v => { const s = sec(v); if (tb.textContent !== s) tb.textContent = s; };
  const loop = now => { raf = requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000); last = now; if (orbit) turn(dt * (done ? .16 : .3)); tm?.(now, dt); if (conf) conf(dt); };

  // показ
  function startFilm() {
    play = 1; done = 0; k = 0; st = -1; rate = rate || 1; orbit = !calm.matches; conf?.(0, 1); conf = null; const dur = 9 + Math.min(5, H.steps.length * .35); H.seek(0); t0 = performance.now(); now0 = t0;
    show(`<div class="hd"><h2 aria-live="polite">${esc(H.steps[0].n)}</h2><span class="cnt"></span></div>${seg()}<div class="btns">${[1, 2, 4].map(r => `<button class="btn" data-b="rate" data-v="${r}" aria-pressed="${rate === r}">${r}×</button>`).join('')}<button class="btn" data-b="pause">Пауза</button></div>`); frame();
    let spent = 0; tm = (now, dt) => { const d = (now - now0) / 1000; now0 = now; if (!play || done) return; spent += d; k = clamp(k + d * rate / dur); H.seek(k); clock(spent); paintSeg(); const i = stepAt(H, k); if (i !== st) { st = i; $('h2', pan).textContent = H.steps[i].n; knock(i); } $('.cnt', pan).textContent = `${nf(Math.round(H.n * k))} из ${nf(H.n)}`; if (k >= 1) { done = 1; H.end(); flag(0); api.bump('build'); party(); result(spent, 0); } };
  }
  // на время
  function startQuiz() {
    done = 0; k = 0; goal = 0; st = 0; orbit = !calm.matches; conf?.(0, 1); conf = null; H.seek(0); clock(0); const miss = { n: 0, tip: 0 }; let on = 0, extra = 0, steps = []; for (const s of H.steps) { const l = steps.at(-1); if (l?.n === s.n) { l.b = s.b; l.c += s.c; } else steps.push({ ...s }); }
    if (steps.length > 12) { const m = Math.ceil(steps.length / 12), o = []; steps.forEach((s, i) => { if (i % m && o.length) o.at(-1).b = s.b; else o.push({ ...s }); }); steps = o; }
    show(`<h2>Соберите сами</h2><p>Выбирайте, что ставить следующим, в том порядке, в котором собирается этот проект. Ошибка стоит 3 секунды, подсказка 2. ${H.kind === 'items' ? 'Порядок можно подсмотреть в показе сборки.' : ''}</p><div class="btns"><button class="btn" data-b="film">Сначала посмотреть</button><button class="btn go" data-b="go">Начать</button></div>`); frame(); tm = null;
    Z.go = () => { on = 1; t0 = performance.now(); ask(); tm = now => { if (!on) return; clock((now - t0) / 1000 + extra); if (k < goal) { k = Math.min(goal, k + Math.max(.0006, (goal - k) * .09)); if (goal - k < .0015) k = goal; H.seek(k); } }; };
    const pen = s => { extra += s; clk.classList.remove('pen'); void clk.offsetWidth; clk.classList.add('pen'); setTimeout(() => clk.classList.remove('pen'), 600); };
    function ask() {
      const cur = steps[st], pool = [...new Set(steps.slice(st + 1).map(s => s.n))].filter(n => n !== cur.n), past = [...new Set(steps.slice(0, st).map(s => s.n))].filter(n => n !== cur.n && !pool.includes(n)), pickN = (l, n) => { l = [...l]; const o = []; while (l.length && o.length < n) o.push(l.splice(Math.floor(Math.random() * l.length), 1)[0]); return o; };
      let wrong = pickN(pool, 2); wrong = [...wrong, ...pickN(past, 2 - wrong.length)]; const opt = pickN([cur.n, ...wrong], 3);
      show(`<div class="hd"><h2>Что дальше?</h2><span>${st + 1} из ${steps.length}</span></div><div class="ans">${opt.map(n => `<button data-n="${esc(n)}">${esc(n)}</button>`).join('')}</div><div class="btns"><button class="btn" data-b="tip">Подсказка, +2 с</button></div>`); pan.classList.toggle('in', st === 0);
    }
    Z.answer = b => { if (!on || b.disabled) return; if (b.dataset.n !== steps[st].n) { miss.n++; pen(3); buzz(); navigator.vibrate?.(40); b.disabled = true; b.classList.add('no'); return; } knock(st); navigator.vibrate?.(8); goal = steps[st].b; st++; if (st < steps.length) return ask(); on = 0; const t = (performance.now() - t0) / 1000 + extra; clock(t); goal = 1; show('<h2>Последние детали…</h2>'); tm = () => { k = Math.min(1, k + Math.max(.004, (1 - k) * .09)); H.seek(k); if (k < 1 || done) return; done = 1; H.end(); flag(0); finish(t, miss, steps.length); }; };
    Z.tip = () => { if (!on) return; const b = [...pan.querySelectorAll('[data-n]')].find(b => b.dataset.n === steps[st].n); if (b.classList.contains('tip')) return; miss.tip++; pen(2); b.classList.add('tip'); };
  }
  function finish(t, miss, n) { const was = api.best(H.rec, t); if (n >= 6 && !miss.tip) api.best('any6', t); api.bump('quiz'); api.collect('quiz', H.kind); if (!miss.n && !miss.tip) api.bump('clean'); if (miss.n >= 5) api.bump('clumsy'); const rec = was != null && t < was - .005; if (rec) api.bump('record'); party(); result(t, 1, { miss, was, rec }); }
  function result(t, quiz, r) {
    Z.t = t; const real = H.real?.() || '', sub = !quiz ? real : r.rec ? `Новый рекорд! Прошлый был ${sec(r.was)} с.` : r.was != null ? `Ваш рекорд ${sec(Math.min(r.was, t))} с.` : 'Это ваш первый результат. Попробуйте быстрее.', m = quiz ? [r.miss.n ? `${r.miss.n} ${pl(r.miss.n, 'ошибка', 'ошибки', 'ошибок')}` : 'без ошибок', r.miss.tip ? `${r.miss.tip} ${pl(r.miss.tip, 'подсказка', 'подсказки', 'подсказок')}` : ''].filter(Boolean).join(', ') : '';
    show(`<div><p>${esc(H.name)}, ${nf(H.n)} ${pl(H.n, 'деталь', 'детали', 'деталей')}${m ? ', ' + m : ''}</p><div class="fun-big">${sec(t)}<small>с</small></div></div>${sub ? `<p>${esc(sub)}</p>` : ''}<div class="btns"><button class="btn go" data-b="${quiz ? 'quiz' : 'film'}">Ещё раз</button>${quizable(H) ? `<button class="btn" data-b="${quiz ? 'film' : 'quiz'}">${quiz ? 'Показать сборку' : 'Собрать на время'}</button>` : ''}<button class="btn" data-b="poster">Скачать картинку</button></div>`); clk.style.visibility = 'hidden'; Z.quiz = quiz; frame(); orbit = !calm.matches; $('.go', pan)?.focus({ preventScroll: true });
  }
  // стружка и искры
  function party() {
    fanfare(); navigator.vibrate?.([15, 50, 25]); if (calm.matches) return; const c = $('.fun-b3>canvas'), g = c.getContext('2d'), W = c.width = innerWidth, Hh = c.height = innerHeight, C = ['#e3b87f', '#cf3518', '#ffcf4a', '#f6f1e6', '#2d7446'], P = Array.from({ length: 110 }, (_, i) => { const l = i % 2, a = l ? -2.2 + Math.random() * .7 : -.95 - Math.random() * .7 + .1, v = Hh * (.7 + Math.random() * .7); return { x: l ? W : 0, y: Hh * .62, vx: Math.cos(a) * v * .8, vy: Math.sin(a) * v, r: Math.random() * 6, w: 5 + Math.random() * 8, h: 3 + Math.random() * 5, c: C[i % 5], s: (Math.random() - .5) * 12 }; }); let t = 0;
    conf = (dt, kill) => { t += dt; g.clearRect(0, 0, W, Hh); if (kill || t > 3.4) { conf = null; return; } g.globalAlpha = clamp((3.4 - t) * 1.5); for (const p of P) { p.vy += Hh * 1.3 * dt; p.vx *= 1 - .8 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.s * dt; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.r * 1.7)) + 1); g.restore(); } };
  }
  async function poster(b) {
    const o = b.textContent; b.disabled = true; b.textContent = 'Готовлю…';
    try {
      V.r.render(V.s, V.cam); const s = V.r.domElement, c = document.createElement('canvas'), W = c.width = 1080, Q = c.height = 1350, g = c.getContext('2d'), z = Math.max(W / s.width, Q / s.height); g.drawImage(s, (W - s.width * z) / 2, (Q - s.height * z) / 2, s.width * z, s.height * z); await document.fonts?.load?.('700 120px Onest').catch(() => {});
      const y = Q - 372; g.fillStyle = '#17211d'; g.beginPath(); g.roundRect(40, y, W - 80, 332, 44); g.fill(); g.fillStyle = '#f5f4ee'; const F = 'Onest,system-ui,sans-serif', fit = (t, px, wt, mw) => { do g.font = `${wt} ${px}px ${F}`; while (g.measureText(t).width > mw && (px -= 2) > 20); }; fit(H.name, 52, 600, W - 180); g.fillText(H.name, 90, y + 84); g.font = `700 138px ${F}`; g.fillText(`${sec(Z.t)} с`, 86, y + 218); g.fillStyle = '#c9cfc6'; const d = `${Z.quiz ? 'Собрано своими руками' : 'Время сборки модели'}, ${nf(H.n)} ${pl(H.n, 'деталь', 'детали', 'деталей')}`; fit(d, 36, 500, W - 180); g.fillText(d, 90, y + 284);
      const data = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)), name = 'sborka.jpg'; if (window.__save) window.__save(name, data); else { const dl = await window.claude?.use?.('downloads'); if (dl) await dl.save({ filename: name, data }); else { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9000); } } api.bump('poster'); b.textContent = 'Картинка готова';
    } catch (e) { b.textContent = e?.code === 'declined' ? 'Сохранение отменено' : 'Не получилось'; if (e?.code !== 'declined') console.error(e); } setTimeout(() => { if (b.isConnected) { b.disabled = false; b.textContent = o; } }, 1800);
  }
  const go = m => { api.hush?.(); done = 0; clk.style.visibility = ''; flag(1); m === 'quiz' ? startQuiz() : startFilm(); };
  w.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.n) return Z.answer(b); const a = b.dataset.b; if (a === 'close') close(); if (a === 'snd') { opts.snd = !opts.snd; b.innerHTML = SND(opts.snd); b.setAttribute('aria-pressed', opts.snd); knock(3); } if (a === 'film' || a === 'quiz') go(a); if (a === 'go') Z.go(); if (a === 'tip') Z.tip(); if (a === 'poster') poster(b); if (a === 'pause') { play ^= 1; b.textContent = play ? 'Пауза' : 'Дальше'; } if (a === 'rate') { rate = +b.dataset.v; pan.querySelectorAll('[data-b=rate]').forEach(q => q.setAttribute('aria-pressed', q === b)); } };
  const key = e => { if (e.key === 'Escape') { e.preventDefault(); close(); } else if (/^[1-3]$/.test(e.key)) pan.querySelectorAll('[data-n]')[e.key - 1]?.click(); e.stopPropagation(); }, size = () => frame();
  w.addEventListener('keydown', key); addEventListener('resize', size); addEventListener('hashchange', close, true);
  function close() {
    if (!film) return; film = null; cancelAnimationFrame(raf); Z.ab.abort(); removeEventListener('resize', size); removeEventListener('hashchange', close, true); un(); H.end(); for (const e of [main, hd, bar]) if (e) e.inert = false; delete document.documentElement.dataset.full; flag(0);
    if (mark.isConnected) mark.replaceWith(home); for (const [n, f] of ev) V[n] = f; if (hidden) V.layers(hidden); V.explode(ex, 1); if (spin) V.spin = spin; w.remove(); V.size(); V.cam.position.copy(cam); V.c.target.copy(tgt); V.c.update(); V.dirty = 1; back?.focus?.({ preventScroll: true });
  }
  film = { close, H, get done() { return done; } }; raf = requestAnimationFrame(loop); go(mode); $('[data-b=close]', w).focus({ preventScroll: true }); return film;
}

export function initBuild(a) {
  api = a; let q = 0; const soon = () => { if (!q) { q = 1; queueMicrotask(() => { q = 0; look(); }); } };
  new MutationObserver(soon).observe($('#main'), { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); addEventListener('dk:built', soon); addEventListener('hashchange', () => setTimeout(look, 30)); look();
}
export const building = () => !!film && !film.done;
