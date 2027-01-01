// Дороги в открытом мире: фонари, выбор дороги нажатием, W.roads для соседей. Договор: update-2027/dorogi.md
import { attach, KINDS, ringOf } from '../../engine/roads/index.js';
import { near, snap } from './tools.js';
export function world(W) {
  const sc = W.sc, C = W.tools, N = attach(sc.land), off = [], P = sc.props;
  // Фонари дорог рисует слой двора: в записи мира их нет
  const rf = P.refresh; P.refresh = function (o, v) { return rf.call(this, o.concat(N.any ? N.lamps() : []), v); }; sc.rp = 1; off.push(() => { P.refresh = rf; });
  // Нажали на дорогу или площадку: сразу точки и карточка правки
  off.push(W.on('select', id => { const o = id && sc.O.get(id); if (!o || C.t || !(o.k === 'lot' || o.k === 'line' && KINDS[o.t]) || !W.net.can('edit', id) || !W.net.can('build')) return; queueMicrotask(() => { if (C.sel === id && !C.t) C.set({ t: 'redit', id, n: o.n || KINDS[o.t]?.n || 'Площадка' }); }); }));
  off.push(sc.on('gone', id => { if (C.t?.t === 'redit' && C.t.id === id) queueMicrotask(() => C.t?.id === id && C.set(null)); }));
  // Старая ячейка «Дорога» у персонажа тоже липнет к дорогам
  const sp = C.snapPt; C.snapPt = function (p) { const t = this.t; return KINDS[t?.k] ? snap(this, { p: [p[0], 0, p[2] ?? p[1]] }, t).p : sp.call(this, p); }; off.push(() => { delete C.snapPt; });
  const api = W.roads = { net: N, at(x, z) { const f = N.field(x, z, {}); if (!f || Math.min(f.Da, f.W) > 0) return null; const m = f.m; return { id: m?.r?.id || m?.q?.id || null, k: m?.q ? 'lot' : m?.r?.o.t, d: f.Da, surf: N.surf(x, z), walk: f.Da > 0 }; }, near(x, z, R = 20) { const q = near(N, x, z, R); return q && { id: q.r.id, p: q.p, dir: q.dir, d: q.d, s: q.s }; }, stalls(id) { const q = N.lots.find(l => l.id === id); return q ? N.stalls(q).map(({ p, r }) => ({ p, r })) : []; }, ring: id => { const o = sc.O.get(id); return o?.k === 'lot' ? ringOf(o) : null; } };
  return { off() { for (const f of off) f(); if (W.roads === api) delete W.roads; } };
}
