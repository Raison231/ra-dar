// Рюкзак в мире: нижняя панель, окно, сбор, выброшенные вещи. Договор: /mnt/project-files/update-2027/ryukzak.md
import * as T from '../../lib/three.module.min.js';
import { MAT } from '../../engine/world/vox.js';
import { Bag, block, mat, mined, tool, first, MATS, SIZE, SOIL } from '../../engine/bag/index.js';
import { LOOT } from './setup.js';
import { picker } from './pics.js';
import { panel } from './panel.js';
import { tips, acts as keys } from './tips.js';
import { WIN } from './win.js';
import { about } from '../../engine/bag/about.js';
import { ic } from '../world/icons.js';
import { CSS } from './css.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), ls = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* память закрыта */ } } };
export const BAG = `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 21V10a6 6 0 0 1 12 0v11zM9.500 4.500V4a2.500 2.500 0 0 1 5 0v.5M9 21v-6h6v6M9 11h6"/></svg>`;

export async function world(W) {
  const { net, tools: C } = W, offs = [], far = 'mir.bag.' + net.world.id, H = {}, mq = matchMedia('(max-width:560px)'), coarse = matchMedia('(pointer:coarse)').matches; let dead = false, mute = 1, lock = 0, kt = 0, pane = null, gainT = 0, gains = new Map(), popI = -1, full0 = 0;
  const on = (o, e, f) => { const q = o.on(e, f); if (typeof q === 'function') offs.push(q); }, hot = () => mq.matches ? 5 : 9, B = new Bag(ev => changed(ev));
  if (!document.getElementById('bgCss')) { const s = document.createElement('style'); s.id = 'bgCss'; s.textContent = CSS; document.head.append(s); } WIN();
  const tabs = [], fine = matchMedia('(hover:hover) and (pointer:fine)').matches, TP = W.tips = tips(W), card = document.createElement('div'); card.className = 'bg-card off'; let cardT = 0;
  const pics = picker(W, () => { if (!dead) { W.repaint(); pane?.paint(); } }), gain = document.createElement('div'); gain.className = 'bg-gain off'; gain.setAttribute('role', 'status');
  const cur = () => B.sel >= 0 ? B.list[B.sel] : null;
  // ---------- хранение ----------
  function save() { clearTimeout(kt); if (dead) return; kt = setTimeout(flush, 900); }
  function flush() { clearTimeout(kt); kt = 0; net.keep?.({ bag: B.pack() }); const own = {}; for (const e of B.list) if (e?.k === 'thing' && !e.g && (e.js || e.pic)) own[e.id] = { ...(e.js && !e.a && !e.key ? { js: e.js } : {}), ...(e.pic ? { pic: e.pic } : {}) }; ls.set(far, own); }
  function changed(ev) { if (ev.by !== 'load') save(); if (mute) return; if (ev.slot >= 0 && ev.by === 'add') popI = ev.slot; W.emit('bag', { slot: ev.slot, by: ev.by }); if (B.sel >= 0 && !B.list[B.sel] && !lock) { if (ev.slot === B.sel || ev.by === 'set') select(null); } W.repaint(); popI = -1; pane?.paint(); }
  // ---------- выбор ячейки ----------
  const vox = e => ({ t: 'vox', m: e.m, s: 'C', f: 'one', H: 3, n: e.n, tk: e.id }), soil = e => ({ t: 'dig', f: 'fill', R: 1, n: 'Засыпать: ' + e.n.toLowerCase(), tk: e.id });
  function select(i) {
    if (i === undefined || i === -1) i = null; if (i != null && !(i >= 0 && i < SIZE)) return; lock++;
    try {
      if (i != null && i >= hot() && B.list[i]) { let d = B.list.slice(0, hot()).indexOf(null); if (d < 0) d = B.list.slice(0, hot()).findLastIndex(e => e.k === 'tool'); if (d < 0) d = hot() - 1; [B.list[d], B.list[i]] = [B.list[i], B.list[d]]; i = d; }
      B.sel = i ?? -1; const e = cur(); if (e?.k !== 'thing') W.items?.equip?.(null); if (e?.k !== 'tool' && e?.k !== 'block' && !(e?.k === 'mat' && (e.m === 'ze' || MAT[e.m])) && C.t) C.set(null);
      if (e) { if (H[e.k]?.equip) H[e.k].equip(e, i); else if (e.k === 'tool') C.set({ ...(e.full || e.t), pts: e.t.t === 'line' ? [] : undefined }); else if (e.k === 'block') C.set(vox(e)); else if (e.k === 'mat' && e.m === 'ze') C.set(soil(e)); else if (e.k === 'mat' && MAT[e.m]) C.set(vox(e)); else if (e.k === 'thing') W.items?.equip?.(e, i); else if (e.k === 'wear') wear(e, i); }
    } finally { lock--; } save(); W.emit('bag', { slot: B.sel, by: 'sel' }); W.repaint(); pane?.paint();
  }
  // Надели: снятое ложится в ту же ячейку
  async function wear(e, i) { B.sel = -1; if (!W.wear?.equip) return W.toast('Одежда в этом мире выключена'); const was = await W.wear.equip(e, i); if (was === false || dead || B.list[i]?.id !== e.id) return; B.set(i, was || null); }
  const press = i => { const e = B.list[i]; if (B.sel === i) return select(null); select(i); if (e && e.k !== 'wear') name(e); }, by = d => { const n = hot(); let i = B.sel; for (let k = 0; k < n; k++) { i = ((i < 0 && d < 0 ? 0 : i) + d + n) % n; if (B.list[i]) break; } if (B.list[i] && i !== B.sel) { select(i); name(B.list[i]); } };
  // Плитка каталога: есть такая, берём её; нет, кладём под руку
  function pick(t) { const e = tool(t), L = B.list.slice(0, hot()); let i = B.find(e.id); lock++; try { if (i < 0) { i = B.sel >= 0 && B.sel < hot() && !B.list[B.sel] ? B.sel : L.indexOf(null); if (i < 0) i = cur()?.k === 'tool' && B.sel < hot() ? B.sel : L.findLastIndex(q => q.k === 'tool'); if (i < 0) { const f = B.list.indexOf(null); i = hot() - 1; if (f >= 0) B.list[f] = B.list[i]; else { select(null); return C.set(t); } } } B.list[i] = { ...e, full: t }; } finally { lock--; } select(i); }
  // ---------- подпись над панелью ----------
  const show = (t, ms = 1600) => { gain.textContent = t; gain.classList.remove('off'); clearTimeout(gainT); gainT = setTimeout(() => { gain.classList.add('off'); gains.clear(); }, ms); }, told = e => about(e, { ...(e.k === 'thing' ? W.items?.info?.(e) : null), ...H[e.k]?.info?.(e), ...(H[e.k]?.note ? { how: H[e.k].note(e) } : null) }), name = (e, i = B.sel, ms = 2600) => { gains.clear(); if (!fine) return show(e.n); const a = told(e); card.innerHTML = `<b>${esc(a.n)}${e.q > 1 ? ' × ' + e.q : ''}</b><small>${esc([a.short, a.how].filter(Boolean).join('. '))}</small>${a.acts?.length ? `<div>${keys(a.acts)}</div>` : ''}`; const c = W.el.querySelector(`.mr-hb [data-s="${i}"]`); if (c) { const hb = c.parentNode; card.style.left = Math.max(0, Math.min(hb.clientWidth - card.offsetWidth, c.offsetLeft + c.offsetWidth / 2 - card.offsetWidth / 2)) + 'px'; } card.classList.remove('off'); clearTimeout(cardT); cardT = setTimeout(() => card.classList.add('off'), ms); };
  const got = (e, n) => { if (n <= 0) return; gains.set(e.n, (gains.get(e.n) || 0) + n); show([...gains].slice(-3).map(([k, v]) => `+${v} ${k}`).join('   '), 2200); };
  const fullUp = () => { const t = performance.now(); if (t - full0 < 15000) return; full0 = t; W.toast('Рюкзак полон. Выбросьте лишнее или сложите по порядку.'); };
  function add(e, q = e?.q || 1, o = {}) { const left = B.add(e, q, o); if (!o.mute && !o.quiet) got(e, q - left); return left; }
  // ---------- сбор ----------
  on(W, 'mined', L => { if (W.mode !== 'walk') return; for (const e of mined(L)) { let q = e.q; if (e.soil) { delete e.soil; q = Math.min(q, Math.max(0, SOIL - B.count(e.id))); if (!q) continue; } if (add(e, q) > 0) fullUp(); } });
  // Снятый блок остаётся у того, кто снял; поставленный из стопки списывается
  const fill0 = C.fill; C.fill = function (L, c) { let was = null; if (c === null && W.mode === 'walk' && L.length <= 64) was = L.map(q => W.sc.vox.get(q[0], q[1], q[2])); const n = fill0.call(this, L, c); if (n && was) { const M = {}; for (const k of was) if (k) M[k.slice(0, 2)] = (M[k.slice(0, 2)] || 0) + 1; for (const m in M) { const e = mat(m) || block(m); if (e && add(e, M[m]) > 0) fullUp(); } } const s = cur(); if (n && W.mode === 'walk' && !lock) { if ((s?.k === 'block' || s?.k === 'mat') && typeof c === 'string' && c.slice(0, 2) === s.m) B.take(B.sel, n); else if (s?.k === 'mat' && typeof c === 'function' && C.t?.f === 'fill') B.take(B.sel, n); } return n; };
  offs.push(() => { C.fill = fill0; });
  on(W, 'tool', () => { if (lock || C.t || W.mode !== 'walk') return; const e = cur(); if (e && (e.k === 'tool' || e.k === 'block' || e.k === 'mat')) { B.sel = -1; save(); W.repaint(); } });
  on(W, 'mode', m => { if (m === 'walk') { const e = cur(); if (e && e.k !== 'thing') select(B.sel); } else if (m === 'god') pane?.close(); });
  // ---------- вещи на земле ----------
  const nodes = new Map(), mine = new Map(), asked = new Map(), ld = new T.TextureLoader(), G = new T.Group(), shade = new T.MeshBasicMaterial({ color: 0, transparent: true, opacity: .25, depthWrite: false }), disc = new T.CircleGeometry(.17, 20).rotateX(-Math.PI / 2), box = new T.BoxGeometry(.3, .3, .3), texs = new Map(); W.scene.add(G); let tk = 0, clock = 0;
  const texOf = u => { let t = texs.get(u); if (!t) { texs.set(u, t = ld.load(u)); t.colorSpace = T.SRGBColorSpace; } return t; };
  function node(o) { const g = new T.Group(), e = o.e, u = pics.url(e); g.add(new T.Mesh(disc, shade)); if (u) { const m = e.k === 'block' ? new T.Mesh(box, new T.MeshLambertMaterial({ map: texOf(u) })) : new T.Sprite(new T.SpriteMaterial({ map: texOf(u) })); if (m.isSprite) m.scale.set(e.k === 'thing' ? .62 : .42, .42, 1); g.add(m); g.userData.m = m; } G.add(g); return g; }
  const drop1 = id => { const g = nodes.get(id); if (!g) return; g.removeFromParent(); g.userData.m?.material.dispose(); nodes.delete(id); }, left = o => o.u_q ?? o.q ?? 1;
  on(W, 'tick', (dt, t) => {
    const M = LOOT.get(W.sc); if (!M) return; const p = W.me.ground || W.me.p; clock = t; for (const [id, g] of nodes) { const m = g.userData.m; if (m) { m.position.y = .32 + Math.sin(t * 2.4 + g.position.x) * .05; if (m.isMesh) m.rotation.y = t * 1.2; } } if ((tk += dt) < .2) return; tk = 0;
    for (const id of nodes.keys()) if (!M.has(id)) drop1(id);
    for (const [id, o] of M) { const d = Math.hypot(o.p[0] - p[0], o.p[2] - p[2]), gone = o.u_by || d > 60; let g = nodes.get(id); if (gone) { if (g) drop1(id); } else { if (g && !g.userData.m && pics.url(o.e)) { drop1(id); g = null; } if (!g) nodes.set(id, g = node(o)); g.position.set(o.p[0], W.floor(o.p[0], o.p[1] + .5, o.p[2]) ?? o.p[1], o.p[2]); } if (mine.has(id)) { if (d > 2.4) mine.delete(id); continue; } if (W.mode !== 'walk' || d > 1.5 || Math.abs(o.p[1] - W.me.p[1]) > 2.2 || o.u_by || asked.has(id)) continue; if (!B.room(o.e)) { fullUp(); continue; } claim(id); }
  });
  // Двое подошли вместе: вещь у того, кого сервер записал последним
  function claim(id) { asked.set(id, 1); net.use(id, { u_by: net.me.id }); setTimeout(() => { asked.delete(id); const o = net.objects.get(id); if (dead || !o || o.u_by !== net.me.id) return; const q = left(o), rest = add(o.e, q); if (rest) { mine.set(id, 1); net.use(id, { u_by: null, u_q: rest }); } else if (net.can('edit', id)) net.del(id); }, net.world.local ? 0 : 650); }
  // Подобранное чужими убирает тот, кому можно, но только со второго прохода: подобравший ещё ждёт ответа сервера
  const waits = new Map(), tidyUp = setInterval(() => { const M = LOOT.get(W.sc) || new Map(); for (const [id, v] of waits) if (M.get(id)?.u_by !== v) waits.delete(id); for (const [id, o] of M) if (o.u_by && waits.get(id) !== o.u_by) waits.set(id, o.u_by); else if (o.u_by && !asked.has(id) && net.can('edit', id) && (o.u_by === net.me.id || !net.players.has(o.u_by) || o.by === net.me.uid)) net.del(id); }, 9000); offs.push(() => clearInterval(tidyUp));
  function spill(e, q = 1, p) { if (!net.can('build')) return false; const { pic, full, js, ...r } = e; void full; if (js && !r.a && !r.g && !r.key) { if (js.length > 6000) return false; r.js = js; } if (pic && !/^data:/.test(pic)) r.pic = pic; const id = net.put({ k: 'loot', e: { ...r, q: 1 }, q, p: p.map(v => Math.round(v * 100) / 100), r: 0 }); return id || false; }
  async function toss(i, q = 1) { const e = B.list[i]; if (!e) return false; if (e.k === 'tool') { B.set(i, null); return true; } q = Math.min(q, e.q); const f = W.look(), a = W.me.p, p = [a[0] + f[0] * 1.3, a[1] + .1, a[2] + f[1] * 1.3], own = H[e.k]?.drop || (e.k === 'wear' ? W.wear?.drop : e.k === 'thing' ? W.items?.drop : null); let ok = false; if (own) ok = await own(e, q) !== false; else if (!net.can('build')) W.toast('Бросать вещи здесь могут те, кому разрешено строить'); else { p[1] = W.floor(p[0], p[1] + .6, p[2]) ?? p[1]; const id = spill(e, q, p); if (id) { mine.set(id, 1); ok = true; } } if (ok && B.list[i]?.id === e.id) B.take(i, q); return ok; }
  // Готовый предмет словаря по имени вида: thing('korona') → запись
  async function thing(id, q = 1) { const [{ make, gearOf }, { entry }] = await Promise.all([import('../../engine/items/index.js'), import('../../engine/items/stack.js')]), g = gearOf(id), r = g && await make(g.n); return r ? entry(r.asset, q, { name: r.name }) : null; }
  // ---------- нижняя панель ----------
  const cell = (e, i, sel, tag = 'data-s', now = false) => `<button type="button" class="bg-c${e ? pics.cover(e) : ' none'}${now ? ' now' : ''}${popI === i ? ' pop' : ''}" ${tag}="${i}" aria-pressed="${sel}" aria-label="${esc(e ? e.n + (e.q > 1 ? ', ' + e.q : '') : 'Пустая ячейка ' + (i + 1))}">${e ? pics.html(e) : ''}${e?.q > 1 ? `<em class="bg-q">${e.q}</em>` : ''}</button>`;
  const api = W.bag = { add, take: (i, q) => B.take(i, q), set: (i, e) => B.set(i, e), get: i => B.get(i), find: id => B.find(id), count: id => B.count(id), room: e => B.room(e), move: (a, b, q) => { const s = B.sel; lock++; const ok = B.move(a, b, q); lock--; if (ok && (s === a || s === b)) select(B.list[s] && s < hot() ? s : null); return ok; }, sort: () => { B.sort(hot()); }, select, press, by, pick, toss, spill, thing, kind(k, h) { H[k] = { ...H[k], ...h }; W.repaint(); }, get list() { return B.list; }, get sel() { return B.sel < 0 ? null : B.sel; }, get hot() { return hot(); }, pics, cell, H, MATS,
    open(first) { if (pane || W.mode === 'god') return; if (document.pointerLockElement) document.exitPointerLock(); pane = panel(W, api, () => { pane = null; }, typeof first === 'string' ? first : undefined); }, close: () => pane?.close(), get shown() { return !!pane; },
    bar(hb) { hb.classList.add('bg'); const n = hot(); hb.innerHTML = B.list.slice(0, n).map((e, i) => cell(e, i, i === B.sel).replace('</button>', coarse ? '</button>' : `<u>${i + 1}</u></button>`)).join('') + `<button type="button" class="bg-o" data-a="bag" aria-label="Рюкзак">${BAG}</button>${net.can('build') ? `<button type="button" class="bg-o" data-a="cat" aria-label="Каталог">${ic('grid')}</button>` : ''}`; hb.append(gain, card); } , tabs, tab(t) { tabs.push(t); return () => { const i = tabs.indexOf(t); if (i >= 0) tabs.splice(i, 1); }; }, about: told };
  on(W, 'key', e => { if (W.mode !== 'walk' || e.ctrlKey || e.metaKey) return; if (e.code === 'KeyI') { api.open(); return true; } if (e.code === 'KeyQ' && cur() && cur().k !== 'thing') { select(null); return true; } if (e.code === 'KeyU' && cur() && cur().k !== 'tool') { toss(B.sel, e.shiftKey ? cur().q : 1); return true; } });
  if (fine) { const hb = W.el.querySelector('.mr-hb'), hv = e => { const c = e.target.closest?.('[data-s]'), q = c && B.list[+c.dataset.s]; if (q) name(q, +c.dataset.s, 6000); else card.classList.add('off'); }, lv = () => card.classList.add('off'); hb?.addEventListener('pointerover', hv); hb?.addEventListener('pointerleave', lv); offs.push(() => { hb?.removeEventListener('pointerover', hv); hb?.removeEventListener('pointerleave', lv); }); }
  const re = () => W.repaint(); mq.addEventListener?.('change', re); offs.push(() => mq.removeEventListener?.('change', re));
  // ---------- вход ----------
  const f = net.mine?.f || {}; if (!B.load(f.bag, ls.get(far) || {})) { let gear = []; if (W.mods?.has('things') !== false) try { for (const id of ['lopata', 'topor', 'fonarik']) { const e = await thing(id); if (e) gear.push(e); } } catch (e) { console.warn('Рюкзак: набор', e.message); } if (dead) return { off() {} }; B.load(first(Array.isArray(f.slots) ? f.slots : ls.get('mir.hotbar') || W.slots0?.() || [], gear)); }
  const s0 = B.sel; B.sel = -1; mute = 0; W.repaint(); if (s0 >= 0 && W.mode === 'walk' && B.list[s0]?.k !== 'wear') { const again = () => { if (dead) return; if (B.list[s0] && B.sel < 0 && !W.items?.held) select(s0); }; B.list[s0]?.k === 'thing' ? setTimeout(again, 1200) : again(); }
  const hide = () => { if (kt) flush(); }; addEventListener('pagehide', hide); offs.push(() => removeEventListener('pagehide', hide));
  return { off() { if (kt) flush(); dead = true; pane?.close(); for (const f of offs) f(); if (cur()) { W.items?.equip?.(null); C.set(null); } delete W.bag; TP.off(); delete W.tips; card.remove(); for (const id of [...nodes.keys()]) drop1(id); G.removeFromParent(); for (const t of texs.values()) t.dispose(); disc.dispose(); box.dispose(); shade.dispose(); gain.remove(); W.el.querySelector('.mr-hb')?.classList.remove('bg'); try { W.repaint(); } catch { /* мир закрывается */ } } };
}
