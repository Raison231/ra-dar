// Виды «soil» и «grove» для мира и для фоновых расчётов. Без three.js
import { X } from '../world/ext.js';
import { ITEMS } from '../yard/catalog.js';
import { soilMods, soilParts, soilTidy, have } from './soil.js';
import { groveParts, groveTidy, depth, area, box } from './grove.js';
import './items.js';
have.fn = t => !!ITEMS[t];
// В окне мира лес земли не занимает, в фоновом расчёте районов занимает: дома в лес не ставим
const page = typeof document !== 'undefined'; let objects = null; export const bind = m => { objects = m; };
export const kinds = {
  soil: { tidy: soilTidy, mods: soilMods, parts: soilParts, at: () => 0 },
  grove: { tidy: groveTidy, parts: (o, land) => groveParts(o, land, objects), mods: o => page ? null : { id: o.id, o: 5, at: 0, key: JSON.stringify([o.pts, o.w]), b: box(o), f: null, free: (x, z) => depth(o, x, z) > 0 }, at: (o, x, z) => depth(o, x, z) > 0 ? area(o) + 400 : 0 },
};
Object.assign(X.kinds, kinds);
