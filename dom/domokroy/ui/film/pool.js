// Одна съёмочная площадка на проект: список роликов, монтажная и карточка делят её, чтобы не плодить 3D-контексты.
import { Engine } from './engine.js';
const L = new Map();
export async function take(kind, P, o = {}) {
  const { films, sales, ...rest } = P || {}, key = kind + JSON.stringify(rest); let q = L.get(key);
  if (!q) { for (const [k, v] of L) if (!v.n) { clearTimeout(v.tm); L.delete(k); v.p.then(e => e.dispose(), () => {}); } q = { n: 0, p: new Engine(o).load(kind, structuredClone(rest), o.x) }; L.set(key, q); q.p.catch(() => L.delete(key)); }
  clearTimeout(q.tm); q.n++; const eng = await q.p.catch(e => { q.n--; throw e; }); let on = 1;
  return { eng, free() { if (!on) return; on = 0; if (!--q.n) q.tm = setTimeout(() => { if (q.n) return; L.delete(key); eng.dispose(); }, 15000); } };
}
