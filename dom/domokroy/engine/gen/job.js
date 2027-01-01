// Одна задача генератора: данные мира → место, темы, варианты. Одинаково работает в фоне (worker) и на странице.
import '../brush/reg.js'; // холмы, лес и ямы, сделанные кистью
import { Land } from '../world/land.js';
import { ROADS } from '../world/objects.js';
import { X } from '../world/ext.js';
import './reg.js';
import { look, plan, suggest } from './index.js';
// m: { place, seed, objects, at:{x,z,R}, deny:['i,j'…], roads, lot, want:{theme, style, seed, player, room} | null }
let memo = null;
export function job(m) {
  if (m.roads) for (const k in m.roads) ROADS[k] ||= m.roads[k]; if (m.lot) X.kinds.lot ||= {}; if (m.objects) memo = { land: new Land({ place: m.place, seed: m.seed }), objects: m.objects, deny: new Set(m.deny || []), S: null, k: '' };
  const k = [m.at.x, m.at.z, m.at.R].join(), D = memo.deny; if (memo.k !== k || !memo.S) { memo.k = k; memo.S = look(memo.land, memo.objects, { ...m.at, can: D.size ? (x, z, q) => { for (const [a, b] of [[0, 0], [q, 0], [-q, 0], [0, q], [0, -q]]) if (D.has(Math.floor((x + a) / 64) + ',' + Math.floor((z + b) / 64))) return false; return true; } : null }); }
  const S = memo.S, site = { kind: S.kind, shore: S.shoreLen, water: S.water, ...suggest(S) }; if (!m.want) return { site }; const w = { ...m.want, theme: m.want.theme || site.list[0] }; return { site, plan: plan(S, w) };
}
if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) { self.onmessage = e => { const { n, m } = e.data; try { self.postMessage({ n, r: job(m) }); } catch (x) { self.postMessage({ n, e: x.message, s: x.stack }); } }; self.postMessage({ ok: 1 }); }
