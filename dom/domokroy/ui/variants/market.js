// Опубликованные работы как уроки. Решение Maksim 01.01.2027: учимся на всех открытых бесплатных работах, об этом сказано в окне публикации.
// Площадка сама подтверждает, что предупреждение показано: DOMP.learnNotice. Без него чужие работы не берём
import { fromWork, weight, pick } from '../../engine/learn/pub.js';
const KEY = 'domokroy.learn.pub', DAY = 864e5, blank = () => ({ v: 1, at: 0, w: {} }), rest = ms => new Promise(f => setTimeout(f, ms));
const M = (() => { try { const q = JSON.parse(localStorage.getItem(KEY)); return q?.v === 1 && q.w ? q : blank(); } catch { return blank(); } })(), keep = () => { try { localStorage.setItem(KEY, JSON.stringify(M)); } catch { /* места нет: возьмём в другой раз */ } };
export const can = () => !!(window.DOMP?.on && window.DOMP.learnNotice && window.DOMP.signals && window.DOMP.workData);
const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return h.toString(36); };
// Раз в сутки список, за один раз не больше 12 новых работ. Снятая с публикации работа больше не учит
export async function pull({ force = false, max = 12 } = {}) {
  if (!can() || !force && Date.now() - M.at < DAY) return 0; const D = window.DOMP, me = D.user?.login, L = (await D.signals()).filter(g => g.kind === 'house' || g.kind === 'interior'), live = new Set(L.map(g => String(g.id))); let n = 0, left = 0, ch = 0; for (const id in M.w) if (!live.has(id)) { delete M.w[id]; ch++; }
  for (const g of L) {
    const sg = JSON.stringify(g.votes || 0), old = M.w[g.id], w = weight(g); if (old) { if (old.w !== w) { old.w = w; ch++; } if (old.v === sg && Date.now() - old.at < 7 * DAY) continue; } if (n >= max) { left = 1; continue; } n++;
    try { const q = await D.workData(g.id); M.w[g.id] = { at: Date.now(), v: sg, w, a: hash(q.author?.login), s: q.price || !q.data || me && q.author?.login === me ? [] : fromWork(pick(q, g)) }; ch++; } catch (e) { if (e?.status === 404 || e?.code === 404) { delete M.w[g.id]; ch++; } } await rest(250);
  }
  if (!left) M.at = Date.now(); keep(); return ch;
}
export const samples = () => can() ? Object.entries(M.w).flatMap(([id, q]) => (q.s || []).map(s => ({ ...s, w: q.w, a: q.a, pid: 'w' + id }))) : [];
export const count = () => Object.values(M.w).filter(q => q.s?.length).length;
