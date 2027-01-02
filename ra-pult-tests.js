/* РаДар · конструктор тестов в кабинете Ра: список, вопросы, ответы и грани, оформление, черновики, пробное прохождение.
   Всё, что человек меняет, сразу пишется в память телефона (ra-tests-draft), поэтому закрытое окно или звонок ничего не стирают.
   API: GET/PUT/DELETE /api/admin/packs (server/server.js). Вопрос: {t, host, fu, g, o: [[текст, {грань: сила}]]}. Сила 0…1 тормоз, минус — опора. */
(function () {
  const P = window.PULT; if (!P) return;
  const { api, sheet, RENDER, esc, toast, ST, LS, PAL, FK, field, micFor } = P, $$ = (s, r) => [...r.querySelectorAll(s)];
  const I = d => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const IC = { back: I('<path d="M14.500 5.500L8 12l6.500 6.500"/>'), fwd: I('<path d="M9.500 5.500L16 12l-6.500 6.500"/>'), more: I('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.400"/>'), grip: I('<path d="M5 9h14M5 15h14"/>'), x: I('<path d="M6 6l12 12M18 6L6 18"/>'), play: I('<path d="M8 5.500v13l10.500-6.500z"/>'), ok: I('<path d="M5 12.500l4.500 4.500L19 7"/>'), warn: I('<circle cx="12" cy="12" r="9"/><path d="M12 7v6M12 16.500v.1"/>'),
    edit: I('<path d="M4 20l1-4L16.500 4.500l3 3L8 19z"/>'), copy: I('<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>'), link: I('<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1"/><path d="M14 10a4 4 0 0 0-5.700 0l-3 3a4 4 0 0 0 5.700 5.700l1-1"/>'), eye: I('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>'), res: I('<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>'), del: I('<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'), undo: I('<path d="M8 5L4 9l4 4"/><path d="M4 9h10a5.500 5.500 0 0 1 0 11H9"/>'), swap: I('<path d="M7 4v15M3.500 15.500L7 19l3.500-3.500M17 20V5M13.500 8.500L17 5l3.500 3.500"/>') };
  const FNM = ['Страх провала', 'Страх осуждения', 'Страх проявиться', 'Самосаботаж', 'Сброс ответственности', 'Гиперответственность', 'Контроль', 'Право хотеть', 'Деньги', 'Границы', 'Якорь прошлого', 'Ясность пути'];
  const FD = ['Боится ошибиться, поэтому не начинает', 'Слишком важно, что скажут другие', 'Прячет себя и свои успехи', 'Откладывает и мешает сам себе', 'Ищет причину в других', 'Берёт на себя чужое', 'Никому не доверяет, всё проверяет', 'Не верит, что достоин желаемого', 'Напряжение вокруг денег', 'Трудно отказать и сказать «нет»', 'Держит старая история', 'Не понимает, куда идти'];
  const ARTN = { rentgen: 'Рентген', love: 'Сердце', bound: 'Граница', fear: 'Затмение', success: 'Рост', money: 'Поток', path: 'Компас', roots: 'Дерево', lead: 'Центр', self: 'Кристалл', energy: 'Энергия', emo: 'Капля', time: 'Часы' };
  const pl = (n, a, b, c) => { const x = Math.abs(n) % 100, y = x % 10; return `${n} ${x > 10 && x < 20 ? c : y === 1 ? a : y > 1 && y < 5 ? b : c}`; }, qs = n => pl(n, 'вопрос', 'вопроса', 'вопросов');
  const cp = x => JSON.parse(JSON.stringify(x)), BUILT = () => window.RA_PACKS || [], isB = id => BUILT().some(p => p.id === id), here = () => ST.tab === 'packs';
  const qo = x => { const q = typeof x === 'string' ? RA_PARSE(x) : cp(x); return { ...q, t: q.t || '', host: q.host || '', o: (q.o || []).map(o => [o[0], { ...(o[1] || {}) }]) }; };

  /* ---------- данные ---------- */
  let L = null, ROWS = [], FIL = 'all', ED = null;
  async function load() {
    let own; try { own = await api('GET', '/api/admin/packs'); } catch (e) { if (e.status !== 404) throw e; own = (ST.pub && ST.pub.packs) || []; }
    ROWS = own; const M = new Map(BUILT().map(p => [p.id, { au: true, ...p }])); own.forEach(p => M.set(p.id, { ...(M.get(p.id) || {}), ...p, custom: true })); L = [...M.values()]; return L;
  }
  const again = async () => { const p = await RA.pub(); if (p) ST.pub = p; await load(); };
  /* тест в том виде, в каком его правит редактор */
  const toT = p => ({ id: p.id, n: p.n || '', em: p.em || '', c: p.c || '#FFB21A', d: p.d || '', long: p.long || '', st: p.st || '', art: p.art || '', au: p.au !== false, hidden: !!p.hidden, q: (p.id === 'rentgen' && !(p.q || []).length ? RA_RENTGEN_Q : p.q || []).map(qo), r: (p.r || []).map(qo) });
  const clean = T => { const f = A => A.map(q => ({ ...q, t: q.t.trim(), host: q.host.trim(), o: q.o.map(o => [o[0].trim(), o[1]]).filter(o => o[0]) })).filter(q => q.t); return { ...T, n: T.n.trim(), d: T.d.trim(), long: T.long.trim(), em: T.em.trim(), q: f(T.q), r: f(T.r) }; };
  const key = T => JSON.stringify(clean(T));
  const DK = 'ra-tests-draft', drafts = () => { const d = LS.get(DK, {}); return d && typeof d === 'object' ? d : {}; }, setD = (id, v) => { const d = drafts(); if (v) d[id] = v; else delete d[id]; LS.set(DK, d); };
  const cnt = id => (ST.pub && ST.pub.packCounts && ST.pub.packCounts[id]) || 0, url = id => new URL('test?p=' + id, location.href).href;

  /* закрытие окна любым способом (кнопка, жест «назад») вызывает его _off */
  new MutationObserver(M => M.forEach(m => m.removedNodes.forEach(n => n._off && n._off()))).observe(document.body, { childList: true });
  const vv = window.visualViewport; if (vv) { const f = () => { const r = document.documentElement.style; r.setProperty('--vvh', vv.height + 'px'); r.setProperty('--vvt', vv.offsetTop + 'px'); }; vv.addEventListener('resize', f); vv.addEventListener('scroll', f); f(); }
  const ask = (title, text, btns) => sheet(`<h2>${esc(title)}</h2><p class="note" style="margin:8px 0 16px;font-size:15px">${esc(text)}</p><div style="display:grid;gap:8px">${btns.map((b, i) => `<button class="btn${b[2] ? ' ' + b[2] : ''}" data-b="${i}">${esc(b[0])}</button>`).join('')}<button class="btn" data-close>Отмена</button></div>`, (d, close) => $$('[data-b]', d).forEach(b => b.onclick = () => { close(); btns[+b.dataset.b][1](); }));
  const mics = r => $$('.inp', r).forEach(w => micFor(w.querySelector('input,textarea'), w.querySelector('.mic')));
  const grow = t => { t.style.height = '0'; t.style.height = Math.max(48, t.scrollHeight + 2) + 'px'; };

  /* ---------- список тестов ---------- */
  RENDER.packs = async () => {
    const e = document.querySelector('[data-p=packs]'); if (!L) e.innerHTML = '<div class="empty">Загружаю…</div>'; else drawList();
    try { await load(); } catch (x) { if (!L) { e.innerHTML = '<div class="empty">Нет связи с сервером.<br><button class="btn sm" style="margin-top:14px">Попробовать ещё раз</button></div>'; e.querySelector('button').onclick = RENDER.packs; } return; } if (here()) drawList();
  };
  function drawList() {
    const e = document.querySelector('[data-p=packs]'), D = drafts(), loc = Object.values(D).filter(x => !L.some(p => p.id === x.T.id)).map(x => ({ ...x.T, local: true })), all = [...loc, ...L.filter(p => p.custom && !isB(p.id)).reverse(), ...L.filter(p => isB(p.id))], off = p => p.local || p.hidden, V = all.filter(p => FIL === 'all' || (FIL === 'off') === !!off(p)), n = f => all.filter(f).length;
    e.innerHTML = `<button class="btn pri" id="pNew" style="width:100%;min-height:54px;margin-bottom:12px">Создать тест</button><div class="chips" style="margin-bottom:12px">${[['all', 'Все', all.length], ['on', 'На сайте', n(p => !off(p))], ['off', 'Черновики', n(off)]].map(x => `<button class="chip${FIL === x[0] ? ' on' : ''}" data-fl="${x[0]}">${x[1]} · ${x[2]}</button>`).join('')}</div>
     <div class="box tl">${V.map(p => { const q = p.id === 'rentgen' && !(p.q || []).length ? 10 : (p.q || []).length, r = (p.r || []).length; return `<div class="pw"><button class="op" data-ed="${esc(p.id)}"><span class="tem" style="--pc:${esc(p.c || P.AC)}">${esc(p.em || '✦')}</span><span class="m"><b>${esc(p.n || 'Без названия')}</b><small>${qs(q)}${r ? `, ${r} в запасе` : ''}${cnt(p.id) ? `, прошли ${cnt(p.id)}` : ''}</small>${off(p) ? '<em>Черновик</em> ' : ''}${D[p.id] ? '<em class="w">Есть несохранённые правки</em>' : ''}</span></button><button class="mr" data-mr="${esc(p.id)}" aria-label="Действия с тестом «${esc(p.n)}»">${IC.more}</button></div>`; }).join('') || `<div class="empty">${FIL === 'off' ? 'Черновиков нет' : 'Здесь пока пусто'}</div>`}</div>`;
    e.querySelector('#pNew').onclick = newTest; $$('[data-fl]', e).forEach(b => b.onclick = () => { FIL = b.dataset.fl; drawList(); }); $$('[data-ed]', e).forEach(b => b.onclick = () => open(b.dataset.ed)); $$('[data-mr]', e).forEach(b => b.onclick = () => more(all.find(p => p.id === b.dataset.mr)));
  }
  const fresh = () => ({ id: 'p' + Date.now().toString(36), n: '', em: '✨', c: PAL[Math.floor(Math.random() * PAL.length)], d: '', long: '', st: '', art: '', au: true, hidden: true, q: [], r: [] });
  const newTest = P.newTest = () => edit(fresh(), { isNew: true, tab: 'about' });
  function dup(p) { const T = clean((drafts()[p.id] || {}).T || toT(p)); edit({ ...cp(T), id: fresh().id, n: (T.n + ' (копия)').slice(0, 60), st: '', hidden: true }, { isNew: true, tab: 'about', touched: true }); }
  function more(p) {
    const b = isB(p.id), A = [['edit', 'Изменить', () => open(p.id)], !p.local && !p.hidden && ['link', 'Ссылка и QR', () => P.shareLink(url(p.id), 'Страница теста')], !p.local && cnt(p.id) && ['res', 'Кто прошёл', () => P.testResults(p.id)], ['copy', 'Сделать копию', () => dup(p)], !p.local && p.id !== 'rentgen' && ['eye', p.hidden ? 'Опубликовать' : 'Убрать с сайта', () => toggle(p)], (p.local || (p.custom && !b)) && ['del', 'Удалить', () => remove(p)], p.custom && b && ['undo', 'Вернуть исходный', () => remove(p)]].filter(Boolean);
    sheet(`<h2 style="margin-bottom:12px">${esc(p.n || 'Без названия')}</h2><div class="box">${A.map((a, i) => `<button class="pw" data-i="${i}">${IC[a[0]]}<span class="m"><b>${a[1]}</b></span></button>`).join('')}</div>`, (d, close) => $$('[data-i]', d).forEach(x => x.onclick = () => { close(); A[+x.dataset.i][2](); }));
  }
  function toggle(p) {
    if (p.hidden) return open(p.id, 'site');
    ask(`Убрать «${p.n}» с сайта?`, isB(p.id) ? 'Тест станет черновиком. Он входит в главы и карту личности: главы перестроятся без него. Вернуть можно в любой момент.' : 'Тест станет черновиком, люди его не увидят. Результаты останутся.', [['Убрать с сайта', async () => { try { await api('PUT', '/api/admin/packs/' + encodeURIComponent(p.id), { ...clean(toT(p)), hidden: true, base: p.custom ? p.updated : 0 }); await again(); drawList(); toast('Тест убран с сайта'); } catch (e) { toast(e.status ? e.message : 'Нет связи, попробуй ещё раз'); } }, 'pri']]);
  }
  function remove(p, then) {
    const b = isB(p.id), n = cnt(p.id);
    ask(b ? `Вернуть «${p.n}» к исходному виду?` : `Удалить «${p.n || 'Без названия'}»?`, b ? 'Твои изменения в этом тесте пропадут, вернутся первоначальные вопросы и оформление.' : `Вернуть тест будет нельзя.${n ? ` Его прошли: ${n}. Результаты людей останутся.` : ''}`, [[b ? 'Вернуть исходный' : 'Удалить навсегда', async () => {
      try { if (!p.local) { await api('DELETE', '/api/admin/packs/' + encodeURIComponent(p.id)); await again(); } setD(p.id); if (then) then(); if (here()) drawList(); toast(b ? 'Исходный тест вернулся' : 'Тест удалён'); } catch (e) { toast(e.status ? e.message : 'Нет связи, попробуй ещё раз'); } }, 'bad']]);
  }
  function open(id, tab) { const p = L.find(x => x.id === id), d = drafts()[id]; if (!p && !d) return; edit(p ? toT(p) : d.T, { isNew: !p, tab: tab || 'q', draft: d, p }); }

  /* ---------- проверка теста ---------- */
  const sumF = q => q.o.some(o => Object.keys(o[1]).length);
  function check(T) {
    const C = clean(T), R = [], i = T.q.findIndex(q => q.t.trim() && !q.o.filter(o => o[0].trim()).length), j = T.q.findIndex(q => q.o.filter(o => o[0].trim()).length === 1), k = T.q.findIndex(q => q.t.trim() && q.o.filter(o => o[0].trim()).length > 1 && !sumF(q));
    if (!C.n) R.push(['e', 'Нужно название', 'about']); if (C.q.length < 3) R.push(['e', `Нужно хотя бы 3 вопроса, сейчас ${C.q.length}`, 'q']);
    if (!C.d) R.push(['w', 'Нет короткого описания, карточка теста будет пустой', 'about']);
    if (i >= 0) R.push(['w', `У вопроса ${i + 1} нет вариантов ответа`, 'q', i]); if (j >= 0) R.push(['w', `У вопроса ${j + 1} только один вариант`, 'q', j]);
    if (k >= 0) R.push(['w', `В вопросе ${k + 1} не отмечены грани, на результат он не повлияет`, 'q', k]);
    if (C.q.length >= 3 && C.q.length !== 10) R.push(['i', C.q.length < 10 ? `Человек увидит ${qs(C.q.length)}` : `Человек увидит 10 вопросов из ${C.q.length}, каждый раз разные`]);
    return R;
  }
  /* путь рассчитан на 13 тестов после Рентгена, встроенных 12: первый добавленный занимает последнее место */
  const last = id => { const R = ROWS.map(p => ({ id: p.id, hidden: p.hidden && p.id !== id })); if (!R.some(p => p.id === id)) R.push({ id }); return RAKARTA.main(RAKARTA.order(R)).includes(id); };
  const cover = T => { const w = FK.map(() => 0); clean(T).q.forEach(q => FK.forEach((k, i) => w[i] += Math.max(0, ...q.o.map(o => o[1][k] || 0)))); return w; };
  /* прежний редактор записывал любую силу грани как 0,8 или −0,4: находим такие ответы по исходному тесту */
  function flat(T) {
    const b = BUILT().find(p => p.id === T.id); if (!b) return []; const M = {}, R = []; [...(b.q || []), ...(b.r || [])].map(qo).forEach(q => q.o.forEach(o => M[q.t + '|' + o[0]] = o[1]));
    [...T.q, ...T.r].forEach(q => q.o.forEach(o => { const w = M[q.t + '|' + o[0]], K = Object.keys(o[1]); if (w && K.length && K.length === Object.keys(w).length && K.every(k => w[k] && (o[1][k] === .8 || o[1][k] === -.4) && w[k] > 0 === o[1][k] > 0) && K.some(k => w[k] !== o[1][k])) R.push([o, w]); })); return R;
  }

  /* ---------- редактор ---------- */
  function edit(src, opt) {
    if (ED) return;
    const orig = opt.isNew ? '' : key(src), base = opt.p && opt.p.custom ? opt.p.updated : 0, dr = opt.draft; let T = cp(dr ? dr.T : src), tab = opt.tab, baseV = dr ? dr.base : base, notify = !!opt.isNew || !!T.hidden, busy = false, done = false;
    const stale = !!dr && !opt.isNew && dr.base !== base, dirty = () => opt.isNew ? key(T) !== key({ ...src, n: '' }) || !!opt.touched || !!dr : key(T) !== orig;
    const save = () => { if (!done) { setD(T.id, dirty() ? { at: Date.now(), base: baseV, T } : null); head(); } };
    let D, B; ED = true;
    const close = sheet(`<div class="hd"><button class="ic" data-x aria-label="Закрыть редактор">${IC.back}</button><h2></h2><button class="btn sm" data-try>${IC.play}Пройти</button></div><div class="bd2"></div><div class="ft"></div>`, d => { D = d; d.classList.add('ted'); B = d.querySelector('.bd2'); });
    D._off = () => { ED = null; if (here() && L) drawList(); };
    D.querySelector('[data-x]').onclick = close; D.querySelector('[data-try]').onclick = () => attempt(T);
    const head = () => { D.querySelector('.hd h2').innerHTML = `${esc(T.n.trim() || 'Новый тест')}<small>${dirty() ? 'Есть несохранённые правки' : opt.isNew ? 'Ещё не сохранён' : T.hidden ? 'Черновик' : 'На сайте'}</small>`; };
    const foot = () => { const f = D.querySelector('.ft'), off = T.hidden; f.innerHTML = off ? '<button class="btn" data-s="1">В черновик</button><button class="btn pri" data-s="0">Опубликовать</button>' : '<button class="btn pri" data-s="0">Сохранить на сайте</button>'; $$('[data-s]', f).forEach(b => b.onclick = () => put(b.dataset.s === '1')); };
    async function put(hidden, force) {
      if (busy) return; const C = clean(T), bad = check(T).filter(x => x[0] === 'e' && (!hidden || x[2] === 'about'));
      if (bad.length) { toast(bad[0][1]); return go(bad[0][2]); }
      busy = true; $$('.ft .btn', D).forEach(b => b.disabled = true); const was = opt.isNew || src.hidden, body = { ...C, hidden, notify: !hidden && notify, ...(force ? {} : { base: baseV }) };
      /* нетронутый Рентген хранит пустой список: тогда работают его собственные вопросы */
      if (T.id === 'rentgen' && JSON.stringify(C.q) === JSON.stringify(RA_RENTGEN_Q.map(qo))) body.q = [];
      try { await api('PUT', '/api/admin/packs/' + encodeURIComponent(T.id), body); } catch (e) {
        busy = false; foot(); if (e.status === 409) return ask('Тест уже изменили на другом устройстве', 'Можно оставить твою версию или взять ту, что сейчас на сервере.', [['Оставить мою версию', () => put(hidden, true), 'pri'], ['Взять версию с сервера', async () => { const id = T.id; done = true; setD(id); close(); try { await again(); } catch (x) {} setTimeout(() => open(id), 0); }]]);
        return toast(e.status ? 'Не сохранилось: ' + e.message : 'Нет связи. Правки остались в телефоне, нажми ещё раз позже');
      }
      done = true; setD(T.id); try { await again(); } catch (e) {} close(); toast(hidden ? 'Черновик сохранён' : was ? 'Тест на сайте' : 'Изменения на сайте'); if (!hidden && was) P.shareLink(url(T.id), 'Тест опубликован');
    }
    const go = t => { tab = t; draw(); B.scrollTop = 0; };
    function draw() {
      head(); foot(); const fl = flat(T);
      B.innerHTML = `${stale ? '<div class="tnt"><span>Здесь твои несохранённые правки. Пока ты их делал, тест изменили на другом устройстве.</span><button class="btn sm" data-drop>Сбросить мои</button></div>' : dr && !opt.isNew && dirty() ? '<div class="tnt"><span>Открыты твои несохранённые правки.</span><button class="btn sm" data-drop>Сбросить</button></div>' : ''}
       <div class="per">${[['q', 'Вопросы'], ['about', 'О тесте'], ['site', 'На сайте']].map(x => `<button class="${tab === x[0] ? 'on' : ''}" data-tb="${x[0]}">${x[1]}</button>`).join('')}</div>${fl.length && tab === 'q' ? `<div class="tnt"><span>Прежний редактор округлил силу граней в ${pl(fl.length, 'ответе', 'ответах', 'ответах')}. Можно вернуть точную.</span><button class="btn sm" data-fix>Вернуть</button></div>` : ''}<div id="tB"></div>`;
      $$('[data-tb]', B).forEach(b => b.onclick = () => go(b.dataset.tb)); const dp = B.querySelector('[data-drop]'), fx = B.querySelector('[data-fix]');
      if (dp) dp.onclick = () => ask('Сбросить несохранённые правки?', 'Тест откроется таким, какой он сейчас на сервере.', [['Сбросить', () => { const id = T.id; done = true; setD(id); close(); setTimeout(() => open(id, tab), 0); }, 'bad']]);
      if (fx) fx.onclick = () => { fl.forEach(([o, w]) => o[1] = { ...w }); save(); draw(); toast('Точная сила граней вернулась. Осталось сохранить'); };
      ({ q: drawQ, about: drawAbout, site: drawSite })[tab](B.querySelector('#tB'));
    }

    /* вопросы */
    const row = (q, i, k) => { const o = q.o.filter(x => x[0].trim()).length, w = !q.t.trim() ? 'Пустой вопрос' : !o ? 'Нет вариантов ответа' : !sumF(q) ? 'Не отмечены грани' : ''; return `<div class="qr2"><button class="g" aria-label="Перетащить вопрос ${i + 1}">${IC.grip}</button><button class="o" data-o="${k}:${i}"><b>${i + 1}</b>${esc(q.t || 'Без текста')}<small class="${w ? 'w' : ''}">${w || pl(o, 'вариант', 'варианта', 'вариантов')}</small></button></div>`; };
    function drawQ(b) {
      b.innerHTML = `<h3>Основные вопросы</h3><div class="ql" data-k="q">${T.q.map((q, i) => row(q, i, 'q')).join('')}</div>${T.q.length ? '' : '<p class="note">Добавь вопросы по одному или вставь сразу списком.</p>'}<div class="tad"><button class="btn" data-add="q">Добавить вопрос</button><button class="btn" data-bulk>Вставить списком</button></div>
       <h3 style="margin-top:30px">Запас</h3><p class="note">Иногда вопрос отсюда заменяет похожий основной, чтобы тест не повторялся.</p><div class="ql" data-k="r">${T.r.map((q, i) => row(q, i, 'r')).join('')}</div><div class="tad"><button class="btn" data-add="r">Добавить в запас</button></div>`;
      $$('[data-o]', b).forEach(x => x.onclick = () => { const [k, i] = x.dataset.o.split(':'); question(k, +i); }); $$('[data-add]', b).forEach(x => x.onclick = () => { const k = x.dataset.add; if (T[k].length >= 60) return toast('Больше 60 вопросов нельзя'); T[k].push({ t: '', host: '', o: [['', {}], ['', {}]] }); save(); question(k, T[k].length - 1, true); });
      b.querySelector('[data-bulk]').onclick = bulk; $$('.ql', b).forEach(x => drag(x, x.dataset.k));
    }
    /* перетаскивание пальцем: строки сдвигаются, порядок меняется после отпускания */
    function drag(box, k) {
      $$('.g', box).forEach((g, from) => g.onpointerdown = e => {
        if (e.button) return; e.preventDefault(); const R = $$('.qr2', box), el = R[from], H = R.map(r => r.offsetHeight), Y = R.map(r => r.offsetTop), y0 = e.clientY, s0 = B.scrollTop; let y = y0, to = from; box.classList.add('dr'); el.classList.add('mv'); box.style.overflow = 'visible';
        const upd = () => { const dy = y - y0 + B.scrollTop - s0, mid = Y[from] + dy + H[from] / 2; to = from; for (let i = 0; i < R.length; i++) { if (i < from && mid < Y[i] + H[i] / 2) { to = i; break; } if (i > from && mid > Y[i] + H[i] / 2) to = i; } el.style.transform = `translateY(${dy}px)`; R.forEach((r, i) => { if (i !== from) r.style.transform = i > from && i <= to ? `translateY(${-H[from]}px)` : i < from && i >= to ? `translateY(${H[from]}px)` : ''; }); };
        const t = setInterval(() => { const r = B.getBoundingClientRect(), v = y < r.top + 60 ? -9 : y > r.bottom - 60 ? 9 : 0; if (v) { B.scrollTop += v; upd(); } }, 16), mv = ev => { if (ev.pointerId !== e.pointerId) return; y = ev.clientY; upd(); };
        const end = ev => { if (ev.pointerId !== e.pointerId) return; clearInterval(t); ['pointermove', 'pointerup', 'pointercancel'].forEach((n, i) => removeEventListener(n, i ? end : mv)); if (ev.type === 'pointerup' && to !== from) { T[k].splice(to, 0, T[k].splice(from, 1)[0]); save(); } const s = B.scrollTop; draw(); B.scrollTop = s; };
        addEventListener('pointermove', mv); addEventListener('pointerup', end); addEventListener('pointercancel', end);
      });
    }
    function bulk() {
      sheet(`<h2>Вопросы списком</h2><p class="note" style="margin:8px 0 12px">Каждый вопрос с новой строки. Варианты ответа пиши под вопросом, начиная строку с дефиса.</p>${field('bk', '', 'Что ты откладываешь?&#10;- Разговор&#10;- Своё дело', true)}<button class="btn pri" style="width:100%;margin-top:12px" data-ok>Добавить</button>`, (d, cl) => { mics(d); const t = d.querySelector('.bk'); t.style.minHeight = '220px'; t.focus();
        d.querySelector('[data-ok]').onclick = () => { const N = parse(t.value), free = 60 - T.q.length; if (!N.length) return toast('Не нашёл ни одного вопроса'); T.q.push(...N.slice(0, free)); save(); cl(); draw(); toast(N.length > free ? `Добавлено ${free}, больше 60 вопросов нельзя` : 'Добавлено: ' + qs(N.length)); }; });
    }

    /* один вопрос */
    function question(k, i, focus) {
      let W, X; const cl = sheet('<div class="hd"></div><div class="bd2"></div>', d => { d.classList.add('ted'); W = d.querySelector('.hd'); X = d.querySelector('.bd2'); W.parentNode.parentNode._off = () => { if (D.isConnected) { const s = B.scrollTop; draw(); B.scrollTop = s; } }; });
      const show = foc => {
        const q = T[k][i]; W.innerHTML = `<button class="ic" data-x aria-label="К списку вопросов">${IC.back}</button><h2>${k === 'q' ? 'Вопрос' : 'Запасной вопрос'} ${i + 1} из ${T[k].length}</h2><button class="ic" data-p aria-label="Предыдущий вопрос"${i ? '' : ' disabled'}>${IC.back}</button><button class="ic" data-n aria-label="Следующий вопрос"${i < T[k].length - 1 ? '' : ' disabled'}>${IC.fwd}</button>`;
        W.querySelector('[data-x]').onclick = cl; W.querySelector('[data-p]').onclick = () => { i--; show(); }; W.querySelector('[data-n]').onclick = () => { i++; show(); };
        X.innerHTML = `<h3>Вопрос</h3>${field('qt', q.t, 'Что спросить у человека', true, true)}<h3>Варианты ответа</h3><p class="note">Под каждым вариантом отметь, что он говорит о человеке.</p><div id="oL"></div><button class="btn" id="oA" style="width:100%">Добавить вариант</button>
         <h3 style="margin-top:30px">Для ведущего в эфире</h3><label class="fl"><span>Подсказка: что проверяет вопрос</span>${field('qh', q.host, 'Необязательно', true)}</label><label class="fl"><span>Что уточнить у гостя</span>${field('qf', q.fu || '', 'Необязательно', false, true)}</label>
         <div class="box" style="margin-top:22px"><button class="pw" data-c>${IC.copy}<span class="m"><b>Сделать копию</b></span></button><button class="pw" data-m>${IC.swap}<span class="m"><b>${k === 'q' ? 'Перенести в запас' : 'Перенести в основные'}</b></span></button><button class="pw" data-d style="color:var(--bad)">${IC.del}<span class="m"><b>Удалить вопрос</b></span></button></div>`;
        X.scrollTop = 0; X.querySelector('.qt').maxLength = 300; X.querySelector('.qt').oninput = e => { q.t = e.target.value; save(); }; X.querySelector('.qh').oninput = e => { q.host = e.target.value; save(); }; X.querySelector('.qf').oninput = e => { q.fu = e.target.value; if (!q.fu.trim()) delete q.fu; save(); }; X.querySelector('.qh').maxLength = 500; X.querySelector('.qf').maxLength = 300;
        mics(X); X.querySelector('#oA').onclick = () => { q.o.push(['', {}]); save(); opts(q); const a = $$('#oL textarea', X).pop(); a.focus(); }; opts(q); if (foc) X.querySelector('.qt').focus();
        X.querySelector('[data-c]').onclick = () => { if (T[k].length >= 60) return toast('Больше 60 вопросов нельзя'); T[k].splice(i + 1, 0, cp(q)); i++; save(); show(); toast('Это копия вопроса'); };
        X.querySelector('[data-m]').onclick = () => { const z = k === 'q' ? 'r' : 'q'; if (T[z].length >= 60) return toast('Больше 60 вопросов нельзя'); T[k].splice(i, 1); T[z].push(q); save(); cl(); toast(z === 'r' ? 'Вопрос в запасе' : 'Вопрос среди основных'); };
        X.querySelector('[data-d]').onclick = () => { const rm = () => { T[k].splice(i, 1); save(); cl(); toast('Вопрос удалён'); }; q.t.trim() || q.o.some(o => o[0].trim()) ? ask('Удалить вопрос?', q.t || 'Вопрос без текста', [['Удалить', rm, 'bad']]) : rm(); };
      };
      const opts = q => {
        const b = X.querySelector('#oL'); X.querySelector('#oA').classList.toggle('hide', q.o.length >= 6);
        b.innerHTML = q.o.map((o, j) => `<div class="opc"><div class="ln">${field('oo', o[0], 'Вариант ' + (j + 1), true)}<button class="ic" data-rm="${j}" aria-label="Убрать вариант ${j + 1}">${IC.x}</button></div><div class="fcs">${FK.map((f, n) => o[1][f] ? `<button data-f="${j}">${lv(o[1][f])}${FNM[n]}</button>` : '').join('')}<button class="ad" data-f="${j}">${Object.keys(o[1]).length ? 'Изменить' : 'Отметить грани'}</button></div></div>`).join('');
        $$('.oo', b).forEach((t, j) => { t.maxLength = 200; grow(t); t.oninput = () => { q.o[j][0] = t.value.replace(/\n/g, ' '); grow(t); save(); }; }); mics(b);
        $$('[data-rm]', b).forEach(x => x.onclick = () => { const j = +x.dataset.rm, rm = () => { q.o.splice(j, 1); save(); opts(q); }; q.o[j][0].trim() ? ask('Убрать вариант?', q.o[j][0], [['Убрать', rm, 'bad']]) : rm(); }); $$('[data-f]', b).forEach(x => x.onclick = () => facets(q.o[+x.dataset.f], +x.dataset.f, () => { save(); opts(q); }));
      };
      show(focus);
    }
    draw();

    /* о тесте */
    function drawAbout(b) {
      b.innerHTML = `<label class="fl" style="margin-top:0"><span>Название</span>${field('an1', T.n, 'Например, «Смелость»', false)}</label><label class="fl"><span>Коротко, для карточки</span>${field('ad1', T.d, 'О чём тест, одной строкой', true)}</label><label class="fl"><span>Подробно, для страницы теста</span>${field('al1', T.long, 'Для кого он и что человек узнает о себе', true)}</label>
       <h3>Значок</h3><input class="f" id="aE" value="${esc(T.em)}" maxlength="8" aria-label="Эмодзи" style="width:76px;height:56px;text-align:center;font-size:26px"><p class="note" style="margin:6px 0 0">Один эмодзи с клавиатуры телефона.</p>
       <h3>Цвет</h3><div class="pal">${PAL.map(c => `<button style="--x:${c}" data-c="${c}" aria-label="Цвет ${c}"></button>`).join('')}<label aria-label="Свой цвет"><input type="color" id="aC" value="${esc(T.c)}"></label></div>
       <h3>Живая картинка</h3><div class="arts"></div>`;
      mics(b); const on = (s, k, n) => { const f = b.querySelector(s); f.maxLength = n; f.oninput = () => { T[k] = f.value; save(); }; }; on('.an1', 'n', 60); on('.ad1', 'd', 300); on('.al1', 'long', 1200); b.querySelector('#aE').oninput = e => { T.em = e.target.value; save(); };
      const own = window.RAT && RAT.ART[T.id] ? T.id : '', arts = () => { if (!window.RAT) return; b.querySelector('.arts').innerHTML = [...(own ? [] : ['']), ...Object.keys(RAT.ART)].map(a => `<button data-a="${a}" class="${(T.art || own) === a ? 'on' : ''}">${RAT.art({ id: '-', art: a, c: T.c })}${a ? ARTN[a] || a : 'Орбиты'}</button>`).join(''); $$('[data-a]', b).forEach(x => x.onclick = () => { T.art = x.dataset.a === own ? '' : x.dataset.a; save(); $$('[data-a]', b).forEach(y => y.classList.toggle('on', y === x)); }); };
      const col = c => { if (c) { T.c = c; save(); arts(); } $$('[data-c]', b).forEach(x => x.classList.toggle('on', x.dataset.c.toLowerCase() === T.c.toLowerCase())); b.querySelector('.pal label').classList.toggle('on', !PAL.some(x => x.toLowerCase() === T.c.toLowerCase())); };
      $$('[data-c]', b).forEach(x => x.onclick = () => col(x.dataset.c)); b.querySelector('#aC').oninput = e => col(e.target.value); col(); arts();
    }

    /* на сайте */
    function drawSite(b) {
      const R = check(T), W = cover(T), m = Math.max(...W), top = FNM.map((n, i) => [n, W[i]]).filter(x => x[1]).sort((x, y) => y[1] - x[1]).slice(0, 6), bi = isB(T.id);
      b.innerHTML = `<div class="box"><label class="tsw"><span>Показывать на сайте<small>${T.id === 'rentgen' ? 'Рентген всегда открыт: с него начинается путь' : T.hidden ? 'Сейчас это черновик, его видишь только ты' : 'Тест видят все'}</small></span><input type="checkbox" class="sw" id="sH"${T.hidden ? '' : ' checked'}${T.id === 'rentgen' ? ' disabled' : ''}></label><label class="tsw"><span>Сообщить всем пользователям<small>Новость в колокольчике на сайте, один раз при сохранении</small></span><input type="checkbox" class="sw" id="sN"${notify ? ' checked' : ''}></label><label class="tsw"><span>Подпись «Создал Александр Ра»</span><input type="checkbox" class="sw" id="sA"${T.au ? ' checked' : ''}></label></div>
       ${bi ? '<p class="note" style="margin:10px 2px 0">Это встроенный тест. Он входит в главы и карту личности.</p>' : `<p class="note" style="margin:10px 2px 0">${last(T.id) ? 'Этот тест завершает путь: он открывается последним и входит в карту личности.' : 'Тест встанет в дополнительную главу. Она открывается после первой.'}</p>`}
       <h3>Метка на карточке</h3><div class="chips wr">${[['', 'Без метки'], ...Object.entries(RA.PST).map(([k, v]) => [k, v[0]])].map(([k, n]) => `<button class="chip${T.st === k ? ' on' : ''}" data-st="${k}">${n}</button>`).join('')}</div>
       <h3>Проверка</h3><div class="chk">${R.map((x, i) => x[2] ? `<button class="${x[0]}" data-r="${i}">${IC.warn}<span>${esc(x[1])}</span></button>` : `<div class="${x[0]}">${IC.eye}<span>${esc(x[1])}</span></div>`).join('')}${R.some(x => x[0] !== 'i') ? '' : `<div class="k0">${IC.ok}<span>Всё заполнено</span></div>`}</div>
       ${top.length ? `<h3>Что измеряет тест</h3><div class="hb">${top.map(x => `<div><div class="l"><span>${x[0]}</span></div><div class="t"><i style="width:${x[1] / m * 100}%"></i></div></div>`).join('')}</div>` : ''}
       ${!opt.isNew && !src.hidden ? `<div class="box" style="margin-top:26px"><button class="pw" data-ln>${IC.link}<span class="m"><b>Ссылка и QR</b></span></button></div>` : ''}${opt.isNew || (opt.p && opt.p.custom) ? `<div class="box" style="margin-top:12px"><button class="pw" data-dl style="color:var(--bad)">${bi ? IC.undo : IC.del}<span class="m"><b>${bi ? 'Вернуть исходный тест' : 'Удалить тест'}</b></span></button></div>` : ''}`;
      b.querySelector('#sH').onchange = e => { T.hidden = !e.target.checked; save(); const s = B.scrollTop; draw(); B.scrollTop = s; }; b.querySelector('#sN').onchange = e => { notify = e.target.checked; }; b.querySelector('#sA').onchange = e => { T.au = e.target.checked; save(); };
      $$('[data-st]', b).forEach(x => x.onclick = () => { T.st = x.dataset.st; save(); $$('[data-st]', b).forEach(y => y.classList.toggle('on', y === x)); }); $$('[data-r]', b).forEach(x => x.onclick = () => { const r = R[+x.dataset.r]; go(r[2]); if (r[3] != null) question('q', r[3]); });
      const ln = b.querySelector('[data-ln]'), dl = b.querySelector('[data-dl]'); if (ln) ln.onclick = () => P.shareLink(url(T.id), 'Страница теста'); if (dl) dl.onclick = () => remove({ id: T.id, n: T.n, local: opt.isNew }, () => { done = true; setD(T.id); close(); });
    }
  }

  /* список текстом → вопросы. Строка с дефиса — вариант ответа к вопросу выше; надиктованное подряд делим по знаку вопроса */
  function parse(s) {
    const R = []; String(s).split('\n').map(x => x.trim()).filter(Boolean).forEach(l => { const o = l.match(/^[-–—•*]\s*(.+)$/); if (o) { const q = R[R.length - 1]; if (q && q.o.length < 6) q.o.push([o[1].trim().slice(0, 200), {}]); return; }
      l.replace(/\?\s+/g, '?\n').split('\n').map(x => x.trim().replace(/^\d+[.)]\s*/, '')).filter(x => x.length > 3).forEach(t => R.push({ t: (/[?.!…:]$/.test(t) ? t : t + '?').slice(0, 300), host: '', o: [] })); }); return R;
  }
  const LV = [['Нет', 0], ['Слабо', .3], ['Средне', .5], ['Сильно', .8], ['Опора', -.4]], lvl = w => !w ? 0 : w < 0 ? 4 : w <= .4 ? 1 : w < .7 ? 2 : 3;
  const lv = w => { const n = lvl(w); return n === 4 ? '<span class="lv op"></span>' : `<span class="lv">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`; };
  function facets(o, j, done) {
    sheet(`<h2>Что говорит этот ответ?</h2><p style="margin:8px 0 4px;font-weight:700">${esc(o[0] || 'Вариант ' + (j + 1))}</p><p class="note" style="margin:0 0 14px">Слабо, средне, сильно: насколько ответ выдаёт тормоз. Опора: здесь человек свободен.</p>${FK.map((k, n) => `<div class="fr"><b>${FNM[n]}</b><small>${FD[n]}</small><div class="sg" data-k="${k}">${LV.map((l, x) => `<button data-l="${x}" class="${lvl(o[1][k]) === x ? 'on' : ''}${x ? x === 4 ? ' p' : '' : ' z'}">${l[0]}</button>`).join('')}</div></div>`).join('')}<div style="position:sticky;bottom:calc(-20px - var(--sab));background:var(--bg);padding:12px 0 calc(20px + var(--sab));margin-bottom:calc(-20px - var(--sab))"><button class="btn pri" data-close style="width:100%">Готово</button></div>`, d => {
      d._off = done; $$('.sg button', d).forEach(b => b.onclick = () => { const k = b.parentNode.dataset.k, x = +b.dataset.l; if (lvl(o[1][k]) === x) return; if (x) o[1][k] = LV[x][1]; else delete o[1][k]; $$('button', b.parentNode).forEach(y => y.classList.toggle('on', y === b)); done(); }); });
  }

  /* ---------- пробное прохождение: ничего не отправляет ---------- */
  function attempt(T) {
    const Q = clean(T).q.slice(0, 10); if (!Q.length) return toast('Сначала добавь вопросы'); const A = []; let i = 0, B;
    const cl = sheet(`<div class="hd"><button class="ic" data-x aria-label="Закрыть">${IC.back}</button><h2>${esc(T.n || 'Новый тест')}<small>Проба, результат никуда не уходит</small></h2></div><div class="bd2"><div class="trw"></div></div>`, d => { d.classList.add('ted'); B = d.querySelector('.trw'); d.querySelector('[data-x]').onclick = () => cl(); });
    const show = () => {
      B.parentNode.scrollTop = 0; if (i >= Q.length) return end(); const q = Q[i];
      B.innerHTML = `<div class="n">${i + 1} из ${Q.length}</div><h2>${esc(q.t)}</h2>${q.o.map((o, j) => `<button class="a" data-a="${j}"><b>${j + 1}</b>${esc(o[0])}</button>`).join('')}${q.o.length ? '' : '<p class="note">Здесь человек отвечает своими словами.</p><button class="btn pri" data-a="-1">Дальше</button>'}${i ? '<button class="btn" data-bk style="margin-top:8px">Назад</button>' : ''}`;
      $$('[data-a]', B).forEach(b => b.onclick = () => { A[i++] = +b.dataset.a; show(); }); const k = B.querySelector('[data-bk]'); if (k) k.onclick = () => { i--; show(); };
    };
    const end = () => {
      const W = FK.map(() => 0); Q.forEach((q, n) => { const o = q.o[A[n]]; if (o) FK.forEach((k, x) => W[x] += o[1][k] || 0); }); const S = FNM.map((n, x) => [n, W[x], FD[x]]), up = S.filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4), dn = S.filter(x => x[1] < 0).sort((a, b) => a[1] - b[1]).slice(0, 3), m = up.length ? up[0][1] : 1;
      B.innerHTML = `<h2>Что показали ответы</h2>${up.length ? `<div class="hb">${up.map(x => `<div><div class="l"><span>${x[0]}</span></div><div class="t"><i style="width:${x[1] / m * 100}%"></i></div></div>`).join('')}</div>` : '<p class="note">Тормозов в этих ответах нет.</p>'}${dn.length ? `<p style="margin:18px 0 0"><b>Опоры:</b> ${dn.map(x => x[0].toLowerCase()).join(', ')}</p>` : ''}<p class="note" style="margin:18px 0">Это упрощённая проверка граней. На сайте человек получит полный разбор.</p><div class="tad"><button class="btn" data-r>Ещё раз</button><button class="btn pri" data-c>К редактору</button></div>`;
      B.querySelector('[data-r]').onclick = () => { i = 0; A.length = 0; show(); }; B.querySelector('[data-c]').onclick = cl;
    };
    show();
  }
  P.tests = { parse, lvl };
})();
