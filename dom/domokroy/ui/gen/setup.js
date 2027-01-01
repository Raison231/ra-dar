// До открытия мира: адреса зданий и вещей, которые придумала система
import { X as R } from '../../engine/world/ext.js';
import '../../engine/gen/reg.js';
import { view } from './lake.js';
export function setup(X) { Object.assign(R.kinds.lake, { set: view.set.bind(view), cut: view.cut.bind(view) }); X.kinds.lake = R.kinds.lake; X.pond = R.pond; if (X !== R) Object.assign(X.src, { gen: R.src.gen, genb: R.src.genb }); }
