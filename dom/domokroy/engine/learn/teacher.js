// Урок от нейросети после проекта: что из него стоит взять движку правилом. Ответ проходит ту же чистку, что и план, и тот же экзамен.
import { LEX } from '../plan-say/words.js'; import { clean } from '../plan-say/ai.js'; import { buildings } from '../buildings.js'; import { fromBuilding, fromOp, keyOf, teachable, titleOf } from './learn.js'; import { measure } from './judge.js';
const EXTRA = /^(hallbig|reception|class|store|shop|bar|relax|studio|plants|pets|stall|garage|game|b(?!ath)[a-z]{2,10})$/;
const show = r => r ? `${(r.rooms || []).map(q => `${q.u} «${q.n || ''}» ${q.area} м²${q.count > 1 ? ' ×' + q.count : ''}`).join(', ') || 'свои помещения'}${r.form ? ', форма ' + r.form : ''}${r.floors ? ', этажей ' + r.floors : ''}` : 'готового правила нет';
export function subjects(P) { const out = []; for (const b of buildings(P)) { const s = fromBuilding(P, b); if (!s || out.some(q => q.s.k === s.k)) continue; out.push({ b, s, type: s.k.split(':')[0] }); } return out.slice(0, 6); }
export function prompt(P, get) {
  const L = subjects(P); if (!L.length) return null; const t = L.map(({ b, s, type }) => { let m = null; try { m = measure(P, b.mods.map(i => P.mods[i])); } catch { /* без оценки */ } return `- type ${type}, «${b.n}», ${m ? Math.round(m.floor) : '?'} м². Помещения: ${show(s)}.${m ? ` Оценка планировки ${m.soft} из 100${m.bad.length || m.warn.length ? ', замечания: ' + m.bad.concat(m.warn).join('; ').slice(0, 300) : ''}.` : ''} Правило движка сейчас: ${show(get(s.k))}.`; }).join('\n');
  return `Ты учишь движок, который сам проектирует здания по типу. Человек закончил проект. Посмотри на его здания и реши, какое ОБЩЕЕ правило движку стоит взять для таких зданий в будущем. Правило: какие помещения, сколько, какой площади, форма плана, этажность. Отбрось разовое: личные пожелания, случайные размеры, имена. Добавь то, без чего такое здание плохо работает, и не раздувай его. Если учиться нечему, верни пустой список.
Здания проекта:
${t}

Помещения (u): ${LEX.filter(e => e.t === 'room').map(e => e.id).join(', ')}, hallbig большой зал, reception приёмная, class класс, store кладовая, shop мастерская, bar, relax, studio, plants, pets, stall, garage, game.
Форма плана: box прямой, l, t, u, h, cross, ring вокруг двора, zig зигзагом, arc.
Верни ТОЛЬКО JSON: {"lessons":[{"type":"тип из списка выше","name":"имя здания","rooms":[{"u":"…","n":"имя","area":м²,"count":1}],"form":"box","floors":1,"why":"чему учимся, до 12 слов"}]}`;
}
export function parse(r, P) {
  const L = subjects(P), by = new Map(L.map(q => [q.type, q])), out = []; for (const q of (Array.isArray(r?.lessons) ? r.lessons : []).slice(0, 6)) { const src = L.find(x => x.type === q?.type && x.b.n === q.name) || by.get(q?.type); if (!src || !teachable(src.type) || !Array.isArray(q.rooms)) continue; const rooms = q.rooms.filter(x => x && typeof x === 'object' && typeof x.u === 'string' && (EXTRA.test(x.u) || LEX.some(e => e.t === 'room' && e.id === x.u))), c = clean({ ops: [{ op: 'build', id: 'n1', type: src.type, rooms, form: q.form, floors: q.floors }] }, { ms: [] }).ops[0]; if (!c) continue; if (c.rooms) c.rooms.forEach((x, i) => { const u = String(rooms[i]?.u || ''); if (x.u === 'room' && EXTRA.test(u)) { x.u = u; x.n = String(rooms[i].n || x.n || '').slice(0, 32); } x.area ||= 12; }); const s = fromOp(c, { by: 'lesson', w: 1.5, name: src.s.k.includes(':') ? src.b.n : undefined }); if (!s) continue; s.k = src.s.k; s.why = String(q.why || '').slice(0, 120); out.push(s); } return out;
}
export { keyOf, titleOf };
