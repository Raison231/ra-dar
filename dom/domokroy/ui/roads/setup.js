// Подключение дорог к миру до его открытия. Точки X: update-2027/mir.md
import { KINDS, roadMods, tidyLot, ringOf, inside, areaOf } from '../../engine/roads/index.js';
import { ROADS } from '../../engine/world/objects.js';
import { View } from './view.js';
import { tools } from './tools.js';
import { section, list } from './catalog.js';
export function setup(X) {
  for (const [k, d] of Object.entries(KINDS)) ROADS[k] = { ...d, ...ROADS[k] };
  X.roads = { mods: () => [], draw(g) { (g.rv ||= new View(g)).sync(); } }; X.mods.push(roadMods);
  X.kinds.lot = { tidy: tidyLot, mods: () => null, at(o, x, z) { const P = ringOf(o); return inside(P, x, z) ? areaOf(P) : 0; } };
  Object.assign(X.tools, tools); X.secs.push(section); if (X.toolItems) X.src.rd = { list }; // поиск по каталогу: мир умеет брать x.tool()
}
