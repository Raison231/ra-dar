// Рюкзак: стопки, ячейки, хранение. Без three.js и страницы. Договор: /mnt/project-files/update-2027/ryukzak.md
import { MAT } from '../world/vox.js';
export const SIZE = 36, STACK = 64, SOIL = 128;
// Что добывают из земли. Свои ископаемые дописывают соседи: MATS.zo = { n, c, ore: 1 }
export const MATS = { ze: { n: 'Земля', c: 0x7a5a3c } };
const KINDS = ['tool', 'block', 'mat', 'thing', 'wear'], int = (v, a, b, d) => Number.isFinite(+v) ? Math.max(a, Math.min(b, Math.round(+v))) : d;
export const block = (m, q = 1) => MAT[m] && { k: 'block', id: 'b:' + m, m, n: MAT[m].n, q, max: STACK };
export const mat = (m, q = 1) => MATS[m] && { k: 'mat', id: 'm:' + m, m, n: MATS[m].n, q, max: STACK };
export const tool = t => { const { pts, r, kids, make, cb, ...q } = t; void [pts, r, cb]; return { k: 'tool', id: 't:' + (t.tk || t.n), n: t.n || 'Стройка', q: 1, max: 1, t: q, ...(kids || make || t.o?.a ? { now: 1, full: t } : {}) }; };
// Что даёт добыча мира: [{ c, k, g }] → записи
export function mined(L) { const M = new Map(); for (const { k, g } of L || []) { const e = k && MATS[k] ? mat(k, 0) : k && MAT[k] ? block(k, 0) : k ? null : g === 'rock' ? block('cb', 0) : mat('ze', 0); if (!e) continue; const w = M.get(e.id) || M.set(e.id, e).get(e.id); w.q++; if (!k) w.soil = 1; } return [...M.values()]; }
export function tidy(e) { if (!e || typeof e !== 'object' || !KINDS.includes(e.k) || typeof e.id !== 'string' || !e.id || e.id.length > 120) return null; if (e.k === 'block' && !MAT[e.m]) return null; if (e.k === 'tool' && !['vox', 'put', 'line', 'dig'].includes(e.t?.t) && !e.t?.t) return null; const max = e.k === 'tool' || e.k === 'wear' ? 1 : int(e.max, 1, STACK, STACK); return { ...e, n: String(e.n || 'Вещь').slice(0, 80), max, q: int(e.q, 1, max, 1) }; }

export class Bag {
  constructor(on = () => {}) { this.list = Array(SIZE).fill(null); this.sel = -1; this.on = on; }
  get(i) { return this.list[i] || null; } find(id) { return this.list.findIndex(e => e?.id === id); }
  count(id) { return this.list.reduce((a, e) => a + (e?.id === id ? e.q : 0), 0); }
  room(e) { const max = e.max || STACK; return this.list.reduce((a, x) => a + (!x ? max : x.id === e.id ? Math.max(0, x.max - x.q) : 0), 0); }
  // Сначала стопки, потом свободные ячейки; free: порядок свободных
  add(e0, q = e0?.q || 1, { slot = -1, by = 'add' } = {}) {
    const e = tidy({ ...e0, q: 1 }); q = Math.round(q); if (!e || !(q > 0)) return Math.max(0, q || 0); let last = -1;
    if (e.k === 'tool') { const i = this.find(e.id); if (i >= 0) { this.list[i] = e; this.on({ slot: i, by }); return 0; } }
    for (let i = 0; i < SIZE && q > 0; i++) { const x = this.list[i]; if (x?.id !== e.id || x.q >= x.max) continue; const n = Math.min(q, x.max - x.q); x.q += n; q -= n; last = i; }
    while (q > 0) { let i = slot >= 0 && !this.list[slot] ? slot : this.list.indexOf(null); if (i < 0) break; const n = Math.min(q, e.max); this.list[i] = { ...e, q: n }; q -= n; last = i; }
    if (last >= 0) this.on({ slot: last, by }); return q;
  }
  take(i, q = 1) { const e = this.list[i]; if (!e) return null; const n = Math.min(Math.round(q), e.q); if (n <= 0) return null; const r = { ...e, q: n }; if (e.q > n) e.q -= n; else this.list[i] = null; this.on({ slot: i, by: 'take' }); return r; }
  set(i, e) { if (!(i >= 0 && i < SIZE)) return false; this.list[i] = e ? tidy(e) : null; this.on({ slot: i, by: 'set' }); return true; }
  // Перенести: одинаковое складывается, разное меняется местами; q: часть стопки в пустую или такую же ячейку
  move(a, b, q) { const x = this.list[a], y = this.list[b]; if (!x || a === b) return false; if (y && y.id === x.id && y.q < y.max) { const n = Math.min(q || x.q, y.max - y.q); y.q += n; x.q -= n; if (!x.q) this.list[a] = null; } else if (q && q < x.q) { if (y) return false; this.list[b] = { ...x, q }; x.q -= q; } else { this.list[a] = y; this.list[b] = x; } this.on({ slot: a, by: 'set' }); this.on({ slot: b, by: 'set' }); return true; }
  // Сложить стопки и поставить по видам; нижнюю панель не трогаем
  sort(hot = 9) { const O = { thing: 0, wear: 1, block: 2, mat: 3, tool: 4 }, L = this.list.slice(hot).filter(Boolean), R = []; for (const e of L) { let q = e.q; for (const x of [...this.list.slice(0, hot), ...R]) if (q && x?.id === e.id && x.q < x.max) { const n = Math.min(q, x.max - x.q); x.q += n; q -= n; } if (q) R.push({ ...e, q }); } R.sort((a, b) => O[a.k] - O[b.k] || a.n.localeCompare(b.n, 'ru') || b.q - a.q); for (let i = hot; i < SIZE; i++) this.list[i] = R[i - hot] || null; this.on({ slot: -1, by: 'set' }); }
  // Для net.keep: без картинок и длинных рецептов
  pack(max = 11000) { const L = this.list.map(e => { if (!e || e.now || (e.k === 'thing' && !e.a && !e.g && !e.key && !e.js)) return 0; const { pic, js, full, ...q } = e; void full; if (pic && !/^data:/.test(pic) && pic.length < 120) q.pic = pic; if (js && !e.a && !e.g && !e.key) q.loc = 1; return q; }); while (L.length && !L.at(-1)) L.pop(); for (let i = L.length - 1; i >= 0 && JSON.stringify(L).length > max; i--) if (L[i]?.k === 'tool') L[i] = 0; return { v: 1, l: L, s: this.sel }; }
  load(d, far = {}) { if (!d || !Array.isArray(d.l)) return false; this.list = Array.from({ length: SIZE }, (_, i) => { let e = tidy(d.l[i]); if (e && far[e.id]) e = { ...far[e.id], ...e }; if (e?.loc) { if (!e.js) return null; delete e.loc; } return e; }); this.sel = int(d.s, -1, 8, -1); this.on({ slot: -1, by: 'load' }); return true; }
}
// Первый вход: инструменты под рукой, потом то, что было выбрано раньше
export const first = (slots, gear = []) => { const L = [...gear, ...(slots || []).filter(Boolean).map(tool)], seen = new Set(); return { v: 1, s: -1, l: L.filter(e => !seen.has(e.id) && seen.add(e.id)) }; };
