/* РаДар · страница «Запасы» (/zapasy). Каталог: server/ra-shop-cat.js, рисунки: shop/art.js, открытие: vozm/open.js, API: server/ra-shop.js
   Адреса: /zapasy#my заказы · /zapasy#box-2 сразу открыть товар · /zapasy?for=meet-uzhin подобрать недостающее для карты */
(function () {
  'use strict';
  const S = RASHOP, V = RAVOZM, { icon, orb, K, KS } = RAOPEN, esc = raEsc, toast = raToast, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const num = n => Math.round(n).toLocaleString('ru-RU').replace(/\s/g, '\u2009'), usd = n => (Number.isInteger(+n) ? num(n) : (+n).toFixed(2).replace('.', ',')) + '\u00a0$', app = $('#app'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const plural = (n, a, b, c) => { const m = n % 100, k = n % 10; return m > 10 && m < 15 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };
  window.RAUI = { esc, toast };
  let ITEMS = S.L.map(x => ({ ...x })), CARDS = V.CARDS, ODDS = S.odds(V.CARDS).map(g => ({ id: g.id, p: g.p, cards: g.cards.map(c => c.id) })), LEGAL = {}, ME = null, OF = 'energy', GOAL = new URLSearchParams(location.search).get('for') || '';
  const by = id => ITEMS.find(x => x.id === id), cardBy = id => CARDS.find(c => c.id === id), sum = w => KS.filter(k => w[k]).map(k => `<span>${icon(k)} ${num(w[k])}</span>`).join(''), times = (w, n) => Object.fromEntries(KS.map(k => [k, w[k] * n]));
  /* что откроет покупка сама по себе: самые ценные карты, на которые её хватает */
  const opens = (w, n) => CARDS.filter(c => c.kind === 'ra' && !c.off && V.cover(w, c.price)).sort((a, b) => V.worth(b.price) - V.worth(a.price)).slice(0, n);
  const DOC = '<a href="oferta" target="_blank">оферты</a>', eye = new IntersectionObserver(es => es.forEach(e => { const s = $('svg', e.target); if (s && s.pauseAnimations && !calm) e.isIntersecting ? s.unpauseAnimations() : s.pauseAnimations(); e.target.classList.toggle('vis', e.isIntersecting); }), { rootMargin: '80px' });
  const still = r => $$('svg', r).forEach(s => { if (calm && s.pauseAnimations) { s.setCurrentTime(2); s.pauseAnimations(); } });

  /* ---------- товары ---------- */
  const eco = x => { const e = S.saved(x); return e ? `<em class="eco">экономия ${e}%</em>` : ''; };
  const plus = x => (x.plus || []).map(p => `<li class="pl">${S.PLUS[p][0]}</li>`).join('');
  const boxCard = x => { const L = opens(x.w, 2); return `<button class="bx b${x.size}" data-buy="${x.id}" style="--c:${x.c}"><span class="pic">${RASHOPART(x)}</span><span class="in"><span class="hd"><b>${esc(x.s)}</b>${eco(x)}</span><span class="wt">${sum(x.w)}</span><ul>${plus(x)}${L.map(c => `<li>хватит на «${esc(c.n)}»</li>`).join('')}</ul><span class="ft"><strong>${usd(x.usd)}</strong><i>Выбрать</i></span></span></button>`; };
  const packCard = x => `<button class="pk" data-buy="${x.id}" style="--c:${x.c}"><span class="pic">${RASHOPART(x)}</span><span class="hd"><b>${esc(x.s)}</b>${eco(x)}</span><span class="wt">${sum(x.w)}</span><strong>${usd(x.usd)}</strong></button>`;
  const cost = c => V.worth(c.price) / S.USD, group = id => S.CARD.find(g => g.id === id);
  function oddsOf(x, full) {
    if (x.rnd === 'spark') return `<div class="od">${S.SPARK.map((t, i) => { const [e, r, s] = [0, 1, 2].map(m => S.sparkOf(i, m)); return `<div style="--w:${t[0] / 40 * 100}%;--t:${V.TIERS[t[2]].c}"><b>${t[0]}%</b><span>${icon('energy')} ${num(e.energy)} <u>или</u> ${icon('resource')} ${num(r.resource)} <u>или</u> ${icon('state')} ${num(s.state)} <u>или смесь</u></span></div>`; }).join('')}</div>`;
    const O = (ME && ME.odds) || ODDS; return `<div class="od">${O.map((g, i) => { const L = g.cards.map(cardBy).filter(Boolean).sort((a, b) => cost(a) - cost(b)); return `<div style="--w:${g.p}%;--t:${['#8FD3FF', '#C9A6FF', '#FF6A55', '#FFB21A'][i]}"><b>${g.p}%</b><span>${group(g.id).n}<small>${L.length ? `${L.length} ${plural(L.length, 'карта', 'карты', 'карт')}, ${L.length > 1 ? `ценность от ${usd(Math.round(cost(L[0])))} до ${usd(Math.round(cost(L[L.length - 1])))}` : `ценность ${usd(Math.round(cost(L[0])))}`}` : 'в этом месяце разобраны, их шанс перешёл соседней группе'}</small>${full && L.length ? `<small class="ls">${L.map(c => esc(c.n)).join(', ')}. Шанс каждой ${(g.p / L.length).toFixed(1).replace('.', ',')}%</small>` : ''}</span></div>`; }).join('')}</div>`;
  }
  const rndCard = x => `<div class="rn r-${x.rnd}" style="--c:${x.c}"><div class="pic">${RASHOPART(x)}</div><div><div class="hd"><b>${esc(x.n)}</b><strong>${usd(x.usd)}</strong></div><p>${esc(x.d)}${x.rnd === 'card' ? ` Не подошла? Верни её, и на баланс придёт ${sum(S.BACK)}: это полная цена по курсу.` : ' В среднем внутри чуть больше, чем ты заплатил.'}</p><h4>Шансы</h4>${oddsOf(x)}<button class="btn key" data-buy="${x.id}">${x.rnd === 'card' ? 'Вытянуть карту' : 'Взять искру'} за ${usd(x.usd)}</button></div></div>`;

  /* ---------- страница ---------- */
  const FAQ = [
    ['Когда придут запасы?', 'Сразу после подтверждённой оплаты. Если ты платишь через Александра, он отметит оплату в своём кабинете, и в колокольчик придёт уведомление.'],
    ['Можно ли обойтись без покупок?', 'Да. Всё то же самое копится за игру, тесты, разборы и ежедневный вход. Покупка только ускоряет путь.'],
    ['Карта открывается сразу?', 'Карта открывается сразу, а саму встречу, разбор или подарок Александр подтверждает лично. Если не сложится, вся цена карты вернётся на баланс.'],
    ['Можно вернуть деньги?', 'Да, за неоткрытое и непотраченное. Условия и сроки описаны на странице <a href="vozvrat">возврата</a>.'],
    ['Можно вывести запасы обратно в деньги?', 'Нет. Это внутренние единицы РаДара: их нельзя продать, передать другому человеку или обменять на деньги.']];
  function page() {
    const on = ITEMS.filter(x => !x.off), box = on.filter(x => x.kind === 'box'), rnd = on.filter(x => x.kind === 'rnd'), hero = S.byId['box-4'];
    app.innerHTML = `<div class="wrap kw zp"><section class="zh"><div><div class="k">Запасы · пакеты и боксы</div><h1>Не хватает до своей карты? Пополни запас</h1><p>Возьми что-то одно, все три сразу или бокс, где запасов больше за те же деньги.</p><div class="rate"><b>1 $</b><i>=</i><span>${icon('energy')} 100</span><i>или</i><span>${icon('resource')} 33</span><i>или</i><span>${icon('state')} 11</span></div></div><div class="hero" aria-hidden="true">${RASHOPART(hero)}</div></section>
      <div id="bal"></div><div id="goal"></div><div id="my"></div>
      ${box.length ? `<section class="zs" id="boxes"><header><h2>Боксы</h2><p>Энергия, ресурсы и состояние вместе. Чем больше бокс, тем дешевле каждая единица.</p></header><div class="bxs">${box.map(boxCard).join('')}</div></section>` : ''}
      <section class="zs" id="packs"><header><h2>Пакеты</h2><p>Когда не хватает чего-то конкретного.</p></header><div class="seg" id="of"></div><div class="pks" id="pks"></div></section>
      ${rnd.length ? `<section class="zs" id="case"><header><h2>На волю случая</h2><p>Содержимое неизвестно до открытия. Шансы честные: по ним и выбирает сервер. Только с 18 лет.</p></header><div class="rns">${rnd.map(rndCard).join('')}</div></section>` : ''}
      <section class="zs how"><h2>Как это работает</h2><ol><li><b>Выбери</b><span>Пакет, бокс или случайную покупку.</span></li><li><b>Оплати</b><span>Откроется Telegram Александра с готовым текстом заказа. Он подскажет способ оплаты.</span></li><li><b>Открывай карты</b><span>Запасы придут на общий баланс: он один для карт, игры «Ра» и всей платформы.</span></li></ol></section>
      <section class="zs"><h2>Вопросы</h2><div class="faq">${FAQ.map(x => `<details><summary>${x[0]}</summary><p>${x[1]}</p></details>`).join('')}</div></section>
      <footer class="lgf"><nav><a href="oferta">Публичная оферта</a><a href="privacy">Политика конфиденциальности</a><a href="soglasie">Согласие на обработку данных</a><a href="vozvrat">Оплата и возврат</a><a href="rekvizity">Контакты и реквизиты</a></nav><p>${LEGAL.seller ? esc(LEGAL.seller) + (LEGAL.regno ? ' · ' + esc(LEGAL.regno) : '') : ''}</p></footer></div>`;
    $$('.pic,.hero').forEach(x => eye.observe(x)); still(app); wire(app); bal(); goal(); orders(); packs();
  }
  const wire = r => $$('[data-buy]', r).forEach(b => b.onclick = () => buy(b.dataset.buy, +b.dataset.n || 1));
  function packs() {
    const el = $('#of'), T = S.ONE.filter(o => ITEMS.some(x => x.of === o[0] && !x.off)); if (!T.length) return $('#packs').remove(); if (!T.some(o => o[0] === OF)) OF = T[0][0];
    el.innerHTML = T.map(o => `<button data-of="${o[0]}" class="${OF === o[0] ? 'on' : ''}">${o[0] === 'all' ? '' : icon(o[0])}${o[1]}</button>`).join(''); $$('[data-of]').forEach(b => b.onclick = () => { OF = b.dataset.of; packs(); });
    const g = $('#pks'); g.innerHTML = ITEMS.filter(x => x.of === OF && !x.off).map(packCard).join(''); $$('.pic', g).forEach(x => eye.observe(x)); still(g); wire(g);
  }
  function bal() { const el = $('#bal'); el.innerHTML = ME ? `<div class="bal">${KS.map(k => `<div class="bo" style="--c:${K[k][0]}">${orb(k)}<div><b>${num(ME.w[k])}</b><span>${K[k][1]}</span></div></div>`).join('')}</div>` : ''; still(el); }

  /* подбираем недостающее: самый дешёвый способ добрать до карты, с учётом того, что уже есть и что можно переплавить */
  function plans(c) {
    const h = ME ? ME.w : { energy: 0, resource: 0, state: 0 }, L = [];
    for (const x of ITEMS) { if (x.rnd || x.off) continue; for (let n = 1; n <= 9; n++) if (V.cover(Object.fromEntries(KS.map(k => [k, h[k] + x.w[k] * n])), c.price)) { L.push({ x, n, usd: x.usd * n }); break; } }
    return L.sort((a, b) => a.usd - b.usd || S.worth(b.x.w) * b.n - S.worth(a.x.w) * a.n).slice(0, 3);
  }
  function goal() {
    const el = $('#goal'), c = GOAL && cardBy(GOAL); if (!c || c.off) return el.innerHTML = ''; const h = ME ? ME.w : { energy: 0, resource: 0, state: 0 }, short = Object.fromEntries(KS.map(k => [k, Math.max(0, c.price[k] - h[k])])), done = ME && V.cover(h, c.price), L = done ? [] : plans(c);
    el.innerHTML = `<section class="gl" style="--c:${c.c}"><div class="gp">${RAKART(V.byId[c.id])}</div><div><div class="k">Твоя цель</div><h2>${esc(c.n)}</h2>${done ? '<p>Запасов уже хватает.</p>' : `<p>Не хватает ${sum(short)}</p>`}<div class="gb">${done ? `<a class="btn key" href="karty#${c.id}">Открыть карту</a>` : L.map((p, i) => `<button class="btn ${i ? '' : 'key'}" data-buy="${p.x.id}" data-n="${p.n}">${esc(p.x.n)}${p.n > 1 ? ' × ' + p.n : ''} · ${usd(p.usd)}</button>`).join('') || '<a class="btn" href="#boxes">Собрать из нескольких боксов</a>'}</div></div></section>`;
    still(el); wire(el);
  }

  /* ---------- заказы ---------- */
  const ST = { new: ['Ждёт оплаты', 'w'], paid: ['Оплачен', 'y'], no: ['Закрыт', ''], off: ['Отменён', ''], back: ['Деньги возвращены', ''] };
  function orders() {
    const el = $('#my'); if (!ME) return el.innerHTML = ''; const L = ME.orders, act = L.filter(o => o.status === 'new' || o.left > 0), old = L.filter(o => !act.includes(o)); if (!L.length) return el.innerHTML = '';
    const row = o => { const x = S.byId[o.item] || { c: '#E8C27A' }, s = o.left > 0 ? [`Открыть: ${o.left}`, 'y'] : ST[o.status]; return `<button class="mi" data-o="${o.id}" style="--c:${x.c}"><span class="pic sp">${x.kind ? RASHOPART(x) : ''}</span><span><b>${esc(o.name)}${o.n > 1 ? ' × ' + o.n : ''}</b><small>${o.code} · ${usd(o.usd)}</small></span><em class="${s[1]}">${s[0]}</em></button>`; };
    el.innerHTML = `<section class="zs"><header><h2>Твои заказы</h2><p><a href="pokupki"><u>Все мои покупки</u></a></p></header>${act.length ? `<div class="my">${act.map(row).join('')}</div>` : ''}${old.length ? `<details class="oldo"><summary>История: ${old.length}</summary><div class="my">${old.map(row).join('')}</div></details>` : ''}</section>`;
    $$('.pic', el).forEach(x => eye.observe(x)); still(el); $$('[data-o]', el).forEach(b => b.onclick = () => { const o = ME.orders.find(x => x.id === +b.dataset.o); o.left > 0 ? reveal(o) : done(o); });
  }

  /* ---------- окна ---------- */
  let DL = null; const close = () => { if (!DL) return; DL.remove(); DL = null; document.documentElement.style.overflow = ''; if (S.byId[location.hash.slice(1)]) history.replaceState(null, '', location.pathname + location.search); };
  addEventListener('keydown', e => { if (e.key === 'Escape' && DL && !$('.rit')) close(); });
  function dialog(x, html) {
    const y = DL ? DL.scrollTop : 0, re = !!DL; if (DL) DL.remove(); DL = document.createElement('div'); DL.className = 'dl shop'; if (re) DL.style.animation = 'none'; DL.style.setProperty('--c', x.c); DL.setAttribute('role', 'dialog'); DL.setAttribute('aria-modal', 'true'); DL.setAttribute('aria-label', x.n); DL.innerHTML = `<button class="x" aria-label="Закрыть">✕</button><div class="dw"><div class="big">${x.kind ? RASHOPART(x) : ''}</div><div>${html}</div></div>`;
    document.body.append(DL); document.documentElement.style.overflow = 'hidden'; still(DL); if (re) DL.scrollTop = y; $('.x', DL).onclick = close; DL.onclick = e => { if (e.target === DL) close(); }; return DL;
  }
  const login = then => RAShell.auth('reg', () => { RAShell('zapasy'); load().then(then); }, { title: 'Сначала профиль', sub: 'Запасы, заказы и карты привязаны к аккаунту.' });
  function buy(id, n = 1) {
    const x = by(id); if (!x || x.off) return toast('Этого сейчас нет в продаже'); if (!RA.tok()) return login(() => buy(id, n)); const max = x.max === 1 ? 1 : x.rnd && ME ? Math.min(x.max, Math.max(1, ME.room[x.rnd])) : 9, none = x.rnd && ME && !ME.room[x.rnd] && !ME.orders.some(o => o.item === id && o.status === 'new');
    n = Math.min(n, max); const L = x.w ? opens(x.w, 3) : [];
    const d = dialog(x, `<h2>${esc(x.n)}</h2>${x.d ? `<p>${esc(x.d)}</p>` : ''}${x.w ? `<div class="wt lg" id="wt"></div>` : ''}${(x.plus || []).map(p => `<p class="s"><b>${S.PLUS[p][0]}</b>: ${S.PLUS[p][1]}.</p>`).join('')}${L.length ? `<p class="s">Хватит, например, на: ${L.map(c => `«${esc(c.n)}»`).join(', ')}.</p>` : ''}
      ${x.rnd ? `<h4>Шансы</h4>${oddsOf(x, 1)}<p class="s">${S.LIMIT[x.rnd][1]}. Содержимое определяется в момент открытия.${x.rnd === 'card' ? ' Карту можно вернуть, тогда на баланс придёт её полная цена по курсу.' : ''}</p>` : ''}
      ${max > 1 ? `<div class="stp"><span>Сколько</span><button data-d="-1" aria-label="Меньше">−</button><b id="qn"></b><button data-d="1" aria-label="Больше">+</button></div>` : ''}
      <label class="fl"><span>${x.pay ? 'Telegram, с которого будешь платить' : 'Telegram или телефон для связи'}</span><input class="f" id="fc" maxlength="80" placeholder="@username" value="${esc(ME ? ME.contact : '')}" autocapitalize="off" autocorrect="off"></label>
      <label class="ck"><input type="checkbox" id="ag"><span>Принимаю условия ${DOC} и даю <a href="soglasie" target="_blank">согласие на обработку данных</a></span></label>${x.rnd ? '<label class="ck"><input type="checkbox" id="ad"><span>Мне есть 18 лет, я понимаю, что содержимое случайно</span></label>' : ''}
      <div class="act"><button class="btn key" id="go" ${none ? 'disabled' : ''}></button></div>${none ? `<p class="hint">${S.LIMIT[x.rnd][1]}. Возвращайся позже.</p>` : '<p class="hint">Пока это только заказ. Деньги на этом шаге не списываются.</p>'}`);
    const draw = () => { if ($('#qn', d)) $('#qn', d).textContent = n; if (x.w) $('#wt', d).innerHTML = sum(times(x.w, n)) + eco(x); $('#go', d).textContent = `Оформить за ${usd(x.usd * n)}`; $$('[data-d]', d).forEach(b => b.disabled = n + +b.dataset.d < 1 || n + +b.dataset.d > max); }; draw();
    $$('[data-d]', d).forEach(b => b.onclick = () => { n += +b.dataset.d; draw(); });
    $('#go', d).onclick = async e => {
      const c = $('#fc', d).value.trim(); if (c.length < 3) { toast('Оставь контакт для связи'); return $('#fc', d).focus(); } if (!$('#ag', d).checked) return toast('Прими условия оферты'); if (x.rnd && !$('#ad', d).checked) return toast('Подтверди, что тебе есть 18 лет');
      e.target.disabled = true; try { const r = await RA.u('POST', '/api/shop/order', { item: id, n, contact: c, agree: true, adult: !!(x.rnd && $('#ad', d).checked) }); set(r); done(ME.orders.find(o => o.id === r.id), 1); } catch (er) { e.target.disabled = false; toast(er.message || 'Не получилось'); }
    };
  }
  /* заказ оформлен: оплата */
  function done(o, fresh) {
    const x = S.byId[o.item] || { c: '#E8C27A', n: o.name }, txt = `Здравствуйте, Александр! Хочу купить: ${o.name}${o.n > 1 ? ' × ' + o.n : ''}, ${o.usd} $. Заказ ${o.code}, мой логин на ra-dar.club: @${ME.login}. Подскажите, как оплатить?`, W0 = o.got.filter(g => g.k === 'w').reduce((a, g) => { KS.forEach(k => a[k] += g.w[k]); return a; }, { energy: 0, resource: 0, state: 0 }), cards = o.got.filter(g => g.k === 'card');
    const d = dialog(x, `<div class="tier" style="--tc:${x.c}">${o.code} · ${ST[o.status][0]}</div><h2>${fresh ? 'Осталось оплатить' : esc(o.name)}</h2>${o.status === 'new' ? `<p>${esc(o.name)}${o.n > 1 ? ' × ' + o.n : ''}, <b>${usd(o.usd)}</b></p><div class="act">${o.pay ? `<a class="btn key" href="${esc(o.pay)}" target="_blank" rel="noopener">Оплатить через Tribute</a>` : ''}<a class="btn ${o.pay ? '' : 'key'}" href="${RA_TG(txt)}" target="_blank" rel="noopener">Написать Александру в Telegram</a><a class="btn" href="${RA_WA(txt)}" target="_blank" rel="noopener">Написать в WhatsApp</a></div><p class="hint">${o.pay ? `Плати с Telegram-аккаунта ${esc(o.contact)}: по нему платёж найдёт твой заказ, и запасы придут сами. ` : 'Текст заказа уже готов, останется нажать «Отправить». '}Когда оплата подтвердится, придёт уведомление.</p><button class="lnk" id="cx">Отменить заказ</button>`
      : `${S.worth(W0) ? `<div class="wt lg">${sum(W0)}</div>` : ''}${cards.map(c => `<p>Выпала карта «${esc(c.name)}»</p>`).join('')}${o.reply ? `<div class="rep"><small>Александр</small><div>${esc(o.reply)}</div></div>` : ''}${o.status === 'paid' ? `<div class="act"><a class="btn key" href="karty${cards.length ? '#my' : ''}">${cards.length ? 'К моим картам' : 'Выбрать карту'}</a></div>` : ''}`}`);
    const c = $('#cx', d); if (c) c.onclick = async () => { if (!c.dataset.y) { c.dataset.y = 1; c.textContent = 'Точно отменить?'; return; } try { set(await RA.u('POST', '/api/shop/order/' + o.id)); close(); toast('Заказ отменён'); } catch (e) { toast(e.message); } };
  }
  /* открытие случайной покупки тем же затвором, что и карты */
  const face = (c, html, name, w) => `<div class="kc t${c.tier} big vis" style="--c:${c.c}"><span class="tg"><span>${V.TIERS[c.tier].n}</span></span><span class="ar">${html}</span><span class="nm">${name}</span><span class="pr">${w}</span></div>`;
  let BUSY = 0;
  async function reveal(o) {
    if (BUSY) return; BUSY = 1; let r; try { r = await RA.u('POST', '/api/shop/open/' + o.id); } catch (e) { BUSY = 0; await load(); return toast(e.message || 'Не получилось'); } BUSY = 0; close();
    const g = r.got, next = r.orders.find(x => x.id === o.id), more = next && next.left > 0 ? [[`Открыть ещё: ${next.left}`, 'key', () => reveal(next)]] : [];
    if (g.k === 'w') { const k = KS.reduce((a, b) => g.w[b] * V.worth({ energy: 0, resource: 0, state: 0, [b]: 1 }) > g.w[a] * V.worth({ energy: 0, resource: 0, state: 0, [a]: 1 }) ? b : a, 'energy'), c = { c: K[k][0], tier: g.tier }; RAOPEN.card(c, face(c, orb(k), ['Искра', 'Яркая искра', 'Вспышка', 'Сияние', 'Солнце в искре'][g.tier], sum(g.w)), g.w, { title: 'Уже на балансе', a: [...more, ['Забрать', more.length ? '' : 'key', () => {}]] }); }
    else { const b = V.byId[g.card], c = { ...b, ...(cardBy(g.card) || {}) }; RAOPEN.card(c, face(c, RAKART(b), esc(c.n), sum(c.price)), S.BACK, { title: c.n, a: [['Использовать карту', 'key', () => location.href = 'pokupki#k' + g.open], ['К моим покупкам', '', () => location.href = 'pokupki']] }); }
    set(r);
  }

  /* ---------- данные ---------- */
  function set(m) { ME = m; bal(); goal(); orders(); if (window.RAWAL) RAWAL.pull(true); }
  async function load() { if (!RA.tok()) { ME = null; return; } if (window.RAWAL) await RAWAL.pull(true); try { ME = await RA.u('GET', '/api/shop/me'); } catch (e) { ME = null; } if ($('#bal')) { bal(); goal(); orders(); } }
  const hash = () => { const h = location.hash.slice(1), q = h.match(/^order-(\d+)$/), o = q && ME && ME.orders.find(x => x.id === +q[1]); if (q) { history.replaceState(null, '', location.pathname); if (o) o.left > 0 ? reveal(o) : done(o); } else if (S.byId[h]) buy(h); else if (h && document.getElementById(h)) document.getElementById(h).scrollIntoView(); };
  (async () => {
    RAShell('zapasy'); page();
    const [a, b] = await Promise.all([RA.call('GET', '/api/shop').catch(() => null), RA.call('GET', '/api/vozm').catch(() => null), load()]);
    if (a) { ITEMS = S.L.map(x => ({ ...x, ...(a.items.find(i => i.id === x.id) || {}) })); ODDS = a.odds; LEGAL = a.legal || {}; } if (b) CARDS = V.CARDS.map(c => ({ ...c, ...(b.cards.find(x => x.id === c.id) || {}), pct: c.pct }));
    page(); hash(); addEventListener('hashchange', hash);
    /* вернулся из Telegram: проверяем, не подтвердилась ли оплата */
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && ME && ME.orders.some(o => o.status === 'new')) load(); });
  })();
})();
