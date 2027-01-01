// Деталь открывается везде, где видна её марка: раскрой, чертежи, сборка, подписи. Чужую разметку не меняет по смыслу, только дополняет.
// Договор: строки с data-detail="режим:марка" открывает ui/detail.js. Здесь то же само появляется там, где режим его не поставил.
import { openSheet, shell } from './shell.js'; import { MATS } from '../engine/catalog.js';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), nf = v => Number(v).toLocaleString('ru-RU', { maximumFractionDigits: 1 });
const B = () => window.__app?.B, ns = () => { const t = location.hash.slice(1) || 'dom'; return t.startsWith('cars') ? 'cars' : t.startsWith('predmet') ? 'items' : /^(obust|uchastok|syomka|proekt|veshchi|achivki)/.test(t) ? '' : 'house'; };
let of = null, M = new Map(); const marks = () => { const b = B(); if (b !== of) { of = b; M = new Map((b?.groups || []).filter(g => g.ex?.kind !== 'vis').map(g => [g.mark, g])); } return M; };
const isMark = (t, n, free) => n === 'house' ? /\d/.test(t) && marks().has(t) && (free || !/^ОСП-\d+$/.test(t)) : /^[А-Я]{1,2}\d{1,3}$/.test(t);
const size = p => p.sec && p.L ? `${p.sec.join('×')}, ${nf(p.L)} мм` : p.bb ? `${nf(p.bb[0])}×${nf(p.bb[1])} мм` : '';
const row = g => `<div class="lk-i" data-detail="house:${esc(g.mark)}"><b>${esc(g.ex.name)}</b><em>${nf(g.n)} шт.</em><small>${[g.mark, size(g.ex), MATS[g.ex.mat]?.n?.split(',')[0]].filter(Boolean).map(esc).join(', ')}</small></div>`;
const set = (e, d) => { if (e && !e.dataset.detail) { e.dataset.detail = d; e.classList.add('lk'); } };

function walk(box, n) {
  const w = document.createTreeWalker(box, 4, { acceptNode: t => /\d/.test(t.data) && t.data.length < 160 && (!t.parentElement.closest('button') || t.parentElement.closest('.pf-l button')) && !t.parentElement.closest('[data-detail],a,label,input,select,textarea,summary,script,style,[data-nolink]') ? 1 : 2 }), L = []; while (w.nextNode()) L.push(w.currentNode);
  for (const t of L) {
    const e = t.parentElement, s = t.data.trim(), svg = e.namespaceURI.endsWith('svg'), one = s.split(/\s+/)[0].replace(/[.,:;]$/, '');
    if (isMark(s, n, svg || e.closest('.stick')) || (svg || e.closest('.stick')) && isMark(one, n)) { const d = `${n}:${isMark(s, n, 1) ? s : one}`; set(e, d); if (svg && e.previousElementSibling?.matches('path,rect,polygon') && e.closest('.shs,.sheets')) set(e.previousElementSibling, d); continue; }
    if (svg || e.closest('h1,h2')) continue; const parts = t.data.split(/([\s,;:()«»]+)/); if (!parts.some(x => isMark(x, n))) continue;
    const f = document.createDocumentFragment(); for (const x of parts) if (isMark(x, n)) { const q = document.createElement('span'); q.textContent = x; set(q, `${n}:${x}`); f.append(q); } else f.append(x); t.replaceWith(f);
  }
}
// Материал в смете и раскрое: какие детали из него сделаны
const mats = new Map(Object.entries(MATS).map(([k, m]) => [m.n, k]));
function materials(box) { for (const e of $$('td,summary,h2', box)) { if (e.dataset.mat || e.children.length > 1 || e.closest('[data-detail]') || e.matches('summary')) continue; const s = e.textContent.trim(), n = mats.has(s) ? s : e.matches('h2') ? [...mats.keys()].find(k => s.startsWith(k + ':')) : ''; if (!n || ![...marks().values()].some(g => g.ex.mat === mats.get(n))) continue; e.dataset.mat = mats.get(n); e.tabIndex = 0; e.setAttribute('role', 'button'); e.classList.add('lk'); } }
function ofMat(k) { const l = [...marks().values()].filter(g => g.ex.mat === k); openSheet(`<div class="lk-l"><h2>${esc(MATS[k].n)}</h2><p class="note">Из этого материала: ${nf(l.reduce((s, g) => s + g.n, 0))} деталей, ${l.length} видов. Нажмите на любую.</p><div data-details>${l.map(row).join('')}</div></div>`, { label: 'Детали из материала' }); }
// «Сборка» дома: под этапами сами детали каждого этапа
const openSt = new Set();
function stages() {
  const side = $('#side'), st = $('.stg', side); if (!/^#sborka/.test(location.hash) || !st || $('.lk-s', side)) return; const G = new Map(); for (const g of marks().values()) { const s = g.ex.stage; G.has(s) || G.set(s, []); G.get(s).push(g); }
  const d = document.createElement('div'); d.className = 'lk-s'; d.innerHTML = `<h2>Детали по этапам</h2>${$$('[data-stage]', st).map(b => { const k = +b.dataset.stage, l = G.get(k); return l ? `<details data-k="${k}" ${openSt.has(k) ? 'open' : ''}><summary>${esc($('span', b)?.firstChild?.textContent || '')}<small>${nf(l.reduce((s, g) => s + g.n, 0))}</small></summary><div data-details>${openSt.has(k) ? l.map(row).join('') : ''}</div></details>` : ''; }).join('')}`;
  d.addEventListener('toggle', e => { const k = +e.target.dataset.k, q = $('[data-details]', e.target); if (e.target.open) { openSt.add(k); if (!q.children.length) q.innerHTML = G.get(k).map(row).join(''); } else openSt.delete(k); }, true); st.closest('.sh-s>*').after(d);
}
// Деталь выбрана в 3D: на телефоне кнопка прямо на картинке, карточка ниже тоже нажимается
function pin() {
  const side = $('.sh-s:not([hidden])', $('#items').hidden ? $('#main') : $('#items')), view = side?.parentElement.querySelector('.sh-v'), b = side && $('.btn[data-detail]', side), g = b?.closest('.sh-s>*'); if (g) { const c = $('.card', g); if (c) set(c, b.dataset.detail); }
  const d = shell.phone && view && !view.matches('.mc-v') && b?.dataset.detail; let p = $('.lk-p'); if (!d || d.endsWith(':')) return p?.remove(); if (p?.dataset.detail === d && p.parentElement === view) return; p?.remove(); const [, mk] = d.split(':'), nm = d.startsWith('house') ? marks().get(mk)?.ex.name : $('h2', g)?.textContent; p = document.createElement('button'); p.type = 'button'; p.className = 'lk-p'; p.dataset.detail = d; p.innerHTML = `<span><b>${esc(nm || mk)}</b><small>${esc(mk)}</small></span><em>Открыть</em>`; view.append(p);
}
let id = 0; const run = () => { id = 0; const n = ns(); try { pin(); } catch (e) { console.warn(e); } if (!n || !B()) return; if (n === 'house') { stages(); if (!$('#page').hidden) materials($('#page')); } for (const b of n === 'house' ? [$('#side'), $('#page')] : [$('#items')]) if (b && !b.hidden && b.getClientRects().length) walk(b, n); };
const soon = () => { id ||= setTimeout(run, 60); }; new MutationObserver(soon).observe($('#main'), { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden'] }); soon();
document.addEventListener('click', e => { const m = e.target.closest?.('[data-mat].lk'); if (m) { e.stopImmediatePropagation(); ofMat(m.dataset.mat); } }, true);
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-mat].lk')) { e.preventDefault(); ofMat(e.target.dataset.mat); } });
