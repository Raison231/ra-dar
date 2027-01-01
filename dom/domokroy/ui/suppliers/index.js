// Раздел «Производства» (#zavody): карта, список по расстоянию, подбор под дом, мой список. Договор: /mnt/project-files/update-2027/proizvodstva.md
import * as E from '../../engine/suppliers/index.js';
import { SupMap } from './map.js';
import * as C from './card.js';
import { here, setHere } from './place.js';
import { snap, shell } from '../shell.js';
import { registerSay } from '../say.js';
const { esc, nf, plural } = C;
export const TABS = [['zavody', 'Производства'], ['zavody-dom', 'Для моего дома'], ['zavody-spisok', 'Мой список']];
let ctx, el, S, M, tab = 'zavody', cat = '', q = '', makers = false, land = new Set(), sort = 'km', sel = null, lim = 30, res = [], ND = null, open = new Set(), y0 = 0, st;
const $ = s => el.querySelector(s), side = () => $('[data-sh=side]'), dock = () => $('[data-sh=dock]');

export function mount(c) {
  ctx = c; el = c.el; C.css(); el.innerHTML = `<div data-sh="root"><div data-sh="view"><div data-sh="host"></div><div class="zv-lg" data-hud><span><i></i>Производство</span><span><i class="s"></i>Магазин</span><span><i class="r"></i>Известен только город</span></div><div class="zv-t" data-hud><button data-zv="in" aria-label="Приблизить">+</button><button data-zv="out" aria-label="Отдалить">−</button></div></div><section data-sh="dock" aria-label="Что ищем"></section><aside data-sh="side" aria-label="Список производств"><p class="note" role="status">Загружаю базу…</p></aside></div>`;
  M = new SupMap($('[data-sh=host]'), { pick: id => choose(id, { fly: false }), none: () => { if (sel && !shell.phone) choose(null); } }); el.addEventListener('click', click); el.addEventListener('input', input); el.addEventListener('change', changed); window.addEventListener('dk:city', moved);
  E.load().then(s => { if (ctx !== c) return; S = s; paint(1); }).catch(e => { console.error(e); if (ctx === c) side().innerHTML = '<p>База не загрузилась. Проверьте связь и откройте раздел ещё раз.</p>'; });
}
export function unmount() { M?.stop(); M = null; clearTimeout(st); el.removeEventListener('click', click); el.removeEventListener('input', input); el.removeEventListener('change', changed); window.removeEventListener('dk:city', moved); ctx = null; ND = null; }
export function update(c) { Object.assign(ctx, c); }
export function route(t) {
  const k = String(t || '').split('-').slice(1).join('-'); if (k === 'dom' || k === 'spisok') tab = t; else if (k.startsWith('p-')) { tab = 'zavody'; sel = k.slice(2); } else { if (k) { cat = k; q = ''; sel = null; lim = 30; } tab = 'zavody'; }
  if (k !== 'dom' && k !== 'spisok' && !k.startsWith('p-') && tab === 'zavody' && !k) sel = null; if (S && M) paint(1);
}
const moved = () => { lim = 30; paint(1); };

// ---------- данные ----------
function find() {
  const at = here(), L = E.near(S, { cats: cat ? [cat] : [], at, countries: [...land], makers, q }); if (sort !== 'price' || !cat) return L; const u = {}; for (const r of L) if (r.price) { const k = E.comp(r.price).unit; u[k] = (u[k] || 0) + 1; }; const un = Object.keys(u).sort((a, b) => u[b] - u[a])[0], v = r => r.price && E.comp(r.price).unit === un ? E.toCur(S, E.comp(r.price).price, r.price.cur, 'GEL') ?? 1e12 : r.price ? 1e13 : 1e14; return L.sort((a, b) => v(a) - v(b) || (a.road ?? 1e9) - (b.road ?? 1e9));
}
function need() { if (ND) return ND; const e = ctx.house().D.est; return ND = E.needs([...e.rows, ...(e.fin?.rows || []), ...(e.eng?.rows || [])]); }
const qty = g => Object.entries(g.q).filter(([u]) => /м³|м²|лист|кг|^м$|шт|компл/.test(u)).sort((a, b) => g.rows.filter(r => r.unit === b[0]).reduce((s, r) => s + r.sum, 0) - g.rows.filter(r => r.unit === a[0]).reduce((s, r) => s + r.sum, 0)).slice(0, 2).map(([u, v]) => u === 'кг' && v > 1500 ? `${nf(v / 1000, 1)} т` : `${nf(v, v < 10 ? 1 : 0)} ${u}`).join(', ');
const needText = g => g.rows.slice(0, 5).map(r => `${r.name}, ${nf(r.qty, r.qty < 10 ? 1 : 0)} ${r.unit}`).join('; ');
const pin = r => ({ id: r.p.id, n: r.p.name, lat: r.p.lat, lng: r.p.lng, maker: E.MAKERS.has(r.p.kind), rough: r.p.geo === 'city', via: r.via });

// ---------- экран ----------
function paint(fit) {
  if (!S || !M) return; const at = here(), one = sel && S.byId.get(sel); if (sel && !one) sel = null; let show;
  if (tab === 'zavody') { res = find(); show = res; } else if (tab === 'zavody-dom') { const o = { at, countries: [...land] }; res = need().map(g => ({ g, L: E.near(S, { ...o, cats: [g.cat], n: 4 }) })); const u = new Map(); for (const r of res) if (r.L[0]) u.set(r.L[0].p.id, r.L[0]); show = [...u.values()]; } else { show = C.mine().map(m => S.byId.get(m.id)).filter(Boolean).map(p => ({ p, ...(p.lat != null ? E.way(at, p) : { km: null, road: null }) })); res = show; }
  if (one && !show.some(r => r.p.id === sel)) show = [...show, { p: one, ...(one.lat != null ? E.way(at, one) : {}) }];
  M.pad = shell.phone ? { t: 16, r: 16, b: 34, l: 16 } : { t: 20, r: 60, b: 20, l: 20 }; M.set({ items: show.filter(r => r.p.lat != null).map(pin), home: at, sel }); paintDock(); paintSide();
  if (fit) requestAnimationFrame(() => M && (one ? flyTo(one) : M.fit([at, ...show.filter(r => r.p.lat != null).slice(0, tab === 'zavody' ? 8 : 40).map(r => r.p)], 11.5)));
}
const flyTo = p => { if (p.lat == null) return; const at = here(), w = E.way(at, p); M.fit([at, p, ...(w.via ? [w.via] : [])], 14); };
function choose(id, o = {}) { const s = side(); if (!sel && id) y0 = s.scrollTop; sel = id; M.set({ sel }); if (id && o.fly !== false) flyTo(S.byId.get(id)); paint(); s.scrollTop = id ? 0 : y0; if (id && shell.phone && ['peek', 'full'].includes(shell.snap)) snap('half'); }

function paintDock() {
  const n = {}; for (const p of S.places) if (!land.size || land.has(p.c)) for (const k of p.cats) n[k] = (n[k] || 0) + 1; const L = S.cats.filter(c => n[c.id] || c.id === cat), h = tab !== 'zavody' ? '' : `<div class="tabs" role="group" aria-label="Что ищем"><button data-zvc="" aria-pressed="${!cat}">Всё</button>${L.map(c => `<button data-zvc="${c.id}" aria-pressed="${c.id === cat}">${esc(c.n[0].toUpperCase() + c.n.slice(1))}</button>`).join('')}</div>`, d = dock();
  if (d._h !== h) { const x = d.querySelector('.tabs')?.scrollLeft || 0; d._h = h; d.innerHTML = h; const t = d.querySelector('.tabs'); if (t) { t.scrollLeft = x; const a = t.querySelector('[aria-pressed=true]'), r = a.offsetLeft - t.offsetLeft; if (r < x || r + a.offsetWidth > x + t.clientWidth) t.scrollLeft = r - 40; } } d.hidden = !h;
}
const city = () => { const a = here(); return `<button class="zv-c" data-zv="city"><span><small>${a.src === 'house' ? 'Ищу от вашего дома' : 'Ищу от места'}</small><b>${esc(a.n)}</b></span><em>Сменить</em></button>`; };
const lands = () => `<div class="seg" role="group" aria-label="Страна">${Object.entries(E.COUNTRY).map(([k, n]) => `<button data-zv="land:${k}" aria-pressed="${land.has(k)}">${n}</button>`).join('')}</div>`;
function paintSide() {
  const s = side(), one = sel && S.byId.get(sel); if (one) { const g = tab === 'zavody-dom' && res.find(r => r.L.some(l => l.p.id === sel))?.g, m = C.mine().find(q => q.id === sel); s.innerHTML = C.card(S, one, { cats: cat ? [cat] : g ? [g.cat] : [], need: g ? needText(g) : m?.need || '' }); return; }
  if (tab === 'zavody-dom') return sideHome(s); if (tab === 'zavody-spisok') return sideMine(s);
  if (!s.querySelector('#zvq')) s.innerHTML = '<div data-a></div><div class="zv-f"><input id="zvq" type="search" placeholder="Название, город или материал" aria-label="Поиск по базе" autocomplete="off"><div data-b></div></div><div data-c></div>';
  const i = s.querySelector('#zvq'); if (document.activeElement !== i) i.value = q; s.querySelector('[data-a]').innerHTML = city();
  s.querySelector('[data-b]').innerHTML = `<div class="zv-f">${lands()}<div class="seg" role="group" aria-label="Отбор"><button data-zv="makers" aria-pressed="${makers}">Только производства</button>${cat && res.some(r => r.price) ? `<button data-zv="sort" aria-pressed="${sort === 'price'}">Сначала дешевле</button>` : ''}</div></div>`;
  const n = res.length; s.querySelector('[data-c]').innerHTML = n ? `<p class="zv-sum" role="status">${plural(n, 'Нашлось', 'Нашлось', 'Нашлось')} ${n} ${plural(n, 'место', 'места', 'мест')}</p><ul class="zv-l">${res.slice(0, lim).map(r => `<li>${C.row(S, r)}</li>`).join('')}</ul>${n > lim ? `<button class="btn" data-zv="more" style="width:100%">Показать ещё ${Math.min(30, n - lim)}</button>` : ''}` : `<div class="zv-e"><p>${S.places.length ? 'По этим условиям ничего не нашлось.' : 'База производств ещё собирается.'}</p>${S.places.length ? '<button class="btn" data-zv="reset">Сбросить отбор</button>' : ''}</div>`;
}
function sideHome(s) {
  const P = ctx.house().P, L = res, ok = L.filter(r => r.L.length); s.innerHTML = `<div><h3 style="font-size:20px">${esc(P.name || 'Мой дом')}</h3><p class="note" style="margin-top:4px">Что нужно этому дому по расчёту и кто это делает ближе всего.</p></div>${city()}${lands()}${ok.length ? `<button class="btn go" data-zv="all">Всех ближайших в мой список</button>` : ''}<div>${L.map(({ g, L }, i) => `<section class="zv-n"><header><b>${esc(up(S.cat.get(g.cat)?.n || g.cat))}</b><span>${g.sum ? esc(ctx.money(g.sum)) : ''}</span></header><p>${esc(qty(g))}${g.rows[0] ? `. ${esc(g.rows.slice(0, 2).map(r => r.name).join(', '))}${g.rows.length > 2 ? ` и ещё ${g.rows.length - 2}` : ''}` : ''}</p>${L.length ? L.slice(0, open.has(g.cat) ? 4 : 1).map(r => C.row(S, r, { star: false })).join('') + (L.length > 1 && !open.has(g.cat) ? `<button class="zv-b" data-zv="next:${g.cat}">Ещё рядом</button>` : '') : '<p>В базе пока никого нет.</p>'}</section>`).join('')}</div><p class="note">Суммы справа взяты из расчёта дома и примерные. Цены поставщиков указаны у них в карточках.</p>`;
}
const up = t => t[0].toUpperCase() + t.slice(1);
function sideMine(s) { const L = C.mine().filter(m => S.byId.has(m.id)); s.innerHTML = `${city()}${L.length ? `<ul class="zv-l">${L.map(m => { const p = S.byId.get(m.id), w = p.lat != null ? E.way(here(), p) : {}; return `<li>${C.row(S, { p, ...w })}${m.need ? `<p class="note" style="grid-column:1/3;margin:-6px 0 12px">Спросить: ${esc(m.need)}</p>` : ''}</li>`; }).join('')}</ul><div class="btns"><button class="btn go" data-zv="copyall">Скопировать весь список</button><button class="btn" data-zv="clear">Очистить</button></div>` : '<div class="zv-e"><p>Здесь собираются производства, которым вы хотите позвонить. Нажмите звёздочку в списке или соберите всех сразу под свой дом.</p><a class="btn go" href="#zavody-dom" style="text-decoration:none">Подобрать под мой дом</a></div>'}`; }

// ---------- нажатия ----------
async function click(e) {
  const c = e.target.closest('[data-zvc]'); if (c) { cat = c.dataset.zvc; sel = null; lim = 30; if (!cat) sort = 'km'; paint(1); side().scrollTop = 0; return; } const b = e.target.closest('[data-zv]'); if (!b || !S && b.dataset.zv !== 'city') return; const [k, v] = b.dataset.zv.split(':');
  if (k === 'open') choose(v); else if (k === 'back') choose(null); else if (k === 'in') M.zoom(1); else if (k === 'out') M.zoom(-1); else if (k === 'city') C.pickCity(); else if (k === 'more') { lim += 30; paint(); } else if (k === 'makers') { makers = !makers; paint(1); } else if (k === 'sort') { sort = sort === 'price' ? 'km' : 'price'; paint(); } else if (k === 'land') { land.has(v) ? land.delete(v) : land.add(v); paint(1); } else if (k === 'reset') { cat = q = ''; makers = false; land.clear(); sort = 'km'; paint(1); }
  else if (k === 'star') { const on = C.inMine(v); on ? C.dropMine(v) : C.addMine(v, b.dataset.need || ''); const y = side().scrollTop; paint(); side().scrollTop = y; ctx.toast(on ? 'Убрал из моего списка' : 'Добавил в мой список'); }
  else if (k === 'next') { open.add(v); const y = side().scrollTop; paint(); side().scrollTop = y; } else if (k === 'all') { for (const { g, L } of res) if (L[0]) C.addMine(L[0].p.id, needText(g)); ctx.go('zavody-spisok'); ctx.toast('Список для звонков готов'); }
  else if (k === 'clear') { const old = C.mine().slice(); C.clearMine(); paint(); if (old.length) ctx.toast('Список очищен'); }
  else if (k === 'copy') ctx.toast(await C.copy(C.askText(S.byId.get(v), b.dataset.need)) ? 'Запрос скопирован, отправьте его производству' : 'Скопировать не получилось');
  else if (k === 'copyall') { const t = C.mine().filter(m => S.byId.has(m.id)).map(m => { const p = S.byId.get(m.id); return [p.name, [p.city, p.addr].filter(Boolean).join(', '), (p.phone || []).join(', '), p.site, m.need && 'Спросить: ' + m.need].filter(Boolean).join('\n'); }).join('\n\n'); ctx.toast(await C.copy(t) ? 'Список скопирован' : 'Скопировать не получилось'); }
}
function input(e) { if (e.target.id !== 'zvq') return; q = e.target.value; lim = 30; clearTimeout(st); st = setTimeout(() => M && paint(1), 180); }
function changed() { /* всё делает input */ }

// ---------- голос ----------
registerSay('zavody', { what: 'поиск производств', hints: ['Бетонный завод рядом с Батуми', 'Лесопилки в Минске', 'Стекло около Владикавказа'], ready: () => !!S, name: () => 'Производства', fields: () => [], apply() {},
  async ask(t) { const r = E.parse(t); if (!r.cats.length && !r.town && !r.countries.length) return null; const n = [r.cats[0] && S?.cat.get(r.cats[0])?.n, r.town && `от места ${r.town.n}`, r.countries.map(c => E.COUNTRY[c]).join(', ')].filter(Boolean).join(', '); return { text: '', steps: [{ id: 'go', n: `Найти: ${n}` }], async run() { if (!S) S = await E.load(); if (r.town) setHere(r.town); if (r.cats.length) cat = r.cats[0]; land = new Set(r.countries); makers = r.makers; q = ''; sel = null; lim = 30; if (tab !== 'zavody') { tab = 'zavody'; ctx.go('zavody'); } paint(1); const a = res[0]; return { text: a ? `Нашлось ${res.length}. Ближе всего ${a.p.name}, ${E.kmText(a)}.` : 'Рядом ничего не нашлось.', undo: false }; } }; } });
export const __test = { get s() { return { tab, cat, sel, n: res.length, z: M?.z, at: here() }; }, get M() { return M; } };
