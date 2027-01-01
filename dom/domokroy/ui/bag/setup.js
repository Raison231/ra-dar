// Выброшенные вещи на земле: объект мира k:'loot' { e: запись, q, p }. Рисует и подбирает ui/bag/world.js
export const LOOT = new Map();
const fin = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
export function setup(X) { X.kinds.loot = { tidy: o => fin(o.p) && o.e && typeof o.e.id === 'string' ? { ...o, r: 0 } : null, set(S, o) { let M = LOOT.get(S); if (!M) LOOT.set(S, M = new Map()); M.set(o.id, o); }, cut(S, o) { LOOT.get(S)?.delete(o.id); } }; }
