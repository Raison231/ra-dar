/* РаДар · карта личности: дата рождения, снимок карты, достижение за все тесты и аналитика для Александра. Правила глав и модулей: ra-karta-core.js
   GET  /api/karta/me                 дата рождения и все результаты человека с ответами: из них карта собирается на любом устройстве
   POST /api/karta/me {ds, open, total, brief, mods, res}   снимок карты; res = тесты, пройденные до входа в аккаунт. Все ли тесты пройдены, сервер решает сам
   GET  /api/admin/karta              люди с картами и общая аналитика
   GET  /api/admin/karta/:uid         всё, из чего собрана карта человека, и её снимок */
'use strict';
const K = require('./ra-karta-core');
const BADGE = 'Целая карта', GIFT = { energy: 300, resource: 90, state: 25 };
module.exports = function install({ db, route, A, json, body, clip, limited, ipOf, userOf, emit, SUBS, W, IB }) {
  db.exec('CREATE TABLE IF NOT EXISTS karta(uid INTEGER PRIMARY KEY, at INTEGER, upd INTEGER, ds TEXT, open INTEGER DEFAULT 0, total INTEGER DEFAULT 0, done_at INTEGER, brief TEXT, mods TEXT, own TEXT)');
  const one = (q, ...a) => db.prepare(q).get(...a), all = (q, ...a) => db.prepare(q).all(...a), run = (q, ...a) => db.prepare(q).run(...a);
  const obj = (s, d) => { try { const v = JSON.parse(s); return v == null ? d : v; } catch (e) { return d; } }, num = (x, a, b) => Math.max(a, Math.min(b, Number(x) || 0));
  const okDs = v => { const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(v || ''); if (!m) return ''; const d = new Date(Date.UTC(+m[3], m[2] - 1, +m[1])); return d.getUTCDate() === +m[1] && d.getUTCMonth() === m[2] - 1 && +m[3] > 1900 && +d < Date.now() ? v : ''; };
  const row = uid => one('SELECT * FROM karta WHERE uid=?', uid) || {}, prof = uid => obj((one('SELECT data FROM cab_profiles WHERE uid=?', uid) || {}).data, {}).profile || {};
  const dsOf = (uid, r) => okDs((r || row(uid)).ds) || okDs(prof(uid).ds);
  const ids = () => K.order(all('SELECT id, hidden FROM packs ORDER BY rowid').map(p => ({ id: p.id, hidden: !!p.hidden })));
  const res = x => { const d = obj(x.data, {}); return d.role === 'host' || !Array.isArray(d.v) || d.v.length !== 12 ? null : { id: x.id, pack: x.pack, packTitle: x.pack_title, at: x.at, arch: x.arch, free: x.free, mode: x.mode, v: d.v, charge: d.charge, answers: d.answers || [] }; };
  const results = (uid, r) => { const L = all('SELECT id,at,pack,pack_title,arch,free,mode,data FROM results WHERE user_id=? ORDER BY id DESC LIMIT 200', uid).map(res).filter(Boolean), have = new Set(L.map(x => x.pack)); return [...L, ...obj((r || row(uid)).own, []).filter(x => !have.has(x.pack))].sort((a, b) => a.at - b.at); };
  /* результат, пришедший из браузера: берём только известные поля и только числа в границах */
  const clean = x => !x || !Array.isArray(x.v) || x.v.length !== 12 || !x.pack ? null : { pack: clip(x.pack, 40), packTitle: clip(x.packTitle, 80), at: num(x.at, 1.5e12, Date.now()), arch: clip(x.arch, 40), free: num(x.free, 0, 1), mode: clip(x.mode, 12), v: x.v.map(n => num(n, 0, 1)), charge: (Array.isArray(x.charge) ? x.charge : []).slice(0, 20).map(n => num(n, 0, 1)), answers: (Array.isArray(x.answers) ? x.answers : []).slice(0, 20).map(a => ({ q: clip(a.q, 300), pick: clip(a.pick, 200), text: clip(a.text, 400), charge: num(a.charge, 0, 1), w: weights(a.w) })) };
  const weights = w => { if (!w || typeof w !== 'object') return undefined; const o = {}; for (const k of K.FK) if (Number.isFinite(w[k])) o[k] = num(w[k], -2, 2); return o; };
  const U = (m, p, fn) => route(m, p, async (q, s, a, pr) => { const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужен вход' }); return fn(q, s, u, pr); });

  U('GET', '/api/karta/me', (q, s, u) => { const r = row(u.id); json(s, 200, { login: u.login, ds: dsOf(u.id, r), done_at: r.done_at || null, res: results(u.id, r) }); });
  U('POST', '/api/karta/me', async (q, s, u) => {
    if (limited(ipOf(q), 'krt', 60)) return json(s, 429, { error: 'Слишком часто. Подожди немного' });
    const b = await body(q, 4e5), now = Date.now(), r = row(u.id), ds = okDs(clip(b.ds, 10)) || r.ds || '';
    run('INSERT OR IGNORE INTO karta(uid,at,upd) VALUES(?,?,?)', u.id, now, now); if (ds !== r.ds) run('UPDATE karta SET ds=?, upd=? WHERE uid=?', ds, now, u.id);
    if (Array.isArray(b.res) && b.res.length) { const own = Object.fromEntries(obj(r.own, []).map(x => [x.pack, x])); b.res.slice(0, 40).map(clean).filter(Boolean).forEach(x => { if (!own[x.pack] || own[x.pack].at < x.at) own[x.pack] = x; }); run('UPDATE karta SET own=?, upd=? WHERE uid=?', JSON.stringify(Object.values(own).slice(0, 40)), now, u.id); }
    if (Array.isArray(b.mods)) run('UPDATE karta SET open=?, total=?, brief=?, mods=?, upd=? WHERE uid=?', num(b.open, 0, 99) | 0, num(b.total, 0, 99) | 0, clip(b.brief, 5000), JSON.stringify(b.mods.slice(0, 90).map(m => ({ id: clip(m.id, 50), k: clip(m.k, 80), t: clip(m.t, 200), s: clip(m.s, 400) }))), now, u.id);
    /* достижение выдаётся один раз. Новый тест Александра потом карту не «отбирает» */
    let done = r.done_at || null, fresh = false; const L = Array.isArray(b.mods) ? new Set(results(u.id).map(x => x.pack)) : null;
    if (!done && L && K.done(ids(), L) && run('UPDATE karta SET done_at=? WHERE uid=? AND done_at IS NULL', now, u.id).changes) {
      done = now; fresh = true; W.add(u.id, GIFT, 'karta', 'karta:done');
      const B = obj((one('SELECT badges FROM users WHERE id=?', u.id) || {}).badges, []); if (!B.includes(BADGE)) run('UPDATE users SET badges=? WHERE id=?', JSON.stringify([...B, BADGE].slice(-12)), u.id);
      try { run('INSERT INTO notes(uid,at,kind,from_uid,text,link) VALUES(?,?,?,?,?,?)', u.id, now, 'karta', null, 'Карта личности собрана: все тесты пройдены. Знак «Целая карта» в твоём профиле, баллы начислены', 'lichnost'); } catch (e) { console.error('karta note', e.message); }
      emit(SUBS.admin, 'karta', { uid: u.id, name: u.name || u.login, login: u.login });
      if (IB) IB.send({ kind: 'map', ref: 'map:' + u.id, u, title: 'Карта личности готова', text: clip(b.brief, 3000), tab: 'lich' });
    }
    json(s, 200, { ok: true, done_at: done, fresh, gift: fresh ? GIFT : undefined });
  });

  A('GET', '/api/admin/karta', (q, s) => {
    const I = ids(), T = K.main(I), byU = {}, kr = Object.fromEntries(all('SELECT * FROM karta').map(r => [r.uid, r]));
    all('SELECT id,at,pack,pack_title,arch,free,mode,data,user_id FROM results WHERE user_id IS NOT NULL ORDER BY id').forEach(x => { const r = res(x); if (r) (byU[x.user_id] = byU[x.user_id] || []).push({ pack: r.pack, at: r.at, v: r.v, arch: r.arch, free: r.free }); });
    for (const uid in kr) { const have = new Set((byU[uid] || []).map(x => x.pack)), own = obj(kr[uid].own, []).filter(x => !have.has(x.pack)); if (own.length) byU[uid] = [...(byU[uid] || []), ...own].sort((a, b) => a.at - b.at); }
    const sum = K.FK.map(() => 0), sw = K.FK.map(() => 0), tests = Object.fromEntries([K.FIRST, ...T].map(id => [id, { id, n: 0, t: 0 }])), arch = {}, step = Array(T.length + 2).fill(0), chap = K.PLAN.map(() => 0), P = [];
    for (const u of all('SELECT id,login,name,avatar,contact,arch,badges FROM users')) {
      const L = byU[u.id]; if (!L) continue; const last = K.latest(L), pass = new Set(Object.keys(last)), n = [K.FIRST, ...T].filter(x => pass.has(x)).length, r = kr[u.id] || {}, C = K.chapters(I, pass), v = K.FK.map(() => 0), M = Object.values(last);
      M.forEach(x => { x.v.forEach((y, i) => v[i] += y / M.length); if (tests[x.pack]) { tests[x.pack].n++; tests[x.pack].t += 1 - (x.free || 0); } }); v.forEach((y, i) => { sum[i] += y; sw[i]++; });
      const a = (last[K.FIRST] || M[M.length - 1]).arch || ''; if (a) arch[a] = (arch[a] || 0) + 1; for (let i = 0; i <= n; i++) step[i]++; C.filter(c => !c.extra && c.open).forEach(c => chap[c.n - 1]++);
      const at = Math.max(...L.map(x => x.at)); P.push({ uid: u.id, login: u.login, name: u.name || u.login, avatar: u.avatar === 'cab' ? '' : u.avatar || '', contact: u.contact || '', n, of: T.length + 1, extra: pass.size - n, chapter: C.filter(c => !c.extra && c.open).length, open: r.open || 0, total: r.total || 0, ds: dsOf(u.id, r), arch: a, free: 1 - K.mean(v), top: v.map((y, i) => [K.FK[i], y]).sort((x, y) => y[1] - x[1]).slice(0, 3).map(x => x[0]), at, done_at: r.done_at || null });
    }
    P.sort((a, b) => b.at - a.at);
    json(s, 200, { people: P, of: T.length + 1, step: step.slice(1), chap: chap.slice(0, K.chapters(I, []).filter(c => !c.extra).length), facets: K.FK.map((k, i) => [k, sw[i] ? sum[i] / sw[i] : 0]), tests: Object.values(tests).map(x => ({ id: x.id, n: x.n, t: x.n ? x.t / x.n : 0 })), arch: Object.entries(arch).sort((a, b) => b[1] - a[1]), done: P.filter(p => p.done_at).length, dated: P.filter(p => p.ds).length });
  });
  A('GET', '/api/admin/karta/:uid', (q, s, a, p) => {
    const u = one('SELECT id,at,login,name,contact,city FROM users WHERE id=?', +p.uid); if (!u) return json(s, 404, { error: 'Аккаунт не найден' }); const r = row(u.id);
    json(s, 200, { user: { uid: u.id, login: u.login, name: u.name || u.login, contact: u.contact || '', city: u.city || '', at: u.at }, ds: dsOf(u.id, r), done_at: r.done_at || null, upd: r.upd || null, brief: r.brief || '', res: results(u.id, r) });
  });
};
