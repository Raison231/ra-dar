/* РаДар · журнал разборов. Каждый расчёт по дате, совместимость и тест ложатся сюда:
   до входа — в браузер, после входа — в единый аккаунт (/api/cab/log). Профиль растёт сам.
   RALOG.add({k, key, t, ds, sum, tags}) · RALOG.list() · RALOG.sync() */
(function () {
  const LK = 'ra-log';
  const get = () => { try { return JSON.parse(localStorage.getItem(LK) || '[]'); } catch (e) { return []; } };
  const set = a => { try { localStorage.setItem(LK, JSON.stringify(a.slice(0, 200))); } catch (e) {} };
  const base = () => (window.RA && RA.base) || 'https://api.ra-dar.club';
  const tok = () => { try { return (window.RA && RA.tok && RA.tok()) || localStorage.getItem('rc-token') || ''; } catch (e) { return ''; } };
  async function post(items) {
    const t = tok(); if (!t) return null;
    const r = await fetch(base() + '/api/cab/log', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + t }, body: JSON.stringify({ items }) });
    if (!r.ok) throw new Error('log ' + r.status); return (await r.json()).log;
  }
  const RALOG = {
    add(it) {
      it = Object.assign({ at: Date.now() }, it); it.key = it.key || it.k;
      try { if (!/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || /[?&]track=1/.test(location.search)) { const ds = it.ds || (String(it.key || '').match(/\d{2}\.\d{2}\.\d{4}/) || [''])[0]; let nm = it.nm || ''; try { const u = window.RA && RA.session && RA.session(); if (!nm && u && u.user) nm = u.user.name || u.user.login || ''; } catch (e) {} fetch(base() + '/api/live/act', { method: 'POST', keepalive: true, headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ tool: it.k, title: it.t || '', ds, name: nm, code: it.code || '', sum: it.sum || '', tags: it.tags || [], vid: (window.RATRACK && RATRACK.vid) || '', tok: tok(), page: location.pathname }) }).catch(() => {}); } } catch (e) {}
      const a = get().filter(x => x.key !== it.key); a.unshift(Object.assign({ synced: false }, it)); set(a);
      if (!tok()) return Promise.resolve(false);
      return post([it]).then(() => { set(get().map(x => x.key === it.key ? Object.assign(x, { synced: true }) : x)); if (window.RAWAL) RAWAL.pull(true); return true; }).catch(() => false);
    },
    local: get,
    async list() {
      const t = tok(); if (!t) return get();
      try { const r = await fetch(base() + '/api/cab/log', { headers: { Authorization: 'Bearer ' + t } }); if (r.ok) { const j = await r.json(); const keys = new Set(j.log.map(x => x.key)); return [...j.log, ...get().filter(x => !keys.has(x.key))].sort((a, b) => b.at - a.at); } } catch (e) {}
      return get();
    },
    async sync() {
      const todo = get().filter(x => !x.synced); if (!todo.length || !tok()) return;
      try { await post(todo); set(get().map(x => Object.assign(x, { synced: true }))); } catch (e) {}
    }
  };
  /* мягкая воронка: после любого результата гостю предлагают сохранить его в профиль */
  const T = { reading: 'Разбор по дате', matrix: 'Матрица', compat: 'Совместимость', test: 'Тест', key: 'Ключ к человеку' };
  function nudge(it) {
    try { if (tok() || document.querySelector('.rs-au,.ranudge')) return; const last = +sessionStorage.getItem('ra-nudge-at') || 0; if (Date.now() - last < 90000) return; sessionStorage.setItem('ra-nudge-at', Date.now()); } catch (e) { return; }
    if (!document.getElementById('ranudge-css')) { const st = document.createElement('style'); st.id = 'ranudge-css'; st.textContent = `.ranudge{position:fixed;left:10px;right:10px;margin:0 auto;max-width:460px;box-sizing:border-box;transform:translateY(30px);opacity:0;z-index:118;display:grid;grid-template-columns:auto minmax(0,1fr);gap:12px;align-items:center;padding:14px;border-radius:22px;background:rgba(18,16,20,.94);border:1px solid rgba(255,178,26,.45);box-shadow:0 24px 70px rgba(0,0,0,.55);backdrop-filter:blur(18px);-webkit-backdrop-filter:blur(18px);color:#F1EEE6;font-family:Manrope,system-ui,sans-serif;transition:all .45s cubic-bezier(.2,.9,.2,1)}.ranudge.on{opacity:1;transform:none}.ranudge svg{width:44px;height:44px}.ranudge b{display:block;font-size:15.5px;line-height:1.25}.ranudge span{display:block;font-size:13px;color:rgba(241,238,230,.6);margin-top:3px}.ranudge .bt{grid-column:1/-1;display:flex;gap:8px}.ranudge button{flex:1;min-height:44px;border-radius:999px;border:1px solid rgba(241,238,230,.15);background:none;color:inherit;font:800 14px Manrope,system-ui;cursor:pointer}.ranudge button.p{background:#FFB21A;color:#07080A;border:0}`; document.head.append(st); }
    const n = get().filter(x => !x.synced).length, d = document.createElement('div'); d.className = 'ranudge';
    const fc = document.getElementById('fctl'), rb = document.getElementById('rsBar'); const vis = e => e && getComputedStyle(e).display !== 'none' && !e.hidden; d.style.bottom = (vis(fc) ? 118 : vis(rb) ? 84 : 16) + 'px';
    d.innerHTML = `<svg viewBox="0 0 44 44" fill="none"><circle cx="22" cy="22" r="20" stroke="#FFB21A" stroke-opacity=".4" stroke-dasharray="3 5"/><path d="M14 23l6 6 11-13" stroke="#FFB21A" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg><div><b>${(T[it.k] || 'Результат')} готов. Сохранить в профиль?</b><span>${n > 1 ? `Уже ${n} результатов ждут сохранения. ` : ''}20 секунд: имя, логин, пароль. Профиль соберёт все твои разборы и откроет следующий уровень.</span></div><div class="bt"><button class="l">Позже</button><button class="p">Сохранить →</button></div>`;
    document.body.append(d); requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add('on')));
    const close = () => { d.classList.remove('on'); setTimeout(() => d.remove(), 450); };
    d.querySelector('.l').onclick = close; setTimeout(close, 14000);
    d.querySelector('.p').onclick = () => { close(); if (window.RAShell && RAShell.auth) RAShell.auth('reg', () => { RALOG.sync(); }, { title: 'Сохрани свои результаты', sub: 'Всё, что ты уже прошёл, ляжет в один профиль — и откроется следующий уровень.' }); };
  }
  const _add = RALOG.add; RALOG.add = function (it) { const r = _add.call(RALOG, it); if (!tok()) setTimeout(() => nudge(it), it.k === 'reading' ? 30000 : 2500); return r; };
  window.RALOG = RALOG;
  if (tok()) setTimeout(() => RALOG.sync(), 1500);
})();
