// Скрафченная вещь: короткий ключ «c.<основа>.<что добавили>…» всегда собирается в одну и ту же вещь у всех игроков.
// Основа: вид из GEAR или чудо-прибор w~номер~чудо. Добавка: m-<материал>, t-<вещь> (приделали), s-<вещь> (стреляет ей).
import { toAsset } from '../assets/format.js';
import { each } from '../../ui/predmet/core.js';
import { KNOW as BY, isNew } from './things.js';
import { useOf } from '../items/rules.js';
import { scaleSpec, part, tube } from '../items/shape.js';
import { wonder } from '../items/wonder.js';
import { GIVE } from './mats.js';
export const MAXOPS = 4;
const cap = s => s[0].toUpperCase() + s.slice(1), low = s => s[0].toLowerCase() + s.slice(1);
const packW = k => k.replace(/\./g, '~'), isW = s => s.startsWith('w~');
// Вид словаря → рецепт без украшений (то же, что делает engine/items)
function plain(id) { if (isW(id)) { const a = wonder(id.replace(/~/g, '.')).asset; return { spec: structuredClone(a.data.items[0].spec), g: /(ая|ка|ка)$/.test(a.name) ? 'f' : 'm' }; } const g = BY.get(id); if (!g) return null; const o = g.opt?.('') || {}, spec = { name: g.name?.(o) || g.n, parts: g.parts(o), use: { ...(g.use || { k: 'throw', v: 8 }), id: g.as || g.id, grip: g.grip } }; for (const k of ['lay', 'layAx', 'glow', 'glowPart', 'hold', 'big', 'back', 'fx', 'pop', 'tip', 'wall', 'hang']) if (g[k] != null && g[k] !== 0 && !(k === 'back' && spec.use.back)) spec.use[k === 'back' ? 'worn' : k] = g[k]; return { spec: structuredClone(spec), g: g.g }; }
// Из чего собрать ключ: запись рюкзака или рецепт
export function baseOf(asset) { const u = useOf(asset); if (u?.key) return String(u.key).startsWith('c.') ? u.key.slice(2) : packW(u.key); return null; }

const pts = ['grip', 'nock', 'mouth', 'nozzle', 'at', 'pt', 'fire'], lines = ['str', 'jets'];
export const boxOf = spec => { const a = toAsset('items', { items: [{ spec }] }); return a.size; };
function bounds(spec) { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], put = p => p.forEach((v, i) => { if (v < lo[i]) lo[i] = v; if (v > hi[i]) hi[i] = v; }); for (const p of spec.parts) { if (p.str) continue; if (p.at && p.size) { put(p.at); put(p.at.map((v, i) => v + p.size[i])); } else for (const k of ['from', 'to']) if (Array.isArray(p[k])) { put(p[k].map(v => v - (p.d || 20) / 2)); put(p[k].map(v => v + (p.d || 20) / 2)); } } return lo[0] > hi[0] ? null : [lo, hi]; }
function zoom(spec, k) { scaleSpec(spec, k, each); const u = spec.use; if (!u) return; for (const f of pts) if (Array.isArray(u[f])) u[f] = u[f].map(v => v * k); for (const f of lines) if (u[f]) u[f] = u[f].map(p => p.map(v => v * k)); for (const f of ['w', 'h']) if (u[f]) u[f] *= k; }
function move(spec, d) { spec.parts = spec.parts.map(p => each(p, (v, i) => v + d[i])); const u = spec.use, t = p => p.map((v, i) => v + d[i]); for (const f of pts) if (Array.isArray(u[f])) u[f] = t(u[f]); for (const f of lines) if (u[f]) u[f] = u[f].map(t); }

// ---------- материал ----------
// Красим рабочую часть: лезвие, боёк, ствол; нет её, самое крупное
const HEAD = /^(Клинок|Лезвие|Боёк|Клюв|Штык|Ковш|Пика|Обойма|Конус|Виток|Шина|Зуб|Наконечник|Плечи( лука)?|Ствол|Дуло|Рогатина|Щит|Колокол|Раструб|Петля|Бак|Носик|Купол|Клин купола|Коготь|Магнит|Чаша|Обруч|Зубец|Сковорода|Луч|Кристалл|Палочка|Корпус|Баллон|Труба|Трубка|Полоса|Тарелка|Крыло|Снежок)$/;
const vol = p => p.size ? p.size[0] * p.size[1] * p.size[2] : (p.d || 30) ** 2 * 300;
function coat(spec, c, mat) { let L = spec.parts.filter(p => !p.str && !p.add && HEAD.test(p.name) && (p.name !== 'Корпус' || !spec.parts.some(q => /^(Пика|Конус|Шина|Коготь|Ствол|Дуло)$/.test(q.name)) || !['dig', 'drill', 'saw'].includes(spec.use.k))); if (!L.length) { const M = new Map(); for (const p of spec.parts) if (!p.str && !p.add) M.set(p.paint ?? p.mat, (M.get(p.paint ?? p.mat) || 0) + vol(p)); const t = [...M].sort((a, b) => b[1] - a[1])[0]?.[0]; L = spec.parts.filter(p => (p.paint ?? p.mat) === t && !p.str && !p.add); } for (const p of L) { p.paint = c; if (mat) p.mat = mat; } return L; }
const r2 = v => Math.round(v * 100) / 100, CUTS = u => u.k === 'saw' || u.chop;
// Цифры, которые растут от крепкого материала. Пределы держим здесь, чтобы стопка улучшений не сломала мир
const GROW = { swing: [['power', 40]], dig: [['R', 3.2], ['power', 30]], drill: [['R', 3.4], ['reach', 9], ['power', 30]], saw: [['power', 40]], shoot: [['v', 110]], throw: [['v', 70]], fly: [['v', 24], ['max', 22]], hook: [['max', 120], ['v', 34]], pull: [['max', 90]], wind: [['power', 24], ['R', 22]], zoom: [['z', 14]], bounce: [['v', 20]] };
function enrich(spec, g) {
  const G = GIVE[g]; if (!G) return false; const u = spec.use, L = coat(spec, G.c, G.mat); if (G.k > 1) for (const [f, top] of GROW[u.k] || []) { const d = f === 'v' && u.k === 'shoot' ? 24 : f === 'z' ? 4 : f === 'reach' ? 3 : f === 'R' ? 1.2 : 7, was = u[f] || d, k = f === 'R' || u.k === 'fly' ? 1 + (G.k - 1) * .62 : u.k === 'bounce' || f === 'v' && u.k === 'throw' ? 1 + (G.k - 1) * .5 : G.k; u[f] = Math.max(was, r2(Math.min(top, was * k))); }
  if (G.k > 1 && u.k === 'glide') u.f = r2(Math.max(.03, u.f / G.k)); if (G.quick) { if (u.k === 'shoot') { if (u.charge) u.charge = r2(Math.max(.15, u.charge * G.quick)); if (u.auto) u.auto = r2(Math.max(.05, u.auto * G.quick)); else if (g === 'me') { u.auto = .22; delete u.charge; } else u.cool = r2((u.cool || .22) * G.quick); } if (u.k === 'drill') u.cool = r2(Math.max(.1, (u.cool || .3) * G.quick)); if (u.slow) delete u.slow; }
  // Огонь, мороз и ток у топора и пилы отняли бы умение рубить: им достаются только цвет и сила
  const hits = ['shoot', 'throw', 'swing'].includes(u.k) && !CUTS(u); if (G.fx) { if (hits) u.fx = G.fx; else { u.glow = { ogon: 0xff7a1a, sneg: 0xbfe9ff, iskra: 0x6fd2ff }[G.fx]; if (!u.glowPart) u.glowAll = 1; } } if (G.boom) { if (!hits) return false; u.boom = 1; } for (const f of ['homing', 'rainbow']) if (G[f] && u.k === 'shoot') u[f] = 1; if (G.float && ['shoot', 'throw'].includes(u.k)) u.float = 1; if (G.back && u.k === 'throw') u.back = 1;
  if (G.glow) { u.glow = G.c; if (!u.glowPart) u.glowAll = 1; } else if (u.glow && u.glowPart && L.some(p => p.name === u.glowPart)) u.glow = G.c; if (G.size) zoom(spec, G.size); return true;
}
// ---------- вещь к вещи ----------
// Чьё умение главнее: у стула с ранцем это полёт, у меча с фонариком удар
const RANK = ['none', 'text', 'target', 'wave', 'light', 'sound', 'eat', 'sit', 'bubble', 'throw', 'swing', 'zoom', 'switch', 'grow', 'glide', 'wind', 'pull', 'spray', 'bounce', 'dig', 'hook', 'saw', 'shoot', 'drill', 'fly', 'magic', 'wonder'];
const rank = u => RANK.indexOf(u?.k ?? 'none'), noun = s => { const w = s.split(',')[0].split(/[\s]+/), i = Math.max(0, w.findIndex(x => !/(ый|ий|ой|ая|яя|ое|ее|ые|ие|ся)$/i.test(x))); return low(w[i].split('-')[0]); };
function attach(a, b) {
  const A = bounds(a), B = bounds(b); if (!A || !B) return; const sz = q => q[1].map((v, i) => v - q[0][i]), la = Math.max(...sz(A)), lb = Math.max(...sz(B)), k = Math.min(1.6, Math.max(.12, la * (a.use.big ? .4 : .62) / lb)), keep = { ...b.use }; if (Math.abs(k - 1) > .02) zoom(b, k); const C = bounds(b), s = sz(A), mid = q => q[0].map((v, i) => (v + q[1][i]) / 2), ma = mid(A), mc = mid(C);
  // Плоское и широкое держит сверху, длинное сбоку у середины
  const ax = s.indexOf(la), flat = la > 2.4 * [...s].sort((x, y) => x - y)[1], to = flat && ax !== 1 ? [ma[0], A[1][1] - 4, ma[2]] : flat ? [ma[0], ma[1] - sz(C)[1] / 2 + s[1] * .2, A[1][2] + sz(C)[2] / 2 - 4] : [ma[0], A[1][1] - 4, ma[2]]; move(b, [to[0] - mc[0], to[1] - C[0][1], to[2] - mc[2]]); b.use.R = keep.R;
  // Хомут: видно, что соединили
  const D = bounds(b), y0 = Math.min(A[1][1], D[0][1]) - 14, zc = (D[0][2] + D[1][2]) / 2, clamp = part('Крепление', tube([[to[0], y0, zc - 22], [to[0], y0 + 34, zc]], 16, 8), 0x3a4146, 'steel'); a.parts.push({ ...clamp, add: 1 }, ...b.parts.map(p => ({ ...p, add: 1, str: 0 })).map(({ str, ...p }) => (void str, p)));
}
function join(a, b) {
  const ua = a.use, ub = b.use, top = rank(ub) > rank(ua), name = noun(b.name), same = ua.k === ub.k; attach(a, b); let u = ua;
  if (top) { const bring = { ...b.use }; for (const f of ['grip', 'lay', 'layAx', 'hold', 'big', 'glow', 'glowPart', 'glowAll', 'str', 'nock', 'pouch', 'worn']) delete bring[f]; for (const f of ['grip', 'lay', 'layAx', 'hold', 'big', 'glow', 'glowPart', 'glowAll', 'fx']) if (ua[f] != null && bring[f] == null) bring[f] = ua[f]; if (ub.k === 'shoot') { bring.mouth = b.use.mouth || b.use.nozzle || undefined; if (!bring.mouth) { const B = bounds(b); bring.mouth = [(B[0][0] + B[1][0]) / 2, (B[0][1] + B[1][1]) / 2, B[1][2]]; } } if (ub.id === 'kirka') bring.tool ||= 'pick'; bring.id = ua.id; bring.key = undefined; a.use = u = bring; }
  // Остальные умения второй вещи остаются свойствами
  const s = top ? ua : ub; if (s.glow && (s.k === 'light' || s.glowAll)) { u.glow = s.glow; if (!u.glowPart) { if (s.glowPart && !top) u.glowPart = s.glowPart; else u.glowAll = 1; } } if (s.k === 'light' && !u.glow) { u.glow = 0xffe2a8; u.glowAll = 1; } if (s.fx && ['shoot', 'throw', 'swing'].includes(u.k) && !CUTS(u)) u.fx ||= s.fx; if (s.boom && ['shoot', 'throw', 'swing'].includes(u.k)) u.boom ||= s.boom; if (s.k === 'zoom' && u.k === 'shoot') { u.v = Math.min(110, r2((u.v || 24) * 1.4)); u.spread = 0; }
  if (same) { if (u.k === 'shoot') { u.n = Math.min(8, (ua.n || 1) + (ub.n || 1)); u.spread = Math.max(u.spread || 0, .05); } else for (const [f, m] of GROW[u.k] || []) u[f] = Math.min(m, r2(Math.max(ua[f] || 0, ub[f] || 0) * (f === 'R' ? 1.25 : 1.4))); } else if (ub.power && u.power) u.power = Math.max(u.power, ub.power);
  return name;
}
const strip = (n, g) => n.replace(/^(Деревянн|Игрушечн|Бумажн)\S+ /, '').replace(/^./, c => c.toUpperCase()), gend = s => { const w = s.split(',')[0].split(' ').pop(); return /[ая]$/.test(w) ? 'f' : /[ое]$/.test(w) ? 'n' : /[ыи]$/.test(w) ? 'p' : 'm'; };
// Имя, род и добавки → готовая вещь. get(ссылка) отдаёт рецепт приделанной вещи
function build(base, ops, get) {
  const { spec } = base, g = 'mfnp'.indexOf(base.g), adj = []; let nm = spec.name.split(', снаряд')[0], tail = '', hyp = '', shot = ''; delete spec.use.key;
  for (const [o, v] of ops) { if (o === 'm') { if (!enrich(spec, v)) return null; const a = GIVE[v].a[Math.max(0, g)]; if (GIVE[v].paint || GIVE[v].mat) adj.forEach((x, i) => x.solid && adj.splice(i, 1)); adj.push({ t: a, solid: GIVE[v].paint || GIVE[v].mat }); continue; } const b = get(v); if (!b) return null; if (o === 's') { const m = Math.max(...boxOf(b.spec)); delete b.spec.use.key; delete b.spec.use.lay; if (m > 420 && !['strela', 'kopyo'].includes(v)) zoom(b.spec, 420 / m); spec.use.ammo = BY.has(v) && !isNew(v) ? v : { name: b.spec.name, spec: b.spec }; if (BY.get(v)?.fx) spec.use.fx = BY.get(v).fx; if (b.spec.use.boom) spec.use.boom = b.spec.use.boom; shot = low(b.spec.name); } else { const w = join(spec, b.spec); if (!hyp.includes(w)) hyp += '-' + w; } }
  if (hyp) { const w = nm.split(' '), i = Math.max(0, w.findIndex(x => !/(ый|ий|ой|ая|яя|ое|ее|ые|ие|ся)$/i.test(x))); if (i > 0 || w.length > 1) nm = cap(w.slice(0, i + 1).join(' ')) + hyp + (w.length > i + 1 ? ' ' + w.slice(i + 1).join(' ') : ''); else nm += hyp; }
  if (adj.length) { nm = strip(nm); nm = adj.map((x, i) => i ? low(x.t) : x.t).join(' ') + ' ' + low(nm); } if (shot) tail = ', снаряд: ' + shot; spec.name = (nm + tail).slice(0, 78); spec.parts = spec.parts.map(({ add, ...p }) => (void add, p)); return spec;
}
const done = (spec, key) => { if (key) spec.use.key = key; const asset = toAsset('items', { items: [{ spec, name: spec.name }], name: spec.name }); return { asset, use: spec.use, name: spec.name, n: 1, text: '', did: [] }; };
const parse = key => { const [base, ...ops] = String(key).slice(2).split('.'); if (ops.length > MAXOPS || key.length > 400) return null; return { base, ops: ops.map(o => [o[0], o.slice(2)]) }; };
const memo = new Map();
// Приделанная вещь записана внутри ключа: её точки заменены на «!», вложенность одна
const inner = s => s.replace(/\./g, '!'), outer = s => s.replace(/!/g, '.');
function specOf(ref, deep = 0) { const r = outer(ref); if (!r.includes('.')) return plain(r); if (deep > 2) return null; const p = parse('c.' + r), b = p && plain(p.base), s = b && build(b, p.ops, v => specOf(v, deep + 1)); return s && { spec: s, g: b.g }; }
// Ключ → вещь. Чужой или испорченный ключ даёт обычный куб, а не ошибку
export function crafted(key) { let r = memo.get(key); if (r) return { ...r, asset: structuredClone(r.asset) }; try { const p = parse(key), b = p && plain(p.base), s = b && build(b, p.ops, v => specOf(v)); r = s && done(s, key); } catch (e) { console.warn('крафт', key, e.message); } r ||= done(plain('kub').spec, null); if (memo.size > 120) memo.clear(); memo.set(key, r); return { ...r, asset: structuredClone(r.asset) }; }
// Две вещи рюкзака или вещь и материал → ключ либо готовый рецепт (у вещей от нейросети ключа нет)
export function opsOf(key) { return key ? key.split('.').length - 1 : 0; }
export function combine(a, op, b) {
  const ka = a.g || (a.asset && baseOf(a.asset)) || null, kb = b.g || (b.asset && baseOf(b.asset)) || null, v = op === 'm' ? b.give : kb && inner(kb); if (ka && v && opsOf(ka) < MAXOPS && ka.length + v.length < 380 && (v.match(/!/g) || []).length <= MAXOPS) return crafted(`c.${ka}.${op}-${v}`);
  if (ka && opsOf(ka) >= MAXOPS) return null; const free = q => { const a = structuredClone(q.asset); return { spec: a.data.items[0].spec, g: gend(a.name) }; }, sa = a.asset?.kind === 'items' ? free(a) : ka && specOf(inner(ka)); if (!sa || op !== 'm' && b.asset && b.asset.kind !== 'items') return null; if ((sa.spec.use ||= { k: 'none' }).ops >= MAXOPS) return null; sa.spec.use.ops = (sa.spec.use.ops || 0) + 1; const ops = sa.spec.use.ops, s = build(sa, [[op, op === 'm' ? v : kb && BY.has(kb) ? kb : '*']], q => q === '*' ? free(b) : specOf(q)); if (!s) return null; s.use.ops = ops; return done(s, null);
}
