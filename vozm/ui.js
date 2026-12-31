/* РаДар · страница «Возможности» (/karty). Каталог: server/ra-vozm-cards.js, рисунки: vozm/art.js, открытие: vozm/open.js, API: server/ra-vozm.js
   Адреса: /karty · /karty#my мои карты · /karty#earn как накопить · /karty#meet-uzhin сразу открыть карту */
(function () {
  'use strict';
  const V = RAVOZM, { live, dialog, close, tier, sheet: mySheet } = RAMINE, { icon, orb, K, KS } = RAOPEN, esc = raEsc, toast = raToast, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const num = n => Math.round(n).toLocaleString('ru-RU').replace(/\s/g, '\u2009'), app = $('#app'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  window.RAUI = { esc, toast };
  let CARDS = V.CARDS.map(c => ({ ...c, left: c.limit || null })), ME = null, HERO = null, LOG = null, VIEW = 'all', CAT = '', CAN = false, TIER = -1, SHOWN = {};
  const by = id => CARDS.find(c => c.id === id), user = () => { const s = RA.session(); return s && s.user; };
  const plural = (n, a, b, c) => { const m = n % 100, k = n % 10; return m > 10 && m < 15 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; };
  const price = p => KS.filter(k => p[k]).map(k => `<span>${icon(k)} ${num(p[k])}</span>`).join('');
  const reach = c => ME ? Math.min(1, V.worth(ME.w) / V.worth(c.price)) : 0, enough = c => ME && KS.every(k => ME.w[k] >= c.price[k]), mix = c => ME && V.cover(ME.w, c.price);
  const mineOf = id => ME && ME.mine.find(m => m.card === id && ['open', 'ask', 'yes'].includes(m.status));

  /* ---------- карта ---------- */
  const face = (c, o = {}) => { const can = enough(c) || mix(c), own = !o.big && !o.pure && mineOf(c.id);
    return `<${o.big ? 'div' : `button data-id="${c.id}"`} class="kc t${c.tier}${can ? ' can' : ''}${c.off ? ' off' : ''}${o.big ? ' big vis' : ''}" style="--c:${c.c}${o.style || ''}"><span class="tg"><span>${V.TIERS[c.tier].n}</span>${c.left != null && c.left <= 3 && !o.big ? `<b>${c.left ? `ещё ${c.left}` : 'разобраны'}</b>` : ''}</span><span class="ar" ${o.big ? '' : `data-art="${c.id}"`}>${o.big ? RAKART(c) : ''}</span><span class="nm">${esc(c.n)}</span><span class="pr">${price(c.price)}</span>${own ? '<span class="own">У тебя</span>' : ME && !o.big && !o.pure ? `<span class="go"><i style="width:${reach(c) * 100}%"></i></span>` : ''}</${o.big ? 'div' : 'button'}>`; };
  /* рисуем и двигаем только то, что на экране */
  const eye = new IntersectionObserver(es => es.forEach(e => { const el = e.target, a = $('[data-art]', el) || el; if (e.isIntersecting && !a.firstChild) { a.innerHTML = RAKART(V.byId[a.dataset.art]); if (calm) { const s = a.firstChild; s.setCurrentTime && s.setCurrentTime(2.5); s.pauseAnimations && s.pauseAnimations(); } } const s = $('svg', a); el.classList.toggle('vis', e.isIntersecting); if (s && s.pauseAnimations && !calm) e.isIntersecting ? s.unpauseAnimations() : s.pauseAnimations(); }), { rootMargin: '120px' });
  const watch = r => { $$('.kc[data-id],.pic[data-art]', r).forEach(x => eye.observe(x)); $$('.kc[data-id]', r).forEach(b => b.onclick = () => sheet(b.dataset.id)); };

  /* ---------- шапка ---------- */
  const left = t => { const d = Math.floor(t / 864e5), h = Math.floor(t % 864e5 / 36e5), m = Math.floor(t % 36e5 / 6e4); return d ? `${d} ${plural(d, 'день', 'дня', 'дней')} ${h} ч` : `${h} ч ${m} мин`; };
  function top() {
    const F = ['live-efir', 'art-podarok', 'meet-uzhin', 'razb-eksk', 'work-joker'].map(by);
    app.innerHTML = `<div class="wrap kw"><nav class="sw0" aria-label="Возможности"><a href="karty" class="on" aria-current="page">Карты Александра</a><a href="market">Услуги людей</a></nav><section class="kh"><div><div class="k">Возможности · 108 карт</div><h1>Копишь силу, открываешь встречи</h1><p>Тесты, разборы, игра и связи пополняют твой баланс. На него ты открываешь карты: ужин с Александром, личный разбор, картину или часть курса за его счёт.</p></div><div class="fan">${F.map((c, i) => face(c, { pure: 1, style: `;--i:${i - 2};--k:${i};z-index:${3 - Math.abs(i - 2)}` })).join('')}</div></section>
      <div id="shelf"></div><div id="bal"></div><nav class="tb"><div class="seg" id="seg"></div><div id="flt"></div></nav><section id="view"></section></div>`;
    watch($('.fan')); bal(); tabs(); const tb = $('.tb'); addEventListener('scroll', () => tb.classList.toggle('stk', tb.getBoundingClientRect().top < 66), { passive: true });
  }
  function bal() {
    const el = $('#bal'); if (!el) return;
    if (!ME) { el.innerHTML = `<div class="gst"><div><b>Заведи аккаунт и получи первый запас</b><p>Сразу придёт ${price({ energy: V.EARN.hello[0], resource: V.EARN.hello[1], state: V.EARN.hello[2] })} и дар недели. Прошлые тесты с этого устройства тоже зачтутся.</p></div><button class="btn pri" id="gin">Начать копить</button></div>`; $('#gin').onclick = login; return; }
    const ready = ME.week <= Date.now(), run = HERO && HERO.day && HERO.day.run, ST = [run ? `<span>День ${run} подряд</span>` : '', ...ME.boost.map(b => `<span><i style="background:#FFB21A"></i>${b.r && b.s ? 'Всё вдвойне' : b.r ? 'Двойной ресурс' : 'Двойная энергия'}: ещё ${left(b.till - Date.now())}</span>`), ME.shield ? '<span><i></i>Щит серии на месте</span>' : ''].filter(Boolean);
    el.innerHTML = `<div class="bal">${KS.map(k => `<button class="bo" data-b="${k}" aria-label="${K[k][1]}: что это" style="--c:${K[k][0]}">${orb(k)}<div><b>${num(SHOWN[k] == null ? ME.w[k] : SHOWN[k])}</b><span>${K[k][1]}</span></div></button>`).join('')}</div>
      <button class="what" id="wht"><i>?</i><span>Что это за баллы и как ими пользоваться</span></button>
      <div class="bact"><a class="btn sm pri" href="zapasy">Пополнить</a><button class="btn sm" id="mx">Переплавить запасы</button><button class="btn sm" id="hw">Как накопить</button></div>
      <div class="wk"><div><h3>Дар недели</h3><p>${ready ? 'Три закрытые сферы. Внутри запасы, усиление, щит или карта. Открой одну.' : 'Следующий придёт сам. Что внутри, не знает никто.'}</p>${ST.length ? `<div class="st">${ST.join('')}</div>` : ''}</div>${ready ? `<div class="orbs">${[0, 1, 2].map(i => `<button class="ob" data-w="${i}" aria-label="Сфера ${i + 1}">${RAOPEN.ball(i)}</button>`).join('')}</div>` : `<div class="left">${left(ME.week - Date.now())}</div>`}</div>`;
    KS.forEach(k => { const a = SHOWN[k] == null ? ME.w[k] : SHOWN[k], b = ME.w[k]; SHOWN[k] = b; if (a === b) return; const box = $(`[data-b=${k}]`), n = $('b', box); box.classList.add('up'); const t0 = performance.now(); (function f(t) { const x = Math.min(1, Math.max(0, (t - t0) / 900)), e = 1 - (1 - x) ** 3; n.textContent = num(a + (b - a) * e); if (x < 1) requestAnimationFrame(f); })(t0); });
    $('#wht').onclick = () => RAShell.points(); $$('[data-b]', el).forEach(b => b.onclick = () => RAShell.points(b.dataset.b));
    $('#mx').onclick = melt; $('#hw').onclick = () => { go('earn'); toView(); };
    $$('[data-w]').forEach(b => b.onclick = () => RAOPEN.week(+b.dataset.w, i => RA.u('POST', '/api/vozm/week', { i }), r => { set(r); if (r.open) { go('my'); mySheet(r.open); } }));
  }
  const login = () => RAShell.auth('reg', () => { RAShell('karty'); load(); }, { title: 'Начни копить', sub: 'Баланс, карты и дары привязаны к аккаунту.' });

  /* ---------- вкладки ---------- */
  function go(v) { VIEW = v; history.replaceState(null, '', v === 'all' ? location.pathname + location.search : '#' + v); tabs(); }
  function tabs() {
    const n = ME ? ME.mine.filter(live).length : 0; shelf();
    $('#seg').innerHTML = [['all', 'Все карты'], ['my', `Мои карты${n ? `<i>${n}</i>` : ''}`], ['earn', 'Как накопить']].map(([k, t]) => `<button class="${VIEW === k ? 'on' : ''}" data-v="${k}">${t}</button>`).join(''); $$('[data-v]').forEach(b => b.onclick = () => go(b.dataset.v));
    $('#flt').innerHTML = VIEW !== 'all' ? '' : `<div class="chips">${ME ? `<button class="chip ${CAN ? 'on' : ''}" data-can>Хватает запасов</button>` : ''}${V.CATS.map(c => `<button class="chip ${CAT === c.id ? 'on' : ''}" data-cat="${c.id}" style="--c:${c.c}"><u></u>${c.n}</button>`).join('')}${V.TIERS.map((t, i) => `<button class="chip ${TIER === i ? 'on' : ''}" data-tier="${i}">${t.n}</button>`).join('')}</div>`;
    const sc = $('.chips') && $('.chips').scrollLeft, re = () => { const x = $('.chips').scrollLeft; tabs(); $('.chips').scrollLeft = x; const y = $('#view').getBoundingClientRect().top; if (y < 0) scrollTo({ top: scrollY + y - 150 }); };
    const f = $('[data-can]'); if (f) f.onclick = () => { CAN = !CAN; re(); }; $$('[data-cat]').forEach(b => b.onclick = () => { CAT = CAT === b.dataset.cat ? '' : b.dataset.cat; re(); }); $$('[data-tier]').forEach(b => b.onclick = () => { TIER = TIER === +b.dataset.tier ? -1 : +b.dataset.tier; re(); });
    ({ all, my, earn })[VIEW]();
  }
  function all() {
    const L = CARDS.filter(c => !c.off && (!CAT || c.cat === CAT) && (TIER < 0 || c.tier === TIER) && (!CAN || enough(c) || mix(c)));
    $('#view').innerHTML = V.CATS.map(k => { const X = L.filter(c => c.cat === k.id).sort((a, b) => V.worth(a.price) - V.worth(b.price)); return X.length ? `<section class="cs" id="c-${k.id}"><header><h2>${k.n}</h2><p>${k.d}${k.id === 'art' ? '. <a href="galereya">Смотреть работы в галерее</a>' : ''}</p></header><div class="gr">${X.map(c => face(c)).join('')}</div></section>` : ''; }).join('') || `<div class="empty"><b>Таких карт пока нет</b>${CAN ? 'Пройди тест или сыграй партию, и первые карты откроются.' : 'Попробуй другую редкость или раздел.'}<br><button class="btn" id="clr">Показать все</button></div>`;
    const x = $('#clr'); if (x) x.onclick = () => { CAN = false; CAT = ''; TIER = -1; tabs(); }; watch($('#view'));
  }
  function my() {
    const v = $('#view'); if (!ME) { v.innerHTML = '<div class="empty"><b>Здесь будут твои карты</b>Войди, чтобы копить и открывать.<br><button class="btn pri" id="gi2">Войти</button></div>'; $('#gi2').onclick = login; return; }
    const on = ME.mine.filter(live), old = ME.mine.filter(m => !live(m)); if (!ME.mine.length) { v.innerHTML = '<div class="empty"><b>Пока ни одной карты</b>Открой первую: она появится здесь, и отсюда же уйдёт заявка Александру.<br><button class="btn pri" id="gal">Выбрать карту</button></div>'; $('#gal').onclick = () => go('all'); return; }
    v.innerHTML = `${on.length ? '<div id="mOn"></div>' : '<p class="hint">Сейчас нет карт в работе.</p>'}${old.length ? `<h2 class="hh">История</h2><div id="mOld"></div>` : ''}`; if (on.length) RAMINE.tiles($('#mOn'), on); if (old.length) RAMINE.tiles($('#mOld'), old);
  }
  /* полка под заголовком: купленная карта видна сразу, на любой вкладке */
  function shelf() {
    const el = $('#shelf'); if (!el) return; const L = ME && VIEW !== 'my' ? ME.mine.filter(live) : []; if (!L.length) return el.innerHTML = '';
    el.innerHTML = `<section class="shf"><header><h2>Твои карты</h2><a href="pokupki">Все мои покупки</a></header><div class="shr"></div></section>`; RAMINE.tiles($('.shr', el), L);
  }
  const LK = { 'gift-hello': 'Добро пожаловать', 'gift-week': 'Дар недели', 'gift-ra': 'Подарок от Александра', 'gift-shop': 'Пополнение запасов', 'back-shop': 'Возврат покупки', vozm: 'Открыта карта', 'back-change': 'Переплавка', 'back-self': 'Карта возвращена', 'back-no': 'Александр вернул запасы', game: 'Игра «Ра»', day: 'Ежедневный вход', spend: 'Траты в игре', xp: 'Рост героя' };
  async function earn() {
    const g = w => KS.filter((k, i) => w[i]).map(k => icon(k) + w[KS.indexOf(k)]).join(' ');
    $('#view').innerHTML = `<div class="ea"><a class="er big" href="igra"><span><b>Сыграть партию «Ра»</b><small>Главный источник: запасы приходят за каждый живой ответ, звезду и круг.</small></span><span class="btn sm">Играть</span></a><div class="er"><span>Заходить каждый день</span><span class="g">растёт с серией</span></div>${Object.entries(V.EARN).filter(([k]) => k !== 'hello' || !ME).map(([k, e]) => `<a class="er" href="${e[5]}"><span>${e[4]}</span><span class="g">${g(e)}<small>${['self', 'hello'].includes(k) ? 'один раз' : `до ${e[3]} в день`}</small></span></a>`).join('')}</div><p class="hint">Прошлые тесты, разборы и связи тоже засчитываются. За одно и то же дело запасы приходят один раз.</p>${ME ? '<h2 class="hh">История баланса</h2><div class="lg3" id="lg">…</div>' : ''}`;
    if (!ME) return; try { LOG = (await RA.u('GET', '/api/wallet')).log; } catch (e) { LOG = []; } const el = $('#lg'); if (!el) return;
    const cd = r => { const m = r.kind === 'vozm' && ME.mine.find(x => 'vozm:' + x.id === r.ref); return m ? `Открыта «${m.name}»` : LK[r.kind] || (V.EARN[r.kind] || [])[4] || 'Начисление'; };
    el.innerHTML = LOG.map(r => `<div><span>${esc(cd(r))}<small>${new Date(r.at).toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</small></span><em>${[r.e, r.r, r.s].map((v, i) => v ? `${icon(KS[i])} ${v > 0 ? '+' : '−'}${num(Math.abs(v))}` : '').filter(Boolean).join(' ')}</em></div>`).join('') || '<p class="hint">Пока пусто.</p>';
  }

  /* ---------- окна ---------- */
  function sheet(id) {
    const own = mineOf(id); if (own) return mySheet(own.id); const c = by(id); if (!c) return; const ok = enough(c), m = !ok && mix(c), gone = c.left === 0;
    const need = `<div class="need">${KS.filter(k => c.price[k]).map(k => { const h = ME ? ME.w[k] : 0, p = c.price[k]; return `<div class="nr" style="--cc:${K[k][0]}">${icon(k)}<span>${K[k][1]}</span><em>${ME ? `${num(Math.min(h, p))} <u>из ${num(p)}</u>` : num(p)}</em>${ME ? `<div class="ln"><i style="width:${Math.min(1, h / p) * 100}%"></i></div>` : ''}</div>`; }).join('')}</div>`;
    const plan = m ? KS.filter(k => m[k] < 0).map(k => `${num(-m[k])} ${icon(k)}`).join(' и ') + ' станут ' + KS.filter(k => m[k] > 0).map(k => `${num(m[k])} ${icon(k)}`).join(' и ') : '';
    const act = gone ? '<button class="btn" disabled>В этом месяце разобраны</button><p class="hint">Первого числа карта вернётся.</p>' : !ME ? '<button class="btn key" data-in>Войти и копить</button>' : ok ? '<button class="btn key" data-op>Открыть карту</button>' : m ? `<button class="btn key" data-op="mix">Переплавить и открыть</button><p class="hint">${plan}. Остальное не тронем.</p>` : `<button class="btn key" data-ern>Накопить недостающее</button><a class="btn" href="zapasy?for=${c.id}">Докупить недостающее</a><p class="hint">Собрано ${Math.floor(reach(c) * 100)}% силы этой карты.</p>`;
    const d = dialog(c.c, `<div class="tl">${face(c, { big: 1 })}</div><div>${tier(c)}<h2>${esc(c.n)}</h2><p>${esc(c.d)}</p>${c.t ? `<p class="s">${esc(c.t)}</p>` : ''}${c.kind === 'pct' && c.on.length > 1 ? '<p class="s">Продукт выберешь сразу после открытия.</p>' : ''}${need}<div class="act">${act}</div>${c.kind !== 'auto' && !gone ? '<p class="hint">Каждую заявку Александр подтверждает лично. Если не сложится, весь баланс вернётся.</p>' : ''}${c.left != null && c.left > 0 ? `<p class="hint">В этом месяце ${plural(c.left, 'осталась', 'осталось', 'осталось')} ${c.left}.</p>` : ''}</div>`);
    const f = (s, fn) => { const b = $(s, d); if (b) b.onclick = () => fn(b); }; f('[data-in]', () => { close(); login(); }); f('[data-ern]', () => { close(); go('earn'); toView(); });
    f('[data-op]', async b => { b.disabled = true; b.textContent = 'Открываем…'; let r; try { r = await RA.u('POST', '/api/vozm/open', { id, mix: b.dataset.op === 'mix' }); } catch (e) { toast(e.message || 'Не получилось'); await load(); return sheet(id); }
      close(); const auto = c.kind === 'auto', next = auto ? [['Отлично', 'key', () => {}]] : [[c.kind === 'pct' ? 'Выбрать продукт' : 'Использовать', 'key', () => mySheet(r.id)], ['Оставить на потом', '', () => { go('my'); toView(); }]];
      ME = r; const inc = by(id); if (inc.left) inc.left--; RAOPEN.card(c, face(c, { big: 1 }), c.price, { title: auto ? { boost: 'Усиление включено', badge: 'Знак в твоём профиле', shield: 'Щит на месте', week: 'Дар недели снова ждёт' }[c.auto] : c.n, a: next }); set(r); });
  }
  /* переплавка запасов */
  function melt() {
    const R = Object.entries(V.RATES).map(([k, r]) => [...k.split('>'), ...r]); let i = Math.max(0, R.findIndex(r => ME.w[r[0]] >= r[2]));
    const d = dialog('#E8C27A', `<div><h2>Переплавить запасы</h2><p>Одно превращается в другое. Вверх идёт четыре к одному, вниз один к трём, поэтому копить нужное выгоднее.</p><div class="mx"><div class="rw">${R.map((r, j) => `<button data-r="${j}"><span>${icon(r[0])} → ${icon(r[1])}</span>${r[2]} : ${r[3]}</button>`).join('')}</div><input type="range" min="1" value="1" aria-label="Сколько переплавить"><div class="res"></div><button class="btn pri" data-go>Переплавить</button></div></div>`, 1), g = $('input', d), b = $('[data-go]', d);
    const draw = () => { const r = R[i], mx = Math.floor(ME.w[r[0]] / r[2]); $$('[data-r]', d).forEach((x, j) => x.classList.toggle('on', j === i)); g.max = Math.max(1, mx); g.disabled = b.disabled = !mx; if (+g.value > mx) g.value = Math.max(1, mx); const n = mx ? +g.value : 0; $('.res', d).innerHTML = mx ? `<span>−${num(n * r[2])} ${icon(r[0])}</span><span>+${num(n * r[3])} ${icon(r[1])}</span>` : `<span style="font:600 15px var(--ui);letter-spacing:0;color:var(--mu)">Не хватает: ${K[r[0]][1].toLowerCase()}</span>`; };
    $$('[data-r]', d).forEach(x => x.onclick = () => { i = +x.dataset.r; draw(); }); g.oninput = draw; b.onclick = async () => { b.disabled = true; try { const r = R[i]; set(await RA.u('POST', '/api/vozm/change', { from: r[0], to: r[1], n: +g.value })); toast('Готово'); g.value = 1; } catch (e) { toast(e.message); } draw(); }; draw();
  }

  /* ---------- данные ---------- */
  RAMINE.init({ me: () => ME, set: m => set(m), card: by, closed: () => { if (/^#\w+-/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); } });
  function set(m) { ME = m; if (window.RAWAL) RAWAL.set(m); const U = m.used || {}; CARDS.forEach(c => { if (c.limit) c.left = Math.max(0, c.limit - (U[c.id] || 0)); }); bal(); tabs(); }
  // Панель вкладок прилипает к верху, поэтому список ставим сразу под неё, а не под край экрана.
  function toView() { scrollTo({ top: scrollY + $('#view').getBoundingClientRect().top - $('.tb').offsetHeight - 70 }); }
  async function load() {
    if (window.RAWAL && RA.tok()) { try { const m = await RAWAL.pull(true); HERO = { day: { run: RAWAL.run } }; if (m) set(m); } catch (e) {} } else { ME = null; bal(); tabs(); }
  }
  (async () => {
    const h = location.hash.slice(1); if (['my', 'earn'].includes(h)) VIEW = h; RAShell('karty'); top();
    const cat = RA.call('GET', '/api/vozm').then(j => { CARDS = V.CARDS.map(c => { const x = (j.cards || []).find(y => y.id === c.id); return x ? { ...c, ...x, pct: x.pct || c.pct, limit: x.left == null ? 0 : c.limit || 1 } : c; }); }).catch(() => {});
    await Promise.all([cat, load()]); if (ME) set(ME); else tabs(); if (V.byId[h]) sheet(h); else if (h === 'bally') RAShell.points(); else if (VIEW !== 'all') toView();
    addEventListener('hashchange', () => { const h = location.hash.slice(1); if (V.byId[h]) sheet(h); else if (h === 'bally') RAShell.points(); else if (['my', 'earn'].includes(h)) { go(h); toView(); } });
  })();
})();
