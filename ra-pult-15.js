/* РаДар · кабинет Ра 1.5: главный экран, «Тесты», «Продажи», «Меню», общая аналитика и аналитика внутри каждого раздела, поиск,
   путь человека, поведение как у приложения (жест «назад», потянуть и обновить, окна закрываются движением вниз). API: server/ra-pult.js
   Новому разделу кабинета достаточно кнопки в .tabs: в меню он появится сам. Чтобы у него была аналитика, добавь запись в SEC на сервере и строку в MIC здесь. */
(function () {
  const P = window.PULT; if (!P) return;
  const { api, sheet, RENDER, esc, toast, ST, ago, hhmm, whn, pct, LS, AC } = P, $ = s => document.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const I = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`, icon = t => { const b = $(`.tabs [data-t="${t}"] svg`); return b ? b.outerHTML : I('<circle cx="12" cy="12" r="8"/>'); };
  const CHEV = I('<path d="M6 9.500l6 6 6-6"/>'), BACK = I('<path d="M14.500 5.500L8 12l6.500 6.500"/>'), OKI = I('<path d="M5 12.500l4.500 4.500L19 7"/>'), FIND = I('<circle cx="11" cy="11" r="7"/><path d="M16.500 16.500L21 21"/>');
  const II = { warn: I('<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.500v.1"/>'), up: I('<path d="M4 17l6-6 4 4 6-8M15 7h5v5"/>'), dn: I('<path d="M4 7l6 6 4-4 6 8M15 17h5v-5"/>'), idea: I('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.500 10.900V15h7v-1.100A6 6 0 0 0 12 3z"/>'), flat: I('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.500M12 7.500v.1"/>') };
  const plural = (n, a, b, c) => { const x = Math.abs(n) % 100, y = x % 10; return x > 10 && x < 20 ? c : y === 1 ? a : y > 1 && y < 5 ? b : c; };
  const SG = { USD: '$', EUR: '€', RUB: '₽', GEL: '₾', BYN: 'BYN', KZT: '₸', UAH: '₴' }, num = n => (+n).toLocaleString('ru-RU'), cash = m => Object.entries(m || {}).filter(x => x[1]).map(([k, v]) => `${num(v)}\u00a0${SG[k] || k}`).join(' + ');
  const tz = () => -new Date().getTimezoneOffset(), dm = t => new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  const delta = (n, was) => { if (!was) return ''; const d = Math.round((n - was) / was * 100); return d ? `<span class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : '−'}${Math.abs(d)}%</span>` : ''; };
  const STN = { wait: ['Ждёт тебя', 'var(--ch)'], go: ['В работе', 'var(--go)'], ok: ['Завершено', 'var(--ok)'], no: ['Не состоялось', 'color-mix(in srgb,var(--fg) 28%,transparent)'] };
  const el = t => $(`[data-p="${t}"]`), here = t => ST.tab === t;
  const fail = (box, e, again) => { box.innerHTML = `<div class="empty">${e.status === 404 ? 'Раздел появится через пару минут, когда сервер обновится.' : 'Нет связи с сервером.'}<br><button class="btn sm" style="margin-top:14px">Попробовать ещё раз</button></div>`; box.querySelector('button').onclick = again; };

  /* ---------- графики: обычные блоки, а не картинка, поэтому подписи на телефоне не уменьшаются ---------- */
  function cols(ser, start, w) {
    const step = ser.length > 45 ? 7 : 1, L = []; for (let e = ser.length; e > 0; e -= step) { const a = Math.max(0, e - step); L.unshift({ n: ser.slice(a, e).reduce((x, y) => x + y, 0), t: start + a * 864e5, e: start + (e - 1) * 864e5 }); }
    const mx = Math.max(1, ...L.map(x => x.n)), cap = x => `${step > 1 ? `${dm(x.t)} – ${dm(x.e)}` : dm(x.t)}: <b>${x.n}</b> ${plural(x.n, ...w)}`;
    return `<div class="ch" data-ch><div class="cap" aria-live="polite">Нажми на столбик, чтобы увидеть число</div><div class="cs">${L.map(x => `<button data-c="${esc(cap(x))}" aria-label="${esc(cap(x).replace(/<\/?b>/g, ''))}"><i style="height:${x.n ? Math.max(3, x.n / mx * 100) : 0}%"></i></button>`).join('')}</div><div class="ax"><span>${dm(L[0].t)}</span><span>${step > 1 ? 'по неделям' : ''}</span><span>${dm(L[L.length - 1].e)}</span></div></div>`;
  }
  const bindCh = r => $$('[data-ch]', r).forEach(c => { const cp = c.querySelector('.cap'), on = b => { $$('.on', c).forEach(x => x.classList.remove('on')); b.classList.add('on'); cp.innerHTML = b.dataset.c; }; $$('button', c).forEach(b => { b.onclick = () => on(b); b.onpointerenter = e => { if (e.pointerType === 'mouse') on(b); }; b.onfocus = () => on(b); }); });
  const spark = v => { const m = Math.max(1, ...v); return `<span class="sp1" aria-hidden="true">${v.map(x => `<i style="height:${x / m * 100}%"></i>`).join('')}</span>`; };
  const bars = (L, was) => { const m = Math.max(1, ...L.map(x => x[1])); return `<div class="hb">${L.map(([k, n, p]) => `<div><div class="l"><span>${esc(k)}</span><b>${n}</b>${was ? `<small>${p ? 'было ' + p : 'новое'}</small>` : ''}</div><div class="t"><i style="width:${n / m * 100}%"></i></div></div>`).join('')}</div>`; };
  const heat = h => { const D = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], B = h.map(r => Array.from({ length: 8 }, (_, i) => r[i * 3] + r[i * 3 + 1] + r[i * 3 + 2])), m = Math.max(1, ...B.flat()); return `<div class="ht"><span></span>${B[0].map((_, i) => `<span>${i * 3}</span>`).join('')}${B.map((r, d) => `<span class="d">${D[d]}</span>${r.map((n, i) => `<i title="${D[d]} ${i * 3}:00–${i * 3 + 3}:00: ${n}" style="background:color-mix(in srgb,var(--ch) ${n ? Math.round(22 + n / m * 78) : 0}%,color-mix(in srgb,var(--fg) 5%,transparent));color:${n / m > .45 ? '#07080A' : 'var(--fg)'}">${n || ''}</i>`).join('')}`).join('')}</div>`; };
  const states = st => { const K = ['wait', 'go', 'ok', 'no'].filter(k => st[k]); return K.length ? `<div class="stb">${K.map(k => `<i style="flex:${st[k]};background:${STN[k][1]}"></i>`).join('')}</div><div class="stl">${K.map(k => `<span><i style="background:${STN[k][1]}"></i>${STN[k][0]}<b>${st[k]}</b></span>`).join('')}</div>` : ''; };
  const ins = L => L.length ? `<div class="ins">${L.map(x => x.go ? `<button class="k-${x.k}" data-go="${esc(x.go)}">${II[x.k] || II.flat}<span>${esc(x.t)}</span></button>` : `<div class="k-${x.k}">${II[x.k] || II.flat}<span>${esc(x.t)}</span></div>`).join('')}</div>` : '';
  const bindGo = r => $$('[data-go]', r).forEach(b => b.onclick = () => { if (b.dataset.go === 'tests') TF.st = 'unseen'; P.go(b.dataset.go); });

  /* ---------- событие: строка, которая открывает нужное место ---------- */
  const SIC = { tests: 'tests', cards: 'vozm', shop: 'shop', art: 'art', buys: 'buys', mk: 'mk', map: 'lich', people: 'people', fol: 'followers', reads: 'live', inbox: 'inbox', dev: 'inbox', books: 'vozm', game: 'people' };
  const line = (x, i, all, own) => { const sub = x.s === 'tests' ? `Тест «${x.what}»${x.arch ? ' · ' + x.arch : ''}` : x.s === 'people' ? `Новый аккаунт${x.what !== 'Без теста' ? ' · ' + x.what : ''}` : x.s === 'fol' ? 'Подписка на тебя' : x.s === 'cards' ? `${x.gift ? 'Получена' : 'Взята'} карта «${x.what}»` : x.s === 'map' ? 'Карта личности: ' + (x.st === 'ok' ? 'собрана' : 'начата') : x.what; return `<button class="pw${x.nw ? ' nw2' : ''}" data-ev="${x.s}:${x.id}:${x.uid || ''}:${x.tab || ''}"><span class="dot2"></span>${icon(SIC[x.s])}<span class="m"><b>${esc(own ? sub : x.who)}</b>${own ? '' : `<small>${esc(sub)}</small>`}${x.st === 'wait' ? '<small style="color:var(--acT);font-weight:700">Ждёт твоего ответа</small>' : ''}</span><time>${x.money ? `<b style="color:var(--fg)">${cash(x.money)}</b><br>` : ''}${whn(x.at)}</time></button>`; };
  const openEv = v => { const [s, id, uid, tab] = v.split(':'); if (s === 'tests') return P.openResult(+id); if (s === 'people' || (['fol', 'game'].includes(s) && uid)) return P.openUserFull(+uid); if (s === 'map') { location.hash = 'lich-' + id; return; } if (s === 'inbox' || s === 'dev') { location.hash = 'inbox-' + id; return; } if (s === 'reads') { const a = (ST.acts || []).find(x => x.id === +id); if (!a && uid) return P.openUserFull(+uid); return P.go('live'); } P.go(tab); };
  const bindEv = r => $$('[data-ev]', r).forEach(b => b.onclick = () => { const S = b.closest('.sheet'); if (S) S.remove(); openEv(b.dataset.ev); b.classList.remove('nw2'); });

  /* ---------- ГЛАВНАЯ ---------- */
  let H = null, HF = 'all', hAt = 0; const A = {}; // A: ответы аналитики на минуту
  const an = async (path, fresh) => { const k = path; if (!fresh && A[k] && Date.now() - A[k].at < 6e4) return A[k].v; const v = await api('GET', `/api/admin/pult/an${path}${path.includes('?') ? '&' : '?'}tz=${tz()}`); A[k] = { at: Date.now(), v }; return v; };
  const WAITS = [['inbox', 'inbox', 'Заявки людей', 'Новые обращения и заказы'], ['cards', 'vozm', 'Карты', 'Подтвердить или отклонить'], ['shop', 'shop', 'Пакеты и боксы', 'Проверить оплату и выдать'], ['art', 'art', 'Картины', 'Подтвердить оплату или отправить'], ['buys', 'buys', 'Курсы и консультации', 'Проверить сообщения об оплате'], ['mk', 'mk', 'Маркетплейс', 'Бизнесы, комиссия, вопросы'], ['tests', 'tests', 'Новые тесты', 'Ещё не просмотрены']];
  const loadHome = async () => { H = await api('GET', '/api/admin/pult/home?tz=' + tz()); hAt = Date.now(); badgeT(H.wait.tests); };
  RENDER.home = async quiet => {
    const e = el('home'); if (!H) e.innerHTML = '<div class="empty">Собираю день…</div>';
    try { await loadHome(); } catch (x) { if (!H) fail(e, x, () => RENDER.home()); return; } if (here('home')) drawHome();
  };
  function drawHome() {
    const e = el('home'), W = WAITS.filter(x => H.wait[x[0]]).concat(H.access ? [['access', 'access', 'Доступ и пароли', 'Просят вернуть вход']] : []), T = H.today, y = p => p ? `вчера к этому часу ${p}` : 'вчера к этому часу 0';
    const F = { all: () => true, tests: x => x.s === 'tests', sale: x => ['cards', 'shop', 'art', 'buys', 'mk', 'dev'].includes(x.s), man: x => ['people', 'fol', 'map', 'reads'].includes(x.s), say: x => x.s === 'inbox' }, L = H.feed.filter(F[HF]).slice(0, 25);
    e.innerHTML = `<p class="h-d">${new Date().toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase())}${H.online ? ` · сейчас на сайте с аккаунтом: ${H.online}` : ''}</p>
     <h2 class="h-t">Ждут тебя</h2><div class="box">${W.map(x => `<button class="pw" data-w="${x[1]}">${icon(x[1])}<span class="m"><b>${x[2]}</b><small>${x[3]}</small></span><span class="cnt">${x[0] === 'access' ? H.access : H.wait[x[0]]}</span></button>`).join('') || `<div class="clr">${OKI}Всё разобрано, никто не ждёт</div>`}</div>
     <h2 class="h-t">Сегодня</h2><div class="tl4"><button data-w="tests"><b>${T.tests[0]}</b><span>${plural(T.tests[0], 'тест', 'теста', 'тестов')}</span><small>${y(T.tests[1])}</small></button><button data-w="sales"><b>${H.buy.t}</b><span>${plural(H.buy.t, 'покупка', 'покупки', 'покупок')}</span><small>${y(H.buy.y)}</small></button><button data-w="people"><b>${T.people[0]}</b><span>${plural(T.people[0], 'новый аккаунт', 'новых аккаунта', 'новых аккаунтов')}</span><small>${y(T.people[1])}</small></button><button data-w="live"><b>${T.reads[0]}</b><span>${plural(T.reads[0], 'разбор', 'разбора', 'разборов')}</span><small>${y(T.reads[1])}</small></button></div>
     <div id="hIns"></div>
     <h2 class="h-t">Быстро</h2><div class="qk"><button data-q="test">${I('<rect x="5" y="4" width="14" height="17" rx="3"/><path d="M12 9v7M8.500 12.500h7"/>')}Новый тест</button><button data-q="live">${I('<circle cx="12" cy="12" r="3"/><path d="M6.300 6.300a8 8 0 0 0 0 11.400M17.700 6.300a8 8 0 0 1 0 11.400"/>')}Эфир</button><button data-q="news">${I('<path d="M4 10v4l11 5V5zM15 9a3.500 3.500 0 0 1 0 6M7 15.500V20h3v-3"/>')}Новость</button><button data-q="post">${I('<path d="M4 20l1-4L16.500 4.500l3 3L8 19z"/>')}Пост</button><button data-q="qr">${I('<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18.500 18.500h1.500V20h-1.500zM18.500 14H20M14 20v-1"/>')}QR тестов</button></div>
     <h2 class="h-t">Лента</h2><div class="chips" style="margin-bottom:10px">${[['all', 'Всё'], ['tests', 'Тесты'], ['sale', 'Покупки'], ['man', 'Люди'], ['say', 'Сообщения']].map(x => `<button class="chip${HF === x[0] ? ' on' : ''}" data-hf="${x[0]}">${x[1]}</button>`).join('')}</div><div class="box fd">${L.map(line).join('') || '<div class="empty">За две недели здесь ничего не было</div>'}</div>`;
    $$('[data-w]', e).forEach(b => b.onclick = () => { if (b.dataset.w === 'tests') TF.st = b.closest('.tl4') ? '' : 'unseen'; P.go(b.dataset.w); }); $$('[data-hf]', e).forEach(b => b.onclick = () => { const x = b.parentNode.scrollLeft; HF = b.dataset.hf; drawHome(); el('home').querySelector('.chips').scrollLeft = x; }); bindEv(e);
    $$('[data-q]', e).forEach(b => b.onclick = () => ({ test: () => { P.go('packs'); P.newTest(); }, live: () => P.go('live'), news: () => P.newsSheet({ title: '', text: '', link: '' }), post: () => { P.go('wall'); let n = 0; const t = setInterval(() => { const w = $('#wNew'); if (w) w.click(); if (w || ++n > 30) clearInterval(t); }, 100); }, qr: () => P.shareLink(new URL('tests', location.href).href, 'Все тесты') })[b.dataset.q]());
    an('?days=30').then(a => { const b = $('#hIns'); if (!b) return; const L = a.ins.filter(x => x.k !== 'warn').slice(0, 3); b.innerHTML = `<h2 class="h-t">Закономерности<button data-more>Вся аналитика</button></h2>${L.length ? `<div class="box">${ins(L)}</div>` : '<div class="box"><div class="clr" style="font-weight:500">Появятся, когда накопится чуть больше тестов и покупок</div></div>'}`; b.querySelector('[data-more]').onclick = () => { ST.anS = null; P.go('stats'); }; bindGo(b); }).catch(() => {});
  }

  /* ---------- ТЕСТЫ ---------- */
  const TF = { st: 'unseen', pack: '', q: '' }; let TL = [], tn = 0, tRun = 0;
  const badgeT = n => { tn = n; const b = $('#bdTs'); if (b) { b.textContent = n; b.classList.toggle('hide', !n); } };
  const tcard = r => `<div class="tc${r.viewed ? '' : ' nw3'}">${P.rc(r)}</div>`;
  RENDER.tests = () => {
    const e = el('tests'), K = [['unseen', 'Новые'], ['', 'Все'], ['star', 'Избранные'], ['contacted', 'Написал'], ['client', 'Клиенты']];
    e.innerHTML = `<div class="box" style="margin-bottom:14px"><button class="pw" id="tE">${icon('packs')}<span class="m"><b>Создать или изменить тест</b><small>Вопросы, ответы, оформление</small></span>${I('<path d="M9.500 5.500L16 12l-6.500 6.500"/>')}</button></div><div class="chips" style="margin-bottom:10px">${K.map(x => `<button class="chip${TF.st === x[0] ? ' on' : ''}" data-ts="${x[0]}">${x[1]}${x[0] === 'unseen' && tn ? ' · ' + tn : ''}</button>`).join('')}</div>
     <div class="srch2">${FIND}<input class="f" id="tQ" type="search" placeholder="Имя, контакт или архетип" value="${esc(TF.q)}"></div><select class="f" id="tP" aria-label="Тема теста" style="margin-bottom:12px"><option value="">Все темы</option>${RA.packs(ST.pub).map(p => `<option value="${esc(p.id)}"${TF.pack === p.id ? ' selected' : ''}>${esc(p.n)}</option>`).join('')}</select>
     <div id="tA"></div><div class="feed" id="tL"><div class="empty">Загружаю…</div></div><div style="text-align:center;margin:14px"><button class="btn hide" id="tM">Показать ещё</button></div><a class="btn sm" id="tC" style="margin-top:10px">Скачать таблицу всех тестов</a>`;
    $$('[data-ts]', e).forEach(b => b.onclick = () => { TF.st = b.dataset.ts; RENDER.tests(); }); $('#tP').onchange = x => { TF.pack = x.target.value; loadT(1); }; let t; $('#tQ').oninput = x => { clearTimeout(t); t = setTimeout(() => { TF.q = x.target.value.trim(); loadT(1); }, 300); };
    $('#tE').onclick = () => P.go('packs'); $('#tC').href = RA.base + '/api/admin/export.csv?token=' + encodeURIComponent(LS.get('ra-admin-token', '')); $('#tM').onclick = () => loadT(); loadT(1);
  };
  async function loadT(reset) {
    const run = ++tRun, was = reset ? [] : TL, q = new URLSearchParams({ limit: 40, q: TF.q, pack: TF.pack, status: TF.st, ...(was.length ? { before: was[was.length - 1].id } : {}) }); let R;
    try { R = await api('GET', '/api/admin/results?' + q); } catch (x) { const b = $('#tL'); if (b && run === tRun) fail(b, x, () => loadT(1)); return; } if (run !== tRun || !$('#tL')) return; TL = was.concat(R); drawT(); $('#tM').classList.toggle('hide', R.length < 40);
  }
  function drawT() {
    const b = $('#tL'); if (!b) return; b.innerHTML = TL.map(tcard).join('') || `<div class="empty">${TF.st === 'unseen' && !TF.q && !TF.pack ? 'Новых тестов нет, всё просмотрено' : 'Ничего не нашлось'}</div>`; P.bindRc(b);
    const a = $('#tA'); a.innerHTML = TF.st === 'unseen' && TL.length > 1 ? `<button class="btn sm" style="margin-bottom:12px">Отметить все просмотренными</button>` : ''; if (a.firstChild) a.firstChild.onclick = async x => { x.target.disabled = true; try { badgeT((await api('POST', '/api/admin/pult/seen', { all: 1 })).n); ST.feed.forEach(f => f.viewed = 1); RENDER.tests(); } catch (z) { x.target.disabled = false; toast(z.message); } };
  }
  P.onSeen = (id, n) => { badgeT(n); const x = TL.find(r => r.id === id); if (x) { x.viewed = 1; const b = $(`#tL [data-id="${id}"]`); if (b) b.parentNode.classList.remove('nw3'); const c = $('[data-ts=unseen]'); if (c) c.textContent = 'Новые' + (n ? ' · ' + n : ''); } if (H) { H.wait.tests = n; const f = H.feed.find(r => r.s === 'tests' && r.id === id); if (f) f.nw = false; if (here('home')) { const y = scrollY; drawHome(); scrollTo(0, y); } } };
  const css = document.createElement('style'); css.textContent = '.tc{position:relative}.tc.nw3::before{content:"";position:absolute;z-index:1;left:12px;top:12px;width:12px;height:12px;border-radius:50%;background:var(--ch);border:2px solid var(--bg);pointer-events:none}'; document.head.append(css);

  /* ---------- ПРОДАЖИ: все продукты в одном месте ---------- */
  RENDER.sales = async () => {
    const e = el('sales'); if (!e.innerHTML) e.innerHTML = '<div class="empty">Загружаю…</div>'; let a; try { [a] = await Promise.all([an('?days=30', 1), loadHome()]); } catch (x) { return fail(e, x, RENDER.sales); } if (!here('sales')) return;
    const L = a.list.filter(x => x.g === 'sale'), R = H.feed.filter(x => ['cards', 'shop', 'art', 'buys', 'mk', 'dev'].includes(x.s)).sort((x, y) => (y.st === 'wait') - (x.st === 'wait') || y.at - x.at).slice(0, 15);
    e.innerHTML = `<div class="card"><p class="note" style="margin:0 0 8px">За 30 дней, без подарков и возвратов баланса</p><div class="an-n"><b>${a.sales}</b><span>${plural(a.sales, 'покупка', 'покупки', 'покупок')} ${delta(a.sales, a.salesWas)}</span></div>${cash(a.money) ? `<p style="margin:12px 0 0;font-weight:700">Подтверждённые деньги: ${cash(a.money)}</p>` : ''}</div>
     <h2 class="h-t">Продукты</h2><div class="box">${L.map(x => `<button class="pw" data-sl="${x.id}">${icon(x.id === 'dev' ? 'packs' : x.id === 'books' ? 'wall' : x.tab)}<span class="m"><b>${esc(x.n)}</b><small>${x.cur} ${plural(x.cur, ...x.w)} за 30 дней${cash(x.money) ? ', ' + cash(x.money) : ''}</small></span>${x.wait ? `<span class="cnt">${x.wait}</span>` : spark(x.ser)}</button>`).join('')}</div>
     <h2 class="h-t">Последние</h2><div class="box fd">${R.map(line).join('') || '<div class="empty">За две недели покупок не было</div>'}</div>`;
    $$('[data-sl]', e).forEach(b => b.onclick = () => { const x = L.find(z => z.id === b.dataset.sl); if (['books', 'dev'].includes(x.id)) return openAn(x.id); P.go(x.tab); }); bindEv(e);
  };

  /* ---------- АНАЛИТИКА: общая → раздел ---------- */
  const audience = RENDER.stats; let days = 30;
  const openAn = id => { ST.anS = id; P.go('stats'); };
  const per = () => `<div class="per">${[[7, '7 дней'], [30, '30 дней'], [90, '90 дней']].map(x => `<button class="${days === x[0] ? 'on' : ''}" data-pd="${x[0]}">${x[1]}</button>`).join('')}</div>`;
  const bindPer = e => $$('[data-pd]', e).forEach(b => b.onclick = () => { days = +b.dataset.pd; RENDER.stats(); });
  const backBtn = () => { const b = document.createElement('button'); b.className = 'bk'; b.innerHTML = BACK + 'Вся аналитика'; b.onclick = () => openAn(null); return b; };
  RENDER.stats = async () => {
    const e = el('stats'), id = ST.anS || null, key = id + ':' + days;
    if (id === 'aud') { await audience(); if (ST.anS === 'aud' && here('stats')) e.prepend(backBtn()); return; }
    if (e.dataset.k !== key) e.innerHTML = '<div class="empty">Считаю…</div>'; e.dataset.k = key; let a;
    try { a = await an((id ? '/' + id : '') + '?days=' + days); } catch (x) { return fail(e, x, RENDER.stats); } if (e.dataset.k !== key || (ST.anS || null) !== id || !here('stats')) { if (!here('stats')) e.dataset.k = ''; return; }
    if (id) { $('#ttl').textContent = a.n; section(e, a); } else { $('#ttl').textContent = 'Аналитика'; overview(e, a); } bindPer(e); bindCh(e); bindGo(e);
  };
  function overview(e, a) {
    const G = [['sale', 'Продажи'], ['man', 'Люди'], ['ask', 'Обращения']], row = x => `<button class="pw" data-an="${x.id}">${icon(x.id === 'dev' ? 'packs' : x.id === 'books' ? 'wall' : SIC[x.id] || x.tab)}<span class="m"><b>${esc(x.n)}</b><small>всего ${num(x.total)}</small></span>${spark(x.ser)}<span class="q">${num(x.cur)}<small>${delta(x.cur, x.prev) || '&nbsp;'}</small></span></button>`, g = id => a.list.find(x => x.id === id);
    e.innerHTML = per() + `<div class="an2"><div class="card wide"><div class="an-n"><b>${num(a.sales)}</b><span>${plural(a.sales, 'покупка', 'покупки', 'покупок')} за ${days} дней ${delta(a.sales, a.salesWas)}</span></div>${cash(a.money) ? `<p style="margin:12px 0 0;font-weight:700">Подтверждённые деньги: ${cash(a.money)}${cash(a.moneyWas) ? `<span class="note"> · за прошлые ${days} дней ${cash(a.moneyWas)}</span>` : ''}</p>` : ''}${cols(a.sale, a.start, ['покупка', 'покупки', 'покупок'])}</div>
      <div class="tl4 wide">${['tests', 'people', 'fol', 'inbox'].map(id => { const x = g(id); return `<button data-an="${id}"><b>${num(x.cur)}</b><span>${plural(x.cur, ...x.w)}</span><small>${x.prev ? `было ${num(x.prev)} ${delta(x.cur, x.prev)}` : 'раньше не было'}</small></button>`; }).join('')}</div>
      ${a.ins.length ? `<div class="wide"><h2 class="h-t">Закономерности</h2><div class="box">${ins(a.ins)}</div></div>` : ''}
      ${G.map(([k, n]) => `<div><h2 class="h-t">${n}</h2><div class="box">${a.list.filter(x => x.g === k).map(row).join('')}</div></div>`).join('')}
      ${a.warm.length ? `<div><h2 class="h-t">Кому написать</h2><p class="note" style="margin:-4px 0 10px">Прошли три теста и больше, оставили контакт, но ещё ничего не брали.</p><div class="box">${a.warm.map(u => `<button class="pw" data-us="${u.uid}">${icon('people')}<span class="m"><b>${esc(u.name || u.login)}</b><small>${esc(u.contact)} · последний тест ${ago(u.at)}</small></span><span class="q">${u.n}<small>${plural(u.n, 'тест', 'теста', 'тестов')}</small></span></button>`).join('')}</div></div>` : ''}
      <div><h2 class="h-t">Ещё глубже</h2><div class="box"><button class="pw" data-an="aud">${icon('stats')}<span class="m"><b>Аудитория в 12 графиках</b><small>Воронка, архетипы, тормоза, свобода</small></span></button><a class="pw" href="ra-stat-k8v3" target="_blank">${I('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>')}<span class="m"><b>Метрика сайта</b><small>Откуда приходят, устройства, страны</small></span></a><a class="pw" href="admin-radar" target="_blank">${icon('lich')}<span class="m"><b>Разборы и мэтчинг</b><small>Кто докуда дошёл и кого с кем свести</small></span></a></div></div></div>`;
    $$('[data-an]', e).forEach(b => b.onclick = () => openAn(b.dataset.an)); $$('[data-us]', e).forEach(b => b.onclick = () => P.openUserFull(+b.dataset.us));
  }
  const numb = a => `<div class="an-n"><b>${num(a.cur)}</b><span>${plural(a.cur, ...a.w)} за ${a.days} дней ${delta(a.cur, a.prev)}</span></div>`;
  const facts = a => [cash(a.money) && `Подтверждённые деньги: <b>${cash(a.money)}</b>`, a.pts && `Потрачено баланса: <b>${num(a.pts)}</b> в пересчёте на энергию`, a.withC != null && a.cur && `Оставили контакт: <b>${a.withC}</b> из ${a.cur}`, a.free != null && `Средняя свобода: <b>${pct(a.free)}%</b>`, a.men && a.id !== 'people' && a.men !== a.cur && `Разных людей с аккаунтом: <b>${a.men}</b>`].filter(Boolean).map(x => `<p style="margin:8px 0 0;font-size:15px">${x}</p>`).join('');
  function section(e, a) {
    e.innerHTML = per() + `<div class="an2"><div class="card wide">${numb(a)}${facts(a)}${a.cur ? cols(a.ser, a.start, a.w) : ''}<p class="note" style="margin:10px 0 0">За прошлые ${a.days} дней ${a.prev}, за всё время ${num(a.total)}</p></div>
      ${a.ins.length ? `<div class="wide"><h2 class="h-t">Закономерности</h2><div class="box">${ins(a.ins)}</div></div>` : ''}
      ${a.what.length > 1 || (a.what.length && !['map', 'people'].includes(a.id)) ? `<div class="card"><h3>${a.id === 'people' ? 'Архетипы новых людей' : a.id === 'fol' ? 'Как подписались' : 'Что именно'}</h3>${bars(a.what, a.prev)}${a.more ? `<p class="note" style="margin:12px 0 0">И ещё ${a.more}</p>` : ''}</div>` : ''}
      ${Object.keys(a.st).length ? `<div class="card"><h3>В каком состоянии</h3>${states(a.st)}</div>` : ''}
      ${a.cur >= 5 ? `<div class="card"><h3>Когда приходят</h3>${heat(a.heat)}<p class="note" style="margin:10px 0 0">Сверху часы твоего времени, по три часа в клетке.</p></div>` : ''}
      ${a.tops.length && a.id !== 'people' && a.tops[0].n > 1 ? `<div><h2 class="h-t">Самые активные</h2><div class="box">${a.tops.map(u => `<button class="pw" data-us="${u.uid}">${icon('people')}<span class="m"><b>${esc(u.name)}</b><small>@${esc(u.login)}</small></span><span class="q">${u.n}</span></button>`).join('')}</div></div>` : ''}
      ${a.last.length ? `<div><h2 class="h-t">Последнее</h2><div class="box fd">${a.last.map(line).join('')}</div></div>` : ''}</div>${a.tab ? `<button class="btn pri" data-tb style="width:100%;margin-top:18px">Открыть раздел</button>` : ''}`;
    e.prepend(backBtn()); const t = e.querySelector('[data-tb]'); if (t) t.onclick = () => P.go(a.tab); $$('[data-us]', e).forEach(b => b.onclick = () => P.openUserFull(+b.dataset.us)); bindEv(e);
  }

  /* ---------- аналитика внутри раздела ---------- */
  const MIC = { tests: 'tests', inbox: 'inbox', vozm: 'cards', shop: 'shop', art: 'art', buys: 'buys', mk: 'mk', lich: 'map', people: 'people', followers: 'fol', live: 'reads' }; let mOpen = false;
  async function micro(t) {
    const b = $('#micro'), id = MIC[t]; b.classList.add('hide'); b.innerHTML = ''; if (!id) return; let a; try { a = await an('/' + id + '?days=30'); } catch (e) { return; } if (!here(t)) return; b.classList.remove('hide');
    b.innerHTML = `<details${mOpen ? ' open' : ''}><summary>${spark(a.ser.slice(-14))}<span class="m"><b>Аналитика раздела</b><small>${a.cur} ${plural(a.cur, ...a.w)} за 30 дней ${delta(a.cur, a.prev)}</small></span>${CHEV}</summary><div class="in">${facts(a) ? `<div>${facts(a)}</div>` : ''}${a.cur ? cols(a.ser, a.start, a.w) : ''}${ins(a.ins.slice(0, 4))}${a.what.length > 1 ? bars(a.what.slice(0, 4), a.prev) : ''}<button class="btn sm" data-dp>Подробная аналитика</button></div></details>`;
    b.querySelector('details').ontoggle = e => { mOpen = e.target.open; }; b.querySelector('[data-dp]').onclick = () => openAn(id); bindCh(b); $$('[data-go]', b).forEach(x => x.onclick = () => { if (x.dataset.go !== t) return P.go(x.dataset.go); if (t === 'tests') { TF.st = 'unseen'; RENDER.tests(); } el(t).scrollIntoView({ behavior: 'smooth' }); });
  }

  /* ---------- МЕНЮ ---------- */
  const DESC = { home: 'Главное за сегодня', inbox: 'Обращения и бот в Telegram', tests: 'Новые и все пройденные', stats: 'Общая и по разделам', sales: 'Все продукты сразу', vozm: '108 карт, цены, подарки', shop: 'Заказы, цены, реквизиты', art: 'Картины, наборы, заказы', buys: 'Курсы, консультации, клуб', mk: 'Проверка, заказы, комиссия', people: 'Аккаунты и роли', followers: 'Кто подписан на тебя', lich: 'Карта каждого человека', live: 'Вопросы, экран, прожектор', wall: 'Посты для подписчиков', packs: 'Создать и изменить свои тесты', products: 'Витрина на твоей странице', team: 'Модераторы и статусы', access: 'Вернуть человеку вход', more: 'Объявление, новости, профиль' };
  const groups = () => { const G = []; let g = null; $$('.tabs > *').forEach(x => { if (x.classList.contains('grp')) G.push(g = { n: x.textContent, L: [] }); else if (x.dataset.t && x.dataset.t !== 'menu') { if (!g) G.push(g = { n: 'Главное', L: [] }); g.L.push(x); } }); return G; };
  const name = b => b.querySelector('span').textContent, bd = b => { const x = b.querySelector('.bd'); return x && !x.classList.contains('hide') ? x.textContent : ''; };
  RENDER.menu = () => {
    const e = el('menu'), th = RATHEME.get();
    e.innerHTML = `<div class="mn">${groups().map(g => `<h2 class="h-t">${esc(g.n)}</h2><div class="box">${g.L.map(b => `<button class="pw" data-mg="${b.dataset.t}">${b.querySelector('svg').outerHTML}<span class="m"><b>${esc(name(b))}</b><small>${DESC[b.dataset.t] || ''}</small></span>${bd(b) && !['live', 'sales'].includes(b.dataset.t) ? `<span class="cnt">${bd(b)}</span>` : ''}</button>`).join('')}</div>`).join('')}
     <h2 class="h-t">Приложение</h2><p class="note" style="margin:0 0 8px">Тема</p><div class="per">${[['auto', 'Как в телефоне'], ['dark', 'Тёмная'], ['light', 'Светлая']].map(x => `<button class="${th === x[0] ? 'on' : ''}" data-th="${x[0]}">${x[1]}</button>`).join('')}</div>
     <div class="box" style="display:block"><button class="pw" data-nv>${I('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M4 15h16M9 18h.1M12 18h.1M15 18h.1"/>')}<span class="m"><b>Кнопки нижнего меню</b><small>Выбери три раздела, которые нужны чаще</small></span></button>${window.RAApp && !RAApp.on ? `<button class="pw" data-ap>${I('<rect x="7" y="2.500" width="10" height="19" rx="2.500"/><path d="M12 8v6M9 11h6"/>')}<span class="m"><b>Ярлык на экран</b><small>Открывать кабинет как приложение</small></span></button>` : ''}</div><p class="note" style="text-align:center;margin:20px 0 6px">Кабинет Ра, версия 1.5</p></div>`;
    $$('[data-mg]', e).forEach(b => b.onclick = () => { ST.anS = null; P.go(b.dataset.mg); }); $$('[data-th]', e).forEach(b => b.onclick = () => { RATHEME.set(b.dataset.th); RENDER.menu(); }); e.querySelector('[data-nv]').onclick = navSheet; const ap = e.querySelector('[data-ap]'); if (ap) ap.onclick = () => RAApp.open();
  };
  /* нижнее меню: «Главная» и «Меню» всегда на месте, три средние кнопки можно заменить */
  const DEF = ['inbox', 'stats', 'sales'], mid = () => { const L = LS.get('ra-admin-nav', DEF); return Array.isArray(L) && L.length === 3 && L.every(t => $(`.tabs [data-t="${t}"]`)) ? L : DEF; };
  function nav() { const L = ['home', ...mid(), 'menu']; $$('.tabs [data-t]').forEach(b => { const i = L.indexOf(b.dataset.t); b.classList.toggle('m5', i >= 0); b.style.setProperty('--o', i); }); sums(); mark(); }
  function navSheet() {
    let L = mid().slice(); const all = groups().flatMap(g => g.L).filter(b => b.dataset.t !== 'home');
    sheet(`<h2>Кнопки нижнего меню</h2><p class="note" style="margin:6px 0 0">Отметь три раздела. «Главная» и «Меню» остаются всегда.</p><div class="nv">${all.map(b => `<label>${b.querySelector('svg').outerHTML}<span>${esc(name(b))}</span><input type="checkbox" value="${b.dataset.t}"${L.includes(b.dataset.t) ? ' checked' : ''}></label>`).join('')}</div><div class="row" style="position:sticky;bottom:calc(-20px - var(--sab));background:var(--bg);padding:12px 0 calc(20px + var(--sab));margin-bottom:calc(-20px - var(--sab))"><button class="btn pri sp" data-ok>Сохранить</button><button class="btn" data-df>Как было</button></div>`, (d, close) => {
      const ok = d.querySelector('[data-ok]'), up = () => { ok.disabled = L.length !== 3; ok.textContent = L.length === 3 ? 'Сохранить' : L.length < 3 ? `Выбери ещё ${3 - L.length}` : `Убери ${L.length - 3}`; };
      $$('input', d).forEach(i => i.onchange = () => { L = i.checked ? [...L, i.value] : L.filter(x => x !== i.value); up(); }); ok.onclick = () => { LS.set('ra-admin-nav', L); close(); nav(); toast('Меню обновлено'); }; d.querySelector('[data-df]').onclick = () => { LS.set('ra-admin-nav', DEF); close(); nav(); };
    });
  }
  /* счётчик на «Продажах» = всё, что ждёт внутри; на «Меню» = то, чего не видно в нижнем меню */
  const SALE = ['vozm', 'shop', 'art', 'buys', 'mk'];
  function sums() {
    const set = (id, n) => { const b = $(id); if (!b) return; if (b.textContent !== String(n)) b.textContent = n; if (b.classList.contains('hide') !== !n) b.classList.toggle('hide', !n); }, v = t => { const b = $(`.tabs [data-t="${t}"]`); return b ? +bd(b) || 0 : 0; }, L = mid();
    set('#bdSl', SALE.reduce((a, t) => a + v(t), 0)); set('#bdMn', $$('.tabs [data-t]').map(b => b.dataset.t).filter(t => !['menu', 'live', 'sales', 'home', 'tests'].includes(t) && !L.includes(t) && !(L.includes('sales') && SALE.includes(t))).reduce((a, t) => a + v(t), 0));
    const all = $$('.tabs [data-t]').filter(b => !['menu', 'live', 'sales'].includes(b.dataset.t)).reduce((a, b) => a + (+bd(b) || 0), 0); try { if (navigator.setAppBadge) (all ? navigator.setAppBadge(all) : navigator.clearAppBadge()).catch(() => {}); } catch (e) {}
  }
  /* если открыт раздел не из нижнего меню, подсвечиваем «Продажи» или «Меню», чтобы было видно, откуда он */
  const mark = () => { const L = ['home', ...mid(), 'menu'], t = ST.tab, on = L.includes(t) ? t : L.includes('sales') && SALE.includes(t) ? 'sales' : L.includes('people') && t === 'followers' ? 'people' : 'menu'; $$('.tabs [data-t]').forEach(b => b.classList.toggle('sel', b.dataset.t === on)); };
  new MutationObserver(sums).observe($('.tabs'), { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['class'] });

  /* ---------- поиск ---------- */
  $('#fnd').onclick = () => sheet(`<h2 style="margin-bottom:12px">Найти</h2><div class="srch2">${FIND}<input class="f" type="search" id="fQ" placeholder="Имя, логин, контакт, заказ" autocomplete="off"></div><div id="fR"><p class="note">Ищу по людям, тестам, картам, заказам, картинам, покупкам и заявкам.</p></div>`, (d, close) => {
    const i = d.querySelector('#fQ'), r = d.querySelector('#fR'); let t, run = 0; i.focus(); i.oninput = () => { clearTimeout(t); t = setTimeout(async () => { const q = i.value.trim(), n = ++run; if (q.length < 2) { r.innerHTML = ''; return; } let a; try { a = await api('GET', '/api/admin/pult/find?q=' + encodeURIComponent(q)); } catch (e) { r.innerHTML = '<div class="empty">Нет связи с сервером</div>'; return; } if (n !== run) return;
      r.innerHTML = `${a.people.length ? `<h3 class="h-t">Люди</h3><div class="box">${a.people.map(u => `<button class="pw" data-us="${u.uid}">${icon('people')}<span class="m"><b>${esc(u.name || u.login)}</b><small>@${esc(u.login)}${u.contact ? ' · ' + esc(u.contact) : ''}</small></span></button>`).join('')}</div>` : ''}${a.rows.length ? `<h3 class="h-t">Тесты, заказы, заявки</h3><div class="box fd">${a.rows.map(line).join('')}</div>` : ''}` || '<div class="empty">Ничего не нашлось</div>'; if (!a.people.length && !a.rows.length) r.innerHTML = '<div class="empty">Ничего не нашлось</div>';
      $$('[data-us]', r).forEach(b => b.onclick = () => { close(); P.openUserFull(+b.dataset.us); }); bindEv(r); }, 250); };
  });

  /* ---------- путь человека в его профиле ---------- */
  const full = P.openUserFull; P.openUserFull = async id => {
    await full(id); const S = $$('.sheet').pop(), at = S && S.querySelector('.ustat'); if (!at) return; let a; try { a = await api('GET', '/api/admin/pult/person/' + id); } catch (e) { return; }
    const mine = x => line(x, 0, 0, 1), d = document.createElement('div'); d.innerHTML = `<div class="card"><h3 style="font-size:18px">Путь человека</h3><p style="margin:8px 0 12px;font-size:15px">Покупок: <b>${a.buys}</b>${cash(a.money) ? ` на ${cash(a.money)}` : ''}${a.w ? `. На балансе ${num(a.w.energy)} энергии, ${num(a.w.resource)} ресурсов, ${num(a.w.state)} состояния` : ''}</p>${a.rows.length ? `<div class="box fd">${a.rows.slice(0, 5).map(mine).join('')}</div>${a.rows.length > 5 ? `<button class="btn sm" style="margin-top:10px">Показать всё: ${a.rows.length}</button>` : ''}` : '<p class="note">Пока только аккаунт.</p>'}</div>`; at.after(d); bindEv(d);
    const m = d.querySelector('.btn'); if (m) m.onclick = () => { d.querySelector('.box').innerHTML = a.rows.map(mine).join(''); m.remove(); bindEv(d); };
  };

  /* ---------- как приложение ---------- */
  let popping = false; const cur = () => ({ ra: 1, t: ST.tab, an: ST.tab === 'stats' ? ST.anS || null : null });
  P.onGo = t => { const s = cur(), h = history.state; if (!popping) { if (!h || !h.ra) history.replaceState(s, ''); else if (h.t !== s.t || (h.an || null) !== s.an) history.pushState(s, ''); } mark(); micro(t); if (t !== 'stats') el('stats').dataset.k = ''; };
  addEventListener('popstate', e => { const S = $$('.sheet').pop(); if (S) { S.remove(); history.pushState(cur(), ''); return; } const s = e.state; if (!s || !s.ra || $('#appW').classList.contains('hide')) return; popping = true; ST.anS = s.an; try { P.go(s.t); } finally { popping = false; } });
  $$('.tabs [data-t=stats]').forEach(b => b.addEventListener('click', () => { ST.anS = null; }, true));
  const HS = { '#home': 'home', '#tests': 'tests', '#stats': 'stats', '#sales': 'sales', '#packs': 'packs' }, hash = () => { const t = HS[location.hash]; if (t) history.replaceState(history.state, '', location.pathname + location.search); return t; }, h0 = hash(); if (h0) ST.tab = h0; addEventListener('hashchange', () => { const t = hash(); if (t) P.go(t); });
  /* клавиатура открыта: нижнее меню не должно висеть над ней */
  const typing = x => x && (x.tagName === 'TEXTAREA' || (x.tagName === 'INPUT' && !/checkbox|radio|color|file|button|range/.test(x.type))); addEventListener('focusin', e => { if (typing(e.target)) document.body.classList.add('kb'); }); addEventListener('focusout', () => setTimeout(() => { if (!typing(document.activeElement)) document.body.classList.remove('kb'); }, 60));
  /* окно закрывается движением вниз за верхний край */
  let gr = null; addEventListener('pointerdown', e => { const g = e.target.closest && e.target.closest('.sheet .grab'); if (g) { gr = { p: g.parentNode, y: e.clientY }; gr.p.style.transition = 'none'; g.setPointerCapture(e.pointerId); } }); addEventListener('pointermove', e => { if (gr) gr.p.style.transform = `translateY(${Math.max(0, e.clientY - gr.y)}px)`; }); const drop = e => { if (!gr) return; const { p, y } = gr; gr = null; p.style.transition = ''; if (e.type === 'pointerup' && e.clientY - y > 90) p.closest('.sheet').remove(); else p.style.transform = ''; }; addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  /* потянуть вниз, чтобы обновить: у ярлыка на экране нет кнопки «обновить» */
  const fresh = () => { for (const k in A) delete A[k]; el('stats').dataset.k = ''; micro(ST.tab); return RENDER[ST.tab](); };
  const pt = document.createElement('div'); pt.id = 'ptr'; pt.innerHTML = I('<path d="M19 12a7 7 0 1 1-2.100-5M19 4v4h-4"/>'); document.body.append(pt); let py = null, pd = 0, px = 0;
  addEventListener('touchstart', e => { py = scrollY <= 0 && e.touches.length === 1 && !$('.sheet') && !typing(document.activeElement) && e.target.closest('#appW') && !e.target.closest('.tabs') ? e.touches[0].clientY : null; px = e.touches[0].clientX; pd = 0; }, { passive: true }); addEventListener('touchmove', e => { if (py == null) return; pd = e.touches[0].clientY - py; if (scrollY > 0 || Math.abs(e.touches[0].clientX - px) > Math.abs(pd)) { py = null; pd = 0; } const k = Math.max(0, Math.min(1, pd / 90)); pt.style.opacity = k; pt.style.transform = `translateY(${k * 16}px) rotate(${k * 250}deg)`; }, { passive: true }); addEventListener('touchend', async () => { const go = py != null && pd > 90; py = null; if (go) { pt.classList.add('go'); try { await fresh(); } catch (e) {} pt.classList.remove('go'); } pt.style.opacity = 0; pt.style.transform = ''; }, { passive: true });
  /* вернулся в приложение: свежие числа без перезагрузки. Разделы, где человек может что-то писать, не трогаем */
  let hid = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) { hid = Date.now(); return; } if (!LS.get('ra-admin-token', '') || Date.now() - hid < 3e4) return; if (['home', 'sales', 'stats'].includes(ST.tab) && !$('.sheet')) { for (const k in A) delete A[k]; RENDER[ST.tab](); } else loadHome().catch(() => {}); });
  /* события приходят сами: главная и счётчики обновляются, не чаще раза в пару секунд */
  let te = 0; P.onAny = ev => { if (['open', 'error', 'state'].includes(ev)) return; clearTimeout(te); te = setTimeout(() => { for (const k in A) delete A[k]; if (here('home') && !$('.sheet')) { const y = scrollY; RENDER.home().then(() => scrollTo(0, y)); } else loadHome().then(() => { if (here('tests') && TF.st === 'unseen' && !TF.q && scrollY < 200 && !$('.sheet')) loadT(1); }).catch(() => {}); }, 1500); };
  P.testResults = id => { TF.st = ''; TF.q = ''; TF.pack = id; P.go('tests'); };
  P.openAn = openAn; nav();
})();
