// «Где купить»: лист с магазинами и поставщиками рядом, добавка к карточке любой детали, форма заявки. Общее для «Цен» и «Комплектов».
import { openSheet } from '../shell.js';
import { shopLinks, refUrl, COUNTRIES, CN } from '../../engine/prices/shops.js';
import { catOf, textOf, offers, known } from '../../engine/prices/match.js';
import { MATS } from '../../engine/catalog.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), nf = (v, d = 0) => Number(v).toLocaleString('ru-RU', { maximumFractionDigits: d });
export const ev = (n, v) => { try { window.DOMP?.ev?.(n, v); } catch { /* без аналитики */ } };
const CSS = `.by{display:grid;gap:16px}.by h2{font-size:22px;letter-spacing:-.02em}.by h3{font-size:15px;margin-bottom:8px}.by-p{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap}.by-p b{font-size:30px;letter-spacing:-.03em;line-height:1}.by-l{display:grid;gap:6px;margin:0;padding:0;list-style:none}.by-l a,.by-l button{display:flex;align-items:center;gap:10px;min-height:50px;padding:8px 14px;border-radius:14px;background:var(--card,var(--soft));color:inherit;text-decoration:none;font-weight:600;width:100%;text-align:left}.by-l a>span,.by-l button>span{flex:1}.by-l small{display:block;color:var(--mut);font-weight:400;font-size:13px;line-height:1.3}.by-l svg{flex:none;opacity:.55}.by-l .go{background:var(--redbg);color:#fff}.by-l .go small{color:#ffffffd0}.by .seg{margin-bottom:10px}.by form{display:grid;gap:12px}.by label{display:grid;gap:5px;font-size:14px;color:var(--mut)}.by label input,.by label textarea{color:var(--ink)}.by .hp{position:absolute;left:-9999px}.by [role=alert]{color:var(--red);min-height:0}.by [role=alert]:empty{display:none}`;
export function css(id, text) { if (!document.getElementById(id)) { const s = document.createElement('style'); s.id = id; s.textContent = text; document.head.append(s); } }
const OUT = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.700" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 4h8v8M14 4L4 14"/></svg>', PIN = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.700" aria-hidden="true"><path d="M10 18s6-5.200 6-9.500a6 6 0 0 0-12 0C4 12.800 10 18 10 18z"/><circle cx="10" cy="8.500" r="2.200"/></svg>';
// ---------- город и страна покупателя ----------
let place = null, base = null;
export const near = () => place ||= import('../suppliers/place.js').catch(() => null), sup = () => base ||= import('../../engine/suppliers/index.js').then(m => m.load()).catch(() => null);
const own = () => { try { return localStorage.getItem('dk-buy-c'); } catch { return null; } };
let H = { c: 'ge', n: '', src: 'none' };
export async function where(P) { const m = await near(), h = m?.here?.(); if (h?.c && h.src !== 'none') H = h; else { const { countryOf } = await import('../../engine/prices/book.js'); H = { c: P ? countryOf(P) : 'ge', n: '', src: 'house' }; } const o = own(); if (o && o !== H.c) H = { c: o, n: '', src: 'own' }; return H; }
export const country = () => H.c, city = () => H.n || '';
export function setCountry(c) { try { localStorage.setItem('dk-buy-c', c); } catch { /* без памяти */ } H = { c, n: H.c === c ? H.n : '', src: 'own' }; dispatchEvent(new CustomEvent('dk:buyc', { detail: c })); }
addEventListener('dk:city', e => { try { localStorage.removeItem('dk-buy-c'); } catch { /* без памяти */ } if (e.detail?.c) H = e.detail; });
export const countrySeg = a => `<div class="seg" role="group" aria-label="Страна покупки">${COUNTRIES.map(([k, n]) => `<button ${a}="${k}" aria-pressed="${H.c === k}">${n}</button>`).join('')}</div>`;
// ---------- лист «Где купить» ----------
const KNOWN = ['lumber', 'glulam', 'panels', 'truss', 'concrete', 'precast', 'cement', 'aggregate', 'rebar', 'block', 'metal', 'fasteners', 'insulation', 'roof', 'membrane', 'facade', 'glass', 'windows', 'doors', 'gypsum', 'paint', 'tile', 'stone', 'floor', 'stairs', 'plumbing', 'bath', 'heating', 'hvac', 'electric', 'solar', 'pool', 'sauna', 'furniture', 'kitchen', 'light', 'textile', 'appliances', 'garden', 'hyper', 'house'], MAPC = { decor: 'furniture', plants: 'garden', play: 'hyper' };
const BADGE = r => r ? '<small>партнёрская ссылка</small>' : '';
// q: { title, cats, text, mat, qty, price, note, real }
export async function openBuy(q, P) {
  css('byCss', CSS); await where(P); const cats = q.cats?.length ? q.cats : [catOf(q.mat, q.title)], text = q.text || textOf(q.title, q.mat), sh = openSheet('<div class="by"></div>', { label: 'Где купить' }), box = sh.body.firstElementChild; let off = null;
  const draw = () => {
    const L = shopLinks({ cats, text, c: H.c, city: H.n }), any = L.some(l => l.ref);
    box.innerHTML = `<div><h2>${esc(q.title)}</h2>${q.qty ? `<p class="note">${esc(q.qty)}</p>` : ''}</div>${q.price ? `<div class="by-p"><b>${esc(q.price)}</b><span class="note">${esc(q.note || 'ориентир, цену назовёт магазин')}</span></div>` : ''}
    ${off?.list.length ? `<div><h3>Цены, которые мы нашли ${CN[H.c]}</h3><ul class="by-l">${off.list.slice(0, 4).map(o => { const r = refUrl(o.o.url); return `<li><a href="${esc(r.url)}" target="_blank" rel="noopener${r.ref ? ' sponsored' : ''}" data-shop="price"><span>${esc(o.o.shop || off.S.places?.find(p => p.id === o.o.place)?.name || o.o.item)}<small>${esc(o.o.item)}, ${esc(date(o.o.srcAt || o.o.at))}</small></span><b>${nf(o.o.price, 2)}${o.o.max ? '–' + nf(o.o.max, 2) : ''} ${esc({ GEL: '₾', RUB: '₽', BYN: 'Br' }[o.o.cur] || o.o.cur)}${UN[o.o.unit] ? ' за ' + UN[o.o.unit] : ''}</b></a></li>`; }).join('')}</ul></div>` : ''}
    <div><h3>Магазины</h3>${countrySeg('data-byc')}<ul class="by-l">${L.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener${l.ref ? ' sponsored' : ''}" data-shop="${l.id}"><span>${esc(l.n)}${BADGE(l.ref)}</span>${OUT}</a></li>`).join('')}</ul></div>
    ${box.near ? `<ul class="by-l"><li><button class="go" data-near><span>Производства и склады рядом${H.n ? `<small>от города ${esc(H.n)}</small>` : ''}</span>${PIN}</button></li></ul>` : ''}
    ${any ? '<p class="note">С покупки по партнёрской ссылке магазин может заплатить нам комиссию. Для вас цена та же.</p>' : ''}`;
  };
  const real = async () => { const S = q.mat && known(q.mat) ? await sup() : null, r = S && offers(S, q.mat, { c: H.c, city: H.n, rate: P?.rate || 31.95 }); off = r ? { ...r, S } : null; draw(); };
  box.addEventListener('click', async e => { const c = e.target.closest('[data-byc]'); if (c) { setCountry(c.dataset.byc); return real(); } const a = e.target.closest('[data-shop]'); if (a) ev('buy:click', a.dataset.shop); if (e.target.closest('[data-near]')) { const m = await import('../suppliers/open.js'); sh.close(); m.openNear({ title: q.title, mat: q.mat, cats: cats.map(k => KNOWN.includes(k) ? k : MAPC[k] || 'hyper'), qty: q.qty }); } });
  draw(); real(); import('../suppliers/open.js').then(m => { if (m.openNear) { box.near = 1; draw(); } }).catch(() => {}); ev('buy:open', cats[0]);
}
const UN = { m3: 'м³', m2: 'м²', m: 'м', kg: 'кг', t: 'т', pcs: 'шт.', set: 'комплект', bag: 'мешок' }, date = d => { const t = new Date(d); return isNaN(t) ? d || '' : t.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' }); };
// ---------- карточка любой детали ----------
// Вызывается из ui/detail.js: добавляет в «Где взять» кнопку с магазинами и наш код в готовые ссылки
export function enrich(ns, mark, c) {
  if (!c || c.buy === null && ns !== 'house') return c; const b = c.buy ||= {}, P = ns === 'house' ? window.__app?.P : null, src = P && c.p && P.ceny?.src?.[c.p.mat];
  if (src?.url && src.v === P.prices?.[c.p.mat]) b.note = `${String(b.note || '').split(',')[0]}, цена «${src.shop || 'магазин'}», ${date(src.at)}`; b.links = (b.links || []).map(([n, u]) => { const r = refUrl(u); return [r.ref ? n + ', партнёрская' : n, r.url]; });
  const t = c.title || c.name || '', cats = ns === 'cars' ? ['auto', 'fasteners'] : ns === 'interior' ? null : ns === 'items' ? ['panels', 'fasteners'] : [catOf(c.p?.mat, t)]; if (cats?.[0] === 'work') return c;
  b.open = async () => { let k = cats, text = t; if (ns === 'interior') { const m = await import('../../engine/prices/kits.js'), it = (await import('../interior.js')).__test?.D?.items.find(i => i.id === mark); if (it) { k = [m.itemCat(it)]; text = m.itemText(it); } else k = ['furniture']; } openBuy({ title: t, cats: k, mat: c.p?.mat, text: ns === 'house' ? buyText(c.p, t) : text, qty: c.qty > 1 ? c.qty + ' шт.' : '', price: b.price, note: b.note }, P); };
  return c;
}
// Деталь покупают не готовой, а материалом: «Доска строганая сухая, сосна 50×150»
const buyText = (p, t) => { if (!p || p.kind === 'item') return textOf(t, p?.mat); const M = MATS[p.mat], s = p.sec && !p.round ? ' ' + [...p.sec].sort((a, b) => a - b).join('×') : ''; return textOf(M?.n || t) + (M?.timber ? s : ''); };
// ---------- заявка ----------
export function order({ title, item, price, lines = [], text = '', money }) {
  css('byCss', CSS); const on = !!window.DOMP?.lead && window.DOMP.on !== false, sh = openSheet(`<div class="by"><div><h2>Заказать комплект</h2><p class="note">${esc(title)}</p></div><div class="by-p"><b>${esc(money)}</b><span class="note">цена примерная, точную назовём после проверки наличия</span></div>${on ? `<form novalidate><label>Как к вам обращаться<input name="name" autocomplete="name" maxlength="80"></label><label>Телефон, Telegram или почта<input name="contact" required maxlength="120" autocomplete="tel"></label><label>Город доставки<input name="city" maxlength="80" value="${esc(H.n)}"></label><label>Что важно<textarea name="text" rows="3" maxlength="600"></textarea></label><label class="hp" aria-hidden="true">Сайт<input name="site" tabindex="-1" autocomplete="off"></label><p role="alert"></p><button class="btn go">Отправить заявку</button><p class="note">Оплаты сейчас нет: сначала согласуем состав, сроки и доставку. <a href="${esc((window.DOMP.root || '../') + 'cabinet/#policy')}" target="_blank" rel="noopener">Что мы храним</a></p></form>` : '<p>Заявки принимает версия на сайте.</p><a class="btn go" href="https://ra-dar.club/dom/domokroy/#komplekt" target="_blank" rel="noopener">Открыть на сайте</a>'}</div>`, { label: 'Заказать комплект' });
  const f = sh.body.querySelector('form'), pay = f && window.DOMP?.coinField?.({ price, cur: String(money).trim().split(/\s/).pop(), item }); if (pay) f.querySelector('[role=alert]').before(pay.el); ev('kit:order', item.replace(/[^\w:.-]/g, '').slice(0, 60)); f?.addEventListener('submit', async e => {
    e.preventDefault(); const er = f.querySelector('[role=alert]'), b = f.querySelector('button'), c = f.contact.value.trim(); er.textContent = ''; if (c.length < 5) { er.textContent = 'Оставьте телефон, Telegram или почту, чтобы мы ответили'; f.contact.focus(); return; } b.disabled = true; b.textContent = 'Отправляю…';
    try { await window.DOMP.lead({ item, title, name: f.elements.name.value.trim(), contact: c, text: [f.city.value.trim() && 'Город: ' + f.city.value.trim(), f.elements.text.value.trim(), text, lines.join('\n')].filter(Boolean).join('\n').slice(0, 1900), price: Math.round(price), site: f.site.value, ...pay?.value() }); sh.body.innerHTML = '<div class="by"><h2>Заявка отправлена</h2><p>Ответим по вашему контакту: подтвердим наличие, точную цену и срок.</p></div>'; }
    catch (x) { er.textContent = x?.message || 'Не отправилось. Проверьте связь и попробуйте ещё раз'; b.disabled = false; b.textContent = 'Отправить заявку'; }
  });
}
