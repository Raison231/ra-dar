// Вещь: единый рецепт предмета, машины или загруженной модели для обмена между режимами. Договор: update-2027/veshchi.md
// Рецепт, а не сетка: из него на месте строится модель. Начало координат: середина по X и Z, низ на 0. Мм, Y вверх, перед +Z.
import { build as carBuild } from '../cars/build.js';
import { preset, PRESETS, TYPES } from '../cars/catalog.js';
import * as C from '../../ui/predmet/core.js';
import { unpackModel } from '../model3d.js';
export const KINDS = { items: 'Предметы', cars: 'Техника', mesh: '3D-модели' }, MAXB = 1.5e6;
const fin = (v, d = 0) => Number.isFinite(+v) && v !== null && v !== '' ? +v : d, txt = (s, d) => String(s ?? '').trim().slice(0, 80) || d, r0 = Math.round, D = Math.PI / 180;
const CARSKIP = ['pic', 'kind', 'thumb'];
// Последние сборки держим в памяти: одна и та же вещь строится один раз
const mem = new Map(), keep = (k, f, n = 12) => { if (mem.has(k)) { const v = mem.get(k); mem.delete(k); mem.set(k, v); return v; } const v = f(); mem.set(k, v); if (mem.size > n) mem.delete(mem.keys().next().value); return v; };
export const keyOf = a => a.kind + JSON.stringify(a.data);
export const carOf = a => keep(keyOf(a), () => carBuild(structuredClone(a.data)));
const rotY = (p, a) => { const c = Math.cos(a * D), s = Math.sin(a * D); return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c]; };
export const inItem = (it, p) => { const r = rotY(p, it.rot); return [r[0] + it.x, r[1] + it.y, r[2] + it.z]; };
// Предметы: [{it, b}] и общий габарит
export const itemsOf = a => keep(keyOf(a), () => { const S = new Map(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], L = a.data.items.map(it => { const k = JSON.stringify(it.spec); let b = S.get(k); if (!b) S.set(k, b = C.build(structuredClone(it.spec))); if (!b.stats.n) throw Error('В предмете нет деталей'); for (let m = 0; m < 8; m++) inItem(it, [0, 1, 2].map(i => b.box[m >> i & 1][i])).forEach((v, i) => { lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); }); return { it, b }; }); return { L, box: [lo, hi] }; });
export const meshOf = a => keep(a.data.mesh, () => unpackModel(a.data.mesh));
// Сдвиг из координат рецепта в координаты вещи
export function offset(a) { if (a.kind === 'mesh') return [0, 0, 0]; const b = a.kind === 'cars' ? carOf(a).box : itemsOf(a).box; return [-(b[0][0] + b[1][0]) / 2, -b[0][1], -(b[0][2] + b[1][2]) / 2]; }
const sizeOf = b => [0, 1, 2].map(i => r0(b[1][i] - b[0][i]));

// Проект режима → вещь. Бросает ошибку с понятным текстом, если собрать нельзя
export function toAsset(kind, data, { src = null, at = Date.now(), name } = {}) {
  const a = { v: 1, kind, name: '', size: [0, 0, 0], src: src || null, at: fin(at, 0), data: null, info: {} };
  if (kind === 'cars') { if (!TYPES[data?.type]) throw Error('Это не проект техники'); a.data = Object.fromEntries(Object.entries(data).filter(([k, v]) => !CARSKIP.includes(k) && v !== undefined)); const b = carOf(a); a.size = sizeOf(b.box); a.info = { kg: r0(b.m0), usd: r0(b.parts.reduce((s, p) => s + (p.man ? 0 : +p.usd || 0), 0) + b.ext.reduce((s, e) => s + (+e[2] || 0), 0)), parts: b.parts.filter(p => !p.man).length }; a.name = txt(name || data.name || PRESETS.find(p => p.id === data.preset)?.n, 'Машина'); }
  else if (kind === 'items') { const l = data?.items || (data?.parts ? [{ spec: data }] : []); if (!l.length) throw Error('В проекте нет предметов'); a.data = { items: l.slice(0, 60).map(i => ({ x: fin(i.x), y: fin(i.y), z: fin(i.z), rot: fin(i.rot), name: txt(i.name || i.spec?.name, 'Предмет'), spec: i.spec })) }; const q = itemsOf(a); a.size = sizeOf(q.box); a.info = { kg: Math.round(q.L.reduce((s, o) => s + o.b.stats.mass, 0) * 10) / 10, parts: q.L.reduce((s, o) => s + o.b.stats.n, 0) }; a.name = txt(name || data.name || l[0].name, 'Предмет'); }
  else if (kind === 'mesh') { if (typeof data?.mesh !== 'string') throw Error('В модели нет данных'); a.data = { mesh: data.mesh }; const m = meshOf(a), s = Array.isArray(data.s) && data.s.length === 3 && data.s.every(v => +v > 0) ? data.s.map(Number) : null; if (s) a.data.s = s; a.size = (s || m.size).map(r0); a.name = txt(name || m.name, 'Модель'); }
  else throw Error('Неизвестный вид вещи');
  if (!a.size.every(v => Number.isFinite(v) && v >= 0 && v < 2e5) || Math.max(...a.size) < 1) throw Error('Размеры вещи не читаются'); if (JSON.stringify(a.data).length > MAXB) throw Error('Вещь слишком подробная для проекта дома. Упростите модель'); a.data = structuredClone(a.data); return a;
}
// Чужие данные: либо рабочая вещь, либо null
export function checkAsset(x) { try { return toAsset(x.kind, x.data, { src: typeof x.src === 'string' ? x.src.slice(0, 80) : null, at: x.at, name: x.name }); } catch { return null; } }
// Готовые шаблоны: 'tpl:cars:klin'. Предметы подключает режим «Предметы», здесь только их вид по id
export function template(kind, id, items) { if (kind === 'cars') { if (!PRESETS.some(p => p.id === id)) throw Error('Такой машины нет'); return toAsset('cars', preset(id), { src: 'tpl:cars:' + id, at: 0 }); } const s = items?.(id); if (!s) throw Error('Такого предмета нет'); return toAsset('items', { items: [{ spec: s, name: s.name }], name: s.name }, { src: 'tpl:items:' + id, at: 0 }); }
// Запись «Обустройства» {t:'model', mid, n, s} и его models → вещь
export const fromInterior = (q, models) => toAsset('mesh', { mesh: models?.[q.mid], s: q.s }, { name: q.n });
