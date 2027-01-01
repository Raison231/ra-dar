// Деревья, фонари, дорожки, пруды и заборы мира. Рисует готовый слой «Участка», здесь только земля мира и перевод единиц.
import * as T from '../../lib/three.module.min.js';
import { Layer } from '../yard/layer.js';
import { norm } from '../../engine/yard/yard.js';
import { LINES } from '../../engine/yard/catalog.js';
import { decor } from '../yard/decor.js';
import { X, partsOf } from '../../engine/world/ext.js';
// Форма вещи: соседние модули добавляют свои через X.items, собираем при первой надобности
const done = new Set(); export const form = t => { const g = decor(t); if (X.items[t] && !done.has(t)) { done.add(t); try { const q = X.items[t](); for (const k in g) { g[k].dispose?.(); delete g[k]; } Object.assign(g, q); } catch (e) { console.error('Вещь ' + t, e); } } return g; };
const M = 1000, DG = 180 / Math.PI, mm = v => Math.round(v * M);
export class Props extends Layer {
  constructor(S) {
    super({ env: { place() {}, light() {}, h: (x, z) => S.land.h(x, z), gm: { uuid: '0' }, q: { season: S.land.p.season || 'summer', sky: 'clear' }, night: 0, snowy: false, gs: null }, cam: S.camera, c: { target: S.focus, addEventListener() {} }, r: S.renderer, s: S.scene, hemi: S.sky.hemi, sun: S.sky.sun, dirty: 0 });
    this.S = S; this.P = { yard: 1 }; this.B = null; this.pinned = new Map(); this.y = { ...norm(null), items: [], paths: [], areas: [] }; S.scene.add(this.root);
  }
  get on() { return true; }
  gy(x, z) { return this.S.land.h(x, z); }
  own() { return this.y; }
  top(x, z) { return this.pinned.get(x + ':' + z) ?? super.top(x, z); }
  mask() {} shade() {} extent() {} moon() {} storm() {}
  // Одна вещь двора своим узлом: её двигает физика
  single(o) { const g = new T.Group(); for (const [b, q] of Object.entries(form(o.t))) { const m = new T.InstancedMesh(q, this.mat(b.startsWith('leaf:') ? 'leafs:' + b.slice(5) : b), 1); m.setMatrixAt(0, new T.Matrix4()); m.setColorAt(0, new T.Color(o.c ?? 0xffffff)); m.frustumCulled = false; m.castShadow = !['glass', 'net', 'fire', 'glow', 'water', 'fall', 'bulb'].includes(b); m.receiveShadow = b !== 'fire'; g.add(m); } return g; }
  // Всё из мира заново; слой сам сравнит и пересоберёт только то, что изменилось
  refresh(objects, v) {
    const items = [], paths = [], areas = []; this.pinned.clear();
    for (const o of objects.flatMap(o => partsOf(o, this.S.land) || [o])) { if (o.k === 'prop') { if (X.items[o.t]) form(o.t); const i = { id: o.id, k: o.t, x: mm(o.p[0]), z: mm(o.p[2]), r: (o.r || 0) * DG, s: o.s || 1, ...(o.c != null ? { c: o.c } : {}) }; if (o.pin) this.pinned.set(i.x + ':' + i.z, mm(o.p[1])); items.push(i); } else if (o.k === 'line' && LINES[o.t]) paths.push({ id: o.id, k: o.t, w: mm(o.w || (LINES[o.t].w || 1200) / M), pts: o.pts.map(q => [mm(q[0]), mm(q[1])]), ...(o.lamps ? { lamps: o.lamps, gap: mm(o.gap || 4) } : {}), ...(o.h ? { h: mm(o.h) } : {}), ...(o.sharp ? { straight: 1 } : {}), ...(o.edge ? { edge: 1 } : {}) }); else if (o.k === 'area') areas.push({ id: o.id, k: o.t, x: mm(o.p[0]), z: mm(o.p[2]), w: mm(o.w), l: mm(o.l), r: (o.r || 0) * DG, sh: o.sh || 'rect' }); }
    Object.assign(this.y, { items, paths, areas }); this.V.env.gm.uuid = String(v) + [...this.pinned.values()].join(); this.sync();
  }
  daylight(night, wx, snowy) { const E = this.V.env; E.night = Math.round(night * 20) / 20; E.q.sky = { clear: 'clear', cloud: 'clouds', rain: 'rain', snow: 'snow', fog: 'fog' }[wx] || 'clear'; E.snowy = snowy; }
  dispose() { for (const k of ['gItems', 'gLines', 'gAreas', 'gLight', 'gFx', 'gSel']) this.drop(this[k]); this.root.removeFromParent(); for (const k in this.M) this.M[k].dispose?.(); }
}
