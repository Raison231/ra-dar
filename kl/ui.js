/* РаДар · карта личности: экран /lichnost, просмотр модулей и блок «карта выросла» после теста.
   Адреса: /lichnost · /lichnost#r-love-bound сразу открыть модуль · /lichnost#play смотреть с первого непрочитанного */
(function () {
  'use strict';
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])), $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const L = window.RAKL, V = window.RAKV, D = window.RAKD, plural = L.plural, SEC = L.SEC, ORD = Object.keys(SEC), mod = n => plural(n, 'модуль', 'модуля', 'модулей');
  const I = { go: '<svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>', back: '<svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg>', x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>', lock: '<svg viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="9" rx="3"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>', ok: '<svg viewBox="0 0 24 24"><path d="M5 12.500l4.500 4.500L19 7.500"/></svg>', play: '<svg viewBox="0 0 24 24"><path d="M8 5l11 7-11 7z" fill="currentColor"/></svg>', pause: '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>', spark: '<svg viewBox="0 0 24 24"><path d="M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z"/></svg>' };

  /* один модуль целиком: одинаков в просмотре, после теста и в кабинете Александра */
  function body(m, o = {}) {
    return `<div class="klm"><div class="klm-v">${V.draw(m.viz)}</div><div class="klm-t"><div class="kk">${esc(m.k)}${o.n === false ? '' : ` <span>${m.n}</span>`}</div><h2>${esc(m.t)}</h2><p class="ld">${esc(m.lead)}</p>
      ${m.pts.length ? `<dl>${m.pts.map((p, i) => `<div style="--d:${.25 + i * .12}s"><dt>${esc(p[0])}</dt><dd>${esc(L.cap(p[1]))}</dd></div>`).join('')}</dl>` : ''}
      ${m.needDs && !o.admin ? dsForm() : ''}
      ${m.q ? `<figure><figcaption>Твой ответ · ${esc(m.q.src)}</figcaption><p>${esc(m.q.q)}</p><blockquote>${esc(m.q.a)}</blockquote>${m.q.text && m.q.text.length > 3 ? `<p class="own">«${esc(m.q.text.slice(0, 180))}${m.q.text.length > 180 ? '…' : ''}»</p>` : ''}</figure>` : ''}
      ${m.code ? `<div class="prz"><b>Через дату рождения</b><p>${esc(m.code)}</p></div>` : ''}
      ${m.act.length ? `<div class="stp"><b>${m.act.length > 1 ? 'Шаги' : 'Шаг'}</b><ol>${m.act.map(a => `<li>${esc(a)}</li>`).join('')}</ol></div>` : ''}</div></div>`;
  }
  const dsForm = () => `<form class="klds" data-ds><label for="klDs">Дата рождения</label><div><input id="klDs" class="f" inputmode="numeric" placeholder="ДД.ММ.ГГГГ" maxlength="10" autocomplete="bday"><button class="btn pri">Добавить</button></div><p role="alert"></p></form>`;
  function bindDs(root, after) { $$('[data-ds]', root).forEach(f => { const i = $('input', f); i.oninput = () => { const v = i.value.replace(/\D/g, '').slice(0, 8); i.value = v.length > 4 ? v.slice(0, 2) + '.' + v.slice(2, 4) + '.' + v.slice(4) : v.length > 2 ? v.slice(0, 2) + '.' + v.slice(2) : v; }; f.onsubmit = e => { e.preventDefault(); if (!D.setDs(i.value)) { $('p', f).textContent = 'Такой даты нет. Напиши так: 14.09.1988'; i.focus(); return; } after(); }; }); }

  /* ---------- просмотр: один модуль на экран ---------- */
  let P = null;
  function play(B, start, list, o = {}) {
    if (P) P.close(true);
    const mods = (list || B.mods).filter(m => m.open), S = []; let sec = ''; if (!mods.length) return;
    mods.forEach(m => { if (!list && m.sec !== sec) { sec = m.sec; S.push({ card: 1, sec }); } S.push({ m }); });
    const el = document.createElement('div'); el.className = 'klp'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Карта личности');
    el.innerHTML = `<button class="klx" aria-label="Закрыть">${I.x}</button><div class="kls">${S.map((s, i) => `<section class="klc${s.card ? ' cd' : ''}" data-i="${i}"><div class="in">${s.card ? `<div class="klt">${(() => { const n = B.mods.filter(m => m.sec === s.sec), k = n.filter(m => m.open).length; return `<span class="kk">${ORD.indexOf(s.sec) + 1} из ${ORD.length}</span><h2>${SEC[s.sec][0]}</h2><p class="ld">${SEC[s.sec][1]}</p><p class="cnt">${k === n.length ? `Открыто полностью: ${k} ${mod(k)}` : `Открыто ${k} из ${n.length}`}</p>`; })()}</div>` : ''}</div></section>`).join('')}</div>
      <div class="kln"><div class="sg">${S.map(s => `<i class="${s.card ? 'c' : ''}"><b></b></i>`).join('')}</div><div class="bt"><span class="nm"></span><button data-p aria-label="Назад">${I.back}</button><button data-a class="au"></button><button data-n aria-label="Дальше">${I.go}</button></div></div>`;
    document.body.append(el); document.documentElement.classList.add('kl-on'); const C = $$('.klc', el), SG = $$('.sg i', el); let cur = -1, auto = false, t0 = 0, dur = 0, raf = 0, busy = 0; const back = document.activeElement;
    const words = s => (s.innerText || '').split(/\s+/).length;
    const lab = () => { $('.au', el).innerHTML = auto ? `${I.pause}<span>Пауза</span>` : `${I.play}<span>Дальше сами</span>`; };
    const tick = () => { if (!auto) return; const f = (performance.now() - t0) / dur; SG[cur].firstChild.style.width = Math.min(100, f * 100) + '%'; if (f >= 1) { if (cur < S.length - 1) go(cur + 1); else { auto = false; lab(); return; } } raf = requestAnimationFrame(tick); };
    const run = on => { auto = on; cancelAnimationFrame(raf); if (on) { t0 = performance.now(); dur = Math.max(6000, Math.min(26000, 2500 + words(C[cur]) * 190)); raf = requestAnimationFrame(tick); } else if (SG[cur]) SG[cur].firstChild.style.width = '100%'; lab(); };
    function go(i) {
      if (i < 0) return; if (i >= S.length) return close(); if (i === cur || Date.now() < busy) return; busy = Date.now() + 380; const s = S[i], n = C[i], d = i > cur ? 1 : -1;
      if (s.m) { $('.in', n).innerHTML = body(s.m) + (i === S.length - 1 && !list ? end(B) : ''); bindDs(n, () => { const x = D.map(); close(true); play(x, s.m.id, null, o); }); D.see(s.m.id); }
      if (C[cur]) { C[cur].classList.remove('on'); C[cur].classList.toggle('up', d > 0); const old = C[cur], oi = cur; setTimeout(() => { if (cur !== oi && S[oi].m) $('.in', old).innerHTML = ''; }, 700); }
      n.classList.toggle('up', d < 0); n.scrollTop = 0; void n.offsetWidth; n.classList.remove('up'); n.classList.add('on'); cur = i;
      SG.forEach((x, k) => { x.className = (S[k].card ? 'c ' : '') + (k < i ? 'dn' : k === i ? 'nw' : ''); x.firstChild.style.width = ''; }); if (auto) run(true); else SG[i].firstChild.style.width = '100%';
      $('.nm', el).innerHTML = s.card ? `<b>${SEC[s.sec][0]}</b>` : `<b>${s.m.n} из ${B.total}</b> ${esc(s.m.name)}`; $('[data-p]', el).disabled = !i; if (s.m && !o.keep) history.replaceState(null, '', '#' + s.m.id);
    }
    const key = e => { if (e.target.matches('input')) return; if (e.key === 'Escape') close(); else if (['ArrowDown', 'ArrowRight', 'PageDown'].includes(e.key)) { e.preventDefault(); go(cur + 1); } else if (['ArrowUp', 'ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); go(cur - 1); } else if (e.key === 'Tab') { const f = $$('button:not(:disabled),a,input', el).filter(x => x.offsetParent && !x.closest('.klc:not(.on)')), a = document.activeElement; if (e.shiftKey ? a === f[0] : a === f[f.length - 1]) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } } };
    function close(quiet) { cancelAnimationFrame(raf); removeEventListener('keydown', key); el.remove(); document.documentElement.classList.remove('kl-on'); P = null; if (!o.keep) history.replaceState(null, '', location.pathname + location.search); if (back && back.focus) try { back.focus({ preventScroll: true }); } catch (e) {} if (!quiet && o.done) o.done(); }
    addEventListener('keydown', key); $('.klx', el).onclick = () => close(); $('[data-p]', el).onclick = () => { run(false); go(cur - 1); }; $('[data-n]', el).onclick = () => { run(false); go(cur + 1); }; $('[data-a]', el).onclick = () => run(!auto); SG.forEach((x, i) => x.onclick = () => { run(false); go(i); });
    /* внутри модуля обычная прокрутка, у края свайп листает дальше; вбок листает всегда */
    let y0 = 0, x0 = 0, eb = 0, et = 0, wh = 0, ws = 0; const st = $('.kls', el);
    st.addEventListener('touchstart', e => { const c = C[cur]; y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; eb = c.scrollTop + c.clientHeight >= c.scrollHeight - 4; et = c.scrollTop <= 2; if (auto) run(false); }, { passive: true });
    st.addEventListener('touchend', e => { const dy = y0 - e.changedTouches[0].clientY, dx = x0 - e.changedTouches[0].clientX; if (e.target.closest('input')) return; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6) return go(cur + (dx > 0 ? 1 : -1)); if (dy > 60 && eb) go(cur + 1); else if (dy < -60 && et) go(cur - 1); }, { passive: true });
    st.addEventListener('wheel', e => { const c = C[cur], now = Date.now(); if (auto) run(false); if (now - wh > 250) ws = 0; wh = now; const b = c.scrollTop + c.clientHeight >= c.scrollHeight - 4, t = c.scrollTop <= 2; if ((e.deltaY > 0 && b) || (e.deltaY < 0 && t)) ws += e.deltaY; else ws = 0; if (Math.abs(ws) > 180) { const k = ws > 0 ? 1 : -1; ws = 0; if (cur + k < S.length) go(cur + k); } }, { passive: true });
    P = { close }; lab(); const at = start ? S.findIndex(s => s.m && s.m.id === start) : 0; go(Math.max(0, at)); $('[data-n]', el).focus({ preventScroll: true });
  }
  const consult = B => { const t = `Здравствуйте, Александр!${B.name ? ` Меня зовут ${B.name}.` : ''} Моя карта личности на РаДаре собрана: ${B.open} из ${B.total} модулей. ${(B.mods.find(m => m.id === 'formula' && m.open) || B.mods.find(m => m.id === 'knot') || {}).s || ''}. Хочу разобрать её лично.`; return `<a class="btn" href="${esc(window.RA_TG ? RA_TG(t) : 'consult')}" target="_blank" rel="noopener">Разобрать с Александром</a>`; };
  const end = B => `<div class="kle"><b>${B.done ? 'Это вся твоя карта' : 'Дальше карта вырастет с новым тестом'}</b><div>${B.done ? consult(B) : next(B)}</div></div>`;
  const nextIds = B => B.chapters.filter(c => c.open).flatMap(c => c.ids).filter(x => !B.passed.has(x) || !B.M.tests[x]);
  const next = B => { if (!B.passed.size) return '<a class="btn pri" href="test?p=rentgen">Пройти Рентген</a>'; const id = nextIds(B)[0]; return id ? `<a class="btn pri" href="test?p=${encodeURIComponent(id)}">Пройти «${esc(B.tn(id))}»</a>` : ''; };

  /* ---------- главы тестов: одинаковы на странице карты и на странице тестов ---------- */
  function path(B, o = {}) {
    const pc = Object.fromEntries(D.packs().map(p => [p.id, p]));
    return `<ol class="klch">${B.chapters.map(c => `<li class="${!c.open ? 'lk' : c.full ? 'ok' : 'on'}"><span class="no">${c.full && c.open ? I.ok : c.open ? c.n : I.lock}</span><div><b>${c.extra ? 'Новые тесты Александра' : c.ids.length === 1 ? 'Финальный тест' : `Глава ${c.n}`}</b><small>${hint(B, c)}</small><div class="tt">${c.ids.map(id => { const p = B.passed.has(id), t = `<i style="--pc:${esc((pc[id] || {}).c || '#FFB21A')}">${p ? I.ok : ''}</i>${esc(B.tn(id))}`; return c.open || p ? `<a class="${p ? 'p' : ''}" href="test?p=${encodeURIComponent(id)}">${t}</a>` : `<span>${t}</span>`; }).join('')}</div></div></li>`).join('')}</ol>`;
  }
  function hint(B, c) {
    if (c.extra) return c.open ? 'Дополняют карту сверх основных глав' : 'Откроются после первой главы'; const n = B.chapters[c.n], last = !n || n.extra;
    if (!c.open) { if (c.n === 1) return 'Откроется после Рентгена'; const p = B.chapters[c.n - 2]; return p.need === p.ids.length ? `Откроется, когда пройдена вся глава ${p.n}` : `Откроется после любых ${p.need} тестов главы ${p.n}`; }
    if (c.full) return 'Пройдена полностью'; if (c.ok) return `Следующая глава открыта. Здесь ${c.ids.length - c.got > 1 ? 'остались тесты' : 'остался тест'} для полной карты`;
    return last ? 'Замыкает карту личности' : c.need === c.ids.length ? 'Пройди оба, чтобы открыть следующую главу' : c.left === c.need ? 'Пройди любые два, чтобы открыть следующую главу' : 'Ещё один тест, и откроется следующая глава';
  }

  /* у связей заголовок совпадает с названием: на плитке показываем суть */
  const short = s => { const f = String(s).split(/(?<=[.!?])\s/)[0].replace(/\.$/, ''); return f.length > 110 ? f.slice(0, 107).replace(/\s\S*$/, '') + '…' : f; };

  /* ---------- страница ---------- */
  function page() {
    const root = $('#kl'); RAShell('lichnost'); let B = D.map(), first = true;
    const draw = () => {
      B = D.map(); const seen = D.seen(), fresh = B.mods.filter(m => m.open && !seen.has(m.id)), inf = D.info(), any = B.M.ids.length > 0, lost = [...B.passed].filter(id => !B.M.tests[id] && B.ids.includes(id));
      root.innerHTML = `<section class="klh"><div class="sk">${V.sky(B, D.packs())}</div><div class="tx"><h1>${B.done ? 'Твоя карта личности собрана' : any ? `${B.name ? esc(B.name) + ', это' : 'Это'} твоя карта личности` : 'Карта личности'}</h1>
        <p>${B.done ? 'Все тесты пройдены. Теперь видно, как связаны твои сферы, что повторяется и куда идти дальше.' : any ? 'Она растёт после каждого теста: открывает новую сферу и показывает, как она связана с остальными.' : `Живой портрет из ${B.total} модулей. Он собирается из твоих ответов и даты рождения, поэтому у каждого человека получается своим.`}</p>
        <div class="bt">${any ? `<button class="btn ${fresh.length || B.done ? 'pri' : ''}" data-play>${fresh.length && fresh.length < B.open ? `Смотреть новое: ${fresh.length} ${mod(fresh.length)}` : 'Смотреть карту'}</button>` : ''}${B.done ? consult(B) : fresh.length && any ? next(B).replace('btn pri', 'btn') : next(B)}</div>
        ${any && !RA.tok() ? '<p class="sv">Карта хранится только в этом браузере. <button data-in>Сохранить в аккаунт</button></p>' : ''}</div></section>
        ${B.done ? `<section class="kla"><span class="md">${I.spark}</span><div><b>Достижение «Целая карта»</b><p>${inf.done_at ? `Получено ${new Date(inf.done_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}. Александр видит твою карту в своём кабинете.` : RA.tok() ? 'Карта уходит Александру, знак появится в профиле.' : 'Войди в аккаунт, чтобы получить знак в профиль и отправить карту Александру.'}</p></div></section>` : ''}
        ${any && !D.ds() ? `<section class="kld"><div><b>Добавь дату рождения</b><p>Карта читает ответы через твой код рождения: видно, что дано от природы, а что выучено.</p></div>${dsForm()}</section>` : ''}
        ${lost.length ? `<p class="kll">${lost.length === 1 ? 'Тест' : 'Тесты'} ${lost.map(id => `<a href="test?p=${encodeURIComponent(id)}">«${esc(B.tn(id))}»</a>`).join(', ')} ${lost.length === 1 ? 'засчитан' : 'засчитаны'}, но ответов на этом устройстве нет. ${RA.tok() ? 'Пройди ещё раз, чтобы сфера появилась на карте.' : 'Войди в аккаунт, где они сохранены.'}</p>` : ''}
        ${B.done ? '' : `<section class="klw0"><h2>Путь по тестам</h2>${path(B)}</section>`}
        ${ORD.map(s => { const M = B.mods.filter(m => m.sec === s), k = M.filter(m => m.open).length; return `<section class="klse"><header><div><h2>${SEC[s][0]}</h2><p>${SEC[s][1]}</p></div><span class="num">${k}/${M.length}</span></header><div class="klgr">${M.map(m => m.open ? `<button class="klti${seen.has(m.id) ? '' : ' new'}" data-m="${m.id}"><span class="n num">${m.n}</span><small>${esc(m.name)}</small><b>${esc(m.t === m.name ? short(m.s || m.lead) : m.t)}</b></button>` : `<div class="klti lk"><span class="n">${I.lock}</span><small>${esc(m.name)}</small><em>${esc(m.why)}</em></div>`).join('')}</div></section>`; }).join('')}
        ${B.done ? `<section class="klw0"><h2>Путь по тестам</h2>${path(B)}</section>` : ''}<p class="klno">Карта помогает узнать себя. Это не медицинский диагноз и не замена врачу.</p>`;
      const show = id => play(B, id, null, { done: draw });
      $$('[data-m]', root).forEach(b => b.onclick = () => show(b.dataset.m)); const p = $('[data-play]', root); if (p) p.onclick = () => { const f = B.mods.filter(m => m.open && !D.seen().has(m.id)); if (f.length && f.length < B.open) play(B, null, f, { done: draw, keep: 1 }); else show(null); };
      $$('[data-nd]', root).forEach(g => { const f = () => { const id = g.dataset.nd; if (B.M.tests[id]) show('s-' + id); else location.href = 'test?p=' + encodeURIComponent(id); }; g.onclick = f; g.onkeydown = e => { if (e.key === 'Enter') f(); }; });
      const i = $('[data-in]', root); if (i) i.onclick = () => RAShell.auth('reg', async () => { await RA.flush().catch(() => {}); RAShell('lichnost', { bar: false }); await sync(); }, { title: 'Сохрани карту личности', sub: 'Карта будет расти на любом устройстве, а Александр увидит её в своём кабинете.' });
      bindDs(root, draw);
      if (first) { const h = decodeURIComponent(location.hash.slice(1)); if (h === 'play' && B.open) { first = false; show(null); } else if (h && B.mods.some(m => m.id === h && m.open)) { first = false; show(h); } }
    };
    const sync = async () => { await Promise.all([D.load(), RA.pub()]); if (window.RAT) await RAT.refresh(); const s = await D.save(D.map()); if (!P) draw(); first = false; if (s && s.fresh) confetti(); };
    draw(); sync();
  }
  function confetti() { if (matchMedia('(prefers-reduced-motion:reduce)').matches) return; const c = document.createElement('div'); c.className = 'klcf'; c.innerHTML = Array.from({ length: 46 }, (_, i) => `<i style="left:${Math.random() * 100}%;animation-delay:${(Math.random() * 1.2).toFixed(2)}s;background:${['#FFB21A', '#CDBBFF', '#8EE3B4', '#F4F1EB'][i % 4]}"></i>`).join(''); document.body.append(c); setTimeout(() => c.remove(), 5000); }

  /* после теста: что нового открылось на карте. A карта до, B карта после, id пройденный тест */
  function grown(A, B, id) {
    const old = new Set(A.mods.filter(m => m.open).map(m => m.id)), add = B.mods.filter(m => m.open && !old.has(m.id)), rel = add.filter(m => m.sec === 'rel'), was = A.chapters.filter(c => c.open).length, ch = B.chapters.filter(c => c.open && !c.extra).find(c => c.n > was);
    const pick = [add.find(m => m.id === 's-' + id), ...rel, ...add.filter(m => m.sec === 'law')].filter(Boolean).slice(0, 3), show = pick.length ? pick : B.mods.filter(m => m.open && ['now', 'knot', 's-' + id].includes(m.id)).slice(0, 2);
    return { add, ch, done: B.done && !A.done, h: `<div class="klgw"><div class="klg1">${V.sky(B, D.packs())}<div><p class="lead">${add.length ? `Открылось ${add.length} ${plural(add.length, 'новый модуль', 'новых модуля', 'новых модулей')}. Теперь на карте ${B.open} из ${B.total}.` : `Ответы обновили уже открытые модули. На карте ${B.open} из ${B.total}.`}</p>${add.length > show.length ? `<p class="mu">${add.map(m => esc(m.name)).join(' · ')}</p>` : ''}${ch ? `<p class="klop">${ch.ids.length === 1 ? 'Открылся финальный тест' : `Открылась глава ${ch.n}`}: ${ch.ids.map(x => `<a href="test?p=${encodeURIComponent(x)}">${esc(B.tn(x))}</a>`).join(', ')}</p>` : ''}</div></div>${show.map(m => `<div class="klin">${body(m)}</div>`).join('')}
      <div class="klbt"><a class="btn pri" href="lichnost">Открыть карту личности</a>${B.done ? consult(B) : next(B).replace('btn pri', 'btn')}</div></div>` };
  }
  window.RAKUI = { page, play, body, path, grown, confetti, bindDs };
})();
