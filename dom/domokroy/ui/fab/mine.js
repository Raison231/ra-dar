// Мои детали на заказ: хранятся на этом устройстве
const K = 'dk.zakaz'; let L = null;
export const mine = () => { if (!L) try { L = JSON.parse(localStorage.getItem(K)) || []; } catch { L = []; } return Array.isArray(L) ? L : L = []; };
const put = l => { L = l; try { localStorage.setItem(K, JSON.stringify(l)); return true; } catch { return false; } };
const pack = p => p.kind === 'mesh' ? { ...p, pos: p.pos.map(v => Math.round(v * 100) / 100), nor: undefined } : p;
export function keep(part, id) { if (part.kind === 'mesh' && part.pos.length > 9 * 6000) return null; const q = { id: id || 'd' + Date.now().toString(36), part: pack(part), at: Date.now() }, old = mine(); return put(old.some(m => m.id === q.id) ? old.map(m => m.id === q.id ? q : m) : [q, ...old].slice(0, 60)) ? q.id : (L = old, null); }
export const drop = id => put(mine().filter(m => m.id !== id));
