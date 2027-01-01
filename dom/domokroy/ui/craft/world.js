// Крафт в мире (мод craft). world(W) → { off() }, даёт W.craft. Договор: update-2027/kraft.md
import { shot } from '../bag/shot.js';
import { thumb } from '../assets/node.js';
import { make as words, gearOf } from '../../engine/items/index.js';
import { useOf } from '../../engine/items/rules.js';
import { entry } from '../../engine/items/stack.js';
import { wonder } from '../../engine/items/wonder.js';
import { MATS, block, mat } from '../../engine/bag/index.js';
import { register, art } from '../../engine/craft/mats.js';
import { crafted } from '../../engine/craft/key.js';
import { check, fits, recipe, find, known, markOf } from '../../engine/craft/recipes.js';
import { play } from '../items/sound.js';
import { pane } from './pane.js';
import { hang } from './light.js';
import { CSS } from './css.js';
export function world(W) {
  register(MATS); const { net } = W, offs = [], P = new Map(), wait = new Map(), panes = new Set(); let dead = false, queue = Promise.resolve();
  if (!document.getElementById('crCss')) { const s = document.createElement('style'); s.id = 'crCss'; s.textContent = CSS; document.head.append(s); }
  const keyed = k => k.startsWith('c.') ? crafted(k).asset : wonder(k).asset, gear = new Map();
  const assetOf = async e => e.js ? JSON.parse(e.js) : e.key ? keyed(e.key) : e.g ? gear.get(e.g) || (await words(gearOf(e.g).n).then(r => { gear.set(e.g, r.asset); return r.asset; })) : e.a ? net.getAsset(e.a) : null;
  // Картинки рисуем по одной, чтобы окно не подвисало
  const picOf = async x => { const k = x.slice(2); if (x[0] === 'g') return new URL(`../items/img/${k}.webp`, import.meta.url).href; if (x[0] === 'b' || x[0] === 'm') { const n = await W.bag.pics.node(x[0] === 'b' ? block(k) : mat(k)); if (!n) return ''; const u = await shot(n.g, { size: 192, key: 'cr:' + x }); n.dispose?.(); return u; } return shot(crafted(x).asset, { size: 192 }); };
  const pic = (k, get, done) => { if (P.has(k)) return P.get(k); if (!wait.has(k)) { wait.set(k, 1); queue = queue.then(async () => { if (dead) return; let u = ''; try { u = await get() || ''; } catch (e) { console.warn('крафт, картинка', k, e.message); } if (P.size > 400) P.clear(); P.set(k, u); wait.delete(k); done(); await new Promise(r => setTimeout(r, 0)); }); } return ''; };
  // Запись того, что выйдет
  async function result(r) { const id = r.out.id, q = r.out.q; if (!r.asset && id[0] === 'm') return mat(id.slice(2), q); if (!r.asset && id[0] === 'b') return block(id.slice(2), q); if (!r.asset && id[0] === 'g') return W.bag.thing(id.slice(2), q); const a = r.asset || crafted(id).asset, key = useOf(a)?.key, e = await entry(a, q, { name: r.n, pic: await thumb(a, 160, 108).catch(() => ''), a: !key && net.can('build') ? await net.asset(a) : null }); return e; }
  let busy = false;
  // Сделать n раз. Возвращает запись или null (почему, говорит сам)
  async function make(r0, n = 1) {
    if (typeof r0 === 'string') r0 = recipe(r0); if (!r0 || busy || !W.bag) return null; busy = true;
    try {
      const B = W.bag, r = r0.mix ? r0 : check(r0, B.list), need = () => r.need.every(q => cells(q).reduce((a, i) => a + (B.get(i).k === 'tool' ? 1e6 : B.get(i).q), 0) >= q.q * n); if (r.out.id === 'g:dinamit' && W.mods?.has('vzryv') === false || (r.asset ? useOf(r.asset) : /^c\./.test(r.out.id) ? crafted(r.out.id).use : null)?.boom && W.mods?.has('vzryv') === false) { W.toast(W.mods.why('vzryv')); return null; } if ((r.out.id === 'g:palochka' || r.id === 'exp') && W.mods?.has('chudo') === false) { W.toast(W.mods.why('chudo')); return null; } if (!need()) { W.toast('Не хватает: ' + r.need.filter(q => q.have < q.q * n).map(q => q.n.toLowerCase()).join(', ')); return null; }
      const e = await result(r); if (dead || !W.bag || !e) return null; if (!need()) return null; const q = r.out.q * n;
      // Место: либо есть сейчас, либо освободится, когда уйдут материалы
      const plan = []; for (const x of r.need) { let m = x.q * n; for (const i of cells(x)) { const c = B.get(i); if (c.k === 'tool') { m = 0; break; } const used = plan.filter(p => p[0] === i).reduce((a, p) => a + p[1], 0), k = Math.min(m, c.q - used); if (k > 0) plan.push([i, k]); m -= k; if (m <= 0) break; } if (m > 0) return null; } const gone = new Set(plan.map(p => p[0]).filter(i => plan.filter(p => p[0] === i).reduce((a, p) => a + p[1], 0) >= B.get(i).q)).size; if (B.room(e) + gone * e.max < q) { W.toast('Рюкзак полон. Освободите ячейку.'); return null; }
      for (const [i, k] of plan) B.take(i, k); B.add(e, q); const fresh = r.x && !known(r, found()); if (fresh) net.keep?.({ craft: { f: { ...found(), [markOf(r)]: 1 } } }); play(fresh ? 'chudo' : 'gotovo'); dispatchEvent(new CustomEvent('dk:item', { detail: { kind: 'craft', name: e.n, use: e.use, id: r.id, n: q, fresh } })); return { ...e, q, fresh };
    } finally { busy = false; }
  }
  const cells = q => W.bag.list.map((e, i) => [e, i]).filter(([e]) => e && (q.e ? e.id === q.e.id : fits(e, q.id))).sort((a, b) => a[0].q - b[0].q).map(x => x[1]);
  const found = () => net.mine?.f?.craft?.f || {}; offs.push(hang(W));
  const K = { found, assetOf, pic, picOf, thumb: a => shot(a, { size: 192 }), make, close: () => W.bag?.close() };
  const mount = el => { const p = pane(el, K, W), off = p.off; p.off = () => { panes.delete(p); off(); }; panes.add(p); return p; };
  const api = W.craft = {
    pane: mount, make, recipe, find, get shown() { return panes.size > 0; }, close() { if (panes.size) W.bag?.close(); },
    open(slot) { const B = W.bag; if (!B) return W.toast('Для крафта нужен рюкзак.'); if (W.mode === 'god') return; if (!panes.size) { if (B.shown) B.close(); B.open('craft'); } if (slot != null) [...panes].at(-1)?.put(slot); },
    // Для помощника и голоса: «сделай железную кирку» → { ok, text }; null: просьба не о крафте
    async say(t) { const r = find(t); if (!r || !W.bag) return null; const c = check(r, W.bag.list); if (!c.ok) return { ok: false, text: `${r.n}: не хватает ${c.need.filter(q => q.have < q.q).map(q => `${q.n.toLowerCase()} × ${q.q - q.have}`).join(', ')}.` }; const e = await make(r); return e ? { ok: true, text: `${e.n}: в рюкзаке.`, name: e.n } : { ok: false, text: 'Не получилось.' }; } };
  offs.push(W.on('key', e => { if (e.code !== 'KeyK' || W.mode !== 'walk' || e.ctrlKey || e.metaKey) return; api.open(); return true; }));
  return { off() { api.close(); dead = true; for (const p of [...panes]) p.off(); for (const f of offs) if (typeof f === 'function') f(); if (W.craft === api) delete W.craft; } };
}
