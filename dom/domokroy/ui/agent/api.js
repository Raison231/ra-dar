// Действия режимов для агента. Договор: /mnt/project-files/update-2027/agent.md
const REG = new Map();
export function registerActions(key, o) { REG.set(key, { n: key, actions: [], ...o }); }
export const mods = () => [...REG.entries()].map(([key, o]) => ({ key, ...o }));
// Все действия списком: id, описание, аргументы. tab: сейчас открытый раздел
export function actions() { return mods().flatMap(m => m.actions.map(a => ({ ...a, id: m.key + '.' + a.id, key: m.key, mod: m.n, kind: a.kind || 'edit' }))); }
export const find = id => actions().find(a => a.id === id);
