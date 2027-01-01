// Прибор из режима «Приборы» → схема для расчёта
import { partOf } from './types.js';
import { codes } from '../devices/index.js';
export function fromDevice(d, o = {}) {
  const mass = d.parts.reduce((s, p) => s + (partOf(p.t).kg || 0), .15), W = d.parts.filter(p => /^(tt|n20|m37)$/.test(p.t)), ino = o.code ?? inoOf(d), u = d.parts.find(p => partOf(p.t).el.m === 'mcu');
  const parts = d.parts.map(p => { const c = partOf(p.t), q = { id: p.id, t: p.t, n: p.n || c.n, p: { ...(p.p || {}) } }, e = c.el; if (!q.p.load && e.m === 'motor') { const v = e.v || 6; if (c.cat === 'motor' && W.includes(p) && W.length > 1) q.p.load = { k: 'wheel', r: .0325, kg: mass, n: W.length }; else if (/^fan|cooler/.test(p.t)) q.p.load = { k: 'fan', rpm: e.rpm, w: v * (e.irun || e.i || (e.istall || 1) / 5) * .45, d: (c.size?.[0] || 40) / 1000, kg: .008 }; else if (/^pump/.test(p.t)) q.p.load = { k: 'pump', flow: 1.6, head: .6, rpm: e.rpm || 6000 }; else if (d.parts.some(x => /^chain/.test(x.t))) q.p.load = { k: 'saw', cut: 0, wood: 'pine' }; } return q; });
  return { parts, wires: (d.wires || []).map((w, i) => ({ id: w.id || 'w' + (i + 1), a: w.a, b: w.b, mm2: w.mm2, len: w.len ?? w.mm })), code: u && ino ? { [u.id]: ino } : {}, mech: d.mech, env: o.env };
}
export function inoOf(d) { try { return codes(d, false).find(x => x.lang === 'ino')?.s || ''; } catch (e) { console.error(e); return ''; } }
