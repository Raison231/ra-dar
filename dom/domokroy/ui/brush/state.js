// Что выбрано в разделах «Земля» и «Засадить». Одно на весь сеанс, размеры запоминаются
import { ITEMS } from '../../engine/yard/catalog.js';
import { MODES, SHAPES } from '../../engine/brush/soil.js';
import { WOODS, STONES, SPOTS, clean } from '../../engine/brush/mixes.js';
const KEY = 'mir.brush', r2 = v => Math.round(v * 100) / 100; let was = {}; try { was = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* память закрыта */ }
export const L = { tab: 'brush', m: 'up', R: 8, soft: 65, val: {}, sh: 'gravel', shape: 'hill', sR: {}, flip: 1, spot: 'lake', pR: {}, ...was.L };
export const P = { tab: 'wood', id: 'mixed', mix: null, R: 14, den: 55, var: 35, pat: '', way: 'brush', sel: {}, ...was.P, sel: {} };
if (!MODES[L.m]) L.m = 'up'; if (!SHAPES[L.shape]) L.shape = 'hill';
let tm = 0; export const keep = () => { clearTimeout(tm); tm = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify({ L, P: { ...P, sel: {} } })); } catch { /* память закрыта */ } }, 500); };
export const val = m => L.val[m] ?? MODES[m].val?.[3];
export const ready = () => [...WOODS, ...STONES].filter(w => Object.keys(clean(w.mix)).length);
export const mixOf = id => [...WOODS, ...STONES].find(w => w.id === id);
export const setMix = id => { const w = mixOf(id); P.id = id; P.mix = clean(w.mix); P.den = w.den; P.pat = w.pat || ''; P.var = Math.round((w.hi - w.lo) * 70); };
if (!P.mix || !Object.keys(P.mix = clean(P.mix)).length) setMix('mixed');
// Разброс размера 0..100 → от и до
export const span = () => ({ lo: r2(1 - P.var / 100 * .55), hi: r2(1 + P.var / 100 * .75) });
export const DIGS = ['hole', 'bore', 'boom'], BRUSH = Object.keys(MODES).filter(m => !DIGS.includes(m));
const name = () => { const k = Object.keys(P.mix); return mixOf(P.id)?.n || (k.length === 1 ? ITEMS[k[0]].n : 'Свой микс'); };
const icon = c => 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="#dfe8cf"/><path d="M0 36Q12 14 24 24T48 20V48H0Z" fill="#7f9d4c"/><circle cx="24" cy="22" r="11" fill="#${c.toString(16).padStart(6, '0')}" stroke="#2b332c" stroke-width="2.5"/></svg>`);
// Инструмент в руки: самодостаточный, чтобы жил в ячейке у персонажа
export function landTool() { if (L.tab === 'shape') { const s = SHAPES[L.shape]; return { t: 'soil', f: 'shape', m: L.shape, R: L.sR[L.shape] || s.R, flip: L.flip, n: s.n, tk: 'soil:' + L.shape, pic: `ui/brush/pics/s-${L.shape}.webp` }; } if (L.tab === 'spot') { const s = SPOTS.find(q => q.id === L.spot); return { t: 'soil', f: 'spot', m: s.id, R: L.pR[s.id] || s.R, n: s.n, tk: 'soil:' + s.id, pic: `ui/brush/pics/p-${s.id}.webp` }; } const M = MODES[L.m]; return { t: 'soil', f: 'brush', m: L.m, R: L.R, soft: L.soft / 100, val: val(L.m), ...(M.mat ? { sh: L.sh } : {}), n: M.n, tk: 'soil:' + L.m, pic: icon(M.col) }; }
export const REAL = ['yard', 'item', 'car', 'home'];
export function plantTool() { const e = { t: 'sad', R: P.R, den: P.den, pat: P.pat, way: P.way, ...span() }; if (REAL.includes(P.tab)) { const K = Object.values(P.sel[P.tab] || {}); return K.length ? { ...e, f: 'real', g: P.tab, kinds: K, n: K.length === 1 ? K[0].n : `Вразнобой: ${K.length} вида`.replace(/(\d+) вида/, (_, n) => `${n} ${n % 10 > 1 && n % 10 < 5 && (n < 11 || n > 14) ? 'вида' : 'видов'}`), tk: 'sad:' + P.tab } : null; } return { ...e, f: 'mix', mix: { ...P.mix }, n: name(), tk: 'sad:mix', pic: `thumbs/yard/${Object.keys(P.mix)[0]}.webp` }; }
