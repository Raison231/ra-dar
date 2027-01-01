// Карточка детали техники для общей шторки: данные считает движок, здесь живая модель, правка машины и файлы.
import { registerDetails, openDetail, refreshDetail, hasDetails } from '../detail.js';
import { card, apply } from '../../engine/cars/card.js';
import { MAT, Mats } from './mats.js';
import { mini } from './rig.js';
import { stl } from './files.js';
const col = h => parseInt(String(h).slice(1), 16), kn = v => String(+(+v).toFixed(2)).replace('.', ','), N0 = v => Math.round(v).toLocaleString('ru-RU');
let H, rig = null, M, inside = true;
const show = (B, parts, o) => { rig?.dispose(); rig = null; const m = H.mats() || (M ||= new Mats()); if (!parts.length) return {}; const r = rig = mini(B, parts, m, o); return { model: () => r.g, animate: r.moving || r.inner ? (_, t) => r.act(t) : undefined }; };
// h: { B, P, D, M, mats, change, show(mark), one(mark), save(name, data), mods }
export function init(h) {
  if (H) { H = h; return; } H = h;
  registerDetails('cars', mark => { const B = H.B(); if (!B) return null; if (mark.startsWith('М-')) return modCard(B, mark);
    const p = B.parts.find(q => q.mark === mark), c = card(B, mark, { R: H.D.R, rows: H.D.raw, money: H.M }); if (!c) return null; delete c.part; if (!p) return c;
    const eng = p.m.some(s => s.in), nm = p.n, key = p.key; Object.assign(c, show(B, [p], { inside: eng && inside }));
    if (c.materials) c.materials.list = c.materials.list.map(q => { const l = MAT[q.lookId]; return { ...q, use: undefined, look: l && { color: l[0], rough: l[1], metal: l[2] } }; });
    const put = (o, v) => { const d = H.P(), next = apply({ ...d }, mark, o, v, B), diff = {}; for (const k of new Set([...Object.keys(d), ...Object.keys(next)])) if (d[k] !== next[k]) diff[k] = next[k]; H.change(diff); const q = H.B().parts.find(x => x.mark === mark); if (!q || q.key !== key || q.n !== nm) { const a = H.B().parts.find(x => x.n === nm) || H.B().parts.find(x => x.key === key); if (a && a.mark !== mark) setTimeout(() => openDetail('cars', a.mark)); } };
    c.onMaterial = v => put('mat', v); c.onOption = (o, v) => { if (o === 'ui:in') inside = v; else put(o, v); };
    if (eng) c.options = [{ id: 'ui:in', label: 'Показать, что внутри', type: 'check', value: inside }, ...(c.options || [])];
    c.files = [{ name: 'Модель STL', run: () => H.save(`detal-${p.i}.stl`, stl(merge(p))) }, ...(p.flat ? [{ name: 'Раскрой DXF', run: () => H.one(mark) }] : []), ...(['print', 'panel'].includes(p.k) ? [{ name: 'Для принтера, по кускам', run: () => H.one(mark) }] : [])];
    const mod = H.D.mods.find(m => m.rows.some(r => r.mark === mark)); c.actions = [{ label: 'Показать в машине', main: 1, close: 1, run: () => H.show(mark) }, ...(mod ? [{ label: 'Узел целиком: ' + mod.n.toLowerCase(), run: () => openDetail('cars', mod.mark) }] : [])];
    if (['tube', 'plate', 'weld', 'turn', 'print', 'panel'].includes(p.k)) c.actions.push({ label: 'Сделать на заказ', close: 1, run: () => Promise.all([import('../fab/open.js'), import('../../engine/fab/adapt.js')]).then(([o, a]) => o.openFab(a.ofCar(p, { q: c.qty || 1, mat: c.materials?.cur, from: document.querySelector('#projName')?.textContent.trim() }), { from: '' })).catch(e => console.error(e)) }); return c; });
}
function merge(p) { const v = [], f = []; for (const s of p.m) { if (s.in) continue; const n = v.length / 3; for (const x of s.m.v) v.push(x); for (const i of s.m.f) f.push(i + n); } return { v, f }; }
// Готовый узел: все детали вместе, цена собранным и по частям
function modCard(B, mark) {
  const m = H.D.mods.find(q => q.mark === mark); if (!m) return null; const ps = m.rows.flatMap(r => r.parts), don = m.rows.length - m.pay.length;
  return { title: m.n, mark, sub: 'Готовый узел', facts: [['Собранным', H.M(m.usd)], ['Деталями', H.M(m.parts)], ['Деталей', `${m.q} шт.`], ['Масса', kn(ps.reduce((s, p) => s + p.kg, 0)) + ' кг'], ['Сборка своими руками', `около ${m.h} ч`], ['В закупке сейчас', m.on ? 'одной строкой' : 'по деталям']], ...show(B, ps),
    options: [{ id: 'mod', label: 'Как покупаем', type: 'seg', value: m.on ? '1' : '0', list: [['0', 'По деталям'], ['1', 'Собранным узлом']] }], onOption: (_, v) => H.change({ mod: { ...H.P().mod, [m.id]: v === '1' ? 1 : 0 } }),
    joins: m.rows.map(r => ({ mark: r.mark, name: r.n, how: `${r.q} шт.${r.k === 'donor' ? ', приходит с донором' : ''}` })), buy: { price: H.M(m.usd), note: `${m.d}${don ? ` Ещё ${don} поз. уже приходят с донором.` : ''} Цена собранного узла расчётная: детали и ${m.h} ч работы, уточните у мастера.`, links: m.links }, actions: [{ label: 'Показать в машине', main: 1, close: 1, run: () => H.show(mark) }] };
}
export { openDetail, refreshDetail };
