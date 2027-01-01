// До открытия мира: вкладка «Одежда» в каталоге и манекен, который видят все. Объект мира k:'doll' { f: образ, w: персонаж, p, r }
import { LOOKS } from '../../engine/wear/ready.js';
import { fitCode, readFit } from '../../engine/wear/cuts.js';
import { entry } from '../../engine/wear/words.js';
import { READY } from '../../engine/wear/ready.js';
import { whoOf } from '../walk/people.js';
export const DOLLS = new Map(); const fin = v => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const ICON = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8.500 3.500 3 6.500l1.800 4.500 2.700-.8V20.500h9V10.200l2.700.8L21 6.500l-5.500-3a3.500 3.500 0 0 1-7 0z"/></svg>';
let g = 'look', studio = null;
const G = [['look', 'Образы'], ['top', 'Верх'], ['outer', 'Куртки и плащи'], ['legs', 'Низ'], ['feet', 'Обувь'], ['head', 'Шапки'], ['back', 'На спину'], ['face', 'Лицо'], ['neck', 'На шею'], ['hands', 'Руки'], ['wrist', 'Браслеты']];
export function setup(X) {
  import('./studio.js').then(m => { studio = m; }).catch(e => console.warn('Одежда', e.message));
  X.kinds.doll = { tidy: o => fin(o.p) && readFit(o.f) ? { ...o, w: whoOf(o.w).id, r: +o.r || 0 } : null, set(S, o) { let M = DOLLS.get(S); if (!M) DOLLS.set(S, M = new Map()); M.set(o.id, o); S.solid = null; }, cut(S, o) { DOLLS.get(S)?.delete(o.id); }, at: (o, x, z) => Math.hypot(x - o.p[0], z - o.p[2]) < .6 ? 1 : 0, boxes: (o, S, box) => box(o, o.p[0], o.p[2], o.r, .24, .2, o.p[1], o.p[1] + whoOf(o.w).h / 1000) };
  X.secs.push({ id: 'wear', n: 'Одежда', icon: ICON, after: 'item',
    html(ct) { const A = ct.W.wear; if (!A) return '<p>Одежда загружается…</p>'; const now = A.code.replace(/^~[^|]*/, ''), t = (c, n, a, on) => `<button class="mr-t wr-k" data-${a}="${esc(c)}" aria-pressed="${!!on}"><i>${studio ? studio.img(c, A.who) : ''}</i><b>${esc(n)}</b></button>`; setTimeout(() => { const d = ct.W.el?.querySelector('.mr-dock'); if (d && studio) studio.fill(d, A.who); }, 0);
      return `<div class="mr-sub"><button data-wa="open">${ICON}Гардероб</button><button data-wa="rnd">Случайный образ</button>${G.map(([k, n]) => `<button data-wg="${k}" aria-pressed="${g === k}">${n}</button>`).join('')}<button data-wa="doll">Поставить манекен</button></div><div class="mr-tl">${g === 'look' ? LOOKS.map(l => { const c = fitCode(l.fit); return t(c, l.n, 'wl', c.replace(/^~[^|]*/, '') === now); }).join('') : READY.filter(r => r.slot === g).map(r => t(r.code, r.n, 'ww', now.includes('|' + r.code))).join('')}</div>`; },
    async click(d, ct, b) { const W = ct.W, A = W.wear; if (!A) return null; if (d.wg) { g = d.wg; return 1; } if (d.wl) { const f = readFit(d.wl); for (const k of ['s', 'h', 't', 'd']) f.b[k] ||= A.fit.b[k]; A.set(f); W.toast('Надето: ' + b.textContent); return 1; } if (d.ww) { const r = await A.equip(entry(d.ww), -1); void r; W.toast('Надето: ' + b.textContent); return 1; } if (d.wa === 'open') { A.open(); return 0; } if (d.wa === 'rnd') { A.random(); return 1; } if (d.wa === 'doll') { const ok = await A.doll(); W.toast(ok ? 'Манекен в вашем образе поставлен' : 'Здесь манекен не поставить'); return 1; } return null; }, open() { /* помнит вкладку */ } });
}
