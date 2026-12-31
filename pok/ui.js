/* РаДар · «Мои покупки» (/pokupki): карты, картины, запасы, курсы и всё остальное со стадиями в одном месте.
   Данные берём у модулей: /api/vozm/me, /api/art/me, /api/shop/me, /api/buys/me. Не ответил один, остальные всё равно видны.
   Адреса: /pokupki · /pokupki#cards | art | shop | other · /pokupki#k12 карта, #g3 картина, #z5 заказ запасов, #p2 остальное */
(function () {
  'use strict';
  const V = RAVOZM, S = RASHOP, M = RAMINE, { icon, KS } = RAOPEN, esc = raEsc, toast = raToast, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], app = $('#app'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const num = n => Math.round(n).toLocaleString('ru-RU').replace(/\s/g, '\u2009'), usd = n => (Number.isInteger(+n) ? num(n) : (+n).toFixed(2).replace('.', ',')) + '\u00a0$', sum = w => KS.filter(k => w[k]).map(k => `<span>${icon(k)} ${num(w[k])}</span>`).join('');
  const day = t => new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }), when = t => new Date(t).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const plural = (n, a, b, c) => { const m = n % 100, k = n % 10; return m > 10 && m < 15 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };
  const SRC = { vozm: ['/api/vozm/me', 'карты'], art: ['/api/art/me', 'картины'], shop: ['/api/shop/me', 'запасы'], buys: ['/api/buys/me', 'курсы и встречи'], mk: ['/api/mk/me', 'услуги людей'] }, D = {}; let BAD = [], CARDS = V.CARDS, VIEW = 'all';
  const login = () => (Object.values(D).find(x => x && x.login) || {}).login || ((RA.session() || {}).user || {}).login || '';

  /* ---------- общий вид покупки ----------
     {id, t название, sub, pic, c цвет, st [стадия, вид], steps, at шаг, todo ждёт человека, live ещё в работе, btn, open()} */
  const SHOP = { new: ['Ждёт оплаты', 'w'], paid: ['На балансе', 'y'], no: ['Закрыт', ''], off: ['Отменён', ''], back: ['Деньги возвращены', ''] };
  function shopItem(o) {
    const x = S.byId[o.item] || { c: '#E8C27A' }, open = o.left > 0, wait = o.status === 'new';
    return { id: 'z' + o.id, o, t: o.name + (o.n > 1 ? ' × ' + o.n : ''), sub: `${usd(o.usd)} · ${o.code}`, pic: x.kind ? RASHOPART(x) : '', c: x.c, st: open ? [o.left > 1 ? `Можно открыть: ${o.left}` : 'Можно открыть', 'w'] : x.rnd && o.status === 'paid' ? ['Открыт', 'y'] : SHOP[o.status] || ['', ''],
      steps: ['Заказ', 'Оплата', x.rnd ? 'Открыт' : 'На балансе'], at: wait ? 1 : open ? 2 : o.status === 'paid' ? 3 : 0, todo: wait || open, live: wait || open, btn: open ? 'Открыть' : wait ? 'Оплатить' : '', open: () => shopSheet(o, x) };
  }
  const ART = { new: ['Ждёт оплаты', 'w'], paid: ['Готовится к отправке', 'y'], sent: ['В пути', 'y'], done: ['У тебя', 'y'], no: ['Закрыт', ''], off: ['Отменён', ''], late: ['Бронь закончилась', ''], back: ['Возврат', ''] };
  function artItem(o) {
    const at = { new: 1, paid: 2, sent: 3, done: 4 }[o.status] || 0;
    return { id: 'g' + o.id, o, t: `${o.sid ? 'Созвучие ' : ''}«${o.name}»`, sub: `${o.usd != null ? usd(o.usd) : 'за запасы'} · ${o.code}`, pic: o.main ? `<img src="${RA.base}/api/art/f/${esc(o.main)}-s" alt="" loading="lazy">` : '', c: '#E88FB4', st: ART[o.status] || ['', ''], steps: ['Бронь', 'Оплата', 'Отправка', 'У тебя'], at, todo: o.status === 'new', live: at > 0 && at < 4, btn: o.status === 'new' ? 'Оплатить' : o.status === 'sent' ? 'Отследить' : '', note: o.status === 'new' ? `Бронь до ${when(o.till)}` : '', open: () => artSheet(o) };
  }
  const BUY = { ask: ['Александр проверяет', ''], pay: ['Ждёт оплаты', 'w'], on: ['Идёт', 'y'], done: ['Завершено', ''], no: ['Не подтверждено', ''], off: ['Убрано', ''] }, LOOK = { course: ['products', '#8EE3B4', 'Доступ открыт'], work: ['consult', '#8FD3FF', 'Идёт'], club: ['club', '#E8C27A', 'Доступ открыт'], other: ['system', '#C9A6FF', 'Идёт'] };
  function buyItem(o) {
    const L = LOOK[o.kind] || LOOK.other, late = o.status === 'on' && o.till && o.till < Date.now(), at = { ask: 1, pay: 2, on: 3, done: 4 }[o.status] || 0;
    return { id: 'p' + o.id, o, t: o.name, sub: [o.price, o.code].filter(Boolean).map(esc).join(' · '), pic: raModArt(L[0], L[1]), c: L[1], st: late ? ['Срок закончился', 'w'] : o.status === 'on' ? [o.till ? `До ${day(o.till)}` : L[2], 'y'] : BUY[o.status], steps: ['Заявка', 'Оплата', L[2], 'Завершено'], at, todo: o.status === 'pay', live: at > 0 && at < 4, btn: o.status === 'pay' ? 'Оплатить' : o.status === 'on' && o.link && !late ? 'Открыть' : '', open: () => buySheet(o, L) };
  }
  /* услуги с маркетплейса: подробности и действия на его странице */
  const MK = { new: ['Ждёт ответа', ''], offer: ['Подтверди цену', 'w'], work: ['В работе', 'y'], done: ['Выполнен', ''], no: ['Исполнитель отказался', ''], off: ['Отменён', ''], stop: ['Не состоялся', ''] };
  function mkItem(o) { const at = { new: 1, offer: 2, work: 3, done: 4 }[o.status] || 0; return { id: 'm' + o.id, o: { ...o, reply: '' }, t: o.name, sub: [esc(o.bname), o.sum ? RAMARKET.cash(o.sum, o.cur) : '', o.code].filter(Boolean).join(' · '), pic: raModArt('market', '#9DB2FF'), c: '#9DB2FF', st: MK[o.status], steps: ['Заказ', 'Цена', 'В работе', 'Выполнен'], at, todo: o.status === 'offer', live: at > 0 && at < 4, btn: o.status === 'offer' ? 'Ответить' : 'Открыть', open: () => { location.href = 'market#o' + o.id; } }; }
  const mine = () => (D.vozm ? D.vozm.mine : []);
  const GROUPS = [
    { id: 'cards', n: 'Карты', e: ['Карты Александра', 'Встречи, разборы, картины и часть курса за его счёт.', 'karty', 'Выбрать карту'], ok: () => D.vozm },
    { id: 'art', n: 'Картины', e: ['Картины', 'Подлинные работы Александра с доставкой в любую страну.', 'galereya', 'Открыть галерею'], ok: () => D.art, items: () => D.art.orders.map(artItem) },
    { id: 'shop', n: 'Запасы и боксы', e: ['Запасы и боксы', 'Энергия, ресурсы и состояние для карт.', 'zapasy', 'Посмотреть боксы'], ok: () => D.shop, items: () => D.shop.orders.map(shopItem) },
    { id: 'mk', n: 'Услуги людей', e: ['Маркетплейс', 'Услуги людей РаДара: сайты, обучение, красота и другое.', 'market', 'Открыть витрину'], ok: () => D.mk, items: () => D.mk.orders.map(mkItem) },
    { id: 'other', n: 'Курсы, встречи, клуб', ok: () => D.buys, items: () => D.buys.orders.filter(o => o.status !== 'off').map(buyItem) }];

  /* ---------- страница ---------- */
  const ORD = x => x.todo ? 0 : x.live ? 1 : 2;
  function model() {
    return GROUPS.map(g => {
      if (!g.ok()) return { ...g, L: [], live: 0, todo: 0 };
      if (g.id === 'cards') { const L = mine(); return { ...g, L, live: L.filter(M.live).length, todo: L.filter(m => m.status === 'open').length }; }
      const L = g.items().sort((a, b) => ORD(a) - ORD(b) || b.o.upd - a.o.upd); return { ...g, L, live: L.filter(x => x.live).length, todo: L.filter(x => x.todo).length };
    });
  }
  const row = x => `<article class="pr0${x.todo ? ' todo' : ''}${x.live ? '' : ' old'}" style="--c:${x.c}"><button class="pic" data-o="${x.id}" aria-label="${esc(x.t)}: подробности">${x.pic}</button><div class="bd"><button class="hd" data-o="${x.id}"><b>${esc(x.t)}</b><em class="${x.st[1]}">${esc(x.st[0])}</em></button><small>${x.sub}${x.note ? ' · ' + esc(x.note) : ''}</small>${x.live ? M.track(x.steps, x.at) : ''}${x.live && x.o.reply ? `<p class="an"><b>Александр:</b> ${esc(x.o.reply)}</p>` : ''}</div>${x.btn ? `<button class="btn${x.todo ? ' go1' : ''}" data-o="${x.id}">${x.btn}</button>` : ''}</article>`;
  function draw() {
    if (!RA.tok()) return gate();
    const A = model(), todo = A.reduce((a, g) => a + g.todo, 0), live = A.reduce((a, g) => a + g.live, 0), all = A.reduce((a, g) => a + g.L.length, 0); if (VIEW === 'todo' && !todo) VIEW = 'all';
    const lead = !all ? 'Здесь появится всё, что ты купишь или откроешь на РаДаре.' : todo ? `${todo} ${plural(todo, 'покупка ждёт', 'покупки ждут', 'покупок ждут')} твоего шага${live > todo ? `, ещё ${live - todo} в работе` : ''}.` : live ? `Всё идёт своим ходом: ${live} ${plural(live, 'покупка', 'покупки', 'покупок')} в работе.` : 'Все покупки завершены.';
    const chip = (k, n, c) => `<button class="chip${VIEW === k ? ' on' : ''}" data-v="${k}" aria-pressed="${VIEW === k}">${n}${c ? ` <i>${c}</i>` : ''}</button>`, show = A.filter(g => VIEW === 'all' || VIEW === 'todo' || VIEW === g.id);
    const sec = g => {
      const L = VIEW === 'todo' ? g.L.filter(x => g.id === 'cards' ? x.status === 'open' : x.todo) : g.L; if (!L.length && (VIEW === 'todo' || (VIEW === 'all' && g.id !== 'other'))) return '';
      const cards = g.id === 'cards', on = L.filter(cards ? M.live : x => x.live), old = L.filter(x => !on.includes(x));
      return `<section class="ps" id="s-${g.id}"><header><h2>${g.n}</h2>${g.e && L.length ? `<a href="${g.e[2]}">${g.e[3]}</a>` : ''}</header>${cards ? '<div data-on></div>' : on.length ? `<div class="pl0">${on.map(row).join('')}</div>` : ''}${!L.length && g.e ? empty(g) : ''}${g.id === 'other' && VIEW !== 'todo' ? tell(L.length) : ''}${old.length ? `<details class="oldo"${on.length ? '' : ' open'}><summary>Завершённые: ${old.length}</summary>${cards ? '<div data-old></div>' : `<div class="pl0">${old.map(row).join('')}</div>`}</details>` : ''}</section>`;
    };
    const none = GROUPS.filter(g => g.e && g.ok() && !A.find(a => a.id === g.id).L.length);
    const more = VIEW === 'all' && none.length ? `<section class="ps"><header><h2>${all ? 'Ещё на РаДаре' : 'С чего начать'}</h2></header><div class="em0">${none.map(empty).join('')}</div></section>` : '';
    app.innerHTML = `<div class="wrap kw pk0"><header class="ph0"><a class="bk0" href="${RAShell.href.cab}">← Кабинет</a><h1>Мои покупки</h1><p>${lead}</p></header>
      ${BAD.length ? `<div class="bad0" role="alert"><span>Не загрузились: ${BAD.map(k => SRC[k][1]).join(', ')}.</span><button class="btn sm" id="re">Повторить</button></div>` : ''}
      ${all ? `<nav class="chips cv" aria-label="Что показать">${chip('all', 'Все')}${todo ? chip('todo', 'Ждут тебя', todo) : ''}${A.filter(g => g.L.length).map(g => chip(g.id, g.n, g.live)).join('')}</nav>` : ''}
      ${all ? show.map(sec).join('') + more : more + show.map(sec).join('')}</div>`;
    const c = A[0], F = VIEW === 'todo' ? c.L.filter(m => m.status === 'open') : c.L, on = $('[data-on]'), old = $('[data-old]'); if (on) M.tiles(on, F.filter(M.live)); if (old) M.tiles(old, F.filter(m => !M.live(m)));
    $$('[data-v]').forEach(b => b.onclick = () => { VIEW = b.dataset.v; history.replaceState(null, '', location.pathname + (VIEW === 'all' ? '' : '#' + VIEW)); const x = $('.cv').scrollLeft; draw(); $('.cv').scrollLeft = x; });
    $$('[data-o]').forEach(b => b.onclick = () => openId(b.dataset.o)); $$('[data-add]').forEach(b => b.onclick = add); const re = $('#re'); if (re) re.onclick = load;
    $$('.pr0 .pic svg').forEach(s => { if (s.pauseAnimations && (calm || s.closest('.old'))) { s.setCurrentTime(2); s.pauseAnimations(); } });
  }
  const empty = g => `<a class="ec" href="${g.e[2]}"><b>${g.e[0]}</b><span>${g.e[1]}</span><i>${g.e[3]}</i></a>`;
  const tell = n => D.buys ? `<div class="tl0"><div><b>${n ? 'Купил что-то ещё в Telegram или Tribute?' : 'Купил курс, консультацию или клуб?'}</b><p>Они оплачиваются в Telegram и Tribute, поэтому сами здесь не появляются. Сообщи о покупке: Александр подтвердит её, и ты будешь видеть стадию.</p></div><button class="btn" data-add>Добавить покупку</button></div>` : '';
  function gate() { app.innerHTML = '<div class="wrap kw pk0"><header class="ph0"><h1>Мои покупки</h1><p>Карты, картины, запасы, курсы и клуб со стадией каждой покупки.</p></header><div class="empty"><b>Войди, чтобы увидеть свои покупки</b>Они привязаны к твоему аккаунту.<br><button class="btn pri" id="in">Войти</button></div></div>'; $('#in').onclick = () => RAShell.auth('login', () => { RAShell('cab'); load(); }); }

  /* ---------- окна ---------- */
  const pic = (x, c) => `<div class="tl"><div class="bp" style="--c:${c}">${x}</div></div>`, reply = o => o.reply ? `<div class="rep"><small>Александр</small><div>${esc(o.reply)}</div></div>` : '';
  const talk = (txt, key, t = 'Написать Александру в Telegram') => `<a class="btn${key ? ' key' : ''}" href="${RA_TG(txt)}" target="_blank" rel="noopener">${t}</a><a class="btn" href="${RA_WA(txt)}" target="_blank" rel="noopener">Написать в WhatsApp</a>`;
  /* отмена в два касания */
  const cancel = (d, sure, path, src, done) => { const b = $('#cx', d); if (b) b.onclick = async () => { if (!b.dataset.y) { b.dataset.y = 1; b.textContent = sure; return; } b.disabled = true; try { D[src] = await RA.u('POST', path); M.close(); draw(); toast(done); if (src === 'art') pull('vozm').then(draw); } catch (e) { b.disabled = false; toast(e.message || 'Не получилось'); } }; };
  const head = (x, o) => `<div class="tier" style="--tc:${x.c}">${o.code} · ${esc(x.st[0])}</div><h2>${esc(x.t)}</h2>${x.at ? M.track(x.steps, x.at) : ''}`;
  function shopSheet(o, x) {
    const I = shopItem(o), txt = `Здравствуйте, Александр! Хочу купить: ${I.t}, ${o.usd} $. Заказ ${o.code}, мой логин на ra-dar.club: @${login()}. Подскажите, как оплатить?`, W = o.got.filter(g => g.k === 'w').reduce((a, g) => { KS.forEach(k => a[k] += g.w[k] || 0); return a; }, { energy: 0, resource: 0, state: 0 }), cards = o.got.filter(g => g.k === 'card');
    const d = M.dialog(I.c, `${pic(I.pic, I.c)}<div>${head(I, o)}<p>${usd(o.usd)}</p><p class="s">Заказ от ${when(o.at)}</p>${KS.some(k => W[k]) ? `<div class="wt lg">${sum(W)}</div>` : ''}${cards.map(c => `<p>Выпала карта «${esc(c.name)}»</p>`).join('')}${reply(o)}
      <div class="act">${o.left > 0 ? `<a class="btn key" href="zapasy#order-${o.id}">Открыть${o.left > 1 ? ` (${o.left})` : ''}</a>` : o.status === 'new' ? (o.pay ? `<a class="btn key" href="${esc(o.pay)}" target="_blank" rel="noopener">Оплатить через Tribute</a>` : '') + talk(txt, !o.pay) : o.status === 'paid' ? '<a class="btn key" href="karty">Выбрать карту</a>' : `<a class="btn key" href="zapasy">Выбрать заново</a>`}</div>${o.status === 'new' ? '<p class="hint">Текст заказа уже готов. Когда оплата подтвердится, придёт уведомление.</p><button class="lnk" id="cx">Отменить заказ</button>' : ''}</div>`);
    cancel(d, 'Точно отменить?', '/api/shop/order/' + o.id, 'shop', 'Заказ отменён');
  }
  function artSheet(o) {
    const I = artItem(o), wait = o.status === 'new', txt = wait ? `Здравствуйте, Александр! Бронирую ${o.sid ? 'созвучие' : 'картину'} «${o.name}»${o.pics ? ` (${o.pics.map(p => p.title).join(', ')})` : ''}, ${o.usd} $${o.cardn ? ` (${o.sid ? '' : 'карта '}${o.cardn}, полная цена ${o.full} $)` : ''}. Заказ ${o.code}, мой логин на ra-dar.club: @${login()}. Доставка: ${o.place}. Подскажите, как оплатить и сколько стоит доставка?` : `Здравствуйте, Александр! Пишу по заказу «${o.name}», заказ ${o.code}, логин @${login()}. Доставка: ${o.place}.`;
    const url = /^https:\/\/[^\s"'<>]+$/.test(o.track || ''), d = M.dialog(I.c, `${pic(I.pic, I.c)}<div>${head(I, o)}<p>${o.usd != null ? usd(o.usd) : ''}${wait ? `. Бронь до ${when(o.till)}` : ''}</p>${o.pts ? `<div class="wt lg">${sum(o.pts)}</div>` : ''}${o.cardn ? `<p class="s">${esc(o.cardn)}</p>` : ''}<p class="s">Доставка: ${esc(o.place)}, оплачивается отдельно</p>${o.track && !url ? `<p>Номер отслеживания: <b>${esc(o.track)}</b></p>` : ''}${reply(o)}
      <div class="act">${wait && o.pay ? `<a class="btn key" href="${esc(o.pay)}" target="_blank" rel="noopener">Оплатить картой</a>` : ''}${o.status === 'sent' ? `${url ? `<a class="btn key" href="${esc(o.track)}" target="_blank" rel="noopener">Отследить посылку</a>` : ''}<button class="btn${url ? '' : ' key'}" id="got">Картина у меня</button>` : ''}${talk(txt, !(wait && o.pay) && o.status !== 'sent')}</div>${wait ? '<button class="lnk" id="cx">Отменить бронь</button>' : ''}</div>`);
    cancel(d, 'Точно отменить бронь?', '/api/art/order/' + o.id, 'art', 'Бронь отменена');
    const g = $('#got', d); if (g) g.onclick = async () => { g.disabled = true; try { D.art = await RA.u('POST', '/api/art/got/' + o.id); M.close(); draw(); toast('Отлично, заказ завершён'); } catch (e) { g.disabled = false; toast(e.message || 'Не получилось'); } };
  }
  function buySheet(o, L) {
    const I = buyItem(o), wait = o.status === 'pay', late = o.status === 'on' && o.till && o.till < Date.now(), club = o.kind === 'club', txt = `Здравствуйте, Александр! Пишу по покупке «${o.name}», ${o.code}, мой логин на ra-dar.club: @${login()}.${wait ? ' Подскажите, как оплатить?' : ''}`, go = o.link && ['pay', 'on', 'done'].includes(o.status);
    const d = M.dialog(I.c, `${pic(I.pic, I.c)}<div>${head(I, o)}${o.price ? `<p>${esc(o.price)}</p>` : ''}${o.till ? `<p class="s">${late ? 'Действовало' : 'Действует'} до ${day(o.till)}</p>` : ''}<p class="s">Добавлено ${when(o.at)}</p>${o.note ? `<p class="s">Твоё сообщение: ${esc(o.note)}</p>` : ''}${reply(o)}
      <div class="act">${go ? `<a class="btn key" href="${esc(o.link)}" target="_blank" rel="noopener">${wait ? 'Перейти к оплате' : 'Открыть'}</a>` : ''}${late && club ? '<a class="btn" href="club">Продлить клуб</a>' : ''}${talk(txt, !go)}</div>${o.status === 'ask' ? '<p class="hint">Александр сверит оплату и подтвердит покупку. Ответ придёт в уведомления.</p><button class="lnk" id="cx">Убрать</button>' : ''}</div>`);
    cancel(d, 'Точно убрать?', '/api/buys/' + o.id, 'buys', 'Убрано');
  }
  function add() {
    const P = Object.entries(V.PRODUCTS).filter(([k]) => k !== 'paint'), opt = (n, f) => `<optgroup label="${n}">${P.filter(f).map(([k, p]) => `<option value="${k}">${esc(p[0])}</option>`).join('')}</optgroup>`;
    const d = M.dialog('#E8C27A', `<div><h2>Добавить покупку</h2><p>Для того, что ты уже оплатил в Telegram или Tribute.</p><label class="fl" style="margin-top:20px"><span>Что ты купил</span><select class="f" id="aP"><option value="">Выбери</option><option value="club">Клуб RaDar Pro</option>${opt('Курсы', ([, p]) => p[3] === 'course')}${opt('Личная работа и игры', ([, p]) => p[3] === 'work')}<option value="other">Другое</option></select></label><label class="fl"><span>Telegram или телефон, с которого платил</span><input class="f" id="aC" maxlength="80" placeholder="@username" autocapitalize="off" autocorrect="off" value="${esc(D.buys.contact)}"></label><label class="fl"><span>Когда и как оплатил</span><textarea class="f" id="aN" rows="3" maxlength="600"></textarea></label><div class="act"><button class="btn key" id="aG">Отправить Александру</button></div></div>`, 1);
    $('#aG', d).onclick = async e => { const v = k => $('#' + k, d).value.trim(); if (!v('aP')) { toast('Выбери, что ты купил'); return $('#aP', d).focus(); } if (v('aC').length < 3) { toast('Оставь контакт'); return $('#aC', d).focus(); } if (v('aP') === 'other' && v('aN').length < 3) { toast('Напиши, что это за покупка'); return $('#aN', d).focus(); }
      e.target.disabled = true; try { D.buys = await RA.u('POST', '/api/buys', { product: v('aP'), contact: v('aC'), note: v('aN') }); M.close(); draw(); $('#s-other').scrollIntoView({ behavior: 'smooth', block: 'center' }); toast('Александр получил сообщение'); } catch (x) { e.target.disabled = false; toast(x.message || 'Не получилось'); } };
  }
  function openId(id) {
    const k = id[0], n = +id.slice(1); if (k === 'k') return M.sheet(n);
    const [src, f] = { g: ['art', artItem], z: ['shop', shopItem], p: ['buys', buyItem] }[k] || [], o = src && D[src] && D[src].orders.find(x => x.id === n); if (o) f(o).open();
  }

  /* ---------- данные ---------- */
  async function pull(k) { try { D[k] = await RA.u('GET', SRC[k][0]); BAD = BAD.filter(x => x !== k); if (k === 'vozm' && window.RAWAL) RAWAL.set(D.vozm); } catch (e) { if (!BAD.includes(k)) BAD.push(k); if (e.status === 401) { await RA.profile(); } } }
  async function load() { if (!RA.tok()) return draw(); await Promise.all(Object.keys(SRC).map(pull)); if (!M.opened()) draw(); }
  function hash() { const h = location.hash.slice(1); if (/^[kgzpm]\d+$/.test(h)) openId(h); else if (['todo', ...GROUPS.map(g => g.id)].includes(h) && h !== VIEW) { VIEW = h; draw(); } }
  M.init({ me: () => D.vozm, set: m => { D.vozm = m; if (window.RAWAL) RAWAL.set(m); draw(); }, card: id => CARDS.find(c => c.id === id), closed: () => { if (/^#[kgzpm]\d+$/.test(location.hash)) history.replaceState(null, '', location.pathname); } });
  (async () => {
    RAShell('cab'); if (!RA.tok()) return gate();
    const h = location.hash.slice(1); if (GROUPS.some(g => g.id === h) || h === 'todo') VIEW = h;
    await Promise.all([load(), RA.call('GET', '/api/vozm').then(j => { CARDS = V.CARDS.map(c => ({ ...c, ...((j.cards || []).find(x => x.id === c.id) || {}), pct: c.pct })); }).catch(() => {})]); draw(); hash(); addEventListener('hashchange', hash);
    /* вернулся из Telegram: стадии могли измениться */
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && !M.opened()) load(); });
  })();
})();
