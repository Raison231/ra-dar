/* РаДар · кабинет Ра: раздел «Карты личности». Кто на какой главе, полная карта каждого человека и общая аналитика. API: server/ra-karta.js */
(function () {
  const P = window.PULT; if (!P || !window.RAKUI) return;
  const { api, RENDER, esc, toast, ST, ago, contactLink, contactIcon, colorOf, pct } = P, $ = s => document.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const F = RAKLT.F, fn = k => (RAKL.cap ? RAKL.cap(F[k].n) : F[k].n), pl = RAKL.plural, packs = () => RA.packs(ST.pub), tn = id => (packs().find(p => p.id === id) || {}).n || id;
  let D = null, TAB = 'people', FL = 'all', Q = '', ONE = null;
  P.TITLES.lich = 'Карты личности';
  const load = async () => { D = await api('GET', '/api/admin/karta'); };
  const bars = L => `<div class="bars" style="overflow-wrap:anywhere;hyphens:auto">${L.map(([n, x, t]) => `<div class="r"><span>${esc(n)}</span><div class="t"><i style="width:${Math.round(x * 100)}%"></i></div><b>${t}</b></div>`).join('')}</div>`;
  const av = p => `<span class="av" style="background:${colorOf(p.login)};width:46px;height:46px;flex:none">${p.avatar ? `<img src="${esc(p.avatar)}" alt="" style="width:100%;height:100%;border-radius:50%;object-fit:cover">` : esc((p.name || '?')[0].toUpperCase())}</span>`;
  const stage = p => p.done_at ? 'Карта собрана' : p.n < 2 ? 'Пройден первый тест' : `Глава ${p.chapter}`;

  RENDER.lich = async () => {
    const el = $('[data-p=lich]'); if (ONE) return person(ONE); if (!D) el.innerHTML = '<div class="empty">Загружаю…</div>';
    try { await load(); } catch (e) { el.innerHTML = `<div class="empty">Раздел появится после обновления сервера.<br><small>${esc(e.message)}</small></div>`; return; } draw();
  };
  function draw() {
    const el = $('[data-p=lich]');
    el.innerHTML = `<div class="seg3" style="grid-template-columns:repeat(2,1fr)">${[['people', `Люди · ${D.people.length}`], ['stat', 'Аналитика']].map(x => `<button class="${TAB === x[0] ? 'on' : ''}" data-lt="${x[0]}">${x[1]}</button>`).join('')}</div>${TAB === 'people' ? `<input class="f" id="lQ" placeholder="Имя, логин, архетип" value="${esc(Q)}" style="margin-bottom:10px"><div class="chips" style="flex-wrap:wrap;margin-bottom:12px">${[['all', 'Все'], ['done', 'Карта собрана'], ['near', 'Осталось 1–3 теста'], ['one', 'Только первый тест'], ['ds', 'С датой рождения']].map(x => `<button class="chip${FL === x[0] ? ' on' : ''}" data-lf="${x[0]}">${x[1]}</button>`).join('')}</div><div id="lL"></div>` : stat()}`;
    $$('[data-lt]', el).forEach(b => b.onclick = () => { TAB = b.dataset.lt; draw(); }); $$('[data-lf]', el).forEach(b => b.onclick = () => { FL = b.dataset.lf; draw(); });
    const q = $('#lQ'); if (q) { q.oninput = () => { Q = q.value; list(); }; list(); }
  }
  function list() {
    const q = Q.trim().toLowerCase(), L = D.people.filter(p => (FL === 'done' ? p.done_at : FL === 'near' ? !p.done_at && p.of - p.n <= 3 : FL === 'one' ? p.n === 1 : FL === 'ds' ? p.ds : true) && (!q || `${p.name} ${p.login} ${p.arch}`.toLowerCase().includes(q)));
    $('#lL').innerHTML = L.slice(0, 200).map(p => `<button class="card" data-lu="${p.uid}" style="display:flex;gap:14px;align-items:center;width:100%;text-align:left;color:inherit;font:inherit;cursor:pointer;margin-bottom:8px">${av(p)}<span style="flex:1;min-width:0"><b style="display:block;font-size:16px">${esc(p.name)}</b><span class="note" style="display:block;margin:2px 0 7px">${stage(p)} · ${esc(p.arch || 'без архетипа')} · ${ago(p.at)}</span><span style="display:flex;gap:3px">${Array.from({ length: p.of }, (_, i) => `<i style="flex:1;height:6px;border-radius:4px;background:${i < p.n ? '#FFB21A' : 'var(--ln)'}"></i>`).join('')}</span></span><b class="num" style="flex:none">${p.n}/${p.of}</b></button>`).join('') || `<div class="empty">${D.people.length ? 'По этому фильтру никого нет' : 'Карты появятся, когда люди с аккаунтом пройдут первый тест'}</div>`;
    $$('[data-lu]').forEach(b => b.onclick = () => { person(+b.dataset.lu); scrollTo(0, 0); });
  }
  function stat() {
    const n = D.people.length; if (!n) return '<div class="empty">Аналитика появится после первых карт</div>'; const mx = Math.max(.01, ...D.facets.map(x => x[1])), ta = Math.max(1, ...D.arch.map(x => x[1])), fall = D.step.map((x, i) => i ? D.step[i - 1] - x : 0), worst = fall.indexOf(Math.max(...fall));
    return `<div class="card"><b style="font-size:19px">${n} ${pl(n, 'человек строит', 'человека строят', 'человек строят')} карту</b><p class="note" style="margin:6px 0 0">Собрали целиком: ${D.done}. Дату рождения указали: ${D.dated}.${fall[worst] > 0 ? ` Чаще всего останавливаются после ${worst}-го теста: здесь остановились ${fall[worst]}.` : ''}</p></div>
      <div class="card"><h3>Сколько тестов проходят</h3>${bars(D.step.map((x, i) => [`${i + 1} ${pl(i + 1, 'тест', 'теста', 'тестов')}`, x / n, x]))}</div>
      <div class="card"><h3>До какой главы дошли</h3>${bars(D.chap.map((x, i) => [i === D.chap.length - 1 ? 'Финальный тест' : 'Глава ' + (i + 1), x / n, x]))}</div>
      <div class="card"><h3>Что держит людей сильнее</h3><p class="note">Средняя сила каждой грани по всем картам.</p>${bars(D.facets.slice().sort((a, b) => b[1] - a[1]).map(([k, x]) => [fn(k), x / mx, pct(x) + '%']))}</div>
      <div class="card"><h3>Свобода по тестам</h3><p class="note">Чем ниже, тем больше напряжения в этой теме.</p>${bars(D.tests.filter(t => t.n).sort((a, b) => a.t - b.t).map(t => [`${tn(t.id)} (${t.n})`, t.t, pct(t.t) + '%']))}</div>
      <div class="card"><h3>Архетипы</h3>${bars(D.arch.slice(0, 16).map(([a, x]) => [a, x / ta, x]))}</div>`;
  }
  async function person(uid) {
    ONE = uid; const el = $('[data-p=lich]'); el.innerHTML = '<div class="empty">Собираю карту…</div>'; let J; const back = () => { ONE = null; RENDER.lich(); scrollTo(0, 0); };
    try { J = await api('GET', '/api/admin/karta/' + uid); } catch (e) { ONE = null; toast(e.message); return RENDER.lich(); } if (ONE !== uid) return;
    const PK = packs(), ids = RAKARTA.order(PK.filter(p => !RAKARTA.BASE.includes(p.id)).map(p => ({ id: p.id }))).filter(id => PK.some(p => p.id === id)), pass = [...new Set(J.res.map(r => r.pack))], u = J.user, l = contactLink(u.contact);
    const B = RAKL.build({ name: u.name, ds: J.ds, code: window.RACODE && RACODE.code, facetOf: window.RACODE && RACODE.FACET_OF, res: J.res, packs: PK, ids, passed: pass }), M = B.mods.filter(m => m.open), secs = Object.keys(B.SEC || RAKL.SEC);
    el.innerHTML = `<button class="btn sm" data-lb>← Все карты</button><div class="card klad" style="margin-top:12px"><h2 style="font-size:26px">${esc(u.name)}</h2><p class="note" style="margin:4px 0 0">@${esc(u.login)}${u.city ? ' · ' + esc(u.city) : ''}${J.ds ? ` · дата рождения ${esc(J.ds)}` : ' · без даты рождения'}${B.code ? ` · код ${esc(B.code.str)}` : ''}</p><p style="margin:8px 0 0">${J.done_at ? `Карта собрана ${new Date(J.done_at).toLocaleDateString('ru-RU')}` : `Пройдено тестов: ${pass.length}`}. Открыто ${B.open} из ${B.total} модулей.</p>${l ? `<a class="btn pri" href="${esc(l)}" target="_blank" rel="noopener" style="margin-top:12px">${contactIcon(u.contact)} Написать</a>` : ''}
      <div style="max-width:440px;margin:14px auto 0">${RAKV.sky(B, PK)}</div></div>
      <div class="card"><h3>Коротко о человеке</h3><p style="white-space:pre-wrap;margin:8px 0 0;font-size:15px;line-height:1.55">${esc(RAKL.brief(B, J.ds))}</p><button class="btn sm" data-lc style="margin-top:12px">Скопировать</button></div>
      <div class="klad"><p class="note" style="margin:20px 0 6px">Модули показаны теми же словами, что видит человек.</p>${secs.map(s => { const L = M.filter(m => m.sec === s); return L.length ? `<h3 style="font-size:22px;margin:22px 0 8px">${esc(RAKL.SEC[s][0])}</h3>${L.map(m => `<details class="card kld0" data-lm="${m.id}"><summary><span class="note">${esc(m.name)}</span><b>${esc(m.t)}</b></summary><div class="kldb"></div></details>`).join('')}` : ''; }).join('')}</div>
      <h3 style="font-size:22px;margin:28px 0 8px">Все ответы</h3>${J.res.slice().reverse().map(r => `<details class="card kld0"><summary><span class="note">${new Date(r.at).toLocaleDateString('ru-RU')} · ${esc(r.arch || '')} · свобода ${pct(r.free)}%</span><b>${esc(r.packTitle || tn(r.pack))}</b></summary><ol class="klan">${(r.answers || []).map(a => `<li><span class="note">${esc(a.q)}</span><b>${esc(a.pick || 'свой ответ')}</b>${a.text ? `<p>«${esc(a.text)}»</p>` : ''}</li>`).join('')}</ol></details>`).join('')}`;
    $('[data-lb]').onclick = back; $('[data-lc]').onclick = async () => { try { await navigator.clipboard.writeText(`${u.name}, @${u.login}\n${RAKL.brief(B, J.ds)}`); toast('Скопировано'); } catch (e) { toast('Браузер не дал скопировать'); } };
    $$('[data-lm]', el).forEach(d => d.ontoggle = () => { const b = d.querySelector('.kldb'); if (d.open && !b.innerHTML) b.innerHTML = RAKUI.body(M.find(m => m.id === d.dataset.lm), { admin: 1 }); });
  }
  P.onKarta = d => { toast(`Карта личности собрана: ${d.name}`); if (ST.tab === 'lich' && !ONE) RENDER.lich(); };
  const hash = () => { const m = location.hash.match(/^#lich(?:-(\d+))?$/); if (!m) return false; ONE = +m[1] || null; history.replaceState(null, '', location.pathname + location.search); return true; };
  if (hash()) ST.tab = 'lich'; addEventListener('hashchange', () => { if (hash()) P.go('lich'); });
  $$('.tabs [data-t=lich]').forEach(b => b.addEventListener('click', () => { if (ONE) { ONE = null; RENDER.lich(); } }));
})();
