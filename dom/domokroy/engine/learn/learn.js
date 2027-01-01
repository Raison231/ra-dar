// Обучение движка на проектах. Чистый модуль, без страницы. Договор: update-2027/learn.md
// Урок = рецепт здания: помещения, форма, этажность, облик. Рецепт заполняет только то, чего человек не назвал сам.
import { compose, typeInfo, setRecipes, roomsFor } from '../plan-say/compose.js'; import { LEX, learnWords, scan, FILL } from '../plan-say/words.js'; import { read, makeScene } from '../plan-say/read.js'; import { autofix } from '../fix.js'; import { roomsOf } from '../rooms.js'; import { isSite, newProject, CITIES } from '../catalog.js'; import { findB, buildings } from '../buildings.js'; import { measure, hardSum } from './judge.js';
const byId = (t, id) => LEX.find(e => e.t === t && e.id === id); // не общий byId: он запоминает и то, чего ещё нет
export const BAR = 95; // выше этой оценки разница уже дело вкуса
const low = s => String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/[«»"]/g, '').replace(/\s+\d+$/, '').trim();
export const stem = s => low(s).split(/\s+/).map(w => w.length > 6 ? w.slice(0, -2) : w.length > 4 ? w.slice(0, -1) : w).join(' ');
export const teachable = type => { if (type === 'building' || /^u_/.test(type)) return true; const e = byId('build', type), t = typeInfo(type); return !!t && !e?.shape && !e?.out && !t[1].one && !t[1].shape && !['castle', 'hall'].includes(type); };
export const keyOf = (type, name) => { if (/^u_/.test(type)) return type; const e = byId('build', type), own = name && low(name) !== low(e?.n); return own ? `${type}:${stem(name)}` : type === 'building' ? null : type; };
export const titleOf = k => { const [t, n] = k.split(':'), e = byId('build', t); return n ? n[0].toUpperCase() + n.slice(1) : e?.n || t; };
const LOOK = ['wall', 'clad', 'roof', 'form', 'pitch', 'terrace', 'tint', 'roofTint', 'glassFront', 'over', 'H'], pack = (rooms = []) => { const G = new Map(); for (const r of rooms) { if (!r?.u || ['hall', 'stair'].includes(r.u) || !(r.area > 0)) continue; const n = low(r.n).replace(/^./, c => c.toUpperCase()), g = G.get(r.u) || { u: r.u, n: n || undefined, area: 0, count: 0 }; const c = r.count || 1; g.area = (g.area * g.count + r.area * c) / (g.count + c); g.count += c; G.set(r.u, g); } return [...G.values()].map(g => ({ ...g, area: Math.round(g.area * 10) / 10 })); };
// ---- Примеры из проектов
// Из плана действий (op build): by 'ai' | 'hand' | 'lesson'. named: что человек назвал сам (это его разовое желание, а не правило)
export function fromOp(op, { by = 'ai', w = 1, named = {}, name } = {}) {
  if (op?.op !== 'build' || !teachable(op.type)) return null; const k = keyOf(op.type, name || op.name); if (!k) return null; const p = Object.fromEntries(Object.entries(op.p || {}).filter(([x]) => LOOK.includes(x))), rooms = pack(op.rooms); if (!rooms.length && !op.form && !op.floors) return null;
  return { k, by, w, name: name || op.name || undefined, rooms, form: op.form || null, floors: op.floors || null, p, ...(Object.keys(named).length ? { named } : {}) };
}
// Из готового здания проекта: то, что человек оставил
export function fromBuilding(P, b, { by = 'hand', w = 1 } = {}) {
  const ms = b.mods.map(i => P.mods[i]).filter(m => m.fam === 'house' && m.p.rooms?.length), type = P.blds?.[b.id]?.say || (b.kind === 'bath' ? 'bath' : b.kind === 'guest' ? 'guest' : b.kind === 'house' ? 'house' : null); if (!ms.length || !type || !teachable(type)) return null;
  const R = ms.flatMap(m => roomsOf(m.p).filter(r => r.n !== 'Коридор' && !['hall', 'stair'].includes(r.u)).map(r => ({ u: r.u, n: r.n, area: r.w * r.d / 1e6 }))), m = ms[0], k = keyOf(type, b.n); if (!k || !R.length) return null;
  return { k, by, w, name: b.n, rooms: pack(R), form: null, floors: Math.max(...ms.map(q => q.p.floors || 1)), p: Object.fromEntries(LOOK.filter(x => m.p[x] != null && x !== 'H').map(x => [x, m.p[x]])) };
}
export const sigB = (P, b) => JSON.stringify(b.mods.map(i => { const m = P.mods[i], p = m.p; return [m.fam, p.W, p.L, p.floors, p.wall, p.clad, p.roof, p.form, p.pitch, p.terrace, p.tint, p.roofTint, p.rooms?.map(r => [r.u, Math.round(r.w / 100), Math.round(r.d / 100)]), m.openings?.length]; }));
// ---- Свести примеры в рецепт: взвешенное большинство, чтобы один странный проект не увёл движок
export function blend(S) {
  const W = S.reduce((s, x) => s + x.w, 0), vote = (f, need = .5) => { const V = new Map(); let t = 0; for (const x of S) { const q = f(x); if (!q) continue; t += q[1]; const key = JSON.stringify(q[0]); V.set(key, (V.get(key) || 0) + q[1]); } const b = [...V].sort((a, c) => c[1] - a[1])[0]; return b && b[1] / t >= need ? JSON.parse(b[0]) : undefined; };
  const SR = S.filter(x => x.rooms.length).map(x => ({ ...x, w: x.w * (x.named?.rooms ? .25 : 1) })), WR = SR.reduce((s, x) => s + x.w, 0), by = new Map(); for (const x of SR) for (const r of x.rooms) (by.get(r.u) || by.set(r.u, []).get(r.u)).push({ ...r, w: x.w });
  const rooms = WR < 1 ? [] : [...by].map(([u, L]) => { const w = L.reduce((s, r) => s + r.w, 0); if (w / WR < .5) return null; const count = Math.round(L.reduce((s, r) => s + r.count * r.w, 0) / w), A = [...L].sort((a, b) => a.area - b.area); let c = 0, area = A[0].area; for (const r of A) { c += r.w; area = r.area; if (c >= w / 2) break; } return { u, n: L.sort((a, b) => b.w - a.w)[0].n, area: Math.round(area * 2) / 2, count: Math.max(1, Math.min(12, count)) }; }).filter(Boolean);
  const r = { rooms, form: vote(x => [x.form, x.w * (x.named?.form ? .25 : 1)], .5), floors: vote(x => x.floors && [x.floors, x.w * (x.named?.floors ? .25 : 1)], .5), p: {} };
  // Облик это вкус: правилом он становится, когда совпал хотя бы в двух проектах
  for (const k of LOOK) { const n = S.filter(x => x.p?.[k] != null); if (n.reduce((s, x) => s + x.w, 0) < 2 || new Set(n.map(x => x.pid)).size < 2) continue; const v = typeof n[0].p[k] === 'number' && !['tint', 'roofTint', 'glassFront'].includes(k) ? Math.round(n.reduce((s, x) => s + x.p[k] * x.w, 0) / n.reduce((s, x) => s + x.w, 0) / 5) * 5 : vote(x => x.p?.[k] != null && [x.p[k], x.w], .6); if (v !== undefined) r.p[k] = v; }
  if (r.form === null) delete r.form; if (!r.rooms.length) delete r.rooms; for (const k in r) if (r[k] === undefined) delete r[k]; return WR >= 1 || W >= 2 ? r : null;
}
// ---- Применить рецепт к просьбе. Названное человеком важнее
export function apply(op, r) {
  if (!r) return op; const o = { ...op, noLearn: 1 }, sized = op.W || op.L; if (!op.rooms?.length && r.rooms?.length && !sized && !op.people && !op.cars) { o.rooms = r.rooms.map(q => ({ ...q, ...(op.beds && q.u === 'sleep' ? { count: op.beds } : {}) })); if (op.beds && !o.rooms.some(q => q.u === 'sleep')) o.rooms.push({ u: 'sleep', n: 'Спальня', area: 13, count: op.beds }); o.only = 1; }
  if (!op.form && !sized && !(op.rooms?.length)) o.form = r.form; if (!op.floors && !sized && !op.rooms?.length) o.floors = r.floors; o.p = { ...(r.p || {}), ...(op.p || {}) }; return o;
}
// ---- Экзамен: новый рецепт и прежний строят одно и то же в разных условиях
export function places() { const a = newProject('barn'), b = { ...newProject('barn'), site: { loc: 'gudauri', light: 'day' } }, c = CITIES.gud; if (c) Object.assign(b, { city: 'gud', snow: c.snow, wind: c.wind }); return [a, b]; }
const CASES = [[0, {}], [1, {}], [0, { k: 1.4 }], [0, { floors: 2 }]];
const rooms0 = op => roomsFor(op).filter(r => !['hall', 'stair'].includes(r.u));
export async function exam(type, r, env, { name, cases = CASES, op: extra = {} } = {}) {
  const PL = places(), out = []; for (const [i, c] of cases) {
    const op = apply({ op: 'build', type, n: 1, ...(name ? { name } : {}), ...(c.floors ? { floors: c.floors } : {}), ...extra }, r); if (c.k) op.area = Math.round(rooms0(op).reduce((s, q) => s + q.area, 0) * c.k);
    try { const b = await compose({ ...op, noLearn: 1 }, env.OUT), P = PL[i]; if (env.OUT?.tune) { env.OUT.tune(b.mods, { ...P, mods: b.mods }); autofix({ ...P, mods: b.mods }).project.mods.forEach((m, k) => { b.mods[k].p = m.p; }); } const q = measure(P, b.mods), lost = (b.notes || []).filter(n => /не поместилось|не встают/i.test(n)).length; out.push({ hard: hardSum(q.hard) + lost * 2, soft: q.soft, floor: q.floor, load: q.load, mass: q.mass, rooms: q.rooms.length, bad: q.bad.concat(q.warn) }); } catch (e) { out.push({ hard: 99, soft: 0, floor: 0, load: 9, mass: 0, rooms: 0, bad: [String(e.message)] }); }
    await env.rest?.();
  }
  return { L: out, hard: out.reduce((s, q) => s + q.hard, 0), soft: Math.round(out.reduce((s, q) => s + q.soft, 0) / out.length * 10) / 10, floor: Math.round(out[0].floor), rooms: out[0].rooms };
}
// fresh: своей программы у движка не было, он ставил безликую коробку. Сравнивать не с чем, поэтому мерка прямая: без замечаний в обычном месте и планировка от 85
export const fresh = (key, now) => !now && (key.includes(':') || !typeInfo(key));
export function better(now, was, isNew) { if (isNew) { const i = now.L.findIndex((q, i) => q.hard && i !== 1); return i >= 0 ? { ok: false, why: `есть замечание: ${now.L[i].bad[0] || 'не все помещения встают'}` } : now.soft < 85 ? { ok: false, why: `планировка ${now.soft} из 100, нужно от 85` } : { ok: true }; } const worse = now.L.findIndex((q, i) => q.hard > was.L[i].hard); if (worse >= 0) return { ok: false, why: now.L[worse].bad[0] ? `появилось предупреждение: ${now.L[worse].bad[0]}` : 'не все помещения встают' }; const gain = was.hard - now.hard >= 5 ? 3 : 0; if (now.soft + gain + 1e-6 < Math.min(BAR, was.soft)) return { ok: false, why: `планировка слабее: ${now.soft} против ${was.soft}` }; return { ok: true }; }
// Подгонка: движок сам пробует формы, этажи и размеры и берёт лучшее
export async function tuneUp(type, r, env, o = {}) {
  const V = [r], f = r.form || 'box', fl = r.floors || 1, add = q => V.push({ ...r, ...q }), A = (r.rooms || []).reduce((s, q) => s + q.area * (q.count || 1), 0); for (const x of A && A < 90 ? [] : ['box', 'l', 'u', 't']) if (x !== f) add({ form: x }); if (!r.floors && A > 150) add({ floors: 2 }); else if (fl > 1) add({ floors: 1 }); if (r.rooms) { add({ rooms: r.rooms.map(q => ({ ...q, area: Math.round(q.area * 1.15 * 2) / 2 })) }); add({ rooms: r.rooms.map(q => ['wc', 'shower', 'tech', 'store', 'ward'].includes(q.u) ? q : { ...q, area: Math.round(q.area * .9 * 2) / 2 }) }); }
  const B = { ...(typeInfo(type)?.[1]?.p || {}), ...(r.p || {}) }; for (const x of [30, 38, 45]) if ((B.pitch || 25) < x && B.form !== 'flat') V.push({ ...r, p: { ...r.p, pitch: x }, _h: 1 }); for (const f of A && A < 90 ? [] : ['box', 'l', 'u']) V.push({ ...r, form: f, p: { ...r.p, pitch: 38 }, _h: 1 });
  // Сначала быстрый отбор в двух условиях, полный экзамен сдают двое лучших
  const full = q => exam(type, q, env, o), e0 = await full(r); let best = { r, e: e0, tuned: false }; if (!e0.hard && e0.soft >= BAR) return best; const S = [];
  for (const q of V.slice(1)) { if (q._h) { if (!e0.hard) continue; delete q._h; } const e = await exam(type, q, env, { ...o, cases: CASES.slice(0, 2) }); S.push({ q, e }); } S.sort((a, b) => a.e.hard - b.e.hard || b.e.soft - a.e.soft);
  for (const { q } of S.slice(0, 2)) { const e = await full(q); if (e.hard < best.e.hard || e.hard === best.e.hard && e.soft > best.e.soft + 1) best = { r: q, e, tuned: true }; } return best;
}
// Здравый смысл до экзамена: здание остаётся собой. Главное помещение на месте, размер не прыгает
const ROOT = { finn: 'sauna', parrus: 'sauna', steam: 'sauna', sauna: 'sauna', rest: 'live', relax: 'live', bar: 'dine', hallbig: 'live', kids: 'sleep' }, kin = u => ROOT[u] || u;
export function sane(key, r, now) {
  const sum = L => L.reduce((s, q) => s + q.area * (q.count || 1), 0); if (!r.rooms?.length) return { ok: true }; const A = sum(r.rooms); if (A > 1500 || A < 3) return { ok: false, why: `странный размер: ${Math.round(A)} м²` }; if (fresh(key, now)) return { ok: true };
  const old = now?.rooms?.length ? now.rooms : rooms0({ op: 'build', type: key.split(':')[0], n: 1 }); if (!old.length) return { ok: true }; const B = sum(old), G = new Map(); for (const q of old) G.set(kin(q.u), (G.get(kin(q.u)) || 0) + q.area * (q.count || 1)); const main = [...G].sort((a, b) => b[1] - a[1])[0];
  if (!r.rooms.some(q => kin(q.u) === main[0])) return { ok: false, why: 'пропало главное помещение этого здания' }; if (A > B * 3 || A < B / 3) return { ok: false, why: `размер слишком другой: ${Math.round(A)} м² вместо ${Math.round(B)}` }; return { ok: true };
}
// Урок целиком: сравнить с тем, как движок строит сейчас. Вернёт принятый рецепт или причину отказа
export async function lesson(key, r, now, env) {
  const type = key.split(':')[0], o = { name: key.includes(':') ? titleOf(key) : undefined }, ok0 = sane(key, r, now); if (!ok0.ok) return { ok: false, why: ok0.why, r, was: { hard: 0, soft: 0 }, now: { hard: 0, soft: 0 } }; const was = await exam(type, now, env, o), best = await tuneUp(type, r, env, o), v = better(best.e, was, fresh(key, now)); return { ok: v.ok, why: v.why, r: best.r, was, now: best.e, tuned: best.tuned };
}
export const sameR = (a, b) => JSON.stringify([a?.rooms, a?.form, a?.floors, a?.p]) === JSON.stringify([b?.rooms, b?.form, b?.floors, b?.p]);
// ---- Новые слова. Слово принимается, если движок его не знал и контрольные просьбы понимаются как раньше
export const CONTROL = ['построй баню из бревна 6 на 8 с двумя парными', 'сделай дом полукругом', 'поставь 5 домов полукругом вокруг озера', 'добавь гостевой дом с двумя спальнями слева от дома, крыша чёрная', 'посади пальмы и сделай дорожку к беседке', 'баню передвинь к озеру', 'убери беседку вместо неё костёр', 'теннисный корт за домом', 'между домом и баней костёр', 'дому крышу зелёную а бане красную', 'сделай из дома кафе', 'построй кофейню с террасой', 'музей вокруг внутреннего двора', 'детский сад и школа рядом', 'гараж на две машины и мастерская', 'бассейн перед домом и шезлонги', 'замок с башнями на холме', 'офис на три этажа с переговорной', 'теплица и курятник за баней', 'добавь в дом сауну и кинозал'];
let CP = null; const readAll = f => { const P = CP ||= (() => { const q = newProject('barn'); q.mods[0].name = 'Барнхаус'; return q; })(), S = makeScene(P, 0); return CONTROL.map(t => JSON.stringify(read(t, S, { fieldsOf: f || (() => []) }).ops.map(o => ({ ...o, ids: undefined })))).join('\n'); };
export function tryWord(q, fieldsOf) {
  const ws = String(q.words || '').split('|')[0].trim().split(/\s+/); if (!ws[0] || ws.some(w => w.replace('=', '').length < (ws.length > 1 ? 3 : q.sure ? 3 : 4) || FILL.has(w))) return { ok: false, why: 'слово слишком короткое или общее' }; if (LEX.some(e => e.t === q.t && e.id === q.id)) return { ok: true, had: 1 }; const hit = scan(ws); if (hit.length && !(q.sure && hit.every(h => h.e.ps.every(f => f.length > 1 || f[0].replace('=', '') !== ws[0])))) return { ok: false, why: 'это слово уже значит другое' };
  const a = readAll(fieldsOf), n = LEX.length; learnWords([q]); const ok = readAll(fieldsOf) === a; if (!ok) LEX.length = n; return ok ? { ok: true } : { ok: false, why: 'из-за слова иначе понимаются другие просьбы' };
}
// Свободны ли слова сейчас: хотя бы одно выражение движок ещё не понимает именно так
export const scanWord = q => !LEX.some(e => e.id === q.id) && String(q.words).split('|').some(x => { const ws = x.trim().split(/\s+/).map(w => w.replace('=', '')); return !scan(ws).some(h => h.e.t === 'build' && h.n === ws.length && h.e.ps.some(f => f.length === ws.length && f.every((g, i) => g.replace('=', '').length >= ws[i].length))); });
export const dropWord = id => { const i = LEX.findIndex(e => e.id === id && /^u_/.test(id)); if (i >= 0) LEX.splice(i, 1); };
// Движок не узнал здание, а нейросеть узнала: новое слово
export function wordFrom(engOps, aiOps) { const E = (engOps || []).filter(o => o.op === 'build'), A = (aiOps || []).filter(o => o.op === 'build'); if (E.length !== 1 || A.length !== 1 || E[0].type !== 'building' || !E[0].guess || !E[0].name || A[0].type === 'building' || !teachable(A[0].type)) return null; const w = stem(E[0].name), b = byId('build', A[0].type); return { t: 'build', id: 'u_' + w.replace(/\s+/g, '_'), n: A[0].name || E[0].name, words: w, base: A[0].type, ...(b?.kind ? { kind: b.kind } : {}) }; }
// Включить знания в движок. get(key) → рецепт
export function install(get) { setRecipes((type, op) => { const k = keyOf(type, op.name); if (!k || !teachable(type)) return null; const r = get(k); if (!r) return null; const o = apply(op, r); return { rooms: o.rooms !== op.rooms ? o.rooms : null, form: o.form, floors: o.floors, p: r.p || {}, src: k }; }); }
export { byId as wordOf, buildings, findB, isSite, learnWords, hardSum };
