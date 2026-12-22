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
  db.exec(`CREATE TABLE IF NOT EXISTS cab_profiles(uid INTEGER PRIMARY KEY, data TEXT, public INTEGER DEFAULT 1, updated INTEGER);
CREATE TABLE IF NOT EXISTS cab_msgs(id INTEGER PRIMARY KEY, at INTEGER, from_uid INTEGER, to_uid INTEGER, kind TEXT, text TEXT, meta TEXT, read INTEGER DEFAULT 0);
CREATE INDEX IF NOT EXISTS cab_msgs_to ON cab_msgs(to_uid, id);
CREATE INDEX IF NOT EXISTS cab_msgs_from ON cab_msgs(from_uid, id);
CREATE TABLE IF NOT EXISTS cab_endorse(from_uid INTEGER, to_uid INTEGER, skill TEXT, at INTEGER, PRIMARY KEY(from_uid, to_uid, skill));
CREATE TABLE IF NOT EXISTS cab_room_msgs(id INTEGER PRIMARY KEY, at INTEGER, room TEXT, uid INTEGER, login TEXT, name TEXT, text TEXT);
CREATE INDEX IF NOT EXISTS cab_room_msgs_room ON cab_room_msgs(room, id);`);
  const LOGIN = /^[a-z0-9_.-]{3,32}$/;
  const clean = (data, login) => {
    const d = JSON.parse(JSON.stringify(data || {})); d.login = login; const p = d.profile = d.profile || {};
    for (const k of ['name', 'ds', 'g', 'city', 'headline', 'about', 'tg', 'ig', 'offer', 'arch', 'cover']) p[k] = clip(p[k], k === 'about' ? 2000 : 200);
    p.avatar = /^data:image\/(jpeg|png|webp);base64,/.test(p.avatar || '') && p.avatar.length < 120000 ? p.avatar : '';
    const items = (a, keys) => (Array.isArray(a) ? a : []).slice(0, 20).map(x => Object.fromEntries(keys.map(k => [k, clip((x || {})[k], k === 'desc' ? 1000 : 200)])));
    p.biz = items(p.biz, ['name', 'cat', 'desc', 'link', 'color', 'icon']).map((b, i) => { const src = (Array.isArray((d.profile || {}).biz) ? d.profile.biz : [])[i] || {}; b.strengths = (Array.isArray(src.strengths) ? src.strengths : []).slice(0, 6).map(x => clip(x, 60)); b.services = (Array.isArray(src.services) ? src.services : []).slice(0, 12).map(x => ({ name: clip(x && x.name, 80), price: clip(x && x.price, 40), desc: clip(x && x.desc, 300) })); return b; });
    p.cases = items(p.cases, ['title', 'desc', 'link']);
    p.priv = Object.fromEntries(Object.entries(p.priv || {}).filter(([k, v]) => PRIV.includes(k) && v === true)); p.anon = !!p.anon;
    p.look = (Array.isArray(p.look) ? p.look : []).slice(0, 10).map(x => clip(x, 40)); p.public = p.public !== false;
    const s = JSON.stringify(d); if (s.length > 400000) throw Object.assign(new Error('too big'), { code: 413 });
    return d;
  };
  const PRIV = ['city', 'about', 'tg', 'ig', 'avatar', 'biz', 'cases', 'headline', 'offer', 'look', 'ds'];
  const endorseOf = uid => { const o = {}; db.prepare('SELECT skill, COUNT(*) n FROM cab_endorse WHERE to_uid=? GROUP BY skill').all(uid).forEach(r => o[r.skill] = r.n); return o; };
  const chSum = d => ((d.ch && (d.ch.act || (d.ch.active ? [d.ch.active] : []))) || []).map(a => { const m = Object.values(a.marks || {}); return { len: a.len, start: a.start, ok: m.filter(x => x === 1).length }; });
  const sumd = n => String(n).split('').reduce((x, c) => x + (+c || 0), 0), red = n => { n = Math.abs(n); while (n > 9) n = sumd(n); return n; };
  const codeOf = ds => { const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(ds || ''); if (!m) return null; const d = +m[1], sA = sumd(m[1] + m[2] + m[3]), r2 = [d, sA, red(d) + red(sA)], T = r2[0] + r2[1] + r2[2], bI = sumd(m[2]) + sumd(m[3]);
    const chain = x => { const a = [x]; while (a[a.length - 1] > 9) a.push(sumd(a[a.length - 1])); return a; };
    return { L: red(d), R: red(sA), B: red(r2[2]), top: red(T), day: d, master: [...new Set([d, sA, r2[2], T, sumd(T), bI, ...chain(T), ...chain(sA), ...chain(d)].filter(x => [11, 22, 33].includes(x)))] }; };
  const pub = (d, uid) => {
    const p = d.profile || {}, hide = p.priv || {}, anon = !!p.anon, o = { name: anon ? clip(p.name, 1) + '.' : p.name, g: p.g, arch: p.arch, anon };
    for (const k of PRIV) if (!hide[k] && !(anon && ['tg', 'ig', 'avatar', 'about', 'city', 'ds'].includes(k))) o[k] = p[k];
    if (!o.ds) o.code = codeOf(p.ds); /* дата скрыта — отдаём только числа для мэтчинга */
    return { login: d.login, profile: o, tests: Object.fromEntries(Object.entries(d.tests || {}).map(([k, v]) => [k, { lvl: v.lvl, skills: v.skills }])), endorse: uid ? endorseOf(uid) : {}, ch: chSum(d), updated: d.updated || 0 };
  };
  const store = (uid, d) => {
    const p = d.profile;
    db.prepare('INSERT INTO cab_profiles(uid,data,public,updated) VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET data=excluded.data, public=excluded.public, updated=excluded.updated').run(uid, JSON.stringify(d), p.public ? 1 : 0, Date.now());
    db.prepare('UPDATE users SET name=?, contact=?, city=?, bio=?, avatar=?, tags=?, arch=?, seen=? WHERE id=?').run(clip(p.name, 60), clip(p.tg || p.ig, 80), clip(p.city, 60), clip(p.about, 500), p.avatar ? 'cab' : '', JSON.stringify(p.look || []), clip(p.arch, 80), Date.now(), uid);
  };
  const load = uid => { const r = db.prepare('SELECT data FROM cab_profiles WHERE uid=?').get(uid); return r ? JSON.parse(r.data) : null; };
  const userOf = req => { const h = req.headers.authorization || '', t = h.startsWith('Bearer ') ? h.slice(7) : ''; if (!t) return null; const s = db.prepare("SELECT * FROM sessions WHERE token=? AND kind='user'").get(t); if (!s || Date.now() - s.at > 90 * 864e5) return null; return { uid: s.uid, token: t }; };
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
  route('GET', '/api/cab/me', (q, s) => { const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужно войти' }); const row = db.prepare('SELECT login, name, city FROM users WHERE id=?').get(u.uid); json(s, 200, { user: load(u.uid) || clean({ profile: { name: row.name || row.login, city: row.city || '' } }, row.login) }); });
  route('PUT', '/api/cab/me', async (q, s) => {
    const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужно войти' });
    const b = await body(q, 6e5), old = load(u.uid) || {}, row = db.prepare('SELECT login FROM users WHERE id=?').get(u.uid);
    store(u.uid, clean({ ...b.data, created: old.created }, row.login)); json(s, 200, { ok: true });
  });
  route('POST', '/api/cab/logout', (q, s) => { const u = userOf(q); if (u) db.prepare('DELETE FROM sessions WHERE token=?').run(u.token); json(s, 200, { ok: true }); });
  /* журнал разборов: каждый расчёт и тест ложится в единый аккаунт */
  route('GET', '/api/cab/log', (q, s) => { const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужно войти' }); const d = load(u.uid) || {}; json(s, 200, { log: d.log || [] }); });
  route('POST', '/api/cab/log', async (q, s) => {
    const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужно войти' });
    const b = await body(q, 2e4), row = db.prepare('SELECT login, name, city FROM users WHERE id=?').get(u.uid);
    const d = load(u.uid) || clean({ profile: { name: row.name || row.login, city: row.city || '' } }, row.login);
    const items = (Array.isArray(b.items) ? b.items : [b.item]).filter(x => x && x.k).slice(0, 50).map(x => ({ k: clip(x.k, 20), key: clip(x.key || x.k, 80), t: clip(x.t, 120), ds: clip(x.ds, 10), at: +x.at || Date.now(), sum: clip(x.sum, 400), tags: (Array.isArray(x.tags) ? x.tags : []).slice(0, 12).map(t => clip(t, 60)) }));
    let log = Array.isArray(d.log) ? d.log : [];
    for (const it of items) { log = log.filter(x => x.key !== it.key); log.unshift(it); }
    d.log = log.sort((a, b) => b.at - a.at).slice(0, 200);
    const ds = items.map(x => x.ds).find(x => /^\d{2}\.\d{2}\.\d{4}$/.test(x || ''));
    if (ds && !(d.profile && d.profile.ds)) d.profile.ds = ds;
    d.updated = Date.now(); store(u.uid, clean(d, row.login)); json(s, 200, { ok: true, log: d.log });
  });
  route('GET', '/api/cab/people', (q, s) => {
    const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужно войти' });
    const f = (new URL(q.url, 'http://x').searchParams.get('q') || '').toLowerCase();
    const people = db.prepare('SELECT uid, data, updated FROM cab_profiles WHERE public=1 AND uid<>? ORDER BY updated DESC LIMIT 1000').all(u.uid).map(r => Object.assign(JSON.parse(r.data), { _uid: r.uid, updated: r.updated })).filter(d => {
      if (!f) return true; const p = d.profile || {};
      return [p.name, p.city, p.headline, p.offer, p.about, ...(p.biz || []).map(x => x.name + ' ' + x.cat + ' ' + x.desc), ...Object.values(d.tests || {}).flatMap(t => t.skills || [])].join(' ').toLowerCase().includes(f);
    }).slice(0, 300).map(d => pub(d, d._uid));
    json(s, 200, { people });
  });

  /* ---------- публичный профиль ---------- */
  const uidOf = login => { const r = db.prepare('SELECT id FROM users WHERE login=?').get(String(login || '').toLowerCase()); return r ? r.id : null; };
  route('GET', '/api/cab/u/:login', (q, s, a, p) => { const uid = uidOf(p.login); const d = uid && load(uid); if (!d || (d.profile && d.profile.public === false && !userOf(q))) return json(s, 404, { error: 'Профиль не найден' }); json(s, 200, { user: pub(d, uid) }); });

  /* ---------- диалоги и заявки ---------- */
  const loginOf = uid => (db.prepare('SELECT login FROM users WHERE id=?').get(uid) || {}).login;
  const nameOf = uid => { const d = load(uid); return d && d.profile ? (d.profile.anon ? clip(d.profile.name, 1) + '.' : d.profile.name) : loginOf(uid); };
  route('GET', '/api/cab/msgs', (q, s) => {
    const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужно войти' });
    const rows = db.prepare('SELECT * FROM cab_msgs WHERE from_uid=? OR to_uid=? ORDER BY id DESC LIMIT 500').all(u.uid, u.uid), th = new Map();
    rows.forEach(r => { const other = r.from_uid === u.uid ? r.to_uid : r.from_uid; if (!th.has(other)) th.set(other, { login: loginOf(other), name: nameOf(other), last: { at: r.at, text: r.text, kind: r.kind, mine: r.from_uid === u.uid }, unread: 0 }); if (r.to_uid === u.uid && !r.read) th.get(other).unread++; });
    json(s, 200, { threads: [...th.values()] });
  });
  route('GET', '/api/cab/msgs/:login', (q, s, a, p) => {
    const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужно войти' }); const o = uidOf(p.login); if (!o) return json(s, 404, { error: 'Нет такого пользователя' });
    const msgs = db.prepare('SELECT * FROM cab_msgs WHERE (from_uid=? AND to_uid=?) OR (from_uid=? AND to_uid=?) ORDER BY id DESC LIMIT 200').all(u.uid, o, o, u.uid).reverse().map(r => ({ id: r.id, at: r.at, mine: r.from_uid === u.uid, kind: r.kind, text: r.text, meta: JSON.parse(r.meta || '{}') }));
    db.prepare('UPDATE cab_msgs SET read=1 WHERE to_uid=? AND from_uid=?').run(u.uid, o); json(s, 200, { msgs });
  });
  route('POST', '/api/cab/msgs', async (q, s) => {
    const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужно войти' }); if (limited(ipOf(q), 'cm', 120)) return json(s, 429, { error: 'Слишком часто' });
    const b = await body(q, 2e4), o = uidOf(b.to); if (!o || o === u.uid) return json(s, 400, { error: 'Кому?' });
    const kind = ['text', 'order', 'invite', 'accept'].includes(b.kind) ? b.kind : 'text', text = clip(b.text, 3000).trim(); if (!text) return json(s, 400, { error: 'Пустое сообщение' });
    const r = db.prepare('INSERT INTO cab_msgs(at,from_uid,to_uid,kind,text,meta) VALUES(?,?,?,?,?,?)').run(Date.now(), u.uid, o, kind, text, JSON.stringify(b.meta || {}).slice(0, 4000));
    json(s, 200, { id: Number(r.lastInsertRowid) });
  });
  route('GET', '/api/cab/notifs', (q, s) => {
    const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужно войти' });
    const items = db.prepare('SELECT * FROM cab_msgs WHERE to_uid=? ORDER BY id DESC LIMIT 30').all(u.uid).map(r => ({ id: r.id, at: r.at, kind: r.kind, text: clip(r.text, 140), from: loginOf(r.from_uid), name: nameOf(r.from_uid), read: !!r.read }));
    json(s, 200, { unread: items.filter(x => !x.read).length, items, users: db.prepare('SELECT COUNT(*) n FROM cab_profiles').get().n });
  });

  /* ---------- подтверждение навыков ---------- */
  route('POST', '/api/cab/endorse', async (q, s) => {
    const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужно войти' }); const b = await body(q, 2e3), o = uidOf(b.to), sk = clip(b.skill, 60);
    if (!o || o === u.uid || !sk) return json(s, 400, { error: 'Нельзя' });
    const ex = db.prepare('SELECT 1 FROM cab_endorse WHERE from_uid=? AND to_uid=? AND skill=?').get(u.uid, o, sk);
    if (ex) db.prepare('DELETE FROM cab_endorse WHERE from_uid=? AND to_uid=? AND skill=?').run(u.uid, o, sk); else db.prepare('INSERT INTO cab_endorse VALUES(?,?,?,?)').run(u.uid, o, sk, Date.now());
    json(s, 200, { on: !ex, endorse: endorseOf(o) });
  });

  /* ---------- комнаты: текст + голос (WebRTC, сигналинг опросом) ---------- */
  const ROOMS = [['biz', 'Бизнес и партнёрства', 'Ищем партнёров, делимся сделками'], ['it', 'IT и AI', 'Сайты, боты, нейросети'], ['estate', 'Недвижимость', 'Грузия, Батуми, инвестиции'], ['art', 'Творчество и контент', 'Reels, музыка, съёмки'], ['radar', 'РаДар и самопознание', 'Числа, разборы, челленджи'], ['batumi', 'Батуми нетворкинг', 'Живые встречи в городе'], ['travel', 'Путешествия', 'Куда, с кем и зачем'], ['ra', 'Эфиры Ра', 'Вопросы Александру и разборы']];
  const PRES = new Map(), SIG = new Map(); // room -> Map(login -> {name, at, voice, muted, speaking}), login -> [{from, room, data}]
  const presence = room => { const m = PRES.get(room) || new Map(); PRES.set(room, m); const now = Date.now(); for (const [k, v] of m) if (now - v.at > 9000) m.delete(k); return m; };
  route('GET', '/api/cab/rooms', (q, s) => json(s, 200, { rooms: ROOMS.map(([id, name, desc]) => { const m = presence(id); return { id, name, desc, online: m.size, voice: [...m.values()].filter(x => x.voice).length, last: (db.prepare('SELECT at FROM cab_room_msgs WHERE room=? ORDER BY id DESC LIMIT 1').get(id) || {}).at || 0 }; }) }));
  route('POST', '/api/cab/rooms/:id/poll', async (q, s, a, p) => {
    const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужно войти' }); if (!ROOMS.some(r => r[0] === p.id)) return json(s, 404, { error: 'Нет комнаты' });
    const b = await body(q, 4e3), me = loginOf(u.uid), m = presence(p.id);
    if (b.leave) m.delete(me); else m.set(me, { name: nameOf(u.uid), at: Date.now(), voice: !!b.voice, muted: !!b.muted, speaking: !!b.speaking });
    const since = +b.since || 0, msgs = db.prepare('SELECT id,at,login,name,text FROM cab_room_msgs WHERE room=? AND id>? ORDER BY id DESC LIMIT 80').all(p.id, since).reverse();
    const sig = (SIG.get(me) || []).filter(x => x.room === p.id); SIG.set(me, (SIG.get(me) || []).filter(x => x.room !== p.id));
    json(s, 200, { me, msgs, members: [...m.entries()].map(([login, v]) => ({ login, ...v })), signals: sig });
  });
  route('POST', '/api/cab/rooms/:id/msg', async (q, s, a, p) => {
    const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужно войти' }); if (limited(ipOf(q), 'rm', 60, 6e4)) return json(s, 429, { error: 'Слишком часто' });
    const b = await body(q, 4e3), text = clip(b.text, 1000).trim(); if (!text || !ROOMS.some(r => r[0] === p.id)) return json(s, 400, { error: 'Пусто' });
    const r = db.prepare('INSERT INTO cab_room_msgs(at,room,uid,login,name,text) VALUES(?,?,?,?,?,?)').run(Date.now(), p.id, u.uid, loginOf(u.uid), nameOf(u.uid), text);
    db.prepare('DELETE FROM cab_room_msgs WHERE room=? AND id<?').run(p.id, Number(r.lastInsertRowid) - 500); json(s, 200, { id: Number(r.lastInsertRowid) });
  });
  route('POST', '/api/cab/rooms/:id/signal', async (q, s, a, p) => {
    const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужно войти' }); const b = await body(q, 2e4), to = String(b.to || '').toLowerCase();
    const arr = SIG.get(to) || []; arr.push({ from: loginOf(u.uid), room: p.id, data: b.data }); SIG.set(to, arr.slice(-200)); json(s, 200, { ok: true });
  });

  /* ---------- прогресс разборов: кто докуда дошёл (для кабинета Ра) ---------- */
  db.exec(`CREATE TABLE IF NOT EXISTS radar_runs (k TEXT PRIMARY KEY, uid INTEGER, anon TEXT, name TEXT, ds TEXT, code TEXT, seen INTEGER, mx INTEGER, total INTEGER, lvl INTEGER, started INTEGER, updated INTEGER, info TEXT)`);
  route('POST', '/api/cab/progress', async (q, s) => {
    const b = await body(q, 8e3), u = userOf(q), ds = clip(b.ds, 10);
    if (!/^\d{2}\.\d{2}\.\d{4}$/.test(ds)) return json(s, 400, { error: 'ds' });
    const anon = clip(b.anon, 40), k = (u ? 'u' + u.uid : 'a' + anon) + ':' + ds, now = Date.now(), old = db.prepare('SELECT * FROM radar_runs WHERE k=?').get(k);
    const seen = Math.max(+b.seen || 0, old ? old.seen : 0), mx = Math.max(+b.max || 0, old ? old.mx : 0), lvl = Math.max(+b.lvl || 1, old ? old.lvl : 1);
    db.prepare(`INSERT INTO radar_runs(k,uid,anon,name,ds,code,seen,mx,total,lvl,started,updated,info) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)
      ON CONFLICT(k) DO UPDATE SET uid=COALESCE(excluded.uid,uid), name=excluded.name, code=excluded.code, seen=excluded.seen, mx=excluded.mx, total=excluded.total, lvl=excluded.lvl, updated=excluded.updated, info=excluded.info`)
      .run(k, u ? u.uid : null, anon, clip(b.name, 60), ds, clip(b.code, 40), seen, mx, Math.min(+b.total || 0, 500), lvl, old ? old.started : now, now, clip(JSON.stringify(b.info || {}), 2000));
    if (u && anon) { db.prepare("DELETE FROM radar_runs WHERE anon=? AND ds=? AND k LIKE 'a%'").run(anon, ds); db.prepare('UPDATE radar_runs SET uid=? WHERE anon=? AND uid IS NULL').run(u.uid, anon); }
    json(s, 200, { ok: true });
  });
  route('GET', '/api/admin/radar', (q, s) => {
    const runs = db.prepare(`SELECT r.*, us.login FROM radar_runs r LEFT JOIN users us ON us.id=r.uid ORDER BY r.updated DESC LIMIT 2000`).all().map(r => ({ ...r, info: (() => { try { return JSON.parse(r.info || '{}'); } catch (e) { return {}; } })() }));
    const people = db.prepare('SELECT p.uid, p.data, us.login, us.name AS uname, us.at AS created FROM cab_profiles p JOIN users us ON us.id=p.uid').all().map(r => { let d = {}; try { d = JSON.parse(r.data); } catch (e) {} const pr = d.profile || {};
      return { uid: r.uid, login: r.login, name: pr.name || r.uname, ds: pr.ds || '', g: pr.g || '', city: pr.city || '', headline: pr.headline || '', offer: pr.offer || '', look: pr.look || [], arch: pr.arch || '', biz: (pr.biz || []).map(b => ({ name: b.name, cat: b.cat })), cases: (pr.cases || []).length, tests: Object.keys(d.tests || {}), log: (d.log || []).length, logk: [...new Set((d.log || []).map(x => x.k))], links: Object.keys(d.links || {}).length, created: r.created, updated: d.updated || 0 }; });
    json(s, 200, { runs, people, at: Date.now() });
  }, { admin: true });

  /* ---------- настройки кабинета от Ра: эксклюзивный челлендж ---------- */
  const cfg = () => { const r = db.prepare("SELECT v FROM kv WHERE k='cab_config'").get(); return r ? JSON.parse(r.v) : { ra: { on: false, title: 'Эксклюзив Александра Ра', days: 7, desc: '', tasks: [] } }; };
  route('GET', '/api/cab/config', (q, s) => json(s, 200, cfg()));
  route('PUT', '/api/admin/cab-config', async (q, s) => {
    const b = await body(q, 6e4), c = cfg(), ra = b.ra || {};
    if (b.contact) c.contact = { tg: clip(String(b.contact.tg || '').replace(/^@|https?:\/\/t\.me\//g, ''), 40), wa: clip(String(b.contact.wa || '').replace(/\D/g, ''), 20) };
    if (b.ra) c.ra = { on: !!ra.on, title: clip(ra.title || c.ra.title, 80), days: Math.max(1, Math.min(40, +ra.days || 7)), desc: clip(ra.desc, 600), tasks: (Array.isArray(ra.tasks) ? ra.tasks : []).slice(0, 60).map(t => clip(t, 160)).filter(Boolean) };
    db.prepare("INSERT INTO kv(k,v) VALUES('cab_config',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").run(JSON.stringify(c)); json(s, 200, c);
  }, { admin: true });
};
