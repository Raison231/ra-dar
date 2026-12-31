// «Своя вещь»: то, чего нет в каталоге, приходит списком досок, листов и круглых стержней и проходит через тот же разбор, что и раздел «По фото».
import { build as make, MAT } from '../ui/predmet/core.js';
import { place, extent } from './geom.js';
export function custom(ctx, m) {
  if (!m.p.spec?.parts?.length) { ctx.warn('Своя вещь пока пустая'); return; }
  const b = make({ ...m.p.spec, name: m.name || m.p.spec.name || 'Своя вещь' }), cx = (b.box[0][0] + b.box[1][0]) / 2, cz = (b.box[0][2] + b.box[1][2]) / 2, H = b.box[1][1] - b.box[0][1];
  for (const p of b.parts) { const g = place({ ...p.g, loops: p.g.loops.map(l => l.map(q => [q[0], q[1]])) }, -cx, 0, -cz, 0), M = MAT[p.mat], L = p.name.match(/[А-ЯЁа-яё]/)?.[0].toUpperCase() || 'Д'; if (p.kind === 'fast') { ctx.add({ stage: 11, layer: 'frame', kind: 'vis', mat: 'steel', name: p.name, g }); continue; }
    const low = p.box[0][1] < 30, sheet = p.kind === 'sheet' && ['ply', 'osb'].includes(M.app), panel = p.kind === 'sheet' && !sheet, stage = p.mat === 'stone' && low ? 1 : p.box[0][1] > H * .72 && H > 1800 ? 7 : 3;
    if (p.kind === 'item') ctx.add({ stage: 11, layer: 'frame', kind: 'item', qty: 1, unit: 'шт', code: 'ПК', name: p.name + ', готовое изделие', mat: 'soft', price: 0, g });
    else if (panel) { const t = extent(g); if (['glass', 'polyc', 'metal', 'fabric', 'sip', 'shake'].includes(M.app)) ctx.add({ stage, layer: 'frame', kind: 'panel', code: 'С' + L, name: p.name, mat: M.app, g }); else if (M.app === 'conc') ctx.add({ stage, layer: 'frame', kind: 'pour', code: 'С' + L, name: p.name, mat: 'conc', g }); else ctx.add({ stage, layer: 'frame', kind: 'bar', code: 'С' + L, name: p.name + ', щит', mat: M.app === 'osb22' ? 'glulam' : M.app, sec: [Math.round(t[1] - t[0]), p.size[1]], L: p.size[0], shp: 1, g }); }
    else if (sheet) ctx.add({ stage, layer: 'frame', kind: 'sheet', code: 'С' + L, name: p.name, mat: M.app, cnc: false, g });
    else ctx.add({ stage, layer: 'frame', kind: 'bar', code: 'С' + L, name: p.name, mat: M.app, sec: p.sec.map(Math.round), round: p.round ? true : undefined, g }); }
  for (const h of b.hardware) ctx.item({ name: h.name, qty: h.n, unit: /м$/.test(h.name) ? 'м' : 'шт', price: 12, stage: 3, mat: 'screw' }); b.warn.slice(0, 4).forEach(w => ctx.warn(`${m.name || 'Своя вещь'}: ${w}`));
}
