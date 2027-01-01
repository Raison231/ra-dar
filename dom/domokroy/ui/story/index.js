// Раздел «Сюжет»: одиночная история «Первый вечер» и знакомство с каждым домом. Договор: update-2027/syuzhet.md
import { PRESETS, newProject } from '../../engine/catalog.js';
import { CSS } from './css.js';
import { load, openProject, fun } from './keep.js';
import { wake, starRow, clock, esc } from './wake.js';
export const TABS = [['syuzhet', 'Сюжет'], ['syuzhet-doma', 'Знакомство с домами']];
let ctx = null, el = null, game = null, tag = 'all', from = 'syuzhet';
const pic = id => new URL(`../../thumbs/${id}.webp`, import.meta.url).href, img = n => new URL(`./img/${n}.webp`, import.meta.url).href;
const TAGS = [['all', 'Все'], ['un', 'Ещё спят'], ['small', 'Маленькие'], ['mount', 'Горы'], ['sea', 'Вода'], ['valley', 'Долина'], ['round', 'Круглые'], ['form', 'Необычные'], ['wood', 'Дерево'], ['stone', 'Камень'], ['big', 'Большие'], ['gar', 'С гаражом']];
export const CH = [['build', 'Построил', 'Место, дом и порядок стройки'], ['wake', 'Прогулялся', 'Разбудили дом и нашли кота'], ['shop', 'Обжил', 'Вещи и машина во дворе'], ['buy', 'Купил', 'Цена вашего дома и учебный заказ'], ['end', 'Позвал гостей', 'Вечер, ради которого всё']];
export function mount(c) { ctx = c; el = c.el; if (!document.querySelector('#pvCss')) { const s = document.createElement('style'); s.id = 'pvCss'; s.textContent = CSS; document.head.append(s); } el.addEventListener('click', click); }
export function unmount() { stop(); el?.removeEventListener('click', click); if (el) el.innerHTML = ''; el = null; }
export const status = () => ({ name: 'Сюжет', canUndo: false, canRedo: false });
export const update = c => { ctx = { ...ctx, ...c }; };
function stop() { game?.end(); game = null; }
export function route(tab) {
  stop(); const h = tab || 'syuzhet'; if (h === 'syuzhet-istoriya') { const g = ++route.n; import('./tale.js').then(m => { if (g === route.n && el) game = m.tale(el, { ctx, onExit: () => go('syuzhet') }); }); return; } route.n++;
  if (h === 'syuzhet-moy') { const q = ctx.house(); from = 'syuzhet-doma'; return play(structuredClone(q.P), !q.P.preset || changed(q.P)); }
  const m = /^syuzhet-dom-(.+)$/.exec(h); if (m && PRESETS.some(p => p.id === m[1])) return play(newProject(m[1]));
  h === 'syuzhet-doma' ? houses() : home();
}
route.n = 0;
const go = h => { if (location.hash === '#' + h) route(h); else location.hash = h; };
const changed = P => { try { const q = newProject(P.preset), k = p => JSON.stringify(p.mods.map(m => [m.fam, m.p, m.openings?.length])); return k(P) !== k(q); } catch { return true; } };
function play(P, own) { game = wake(el, { P, own, onExit: () => go(from), onDone: () => go(from), onAgain: () => { const h = location.hash.slice(1); stop(); route(h); }, onMine: id => { if (own) return go('dom'); stop(); const b = document.createElement('button'); b.dataset.preset = id; b.hidden = true; document.body.append(b); location.hash = 'dom'; setTimeout(() => { b.click(); b.remove(); }, 80); } }); }
function home() {
  const s = load(), t = s.tale, n = Object.keys(s.h).length, at = t ? CH.findIndex(c => c[0] === t.ch) : -1, H = ctx.house?.();
  el.innerHTML = `<div class="pv"><section class="pv-hero"><img src="${img('hero')}" alt=""><div><h1>Первый вечер</h1><p>Дедушка Отар отдал вам участок и уже позвал гостей. Дома пока нет. До вечера его нужно построить, разбудить и обжить.</p><div class="pv-bt"><button class="btn go" data-s="story">${t ? 'Продолжить' : s.done ? 'Сыграть ещё раз' : 'Начать историю'}</button>${t ? '<button class="btn" data-s="anew">Начать заново</button>' : ''}</div></div></section>
  <ol class="pv-ch">${CH.map(([k, a, b], i) => `<li class="${s.done && !t || i < at ? 'ok' : i === at ? 'now' : ''}"><b>${a}</b><span>${b}</span></li>`).join('')}</ol>
  <section style="display:grid;gap:14px"><div class="pv-hd"><h2>Познакомьтесь с каждым домом</h2><p>${n ? `Проснулись ${n} из ${PRESETS.length}` : `${PRESETS.length} домов спят и ждут`}</p></div><p class="pv-note" style="font-size:15px;max-width:62ch">Вечером в доме темно. Вы заходите, зажигаете свет, отвечаете на вопросы дома и ищете кота Мцвади. Пять минут, и вы знаете, как дом устроен.</p>
  <div class="pv-gr">${next(s).map(p => card(p, s)).join('')}</div><div class="pv-bt"><a class="btn" href="#syuzhet-doma">Все дома</a>${H?.B ? `<a class="btn" href="#syuzhet-moy">Разбудить мой дом</a>` : ''}</div></section></div>`;
}
const next = s => { const un = PRESETS.filter(p => !s.h[p.id]), k = Math.floor(Date.now() / 864e5); return un.length ? Array.from({ length: Math.min(4, un.length) }, (_, i) => un[(k * 5 + i * 17) % un.length]).filter((p, i, a) => a.indexOf(p) === i) : PRESETS.slice(0, 4); };
const card = (p, s) => { const q = s.h[p.id]; return `<button data-h="${p.id}" class="${q ? '' : 'un'}"><img src="${pic(p.id)}" alt="" loading="lazy"><b>${esc(p.n)}</b>${q ? `<span>${starRow(q.s)}</span>` : `<small class="note">${esc(p.d)}</small>`}</button>`; };
function houses() { const s = load(), L = PRESETS.filter(p => tag === 'all' || (tag === 'un' ? !s.h[p.id] : (p.g || '').split(' ').includes(tag))), st = Object.values(s.h).reduce((a, q) => a + q.s, 0);
  el.innerHTML = `<div class="pv"><div style="display:grid;gap:10px"><h1>Дома спят</h1><p class="lead">Проснулись ${Object.keys(s.h).length} из ${PRESETS.length}. Звёзд собрано: ${st} из ${PRESETS.length * 3}.</p></div><div class="pv-chips" role="group" aria-label="Какие дома показать" data-noswipe>${TAGS.map(([k, n]) => `<button data-t="${k}" aria-pressed="${k === tag}">${n}</button>`).join('')}</div>${L.length ? `<div class="pv-gr">${L.map(p => card(p, s)).join('')}</div>` : '<p>Здесь все дома уже проснулись.</p>'}</div>`; }
function click(e) { const b = e.target.closest('[data-h],[data-t],[data-s]'); if (!b || game) return; const d = b.dataset; if (d.h) { from = location.hash.slice(1) || 'syuzhet'; location.hash = 'syuzhet-dom-' + d.h; } if (d.t) { tag = d.t; houses(); } if (d.s === 'story') go('syuzhet-istoriya'); if (d.s === 'anew') import('./keep.js').then(k => { k.save(s => { s.tale = null; }); go('syuzhet-istoriya'); }); }
export { openProject, fun, clock };
