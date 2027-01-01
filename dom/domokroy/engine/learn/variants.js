// Два варианта одного проекта: движок и ИИ. На экране живёт один (сам P), второй лежит в P.variants.alt. Чистый модуль.
// P.variants = { v: 1, cur: 'engine'|'ai', text, why, at, alt: { by, S } }, S = части проекта, которые различаются
export const KEYS = ['mods', 'blds', 'main', 'site', 'city', 'snow', 'wind', 'sg', 'w0', 'yard'], NAME = { engine: 'Движок', ai: 'ИИ' };
export const grab = P => { const S = {}; for (const k of KEYS) if (P[k] !== undefined) S[k] = structuredClone(P[k]); return S; };
export const put = (P, S) => { for (const k of KEYS) if (S[k] === undefined) delete P[k]; else P[k] = structuredClone(S[k]); return P; };
export const has = P => !!(P?.variants?.alt?.S?.mods?.length && NAME[P.variants.cur] && NAME[P.variants.alt.by] && P.variants.cur !== P.variants.alt.by);
// Проект без служебных полей: для публикации и копии. Просьбы человека и уроки наружу не уходят
export const clean = P => { const o = { ...P }; delete o.variants; delete o.learn; return structuredClone(o); };
export const other = P => put(clean(P), P.variants.alt.S);
export function flip(P) { if (!has(P)) return P; const V = P.variants, S = grab(P); put(P, V.alt.S); P.variants = { ...V, cur: V.alt.by, alt: { by: V.cur, S } }; return P; }
// Для маркетплейса: { data, by, alt: { data, by } } из сырых данных проекта
export const split = P => has(P) ? { data: clean(P), by: P.variants.cur, alt: { data: other(P), by: P.variants.alt.by } } : { data: clean(P), by: null, alt: null };
// После просьбы. d: событие dk:said. Ответ: новое P.variants или null, и нужно ли повторить просьбу на втором варианте
export function after(d, now = Date.now()) {
  const V = has(d.before) ? d.before.variants : null, t = { v: 1, text: String(d.text || '').slice(0, 200), why: String(d.ai?.why || '').slice(0, 300), at: now };
  if (d.engine && d.ai && d.used === 'ai') return { V: { ...t, cur: 'ai', alt: { by: 'engine', S: grab(d.engine.P) } }, replay: V?.cur === 'ai' ? V.alt.S : null };
  if (!V) return { V: null, replay: null }; return { V: { ...V, ...t, why: t.why || V.why }, replay: V.alt.S };
}
