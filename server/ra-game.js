/* РаДар · игра «Ра»: комнаты, ходы, чат, голос.
   Правила — в ra-game-core.js, карточки — в ra-game-cards.js, здесь только доступ, хранение и обмен.
   Вход — общий аккаунт платформы (userOf). Партию видят только её участники. Дата рождения не хранится: остаются два числа.

   GET  /api/game/rooms                 мои партии и открытые комнаты
   POST /api/game/rooms   {path, open, hero, g, ds, request}   создать комнату и сесть в неё
   GET  /api/game/rooms/:code           что за комната (до входа)
   POST /api/game/rooms/:code/join      {hero, g, ds, request}
   POST /api/game/rooms/:code/start
   POST /api/game/rooms/:code/act       {t, …} ход, см. act() в правилах
   POST /api/game/rooms/:code/poll      {v, since, sinceAll, voice, muted, speaking} состояние, чат, кто на связи, сигналы голоса
   POST /api/game/rooms/:code/ask       {hero, g, ds, request} зритель просится в игру
   POST /api/game/rooms/:code/vote      {id, yes} голос игрока
   POST/GET/DELETE /api/game/wall       карточки на стене профиля
   GET  /api/game/hero?tz=              профиль героя: уровень, запасы, достижения. Засчитывает ежедневный вход
   POST /api/game/hero   {t: tree|look|buy|deeds, …} навык, сияние, трата, дела одиночной партии
   POST /api/game/rooms/:code/msg       {text, all} сообщение в комнату или в общий чат игры
   POST /api/game/rooms/:code/signal    {to, data} WebRTC-сигналинг
   GET  /api/game/rooms/:code/ear       звук тех, с кем нет прямого соединения: непрерывный поток [длина u16][длина логина u8][логин][пакет]
   POST /api/game/rooms/:code/say       один звуковой пакет (двоичный). Уходит только тем, кто попросил его в poll.need. Звук не хранится */
'use strict';
const G = require('./ra-game-core'), HR = require('./ra-game-hero'), CARDS = require('./ra-game-cards');
module.exports = function install({ db, route, json, body, clip, limited, ipOf, userOf, W }) {
  db.exec(`CREATE TABLE IF NOT EXISTS game_rooms(code TEXT PRIMARY KEY, at INTEGER, updated INTEGER, uid INTEGER, open INTEGER DEFAULT 0, phase TEXT, state TEXT);
CREATE TABLE IF NOT EXISTS game_players(code TEXT, uid INTEGER, PRIMARY KEY(code, uid));
CREATE INDEX IF NOT EXISTS game_players_uid ON game_players(uid);
CREATE TABLE IF NOT EXISTS game_msgs(id INTEGER PRIMARY KEY, at INTEGER, room TEXT, uid INTEGER, name TEXT, text TEXT);
CREATE INDEX IF NOT EXISTS game_msgs_room ON game_msgs(room, id);`);
  const HOT = new Map(), PRES = new Map(), SIG = new Map(), EAR = new Map(); // партии в памяти; кто на связи; сигналы: 'код:кому' → []
  const load = code => {
    let h = HOT.get(code); if (h) { h.used = Date.now(); return h.g; }
    const r = db.prepare('SELECT state FROM game_rooms WHERE code=?').get(code); if (!r) return null;
    const g = JSON.parse(r.state); g.net = 1; HOT.set(code, h = { g, used: Date.now() }); return g; // net: в комнате идут песочные часы
  };
  const save = g => db.prepare('UPDATE game_rooms SET updated=?, phase=?, state=? WHERE code=?').run(Date.now(), g.phase, JSON.stringify(g), g.id);
  setInterval(() => { const old = Date.now() - 36e5; for (const [k, h] of HOT) if (h.used < old) { HOT.delete(k); PRES.delete(k); } for (const [k, a] of SIG) if (!a.length || a[0].at < Date.now() - 6e4) SIG.delete(k); }, 6e5).unref();

  /* ---------- герой ----------
     Профиль лежит в game_hero, а запасы в общем кошельке платформы (ra-wallet.js): на время расчёта берём их оттуда и возвращаем разницу */
  db.exec('CREATE TABLE IF NOT EXISTS game_hero(uid INTEGER PRIMARY KEY, at INTEGER, lv INTEGER, state TEXT)');
  const KEY = { e: 'energy', r: 'resource', s: 'state' }, loadHero = uid => { const r = db.prepare('SELECT state FROM game_hero WHERE uid=?').get(uid), P = r ? JSON.parse(r.state) : HR.fresh(Date.now()), w = W.get(uid); for (const k in KEY) P.w[k] = w[KEY[k]]; return P; };
  function hero(uid, kind, fn) { // fn меняет профиль; если она бросит ошибку, не сохранится ничего
    const P = loadHero(uid), was = { ...P.w }, d = {}; if (kind === 'day') fn(P); HR.day(P, Date.now(), () => !!(W.keepRun && W.keepRun(uid))); if (kind !== 'day') fn(P); for (const k in KEY) d[KEY[k]] = P.w[k] - was[k]; const w = W.move(uid, d, kind); for (const k in KEY) P.w[k] = w[KEY[k]];
    db.prepare('INSERT INTO game_hero(uid,at,lv,state) VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET at=excluded.at, lv=excluded.lv, state=excluded.state').run(uid, Date.now(), P.lv, JSON.stringify(P)); return P;
  }
  const uidOf = login => (db.prepare('SELECT id FROM users WHERE login=?').get(login) || {}).id, seen = (P, q) => { const tz = Number(new URL(q.url, 'http://x').searchParams.get('tz')); if (Number.isFinite(tz)) P.tz = Math.max(-720, Math.min(840, Math.trunc(tz))); };
  /* события хода → рост каждого, кого они касаются. Сбой в росте не должен ломать партию */
  function grow(g, from) {
    const evs = g.ev.filter(e => e.q > from); if (!evs.length) return;
    for (const p of g.players) try { const L = HR.deeds(g, p.id, evs); if (!L.length) continue; const uid = uidOf(p.id); if (!uid) continue; const P = hero(uid, 'game', P => { for (const d of L) HR.apply(P, d, Date.now()); }), b = HR.bring(P); if (b.lv !== p.lv) { p.lv = b.lv; g.v++; } p.mods = b.mods; } catch (e) { console.error('hero', e); }
  }
  const heroV = uid => (db.prepare("SELECT json_extract(state,'$.v') v FROM game_hero WHERE uid=?").get(uid) || {}).v || 0;
  U0('GET', '/api/game/hero', (q, s, u) => json(s, 200, hero(u.id, 'day', P => seen(P, q))));
  U0('POST', '/api/game/hero', async (q, s, u) => {
    if (limited(ipOf(q), 'gh', 600)) return json(s, 429, { error: 'Слишком часто' }); const b = await body(q, 6e4), now = Date.now(), gid = clip(b.g, 24);
    json(s, 200, hero(u.id, b.t === 'buy' || b.t === 'look' ? 'spend' : 'game', P => {
      seen(P, q);
      if (b.t === 'tree') HR.learn(P, b.id, now); else if (b.t === 'look') HR.wear(P, b.id, now); else if (b.t === 'buy') HR.buy(P, b.id, gid, now);
      else if (b.t === 'deeds') { /* одиночную партию ведёт браузер, проверить её сервер не может, поэтому у неё есть дневной потолок */
        for (const d of (Array.isArray(b.list) ? b.list : []).slice(0, 80)) { if (!d || typeof d !== 'object' || !d.solo || ['light', 'lit', 'got', 'field'].includes(d.t) && !d.self) continue; const c = P.day.c, was = P.c.xp || 0; if ((c.solo || 0) >= 2500 || d.t === 'finish' && (c.fin || 0) > 2) continue; HR.apply(P, d, now); P.day.c.solo = (P.day.c.solo || 0) + (P.c.xp || 0) - was; }
      } else throw Object.assign(new Error('Неизвестное действие'), { game: true });
    }));
  });

  const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const newCode = () => { for (;;) { const c = Array.from(require('node:crypto').randomBytes(5), b => ABC[b % ABC.length]).join(''); if (!db.prepare('SELECT 1 FROM game_rooms WHERE code=?').get(c)) return c; } };
  function U0(m, p, fn) { return route(m, p, async (q, s, a, pr) => {
    const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужен вход' });
    try { return await fn(q, s, u, pr); } catch (e) { if (e.game) return json(s, 409, { error: e.message }); throw e; }
  }); }
  const U = U0;
  /* watch: зритель. В партии, начатые до появления зрителей, посторонних не пускаем: игрокам обещали, что ответы видят только они */
  const room = (s, u, p, member, watch) => {
    const g = load(String(p.code || '').toUpperCase()); if (!g) { json(s, 404, { error: 'Комнаты с таким кодом нет' }); return null; }
    if (member && !g.players.some(x => x.id === u.login) && !(watch && g.watch && g.phase !== 'lobby')) { json(s, 403, { error: 'Сначала войди в комнату' }); return null; }
    return g;
  };
  const here = code => { const m = PRES.get(code) || new Map(); PRES.set(code, m); const now = Date.now(); for (const [k, v] of m) if (now - v.at > 9000) m.delete(k); return m; };
  const brief = g => ({ code: g.id, phase: g.phase, path: g.path, host: g.host, at: g.at, players: g.players.map(p => ({ hero: p.hero, name: p.name, L: p.L, R: p.R, g: p.g, id: p.id, ring: p.ring, done: p.done })), online: here(g.id).size, playing: [...here(g.id)].filter(([k, m]) => !m.w).length, watch: !!g.watch });
  const present = g => { const h = here(g.id); return g.players.filter(p => !p.away && h.has(p.id)).map(p => p.id); };
  const seats = g => { for (const p of g.players) db.prepare('INSERT OR IGNORE INTO game_players(code,uid) SELECT ?, id FROM users WHERE login=?').run(g.id, p.id); };
  const seat = (g, u, b) => { G.addPlayer(g, { id: u.login, name: u.name || u.login, hero: b.hero, g: b.g, ds: b.ds, request: b.request, hx: HR.bring(loadHero(u.id)) }); db.prepare('INSERT OR IGNORE INTO game_players(code,uid) VALUES(?,?)').run(g.id, u.id); };

  U('GET', '/api/game/rooms', (q, s, u) => {
    const get = r => load(r.code), mine = db.prepare('SELECT r.code FROM game_players p JOIN game_rooms r ON r.code=p.code WHERE p.uid=? ORDER BY r.updated DESC LIMIT 20').all(u.id).map(get);
    const open = db.prepare("SELECT code FROM game_rooms WHERE open=1 AND phase='lobby' AND updated>? ORDER BY updated DESC LIMIT 20").all(Date.now() - 36e5).map(get).filter(g => g.players.length && g.players.length < G.MAX_PLAYERS && !g.players.some(p => p.id === u.login));
    json(s, 200, { mine: mine.map(brief), open: open.map(brief) });
  });
  U('POST', '/api/game/rooms', async (q, s, u) => {
    if (limited(ipOf(q), 'gr', 20)) return json(s, 429, { error: 'Слишком много комнат. Попробуй позже.' });
    const b = await body(q, 6e3), g = G.create({ code: newCode(), mode: 'team', path: b.path, host: u.login, now: Date.now() }); g.net = g.watch = 1;
    G.addPlayer(g, { id: u.login, name: u.name || u.login, hero: b.hero, g: b.g, ds: b.ds, request: b.request, hx: HR.bring(loadHero(u.id)) }); // проверка до записи в базу
    db.prepare('INSERT INTO game_rooms(code,at,updated,uid,open,phase,state) VALUES(?,?,?,?,?,?,?)').run(g.id, Date.now(), Date.now(), u.id, b.open ? 1 : 0, g.phase, JSON.stringify(g));
    db.prepare('INSERT OR IGNORE INTO game_players(code,uid) VALUES(?,?)').run(g.id, u.id); HOT.set(g.id, { g, used: Date.now() });
    json(s, 200, { code: g.id });
  });
  U('GET', '/api/game/rooms/:code', (q, s, u, p) => { if (limited(ipOf(q), 'gl', 200)) return json(s, 429, { error: 'Слишком часто' }); const g = room(s, u, p); if (g) json(s, 200, { ...brief(g), member: g.players.some(x => x.id === u.login) }); });
  U('POST', '/api/game/rooms/:code/join', async (q, s, u, p) => {
    const b = await body(q, 6e3), g = room(s, u, p); if (!g) return; const me = g.players.find(x => x.id === u.login);
    if (me && g.phase !== 'lobby') { if (me.away) G.act(g, u.login, { t: 'back' }, Date.now(), CARDS); } else seat(g, u, b);
    save(g); json(s, 200, { code: g.id });
  });
  U('POST', '/api/game/rooms/:code/start', (q, s, u, p) => { const g = room(s, u, p, true); if (!g) return; if (g.host !== u.login) return json(s, 403, { error: 'Начать может создатель комнаты' }); const from = g.en; G.start(g, Date.now()); grow(g, from); save(g); json(s, 200, { ok: true }); });
  /* зритель просится в игру, игроки на связи голосуют */
  U('POST', '/api/game/rooms/:code/ask', async (q, s, u, p) => {
    if (limited(ipOf(q), 'ga', 20)) return json(s, 429, { error: 'Слишком часто' }); const b = await body(q, 6e3), g = room(s, u, p, true, true); if (!g) return;
    G.ask(g, { id: u.login, name: u.name || u.login, hero: b.hero, g: b.g, ds: b.ds, request: b.request }, Date.now()); save(g); json(s, 200, { v: g.v, g });
  });
  U('POST', '/api/game/rooms/:code/vote', async (q, s, u, p) => {
    const b = await body(q, 1e3), g = room(s, u, p, true); if (!g) return; G.vote(g, u.login, String(b.id || ''), !!b.yes, present(g)); seats(g); for (const p of g.players) if (!p.lv) { const id = uidOf(p.id); if (id) G.fit(g, p, HR.bring(loadHero(id))); } save(g); json(s, 200, { v: g.v, g });
  });
  U('POST', '/api/game/rooms/:code/act', async (q, s, u, p) => {
    const b = await body(q, 1e4), g = room(s, u, p, true); if (!g) return;
    /* чужой ход можно пропустить, только если игрок пропал со связи */
    if (b.t === 'pass' && here(g.id).has((G.active(g) || {}).id)) return json(s, 409, { error: 'Игрок на связи, дождись его' });
    const from = g.en, on = present(g);
    if (b.t === 'ab') b.on = on; // способность можно направить только на того, кто на связи
    if (b.t === 'buy') hero(u.id, 'spend', P => { const it = HR.buy(P, b.id, g.id, Date.now()), p = g.players.find(x => x.id === u.login); if (it.ever || ['lobby', 'done'].includes(g.phase)) throw Object.assign(new Error('Сейчас это не купить'), { game: true }); G.effect(g, p, it.fx, { on }, Date.now(), CARDS); G.arm(g, Date.now()); g.v++; });
    else G.act(g, u.login, b, Date.now(), CARDS);
    grow(g, from);
    if (g.phase === 'lobby') { db.prepare('DELETE FROM game_players WHERE code=? AND uid=? AND ?').run(g.id, u.id, b.t === 'leave' ? 1 : 0); if (g.host === u.login && g.players[0]) g.host = g.players[0].id; }
    save(g); json(s, 200, { v: g.v, g });
  });
  const msgs = (rm, since) => db.prepare('SELECT id,at,name,text FROM game_msgs WHERE room=? AND id>? ORDER BY id DESC LIMIT 60').all(rm, since).reverse();
  U('POST', '/api/game/rooms/:code/poll', async (q, s, u, p) => {
    const b = await body(q, 4e3), g = room(s, u, p, true, true); if (!g) return; const w = !g.players.some(x => x.id === u.login);
    const m = here(g.id); if (w && !m.has(u.login) && [...m.values()].filter(x => x.w).length >= G.WATCH) return json(s, 403, { error: 'Все места для зрителей заняты' });
    m.set(u.login, { at: Date.now(), w, name: clip(u.name || u.login, 40), voice: !!b.voice, muted: !!b.muted, speaking: !!b.speaking, need: Array.isArray(b.need) ? b.need.slice(0, 6).map(x => clip(x, 60)) : [] });
    const hv = heroV(u.id);
    if (G.tick(g, Date.now(), present(g).length < 2)) save(g);
    const k = g.id + ':' + u.login, sig = SIG.get(k) || []; SIG.delete(k);
    json(s, 200, { me: u.login, now: Date.now(), hero: hv !== (+b.hv || 0) ? loadHero(u.id) : undefined, v: g.v, g: +b.v === g.v ? undefined : g, msgs: msgs(g.id, +b.since || 0), all: msgs('*', +b.sinceAll || 0), members: [...m].map(([id, v]) => ({ id, w: v.w, name: v.w ? v.name : undefined, voice: v.voice, muted: v.muted, speaking: v.speaking, need: v.need })), signals: sig });
  });
  U('POST', '/api/game/rooms/:code/msg', async (q, s, u, p) => {
    if (limited(ipOf(q), 'gm', 200)) return json(s, 429, { error: 'Слишком часто' });
    const b = await body(q, 4e3), g = room(s, u, p, true, true); if (!g) return; const text = clip(b.text, 600).trim(); if (!text) return json(s, 400, { error: 'Пусто' });
    const rm = b.all ? '*' : g.id, r = db.prepare('INSERT INTO game_msgs(at,room,uid,name,text) VALUES(?,?,?,?,?)').run(Date.now(), rm, u.id, (g.players.find(x => x.id === u.login) || { hero: (u.name || u.login) + ', зритель' }).hero, text);
    db.prepare('DELETE FROM game_msgs WHERE room=? AND id<?').run(rm, Number(r.lastInsertRowid) - 500); json(s, 200, { id: Number(r.lastInsertRowid) });
  });
  U('POST', '/api/game/rooms/:code/signal', async (q, s, u, p) => {
    const b = await body(q, 4e4), g = room(s, u, p, true); if (!g) return; if (!g.players.some(x => x.id === b.to)) return json(s, 400, { error: 'Нет такого игрока' });
    const k = g.id + ':' + b.to, a = SIG.get(k) || []; a.push({ from: u.login, data: b.data, at: Date.now() }); SIG.set(k, a.slice(-200)); json(s, 200, { ok: true });
  });
  /* голос через сервер: запасной путь, когда сети игроков не пускают их друг к другу напрямую */
  U('GET', '/api/game/rooms/:code/ear', (q, s, u, p) => {
    const g = room(s, u, p, true, true); if (!g) return; const k = g.id + ':' + u.login, old = EAR.get(k); if (old) old.end();
    s.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' }); s.write(Buffer.alloc(2)); EAR.set(k, s);
    const ka = setInterval(() => s.write(Buffer.alloc(2)), 5000); s.on('close', () => { clearInterval(ka); if (EAR.get(k) === s) EAR.delete(k); });
  });
  U('POST', '/api/game/rooms/:code/say', async (q, s, u, p) => {
    const g = room(s, u, p, true); if (!g) return; const ch = []; let n = 0; for await (const c of q) { n += c.length; if (n > 16e3) return json(s, 413, { error: 'Слишком большой пакет' }); ch.push(c); }
    const id = Buffer.from(u.login), h = Buffer.alloc(3), f = Buffer.concat([h, id, ...ch]); h.writeUInt16BE(1 + id.length + n); h[2] = id.length; h.copy(f);
    let to = 0; if (n) for (const [login, m] of here(g.id)) { const e = login !== u.login && m.need.includes(u.login) && EAR.get(g.id + ':' + login); if (e && e.writableLength < 48e3) { e.write(f); to++; } }
    json(s, 200, { to });
  });
  /* ---------- стена профиля: карточки из игры, которые человек сам решил показать ---------- */
  db.exec('CREATE TABLE IF NOT EXISTS game_wall(id INTEGER PRIMARY KEY, uid INTEGER, at INTEGER, text TEXT, image TEXT); CREATE INDEX IF NOT EXISTS game_wall_uid ON game_wall(uid, id);');
  U('POST', '/api/game/wall', async (q, s, u) => {
    if (limited(ipOf(q), 'gw', 20)) return json(s, 429, { error: 'Слишком много записей. Попробуй позже.' });
    const b = await body(q, 7e5), img = String(b.image || ''), text = clip(b.text, 400).trim(); if (!/^data:image\/jpeg;base64,[A-Za-z0-9+/=]{100,650000}$/.test(img)) return json(s, 400, { error: 'Карточка не подходит' });
    const r = db.prepare('INSERT INTO game_wall(uid,at,text,image) VALUES(?,?,?,?)').run(u.id, Date.now(), text, img); db.prepare('DELETE FROM game_wall WHERE uid=? AND id NOT IN (SELECT id FROM game_wall WHERE uid=? ORDER BY id DESC LIMIT 24)').run(u.id, u.id);
    json(s, 200, { id: Number(r.lastInsertRowid) });
  });
  route('GET', '/api/game/wall/:login', (q, s, a, p) => {
    const t = db.prepare('SELECT * FROM users WHERE login=?').get(String(p.login || '').toLowerCase()), me = userOf(q); if (!t || (t.private && (!me || me.id !== t.id))) return json(s, 200, []);
    json(s, 200, db.prepare('SELECT id,at,text,image FROM game_wall WHERE uid=? ORDER BY id DESC LIMIT 12').all(t.id));
  });
  route('DELETE', '/api/game/wall/:id', (q, s, a, p) => { const u = userOf(q); if (!u) return json(s, 401, { error: 'Нужен вход' }); db.prepare('DELETE FROM game_wall WHERE id=? AND uid=?').run(+p.id, u.id); json(s, 200, { ok: true }); });
  /* опыт героя за дела на других страницах платформы */
  return { xp: (uid, n, text) => hero(uid, 'xp', P => HR.xp(P, n, text, Date.now())), level: uid => (db.prepare('SELECT lv FROM game_hero WHERE uid=?').get(uid) || { lv: 1 }).lv };
};
