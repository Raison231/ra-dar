// Живая 3D-карточка. Договор: update-2027/card3d.md. three.js и модели грузятся, только когда карточка на экране.
import { PLACES, placeFor, resolve, homeFor } from '../../engine/card3d/places.js';
export { PLACES, placeFor };
const ROOT = new URL('../../', import.meta.url).href, KINDS = ['house', 'build', 'cars', 'items'], cards = new Set(), still = matchMedia('(prefers-reduced-motion:reduce)'), save = navigator.connection?.saveData;
export const posterUrl = (kind, id) => `${ROOT}card3d/p/${kind}-${id}.webp`;
// На claude.ai картинки лежат пакетами: слишком много отдельных файлов страница не держит
let packed = !!document.querySelector('script[data-mode=claude]'), packs = {}; const unpackImg = (file, name) => (packs[name] ||= new Promise(r => { const t = document.createElement('script'); t.src = `${ROOT}card3d/pack/${name}.js`; t.onload = r; t.onerror = () => { packed = false; r(); }; // исходники открыты без сборки: берём файлы
  document.head.append(t); })).then(() => window.C3D?.[file] || (packed ? '' : `${ROOT}card3d/${file}`));
export const fileUrl = f => packed ? unpackImg(f, f[0] === 'l' ? f.slice(2).replace(/(-g)?\.webp$/, '') : 'p-' + f.slice(2).split('-')[0]) : Promise.resolve(`${ROOT}card3d/${f}`);
// Первые кадры своих проектов помним между заходами: список сразу открывается красивым
let DB; const db = () => DB ||= new Promise(r => { try { const q = indexedDB.open('card3d', 1); q.onupgradeneeded = () => q.result.createObjectStore('p').createIndex('t', 't'); q.onsuccess = () => r(q.result); q.onerror = () => r(null); } catch { r(null); } });
const mem = { async get(k) { const d = await db(); if (!d) return null; return new Promise(r => { const q = d.transaction('p').objectStore('p').get(k); q.onsuccess = () => r(q.result?.b || null); q.onerror = () => r(null); }); }, async put(k, b) { const d = await db(); if (!d) return; try { const s = d.transaction('p', 'readwrite').objectStore('p'); s.put({ b, t: Date.now() }, k); const n = s.count(); n.onsuccess = () => { let x = n.result - 80; if (x > 0) s.index('t').openCursor().onsuccess = e => { const c = e.target.result; if (c && x-- > 0) { c.delete(); c.continue(); } }; }; } catch { /* нет места */ } } };
const CSS = `.c3d:not(.pos){position:relative}.c3d{display:block;overflow:hidden;background:#dfe5e3;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;isolation:isolate;touch-action:pan-y pinch-zoom;cursor:grab}
.c3d.strip{touch-action:auto}.c3d.hold{cursor:grabbing}.c3d.flat{cursor:inherit}.c3d>img.c3d-p,.c3d>canvas{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;border:0;border-radius:0;margin:0;max-width:none;pointer-events:none}
.c3d>img[hidden]{display:none}.c3d>canvas{opacity:0;transition:opacity .28s ease}.c3d.on>canvas{opacity:1}.c3d-g{position:absolute;left:50%;bottom:0;width:min(62%,230px);height:48px;transform:translateX(-50%);display:flex;align-items:flex-end;justify-content:center;padding-bottom:9px;box-sizing:border-box;touch-action:none;color:#fff;opacity:0;transition:opacity .3s;pointer-events:none}
.c3d-g svg{width:100%;height:20px;overflow:visible;filter:drop-shadow(0 1px 2px #0009)}.c3d.ready .c3d-g{opacity:.92}.c3d.strip.ready .c3d-g{pointer-events:auto;cursor:grab}.c3d.seen:not(.strip) .c3d-g{opacity:0}
@media(prefers-reduced-motion:reduce){.c3d>canvas,.c3d-g{transition:none}}`;
const ARC = '<svg viewBox="0 0 120 20" preserveAspectRatio="xMidYMax meet" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 6c10 7 27 11 48 11s38-4 48-11"/><path d="M12.500 13.500L11.500 5.500l8 .8M107.500 13.500l1-8-8 .8"/></svg>';
const css = () => { if (!document.getElementById('c3dCss')) document.head.append(Object.assign(document.createElement('style'), { id: 'c3dCss', textContent: CSS })); };

// ---------- общая сцена ----------
let ST = null, bad = false; const stage = () => ST ||= (async () => { const { Stage } = await import('./stage.js'), s = new Stage(fileUrl); s.onLost = () => { ST = null; for (const c of cards) c.drop(); setTimeout(plan, 800); }; return s; })().catch(e => { bad = true; console.warn('3D-карточки: остаются картинки.', e?.message || e); throw e; });
const files = new Map(), bin = u => { if (!files.has(u)) files.set(u, fetch(u).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)); const p = files.get(u); if (files.size > 24) files.delete(files.keys().next().value); return p; };
const mod = () => import('../../engine/card3d/model.js');
// Модель карточки: готовый файл шаблона, свой GLB или сборка проекта на месте
async function load(o) {
  if (o.glb) { const b = await bin(o.glb); if (!b) throw Error('Модель не загрузилась'); const m = await mod(); return m.finish(m.glb(b, o.kind || 'mesh')); }
  if (o.data) { const m = await mod(); return m.modelOf(o.kind, o.data); }
  const b = packed ? null : await bin(`${ROOT}card3d/m/${o.kind}-${o.id}.bin`); if (b) { const u = new Uint8Array(b); if (u[0] === 31 && u[1] === 139 || u[0] < 128 && u[2] === 0) return u; }
  const m = await mod(); return m.modelOf(o.kind, await m.template(o.kind, o.id));
}
let uid = 0; const ids = new WeakMap(), idOf = d => { if (!ids.has(d)) ids.set(d, 'd' + ++uid); return ids.get(d); };
const keyOf = o => o.glb || (o.data ? `${o.key || idOf(o.data)}@${o.at ?? idOf(o.data)}` : `${o.kind}:${o.id}`);
async function ready(s, o) { const k = keyOf(o), model = await s.model(k, () => load(o)), head = o.id && !o.data ? { ...model.head, name: o.id } : model.head, pid = resolve(o.kind, o.place) || placeFor(o.kind, o.id, o.data, { ...head, cat: o.cat || head.cat, home: o.kind === 'cars' ? await homeFor(o.data || { preset: o.id, type: model.head.type }) : '' }), place = await s.place(pid, model.size, k, model.head); return { place, model, pid, kind: o.kind === 'build' ? 'house' : o.kind }; }

// ---------- очередь загрузки: по одной, ближние к середине экрана первыми ----------
let busy = false, tm = 0, moved = 0; addEventListener('scroll', () => { moved = performance.now(); }, { passive: true, capture: true });
const far = c => { const r = c.el.getBoundingClientRect(); return Math.hypot(r.top + r.height / 2 - innerHeight / 2, (r.left + r.width / 2 - innerWidth / 2) * .6); };
function plan() { clearTimeout(tm); tm = setTimeout(pump, 30); }
async function pump() {
  if (busy || bad || document.hidden) return; const L = [...cards].filter(c => c.want && !c.ok && !c.err && (c.vis || c.hot) && (!save || c.hot)); if (!L.length) return; const hot = L.find(c => c.hot), w = performance.now() - moved; if (!hot && w < 160) { clearTimeout(tm); tm = setTimeout(pump, 170 - w); return; }
  const c = hot || L.sort((a, b) => far(a) - far(b))[0]; busy = true; try { await c.up(); } catch (e) { c.fail(e); } busy = false; await new Promise(r => setTimeout(r, 16)); pump();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) plan(); });
// ---------- кадры ----------
let raf = 0, last = 0; const run = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };
function tick(t) { raf = 0; const dt = Math.min(.05, Math.max(.001, (t - last) / 1000)); last = t; let more = false; for (const c of cards) if (c.move) more = c.step(dt) || more; if (more) raf = requestAnimationFrame(tick); }
const io = new IntersectionObserver(es => { for (const e of es) { const c = e.target._c3d; if (!c) continue; c.vis = e.intersectionRatio > .3; if (c.vis) plan(); } }, { threshold: [0, .31] }), out = new IntersectionObserver(es => { for (const e of es) { const c = e.target._c3d; if (c && !e.isIntersecting && !c.hold) c.drop(); } }, { rootMargin: '70% 40%' });
const ro = new ResizeObserver(es => { for (const e of es) { const c = e.target._c3d; if (c?.ok) c.size(); } });

class Card {
  constructor(el, o) {
    css(); this.el = el; this.a = this.e = this.v = 0; this.ac = new AbortController(); el._c3d = this; if (getComputedStyle(el).position !== 'static') el.classList.add('pos'); el.classList.add('c3d'); el.dataset.noswipe ??= ''; if (el.clientHeight < 8) el.style.aspectRatio = '4/3';
    this.img = el.querySelector('img'); this.mine = !this.img; if (this.mine) { this.img = new Image(); this.img.alt = ''; this.img.decoding = 'async'; this.img.loading = 'lazy'; el.prepend(this.img); } this.img.classList.add('c3d-p'); this.img.draggable = false;
    this.cv = document.createElement('canvas'); this.cv.width = this.cv.height = 0; this.cv.setAttribute('aria-hidden', 'true'); this.grip = document.createElement('span'); this.grip.className = 'c3d-g'; this.grip.innerHTML = ARC; el.append(this.cv, this.grip); cards.add(this); this.set(o); this.wire(); io.observe(el); out.observe(el); ro.observe(el);
  }
  set(o) { const was = this.o; this.o = { ...o }; if (this.o.kind !== 'mesh' && !KINDS.includes(this.o.kind)) this.o.kind = 'items'; if (was) this.drop(); this.ok = this.err = false; this.want = !!(this.o.glb || this.o.data || this.o.id); const q = this.o.poster || (this.o.id && !this.o.data && !this.o.glb ? posterUrl(this.o.kind, this.o.id) : ''); const pic = u => { if (this.o !== mine || !u) return; this.img.hidden = false; if (this.img.getAttribute('src') !== u) { this.img.onerror = () => { this.img.hidden = true; }; this.img.src = u; } }, mine = this.o; if (this.mine || this.o.poster) { if (!q) this.img.hidden = true; else if (packed && !this.o.poster) fileUrl(`p/${this.o.kind}-${this.o.id}.webp`).then(pic); else pic(q); } this.pk = this.o.data && this.o.key ? `${this.o.key}@${this.o.at ?? 0}@${this.o.place || ''}` : ''; this.kept = false; if (this.pk) mem.get(this.pk).then(b => { if (!b || this.o !== mine || this.dead) return; this.kept = true; if (this.blob) URL.revokeObjectURL(this.blob); pic(this.blob = URL.createObjectURL(b)); }); const s = this.o.label; if (s) { this.el.setAttribute('role', 'img'); this.el.setAttribute('aria-label', s); } this.el.classList.toggle('strip', this.o.strip ?? strip(this.el)); if (!this.want || bad) this.el.classList.add('flat'); else this.el.classList.remove('flat'); plan(); return this; }
  async up() { const n = this.n = (this.n || 0) + 1, o = this.o, s = await stage(), r = await ready(s, o); if (n !== this.n || this.dead || o !== this.o) return; this.r = r; this.S = s; s.keep = keyOf(o); this.ok = true; this.size(); this.el.classList.add('on', 'ready'); this.cv.getContext('2d'); this.fire('ready', r); if (this.pk && !this.kept) { const k = this.pk; this.kept = true; this.cv.toBlob(b => { if (b) mem.put(k, b); }, 'image/webp', .8); } if (this.hold) this.go(); else if (!still.matches && !this.hinted && !this.hot && !this.el.classList.contains('strip')) { this.hinted = true; this.sw = 0; this.go(); } this.hot = false; }
  async again() { // модель ушла из памяти, пока карточка была на экране
    if (this.re) return; this.re = true; try { this.r = await ready(this.S, this.o); } catch { /* останется последний кадр */ } this.re = false; this.go(); }
  size() { const d = Math.min(2, devicePixelRatio || 1), w = Math.min(1280, Math.round(this.el.clientWidth * d)), h = Math.round(w * this.el.clientHeight / (this.el.clientWidth || 1)); if (!w || !h) return; if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } this.draw(); }
  draw() { const { S, r, cv } = this; if (!S || !r || !cv.width || S.lost) return; if (S.models.get(keyOf(this.o)) === undefined) { this.again(); return; } S.frame({ ...r, a: this.a, e: this.e }, cv.width, cv.height); const x = cv.getContext('2d'); S.copy(x, cv.width, cv.height); }
  go() { this.move = true; run(); }
  step(dt) {
    if (!this.ok || this.dead) { this.move = false; return false; } let on = false; if (this.sw != null) { this.sw += dt / 2.6; const t = Math.min(1, this.sw), q = Math.sin(t * Math.PI * 2) * (1 - t) * 1.5; this.a = -q * 20; on = t < 1; if (!on) { this.sw = null; this.a = 0; } } else if (!this.hold) { if (this.over) { this.a += dt * 14; on = true; } if (Math.abs(this.v) > 2) { this.a += this.v * dt; this.v *= Math.exp(-dt * 3.2); on = true; } }
    this.draw(); this.move = on; return on;
  }
  drop() { if (this.hold) return; this.move = false; this.sw = null; this.n = (this.n || 0) + 1; this.ok = false; this.r = null; this.a = this.e = this.v = 0; this.el.classList.remove('on', 'ready'); this.cv.width = this.cv.height = 0; }
  fail(e) { if (this.dead) return; this.err = true; this.el.classList.add('flat'); console.warn('3D-карточка:', keyOf(this.o).slice(0, 80), e?.message || e); this.fire('fail', e); }
  fire(n, d) { this.el.dispatchEvent(new CustomEvent('card3d:' + n, { bubbles: true, detail: { card: this.api, kind: this.o.kind, id: this.o.id, place: d?.pid } })); this.o[n === 'ready' ? 'onReady' : 'onFail']?.(this.api); }
  turn(d) { this.sw = null; this.a += d; this.el.classList.add('seen'); this.go(); }
  wire() {
    const { el } = this, on = (e, t, f, x) => e.addEventListener(t, f, { signal: this.ac.signal, ...x }); let id = null, x = 0, y = 0, lx = 0, ly = 0, lt = 0, far = 0, mouse = false, no = 0;
    on(el, 'pointerdown', e => { if (e.button || id != null || this.err || bad || !this.want) return; if (this.el.classList.contains('strip') && e.pointerType !== 'mouse' && !this.grip.contains(e.target)) return; id = e.pointerId; x = lx = e.clientX; y = ly = e.clientY; lt = performance.now(); far = 0; mouse = e.pointerType === 'mouse'; this.v = 0; if (!this.ok) { this.hot = true; plan(); } });
    on(el, 'pointermove', e => { if (e.pointerId !== id) return; const X = e.clientX, Y = e.clientY; if (!this.hold) { if (Math.hypot(X - x, Y - y) < 6) return; this.hold = true; this.sw = null; el.classList.add('hold', 'seen'); try { el.setPointerCapture(id); } catch { /* палец уже поднят */ } lx = X; ly = Y; } far = 1; const t = performance.now(), dx = X - lx, k = 210 / Math.max(160, el.clientWidth); this.a -= dx * k; if (mouse) this.e = Math.max(-7, Math.min(38, this.e + (Y - ly) * .22)); this.v = this.v * .6 + -dx * k / Math.max(.008, (t - lt) / 1000) * .4; lx = X; ly = Y; lt = t; if (this.ok) this.go(); });
    const end = e => { if (e.pointerId !== id) return; id = null; if (far) no = performance.now(); if (this.hold) { this.hold = false; el.classList.remove('hold'); if (performance.now() - lt > 90) this.v = 0; this.v = Math.max(-420, Math.min(420, this.v)); if (this.ok) this.go(); } }; on(el, 'pointerup', end); on(el, 'pointercancel', end);
    on(el, 'click', e => { if (performance.now() - no < 350) { e.preventDefault(); e.stopPropagation(); } }, { capture: true }); on(el, 'dragstart', e => e.preventDefault()); const link = el.closest('a'); if (link) on(link, 'dragstart', e => { if (id != null) e.preventDefault(); }); // иначе мышь потащит саму ссылку
    if (matchMedia('(hover:hover)').matches) { on(el, 'pointerenter', e => { if (e.pointerType !== 'mouse' || still.matches || this.o.spin === false) return; this.over = true; if (this.ok) this.go(); }); on(el, 'pointerleave', () => { this.over = false; }); }
    const host = el.closest('a,button,[tabindex]') || el; on(host, 'keydown', e => { if (e.target !== host || !this.ok || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return; e.preventDefault(); this.turn(e.key === 'ArrowLeft' ? 15 : -15); });
  }
  get api() { return this._api ||= { el: this.el, destroy: () => this.destroy(), set: o => { this.set(o); }, turn: d => this.turn(d), get ready() { return !!this.el._c3d?.ok; } }; }
  destroy() { if (this.dead) return; this.hold = false; this.drop(); this.dead = true; this.ac.abort(); io.unobserve(this.el); out.unobserve(this.el); ro.unobserve(this.el); cards.delete(this); this.cv.remove(); this.grip.remove(); if (this.blob) URL.revokeObjectURL(this.blob); if (this.mine) this.img.remove(); else this.img.classList.remove('c3d-p'); this.el.classList.remove('c3d', 'on', 'ready', 'seen', 'hold', 'strip', 'flat', 'pos'); delete this.el._c3d; }
}
// Карточка в ленте, которая листается вбок?
function strip(el) { for (let n = el.parentElement, i = 0; n && n !== document.body && i < 6; n = n.parentElement, i++) { const o = getComputedStyle(n).overflowX; if ((o === 'auto' || o === 'scroll') && (n.scrollWidth > n.clientWidth + 8 || getComputedStyle(n).scrollSnapType.startsWith('x'))) return true; } return false; }
export function card3d(el, o = {}) { if (el._c3d) { el._c3d.set(o); return el._c3d.api; } return new Card(el, o).api; }
// Карточки по разметке data-card3d, живут и освобождаются вместе с ней
export function watch(root = document.body, { get, ...all } = {}) {
  const mine = new Set(), up = el => { const ref = el.dataset.card3d || '', i = ref.indexOf(':'), k = ref.slice(0, i), v = ref.slice(i + 1); if (i < 1) return; let o = null; try { o = k === 'my' ? get?.(v, el) : { kind: k, id: v }; } catch (e) { console.warn('3D-карточка:', ref, e?.message || e); } if (!o) return; if (el.dataset.place) o.place = el.dataset.place; if (el.dataset.label) o.label = el.dataset.label; card3d(el, { ...all, ...o }); mine.add(el); }, scan = n => { if (n.nodeType !== 1) return; if (n.matches('[data-card3d]') && !n._c3d) up(n); n.querySelectorAll('[data-card3d]').forEach(e => e._c3d || up(e)); };
  const sweep = () => { for (const e of mine) if (!e.isConnected) { mine.delete(e); e._c3d?.destroy(); } }, mo = new MutationObserver(L => { let gone = false; for (const m of L) { if (m.type === 'attributes') { if (m.target._c3d) up(m.target); else scan(m.target); continue; } if (m.removedNodes.length) gone = true; m.addedNodes.forEach(scan); } if (gone) sweep(); }); mo.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-card3d', 'data-place'] }); scan(root);
  return () => { mo.disconnect(); for (const e of mine) e._c3d?.destroy(); mine.clear(); };
}
// Обложка: модель в своём месте одной картинкой. Возвращает dataURL
export async function shot(o, { w = 960, h = 720, type = 'image/webp', q = .84, angle = 0 } = {}) { const s = await stage(), r = await ready(s, o), c = document.createElement('canvas'); c.width = w; c.height = h; s.frame({ ...r, a: angle }, w, h); const x = c.getContext('2d'); s.copy(x, w, h); return c.toDataURL(type, q); }
