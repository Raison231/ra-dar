/* РаДар · страница «Разработка» (/razrabotka). Цены и виды бизнеса: server/ra-dev-cat.js, заявка: server/ra-dev.js
   Адреса: ?d=restoran сразу открыть своё дело (такую ссылку удобно отправить владельцу) · #zakaz форма
   Живой пример работает только в браузере: телефон и админка читают одно состояние S, заявки из него никуда не уходят */
(function () {
  'use strict';
  const D = RADEV, eur = D.eur, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ICON = {
    restoran: '<path d="M7 3v7a2.500 2.500 0 0 0 5 0V3M9.500 3v18M17 21v-7h-2V7c0-2.500 1-4 2-4z"/>', beauty: '<circle cx="6" cy="6" r="2.800"/><circle cx="6" cy="18" r="2.800"/><path d="M8.200 7.800L20 18M8.200 16.200L20 6"/>',
    hotel: '<path d="M3 19V6M3 15h18v4M21 15v-2a3 3 0 0 0-3-3h-7v5"/><circle cx="7" cy="11" r="2"/>', shop: '<path d="M5 8h14l1 12H4zM8.500 8V6.500a3.500 3.500 0 0 1 7 0V8"/>',
    clinic: '<path d="M12 5v14M5 12h14"/><rect x="3" y="3" width="18" height="18" rx="5"/>', school: '<path d="M2 9l10-5 10 5-10 5zM6 11.500V17c3.500 2.500 8.500 2.500 12 0v-5.500"/>',
    fitness: '<path d="M8 12h8M5 8v8M8 6v12M16 6v12M19 8v8"/>', realty: '<path d="M4 11l8-7 8 7v9H4zM10 20v-6h4v6"/>', tours: '<path d="M3 19l6-11 4 7 2.500-4L21 19z"/><circle cx="17" cy="6" r="1.800"/>',
    events: '<path d="M4 7h16v3.500a1.700 1.700 0 0 0 0 3V17H4v-3.500a1.700 1.700 0 0 0 0-3zM14 7v10"/>', auto: '<path d="M4 16v-4l2-5h12l2 5v4zM4 12h16"/><circle cx="8" cy="17" r="1.800"/><circle cx="16" cy="17" r="1.800"/>',
    build: '<path d="M4 4h13v5H4zM17 6.500h3V12h-9v3M9.500 15h3v6h-3z"/>', expert: '<circle cx="12" cy="8" r="4"/><path d="M4.500 21c.8-4.500 3.700-6.500 7.500-6.500s6.700 2 7.500 6.500"/>',
    company: '<path d="M3 20V10l6 4v-4l6 4V4h6v16z"/>', game: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.500 8.500h.01M15.500 8.500h.01M12 12h.01M8.500 15.500h.01M15.500 15.500h.01" stroke-width="2.600"/>'
  }, icon = id => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON[id] || ICON.game}</svg>`;

  /* ---------- виды бизнеса ---------- */
  let N = null, S = null, KIND = 'order'; // N выбранное дело, S состояние живого примера
  const tabs = $('.ch'); tabs.innerHTML = D.NICHES.map(n => `<button role="tab" id="t-${n.id}" aria-controls="nw" data-n="${n.id}" style="--c:${n.c}">${icon(n.id)}${n.n}</button>`).join(''); $('#nw').setAttribute('role', 'tabpanel');
  function open(id, user) {
    N = D.niche(id) || D.NICHES[0]; const d = N.demo; S = { it: d.items.map(x => ({ n: x[0], p: x[1], s: x[2], on: true })), pick: 0, busy: {}, log: [], card: null };
    $$('button', tabs).forEach(b => { const on = b.dataset.n === N.id; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; if (on && user) { const r = b.getBoundingClientRect(), t = tabs.getBoundingClientRect(); if (r.left < t.left + 18 || r.right > t.right - 18) tabs.scrollTo({ left: b.offsetLeft - tabs.offsetLeft - 18, behavior: 'smooth' }); } });
    const w = $('#nw'); w.setAttribute('aria-labelledby', 't-' + N.id); w.innerHTML = `<div class="nw" style="--c:${N.c}"><div class="nt0"><h3>${N.h}</h3><p>${N.t}</p><div class="nl"><div><b>Клиент видит</b><ul>${N.see.map(x => `<li>${x}</li>`).join('')}</ul></div><div><b>Ты управляешь</b><ul>${N.run.map(x => `<li>${x}</li>`).join('')}</ul></div></div><div class="np"><strong><small>от</small> ${eur(N.eur)}</strong><button class="btn pri" data-want>Заказать для своего дела</button></div></div>
      <div class="dm"><div class="ph" aria-label="Телефон клиента"></div><div class="ad" aria-label="Админка"></div><p class="ex">Пример для наглядности: названия и цены придуманы. ${N.plus}: главная функция для этого дела.</p></div></div>`;
    phone(); admin(); feed(); if (user) { const u = new URL(location.href); u.searchParams.set('d', N.id); u.hash = ''; history.replaceState(null, '', u); if ($('[name=niche]')) $('[name=niche]').value = N.id; }
  }
  const price = (x, i) => `<span class="pr" data-p="${i}">${eur(x.p)}${N.demo.unit ? `<small>${N.demo.unit}</small>` : ''}</span>`;
  function phone() {
    const d = N.demo, K = { restoran: 'Закончился', hotel: 'Занято', realty: 'Сдано', tours: 'Мест нет', events: 'Продано', shop: 'Продано' }, off = K[N.id] || 'Недоступно';
    const body = { list: () => S.it.map((x, i) => `<div class="it${x.on ? '' : ' no'}"><b>${x.n}</b>${price(x, i)}<small>${x.s}</small><button data-buy="${i}"${x.on ? '' : ' disabled'}>${x.on ? d.act : off}</button></div>`).join(''),
      cards: () => S.it.map((x, i) => `<div class="tl${x.on ? '' : ' no'}" style="--k:${70 - i * 22}%"><span class="im">${icon(N.id)}</span><b>${x.n}</b><small>${x.s}</small><div class="rw">${price(x, i)}<button data-buy="${i}"${x.on ? '' : ' disabled'}>${x.on ? d.act : off}</button></div></div>`).join(''),
      slots: () => S.it.map((x, i) => `<div class="it${x.on ? '' : ' no'}${S.pick === i ? '' : ' pick'}" data-pick="${i}"><b>${x.n}</b>${price(x, i)}<small>${x.on ? x.s : 'Записи нет'}</small>${S.pick === i && x.on ? `<div class="tm">${d.times.map(t => `<button data-t="${t}" aria-label="${d.act} на ${t}"${S.busy[t] ? ' disabled' : ''}>${t}</button>`).join('')}</div>` : x.on ? `<button data-pick="${i}">Время</button>` : ''}</div>`).join(''),
      game: () => { const c = S.card, left = S.it.some(x => x.on && x.p > 0); return `<div class="gm">${[0, 1, 2].map(i => `<button data-c="${i}" class="${c ? c.i === i ? 'op' : 'of' : ''}"${c || !left ? ' disabled' : ''} aria-label="Карта ${i + 1}">${c && c.i === i ? c.n : ''}</button>`).join('')}<p>${c ? `Твой подарок: ${c.n}<br><button data-again>${d.act}</button>` : left ? 'Под каждой картой подарок' : 'Подарки закончились. Добавь их в админке'}</p></div>`; } }[d.kind]();
    $('.ph').innerHTML = `<header><i>${icon(N.id)}</i><div><b>${d.name}</b><small>${d.sub}</small></div></header><div class="bd">${body}</div>`;
  }
  function admin() {
    const g = N.demo.kind === 'game'; $('.ad').innerHTML = `<b>Твоя админка</b><small>${g ? 'Подарки и сколько их осталось' : 'Цены и наличие'}</small>${S.it.map((x, i) => `<div class="ar"><span>${x.n}</span><div><button class="pm" data-m="${i}" aria-label="Меньше: ${x.n}">−</button><output data-o="${i}">${g ? x.p : eur(x.p)}</output><button class="pm" data-l="${i}" aria-label="Больше: ${x.n}">+</button><button class="sw" role="switch" data-s="${i}" aria-checked="${x.on}" aria-label="Показывать: ${x.n}"><i></i></button></div></div>`).join('')}<div class="fd" aria-live="polite"></div>`;
  }
  const feed = () => { $('.fd').innerHTML = `<b>Новые заявки</b>${S.log.length ? S.log.slice(0, 2).map((t, i) => `<p class="${i ? '' : 'nw1'}">${t}</p>`).join('') : '<p>Нажми кнопку на телефоне, и заявка появится здесь.</p>'}`; }, add = t => { S.log.unshift(t); feed(); };
  const again = s => { const b = $(s, $('.ph')); if (b) b.focus({ preventScroll: true }); }; // телефон перерисован: возвращаем фокус тем, кто идёт с клавиатуры
  $('#nw').onclick = e => {
    const b = e.target.closest('button,[data-pick]'); if (!b || !S) return; const q = b.dataset, g = N.demo.kind === 'game';
    if ('want' in q) return want({ kind: 'order', niche: N.id, pack: N.pack });
    if (q.m || q.l) { const i = +(q.m || q.l), x = S.it[i], step = g ? 1 : x.p >= 400 ? 20 : x.p >= 100 ? 5 : 1; x.p = Math.max(g ? 0 : step, x.p + (q.m ? -step : step)); $(`[data-o="${i}"]`).textContent = g ? x.p : eur(x.p); phone(); const p = $(`[data-p="${i}"]`); if (p) p.classList.add('pop'); return; }
    if (q.s) { const x = S.it[+q.s]; x.on = !x.on; b.setAttribute('aria-checked', x.on); return phone(); }
    if (q.t) { const x = S.it[S.pick]; S.busy[q.t] = 1; phone(); again('.tm button:not(:disabled)'); return add(`${x.n}, ${q.t}, ${eur(x.p)}`); }
    if (q.pick) { S.pick = +q.pick; phone(); return again('.tm button:not(:disabled)'); }
    if (q.buy) { const x = S.it[+q.buy]; add(`${x.n}, ${eur(x.p)}`); b.textContent = 'Готово'; return void setTimeout(() => { if (b.isConnected) b.textContent = N.demo.act; }, 1300); }
    if (q.c) { const L = S.it.filter(x => x.on && x.p > 0); if (!L.length) return; let r = Math.random() * L.reduce((a, x) => a + x.p, 0), x = L.find(x => (r -= x.p) < 0) || L[0]; x.p--; S.card = { i: +q.c, n: x.n }; $(`[data-o="${S.it.indexOf(x)}"]`).textContent = x.p; phone(); again('[data-again]'); return add(`Гость выиграл: ${x.n}`); }
    if ('again' in q) { S.card = null; phone(); again('[data-c]'); }
  };
  tabs.onclick = e => { const b = e.target.closest('[data-n]'); if (b) open(b.dataset.n, true); };
  tabs.onkeydown = e => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!k) return; const L = D.NICHES, i = (L.indexOf(N) + k + L.length) % L.length; e.preventDefault(); open(L[i].id, true); $('#t-' + L[i].id).focus(); };

  /* ---------- цены ---------- */
  const AI = '<div class="ai"><b>Как работает ассистент</b><q class="me">Подними цены на завтраки на 10% с понедельника</q><q class="he">Подготовил: 6 позиций, новые цены с понедельника. Применить?</q><q class="me">Да. И что с продажами за неделю?</q><q class="he">Собрал отчёт. Вечера среды слабее остальных, могу предложить акцию.</q><small>Пример разговора</small></div>';
  $('.pk').innerHTML = D.PACKS.map(p => { const x = `<h3>${p.n}</h3><div class="e"><small>от</small>${eur(p.eur)}</div><p>${p.d}</p><ul>${p.has.map(h => `<li>${h}</li>`).join('')}</ul><button class="btn${p.id === 'full' ? ' pri' : ''}" data-p0="${p.id}">Выбрать</button>`; return `<article class="${p.id}">${p.id === 'full' ? `<div>${x}</div>${AI}` : x}</article>`; }).join('');
  $('.wk').innerHTML = D.WORKS.map(w => `<button data-p0="${w.id}"><span>${w.n}</span><b>от ${eur(w.eur)}</b></button>`).join('');
  $('#ceny').onclick = e => { const b = e.target.closest('[data-p0]'); if (b) want({ kind: 'order', pack: b.dataset.p0 }); };

  /* ---------- заявка ---------- */
  const opt = (v, t) => `<option value="${v}">${t}</option>`, me = () => (RA.session() || {}).user || {};
  $('.zk').innerHTML = `<div class="l"><h2></h2><p></p><div class="sum" aria-live="polite"></div></div><form novalidate><div class="sg"><button type="button" data-k="order">Заказать</button><button type="button" data-k="ask">Спросить</button></div>
    <div class="f2"><label class="fl"><span>Твоё дело</span><select class="f" name="niche">${opt('', 'Другое')}${D.NICHES.map(n => opt(n.id, n.n)).join('')}</select></label><label class="fl" id="fP"><span>Что нужно</span><select class="f" name="pack">${opt('', 'Помогите выбрать')}<optgroup label="Уровни">${D.PACKS.map(p => opt(p.id, p.n)).join('')}</optgroup><optgroup label="Отдельные работы">${D.WORKS.map(p => opt(p.id, p.n)).join('')}</optgroup></select></label></div>
    <label class="fl"><span id="fT"></span><textarea class="f" name="text" maxlength="3000" aria-describedby="dvE"></textarea></label>
    <div class="f2"><label class="fl"><span>Имя</span><input class="f" name="name" maxlength="60" autocomplete="name" aria-describedby="dvE"></label><label class="fl"><span>Telegram, WhatsApp или почта</span><input class="f" name="contact" maxlength="80" autocapitalize="off" autocorrect="off" aria-describedby="dvE"></label></div>
    <p class="er" id="dvE" role="alert"></p><button class="btn key">Отправить</button><p class="lg1">Отправляя, ты соглашаешься с <a href="privacy" target="_blank">политикой конфиденциальности</a>.</p></form>`;
  const F = $('.zk form'), el = n => F.elements[n], val = () => ({ kind: KIND, niche: el('niche').value, pack: KIND === 'ask' ? '' : el('pack').value, text: el('text').value.trim(), name: el('name').value.trim(), contact: el('contact').value.trim() });
  function mode() {
    const ask = KIND === 'ask', p = !ask && D.pick(el('pack').value); $$('[data-k]', F).forEach(b => b.setAttribute('aria-pressed', b.dataset.k === KIND)); $('#fP').hidden = ask; $('#fT').textContent = ask ? 'Твой вопрос' : 'Что хочешь получить'; el('text').placeholder = ask ? 'Спроси о цене, сроках, возможностях' : 'Чем занимаешься, что сейчас неудобно, что хочешь изменить';
    $('.zk .l h2').textContent = ask ? 'Спроси у разработчиков' : 'Расскажи о своём проекте'; $('.zk .l p').textContent = ask ? 'Опиши, что хочешь понять. Ответим простыми словами.' : 'Хватит пары предложений. Детали уточним в переписке.'; $('.sum').innerHTML = p ? `${p.n}<strong>от ${eur(p.eur)}</strong>` : '';
  }
  function want(o) { if (!F.isConnected) return location.assign('razrabotka?d=' + N.id + '#zakaz'); KIND = o.kind; if (o.niche) el('niche').value = o.niche; if (o.pack) el('pack').value = o.pack; mode(); $('#zakaz').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
  const fail = (t, k) => { $('#dvE').textContent = t; $$('.f', F).forEach(x => x.toggleAttribute('aria-invalid', false)); if (k) { el(k).setAttribute('aria-invalid', 'true'); el(k).focus(); } };
  const hello = (v, code) => `Здравствуйте! Меня зовут ${v.name}. ${code ? `Моя заявка на разработку ${code}.` : KIND === 'ask' ? 'У меня вопрос о разработке.' : 'Хочу заказать разработку.'}\n\n${D.text(v)}${code ? '' : `\n\nКонтакт: ${v.contact}`}`;
  F.onclick = e => { const b = e.target.closest('[data-k]'); if (b) { KIND = b.dataset.k; fail(''); mode(); } }; F.onchange = mode; F.oninput = e => { e.target.removeAttribute('aria-invalid'); $('#dvE').textContent = ''; };
  F.onsubmit = async e => {
    e.preventDefault(); const v = val(), b = $('.btn.key', F); if (v.text.length < 5) return fail(KIND === 'ask' ? 'Напиши свой вопрос' : 'Опиши задачу хотя бы парой слов', 'text'); if (!v.name) return fail('Как к тебе обращаться?', 'name'); if (v.contact.length < 4) return fail('Оставь контакт, чтобы мы ответили', 'contact');
    fail(''); b.disabled = true; b.textContent = 'Отправляем…';
    try { const r = await RA.u('POST', '/api/dev/ask', v); $('.zk').innerHTML = `<div class="dn" tabindex="-1"><h2>${KIND === 'ask' ? 'Вопрос у нас' : 'Заявка у нас'}</h2><p>Номер ${esc(r.code)}. Ответим сюда: ${esc(v.contact)}. Если хочешь быстрее, напиши в Telegram: текст уже готов.</p><a class="btn key" href="${esc(RA_TG(hello(v, r.code)))}" target="_blank" rel="noopener">Открыть Telegram</a></div>`; const d = $('.dn'); d.focus({ preventScroll: true }); d.scrollIntoView({ block: 'center' }); }
    catch (x) { b.disabled = false; b.textContent = 'Отправить'; fail(x.status === 400 || x.status === 429 ? x.message : 'Заявка не отправилась. Попробуй ещё раз или отправь её в Telegram, текст сохранён.'); if (x.status !== 400 && !$('#dvT')) $('#dvE').insertAdjacentHTML('afterend', '<a class="btn" id="dvT" target="_blank" rel="noopener">Отправить в Telegram</a>'); if ($('#dvT')) $('#dvT').href = RA_TG(hello(v)); }
  };
  $$('.hi [data-kind]').forEach(a => a.onclick = e => { e.preventDefault(); want({ kind: a.dataset.kind }); });

  RAShell('razrabotka'); const id = new URLSearchParams(location.search).get('d'); open(id); if (D.niche(id)) el('niche').value = id;
  const u = me(); el('name').value = u.name || ''; el('contact').value = u.contact || ''; mode();
  if (D.niche(id) && !location.hash) requestAnimationFrame(() => $('#delo').scrollIntoView()); else if (location.hash === '#zakaz') requestAnimationFrame(() => $('#zakaz').scrollIntoView());
})();
