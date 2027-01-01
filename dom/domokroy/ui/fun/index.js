// Ачивки и экран сборки. Подключается одной строкой в index.html: <script type="module" src="ui/fun/index.js"></script> (после ui/app.js).
// Соседям: dispatchEvent(new CustomEvent('fun', { detail: { k: 'имя', n: 1 } })). Договор: /mnt/project-files/update-2027/fun.md
import { store } from '../store.js';
import { openScreen } from './screen.js';
import * as modes from '../modes.js';
import { norm } from '../../engine/terrain.js';
import { newProject, PRESETS } from '../../engine/catalog.js';
import { ACH, BY, check, dayKey, empty, facts, level, merge, progress, unlock, xp } from '../../engine/fun/core.js';
import { CSS, icon, medal } from './css.js';
import { building, initBuild, opts } from './build.js';

const KEY = 'dom.fun', $ = (s, r = document) => r.querySelector(s), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), calm = matchMedia('(prefers-reduced-motion:reduce)');
const css = document.createElement('style'); css.id = 'funCss'; css.textContent = CSS; document.head.append(css);
const read = () => { try { return check(JSON.parse(localStorage.getItem(KEY))); } catch { return empty(); } };
const bases = new Map(), base = id => { if (!bases.has(id)) { let p = null; try { if (PRESETS.some(q => q.id === id)) p = newProject(id); } catch { /* шаблон убрали */ } bases.set(id, p); } return bases.get(id); }, scan = () => facts(store.list, base);
let S = read(), F = scan(), me = null;
const write = () => { S = merge(read(), S); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { /* память закрыта: живём до перезагрузки */ } push(); };

// Ачивки разделов, которых ещё нет на сайте, не показываем и не считаем
const live = a => { if (!a.mod || S.got[a.id]) return true; if (a.mod === 'acc') return !!window.DOMP?.on; if (a.mod === 'things') return modes.KEEP?.includes('things'); return !!modes.MODES?.some(m => m.id === a.mod && m.on); };

let ready = false; // первые секунды копим, чтобы не мешать загрузке
function judge() { const was = level(xp(S)).i, l = unlock(S, F, Date.now(), live); if (!l.length) return; write(); const now = level(xp(S)); celebrate(l, now.i > was ? now : null); }
let wt = 0; const later = () => { clearTimeout(wt); wt = setTimeout(() => { write(); if (ready) judge(); }, 250); };
export function bump(k, n = 1) { S.c[k] = (S.c[k] || 0) + n; later(); }
export function top(k, v) { if (v > (S.c[k] || 0)) { S.c[k] = Math.round(v * 100) / 100; later(); } }
export function collect(k, v) { const l = S.s[k] ||= []; if (v && !l.includes(v)) { l.push(String(v).slice(0, 40)); later(); } }
export function best(k, sec) { const was = S.best[k]; if (was == null || sec < was) { S.best[k] = Math.round(sec * 100) / 100; later(); } return was; }
export const state = () => S;

// ---------- наблюдение ----------
let lastAt = Math.max(0, ...store.list.map(p => p.at || 0)), lastN = store.list.length;
store.subs.add(() => {
  F = scan(); const at = Math.max(0, ...store.list.map(p => p.at || 0)), saved = at > lastAt && Date.now() - at < 4000 && store.list.length >= lastN; lastAt = Math.max(at, lastAt); lastN = store.list.length; if (!saved) return later();
  const h = new Date().getHours(), d = new Date(); bump('save'); if (h < 5) bump('late'); else if (h < 8) bump('early'); if (!d.getMonth() && d.getDate() < 8) bump('newyear');
  const A = window.__app; if (A?.B && store.list.some(p => p.id === A.id && p.at === at)) { const q = A.B.stats || {}; top('area', q.floor || 0); top('parts', q.n || 0); if (q.floor > 0 && q.floor <= 20) top('tiny', 1); try { top('slope', norm(A.P.site).slope); } catch { /* без места */ } }
});
const tab = () => location.hash.slice(1) || 'dom'; let fileAt = 0;
function visit() { const t = tab(); if (t === 'achivki') return; collect('tab', t); if (t === 'cars-drive') bump('drive'); }
const file = ext => { const t = Date.now(); if (t - fileAt < 1200) return; fileAt = t; bump('file'); collect('ext', String(ext || '').toLowerCase().replace(/[^a-z0-9]/g, '')); };
addEventListener('dk:file', e => file(String(e.detail?.name || '').split('.').pop()));
addEventListener('fun', e => { const d = e.detail || {}; if (!/^[a-z0-9_:.-]{1,40}$/i.test(d.k || '')) return; if (d.v != null) collect(d.k, String(d.v)); else bump(d.k, +d.n || 1); });
const toast = $('#toast'); if (toast) new MutationObserver(() => { const m = /^Файл готов.*\.([a-z0-9]{2,5})\s*$/i.exec(toast.textContent); if (m) file(m[1]); }).observe(toast, { childList: true, characterData: true, subtree: true });
new MutationObserver(l => { for (const r of l) for (const x of r.addedNodes) if (x.matches?.('dialog.lay-d')) bump('part'); }).observe(document.body, { childList: true });

// ---------- аккаунт ----------
let busy = 0, sent = '', pt = 0, pulled = null;
async function pull() {
  const D = window.DOMP; if (!D?.on || !D.user) { pulled = null; return; } const who = D.user.login; if (pulled === who) return; pulled = who; top('login', 1);
  try { const r = await D.call('GET', '/fun'); if (r?.state) { S = merge(S, r.state); sent = JSON.stringify(check(r.state)); } } catch { /* ещё не включено или нет связи */ }
  if (!S.got.published) try { me = await D.me(); if (me?.works) top('publish', me.works); } catch { /* в другой раз */ } write(); if (ready) judge();
}
function push() { const D = window.DOMP; if (!D?.on || !D.user || pt) return; pt = setTimeout(async () => { pt = 0; const j = JSON.stringify(check(S)); if (busy || j === sent || pulled !== D.user?.login) return; busy = 1; try { const r = await D.call('PUT', '/fun', { state: S }); sent = j; if (r?.state) S = merge(S, r.state); } catch { /* повторим при следующей правке */ } busy = 0; }, 10000); }
addEventListener('domp-auth', pull);

// ---------- уведомления сверху, как на телефоне ----------
// Обёртка нулевой высоты держит место в верхнем слое, сама карточка всегда по высоте текста (кнопка-popover в Safari растягивалась на весь экран)
const Q = []; let on = null, nt = 0, hush = null;
function celebrate(l, lv) {
  dot(); if (local('note', '1') !== '1') return;
  if (l.length > 3) { const t = l.reduce((a, b) => b.tier > a.tier ? b : a); Q.push({ a: t, t: `Открыто ачивок: ${l.length}`, s: 'Посмотрите, что уже собрано', lv }); } else for (const a of l) Q.push({ a, t: a.t, s: a.say, x: a.xp, go: a.id });
  if (lv) Q.push({ a: { tier: 4, ico: 'trophy' }, t: `Новый уровень: ${lv.n}`, s: lv.next ? `До следующего ещё ${lv.to - lv.x} опыта` : 'Выше только небо' }); next();
}
function next() {
  if (on || !Q.length) return; if (building()) { clearTimeout(nt); nt = setTimeout(next, 500); return; } const q = Q.shift(), w = on = document.createElement('div'); w.className = 'fun-n'; w.innerHTML = `<div class="fun-t" role="status" tabindex="0">${medal(q.a, q.off)}<div><b>${esc(q.t)}${q.x ? `<em>+${q.x}</em>` : ''}</b><p>${esc(q.s)}</p></div></div>`;
  document.body.append(w); if (w.showPopover) { w.popover = 'manual'; w.showPopover(); } if (!q.off) navigator.vibrate?.(18); const c = w.firstChild; let gone = 0, t = 0, s = null;
  const off = hush = () => { if (gone) return; gone = 1; clearTimeout(t); c.style.transform = ''; c.classList.add('out'); setTimeout(() => { w.remove(); on = null; next(); }, calm.matches ? 0 : 290); }, wait = () => { clearTimeout(t); t = setTimeout(off, Q.length ? 3200 : 4500); }; wait();
  c.onpointerdown = e => { s = { x: e.clientX, y: e.clientY, m: 0 }; clearTimeout(t); c.setPointerCapture(e.pointerId); };
  c.onpointermove = e => { if (!s) return; const d = e.clientY - s.y; s.m = Math.max(s.m, Math.hypot(d, e.clientX - s.x)); s.d = d; if (s.m > 4) { c.style.animation = 'none'; c.style.transform = `translateY(${d < 0 ? d : d * .18}px)`; } };
  c.onpointerup = c.onpointercancel = e => { if (!s) return; const q0 = s; s = null; if (e.type === 'pointerup' && q0.m < 8) { off(); return open(q.go); } if (q0.d < -18) return off(); c.style.transition = 'transform .25s'; c.style.transform = ''; setTimeout(() => c.style.transition = '', 260); wait(); };
  c.onkeydown = e => { if (e.key === 'Enter') { off(); open(q.go); } if (e.key === 'Escape') { e.stopPropagation(); off(); } };
}

// ---------- экран ачивок ----------
const local = (k, d) => { try { return localStorage.getItem('dom.fun.' + k) ?? d; } catch { return d; } }, keep = (k, v) => { try { localStorage.setItem('dom.fun.' + k, v); } catch { /* закрыто */ } };
const fresh = () => { const t = +local('seen', 0); return Object.keys(S.got).filter(k => BY[k] && S.got[k] > t); }, dot = () => { document.documentElement.toggleAttribute('data-ach-new', !!fresh().length); };
export function open(id) { S = merge(read(), S); F = scan(); if (unlock(S, F, Date.now(), live).length) write(); openScreen({ S: () => S, F: () => F, live, fresh: fresh(), onClose() { keep('seen', Date.now()); dot(); }, set: { get note() { return local('note', '1') === '1'; }, set note(v) { keep('note', +v); }, get remind() { return local('remind', '1') === '1'; }, set remind(v) { keep('remind', +v); }, get intro() { return opts.intro; }, set intro(v) { opts.intro = v; } } }, typeof id === 'string' ? id : null); keep('seen', Date.now()); dot(); }

// ---------- лёгкое напоминание: раз в день, про ту, что почти открыта ----------
function remind() {
  if (local('remind', '1') !== '1' || local('nudge') === dayKey() || document.hidden || document.querySelector('dialog[open]') || building()) return; const q = ACH.filter(a => live(a) && !a.sec && !S.got[a.id] && a.goal > 1 && a.goal < 200 && a.g !== 'rhythm').map(a => ({ a, p: progress(a, S, F) })).filter(x => x.p.k >= .5).sort((x, y) => y.p.k - x.p.k)[0]; if (!q) return;
  keep('nudge', dayKey()); Q.push({ a: q.a, off: 1, go: q.a.id, t: `Почти открыта: ${q.a.t}`, s: `${Math.floor(q.p.v)} из ${q.p.goal}. ${q.a.how}` }); next();
}
setTimeout(remind, 90000); setInterval(remind, 300000);

// ---------- вход: меню «Все приложения», кнопка на компьютере, ссылка #achivki ----------
const link = () => { const m = $('.apps > div'); if (m && !$('.fun-a', m)) m.insertAdjacentHTML('beforeend', '<a class="fun-a" href="#achivki">Ачивки<small>Уровень и коллекция</small></a>'); }; link();
$('#redo')?.insertAdjacentHTML('afterend', `<button class="ic fun-hb" id="funB" aria-label="Ачивки" title="Ачивки">${icon('trophy', '')}</button>`); $('#funB')?.addEventListener('click', open);
document.addEventListener('click', e => { const a = e.target.closest?.('a[href="#achivki"]'); if (!a) return; e.preventDefault(); const d = a.closest('details'); if (d) d.open = false; setTimeout(open, 60); });
// карточка вверху меню «Ещё» на телефоне
new MutationObserver(l => { for (const r of l) for (const x of r.addedNodes) { const m = x.matches?.('dialog.lay-m') && $('.mn', x); if (!m || $('.fun-me', m)) continue; const lv = level(xp(S)), n = fresh().length; m.insertAdjacentHTML('afterbegin', `<button class="fun-me">${medal({ tier: 3, ico: 'trophy' })}<span><b>Ачивки</b><small>${esc(lv.n)}, открыто ${ACH.filter(a => S.got[a.id]).length} из ${ACH.length}</small><i class="fun-bar" style="--k:${lv.k}"></i></span>${n ? `<em>${n}</em>` : ''}</button>`); $('.fun-me', m).onclick = () => { $('.lay-x', x)?.click(); setTimeout(open, 120); }; } }).observe(document.body, { childList: true });
let prev = tab() === 'achivki' ? 'dom' : tab();
addEventListener('hashchange', e => { if (tab() !== 'achivki') { prev = tab(); return visit(); } e.stopImmediatePropagation(); history.replaceState(null, '', '#' + prev); open(); }, true);

const asked = tab() === 'achivki'; if (asked) { history.replaceState(null, '', '#dom'); setTimeout(open, 400); } visit(); collect('day', dayKey());
dot(); initBuild({ bump, best, collect, state, hush: () => on && hush?.() });
setTimeout(() => { ready = true; F = scan(); judge(); }, 6500); pull();
window.__fun = { bump, top, collect, best, open, state, judge, get F() { return F; } };
