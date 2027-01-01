// Уроки из опубликованных работ. Чистый модуль. Чужое приходит снаружи, поэтому берём только тип здания, известные помещения, площади и отделку; имён, названий и текстов автора здесь нет
import { buildings } from '../buildings.js'; import { LEX } from '../plan-say/words.js'; import { fromBuilding, wordOf } from './learn.js';
const EXTRA = { hallbig: 'Большой зал', reception: 'Приёмная', class: 'Класс', store: 'Кладовая', shop: 'Мастерская', bar: 'Бар', relax: 'Комната отдыха', studio: 'Студия', garage: 'Гараж', game: 'Игровая' };
const room = u => Object.hasOwn(EXTRA, u) ? EXTRA[u] : LEX.find(e => e.t === 'room' && e.id === u)?.n, okP = v => typeof v === 'number' ? Number.isFinite(v) && Math.abs(v) < 1e5 : typeof v === 'boolean' || typeof v === 'string' && /^#?[a-z0-9_-]{1,24}$/i.test(v);
// Сколько весит работа: оценки, лайки и копии поднимают, низкая оценка убирает совсем
export const weight = g => { if (g?.rates >= 2 && g.rating < 3) return 0; return Math.min(2, 1 + Math.min(.5, ((g?.likes || 0) + (g?.copies || 0) * 2) / 20) + (g?.rates >= 2 && g.rating >= 4 ? .5 : 0)); };
// Какой из двух вариантов работы учит: тот, который чаще выбирают люди
export const pick = (w, g) => { const v = g?.votes || {}; return w.alt?.data && w.alt.by && (v[w.alt.by] || 0) > (v[w.by] || 0) ? w.alt.data : w.data; };
export function fromWork(P) {
  if (!P || !Array.isArray(P.mods) || !P.mods.length || P.mods.length > 120) return []; const out = []; let B = []; try { B = buildings(P); } catch { return []; }
  for (const b of B.slice(0, 30)) {
    let s = null; try { s = fromBuilding(P, { ...b, n: undefined }, { by: 'pub', w: 1 }); } catch { /* чужой или старый формат */ } if (!s || s.k.includes(':') || /^u_/.test(s.k) || !wordOf('build', s.k) || out.some(q => q.k === s.k)) continue;
    const rooms = s.rooms.filter(r => room(r.u) && r.area > 0 && r.area < 1500 && r.count <= 40).map(r => ({ u: r.u, n: room(r.u), area: r.area, count: r.count })); if (!rooms.length || rooms.length < s.rooms.length * .6) continue;
    out.push({ k: s.k, by: 'pub', rooms, form: null, floors: s.floors >= 1 && s.floors <= 3 ? s.floors : null, p: Object.fromEntries(Object.entries(s.p).filter(([, v]) => okP(v))) });
  } return out;
}
// Взвесить вместе со своими примерами. Один автор считается один раз; без своих проектов правило требует двух разных авторов; со своими все чужие вместе весят вдвое меньше
export function mix(own, pub) {
  const A = new Map(); for (const s of pub) { if (s.w > 0 && !(A.get(s.a)?.w >= s.w)) A.set(s.a, s); } const L = [...A.values()], W = own.reduce((q, s) => q + s.w, 0); if (!own.length) return L.length > 1 ? L : []; const T = L.reduce((q, s) => q + s.w, 0), f = T > W / 2 ? W / 2 / T : 1; return [...own, ...L.map(s => ({ ...s, w: s.w * f }))];
}
