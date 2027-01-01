// Правила взаимодействия: чем действуют × на что действуют → что происходит. Один список для предметов, приборов, машин, деревьев и построек.
// Действие (act): cut пилит и рубит, hit удар, fire огонь, water вода и пена, shock ток, wind ветер, paint краска, magnet магнит, grow растит, boom взрыв
// Признаки цели (tags): tree, wood, metal, glass, soft, stone, plastic, ice, food, plant, device, lamp, car, house, item, fuel, light (лёгкое), log, balloon
const MT = { ply: 'wood', mdf: 'wood', osb: 'wood', panel: 'wood', board: 'wood', hard: 'wood', ldsp: 'wood', larch: 'wood', steel: 'metal', alu: 'metal', inox: 'metal', screw: 'metal', acryl: 'plastic', petg: 'plastic', glass: 'glass', soft: 'soft', stone: 'stone' };
const memo = new WeakMap(), a_dev = a => !!a.data?.device;
// Признаки рецепта: из чего сделан и что умеет. spec.tags дополняет
export function tagsOf(asset) {
  if (!asset) return []; let t = memo.get(asset); if (t) return t; t = new Set(asset.kind === 'cars' ? ['car', 'metal', 'fuel', 'device'] : ['item']);
  if (asset.kind === 'items') { const n = {}; for (const { spec } of asset.data.items) { for (const p of spec.parts || []) { const m = MT[p.mat] || 'wood', v = Array.isArray(p.size) ? p.size[0] * p.size[1] * p.size[2] : 2e5; n[m] = (n[m] || 0) + v; } (spec.tags || []).forEach(x => t.add(x)); } const all = Object.values(n).reduce((a, b) => a + b, 0) || 1; for (const [k, v] of Object.entries(n)) if (v / all > .25) t.add(k); if (n.metal) t.add('hasmetal'); }
  const u = useOf(asset); if (a_dev(asset)) t.add('device'); if (u) { if (u.k === 'light') t.add('lamp').add('device'); if (['sound', 'spray', 'wind', 'saw', 'device', 'bubble'].includes(u.k) && u.s !== 'gitara' && u.s !== 'baraban') t.add('device'); if (u.k === 'eat') t.add('food'); if (u.balloon) t.add('balloon'); if (u.k === 'fly') t.add('fuel'); }
  if ((asset.info?.kg || 0) < 25 && asset.kind !== 'cars') t.add('light'); t = [...t]; memo.set(asset, t); return t;
}
const DEV = { saw: d => ({ k: 'saw', power: Math.max(3, Math.min(14, (d.power || 600) / 90)) }), light: () => ({ k: 'light', on: 1 }), shoot: () => ({ k: 'shoot', ammo: 'porolon', v: 24, auto: .2 }), sound: () => ({ k: 'sound', s: 'muzyka', loop: 1 }), spray: () => ({ k: 'spray', c: 'water' }), water: () => ({ k: 'spray', c: 'water', grow: 1 }), vacuum: () => ({ k: 'pull', max: 8 }), fly: () => ({ k: 'fly', v: 11, max: 7 }), heat: () => ({ k: 'spray', c: 'fire' }), cool: () => ({ k: 'wind', power: 6, R: 7 }), swing: () => ({ k: 'swing', power: 9 }) };
const dmemo = new WeakMap(); // прибор (pribory.md): что умеет, сказано в device.does
export function useOf(a) { if (!a) return null; const u = a.use || a.data?.items?.[0]?.spec?.use, d = a.data?.device?.does; if (u || !d) return u || null; if (!dmemo.has(a)) { const q = [].concat(d)[0]; dmemo.set(a, { ...(DEV[q?.k]?.(q) || { k: 'switch' }), dev: 1 }); } return dmemo.get(a); }
// Объект мира (mir.md) → признаки. prop: дерево, фонарь, камень из каталога участка
export function tagsObj(o, asset, cat) { if (o.k === 'prop') return cat === 'tree' || cat === 'palm' ? ['tree', 'wood', 'plant'] : cat === 'bush' ? ['plant'] : cat === 'light' ? ['lamp', 'device', 'metal'] : cat === 'water' ? ['stone', 'wet'] : ['rest', 'farm', 'play'].includes(cat) ? ['wood'] : ['stone']; if (o.k === 'house') return ['house']; if (o.k === 'car') return ['car', 'metal', 'hasmetal', 'fuel', 'device']; if (o.k === 'item') return tagsOf(asset); if (o.k === 'mesh') return ['item', 'plastic']; if (o.k === 'gate') return ['gate', 'metal']; if (o.k === 'line') return ['wood']; return []; }
// [действие, признак цели, что делать, сколько «усилия» нужно]. Берётся первое подходящее
export const RULES = [
  ['cut', 'log', 'split', 1], ['cut', 'tree', 'fell', 3], ['cut', 'plant', 'remove', 1], ['cut', 'balloon', 'pop', 0], ['cut', 'food', 'pop', 1], ['cut', 'wood+item', 'saw', 2], ['cut', 'soft+item', 'pop', 2], ['cut', 'plastic+item', 'saw', 2], ['cut', 'metal', 'spark', 0], ['cut', 'stone', 'spark', 0],
  ['fire', 'balloon', 'pop', 0], ['fire', 'ice', 'pop', 1], ['fire', 'house', 'scorch', 0], ['fire', 'car', 'scorch', 0], ['fire', 'lamp', 'on', 0], ['fire', 'food', 'burn', 1], ['fire', 'tree', 'burn', 2], ['fire', 'plant', 'burn', 1], ['fire', 'wood', 'burn', 1], ['fire', 'soft', 'burn', 1],
  ['water', 'burning', 'douse', 0], ['water', 'plant', 'grow', 2], ['water', 'hasmetal+device', 'spark', 0], ['water', 'car', 'wash', 0],
  ['shock', 'balloon', 'pop', 0], ['shock', 'lamp', 'toggle', 0], ['shock', 'device', 'toggle', 0], ['shock', 'gate', 'open', 0], ['shock', 'car', 'horn', 0], ['shock', 'item', 'push', 0],
  ['wind', 'burning', 'douse', 2], ['wind', 'light', 'push', 0], ['magnet', 'hasmetal+light', 'pull', 0], ['magnet', 'item', 'pull', 0],
  ['paint', 'item', 'paint', 0], ['paint', '*', 'blot', 0], ['grow', 'plant', 'grow', 0], ['boom', 'balloon', 'pop', 0], ['boom', 'tree', 'fell', 1], ['boom', 'light', 'push', 0],
  ['hit', 'balloon', 'pop', 0], ['hit', 'glass+item', 'break', 1], ['hit', 'gate', 'open', 0], ['hit', 'car', 'horn', 0], ['hit', 'device', 'push', 0], ['hit', 'light', 'push', 0], ['hit', 'item', 'shake', 0], ['hit', 'tree', 'shake', 0], ['hit', 'house', 'knock', 0], ['hit', '*', 'dust', 0],
];
// state: { burning }. Возвращает { do, need } или null
export function react(act, tags, state = {}) { const T = new Set(tags); if (state.burning) T.add('burning'); for (const [a, q, d, need] of RULES) if (a === act && (q === '*' || q.split('+').every(x => T.has(x)))) return { do: d, need }; return null; }
// Чем действует снаряд или предмет
export const actOf = (use, ammo) => { const f = ammo?.fx || use?.fx; if (use?.boom && use.boom !== 'salut') return 'boom'; return f === 'ogon' ? 'fire' : f === 'voda' ? 'water' : f === 'iskra' ? 'shock' : f === 'kraska' ? 'paint' : 'hit'; };
