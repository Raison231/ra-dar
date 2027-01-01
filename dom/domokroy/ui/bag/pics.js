// Картинки вещей рюкзака
import { blockPic } from '../world/voxview.js';
import { MATS } from '../../engine/bag/index.js';
import { ic } from '../world/icons.js';
const M = new Map(), hex = c => '#' + (c >>> 0).toString(16).padStart(6, '0'), mix = (c, k) => hex([16, 8, 0].reduce((a, s) => a | Math.max(0, Math.min(255, Math.round((c >> s & 255) * k))) << s, 0)), root = new URL('../items/img/', import.meta.url).href;
// Ископаемое: комок земли или гранёный камень своего цвета
export function matPic(m) { if (M.has(m)) return M.get(m); const d = MATS[m] || { c: 0x888888 }, c = document.createElement('canvas'); c.width = c.height = 96; const g = c.getContext('2d'), P = d.ore ? [[48, 14], [80, 34], [76, 70], [46, 84], [18, 66], [20, 32]] : [[30, 30], [56, 22], [80, 42], [82, 68], [50, 80], [16, 70], [14, 46]], o = d.ore ? [46, 46] : [46, 50]; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; g.fillStyle = mix(d.c, [1.25, 1, .72, .6, .78, 1.1, 1.18][i]); g.beginPath(); g.moveTo(...o); g.lineTo(...p); g.lineTo(...q); g.closePath(); g.fill(); g.strokeStyle = g.fillStyle; g.stroke(); }); if (d.ore) { g.fillStyle = '#ffffffb0'; g.beginPath(); g.moveTo(40, 24); g.lineTo(50, 21); g.lineTo(44, 36); g.fill(); } const u = c.toDataURL(); M.set(m, u); return u; }
const esc = s => String(s).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
// → адрес, null (ещё делаем) или '' (картинки нет)
export function picker(W, again) {
  const C = new Map(), busy = new Set(); let t = 0; const soon = () => { clearTimeout(t); t = setTimeout(again, 60); };
  async function far(e) { if (e.k === 'wear') return W.wear?.pic?.(e.code); if (W.items?.pic) return W.items.pic(e); const { thumb } = await import('../assets/node.js'), a = e.js ? JSON.parse(e.js) : e.a ? await W.net.getAsset(e.a) : e.key ? (await import('../../engine/items/wonder.js')).wonder(e.key).asset : null; return a && thumb(a, 160, 108); }
  const url = e => { if (e.k === 'block') return blockPic(e.m); if (e.k === 'mat') return matPic(e.m); if (e.k === 'tool') return e.t.t === 'vox' && e.t.m ? blockPic(e.t.m) : e.pic || e.t.pic || e.full?.pic || ''; if (e.g) return root + e.g + '.webp'; if (e.pic) return e.pic; if (C.has(e.id)) return C.get(e.id); if (!busy.has(e.id)) { busy.add(e.id); Promise.resolve().then(() => far(e)).then(u => { if (u) C.set(e.id, u); else if (e.k !== 'wear' || W.wear) C.set(e.id, ''); busy.delete(e.id); soon(); }).catch(() => { C.set(e.id, ''); busy.delete(e.id); soon(); }); } return ''; };
  const html = e => { const u = url(e); return u ? `<img src="${esc(u)}" alt="" draggable="false">` : ic(e.t?.t === 'dig' ? 'dig' : e.t?.t === 'line' ? 'road' : e.t?.o?.k === 'gate' ? 'gate' : 'item'); };
  return { url, html, cover: e => e.k === 'block' || e.k === 'tool' ? ' cv' : '' };
}
