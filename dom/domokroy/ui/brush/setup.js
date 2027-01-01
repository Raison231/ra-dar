// Кисти земли и посадка областью: подключение до открытия мира. Договор: update-2027/kisti.md
import '../../engine/brush/reg.js';
import { ITEMS } from '../../engine/yard/catalog.js';
import { MODES, MATS, SHAPES } from '../../engine/brush/soil.js';
import { SPOTS } from '../../engine/brush/mixes.js';
import { stones } from './stones.js';
import { tools } from './tool.js';
import { L, P, val, keep, ready, mixOf, setMix, landTool, plantTool, DIGS, BRUSH, REAL } from './state.js';
import { ic } from '../world/icons.js';
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), hex = c => '#' + c.toString(16).padStart(6, '0'), pic = t => ITEMS[t]?.pic || `thumbs/yard/${t}.webp`;
const CSS = `.br{display:grid;gap:6px}.br-sl{display:flex;gap:14px;padding:0 14px 2px;align-items:end}.br-sl label{flex:1 1 0;min-width:0;max-width:280px;display:grid;font-weight:600;font-size:13px;line-height:1.2}.br-sl span{display:flex;justify-content:space-between;gap:6px;white-space:nowrap}.br-sl output{font-weight:700;font-variant-numeric:tabular-nums}.br-sl input{width:100%;height:28px;margin:0;touch-action:none}
.br-mt{display:flex;gap:4px;overflow-x:auto;scrollbar-width:none;padding:0 10px;touch-action:pan-x}.br-mt button{flex:none;min-height:38px;padding:0 12px 0 6px;border-radius:10px;display:flex;align-items:center;gap:7px;font-weight:600;font-size:14px;white-space:nowrap}.br-mt i{width:26px;height:26px;border-radius:50%;box-shadow:inset 0 0 0 1.5px #fff6}.br-mt [aria-pressed=true]{background:#fff;color:#111!important}
.br .mr-t{position:relative}.br .mr-t u{position:absolute;right:7px;top:7px;min-width:26px;height:24px;padding:0 6px;border-radius:12px;background:#d8371c;color:#fff;font-size:13px;font-weight:700;text-decoration:none;display:grid;place-items:center}.br .mr-t i.m{display:grid;grid-template-columns:1fr 1fr;place-items:stretch}.br .mr-t i.m img:first-child{grid-row:1/3}.br .mr-t i.m img{height:100%;min-height:0}.br .mr-t i.m{grid-template-rows:1fr 1fr}
.mr-card,.mr-hint{transition:opacity .15s}.br-on .mr-card,.br-on .mr-hint{opacity:0;pointer-events:none}
.br-sep{flex:none;width:1px;background:#ffffff30;margin:6px 4px}@media(max-height:520px){.br .mr-tl{min-height:72px}}`;
const style = () => { if (document.getElementById('br-css')) return; const s = document.createElement('style'); s.id = 'br-css'; s.textContent = CSS; document.head.append(s); };
const B = (k, v, n, on, x = '') => `<button data-br="${k},${v}" aria-pressed="${!!on}">${x}${n}</button>`, row = (h, c = 'mr-sub') => `<div class="${c}">${h}</div>`;
const R = (k, n, v, a, b, u, st = 1) => `<label><span>${n}<output>${v}${u}</output></span><input type="range" min="${a}" max="${b}" step="${st}" value="${v}" data-bi="${k}" data-u="${u}" aria-label="${n}"></label>`;
const tile = (k, v, n, on, img, badge = '') => `<button class="mr-t" data-br="${k},${v}" aria-pressed="${!!on}"><i${img.length > 1 ? ' class="m"' : ''}>${img.slice(0, 3).map(p => `<img src="${esc(p)}" alt="" loading="lazy" onerror="this.remove()">`).join('')}</i><b>${esc(n)}</b>${badge ? `<u>${badge}</u>` : ''}</button>`;
const u = m => MODES[m].val?.[4] === 'м' ? ' м' : '%';
// ---------- «Земля» ----------
const land = {
  id: 'land', n: 'Земля',
  open(ct) { ct.landOn = () => { ct.W.pick(landTool()); }; },
  html(ct) {
    const cell = ct.C.t?.t === 'cell', on = ct.C.t?.t === 'soil', t = L.tab; let h = row(B('tab', 'brush', 'Кисти', !cell && t === 'brush') + B('tab', 'dig', 'Копать', !cell && t === 'dig') + B('tab', 'shape', 'Формы', !cell && t === 'shape') + B('tab', 'spot', 'Готовые места', !cell && t === 'spot') + `<button data-grow aria-pressed="${cell}">${ic('plus')}Расширить мир</button>`); if (cell) return `<div class="br">${h}</div>`;
    if (t === 'brush' || t === 'dig') { const M = MODES[L.m]; h += row((t === 'dig' ? DIGS : BRUSH).map(m => B('m', m, MODES[m].n, on && L.m === m)).join(''), 'mr-sub shp'); if (M.mat) h += row(Object.entries(MATS).filter(([, d]) => !d.hid).map(([k, d]) => B('sh', k, d.n, L.sh === k, `<i style="background:${d.c == null ? 'linear-gradient(135deg,#7c9a48 50%,#8a6a4a 50%)' : `radial-gradient(circle at 35% 30%,${hex(d.c2)},${hex(d.c)})`}"></i>`)).join(''), 'br-mt'); h += row(R('R', 'Размер', L.R, 2, 40, ' м') + (M.line || M.dig ? '' : R('soft', 'Мягкость', L.soft, 0, 100, '%', 5)) + (M.val ? R('val', M.val[0], val(L.m), M.val[1], M.val[2], u(L.m), M.val[4] === 'м' ? .1 : 5) : ''), 'br-sl'); }
    else if (t === 'shape') h += row(Object.entries(SHAPES).map(([k, d]) => tile('shape', k, d.n, on && L.shape === k, [`ui/brush/pics/s-${k}.webp`])).join(''), 'mr-tl') + row(R('sR', 'Размер', L.sR[L.shape] || SHAPES[L.shape].R, 8, 110, ' м'), 'br-sl');
    else { const s = SPOTS.find(q => q.id === L.spot); h += row(SPOTS.map(d => tile('spot', d.id, d.n, on && L.spot === d.id, [`ui/brush/pics/p-${d.id}.webp`])).join(''), 'mr-tl') + row(R('pR', 'Размер', L.pR[s.id] || s.R, 10, 90, ' м'), 'br-sl'); }
    return `<div class="br">${h}</div>`;
  },
  click(d, ct) {
    if (d.grow != null) return null; if (!d.br) return null; const [k, v] = d.br.split(','), on = ct.C.t?.t === 'soil'; if (k === 'tab') { L.tab = v; if (v === 'dig' && !DIGS.includes(L.m)) L.m = 'hole'; if (v === 'brush' && DIGS.includes(L.m)) L.m = 'up'; } else if (k === 'sh') L.sh = v; else { const same = on && ct.C.t.m === v; L[k] = v; if (same) { ct.C.set(null); return 1; } } keep(); ct.W.pick(landTool()); return 1;
  },
};
// ---------- «Засадить» ----------
const TABS = [['wood', 'Леса и поля'], ['mix', 'Свой микс'], ['stone', 'Камни'], ['yard', 'Двор'], ['item', 'Предметы'], ['car', 'Техника'], ['home', 'Дома']], PC = ['tree', 'palm', 'bush', 'stone'];
const plants = () => Object.values(ITEMS).filter(d => PC.includes(d.c)).sort((a, b) => PC.indexOf(a.c) - PC.indexOf(b.c));
const list = ct => { const s = ct.s, q = ct.q, sub = { ...ct.sub }; ct.q = ''; ct.s = P.tab; let l = []; try { if (P.tab === 'yard') for (const b of ['rest', 'light', 'decor', 'water', 'play', 'farm']) { ct.sub.yard = b; l.push(...ct.list()); } else { ct.sub[P.tab] = P.tab === 'home' ? 'house' : 'all'; l = ct.list(); } } finally { ct.s = s; ct.q = q; ct.sub = sub; } return l; };
const sad = {
  id: 'sad', n: 'Засадить', icon: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 20v-5M7 15c-3 0-4.500-1.500-4.500-4S5 6 7 6s4.500 2.500 4.500 5S10 15 7 15ZM17 20v-4M17 16c-3 0-4.500-1.500-4.500-4S15 4 17 4s4.500 5.500 4.500 8-1.500 4-4.500 4Z"/></svg>', after: 'tree',
  open(ct) { const t = plantTool(); if (t) ct.W.pick(t); },
  html(ct) {
    const on = ct.C.t?.t === 'sad', t = P.tab; let h = row(TABS.map(([k, n]) => B('ptab', k, n, t === k)).join('')), T = '';
    if (t === 'wood' || t === 'stone') T = ready().filter(w => (t === 'stone') === Object.keys(w.mix)[0].startsWith('b_')).map(w => tile('mix', w.id, w.n, on && P.id === w.id, Object.keys(w.mix).filter(k => ITEMS[k]).map(pic))).join('');
    else if (t === 'mix') T = plants().map(d => tile('one', d.id, d.n, P.mix[d.id], [pic(d.id)], P.mix[d.id] ? '×' + P.mix[d.id] : '')).join('');
    else { this.L = list(ct); const S = P.sel[t] || {}; T = this.L.map((x, i) => tile('real', i, x.n, S[ct.key(x)], x.pic ? [x.pic] : [], S[ct.key(x)] ? '✓' : '')).join(''); }
    h += row(T, 'mr-tl') + row(B('way', 'brush', 'Кистью', P.way === 'brush') + B('way', 'poly', 'Обвести', P.way === 'poly') + '<span class="br-sep"></span>' + B('pat', '', 'Вразброс', !P.pat) + B('pat', 'clump', 'Группами', P.pat === 'clump') + B('pat', 'rows', 'Рядами', P.pat === 'rows') + (t === 'mix' ? '<span class="br-sep"></span>' + B('none', 1, 'Очистить') : ''), 'mr-sub shp');
    return `<div class="br">${h}${row((P.way === 'brush' ? R('pR', 'Размер', P.R, 2, 50, ' м') : '') + R('den', 'Густота', P.den, 5, 100, '%', 5) + (t === 'home' || t === 'car' || t === 'item' ? '' : R('var', 'Разный рост', P.var, 0, 100, '%', 5)), 'br-sl')}</div>`;
  },
  async click(d, ct, b) {
    if (!d.br) return null; const [k, v] = d.br.split(','), on = ct.C.t?.t === 'sad'; if (k === 'ptab') { P.tab = v; if (v === 'stone' && !mixOf(P.id)?.mix.b_pebs && !Object.keys(P.mix)[0]?.startsWith('b_')) setMix('cob'); if (v === 'wood' && Object.keys(P.mix)[0]?.startsWith('b_')) setMix('mixed'); } else if (k === 'mix') { if (on && P.id === v) { ct.C.set(null); return 1; } setMix(v); } else if (k === 'one') { const n = P.mix[v] || 0; if (n >= 3) delete P.mix[v]; else P.mix[v] = n + 1; P.id = ''; } else if (k === 'none') { P.mix = {}; P.id = ''; } else if (k === 'real') { const x = this.L[+v], S = P.sel[P.tab] ||= {}, q = ct.key(x); if (S[q]) delete S[q]; else { b.classList.add('wait'); try { const t = await ct.tool(x); if (!t.o) return 1; S[q] = { o: t.o, n: x.n }; } catch (e) { console.error(e); ct.W.toast('Не получилось: ' + e.message); return 1; } } } else P[k] = v;
    keep(); const t = P.tab !== 'mix' && P.tab !== 'wood' && P.tab !== 'stone' || Object.keys(P.mix).length ? plantTool() : null; if (t) ct.W.pick(t); else ct.C.set(null); return 1;
  },
};
// Ползунки обоих разделов: сразу меняют и инструмент в руках
export function slide(e, W) { const t = e.target; if (!t.matches?.('[data-bi]')) return; const k = t.dataset.bi, v = +t.value, C = W.tools.t; t.parentElement.querySelector('output').textContent = v + t.dataset.u; const P2 = W.catalog.s === 'sad'; if (P2) { if (k === 'pR') P.R = v; else P[k] = v; if (C?.t === 'sad') Object.assign(C, plantTool()); } else { if (k === 'sR') L.sR[L.shape] = v; else if (k === 'pR') L.pR[L.spot] = v; else if (k === 'val') L.val[L.m] = v; else L[k] = v; if (C?.t === 'soil') { const n = landTool(); if (n.m === C.m) Object.assign(C, n, { flip: C.flip }); } } keep(); }
export function setup(X) { style(); stones(X); for (const d of Object.values(ITEMS)) if (d.id.startsWith('b_')) d.pic ||= `ui/brush/pics/${d.id}.webp`; Object.assign(X.tools, tools); X.secs.push(land, sad); void REAL; }
