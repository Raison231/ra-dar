// Факелы и светильники: вешаются на стену и под потолок, освещают пещеру клетками, как светильники залов. hang(W) → off()
import * as T from '../../lib/three.module.min.js';
import { KNOW } from '../../engine/craft/things.js';
import { crafted } from '../../engine/craft/key.js';
import { useOf } from '../../engine/items/rules.js';
const r3 = v => Math.round(v * 1000) / 1000, fl = Math.floor, STAND = new Set(['fakel']);
export function hang(W) {
  const { net, sc } = W, offs = [], burst = [], L = new Map(), U = new Map(); let dead = false, tm = 0;
  // ---------- на стену ----------
  offs.push(net.on('object', ({ id, obj, mine }) => { if (!mine || obj?.k !== 'item' || obj.held) return; const t = performance.now(); while (burst.length && t - burst[0].t > 400) burst.shift(); if (!burst.some(q => q.id === id)) burst.push({ id, t, a: obj.a }); }));
  const place = e => {
    const d = e.detail; if (d?.kind !== 'place' || dead) return; const t = performance.now(), B = burst.filter(q => q.a === d.a && t - q.t < 400), id = B[0]?.id, o = id && net.objects.get(id); burst.length = 0; if (!o || B.length > 1) return; const u = d.use || {}, h = W.aim?.(6), n = h?.n, side = n && Math.abs(n[1]) <= .5, up = n && n[1] < -.5;
    const wall = u.wall || STAND.has(u.id) && !u.hang && u.fire && u.grip?.[1] < 0, k = o.s || 1, [, H, D] = (o.size || [.1, .5, .1]).map(v => v * k); if (wall && side || u.hang && up) {
      const l = Math.hypot(n[0], n[2]) || 1, N = [n[0] / l, 0, n[2] / l], r = up ? o.r || 0 : Math.atan2(N[0], N[2]); let p, q = null; if (up) p = [h.p[0], h.p[1] - H, h.p[2]]; else if (u.fire) { q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), r).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), .42)).toArray().map(r3); p = [h.p[0] + N[0] * .05, h.p[1] - H * .4, h.p[2] + N[2] * .05]; } else p = [h.p[0] + N[0] * (D / 2 + .004), h.p[1] - H / 2, h.p[2] + N[2] * (D / 2 + .004)];
      return net.patch(id, { p: p.map(r3), r: r3(r), q, pin: 1, fix: 1 }); }
    if (o.fix) net.patch(id, { fix: null, pin: null, q: null }); };
  addEventListener('dk:item', place); offs.push(() => removeEventListener('dk:item', place));
  // ---------- свет в пещере ----------
  const use = async a => { if (!a) return null; if (!U.has(a)) U.set(a, (async () => a.startsWith('g:') ? KNOW.get(a.slice(2))?.use : a.startsWith('c.') ? crafted(a).use : /^[wl][.:]/.test(a) ? null : useOf(await net.getAsset(a)))().catch(() => null)); return U.get(a); };
  const put = () => { clearTimeout(tm); tm = setTimeout(() => { if (!dead) sc.E.over('craft:light', L.size ? { lamp: [...L.values()].slice(-400) } : null); }, 120); };
  async function scan(id) {
    const o = net.objects.get(id), on = o?.k === 'item' && o.on && !o.held && o.p && o.p[1] < sc.land.h(o.p[0], o.p[2]) - .5; let c = null; if (on) { const u = await use(o.a); if (dead || net.objects.get(id) !== o) return; if (u && (u.k === 'light' || u.glowAll)) { const H = (o.size?.[1] || .5) * (o.s || 1), y = o.p[1] + Math.min(H * .8, 1.4), q = o.r || 0; for (const d of [0, .4, .8]) { const v = [o.p[0] + Math.sin(q) * d, y, o.p[2] + Math.cos(q) * d].map(fl); if (sc.vox.dug(...v)) { c = [...v, u.small ? 9 : u.k !== 'light' ? 8 : 13]; break; } } } }
    const was = L.get(id); if (String(was || '') === String(c || '')) return; if (c) L.set(id, c); else L.delete(id); put(); }
  for (const [id, o] of net.objects) if (o.k === 'item' && o.on) scan(id); offs.push(net.on('object', ({ id, obj }) => { if (obj?.k === 'item' || L.has(id)) scan(id); }), net.on('remove', ({ id }) => scan(id)));
  return () => { dead = true; clearTimeout(tm); for (const f of offs) if (typeof f === 'function') f(); sc.E.over('craft:light', null); };
}
