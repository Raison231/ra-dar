// Страница покупателя: html(f, o) возвращает разметку строкой (работает и на сервере при сборке, и в браузере). Оживляет её live.js.
import { nf, money, prices, plural, sell } from './facts.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '', url = u => /^https:\/\//.test(u || '') ? u : '';
const SEG = { house: [['out', 'Дом'], ['site', 'На участке'], ['frame', 'Каркас']], cars: [['out', 'Целиком'], ['frame', 'Без корпуса']], items: [] };
const WORD = { house: 'дом', cars: 'машину', items: 'вещь' };
// o: { sale: настройки продавца, prices: готовые цены, poster, hub, make, more: [{href, img, n, sub}], demo }
export function html(f, o = {}) {
  const S = o.sale || {}, T = o.prices || prices(f, S.markup ?? f.markup), P = v => money(v, f.cur), house = f.kind === 'house', title = S.title || f.name, lead = S.lead || f.text, sel = T.find(t => t.id === (S.tier || (house ? 'full' : 'kit'))) || T.at(-1), low = T[0], tel = String(S.phone || '').replace(/[^\d+]/g, ''), wa = String(S.whatsapp || '').replace(/\D/g, ''), vid = url(S.video);
  const order = o.ordered === false ? '' : `<a class="btn" href="#zayavka" data-go="zayavka" data-ev="sale:cta">Оставить заявку</a>`;
  return `<div class="sale" data-k="${f.kind}">
<section class="sl-hero" id="verh"><div class="sl-say">${f.place?.n && house ? `<p class="sl-pl">${esc(cap(f.place.n))}</p>` : ''}<h1>${esc(title)}</h1><p class="sl-lead">${esc(lead)}</p>
<p class="sl-pr"><b>${P(sel.price)}</b><span>${esc(sel.n.toLowerCase())}${T.length > 1 ? `, ${esc(low.n.toLowerCase())} от ${P(low.price)}` : ''}</span></p>
<div class="sl-cta">${order}${house && f.plans.length ? '<a class="btn line" href="#plan" data-go="plan">Посмотреть план</a>' : ''}</div></div>
<div class="sl-stage"><div class="sl-slot" data-slot="hero">${o.poster ? `<img src="${esc(o.poster)}" alt="${esc(title)}" width="1200" height="760">` : ''}</div>
${SEG[f.kind].length ? `<div class="sl-seg" role="group" aria-label="Что показать">${SEG[f.kind].map(([k, n], i) => `<button data-look="${k}" aria-pressed="${!i}">${n}</button>`).join('')}</div>` : ''}
<div class="sl-pull"><label for="sl-ex">Разнести детали</label><input id="sl-ex" type="range" min="0" max="100" value="0"></div></div></section>

<section class="sl-wrap"><dl class="sl-facts">${f.big.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>
${S.text ? `<div class="sl-own">${esc(S.text).split(/\n+/).map(x => `<p>${x}</p>`).join('')}</div>` : ''}${vid ? /\.(mp4|webm)(\?|$)/i.test(vid) || S.vtype ? `<video class="sl-vid" src="${esc(vid)}" controls playsinline preload="metadata"></video>` : `<p><a class="sl-a" href="${esc(vid)}" target="_blank" rel="noopener">Смотреть видео</a></p>` : ''}</section>

${f.plans.length ? `<section class="sl-wrap sl-plan" id="plan"><h2>План</h2>${f.plans.length > 1 ? `<div class="sl-seg dark" role="group" aria-label="Этаж">${f.plans.map((p, i) => `<button data-floor="${i}" aria-pressed="${!i}">${p.f + 1} этаж</button>`).join('')}</div>` : ''}
${f.plans.map((p, i) => { const R = f.rooms.filter(r => r.f === p.f); return `<div class="sl-fl${R.length ? R.length > 11 ? ' many' : '' : ' solo'}" data-f="${i}"${i ? ' hidden' : ''}><figure>${p.svg}</figure>${R.length ? `<ol>${R.map(r => `<li><span>${esc(r.n)}</span><b>${nf(r.A, 1)} м²</b></li>`).join('')}</ol>` : `<div><p>Разрез на высоте 1,2 м от пола. Тёмным показаны стены, светлым окна и двери.</p><p>Внутри открытое пространство: перегородки ставятся под вас.</p></div>`}</div>`; }).join('')}</section>` : ''}

<section class="sl-band"><div class="sl-wrap"><h2>${house ? 'Из чего построен' : 'Из чего состоит'}</h2>
${f.layers.length ? `<div class="sl-pies">${f.layers.map(l => { const sum = l.list.reduce((s, q) => s + Math.max(q.t, 14), 0); return `<article><h3>${l.n}</h3><p>${esc(l.sub || '')}</p><div class="sl-cut" aria-hidden="true">${l.list.map(q => `<i style="flex:${(Math.max(q.t, 14) / sum).toFixed(3)};${q.col ? `background:${q.col}` : ''}"${q.col ? '' : ' class="air"'}></i>`).join('')}</div><ol>${l.list.map(q => `<li><span>${esc(q.n)}</span><b>${nf(q.t, 1)} мм</b></li>`).join('')}</ol></article>`; }).join('')}</div>` : ''}
${f.units?.length ? `<ul class="sl-units">${f.units.map(([n, k, kg]) => `<li><b>${esc(n)}</b><span>${k} ${plural(k, 'деталь', 'детали', 'деталей')}${kg > .05 ? `, ${nf(kg, 1)} кг` : ''}</span></li>`).join('')}</ul>` : ''}
<dl class="sl-spec">${f.specs.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl></div></section>

${f.infra.length || f.place?.around?.length ? `<section class="sl-wrap sl-infra"><h2>Инженерия${f.place?.around?.length ? ' и участок' : ''}</h2><dl>${f.infra.map(([a, b]) => `<div><dt>${esc(a)}</dt><dd>${esc(b)}</dd></div>`).join('')}${f.place?.around?.length ? `<div><dt>На участке</dt><dd>${esc(f.place.around.join(', '))}</dd></div>` : ''}${f.place?.slope > 2 ? `<div><dt>Рельеф</dt><dd>Склон ${f.place.slope}°, фундамент подобран под него</dd></div>` : ''}</dl></section>` : ''}

${f.steps.length > 2 ? `<section class="sl-build"><div class="sl-wrap"><h2>Как его строят</h2><div class="sl-two"><div class="sl-slot" data-slot="build"></div><div><div class="sl-pull"><label for="sl-bx">Ход стройки</label><input id="sl-bx" type="range" min="0" max="1000" value="1000"></div><ol class="sl-steps">${f.steps.map(s => `<li data-st="${s.k}"><button><span>${esc(s.n)}</span><b>${nf(s.d, 1)} ${s.d % 1 ? 'дня' : plural(s.d, 'день', 'дня', 'дней')}</b></button></li>`).join('')}</ol><p class="sl-note">${esc(f.note)}</p></div></div></div></section>` : ''}

<section class="sl-wrap sl-price" id="cena"><h2>Цена</h2><div class="sl-tiers" role="radiogroup" aria-label="Комплектация">${T.map(t => `<label class="sl-tier"><input type="radio" name="sl-tier" value="${t.id}" ${t.id === sel.id ? 'checked' : ''}><h3>${esc(t.n)}</h3><p>${esc(t.d)}</p><strong>${P(t.price)}</strong><ul>${t.inc.map(x => `<li>${esc(x)}</li>`).join('')}</ul>${t.days ? `<em>${nf(Math.ceil(t.days))} ${plural(Math.ceil(t.days), 'рабочий день', 'рабочих дня', 'рабочих дней')}</em>` : ''}</label>`).join('')}</div>
<div class="sl-not"><h3>Считается отдельно</h3><ul>${f.out.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div><p class="sl-note">Цена предварительная. Точную назовут после заявки, когда будут известны ${house ? 'участок, доставка и отделка' : 'доставка и ваши пожелания'}.</p></section>

<section class="sl-order" id="zayavka"><div class="sl-wrap sl-two"><div><h2>Хочу ${house ? 'такой дом' : f.kind === 'cars' ? 'такую машину' : 'такую вещь'}</h2><p class="sl-lead">Оставьте телефон или мессенджер. С вами обсудят детали и посчитают точную цену, заявка ни к чему не обязывает.</p>
${S.firm || tel || wa ? `<div class="sl-firm">${S.firm ? `<h3>${esc(S.firm)}</h3>` : ''}${S.about ? `<p>${esc(S.about)}</p>` : ''}<p>${[tel && `<a class="sl-a" href="tel:${esc(tel)}">${esc(S.phone)}</a>`, wa && `<a class="sl-a" href="https://wa.me/${wa}" target="_blank" rel="noopener">WhatsApp</a>`].filter(Boolean).join('')}</p></div>` : ''}</div>
<form class="sl-form" novalidate><p class="sl-sum" aria-live="polite"><span>${esc(sel.n)}</span><b>${P(sel.price)}</b></p><label>Как к вам обращаться<input name="name" autocomplete="name" maxlength="80"></label><label>Телефон, Telegram или почта<input name="contact" required maxlength="120" autocomplete="tel"></label>${house ? '<label>Где участок<input name="where" maxlength="120" placeholder="Город или село, если уже есть"></label>' : ''}<label>Что важно<textarea name="text" rows="3" maxlength="1000"></textarea></label><label class="sl-hp" aria-hidden="true">Сайт<input name="site" tabindex="-1" autocomplete="off"></label><p class="sl-er" role="alert"></p><button class="btn">Отправить заявку</button><p class="sl-note">Контакты увидит только продавец и администратор сайта. <a class="sl-a" href="${esc(o.policy || '#')}" ${o.policy ? '' : 'hidden'}>Что мы храним</a></p></form></div></section>

${o.make || o.more?.length ? `<section class="sl-wrap sl-more">${o.make ? `<div class="sl-mk"><div><h2>Сделайте свой вариант</h2><p>Откройте этот ${f.kind === 'house' ? 'дом' : 'проект'} в конструкторе и поменяйте размеры, материалы и цвет. Смета пересчитается сразу.</p></div><a class="btn" href="${esc(o.make)}" data-ev="sale:make">Изменить ${WORD[f.kind]}</a></div>` : ''}${o.more?.length ? `<div class="sl-roll" tabindex="0" role="region" aria-label="Другие проекты">${o.more.map(m => `<a href="${esc(m.href)}"><img src="${esc(m.img)}" alt="" loading="lazy" width="600" height="380"><b>${esc(m.n)}</b><span>${esc(m.sub)}</span></a>`).join('')}</div>` : ''}</section>` : ''}
<div class="sl-bar"><p><b>${P(sel.price)}</b><span>${esc(sel.n)}</span></p><a class="btn" href="#zayavka" data-go="zayavka" data-ev="sale:cta">Заявка</a></div>
</div>`;
}
void sell;
