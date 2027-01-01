// Режим «Съёмка» открытого дома. Договор: update-2027/podklyuchenie.md, ролики лежат в P.films
import { gallery } from './film/gallery.js';
export const TABS = [['syomka', 'Ролики']];
let g = null, key = '';
export function mount(ctx) { const { P, id } = ctx.house(), k = id + P.name; if (g && key === k && ctx.el.querySelector('.fh')) return g.paint(); g?.dispose(); key = k; ctx.el.style.overflow = 'auto'; g = gallery(ctx.el, { kind: 'house', P, films: () => ctx.house().P.films || [], save: l => ctx.save('films', l.length ? l : null), get downloads() { return ctx.downloads; }, toast: ctx.toast, overlays: ctx.view?.ovf }); }
export function unmount() { g?.dispose(); g = null; }
export function route() {}
// Голосом из общего поля: «ролик 15 секунд, облёт и сборка»
import('./say.js').then(({ registerSay }) => registerSay('syomka', { what: 'ролик', hints: ['Облёт, сборка, размеры, 15 секунд', 'Ролик для ютуба, спокойная музыка'], ready: () => !!g, name: () => 'ролик', fields: () => [], apply() {}, more: async t => { if (!g) return null; g.words(t); return 'Собрал ролик по вашим словам, его можно править'; } })).catch(() => {});
