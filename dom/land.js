{
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)], L = LAND, calm = matchMedia('(prefers-reduced-motion:reduce)').matches, small = Math.min(innerWidth, 1200) * Math.min(devicePixelRatio, 2) < 900 || innerWidth < 761;
  const el = (t, txt, c) => { const n = document.createElement(t); if (txt != null) n.textContent = txt; if (c) n.className = c; return n; };
  const ev = (n, v) => { try { window.DOMP?.ev?.(n, v); } catch {} };

  // Ссылки и блоки, которые ждут готовности режимов
  // На claude.ai лендинги направлений не лежат рядом: ведём на сайт
  if ($('script[data-mode=claude]')) $$('a[href]').forEach(a => { const h = a.getAttribute('href'); if (/^[a-z]+\/$/.test(h)) a.href = 'https://ra-dar.club/dom/' + h; });
  $$('[data-to]').forEach(a => a.href = L.links[a.dataset.to]);
  $$('[data-need]').forEach(n => n.hidden = !L.ready[n.dataset.need]);
  document.addEventListener('click', e => { const a = e.target.closest('[data-ev]'); if (a) ev(a.dataset.ev, a.dataset.v || ''); });

  // Ленты готовых моделей
  // Живая 3D-карточка приложения (update-2027/card3d.md). На claude.ai её рядом нет, там остаётся картинка; она же стоит, если заставка не загрузилась
  const near = !$('script[data-mode=claude]'), poster = ref => `domokroy/card3d/p/${ref.replace(':', '-')}.webp`;
  const flat = b => { b.classList.add('old'); delete b.dataset.card3d; const i = b.firstChild; i.onerror = null; i.src = b.dataset.old; };
  const card = (to, ref, img, t, d) => { const a = el('a'), b = el('span', null, 'm'), i = el('img'); a.href = to; i.alt = ''; i.loading = 'lazy'; b.append(i); b.dataset.old = img; if (near) { b.dataset.card3d = ref; i.src = poster(ref); } else flat(b); a.append(b, el('b', t), el('span', d)); return a; };
  const add = (id, list, f) => $(id)?.append(...list.map(f)), src = L.links;
  const home = id => src.house + (src.house.startsWith('http') ? '' : '?dom=' + id);
  add('#garage', [['kvadro', 'Квадро 450', 'спортивный квадроцикл'], ['grand', 'Гранд', 'родстер на базе ВАЗ-2108'], ['strela', 'Стрела', 'трайк с мотором Hayabusa'], ['cafe', 'Кафе 500', 'мотоцикл на моторе CB500'], ['volnorez', 'Волнорез', 'гидроцикл на двоих'], ['chopper', 'Вольный', 'трайк-чоппер'], ['kub', 'Куб', 'мини-внедорожник с крышей'], ['akvaklin', 'Акваклин', 'суперкар для воды']], ([i, t, d]) => { const a = card(src.cars, 'cars:' + i, `img/c-${i}.webp`, t, d); a.dataset.ev = 'cta:cars'; a.dataset.v = i; return a; });
  add('#homes', [['villa','Вилла в Батуми, 670 м²','3 корпуса, 6 спален, круглый холл, спа, бассейн'],['aframe','A-frame','Треугольный дом 6×8'],['dome','Купол 3V','Ø7 м, арочный вход'],['izba','Изба из бревна','Оцилиндровка Ø240, 6×7'],['glmt','Глэмпинг на склоне','Три A-frame и купол'],['gothic','Готическая арка','Гнутый профиль из доски'],['hobbit','Дом хоббита','Арка под зелёной кровлей'],['barrel','Бочка','Глэмпинг или баня, 4,5 м'],['yurt','Юрта','Ø6 м, решётка и тент']], ([i, t, d]) => { const a = card(home(i), 'house:' + i, `img/t/${i}.webp`, t, d); a.dataset.ev = 'cta:house'; a.dataset.v = i; return a; });
  add('#things', [['krovat', 'Кровать', 'рама, ламели, изголовье'], ['lampa', 'Светильник', 'рамки со сдвигом'], ['polka', 'Стеллаж', 'на шипах и пазах'], ['vaza', 'Ваза', 'слои фанеры'], ['stol', 'Обеденный стол', 'щит на стойках'], ['domik', 'Домик', 'для кошки или собаки'], ['veshalka', 'Вешалка', 'с полкой для обуви']], ([i, t, d]) => { const a = card(src.items, 'items:' + i, `img/t/${i}.webp`, t, d); a.dataset.ev = 'cta:items'; a.dataset.v = i; return a; });

  const spin = $$('[data-card3d]'); spin.forEach(b => { const i = b.firstElementChild, f = () => flat(b); i.onerror = f; if (i.complete && i.currentSrc && !i.naturalWidth) f(); });
  if (spin.length) { // Код карточек приходит, когда человек долистал до первой ленты
    const go = new IntersectionObserver(es => { if (!es.some(e => e.isIntersecting)) return; go.disconnect(); import('./domokroy/ui/card3d/index.js').then(({ card3d }) => spin.forEach(b => { if (!b.dataset.card3d) return; const [kind, id] = b.dataset.card3d.split(':'); delete b.dataset.card3d; b.firstElementChild.onerror = null; b.parentNode.draggable = false; card3d(b, { kind, id, strip: true, label: b.parentNode.querySelector('b').textContent }); })).catch(() => {}); }, { rootMargin: '600px 0px' });
    $$('.roll').forEach(n => go.observe(n));
  }

  // Кадры модели: сначала средний, потом остальные; рисуется ближайший загруженный
  class Frames {
    constructor(name, n) { this.name = name; this.n = n; this.im = []; }
    load(first, done) { if (this.on) return; this.on = 1; const order = [...Array(this.n).keys()].sort((a, b) => Math.abs(a - first) - Math.abs(b - first)); let left = this.n; const one = i => new Promise(r => { const m = new Image(); m.onload = () => { this.im[i] = m; this.onload?.(); r(); }; m.onerror = () => r(); m.src = `img/${this.name}/${small ? 's' : ''}${String(i).padStart(2, '0')}.webp`; }).then(() => { if (!--left) { this.full = 1; done?.(); } }); one(order[0]).then(() => order.slice(1).forEach(one)); }
    at(k) { const i = Math.round(k * (this.n - 1)); for (let d = 0; d < this.n; d++) { if (this.im[i - d]) return this.im[i - d]; if (this.im[i + d]) return this.im[i + d]; } }
  }
  class Show { // холст, ползунок и перетаскивание вбок
    constructor(cv, range, k) { this.cv = cv; this.range = range; this.k = this.want = k; const ro = this.ro = new ResizeObserver(() => { const d = Math.min(2, devicePixelRatio); cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; this.draw(); }); ro.observe(cv);
      range.addEventListener('input', () => { this.stop(); this.set(range.value / 100); }); let s; cv.addEventListener('pointerdown', e => { s = [e.clientX, this.k]; this.stop(); }); cv.addEventListener('pointermove', e => { if (s && (e.buttons || e.pointerType === 'touch')) this.set(Math.max(0, Math.min(1, s[1] + (e.clientX - s[0]) / cv.clientWidth * 1.4))); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) cv.addEventListener(t, () => s = null); }
    use(f) { this.f = f; f.onload = () => this.f === f && this.draw(); this.draw(); }
    set(k) { this.k = k; this.range.value = Math.round(k * 100); this.draw(); this.onset?.(k); }
    draw() { const m = this.f?.at(this.k), { cv } = this, c = cv.getContext('2d'); if (!cv.width) return; c.clearRect(0, 0, cv.width, cv.height); if (!m) return; const q = Math[this.cover ? 'max' : 'min'](cv.width / m.width, cv.height / m.height), w = m.width * q, h = m.height * q; c.drawImage(m, (cv.width - w) / 2, (cv.height - h) / 2, w, h); }
    stop() { cancelAnimationFrame(this.raf); this.raf = 0; }
    go(path) { this.stop(); if (calm) return this.set(path.at(-1)[0]); let i = 0, a = this.k, t0 = performance.now(); const step = now => { const [b, ms] = path[i], t = Math.min(1, Math.max(0, (now - t0) / ms)), e = t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2; this.set(a + (b - a) * e); if (t >= 1) { a = b; t0 = now; if (++i >= path.length) { this.raf = 0; return; } } this.raf = requestAnimationFrame(step); }; this.raf = requestAnimationFrame(step); }
  }

  // Шапка и строка браузера берут цвет раздела, который сейчас под ними
  const secs = $$('main>section'), head = $('header'), tryBtn = $('[data-try]'); let hk = 0, hero = window.PAGE ? $('meta[name=theme-color]').content : '#ffc52e';
  // Safari 26 не читает theme-color: берёт цвет полосы у закреплённого сверху элемента и перечитывает его, только когда такой элемент появился заново.
  // Поэтому при смене цвета тонкая полоска (выше 10px, иначе Safari её не видит) и meta вставляются заново, а не перекрашиваются. Переходов у цвета шапки нет.
  let tip, was = ''; const root = document.documentElement;
  const tint = (c, again) => { root.style.backgroundColor = scrollY < innerHeight ? c : ''; if (c === was && !again) return; was = c; const m = el('meta'); m.name = 'theme-color'; m.content = c; $$('meta[name=theme-color]').forEach(n => n.remove()); document.head.append(m); tip?.remove(); tip = el('div', null, 'tip'); tip.setAttribute('aria-hidden', 'true'); tip.style.backgroundColor = c; document.body.prepend(tip); };
  const paint = (c0, again) => { if (typeof c0 === 'string') hero = c0; hk = 0; const y = head.offsetHeight, s = secs.filter(q => !q.hidden && q.getBoundingClientRect().top <= y).pop() || secs[0], bg = getComputedStyle(s).backgroundColor, c = s.matches('.hero') ? hero : /, 0\)$|^transparent/.test(bg) ? '' : bg; head.style.setProperty('--h', c || 'var(--bg)'); head.classList.toggle('pl', !c); tint(c || getComputedStyle(document.body).backgroundColor, again); };
  const fresh = () => document.hidden || paint(0, 1);
  addEventListener('scroll', () => { if (!hk) hk = requestAnimationFrame(() => paint()); }, { passive: true });
  addEventListener('pageshow', fresh); addEventListener('resize', () => paint()); document.addEventListener('visibilitychange', fresh); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', fresh);
  if (!window.PAGE) { // Главная
    const K = { car: ['Багги «Дюна», 314 деталей', 'Багги, который разбирается на детали', '#ffc52e', 'cars'], house: ['Барнхаус 60 м², 1182 детали', 'Дом, который разбирается на детали', '#8fd0f0', 'house'], item: ['Стул из фанеры, 8 деталей и крепёж', 'Стул, который разбирается на детали', '#ff8f6b', 'items'] };
    const F = { car: new Frames('car', 21), house: new Frames('house', 21), item: new Frames('item', 21), build: new Frames('build', 29) }, H = new Show($('#cv'), $('#ex'), 0);
    const wave = [[0, 500], [1, 1500], [1, 350], [0, 1300]];
    const pick = (k, user) => { $('.hero').dataset.k = k; paint(K[k][2]); $$('.pick button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)); $('#cap').textContent = K[k][0]; $('#cv').setAttribute('aria-label', K[k][1]); tryBtn.href = src[K[k][3]]; const f = F[k]; H.stop(); H.use(f); const run = () => H.f === f && H.go(wave); f.full ? run() : f.load(0, run); if (user) ev('hero:' + k); };
    $$('.pick button').forEach(b => b.onclick = () => pick(b.dataset.k, 1)); pick('car');

    // Ход стройки: этап каждого кадра взят из самой модели
    const ST = ['Чистый участок', 'Фундамент', 'Пол и основание', 'Стены и каркас', 'Перекрытие', 'Второй этаж', 'Стропила', 'Кровля', 'Обшивка и утепление', 'Окна и двери', 'Фасад', 'Внутри и терраса'], SF = [0, 1, 2, 3, 3, 3, 4, 4, 4, 6, 7, 7, 7, 9, 9, 9, 10, 10, 10, 10, 10, 10, 10, 11, 11, 11, 11, 11, 11];
    const Bv = new Show($('#bv'), $('#bx'), .58); Bv.onset = k => $('#bcap').textContent = k > .97 ? 'Дом готов' : ST[SF[Math.max(0, Math.round(k * 28) - 1)]]; Bv.use(F.build);
    let seen = 0, played = 0; const roll = () => { if (seen && F.build.full && !played) { played = 1; Bv.go([[0, 500], [1, 5200]]); } };
    const io = new IntersectionObserver(es => { for (const e of es) { if (e.isIntersecting && !F.build.on) F.build.load(16, roll); seen = e.intersectionRatio > .5; roll(); } }, { threshold: [0, .3, .6, .9] }); io.observe($('#bv'));
  } else { // Страница направления: одна модель, настройки в PAGE
    const Q = PAGE, f = new Frames(Q.name, Q.n), H = new Show($('#cv'), $('#ex'), Q.k); H.cover = Q.wide;
    if (Q.hours) H.onset = k => { const m = Math.round((Q.hours[0] + (Q.hours[1] - Q.hours[0]) * k) * 4) * 15; $('#cap').textContent = `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
    H.set(Q.k); H.use(f); f.load(Math.round(Q.k * (Q.n - 1)), () => H.go(Q.wave));
  }

  // Аккаунт, баллы и лента появляются, только когда сервер платформы отвечает
  const num = n => Number(n).toLocaleString('ru-RU'), word = n => { const a = n % 100, b = n % 10; return a > 10 && a < 15 || b > 4 || !b ? 'баллов' : b === 1 ? 'балл' : 'балла'; };
  const live = async () => {
    const D = window.DOMP; if (!D?.info) return; const I = await D.info().catch(() => null); if (!I?.on) return;
    $$('[data-on]').forEach(n => n.hidden = false); if ($('[data-start]')) $('[data-start]').textContent = `${num(I.start)} ${word(I.start)}`;
    const reg = () => { const u = D.user; $$('[data-reg]').forEach(a => { a.href = u ? src.app : src.register; a.textContent = u ? (a.classList.contains('sm') ? 'Открыть' : 'Открыть конструктор') : a.classList.contains('sm') ? 'Регистрация' : 'Создать аккаунт'; }); $$('.lnk').forEach(a => { a.href = u ? src.cabinet : src.login; a.textContent = u ? 'Кабинет' : 'Войти'; }); if (tryBtn) tryBtn.hidden = !!u; }; reg(); addEventListener('domp-auth', reg);
    if (window.PAGE) return; for (const k of ['earn', 'spend']) $('#' + k).append(...(I[k] || []).map(q => { const l = el('li', q.title); if (q.n) l.append(el('b', num(q.n))); return l; }));
    const W = await D.feed({ limit: 8 }).catch(() => []); if (!W?.length) return;
    $('#works').append(...W.map(w => { const a = card(/^(https?:|\/|[\w-]+\/)/.test(w.url) ? w.url : src.market, w.cover, w.title, 'Автор: ' + (w.author?.name || w.author?.login || '')); a.dataset.ev = 'cta:market'; a.dataset.v = w.id; return a; })); $('[data-feed]').hidden = false;
  };
  live();
}
