// Точки подключения мира для соседних модулей. Описание: update-2027/mir.md, «Точки подключения»
export const X = {
  kinds: {},    // вид объекта: { tidy(o), mods(o, land), set(S, o, was), cut(S, o), at(o, x, z), boxes(o, S, box) }
  mods: [],     // (objects, land) → [правка земли] поверх остальных
  roads: null,  // { mods(lines, land), draw(ground, lines), at(x, z) } вместо обычных дорог
  tools: {},    // имя t: { hover(h, C), use(h, C), down(h, C), up(h, C), clear(C), turn(C), pop(C), tip(W), card(t, W), act(a, C) }
  secs: [],     // раздел каталога: { id, n, icon, after, html(ct), click(data, ct, button), open(ct) }
  src: {},      // tpl:<вид>:<id>: { k, recipe(id), size(id), name(id), list() }
  shape: null,  // (o) → [[x0, y0, z0, x1, y1, z1], …] | null: вещь по деталям, метры, в осях вещи, ноль в середине низа
  mass: null,   // (o) → кг, если вещь можно сдвинуть, иначе 0
  toolItems: 1, // плитка каталога может нести tool() → инструмент; X.src.<k> = { list } отдаёт такие плитки в поиск
  items: {},    // новые вещи двора: id → () => { материал: геометрия в метрах }; описание кладите в ITEMS участка
  sync: []      // (W) → строка или число: что ещё сравнивать у игроков
};
const PRE = ['../../ui/roads/setup.js', '../../ui/gen/setup.js', '../../ui/physics/setup.js', '../../ui/props/setup.js', '../../ui/brush/setup.js']; let once = null;
// Вещи внутри одного объекта (лес, россыпь камней): X.kinds.<k>.parts(o, land) → [{ t, p, r, s, c, pin }]. Считаем один раз на рельеф
const PC = new WeakMap(); export const partsOf = (o, land) => { const f = X.kinds[o.k]?.parts; if (!f) return null; const c = PC.get(o); if (c && c.v === land.vh) return c.L; const L = (f(o, land) || []).map((q, i) => ({ r: 0, ...q, k: 'prop', id: o.id + '/' + (q.i ?? i), of: o.id })); PC.set(o, { v: land.vh, L }); return L; };
export const load = () => once ||= (async () => { for (const r of await Promise.allSettled(PRE.map(p => import(p)))) if (r.status === 'fulfilled') try { r.value.setup?.(X); } catch (e) { console.error('Мир, подключение', e); } else if (!/Failed to fetch|import|404|Cannot find/i.test(r.reason?.message)) console.error('Мир, подключение', r.reason); return X; })();
