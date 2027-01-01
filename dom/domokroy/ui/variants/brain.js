// Обучение на своих проектах: собрать примеры, свести в правило, проверить экзаменом, включить. Договор: update-2027/learn.md
import * as L from '../../engine/learn/learn.js'; import * as T from '../../engine/learn/teacher.js'; import { BASE, WORDS } from '../../engine/learn/base.js'; import { K, keep } from './store.js'; import * as M from './market.js'; import { mix } from '../../engine/learn/pub.js'; import { store, kindOf, save } from '../store.js'; import { houseFields } from '../say/house.js'; import { pickOut, typeInfo } from '../../engine/plan-say/compose.js';
let OUT = null, tell = () => {}, busy = false, again = false; const A = () => window.__app;
// Готовый шаблон каталога сильнее первых уроков, но не сильнее урока из своих проектов
const tpl = k => { const [t] = k.split(':'), e = L.wordOf('build', t); return !!(OUT && e && typeInfo(t) && pickOut(OUT, { type: t }, e)); };
export const ruleOf = k => K.off[k] ? null : K.active[k]?.r || (BASE[k] && !tpl(k) ? BASE[k] : null);
export async function start(onNews) {
  tell = onNews || tell; try { OUT = await import('../../engine/outbuild/catalog.js'); } catch { /* каталога нет */ }
  for (const w of [...WORDS, ...K.words]) { if (w.id in K.off) continue; if (L.scanWord(w)) L.learnWords([w]); } L.install(ruleOf); // слова уже проверены, смотрим только, не занял ли их за это время сам движок
}
export const baseCount = Object.keys(BASE).length;
// ---- Примеры проекта живут в нём самом: удалили проект, ушли и примеры. Чужая копия из маркетплейса не учит: номер проекта не совпадёт
const box = (P, id) => { if (P.learn?.pid !== id) P.learn = { pid: id, ai: [], les: [], sig: {} }; return P.learn; };
export function onSaid(d) {
  const P = A().P, b = box(P, A().id), E = d.engine?.ops || [], W = d.ai && L.wordFrom(E, d.ai.ops);
  for (const o of d.ai?.ops || []) { if (o.op !== 'build') continue; const e = E.find(q => q.op === 'build' && (q.type === o.type || W)) || {}, named = Object.fromEntries(['rooms', 'form', 'floors'].filter(k => k === 'rooms' ? e.rooms?.length || e.area || e.beds : e[k]).map(k => [k, 1])); let s = L.fromOp(o, { by: 'ai', w: 2, named, name: W ? undefined : o.name }); if (s && W && o.type === W.base) s = { ...s, k: W.id, word: W, name: W.n }; if (s) b.ai = [...b.ai.filter(q => q.k !== s.k), s].slice(-12); }
  for (const q of L.buildings(P)) if (P.blds?.[q.id]?.say) b.sig[q.id] = L.sigB(P, q);
}
function samples(P, id) {
  if (P.learn?.pid !== id) return []; const b = P.learn, out = [], ai = P.variants?.cur !== 'engine'; let hand = [];
  try { hand = L.buildings(P).filter(q => b.sig?.[q.id] && b.sig[q.id] !== L.sigB(P, q)).map(q => L.fromBuilding(P, q, { by: 'hand', w: 2.5 })).filter(Boolean); } catch { /* старый проект */ }
  const own = new Set(hand.map(s => s.k)); out.push(...hand, ...(b.les || []).map(s => ({ ...s, w: 1.5 })), ...(b.ai || []).filter(s => !own.has(s.k)).map(s => ({ ...s, w: ai ? 2 : .4 }))); return out.filter(s => s?.k && Array.isArray(s.rooms)).map(s => ({ ...s, p: s.p || {}, pid: id }));
}
const all = () => { const m = new Map(store.list.filter(p => kindOf(p.data) === 'house').map(p => [p.id, p.data])); if (A()?.P) m.set(A().id, A().P); return [...m].flatMap(([id, P]) => samples(P, id)); };
const log = q => { K.log.unshift({ at: Date.now(), ...q }); keep(); tell(q); };
// ---- Экзамен: в фоновом потоке, а если он недоступен, на странице с паузами
function examine(key, r, now) {
  const here = () => L.lesson(key, r, now, { OUT, rest: () => new Promise(f => setTimeout(f, 60)) }), words = [...WORDS, ...K.words]; let w; try { w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }); } catch { return here(); }
  return new Promise((ok, no) => { let up = 0; const end = f => { clearTimeout(t); w.terminate(); f(); }, t = setTimeout(() => end(() => up ? no(Error('проверка не уложилась в минуту')) : here().then(ok, no)), 60000); w.onmessage = e => { if (e.data.up) up = 1; else end(() => e.data.err ? no(Error(e.data.err)) : ok(e.data.res)); }; w.onerror = () => end(() => up ? no(Error('проверка прервалась')) : here().then(ok, no)); w.postMessage({ key, r, now, words }); });
}
export async function relearn() {
  if (!K.on) return 0; if (busy) { again = true; return 0; } busy = true; let n = 0; try {
    const G = new Map(); for (const s of all()) (G.get(s.k) || G.set(s.k, []).get(s.k)).push(s);
    const U = new Map(), pub = K.pub === 0 ? [] : M.samples(); for (const s of pub) { (U.get(s.k) || U.set(s.k, []).get(s.k)).push(s); if (!G.has(s.k)) G.set(s.k, []); }
    for (const [k, a] of Object.entries(K.active)) if (a.by === 'pub' && !mix([], U.get(k) || []).length) delete K.active[k]; // работы сняли или учиться на них запретили
    for (const [k, own] of G) {
      const S = mix(own, U.get(k) || []); if (!S.length || K.off[k]) continue; const word = S.find(s => s.word)?.word; if (word && !L.wordOf('build', k)) { const t = L.tryWord(word, houseFields); if (!t.ok) { if (!K.tried[k]) { K.tried[k] = 1; log({ k, ok: 0, n: word.n, why: t.why }); } continue; } if (!K.words.some(q => q.id === word.id)) K.words.push(word); }
      const r = L.blend(S); if (!r) continue; const now = ruleOf(k), h = k + '|' + JSON.stringify(r); if (L.sameR(r, K.active[k]?.r) || K.active[k]?.from === h || K.tried[h]) continue; let e; try { e = await examine(k, r, now); } catch (x) { console.warn('learn', k, x); continue; }
      const why = S.find(s => s.why)?.why, title = S.find(s => s.name)?.name?.replace(/\s\d+$/, '') || L.titleOf(k), by = S.some(s => s.by === 'hand') ? 'hand' : S.every(s => s.by === 'pub') ? 'pub' : 'ai', c = { was: { hard: e.was.hard, soft: e.was.soft }, now: { hard: e.now.hard, soft: e.now.soft } };
      if (e.ok) { K.active[k] = { r: e.r, from: h, n: title, at: Date.now(), src: new Set(own.map(s => s.pid)).size, pub: S.filter(s => s.by === 'pub').length, by, why, ...c }; n++; log({ k, ok: 1, n: title, why, by, ...c }); } else { K.tried[h] = 1; log({ k, ok: 0, n: title, why: e.why, by, ...c }); }
    }
  } finally { busy = false; keep(); } if (again) { again = false; return n + await relearn(); } return n;
}
// ---- Урок от нейросети: один раз на законченный проект
const mark = P => { try { return L.buildings(P).map(b => L.sigB(P, b)).join().split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7); } catch { return 0; } };
export async function teach(P, id, { force = false } = {}) {
  const smp = A()?.sample; if (!K.on || !smp || !P?.mods) return { n: 0, why: smp ? '' : 'нейросеть не подключена' }; if (!force && P.learn?.pid !== id) return { n: 0 }; const h = mark(P), b = box(P, id); if (b.h === h && !force) return { n: 0 }; const q = T.prompt(P, ruleOf); if (!q) return { n: 0, why: 'в проекте нет зданий с помещениями' }; b.h = h;
  const r = await smp.json(q, { modelTier: 'complex', cache: false }), S = T.parse(r, P); b.les = S; if (id === A().id && A().P === P || store.list.some(p => p.id === id)) await save(id, P); return { n: S.length };
}
export const setOn = v => { K.on = v ? 1 : 0; keep(); }, setRule = (k, v) => { if (v) delete K.off[k]; else K.off[k] = 1; keep(); };
export const rules = () => [...new Set([...Object.keys(K.active), ...Object.keys(BASE).filter(k => !tpl(k))])].map(k => { const a = K.active[k], b = BASE[k], q = a || b; return { k, n: a?.n || (b && WORDS.find(w => w.id === k)?.n) || L.titleOf(k), r: a?.r || b, was: q.was, now: q.now, mine: !!a, src: a?.src, pub: a?.pub || 0, by: a?.by, why: a?.why, off: !!K.off[k], at: a?.at || 0 }; }).sort((a, b) => b.at - a.at || b.mine - a.mine);
export const setPub = v => { K.pub = v ? 1 : 0; keep(); }, pull = async o => K.on && K.pub !== 0 ? M.pull(o) : 0, market = () => ({ can: M.can(), on: K.pub !== 0, n: M.count() });
export { K };
