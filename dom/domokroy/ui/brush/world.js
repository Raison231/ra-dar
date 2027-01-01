// Кисти и посадка в открытом мире: ведение, правка посадки, рубка одного дерева, дальний лес, плавные раскопки, просьбы словами
import * as T from '../../lib/three.module.min.js';
import { X, partsOf } from '../../engine/world/ext.js';
import { ITEMS, isPlant } from '../../engine/yard/catalog.js';
import { bind } from '../../engine/brush/reg.js';
import { shapeObj } from '../../engine/brush/soil.js';
import { groveObj, isStone } from '../../engine/brush/grove.js';
import { SPOTS, clean } from '../../engine/brush/mixes.js';
import { read } from '../../engine/brush/say.js';
import { Wood } from '../gen/wood.js';
import { P, keep as save } from './state.js';
import { slide } from './setup.js';
const hyp = Math.hypot, r2 = v => Math.round(v * 100) / 100, cl = (v, a, b) => Math.max(a, Math.min(b, v)), isTree = t => /^(tree|palm)$/.test(ITEMS[t]?.c), MINE = { soil: 1, sad: 1 };
export function world(W) {
  const sc = W.sc, C = W.tools, net = W.net, off = []; bind(sc.O);
  const swap = (o, k, f) => { const own = Object.hasOwn(o, k), was = o[k]; o[k] = f(typeof was === 'function' ? was.bind(o) : was); off.push(() => { if (own) o[k] = was; else delete o[k]; }); };
  const grove = id => { const o = sc.O.get(id); return o?.k === 'grove' ? o : null; };
  // ---------- ведение ----------
  off.push(W.on('tick', dt => { const t = X.tools[C.t?.t]; if (C.bs && MINE[C.t?.t]) t.tick(C, dt); else if (C.bs) C.bs = null; far(); }));
  const inp = e => slide(e, W); W.el.addEventListener('input', inp); off.push(() => W.el.removeEventListener('input', inp));
  // Нажали на посадку: сразу правка. Мазки кисти не выделяются
  swap(C, 'select', f => id => f(id && sc.O.get(id)?.k === 'soil' ? null : id));
  off.push(W.on('select', id => { const o = grove(id); if (!o || C.t || !net.can('edit', id) || !net.can('build')) return; queueMicrotask(() => { if (C.sel === id && !C.t) { C.set({ t: 'gedit', id, n: o.n || 'Посадка' }); X.tools.gedit.hover(null, C); } }); }));
  off.push(sc.on('gone', id => { if (C.t?.t === 'gedit' && C.t.id === id) queueMicrotask(() => C.t?.id === id && C.set(null)); }));
  // ---------- одно дерево из леса ----------
  // Для пилы и топора дерево посадки такое же, как дикое
  swap(sc, 'ray', f => (o, d, m, q) => { const h = f(o, d, m, q); if (!h?.part) return h; const k = sc.O.get(h.id)?.k; if (k === 'soil') return { ...h, k: 'land', id: null, part: null }; if (k !== 'grove' || !(m <= 90)) return h; const g = partOf(h.id, h.part); return g ? { ...h, k: 'wild', id: h.part, w: { k: isStone(g.t) ? 'rock' : g.t, x: g.p[0], z: g.p[2], s: g.s, r: g.r, of: h.id, i: g.i, t: g.t } } : h; });
  const partOf = (id, part) => partsOf(sc.O.get(id), sc.land)?.find(q => q.id === part);
  function cut(list, dir) { const by = new Map(); for (const g of list) { if (!net.can('edit', g.of)) { W.toast('Это чужое, хозяин запретил менять'); return 0; } (by.get(g.of) || by.set(g.of, {}).get(g.of))['c_' + String(g.i).replace(/\./g, '_')] = 1; fall(g, dir); } net.batch(() => { for (const [id, p] of by) net.patch(id, p); }); return list.length; }
  const fall = (g, dir) => isTree(g.t) && tree(g, dir);
  async function tree(g, dir) { const { plant } = await import('../yard/plants.js'), w = new T.Group(), n = new T.Group(); for (const [b, q] of Object.entries(plant(g.t, sc.props.season))) { const m = new T.InstancedMesh(q, sc.props.mat(b === 'matte' ? 'bark' : b), 1); m.setMatrixAt(0, new T.Matrix4()); m.setColorAt(0, new T.Color(0xffffff)); m.frustumCulled = false; n.add(m); } n.scale.setScalar(g.s); w.add(n); w.position.set(g.p[0], sc.land.h(g.p[0], g.p[2]), g.p[2]); w.rotation.order = 'YXZ'; const a = dir ? Math.atan2(dir[0], dir[2] ?? dir[1]) : g.r; w.rotation.y = a; n.rotation.y = g.r - a; sc.scene.add(w); (sc.falls ||= []).push({ g: w, k: 0 }); }
  swap(W, 'touch', f => (h, q = {}) => { const w = h?.w; if (!w?.of) return f(h, q); if (!net.can('build') || q.act && !/saw|chop|cut|boom|blow|dig|axe|пил|руб/.test(q.act)) return false; const g = partsOf(sc.O.get(w.of), sc.land)?.find(p => p.i === w.i); return !!g && cut([g], q.dir) > 0; });
  swap(C, 'erase', f => h => { const id = h?.id || h?.w?.of, o = sc.O.get(h?.w?.of || id); if (!C.ok) return 0; if (!o && h?.p) { const g = grove(sc.flatAt(h.p[0], h.p[2])?.id); return g ? near(g, h) : f(h); } return o?.k === 'grove' ? near(o, h) : f(h); });
  function near(o, h) { let b = null, d = 2.6; for (const g of partsOf(o, sc.land) || []) { const q = g.id === h.part || h.w?.i === g.i ? 0 : hyp(g.p[0] - h.p[0], g.p[2] - h.p[2]); if (q < d) { d = q; b = g; } } return b ? cut([b]) : 0; }
  // ---------- дальний лес: рядом подробно, дальше простые кроны ----------
  const G = new T.Group(), wood = new Wood(G, sc.land); G.name = 'grove-far'; W.scene.add(G); let at = [1e9, 0], lt = 0; const lite = W.lite, TT = () => W.perf?.q.tree ?? (lite ? 42 : 80), TD = () => W.perf?.q.item ?? (lite ? 60 : 110), NT = lite ? 55 : 150, NS = lite ? 260 : 800, was = sc.keep;
  sc.keep = L => { const mine = [], rest = []; for (const o of L) { const p = partsOf(o, sc.land); if (p) mine.push(...p); else rest.push(o); } const out = was ? was(rest) : rest; if (!mine.length) { wood.set([]); return out; } const a = [], b = [], fr = [], f = sc.focus; at = [f.x, f.z]; for (const o of mine) { const d = hyp(o.p[0] - f.x, o.p[2] - f.z); if (isTree(o.t)) a.push([d, o]); else if (d < TD() * (ITEMS[o.t].h > 1500 ? 2.5 : 1)) b.push([d, o]); } a.sort((p, q) => p[0] - q[0]); b.sort((p, q) => p[0] - q[0]); a.forEach(([d, o], i) => d < TT() && i < NT ? out.push(o) : fr.push(o)); for (const [, o] of b.slice(0, NS)) out.push(o); wood.set(fr); return out; };
  off.push(() => { sc.keep = was; wood.off(); G.removeFromParent(); }); sc.rp = 1;
  function far() { const t = performance.now(); if (t - lt < 400) return; lt = t; digMode(); const f = sc.focus; if (hyp(f.x - at[0], f.z - at[1]) > (lite ? 12 : 22) && [...sc.O.values()].some(o => o.k === 'grove' || o.k === 'soil')) sc.rp = 1; }
  // ---------- плавные раскопки ----------
  // Инструмент у поверхности роет яму с бровкой, глубже трёх метров и вбок копает по клеткам, как раньше
  // С лопатой или буром в руках рядом кнопка: плавно или кубиками
  let vox = false, bt = null, bk = ''; const KEY = 'mir.digvox'; try { vox = localStorage.getItem(KEY) === '1'; } catch { /* память закрыта */ }
  function digMode() { const u = W.mode === 'walk' && W.items?.held?.use, k = u && /^(dig|drill)$/.test(u.k) ? (vox ? 'v' : 's') : ''; if (k === bk) return; bk = k; bt?.(); bt = k ? W.button({ id: '_digmode', n: vox ? 'Копать плавно' : 'Копать кубиками', key: 'M', run: () => { vox = !vox; try { localStorage.setItem(KEY, vox ? '1' : '0'); } catch { /* память закрыта */ } W.toast(vox ? 'Теперь яма по клеткам: удобно для подвалов и ходов' : 'Теперь яма плавная, с бровкой из вынутой земли'); } }) : null; }
  off.push(() => bt?.());
  const TOOL = { shovel: ['hole', 2.3, .38, 2.6], pick: ['hole', 2.1, .3, 2.6], drill: ['bore', 2.2, .6, 4], bore: ['bore', 2.8, .9, 6], boom: ['boom', 0, 0, 9] };
  const near2 = (t, x, z) => { let b = null; for (const o of sc.O.values()) if (o.k === 'soil' && o.t === t && o.hand && o.pts.length < 40 && hyp(o.p[0] - x, o.p[2] - z) < 14 && net.can('edit', o.id) && (!b || (+o.at || 0) > (+b.at || 0))) b = o; return b; };
  const smooth = (h, q) => { const p = Array.isArray(h) ? h : h?.p; if (!p || h.under || h.k === 'vox' || h.k === 'water') return 0; const g = sc.land.h(p[0], p[2]), d = q.dir; if (Math.abs(p[1] - g) > .7 || sc.land.hole?.(p[0], p[2], 1.5) || sc.houseAt(p[0], p[2], 2)) return 0; return q.tool === 'boom' || !d || d[1] < -.22 || (h.n?.[1] ?? 1) > .8; };
  swap(W, 'dig', f => (h, q = {}) => {
    if (q.tool === 'boom' && W.mods?.has('vzryv') === false) return false;
    const tl = TOOL[q.tool] || TOOL.shovel; if (vox || q.vox || !smooth(h, q)) return f(h, q); const p = h.p || h, [t, R0, dd, mx] = tl, boom = t === 'boom', R = boom ? cl((q.R || 2.6) * 1.75, 3, 12) : R0, x = boom ? r2(p[0]) : Math.round(p[0] / 2) * 2, z = boom ? r2(p[2]) : Math.round(p[2] / 2) * 2; if (!C.ok) return false; if (net.canAt && !net.canAt(x, z, boom ? R : 0)) { W.toast('Это чужой район. Копать там разрешает его хозяин.'); return false; }
    const o = near2(t, x, z), i = o ? o.pts.findIndex(a => a[0] === x && a[1] === z) : -1, was = i >= 0 ? o.pts[i][2] : 0; if (!boom && was >= mx) return f(h, q); const dp = boom ? r2(R * .48) : r2(Math.min(mx, was + dd)), P = [x, z, dp, R], k = was + dd > 1.6 || boom ? 'dirt' : 'grass';
    if (o && !boom) net.patch(o.id, { pts: i >= 0 ? o.pts.map((a, j) => j === i ? P : a) : [...o.pts, P] }); else { C.cell([x, 0, z]); net.put({ k: 'soil', t, n: boom ? 'Воронка' : 'Яма', p: [x, 0, z], r: 0, pts: [P], w: r2(R * 2), hard: .35, sh: boom ? 'burnt' : 'crater', x: Math.random() * 1e6 | 0, hand: 1 }); }
    if (boom) { const L = []; for (const o of sc.O.values()) if (o.k === 'grove' && hyp(o.p[0] - x, o.p[2] - z) < 400) for (const g of partsOf(o, sc.land)) if (isTree(g.t) && hyp(g.p[0] - x, g.p[2] - z) < R * 1.25) L.push(g); for (const g of L.slice(0, 12)) fall(g, [g.p[0] - x, 0, g.p[2] - z]); } W.emit('dug', null); return { n: boom ? Math.round(R * 6) : 1, k: sc.land.p.surf === 'sand' || sc.land.p.dune ? 'sand' : k };
  });
  swap(W, 'fill', f => (h, q = {}) => {
    if (vox || q.vox || !smooth(h, { dir: [0, -1, 0] })) return f(h, q); const p = h.p || h, x = Math.round(p[0] / 2) * 2, z = Math.round(p[2] / 2) * 2; if (!C.ok || net.canAt && !net.canAt(x, z, 0)) return false;
    for (const o of sc.O.values()) if (o.k === 'soil' && o.hand && (o.t === 'hole' || o.t === 'bore' || o.t === 'boom') && net.can('edit', o.id)) { const i = o.pts.findIndex(a => hyp(a[0] - p[0], a[1] - p[2]) < Math.max(1.5, a[3] * .55)); if (i < 0) continue; const d = r2(o.pts[i][2] - .45), L = d > .1 ? o.pts.map((a, j) => j === i ? [a[0], a[1], d, a[3]] : a) : o.pts.filter((_, j) => j !== i); if (L.length) net.patch(o.id, { pts: L }); else net.del(o.id); return { n: 1, k: 'dirt' }; }
    const o = near2('up', x, z), i = o ? o.pts.findIndex(a => a[0] === x && a[1] === z) : -1; if (o) net.patch(o.id, { pts: i >= 0 ? o.pts.map((a, j) => j === i ? [x, z, r2(Math.min(8, a[2] + .35))] : a) : [...o.pts, [x, z, .35]] }); else { C.cell([x, 0, z]); net.put({ k: 'soil', t: 'up', n: 'Насыпь', p: [x, 0, z], r: 0, pts: [[x, z, .35]], w: 6.4, hard: .1, x: 1, hand: 1 }); } return { n: 1, k: 'dirt' };
  });
  // ---------- просьбы словами ----------
  const spot = () => { const g = W.me.ground || W.me.p; if (W.mode === 'god') return [g[0], g[2]]; const a = W.me.look; return [g[0] + Math.sin(a) * 1, g[2] + Math.cos(a) * 1]; };
  // at: [x, z], без него посреди вида или перед персонажем
  function plant(o = {}) { if (!C.ok || W.mods?.has('brush') === false) return null; const R = cl(o.R || 20, 2, 120), g = spot(), a = W.me.look, d = W.mode === 'god' ? 0 : R + 4, [x, z] = o.at || [g[0] + Math.sin(a) * d, g[1] + Math.cos(a) * d]; if (net.canAt && !net.canAt(x, z, 0)) return null; C.cell([x, 0, z]); const at = Date.now() + 500, sd = Math.random() * 1e6 | 0; let L; if (o.spot) { const s = SPOTS.find(q => q.id === o.spot); if (!s) return null; L = s.make({ land: sc.land, x, z, R, y: sc.land.h(x, z), seed: sd }); } else if (o.shape) L = [shapeObj(sc.land, o.shape, { x, z, R, seed: sd, sh: o.sh, k: o.k })]; else { const m = clean(o.mix || {}); if (!Object.keys(m).length) return null; L = [groveObj([[x, z]], { n: o.n, mix: m, R, den: o.den || 55, pat: o.pat || '', lo: o.lo ?? .75, hi: o.hi ?? 1.2, seed: sd, c: at })]; } if (!L.length) { W.toast('Здесь озеру не хватает места. Покажите другое'); return []; } const ids = []; net.batch(() => { for (const q of L) ids.push(net.put(q.k === 'grove' ? { ...q, c: at + 4000 } : q)); }); W.emit('placed', null); return ids; }
  const say = text => { if (W.mods?.has('brush') === false) return false; const q = read(text); if (!q) return false; if (q.one) { const d = ITEMS[q.one]; W.pick({ t: 'put', o: { k: 'prop', t: d.id, s: 1 }, keep: 1, n: d.n, pic: d.pic || `thumbs/yard/${d.id}.webp`, tk: 'y:' + d.id }); W.toast(d.n + ': покажите место'); return true; } const ids = plant(q); if (!ids) return false; if (!ids.length) return true; W.toast(q.spot ? SPOTS.find(s => s.id === q.spot).n + ': готово' : q.shape ? 'Земля готова' : 'Посажено: ' + api.count(ids[0]), 1); return true; };
  swap(W, 'ask', f => t => say(t) || f(t));
  const api = W.brush = { plant, say, cut, count: id => (partsOf(sc.O.get(id) || {}, sc.land) || []).length, opt(a, t) { if (a === 'way') P.way = t.way = t.way === 'poly' ? 'brush' : 'poly'; else P.den = t.den = cl(t.den + (a === 'more' ? 15 : -15), 5, 100); save(); W.emit('tool', t); }, get far() { return wood.n; } };
  return { off() { for (const f of off.reverse()) f(); bind(null); if (W.brush === api) delete W.brush; } };
}
