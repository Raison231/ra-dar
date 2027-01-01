// До открытия мира: сто вещей становятся обычными вещами двора. Их ставят, крутят, копируют и сажают областью так же, как остальные.
import { ITEMS } from '../../engine/yard/catalog.js';
import * as PH from '../../engine/physics/shape.js';
import { PROPS, ALL, GROUPS, entry } from '../../engine/props/list.js';
import { SETS } from '../../engine/props/sets.js';
import { net as setTool } from './set.js';
import { flat } from './models.js';
import './plants.js';
const ready = id => ITEMS[id]?.prop === 1;
// Описания нужны и карте района, и проверкам без картинок: кладём сразу при загрузке модуля
for (const d of ALL) if (!ITEMS[d.id]) ITEMS[d.id] = entry(d);
const cut = async () => { // один лист картинок режем на плитки; нет листа: каталог покажет значок
  try { const im = new Image(); im.src = new URL('./sheet.webp', import.meta.url).href; await im.decode(); const N = 12, s = im.width / N, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d'), L = [...ALL, ...SETS]; for (let i = 0; i < L.length; i++) { x.clearRect(0, 0, s, s); x.drawImage(im, i % N * s, Math.floor(i / N) * s, s, s, 0, 0, s, s); const u = c.toDataURL('image/webp', .9); L[i].pic = u; if (ready(L[i].id)) ITEMS[L[i].id].pic = u; if (i % 12 === 11) await new Promise(r => setTimeout(r)); } } catch (e) { console.warn('Картинки вещей', e.message); }
};
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="10" r="7"/><path d="M12 3v14M5 10h14M7.500 5.500l9 9M16.500 5.500l-9 9M8 21l4-7 4 7"/></svg>';
export function setup(X) {
  for (const d of ALL) { if (!ready(d.id)) continue; const b = d.u?.k === 'pet' ? [] : d.b; if (d.kg && PH.MORE) PH.MORE[d.id] = { kg: d.kg, boxes: b }; if (!d.plant) X.items[d.id] = () => flat(d.id); }
  // Препятствия: у одних вещей столбы, у других ничего, шлагбаум закрыт, пока не поднят
  const sh = X.shape; X.shape = o => { const d = o.k === 'prop' && PROPS[o.t]; if (!d || d.plant) return sh ? sh(o) : null; if (d.u?.k === 'pet') return []; const B = d.b || [[-d.w[0] / 2, 0, -d.w[1] / 2, d.w[0] / 2, d.h, d.w[1] / 2]]; return d.shut && !o.u_on ? [...B, ...d.shut] : B; };
  X.tools.pset = setTool(X);
  let g = 'sets'; const tiles = ct => g === 'sets' ? SETS.map(s => ({ set: s.id, n: s.n, pic: s.pic })) : ALL.filter(d => d.g === g && ready(d.id)).map(d => ({ y: d.id, n: d.n, pic: d.pic }));
  X.secs.push({ id: 'props', n: 'Сто вещей', icon: ICON, after: 'item',
    html(ct) { ct.L = tiles(ct); return `<div class="mr-sub"><button data-pg="sets" aria-pressed="${g === 'sets'}">Готовые наборы</button>${GROUPS.map(([k, n]) => `<button data-pg="${k}" aria-pressed="${g === k}">${n}</button>`).join('')}</div><div class="mr-tl">${ct.L.map((x, i) => x.set ? `<button class="mr-t" data-ps="${x.set}" aria-pressed="${ct.C.t?.tk === 'set:' + x.set}"><i>${x.pic ? `<img src="${esc(x.pic)}" alt="">` : ''}</i><b>${esc(x.n)}</b></button>` : ct.tile(x, i)).join('')}</div>`; },
    click(d, ct) { if (d.pg) { g = d.pg; if (ct.C.t) ct.C.set(null); return 1; } if (d.ps) { const s = SETS.find(q => q.id === d.ps), tk = 'set:' + s.id; if (ct.C.t?.tk === tk) ct.C.set(null); else ct.W.pick({ t: 'pset', set: s.id, n: s.n, tk, r: 0 }); return 1; } return null; }, open() { /* раздел помнит вкладку */ } });
  // Поиск по каталогу и просьбы словами находят новые вещи
  const src = X.src.props ||= { list: () => src.shut?.() ? [] : ALL.filter(d => ready(d.id) && !d.plant).map(d => ({ y: d.id, n: d.n, d: GROUPS.find(q => q[0] === d.g)?.[1], pic: d.pic })) };
  cut();
}
