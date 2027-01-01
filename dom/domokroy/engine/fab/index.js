// Детали и платы на заказ: одна точка входа. Договор: /mnt/project-files/update-2027/fab.md
import { build as solid, KIND, nf } from './parts.js';
import { step, stl, dxf, flat } from './brep.js';
import { strength, dfm, options } from './check.js';
import { drawing, meta } from './draw.js';
import { makeBoard, drc, RULE } from './pcb.js';
import { gerbers, ipc356, bomRows, posRows, kicad, svg } from './gerber.js';
import { csv, lat } from '../export.js';
import { toPDF } from '../sheets.js';
import { zipSync, strToU8 as t8 } from '../../lib/fflate.js';
import { where as whereR, waysOf, letter, WAY } from './where.js';
export { KIND, options, drawing, meta, svg, WAY, letter, nf };
export { MAT, FITS, FIN } from './mats.js';
export const slug = s => lat(s || '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').toLowerCase().slice(0, 48) || 'detal';
const memo = new Map(), key = p => p.kind === 'mesh' ? null : JSON.stringify(p);
export function build(part) {
  const k = key(part); if (k && memo.has(k)) return memo.get(k); const R = part.kind === 'pcb' ? board(part) : solid(part); if (part.kind !== 'pcb') R.checks = [...strength(R), ...dfm(R)]; R.bad = R.checks.some(c => c.ok < 0); if (k) { memo.set(k, R); if (memo.size > 24) memo.delete(memo.keys().next().value); } return R;
}
function board(p) {
  const b = makeBoard(p), [, , w, h] = b.box, T = [...new Set(b.tracks.map(t => t.w))].sort((a, c) => a - c), I = Math.max(0, ...b.nets.map(n => n.a || 0));
  const R = { part: { q: 5, ...p }, board: b, size: [w, h, 1.6], kg: w * h * 1.6 * 1.9e-6, M: { n: 'FR-4, медь 35 мкм' }, warn: b.warn, holes: [], box: [[0, 0, 0], [w, h, 1.6]] };
  R.checks = [{ n: 'Соединения', v: b.bad.length ? `не развелось: ${b.bad.length}` : `${b.nets.length} цепей`, ok: b.bad.length ? -1 : 1, d: b.bad.length ? b.err.find(e => /не развелась|не соединена/.test(e)) : 'Все выводы соединены, проверено по готовым дорожкам' }, { n: 'Самый узкий зазор', v: `${nf(b.min)} мм`, ok: b.min < RULE.min - .001 ? -1 : 1, d: b.min < RULE.min - .001 ? 'Меньше нашей нормы 0,2 мм' : 'Обычные заводы делают от 0,10 мм' }, { n: 'Дорожки', v: T.map(v => nf(v)).join(', ') + ' мм', ok: I > 5 ? 0 : 1, d: I ? `Самая нагруженная цепь ${nf(I, 1)} А, нагрев дорожки до 10 °C` : 'Ширина с запасом для сигналов' }, { n: 'Пайка', v: `${b.pads.length} точек`, ok: 1, d: 'Все детали в отверстиях, паяется обычным паяльником' }, ...b.warn.map(s => ({ n: 'Обратите внимание', v: '', ok: 0, d: s })), ...b.q.filter(q => q.fp.guess).map(q => ({ n: `Посадочное место ${q.ref}`, v: 'типовое', ok: 0, d: `${q.n}: расположение выводов взято типовое. Приложите модуль к распечатке платы 1:1 до заказа` }))];
  R.facts = [['Размер', `${nf(w, 1)} × ${nf(h, 1)} мм`], ['Слоёв', '2'], ['Деталей', String(b.q.length)], ['Отверстий', String(b.pads.length + b.vias.length)], ['Толщина', '1,6 мм'], ['Минимум к заказу', 'обычно 5 шт.']]; return R;
}
// Плоский контур в DXF: рез, отверстия, линии гиба
export const flatDxf = R => dxf([{ l: 'CUT', loop: R.flat.outer }, ...R.flat.holes.map(loop => ({ l: 'HOLES', loop })), ...(R.flat.bends || []).map(q => ({ l: 'BEND', line: [q.x, -R.flat.w / 2, q.x, R.flat.w / 2] }))]);
let fonts; const b64 = async u => { const r = new Uint8Array(await (await fetch(u)).arrayBuffer()); let s = ''; for (let i = 0; i < r.length; i += 8192) s += String.fromCharCode(...r.subarray(i, i + 8192)); return btoa(s); };
export async function pdf(R) { if (!window.jspdf) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'lib/jspdf.umd.min.js'; s.onload = ok; s.onerror = () => no(Error('не загрузился модуль PDF')); document.head.append(s); }); fonts ||= await Promise.all([b64('lib/font.ttf'), b64('lib/font-Bold.ttf')]); const l = drawing(R); return new Uint8Array(toPDF(window.jspdf.jsPDF, fonts, l, meta(R, l)).output('arraybuffer')); }
// Что можно скачать: run() → строка или байты
export function files(part) {
  const R = part.board || part.S || part.raw ? part : build(part), p = R.part, n = slug(p.n), o = [], add = (id, name, t, about, run) => o.push({ id, name, n: t, about, run });
  if (p.kind === 'pcb') { const b = R.board, g = () => zipSync(Object.fromEntries(Object.entries(gerbers(b, n)).map(([k, v]) => [k, t8(v)]))); add('gerber', n + '-gerber.zip', 'Gerber для завода', 'слои меди, маска, шелкография, контур, сверловка: отправляют одним архивом', g); add('kicad', n + '.kicad_pcb', 'Плата для KiCad', 'открыть и поправить в бесплатной программе', () => kicad(b)); add('bom', n + '-detali.csv', 'Что припаять', 'список деталей с обозначениями', () => csv(bomRows(b))); add('pos', n + '-mesta.csv', 'Места установки', 'координаты для сборки на заводе', () => posRows(b).map(r => r.join(',')).join('\r\n')); add('test', n + '.d356', 'Список цепей IPC-D-356', 'для электроконтроля', () => ipc356(b)); add('svg', n + '-1na1.svg', 'Картинка платы 1:1', 'распечатать и примерить детали', () => svg(b, 0).replace('<svg ', `<svg width="${nf(b.box[2] + 4).replace(',', '.')}mm" height="${nf(b.box[3] + 4).replace(',', '.')}mm" `)); return o; }
  add('pdf', n + '-chertezh.pdf', 'Чертёж PDF', 'размеры, допуски, резьбы, требования', () => pdf(R)); if (R.S?.length) add('step', n + '.step', 'STEP', 'точная модель для станка и гибки', () => step(R.S, p.n)); if (R.flat) add('dxf', n + (R.flat.bends ? '-razvertka' : '') + '.dxf', 'DXF', R.flat.bends ? 'развёртка с линиями гиба для лазера' : 'контур для лазера или фрезера', () => flatDxf(R));
  if (p.kind !== 'bent') R.meshes.forEach((m, i) => add('stl' + (i || ''), `${n}${R.names ? '-' + R.names[i] : ''}.stl`, R.names ? `STL, ${i ? 'крышка' : 'основание'}` : 'STL', 'для 3D-печати и просмотра', () => stl(R.names && i ? turned(m.pos) : m.pos))); return o;
}
// Крышка ложится на стол лицом вниз
const turned = P => { const o = new Array(P.length); let mx = -1e9; for (let i = 2; i < P.length; i += 3) mx = Math.max(mx, P[i]); for (let i = 0; i < P.length; i += 3) { o[i] = P[i]; o[i + 1] = -P[i + 1]; o[i + 2] = mx - P[i + 2]; } return o; };
// Полный пакет для производства: файлы, письмо, проверка
export async function pack(part, at) { const R = part.S || part.raw || part.board ? part : build(part), z = {}; for (const f of files(R)) { const d = await f.run(); z[f.name] = typeof d === 'string' ? t8(d) : d; } const w = waysOf(R)[0]; z['ZAPROS.txt'] = t8('\ufeff' + letter(R, w, at) + '\r\n\r\n' + letter(R, w, at, 'en') + '\r\n'); z['PROVERKA.txt'] = t8('\ufeff' + R.checks.map(c => `${c.ok > 0 ? 'OK' : c.ok < 0 ? 'НЕЛЬЗЯ' : 'ВНИМАНИЕ'}  ${c.n}: ${c.v}. ${c.d || ''}`).join('\r\n') + '\r\n'); return { name: slug(R.part.n) + '-na-zavod.zip', data: zipSync(z) }; }
export const where = (part, S, at) => whereR(part.M ? part : build(part), S, at);
export { drc, flat };
