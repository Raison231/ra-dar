// Адреса системы в общем реестре: 'tpl:gen:…' вещи, 'tpl:genb:…' здания. Рецепт по адресу у всех игроков одинаков.
import { X } from '../world/ext.js';
import * as MI from './made.js';
import * as MB from './builds.js';
import { lakeKind, fromArea } from './lake.js';
export const list = k => k === 'house' ? MB.BUILDS.map(b => ({ src: 'tpl:genb:' + b.id, n: b.n, d: b.d, g: b.g })) : k === 'items' ? MI.MADE.map(m => ({ src: 'tpl:gen:' + m.id, n: m.n, g: m.g })) : [];
X.src.gen ||= { k: 'item', recipe: MI.recipe, size: MI.sizeOf, name: MI.nameOf, list: () => list('items') };
X.src.genb ||= { k: 'house', recipe: MB.recipe, size: MB.sizeOf, name: MB.nameOf, list: () => list('house') };
X.kinds.lake ||= { ...lakeKind }; X.pond ||= fromArea; // пруд участка показываем озером с живым берегом
