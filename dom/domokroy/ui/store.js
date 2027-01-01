// Хранение: личная база артефакта, если она доступна, иначе память браузера. В одном списке дома (kind 'house') и предметы (kind 'items') и техника (kind 'cars').
const KEY = 'domokroy.v1';
export const store = { list: [], mode: 'local', db: null, uid: null, onChange: null, subs: new Set() };
export const kindOf = d => ['items', 'cars', 'device'].includes(d?.kind) ? d.kind : 'house';
export const listOf = kind => store.list.filter(p => kindOf(p.data) === kind).sort((a, b) => (b.at || 0) - (a.at || 0));
const tell = () => store.subs.forEach(f => { try { f(); } catch (e) { console.error(e); } });
const local = { read() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }, write(l) { try { localStorage.setItem(KEY, JSON.stringify(l)); return true; } catch { return false; } } };
export function initLocal() { store.list = local.read().filter(p => p && p.id && p.data); return store.list; }
let ready = null; export const initCloud = () => ready ||= cloud();
async function cloud() {
  try { const [db, user] = await Promise.all([window.claude?.use('db'), window.claude?.use('user')]); const id = await user?.id(); if (!db || !id) return false;
    const col = db.collection('data/users/' + id), s = await col.get(); const got = s.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => d.json).flatMap(d => { try { return [{ id: d.id, name: d.name, at: d.at, data: JSON.parse(d.json) }]; } catch { return []; } });
    store.db = col; store.mode = 'cloud'; const m = new Map(store.list.map(p => [p.id, p])), up = []; for (const p of got) if (!m.has(p.id) || (m.get(p.id).at || 0) < (p.at || 0)) m.set(p.id, p); const at = new Map(got.map(p => [p.id, p.at || 0])); for (const p of m.values()) if (!at.has(p.id) || at.get(p.id) < p.at) up.push(p); store.list = [...m.values()]; local.write(store.list); store.onChange?.(); tell(); for (const p of up) queue.set(p.id, p); pump(); return true;
  } catch { return false; }
}
// Очередь по проектам: быстрые правки одного проекта сливаются, разные проекты не вытесняют друг друга
const queue = new Map(); let busy = false;
async function pump() { if (busy || !store.db) return true; busy = true; let ok = true; try { while (queue.size) { const [id, rec] = queue.entries().next().value; queue.delete(id); try { await store.db.doc(id).set({ name: String(rec.name || '').slice(0, 120), at: rec.at, json: JSON.stringify(rec.data) }); } catch { ok = false; } } } finally { busy = false; } return ok; }
export async function save(id, data) {
  const rec = { id, name: data.name, at: Date.now(), data: structuredClone(data) }, i = store.list.findIndex(p => p.id === id); i < 0 ? store.list.push(rec) : store.list[i] = rec; const ok = local.write(store.list); tell(); queue.set(id, rec); return store.db ? pump() : ok;
}
export async function remove(id) { store.list = store.list.filter(p => p.id !== id); queue.delete(id); local.write(store.list); tell(); try { await store.db?.doc(id).delete(); } catch { /* останется в облаке до следующей попытки */ } }
// Для раздела «Предметы»: тот же список, но только свои проекты
export const projectsApi = kind => ({ list: () => listOf(kind).map(p => ({ id: p.id, name: p.name, at: p.at, data: p.data })), get: id => structuredClone(store.list.find(p => p.id === id)?.data ?? null), save: (id, data) => save(id, { ...data, kind }), remove, newId: () => 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), onChange(f) { store.subs.add(f); return () => store.subs.delete(f); }, mode: () => store.mode, ready: initCloud });
