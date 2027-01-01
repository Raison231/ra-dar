// Поиск под землёй и журнал находок: что искать, стрелка до ближайшей жилы или пещеры. Договор: update-2027/podzemnyy-mir.md
import * as T from '../../lib/three.module.min.js';
import { X } from '../../engine/world/ext.js';
import { HALLS, ORES, fl, hyp, regOf } from '../../engine/deep/index.js';
import { live } from '../props/models.js';
import { regionOf } from './setup.js';
const REACH = 24, LIST = Object.keys(ORES).filter(k => ORES[k].d), hex = c => '#' + c.toString(16).padStart(6, '0');
export function finder(W, { root, mine, save, recOf, on, mat, off }) {
  const { sc } = W, land = sc.land, E = sc.E, me = () => W.me.ground || W.me.p; let want = null, at = null, busy = 0, none = 0, win = null, dead = false, cnt = null, ct = 0;
  const pill = document.createElement('button'); pill.className = 'dp-ev'; pill.hidden = true; W.slot('goal')?.append(pill); pill.onclick = () => open();
  const mk = new T.Mesh(new T.OctahedronGeometry(.3), new T.MeshBasicMaterial({ transparent: true, opacity: .9, depthTest: false, depthWrite: false, fog: false })); mk.renderOrder = 50; mk.visible = false; root.add(mk);
  const counts = () => cnt ||= { ...mine().n }, halls = () => mine().f || {};
  const nameOf = k => k === 'cave' ? 'Пещера' : ORES[k].n, colOf = k => k === 'cave' ? '#9fe8c4' : hex(ORES[k].spot);
  const good = c => want === 'cave' ? !E.dug(c[0] + .5, c[1] + .5, c[2] + .5) : sc.vox.get(...c)?.slice(0, 2) === want || !E.dug(c[0] + .5, c[1] + .5, c[2] + .5) && X.ore(...c, land) === want;
  function cave(p) { const [i, j] = regOf(p[0], p[2]); let b = null, bd = 1e9; for (let a = -1; a <= 1; a++) for (let e = -1; e <= 1; e++) { const s = regionOf(land, i + a, j + e); if (s.none || recOf(s.id)) continue; for (const c of s.air) { const d = hyp(c[0] - p[0], c[1] - p[1], c[2] - p[2]); if (d < bd) { bd = d; b = c.slice(0, 3); } } } return b; }
  // Ближайшая клетка нужной руды: слоями от игрока, по 5 мс за раз
  async function vein(p, k) { const c = p.map(fl); let b = null, bd = 1e9, t = performance.now(); for (let r = 1; r <= REACH; r++) { for (let x = -r; x <= r; x++) for (let y = -r; y <= r; y++) { const edge = Math.abs(x) === r || Math.abs(y) === r; for (let z = -r; z <= r; z += edge ? 1 : 2 * r) { const q = [c[0] + x, c[1] + y, c[2] + z], d = hyp(x, y, z); if (d < bd && good(q)) { b = q; bd = d; } } if (performance.now() - t > 5) { await new Promise(f => setTimeout(f, 8)); if (dead || want !== k) return null; t = performance.now(); } } if (bd <= r) break; } return b; }
  async function seek() { if (!want || busy) return; busy = 1; const k = want, p = [...me()]; try { const b = k === 'cave' ? cave(p) : await vein(p, k); if (want === k) { at = b; none = b ? 0 : performance.now(); } } finally { busy = 0; show(); } }
  function show() {
    const ok = want && on() && W.mode === 'walk'; pill.hidden = !ok; mk.visible = !!(ok && at); if (!ok) return; let h; const o = ORES[want];
    if (at) { const c = me(), x = at[0] + .5 - c[0], y = Math.round(at[1] - c[1]), z = at[2] + .5 - c[2], a = Math.atan2(x, z) - W.me.look; mk.position.set(at[0] + .5, at[1] + .5, at[2] + .5); mk.material.color.set(colOf(want)); h = `<i style="background:${colOf(want)}"></i><b>${nameOf(want)}</b><small><svg viewBox="0 0 12 12" style="transform:rotate(${Math.round(-a * 57.3)}deg)"><path d="M6 1l4 9-4-2-4 2z" fill="currentColor"/></svg>${Math.round(hyp(x, z))} м${Math.abs(y) > 1 ? ` · ${y < 0 ? 'ниже' : 'выше'} на ${Math.abs(y)} м` : ''}</small>`; }
    else { const dep = Math.round(land.h(me()[0], me()[2]) - me()[1]); h = `<i style="background:${colOf(want)}"></i><b>${nameOf(want)}</b><small>${busy && !none ? 'ищем' : want === 'cave' ? 'рядом нет' : dep < o.d[0] - 4 ? `глубже ${o.d[0]} м` : 'рядом нет, идите дальше'}</small>`; }
    if (pill.h !== h) { pill.h = h; pill.innerHTML = h; }
  }
  function pick(k) { want = want === k ? null : k; at = null; none = 0; show(); seek(); }
  // ---------- окно ----------
  const PIC = new Map(); async function pic(k) { if (PIC.has(k)) return PIC.get(k); const { shot, lump } = await import('../bag/shot.js'); let u = ''; if (k === 'cave') u = await shot(live('treasure', mat).g, { size: 192 }); else u = await shot(lump({ c: ORES[k].spot }), { size: 192 }); PIC.set(k, u); return u; }
  const body = () => { const n = counts(), f = halls(), H = Object.keys(HALLS), got = H.filter(k => f[k]).length, tile = (k, s) => `<button type="button" class="wn-t" data-k="${k}" aria-pressed="${want === k}">${PIC.get(k) ? `<img src="${PIC.get(k)}" alt="">` : '<i></i>'}<b>${nameOf(k)}</b><span>${s}</span></button>`;
    return `<p>Выберите, что искать. Стрелка покажет ближайшее место, даже за стеной.</p><div class="wn-h3">Что искать</div><div class="wn-g">${tile('cave', 'ещё не вскрытая')}${LIST.map(k => tile(k, `глубина ${ORES[k].d[0]}–${ORES[k].d[1]} м${n[k] ? `<br>добыто ${n[k]}` : ''}`)).join('')}</div><div class="wn-h3">Подземные миры: ${got} из ${H.length}</div><div class="dp-hl">${H.map(k => `<div class="wn-c"${f[k] ? '' : ' data-no'}><b>${f[k] ? HALLS[k].n : 'Ещё не найден'}</b>${f[k] ? `<span>${HALLS[k].d}</span>` : ''}</div>`).join('')}</div>`; };
  function mount(el, done) { const paint = () => { const y = el.scrollTop; el.innerHTML = body(); el.scrollTop = y; }; paint(); el.onclick = e => { const k = e.target.closest('[data-k]')?.dataset.k; if (!k) return; pick(k); if (want) done?.(); else paint(); }; let live1 = true; (async () => { for (const k of ['cave', ...LIST]) { if (!live1) return; if (PIC.has(k)) continue; try { await pic(k); } catch (e) { console.warn('Недра, картинка', k, e.message); PIC.set(k, ''); } const t = el.querySelector(`[data-k="${k}"]>i`); if (t && PIC.get(k)) t.outerHTML = `<img src="${PIC.get(k)}" alt="">`; } })(); return { paint, off() { live1 = false; el.onclick = null; } }; }
  async function open() { if (win) return; const m = await import('../bag/win.js'); if (win || dead) return; let b = null; win = m.win({ id: 'nedra', title: 'Недра', size: 'm', onClose: () => { b?.off(); win = null; } }); b = mount(win.body, () => win?.close()); }
  const tab = W.bag?.tab?.({ id: 'nedra', n: 'Недра', mount: el => mount(el) }); if (typeof tab === 'function') off.push(tab);
  let bt = null, bk = 0; function butt() { const u = W.mode === 'walk' && on() && W.items?.held?.use, k = u && /^(dig|drill)$/.test(u.k) ? 1 : 0; if (k === bk) return; bk = k; bt?.(); bt = k ? W.button({ id: '_sense', n: matchMedia('(pointer: coarse)').matches ? 'Что искать' : 'Что искать · J', key: 'J', run: open }) : null; }
  const key = e => { if (e.code !== 'KeyJ' || e.repeat || !bk || e.ctrlKey || e.metaKey || /INPUT|TEXTAREA|SELECT/.test(e.target?.tagName) || e.target?.isContentEditable) return; if (win) return win.close(); document.exitPointerLock?.(); open(); }; addEventListener('keydown', key); off.push(() => removeEventListener('keydown', key));
  let t = 0, sp = 0; off.push(() => { dead = true; want = null; bt?.(); pill.remove(); mk.removeFromParent(); mk.geometry.dispose(); mk.material.dispose(); win?.close(); clearTimeout(ct); if (ct) save({ n: cnt }); },
    W.on('tick', dt => { if (mk.visible) { mk.rotation.y = (sp += dt) * 1.6; mk.scale.setScalar(1 + .15 * Math.sin(sp * 4)); } if ((t += dt) < .3) return; t = 0; butt(); if (!want) return; if (at && !good(at)) at = null; if (!at && !busy && (!none || performance.now() - none > 2500)) seek(); show(); }),
    W.on('mined', L => { let n = 0; for (const { k } of L) if (ORES[k]) { counts()[k] = (cnt[k] || 0) + 1; n = 1; } if (n) { clearTimeout(ct); ct = setTimeout(() => { ct = 0; save({ n: cnt }); }, 2500); } }));
  return { open, pick, mount, seen(h) { if (h && !halls()[h]) save({ f: { ...halls(), [h]: 1 } }); }, get at() { return at; }, get want() { return want; } };
}
// Светящиеся блоки, которые поставил игрок в темноте: мох, аметист, алмаз, изумруд
const GLOW = { gm: 12, am: 10, di: 8, em: 7 };
export function glow({ net, sc }, off) {
  const M = new Map(), N = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], V = sc.vox;
  function scan(id) { const o = net.objects.get(id), L = []; if (o) { const [i, j, k] = id.slice(2).split(',').map(v => v * 8); for (const f in o) { const p = typeof o[f] === 'string' && o[f][4] === 'u' && GLOW[o[f].slice(0, 2)]; if (!p || !/^\d+$/.test(f)) continue; const x = i + (f & 7), y = j + (f >> 6), z = k + (f >> 3 & 7); for (const d of N) { const q = [x + d[0], y + d[1], z + d[2]]; if (V.dug(...q)) L.push([...q, p]); } } } const was = M.get(id); if (!L.length && !was) return 0; if (L.length) M.set(id, L.slice(0, 120)); else M.delete(id); return 1; }
  const put = () => sc.E.over('deep:glow', M.size ? { lamp: [...M.values()].flat().slice(0, 900) } : null); let n = 0; for (const id of net.objects.keys()) if (id.startsWith('v:')) n += scan(id); if (n) put();
  off.push(net.on('object', e => { if (e.id?.startsWith('v:') && scan(e.id)) put(); }), net.on('remove', e => { if (e.id?.startsWith('v:') && scan(e.id)) put(); }), () => sc.E.over('deep:glow', null)); return M;
}
