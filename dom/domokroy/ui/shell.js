// Общая оболочка всех режимов: шторка со свайпами на телефоне, нижнее меню, сворачиваемые настройки, листы поверх экрана, установка на телефон.
// Договор для режимов: /mnt/project-files/update-2027/interface.md
import './tint.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const phoneQ = matchMedia('(max-width:820px)'), calm = matchMedia('(prefers-reduced-motion:reduce)');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const mem = { get(k) { try { return sessionStorage.getItem(k); } catch { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch { /* без хранилища */ } } };
export const shell = { get phone() { return phoneQ.matches; }, snap: 'half' };

// ---------- разметка режимов ----------
// Какие блоки страницы становятся картинкой, каталогом и настройками
const KINDS = [
  { root: '#main', view: '#stage', dock: '#dock', side: '#side', on: r => !$('#stage', r).hidden },
  { root: '.mc', view: '.mc-v', dock: '.mc-d', side: '.mc-s' },
  { root: '.pf', view: '.pf-v', dock: '.pf-c', side: '.pf-s' },
  { root: '[data-sh=root]', view: '[data-sh=view]', dock: '[data-sh=dock]', side: '[data-sh=side]' }
];
let cur = null; // { root, view, grip, dock, side }
const tabNow = () => location.hash.slice(1) || 'dom';
const modeNow = (t = tabNow()) => t.startsWith('predmet') ? 'predmet' : t.startsWith('cars') ? 'cars' : t.startsWith('obust') ? 'obust' : 'dom';

function find() {
  const items = $('#items'), inItems = items && !items.hidden;
  for (const k of inItems ? KINDS.slice(1) : KINDS) {
    const root = $(k.root, inItems ? items : document); if (!root || k.on && !k.on(root)) continue;
    const view = $(k.view, root), dock = $(k.dock, root), side = $(k.side, root); if (view && dock && side) return { root, view, dock, side };
  }
  return null;
}
function adopt() {
  const n = find(); if (cur && cur.root !== n?.root) cur.root.classList.remove('sh');
  if (!n) { cur = null; return; }
  const { root, view, dock, side } = n; if (dock.parentElement !== root) view.after(dock);
  let grip = $(':scope>.sh-g', root); if (!grip) { grip = document.createElement('button'); grip.type = 'button'; grip.className = 'sh-g'; grip.innerHTML = '<i></i>'; bindGrip(grip); }
  if (grip.nextElementSibling !== dock) dock.before(grip);
  if (!root.classList.contains('sh')) { root.classList.add('sh'); view.classList.add('sh-v'); dock.classList.add('sh-d'); side.classList.add('sh-s'); bindSheet(dock); bindSheet(side); }
  const fresh = cur?.root !== root; cur = { root, view, dock, side, grip };
  if (fresh) { shell.snap = mem.get('snap:' + modeNow()) || 'half'; place(); }
  tidy(side);
}

// ---------- высота картинки ----------
const SNAPS = ['peek', 'half', 'tall', 'full'];
function heights() { // высота картинки в каждом положении
  const H = cur.root.clientHeight, tabs = $('.tabs', cur.dock), low = 24 + (tabs ? tabs.offsetHeight + 6 : Math.min(cur.dock.scrollHeight, H * .4));
  return { peek: Math.max(H * .5, H - low), half: Math.round(H * .46), tall: Math.max(104, Math.round(H * .19)), full: 0 };
}
let vh = 0, anim = 0;
function setH(v) { vh = v; cur.root.style.setProperty('--vh', v.toFixed(1) + 'px'); }
function label() {
  const { grip, root } = cur, s = shell.snap; root.dataset.snap = s;
  const t = shell.phone ? { peek: 'Развернуть настройки', half: 'Уменьшить картинку', tall: 'Закрыть картинку', full: 'Показать картинку' }[s] : root.classList.contains('wide') ? 'Показать панели' : 'Картинка на весь экран';
  if (grip.getAttribute('aria-label') !== t) { grip.setAttribute('aria-label', t); grip.title = t; }
}
function place() { cancelAnimationFrame(anim); if (shell.phone) setH(heights()[shell.snap]); else cur.root.style.removeProperty('--vh'); label(); }
export function snap(name, speed = 0) {
  if (!cur || !SNAPS.includes(name)) return; const moved = shell.snap !== name; shell.snap = name; mem.set('snap:' + modeNow(), name); label(); if (!shell.phone) return;
  const to = heights()[name], root = cur.root, done = () => document.dispatchEvent(new CustomEvent('sh:snap', { detail: { snap: name, height: to } }));
  cancelAnimationFrame(anim); if (calm.matches || Math.abs(to - vh) < 1) { setH(to); return done(); }
  let v = clamp(speed, -3000, 3000), last = performance.now(); // пружина с лёгким затуханием, без отскока за край
  const tick = now => { if (cur?.root !== root) return; const dt = Math.max(0, Math.min(.032, (now - last) / 1000)); last = now; for (let i = 0; i < 4; i++) { v += (-260 * (vh - to) - 31 * v) * dt / 4; vh += v * dt / 4; } if (Math.abs(vh - to) < .6 && Math.abs(v) < 12) { setH(to); done(); } else { setH(Math.max(0, vh)); anim = requestAnimationFrame(tick); } };
  anim = requestAnimationFrame(tick); if (moved) navigator.vibrate?.(6);
}
function settle(speed) { // куда доехать после отпускания: учитываем скорость пальца
  const h = heights(), aim = vh + speed * .16; let best = 'half'; for (const k of SNAPS) if (Math.abs(h[k] - aim) < Math.abs(h[best] - aim)) best = k; snap(best, speed);
}

// Ручка: тянуть или нажать
function bindGrip(g) {
  let y0 = 0, h0 = 0, moved = false, on = false, sp = 0, ly = 0, lt = 0;
  g.onpointerdown = e => { if (!shell.phone) return; on = true; moved = false; y0 = ly = e.clientY; h0 = vh; lt = e.timeStamp; sp = 0; cancelAnimationFrame(anim); g.setPointerCapture(e.pointerId); };
  g.onpointermove = e => { if (!on) return; const d = e.clientY - y0; if (Math.abs(d) > 4) moved = true; const dt = Math.max(1, e.timeStamp - lt); sp = sp * .6 + (e.clientY - ly) / dt * 400; ly = e.clientY; lt = e.timeStamp; if (moved) setH(clamp(h0 + d, 0, heights().peek)); };
  g.onpointerup = g.onpointercancel = e => { if (!on) return; on = false; if (moved) settle(e.timeStamp - lt > 90 ? 0 : sp); };
  g.onclick = () => { if (moved) { moved = false; return; } if (!shell.phone) { cur.root.classList.toggle('wide'); return label(); } snap({ peek: 'half', half: 'tall', tall: 'full', full: 'half' }[shell.snap]); };
  g.onkeydown = e => { const i = SNAPS.indexOf(shell.snap), d = e.key === 'ArrowUp' ? 1 : e.key === 'ArrowDown' ? -1 : 0; if (d && shell.phone) { e.preventDefault(); snap(SNAPS[clamp(i + d, 0, 3)]); } };
}

// Свайп по самой шторке: вверх сначала сжимает картинку, потом листает настройки; вниз в начале списка возвращает картинку; вбок меняет вкладку
const OWN = 'input:not([type=checkbox]),textarea,select,canvas,#kplan,[data-noswipe]';
function innerScroll(t, stop, x) { for (let e = t; e && e !== stop; e = e.parentElement) { const s = getComputedStyle(e), o = x ? s.overflowX : s.overflowY; if (/auto|scroll/.test(o) && (x ? e.scrollWidth > e.clientWidth + 1 : e.scrollHeight > e.clientHeight + 1)) return e; } return null; }
function bindSheet(box) {
  let s = null, glide = 0;
  box.addEventListener('touchstart', e => { cancelAnimationFrame(glide); if (!shell.phone || e.touches.length > 1 || e.target.closest(OWN)) { s = null; return; } const t = e.touches[0]; s = { x: t.clientX, y: t.clientY, ly: t.clientY, t: e.timeStamp, v: 0, k: '', el: e.target }; }, { passive: true });
  box.addEventListener('touchmove', e => {
    if (!s || !cur) return; const t = e.touches[0], dx = t.clientX - s.x, dy = t.clientY - s.y, side = cur.side;
    if (!s.k) {
      if (Math.hypot(dx, dy) < 7) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.3) s.k = innerScroll(s.el, cur.root, true) ? 'free' : 'x';
      else { const inn = innerScroll(s.el, box === side ? side : cur.root, false); s.k = inn && inn !== side ? 'free' : 'y'; cancelAnimationFrame(anim); }
    }
    if (s.k === 'free') return; if (e.cancelable) e.preventDefault(); if (s.k === 'x') return;
    const d = t.clientY - s.ly, dt = Math.max(1, e.timeStamp - s.t), low = Math.min(vh, heights().tall); s.v = s.v * .6 + d / dt * 400; s.ly = t.clientY; s.t = e.timeStamp;
    let rest = d; // отрицательное: палец вверх
    if (rest < 0) { const m = Math.min(-rest, Math.max(0, vh - low)); if (m) { setH(vh - m); rest += m; } if (rest && box === side) side.scrollTop -= rest; s.in = !!rest; }
    else { if (box === side && side.scrollTop > 0) { const m = Math.min(rest, side.scrollTop); side.scrollTop -= m; rest -= m; s.in = true; } if (rest) { setH(Math.min(heights().peek, vh + rest)); s.in = false; } }
  }, { passive: false });
  const up = e => {
    const q = s; s = null; if (!q || !cur) return;
    if (q.k === 'x') { const dx = e.changedTouches[0].clientX - q.x; if (Math.abs(dx) > 56) swipeTab(dx < 0 ? 1 : -1); return; }
    if (q.k !== 'y') return; let v = e.timeStamp - q.t > 90 ? 0 : q.v;
    if (q.in) { const side = cur.side; let last = performance.now(); const go = now => { const dt = Math.min(.032, (now - last) / 1000); last = now; const was = side.scrollTop; side.scrollTop -= v * 2.2 * dt; v *= Math.exp(-3.2 * dt); if (Math.abs(v) > 14 && side.scrollTop !== was) glide = requestAnimationFrame(go); }; glide = requestAnimationFrame(go); if (Math.abs(vh - heights()[shell.snap]) > 1) settle(0); return; }
    settle(v);
  };
  box.addEventListener('touchend', up); box.addEventListener('touchcancel', up);
}
function swipeTab(d) {
  const l = $$('.tabs button', cur.dock), i = l.findIndex(b => b.getAttribute('aria-pressed') === 'true'), n = l[i + d]; if (i < 0 || !n) return;
  n.click(); requestAnimationFrame(() => { if (!cur) return; $('.tabs [aria-pressed=true]', cur.dock)?.scrollIntoView({ inline: 'center', block: 'nearest' }); if (!calm.matches) for (const b of [cur.side, $('.tiles', cur.dock)]) b?.animate([{ transform: `translateX(${d * 36}px)`, opacity: .2 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
}

// ---------- подключения других модулей ----------
// Общее поле просьбы (ui/say.js): { on(), open({ keys, title, listen }), keysOf(группа) }
let mic = null; export function registerMic(m) { mic = m; barKey = ''; sync(); }
// Место в меню «Ещё»: { id, n, group: 'Показать'|'Моё', icon, run()|href, modes? }
const extra = new Map(); export function registerMenu(q) { if (q?.id && q.n) extra.set(q.id, { group: 'Показать', icon: 'more', ...q }); } export const menuItem = id => extra.get(id);

// ---------- сворачиваемые настройки ----------
const shut = new Map(), more = new Map();
function tidy(side) {
  const groups = [...side.children].filter(g => g.firstElementChild?.tagName === 'H2' && [...g.children].filter(c => !c.matches('.fh-mic')).length > 1); let n = 0;
  for (const g of groups) {
    const h = g.firstElementChild; micOf(g, h); const fixed = g.matches('.mc-p,.pf-p,.warn,[data-open]') || [...g.children].filter(c => !c.matches('.fh-mic')).length === 2 && g.children[1].matches('.note,.btn');
    if (!fixed) {
      const key = modeNow() + h.textContent, no = n++; g.dataset.fold = key;
      if (!h.hasAttribute('role')) { h.setAttribute('role', 'button'); h.tabIndex = 0; }
      const s = shut.has(key) ? shut.get(key) : shell.phone && no > 1; if (g.classList.contains('shut') !== s) g.classList.toggle('shut', s); if (h.getAttribute('aria-expanded') !== String(!s)) h.setAttribute('aria-expanded', !s);
    }
    if ($(':scope>.more', g)) continue;
    const rows = [...g.children].filter(r => r.matches('.row,.chk')), long = rows.length > 6; let seen = 0;
    const hide = rows.filter(r => r.hasAttribute('data-more') || !r.hasAttribute('data-main') && long && ++seen > 4); if (!hide.length) continue;
    const key = modeNow() + h.textContent, d = document.createElement('details'); d.className = 'more'; d.dataset.key = key; d.open = !!more.get(key); d.innerHTML = `<summary>Ещё настройки<small>${hide.length}</small></summary>`;
    hide[0].before(d); d.append(...hide);
  }
}
// Микрофон у заголовка: просьба отсюда меняет только эту группу
function micOf(g, h) {
  const has = $(':scope>.fh-mic', g), keys = mic?.on() && !g.matches('.mc-p,.pf-p,.warn') ? mic.keysOf(g) : []; if (!keys.length) return has?.remove(); if (has) { has._k = keys; return; }
  const b = document.createElement('button'); b.type = 'button'; b.className = 'fh-mic'; b._k = keys; b.setAttribute('aria-label', 'Сказать, что поменять: ' + h.textContent); b.innerHTML = icon('mic'); b.onclick = e => { e.stopPropagation(); mic.open({ keys: b._k, title: h.textContent.trim(), listen: shell.phone }); }; g.append(b); g.classList.add('fh');
}
document.addEventListener('toggle', e => { const k = e.target.dataset?.key; if (k && e.target.matches('.more')) more.set(k, e.target.open); }, true);
const fold = h => { const g = h.parentElement, s = !g.classList.contains('shut'); shut.set(g.dataset.fold, s); g.classList.toggle('shut', s); h.setAttribute('aria-expanded', !s); };
document.addEventListener('click', e => { const h = e.target.closest?.('.sh-s [data-fold]>h2'); if (h) fold(h); });
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-fold]>h2')) { e.preventDefault(); fold(e.target); } });

// ---------- листы поверх экрана: снизу на телефоне, сбоку на компьютере ----------
export function openSheet(html, { cls = '', label: name = '', onClose } = {}) {
  const d = document.createElement('dialog'); d.className = 'lay ' + cls; if (name) d.setAttribute('aria-label', name);
  d.innerHTML = `<div class="lay-g"><i></i><button class="ic lay-x" aria-label="Закрыть"><svg width="20" height="20" viewBox="0 0 18 18"><path d="M4 4l10 10M14 4L4 14" stroke="currentColor" stroke-width="1.700" stroke-linecap="round"/></svg></button></div><div class="lay-b">${html}</div>`;
  document.body.append(d); d.showModal(); d.focus?.(); const body = $('.lay-b', d); let gone = false;
  const close = () => { if (gone) return; gone = true; onClose?.(); if (calm.matches) return d.remove(); d.classList.add('out'); d.getBoundingClientRect(); setTimeout(() => d.remove(), 240); };
  d.addEventListener('cancel', e => { e.preventDefault(); close(); }); d.addEventListener('click', e => { if (e.target === d || e.target.closest('.lay-x')) close(); });
  let s = null; // свайп вниз закрывает, если список в начале
  d.addEventListener('touchstart', e => { s = !shell.phone || e.touches.length > 1 || e.target.closest(OWN) || body.contains(e.target) && body.scrollTop > 0 ? null : { y: e.touches[0].clientY, x: e.touches[0].clientX, d: 0, t: e.timeStamp }; }, { passive: true });
  d.addEventListener('touchmove', e => { if (!s) return; const y = e.touches[0].clientY - s.y, x = e.touches[0].clientX - s.x; if (!s.on) { if (Math.hypot(x, y) < 7) return; if (y < 0 || Math.abs(x) > y) { s = null; return; } s.on = true; d.style.transition = 'none'; } if (e.cancelable) e.preventDefault(); s.d = Math.max(0, y); d.style.transform = `translateY(${s.d}px)`; }, { passive: false });
  const up = e => { if (!s?.on) { s = null; return; } d.style.transition = ''; if (s.d > 130 || s.d / Math.max(1, e.timeStamp - s.t) > .55 && s.d > 24) close(); else d.style.transform = ''; s = null; };
  d.addEventListener('touchend', up); d.addEventListener('touchcancel', up);
  return { el: d, body, close };
}

// ---------- нижнее меню ----------
const SHOW = new Set(['uchastok', 'syomka', 'proekt']); // показ проекта: отдельная группа в меню
const BAR = { dom: ['dom', 'konstruktor', 'sborka', 'smeta'], predmet: ['predmet', 'predmet-konstruktor', 'predmet-sborka', 'predmet-scena'], cars: ['cars-konstruktor', 'cars-garazh', 'cars', 'cars-sborka', 'cars-drive'], obust: ['obust', 'obust-stili', 'obust-spisok', 'obust-fajly'] };
const SHORT = { sloi: 'Слои', 'obust-spisok': 'Закупка', 'proekt-nastroyki': 'Цена', 'cars-voda': 'Вода', proekt: 'Страница', referens: 'По картинке', paket: 'Пакет', 'cars-smeta': 'Закупка', 'cars-drive': 'Тест-драйв' };
const IC = {
  dom: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', konstruktor: 'M4 20l4-1L19 8l-3-3L5 16zM13.500 7.500l3 3', sborka: 'M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9', smeta: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6',
  predmet: 'M12 5v14M5 12h14', scena: 'M4 18V9M20 18V9M4 14h16M7 14V6h10v8', cars: 'M4 16v-3l2-5h12l2 5v3zM6.500 19v-3M17.500 19v-3M4 13h16', garazh: 'M3 20V9l9-5 9 5v11M7 20v-8h10v8M7 16h10', drive: 'M12 13l4-4M4 17a8 8 0 1 1 16 0', rayon: 'M4 20v-8l4-3 4 3v8M12 20V8l4-4 4 4v12z', referens: 'M4 6h16v13H4zM4 16l5-5 4 4 2-2 5 4M15.500 10h.01', chertezhi: 'M5 3h10l4 4v14H5zM15 3v4h4M8 12h8M8 16h5', raskroy: 'M4 5h16v14H4zM4 11h10M14 5v14M14 14h6', raschety: 'M4 20V4M4 20h16M8 16v-4M12 16V8M16 16v-6',
  paket: 'M4 8l8-4 8 4v9l-8 4-8-4zM12 12v9M4 8l8 4 8-4', fajly: 'M4 6h6l2 2h8v11H4z', detali: 'M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7zM12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M18.400 5.600l-2.100 2.100M7.700 16.300l-2.100 2.100', elektrika: 'M13 3L6 13h5l-1 8 8-11h-6z', obust: 'M5 11V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v4M3 11h3v4h12v-4h3v7H3zM6 18v2M18 18v2', stili: 'M12 4a8 8 0 1 0 0 16c2 0 1-2 2-3s6 0 6-5-4-8-8-8zM8 11h.01M12 8h.01M16 11h.01', spisok: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', more: 'M5 12h.01M12 12h.01M19 12h.01',
  mic: 'M12 3.500a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3', film: 'M4 6h16v12H4zM8 6v12M16 6v12M4 10h4M4 14h4M16 10h4M16 14h4', page: 'M5 4h14v16H5zM5 9h14M8 13h5M8 16h8', award: 'M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM8.500 14L7 21l5-2.500L17 21l-1.500-7', box: 'M4 8l8-4 8 4v9l-8 4-8-4zM12 12v9M4 8l8 4 8-4', tree: 'M12 21v-6M12 3l5 7h-3l4 5H6l4-5H7z', sloi: 'M12 4l9 4.500-9 4.500-9-4.500zM3 12.500l9 4.500 9-4.500M3 16.500l9 4.500 9-4.500', seti: 'M12 3s6 6.500 6 11a6 6 0 0 1-12 0c0-4.500 6-11 6-11zM9.500 14.500a2.500 2.500 0 0 0 2.500 2.500', test: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 2 3h10a2 2 0 0 0 2-3l-5-9V3M7.500 15h9', uchastok: 'M12 21v-6M12 3l5 7h-3l4 5H6l4-5H7z', syomka: 'M4 6h16v12H4zM8 6v12M16 6v12M4 10h4M4 14h4M16 10h4M16 14h4', proekt: 'M5 4h14v16H5zM5 9h14M8 13h5M8 16h8'
};
const icon = t => { if (/^M/.test(t)) IC[t] ||= t; const k = IC[t] ? t : t.split('-').pop(); return `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${t === 'more' ? 3 : 1.7}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[k] || IC.sborka}"/></svg>`; };
const links = () => $$('#nav a').map(a => ({ id: a.hash.slice(1), n: a.textContent.trim(), on: a.getAttribute('aria-current') === 'page' }));
let barKey = '';
function bar() {
  let b = $('#bar'); if (!b) { b = document.createElement('nav'); b.id = 'bar'; b.setAttribute('aria-label', 'Главные разделы'); document.body.append(b); b.onclick = e => { const q = e.target.closest('button'); if (q) q.matches('.bm') ? mic?.open({ listen: true }) : menu(); }; }
  const L = links(); if (!L.length) return; const say = !!mic?.on(), lim = say ? 3 : 4, want = BAR[modeNow(L[0].id)].slice(0, lim), four = [...want.map(k => L.find(q => q.id === k)).filter(Boolean)]; for (const q of L) if (four.length < lim && !four.includes(q)) four.push(q);
  const on = L.find(q => q.on), out = on && !four.includes(on), key = L.map(q => q.id + q.on).join() + say; if (key === barKey) return; barKey = key; const md = $('#mode'), mo = $('#mode [aria-pressed=true]'); if (md && mo) md.scrollLeft = mo.offsetLeft - md.offsetLeft - (md.clientWidth - mo.offsetWidth) / 2; const nm = q => esc(SHORT[q.id] || q.n);
  b.innerHTML = four.map((q, i) => `${say && i === 2 ? `<button type="button" class="bm" aria-label="Сказать, что изменить"><span>${icon('mic')}</span></button>` : ''}<a href="#${esc(q.id)}"${q.on ? ' aria-current="page"' : ''}><span>${icon(q.id)}</span><b>${nm(q)}</b></a>`).join('') + `<button type="button" aria-haspopup="dialog"${out ? ' class="on"' : ''}><span>${icon(out ? on.id : 'more')}</span><b>${out ? nm(on) : 'Ещё'}</b></button>`;
}
function menu() {
  const m = $$('#mode button').map(b => `<button data-go="${esc(b.dataset.mode)}" aria-pressed="${b.getAttribute('aria-pressed')}">${esc(b.textContent)}</button>`).join(''), ap = $$('.apps a').map(a => `<a href="${esc(a.getAttribute('href'))}"${a.getAttribute('aria-current') ? ' aria-current="page"' : ''}>${a.innerHTML}</a>`).join(''), D = window.DOMP, L = links(), md = modeNow(), lk = q => `<a href="#${esc(q.id)}"${q.on ? ' aria-current="page"' : ''}>${icon(q.id)}<b>${esc(q.n)}</b></a>`, ex = g => [...extra.values()].filter(q => q.group === g && (!q.modes || q.modes.includes(md))).map(q => q.href ? `<a href="${esc(q.href)}">${icon(q.icon)}<b>${esc(q.n)}</b></a>` : `<button type="button" data-x="${esc(q.id)}">${icon(q.icon)}<b>${esc(q.n)}</b></button>`), part = (n, l) => l.length ? `<div>${n ? `<h3>${n}</h3>` : ''}<div class="mn-g">${l.join('')}</div></div>` : '';
  const s = openSheet(`<div class="mn"><div class="mn-m">${m}</div>${part('', L.filter(q => !SHOW.has(q.id)).map(lk))}${part('Показать', [...L.filter(q => SHOW.has(q.id)).map(lk), ...ex('Показать')])}${part('Моё', ex('Моё'))}${D?.on && !$('.apps a[href*="cabinet"]') ? `<div class="mn-a"><a href="../cabinet/${D.user ? '' : '#login'}">${D.user ? 'Личный кабинет' : 'Войти или создать аккаунт'}</a><a href="../market/">Маркетплейс</a></div>` : ''}<div class="mn-a">${ap}</div>${install ? '<button class="btn go" data-inst>Установить на телефон</button>' : ''}</div>`, { label: 'Все разделы', cls: 'lay-m' });
  s.el.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) $$('#mode button').find(b => b.dataset.mode === g.dataset.go)?.click(); if (e.target.closest('[data-inst]')) { install.prompt(); install = null; } const x = e.target.closest('[data-x]'); if (g || x || e.target.closest('a[href^="#"],[data-inst]')) s.close(); if (x) extra.get(x.dataset.x)?.run?.(); });
}

// ---------- клавиатура телефона ----------
const vv = window.visualViewport;
vv?.addEventListener('resize', () => { const up = phoneQ.matches && innerHeight - vv.height > 140 && /INPUT|TEXTAREA/.test(document.activeElement?.tagName); document.documentElement.classList.toggle('kb', up); document.body.style.height = up ? vv.height + 'px' : ''; if (up) { scrollTo(0, 0); setTimeout(() => document.activeElement?.scrollIntoView({ block: 'center' }), 60); } });
document.addEventListener('focusin', e => { if (shell.phone && cur?.side.contains(e.target) && e.target.matches('textarea,input:not([type=range],[type=checkbox],[type=color],[type=file])') && ['peek', 'half'].includes(shell.snap)) snap('tall'); });

// ---------- установка на телефон ----------
let install = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); install = e; });
if (!$('script[data-mode=claude]') && location.protocol.startsWith('http')) {
  const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.append(l);
  navigator.serviceWorker?.register('sw.js', { scope: './' }).catch(() => { /* без офлайна */ });
}

// ---------- слежение за страницей ----------
let last = ''; function sync() { adopt(); bar(); const t = tabNow(); if (t !== last) { const p = $('#page:not([hidden]) .wrap, #items:not([hidden]) .wrap'); if (last && p && !calm.matches) p.animate([{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' }); last = t; } }
new MutationObserver(sync).observe($('#main'), { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] });
new MutationObserver(bar).observe($('#nav'), { childList: true }); sync();
new ResizeObserver(() => { if (cur) place(); }).observe($('#main'));
phoneQ.addEventListener('change', () => { if (cur) { shut.clear(); tidy(cur.side); place(); } });
