// Действия агента, общие для всей платформы. Каждое возвращает { ok, text, … } и ничего не рисует само.
import { PLACES, place, here, best, like, key as words } from '../../engine/agent/parse.js';
import { PRESETS } from '../../engine/catalog.js'; import { OPENINGS, FAMS } from '../../engine/catalog.js'; import * as C from '../../engine/cars/catalog.js';
import { store, kindOf, remove } from '../store.js'; import * as M from '../modes.js'; import * as CR from '../cars.js'; import * as PF from '../predmet.js'; import { openDetail, closeDetail, hasDetails } from '../detail.js';
import * as API from './api.js'; import * as SC from './screen.js'; import { edit, adapter, keyOf } from './edit.js'; import './extras.js';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], wait = ms => new Promise(r => setTimeout(r, ms)), frame = () => wait(40), nf = (v, d = 0) => Number(v).toLocaleString('ru-RU', { maximumFractionDigits: d }), A = () => window.__app;
export const tab = () => location.hash.slice(1) || 'dom', sample = () => A()?.sample && (!window.domKey || window.domKey.has()) ? A().sample : null;
export const area = () => { const t = $('#mode [aria-pressed=true]')?.dataset.mode; return t || (tab().startsWith('cars') ? 'cars' : tab().startsWith('predmet') ? 'predmet' : 'dom'); };
const until = async (f, ms = 8000) => { for (let t = 0; t < ms; t += 60) { try { if (f()) return true; } catch { /* ещё не готово */ } await wait(60); } return false; };
const KIND = { house: 'дом', items: 'предмет', cars: 'техника' }, K2 = { house: 'house', items: 'item', cars: 'car' };
// Кнопки приложения слушают клики по data-*: вызываем их так же, даже если сейчас такой кнопки на экране нет
function tap(attr, v) { const b = document.createElement('button'); b.hidden = true; b.dataset[attr] = v; document.body.append(b); b.click(); b.remove(); }
export const projects = () => [...store.list].sort((a, b) => (b.at || 0) - (a.at || 0)).map(p => ({ id: p.id, n: p.name || 'Без имени', kind: K2[kindOf(p.data)], at: p.at }));
export const openId = () => { const r = area(); return r === 'cars' ? CR.state?.()?.id : r === 'predmet' ? PF.state?.()?.P?.id : A()?.id; };
const title = () => $('#projName')?.textContent || '';

// ---------- детали открытой модели ----------
const SIDE = { front: 'передняя фасад спереди', back: 'задняя сзади', left: 'левая левое слева', right: 'правая правое справа' }, SD = { front: 'спереди', back: 'сзади', left: 'слева', right: 'справа' }, GR = { eng: 'мотор двигатель', wheel: 'колесо колёса', hub: 'тормоза ступица', body: 'корпус кузов', frame: 'рама', cabin: 'салон', fluid: '', elec: 'электрика', steer: 'руль рулевое', susp: 'подвеска' };
const mode = () => API.mods().find(m => m.key === keyOf());
export function parts() {
  const r = area(), out = [], seen = new Set(), m = mode(), add = (id, n, syn, x) => { if (id && !seen.has(id)) { seen.add(id); out.push({ id, n, syn, ...x }); } };
  if (m?.parts) for (const p of m.parts()) add(p.id, p.n, '', { own: m.key });
  if (r === 'dom' && A()) { const { P, B } = A(); if (P.mods.length > 1) P.mods.forEach((m, i) => add('mod:' + i, m.name || P.blds?.[m.bld]?.n || FAMS[m.fam]?.n || 'Постройка', ''));
    P.mods.forEach((m, i) => (m.openings || []).forEach((o, j) => { const c = OPENINGS[o.type]; add(`op:${i}:${j}`, `${c?.k === 'door' || c?.door ? 'Дверь' : 'Окно'} ${SD[o.wall] || 'в крыше'}${o.floor ? ', ' + (o.floor + 1) + ' этаж' : ''}`, `${c?.n || ''} ${SIDE[o.wall] || ''}`); })); for (const g of B.groups) add(g.mark, g.name, ''); }
  if (r === 'cars') { const B = CR.asm?.()?.B, first = new Set(); for (const p of B?.parts || []) if (!p.man) { add(p.mark, p.n.replace(/ [ЛП]$/, ''), first.has(p.g) ? '' : GR[p.g] || ''); first.add(p.g); } }
  if (r === 'predmet') { const V = PF.state?.()?.V; for (const p of V?.b?.parts || []) add(p.mark, p.name || p.n || p.mark, ''); }
  return out;
}
const partNames = p => [p.n, ...(p.syn ? p.syn.split(' ').map(w => w) : []), p.syn ? p.n + ' ' + p.syn : p.n];
export const env = () => ({ area: area(), mode: tab(), projects: projects(), parts: parts().map(p => ({ id: p.id, n: p.n, names: partNames(p) })) });
export const findPart = q => best(q, parts(), partNames)[0];

// ---------- что изменилось: для «Вернуть» ----------
export function snapshot() { const r = area(); try { const own = mode()?.snapshot?.(); if (own != null) return own; if (r === 'dom') return JSON.stringify(A().P); if (r === 'cars') return JSON.stringify(CR.state().P, (k, v) => k === 'pic' ? undefined : v); return JSON.stringify(PF.state().P?.data || null); } catch { return ''; } }
export async function revert(m) { // m: { tab, id, before, n }
  if (tab() !== m.tab) await go(m.tab); if (openId() !== m.id) return { ok: false, text: 'Сейчас открыт другой проект, возвращать здесь нечего.' };
  let i = 0; for (; i < m.n; i++) { if (snapshot() === m.before) break; const u = $('#undo'); if (!u || u.disabled || u.hidden) break; u.click(); await wait(150); } return i ? { ok: true, text: 'Вернул как было.' } : { ok: false, text: 'Отменять уже нечего.' };
}

// ---------- переходы ----------
const SITE = { '@market': '../market/', '@cabinet': '../cabinet/', '@kupit': '../kupit/', '@styk': 'styk', '@studio': 'studio' };
export async function go(to) {
  if (to === '@projects') { closeDetail(); $('#projBtn').click(); await frame(); return { ok: true, text: 'Открыл ваши проекты.' }; }
  if (SITE[to]) { const n = PLACES.find(p => p[0] === to)[1], a = $$('.apps a').find(x => x.textContent.includes(n) || x.getAttribute('href')?.includes(SITE[to].replace(/\.\.\//, ''))); const u = a?.getAttribute('href') || (!$('script[data-mode=claude]') && SITE[to].startsWith('.') ? SITE[to] : ''); if (!u) return { ok: false, text: `«${n}» работает на сайте ra-dar.club/dom.` }; await wait(1400); location.href = u; return { ok: true, text: `Открываю «${n}».`, leave: 1 }; }
  if (to === 'achivki') { if (!window.__fun?.open) await until(() => window.__fun?.open, 4000); if (!window.__fun?.open) return { ok: false, text: 'Ачивки ещё не загрузились.' }; closeDetail(); window.__fun.open(); return { ok: true, text: 'Открыл ачивки.' }; }
  const p = PLACES.find(q => q[0] === to) || (M.modeOf(to) ? [to, M.modeOf(to).n] : null) || (/^(cars|predmet)/.test(to) ? [to, to] : null); if (!p) return { ok: false, text: 'Такого раздела нет.' };
  const m = M.MODES.find(q => to === q.id || to.startsWith(q.id + '-')); if (m ? !m.on : to === 'postroyki') return { ok: false, text: `Раздел «${p[1]}» ещё не включён.` };
  closeDetail(); $$('dialog[open]').forEach(d => { if (!d.matches('.lay-say')) { d.querySelector('.lay-x') ? d.querySelector('.lay-x').click() : d.close?.(); } }); if (tab() === to) return { ok: true, text: `Это уже «${p[1]}».`, same: 1 };
  location.hash = to; const t0 = Date.now(), at = () => tab() === to || tab().startsWith(to + '-'); /* раздел может сам перейти в подраздел */ const ok = await until(() => at() && ($('#nav [aria-current=page]')?.hash === '#' + tab() || Date.now() - t0 > 1200 && !$('#nav [aria-current=page]')) && (!m || M.loaded(m))); await wait(260); return ok ? { ok: true, text: `Открыл «${p[1]}».` } : { ok: at(), text: at() ? `Открываю «${p[1]}».` : `Раздел «${p[1]}» не открылся.` };
}
const stage3d = () => ['dom', 'rayon', 'sborka', 'konstruktor'].includes(tab()) || /^uchastok/.test(tab());
async function toStage() { const r = area(); if (r === 'dom' && !stage3d()) await go('dom'); if (r === 'cars' && !/konstruktor|sborka/.test(tab())) await go('cars-konstruktor'); if (r === 'predmet' && !/konstruktor|sborka/.test(tab()) && PF.state?.()?.P) await go('predmet-konstruktor'); }
async function open({ id, name }) {
  const L = projects(), p = L.find(q => q.id === id) || best(name || id || '', L)[0]?.x; if (!p) return { ok: false, text: 'Такого проекта не нашёл.' }; if (openId() === p.id) { await toStage(); return { ok: true, text: `«${p.n}» уже открыт.` }; }
  tap('openp', p.id); const ok = await until(() => openId() === p.id, 6000); await wait(300); if (ok && p.kind !== 'item') await toStage(); return { ok, text: ok ? `Открыл «${p.n}».` : `«${p.n}» не открылся.` };
}

// ---------- выделить, показать, снять слой ----------
// Отдаём сцене нужную деталь так, будто по ней нажали: выбор, панель и подсветка срабатывают сами
function click3(V, p) { const c = V.cast; V.cast = () => ({ p, pt: p.pt || [0, 0, 0], n: [0, 0, 1] }); try { V.onClick({ button: 0, clientX: 0, clientY: 0 }); } finally { if (Object.hasOwn(V, 'cast')) delete V.cast; if (V.cast !== c) V.cast = c; } }
async function select(a) {
  const own = !a.wall && mode(), hit = own?.select && (parts().find(p => p.id === a.id) || findPart(a.q || a.name || a.id || '')?.x); if (hit?.own) return own.select(hit.id);
  await toStage(); const r = area();
  if (r === 'dom') {
    if (tab() === 'sborka' || /^uchastok/.test(tab())) await go('dom'); const { V } = A(), P = A().P, B = A().B, act = A().act || 0;
    if (a.wall) { const f = a.floor ?? null, W = B.walls.filter(w => (w.side === a.wall || w.id === a.wall) && (f == null || (w.floor || 0) === +f)), w = W.find(q => q.mod === act) || W[0]; if (!w) return { ok: false, text: f ? 'На этом этаже такой стены нет.' : 'Такой стены здесь нет.' }; const p = B.parts.find(q => q.mod === w.mod && q.wall === w.id && !q.op && q.layer === 'frame') || B.parts.find(q => q.mod === w.mod && q.wall === w.id && !q.op) || { mod: w.mod, wall: w.id }; click3(V, { ...p, op: undefined, face: undefined }); V.fit([w.N[0] + .25 * w.N[2], .28, w.N[2] - .25 * w.N[0]]); return { ok: true, text: `Выделил стену ${SD[w.side] || w.id}${w.floor ? ', этаж ' + (w.floor + 1) : ''}.`, sel: 1 }; }
    let id = a.id; if (!id || !parts().some(p => p.id === id)) id = findPart(a.q || a.name || a.id || '')?.x.id; if (!id) return { ok: false, text: 'Такой детали в этом доме не нашёл.' };
    const [t, i, j] = id.split(':'), n = parts().find(p => p.id === id)?.n;
    if (t === 'op') { const p = B.parts.find(q => q.mod === +i && q.op?.oi === +j); if (!p) return { ok: false, text: 'Этот проём сейчас не собран.' }; click3(V, p); const w = B.walls.find(q => q.id === p.wall && q.mod === p.mod); if (w) V.fit([w.N[0] + .25 * w.N[2], .28, w.N[2] - .25 * w.N[0]]); return { ok: true, text: `Выделил: ${n.toLowerCase()}.`, sel: 1 }; }
    if (t === 'mod') { const ps = B.parts.filter(q => q.mod === +i); if (A().pick) A().pick(P.mods[+i].id); else tap('mod', i); V.mark(ps); if (ps.length) V.focus(ps); return { ok: true, text: `Вот: ${n}.`, sel: 1 }; }
    const ps = B.parts.filter(q => q.mark === id); V.mark(ps); V.focus(ps.length > 12 ? ps.slice(0, 1).concat(ps.slice(-1)) : ps); return { ok: true, text: `Подсветил: ${n}, ${ps.length} шт.`, sel: 1, detail: hasDetails('house') ? ['house', id] : null };
  }
  const id = parts().find(p => p.id === a.id)?.id || findPart(a.q || a.name || a.id || a.wall || '')?.x.id; if (!id) return { ok: false, text: 'Такой детали здесь не нашёл.' }; const n = parts().find(p => p.id === id).n;
  if (r === 'cars') { const q = CR.asm?.(); if (!q) return { ok: false, text: 'Сначала откройте машину.' }; const L = q.B.parts.filter(p => p.mark === id), p = L[0], V = q.V; if (p.g !== 'body' && V.layers) { /* корпус мешает смотреть внутрь: снимаем той же кнопкой, что и человек */ const b = $('[data-a="l:body"]'); if (b && b.getAttribute('aria-pressed') !== 'true') b.click(); } if (V.sel?.[0]?.mark !== id) V.onClick(p); const lo = [0, 1, 2].map(k => p.box[0][k]), hi = [0, 1, 2].map(k => p.box[1][k]), c = lo.map((v, k) => (v + hi[k]) / 2), R = Math.max(260, ...lo.map((v, k) => (hi[k] - v) / 2)); R > 600 ? V.fit() : V.fit([c[0] < -50 ? -1 : 1, .5, c[2] < (q.B.box[0][2] + q.B.box[1][2]) / 2 ? -1 : 1.18], [c.map(v => v - R), c.map(v => v + R)]); return { ok: true, text: `Выделил: ${n}.`, sel: 1, detail: ['cars', id] }; }
  const S = PF.state?.(), p = S?.V?.b?.parts.find(q => q.mark === id); if (!p) return { ok: false, text: 'Сначала откройте предмет.' }; if (/konstruktor/.test(tab())) click3(S.V, p); else S.V.mark(S.V.b.parts.filter(q => q.mark === id)); return { ok: true, text: `Выделил: ${n}.`, sel: 1, detail: ['items', id] };
}
const view = () => area() === 'dom' ? A()?.V : area() === 'cars' ? CR.asm?.()?.V : PF.state?.()?.V, DIR = { front: [0, .22, 1], back: [0, .22, -1], left: [-1, .22, 0], right: [1, .22, 0], top: [.001, 1, .02], fit: null }, DN = { front: 'спереди', back: 'сзади', left: 'слева', right: 'справа', top: 'сверху', fit: 'целиком', near: 'ближе', far: 'дальше' };
async function look({ from }) {
  if (!(from in DN)) return { ok: false, text: 'Такого вида нет.' }; if (/^obust/.test(tab()) && from === 'top') { const c = SC.pickControl({ label: 'План' }); if (c) { await SC.press(c); return { ok: true, text: 'Показал план сверху.' }; } }
  await toStage(); const V = view(); if (!V?.fit) return { ok: false, text: 'Здесь нет трёхмерной картинки.' };
  if (from === 'near' || from === 'far') { const t = V.c.target, p = V.cam.position; p.sub(t).multiplyScalar(from === 'near' ? .62 : 1.55).add(t); V.c.update?.(); V.dirty = 1; } else DIR[from] ? V.fit(DIR[from]) : V.fit(); return { ok: true, text: `Показал ${DN[from]}.` };
}
async function layer({ k, on = 1 }) {
  if (!['roof', 'skin', 'under'].includes(k)) return { ok: false, text: 'Такого слоя нет.' }; if (area() !== 'dom') return { ok: false, text: 'Слои снимаются у дома.' }; if (!stage3d()) await go('dom'); const b = $(`#tools [data-tool="${k}"]`); if (!b) return { ok: false, text: 'Кнопки слоёв сейчас нет.' };
  if ((b.getAttribute('aria-pressed') === 'true') !== !!+on) { await SC.aim(b, b.title); b.click(); } return { ok: true, text: { roof: +on ? 'Снял крышу.' : 'Вернул крышу.', skin: +on ? 'Оставил один каркас.' : 'Вернул обшивку.', under: +on ? 'Показал, что под землёй.' : 'Вернул землю.' }[k] };
}
async function assemble() { const r = area(), to = here('sborka', r); const g = await go(to); if (!g.ok) return g; await wait(250); const b = $('[data-act=play],#items [data-a=play]'); if (!b) return { ok: true, text: 'Открыл сборку.' }; if (!/пауза/i.test(b.textContent)) { await SC.aim(b, b.textContent); b.click(); } return { ok: true, text: 'Собираю по деталям, смотрите.' }; }
async function detail({ id, q }) { const r = area(), ns = { dom: 'house', cars: 'cars', predmet: 'items' }[r], x = parts().find(p => p.id === id && !/:/.test(p.id)) || best(q || id || '', parts().filter(p => !/:/.test(p.id)), partNames)[0]?.x; if (!x) return { ok: false, text: 'Такой детали не нашёл.' }; if (r !== 'dom' && !view()) await toStage(); if (!hasDetails(ns)) return { ok: false, text: 'Карточки деталей здесь ещё не загрузились.' }; await openDetail(ns, x.id); return { ok: true, text: `Открыл карточку: ${x.n}.` }; }

// ---------- вопросы ----------
async function facts({ q = '' } = {}) {
  const r = area(); if (r !== 'dom' && !$('.mc-hud,.pf-h')) { await toStage(); await wait(200); } if (r === 'dom' && A()) { const { D, B, P } = A(), cur = P.cur === 'GEL' ? v => nf(v / (P.rate || 31.95)) + ' ₾' : v => nf(v) + ' ₽', F = [[/сто|цен|руб|лари|ден/i, () => `По предварительной оценке ${cur(D.est.all)}: коробка ${cur(D.est.total)}${D.est.fin?.total ? `, полы ${cur(D.est.fin.total)}` : ''}${D.est.eng?.total ? `, сети ${cur(D.est.eng.total)}` : ''}.`], [/площад|метр|квадрат/i, () => `Площадь пола ${nf(B.stats.floor, 1)} м².`], [/вес|масс/i, () => `Весит около ${nf(B.stats.mass / 1000, 1)} т без фундамента и мебели.`], [/детал/i, () => `В проекте ${nf(B.stats.n)} деталей, ${nf(B.groups.length)} разных.`], [/тепл|отоп|кВт/i, () => `Теплопотери ${nf(D.th.kW, 1)} кВт в холода.`], [/срок|дней|долго|времен/i, () => `Коробку соберут примерно за ${nf(D.est.days)} рабочих дней.`], [/провер|нагруз|прочн/i, () => { const b = D.chk.list.filter(c => c.u > 1); return b.length ? `Не проходит ${b.length} из ${D.chk.list.length}: ${b.slice(0, 3).map(c => c.name.toLowerCase()).join(', ')}.` : `Все предварительные проверки проходят, их ${D.chk.list.length}.`; }]], L = F.filter(f => f[0].test(q)); return { ok: true, text: (L.length ? L : F.slice(0, 4)).map(f => f[1]()).join(' ') }; }
  const h = $('.mc-hud,.pf-h'); const t = h ? [...h.children].map(d => d.children.length ? [...d.children].map(x => x.textContent).join(' ') : d.textContent).join(', ') : ''; if (t && h.matches('.mc-hud')) { const l = t.split(/, (?=[\d~≈])/), f = [[/вес|масс/i, /кг/], [/сто|цен|ден/i, /[₾₽$€]/], [/скорост|быстр/i, /км\/ч$|км\/ч /], [/прочн|нагруз|рам/i, /%/]].filter(x => x[0].test(q)).flatMap(x => l.filter(y => x[1].test(y))); if (f.length) return { ok: true, text: `${title()}: ${[...new Set(f)].join(', ')}.` }; } return t ? { ok: true, text: `${title()}: ${t}.` } : { ok: false, text: 'Здесь этих цифр нет.' };
}
export async function search({ q }) {
  const out = [], L = (l, k, f, min = .6, n = 5) => best(q, l, f || (x => x.n)).filter(o => o.k >= min).slice(0, n).forEach(o => out.push({ k: o.k, ...k(o.x) })); L(projects(), x => ({ n: x.n, sub: 'мой проект', a: 'app.open', args: { id: x.id } })); L(parts(), x => ({ n: x.n, sub: 'деталь', a: 'app.select', args: { id: x.id } }), partNames);
  L(PLACES, x => ({ n: x[1], sub: 'раздел', a: 'app.go', args: { to: x[0] } }), x => [x[1], ...x[2]]); L(PRESETS, x => ({ n: x.n, sub: 'готовый дом', a: 'app.template', args: { id: 'house:' + x.id } }), x => [x.n, `${x.n} ${x.d || ''}`]); L(C.PRESETS, x => ({ n: x.n, sub: 'готовая машина', a: 'app.template', args: { id: 'cars:' + x.id } }), x => [x.n, `${x.n} ${x.d || ''}`]);
  try { const { ITEMS } = await import('../../engine/interior/catalog.js'); L(Object.values(ITEMS).filter(i => !i.hide), x => ({ n: x.n, sub: 'вещь для дома', a: 'obust.add', args: { what: x.id } }), null, .7, 4); } catch { /* каталога нет */ }
  for (const m of API.mods()) if (m.find) try { for (const x of (await m.find(q) || []).slice(0, 6)) out.push({ k: .8, n: x.n, sub: x.sub || m.n, a: x.a || 'app.go', args: x.args || { to: m.key } }); } catch (e) { console.error(e); }
  out.sort((a, b) => b.k - a.k); return { ok: !!out.length, text: out.length ? `Нашёл: ${out.length}.` : `«${q}» не нашёл.`, list: out.slice(0, 6) };
}
async function template({ id }) { const [k, v] = String(id).split(':'); if (k === 'house' && PRESETS.some(p => p.id === v)) { await go('dom'); tap('preset', v); await wait(400); return { ok: true, text: `Поставил дом «${PRESETS.find(p => p.id === v).n}».` }; } if (k === 'cars' && C.PRESETS.some(p => p.id === v)) { await go('cars'); const b = $(`#items [data-new="${v}"]`); if (b) { await SC.aim(b, b.textContent); b.click(); } else CR.sayApi().start(C.preset(v)); await go('cars-konstruktor'); return { ok: true, text: `Собрал «${C.PRESETS.find(p => p.id === v).n}».`, fresh: 1 }; } return { ok: false, text: 'Такого шаблона нет.' }; }
async function create({ kind, text }, x) {
  const to = { car: 'cars', cars: 'cars', item: 'predmet', items: 'predmet' }[kind] || 'dom'; if (area() !== to || /^(obust|uchastok|syomka|proekt|veshchi)/.test(tab())) await go(to); const ad = adapter(to); if (!ad?.create) return { ok: false, text: 'Создать это словами пока нельзя.' }; x.say?.('Собираю новое'); const id0 = openId(); let built; const on = () => { built = 1; }; addEventListener('dk:built', on); try { const t = await ad.create(text); if (to === 'dom') await until(() => built, sample() ? 120000 : 4000); else await until(() => openId() !== id0, 3000); await wait(300); return { ok: to === 'dom' ? !!built : true, text: to === 'dom' && !built ? 'Новый дом ещё собирается.' : to === 'dom' ? 'Собрал новый проект. Прежний остался в «Моих проектах».' : String(t), fresh: 1 }; } finally { removeEventListener('dk:built', on); }
}

async function file({ q }) { const r = area(), to = /^obust/.test(tab()) ? 'obust-fajly' : { dom: 'paket', cars: 'cars-fajly', predmet: 'predmet-fajly' }[r], g = await go(to); if (!g.ok) return g; await wait(200); const L = SC.controls().filter(c => c.k === 'кнопка'), a = words(String(q || '').replace(/степ/gi, 'step').replace(/стл/gi, 'stl').replace(/д[хк]с?ф/gi, 'dxf').replace(/пдф/gi, 'pdf').replace(/айфс|ифс/gi, 'ifc')).filter(w => !/^(файл|скача|сохран|выгруз)/.test(w)), c = best(a, L, x => [x.name, x.name + ' ' + x.g])[0]; if (!c || c.k < .6 || SC.risky(c.x)) return { ok: false, text: 'Открыл файлы. Какой скачать, выберите на экране.' }; await SC.press(c.x); return { ok: true, text: `Сохраняю: ${c.x.name}.` }; }
async function rename({ name }) { name = String(name || '').trim().slice(0, 60); if (!name) return { ok: false, text: 'Скажите новое имя.' }; const r = area(); if (r === 'dom') A().change(() => { A().P.name = name; }); else if (r === 'cars' && CR.state().P) CR.sayApi().change({ name }); else return { ok: false, text: 'Имя предмета меняется в его настройках.' }; return { ok: true, text: `Теперь это «${name}».` }; }
export const victim = a => projects().find(q => q.id === a.id) || best(a.name || a.id || '', projects()).filter(o => o.k >= .7)[0]?.x;
async function erase(a) { const p = victim(a); if (!p) return { ok: false, text: 'Такого проекта не нашёл.' }; if (p.id === openId()) return { ok: false, text: 'Этот проект сейчас открыт. Откройте другой, и я его удалю.' }; await remove(p.id); return { ok: true, text: `Удалил «${p.n}».` }; }

// ---------- список ----------
const T = [
  ['go', 'Открыть раздел или страницу', { to: 'id раздела из списка' }, 'view', a => go(PLACES.some(p => p[0] === a.to) ? a.to : place(a.to || '', area())?.id || a.to)], ['open', 'Открыть проект человека', { id: 'id проекта', name: 'или имя' }, 'view', open],
  ['new', 'Создать новый проект с нуля по описанию, прежний сохранится', { kind: 'house|car|item', text: 'слова человека' }, 'new', create], ['template', 'Взять готовый дом или машину, id даёт app.find', { id: 'house:… или cars:…' }, 'edit', template],
  ['edit', 'Изменить открытую модель словами: размеры, материалы, цвет, окна, постройки на участке, мебель', { text: 'просьба человека' }, 'edit', async (a, x) => { const r = await (mode()?.edit ? mode().edit(a.text, x) : edit(a.text, { ...x, sample: sample() })), f = r?.focus?.length && keyOf() === 'dom' ? A().P.mods.findIndex(m => m.id === r.focus[0]) : -1; if (f >= 0) try { await select({ id: 'mod:' + f }); } catch {} return r; }],
  ['select', 'Выделить и показать деталь, проём, постройку или стену открытой модели', { id: 'id детали', q: 'или название', wall: 'front|back|left|right для стен дома', floor: 'этаж с нуля, можно без него' }, 'view', select], ['detail', 'Открыть карточку детали: размеры, материал, расчёт', { id: 'марка', q: 'или название' }, 'view', detail],
  ['find', 'Найти по словам: проекты, детали, разделы, готовые дома, машины, мебель', { q: 'что искать' }, 'view', search], ['look', 'Повернуть камеру', { from: 'front|back|left|right|top|fit|near|far' }, 'view', look], ['layer', 'Снять или вернуть слой дома', { k: 'roof|skin|under', on: '1 или 0' }, 'view', layer],
  ['assemble', 'Показать сборку по деталям', null, 'view', assemble], ['facts', 'Цена, площадь, вес, детали, тепло, проверки открытой модели', { q: 'вопрос' }, 'view', facts], ['read', 'Прочитать текст текущего экрана', null, 'view', () => ({ ok: true, text: SC.text() || 'На экране нет текста.' })],
  ['press', 'Нажать кнопку на экране', { id: 'k12', label: 'или подпись' }, 'press', a => pressIt(a)], ['set', 'Поставить значение ползунка, списка, поля или галочки', { id: 'k12', value: 'новое значение' }, 'edit', async a => { const c = SC.pickControl(a); if (!c) return { ok: false, text: 'Такого поля на экране нет.' }; const v = await SC.put(c, a.value); return v == null ? { ok: false, text: `Поле «${c.name}» не приняло значение.` } : { ok: true, text: `${c.name}: ${v}.` }; }],
  ['undo', 'Отменить последнюю правку', null, 'undo', async () => { const u = $('#undo'); if (!u || u.disabled || u.hidden) return { ok: false, text: 'Отменять пока нечего.' }; await SC.aim(u, 'Отменить'); u.click(); await wait(120); return { ok: true, text: 'Вернул предыдущий шаг.' }; }], ['redo', 'Повторить отменённое', null, 'undo', async () => { const u = $('#redo'); if (!u || u.disabled || u.hidden) return { ok: false, text: 'Повторять нечего.' }; u.click(); await wait(120); return { ok: true, text: 'Повторил.' }; }],
  ['file', 'Сохранить файл проекта: чертежи, STEP, STL, раскрой, список', { q: 'какой файл' }, 'view', file], ['rename', 'Переименовать открытый проект', { name: 'новое имя' }, 'edit', rename], ['delete', 'Удалить проект человека навсегда', { id: 'id проекта', name: 'или имя' }, 'danger', erase],
  ['help', 'Рассказать, что ты умеешь', null, 'view', () => ({ ok: true, help: 1, text: 'Открываю разделы и ваши проекты, нахожу и выделяю детали, меняю дом, участок, технику и предметы, показываю сборку и считаю. Просто скажите, что нужно.' })]
].map(([id, d, args, kind, run]) => ({ id: 'app.' + id, d, args, kind, run }));
async function pressIt(a) { const c = SC.pickControl(a); if (!c) return { ok: false, text: `Кнопки «${a.label || a.id}» на экране нет.` }; return await SC.press(c) ? { ok: true, text: `Нажал «${c.name}».` } : { ok: false, text: 'Кнопка пропала с экрана.' }; }
export const all = () => [...T, ...API.actions()], byId = id => all().find(t => t.id === id);
// Нужно ли спросить человека до выполнения. Возвращает текст вопроса или ''
export function asks({ a, args = {} }) { const t = byId(a); if (a === 'app.delete') { const p = victim(args); return p && p.id !== openId() ? `Удалить «${p.n}» навсегда` : ''; } if (t?.kind === 'danger') return t.d; if (a === 'app.press') { const c = SC.pickControl(args); if (c && SC.risky(c)) return `Нажать «${c.name}»`; } return ''; }
// Раздел открываем до вызова: модуль режима мог ещё не загрузиться
export async function run({ a, args = {} }, x = {}) {
  const k = a.split('.')[0]; if (k !== 'app' && keyOf() !== k) { const m = M.MODES.find(q => q.id === k); if (m || ['dom', 'cars', 'predmet'].includes(k)) { const g = await go(k); if (!g.ok) return g; } await until(() => byId(a), 3000); } const t = byId(a); if (!t) return { ok: false, text: 'Этого я пока не умею.' };
  try { const r = await t.run(args, x); return r && typeof r === 'object' ? { ok: r.ok !== false, text: 'Готово.', ...r } : { ok: true, text: typeof r === 'string' ? r : 'Готово.' }; } catch (e) { console.error(e); return { ok: false, text: x.signal?.aborted ? 'Остановил.' : 'Не получилось: ' + String(e?.code === 'rate_limited' ? 'нейросеть занята, повторите через минуту' : e?.message || e).slice(0, 160) + '.' }; }
}
// Описание экрана для нейросети
export function observe() {
  const t = tab(), P = projects(), pt = parts(), st = API.mods().filter(m => m.state).map(m => { try { return keyOf() === m.key || m.key === 'app' ? `${m.n}: ${JSON.stringify(m.state())}`.slice(0, 700) : ''; } catch { return ''; } }).filter(Boolean), at = adapter(keyOf())?.at?.();
  return [`Раздел: ${t} (${PLACES.find(p => p[0] === t)?.[1] || t}). Открыт проект: «${title()}»${at ? `, выбрано: ${at}` : ''}.`, ...st, `Разделы: ${PLACES.filter(p => !M.MODES.some(m => !m.on && p[0].startsWith(m.id))).map(p => `${p[0]}=${p[1]}`).join(', ')}`, P.length ? `Проекты человека: ${P.slice(0, 25).map(p => `${p.id}=«${p.n.slice(0, 50)}» (${{ house: 'дом', item: 'предмет', car: 'техника' }[p.kind]})`).join(', ')}` : 'Сохранённых проектов нет.', pt.length ? `Детали открытой модели: ${pt.slice(0, 130).map(p => `${p.id}=${p.n}`).join('; ')}` : '', SC.top() ? 'Поверх экрана открыто окно, кнопки ниже из него.' : '', `Что можно нажать:\n${SC.describe()}`].filter(Boolean).join('\n');
}
