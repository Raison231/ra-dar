// Приборы: всё, что нужно другим режимам. Договор: update-2027/pribory.md. Без three.js и страницы.
import BUILT from './built.js';
import { PARTS, DEVICES, CATS, part, pinOf, elOf, nameOf, addParts, addDevices } from './registry.js';
import { DRIVERS, addDrivers, drvOf, sigOf } from './drivers.js';
import { autowire, nets, Net, trace, driveOf } from './wire.js';
import { layout, boxOf, sizeOf, placeOf } from './layout.js';
import { compile } from './logic.js';
import { codes as codes0 } from './code.js';
import { check, power } from './check.js';
import { guide, bom, total, aliUrl } from './guide.js';
import { mesh, bodyParts, wires3, cableLen } from './mesh.js';
import { seeds } from './seeds.js';
addDevices(seeds);
// Библиотека подключается, когда готова; без неё работает стартовый набор
export const ready = import('./library/index.js').then(m => { addDrivers(m.drivers); addParts(m.parts); addDevices(m.devices); return true; }).catch(e => { if (!/fetch|find|load|import/i.test(String(e))) console.error(e); return false; });
const KEEP = ['v', 'kind', 'id', 'name', 'about', 'cat', 'tags', 'level', 'place', 'power', 'rig', 'logic', 'code', 'libs', 'does', 'steps', 'tips', 'size', 'src', 'said', 'guess', 'color'];
// Рецепт: только то, что выбрал человек. Всё остальное допишется снова
export function recipe(dev) { const o = {}; for (const k of KEEP) if (dev[k] !== undefined) o[k] = dev[k]; o.parts = dev.parts.filter(p => !p.auto).map(p => { const { auto, ...q } = p; if (!q.fix) { delete q.at; delete q.rot; } return q; }); const w = (dev.wires || []).filter(x => !x.auto); if (w.length) o.wires = w.map(({ amp, ...x }) => x); if (dev.own) { o.body = dev.own.body; if (dev.own.moves) o.moves = dev.own.moves; o.own = dev.own; } return o; }
export function complete(src) {
  const own = src.own || (src.body && src.body !== 'auto' && !src.body.case || src.moves?.length && !src.rig ? { body: src.body, ...(src.moves ? { moves: src.moves } : {}) } : null), s = { ...src, parts: src.parts.map(p => p.at && !p.auto && !src.done ? { ...p, fix: 1 } : { ...p }) }; if (own) { s.body = own.body; s.moves = own.moves; } else { delete s.body; delete s.moves; } for (const p of s.parts) if (!p.fix && src.done) { delete p.at; delete p.rot; }
  const d = layout(autowire(s)); d.v = 1; d.kind = 'device'; d.done = 1; if (own) d.own = own; if (d.color && d.body?.parts) for (const b of d.body.parts) if (d.color[b.id] != null) b.paint = d.color[b.id]; for (const { w, pts } of wires3(d)) w.mm = Math.round(cableLen(pts) * 1.15 + 30); return d;
}
// Тот же прибор на другой плате: выводы подберутся заново
export function rewire(dev, t) { const r = recipe(dev), u = r.parts.find(p => part(p.t).drv === 'mcu') || null, a = dev.parts.find(p => part(p.t).drv === 'mcu'); if (!a || a.t === t) return null; if (u) u.t = t; else r.parts.unshift({ id: a.id, t }); if (r.wires) r.wires = r.wires.filter(w => !w.a.startsWith(a.id + '.') && !w.b.startsWith(a.id + '.')); const d = autowire(r); return d.notes.some(n => n.lvl === 'bad') || (d.logic?.panel?.length && !part(t).wifi) ? null : d; }
export const codes = (dev, all = true) => { const L = all ? ['uno-r3', 'nano', 'esp32', 'pico-w'] : []; L.rewire = rewire; if (dev.parts.some(p => p.t === 'esp32cam')) L.length = 0; return codes0(dev, L).map(c => c.lang === 'ino' && BUILT[hash(c.s)] ? { ...c, built: BUILT[hash(c.s)] } : c).filter(c => !(c.alt && c.built?.[0] > 100)); };
// Отпечаток программы: по нему видно, что именно этот текст собран компилятором
export const hash = s => { let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0, c; i < s.length; i++) { c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); } a = Math.imul(a ^ a >>> 16, 2246822507) ^ Math.imul(b ^ b >>> 13, 3266489909); b = Math.imul(b ^ b >>> 16, 2246822507) ^ Math.imul(a ^ a >>> 13, 3266489909); return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36); };
export { PARTS, DEVICES, CATS, DRIVERS, part, pinOf, elOf, nameOf, addParts, addDevices, drvOf, sigOf, nets, Net, trace, driveOf, boxOf, sizeOf, placeOf, compile, check, power, guide, bom, total, aliUrl, mesh, bodyParts, autowire, layout };
export { toThing } from './thing.js';
export { make, rework, find, addPart, dropPart } from './make.js';
