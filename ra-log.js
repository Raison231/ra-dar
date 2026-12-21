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
      const a = get().filter(x => x.key !== it.key); a.unshift(Object.assign({ synced: false }, it)); set(a);
      if (!tok()) return Promise.resolve(false);
      return post([it]).then(() => { set(get().map(x => x.key === it.key ? Object.assign(x, { synced: true }) : x)); return true; }).catch(() => false);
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
  window.RALOG = RALOG;
  if (tok()) setTimeout(() => RALOG.sync(), 1500);
})();
