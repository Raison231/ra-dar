// Картинки вещей рюкзака: трёхмерные снимки без фона (shot.js)
import { blockPic } from '../world/voxview.js';
import { MATS } from '../../engine/bag/index.js';
import { assetNode } from '../assets/node.js';
import { ic } from '../world/icons.js';
import { shot, cube, lump } from './shot.js';
const root = new URL('../items/img/', import.meta.url).href, esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`), M = new Map();
const own = g => ({ g, dispose() { g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); } });
const box = async m => { const u = blockPic(m), i = new Image(); i.src = u; await i.decode(); const c = cube(u); for (let k = 0; k < 20 && !c.material.map.image?.width; k++) await new Promise(r => setTimeout(r, 15)); return c; };
export function picker(W, again) {
  const C = new Map(), busy = new Set(); let t = 0; const soon = () => { clearTimeout(t); t = setTimeout(again, 60); };
  const assetOf = async e => { if (e.js) return JSON.parse(e.js); if (e.g) { const { make, gearOf } = await import('../../engine/items/index.js'); return (await make(gearOf(e.g)?.n || ''))?.asset; } if (e.a) return W.net.getAsset(e.a); if (e.key) return W.items?.assetOf ? W.items.assetOf(e) : (await import('../../engine/items/wonder.js')).wonder(e.key)?.asset; const o = e.t?.o; if (o?.a) return W.net.getAsset(o.a); if (o?.src) return (await import('../assets/library.js')).asset(o.src); return null; };
  // Узел для живого просмотра: { g, dispose } или null
  async function node(e) { if (e.k === 'block' || e.k === 'tool' && e.t.t === 'vox' && e.t.m) return own(await box(e.m || e.t.m)); if (e.k === 'mat') { const a = await MATS[e.m]?.art?.(); return a ? assetNode(a) : own(lump(MATS[e.m] || { c: 0x888888 })); } if (e.k === 'wear') return null; const a = await assetOf(e).catch(() => null); return a ? assetNode(a) : null; }
  async function far(e) { if (e.k === 'wear') return W.wear?.pic?.(e.code); if (e.k === 'block' || e.k === 'mat' || e.k === 'tool') { const k = 'bag:' + e.id; if (M.has(k)) return M.get(k); const n = await node(e); if (!n) return ''; const u = await shot(n.g, { size: 192 }); n.dispose(); M.set(k, u); return u; } const a = await assetOf(e); return a ? shot(a, { size: 192 }) : ''; }
  const flat = e => e.k === 'block' ? blockPic(e.m) : e.k === 'tool' && e.t.t === 'vox' && e.t.m ? blockPic(e.t.m) : e.k === 'thing' ? e.pic || '' : '', photo = e => e.k === 'tool' && e.t.t !== 'vox' ? e.pic || e.t.pic || e.full?.pic || '' : '';
  const url = e => { const p = photo(e); if (p) return p; if (C.has(e.id)) return C.get(e.id) || flat(e); if (!busy.has(e.id)) { busy.add(e.id); Promise.resolve().then(() => far(e)).then(u => { if (u || e.k !== 'wear' || W.wear) C.set(e.id, u || ''); }).catch(x => { console.warn('Рюкзак, картинка', e.n, x?.message); C.set(e.id, ''); }).finally(() => { busy.delete(e.id); soon(); }); } return e.g ? root + e.g + '.webp' : flat(e); };
  const html = e => { const u = url(e); return u ? `<img src="${esc(u)}" alt="" draggable="false">` : ic(e.t?.t === 'dig' ? 'dig' : e.t?.t === 'line' ? 'road' : e.t?.o?.k === 'gate' ? 'gate' : 'item'); };
  return { url, html, node, cover: e => photo(e) ? ' cv' : '', is3d: e => e.k !== 'wear' && !photo(e) };
}
