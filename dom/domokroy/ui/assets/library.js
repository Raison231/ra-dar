// «Мои вещи»: свои проекты и готовые шаблоны одним списком, окно выбора
import { store, kindOf, listOf } from '../store.js';
import { PRESETS } from '../../engine/cars/catalog.js';
import { KINDS, specOf } from '../predmet/kinds.js';
import { toAsset, template, KINDS as KN } from '../../engine/assets/format.js';
import { openSheet } from '../shell.js';
import { CSS } from './css.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safe = u => typeof u === 'string' && /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/.test(u) ? u : '', root = new URL('../../', import.meta.url).href;
export const css = () => { if (!document.querySelector('#asCss')) { const s = document.createElement('style'); s.id = 'asCss'; s.textContent = CSS; document.head.append(s); } };
const spec = id => { const k = KINDS.find(q => q.id === id); return k && specOf(k); }, full = (k, d) => k === 'cars' ? !!d?.type : !!d?.items?.length;
// [{ref, kind, name, own, at, pic}]: сначала свои, новые сверху
export function library({ kinds = ['cars', 'items'] } = {}) {
  const o = []; for (const k of kinds) if (k !== 'mesh') o.push(...listOf(k).filter(p => full(k, p.data)).map(p => ({ ref: p.id, kind: k, name: p.name || p.data.name || 'Без названия', own: 1, at: p.at, pic: safe(p.data.pic || p.data.thumb) || (k === 'cars' && PRESETS.some(q => q.id === p.data.preset) ? `${root}thumbs/cars/p-${p.data.preset}.webp` : '') }))); o.sort((a, b) => b.at - a.at);
  if (kinds.includes('cars')) o.push(...PRESETS.map(p => ({ ref: 'tpl:cars:' + p.id, kind: 'cars', name: p.n, why: p.why || p.d || '', own: 0, at: 0, pic: `${root}thumbs/cars/p-${p.id}.webp` }))); if (kinds.includes('items')) o.push(...KINDS.map(k => ({ ref: 'tpl:items:' + k.id, kind: 'items', name: k.name, why: k.why || '', own: 0, at: 0, pic: `${root}ui/predmet/img/${k.id}.webp` }))); return o;
}
export function asset(ref) { const m = /^tpl:(cars|items):(.+)$/.exec(ref); if (m) return template(m[1], m[2], spec); const p = store.list.find(q => q.id === ref); if (!p) throw Error('Этого проекта уже нет'); return toAsset(kindOf(p.data), p.data, { src: p.id, at: p.at, name: p.name }); }
export async function fromFile(f) { const { readModel, packModel } = await import('../../engine/model3d.js'), m = await readModel(f); return toAsset('mesh', { mesh: packModel(m, { tris: 6000 }) }, { name: m.name }); }
export const tile = (q, x = '') => `<button class="tile" data-ref="${esc(q.ref)}" ${x}><span class="pic">${q.pic ? `<img src="${esc(q.pic)}" alt="" loading="lazy">` : '<i class="as-no"></i>'}</span><b>${esc(q.name)}</b></button>`;
// Окно выбора. Возвращает вещь или null
export function pickThing({ kinds = ['cars', 'items', 'mesh'], title = 'Мои вещи' } = {}) {
  css(); return new Promise(done => {
    let out = null, tab = 'all', q = ''; const T = [['all', 'Все'], ['own', 'Мои'], ...kinds.filter(k => k !== 'mesh').map(k => [k, KN[k]])];
    const s = openSheet(`<div class="as-p"><h2>${esc(title)}</h2><input type="search" placeholder="Найти вещь" aria-label="Найти вещь"><div class="seg">${T.map(([k, n]) => `<button data-t="${k}">${n}</button>`).join('')}</div><div class="as-g"></div>${kinds.includes('mesh') ? '<label class="btn">Загрузить 3D-модель: STL, OBJ, GLB<input type="file" accept=".stl,.obj,.glb,.gltf" hidden></label>' : ''}<p class="note" role="status"></p></div>`, { label: title, onClose: () => done(out) }), $ = c => s.el.querySelector(c), say = t => $('[role=status]').textContent = t;
    const paint = () => { s.el.querySelectorAll('[data-t]').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === tab)); const L = library({ kinds }).filter(x => (tab === 'all' || tab === 'own' && x.own || x.kind === tab) && x.name.toLowerCase().includes(q)); $('.as-g').innerHTML = L.map(x => tile(x)).join('') || `<p class="note">${tab === 'own' ? 'Здесь появятся машины и предметы, которые вы соберёте.' : 'Ничего не нашлось.'}</p>`; };
    s.el.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.t) { tab = b.dataset.t; paint(); } if (b.dataset.ref) { say('Собираю…'); setTimeout(() => { try { out = asset(b.dataset.ref); s.close(); } catch (x) { say(x.message); } }, 30); } });
    $('input[type=search]').addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); paint(); }); $('input[type=file]')?.addEventListener('change', async e => { const f = e.target.files[0]; if (!f) return; say('Читаю модель…'); try { out = await fromFile(f); s.close(); } catch (x) { say('Модель не открылась: ' + x.message); } }); paint();
  });
}
