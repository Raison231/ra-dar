// Реестр компонентов, приборов и драйверов. Одинаковый id заменяет прежний: библиотека важнее стартового набора.
import { parts as base } from './base.js';
export const PARTS = new Map(), DEVICES = new Map();
export const CATS = { mcu: 'Платы', power: 'Питание', sensor: 'Датчики', input: 'Кнопки и ввод', display: 'Экраны', light: 'Свет', sound: 'Звук', motor: 'Моторы', driver: 'Драйверы', radio: 'Связь', relay: 'Реле', passive: 'Мелочь', connector: 'Разъёмы', tool: 'Инструмент', other: 'Разное' };
const CARD = { buy: {}, el: { m: 'none' }, pins: [], size: [30, 8, 20], cat: 'other', about: '' };
// Как деталь выходит на крышку и что у неё светится: дополняет паспорта из библиотеки
const px = (n, f) => Array.from({ length: n }, (_, i) => f(i)), FACE = { 'oled-sh1106': { win: { w: 32, h: 17, z: -2 }, screen: [29.4, 14.7, -3] }, matrix1: { win: { w: 33, h: 33 }, screen: [32, 32, 0] }, 'tft-round': { screen: [32.4, 32.4, 0] }, 'ws-matrix64': { like: 'grid', win: { holes: px(64, i => [(i % 8 - 3.5) * 8, (Math.floor(i / 8) - 3.5) * 8]) } }, 'btn-arcade': { win: { d: 28 }, like: 'arcade' }, 'btn-metal': { win: { d: 16 } }, touch: { win: { d: 9 } }, 'ws-strip30': { like: 'strip' } };
export function addParts(L) { for (const p of L || []) { if (!p?.id || !p.n) continue; const q = { ...CARD, ...p }, F = FACE[p.id]; if (F) { for (const k in F) if (q[k] == null || k === 'like' || k === 'win') q[k] = F[k]; if (F.win && (!q.mount || q.mount === 'board')) q.mount = 'panel'; } if (q.like === 'strip' && q.mount === 'panel') { const n = q.p?.n || 30, w = q.size[0]; q.win = { holes: px(n, i => [+((i + .5) / n * w - w / 2).toFixed(1), 0]) }; } if (q.like === 'ring') { const n = q.p?.n || 12, r = q.size[0] / 2 - 3.5; q.win = { holes: px(n, i => { const a = i / n * 2 * Math.PI; return [+(r * Math.cos(a)).toFixed(1), +(r * Math.sin(a)).toFixed(1)]; }) }; } if (!q.kg) q.kg = Math.max(.001, q.size[0] * q.size[1] * q.size[2] * 1e-6 * .6); PARTS.set(p.id, q); } }
export function addDevices(L) { for (const d of L || []) if (d?.id) DEVICES.set(d.id, d); }
addParts(base);
// Незнакомая деталь не роняет прибор: вместо неё честная заглушка
export const part = t => PARTS.get(t) || { ...CARD, id: t, n: 'Неизвестная деталь ' + t, unknown: 1, kg: .01 };
export const pinOf = (t, id) => { const d = typeof t === 'string' ? part(t) : t; return d.pins.find(p => p.id === id); };
// Деталь прибора с её параметрами поверх базы
export const elOf = q => { const d = part(q.t), p = q.p || {}, e = { ...d.el }; if (e.m === 'resistor' && p.r) e.r = p.r; if (e.m === 'cap') { e.c = p.c ?? d.p?.c ?? e.c; } if (e.m === 'led' && (p.vf ?? d.p?.vf)) e.vf = p.vf ?? d.p.vf; if (e.m === 'fuse') e.i = p.a ?? d.p?.a ?? e.i; if (e.m === 'reg' && p.v) e.vout = p.v; if (e.perPx && p.n) { e.i = .02 * p.n; e.pk = .06 * p.n; } return e; };
export const nameOf = q => q.n || part(q.t).n;
