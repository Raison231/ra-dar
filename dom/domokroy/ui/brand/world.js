// Вывески в «Мире»: world(W) → { off() }. У здания поля br (номер вывески), bra (1 крыша, 2 столб), brs (размер 0..2)
import { pick, isMine } from '../../engine/brand/place.js';
import { board, setNight } from './board.js';
import { get, want, sub, ready } from './store.js';
export function world(W) {
  const { sc, net } = W, L = new Map(), offs = []; let fr = 0; // id → { v, key, g }
  const cut = id => { L.get(id)?.g.userData.off(); L.delete(id); };
  function set(id) {
    const o = net.objects.get(id), v = sc.V.get(id); if (v?.b && o?.k === 'house' && o.br == null && o.by === net.me.uid) { const r = Object.values(v.b.house?.brands || {}).find(x => isMine(x?.br, window.DOMP?.user)); if (r) return void net.patch(id, { br: r.br, bra: r.bra || null, brs: r.brs || null }); } // вывеска приехала вместе с проектом
    const q = o?.k === 'house' && pick(o); if (!q || !v?.b) return cut(id); want(q.id); const b = get(q.id); if (!b) return cut(id);
    const key = [q.id, b.v, !!b.im, q.more, q.s, o.size].join(), was = L.get(id); if (was && was.v === v && was.key === key) return; cut(id);
    const t0 = performance.now(), g = board(b, { parts: v.b.B.parts, c: v.b.c, arrs: v.b.near.map(x => x[1].attributes.position.array), size: o.size || [8, 4, 8], more: q.more, s: q.s }); W.perf?.mark?.('вывески', performance.now() - t0); v.g.add(g); L.set(id, { v, key, g });
  }
  const all = () => { for (const id of [...L.keys()]) if (!net.objects.has(id)) cut(id); for (const [id, o] of net.objects) if (o.k === 'house' && o.br) set(id); };
  offs.push(sc.on('built', set), sc.on('light', () => setNight(sc.sky.night || 0)), net.on('object', e => { if (e.obj?.br || e.old?.br || L.has(e.id)) set(e.id); }), net.on('remove', e => cut(e.id)), net.on('reset', all), sub(id => { for (const [k, o] of net.objects) if (o.br === id) set(k); }));
  offs.push(W.on('tick', () => { if (++fr % 24) return; for (const [id, e] of L) { if (sc.V.get(id) !== e.v) { set(id); continue; } const p = e.v.g.position; e.g.visible = !e.v.clip && Math.hypot(p.x - sc.focus.x, p.z - sc.focus.z) < 260; } }));
  setNight(sc.sky.night || 0); all();
  const has = () => W.mods?.has('vyv') !== false; let w = null;
  W.brand = { // кнопка на карточке здания
    can: o => o?.k === 'house' && (net.can('edit', o.id) && has() || !!(o.br && get(o.br))),
    async open(id) { const { openWorldBrand } = await import('./panel.js'); w?.close(); w = openWorldBrand(W, id, has()); }, ready };
  return { off() { w?.close(); for (const f of offs) f?.(); for (const id of [...L.keys()]) cut(id); delete W.brand; } };
}
