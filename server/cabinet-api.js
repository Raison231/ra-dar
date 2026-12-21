/* РаДар · аккаунты личного кабинета (cabinet.html) и поиск людей.
   Подключается в server.js: require('./cabinet-api')({ db, route, json, body, clip, limited, ipOf, token, hashPw, checkPw }).
   Пользователь — строка в users (волна 2), полный профиль кабинета — JSON в cab_profiles, сессия — sessions.kind='user'.

   GET  /api/cab/health
   POST /api/cab/register {login,password,data} → {token,user}
   POST /api/cab/login    {login,password}      → {token,user}
   GET  /api/cab/me                             → {user}        Authorization: Bearer <token>
   PUT  /api/cab/me       {data}                → {ok}
   POST /api/cab/logout                         → {ok}
   GET  /api/cab/people?q=                      → {people}      публичные профили для поиска людей
   data.profile: name, ds (ДД.ММ.ГГГГ), g, city, headline, about, tg, ig, avatar, biz[{name,cat,desc,link}],
   cases[{title,desc,link}], look[], offer, public; рядом tests{} и ch{} (челленджи). */
'use strict';
module.exports = function install({ db, route, json, body, clip, limited, ipOf, token, hashPw, checkPw }) {
  db.exec(`CREATE TABLE IF NOT EXISTS cab_profiles(uid INTEGER PRIMARY KEY, data TEXT, public INTEGER DEFAULT 1, updated INTEGER);`);
  const LOGIN = /^[a-z0-9_.-]{3,32}$/;
  const clean = (data, login) => {
    const d = JSON.parse(JSON.stringify(data || {})); d.login = login; const p = d.profile = d.profile || {};
    for (const k of ['name', 'ds', 'g', 'city', 'headline', 'about', 'tg', 'ig', 'offer', 'arch']) p[k] = clip(p[k], k === 'about' ? 2000 : 200);
    p.avatar = /^data:image\/(jpeg|png|webp);base64,/.test(p.avatar || '') && p.avatar.length < 120000 ? p.avatar : '';
    const items = (a, keys) => (Array.isArray(a) ? a : []).slice(0, 20).map(x => Object.fromEntries(keys.map(k => [k, clip((x || {})[k], k === 'desc' ? 1000 : 200)])));
    p.biz = items(p.biz, ['name', 'cat', 'desc', 'link']); p.cases = items(p.cases, ['title', 'desc', 'link']);
    p.look = (Array.isArray(p.look) ? p.look : []).slice(0, 10).map(x => clip(x, 40)); p.public = p.public !== false;
    const s = JSON.stringify(d); if (s.length > 400000) throw Object.assign(new Error('too big'), { code: 413 });
    return d;
  };
  const pub = d => { const p = d.profile || {}; return { login: d.login, profile: { name: p.name, ds: p.ds, g: p.g, city: p.city, headline: p.headline, about: p.about, tg: p.tg, ig: p.ig, avatar: p.avatar, biz: p.biz, cases: p.cases, look: p.look, offer: p.offer }, tests: Object.fromEntries(Object.entries(d.tests || {}).map(([k, v]) => [k, { lvl: v.lvl, skills: v.skills }])) }; };
  const store = (uid, d) => {
    const p = d.profile;
    db.prepare('INSERT INTO cab_profiles(uid,data,public,updated) VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET data=excluded.data, public=excluded.public, updated=excluded.updated').run(uid, JSON.stringify(d), p.public ? 1 : 0, Date.now());
    db.prepare('UPDATE users SET name=?, contact=?, city=?, bio=?, avatar=?, tags=?, arch=?, seen=? WHERE id=?').run(clip(p.name, 60), clip(p.tg || p.ig, 80), clip(p.city, 60), clip(p.about, 500), p.avatar ? 'cab' : '', JSON.stringify(p.look || []), clip(p.arch, 80), Date.now(), uid);
  };
  const load = uid => { const r = db.prepare('SELECT data FROM cab_profiles WHERE uid=?').get(uid); return r ? JSON.parse(r.data) : null; };
  const userOf = req => { const h = req.headers.authorization || '', t = h.startsWith('Bearer ') ? h.slice(7) : ''; if (!t) return null; const s = db.prepare("SELECT * FROM sessions WHERE token=? AND kind='user'").get(t); if (!s || Date.now() - s.at > 30 * 864e5) return null; return { uid: s.uid, token: t }; };
  const login = uid => { const t = token(); db.prepare("INSERT INTO sessions(token,at,kind,uid) VALUES(?,?,'user',?)").run(t, Date.now(), uid); return t; };

  route('GET', '/api/cab/health', (q, s) => json(s, 200, { ok: true, users: db.prepare('SELECT COUNT(*) n FROM cab_profiles').get().n }));
  route('POST', '/api/cab/register', async (q, s) => {
    if (limited(ipOf(q), 'cr', 10)) return json(s, 429, { error: 'Слишком много попыток. Попробуйте позже.' });
    const b = await body(q, 6e5), lg = String(b.login || '').trim().toLowerCase();
    if (!LOGIN.test(lg)) return json(s, 400, { error: 'Логин: латиница, цифры, точка, дефис — 3–32 символа' });
    if (String(b.password || '').length < 6) return json(s, 400, { error: 'Пароль — от 6 символов' });
    if (db.prepare('SELECT id FROM users WHERE login=?').get(lg)) return json(s, 409, { error: 'Такой логин уже занят' });
    const pw = hashPw(b.password), r = db.prepare('INSERT INTO users(at,login,salt,hash) VALUES(?,?,?,?)').run(Date.now(), lg, pw.salt, pw.hash), uid = Number(r.lastInsertRowid);
    const d = clean({ ...b.data, created: Date.now() }, lg); store(uid, d);
    json(s, 200, { token: login(uid), user: d });
  });
  route('POST', '/api/cab/login', async (q, s) => {
    if (limited(ipOf(q), 'cl', 20)) return json(s, 429, { error: 'Слишком много попыток. Подождите 10 минут.' });
    const b = await body(q, 4e3), u = db.prepare('SELECT * FROM users WHERE login=?').get(String(b.login || '').trim().toLowerCase());
    if (!u || !checkPw(b.password || '', u)) return json(s, 401, { error: 'Неверный логин или пароль' });
    json(s, 200, { token: login(u.id), user: load(u.id) || clean({ profile: { name: u.name || u.login } }, u.login) });
  });
  route('GET', '/api/cab/me', (q, s) => { const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужно войти' }); const d = load(u.uid); if (!d) return json(s, 404, { error: 'Профиль не найден' }); json(s, 200, { user: d }); });
  route('PUT', '/api/cab/me', async (q, s) => {
    const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужно войти' });
    const b = await body(q, 6e5), old = load(u.uid) || {}, row = db.prepare('SELECT login FROM users WHERE id=?').get(u.uid);
    store(u.uid, clean({ ...b.data, created: old.created }, row.login)); json(s, 200, { ok: true });
  });
  route('POST', '/api/cab/logout', (q, s) => { const u = userOf(q); if (u) db.prepare('DELETE FROM sessions WHERE token=?').run(u.token); json(s, 200, { ok: true }); });
  route('GET', '/api/cab/people', (q, s) => {
    const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужно войти' });
    const f = (new URL(q.url, 'http://x').searchParams.get('q') || '').toLowerCase();
    const people = db.prepare('SELECT uid, data FROM cab_profiles WHERE public=1 AND uid<>? ORDER BY updated DESC LIMIT 1000').all(u.uid).map(r => JSON.parse(r.data)).filter(d => {
      if (!f) return true; const p = d.profile || {};
      return [p.name, p.city, p.headline, p.offer, p.about, ...(p.biz || []).map(x => x.name + ' ' + x.cat + ' ' + x.desc), ...Object.values(d.tests || {}).flatMap(t => t.skills || [])].join(' ').toLowerCase().includes(f);
    }).slice(0, 200).map(pub);
    json(s, 200, { people });
  });
};
