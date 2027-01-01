// До открытия мира: адреса зданий и вещей, которые придумала система
import { X as R } from '../../engine/world/ext.js';
import '../../engine/gen/reg.js';
export function setup(X) { if (X !== R) Object.assign(X.src, { gen: R.src.gen, genb: R.src.genb }); }
