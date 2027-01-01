// Верхняя лента режимов на телефоне: сдвигается пальцем, сначала три главных режима, дальше режимы открытого дома из ui/modes.js
// Новый режим появляется сам, когда владелец ставит ему on: 1. Договор: update-2027/interface.md, 5д
import { MODES } from './modes.js';
import { menuItem } from './shell.js';
const $ = (s, r = document) => r.querySelector(s), calm = matchMedia('(prefers-reduced-motion:reduce)');
// Вход в режим: адрес, где сразу открыт конструктор
const MAIN = [['dom', 'Дома', 'dom'], ['predmet', 'Предметы', 'predmet'], ['cars', 'Техника', 'cars']];
const SHORT = { proekt: 'Страница' };
const MORE = MODES.filter(m => m.on).map(m => [m.id, SHORT[m.id] || m.n]);
const tab = () => location.hash.slice(1) || 'dom', main = () => $('#mode [aria-pressed=true]')?.dataset.mode || 'dom';
const active = () => { const t = tab(); return MORE.find(([k]) => t === k || t.startsWith(k + '-'))?.[0] || main(); };

const box = document.createElement('div'); box.id = 'rib';
box.innerHTML = `<nav aria-label="Режимы"><i aria-hidden="true"></i>${MAIN.map(([k, n, h]) => `<a href="#${h}" data-k="${k}">${n}</a>`).join('')}<s aria-hidden="true"></s>${MORE.map(([k, n]) => `<a href="#${k}" data-k="${k}">${n}</a>`).join('')}</nav>`;
$('#mode').after(box);
const nav = box.firstChild, pill = $('i', nav);

const edges = () => { box.classList.toggle('l', nav.scrollLeft > 4); box.classList.toggle('r', nav.scrollLeft < nav.scrollWidth - nav.clientWidth - 4); };
let now = '', wide = 0;
function paint() {
  if (!nav.clientWidth) { now = ''; return; }
  const k = active(); if (k === now && wide === nav.clientWidth) return; const first = !now; now = k; wide = nav.clientWidth;
  let a; for (const q of nav.querySelectorAll('a')) { if (q.dataset.k === k) { a = q; q.setAttribute('aria-current', 'page'); } else q.removeAttribute('aria-current'); } if (!a) return;
  pill.style.transition = first ? 'none' : ''; pill.style.width = a.offsetWidth + 'px'; pill.style.transform = `translateX(${a.offsetLeft}px)`;
  nav.scrollTo({ left: a.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2, behavior: first || calm.matches ? 'auto' : 'smooth' }); edges();
}
nav.addEventListener('scroll', edges, { passive: true });
// Съёмка из «Техники» и «Предметов» снимает то, что открыто, а не дом
nav.addEventListener('click', e => { const a = e.target.closest('a'); if (a?.dataset.k !== 'syomka' || active() === 'dom') return; const q = menuItem('film-' + active()); if (q) { e.preventDefault(); q.run(); } });
new MutationObserver(paint).observe($('#mode'), { childList: true }); addEventListener('hashchange', paint); new ResizeObserver(paint).observe(nav);
document.fonts?.ready.then(() => { now = ''; paint(); }); paint();
