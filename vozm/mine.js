/* РаДар · купленные карты «Возможностей»: плитка со стадией и окно управления. Одно и то же на /karty и /pokupki.
   RAMINE.init({me, set, card, closed})  me() ответ /api/vozm/me, set(m) принять новый ответ, card(id) карта каталога, closed() окно закрылось
   RAMINE.tiles(el, L) плитки · RAMINE.sheet(id) окно карты · RAMINE.live(m) ещё в работе · RAMINE.dialog, RAMINE.close общее окно */
(function () {
  'use strict';
  const V = RAVOZM, { icon, KS } = RAOPEN, esc = raEsc, toast = raToast, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const num = n => Math.round(n).toLocaleString('ru-RU').replace(/\s/g, '\u2009'), price = p => KS.filter(k => p[k]).map(k => `<span>${icon(k)} ${num(p[k])}</span>`).join('');
  const plural = (n, a, b, c) => { const m = n % 100, k = n % 10; return m > 10 && m < 15 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };
  const left = t => { const d = Math.floor(t / 864e5), h = Math.floor(t % 864e5 / 36e5), m = Math.floor(t % 36e5 / 6e4); return d ? `${d} ${plural(d, 'день', 'дня', 'дней')} ${h} ч` : `${h} ч ${m} мин`; };
  let H = {}; const by = id => (H.card && H.card(id)) || V.byId[id];

  /* ---------- стадии ---------- */
  /* карту применила галерея: дальше она живёт в заказе картины */
  const inArt = m => m.pick === 'paint' && /, заказ галереи$/.test(m.msg || ''), live = m => ['open', 'ask', 'yes'].includes(m.status) || m.till > Date.now();
  const ST = { open: ['Можно использовать', 'w'], ask: ['Ждёт Александра', ''], yes: ['Подтверждена', 'y'], done: ['Исполнена', ''], no: ['Не сейчас', ''], back: ['Возвращена', ''] }, STEP = { open: 1, ask: 2, yes: 3, done: 4 };
  const stOf = m => inArt(m) && m.status === 'yes' ? ['В заказе картины', 'y'] : m.till ? (m.till > Date.now() ? [`Действует ещё ${left(m.till - Date.now())}`, 'y'] : ['Закончилась', '']) : ST[m.status];
  /* путь покупки: L названия шагов, n сколько уже пройдено */
  const track = (L, n) => `<ol class="trk">${L.map((t, i) => `<li class="${i < n ? 'on' : ''}"${i === n - 1 ? ' aria-current="step"' : ''}>${t}</li>`).join('')}</ol>`;

  /* ---------- плитки ---------- */
  const eye = new IntersectionObserver(es => es.forEach(e => {
    const a = $('[data-art]', e.target); if (e.isIntersecting && !a.firstChild) a.innerHTML = RAKART(V.byId[a.dataset.art]);
    const s = a.firstChild; e.target.classList.toggle('vis', e.isIntersecting); if (!s || !s.pauseAnimations) return;
    if (calm) { s.setCurrentTime(2.5); s.pauseAnimations(); } else e.isIntersecting ? s.unpauseAnimations() : s.pauseAnimations();
  }), { rootMargin: '120px' });
  const next = m => m.status === 'open' ? ['Использовать', 1] : m.status === 'yes' && !inArt(m) ? [m.pct ? 'Оплатить часть' : 'Договориться', 1] : ['Подробнее', 0];
  function tile(m) {
    const c = by(m.card); if (!c) return ''; const s = stOf(m), n = next(m), on = live(m);
    return `<article class="mt${on ? '' : ' old'}" style="--c:${c.c}"><button class="kc t${c.tier}" data-m="${m.id}" aria-label="${esc(m.name)}: ${s[0]}"><span class="tg"><span>${V.TIERS[c.tier].n}</span></span><span class="ar" data-art="${m.card}"></span><span class="nm">${esc(m.name)}</span><span class="sta ${s[1]}">${s[0]}</span></button>${on && c.kind !== 'auto' ? `<div class="steps" aria-hidden="true">${[1, 2, 3, 4].map(i => `<i class="${i <= STEP[m.status] ? 'on' : ''}"></i>`).join('')}</div><button class="btn${n[1] ? ' go1' : ''}" data-m="${m.id}">${n[0]}</button>` : ''}</article>`;
  }
  const ORD = { open: 0, yes: 1, ask: 2 }, ord = m => ORD[m.status] ?? 3, sort = L => [...L].sort((a, b) => ord(a) - ord(b) || b.id - a.id);
  function tiles(el, L) { el.classList.add('mts'); el.innerHTML = sort(L).map(tile).join(''); $$('.kc', el).forEach(x => eye.observe(x)); $$('[data-m]', el).forEach(b => b.onclick = () => sheet(+b.dataset.m)); }

  /* ---------- окно ---------- */
  let DL = null;
  const close = () => { if (!DL) return; DL.remove(); DL = null; document.documentElement.style.overflow = ''; if (H.closed) H.closed(); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && DL && !$('.rit')) close(); });
  function dialog(c, html, one) {
    const y = DL && DL.scrollTop; if (DL) DL.remove(); DL = document.createElement('div'); DL.className = 'dl'; DL.style.setProperty('--c', c); if (y != null) DL.style.animation = 'none'; DL.setAttribute('role', 'dialog'); DL.setAttribute('aria-modal', 'true'); DL.innerHTML = `<button class="x" aria-label="Закрыть">✕</button><div class="dw${one ? ' one' : ''}">${html}</div>`; document.body.append(DL); document.documentElement.style.overflow = 'hidden'; if (y) DL.scrollTop = y;
    $('.x', DL).onclick = close; DL.onclick = e => { if (e.target === DL) close(); };
    const t = $('.tl', DL), k = t && $('.kc', t); if (k && !calm) { t.onpointermove = e => { const r = t.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5; k.style.transform = `rotateY(${x * 18}deg) rotateX(${-y * 14}deg)`; }; t.onpointerleave = () => k.style.transform = ''; } return DL;
  }
  const calc = (pid, pct) => { const s = V.split(pid, pct); return s ? `Александр берёт на себя <u>${num(s.ra)} ${s.cur}</u>, твоя часть ${num(s.you)} ${s.cur}` : `Цену назовёт Александр, <u>${pct}%</u> возьмёт на себя`; };
  const tier = c => `<div class="tier" style="--tc:${V.TIERS[c.tier].c}">${V.TIERS[c.tier].n} · ${V.CATS.find(k => k.id === c.cat).n}</div>`;
  const face = c => `<div class="kc t${c.tier} big vis" style="--c:${c.c}"><span class="tg"><span>${V.TIERS[c.tier].n}</span></span><span class="ar">${RAKART(V.byId[c.id])}</span><span class="nm">${esc(c.n)}</span><span class="pr">${price(c.price)}</span></div>`;
  function sheet(id) {
    const ME = H.me(), m = ME && ME.mine.find(x => x.id === id); if (!m) return; const c = by(m.card), pct = c.kind === 'pct', step = STEP[m.status], s = stOf(m), P = pct && m.status === 'open', only = P && c.on.length === 1, pick = m.pick || (only ? c.on[0] : ''), gal = inArt(m) && m.status === 'yes';
    const txt = `Здравствуйте, Александр! Моя карта ${m.code}: «${m.name}»${pick ? ', ' + V.PRODUCTS[pick][0] : ''}.`;
    const d = dialog(c.c, `<div class="tl">${face(c)}</div><div>${tier(c)}<h2>${esc(m.name)}</h2>${step && c.kind !== 'auto' ? track(['У тебя', 'Заявка', 'Подтверж\u00ADдена', 'Исполнена'], step) : ''}<p class="s">${s[0]}${c.kind === 'auto' ? '' : ' · ' + m.code}</p>
      ${m.status !== 'open' && m.pick ? `<p><b>${esc(V.PRODUCTS[m.pick][0])}</b><br>${calc(m.pick, m.pct)}</p>` : m.status !== 'open' ? `<p>${esc(c.d)}</p>` : ''}
      ${m.reply ? `<div class="rep"><small>Александр</small><div>${esc(m.reply)}</div></div>` : ''}
      ${P ? `<p>${only ? esc(c.d) : `Выбери, к чему применить ${m.pct}%.`}</p><div class="pf">${c.on.map((k, i) => `<button class="pi ${pick === k ? 'on' : ''}" data-p="${k}" style="--k:${i}"><b>${esc(V.PRODUCTS[k][0])}</b><span>${calc(k, m.pct)}</span></button>`).join('')}</div>` : m.status === 'open' ? `<p>${esc(c.d)}</p>` : ''}
      ${m.status === 'open' ? `<label class="fl" style="margin-top:18px"><span>Куда тебе ответить</span><input class="f" id="fc" maxlength="80" placeholder="Telegram, WhatsApp или телефон" value="${esc(ME.contact)}"></label><label class="fl"><span>${{ meet: 'Город и удобное время', gift: 'Пожелание, если есть', art: 'Какая картина откликается' }[c.cat] || 'Что важно знать Александру'}</span><textarea class="f" id="fm" rows="3" maxlength="1000"></textarea></label><div class="act"><button class="btn key" data-ask>Отправить Александру</button>${m.gift ? '' : '<button class="btn" data-back>Вернуть карту и запасы</button>'}</div><p class="hint">Александр увидит заявку в своём кабинете и ответит. Ответ придёт в уведомления.</p>`
      : m.status === 'ask' ? `<p class="hint">Заявка у Александра. Ответ придёт в уведомления на платформе.</p><div class="act"><a class="btn key" href="${RA_TG(txt)}" target="_blank" rel="noopener">Написать в Telegram</a><a class="btn" href="${RA_WA(txt)}" target="_blank" rel="noopener">Написать в WhatsApp</a></div>`
      : gal ? '<p class="hint">Карта уменьшила цену картины. Если бронь отменится, карта вернётся к тебе.</p><div class="act"><a class="btn key" href="galereya#my">Открыть заказ картины</a></div>'
      : m.status === 'yes' ? `<div class="act"><a class="btn key" href="${RA_TG(txt)}" target="_blank" rel="noopener">${pct ? 'Оплатить свою часть через Telegram' : 'Договориться в Telegram'}</a><a class="btn" href="${RA_WA(txt)}" target="_blank" rel="noopener">Написать в WhatsApp</a></div>` : ''}</div>`);
    const send = (b, w) => RA.u('POST', '/api/vozm/mine/' + id, { t: b, ...w }); let cur = pick;
    $$('[data-p]', d).forEach(b => b.onclick = () => { cur = b.dataset.p; $$('.pi', d).forEach(x => x.classList.toggle('on', x === b)); send('pick', { pick: cur }).then(r => H.set(r)).catch(e => toast(e.message)); });
    const a = $('[data-ask]', d); if (a) a.onclick = async () => { if (P && !cur) { toast('Сначала выбери продукт'); return $('.pf', d).scrollIntoView({ behavior: 'smooth', block: 'center' }); } const contact = $('#fc', d).value.trim(); if (contact.length < 3) { toast('Оставь контакт для ответа'); return $('#fc', d).focus(); } a.disabled = true; try { H.set(await send('ask', { pick: cur || undefined, contact, msg: $('#fm', d).value })); sheet(id); toast('Заявка у Александра'); } catch (e) { a.disabled = false; toast(e.message || 'Не получилось'); } };
    const k = $('[data-back]', d); if (k) k.onclick = async () => { if (!k.dataset.y) { k.dataset.y = 1; k.textContent = 'Точно вернуть?'; return; } try { const r = await send('back'); close(); H.set(r); toast('Карта возвращена, запасы на балансе'); } catch (e) { toast(e.message); } };
  }
  window.RAMINE = { init: h => { H = h; }, tiles, sheet, live, stOf, left, track, dialog, close, calc, tier, opened: () => !!DL };
})();
