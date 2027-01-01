// Раздел «Мои вещи»: машины и предметы у дома и в доме. Сцена та же, что у дома. Договор: update-2027/veshchi.md
import * as T from '../lib/three.module.min.js';
import { attach, fresh } from './assets/house.js';
import { library, asset, pickThing, fromFile, tile, css, esc } from './assets/library.js';
import * as TH from '../engine/assets/things.js';
import { toGame } from './assets/send.js';
import { thumb as thingPic } from './assets/node.js';
import { store, save as saveProject, listOf, projectsApi } from './store.js';
import { openSheet } from './shell.js';
export const TABS = [['veshchi', 'Мои вещи']];
const S = .001, INDOOR = ['cover', 'roof', 'rafter', 'insul', 'ceil'], nf = v => Number(v).toLocaleString('ru-RU', { maximumFractionDigits: 1 }), KEY = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
let ctx = {}, el, V, L, sel = null, cat = 'cars', hist = [], fut = [], drag = null, was = null, mark = null, hid0 = null, cam0 = null, pend = null, pid = null;
const H = () => ctx.house(), $ = q => el?.querySelector(q), P = () => H().P, B = () => H().B, cur = () => sel && TH.get(P(), sel);
const shot = () => JSON.stringify(P().things || null), put = s => { const d = JSON.parse(s); ctx.save('things', d); };
function keep(s) { hist.push(s); if (hist.length > 60) hist.shift(); fut = []; }
function commit(f, o = {}) { const s = o.was ?? shot(); try { f?.(); } catch (e) { put(s); ctx.toast(e.message || 'Так не получится', 4500); paint(); return false; } if (shot() !== s) { keep(s); ctx.save('things', P().things); } paint(); ctx.refresh?.(); return true; }
const hop = (a, b) => { if (!a.length) return; b.push(shot()); put(a.pop()); if (!cur()) sel = null; paint(); ctx.refresh?.(); };
export const undo = () => hop(hist, fut), redo = () => hop(fut, hist), status = () => ({ name: el ? P().name : 'Мои вещи', canUndo: !!hist.length, canRedo: !!fut.length });

// ---------- сцена ----------
const ray = e => { V.cast(e); return V.ray; };
function hit(e) { const r = ray(e), t = L.cast(r), h = V.cast(e); if (!t) return { h }; const d = h ? new T.Vector3(...h.pt).multiplyScalar(S).distanceTo(V.cam.position) : 1e9; return d < t.dist - .02 && !['glass', 'polyc'].includes(h.p.mat) ? { h } : { t, h }; }
function outline() {
  if (!mark) { mark = new T.Group(); mark.add(new T.LineSegments(new T.EdgesGeometry(new T.BoxGeometry(1, 1, 1)), new T.LineBasicMaterial({ color: 0xd8371c })), new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xd8371c, transparent: true, opacity: .2, depthWrite: false }))); V.s.add(mark); } const q = cur(), a = q && TH.assetAt(P(), q.id), b = q && L.box(q.id); mark.visible = !!(a && b); if (!mark.visible) { V.dirty = 1; return; }
  const [x, y, z] = a.size.map(v => v * S * b.scale.x + .04); mark.position.copy(b.position); mark.quaternion.copy(b.quaternion); mark.children[0].scale.set(x, y, z); mark.children[0].position.y = y / 2 - .02; mark.children[1].scale.set(x, 1, z); mark.children[1].position.y = .012; V.dirty = 1;
}
const plane = (e, y) => { const o = new T.Vector3(); return ray(e).ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), -y * S), o) ? [o.x / S, o.z / S] : null; };
function down(e) { if (e.button) return false; const { t } = hit(e); if (!t) return false; sel = t.id; const q = cur(), w = TH.where(q, B()), g = plane(e, t.point.y / S); if (!g) return false; drag = { id: t.id, y: t.point.y / S, dx: w.x - g[0], dz: w.z - g[1], s: shot(), h: w.y }; outline(); return true; }
function moveTo(e) { if (!drag) return; drag.e = e; if (!drag.r) drag.r = requestAnimationFrame(step); }
function step() { const d = drag; if (!d) return; d.r = 0; const g = d.e && plane(d.e, d.y); if (!g) return; const lim = 400000, x = Math.round((g[0] + d.dx) / 10) * 10, z = Math.round((g[1] + d.dz) / 10) * 10; if (Math.abs(x) > lim || Math.abs(z) > lim) return; TH.move(P(), d.id, { x, z }, B()); L.touch(d.id); outline(); }
function drop(e, mv) { const d = drag; if (!d) return; if (mv) { d.e = e; cancelAnimationFrame(d.r); step(); } drag = null; if (mv) { const q = cur(), c = q && TH.clash(P(), B(), q.id); commit(null, { was: d.s }); if (c) ctx.toast(c.house ? 'Вещь задевает дом. Сдвиньте её или оставьте, если так задумано' : 'Вещи пересекаются', 3500); } else paint(); }
function click(e) { const { t } = hit(e); if (t) { sel = t.id; } else sel = null; paint(); }
function roof(off) { const h = new Set(V.hidden); INDOOR.forEach(l => off ? h.add(l) : h.delete(l)); V.layers(h); }
const open = () => INDOOR.every(l => V.hidden.has(l));
function look(id) { const b = L.box(id), a = TH.assetAt(P(), id); if (!b || !a) return; const d = V.cam.position.clone().sub(V.c.target).normalize(), r = Math.max(3.2, Math.hypot(...a.size) * S * b.scale.x * 1.9); d.y = Math.max(d.y, open() ? .75 : .3); d.normalize(); V.c.target.copy(b.position).add(new T.Vector3(0, a.size[1] * S * .4, 0)); V.cam.position.copy(V.c.target).addScaledVector(d, r); V.c.update(); V.dirty = 1; }

// ---------- действия ----------
// Машины встают рядом с домом, предметы на свободное место внутри, большие предметы тоже на участок
function addThing(a) {
  let id = null, note = ''; commit(() => { const house = a.kind !== 'cars' && Math.max(a.size[0], a.size[2]) < 3200 ? TH.roomSpot(P(), B(), a.size) : null; if (house) id = TH.add(P(), a, { ...house, step: 20 }, B()).id; else { const [x, z] = TH.spot(P(), B(), a.size); id = TH.add(P(), a, { x, z, y: TH.ground(B(), x, z), step: 60 }, B()).id; if (a.kind !== 'cars') note = 'Внутри свободного места нет, поставил рядом с домом'; } });
  if (!id) return; sel = id; if (cur()?.mod) roof(true); paint(); look(id); ctx.toast(note || (a.kind === 'cars' ? `«${a.name}» стоит у дома. Тяните, чтобы переставить` : `«${a.name}» в доме. Тяните, чтобы переставить`), 3500);
}
const busy = f => { ctx.toast('Собираю вещь…', 1500); setTimeout(() => { try { f(); } catch (e) { ctx.toast(e.message || 'Не получилось', 4500); } }, 30); };
// Открыть вещь в своём разделе. У шаблона и чужой вещи сначала появляется свой проект, дальше они связаны
const jump = id => { const b = document.createElement('button'); b.dataset.openp = id; b.hidden = true; document.body.append(b); b.click(); b.remove(); };
async function edit() {
  const q = cur(), a = q && P().things.assets[q.a]; if (!a) return; const own = a.src && store.list.some(p => p.id === a.src);
  if (!own) { const kind = a.kind === 'cars' ? 'cars' : 'items', id = projectsApi(kind).newId(), m = a.size; let data = structuredClone(a.data); if (a.kind === 'items') data = { v: 1, items: data.items.map((i, n) => ({ ...i, id: 'i' + n, ref: 'i' + n })) }; if (a.kind === 'mesh') data = { v: 1, items: [{ id: 'i0', ref: 'i0', name: a.name, x: 0, z: 0, rot: 0, spec: { name: a.name, camera: [.7, .5, 1], parts: [{ type: 'mesh', name: a.name, mat: 'petg', data: a.data.mesh, unit: 'mm', size: m.map(v => Math.max(1, v)), at: [-m[0] / 2, 0, -m[2] / 2] }] } }] }; Object.assign(data, { name: a.name, kind }); await saveProject(id, data); commit(() => { a.src = id; a.at = store.list.find(p => p.id === id).at; if (a.kind === 'mesh') { const b = asset(id); P().things.assets[q.a] = b; } }); }
  const src = P().things.assets[q.a].src; ctx.toast('Правьте вещь, дом подхватит изменения сам', 4000); setTimeout(() => jump(src), 0);
}
const ACT = {
  cat(k) { cat = k; dock(); }, pick(k) { sel = k; paint(); look(k); }, roof() { roof(!open()); hud(); }, all() { sel = null; V.fit(); paint(); },
  turn(k) { const w = TH.where(cur(), B()); commit(() => TH.move(P(), sel, { rot: w.rot + +k }, B())); },
  floor(k) { const w = TH.where(cur(), B()), l = TH.levels(B(), w.x, w.z), y = k > 0 ? l.find(v => v > w.y + 300) : l.filter(v => v < w.y - 300).at(-1); if (y == null) return ctx.toast(k > 0 ? 'Выше пола над этим местом нет' : 'Ниже опоры нет'); commit(() => TH.move(P(), sel, { y, step: 20 }, B())); look(sel); },
  copy() { commit(() => { sel = TH.copy(P(), sel, B()).id; }); }, del() { commit(() => { TH.remove(P(), sel); sel = null; }); }, pin() { const q = cur(); commit(() => { if (q.pin) { delete q.pin; TH.place(P(), B(), q); } else q.pin = 1; }); },
  edit, async swap() { const a = await pickThing({ title: 'Чем заменить' }); if (a && el) commit(() => { TH.swap(P(), sel, a); TH.move(P(), sel, {}, B()); }); }, async more() { const a = await pickThing({}); if (a && el) addThing(a); }, home() { send(); },
  game() { const a = P().things.assets[cur().a]; toGame(a.kind, a, { src: a.src, name: a.name, cover: () => thingPic(a, 480, 320) }); },
  gamehouse() { const q = sel; sel = null; paint(); const c = V.cam.position.clone(), t = V.c.target.clone(); V.fit(); const pic = V.shot(480, 320, 'image/webp'); V.cam.position.copy(c); V.c.target.copy(t); V.c.update(); sel = q; paint(); toGame('house', P(), { src: H().id, name: P().name, cover: pic, opts: { things: false } }); },
};
function onClick(e) { const b = e.target.closest('button'); if (!b) return; if (b.dataset.ref) return busy(() => addThing(asset(b.dataset.ref))); const a = ACT[b.dataset.a]; if (a) { e.stopPropagation(); a(b.dataset.k); } }
let s0 = null; function onInput(e) { const k = e.target.dataset.s; if (!k || !cur()) return; s0 ??= shot(); const v = +e.target.value, w = TH.where(cur(), B()); if (k === 'rot') TH.move(P(), sel, { rot: v }, B()); if (k === 'k') TH.move(P(), sel, { k: v / 100 }, B()); if (k === 'y') { const g = TH.support(P(), B(), w.x, w.z, w.y + 1, sel).y; TH.move(P(), sel, { y: g + v }, B()); } const o = e.target.closest('.row').querySelector('output'); if (o) o.textContent = nf(v) + e.target.dataset.u; L.touch(sel); outline(); }
async function onChange(e) { if (e.target.dataset.s) { const s = s0; s0 = null; return s && commit(null, { was: s }); } if (e.target.type === 'file' && e.target.files[0]) { const f = e.target.files[0]; ctx.toast('Читаю модель…'); try { addThing(await fromFile(f)); } catch (x) { ctx.toast('Модель не открылась: ' + x.message, 5000); } } }
function onKey(e) { if (!cur() || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || document.querySelector('dialog[open]')) return; if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); return ACT.del(); } const k = KEY[e.key]; if (!k) return; e.preventDefault(); const w = TH.where(cur(), B()), n = e.shiftKey ? 10 : 100, a = Math.round(Math.atan2(V.cam.position.x - V.c.target.x, V.cam.position.z - V.c.target.z) / (Math.PI / 2)) * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); commit(() => TH.move(P(), sel, { x: w.x + (k[0] * c + k[1] * s) * n, z: w.z + (-k[0] * s + k[1] * c) * n }, B())); }

// ---------- «Поставить у дома» из техники и предметов ----------
async function current() { const k = ctx.from?.startsWith('cars') ? 'cars' : ctx.from?.startsWith('predmet') ? 'items' : null; if (!k) return null; const m = await import(k === 'cars' ? './cars.js' : './predmet.js'), id = m.status?.().id; const r = store.list.find(p => p.id === id) || listOf(k)[0]; return r ? r.id : null; }
async function send() {
  const ref = await current(); history.replaceState(null, '', '#veshchi'); if (!ref || !el) { if (el) ctx.toast('Сначала соберите машину или предмет, потом поставьте к дому', 4000); return; } let a; try { a = asset(ref); } catch (e) { return ctx.toast(e.message, 4500); }
  const me = H().id, other = listOf('house').filter(p => p.id !== me).slice(0, 12), when = t => new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }), into = a.kind === 'cars' ? 'к дому' : 'в дом';
  const s = openSheet(`<div class="as-p"><h2>Поставить «${esc(a.name)}» ${into}</h2><div class="as-t"><button class="go" data-h="">${esc(P().name)}<small>открыт сейчас</small></button>${other.map(p => `<button data-h="${esc(p.id)}">${esc(p.name)}<small>${when(p.at)}</small></button>`).join('')}</div></div>`, { label: 'Куда поставить' });
  s.el.addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (!b) return; s.close(); const h = b.dataset.h; if (!h) return busy(() => addThing(a)); pend = a; jump(h); setTimeout(() => { location.hash = 'veshchi'; }, 60); });
}

// ---------- экран ----------
function hud() { const h = $('.as-h'); if (h) h.innerHTML = `<button data-a="roof" aria-pressed="${open()}">${open() ? 'Вернуть крышу' : 'Снять крышу'}</button><button data-a="all">Показать всё</button>`; }
function dock() {
  const d = $('.as-d'); if (!d) return; const own = library().filter(q => q.own), C = [['cars', 'Техника'], ['items', 'Предметы'], ...(own.length ? [['own', 'Мои']] : []), ['file', '3D-модель']]; if (!C.some(c => c[0] === cat)) cat = 'cars'; const l = cat === 'own' ? own : library({ kinds: [cat] });
  d.innerHTML = `<div class="tabs">${C.map(([k, n]) => `<button data-a="cat" data-k="${k}" aria-pressed="${k === cat}">${n}</button>`).join('')}</div>${cat === 'file' ? '<div class="btns" style="padding:10px 12px 14px"><label class="btn">Загрузить STL, OBJ или GLB<input type="file" accept=".stl,.obj,.glb,.gltf" hidden></label></div>' : `<div class="tiles">${l.map(q => tile(q)).join('')}</div>`}`;
}
function side() {
  const e = $('.as-s'); if (!e) return; const A = TH.all(P(), B()), q = cur(), o = q && A.find(x => x.place.id === q.id), y = e.scrollTop; let h = '';
  if (o) { const a = o.asset, c = TH.clash(P(), B(), q.id), g = TH.support(P(), B(), o.x, o.z, o.y + 1, q.id).y, far = a.info.usd ? [['Ориентир цены', '$' + nf(a.info.usd)]] : [];
    h += `<div data-open><h2>${esc(a.name)}</h2><p class="note" style="margin-bottom:10px">${a.size.map((v, i) => nf([a.size[0], a.size[2], a.size[1]][i] * o.k / 1000)).join(' × ')} м${a.info.kg ? ', ' + nf(a.info.kg) + ' кг' : ''}${far.map(f => `, ${f[0].toLowerCase()} ${f[1]}`).join('')}</p>${c ? `<div class="warn" style="margin-bottom:10px">${c.house ? 'Задевает дом: ' + esc(c.house.name.toLowerCase()) : 'Пересекается с другой вещью'}</div>` : ''}
    <div class="row" data-main><label for="asr">Поворот<output>${nf(o.rot)}°</output></label><input type="range" id="asr" data-s="rot" data-u="°" min="0" max="359" step="1" value="${Math.round(o.rot)}"></div><div class="as-r">${[[-90, '↺ 90°'], [-15, '↺ 15°'], [15, '↻ 15°'], [90, '↻ 90°']].map(([k, n]) => `<button class="btn" data-a="turn" data-k="${-k}">${n}</button>`).join('')}</div>
    <div class="btns" style="margin-bottom:10px"><button class="btn" data-a="floor" data-k="1">Этажом выше</button><button class="btn" data-a="floor" data-k="-1">Ниже</button></div>
    ${a.kind === 'mesh' ? `<div class="row"><label for="ask">Размер<output>${nf(o.k * 100)} %</output></label><input type="range" id="ask" data-s="k" data-u=" %" min="10" max="300" step="5" value="${Math.round(o.k * 100)}"></div>` : ''}
    ${a.kind !== 'cars' ? `<button class="btn" data-a="pin" aria-pressed="${!!q.pin}" style="width:100%;margin-bottom:10px">${q.pin ? 'Поставить на пол' : 'Повесить на высоте'}</button>${q.pin ? `<div class="row"><label for="asy">Высота от пола<output>${nf(Math.max(0, o.y - g))} мм</output></label><input type="range" id="asy" data-s="y" data-u=" мм" min="0" max="2600" step="10" value="${Math.max(0, Math.round(o.y - g))}"></div>` : ''}` : ''}
    <button class="btn go" data-a="edit" style="width:100%;margin-bottom:8px">${a.kind === 'cars' ? 'Открыть в «Технике»' : 'Открыть в «Предметах»'}</button><div class="btns"><button class="btn" data-a="copy">Копия</button><button class="btn" data-a="swap">Заменить</button><button class="btn" data-a="del">Убрать</button></div><button class="btn" data-a="game" style="width:100%;margin-top:8px">В игру Weekend</button></div>`; }
  h += `<div data-open><h2>${A.length ? 'Стоит в проекте' : 'Ваш дом, ваши вещи'}</h2>${A.length ? `<div class="as-l">${A.map(x => `<button data-a="pick" data-k="${x.place.id}" aria-pressed="${x.place.id === sel}"><b>${esc(x.asset.name)}</b><small>${x.place.mod ? 'в доме' : 'на участке'}</small></button>`).join('')}</div>` : '<p class="note">Нажмите на машину или предмет внизу. Машина встанет у дома, предмет внутри. Дальше их можно двигать прямо в сцене.</p>'}</div>`;
  h += '<button class="btn" data-a="gamehouse" style="width:100%;margin-top:12px">Весь дом в игру Weekend</button>';
  e.innerHTML = h; e.scrollTop = o ? 0 : y;
}
function paint() { if (!el) return; L.set(P(), B(), { fix: false }); outline(); hud(); side(); }
export function mount(x) {
  ctx = x; el = x.el; V = x.view; L = attach(V); css(); if (pid !== H().id) { hist = []; fut = []; sel = null; pid = H().id; } sel = cur() ? sel : null;
  el.innerHTML = '<div data-sh="root"><div data-sh="view" class="as-v"><div data-sh="host"></div><div class="as-h" data-hud></div></div><section data-sh="dock" class="as-d" aria-label="Каталог вещей"></section><aside data-sh="side" class="as-s" aria-label="Вещь"></aside></div>';
  was = { p: V.el.parentNode, n: V.el.nextSibling, c: V.onClick, d: V.onDown, g: V.onDrag, u: V.onDrop, r: V.onRender, h: V.onHover }; hid0 = new Set(V.hidden); cam0 = [V.cam.position.clone(), V.c.target.clone()]; $('[data-sh=host]').append(V.el); Object.assign(V, { onClick: click, onDown: down, onDrag: moveTo, onDrop: drop, onRender: null, onHover: null }); V.mark(); fresh(P()); V.overlays(P()); V.size();
  el.addEventListener('click', onClick); el.addEventListener('input', onInput); el.addEventListener('change', onChange); addEventListener('keydown', onKey); dock(); paint(); if (pend) { const a = pend; pend = null; busy(() => addThing(a)); }
}
export function unmount() { if (!el) return; drag = null; el.removeEventListener('click', onClick); el.removeEventListener('input', onInput); el.removeEventListener('change', onChange); removeEventListener('keydown', onKey); if (mark) { V.s.remove(mark); mark.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); mark = null; } was.p.insertBefore(V.el, was.n); Object.assign(V, { onClick: was.c, onDown: was.d, onDrag: was.g, onDrop: was.u, onRender: was.r, onHover: was.h }); V.layers(hid0); V.cam.position.copy(cam0[0]); V.c.target.copy(cam0[1]); V.c.update(); V.size(); V.dirty = 1; el = null; }
export function route(t) { if (t === 'veshchi-postavit') send(); }
export function update(x) { Object.assign(ctx, x); }
