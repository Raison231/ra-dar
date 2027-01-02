// Рецепты крафта и свободное соединение. Без страницы. Договор: update-2027/kraft.md
// Предмет на столе это вид вещи, а сколько её нужно, говорит рецепт. Одному набору может подходить несколько рецептов.
import { KNOW as BY } from './things.js';
import { useOf } from '../items/rules.js';
import { shortOf } from '../items/about.js';
import { MAT } from '../world/vox.js';
import { ORES } from '../deep/ore.js';
import { MADE, GIVE, giveOf } from './mats.js';
import { crafted, combine } from './key.js';
import { wonder, describe, hash } from '../items/wonder.js';
import { LIST } from './list.js';
const low = s => s[0].toLowerCase() + s.slice(1);
// Любое подходящее: дерево, камень, зелень
export const ANY = { W: { n: 'Дерево', of: ['b:lo', 'b:pl', 'g:brevno', 'g:doska2', 'g:palka'], see: 'b:lo', at: 'Срубите дерево топором и подберите бревно' }, S: { n: 'Камень', of: ['b:cb', 'b:st', 'b:ma', 'g:kamen', 'g:valun'], see: 'b:cb', at: 'Копайте глубже 5 метров' } };
export const GROUPS = [['И', 'Инструменты'], ['О', 'Оружие и снаряды'], ['Ф', 'Факелы и свет'], ['С', 'Снаряжение и музыка'], ['М', 'Материалы и слитки'], ['Н', 'Неожиданное']];
const outName = id => id[0] === 'm' ? MADE[id.slice(2)].n : id[0] === 'b' ? MAT[id.slice(2)].n : BY.get(id.slice(2))?.n || crafted(id).name;
// Из чего бывает инструмент: [материал в ключе, что положить]
const TIER = [['cu', 'm:ci'], ['fe', 'm:fi'], ['st', 'm:si'], ['ag', 'm:gi'], ['au', 'm:zi'], ['ob', 'm:ob'], ['di', 'm:di']];
export const RECIPES = LIST.map(q => { const { id, g, out, t } = q, r = { id, g, need: q.need, out, n: outName(out.id), ...(q.at ? { at: q.at, sec: q.sec, hand: q.hand } : {}) }; if (q.x) r.x = 1; if (t) r.tiers = TIER.map(([m, x]) => { const key = `c.${out.id.slice(2)}.m-${m}`; return { id: id + '-' + m, g, of: id, need: [r.need[0], { id: x, q: 2 }], out: { id: key, q: 1 }, n: nameOf(key), c: GIVE[m].c }; }); return r; });
function nameOf(key) { const [, b, o] = key.split('.'), g = BY.get(b), a = GIVE[o.slice(2)].a['mfnp'.indexOf(g.g)]; return a + ' ' + low(g.n.replace(/^Деревянн\S+ /, '')); }
export const ALL = RECIPES.flatMap(r => [r, ...(r.tiers || [])]), recipe = id => ALL.find(r => r.id === id) || null, makes = id => ALL.find(r => r.out.id === id) || null;

// ---------- что лежит в рюкзаке ----------
// Плитка блока из каталога не кончается, поэтому годится как сколько угодно таких блоков
const idOf = e => !e ? '' : e.k === 'tool' ? e.t?.t === 'vox' && MAT[e.t.m] ? 'b:' + e.t.m : '' : e.k === 'thing' ? e.g ? 'g:' + e.g : e.key || '' : e.id;
export const fits = (e, x) => { const i = idOf(e); return !!i && (ANY[x] ? ANY[x].of.includes(i) : i === x); };
export const have = (L, x) => L.reduce((a, e) => a + (e && fits(e, x) ? e.k === 'tool' ? 1e6 : e.q : 0), 0), same = (L, e) => L.reduce((a, q) => a + (q?.id === e.id ? q.q : 0), 0);
// Названия материалов от соседей (станки): дописывает web.js
export const MORE = {};
export const label = x => ANY[x]?.n || (x[0] === 'm' ? MADE[x.slice(2)]?.n || ORES[x.slice(2)]?.n || MORE[x.slice(2)]?.n || (x === 'm:ze' ? 'Земля' : x) : outName(x));
// Где взять, чего не хватает
export function where(x) { if (ANY[x]) return ANY[x].at; const r = makes(x), m = x.slice(2); if (r) return 'Делается здесь же: ' + r.need.map(q => low(label(q.id)) + (q.q > 1 ? ' × ' + q.q : '')).join(' и '); if (x[0] === 'm' && ORES[m]?.d) return `В земле глубже ${ORES[m].d[0]} м`; return { ob: 'Там, где вода встречается с лавой', gm: 'Растёт в пещерах' }[m] && x[0] === 'm' ? { ob: 'Там, где вода встречается с лавой', gm: 'Растёт в пещерах' }[m] : x === 'm:ze' ? 'Копайте лопатой' : x[0] === 'b' ? 'Снимите такой блок в мире или возьмите в каталоге' : 'Создайте или найдите в мире'; }
export const check = (r, L) => { const need = r.need.map(q => ({ ...q, n: label(q.id), have: have(L, q.id) })); return { ...r, need, ok: need.every(q => q.have >= q.q), lack: need.reduce((a, q) => a + (q.have >= q.q ? 0 : 1), 0) }; };

// ---------- чем новая вещь отличается ----------
const N = v => String(Math.round(v * 10) / 10).replace('.', ','), CAN = { shoot: 'стреляет', throw: 'можно бросать', swing: 'бьёт', dig: 'копает', drill: 'бурит', saw: 'пилит', light: 'светит', sound: 'играет', spray: 'брызгает', bubble: 'пускает пузыри', fly: 'летает', glide: 'парит', hook: 'цепляется за крыши и деревья', pull: 'притягивает вещи', magic: 'колдует', wonder: 'творит чудеса', grow: 'сажает', zoom: 'приближает', eat: 'съедобное', wind: 'дует', bounce: 'подбрасывает', sit: 'на нём сидят', wave: 'им машут' }, FX = { ogon: 'поджигает', sneg: 'осыпает снегом', iskra: 'бьёт током', voda: 'поливает водой', kraska: 'красит' };
export function differ(a = {}, b = {}) {
  const o = []; if (a.k !== b.k && CAN[b.k]) o.push('теперь ' + CAN[b.k]); const up = (f, n, u = '') => { if (a.k === b.k && a[f] && b[f] && Math.abs(a[f] - b[f]) > .05) o.push(`${n} ${N(a[f])} → ${N(b[f])}${u}`); };
  if (['dig', 'drill'].includes(b.k)) up('R', 'копает шире:', ' м'); else if (['swing', 'saw'].includes(b.k)) up('power', 'сила'); up('v', b.k === 'fly' ? 'скорость полёта' : 'скорость', ' м/с'); if (['fly', 'hook', 'pull'].includes(b.k)) up('max', b.k === 'fly' ? 'высота' : 'дальность', ' м'); up('z', 'приближение'); if (b.k === 'shoot' && b.auto && !a.auto) o.push('стреляет очередью'); else if (['shoot', 'drill'].includes(b.k) && ['cool', 'charge', 'auto'].some(f => a.k === b.k && a[f] && b[f] < a[f])) o.push('действует быстрее'); if (a.k === b.k && a.f && b.f < a.f) o.push('падает медленнее');
  if (b.fx && b.fx !== a.fx) o.push(FX[b.fx] || ''); if (b.boom && !a.boom) o.push('взрывается'); if (b.n > (a.n || 1)) o.push('залп по ' + b.n); for (const [f, t] of [['homing', 'снаряды сами летят в мишень'], ['rainbow', 'радужный след'], ['float', 'летит почти без падения'], ['back', 'возвращается в руку']]) if (b[f] && !a[f]) o.push(t); if (b.glow && !a.glow) o.push('светится'); return o.filter(Boolean);
}
const text = L => { const s = L.slice(0, 4).join(', '); return s ? s[0].toUpperCase() + s.slice(1) : 'Меняется только вид'; };

// ---------- опыт ----------
// Кристалл силы и любые две вещи дают чудо-прибор. Одна и та же пара у всех даёт одно и то же, но заранее этого никто не знает
const FEEL = { light: 'glow', sound: 'song', throw: 'float', shoot: 'rain', dig: 'portal', drill: 'portal', fly: 'hop', glide: 'float', eat: 'size', bounce: 'tramp', spray: 'paint', wind: 'vortex', grow: 'bloom', swing: 'dance', saw: 'morph', hook: 'bridge', pull: 'vortex', bubble: 'float', zoom: 'hop', wave: 'salut', magic: 'morph' }, MIN = { em: 'bloom', am: 'float', di: 'twin', au: 'rain', zi: 'rain', ug: 'glow', gm: 'glow', sl: 'paint', po: 'salut', me: 'dance', ve: 'bridge', li: 'hop', ba: 'vortex', fo: 'morph', ob: 'portal', ze: 'bloom' };
const feel = (e, a) => e.k === 'thing' ? FEEL[useOf(a)?.k] : e.k === 'mat' ? MIN[e.m] : null;
async function trial(L, bag, assetOf) { const X = L.filter(e => e.id !== 'm:kr' && e.k !== 'tool'); if (X.length !== 2 || L.length > 3) return null; X.sort((a, b) => a.id < b.id ? -1 : 1); const h = hash(X.map(e => e.id).join('+')).toString(36), F = []; for (const e of X) { const f = feel(e, e.k === 'thing' ? await assetOf(e).catch(() => null) : null); if (f && !F.includes(f)) F.push(f); } const w = wonder(['w', h, ...F].join('.')), need = [...X.map(e => ({ e, q: 1, n: e.n, have: same(bag, e) })), { id: 'm:kr', q: 1, n: label('m:kr'), have: have(bag, 'm:kr') }]; return { id: 'exp', x: 1, mix: 1, mark: 'w' + h, n: w.name, text: describe(w.use.w), need, ok: need.every(q => q.have >= q.q), asset: w.asset, out: { q: 1 } }; }
// Открыто ли неожиданное: found это { код: 1 }
export const markOf = r => r.mark || r.id, known = (r, found) => !r.x || !!found?.[markOf(r)];
export const SECRET = RECIPES.filter(r => r.x);

// ---------- стол ----------
// table: записи рюкзака, bag: весь рюкзак, assetOf(запись) → рецепт вещи. → { ready, near, why }
export async function options(table, bag, assetOf) { const o = await mixes(table, bag, assetOf), ex = await trial(table.filter(Boolean), bag, assetOf).catch(() => null); if (ex?.ok) { o.ready.splice(2, 0, ex); o.why = ''; } else if (ex) o.near.unshift(ex); return o; }
async function mixes(table, bag, assetOf) {
  const L = table.filter(Boolean), out = { ready: [], near: [], why: '' }; if (!L.length) return out; const bad = L.find(e => e.k === 'wear' || e.k === 'tool' && !idOf(e)); if (bad) { out.why = bad.k === 'wear' ? 'Одежду здесь не соединить: её меняют в гардеробе.' : `«${bad.n}» это стройка из каталога, для крафта она не подходит.`; return out; }
  for (const r of ALL) { if (!L.every(e => r.need.some(q => fits(e, q.id)))) continue; const c = check(r, bag), all = r.need.every(q => L.some(e => fits(e, q.id))); (all && c.ok ? out.ready : out.near).push(c); } out.near.sort((a, b) => a.lack - b.lack || (a.of ? 1 : 0) - (b.of ? 1 : 0));
  const T = L.filter(e => e.k === 'thing'), M = L.filter(e => e.k !== 'thing'); if (!T.length) { if (!out.ready.length && !out.near.length) out.why = L.length > 1 ? 'Такого сочетания нет. Уберите что-нибудь или добавьте предмет: его можно улучшить любым материалом.' : 'Добавьте предмет, и материал изменит его.'; return out; }
  const two = T.length === 1 && !M.length && same(bag, T[0]) > 1 ? [T[0], T[0]] : T; if (two.length < 2 && !M.length) return out; const gives = M.map(e => ({ e, ...giveOf(e.k === 'tool' ? { k: 'block', m: e.t.m } : e) })), no = gives.find(q => !q.g); if (no) { out.why ||= `${no.e.n} вещь не меняет.`; return out; }
  const A = new Map(); for (const e of T) { const a = await assetOf(e).catch(() => null); if (!a) { out.why = `«${e.n}» соединить нельзя.`; return out; } A.set(e, a); } const seen = new Set();
  const tryIt = (i, shot) => { const base = two[i], rest = two.filter((_, j) => j !== i); let q = { g: base.g, asset: A.get(base) }; const was = useOf(q.asset); for (const e of rest) { const u = useOf(A.get(e)); if (shot && u?.k === 'shoot') return; q = combine(q, shot ? 's' : 't', { g: e.g, asset: A.get(e) }); if (!q) { out.full = 1; return; } } for (const m of gives) { const p = q; q = combine(p, 'm', { give: m.g }); if (!q) { out.full = 1; return; } } if (!q || seen.has(q.name)) return; seen.add(q.name);
    const cnt = new Map(); for (const e of [...two]) cnt.set(e, (cnt.get(e) || 0) + 1); const need = [...[...cnt].map(([e, n]) => ({ e, q: n, n: e.n, have: same(bag, e) })), ...gives.map(m => ({ e: m.e, q: m.q, n: m.e.n, have: m.e.k === 'tool' ? 1e6 : same(bag, m.e) }))], ok = need.every(x => x.have >= x.q), d = differ(was, q.use), r = { id: 'mix:' + out.ready.length + ':' + q.name, mix: 1, n: q.name, need, ok, text: text(shot ? ['стреляет тем, что положили', ...d.filter(x => !x.startsWith('теперь'))] : d), asset: q.asset, out: { q: 1 } }; (ok ? out.ready : out.near).unshift(r); };
  for (let i = two.length - 1; i >= 0; i--) { if (two[0] === two[1] && i) continue; tryIt(i, 0); if (two.length > 1 && useOf(A.get(two[i]))?.k === 'shoot') tryIt(i, 1); } if (out.full && !out.ready.length) out.why = 'Эта вещь уже улучшена до предела: больше четырёх добавок не держится.'; return out;
}
// Что дают рецепт и чем он хорош: для книги
export const about = r => { if (!r.of) { const g = r.out.id[0] === 'g' || r.out.id[0] === 'c' ? BY.get(r.out.id.slice(2)) : null; return g ? g.d || shortOf(g.use, g.as && g.as !== 'strela' ? '-' : g.id) : ''; } const a = crafted('c.' + r.out.id.split('.')[1]).use; return text(differ(a, crafted(r.out.id).use)); };
// «сделай железную кирку» → рецепт. null: о другом
const nrm = s => String(s).toLowerCase().replace(/ё/g, 'е').replace(/[^а-я ]/g, ' ').split(/\s+/).filter(w => w.length > 2).map(w => w.slice(0, Math.max(4, w.length - 2)));
export function find(t) { const W = nrm(String(t).replace(/^(сделай|скрафти|создай|выплави|собери|смастери)\S*/i, '')); let b = null, bs = 0; for (const r of ALL) { const K = nrm(r.n), hit = K.filter(k => W.some(w => w.startsWith(k) || k.startsWith(w))).length; const nn = nrm(r.n.split(/[\s-]+/).find(x => !/(ый|ий|ой|ая|ое|ые|ие)$/.test(x)) || r.n)[0]; if (!hit || nn && !W.some(w => w.startsWith(nn) || nn.startsWith(w))) continue; const s = hit * 10 - K.length; if (s > bs) { bs = s; b = r; } } return b; }
