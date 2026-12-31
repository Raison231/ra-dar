/* РаДар · социальный слой платформы: публичные профили, лайки, подписки на людей, уведомления, статистика профиля, роли.
   Подключается в server.js: require('./social')({ db, route, json, body, clip, limited, ipOf, userOf, pubUser, emit, SUBS }).

   Архитектура: один аккаунт = строка users; сессия = sessions.kind='user' (общая для всех страниц и кабинета);
   публичные данные отдаются только через pubUser (без почты и контактов); всё, что пишет пользователь, режется clip();
   любые изменения — только от владельца сессии; модераторы (users.role='moderator') получают отдельные /api/mod/* маршруты.

   GET  /api/u/:login                 публичный профиль + счётчики + {iFollow, iLike} для вошедшего
   POST /api/me/like    {login, off}  лайк человеку
   POST /api/me/follow  {login|target, off}  подписка на человека (или 'ra')
   GET  /api/me/social?kind=followers|following|likes   списки людей
   GET  /api/me/notes   · POST /api/me/notes/read        личные уведомления (лайки, подписки)
   GET  /api/me/stats                  метрики профиля для главной
   POST /api/me/delete  {password}     удалить аккаунт
   GET  /api/mod/feed                  лента карточек без контактов (роль moderator) */
'use strict';
module.exports = function install({ db, route, json, body, clip, limited, ipOf, userOf, pubUser, emit, SUBS, checkPw }) {
  db.exec(`CREATE TABLE IF NOT EXISTS likes(uid INTEGER, tid INTEGER, at INTEGER, PRIMARY KEY(uid, tid));
CREATE INDEX IF NOT EXISTS likes_t ON likes(tid);
CREATE TABLE IF NOT EXISTS notes(id INTEGER PRIMARY KEY, uid INTEGER, at INTEGER, kind TEXT, from_uid INTEGER, text TEXT, link TEXT, read INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS notes_u ON notes(uid, id);
CREATE TABLE IF NOT EXISTS views(tid INTEGER, day INTEGER, n INTEGER, PRIMARY KEY(tid, day));
CREATE INDEX IF NOT EXISTS follows_t ON follows(target);`);
  try { db.exec("ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'user'"); } catch (e) {}
  try { db.exec('ALTER TABLE users ADD COLUMN private INTEGER DEFAULT 0'); } catch (e) {}

  try { db.exec('ALTER TABLE notes ADD COLUMN body TEXT'); } catch (e) {} // текст под заголовком уведомления

  const one = (q, ...a) => db.prepare(q).get(...a), all = (q, ...a) => db.prepare(q).all(...a), run = (q, ...a) => db.prepare(q).run(...a);
  const byLogin = l => one('SELECT * FROM users WHERE login=?', String(l || '').trim().toLowerCase().replace(/^@/, ''));
  const counts = id => ({ tests: one('SELECT COUNT(*) n FROM results WHERE user_id=?', id).n, followers: one('SELECT COUNT(*) n FROM follows WHERE target=?', 'u:' + id).n, following: one("SELECT COUNT(*) n FROM follows WHERE uid=? AND target LIKE 'u:%'", id).n, likes: one('SELECT COUNT(*) n FROM likes WHERE tid=?', id).n });
  const note = (uid, kind, from, text, link) => { if (uid === from) return; const r = run('INSERT INTO notes(uid,at,kind,from_uid,text,link) VALUES(?,?,?,?,?,?)', uid, Date.now(), kind, from, clip(text, 200), clip(link, 200)); return Number(r.lastInsertRowid); };
  const day = () => Math.floor(Date.now() / 864e5);
  const need = (q, s) => { const u = userOf(q); if (!u) { json(s, 401, { error: 'Нужен вход' }); return null; } return u; };

  route('GET', '/api/u/:login', (q, s, a, p) => {
    const u = byLogin(p.login); if (!u) return json(s, 404, { error: 'Профиль не найден' });
    const me = userOf(q); if (u.private && (!me || me.id !== u.id)) return json(s, 200, { ...pubUser(u), private: true, bio: '', ...counts(u.id), tests: undefined });
    if (!me || me.id !== u.id) run('INSERT INTO views(tid,day,n) VALUES(?,?,1) ON CONFLICT(tid,day) DO UPDATE SET n=n+1', u.id, day());
    const recent = all('SELECT pack, pack_title, arch, free, at FROM results WHERE user_id=? ORDER BY id DESC LIMIT 6', u.id);
    json(s, 200, { ...pubUser(u), ...counts(u.id), recent, followsRa: !!one("SELECT 1 FROM follows WHERE uid=? AND target='ra'", u.id), iFollow: !!(me && one('SELECT 1 FROM follows WHERE uid=? AND target=?', me.id, 'u:' + u.id)), iLike: !!(me && one('SELECT 1 FROM likes WHERE uid=? AND tid=?', me.id, u.id)), isMe: !!(me && me.id === u.id) });
  });

  route('POST', '/api/me/like', async (q, s) => {
    const me = need(q, s); if (!me) return; if (limited(ipOf(q), 'lk', 120)) return json(s, 429, { error: 'Слишком часто' });
    const b = await body(q, 2e3), t = byLogin(b.login); if (!t || t.id === me.id) return json(s, 400, { error: 'Нельзя' });
    if (b.off) run('DELETE FROM likes WHERE uid=? AND tid=?', me.id, t.id);
    else if (!one('SELECT 1 FROM likes WHERE uid=? AND tid=?', me.id, t.id)) { run('INSERT INTO likes(uid,tid,at) VALUES(?,?,?)', me.id, t.id, Date.now()); note(t.id, 'like', me.id, `${me.name || me.login} отметил твой профиль ♥`, 'u?l=' + me.login); }
    json(s, 200, { on: !b.off, likes: counts(t.id).likes });
  });

  route('POST', '/api/me/follow2', async (q, s) => {
    const me = need(q, s); if (!me) return; if (limited(ipOf(q), 'fw', 120)) return json(s, 429, { error: 'Слишком часто' });
    const b = await body(q, 2e3); let target = b.target === 'ra' ? 'ra' : null, t = null;
    if (!target) { t = byLogin(b.login); if (!t || t.id === me.id) return json(s, 400, { error: 'Нельзя' }); target = 'u:' + t.id; }
    if (b.off) run('DELETE FROM follows WHERE uid=? AND target=?', me.id, target);
    else if (!one('SELECT 1 FROM follows WHERE uid=? AND target=?', me.id, target)) {
      run('INSERT INTO follows(uid,target,at) VALUES(?,?,?)', me.id, target, Date.now());
      if (t) note(t.id, 'follow', me.id, `${me.name || me.login} подписался на тебя`, 'u?l=' + me.login);
      else emit(SUBS.admin, 'follower', { name: me.name, contact: '@' + me.login, at: Date.now() });
    }
    json(s, 200, { on: !b.off, followers: t ? counts(t.id).followers : undefined });
  });

  route('GET', '/api/me/social', (q, s) => {
    const me = need(q, s); if (!me) return; const k = new URL(q.url, 'http://x').searchParams.get('kind') || 'followers';
    const rows = k === 'following' ? all("SELECT u.* FROM follows f JOIN users u ON u.id=CAST(substr(f.target,3) AS INTEGER) WHERE f.uid=? AND f.target LIKE 'u:%' ORDER BY f.at DESC LIMIT 300", me.id)
      : k === 'likes' ? all('SELECT u.* FROM likes l JOIN users u ON u.id=l.uid WHERE l.tid=? ORDER BY l.at DESC LIMIT 300', me.id)
      : all('SELECT u.* FROM follows f JOIN users u ON u.id=f.uid WHERE f.target=? ORDER BY f.at DESC LIMIT 300', 'u:' + me.id);
    const mine = new Set(all("SELECT target FROM follows WHERE uid=? AND target LIKE 'u:%'", me.id).map(r => r.target));
    json(s, 200, rows.map(u => ({ ...pubUser(u), iFollow: mine.has('u:' + u.id) })));
  });

  route('GET', '/api/me/notes', (q, s) => { const me = need(q, s); if (!me) return; const items = all('SELECT n.*, u.login fl, u.name fn FROM notes n LEFT JOIN users u ON u.id=n.from_uid WHERE n.uid=? ORDER BY n.id DESC LIMIT 50', me.id).map(r => ({ id: r.id, at: r.at, kind: r.kind, text: r.text, body: r.body || '', link: r.link, read: !!r.read, from: r.fl, name: r.fn })); json(s, 200, { unread: items.filter(x => !x.read).length, items }); });
  route('POST', '/api/me/notes/read', (q, s) => { const me = need(q, s); if (!me) return; run('UPDATE notes SET read=1 WHERE uid=?', me.id); json(s, 200, { ok: true }); });

  route('GET', '/api/me/stats', (q, s) => {
    const me = need(q, s); if (!me) return;
    const res = all('SELECT pack, pack_title, arch, free, top, data, at FROM results WHERE user_id=? ORDER BY id', me.id);
    const facets = new Array(12).fill(0); let fn = 0; const brakes = {}, packs = new Set();
    res.forEach(r => { packs.add(r.pack); try { const v = JSON.parse(r.data).v; if (v && v.length === 12) { v.forEach((x, i) => facets[i] += x); fn++; } } catch (e) {} JSON.parse(r.top || '[]').forEach((t, i) => brakes[t] = (brakes[t] || 0) + (3 - i)); });
    const d0 = day(), views7 = one('SELECT COALESCE(SUM(n),0) n FROM views WHERE tid=? AND day>?', me.id, d0 - 7).n, viewsAll = one('SELECT COALESCE(SUM(n),0) n FROM views WHERE tid=?', me.id).n;
    const rank = one('SELECT COUNT(*)+1 n FROM (SELECT tid, COUNT(*) c FROM likes GROUP BY tid) WHERE c > (SELECT COUNT(*) FROM likes WHERE tid=?)', me.id).n;
    json(s, 200, { ...counts(me.id), views7, viewsAll, rank, packsDone: packs.size, avgFree: res.length ? res.reduce((a, r) => a + (r.free || 0), 0) / res.length : null, freeSeries: res.slice(-12).map(r => [r.at, r.free]), facets: fn ? facets.map(x => x / fn) : null, brakes: Object.entries(brakes).sort((a, b) => b[1] - a[1]).slice(0, 4).map(x => x[0]), lastArch: res.length ? res[res.length - 1].arch : me.arch, since: me.at });
  });

  route('POST', '/api/me/delete', async (q, s) => {
    const me = need(q, s); if (!me) return; const b = await body(q, 2e3); if (!checkPw(b.password || '', me)) return json(s, 400, { error: 'Пароль не подходит' });
    ['DELETE FROM sessions WHERE kind=\'user\' AND uid=?', 'DELETE FROM follows WHERE uid=?', 'DELETE FROM likes WHERE uid=? OR tid=?', 'DELETE FROM notes WHERE uid=?', 'UPDATE results SET user_id=NULL WHERE user_id=?', 'DELETE FROM users WHERE id=?'].forEach(sql => run(sql, ...(sql.includes('OR tid') ? [me.id, me.id] : [me.id])));
    /* номер удалённого аккаунта может достаться новому человеку, поэтому личное стираем везде */
    for (const t of ['cab_profiles', 'wallet', 'wallet_log', 'vozm_open', 'vozm_state', 'game_hero', 'inbox', 'karta']) try { run(`DELETE FROM ${t} WHERE uid=?`, me.id); } catch (e) {}
    try { run("UPDATE shop_orders SET uid=0, login='', contact='' WHERE uid=?", me.id); } catch (e) {} // заказы остаются для учёта, но без человека
    try { run("UPDATE buys SET uid=0, login='', contact='', note='' WHERE uid=?", me.id); } catch (e) {}
    try { run("UPDATE art_orders SET uid=0, login='', contact='', place='', msg='', status=CASE status WHEN 'new' THEN 'off' ELSE status END WHERE uid=?", me.id); } catch (e) {}
    try { require('./ra-market').forget(db, me.id); } catch (e) { console.error('market forget', e.message); }
    json(s, 200, { ok: true });
  });

  route('GET', '/api/mod/feed', (q, s) => { const me = need(q, s); if (!me) return; if (!['moderator', 'admin'].includes(me.role)) return json(s, 403, { error: 'Нет прав' });
    json(s, 200, all('SELECT id, at, name, pack_title, arch, free, top FROM results ORDER BY id DESC LIMIT 100').map(r => ({ ...r, top: JSON.parse(r.top || '[]') }))); });

  /* первое уведомление нового человека. Сбой здесь не должен мешать регистрации */
  const welcome = u => { try {
    const done = !!one("SELECT 1 FROM results WHERE user_id=? AND COALESCE(NULLIF(pack,''),'rentgen')='rentgen'", u.id);
    run('INSERT INTO notes(uid,at,kind,from_uid,text,body,link) VALUES(?,?,?,?,?,?,?)', u.id, Date.now(), 'hello', null, clip(`${u.name || u.login}, добро пожаловать на РаДар`, 200),
      'Рады, что ты здесь. РаДар помогает увидеть себя яснее: через дату рождения, тесты и живых людей рядом. ' + (done ? 'Твой Рентген уже сохранён в профиле, можно идти дальше: следующие тесты добавят к картине новые грани.' : 'Начни с Рентгена: десять вопросов, и у тебя появится первая карта себя. За ним откроются следующие тесты.') + ' Мы рядом. Александр Ра и команда РаДара', done ? 'tests' : 'rentgen?go=1');
  } catch (e) { console.error('welcome', e.message); } };

  return { note, welcome };
};
