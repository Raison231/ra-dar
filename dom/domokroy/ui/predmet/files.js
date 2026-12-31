// Файлы предмета и сцены.
import * as C from './core.js';
import { toPDF } from '../../engine/sheets.js';
import { zipSync, strToU8 as t8 } from '../../lib/fflate.js';
const slug = s => C.lat(s || '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase() || 'predmet';
let fonts; const b64 = async u => { const r = new Uint8Array(await (await fetch(u)).arrayBuffer()); let s = ''; for (let i = 0; i < r.length; i += 8192) s += String.fromCharCode(...r.subarray(i, i + 8192)); return btoa(s); };
async function pdf(m) { if (!window.jspdf) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lib/jspdf.umd.min.js'; s.onload = ok; s.onerror = () => no(Error('не загрузился модуль PDF')); document.head.append(s); }); fonts ||= await Promise.all([b64('lib/font.ttf'), b64('lib/font-Bold.ttf')]); const l = C.drawings(m.B, m.N, m.LN); return new Uint8Array(toPDF(window.jspdf.jsPDF, fonts, l, { name: m.name, date: new Date().toLocaleDateString('ru-RU'), pages: l }).output('arraybuffer')); }
const dxfs = ({ B, N }) => { const z = {}; for (const n of N) n.sheets.forEach((s, i) => z[`listy/${C.lat(n.name).replace(/[^A-Za-z0-9]+/g, '-')}/list-${String(i + 1).padStart(2, '0')}.dxf`] = t8(C.sheetDxf(n, s))); for (const g of B.groups) if (g.kind === 'sheet') z[`detali/${C.lat(g.mark)}-x${g.n}.dxf`] = t8(C.partDxf(g)); return z; };
const csvs = ({ B, LN }) => Object.fromEntries([['1-detali', 'parts', B], ['2-otverstiya', 'drill', B], ['3-krepezh', 'hardware', B], ['4-raskroy-brusa', 'bars', LN], ['5-sborka', 'steps', B]].map(([n, k, a]) => [n + '.csv', t8(C.csv(C.rows[k](a)))]));
const pre = (d, o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [d + '/' + k, v])), objs = (m, n) => { const o = C.obj(m.B, n); return { [n + '.obj']: t8(o.obj), [n + '.mtl']: t8(o.mtl) }; };
const full = async m => { const n = slug(m.name); return { [n + '.step']: t8(C.step(m.B, m.name)), [n + '.stl']: C.stl(m.B.parts), 'proekt.json': t8(JSON.stringify(m.json, null, 1)), 'chertezhi.pdf': await pdf(m), ...objs(m, n), ...pre('chpu', dxfs(m)), ...pre('tablicy', csvs(m)) }; };
export async function make(k, m) { // m = {name, json, B, N, LN, each?: модели предметов сцены}
  const n = slug(m.name); switch (k) {
    case 'step': return [n + '.step', C.step(m.B, m.name)]; case 'stl': return [n + '.stl', C.stl(m.B.parts)]; case 'json': return [n + '.json', JSON.stringify(m.json, null, 1)]; case 'pdf': return [n + '-chertezhi.pdf', await pdf(m)]; case 'obj': return [n + '-obj.zip', zipSync(objs(m, n))]; case 'dxf': return [n + '-chpu.zip', zipSync(dxfs(m))]; case 'csv': return [n + '-tablicy.zip', zipSync(csvs(m))];
    case 'all': { const z = await full(m); if (m.each) { let i = 0; for (const e of m.each) Object.assign(z, pre(`predmety/${++i}-${slug(e.name)}${e.n > 1 ? `-x${e.n}` : ''}`, await full(e))); } return [n + '.zip', zipSync(z)]; } }
}
