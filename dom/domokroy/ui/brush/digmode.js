// Как копать: плавно, спуском, по одному кубику, сразу 3×3 или сгладить. Переключатель рядом с прыжком, рамка на месте удара.
import * as T from '../../lib/three.module.min.js';
import { X } from '../../engine/world/ext.js';
import { Stroke } from '../../engine/brush/soil.js';
import { Soft, ball, way, pack, idOf, fieldOf } from '../../engine/brush/soft.js';
import { smoothWalls } from './cave.js';
const hyp = Math.hypot, r2 = v => Math.round(v * 100) / 100, cl = (v, a, b) => Math.max(a, Math.min(b, v)), fl = Math.floor, KEY = 'mir.digmode';
export const MODES = [['soft', 'Плавно', 'Стены скруглены, как в пещере'], ['ramp', 'Спуск', 'Пологий вход под землю, по нему можно идти'], ['one', 'Один кубик', 'Ровно тот, что в рамке'], ['many', 'Сразу 3×3', 'Девять и больше кубиков за удар'], ['fix', 'Сгладить', 'Срезает выступы и скругляет углы']];
const IC = { soft: 'M3 8c3 9 15 9 18 0', ramp: 'M3 6h4c4 0 7 12 14 12', one: 'M7 7h10v10H7z', many: 'M4 4h16v16H4zM9.3 4v16M14.7 4v16M4 9.3h16M4 14.7h16', fix: 'M3 16c4-8 7 2 10-3s4-6 8-5' }, svg = k => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IC[k]}"/></svg>`;
const CSS = `.br-dg{display:grid;justify-items:end;gap:4px}.br-dg button{min-height:44px;padding:0 14px 0 11px;border-radius:22px;background:#18201ce6;color:#fff;font-weight:600;font-size:15px;display:flex;align-items:center;gap:8px;white-space:nowrap}.br-dg [aria-pressed=true]{background:#fff;color:#111!important}.br-dg kbd{font:700 12px/20px inherit;min-width:20px;text-align:center;border-radius:6px;background:#8883;padding:0 4px}.br-dg:not(.on) button:not(.cur){display:none}@media(max-height:520px){.br-dg.on{grid-template-columns:auto auto}.br-dg button{min-height:40px}}`;
// Земля это или камень и чем её брать
const DIRTY = { shovel: 1, pick: 0 };
export function digging(W, { pit, near2, smoothable }) {
  const sc = W.sc, C = W.tools, net = W.net, E = sc.E, off = [], S = new Soft(E), lite = W.lite; off.push(S.bind()); off.push(smoothWalls(sc.dv, S, { lite, ground: sc.ground }));
  let mode = 'soft', open = 0, sig = '', said = 0; try { const v = localStorage.getItem(KEY); if (MODES.some(m => m[0] === v)) mode = v; else if (localStorage.getItem('mir.digvox') === '1') mode = 'one'; } catch { /* память закрыта */ }
  const held = () => { const u = W.mode === 'walk' && W.items?.held?.use; return u && /^(dig|drill)$/.test(u.k) && !(u.d > 0) ? u : null; }, toolOf = u => u.tool || (u.k === 'drill' ? 'drill' : u.id === 'kirka' ? 'pick' : 'shovel');
  // ---------- переключатель ----------
  const st = document.createElement('style'); st.textContent = CSS; const el = document.createElement('div'); el.className = 'br-dg'; el.hidden = true; const box = W.el.querySelector('.mr-r'); W.el.append(st); box?.prepend(el); off.push(() => { st.remove(); el.remove(); });
  function paint() { const u = held(), coarse = matchMedia('(pointer:coarse)').matches, s = u ? mode + open + coarse : ''; if (s === sig) return; sig = s; el.hidden = !u; el.style.display = u ? '' : 'none'; if (!u) { open = 0; return; } el.classList.toggle('on', !!open); el.innerHTML = MODES.map(([k, n, d]) => `<button data-dg="${k}" class="${k === mode ? 'cur' : ''}" aria-pressed="${k === mode}" title="${d}">${svg(k)}${n}${k === mode && !coarse ? '<kbd>M</kbd>' : ''}</button>`).join(''); }
  let tm = 0; const set = k => { mode = k; try { localStorage.setItem(KEY, k); } catch { /* память закрыта */ } W.toast(MODES.find(m => m[0] === k)[2]); paint(); }, show = ms => { open = 1; clearTimeout(tm); tm = setTimeout(() => { open = 0; paint(); }, ms); };
  el.addEventListener('pointerdown', e => e.stopPropagation()); el.addEventListener('click', e => { const b = e.target.closest('[data-dg]'); if (!b) return; e.stopPropagation(); if (!open) show(6000); else { set(b.dataset.dg); open = 0; } paint(); });
  const key = W.on('key', e => { if (e.code !== 'KeyM' || e.ctrlKey || e.metaKey || !held()) return; if (!e.repeat) { show(2200); set(MODES[(MODES.findIndex(m => m[0] === mode) + 1) % MODES.length][0]); } return true; }); off.push(key, () => clearTimeout(tm));
  // ---------- рамка: что вынет удар ----------
  const fg = new T.Group(), EG = new T.EdgesGeometry(new T.BoxGeometry(1, 1, 1)), fm = new T.LineBasicMaterial({ color: 0xffd27a, transparent: true, opacity: .95, depthTest: false, fog: false, toneMapped: false }), fr = new T.LineSegments(EG, fm), ring = new T.LineLoop(new T.BufferGeometry().setFromPoints(Array.from({ length: 40 }, (_, i) => new T.Vector3(Math.cos(i / 20 * Math.PI), 0, Math.sin(i / 20 * Math.PI)))), fm); fr.renderOrder = ring.renderOrder = 9; fg.add(fr, ring); sc.scene.add(fg); off.push(() => { fg.removeFromParent(); EG.dispose(); ring.geometry.dispose(); fm.dispose(); });
  const V3 = new T.Vector3(), UP = new T.Vector3(0, 1, 0); let ft = 0;
  const earthly = h => h && (h.k === 'land' || h.under), cells = (h, tool) => C.brush3(h, mode === 'one' ? 1 : tool === 'drill' ? 3 : weak(h, tool) ? 2 : 3).filter(c => E.vox.dug(...c) || E.vox.get(...c) || C.okDig(...c));
  function frame() { const u = held(); fg.visible = false; if (!u || performance.now() < ft) { fg.visible = !!u && fg.userData.on; return; } ft = performance.now() + 70; fg.userData.on = false; const h = W.walk?.aim?.(4.2); if (!earthly(h)) return; fr.visible = mode === 'one' || mode === 'many'; ring.visible = !fr.visible; if (fr.visible) { const L = cells(h, toolOf(u)); if (!L.length) return; const a = [0, 1, 2].map(i => Math.min(...L.map(c => c[i]))), b = [0, 1, 2].map(i => Math.max(...L.map(c => c[i])) + 1); fr.scale.set(b[0] - a[0] + .02, b[1] - a[1] + .02, b[2] - a[2] + .02); fr.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2); } else { const n = h.sn || h.n || [0, 1, 0]; ring.position.set(...h.p.map((v, i) => v + n[i] * .05)); ring.quaternion.setFromUnitVectors(UP, V3.set(...n).normalize()); ring.scale.setScalar(mode === 'fix' ? 2.2 : 1.25); } fg.visible = fg.userData.on = true; }
  // ---------- камень и земля ----------
  const rocky = h => { const p = h.p || h; return sc.land.h(p[0], p[2]) - p[1] > 5; }, weak = (h, tool) => tool === 'shovel' ? rocky(h) : tool === 'pick' ? !rocky(h) : false;
  const hint = (h, tool) => { if (!weak(h, tool) || performance.now() - said < 45000) return; said = performance.now(); W.toast(tool === 'shovel' ? 'Здесь камень: киркой выйдет быстрее' : 'Здесь мягкая земля: лопатой выйдет быстрее'); };
  const kindOf = p => { const d = sc.land.h(p[0], p[2]) - p[1]; return d > 5 ? 'rock' : sc.land.p.surf === 'sand' || sc.land.p.dune ? 'sand' : d < .6 ? 'grass' : 'dirt'; };
  // Ровные кубики: вынуть и убрать мягкость
  function take(L) { let n = 0; net.batch(() => { n = C.air(L, true); note(L.map(c => [...c, null])); }); if (n) W.emit('dug', null); return n; }
  // Мягкая форма: клетки вынимает мир, рядом пишем запас пустоты
  function note(L) { const M = new Map(); let n = 0; for (const [x, y, z, v] of L) { const id = idOf(x, y, z), f = 's' + fieldOf(x, y, z), o = net.objects.get(id), k = v == null ? null : pack(v); if ((o?.[f] ?? null) === k || net.canAt && !net.canAt(x + .5, z + .5, 0) || o && !net.can('edit', id)) continue; (M.get(id) || M.set(id, {}).get(id))[f] = k; n++; } for (const [id, q] of M) if (net.objects.has(id)) net.patch(id, q); else net.put({ id, k: 'vox', p: [0, 0, 0], r: 0, ...q }); return n; }
  function shape(q, blocks = true) { let n = 0; if (!q.soft.length) return 0; net.batch(() => { n = C.air(q.air, blocks); if (q.fill.length) n += C.back2(q.fill); const k = note(q.soft); n ||= k ? 1 : 0; }); if (n) W.emit('dug', null); return n; }
  const cut = (f, blocks) => shape(S.carve(f.box, f.sd), blocks);
  const may = p => { if (!C.ok) return false; if (net.canAt && !net.canAt(p[0], p[2], 0)) { W.toast('Это чужой район. Копать там разрешает его хозяин.'); return false; } return true; };
  function dig(h, q, base) {
    const p = Array.isArray(h) ? h : h?.p, tool = q.tool || 'shovel'; if (!p) return base(h, q); const m = q.mode || (q.vox ? 'many' : held() ? mode : 'soft');
    if (tool === 'boom') { const r = pit(h, q); if (r !== null) return r; if (!may(p)) return false; const n = cut(ball(p, cl(q.R || 2.6, 1.5, 3.5)), false); return n ? { n, k: kindOf(p) } : false; }
    if (!held() && !q.mode && !q.tool) return base(h, q); if (!may(p)) return false; const k = kindOf(p); let n = 0;
    if (m === 'one' || m === 'many') { const g = h.p ? h : { p, n: [0, 1, 0], k: 'land' }; n = take(m === 'one' ? C.brush3(g, 1) : cells(g, tool)); if (m === 'many') hint(h, tool); return n ? { n, k } : false; }
    if (m === 'fix') return smooth(h, p) ? { n: 1, k } : false;
    const d = q.dir || [0, -1, 0], l = hyp(d[0], d[2]), up = d[1] / (l || 1e-6), me = W.me.p, far = hyp(me[0] - p[0], me[2] - p[2]) > 6;
    if (m === 'ramp') { const a = l > .05 ? d : [Math.sin(W.me.look || 0), 0, Math.cos(W.me.look || 0)], fw = far ? p : me, dn = up > .25 ? .5 : -.5; n = cut(way(fw, a, { R: 1.5, sl: dn, len: 3, H: 2.6, back: .2 })); return n ? { n, k } : false; }
    const r = pit(h, q); if (r !== null) { hint(h, tool); return r; } const R = (!held() && q.R ? cl(q.R, 1, 3.5) : tool === 'drill' || tool === 'bore' ? 1.75 : 1.4) * (weak(h, tool) ? .72 : 1); hint(h, tool);
    // Вбок: проход в рост. Чуть вниз или вверх: пол идёт с уклоном. Круто вниз: яма
    if (l > .3 && Math.abs(up) < 1.3 && !far) { const sl = Math.abs(up) < .28 ? 0 : cl(up, -.55, .55), at = Math.max(0, hyp(p[0] - me[0], p[2] - me[2]) - .3), o = [me[0] + d[0] / l * at, me[1] + sl * at, me[2] + d[2] / l * at]; n = cut(way(o, d, { R, sl, len: 1.5, H: 2.4, back: .5 })); } if (!n) n = cut(ball(p.map((v, i) => v + d[i] * .35), R));
    return n ? { n, k } : false;
  }
  // ---------- сглаживание: под землёй по клеткам, на поверхности мазком ----------
  function smooth(h, p) {
    if (h.under || E.near(p[0], p[2])) { const n = shape(S.blur(p, 2.8)); if (n) return n; if (h.under) { W.toast('Здесь уже гладко'); return 0; } }
    const s = new Stroke(sc.land, { t: 'smooth', R: 4, soft: .7, val: 70, seed: 1, can: (x, z) => !net.canAt || net.canAt(x, z, 0) }); s.move(p[0], p[2]); for (let i = 0; i < 5; i++) s.add(.1); const L = s.objects(); if (!L.length) return 0; const o = near2('smooth', p[0], p[2]); net.batch(() => { for (const x of L) if (o && o.pts.length < 30) net.patch(o.id, { pts: [...o.pts, ...x.pts] }); else { C.cell([p[0], 0, p[2]]); net.put({ ...x, hand: 1 }); } }); W.emit('dug', null); return 1;
  }
  // ---------- подсказка у прицела ----------
  const tip = (o, h) => { const u = held(); if (!u || !earthly(h) || h.c && X.ore?.(...h.c, sc.land)) return null; const k = kindOf(h.p), t = toolOf(u), wk = weak(h, t); return { n: { rock: 'Камень', sand: 'Песок', dirt: 'Земля', grass: 'Дёрн' }[k], d: wk ? (t === 'shovel' ? 'Лопата берёт понемногу, кирка сразу много' : 'Кирка берёт понемногу, лопата сразу много') : MODES.find(m => m[0] === mode)[2], acts: [['M', 'Сменить способ']] }; };
  let tipped = null; const tick = () => { paint(); frame(); if (W.tips?.add && tipped !== W.tips) { tipped = W.tips; const f = W.tips.add('land', tip); if (typeof f === 'function') off.push(f); } }; off.push(W.on('tick', tick));
  // Камешки, кусты и деревья над вынутой землёй не висят
  const stays = (o, hand) => { if (!hand && !E.any) return true; const [x, , z] = o.p; if (E.any && E.near(x, z)) for (const [a, b] of [[0, 0], [.35, 0], [-.35, 0], [0, .35], [0, -.35]]) if (E.hole(x + a, z + b)) return false; return !hand || (sc.land.n(x, z)?.[1] ?? 1) > .8; };
  let dv = -1; const again = () => { if (E.vox.dv !== dv) { dv = E.vox.dv; return true; } return false; };
  return { dig, tip, stays, again, soft: S, get mode() { return mode; }, set mode(k) { if (MODES.some(m => m[0] === k)) { mode = k; paint(); } }, off() { for (const f of off.reverse()) f?.(); } };
}
