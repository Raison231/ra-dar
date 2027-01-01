// Память сюжета и знакомств с домами. Ключ браузера dk:story
const KEY = 'dk:story', blank = () => ({ v: 1, h: {}, tale: null, done: 0 });
export function load() { try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.v === 1 && s.h && typeof s.h === 'object') return { ...blank(), ...s }; } catch { /* закрытое хранилище */ } return blank(); }
export function save(f) { const s = load(); f(s); try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* живём до перезагрузки */ } return s; }
export const met = (id, r) => save(s => { const q = s.h[id]; s.h[id] = { s: Math.max(q?.s || 0, r.s), t: q ? Math.min(q.t, r.t) : r.t, at: Date.now() }; });
export const fun = (k, v) => dispatchEvent(new CustomEvent('fun', { detail: v == null ? { k } : { k, v } }));
export const who = { get id() { try { const w = localStorage.getItem('dk:walk:who'); return w && w !== 'kot' ? w : 'nika'; } catch { return 'nika'; } }, set id(v) { try { localStorage.setItem('dk:walk:who', v); } catch { /* закрыто */ } } };
// Открыть проект так же, как из окна «Мои проекты»
export function openProject(id) { const b = document.createElement('button'); b.dataset.openp = id; b.hidden = true; document.body.append(b); b.click(); b.remove(); }
